// MIZAN v8 formula-driven Excel export (ExcelJS). One workbook, 12 RTL
// sheets in v8 order:
//   1  الملخص التنفيذي            Executive Summary
//   2  المركز المالي              Financial Position
//   3  قائمة الدخل                Income Statement
//   4  التغيرات في حقوق الملكية   Changes in Equity
//   5  التدفقات النقدية           Cash Flows (simplified indirect)
//   6  النسب المالية              Financial Ratios
//   7  مقارنة المركز المالي        Position Comparison (when comparing)
//   8  مقارنة الإيرادات والمصاريف  Revenue & Expenses Comparison (when comparing)
//   9  الإيضاحات                  Notes (21 notes + FA schedule)
//   10 الميزان الحالي             Current Trial Balance
//   11 الميزان السابق             Previous Trial Balance (when comparing)
//   12 المعايير والإعدادات        Benchmarks & Settings
//
// Every derived figure is a live formula referencing the Trial Balance /
// Settings cells, with pre-cached values ({formula, result}) so previews
// show numbers without recalculation.
//
// v8 palette: Cobalt Blue #1E3A8A, Terracotta Coral #D95D39,
// Charcoal #1E293B. Gridlines hidden on presentation sheets.

// Node fallbacks for classic-script globals (browser loads them as <script>s).
let __mizanRatioDefs, __mizanYoyReason, __mizanYoySolution;
if (typeof require !== 'undefined') {
  if (typeof RATIO_DEFS === 'undefined') __mizanRatioDefs = require('./ratios.js').RATIO_DEFS;
  if (typeof yoyReason === 'undefined') {
    __mizanYoyReason = require('./yoy.js').yoyReason;
    __mizanYoySolution = require('./yoy.js').yoySolution;
  }
}

// ---- formula builder: refs → chunked SUMs ≤ 200 args joined with '+' ----
function ref(refs, { flip = false } = {}) {
  if (!refs.length) return 0;
  let body;
  if (refs.length === 1) body = refs[0];
  else {
    const parts = [];
    for (let i = 0; i < refs.length; i += 200) parts.push(`SUM(${refs.slice(i, i + 200).join(',')})`);
    body = parts.join('+');
  }
  return { formula: (flip ? '-' : '') + body };
}

// pre-cache formula results (mobile previews read cached values)
function withResult(formulaValue, result) {
  if (formulaValue && typeof formulaValue === 'object' && formulaValue.formula !== undefined) {
    if (Number.isFinite(result)) return { formula: formulaValue.formula, result };
    return formulaValue;
  }
  return formulaValue;
}

// v8 palette
const C_COBALT = 'FF1E3A8A';
const C_CORAL = 'FFD95D39';
const C_CHARCOAL = 'FF1E293B';
const C_ZEBRA = 'FFF8FAFC';
const C_DIVIDER = 'FFE2E8F0';

function buildWorkbook(state, ExcelJS) {
  const wb = new ExcelJS.Workbook();
  const isAr = state.lang === 'ar';
  const tb = state.tb;
  const moneyFmt = '#,##0.00;[Red]-#,##0.00';
  const N = {
    settings: isAr ? 'المعايير والإعدادات' : 'Settings',
    tb: isAr ? 'الميزان الحالي' : 'Trial Balance',
    bs: isAr ? 'المركز المالي' : 'Position',
    is: isAr ? 'قائمة الدخل' : 'Income',
    eq: isAr ? 'التغيرات في حقوق الملكية' : 'Changes in Equity',
    cf: isAr ? 'التدفقات النقدية' : 'Cash Flows',
    ratios: isAr ? 'النسب المالية' : 'Ratios',
    pc: isAr ? 'مقارنة المركز المالي' : 'Position Comparison',
    ic: isAr ? 'مقارنة الإيرادات والمصاريف' : 'Revenue & Expenses Comparison',
    notes: isAr ? 'الإيضاحات' : 'Notes',
    exec: isAr ? 'الملخص التنفيذي' : 'Executive Summary',
    prevTb: isAr ? 'الميزان السابق' : 'Previous TB',
  };

  // ---------- shared helpers ----------
  const setupPrint = (ws, landscape) => {
    ws.pageSetup = { orientation: landscape ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
    ws.pageSetup.margins = { left: 0.5, right: 0.5, top: 0.6, bottom: 0.6, header: 0.2, footer: 0.2 };
  };
  const titleAlign = () => ({ horizontal: isAr ? 'right' : 'left', indent: 1, vertical: 'middle' });
  const alignText = () => ({ horizontal: isAr ? 'right' : 'left', indent: 1, vertical: 'middle', wrapText: true });
  const alignMoney = () => ({ horizontal: 'left', vertical: 'middle' });
  const alignCenter = () => ({ horizontal: 'center', vertical: 'middle' });

  const addHeader = (ws, title, lastCol, companyRowRef) => {
    const L = lastCol || 'F';
    ws.mergeCells(`A1:${L}1`);
    ws.getCell('A1').value = companyRowRef
      ? { formula: companyRowRef }
      : (state.company || (isAr ? 'غير محدد' : 'Not specified'));
    ws.getCell('A1').font = { bold: true, size: 14, color: { argb: C_CHARCOAL } };
    ws.getCell('A1').alignment = titleAlign();
    ws.mergeCells(`A2:${L}2`);
    ws.getCell('A2').value = title;
    ws.getCell('A2').font = { bold: true, size: 12, color: { argb: C_COBALT } };
    ws.getCell('A2').alignment = titleAlign();
    ws.mergeCells(`A3:${L}3`);
    ws.getCell('A3').value = state.period || '';
    ws.getCell('A3').font = { size: 10, color: { argb: 'FF6B7688' } };
    ws.getCell('A3').alignment = titleAlign();
  };
  const styleHeaderRow = (ws, row, colCount) => {
    const r = ws.getRow(row);
    r.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    for (let c = 1; c <= colCount; c++) {
      r.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C_COBALT } };
      r.getCell(c).alignment = c === 1 ? alignText() : alignCenter();
    }
    r.height = 26;
  };
  const sectionTitleRow = (ws, row, label, colCount) => {
    ws.getCell(row, 1).value = label;
    for (let c = 1; c <= colCount; c++) {
      ws.getCell(row, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EDF7' } };
    }
    ws.getCell(row, 1).font = { bold: true, size: 11, color: { argb: C_COBALT } };
    ws.getCell(row, 1).alignment = alignText();
    ws.getRow(row).height = 22;
  };
  const styleTotals = (ws, row, cols) => {
    const r = ws.getRow(row);
    for (let c = 1; c <= cols; c++) {
      r.getCell(c).border = {
        top: { style: 'thin', color: { argb: C_COBALT } },
        bottom: { style: 'double', color: { argb: C_COBALT } },
      };
    }
    r.font = { bold: true };
  };
  const polishTable = (ws, startRow, endRow, cols) => {
    for (let r = startRow; r <= endRow; r++) {
      const row = ws.getRow(r);
      if (row.font && row.font.bold) continue;
      if (!row.height || row.height < 22) row.height = 22;
      const isZebra = (r - startRow) % 2 === 1;
      for (let c = 1; c <= cols; c++) {
        const cell = row.getCell(c);
        cell.border = { bottom: { style: 'thin', color: { argb: C_DIVIDER } } };
        if (isZebra) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C_ZEBRA } };
      }
    }
  };
  const footerNote = (ws, row, cols, text) => {
    const from = ws.getCell(row, 1).address;
    const to = ws.getCell(row, cols).address;
    ws.mergeCells(from + ':' + to);
    const c = ws.getCell(row, 1);
    c.value = text;
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    c.font = { size: 10, italic: true, color: { argb: C_CHARCOAL } };
    c.alignment = { wrapText: true, vertical: 'top', horizontal: isAr ? 'right' : 'left', indent: 1 };
    ws.getRow(row).height = 30;
  };

  // ================= Sheet: المعايير والإعدادات (Settings) =================
  const wsSet = wb.addWorksheet(N.settings);
  wsSet.views = [{ rightToLeft: isAr }];
  const COMPANY_ROW = 5;
  wsSet.getCell(COMPANY_ROW, 1).value = isAr ? 'اسم الشركة' : 'Company name';
  wsSet.getCell(COMPANY_ROW, 2).value = state.company || '';
  addHeader(wsSet, isAr ? 'المعايير والإعدادات' : 'Benchmarks & Settings', 'C', `B${COMPANY_ROW}`);
  wsSet.getRow(4).values = [isAr ? 'البند' : 'Item', isAr ? 'القيمة' : 'Value', 'Key'];
  styleHeaderRow(wsSet, 4, 3);
  let sr = COMPANY_ROW + 1;
  const setCell = (label, value, key) => {
    wsSet.getCell(sr, 1).value = label;
    wsSet.getCell(sr, 2).value = value;
    wsSet.getCell(sr, 3).value = key;
    return sr++;
  };
  const tbBalanced = tb && tb.checks ? tb.checks.balanced !== false : true;
  const tbDiff = tb && tb.checks ? (tb.checks.balanceDiff || 0) : 0;
  const tbBalRowActual = setCell(isAr ? 'توازن ميزان المراجعة' : 'Trial balance balanced', tbBalanced ? 'TRUE' : 'FALSE', 'tb_balanced');
  setCell(isAr ? 'فرق الميزان (مدين−دائن)' : 'Balance difference (debit−credit)', tbDiff, 'tb_diff');
  setCell(isAr ? 'عدد بنود الميزان' : 'Leaf accounts', tb.leaves.length, 'leaves_total');
  setCell(isAr ? 'الفترة' : 'Period', state.period || '', 'period');
  sr++;
  const benchRow = {};
  const ratioDefs = (typeof RATIO_DEFS !== 'undefined' ? RATIO_DEFS : __mizanRatioDefs) || [];
  for (const def of ratioDefs) {
    const v = (state.settings.benchmarks && state.settings.benchmarks[def.key] !== undefined)
      ? state.settings.benchmarks[def.key] : def.benchmark;
    benchRow[def.key] = setCell(isAr ? def.ar : def.en, v, 'bench_' + def.key);
  }
  sr++;
  const yoyRow = {
    watchPct: setCell(isAr ? 'حد المتابعة (مقارنة الفترات)' : 'YoY watch threshold', (state.settings.yoy && state.settings.yoy.watchPct) ?? 0.10, 'yoy_watch'),
    issuePct: setCell(isAr ? 'حد المشكلة (مقارنة الفترات)' : 'YoY issue threshold', (state.settings.yoy && state.settings.yoy.issuePct) ?? 0.30, 'yoy_issue'),
  };
  wsSet.columns.forEach(col => { col.width = 34; });
  setupPrint(wsSet);

  // ================= Sheet: الميزان الحالي (Trial Balance) =================
  const wsTB = wb.addWorksheet(N.tb);
  addHeader(wsTB, isAr ? 'ميزان المراجعة — الفترة الحالية' : 'Trial Balance — Current Period', 'F', `${N.settings}!B${COMPANY_ROW}`);
  wsTB.getRow(4).values = isAr
    ? ['رقم الحساب', 'اسم الحساب', 'الرصيد السابق', 'مدين', 'دائن', 'الرصيد الحالي']
    : ['Code', 'Account', 'Prev', 'Debit', 'Credit', 'Balance'];
  styleHeaderRow(wsTB, 4, 6);
  wsTB.getColumn(1).width = 14; wsTB.getColumn(2).width = 42;
  for (let c = 3; c <= 6; c++) wsTB.getColumn(c).width = 19;

  const rowIndexOf = new Map();
  let r = 5;
  for (const row of tb.rows) {
    rowIndexOf.set(row, r);
    wsTB.getCell(r, 1).value = row.code;
    wsTB.getCell(r, 2).value = row.name.trim();
    wsTB.getCell(r, 3).value = row.prev;
    wsTB.getCell(r, 4).value = row.debit;
    wsTB.getCell(r, 5).value = row.credit;
    wsTB.getCell(r, 6).value = { formula: `C${r}+D${r}-E${r}` };
    for (let c = 3; c <= 6; c++) wsTB.getCell(r, c).numFmt = moneyFmt;
    wsTB.getCell(r, 2).alignment = alignText();
    r++;
  }
  const leafDRefs = tb.leaves.map(l => `D${rowIndexOf.get(l)}`);
  const leafERefs = tb.leaves.map(l => `E${rowIndexOf.get(l)}`);
  const totalsRow = r;
  wsTB.getCell(totalsRow, 2).value = isAr ? 'المجموع' : 'Total';
  wsTB.getCell(totalsRow, 4).value = ref(leafDRefs);
  wsTB.getCell(totalsRow, 5).value = ref(leafERefs);
  wsTB.getCell(totalsRow, 6).value = { formula: `D${totalsRow}-E${totalsRow}` };
  for (let c = 3; c <= 6; c++) wsTB.getCell(totalsRow, c).numFmt = moneyFmt;
  wsTB.getRow(totalsRow).font = { bold: true };
  styleTotals(wsTB, totalsRow, 6);
  setupPrint(wsTB);

  // ================= Sheet: الميزان السابق (Previous TB) =================
  // populated when a second Trial Balance is selected for comparison
  const prevTb = state.prevTB || null;
  if (prevTb) {
    const wsPB = wb.addWorksheet(N.prevTb);
    addHeader(wsPB, isAr ? 'ميزان المراجعة — الفترة السابقة' : 'Trial Balance — Previous Period', 'F', `${N.settings}!B${COMPANY_ROW}`);
    wsPB.getRow(4).values = isAr
      ? ['رقم الحساب', 'اسم الحساب', 'الرصيد السابق', 'مدين', 'دائن', 'الرصيد الحالي']
      : ['Code', 'Account', 'Prev', 'Debit', 'Credit', 'Balance'];
    styleHeaderRow(wsPB, 4, 6);
    wsPB.getColumn(1).width = 14; wsPB.getColumn(2).width = 42;
    for (let c = 3; c <= 6; c++) wsPB.getColumn(c).width = 19;
    let pr = 5;
    const prevRowOf = new Map();
    for (const row of prevTb.rows) {
      prevRowOf.set(row.code, pr);
      wsPB.getCell(pr, 1).value = row.code;
      wsPB.getCell(pr, 2).value = row.name.trim();
      wsPB.getCell(pr, 3).value = row.prev;
      wsPB.getCell(pr, 4).value = row.debit;
      wsPB.getCell(pr, 5).value = row.credit;
      wsPB.getCell(pr, 6).value = { formula: `C${pr}+D${pr}-E${pr}` };
      for (let c = 3; c <= 6; c++) wsPB.getCell(pr, c).numFmt = moneyFmt;
      wsPB.getCell(pr, 2).alignment = alignText();
      pr++;
    }
    const pDRefs = prevTb.leaves.map(l => `D${prevRowOf.get(l.code)}`).filter(Boolean);
    const pERefs = prevTb.leaves.map(l => `E${prevRowOf.get(l.code)}`).filter(Boolean);
    wsPB.getCell(pr, 2).value = isAr ? 'المجموع' : 'Total';
    wsPB.getCell(pr, 4).value = ref(pDRefs);
    wsPB.getCell(pr, 5).value = ref(pERefs);
    wsPB.getCell(pr, 6).value = { formula: `D${pr}-E${pr}` };
    wsPB.getRow(pr).font = { bold: true };
    setupPrint(wsPB);
  }

  // ---- TB refs for a line's leaves (current TB sheet, column F/C) ----
  const leafRefs = (line, col) => (line.curLeaves || line.leaves)
    .map(l => rowIndexOf.get(l)).filter(Boolean)
    .map(n => `'${N.tb}'!${col}${n}`);
  const prevLeafRefs = (line, col) => (line.prevLeaves || line.leaves || [])
    .map(l => rowIndexOf.get(l)).filter(Boolean)
    .map(n => `'${N.tb}'!${col}${n}`);

  // sign-split formulas: banks/overdraft/suppliers per-leaf IF, column-aware
  const cashLeaves = tb.leaves.filter(l => l.code.startsWith('1111') || l.code.startsWith('1112'));
  const splitFormula = (line, col) => {
    const TB = `'${N.tb}'`;
    const isDebitSide = ['banks', 'receivables', 'other_debit', 'related_dr'].includes(line.key);
    const leavesAll = col === 'F'
      ? (line.curLeaves || line.leaves)
      : (line.prevLeaves || line.leaves);
    if (['banks', 'overdraft'].includes(line.key)) {
      return cashLeaves.map(l => {
        const cell = `${TB}!${col}${rowIndexOf.get(l)}`;
        return line.key === 'banks' ? `IF(${cell}>0,${cell},0)` : `IF(${cell}<0,-${cell},0)`;
      }).join('+') || '0';
    }
    return leavesAll.map(l => {
      const cell = `${TB}!${col}${rowIndexOf.get(l)}`;
      return isDebitSide ? `IF(${cell}>0,${cell},0)` : `IF(${cell}<0,-${cell},0)`;
    }).join('+') || '0';
  };

  // ================= Sheet: المركز المالي (Position) =================
  const wsBS = wb.addWorksheet(N.bs);
  addHeader(wsBS, isAr ? 'قائمة المركز المالي' : 'Statement of Financial Position', 'C', `${N.settings}!B${COMPANY_ROW}`);
  wsBS.getRow(4).values = [isAr ? 'البند' : 'Line', isAr ? 'الحالي' : 'Current', isAr ? 'السابق' : 'Previous'];
  styleHeaderRow(wsBS, 4, 3);
  wsBS.getColumn(1).width = 48; wsBS.getColumn(2).width = 24; wsBS.getColumn(3).width = 24;
  wsBS.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 100 }];

  let br = 5;
  const bsCell = {}; // key → {cur, prev}
  const emitBsLine = line => {
    wsBS.getCell(br, 1).value = isAr ? line.ar : line.en;
    if (['banks', 'overdraft', 'suppliers', 'other_credit', 'receivables', 'other_debit', 'related_dr', 'related_cr'].includes(line.key)) {
      wsBS.getCell(br, 2).value = withResult({ formula: splitFormula(line, 'F') }, line.cur);
      wsBS.getCell(br, 3).value = withResult({ formula: splitFormula(line, 'C') }, line.prev);
    } else {
      wsBS.getCell(br, 2).value = withResult(ref(leafRefs(line, 'F'), { flip: line.flip }), line.cur);
      wsBS.getCell(br, 3).value = withResult(ref(prevLeafRefs(line, 'C'), { flip: line.flip }), line.prev);
    }
    wsBS.getCell(br, 2).numFmt = moneyFmt;
    wsBS.getCell(br, 3).numFmt = moneyFmt;
    wsBS.getCell(br, 1).alignment = alignText();
    bsCell[line.key] = { cur: `B${br}`, prev: `C${br}` };
    br++;
  };
  const emitBsSubtotal = (label, keys, key) => {
    wsBS.getCell(br, 1).value = label;
    const curRefs = keys.filter(k => bsCell[k]).map(k => bsCell[k].cur);
    const prevRefs = keys.filter(k => bsCell[k]).map(k => bsCell[k].prev);
    wsBS.getCell(br, 2).value = curRefs.length ? { formula: `SUM(${curRefs.join(',')})` } : 0;
    wsBS.getCell(br, 3).value = prevRefs.length ? { formula: `SUM(${prevRefs.join(',')})` } : 0;
    wsBS.getCell(br, 2).numFmt = moneyFmt; wsBS.getCell(br, 3).numFmt = moneyFmt;
    wsBS.getCell(br, 1).alignment = alignText();
    wsBS.getRow(br).font = { bold: true };
    wsBS.getCell(br, 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDDE3EA' } };
    bsCell[key] = { cur: `B${br}`, prev: `C${br}` };
    br++;
  };

  const P = state.statements.position;
  const SECTIONS = [
    ['currentAssets', isAr ? 'أصول متداولة' : 'Current assets', 'total_ca'],
    ['nonCurrentAssets', isAr ? 'أصول غير متداولة' : 'Non-current assets', 'total_nca'],
    ['currentLiabilities', isAr ? 'خصوم متداولة' : 'Current liabilities', 'total_cl'],
    ['nonCurrentLiabilities', isAr ? 'خصوم غير متداولة' : 'Non-current liabilities', 'total_ncl'],
    ['equity', isAr ? 'حقوق الملكية' : 'Equity', 'total_eq'],
  ];
  for (const [sec, title, totalKey] of SECTIONS) {
    sectionTitleRow(wsBS, br, title, 3); br++;
    const keys = [];
    for (const line of P.lines.filter(l => l.section === sec)) { emitBsLine(line); keys.push(line.key); }
    if (sec === 'equity') {
      // net profit closes equity
      wsBS.getCell(br, 1).value = isAr ? 'نتيجة الفترة' : 'Result for the period';
      wsBS.getCell(br, 2).value = withResult({ formula: 'Income!total_np_placeholder' }, P.totalEquity - keys.reduce((a, k) => a + (P.lines.find(l => l.key === k)?.cur ?? 0), 0));
      wsBS.getCell(br, 1).font = { bold: true };
      // the real formula is patched below after the Income sheet exists
      bsCell.net_profit = { cur: `B${br}`, prev: `C${br}` };
      keys.push('net_profit');
      br++;
    }
    emitBsSubtotal((isAr ? 'إجمالي ' : 'Total ') + title, keys, totalKey);
    if (sec === 'nonCurrentAssets') {
      sectionTitleRow(wsBS, br, isAr ? 'إجمالي الأصول' : 'TOTAL ASSETS', 3);
      wsBS.getCell(br, 2).value = { formula: `${bsCell.total_ca.cur}+${bsCell.total_nca.cur}` };
      wsBS.getCell(br, 3).value = { formula: `${bsCell.total_ca.prev}+${bsCell.total_nca.prev}` };
      for (let c = 2; c <= 3; c++) wsBS.getCell(br, c).numFmt = moneyFmt;
      wsBS.getRow(br).font = { bold: true };
      bsCell.total_assets = { cur: `B${br}`, prev: `C${br}` };
      br++;
    }
    if (sec === 'nonCurrentLiabilities') {
      sectionTitleRow(wsBS, br, isAr ? 'إجمالي الالتزامات' : 'TOTAL LIABILITIES', 3);
      wsBS.getCell(br, 2).value = { formula: `${bsCell.total_cl.cur}+${bsCell.total_ncl.cur}` };
      wsBS.getCell(br, 3).value = { formula: `${bsCell.total_cl.prev}+${bsCell.total_ncl.prev}` };
      for (let c = 2; c <= 3; c++) wsBS.getCell(bsCell ? br : br, c).numFmt = moneyFmt;
      wsBS.getCell(br, 2).numFmt = moneyFmt; wsBS.getCell(br, 3).numFmt = moneyFmt;
      wsBS.getRow(br).font = { bold: true };
      bsCell.total_liab = { cur: `B${br}`, prev: `C${br}` };
      br++;
    }
  }
  // balance check
  {
    wsBS.getCell(br, 1).value = isAr ? 'التحقق: الأصول − (الالتزامات + حقوق الملكية)' : 'Check: assets − (liabilities + equity)';
    wsBS.getCell(br, 2).value = withResult({
      formula: `${bsCell.total_assets.cur}-(${bsCell.total_liab.cur}+${bsCell.total_eq.cur})`,
    }, state.statements.identity.diff);
    wsBS.getCell(br, 2).numFmt = moneyFmt;
    wsBS.getCell(br, 1).alignment = alignText();
    wsBS.getRow(br).font = { bold: true, italic: true };
    br++;
  }
  polishTable(wsBS, 5, br - 1, 3);
  styleTotals(wsBS, br - 1, 3);
  footerNote(wsBS, br + 1, 3, isAr
    ? 'ملخص: المركز المالي وفق التصنيف v8 — الأصول المتداولة وغير المتداولة، الالتزامات، وحقوق الملكية مقفلة بنتيجة الفترة.'
    : 'Summary: financial position per the v8 classification — current/non-current assets, liabilities, and equity closed with the period result.');
  setupPrint(wsBS);

  // ================= Sheet: قائمة الدخل (Income) =================
  const wsIS = wb.addWorksheet(N.is);
  addHeader(wsIS, isAr ? 'قائمة الدخل (متعددة الخطوات)' : 'Income Statement (multi-step)', 'C', `${N.settings}!B${COMPANY_ROW}`);
  wsIS.getRow(4).values = [isAr ? 'البند' : 'Line', isAr ? 'الحالي' : 'Current', isAr ? 'السابق' : 'Previous'];
  styleHeaderRow(wsIS, 4, 3);
  wsIS.getColumn(1).width = 48; wsIS.getColumn(2).width = 24; wsIS.getColumn(3).width = 24;
  wsIS.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 100 }];

  const INC = state.statements.income;
  let ir = 5;
  const isCell = {};
  const emitIsLine = line => {
    wsIS.getCell(ir, 1).value = isAr ? line.ar : line.en;
    wsIS.getCell(ir, 2).value = withResult(ref(leafRefs(line, 'F'), { flip: line.flip }), line.cur);
    wsIS.getCell(ir, 3).value = withResult(ref(prevLeafRefs(line, 'C'), { flip: line.flip }), line.prev);
    wsIS.getCell(ir, 2).numFmt = moneyFmt; wsIS.getCell(ir, 3).numFmt = moneyFmt;
    wsIS.getCell(ir, 1).alignment = alignText();
    isCell[line.key] = { cur: `B${ir}`, prev: `C${ir}` };
    ir++;
  };
  const emitIsAgg = (label, formula, result, key, bold = false) => {
    wsIS.getCell(ir, 1).value = label;
    wsIS.getCell(ir, 2).value = withResult({ formula }, result);
    wsIS.getCell(ir, 3).value = 0; // previous mirrors patched below
    wsIS.getCell(ir, 2).numFmt = moneyFmt; wsIS.getCell(ir, 3).numFmt = moneyFmt;
    wsIS.getCell(ir, 1).alignment = alignText();
    if (bold) wsIS.getRow(ir).font = { bold: true };
    isCell[key] = { cur: `B${ir}`, prev: `C${ir}` };
    ir++;
  };

  sectionTitleRow(wsIS, ir, isAr ? 'الإيرادات' : 'Revenue', 3); ir++;
  for (const line of INC.lines.filter(l => ['revenue', 'rent_rev', 'other_rev'].includes(l.key))) emitIsLine(line);
  emitIsAgg(isAr ? 'إجمالي الإيرادات' : 'Total revenue',
    ['revenue', 'rent_rev', 'other_rev'].filter(k => isCell[k]).map(k => isCell[k].cur).join('+'),
    INC.revenue, 'total_rev', true);
  emitIsAgg(isAr ? 'إجمالي الإيرادات (سابق)' : 'Total revenue (previous)',
    ['revenue', 'rent_rev', 'other_rev'].filter(k => isCell[k]).map(k => isCell[k].prev).join('+'),
    INC.revenuePrev, 'total_rev_prev');

  sectionTitleRow(wsIS, ir, isAr ? 'التكاليف المباشرة والتشغيلية' : 'Direct & Operating Costs', 3); ir++;
  for (const line of INC.lines.filter(l => ['purchases', 'op_exp'].includes(l.key))) emitIsLine(line);
  emitIsAgg(isAr ? 'مجمل الربح' : 'Gross profit',
    `${isCell.total_rev.cur}-(${['purchases', 'op_exp'].filter(k => isCell[k]).map(k => isCell[k].cur).join('+')})`,
    INC.grossProfit, 'gross_profit', true);
  emitIsAgg(isAr ? 'نسبة مجمل الربح' : 'Gross margin %',
    isCell.total_rev.cur ? `IF(${isCell.total_rev.cur}=0,0,${isCell.gross_profit.cur}/${isCell.total_rev.cur})` : 0,
    INC.grossMargin || 0, 'gross_margin_pct');
  wsIS.getCell(isCell.gross_margin_pct.cur.replace('B', ''), 2).numFmt = '0.0%';

  sectionTitleRow(wsIS, ir, isAr ? 'المصاريف تحت مجمل الربح' : 'Below Gross Profit', 3); ir++;
  for (const line of INC.lines.filter(l => ['admin_exp', 'advertising', 'financing'].includes(l.key))) emitIsLine(line);
  emitIsAgg(isAr ? 'صافي ربح الفترة' : 'Net profit for the period',
    `${isCell.gross_profit.cur}-(${['admin_exp', 'advertising', 'financing'].filter(k => isCell[k]).map(k => isCell[k].cur).join('+')})`,
    INC.netProfit, 'net_profit', true);
  emitIsAgg(isAr ? 'نسبة صافي الربح' : 'Net margin %',
    isCell.total_rev.cur ? `IF(${isCell.total_rev.cur}=0,0,${isCell.net_profit.cur}/${isCell.total_rev.cur})` : 0,
    INC.netMargin || 0, 'net_margin_pct');
  wsIS.getCell(isCell.net_margin_pct.cur.replace('B', ''), 2).numFmt = '0.0%';

  polishTable(wsIS, 5, ir - 1, 3);
  styleTotals(wsIS, ir - 1, 3);
  footerNote(wsIS, ir + 1, 3, isAr
    ? 'ملخص: قائمة الدخل متعددة الخطوات — مجمل الربح (الإيرادات − التكلفة المباشرة والتشغيل) ثم صافي ربح الفترة بعد المصاريف الإدارية والدعاية والتمويل.'
    : 'Summary: multi-step income statement — gross profit (revenue − direct & operating costs), then net profit after admin, advertising and financing expenses.');
  setupPrint(wsIS);

  // patch the equity net-profit row to reference the Income sheet
  {
    const wsBSx = wb.getWorksheet(N.bs);
    const npCell = bsCell.net_profit;
    if (npCell) {
      wsBSx.getCell(npCell.cur).value = withResult({
        formula: `${N.is}!${isCell.net_profit.cur}`,
      }, INC.netProfit);
      // previous column: prior net profit from the model (a live prior P&L
      // needs a prior TB; the model carries the computed prior figure)
      wsBSx.getCell(npCell.prev).value = INC.prevNetProfit || 0;
    }
  }

  // ================= Sheet: التغيرات في حقوق الملكية =================
  {
    const wsEq = wb.addWorksheet(N.eq);
    addHeader(wsEq, isAr ? 'قائمة التغيرات في حقوق الملكية' : 'Statement of Changes in Equity', 'C', `${N.settings}!B${COMPANY_ROW}`);
    wsEq.getRow(4).values = [isAr ? 'البند' : 'Line', isAr ? 'الحالي' : 'Current', isAr ? 'السابق' : 'Previous'];
    styleHeaderRow(wsEq, 4, 3);
    wsEq.getColumn(1).width = 48; wsEq.getColumn(2).width = 24; wsEq.getColumn(3).width = 24;
    const eq = state.statements.equity;
    const BSNAME = N.bs;
    const rows = [
      [isAr ? 'رأس المال' : 'Capital', 'capital'],
      [isAr ? 'الأرباح والخسائر المدورة' : 'Retained earnings', 'retained'],
      [isAr ? 'الاحتياطيات' : 'Reserves', 'reserves'],
      [isAr ? 'تسويات سنوات سابقة' : 'Prior-year adjustments', 'prior_adj'],
    ];
    let er = 5;
    const eqRefs = [];
    for (const [label, key] of rows) {
      wsEq.getCell(er, 1).value = label;
      const cell = bsCell[key];
      wsEq.getCell(er, 2).value = cell ? { formula: `${BSNAME}!${cell.cur}` } : 0;
      wsEq.getCell(er, 3).value = cell ? { formula: `${BSNAME}!${cell.prev}` } : 0;
      for (let c = 2; c <= 3; c++) wsEq.getCell(er, c).numFmt = moneyFmt;
      wsEq.getCell(er, 1).alignment = alignText();
      if (cell) eqRefs.push(`${BSNAME}!${cell.cur}`);
      er++;
    }
    wsEq.getCell(er, 1).value = isAr ? 'نتيجة الفترة' : 'Result for the period';
    wsEq.getCell(er, 2).value = withResult({ formula: `${N.is}!${isCell.net_profit.cur}` }, INC.netProfit);
    wsEq.getCell(er, 3).value = INC.prevNetProfit || 0;
    wsEq.getCell(er, 2).numFmt = moneyFmt; wsEq.getCell(er, 3).numFmt = moneyFmt;
    er++;
    wsEq.getCell(er, 1).value = isAr ? 'إجمالي حقوق الملكية' : 'Total equity';
    wsEq.getCell(er, 2).value = withResult({
      formula: `SUM(${[...eqRefs, `B${er - 1}`].join(',')})`,
    }, P.totalEquity);
    wsEq.getCell(er, 3).value = withResult({ formula: `${BSNAME}!${bsCell.total_eq.prev}` }, P.totalEquityPrev);
    wsEq.getCell(er, 2).numFmt = moneyFmt; wsEq.getCell(er, 3).numFmt = moneyFmt;
    wsEq.getRow(er).font = { bold: true };
    styleTotals(wsEq, er, 3);
    footerNote(wsEq, er + 2, 3, isAr
      ? 'ملخص: حقوق الملكية تشمل نتيجة الفترة — الإجمالي يطابق ورقة المركز المالي.'
      : 'Summary: equity includes the period result — the total ties to the Position sheet.');
    setupPrint(wsEq);
  }

  // ================= Sheet: التدفقات النقدية =================
  {
    const wsCF = wb.addWorksheet(N.cf);
    addHeader(wsCF, isAr ? 'قائمة التدفقات النقدية (طريقة غير مباشرة مبسطة)' : 'Cash Flows (simplified indirect)', 'C', `${N.settings}!B${COMPANY_ROW}`);
    wsCF.getRow(4).values = [isAr ? 'البند' : 'Line', isAr ? 'القيمة' : 'Amount'];
    styleHeaderRow(wsCF, 4, 2);
    wsCF.getColumn(1).width = 52; wsCF.getColumn(2).width = 24;
    const BSNAME = N.bs;
    const ISNAME = N.is;
    let cr = 5;
    const cfRow = (label, formula, result) => {
      wsCF.getCell(cr, 1).value = label;
      wsCF.getCell(cr, 2).value = withResult({ formula }, result);
      wsCF.getCell(cr, 2).numFmt = moneyFmt;
      wsCF.getCell(cr, 1).alignment = alignText();
      cr++;
    };
    const delta = key => {
      const l = P.lines.find(x => x.key === key) || { cur: 0, prev: 0 };
      const cell = bsCell[key];
      return { f: cell ? `${BSNAME}!${cell.cur}-${BSNAME}!${cell.prev}` : '0', v: l.cur - l.prev };
    };
    cfRow(isAr ? 'صافي ربح الفترة' : 'Net profit', `${ISNAME}!${isCell.net_profit.cur}`, INC.netProfit);
    const recv = delta('receivables');
    cfRow(isAr ? '(التغير في العملاء)' : '(Change in receivables)', `-(${recv.f})`, -recv.v);
    const wipD = delta('wip');
    cfRow(isAr ? '(التغير في أعمال تحت التنفيذ)' : '(Change in WIP)', `-(${wipD.f})`, -wipD.v);
    const supD = delta('suppliers');
    cfRow(isAr ? 'التغير في الموردين' : 'Change in suppliers', `(${supD.f})`, supD.v);
    const banks = delta('banks');
    const od = delta('overdraft');
    cfRow(isAr ? 'صافي التغير في النقد والمكشوف (تقريبي)' : 'Net change in cash & overdraft (approx.)',
      `(${banks.f})+(${od.f})`, (banks.v + od.v));
    styleTotals(wsCF, cr - 1, 2);
    footerNote(wsCF, cr + 1, 2, isAr
      ? 'ملخص: طريقة غير مباشرة مبسطة — نتيجة الفترة مع تسويات رأس المال العامل (تقريبي لأغراض العرض).'
      : 'Summary: simplified indirect method — net profit adjusted for working-capital movements (approximate, for presentation).');
    setupPrint(wsCF);
  }

  // ================= Sheet: النسب المالية =================
  {
    const wsR = wb.addWorksheet(N.ratios);
    addHeader(wsR, isAr ? 'تحليل النسب المالية' : 'Financial Ratio Analysis', 'F', `${N.settings}!B${COMPANY_ROW}`);
    wsR.getRow(4).values = [
      isAr ? 'النسبة' : 'Ratio', isAr ? 'المعادلة' : 'Formula', isAr ? 'الفترة الحالية' : 'Current',
      isAr ? 'الفترة السابقة' : 'Previous', isAr ? 'المعيار' : 'Benchmark', isAr ? 'التقييم' : 'Status',
    ];
    styleHeaderRow(wsR, 4, 6);
    wsR.getColumn(1).width = 32; wsR.getColumn(2).width = 36;
    wsR.getColumn(3).width = 16; wsR.getColumn(4).width = 16; wsR.getColumn(5).width = 12; wsR.getColumn(6).width = 12;
    const BSNAME = N.bs;
    const ISNAME = N.is;
    const sRef = key => `${BSNAME}!${bsCell[key].cur}`;
    const sPrev = key => `${BSNAME}!${bsCell[key].prev}`;
    const iRef = key => `${ISNAME}!${isCell[key].cur}`;
    const iPrev = key => `${ISNAME}!${isCell[key].prev}`;

    const F = {
      current_ratio: [`IF(${sRef('total_cl')}=0,"—",${sRef('total_ca')}/${sRef('total_cl')})`,
                      `IF(${sPrev('total_cl')}=0,"—",${sPrev('total_ca')}/${sPrev('total_cl')})`],
      quick_ratio: [`IF(${sRef('total_cl')}=0,"—",(${sRef('total_ca')}-${sRef('wip')})/${sRef('total_cl')})`,
                    `IF(${sPrev('total_cl')}=0,"—",(${sPrev('total_ca')}-${sPrev('wip')})/${sPrev('total_cl')})`],
      cash_ratio: [`IF(${sRef('total_cl')}=0,"—",${sRef('banks')}/${sRef('total_cl')})`,
                   `IF(${sPrev('total_cl')}=0,"—",${sPrev('banks')}/${sPrev('total_cl')})`],
      wip_turnover: [`IF(${sRef('wip')}=0,"—",(${iRef('total_rev')}-${iRef('gross_profit')})/${sRef('wip')})`, null],
      collection_days: [`IF(${iRef('total_rev')}=0,"—",${sRef('receivables')}/${iRef('total_rev')}*365)`, null],
      debt_to_assets: [`IF(${sRef('total_assets')}=0,"—",${sRef('total_liab')}/${sRef('total_assets')})`,
                       `IF(${sPrev('total_assets')}=0,"—",${sPrev('total_liab')}/${sPrev('total_assets')})`],
      debt_to_equity: [`IF(${sRef('total_eq')}=0,"—",${sRef('total_liab')}/${sRef('total_eq')})`,
                       `IF(${sPrev('total_eq')}=0,"—",${sPrev('total_liab')}/${sPrev('total_eq')})`],
      equity_multiplier: [`IF(${sRef('total_eq')}=0,"—",${sRef('total_assets')}/${sRef('total_eq')})`,
                          `IF(${sPrev('total_eq')}=0,"—",${sPrev('total_assets')}/${sPrev('total_eq')})`],
      lt_debt_to_equity: [bsCell.loans_lt ? `IF(${sRef('total_eq')}=0,"—",${sRef('loans_lt')}/${sRef('total_eq')})` : null,
                          bsCell.loans_lt ? `IF(${sPrev('total_eq')}=0,"—",${sPrev('loans_lt')}/${sPrev('total_eq')})` : null],
      gross_margin: [`IF(${iRef('total_rev')}=0,"—",${iRef('gross_profit')}/${iRef('total_rev')})`, null],
      net_margin: [`IF(${iRef('total_rev')}=0,"—",${iRef('net_profit')}/${iRef('total_rev')})`, null],
      roe: [`IF(${sRef('total_eq')}=0,"—",${iRef('net_profit')}/${sRef('total_eq')})`, null],
      expense_ratio: [`IF(${iRef('total_rev')}=0,"—",(${iRef('total_rev')}-${iRef('gross_profit')})/${iRef('total_rev')})`, null],
    };
    const DIRS = Object.fromEntries(ratioDefs.map(d => [d.key, d.dir]));
    const ST = { ok: isAr ? 'سليم' : 'OK', watch: isAr ? 'متابعة' : 'Watch', issue: isAr ? 'مشكلة' : 'Issue', na: '—' };
    let rr = 5;
    let lastSection = null;
    for (const row of state.ratios) {
      if (row.sectionAr && row.sectionAr !== lastSection) {
        sectionTitleRow(wsR, rr, isAr ? row.sectionAr : row.sectionEn, 6); rr++;
        lastSection = row.sectionAr;
      }
      wsR.getCell(rr, 1).value = isAr ? row.ar : row.en;
      wsR.getCell(rr, 2).value = isAr ? row.formulaAr : row.formulaEn;
      const f = F[row.key];
      wsR.getCell(rr, 3).value = f && f[0] ? { formula: f[0] } : (Number.isFinite(row.actual) ? row.actual : '—');
      wsR.getCell(rr, 4).value = f && f[1] ? { formula: f[1] } : (Number.isFinite(row.previous) ? row.previous : '—');
      wsR.getCell(rr, 5).value = { formula: `${N.settings}!B${benchRow[row.key]}` };
      // status formula for current column
      if (f && f[0]) {
        const dRef = `E${rr}`;
        wsR.getCell(rr, 6).value = DIRS[row.key] === 'up'
          ? { formula: `IF(${N.settings}!B${tbBalRowActual}="FALSE","${ST.na}",IF(NOT(ISNUMBER(C${rr})),"${ST.na}",IF(C${rr}>=${dRef},"${ST.ok}",IF(C${rr}>=${dRef}*0.8,"${ST.watch}","${ST.issue}"))))` }
          : { formula: `IF(${N.settings}!B${tbBalRowActual}="FALSE","${ST.na}",IF(NOT(ISNUMBER(C${rr})),"${ST.na}",IF(C${rr}<=${dRef},"${ST.ok}",IF(C${rr}<=${dRef}*1.2,"${ST.watch}","${ST.issue}"))))` };
      } else {
        wsR.getCell(rr, 6).value = ST[row.status] ?? ST.na;
      }
      for (const c of [3, 4]) wsR.getCell(rr, c).numFmt = row.fmt === 'pct' ? '0.0%' : row.fmt === 'days' ? '#,##0' : '0.00';
      wsR.getCell(rr, 1).alignment = alignText();
      const fillFor = row.status === 'ok' ? 'FFE2F2E2' : row.status === 'watch' ? 'FFFDF1D8' : row.status === 'issue' ? 'FFFBE4E2' : null;
      if (fillFor) wsR.getCell(rr, 6).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillFor } };
      rr++;
    }
    polishTable(wsR, 5, rr - 1, 6);
    footerNote(wsR, rr + 1, 6, isAr
      ? 'ملخص: النسب وفق أقسام v8 (السيولة، النشاط، الرفع البنكي، الربحية) — مقارنة بالفترة السابقة ومعايير البنك.'
      : 'Summary: ratios per v8 sections (liquidity, activity, bank leverage, profitability) — compared to the previous period and bank benchmarks.');
    wsR.pageSetup.orientation = 'landscape';
    setupPrint(wsR, true);
  }

  // ================= Sheets: مقارنة المركز المالي + مقارنة الإيرادات =================
  const hasComparison = Boolean(state.yoy && state.yoy.length && prevTb !== undefined);
  {
    const wsPC = wb.addWorksheet(N.pc);
    addHeader(wsPC, isAr ? 'مقارنة بنود المركز المالي الرئيسية' : 'Key Position Lines Comparison', 'E', `${N.settings}!B${COMPANY_ROW}`);
    wsPC.getRow(4).values = [isAr ? 'البند' : 'Line', isAr ? 'الحالي' : 'Current', isAr ? 'السابق' : 'Previous', isAr ? 'التغير' : 'Variance', '%'];
    styleHeaderRow(wsPC, 4, 5);
    wsPC.getColumn(1).width = 40; wsPC.getColumn(2).width = 18; wsPC.getColumn(3).width = 18;
    wsPC.getColumn(4).width = 18; wsPC.getColumn(5).width = 10;
    const BSNAME = N.bs;
    let pcr = 5;
    for (const line of P.lines.filter(l => l.section !== 'equity')) {
      const cell = bsCell[line.key];
      wsPC.getCell(pcr, 1).value = isAr ? line.ar : line.en;
      wsPC.getCell(pcr, 2).value = cell ? { formula: `${BSNAME}!${cell.cur}` } : line.cur;
      wsPC.getCell(pcr, 3).value = cell ? { formula: `${BSNAME}!${cell.prev}` } : line.prev;
      wsPC.getCell(pcr, 4).value = { formula: `B${pcr}-C${pcr}` };
      wsPC.getCell(pcr, 5).value = { formula: `IF(C${pcr}=0,"n/m",(B${pcr}-C${pcr})/ABS(C${pcr}))` };
      wsPC.getCell(pcr, 5).numFmt = '0.0%;@';
      for (let c = 2; c <= 4; c++) wsPC.getCell(pcr, c).numFmt = moneyFmt;
      wsPC.getCell(pcr, 1).alignment = alignText();
      pcr++;
    }
    polishTable(wsPC, 5, pcr - 1, 5);
    footerNote(wsPC, pcr + 1, 5, isAr
      ? 'ملخص: مقارنة بنود المركز المالي الرئيسية بين الفترتين — الحالي مقابل السابق مع نسبة التغير.'
      : 'Summary: key position lines compared across periods — current vs previous with variance percentage.');
    setupPrint(wsPC);
  }
  {
    const wsIC = wb.addWorksheet(N.ic);
    addHeader(wsIC, isAr ? 'مقارنة الإيرادات والتكاليف والمصاريف' : 'Revenue, Costs & Expenses Comparison', 'E', `${N.settings}!B${COMPANY_ROW}`);
    wsIC.getRow(4).values = [isAr ? 'البند' : 'Line', isAr ? 'الحالي' : 'Current', isAr ? 'السابق' : 'Previous', isAr ? 'التغير' : 'Variance', '%'];
    styleHeaderRow(wsIC, 4, 5);
    wsIC.getColumn(1).width = 40; wsIC.getColumn(2).width = 18; wsIC.getColumn(3).width = 18;
    wsIC.getColumn(4).width = 18; wsIC.getColumn(5).width = 10;
    const ISNAME = N.is;
    let icr = 5;
    const icRow = (label, curF, curV, prevF, prevV) => {
      wsIC.getCell(icr, 1).value = label;
      wsIC.getCell(icr, 2).value = withResult({ formula: curF }, curV);
      wsIC.getCell(icr, 3).value = withResult({ formula: prevF }, prevV);
      wsIC.getCell(icr, 4).value = { formula: `B${icr}-C${icr}` };
      wsIC.getCell(icr, 5).value = { formula: `IF(C${icr}=0,"n/m",(B${icr}-C${icr})/ABS(C${icr}))` };
      wsIC.getCell(icr, 5).numFmt = '0.0%;@';
      for (let c = 2; c <= 4; c++) wsIC.getCell(icr, c).numFmt = moneyFmt;
      wsIC.getCell(icr, 1).alignment = alignText();
      icr++;
    };
    const prevByKey = key => {
      const l = INC.lines.find(x => x.key === key);
      return l ? (l.prev ?? 0) : 0;
    };
    for (const key of ['revenue', 'rent_rev']) {
      const l = INC.lines.find(x => x.key === key);
      if (l) icRow(isAr ? l.ar : l.en, `${ISNAME}!${isCell[key].cur}`, l.cur, `${ISNAME}!${isCell[key].prev}`, l.prev);
    }
    icRow(isAr ? 'إجمالي الإيرادات' : 'Total revenue', `${ISNAME}!${isCell.total_rev.cur}`, INC.revenue, `${ISNAME}!${isCell.total_rev_prev.cur}`, INC.revenuePrev);
    icRow(isAr ? 'تكلفة النشاط والمشتريات' : 'Cost of activity and purchases', `${ISNAME}!${isCell.purchases.cur}`, INC.purchases, `${ISNAME}!${isCell.purchases.prev}`, INC.prev.purchases);
    icRow(isAr ? 'مصاريف التشغيل' : 'Operating expenses', `${ISNAME}!${isCell.op_exp.cur}`, INC.opExpenses, `${ISNAME}!${isCell.op_exp.prev}`, INC.prev.opExpenses);
    icRow(isAr ? 'مجمل الربح' : 'Gross profit', `${ISNAME}!${isCell.gross_profit.cur}`, INC.grossProfit, `C5-C6-C7`, INC.prevGrossProfit);
    icRow(isAr ? 'مصاريف إدارية وعمومية' : 'Administrative & general expenses', `${ISNAME}!${isCell.admin_exp.cur}`, INC.adminExpenses, `${ISNAME}!${isCell.admin_exp.prev}`, INC.prev.adminExpenses);
    icRow(isAr ? 'مصاريف دعاية وإعلان' : 'Advertising and publicity expenses', `${ISNAME}!${isCell.advertising.cur}`, INC.advertising, `${ISNAME}!${isCell.advertising.prev}`, INC.prev.advertising);
    icRow(isAr ? 'مصاريف تمويل' : 'Financing expenses', `${ISNAME}!${isCell.financing.cur}`, INC.financing, `${ISNAME}!${isCell.financing.prev}`, INC.prev.financing);
    icRow(isAr ? 'صافي ربح الفترة' : 'Net profit for the period', `${ISNAME}!${isCell.net_profit.cur}`, INC.netProfit, `C8-C9-C10-C11`, INC.prevNetProfit);
    polishTable(wsIC, 5, icr - 1, 5);
    footerNote(wsIC, icr + 1, 5, isAr
      ? 'ملخص: مقارنة الإيرادات والتكاليف والمصاريف الخمسة بين الفترتين — تُملأ قيم الفترة السابقة عند اختيار ميزان ثانٍ للمقارنة.'
      : 'Summary: revenue, costs and the five expense lines compared across periods — previous values populate when a second Trial Balance is selected.');
    setupPrint(wsIC);
  }

  // ================= Sheet: الإيضاحات (21 Notes) =================
  {
    const wsN = wb.addWorksheet(N.notes);
    addHeader(wsN, isAr ? 'الإيضاحات المتممة للقوائم المالية' : 'Notes to the Financial Statements', 'C', `${N.settings}!B${COMPANY_ROW}`);
    const notes = state.notes
      || ((typeof buildNotes !== 'undefined' ? buildNotes : require('./notes.js').buildNotes)(state.statements, tb, isAr ? 'ar' : 'en'));
    let nr = 5;
    for (const note of notes) {
      wsN.getCell(nr, 1).value = isAr ? note.ar : note.en;
      wsN.getCell(nr, 1).font = { bold: true, size: 11, color: { argb: C_COBALT } };
      nr++;
      if (note.schedule) {
        const sched = note.schedule;
        const heads = isAr
          ? ['فئة الأصول', 'تكلفة أول المدة', 'إضافات', 'استبعاد', 'التكلفة نهاية المدة',
             'مجمع الإهلاك أول المدة', 'إهلاك الفترة', 'إهلاك الاستبعاد', 'مجمع الإهلاك نهاية المدة', 'صافي القيمة الدفترية']
          : ['Asset class', 'Opening cost', 'Additions', 'Disposals', 'Closing cost',
             'Opening depr.', 'Period depr.', 'Depr. disposals', 'Closing depr.', 'Net book value'];
        heads.forEach((h, i) => { wsN.getCell(nr, i + 1).value = h; });
        styleHeaderRow(wsN, nr, 10);
        nr++;
        for (const row2 of [...sched.rows, sched.total]) {
          wsN.getCell(nr, 1).value = isAr ? row2.cls.ar : row2.cls.en;
          const vals = [row2.openingCost, row2.additions, row2.disposals, row2.closingCost,
            row2.openingDep, row2.periodDepreciation, row2.depDisposals, row2.closingDep, row2.netBookValue];
          vals.forEach((v, i) => {
            wsN.getCell(nr, i + 2).value = v;
            wsN.getCell(nr, i + 2).numFmt = moneyFmt;
          });
          if (row2.cls.key === 'total') wsN.getRow(nr).font = { bold: true };
          nr++;
        }
      } else if (note.breakdown) {
        for (const b of note.breakdown) {
          wsN.getCell(nr, 1).value = isAr ? b.ar : b.en;
          wsN.getCell(nr, 2).value = b.cur;
          wsN.getCell(nr, 2).numFmt = moneyFmt;
          nr++;
        }
        wsN.getCell(nr, 1).value = isAr ? 'الإجمالي' : 'Total';
        wsN.getCell(nr, 2).value = note.current;
        wsN.getCell(nr, 2).numFmt = moneyFmt;
        wsN.getRow(nr).font = { bold: true };
        nr++;
      } else if (note.items && note.items.length) {
        for (const item of note.items.slice(0, 80)) {
          wsN.getCell(nr, 1).value = item.code;
          wsN.getCell(nr, 2).value = item.name;
          wsN.getCell(nr, 3).value = item.balance;
          wsN.getCell(nr, 3).numFmt = moneyFmt;
          nr++;
        }
        wsN.getCell(nr, 2).value = isAr ? 'الإجمالي' : 'Total';
        wsN.getCell(nr, 3).value = note.current;
        wsN.getCell(nr, 3).numFmt = moneyFmt;
        wsN.getRow(nr).font = { bold: true };
        nr++;
      }
      nr++; // blank separator
    }
    wsN.getColumn(1).width = 18; wsN.getColumn(2).width = 42; wsN.getColumn(3).width = 18;
    footerNote(wsN, nr + 1, 3, isAr
      ? 'ملخص: 21 إيضاحاً مطابقاً 1-to-1 لبنود المركز المالي وقائمة الدخل — يشمل إيضاح (5) لجدول حركة الأصول الثابتة ومجمع الإهلاك.'
      : 'Summary: 21 notes matching 1-to-1 the position statement and income statement lines — including Note (5) fixed-assets & accumulated-depreciation roll-forward.');
    setupPrint(wsN);
  }

  // ================= Sheet: الملخص التنفيذي (Executive Summary) =================
  {
    const wsD = wb.addWorksheet(N.exec);
    wsD.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 95 }];
    wsD.getColumn(1).width = 4;
    for (let c = 2; c <= 11; c++) wsD.getColumn(c).width = 15;
    const BSNAME = N.bs;
    const ISNAME = N.is;

    wsD.mergeCells('B2:K4');
    const banner = wsD.getCell('B2');
    banner.value = { formula: `IF(${N.settings}!B${COMPANY_ROW}="","${isAr ? 'تقرير ميزان المالي' : 'MIZAN Financial Report'}",${N.settings}!B${COMPANY_ROW})` };
    banner.font = { bold: true, size: 20, color: { argb: 'FFFFFFFF' } };
    banner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C_CHARCOAL } };
    banner.alignment = { horizontal: 'center', vertical: 'middle' };
    wsD.mergeCells('B5:K5');
    const sub = wsD.getCell('B5');
    sub.value = (isAr ? 'الملخص التنفيذي' : 'Executive Summary') + ' — ' + (state.period || '');
    sub.font = { size: 12, color: { argb: 'FFFFFFFF' } };
    sub.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C_COBALT } };
    sub.alignment = { horizontal: 'center', vertical: 'middle' };
    wsD.mergeCells('B6:K6');
    const pill = wsD.getCell('B6');
    pill.value = { formula: `IF(${N.settings}!B${tbBalRowActual}="TRUE","${isAr ? '✓ ميزان متوازن' : '✓ Trial balance balanced'}","${isAr ? '✗ غير متوازن' : '✗ Unbalanced'}")` };
    pill.font = { bold: true, size: 11, color: { argb: tbBalanced ? 'FF0F766E' : 'FFDC2626' } };
    pill.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: tbBalanced ? 'FFDCFCE7' : 'FFFEE2E2' } };
    pill.alignment = { horizontal: 'center', vertical: 'middle' };

    // 8 KPI cards (2 rows × 4): B-C, E-F, H-I, K-L pattern → we use 4 columns of 2
    const kpis = [
      { label: isAr ? 'إجمالي الأصول' : 'Total assets', f: `${BSNAME}!${bsCell.total_assets.cur}`, fmt: moneyFmt },
      { label: isAr ? 'إجمالي الالتزامات' : 'Total liabilities', f: `${BSNAME}!${bsCell.total_liab.cur}`, fmt: moneyFmt },
      { label: isAr ? 'إجمالي حقوق الملكية' : 'Total equity', f: `${BSNAME}!${bsCell.total_eq.cur}`, fmt: moneyFmt },
      { label: isAr ? 'نسبة التداول' : 'Current ratio', f: `${BSNAME}!${bsCell.total_ca.cur}/${BSNAME}!${bsCell.total_cl.cur}`, fmt: '0.00' },
      { label: isAr ? 'إجمالي الإيرادات' : 'Total revenue', f: `${ISNAME}!${isCell.total_rev.cur}`, fmt: moneyFmt },
      { label: isAr ? 'إجمالي التكاليف والمصروفات' : 'Total costs & expenses', f: `(${ISNAME}!${isCell.total_rev.cur}-${ISNAME}!${isCell.gross_profit.cur})`, fmt: moneyFmt },
      { label: isAr ? 'مجمل الربح' : 'Gross profit', f: `${ISNAME}!${isCell.gross_profit.cur}`, fmt: moneyFmt },
      { label: isAr ? 'صافي ربح الفترة' : 'Net profit', f: `${ISNAME}!${isCell.net_profit.cur}`, fmt: moneyFmt },
    ];
    const cardFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    const cardBorder = { style: 'thin', color: { argb: 'FFCBD5E1' } };
    const starts = ['B', 'E', 'H', 'K'];
    kpis.forEach((kp, i) => {
      const rowBase = i < 4 ? 8 : 13;
      const col = starts[i % 4];
      const next = String.fromCharCode(col.charCodeAt(0) + 1);
      wsD.mergeCells(col + (rowBase + 1) + ':' + next + (rowBase + 1));
      wsD.mergeCells(col + (rowBase + 2) + ':' + next + (rowBase + 2));
      const labelCell = wsD.getCell(col + (rowBase + 1));
      labelCell.value = kp.label;
      labelCell.font = { size: 9, color: { argb: 'FF64748B' }, bold: true };
      labelCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      const valueCell = wsD.getCell(col + (rowBase + 2));
      valueCell.value = { formula: kp.f };
      valueCell.numFmt = kp.fmt;
      valueCell.font = { bold: true, size: 15, color: { argb: C_COBALT } };
      valueCell.alignment = { horizontal: 'center', vertical: 'middle' };
      for (const cc of [col, next]) {
        for (const rw of [rowBase + 1, rowBase + 2]) {
          wsD.getCell(cc + rw).fill = cardFill;
          wsD.getCell(cc + rw).border = { top: cardBorder, left: cardBorder, right: cardBorder, bottom: cardBorder };
        }
      }
    });
    wsD.getRow(9).height = 18; wsD.getRow(10).height = 28;
    wsD.getRow(14).height = 18; wsD.getRow(15).height = 28;
    wsD.pageSetup = { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  }

  // ---- final sheet order (v8: executive first, data last) ----
  const ORDER = [
    isAr ? 'الملخص التنفيذي' : 'Executive Summary',
    N.bs,
    N.is,
    isAr ? 'التغيرات في حقوق الملكية' : 'Changes in Equity',
    isAr ? 'التدفقات النقدية' : 'Cash Flows',
    isAr ? 'النسب المالية' : 'Ratios',
    isAr ? 'مقارنة المركز المالي' : 'Position Comparison',
    isAr ? 'مقارنة الإيرادات والمصاريف' : 'Revenue & Expenses Comparison',
    isAr ? 'الإيضاحات' : 'Notes',
    N.tb,
    isAr ? 'الميزان السابق' : 'Previous TB',
    isAr ? 'المعايير والإعدادات' : 'Settings',
  ];
  ORDER.forEach((name, i) => {
    const ws = wb.getWorksheet(name);
    if (ws) ws.orderNo = i + 1;
  });

  return { wb, structure: { totalsRow, bsCell, isCell, benchRow, tbBalanced, yoyRow, companyRow: COMPANY_ROW } };
}

// ---- formula audit (syntax guard + self-reference + SUM arity) ----
function parensBalanced(fx) {
  const stripped = String(fx).replace(/"[^"]*"/g, '');
  let d = 0;
  for (const ch of stripped) {
    if (ch === '(') d++;
    else if (ch === ')') { d--; if (d < 0) return false; }
  }
  return d === 0;
}

function auditWorkbook(wbResult) {
  const problems = [];
  const wb = wbResult.wb;
  const sheetNames = new Set(wb.worksheets.map(w => w.name));
  const refRe = /(?:'([^']+)'|([A-Za-z_\u0600-\u06FF][A-Za-z0-9_\u0600-\u06FF ]*))!(\$?[A-Z]{1,3}\$?\d+)/g;
  wb.worksheets.forEach(ws => {
    ws.eachRow((row, rowNum) => {
      row.eachCell((cell, colNum) => {
        const v = cell.value;
        const addr = ws.getCell(rowNum, colNum).address.replace(/\$/g, '');
        if (v && v.formula !== undefined) {
          const fx = String(v.formula);
          if (!fx.trim()) problems.push(`${ws.name}!${addr}: empty formula`);
          else {
            if (fx.length > 8192) problems.push(`${ws.name}!${addr}: formula exceeds 8192 chars (${fx.length})`);
            if (!parensBalanced(fx)) problems.push(`${ws.name}!${addr}: unbalanced parentheses`);
          }
          if (fx.length > 8192) return;
          // (1) self-reference: same-sheet refs only
          const local = fx.replace(/'[^']+'!\$?[A-Z]{1,3}\$?\d+/g, 'X')
                         .replace(/[A-Za-z_\u0600-\u06FF][A-Za-z0-9_\u0600-\u06FF ]*!\$?[A-Z]{1,3}\$?\d+/g, 'X')
                         .replace(/\$([A-Z]{1,3})\$?(\d+)/g, '$1$2');
          const selfRe = new RegExp('(?<![A-Z0-9$])' + addr + '(?![0-9])', 'i');
          if (selfRe.test(local)) problems.push(`${ws.name}!${addr}: self reference`);
          // (2) SUM arity
          const sumMatches = local.match(/SUM\([^()]*\)/g) || [];
          for (const s of sumMatches) {
            const args = s.slice(4, -1).split(',').filter(x => x.trim());
            if (args.length > 255) problems.push(`${ws.name}!${addr}: SUM with ${args.length} args`);
          }
          // (3) cross-sheet resolution
          let m;
          refRe.lastIndex = 0;
          while ((m = refRe.exec(fx))) {
            const target = m[1] || m[2];
            if (!sheetNames.has(target)) problems.push(`${ws.name}!${addr}: unknown sheet "${target}"`);
          }
        }
      });
    });
  });
  return { ok: problems.length === 0, problems,
    balanceWarning: (wbResult.structure && wbResult.structure.tbBalanced === false)
      ? 'unbalanced trial balance — workbook reports the difference honestly' : null };
}

// Browser entry: build, audit, then download.
async function downloadExcel(state) {
  const ExcelJS = window.ExcelJS;
  const result = buildWorkbook(state, ExcelJS);
  const audit = auditWorkbook(result);
  if (!audit.ok) {
    throw new Error('Workbook failed formula audit: ' + audit.problems.slice(0, 3).join('; '));
  }
  const buf = new Uint8Array(await result.wb.xlsx.writeBuffer());
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const base = (state.company || 'MIZAN').replace(/[\/:*?"<>|]/g, '').trim() || 'MIZAN';
  a.download = `${base} — ${state.lang === 'ar' ? 'التقرير المالي' : 'Financial Report'}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { buildWorkbook, downloadExcel, auditWorkbook, ref };
}
