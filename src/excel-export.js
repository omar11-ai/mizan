// MIZAN v8 formula-driven Excel export (ExcelJS + OOXML Chart Injector).
// Uses contiguous range SUM / SUMIF formulas so even 500+ leaf accounts stay
// well under Excel's 8,192-character formula limit, with pre-cached results
// and real native OOXML charts synced to the user's selected chart mode.

let __mizanRatioDefs, __mizanYoyReason, __mizanYoySolution;
if (typeof require !== 'undefined') {
  if (typeof RATIO_DEFS === 'undefined') __mizanRatioDefs = require('./ratios.js').RATIO_DEFS;
  if (typeof yoyReason === 'undefined') {
    __mizanYoyReason = require('./yoy.js').yoyReason;
    __mizanYoySolution = require('./yoy.js').yoySolution;
  }
}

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

function withResult(formulaValue, result) {
  if (formulaValue && typeof formulaValue === 'object' && formulaValue.formula !== undefined) {
    if (Number.isFinite(result)) return { formula: formulaValue.formula, result };
    return formulaValue;
  }
  return formulaValue;
}

// Group sorted numeric row indices into contiguous ranges (never includes parent rows)
function groupContiguousRows(rowNums) {
  const sorted = [...new Set(rowNums)].filter(n => Number.isFinite(n)).sort((a, b) => a - b);
  if (!sorted.length) return [];
  const ranges = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i];
    if (cur === prev + 1) {
      prev = cur;
    } else {
      ranges.push([start, prev]);
      start = prev = cur;
    }
  }
  ranges.push([start, prev]);
  return ranges;
}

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

  const setupPrint = (ws, landscape) => {
    ws.pageSetup = { orientation: landscape ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
    ws.pageSetup.margins = { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 };
  };
  const titleAlign = () => ({ horizontal: isAr ? 'right' : 'left', indent: 1, vertical: 'middle' });
  const alignText = () => ({ horizontal: isAr ? 'right' : 'left', indent: 1, vertical: 'middle', wrapText: true });
  const alignCenter = () => ({ horizontal: 'center', vertical: 'middle' });

  const addHeader = (ws, title, lastCol, companyRowRef, startCol = 'A') => {
    const L = lastCol || 'F';
    const S = startCol || 'A';
    ws.mergeCells(`${S}1:${L}1`);
    ws.getCell(`${S}1`).value = companyRowRef
      ? { formula: companyRowRef }
      : (state.company || (isAr ? 'غير محدد' : 'Not specified'));
    ws.getCell(`${S}1`).font = { bold: true, size: 15, color: { argb: C_CHARCOAL } };
    ws.getCell(`${S}1`).alignment = titleAlign();
    ws.mergeCells(`${S}2:${L}2`);
    ws.getCell(`${S}2`).value = title;
    ws.getCell(`${S}2`).font = { bold: true, size: 12, color: { argb: C_COBALT } };
    ws.getCell(`${S}2`).alignment = titleAlign();
    ws.mergeCells(`${S}3:${L}3`);
    ws.getCell(`${S}3`).value = state.period || '';
    ws.getCell(`${S}3`).font = { size: 10, color: { argb: 'FF64748B' } };
    ws.getCell(`${S}3`).alignment = titleAlign();
  };

  const styleHeaderRow = (ws, row, colCount, startCol = 1) => {
    const r = ws.getRow(row);
    r.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    for (let c = startCol; c <= colCount; c++) {
      r.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C_COBALT } };
      r.getCell(c).alignment = c <= startCol + 1 ? alignText() : alignCenter();
    }
    r.height = 27;
  };

  const sectionTitleRow = (ws, row, label, colCount, startCol = 1) => {
    ws.getCell(row, startCol).value = label;
    for (let c = startCol; c <= colCount; c++) {
      ws.getCell(row, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    }
    ws.getCell(row, startCol).font = { bold: true, size: 11, color: { argb: C_COBALT } };
    ws.getCell(row, startCol).alignment = alignText();
    ws.getRow(row).height = 24;
  };

  const styleTotals = (ws, row, cols, isGrand = false, startCol = 1) => {
    const r = ws.getRow(row);
    for (let c = startCol; c <= cols; c++) {
      r.getCell(c).border = {
        top: { style: isGrand ? 'medium' : 'thin', color: { argb: C_COBALT } },
        bottom: { style: 'double', color: { argb: C_COBALT } },
      };
      r.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isGrand ? 'FFDBEAFE' : 'FFEFF6FF' } };
    }
    r.font = { bold: true, color: { argb: 'FF0F172A' } };
    r.height = 25;
  };

  const dynamicRowHeight = (ws, row, cols, startCol) => {
    let maxTextLen = 0;
    for (let c = startCol; c <= cols; c++) {
      const v = ws.getCell(row, c).value;
      if (typeof v === 'string') maxTextLen = Math.max(maxTextLen, v.length);
    }
    return Math.max(26, Math.ceil(maxTextLen / 42) * 19);
  };

  const polishTable = (ws, startRow, endRow, cols, startCol = 1) => {
    for (let r = startRow; r <= endRow; r++) {
      const row = ws.getRow(r);
      if (row.font && row.font.bold) continue;
      // wrapped rows need breathing room: never clamp them to a single line
      row.height = dynamicRowHeight(ws, r, cols, startCol);
      const isZebra = (r - startRow) % 2 === 1;
      for (let c = startCol; c <= cols; c++) {
        const cell = row.getCell(c);
        cell.border = { bottom: { style: 'thin', color: { argb: C_DIVIDER } } };
        cell.alignment = { ...(cell.alignment || {}), vertical: 'middle' };
        if (isZebra) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C_ZEBRA } };
      }
    }
  };

  const footerNote = (ws, row, cols, text, startCol = 1) => {
    const from = ws.getCell(row, startCol).address;
    const to = ws.getCell(row, cols).address;
    ws.mergeCells(from + ':' + to);
    const c = ws.getCell(row, startCol);
    c.value = text;
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    c.font = { size: 10, italic: true, color: { argb: C_CHARCOAL } };
    c.alignment = { wrapText: true, vertical: 'middle', horizontal: isAr ? 'right' : 'left', indent: 1 };
    ws.getRow(row).height = 28;
  };

  // ================= 0. Sheet creation (v8 display order) =================
  // ExcelJS names sheet files xl/worksheets/sheet{N}.xml by creation-order
  // id, while wb.worksheets is sorted by orderNo (= creation order here).
  // Creating every sheet upfront in final display order — الملخص التنفيذي
  // first, so it is sheet1.xml for the OOXML chart injector — keeps the
  // workbook tab order identical to the file indices.
  const __created = new Map();
  const getSheet = name => {
    if (!__created.has(name)) __created.set(name, wb.addWorksheet(name));
    return __created.get(name);
  };
  const PRE_CREATE = [
    N.exec, N.bs, N.is, N.eq, N.cf, N.ratios, N.pc, N.ic, N.notes, N.tb,
    ...(state.prevTB ? [N.prevTb] : []), N.settings,
  ];
  for (const name of PRE_CREATE) getSheet(name);

  // ================= 1. المعايير والإعدادات (Settings) =================
  const wsSet = getSheet(N.settings);
  wsSet.views = [{ rightToLeft: isAr, showGridLines: false }];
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
    wsSet.getCell(sr, 1).alignment = alignText();
    wsSet.getCell(sr, 2).alignment = alignCenter();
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

  // ================= 2. الميزان الحالي (Trial Balance) =================
  const wsTB = getSheet(N.tb);
  wsTB.views = [{ rightToLeft: isAr, showGridLines: true }];
  addHeader(wsTB, isAr ? 'ميزان المراجعة — الفترة الحالية' : 'Trial Balance — Current Period', 'F', `'${N.settings}'!B${COMPANY_ROW}`);
  wsTB.getRow(4).values = isAr
    ? ['رقم الحساب', 'اسم الحساب', 'الرصيد السابق', 'مدين', 'دائن', 'الرصيد الحالي']
    : ['Code', 'Account', 'Prev', 'Debit', 'Credit', 'Balance'];
  styleHeaderRow(wsTB, 4, 6);
  wsTB.getColumn(1).width = 15; wsTB.getColumn(2).width = 46;
  for (let c = 3; c <= 6; c++) wsTB.getColumn(c).width = 20;

  const rowIndexOf = new Map();
  let r = 5;
  for (const row of tb.rows) {
    rowIndexOf.set(row.code, r);
    wsTB.getCell(r, 1).value = row.code;
    wsTB.getCell(r, 2).value = row.name.trim();
    wsTB.getCell(r, 3).value = row.prev;
    wsTB.getCell(r, 4).value = row.debit;
    wsTB.getCell(r, 5).value = row.credit;
    wsTB.getCell(r, 6).value = { formula: `C${r}+D${r}-E${r}`, result: row.balance };
    for (let c = 3; c <= 6; c++) wsTB.getCell(r, c).numFmt = moneyFmt;
    wsTB.getCell(r, 1).alignment = alignCenter();
    wsTB.getCell(r, 2).alignment = alignText();
    r++;
  }
  const leafDRefs = tb.leaves.map(l => `D${rowIndexOf.get(l.code)}`);
  const leafERefs = tb.leaves.map(l => `E${rowIndexOf.get(l.code)}`);
  const totalsRow = r;
  wsTB.getCell(totalsRow, 2).value = isAr ? 'المجموع' : 'Total';
  wsTB.getCell(totalsRow, 4).value = ref(leafDRefs);
  wsTB.getCell(totalsRow, 5).value = ref(leafERefs);
  wsTB.getCell(totalsRow, 6).value = { formula: `D${totalsRow}-E${totalsRow}`, result: tbDiff };
  for (let c = 3; c <= 6; c++) wsTB.getCell(totalsRow, c).numFmt = moneyFmt;
  styleTotals(wsTB, totalsRow, 6, true);
  setupPrint(wsTB);

  // ================= 3. الميزان السابق (Previous TB) =================
  const prevTb = state.prevTB || null;
  if (prevTb) {
    const wsPB = getSheet(N.prevTb);
    wsPB.views = [{ rightToLeft: isAr, showGridLines: true }];
    addHeader(wsPB, isAr ? 'ميزان المراجعة — الفترة السابقة' : 'Trial Balance — Previous Period', 'F', `'${N.settings}'!B${COMPANY_ROW}`);
    wsPB.getRow(4).values = isAr
      ? ['رقم الحساب', 'اسم الحساب', 'الرصيد السابق', 'مدين', 'دائن', 'الرصيد الحالي']
      : ['Code', 'Account', 'Prev', 'Debit', 'Credit', 'Balance'];
    styleHeaderRow(wsPB, 4, 6);
    wsPB.getColumn(1).width = 15; wsPB.getColumn(2).width = 46;
    for (let c = 3; c <= 6; c++) wsPB.getColumn(c).width = 20;
    let pr = 5;
    const prevRowOf = new Map();
    for (const row of prevTb.rows) {
      prevRowOf.set(row.code, pr);
      wsPB.getCell(pr, 1).value = row.code;
      wsPB.getCell(pr, 2).value = row.name.trim();
      wsPB.getCell(pr, 3).value = row.prev;
      wsPB.getCell(pr, 4).value = row.debit;
      wsPB.getCell(pr, 5).value = row.credit;
      wsPB.getCell(pr, 6).value = { formula: `C${pr}+D${pr}-E${pr}`, result: row.balance };
      for (let c = 3; c <= 6; c++) wsPB.getCell(pr, c).numFmt = moneyFmt;
      wsPB.getCell(pr, 1).alignment = alignCenter();
      wsPB.getCell(pr, 2).alignment = alignText();
      pr++;
    }
    const pDRefs = prevTb.leaves.map(l => `D${prevRowOf.get(l.code)}`).filter(Boolean);
    const pERefs = prevTb.leaves.map(l => `E${prevRowOf.get(l.code)}`).filter(Boolean);
    wsPB.getCell(pr, 2).value = isAr ? 'المجموع' : 'Total';
    wsPB.getCell(pr, 4).value = ref(pDRefs);
    wsPB.getCell(pr, 5).value = ref(pERefs);
    wsPB.getCell(pr, 6).value = { formula: `D${pr}-E${pr}`, result: prevTb.checks?.balanceDiff || 0 };
    styleTotals(wsPB, pr, 6, true);
    setupPrint(wsPB);
  }

  // Compact contiguous range formula builder (keeps every formula < 1,000 chars)
  const leafRangeSum = (leavesList, col, flip = false) => {
    const TB = `'${N.tb}'`;
    const rowNums = (leavesList || []).map(l => rowIndexOf.get(l.code)).filter(Boolean);
    const ranges = groupContiguousRows(rowNums);
    if (!ranges.length) return 0;
    const parts = ranges.map(([s, e]) => s === e ? `${TB}!${col}${s}` : `SUM(${TB}!${col}${s}:${col}${e})`);
    const body = parts.join('+');
    return { formula: flip ? `-(${body})` : body };
  };

  const cashLeaves = tb.leaves.filter(l => l.code.startsWith('1111') || l.code.startsWith('1112'));
  const splitFormula = (line, col) => {
    const TB = `'${N.tb}'`;
    const isDebitSide = ['banks', 'receivables', 'other_debit', 'related_dr'].includes(line.key);
    const leavesAll = ['banks', 'overdraft'].includes(line.key)
      ? cashLeaves
      : (col === 'F' ? (line.curLeaves || line.leaves) : (line.prevLeaves || line.leaves));
    const rowNums = (leavesAll || []).map(l => rowIndexOf.get(l.code)).filter(Boolean);
    const ranges = groupContiguousRows(rowNums);
    if (!ranges.length) return '0';
    return ranges.map(([s, e]) => {
      if (s === e) {
        const cell = `${TB}!${col}${s}`;
        return isDebitSide ? `IF(${cell}>0,${cell},0)` : `IF(${cell}<0,-${cell},0)`;
      }
      const rng = `${TB}!${col}${s}:${col}${e}`;
      return isDebitSide ? `SUMIF(${rng},">0")` : `(-SUMIF(${rng},"<0"))`;
    }).join('+');
  };

  const NOTE_MAP = {
    banks: '1', receivables: '2', wip: '3', other_debit: '4',
    fixed_assets: '5', inv_re: '6', inv_funds: '7', related_dr: '8',
    suppliers: '9', overdraft: '10', other_credit: '11',
    related_cr: '12', loans_lt: '13', emp_prov: '14', inv_loss: '15',
    capital: '15', reserves: '15', retained: '15', net_profit: '15',
    revenue: '16', rent_rev: '16', purchases: '17', op_exp: '18',
    admin_exp: '19', advertising: '20', financing: '21',
  };

  // ================= 4. المركز المالي (Position — v8 6 Columns from B) =================
  const wsBS = getSheet(N.bs);
  // v8 layout: narrow margin column A, table starts at column B
  wsBS.getColumn(1).width = 4;
  addHeader(wsBS, isAr ? 'قائمة المركز المالي المقارنة' : 'Statement of Financial Position', 'G', `'${N.settings}'!B${COMPANY_ROW}`, 'B');
  wsBS.getRow(4).values = [];
  const bsHeads = isAr
    ? ['الإيضاح', 'البيان', 'الحالي', 'السابق', 'قيمة التغير', 'نسبة التغير']
    : ['Note', 'Line', 'Current', 'Previous', 'Variance', '%'];
  bsHeads.forEach((h, i) => { wsBS.getCell(4, 2 + i).value = h; });
  styleHeaderRow(wsBS, 4, 7, 2);
  wsBS.getColumn(2).width = 11; wsBS.getColumn(3).width = 48;
  wsBS.getColumn(4).width = 22; wsBS.getColumn(5).width = 22;
  wsBS.getColumn(6).width = 20; wsBS.getColumn(7).width = 14;
  wsBS.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 100 }];

  let br = 5;
  const bsCell = {};
  const chgPctCell = (ws, row, curCol, prevCol, pctCol, valCur = null, valPrev = null) => {
    const a = ws.getCell(row, curCol).address;
    const b = ws.getCell(row, prevCol).address;
    const formula = `IF(${b}<=0,"—",(${a}-${b})/ABS(${b}))`;
    let result;
    if (Number.isFinite(valCur) && Number.isFinite(valPrev)) {
      result = valPrev <= 0 ? '—' : (valCur - valPrev) / Math.abs(valPrev);
    }
    ws.getCell(row, pctCol).value = result !== undefined
      ? { formula, result }
      : { formula };
    ws.getCell(row, pctCol).numFmt = '0.0%;@';
    ws.getCell(row, pctCol).alignment = alignCenter();
  };
  const emitBsLine = line => {
    const NOTE_COL = 2, LBL_COL = 3, CUR_COL = 4, PREV_COL = 5, CHG_COL = 6, PCT_COL = 7;
    wsBS.getCell(br, NOTE_COL).value = NOTE_MAP[line.key] || '';
    wsBS.getCell(br, LBL_COL).value = isAr ? line.ar : line.en;
    if (['banks', 'overdraft', 'suppliers', 'other_credit', 'receivables', 'other_debit', 'related_dr', 'related_cr'].includes(line.key)) {
      wsBS.getCell(br, CUR_COL).value = withResult({ formula: splitFormula(line, 'F') }, line.cur);
      wsBS.getCell(br, PREV_COL).value = withResult({ formula: splitFormula(line, 'C') }, line.prev);
    } else {
      wsBS.getCell(br, CUR_COL).value = withResult(leafRangeSum(line.curLeaves || line.leaves, 'F', line.flip), line.cur);
      wsBS.getCell(br, PREV_COL).value = withResult(leafRangeSum(line.prevLeaves || line.leaves, 'C', line.flip), line.prev);
    }
    wsBS.getCell(br, CHG_COL).value = withResult({ formula: `${wsBS.getCell(br, CUR_COL).address}-${wsBS.getCell(br, PREV_COL).address}` }, (line.cur || 0) - (line.prev || 0));
    chgPctCell(wsBS, br, CUR_COL, PREV_COL, PCT_COL, line.cur || 0, line.prev || 0);
    for (let c = CUR_COL; c <= CHG_COL; c++) wsBS.getCell(br, c).numFmt = moneyFmt;
    wsBS.getCell(br, LBL_COL).alignment = alignText();
    wsBS.getCell(br, NOTE_COL).alignment = alignCenter();
    bsCell[line.key] = { cur: wsBS.getCell(br, CUR_COL).address, prev: wsBS.getCell(br, PREV_COL).address };
    br++;
  };

  const emitBsSubtotal = (label, keys, key, valCur, valPrev, isGrand = false) => {
    const NOTE_COL = 2, LBL_COL = 3, CUR_COL = 4, PREV_COL = 5, CHG_COL = 6, PCT_COL = 7;
    wsBS.getCell(br, LBL_COL).value = label;
    const curRefs = keys.filter(k => bsCell[k]).map(k => bsCell[k].cur);
    const prevRefs = keys.filter(k => bsCell[k]).map(k => bsCell[k].prev);
    wsBS.getCell(br, CUR_COL).value = curRefs.length ? withResult({ formula: `SUM(${curRefs.join(',')})` }, valCur) : 0;
    wsBS.getCell(br, PREV_COL).value = prevRefs.length ? withResult({ formula: `SUM(${prevRefs.join(',')})` }, valPrev) : 0;
    wsBS.getCell(br, CHG_COL).value = withResult({ formula: `${wsBS.getCell(br, CUR_COL).address}-${wsBS.getCell(br, PREV_COL).address}` }, (valCur || 0) - (valPrev || 0));
    chgPctCell(wsBS, br, CUR_COL, PREV_COL, PCT_COL, valCur || 0, valPrev || 0);
    for (let c = CUR_COL; c <= CHG_COL; c++) wsBS.getCell(br, c).numFmt = moneyFmt;
    wsBS.getCell(br, LBL_COL).alignment = alignText();
    styleTotals(wsBS, br, 7, isGrand, 2);
    bsCell[key] = { cur: wsBS.getCell(br, CUR_COL).address, prev: wsBS.getCell(br, PREV_COL).address };
    br++;
  };

  const P = state.statements.position;
  const SECTIONS = [
    ['currentAssets', isAr ? 'أولاً: الأصول المتداولة' : 'Current Assets', 'total_ca'],
    ['nonCurrentAssets', isAr ? 'ثانياً: الأصول غير المتداولة' : 'Non-Current Assets', 'total_nca'],
    ['currentLiabilities', isAr ? 'ثالثاً: الالتزامات المتداولة' : 'Current Liabilities', 'total_cl'],
    ['nonCurrentLiabilities', isAr ? 'رابعاً: الالتزامات غير المتداولة' : 'Non-Current Liabilities', 'total_ncl'],
    ['equity', isAr ? 'خامساً: حقوق الملكية' : 'Equity', 'total_eq'],
  ];
  for (const [sec, title, totalKey] of SECTIONS) {
    sectionTitleRow(wsBS, br, title, 7, 2); br++;
    const keys = [];
    for (const line of P.lines.filter(l => l.section === sec && l.key !== 'net_profit')) {
      emitBsLine(line);
      keys.push(line.key);
    }
    if (sec === 'equity') {
      const npVal = P.totalEquity - keys.reduce((a, k) => a + (P.lines.find(l => l.key === k)?.cur ?? 0), 0);
      const npPrev = P.totalEquityPrev - keys.reduce((a, k) => a + (P.lines.find(l => l.key === k)?.prev ?? 0), 0);
      wsBS.getCell(br, 2).value = '15';
      wsBS.getCell(br, 3).value = isAr ? 'صافي ربح / (خسارة) الفترة' : 'Result for the period';
      wsBS.getCell(br, 4).value = withResult({ formula: 'Income!total_np_placeholder' }, npVal);
      wsBS.getCell(br, 5).value = npPrev;
      wsBS.getCell(br, 6).value = withResult({ formula: `D${br}-E${br}` }, npVal - npPrev);
      chgPctCell(wsBS, br, 4, 5, 7, npVal, npPrev);
      for (let c = 4; c <= 6; c++) wsBS.getCell(br, c).numFmt = moneyFmt;
      wsBS.getCell(br, 3).alignment = alignText();
      wsBS.getCell(br, 2).alignment = alignCenter();
      bsCell.net_profit = { cur: `D${br}`, prev: `E${br}` };
      keys.push('net_profit');
      br++;
    }
    emitBsSubtotal((isAr ? 'إجمالي ' : 'Total ') + title.replace(/^[^:]+:\s*/, ''), keys, totalKey, P.sections[sec].current, P.sections[sec].previous, false);
    if (sec === 'nonCurrentAssets') {
      emitBsSubtotal(isAr ? 'إجمالي الأصول' : 'TOTAL ASSETS', ['total_ca', 'total_nca'], 'total_assets', P.totalAssets, P.totalAssetsPrev, true);
    }
    if (sec === 'nonCurrentLiabilities') {
      emitBsSubtotal(isAr ? 'إجمالي الالتزامات' : 'TOTAL LIABILITIES', ['total_cl', 'total_ncl'], 'total_liab', P.totalLiabilities, P.totalLiabilitiesPrev, false);
    }
  }
  emitBsSubtotal(isAr ? 'إجمالي الالتزامات وحقوق الملكية' : 'TOTAL LIABILITIES & EQUITY', ['total_liab', 'total_eq'], 'total_le', P.totalLiabilities + P.totalEquity, P.totalLiabilitiesPrev + P.totalEquityPrev, true);

  wsBS.getCell(br, 3).value = isAr ? 'فحص توازن الميزانية: الأصول − (الالتزامات + حقوق الملكية)' : 'Balance Check: Assets − (Liabilities + Equity)';
  wsBS.getCell(br, 4).value = withResult({ formula: `${bsCell.total_assets.cur}-${bsCell.total_le.cur}` }, state.statements.identity.diff);
  wsBS.getCell(br, 4).numFmt = moneyFmt;
  wsBS.getCell(br, 3).alignment = alignText();
  wsBS.getRow(br).font = { bold: true, italic: true };
  br++;

  polishTable(wsBS, 5, br - 1, 7, 2);
  footerNote(wsBS, br + 1, 7, isAr
    ? 'ملخص: المركز المالي وفق معيار IAS 1 وهيكل v8 المعتمد — الأصول المتداولة (4 بنود)، غير المتداولة (4 بنود)، والالتزامات المتداولة (3 بنود).'
    : 'Summary: statement of financial position per IAS 1 and the approved v8 structure.', 2);
  setupPrint(wsBS);

  // ================= 5. قائمة الدخل (Multi-Step Income Statement — v8 6 Columns from B) =================
  const wsIS = getSheet(N.is);
  wsIS.getColumn(1).width = 4;
  addHeader(wsIS, isAr ? 'قائمة الدخل المقارنة (متعددة الخطوات)' : 'Income Statement (Multi-Step)', 'G', `'${N.settings}'!B${COMPANY_ROW}`, 'B');
  const isHeads = isAr
    ? ['الإيضاح', 'البيان', 'الحالي', 'السابق', 'قيمة التغير', 'نسبة التغير']
    : ['Note', 'Line', 'Current', 'Previous', 'Variance', '%'];
  isHeads.forEach((h, i) => { wsIS.getCell(4, 2 + i).value = h; });
  styleHeaderRow(wsIS, 4, 7, 2);
  wsIS.getColumn(2).width = 11; wsIS.getColumn(3).width = 48;
  wsIS.getColumn(4).width = 22; wsIS.getColumn(5).width = 22;
  wsIS.getColumn(6).width = 20; wsIS.getColumn(7).width = 14;
  wsIS.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 100 }];

  const INC = state.statements.income;
  let ir = 5;
  const isCell = {};
  const emitIsLine = line => {
    wsIS.getCell(ir, 2).value = NOTE_MAP[line.key] || '';
    wsIS.getCell(ir, 3).value = isAr ? line.ar : line.en;
    wsIS.getCell(ir, 4).value = withResult(leafRangeSum(line.curLeaves || line.leaves, 'F', line.flip), line.cur);
    wsIS.getCell(ir, 5).value = withResult(leafRangeSum(line.prevLeaves || line.leaves, 'C', line.flip), line.prev);
    wsIS.getCell(ir, 6).value = withResult({ formula: `D${ir}-E${ir}` }, (line.cur || 0) - (line.prev || 0));
    chgPctCell(wsIS, ir, 4, 5, 7, line.cur || 0, line.prev || 0);
    isCell[line.key] = { cur: `D${ir}`, prev: `E${ir}` };
    ir++;
  };
  const emitIsAgg = (label, formulaCur, resCur, formulaPrev, resPrev, key, isGrand = false, isPct = false) => {
    wsIS.getCell(ir, 3).value = label;
    wsIS.getCell(ir, 4).value = withResult({ formula: formulaCur }, resCur);
    wsIS.getCell(ir, 5).value = formulaPrev ? withResult({ formula: formulaPrev }, resPrev) : (resPrev || 0);
    wsIS.getCell(ir, 6).value = withResult({ formula: `D${ir}-E${ir}` }, (resCur || 0) - (resPrev || 0));
    if (!isPct) chgPctCell(wsIS, ir, 4, 5, 7, resCur || 0, resPrev || 0);
    else wsIS.getCell(ir, 7).value = '';
    for (let c = 4; c <= 6; c++) wsIS.getCell(ir, c).numFmt = isPct ? '0.0%' : moneyFmt;
    wsIS.getCell(ir, 3).alignment = alignText();
    if (!isPct) styleTotals(wsIS, ir, 7, isGrand, 2);
    else {
      for (let c = 2; c <= 7; c++) wsIS.getCell(ir, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } };
      wsIS.getRow(ir).font = { bold: true, italic: true };
    }
    isCell[key] = { cur: `D${ir}`, prev: `E${ir}` };
    ir++;
  };

  sectionTitleRow(wsIS, ir, isAr ? 'أولاً: الإيرادات والتكاليف المباشرة والتشغيلية' : 'Revenue & Direct/Operating Costs', 7, 2); ir++;
  // v8 omits إيرادات أخرى entirely when it is zero in both periods
  for (const line of INC.lines.filter(l => ['revenue', 'rent_rev', 'other_rev'].includes(l.key)
    && !(l.key === 'other_rev' && (l.cur || 0) === 0 && (l.prev || 0) === 0))) emitIsLine(line);
  const revKeys = ['revenue', 'rent_rev', 'other_rev'].filter(k => isCell[k]);
  emitIsAgg(isAr ? 'إجمالي الإيرادات' : 'Total revenue',
    revKeys.map(k => isCell[k].cur).join('+') || '0', INC.revenue,
    revKeys.map(k => isCell[k].prev).join('+') || '0', INC.revenuePrev,
    'total_rev', false, false);

  for (const line of INC.lines.filter(l => ['purchases', 'op_exp'].includes(l.key))) emitIsLine(line);
  const dirKeys = ['purchases', 'op_exp'].filter(k => isCell[k]);
  emitIsAgg(isAr ? 'مجمل الربح' : 'Gross profit',
    `${isCell.total_rev.cur}-(${dirKeys.map(k => isCell[k].cur).join('+') || '0'})`, INC.grossProfit,
    `${isCell.total_rev.prev}-(${dirKeys.map(k => isCell[k].prev).join('+') || '0'})`, INC.prevGrossProfit,
    'gross_profit', false, false);
  emitIsAgg(isAr ? 'هامش مجمل الربح (%)' : 'Gross margin %',
    `IF(${isCell.total_rev.cur}=0,0,${isCell.gross_profit.cur}/${isCell.total_rev.cur})`, INC.grossMargin || 0,
    `IF(${isCell.total_rev.prev}=0,0,${isCell.gross_profit.prev}/${isCell.total_rev.prev})`, INC.revenuePrev > 0 ? INC.prevGrossProfit / INC.revenuePrev : 0,
    'gross_margin_pct', false, true);

  sectionTitleRow(wsIS, ir, isAr ? 'ثانياً: المصاريف الإدارية والتسويقية والتمويلية' : 'Administrative, Advertising & Financing Expenses', 7, 2); ir++;
  for (const line of INC.lines.filter(l => ['admin_exp', 'advertising', 'financing'].includes(l.key))) emitIsLine(line);
  const admKeys = ['admin_exp', 'advertising', 'financing'].filter(k => isCell[k]);
  emitIsAgg(isAr ? 'إجمالي التكاليف والمصروفات' : 'Total costs & expenses',
    `${dirKeys.map(k => isCell[k].cur).join('+') || '0'}+${admKeys.map(k => isCell[k].cur).join('+') || '0'}`, INC.totalUses,
    `${dirKeys.map(k => isCell[k].prev).join('+') || '0'}+${admKeys.map(k => isCell[k].prev).join('+') || '0'}`, INC.prevDirectCosts + INC.prevBelowGross,
    'total_expenses', false, false);
  emitIsAgg(isAr ? 'صافي ربح الفترة' : 'Net profit for the period',
    `${isCell.gross_profit.cur}-(${admKeys.map(k => isCell[k].cur).join('+') || '0'})`, INC.netProfit,
    `${isCell.gross_profit.prev}-(${admKeys.map(k => isCell[k].prev).join('+') || '0'})`, INC.prevNetProfit,
    'net_profit', true, false);
  emitIsAgg(isAr ? 'هامش صافي الربح (%)' : 'Net margin %',
    `IF(${isCell.total_rev.cur}=0,0,${isCell.net_profit.cur}/${isCell.total_rev.cur})`, INC.netMargin || 0,
    `IF(${isCell.total_rev.prev}=0,0,${isCell.net_profit.prev}/${isCell.total_rev.prev})`, INC.revenuePrev > 0 ? INC.prevNetProfit / INC.revenuePrev : 0,
    'net_margin_pct', false, true);

  polishTable(wsIS, 5, ir - 1, 7, 2);
  footerNote(wsIS, ir + 1, 7, isAr
    ? 'ملخص: قائمة الدخل متعددة الخطوات — مجمل الربح بعد تكلفة النشاط ومصاريف التشغيل، ثم صافي الربح بعد المصاريف الإدارية والدعاية والتمويل.'
    : 'Summary: multi-step income statement per approved v8 structure.', 2);
  setupPrint(wsIS);

  if (bsCell.net_profit) {
    wsBS.getCell(bsCell.net_profit.cur).value = withResult({ formula: `'${N.is}'!${isCell.net_profit.cur}` }, INC.netProfit);
    wsBS.getCell(bsCell.net_profit.prev).value = withResult({ formula: `'${N.is}'!${isCell.net_profit.prev}` }, INC.prevNetProfit);
  }

  // ================= 6. التغيرات في حقوق الملكية =================
  {
    const wsEq = getSheet(N.eq);
    wsEq.getColumn(1).width = 4;
    addHeader(wsEq, isAr ? 'قائمة التغيرات في حقوق الملكية' : 'Statement of Changes in Equity', 'E', `'${N.settings}'!B${COMPANY_ROW}`, 'B');
    wsEq.getRow(4).values = isAr
      ? ['', 'البند', 'السابق', 'الحركة وصافي الربح', 'الحالي']
      : ['', 'Line', 'Previous', 'Movement & Net Profit', 'Current'];
    styleHeaderRow(wsEq, 4, 5, 2);
    wsEq.getColumn(2).width = 44; wsEq.getColumn(3).width = 22;
    wsEq.getColumn(4).width = 24; wsEq.getColumn(5).width = 22;
    wsEq.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 95 }];
    const BSNAME = `'${N.bs}'`;
    const rows = [
      [isAr ? 'رأس المال' : 'Capital', 'capital'],
      [isAr ? 'الاحتياطيات' : 'Reserves', 'reserves'],
      [isAr ? 'الأرباح والخسائر المدورة' : 'Retained earnings', 'retained'],
      [isAr ? 'تسويات سنوات سابقة' : 'Prior-year adjustments', 'prior_adj'],
    ];
    let er = 5;
    for (const [label, key] of rows) {
      const line = P.lines.find(l => l.key === key) || { cur: 0, prev: 0 };
      const cell = bsCell[key];
      wsEq.getCell(er, 2).value = label;
      wsEq.getCell(er, 3).value = cell ? withResult({ formula: `${BSNAME}!${cell.prev}` }, line.prev) : 0;
      wsEq.getCell(er, 4).value = withResult({ formula: `E${er}-C${er}` }, (line.cur || 0) - (line.prev || 0));
      wsEq.getCell(er, 5).value = cell ? withResult({ formula: `${BSNAME}!${cell.cur}` }, line.cur) : 0;
      for (let c = 3; c <= 5; c++) wsEq.getCell(er, c).numFmt = moneyFmt;
      wsEq.getCell(er, 2).alignment = alignText();
      er++;
    }
    wsEq.getCell(er, 2).value = isAr ? 'صافي ربح / (خسارة) الفترة' : 'Result for the period';
    wsEq.getCell(er, 3).value = withResult({ formula: `'${N.is}'!${isCell.net_profit.prev}` }, INC.prevNetProfit);
    wsEq.getCell(er, 4).value = withResult({ formula: `E${er}-C${er}` }, INC.netProfit - INC.prevNetProfit);
    wsEq.getCell(er, 5).value = withResult({ formula: `'${N.is}'!${isCell.net_profit.cur}` }, INC.netProfit);
    for (let c = 3; c <= 5; c++) wsEq.getCell(er, c).numFmt = moneyFmt;
    wsEq.getCell(er, 2).alignment = alignText();
    er++;

    wsEq.getCell(er, 2).value = isAr ? 'إجمالي حقوق الملكية' : 'Total equity';
    wsEq.getCell(er, 3).value = withResult({ formula: `SUM(C5:C${er - 1})` }, P.totalEquityPrev);
    wsEq.getCell(er, 4).value = withResult({ formula: `SUM(D5:D${er - 1})` }, P.totalEquity - P.totalEquityPrev);
    wsEq.getCell(er, 5).value = withResult({ formula: `SUM(E5:E${er - 1})` }, P.totalEquity);
    for (let c = 3; c <= 5; c++) wsEq.getCell(er, c).numFmt = moneyFmt;
    wsEq.getCell(er, 2).alignment = alignText();
    styleTotals(wsEq, er, 5, true, 2);
    polishTable(wsEq, 5, er - 1, 5, 2);
    setupPrint(wsEq);
  }

  // ================= 7. التدفقات النقدية (Full IAS 7 Indirect Method) =================
  {
    const wsCF = getSheet(N.cf);
    wsCF.getColumn(1).width = 4;
    addHeader(wsCF, isAr ? 'قائمة التدفقات النقدية (الطريقة غير المباشرة)' : 'Cash Flows (IAS 7 Indirect)', 'D', `'${N.settings}'!B${COMPANY_ROW}`, 'B');
    wsCF.getRow(4).values = isAr ? ['', 'البيان', 'المبلغ (ريال)', 'ملاحظات المراجعة'] : ['', 'Line', 'Amount', 'Notes'];
    styleHeaderRow(wsCF, 4, 4, 2);
    wsCF.getColumn(2).width = 50; wsCF.getColumn(3).width = 24; wsCF.getColumn(4).width = 36;
    wsCF.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 95 }];
    const BSNAME = `'${N.bs}'`;
    const ISNAME = `'${N.is}'`;
    let cr = 5;
    const cfRow = (label, formula, result, note = '', isSub = false, isGrand = false) => {
      wsCF.getCell(cr, 2).value = label;
      wsCF.getCell(cr, 3).value = withResult({ formula }, result);
      wsCF.getCell(cr, 4).value = note;
      wsCF.getCell(cr, 3).numFmt = moneyFmt;
      wsCF.getCell(cr, 2).alignment = alignText();
      wsCF.getCell(cr, 4).alignment = alignText();
      wsCF.getCell(cr, 4).font = { size: 9.5, italic: true, color: { argb: 'FF64748B' } };
      if (isSub || isGrand) styleTotals(wsCF, cr, 4, isGrand, 2);
      return cr++;
    };
    const delta = key => {
      const l = P.lines.find(x => x.key === key) || { cur: 0, prev: 0 };
      const cell = bsCell[key];
      return { f: cell ? `${BSNAME}!${cell.cur}-${BSNAME}!${cell.prev}` : '0', v: (l.cur || 0) - (l.prev || 0) };
    };

    sectionTitleRow(wsCF, cr, isAr ? 'أولاً: التدفقات النقدية من الأنشطة التشغيلية' : 'Operating Activities', 4, 2); cr++;
    const rOpStart = cr;
    cfRow(isAr ? 'التغير في نتيجة الفترة' : 'Change in period result', `${ISNAME}!${isCell.net_profit.cur}-${ISNAME}!${isCell.net_profit.prev}`, INC.netProfit - INC.prevNetProfit, isAr ? 'من قائمة الدخل' : 'From Income Statement');
    const recv = delta('receivables');
    cfRow(isAr ? 'التغير في العملاء (ذمم مدينة)' : 'Change in trade receivables', `-(${recv.f})`, -recv.v);
    const wipD = delta('wip');
    cfRow(isAr ? 'التغير في أعمال تحت التنفيذ' : 'Change in work in progress', `-(${wipD.f})`, -wipD.v);
    const ocaD = delta('other_debit');
    cfRow(isAr ? 'التغير في الذمم والأرصدة المدينة الأخرى' : 'Change in other debit balances', `-(${ocaD.f})`, -ocaD.v);
    const supD = delta('suppliers');
    const oclD = delta('other_credit');
    const eosD = delta('emp_prov');
    cfRow(isAr ? 'التغير في الموردين والذمم الدائنة الأخرى' : 'Change in payables & other liabilities', `(${supD.f})+(${oclD.f})+(${eosD.f})`, supD.v + oclD.v + eosD.v);
    const rOpEnd = cr - 1;
    const cfoVal = (INC.netProfit - INC.prevNetProfit) - recv.v - wipD.v - ocaD.v + (supD.v + oclD.v + eosD.v);
    const rCfo = cfRow(isAr ? 'صافي التدفقات النقدية من الأنشطة التشغيلية' : 'Net cash from operating activities', `SUM(C${rOpStart}:C${rOpEnd})`, cfoVal, '', true);

    sectionTitleRow(wsCF, cr, isAr ? 'ثانياً: التدفقات النقدية من الأنشطة الاستثمارية' : 'Investing Activities', 4, 2); cr++;
    const rInvStart = cr;
    const faD = delta('fixed_assets');
    cfRow(isAr ? 'صافي التغير في الأصول الثابتة' : 'Net change in fixed assets', `-(${faD.f})`, -faD.v);
    const invReD = delta('inv_re');
    cfRow(isAr ? 'إضافات استثمارات عقارية' : 'Additions to investment properties', `-(${invReD.f})`, -invReD.v);
    const invFnD = delta('inv_funds');
    cfRow(isAr ? 'متحصلات تصفية الاستثمار في صناديق عقارية' : 'Proceeds from real estate funds', `-(${invFnD.f})`, -invFnD.v);
    const rInvEnd = cr - 1;
    const cfiVal = -faD.v - invReD.v - invFnD.v;
    const rCfi = cfRow(isAr ? 'صافي التدفقات النقدية من الأنشطة الاستثمارية' : 'Net cash from investing activities', `SUM(C${rInvStart}:C${rInvEnd})`, cfiVal, '', true);

    sectionTitleRow(wsCF, cr, isAr ? 'ثالثاً: التدفقات النقدية من الأنشطة التمويلية' : 'Financing Activities', 4, 2); cr++;
    const rFinStart = cr;
    const loanD = delta('loans_lt');
    cfRow(isAr ? 'صافي التغير في القروض طويلة الأجل' : 'Net change in long-term loans', `(${loanD.f})`, loanD.v);
    const rpCrD = delta('related_cr');
    const rpDrD = delta('related_dr');
    cfRow(isAr ? 'صافي حركة حسابات الأطراف ذات العلاقة' : 'Net related-party movements', `(${rpCrD.f})-(${rpDrD.f})`, rpCrD.v - rpDrD.v);
    const retD = delta('retained');
    cfRow(isAr ? 'التغير في الأرباح المبقاة والتسويات' : 'Change in retained earnings', `(${retD.f})`, retD.v);
    const rFinEnd = cr - 1;
    const cffVal = loanD.v + (rpCrD.v - rpDrD.v) + retD.v;
    const rCff = cfRow(isAr ? 'صافي التدفقات النقدية من الأنشطة التمويلية' : 'Net cash from financing activities', `SUM(C${rFinStart}:C${rFinEnd})`, cffVal, '', true);

    const banksLine = P.lines.find(x => x.key === 'banks') || { cur: 0, prev: 0 };
    const odLine = P.lines.find(x => x.key === 'overdraft') || { cur: 0, prev: 0 };
    const openCash = (banksLine.prev || 0) - (odLine.prev || 0);
    const closeCash = (banksLine.cur || 0) - (odLine.cur || 0);
    cfRow(isAr ? 'صافي التغير في النقد وما في حكمه خلال الفترة' : 'Net change in cash & equivalents', `C${rCfo}+C${rCfi}+C${rCff}`, cfoVal + cfiVal + cffVal, '', true);
    const odCell = bsCell.overdraft || null;
    const openF = odCell ? `${BSNAME}!${bsCell.banks.prev}-${BSNAME}!${odCell.prev}` : `${BSNAME}!${bsCell.banks.prev}`;
    const closeF = odCell ? `${BSNAME}!${bsCell.banks.cur}-${BSNAME}!${odCell.cur}` : `${BSNAME}!${bsCell.banks.cur}`;
    cfRow(isAr ? 'صافي النقد في بداية الفترة' : 'Opening net cash', openF, openCash);
    cfRow(isAr ? 'صافي النقد في نهاية الفترة' : 'Closing net cash', closeF, closeCash, isAr ? 'النقد لدى البنوك − سحوبات على المكشوف' : 'Cash & Banks − Overdraft', false, true);
    polishTable(wsCF, 5, cr - 1, 4, 2);
    setupPrint(wsCF);
  }

  // ================= 8. النسب المالية (Ratios & Bank Leverage) =================
  {
    const wsR = getSheet(N.ratios);
    wsR.getColumn(1).width = 4;
    addHeader(wsR, isAr ? 'تحليل النسب والمؤشرات المالية والرافعة البنكية' : 'Financial Ratio & Bank Leverage Analysis', 'H', `'${N.settings}'!B${COMPANY_ROW}`, 'B');
    wsR.getRow(4).values = isAr
      ? ['', 'المؤشر المالي', 'المعادلة المحاسبية', 'الحالي', 'السابق', 'معيار البنك', 'التقييم', 'التفسير والتوصية']
      : ['', 'Ratio', 'Formula', 'Current', 'Previous', 'Benchmark', 'Status', 'Interpretation & Action'];
    styleHeaderRow(wsR, 4, 8, 2);
    wsR.getColumn(2).width = 34; wsR.getColumn(3).width = 36;
    wsR.getColumn(4).width = 14; wsR.getColumn(5).width = 14; wsR.getColumn(6).width = 14;
    wsR.getColumn(7).width = 12; wsR.getColumn(8).width = 58;
    wsR.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 95 }];

    const BSNAME = `'${N.bs}'`;
    const ISNAME = `'${N.is}'`;
    const sRef = key => `${BSNAME}!${bsCell[key].cur}`;
    const sPrev = key => `${BSNAME}!${bsCell[key].prev}`;
    const iRef = key => `${ISNAME}!${isCell[key].cur}`;
    const iPrev = key => `${ISNAME}!${isCell[key].prev}`;

    const F = {
      current_ratio: [`IF(${sRef('total_cl')}=0,"—",${sRef('total_ca')}/${sRef('total_cl')})`,
                      `IF(${sPrev('total_cl')}=0,"—",${sPrev('total_ca')}/${sPrev('total_cl')})`],
      quick_ratio: [`IF(${sRef('total_cl')}=0,"—",(${sRef('banks')}+${sRef('receivables')})/${sRef('total_cl')})`,
                    `IF(${sPrev('total_cl')}=0,"—",(${sPrev('banks')}+${sPrev('receivables')})/${sPrev('total_cl')})`],
      cash_ratio: [`IF(${sRef('total_cl')}=0,"—",${sRef('banks')}/${sRef('total_cl')})`,
                   `IF(${sPrev('total_cl')}=0,"—",${sPrev('banks')}/${sPrev('total_cl')})`],
      wip_turnover: [`IF(${sRef('wip')}=0,"—",${iRef('purchases')}/${sRef('wip')})`,
                     `IF(${sPrev('wip')}=0,"—",${iPrev('purchases')}/${sPrev('wip')})`],
      collection_days: [`IF(${iRef('total_rev')}=0,"—",${sRef('receivables')}/${iRef('total_rev')}*365)`,
                        `IF(${iPrev('total_rev')}=0,"—",${sPrev('receivables')}/${iPrev('total_rev')}*365)`],
      debt_to_assets: [`IF(${sRef('total_assets')}=0,"—",${sRef('total_liab')}/${sRef('total_assets')})`,
                       `IF(${sPrev('total_assets')}=0,"—",${sPrev('total_liab')}/${sPrev('total_assets')})`],
      debt_to_equity: [`IF(${sRef('total_eq')}=0,"—",${sRef('total_liab')}/${sRef('total_eq')})`,
                       `IF(${sPrev('total_eq')}=0,"—",${sPrev('total_liab')}/${sPrev('total_eq')})`],
      equity_multiplier: [`IF(${sRef('total_eq')}=0,"—",${sRef('total_assets')}/${sRef('total_eq')})`,
                          `IF(${sPrev('total_eq')}=0,"—",${sPrev('total_assets')}/${sPrev('total_eq')})`],
      lt_debt_to_equity: [bsCell.loans_lt ? `IF(${sRef('total_eq')}=0,"—",${sRef('loans_lt')}/${sRef('total_eq')})` : null,
                          bsCell.loans_lt ? `IF(${sPrev('total_eq')}=0,"—",${sPrev('loans_lt')}/${sPrev('total_eq')})` : null],
      gross_margin: [`IF(${iRef('total_rev')}=0,"—",${iRef('gross_profit')}/${iRef('total_rev')})`,
                     `IF(${iPrev('total_rev')}=0,"—",${iPrev('gross_profit')}/${iPrev('total_rev')})`],
      net_margin: [`IF(${iRef('total_rev')}=0,"—",${iRef('net_profit')}/${iRef('total_rev')})`,
                   `IF(${iPrev('total_rev')}=0,"—",${iPrev('net_profit')}/${iPrev('total_rev')})`],
      roe: [`IF(${sRef('total_eq')}=0,"—",${iRef('net_profit')}/${sRef('total_eq')})`,
            `IF(${sPrev('total_eq')}=0,"—",${iPrev('net_profit')}/${sPrev('total_eq')})`],
      expense_ratio: [`IF(${iRef('total_rev')}=0,"—",${iRef('total_expenses')}/${iRef('total_rev')})`,
                      `IF(${iPrev('total_rev')}=0,"—",${iPrev('total_expenses')}/${iPrev('total_rev')})`],
    };
    const DIRS = Object.fromEntries(ratioDefs.map(d => [d.key, d.dir]));
    const ST = { ok: isAr ? 'سليم' : 'OK', watch: isAr ? 'متابعة' : 'Watch', issue: isAr ? 'مشكلة' : 'Issue', na: '—' };
    let rr = 5;
    let lastSection = null;
    for (const row of state.ratios) {
      if (row.sectionAr && row.sectionAr !== lastSection) {
        sectionTitleRow(wsR, rr, isAr ? row.sectionAr : row.sectionEn, 8, 2); rr++;
        lastSection = row.sectionAr;
      }
      wsR.getCell(rr, 2).value = isAr ? row.ar : row.en;
      wsR.getCell(rr, 3).value = isAr ? row.formulaAr : row.formulaEn;
      const f = F[row.key];
      wsR.getCell(rr, 4).value = f && f[0] ? withResult({ formula: f[0] }, row.actual) : (Number.isFinite(row.actual) ? row.actual : '—');
      wsR.getCell(rr, 5).value = f && f[1] ? withResult({ formula: f[1] }, row.previous) : (Number.isFinite(row.previous) ? row.previous : '—');
      wsR.getCell(rr, 6).value = withResult({ formula: `'${N.settings}'!B${benchRow[row.key]}` }, row.benchmark);
      if (f && f[0]) {
        const dRef = `F${rr}`;
        const statusFx = DIRS[row.key] === 'up'
          ? `IF('${N.settings}'!B${tbBalRowActual}="FALSE","${ST.na}",IF(NOT(ISNUMBER(D${rr})),"${ST.na}",IF(D${rr}>=${dRef},"${ST.ok}",IF(D${rr}>=${dRef}*0.8,"${ST.watch}","${ST.issue}"))))`
          : `IF('${N.settings}'!B${tbBalRowActual}="FALSE","${ST.na}",IF(NOT(ISNUMBER(D${rr})),"${ST.na}",IF(D${rr}<=${dRef},"${ST.ok}",IF(D${rr}<=${dRef}*1.2,"${ST.watch}","${ST.issue}"))))`;
        wsR.getCell(rr, 7).value = { formula: statusFx, result: ST[row.status] ?? ST.na };
      } else {
        wsR.getCell(rr, 7).value = ST[row.status] ?? ST.na;
      }
      wsR.getCell(rr, 8).value = isAr ? `${row.issueAr || ''} — ${row.solAr || ''}` : `${row.issueEn || ''} — ${row.solEn || ''}`;
      for (const c of [4, 5, 6]) wsR.getCell(rr, c).numFmt = row.fmt === 'pct' ? '0.0%' : row.fmt === 'days' ? '#,##0' : '0.00"x"';
      wsR.getCell(rr, 2).alignment = alignText();
      wsR.getCell(rr, 8).alignment = alignText();
      wsR.getCell(rr, 7).alignment = alignCenter();
      const fillFor = row.status === 'ok' ? 'FFDCFCE7' : row.status === 'watch' ? 'FFFEF3C7' : row.status === 'issue' ? 'FFFEE2E2' : null;
      const fontFor = row.status === 'ok' ? 'FF166534' : row.status === 'watch' ? 'FF92400E' : row.status === 'issue' ? 'FF991B1B' : 'FF0F172A';
      if (fillFor) {
        wsR.getCell(rr, 7).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillFor } };
        wsR.getCell(rr, 7).font = { bold: true, color: { argb: fontFor } };
      }
      rr++;
    }
    polishTable(wsR, 5, rr - 1, 8, 2);
    wsR.pageSetup.orientation = 'landscape';
    setupPrint(wsR, true);
  }

  // ================= 9. مقارنة المركز المالي (Position Comparison + Chart) =================
  let pcEndRow = 5;
  {
    const wsPC = getSheet(N.pc);
    wsPC.getColumn(1).width = 4;
    addHeader(wsPC, isAr ? 'مقارنة بنود المركز المالي الرئيسية' : 'Key Position Lines Comparison', 'G', `'${N.settings}'!B${COMPANY_ROW}`, 'B');
    const pcHeads = isAr ? ['البيان', 'الحالي', 'السابق', 'قيمة التغير', 'نسبة التغير'] : ['Line', 'Current', 'Previous', 'Variance', '%'];
    pcHeads.forEach((h, i) => { wsPC.getCell(4, 2 + i).value = h; });
    styleHeaderRow(wsPC, 4, 6, 2);
    wsPC.getColumn(2).width = 42; wsPC.getColumn(3).width = 20; wsPC.getColumn(4).width = 20;
    wsPC.getColumn(5).width = 20; wsPC.getColumn(6).width = 14;
    wsPC.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 95 }];
    const BSNAME = `'${N.bs}'`;
    let pcr = 5;
    for (const line of P.lines.filter(l => l.section !== 'equity')) {
      const cell = bsCell[line.key];
      wsPC.getCell(pcr, 2).value = isAr ? line.ar : line.en;
      wsPC.getCell(pcr, 3).value = cell ? withResult({ formula: `${BSNAME}!${cell.cur}` }, line.cur) : line.cur;
      wsPC.getCell(pcr, 4).value = cell ? withResult({ formula: `${BSNAME}!${cell.prev}` }, line.prev) : line.prev;
      wsPC.getCell(pcr, 5).value = withResult({ formula: `C${pcr}-D${pcr}` }, (line.cur || 0) - (line.prev || 0));
      wsPC.getCell(pcr, 6).value = withResult({ formula: `IF(D${pcr}<=0,"—",(C${pcr}-D${pcr})/ABS(D${pcr}))` },
        (line.prev || 0) <= 0 ? '—' : ((line.cur || 0) - (line.prev || 0)) / Math.abs(line.prev || 0));
      wsPC.getCell(pcr, 6).numFmt = '0.0%;@';
      for (let c = 3; c <= 5; c++) wsPC.getCell(pcr, c).numFmt = moneyFmt;
      wsPC.getCell(pcr, 2).alignment = alignText();
      wsPC.getCell(pcr, 6).alignment = alignCenter();
      pcr++;
    }
    pcEndRow = pcr - 1;
    polishTable(wsPC, 5, pcEndRow, 6, 2);
    setupPrint(wsPC);
  }

  // ================= 10. مقارنة الإيرادات والمصاريف (Revenue & Expenses Comparison + Charts) =================
  let icEndRow = 5;
  {
    const wsIC = getSheet(N.ic);
    wsIC.getColumn(1).width = 4;
    addHeader(wsIC, isAr ? 'مقارنة الإيرادات والتكاليف والمصاريف الخمسة' : 'Revenue, Costs & Expenses Comparison', 'G', `'${N.settings}'!B${COMPANY_ROW}`, 'B');
    const icHeads = isAr ? ['البيان', 'الحالي', 'السابق', 'قيمة التغير', 'نسبة التغير'] : ['Line', 'Current', 'Previous', 'Variance', '%'];
    icHeads.forEach((h, i) => { wsIC.getCell(4, 2 + i).value = h; });
    styleHeaderRow(wsIC, 4, 6, 2);
    wsIC.getColumn(2).width = 38; wsIC.getColumn(3).width = 18; wsIC.getColumn(4).width = 18;
    wsIC.getColumn(5).width = 18; wsIC.getColumn(6).width = 15;
    wsIC.getColumn(7).width = 15;
    wsIC.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 95 }];
    const ISNAME = `'${N.is}'`;
    let icr = 5;
    const icRow = (label, curF, curV, prevF, prevV, bold = false) => {
      wsIC.getCell(icr, 2).value = label;
      wsIC.getCell(icr, 3).value = withResult({ formula: curF }, curV);
      wsIC.getCell(icr, 4).value = withResult({ formula: prevF }, prevV);
      wsIC.getCell(icr, 5).value = withResult({ formula: `C${icr}-D${icr}` }, (curV || 0) - (prevV || 0));
      wsIC.getCell(icr, 6).value = withResult({ formula: `IF(D${icr}<=0,"—",(C${icr}-D${icr})/ABS(D${icr}))` },
        (prevV || 0) <= 0 ? '—' : ((curV || 0) - (prevV || 0)) / Math.abs(prevV || 0));
      wsIC.getCell(icr, 6).numFmt = '0.0%;@';
      for (let c = 3; c <= 5; c++) wsIC.getCell(icr, c).numFmt = moneyFmt;
      wsIC.getCell(icr, 2).alignment = alignText();
      wsIC.getCell(icr, 6).alignment = alignCenter();
      if (bold) styleTotals(wsIC, icr, 6, false, 2);
      icr++;
    };
    for (const key of ['revenue', 'rent_rev']) {
      const l = INC.lines.find(x => x.key === key);
      if (l) icRow(isAr ? l.ar : l.en, `${ISNAME}!${isCell[key].cur}`, l.cur, `${ISNAME}!${isCell[key].prev}`, l.prev);
    }
    icRow(isAr ? 'إجمالي الإيرادات' : 'Total revenue', `${ISNAME}!${isCell.total_rev.cur}`, INC.revenue, `${ISNAME}!${isCell.total_rev.prev}`, INC.revenuePrev, true);
    icRow(isAr ? 'تكلفة النشاط والمشتريات' : 'Cost of activity and purchases', `${ISNAME}!${isCell.purchases.cur}`, INC.purchases, `${ISNAME}!${isCell.purchases.prev}`, INC.prev.purchases);
    icRow(isAr ? 'مصاريف التشغيل' : 'Operating expenses', `${ISNAME}!${isCell.op_exp.cur}`, INC.opExpenses, `${ISNAME}!${isCell.op_exp.prev}`, INC.prev.opExpenses);
    icRow(isAr ? 'مجمل الربح' : 'Gross profit', `${ISNAME}!${isCell.gross_profit.cur}`, INC.grossProfit, `${ISNAME}!${isCell.gross_profit.prev}`, INC.prevGrossProfit, true);
    icRow(isAr ? 'مصاريف إدارية وعمومية' : 'Administrative & general expenses', `${ISNAME}!${isCell.admin_exp.cur}`, INC.adminExpenses, `${ISNAME}!${isCell.admin_exp.prev}`, INC.prev.adminExpenses);
    icRow(isAr ? 'مصاريف دعاية وإعلان' : 'Advertising and publicity expenses', `${ISNAME}!${isCell.advertising.cur}`, INC.advertising, `${ISNAME}!${isCell.advertising.prev}`, INC.prev.advertising);
    icRow(isAr ? 'مصاريف تمويل' : 'Financing expenses', `${ISNAME}!${isCell.financing.cur}`, INC.financing, `${ISNAME}!${isCell.financing.prev}`, INC.prev.financing);
    icRow(isAr ? 'صافي ربح الفترة' : 'Net profit for the period', `${ISNAME}!${isCell.net_profit.cur}`, INC.netProfit, `${ISNAME}!${isCell.net_profit.prev}`, INC.prevNetProfit, true);
    icEndRow = icr - 1;
    polishTable(wsIC, 5, icEndRow, 6, 2);
    setupPrint(wsIC);
  }

  // ================= 11. الإيضاحات (21 Notes + FA Roll-Forward Schedule) =================
  {
    const wsN = getSheet(N.notes);
    wsN.getColumn(1).width = 4;
    addHeader(wsN, isAr ? 'الإيضاحات المتممة للقوائم المالية' : 'Notes to the Financial Statements', 'E', `'${N.settings}'!B${COMPANY_ROW}`, 'B');
    const notes = state.notes
      || ((typeof buildNotes !== 'undefined' ? buildNotes : require('./notes.js').buildNotes)(state.statements, tb, isAr ? 'ar' : 'en'));
    let nr = 5;
    for (const note of notes) {
      wsN.getCell(nr, 2).value = isAr ? note.ar : note.en;
      wsN.getCell(nr, 2).font = { bold: true, size: 11, color: { argb: C_COBALT } };
      wsN.getCell(nr, 2).alignment = alignText();
      nr++;
      if (note.schedule) {
        const sched = note.schedule;
        const heads = isAr
          ? ['فئة الأصول', 'تكلفة أول المدة', 'إضافات', 'استبعاد', 'التكلفة نهاية المدة',
             'مجمع الإهلاك أول المدة', 'إهلاك الفترة', 'إهلاك الاستبعاد', 'مجمع الإهلاك نهاية المدة', 'صافي القيمة الدفترية']
          : ['Asset class', 'Opening cost', 'Additions', 'Disposals', 'Closing cost',
             'Opening depr.', 'Period depr.', 'Depr. disposals', 'Closing depr.', 'Net book value'];
        heads.forEach((h, i) => { wsN.getCell(nr, i + 2).value = h; });
        styleHeaderRow(wsN, nr, 11, 2);
        nr++;
        for (const row2 of [...sched.rows, sched.total]) {
          wsN.getCell(nr, 2).value = isAr ? row2.cls.ar : row2.cls.en;
          wsN.getCell(nr, 2).alignment = alignText();
          const vals = [row2.openingCost, row2.additions, row2.disposals, row2.closingCost,
            row2.openingDep, row2.periodDepreciation, row2.depDisposals, row2.closingDep, row2.netBookValue];
          vals.forEach((v, i) => {
            wsN.getCell(nr, i + 3).value = v;
            wsN.getCell(nr, i + 3).numFmt = moneyFmt;
          });
          if (row2.cls.key === 'total') styleTotals(wsN, nr, 11, true, 2);
          nr++;
        }
      } else if (note.breakdown) {
        for (const b of note.breakdown) {
          wsN.getCell(nr, 2).value = isAr ? b.ar : b.en;
          wsN.getCell(nr, 3).value = b.cur;
          wsN.getCell(nr, 4).value = b.prev || 0;
          wsN.getCell(nr, 3).numFmt = moneyFmt;
          wsN.getCell(nr, 4).numFmt = moneyFmt;
          wsN.getCell(nr, 2).alignment = alignText();
          nr++;
        }
        wsN.getCell(nr, 2).value = isAr ? 'الإجمالي' : 'Total';
        wsN.getCell(nr, 3).value = note.current;
        wsN.getCell(nr, 4).value = note.previous || 0;
        wsN.getCell(nr, 3).numFmt = moneyFmt;
        wsN.getCell(nr, 4).numFmt = moneyFmt;
        styleTotals(wsN, nr, 4, false, 2);
        nr++;
      } else if (note.items && note.items.length) {
        for (const item of note.items.slice(0, 120)) {
          wsN.getCell(nr, 2).value = item.code;
          wsN.getCell(nr, 3).value = item.name;
          wsN.getCell(nr, 4).value = item.prev || 0;
          wsN.getCell(nr, 5).value = item.balance;
          wsN.getCell(nr, 4).numFmt = moneyFmt;
          wsN.getCell(nr, 5).numFmt = moneyFmt;
          wsN.getCell(nr, 2).alignment = alignCenter();
          wsN.getCell(nr, 3).alignment = alignText();
          nr++;
        }
        wsN.getCell(nr, 3).value = isAr ? 'الإجمالي' : 'Total';
        wsN.getCell(nr, 4).value = note.previous || 0;
        wsN.getCell(nr, 5).value = note.current;
        wsN.getCell(nr, 4).numFmt = moneyFmt;
        wsN.getCell(nr, 5).numFmt = moneyFmt;
        styleTotals(wsN, nr, 5, false, 2);
        nr++;
      }
      nr++;
    }
    wsN.getColumn(2).width = 20; wsN.getColumn(3).width = 46; wsN.getColumn(4).width = 20; wsN.getColumn(5).width = 20;
    wsN.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 95 }];
    setupPrint(wsN);
  }

  // ================= 12. الملخص التنفيذي (Executive Summary + Chart Data Tables) =================
  // wsD was created first so it occupies sheet1.xml; fill in the content here.
  const wsD = getSheet(N.exec);
  wsD.getColumn(1).width = 4;
  for (let c = 2; c <= 13; c++) wsD.getColumn(c).width = 14.5;
  const BSNAME = `'${N.bs}'`;
  const ISNAME = `'${N.is}'`;

  wsD.mergeCells('B2:M2');
  const banner = wsD.getCell('B2');
  banner.value = { formula: `IF('${N.settings}'!B${COMPANY_ROW}="","${isAr ? 'التقرير المالي التنفيذي المعتمد' : 'MIZAN Financial Report'}",'${N.settings}'!B${COMPANY_ROW})` };
  banner.font = { bold: true, size: 19, color: { argb: 'FFFFFFFF' } };
  banner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C_CHARCOAL } };
  banner.alignment = { horizontal: 'center', vertical: 'middle' };
  wsD.getRow(2).height = 30;

  wsD.mergeCells('B3:M3');
  const sub = wsD.getCell('B3');
  sub.value = (isAr ? 'التقرير المالي التنفيذي المعتمد' : 'Executive Summary') + (state.period ? ' — ' + state.period : '');
  sub.font = { size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
  sub.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C_COBALT } };
  sub.alignment = { horizontal: 'center', vertical: 'middle' };
  wsD.getRow(3).height = 20;

  wsD.mergeCells('B4:M4');
  const pill = wsD.getCell('B4');
  pill.value = { formula: `IF('${N.settings}'!B${tbBalRowActual}="TRUE","${isAr ? '✓ ميزان المراجعة متوازن' : '✓ Trial balance balanced'}","${isAr ? '✗ غير متوازن' : '✗ Unbalanced'}")` };
  pill.font = { bold: true, size: 10.5, color: { argb: tbBalanced ? 'FF166534' : 'FF991B1B' } };
  pill.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: tbBalanced ? 'FFDCFCE7' : 'FFFEE2E2' } };
  pill.alignment = { horizontal: 'center', vertical: 'middle' };
  wsD.getRow(4).height = 22;

  const kpis = [
    { label: isAr ? 'إجمالي الأصول' : 'Total assets', f: `${BSNAME}!${bsCell.total_assets.cur}`, v: P.totalAssets, fmt: moneyFmt, accent: C_COBALT },
    { label: isAr ? 'إجمالي الالتزامات' : 'Total liabilities', f: `${BSNAME}!${bsCell.total_liab.cur}`, v: P.totalLiabilities, fmt: moneyFmt, accent: C_CORAL },
    { label: isAr ? 'إجمالي حقوق الملكية' : 'Total equity', f: `${BSNAME}!${bsCell.total_eq.cur}`, v: P.totalEquity, fmt: moneyFmt, accent: C_CHARCOAL },
    { label: isAr ? 'نسبة التداول' : 'Current ratio', f: `${BSNAME}!${bsCell.total_ca.cur}/${BSNAME}!${bsCell.total_cl.cur}`, v: P.sections.currentLiabilities.current ? P.sections.currentAssets.current / P.sections.currentLiabilities.current : 0, fmt: '0.00"x"', accent: 'FF166534' },
    { label: isAr ? 'إجمالي الإيرادات' : 'Total revenue', f: `${ISNAME}!${isCell.total_rev.cur}`, v: INC.revenue, fmt: moneyFmt, accent: 'FF1D4ED8' },
    { label: isAr ? 'إجمالي التكاليف والمصروفات' : 'Total costs & expenses', f: `${ISNAME}!${isCell.total_expenses.cur}`, v: INC.totalUses, fmt: moneyFmt, accent: C_CORAL },
    { label: isAr ? 'مجمل الربح' : 'Gross profit', f: `${ISNAME}!${isCell.gross_profit.cur}`, v: INC.grossProfit, fmt: moneyFmt, accent: C_COBALT },
    { label: isAr ? 'صافي ربح الفترة' : 'Net profit', f: `${ISNAME}!${isCell.net_profit.cur}`, v: INC.netProfit, fmt: moneyFmt, accent: 'FF166534' },
  ];
  const cardFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
  const cardBorder = { style: 'thin', color: { argb: 'FFCBD5E1' } };
  const starts = ['B', 'E', 'H', 'K'];
  kpis.forEach((kp, i) => {
    // 8 KPI cards in rows 4–10: labels on row 6/9, values on row 7/10
    const rowBase = i < 4 ? 5 : 8;
    const col = starts[i % 4];
    const next = String.fromCharCode(col.charCodeAt(0) + 2);
    wsD.mergeCells(col + (rowBase + 1) + ':' + next + (rowBase + 1));
    wsD.mergeCells(col + (rowBase + 2) + ':' + next + (rowBase + 2));
    const labelCell = wsD.getCell(col + (rowBase + 1));
    labelCell.value = kp.label;
    labelCell.font = { size: 9.5, color: { argb: 'FF475569' }, bold: true };
    labelCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    const valueCell = wsD.getCell(col + (rowBase + 2));
    valueCell.value = withResult({ formula: kp.f }, kp.v);
    valueCell.numFmt = kp.fmt;
    valueCell.font = { bold: true, size: 14, color: { argb: kp.accent } };
    valueCell.alignment = { horizontal: 'center', vertical: 'middle' };
    for (let cCode = col.charCodeAt(0); cCode <= next.charCodeAt(0); cCode++) {
      const cc = String.fromCharCode(cCode);
      wsD.getCell(cc + (rowBase + 1)).fill = cardFill;
      wsD.getCell(cc + (rowBase + 1)).border = { top: cardBorder, left: cardBorder, right: cardBorder };
      wsD.getCell(cc + (rowBase + 2)).fill = cardFill;
      wsD.getCell(cc + (rowBase + 2)).border = { left: cardBorder, right: cardBorder, bottom: { style: 'medium', color: { argb: kp.accent } } };
    }
  });
  wsD.getRow(6).height = 20; wsD.getRow(7).height = 28;
  wsD.getRow(9).height = 20; wsD.getRow(10).height = 28;
  wsD.getRow(5).height = 8; wsD.getRow(8).height = 8; wsD.getRow(11).height = 10;

  // Executive Summary narrative box in rows 12–16 (B12:M16)
  wsD.mergeCells('B12:M12');
  const narrTitle = wsD.getCell('B12');
  narrTitle.value = isAr
    ? `القراءة المالية التنفيذية${state.period ? ' — ' + state.period : ''}`
    : `Executive Financial Reading${state.period ? ' — ' + state.period : ''}`;
  narrTitle.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
  narrTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C_COBALT } };
  narrTitle.alignment = { horizontal: 'center', vertical: 'middle' };
  wsD.getRow(12).height = 24;

  const fmtM = v => {
    const n = Number(v) || 0;
    return (isAr ? '' : '') + (Math.abs(n) / 1e6).toFixed(2) + (isAr ? ' مليون' : 'M');
  };
  const pRev = INC.revenuePrev || 0;
  const revGrowth = pRev > 0 ? (INC.revenue - pRev) / Math.abs(pRev) : null;
  const narrativeLines = isAr ? [
    `1. الربحية: بلغت الإيرادات ${fmtM(INC.revenue)}${revGrowth !== null ? ` (${revGrowth >= 0 ? '+' : ''}${(revGrowth * 100).toFixed(1)}% مقارنة بالفترة السابقة)` : ''}، وصافي الربح ${fmtM(INC.netProfit)} بهامش ${(INC.netMargin * 100 || (INC.netMargin === undefined ? 0 : 0)).toFixed(1)}%.`,
    `2. المركز المالي وفق IAS 1: إجمالي الأصول ${fmtM(P.totalAssets)} مقابل التزامات ${fmtM(P.totalLiabilities)} وحقوق ملكية ${fmtM(P.totalEquity)}.`,
    `3. السيولة والرافعة: نسبة التداول ${(P.sections.currentLiabilities.current ? P.sections.currentAssets.current / P.sections.currentLiabilities.current : 0).toFixed(2)}x وحقوق الملكية تغطي ${P.totalLiabilities > 0 ? ((P.totalEquity / P.totalLiabilities) * 100).toFixed(0) : 100}% من الالتزامات.`,
    `4. التوصية: ${tbBalanced ? 'الميزان متوازن ويمكن الاعتماد على النتائج لاتخاذ القرار.' : 'الميزان غير متوازن — يلزم معالجة فرق الرصيد قبل الاعتماد.'}`,
  ] : [
    `1. Profitability: revenue of ${fmtM(INC.revenue)}${revGrowth !== null ? ` (${revGrowth >= 0 ? '+' : ''}${(revGrowth * 100).toFixed(1)}% vs previous)` : ''} and net profit of ${fmtM(INC.netProfit)}.`,
    `2. Position per IAS 1: total assets of ${fmtM(P.totalAssets)} against liabilities of ${fmtM(P.totalLiabilities)} and equity of ${fmtM(P.totalEquity)}.`,
    `3. Liquidity & leverage: current ratio of ${(P.sections.currentLiabilities.current ? P.sections.currentAssets.current / P.sections.currentLiabilities.current : 0).toFixed(2)}x; equity covers ${P.totalLiabilities > 0 ? ((P.totalEquity / P.totalLiabilities) * 100).toFixed(0) : 100}% of liabilities.`,
    `4. Recommendation: ${tbBalanced ? 'the trial balance is balanced and the results are decision-ready.' : 'the trial balance is unbalanced — resolve the difference before relying on the figures.'}`,
  ];
  narrativeLines.forEach((txt, i) => {
    const rr = 13 + i;
    wsD.mergeCells(`B${rr}:M${rr}`);
    const cell = wsD.getCell(rr, 2);
    cell.value = txt;
    cell.font = { size: 10.5, color: { argb: C_CHARCOAL } };
    cell.alignment = { wrapText: true, vertical: 'middle', horizontal: isAr ? 'right' : 'left', indent: 1 };
    wsD.getRow(rr).height = 30;
  });
  for (let rr = 12; rr <= 16; rr++) {
    for (let cc = 2; cc <= 13; cc++) {
      const cell = wsD.getCell(rr, cc);
      if (rr >= 13) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rr % 2 ? 'FFFFFFFF' : 'FFF8FAFC' } };
      cell.border = {
        ...(cell.border || {}),
        left: cc === 2 ? { style: 'thin', color: { argb: C_DIVIDER } } : undefined,
        right: cc === 13 ? { style: 'thin', color: { argb: C_DIVIDER } } : undefined,
        top: rr === 12 ? { style: 'thin', color: { argb: C_COBALT } } : undefined,
        bottom: rr === 16 ? { style: 'double', color: { argb: C_COBALT } } : undefined,
      };
    }
  }
  wsD.getRow(17).height = 10;

  // Chart data tables at Row 47 (Charts sit visually in Rows 17..45)
  wsD.getCell('B47').value = isAr ? 'البند' : 'Asset';
  wsD.getCell('C47').value = isAr ? 'القيمة' : 'Value';
  const assetItems = P.lines.filter(l => ['inv_re', 'wip', 'related_dr', 'other_debit', 'banks', 'receivables', 'fixed_assets', 'inv_funds'].includes(l.key) && Math.abs(l.cur) > 0.01).slice(0, 6);
  assetItems.forEach((l, idx) => {
    const rr = 48 + idx;
    wsD.getCell(rr, 2).value = isAr ? l.ar : l.en;
    wsD.getCell(rr, 3).value = withResult({ formula: `${BSNAME}!${bsCell[l.key].cur}` }, Math.max(0, l.cur));
    wsD.getCell(rr, 3).numFmt = moneyFmt;
  });
  const assetMaxRow = 47 + Math.max(1, assetItems.length);

  wsD.getCell('E47').value = isAr ? 'البند' : 'Liability/Equity';
  wsD.getCell('F47').value = isAr ? 'القيمة' : 'Value';
  const leItems = [
    ...P.lines.filter(l => ['loans_lt', 'related_cr', 'suppliers', 'overdraft', 'other_credit', 'emp_prov', 'inv_loss'].includes(l.key) && Math.abs(l.cur) > 0.01).slice(0, 4)
      .map(l => ({ lbl: isAr ? l.ar : l.en, f: `${BSNAME}!${bsCell[l.key].cur}`, v: Math.max(0, l.cur) })),
    { lbl: isAr ? 'إجمالي حقوق الملكية' : 'Total Equity', f: `${BSNAME}!${bsCell.total_eq.cur}`, v: Math.max(0, P.totalEquity) },
  ];
  leItems.forEach((it, idx) => {
    const rr = 48 + idx;
    wsD.getCell(rr, 5).value = it.lbl;
    wsD.getCell(rr, 6).value = withResult({ formula: it.f }, it.v);
    wsD.getCell(rr, 6).numFmt = moneyFmt;
  });
  const leMaxRow = 47 + Math.max(1, leItems.length);

  wsD.getCell('H47').value = isAr ? 'البند' : 'Line';
  wsD.getCell('I47').value = isAr ? 'الحالي' : 'Current';
  wsD.getCell('J47').value = isAr ? 'السابق' : 'Previous';
  const isChartRows = [
    { lbl: isAr ? 'إجمالي الإيرادات' : 'Revenue', fC: `${ISNAME}!${isCell.total_rev.cur}`, vC: INC.revenue, fP: `${ISNAME}!${isCell.total_rev.prev}`, vP: INC.revenuePrev },
    { lbl: isAr ? 'تكلفة النشاط' : 'COGS', fC: `${ISNAME}!${isCell.purchases.cur}`, vC: INC.purchases, fP: `${ISNAME}!${isCell.purchases.prev}`, vP: INC.prev.purchases },
    { lbl: isAr ? 'مصاريف التشغيل' : 'Operating', fC: `${ISNAME}!${isCell.op_exp.cur}`, vC: INC.opExpenses, fP: `${ISNAME}!${isCell.op_exp.prev}`, vP: INC.prev.opExpenses },
    { lbl: isAr ? 'مصاريف إدارية' : 'Admin', fC: `${ISNAME}!${isCell.admin_exp.cur}`, vC: INC.adminExpenses, fP: `${ISNAME}!${isCell.admin_exp.prev}`, vP: INC.prev.adminExpenses },
    { lbl: isAr ? 'صافي الربح' : 'Net Profit', fC: `${ISNAME}!${isCell.net_profit.cur}`, vC: INC.netProfit, fP: `${ISNAME}!${isCell.net_profit.prev}`, vP: INC.prevNetProfit },
  ];
  isChartRows.forEach((it, idx) => {
    const rr = 48 + idx;
    wsD.getCell(rr, 8).value = it.lbl;
    wsD.getCell(rr, 9).value = withResult({ formula: it.fC }, it.vC);
    wsD.getCell(rr, 10).value = withResult({ formula: it.fP }, it.vP);
    wsD.getCell(rr, 9).numFmt = moneyFmt;
    wsD.getCell(rr, 10).numFmt = moneyFmt;
  });
  const isMaxRow = 47 + isChartRows.length;

  wsD.getCell('L47').value = isAr ? 'المؤشر' : 'Ratio';
  wsD.getCell('M47').value = isAr ? 'الشركة' : 'Actual';
  wsD.getCell('N47').value = isAr ? 'المعيار' : 'Benchmark';
  const validRatios = (state.ratios || []).filter(r => r.actual !== null && Number.isFinite(r.actual) && r.benchmark > 0).slice(0, 6);
  validRatios.forEach((rt, idx) => {
    const rr = 48 + idx;
    const normAct = Math.min(2.5, Math.max(0, rt.actual / rt.benchmark));
    wsD.getCell(rr, 12).value = isAr ? rt.ar : rt.en;
    wsD.getCell(rr, 13).value = Number(normAct.toFixed(3));
    wsD.getCell(rr, 14).value = 1.0;
    wsD.getCell(rr, 13).numFmt = '0%';
    wsD.getCell(rr, 14).numFmt = '0%';
  });
  const ratMaxRow = 47 + Math.max(1, validRatios.length);

  for (const [c1, c2] of [[2, 3], [5, 6], [8, 10], [12, 14]]) {
    for (let cc = c1; cc <= c2; cc++) {
      const hCell = wsD.getCell(47, cc);
      hCell.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
      hCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C_COBALT } };
      hCell.alignment = alignCenter();
    }
  }
  wsD.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  // RTL view is set AFTER all cells/merges so ExcelJS never drops it on the
  // exec sheet (sheet1.xml) — Excel must always open it right-to-left in Arabic.
  wsD.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 95 }];

  // Sheets are already created in final display order (exec first), so
  // wb.worksheets — ExcelJS's orderNo-sorted view — matches sheet{N}.xml
  // file indices 1:1. No orderNo override is needed or wanted here.

  const chartMeta = {
    isAr,
    chartMode: state.chartType || 'bar',
    execSheetName: N.exec,
    pcSheetName: N.pc,
    icSheetName: N.ic,
    assetMaxRow,
    leMaxRow,
    isMaxRow,
    ratMaxRow,
    pcEndRow,
    icEndRow,
  };

  return { wb, structure: { totalsRow, bsCell, isCell, benchRow, tbBalanced, yoyRow, companyRow: COMPANY_ROW }, chartMeta };
}

// ============================================================================
// OOXML NATIVE CHART INJECTOR (Injects Real Excel Charts into .xlsx ZIP)
// ============================================================================

function xmlEsc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function buildDoughnutChartXml(title, seriesTitleRef, catRange, valRange, colors) {
  const dPts = colors.map((hex, i) =>
    `<c:dPt><c:idx val="${i}"/><c:spPr><a:solidFill><a:srgbClr val="${hex}"/></a:solidFill></c:spPr></c:dPt>`
  ).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:style val="10"/>
  <c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>
  <c:chart>
    <c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1200" b="1"><a:solidFill><a:srgbClr val="1E3A8A"/></a:solidFill></a:defRPr></a:pPr><a:r><a:rPr lang="ar-SA" sz="1200" b="1"/><a:t>${xmlEsc(title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>
    <c:plotArea>
      <c:layout/>
      <c:doughnutChart>
        <c:varyColors val="1"/>
        <c:ser>
          <c:idx val="0"/><c:order val="0"/>
          <c:tx><c:strRef><c:f>${xmlEsc(seriesTitleRef)}</c:f></c:strRef></c:tx>
          ${dPts}
          <c:cat><c:strRef><c:f>${xmlEsc(catRange)}</c:f></c:strRef></c:cat>
          <c:val><c:numRef><c:f>${xmlEsc(valRange)}</c:f></c:numRef></c:val>
        </c:ser>
        <c:firstSliceAng val="0"/>
        <c:holeSize val="52"/>
      </c:doughnutChart>
    </c:plotArea>
    <c:legend><c:legendPos val="r"/><c:overlay val="0"/></c:legend>
    <c:plotVisOnly val="1"/>
  </c:chart>
</c:chartSpace>`;
}

function buildSeriesChartXml(chartMode, title, catRange, seriesList, forceDir = null) {
  const isArea = chartMode === 'wave';
  const dir = forceDir || (chartMode === 'hbar' ? 'bar' : 'col');
  const serXml = seriesList.map((s, idx) => `
    <c:ser>
      <c:idx val="${idx}"/><c:order val="${idx}"/>
      <c:tx><c:strRef><c:f>${xmlEsc(s.titleRef)}</c:f></c:strRef></c:tx>
      <c:spPr><a:solidFill><a:srgbClr val="${s.color}"/></a:solidFill><a:ln w="19050"><a:solidFill><a:srgbClr val="${s.color}"/></a:solidFill></a:ln></c:spPr>
      <c:cat><c:strRef><c:f>${xmlEsc(catRange)}</c:f></c:strRef></c:cat>
      <c:val><c:numRef><c:f>${xmlEsc(s.valRange)}</c:f></c:numRef></c:val>
    </c:ser>`).join('');

  const plotTag = isArea
    ? `<c:areaChart><c:grouping val="standard"/>${serXml}<c:axId val="10"/><c:axId val="100"/></c:areaChart>`
    : `<c:barChart><c:barDir val="${dir}"/><c:grouping val="clustered"/>${serXml}<c:gapWidth val="140"/><c:axId val="10"/><c:axId val="100"/></c:barChart>`;

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:style val="10"/>
  <c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>
  <c:chart>
    <c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1200" b="1"><a:solidFill><a:srgbClr val="1E3A8A"/></a:solidFill></a:defRPr></a:pPr><a:r><a:rPr lang="ar-SA" sz="1200" b="1"/><a:t>${xmlEsc(title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>
    <c:plotArea>
      <c:layout/>
      ${plotTag}
      <c:catAx><c:axId val="10"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:axPos val="b"/><c:crossAx val="100"/></c:catAx>
      <c:valAx><c:axId val="100"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:axPos val="l"/><c:majorGridlines/><c:crossAx val="10"/></c:valAx>
    </c:plotArea>
    <c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend>
    <c:plotVisOnly val="1"/>
  </c:chart>
</c:chartSpace>`;
}

function buildDrawingXml(anchors) {
  const items = anchors.map((a, i) => `
  <xdr:oneCellAnchor>
    <xdr:from><xdr:col>${a.col}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${a.row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>
    <xdr:ext cx="${a.cx}" cy="${a.cy}"/>
    <xdr:graphicFrame macro="">
      <xdr:nvGraphicFramePr><xdr:cNvPr id="${i + 1}" name="Chart ${i + 1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>
      <xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>
      <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId${i + 1}"/></a:graphicData></a:graphic>
    </xdr:graphicFrame>
    <xdr:clientData/>
  </xdr:oneCellAnchor>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${items}
</xdr:wsDr>`;
}

function buildDrawingRelsXml(chartIndices) {
  const rels = chartIndices.map((cIdx, i) =>
    `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${cIdx}.xml"/>`
  ).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels}</Relationships>`;
}

async function injectChartsIntoBuffer(rawBuffer, wb, meta) {
  const JSZipLib = (typeof window !== 'undefined' && window.JSZip)
    ? window.JSZip
    : (typeof require !== 'undefined' ? require('jszip') : null);
  if (!JSZipLib) return rawBuffer;

  const zip = await JSZipLib.loadAsync(rawBuffer);
  const { isAr, chartMode, execSheetName, pcSheetName, icSheetName, assetMaxRow, leMaxRow, isMaxRow, ratMaxRow, pcEndRow, icEndRow } = meta;

  const EX = `'${execSheetName}'`;
  const PC = `'${pcSheetName}'`;
  const IC = `'${icSheetName}'`;
  const palette = ['1E3A8A', 'D95D39', '1E293B', '15803D', '3B82F6', '94A3B8'];

  const charts = [
    buildDoughnutChartXml(isAr ? 'توزيع هيكل الأصول' : 'Asset Structure', `${EX}!$C$47`, `${EX}!$B$48:$B$${assetMaxRow}`, `${EX}!$C$48:$C$${assetMaxRow}`, palette),
    buildDoughnutChartXml(isAr ? 'توزيع هيكل الالتزامات وحقوق الملكية' : 'Liabilities & Equity Structure', `${EX}!$F$47`, `${EX}!$E$48:$E$${leMaxRow}`, `${EX}!$F$48:$F$${leMaxRow}`, palette),
    buildSeriesChartXml(chartMode, isAr ? 'مقارنة الإيرادات والمصاريف والأرباح' : 'Revenue & Expenses Comparison', `${EX}!$H$48:$H$${isMaxRow}`, [
      { titleRef: `${EX}!$I$47`, valRange: `${EX}!$I$48:$I$${isMaxRow}`, color: '1E3A8A' },
      { titleRef: `${EX}!$J$47`, valRange: `${EX}!$J$48:$J$${isMaxRow}`, color: '94A3B8' },
    ]),
    buildSeriesChartXml(chartMode === 'donut' ? 'hbar' : chartMode, isAr ? 'مؤشرات الأداء والرافعة مقابل معيار البنك' : 'Ratios vs Bank Benchmark', `${EX}!$L$48:$L$${ratMaxRow}`, [
      { titleRef: `${EX}!$M$47`, valRange: `${EX}!$M$48:$M$${ratMaxRow}`, color: '1E3A8A' },
      { titleRef: `${EX}!$N$47`, valRange: `${EX}!$N$48:$N$${ratMaxRow}`, color: 'D95D39' },
    ], chartMode === 'bar' ? 'bar' : null),
    buildSeriesChartXml(chartMode === 'donut' ? 'col' : chartMode, isAr ? 'مقارنة بنود المركز المالي الرئيسية' : 'Position Comparison', `${PC}!$B$5:$B$${pcEndRow}`, [
      { titleRef: `${PC}!$C$4`, valRange: `${PC}!$C$5:$C$${pcEndRow}`, color: '1E3A8A' },
      { titleRef: `${PC}!$D$4`, valRange: `${PC}!$D$5:$D$${pcEndRow}`, color: 'D95D39' },
    ]),
    buildSeriesChartXml(chartMode === 'donut' ? 'col' : chartMode, isAr ? 'مقارنة الإيرادات والمصروفات الخمسة' : 'Revenue & Expenses Comparison', `${IC}!$B$5:$B$${icEndRow}`, [
      { titleRef: `${IC}!$C$4`, valRange: `${IC}!$C$5:$C$${icEndRow}`, color: '1E3A8A' },
      { titleRef: `${IC}!$D$4`, valRange: `${IC}!$D$5:$D$${icEndRow}`, color: '94A3B8' },
    ]),
    buildSeriesChartXml('col', isAr ? 'صافي قيمة التغير (الفروقات)' : 'Net Variance', `${IC}!$B$5:$B$${icEndRow}`, [
      { titleRef: `${IC}!$E$4`, valRange: `${IC}!$E$5:$E$${icEndRow}`, color: 'D95D39' },
    ]),
  ];

  charts.forEach((xml, i) => zip.file(`xl/charts/chart${i + 1}.xml`, xml));

  // ExcelJS writes xl/worksheets/sheet{N}.xml by 1-based creation-order id
  // (wb.worksheets is orderNo-sorted, which now matches creation order).
  const sheetIdxOf = name => {
    const idx = wb.worksheets.findIndex(w => w.name === name);
    return idx >= 0 ? idx + 1 : -1;
  };

  const attachDrawingToSheet = async (sheetIdx, drawingIdx, anchors, chartIndices) => {
    if (sheetIdx < 1) return;
    const sheetPath = `xl/worksheets/sheet${sheetIdx}.xml`;
    const relsPath = `xl/worksheets/_rels/sheet${sheetIdx}.xml.rels`;
    zip.file(`xl/drawings/drawing${drawingIdx}.xml`, buildDrawingXml(anchors));
    zip.file(`xl/drawings/_rels/drawing${drawingIdx}.xml.rels`, buildDrawingRelsXml(chartIndices));

    const sheetXml = zip.file(sheetPath);
    if (!sheetXml) return;
    let sXml = await sheetXml.async('string');
    let rXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`;
    if (zip.file(relsPath)) rXml = await zip.file(relsPath).async('string');
    const rId = `rIdDraw${drawingIdx}`;
    if (!rXml.includes(rId)) {
      rXml = rXml.replace('</Relationships>', `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${drawingIdx}.xml"/></Relationships>`);
      zip.file(relsPath, rXml);
    }
    if (!sXml.includes(`r:id="${rId}"`)) {
      const drawingTag = `<drawing r:id="${rId}"/>`;
      // OOXML schema: <drawing> must precede <extLst> inside <worksheet>
      if (sXml.includes('<extLst>')) {
        sXml = sXml.replace('<extLst>', `${drawingTag}<extLst>`);
      } else {
        sXml = sXml.replace('</worksheet>', `${drawingTag}</worksheet>`);
      }
      zip.file(sheetPath, sXml);
    }

    // RTL hard guard: when the app language is Arabic, the exec sheet must
    // carry rightToLeft="1" or Excel opens it left-to-right. ExcelJS writes
    // <sheetView> as an empty self-closing tag in some versions, so patch
    // both shapes here after injection.
    if (isAr && sheetIdx === 1) {
      let fixed = await zip.file(sheetPath).async('string');
      if (!fixed.includes('rightToLeft="1"')) {
        fixed = fixed
          .replace(/<sheetView([^>]*?)\/>/, (m, attrs) => `<sheetView${attrs} rightToLeft="1"/>`)
          .replace(/<sheetView([^>]*?)>/, (m, attrs) => `<sheetView${attrs} rightToLeft="1">`);
        zip.file(sheetPath, fixed);
      }
    }
  };

  await attachDrawingToSheet(sheetIdxOf(execSheetName), 1, [
    { col: 1, row: 17, cx: 5650000, cy: 2350000 },
    { col: 7, row: 17, cx: 5650000, cy: 2350000 },
    { col: 1, row: 32, cx: 5650000, cy: 2450000 },
    { col: 7, row: 32, cx: 5650000, cy: 2450000 },
  ], [1, 2, 3, 4]);

  await attachDrawingToSheet(sheetIdxOf(pcSheetName), 2, [
    { col: 1, row: pcEndRow + 2, cx: 9600000, cy: 3100000 },
  ], [5]);

  await attachDrawingToSheet(sheetIdxOf(icSheetName), 3, [
    { col: 1, row: icEndRow + 2, cx: 5600000, cy: 3000000 },
    { col: 4, row: icEndRow + 2, cx: 5200000, cy: 3000000 },
  ], [6, 7]);

  const ctFile = zip.file('[Content_Types].xml');
  if (ctFile) {
    let ctXml = await ctFile.async('string');
    const overrides = [
      ...[1, 2, 3].map(d => `<Override PartName="/xl/drawings/drawing${d}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`),
      ...[1, 2, 3, 4, 5, 6, 7].map(c => `<Override PartName="/xl/charts/chart${c}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`),
    ].join('');
    ctXml = ctXml.replace('</Types>', overrides + '</Types>');
    zip.file('[Content_Types].xml', ctXml);
  }

  return await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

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
          const local = fx.replace(/'[^']+'!\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?/g, 'X')
                         .replace(/[A-Za-z_\u0600-\u06FF][A-Za-z0-9_\u0600-\u06FF ]*!\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?/g, 'X')
                         .replace(/\$([A-Z]{1,3})\$?(\d+)/g, '$1$2');
          const selfRe = new RegExp('(?<![A-Z0-9$])' + addr + '(?![0-9])', 'i');
          if (selfRe.test(local)) problems.push(`${ws.name}!${addr}: self reference`);
          const sumMatches = local.match(/SUM\([^()]*\)/g) || [];
          for (const s of sumMatches) {
            const args = s.slice(4, -1).split(',').filter(x => x.trim());
            if (args.length > 255) problems.push(`${ws.name}!${addr}: SUM with ${args.length} args`);
          }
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
  return {
    ok: problems.length === 0,
    problems,
    balanceWarning: (wbResult.structure && wbResult.structure.tbBalanced === false)
      ? 'unbalanced trial balance — workbook reports the difference honestly' : null,
  };
}

async function downloadExcel(state) {
  const ExcelJS = window.ExcelJS;
  const result = buildWorkbook(state, ExcelJS);
  const audit = auditWorkbook(result);
  if (!audit.ok) {
    throw new Error('Workbook failed formula audit: ' + audit.problems.slice(0, 3).join('; '));
  }
  const rawBuf = new Uint8Array(await result.wb.xlsx.writeBuffer());
  const finalBuf = await injectChartsIntoBuffer(rawBuf, result.wb, result.chartMeta);
  const blob = new Blob([finalBuf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const base = (state.company || 'MIZAN').replace(/[\/:*?"<>|]/g, '').trim() || 'MIZAN';
  a.download = `${base} — ${state.lang === 'ar' ? 'التقرير المالي المعتمد' : 'Financial Report'}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { buildWorkbook, downloadExcel, auditWorkbook, ref, injectChartsIntoBuffer };
}