// MIZAN v8 Exact Clone Excel Exporter (ExcelJS + OOXML Native Charts).
// Matches `التقرير-المالي-المعتمد-v8.xlsx` 1:1 in RTL sheet views, hidden gridlines,
// clean institutional headers (17pt Cobalt title + 11pt subtitle, NO workspace/account name),
// full cell borders, generous column widths & dynamic row heights, 8 KPI cards,
// Executive Narrative block, and 4+3 non-overlapping native Excel charts.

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
    if (Number.isFinite(result) || result === '—') return { formula: formulaValue.formula, result };
    return formulaValue;
  }
  return formulaValue;
}

function groupContiguousRows(rowNums) {
  const sorted = [...new Set(rowNums)].filter(n => Number.isFinite(n)).sort((a, b) => a - b);
  if (!sorted.length) return [];
  const ranges = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i];
    if (cur === prev + 1) prev = cur;
    else { ranges.push([start, prev]); start = prev = cur; }
  }
  ranges.push([start, prev]);
  return ranges;
}

function fmtShortM(v) {
  const n = Math.abs(Number(v) || 0);
  const sign = (Number(v) || 0) < 0 ? '-' : '';
  if (n >= 1e6) return `${sign}${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${sign}${(n / 1e3).toFixed(1)}K`;
  return `${sign}${n.toFixed(0)}`;
}

// Approved v8 Palette
const C_COBALT = 'FF1E3A8A';
const C_CORAL = 'FFD95D39';
const C_CHARCOAL = 'FF1E293B';
const C_DARK_TEXT = 'FF0F172A';
const C_MUTED_TEXT = 'FF475569';
const C_SEC_FILL = 'FFE2E8F0';
const C_SUB_FILL = 'FFEFF6FF';
const C_GRAND_FILL = 'FFDBEAFE';
const C_ZEBRA = 'FFF8FAFC';
const C_WHITE = 'FFFFFFFF';
const C_BORDER = 'FFCBD5E1';

const CELL_BORDER = {
  top: { style: 'thin', color: { argb: C_BORDER } },
  bottom: { style: 'thin', color: { argb: C_BORDER } },
  left: { style: 'thin', color: { argb: C_BORDER } },
  right: { style: 'thin', color: { argb: C_BORDER } },
};

function buildWorkbook(state, ExcelJS) {
  const wb = new ExcelJS.Workbook();
  const lang = state.lang === 'en' ? 'en' : 'ar';
  const isEn = lang === 'en';
  const isAr = !isEn;
  const tb = state.tb;
  const moneyFmt = '#,##0.00;[Red]-#,##0.00';

  const N = {
    exec: isAr ? 'الملخص التنفيذي' : 'Executive Summary',
    bs: isAr ? 'المركز المالي' : 'Financial Position',
    is: isAr ? 'قائمة الدخل' : 'Income Statement',
    eq: isAr ? 'التغيرات في حقوق الملكية' : 'Changes in Equity',
    cf: isAr ? 'التدفقات النقدية' : 'Cash Flows',
    ratios: isAr ? 'النسب المالية' : 'Financial Ratios',
    pc: isAr ? 'مقارنة المركز المالي' : 'Position Comparison',
    ic: isAr ? 'مقارنة الإيرادات والمصاريف' : 'Income Comparison',
    notes: isAr ? 'الإيضاحات' : 'Notes',
    tb: isAr ? 'الميزان الحالي' : 'Current TB',
    prevTb: isAr ? 'الميزان السابق' : 'Previous TB',
    settings: isAr ? 'المعايير والإعدادات' : 'Standards & Settings',
  };

  const periodStr = state.period || (isAr ? 'الفترة المالية المعتمدة' : 'Approved Financial Period');
  // Actual period dates parsed from state.period when comparing two periods ("A ⇄ B")
  const periodDates = (() => {
    if (!state.comparisonMode || !state.period || !state.period.includes('⇄')) return null;
    const [a, b] = state.period.split('⇄').map(s => s.trim());
    const dm = s => { const m = String(s).match(/(\d{1,2}-\d{1,2}-\d{4})/); return m ? m[1] : s; };
    return isAr
      ? { cur: `الحالي (${dm(a)})`, prev: `السابق (${dm(b)})` }
      : { cur: `Current (${dm(a)})`, prev: `Previous (${dm(b)})` };
  })();
  const colCur = periodDates ? periodDates.cur : (isAr ? 'الحالي' : 'Current');
  const colPrev = periodDates ? periodDates.prev : (isAr ? 'السابق' : 'Previous');
  const alignRight = () => ({ horizontal: isAr ? 'right' : 'left', indent: 1, vertical: 'middle', wrapText: true });
  const alignCenter = () => ({ horizontal: 'center', vertical: 'middle', wrapText: true });
  const alignNum = () => ({ horizontal: 'left', vertical: 'middle' });

  const setupSheet = (ws, { grid = false, landscape = false, zoom = 100 } = {}) => {
    ws.views = [{ rightToLeft: !isEn, showGridLines: grid, zoomScale: zoom }];
    ws.pageSetup = {
      orientation: landscape ? 'landscape' : 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
    };
  };

  // Clean v8 Title Header starting at Column B (Row 1 = 17pt Cobalt Bold, Row 2 = 11pt Subtitle — NO account/workspace name)
  const addV8Header = (ws, title, subtitle, lastColLetter) => {
    ws.getColumn(1).width = 4;
    ws.mergeCells(`B1:${lastColLetter}1`);
    const c1 = ws.getCell('B1');
    c1.value = title;
    c1.font = { name: 'Calibri', bold: true, size: 17, color: { argb: C_COBALT } };
    c1.alignment = { horizontal: isAr ? 'right' : 'left', vertical: 'middle' };
    ws.getRow(1).height = 30;

    ws.mergeCells(`B2:${lastColLetter}2`);
    const c2 = ws.getCell('B2');
    c2.value = subtitle;
    c2.font = { name: 'Calibri', bold: false, size: 11, color: { argb: C_MUTED_TEXT } };
    c2.alignment = { horizontal: isAr ? 'right' : 'left', vertical: 'middle' };
    ws.getRow(2).height = 22;
    ws.getRow(3).height = 10;
  };

  const styleTableHeader = (ws, rowIdx, startCol, endCol) => {
    const r = ws.getRow(rowIdx);
    r.height = 30;
    for (let c = startCol; c <= endCol; c++) {
      const cell = r.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C_COBALT } };
      cell.font = { name: 'Calibri', bold: true, size: 11, color: { argb: C_WHITE } };
      cell.alignment = alignCenter();
      cell.border = CELL_BORDER;
    }
  };

  const styleSectionBanner = (ws, rowIdx, label, startCol, endCol) => {
    ws.mergeCells(rowIdx, startCol, rowIdx, endCol);
    const r = ws.getRow(rowIdx);
    r.height = 26;
    for (let c = startCol; c <= endCol; c++) {
      const cell = r.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C_SEC_FILL } };
      cell.border = CELL_BORDER;
    }
    const lead = r.getCell(startCol);
    lead.value = label;
    lead.font = { name: 'Calibri', bold: true, size: 11, color: { argb: C_COBALT } };
    lead.alignment = alignRight();
  };

  const styleDataRow = (ws, rowIdx, startCol, endCol, isZebra = false, height = 25) => {
    const r = ws.getRow(rowIdx);
    r.height = height;
    for (let c = startCol; c <= endCol; c++) {
      const cell = r.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isZebra ? C_ZEBRA : C_WHITE } };
      if (!cell.font || !cell.font.size) {
        cell.font = { name: 'Calibri', size: 11, color: { argb: C_DARK_TEXT } };
      }
      cell.border = CELL_BORDER;
    }
  };

  const styleSubtotalRow = (ws, rowIdx, startCol, endCol, isGrand = false) => {
    const r = ws.getRow(rowIdx);
    r.height = isGrand ? 29 : 26;
    for (let c = startCol; c <= endCol; c++) {
      const cell = r.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isGrand ? C_GRAND_FILL : C_SUB_FILL } };
      cell.font = { name: 'Calibri', bold: true, size: 11, color: { argb: C_DARK_TEXT } };
      cell.border = {
        top: { style: isGrand ? 'medium' : 'thin', color: { argb: C_COBALT } },
        bottom: { style: isGrand ? 'double' : 'thin', color: { argb: C_COBALT } },
        left: { style: 'thin', color: { argb: C_BORDER } },
        right: { style: 'thin', color: { argb: C_BORDER } },
      };
    }
  };

  // Create sheets in exact v8 order so sheet1.xml = الملخص التنفيذي, sheet7.xml = مقارنة المركز المالي, sheet8.xml = مقارنة الإيرادات والمصاريف
  const wsExec = wb.addWorksheet(N.exec);
  const wsBS = wb.addWorksheet(N.bs);
  const wsIS = wb.addWorksheet(N.is);
  const wsEq = wb.addWorksheet(N.eq);
  const wsCF = wb.addWorksheet(N.cf);
  const wsR = wb.addWorksheet(N.ratios);
  const wsPC = wb.addWorksheet(N.pc);
  const wsIC = wb.addWorksheet(N.ic);
  const wsN = wb.addWorksheet(N.notes);
  const wsTB = wb.addWorksheet(N.tb);
  const prevTb = state.prevTB || null;
  const wsPB = prevTb ? wb.addWorksheet(N.prevTb) : null;
  const wsSet = wb.addWorksheet(N.settings);

  // ================= SHEET 12: المعايير والإعدادات (Settings) =================
  setupSheet(wsSet, { grid: false });
  addV8Header(wsSet, isAr ? 'المعايير المحاسبية وإعدادات التقييم' : 'Benchmarks & Settings',
    isAr ? 'القيم المرجعية المستخدمة في تقييم النسب المالية ونسب النشاط والرافعة البنكية' : 'Reference benchmarks for financial & bank leverage ratios', 'D');
  wsSet.getColumn(2).width = 38; wsSet.getColumn(3).width = 22; wsSet.getColumn(4).width = 48;
  wsSet.getRow(4).values = [null, isAr ? 'المعيار / الإعداد' : 'Setting / Benchmark', isAr ? 'القيمة المعتمدة' : 'Value', isAr ? 'وصف الاستخدام' : 'Description'];
  styleTableHeader(wsSet, 4, 2, 4);

  let sr = 5;
  const setRow = (label, val, desc) => {
    wsSet.getCell(sr, 2).value = label;
    wsSet.getCell(sr, 3).value = val;
    wsSet.getCell(sr, 4).value = desc;
    styleDataRow(wsSet, sr, 2, 4, sr % 2 === 0, 24);
    wsSet.getCell(sr, 2).alignment = alignRight();
    wsSet.getCell(sr, 3).alignment = alignCenter();
    wsSet.getCell(sr, 4).alignment = alignRight();
    wsSet.getCell(sr, 4).font = { name: 'Calibri', size: 10, color: { argb: C_MUTED_TEXT } };
    return sr++;
  };
  const tbBalanced = tb && tb.checks ? tb.checks.balanced !== false : true;
  const tbDiff = tb && tb.checks ? (tb.checks.balanceDiff || 0) : 0;
  const tbBalRow = setRow(isAr ? 'حالة توازن ميزان المراجعة' : 'Trial balance status', tbBalanced ? 'TRUE' : 'FALSE', isAr ? 'فحص تلقائي لتطابق المدين والدائن' : 'Automatic debit/credit check');
  setRow(isAr ? 'نطاق الفترة المالية' : 'Period scope', periodStr, isAr ? 'نطاق التقرير المالي المعتمد' : 'Reporting period');

  const benchRow = {};
  const ratioDefs = (typeof RATIO_DEFS !== 'undefined' ? RATIO_DEFS : __mizanRatioDefs) || [];
  for (const def of ratioDefs) {
    const v = (state.settings.benchmarks && state.settings.benchmarks[def.key] !== undefined)
      ? state.settings.benchmarks[def.key] : def.benchmark;
    benchRow[def.key] = setRow(isAr ? def.ar : def.en, v, isAr ? (def.solAr || '') : (def.solEn || ''));
  }
  const yoyRow = {
    watchPct: setRow(isAr ? 'حد المتابعة للتغيرات' : 'YoY watch threshold', (state.settings.yoy && state.settings.yoy.watchPct) ?? 0.10, isAr ? 'نسبة التغير الموجبة للمتابعة' : 'Watch variance threshold'),
    issuePct: setRow(isAr ? 'حد التنبيه للتغيرات' : 'YoY issue threshold', (state.settings.yoy && state.settings.yoy.issuePct) ?? 0.30, isAr ? 'نسبة التغير الموجبة للتنبيه' : 'Alert variance threshold'),
  };

  // ================= SHEET 10: الميزان الحالي (Trial Balance) =================
  setupSheet(wsTB, { grid: true });
  addV8Header(wsTB, isAr ? 'ميزان المراجعة — الفترة الحالية' : 'Trial Balance — Current Period', periodStr, 'G');
  wsTB.getRow(4).values = isAr
    ? [null, 'رقم الحساب', 'اسم الحساب', 'الرصيد السابق', 'مدين', 'دائن', 'الرصيد الحالي']
    : [null, 'Code', 'Account', 'Prev', 'Debit', 'Credit', 'Balance'];
  styleTableHeader(wsTB, 4, 2, 7);
  wsTB.getColumn(2).width = 16; wsTB.getColumn(3).width = 48;
  for (let c = 4; c <= 7; c++) wsTB.getColumn(c).width = 20;

  const rowIndexOf = new Map();
  let r = 5;
  for (const row of tb.rows) {
    rowIndexOf.set(row.code, r);
    wsTB.getCell(r, 2).value = row.code;
    wsTB.getCell(r, 3).value = row.name.trim();
    wsTB.getCell(r, 4).value = row.prev;
    wsTB.getCell(r, 5).value = row.debit;
    wsTB.getCell(r, 6).value = row.credit;
    wsTB.getCell(r, 7).value = row.balance;
    for (let c = 4; c <= 7; c++) wsTB.getCell(r, c).numFmt = moneyFmt;
    wsTB.getCell(r, 2).alignment = alignCenter();
    wsTB.getCell(r, 3).alignment = alignRight();
    r++;
  }
  const leafERefs = tb.leaves.map(l => `E${rowIndexOf.get(l.code)}`).filter(Boolean);
  const leafFRefs = tb.leaves.map(l => `F${rowIndexOf.get(l.code)}`).filter(Boolean);
  const totalsRow = r;
  wsTB.getCell(totalsRow, 3).value = isAr ? 'المجموع' : 'Total';
  wsTB.getCell(totalsRow, 5).value = ref(leafERefs);
  wsTB.getCell(totalsRow, 6).value = ref(leafFRefs);
  wsTB.getCell(totalsRow, 7).value = { formula: `E${totalsRow}-F${totalsRow}`, result: tbDiff };
  for (let c = 4; c <= 7; c++) wsTB.getCell(totalsRow, c).numFmt = moneyFmt;
  styleSubtotalRow(wsTB, totalsRow, 2, 7, true);

  // ================= SHEET 11: الميزان السابق (Previous TB) =================
  if (wsPB && prevTb) {
    setupSheet(wsPB, { grid: true });
    addV8Header(wsPB, isAr ? 'ميزان المراجعة — الفترة السابقة' : 'Trial Balance — Previous Period', periodStr, 'G');
    wsPB.getRow(4).values = isAr
      ? [null, 'رقم الحساب', 'اسم الحساب', 'الرصيد السابق', 'مدين', 'دائن', 'الرصيد الحالي']
      : [null, 'Code', 'Account', 'Prev', 'Debit', 'Credit', 'Balance'];
    styleTableHeader(wsPB, 4, 2, 7);
    wsPB.getColumn(2).width = 16; wsPB.getColumn(3).width = 48;
    for (let c = 4; c <= 7; c++) wsPB.getColumn(c).width = 20;
    let pr = 5;
    const prevRowOf = new Map();
    for (const row of prevTb.rows) {
      prevRowOf.set(row.code, pr);
      wsPB.getCell(pr, 2).value = row.code;
      wsPB.getCell(pr, 3).value = row.name.trim();
      wsPB.getCell(pr, 4).value = row.prev;
      wsPB.getCell(pr, 5).value = row.debit;
      wsPB.getCell(pr, 6).value = row.credit;
      wsPB.getCell(pr, 7).value = row.balance;
      for (let c = 4; c <= 7; c++) wsPB.getCell(pr, c).numFmt = moneyFmt;
      wsPB.getCell(pr, 2).alignment = alignCenter();
      wsPB.getCell(pr, 3).alignment = alignRight();
      pr++;
    }
    const pERefs = prevTb.leaves.map(l => `E${prevRowOf.get(l.code)}`).filter(Boolean);
    const pFRefs = prevTb.leaves.map(l => `F${prevRowOf.get(l.code)}`).filter(Boolean);
    wsPB.getCell(pr, 3).value = isAr ? 'المجموع' : 'Total';
    wsPB.getCell(pr, 5).value = ref(pERefs);
    wsPB.getCell(pr, 6).value = ref(pFRefs);
    wsPB.getCell(pr, 7).value = { formula: `E${pr}-F${pr}`, result: prevTb.checks?.balanceDiff || 0 };
    for (let c = 4; c <= 7; c++) wsPB.getCell(pr, c).numFmt = moneyFmt;
    styleSubtotalRow(wsPB, pr, 2, 7, true);
  }

  // Range-compressed formula helpers (Current = Col G, Previous = Col D on `'الميزان الحالي'`)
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
      : (col === 'G' ? (line.curLeaves || line.leaves) : (line.prevLeaves || line.leaves));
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
    capital: '15', reserves: '15', retained: '15', prior_adj: '15', net_profit: '15',
    revenue: '16', rent_rev: '16', purchases: '17', op_exp: '18',
    admin_exp: '19', advertising: '20', financing: '21',
  };

  // ================= SHEET 2: المركز المالي (Exact v8 6-Col B..G Layout) =================
  setupSheet(wsBS, { grid: false });
  addV8Header(wsBS, isAr ? 'قائمة المركز المالي المقارنة' : 'Statement of Financial Position',
    `${isAr ? 'مقارنة المركز المالي' : 'Financial Position'} — ${periodStr}`, 'G');
  wsBS.getRow(4).values = isAr
    ? [null, 'الإيضاح', 'البيان', colCur, colPrev, 'قيمة التغير', 'نسبة التغير']
    : [null, 'Note', 'Line Item', colCur, colPrev, 'Variance', '%'];
  styleTableHeader(wsBS, 4, 2, 7);
  wsBS.getColumn(2).width = 12; wsBS.getColumn(3).width = 46;
  wsBS.getColumn(4).width = 24; wsBS.getColumn(5).width = 24;
  wsBS.getColumn(6).width = 22; wsBS.getColumn(7).width = 15;

  let br = 5;
  const bsCell = {};
  const pctFormula = (curRef, prevRef) => `IF(${prevRef}<=0,"—",(${curRef}-${prevRef})/ABS(${prevRef}))`;
  const pctVal = (cur, prev) => (prev && prev > 0) ? (cur - prev) / Math.abs(prev) : '—';
  const emitBsLine = (line, rowIdxInSec) => {
    const curV = line.cur || 0;
    const prevV = line.prev || 0;
    wsBS.getCell(br, 2).value = NOTE_MAP[line.key] || '';
    wsBS.getCell(br, 3).value = isAr ? line.ar : line.en;
    if (['banks', 'overdraft', 'suppliers', 'other_credit', 'receivables', 'other_debit', 'related_dr', 'related_cr'].includes(line.key)) {
      wsBS.getCell(br, 4).value = withResult({ formula: splitFormula(line, 'G') }, curV);
      wsBS.getCell(br, 5).value = withResult({ formula: splitFormula(line, 'D') }, prevV);
    } else {
      wsBS.getCell(br, 4).value = withResult(leafRangeSum(line.curLeaves || line.leaves, 'G', line.flip), curV);
      wsBS.getCell(br, 5).value = withResult(leafRangeSum(line.prevLeaves || line.leaves, 'D', line.flip), prevV);
    }
    wsBS.getCell(br, 6).value = withResult({ formula: `D${br}-E${br}` }, curV - prevV);
    wsBS.getCell(br, 7).value = withResult({ formula: pctFormula(`D${br}`, `E${br}`) }, pctVal(curV, prevV));
    styleDataRow(wsBS, br, 2, 7, rowIdxInSec % 2 === 1, 25);
    wsBS.getCell(br, 2).alignment = alignCenter();
    wsBS.getCell(br, 3).alignment = alignRight();
    for (let c = 4; c <= 6; c++) { wsBS.getCell(br, c).numFmt = moneyFmt; wsBS.getCell(br, c).alignment = alignNum(); }
    wsBS.getCell(br, 7).numFmt = '0.0%'; wsBS.getCell(br, 7).alignment = alignCenter();
    bsCell[line.key] = { cur: `D${br}`, prev: `E${br}` };
    br++;
  };

  const emitBsSubtotal = (label, keys, key, valCur, valPrev, isGrand = false) => {
    const curRefs = keys.filter(k => bsCell[k]).map(k => bsCell[k].cur);
    const prevRefs = keys.filter(k => bsCell[k]).map(k => bsCell[k].prev);
    wsBS.getCell(br, 3).value = label;
    wsBS.getCell(br, 4).value = curRefs.length ? withResult({ formula: `SUM(${curRefs.join(',')})` }, valCur) : 0;
    wsBS.getCell(br, 5).value = prevRefs.length ? withResult({ formula: `SUM(${prevRefs.join(',')})` }, valPrev) : 0;
    wsBS.getCell(br, 6).value = withResult({ formula: `D${br}-E${br}` }, (valCur || 0) - (valPrev || 0));
    wsBS.getCell(br, 7).value = withResult({ formula: pctFormula(`D${br}`, `E${br}`) }, pctVal(valCur, valPrev));
    styleSubtotalRow(wsBS, br, 2, 7, isGrand);
    wsBS.getCell(br, 3).alignment = alignRight();
    for (let c = 4; c <= 6; c++) { wsBS.getCell(br, c).numFmt = moneyFmt; wsBS.getCell(br, c).alignment = alignNum(); }
    wsBS.getCell(br, 7).numFmt = '0.0%'; wsBS.getCell(br, 7).alignment = alignCenter();
    bsCell[key] = { cur: `D${br}`, prev: `E${br}` };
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
  // Exact v8 equity line order: capital → reserves → retained → prior_adj (omit zero-only) → net_profit
  const EQUITY_ORDER = ['capital', 'reserves', 'retained', 'prior_adj'];
  for (const [sec, title, totalKey] of SECTIONS) {
    styleSectionBanner(wsBS, br, title, 2, 7); br++;
    const keys = [];
    let idxInSec = 0;
    const secLines = sec === 'equity'
      ? EQUITY_ORDER.map(k => P.lines.find(l => l.key === k)).filter(Boolean)
      : P.lines.filter(l => l.section === sec && l.key !== 'net_profit');
    for (const line of secLines) {
      if (line.key === 'prior_adj' && (line.cur || 0) === 0 && (line.prev || 0) === 0) continue;
      if (line.key.startsWith('other_') && Math.abs(line.cur || 0) < 0.005 && Math.abs(line.prev || 0) < 0.005) continue;
      emitBsLine(line, idxInSec++);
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
      wsBS.getCell(br, 7).value = withResult({ formula: pctFormula(`D${br}`, `E${br}`) }, pctVal(npVal, npPrev));
      styleDataRow(wsBS, br, 2, 7, idxInSec % 2 === 1, 25);
      wsBS.getCell(br, 2).alignment = alignCenter();
      wsBS.getCell(br, 3).alignment = alignRight();
      for (let c = 4; c <= 6; c++) { wsBS.getCell(br, c).numFmt = moneyFmt; wsBS.getCell(br, c).alignment = alignNum(); }
      wsBS.getCell(br, 7).numFmt = '0.0%'; wsBS.getCell(br, 7).alignment = alignCenter();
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
  wsBS.getCell(br, 5).value = withResult({ formula: `${bsCell.total_assets.prev}-${bsCell.total_le.prev}` }, (P.totalAssetsPrev - (P.totalLiabilitiesPrev + P.totalEquityPrev)));
  wsBS.getCell(br, 6).value = withResult({ formula: `D${br}-E${br}` }, state.statements.identity.diff - (P.totalAssetsPrev - (P.totalLiabilitiesPrev + P.totalEquityPrev)));
  wsBS.getCell(br, 7).value = '—';
  styleDataRow(wsBS, br, 2, 7, false, 25);
  wsBS.getRow(br).font = { name: 'Calibri', bold: true, size: 11, color: { argb: C_DARK_TEXT } };
  wsBS.getCell(br, 3).alignment = alignRight();
  for (let c = 4; c <= 6; c++) { wsBS.getCell(br, c).numFmt = moneyFmt; wsBS.getCell(br, c).alignment = alignNum(); }
  wsBS.getCell(br, 7).alignment = alignCenter();

  // ================= SHEET 3: قائمة الدخل (Exact v8 6-Col B..G Multi-Step Layout) =================
  setupSheet(wsIS, { grid: false });
  addV8Header(wsIS, isAr ? 'قائمة الدخل المقارنة' : 'Income Statement (Multi-Step)',
    `${isAr ? 'مقارنة الإيرادات والمصروفات والأرباح' : 'Revenue, Expenses & Profit'} — ${periodStr}`, 'G');
  wsIS.getRow(4).values = isAr
    ? [null, 'الإيضاح', 'البيان', colCur, colPrev, 'قيمة التغير', 'نسبة التغير']
    : [null, 'Note', 'Line Item', colCur, colPrev, 'Variance', '%'];
  styleTableHeader(wsIS, 4, 2, 7);
  wsIS.getColumn(2).width = 12; wsIS.getColumn(3).width = 46;
  wsIS.getColumn(4).width = 24; wsIS.getColumn(5).width = 24;
  wsIS.getColumn(6).width = 22; wsIS.getColumn(7).width = 15;

  const INC = state.statements.income;
  let ir = 5;
  const isCell = {};
  const emitIsLine = (line, idx, prefixNeg = false) => {
    const curV = line.cur || 0;
    const prevV = line.prev || 0;
    wsIS.getCell(ir, 2).value = NOTE_MAP[line.key] || '';
    const baseName = isAr ? line.ar : line.en;
    wsIS.getCell(ir, 3).value = (prefixNeg && !baseName.startsWith('(-)')) ? `(-) ${baseName}` : baseName;
    wsIS.getCell(ir, 4).value = withResult(leafRangeSum(line.curLeaves || line.leaves, 'G', line.flip), curV);
    wsIS.getCell(ir, 5).value = withResult(leafRangeSum(line.prevLeaves || line.leaves, 'D', line.flip), prevV);
    wsIS.getCell(ir, 6).value = withResult({ formula: `D${ir}-E${ir}` }, curV - prevV);
    wsIS.getCell(ir, 7).value = withResult({ formula: pctFormula(`D${ir}`, `E${ir}`) }, pctVal(curV, prevV));
    styleDataRow(wsIS, ir, 2, 7, idx % 2 === 1, 25);
    wsIS.getCell(ir, 2).alignment = alignCenter();
    wsIS.getCell(ir, 3).alignment = alignRight();
    for (let c = 4; c <= 6; c++) { wsIS.getCell(ir, c).numFmt = moneyFmt; wsIS.getCell(ir, c).alignment = alignNum(); }
    wsIS.getCell(ir, 7).numFmt = '0.0%'; wsIS.getCell(ir, 7).alignment = alignCenter();
    isCell[line.key] = { cur: `D${ir}`, prev: `E${ir}` };
    ir++;
  };

  const emitIsAgg = (label, formulaCur, resCur, formulaPrev, resPrev, key, isGrand = false, isPct = false) => {
    wsIS.getCell(ir, 3).value = label;
    wsIS.getCell(ir, 4).value = withResult({ formula: formulaCur }, resCur);
    wsIS.getCell(ir, 5).value = formulaPrev ? withResult({ formula: formulaPrev }, resPrev) : (resPrev || 0);
    wsIS.getCell(ir, 6).value = withResult({ formula: `D${ir}-E${ir}` }, (resCur || 0) - (resPrev || 0));
    wsIS.getCell(ir, 7).value = isPct ? '—' : withResult({ formula: pctFormula(`D${ir}`, `E${ir}`) }, pctVal(resCur, resPrev));
    if (!isPct) {
      styleSubtotalRow(wsIS, ir, 2, 7, isGrand);
    } else {
      styleDataRow(wsIS, ir, 2, 7, false, 24);
      wsIS.getRow(ir).font = { name: 'Calibri', bold: true, italic: true, size: 11, color: { argb: C_COBALT } };
    }
    wsIS.getCell(ir, 3).alignment = alignRight();
    for (let c = 4; c <= 6; c++) { wsIS.getCell(ir, c).numFmt = isPct ? '0.0%' : moneyFmt; wsIS.getCell(ir, c).alignment = alignNum(); }
    wsIS.getCell(ir, 7).numFmt = '0.0%'; wsIS.getCell(ir, 7).alignment = alignCenter();
    isCell[key] = { cur: `D${ir}`, prev: `E${ir}` };
    ir++;
  };

  styleSectionBanner(wsIS, ir, isAr ? 'أولاً: الإيرادات والتكاليف المباشرة والتشغيلية' : 'Revenue & Direct/Operating Costs', 2, 7); ir++;
  let isIdx = 0;
  for (const line of INC.lines.filter(l => ['revenue', 'rent_rev', 'other_rev'].includes(l.key))) {
    if (line.key === 'other_rev' && Math.abs(line.cur || 0) < 0.005 && Math.abs(line.prev || 0) < 0.005) continue;
    emitIsLine(line, isIdx++, false);
  }
  const revKeys = ['revenue', 'rent_rev', 'other_rev'].filter(k => isCell[k]);
  emitIsAgg(isAr ? 'إجمالي الإيرادات' : 'Total revenue',
    revKeys.map(k => isCell[k].cur).join('+') || '0', INC.revenue,
    revKeys.map(k => isCell[k].prev).join('+') || '0', INC.revenuePrev,
    'total_rev', false, false);

  for (const line of INC.lines.filter(l => ['purchases', 'op_exp'].includes(l.key))) {
    emitIsLine(line, isIdx++, true);
  }
  const dirKeys = ['purchases', 'op_exp'].filter(k => isCell[k]);
  emitIsAgg(isAr ? 'مجمل الربح / (الخسارة)' : 'Gross profit / (loss)',
    `${isCell.total_rev.cur}-(${dirKeys.map(k => isCell[k].cur).join('+') || '0'})`, INC.grossProfit,
    `${isCell.total_rev.prev}-(${dirKeys.map(k => isCell[k].prev).join('+') || '0'})`, INC.prevGrossProfit,
    'gross_profit', false, false);

  styleSectionBanner(wsIS, ir, isAr ? 'ثانياً: المصاريف الإدارية والتسويقية والتمويلية' : 'Administrative, Advertising & Financing Expenses', 2, 7); ir++;
  for (const line of INC.lines.filter(l => ['admin_exp', 'advertising', 'financing'].includes(l.key))) {
    emitIsLine(line, isIdx++, true);
  }
  const admKeys = ['admin_exp', 'advertising', 'financing'].filter(k => isCell[k]);
  emitIsAgg(isAr ? 'إجمالي المصاريف الإدارية والتسويقية والتمويلية' : 'Total admin, advertising & financing',
    admKeys.map(k => isCell[k].cur).join('+') || '0', INC.belowGross,
    admKeys.map(k => isCell[k].prev).join('+') || '0', INC.prevBelowGross,
    'total_below_gross', false, false);

  emitIsAgg(isAr ? 'إجمالي التكاليف والمصروفات للفترة' : 'Total costs & expenses',
    `${dirKeys.map(k => isCell[k].cur).join('+') || '0'}+${isCell.total_below_gross.cur}`, INC.totalUses,
    `${dirKeys.map(k => isCell[k].prev).join('+') || '0'}+${isCell.total_below_gross.prev}`, INC.prevDirectCosts + INC.prevBelowGross,
    'total_expenses', false, false);

  emitIsAgg(isAr ? 'صافي ربح / (خسارة) الفترة' : 'Net profit / (loss) for the period',
    `${isCell.gross_profit.cur}-${isCell.total_below_gross.cur}`, INC.netProfit,
    `${isCell.gross_profit.prev}-${isCell.total_below_gross.prev}`, INC.prevNetProfit,
    'net_profit', true, false);

  emitIsAgg(isAr ? 'هامش مجمل الربح (%)' : 'Gross margin %',
    `IF(${isCell.total_rev.cur}=0,0,${isCell.gross_profit.cur}/${isCell.total_rev.cur})`, INC.grossMargin || 0,
    `IF(${isCell.total_rev.prev}=0,0,${isCell.gross_profit.prev}/${isCell.total_rev.prev})`, INC.revenuePrev > 0 ? INC.prevGrossProfit / INC.revenuePrev : 0,
    'gross_margin_pct', false, true);

  emitIsAgg(isAr ? 'هامش صافي الربح (%)' : 'Net margin %',
    `IF(${isCell.total_rev.cur}=0,0,${isCell.net_profit.cur}/${isCell.total_rev.cur})`, INC.netMargin || 0,
    `IF(${isCell.total_rev.prev}=0,0,${isCell.net_profit.prev}/${isCell.total_rev.prev})`, INC.revenuePrev > 0 ? INC.prevNetProfit / INC.revenuePrev : 0,
    'net_margin_pct', false, true);

  if (bsCell.net_profit) {
    wsBS.getCell(bsCell.net_profit.cur).value = withResult({ formula: `'${N.is}'!${isCell.net_profit.cur}` }, INC.netProfit);
    wsBS.getCell(bsCell.net_profit.prev).value = withResult({ formula: `'${N.is}'!${isCell.net_profit.prev}` }, INC.prevNetProfit);
  }

  // ================= SHEET 4: التغيرات في حقوق الملكية (Cols B..E) =================
  {
    setupSheet(wsEq, { grid: false });
    addV8Header(wsEq, isAr ? 'قائمة التغيرات في حقوق الملكية' : 'Statement of Changes in Equity',
      `${isAr ? 'مقارنة حقوق الملكية' : 'Changes in Equity'} — ${periodStr}`, 'E');
    wsEq.getRow(4).values = isAr
      ? [null, 'البيان', 'رصيد السابق', 'الحركة وصافي الربح', 'رصيد الحالي']
      : [null, 'Line Item', 'Previous Balance', 'Movement & Net Profit', 'Current Balance'];
    styleTableHeader(wsEq, 4, 2, 5);
    wsEq.getColumn(2).width = 42; wsEq.getColumn(3).width = 28; wsEq.getColumn(4).width = 28; wsEq.getColumn(5).width = 28;
    const BSNAME = `'${N.bs}'`;
    const rows = [
      [isAr ? 'رأس المال' : 'Capital', 'capital'],
      [isAr ? 'الاحتياطيات النظامية' : 'Reserves', 'reserves'],
      [isAr ? 'الأرباح والخسائر المدورة' : 'Retained earnings', 'retained'],
      [isAr ? 'تسويات سنوات سابقة' : 'Prior-year adjustments', 'prior_adj'],
    ];
    let er = 5;
    for (const [label, key] of rows) {
      const line = P.lines.find(l => l.key === key) || { cur: 0, prev: 0 };
      // v8 parity: omit a zero-only prior-adjustments row so صافي ربح lands on
      // row 8 and إجمالي حقوق الملكية on row 9, with C8 = previous net profit
      // from قائمة الدخل (E18) — never the margin row (E19) below it.
      if (key === 'prior_adj' && (line.cur || 0) === 0 && (line.prev || 0) === 0) continue;
      const cell = bsCell[key];
      wsEq.getCell(er, 2).value = label;
      wsEq.getCell(er, 3).value = cell ? withResult({ formula: `${BSNAME}!${cell.prev}` }, line.prev) : 0;
      wsEq.getCell(er, 4).value = withResult({ formula: `E${er}-C${er}` }, (line.cur || 0) - (line.prev || 0));
      wsEq.getCell(er, 5).value = cell ? withResult({ formula: `${BSNAME}!${cell.cur}` }, line.cur) : 0;
      styleDataRow(wsEq, er, 2, 5, (er - 5) % 2 === 1, 26);
      wsEq.getCell(er, 2).alignment = alignRight();
      for (let c = 3; c <= 5; c++) { wsEq.getCell(er, c).numFmt = moneyFmt; wsEq.getCell(er, c).alignment = alignNum(); }
      er++;
    }
    wsEq.getCell(er, 2).value = isAr ? 'صافي ربح / (خسارة) الفترة' : 'Result for the period';
    wsEq.getCell(er, 3).value = withResult({ formula: `'${N.is}'!${isCell.net_profit.prev}` }, INC.prevNetProfit);
    wsEq.getCell(er, 4).value = withResult({ formula: `E${er}-C${er}` }, INC.netProfit - INC.prevNetProfit);
    wsEq.getCell(er, 5).value = withResult({ formula: `'${N.is}'!${isCell.net_profit.cur}` }, INC.netProfit);
    styleDataRow(wsEq, er, 2, 5, (er - 5) % 2 === 1, 26);
    wsEq.getCell(er, 2).alignment = alignRight();
    for (let c = 3; c <= 5; c++) { wsEq.getCell(er, c).numFmt = moneyFmt; wsEq.getCell(er, c).alignment = alignNum(); }
    er++;

    wsEq.getCell(er, 2).value = isAr ? 'إجمالي حقوق الملكية' : 'Total equity';
    wsEq.getCell(er, 3).value = withResult({ formula: `SUM(C5:C${er - 1})` }, P.totalEquityPrev);
    wsEq.getCell(er, 4).value = withResult({ formula: `SUM(D5:D${er - 1})` }, P.totalEquity - P.totalEquityPrev);
    wsEq.getCell(er, 5).value = withResult({ formula: `SUM(E5:E${er - 1})` }, P.totalEquity);
    styleSubtotalRow(wsEq, er, 2, 5, true);
    wsEq.getCell(er, 2).alignment = alignRight();
    for (let c = 3; c <= 5; c++) { wsEq.getCell(er, c).numFmt = moneyFmt; wsEq.getCell(er, c).alignment = alignNum(); }
  }

  // ================= SHEET 5: التدفقات النقدية (Cols B..D) =================
  {
    setupSheet(wsCF, { grid: false });
    addV8Header(wsCF, isAr ? 'قائمة التدفقات النقدية (الطريقة غير المباشرة)' : 'Cash Flows (IAS 7 Indirect)',
      `${isAr ? 'حركة التدفقات النقدية' : 'Cash Flow Movements'} — ${periodStr}`, 'D');
    wsCF.getRow(4).values = isAr ? [null, 'البيان', 'المبلغ (ريال)', 'ملاحظات المراجعة'] : [null, 'Line Item', 'Amount', 'Review Notes'];
    styleTableHeader(wsCF, 4, 2, 4);
    wsCF.getColumn(2).width = 54; wsCF.getColumn(3).width = 28; wsCF.getColumn(4).width = 44;
    const BSNAME = `'${N.bs}'`;
    const ISNAME = `'${N.is}'`;
    let cr = 5;
    let cfIdx = 0;
    const cfRow = (label, formula, result, note = '', isSub = false, isGrand = false) => {
      wsCF.getCell(cr, 2).value = label;
      wsCF.getCell(cr, 3).value = withResult({ formula }, result);
      wsCF.getCell(cr, 4).value = note;
      if (isSub || isGrand) styleSubtotalRow(wsCF, cr, 2, 4, isGrand);
      else styleDataRow(wsCF, cr, 2, 4, cfIdx++ % 2 === 1, 25);
      wsCF.getCell(cr, 2).alignment = alignRight();
      wsCF.getCell(cr, 3).numFmt = moneyFmt; wsCF.getCell(cr, 3).alignment = alignNum();
      wsCF.getCell(cr, 4).alignment = alignRight();
      wsCF.getCell(cr, 4).font = { name: 'Calibri', size: 10, color: { argb: C_MUTED_TEXT } };
      return cr++;
    };
    const delta = key => {
      const l = P.lines.find(x => x.key === key) || { cur: 0, prev: 0 };
      const cell = bsCell[key];
      return { f: cell ? `${BSNAME}!${cell.cur}-${BSNAME}!${cell.prev}` : '0', v: (l.cur || 0) - (l.prev || 0) };
    };

    styleSectionBanner(wsCF, cr, isAr ? 'أولاً: التدفقات النقدية من الأنشطة التشغيلية' : 'Operating Activities', 2, 4); cr++;
    const rOpStart = cr;
    // IAS 7 indirect method. Starting point is the period's net profit, and
    // the add-backs below are only the non-cash lines (accumulated-depreciation
    // movement and the investment-loss provision): everything else in the sheet
    // is a pure balance movement, so with the previous-TB imbalance reconciling
    // line the statement ties Opening + Net change = Closing to the halala.
    const depDelta = delta('fixed_assets'); // cost↑ less accum-dep↑ ⇒ NBV shrink = depreciation
    const invLossD = delta('inv_loss');
    cfRow(isAr ? 'صافي ربح / (خسارة) الفترة' : 'Net profit / (loss) for the period',
      `${ISNAME}!${isCell.net_profit.cur}`, INC.netProfit,
      isAr ? 'من قائمة الدخل' : 'From Income Statement');
    cfRow(isAr ? 'تسويات البنود غير النقدية (إهلاك الأصول الثابتة)' : 'Non-cash adjustments: Depreciation',
      `-(${depDelta.f})`, -depDelta.v);
    cfRow(isAr ? 'التغير في مخصص خسائر الاستثمار (غير نقدي)' : 'Change in investment-loss provision (non-cash)',
      `(${invLossD.f})`, invLossD.v,
      isAr ? 'التزام غير نقدي — لا يستهلك نقداً' : 'Non-cash liability — no cash impact');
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
    const cfoVal = INC.netProfit - depDelta.v + invLossD.v - recv.v - wipD.v - ocaD.v + (supD.v + oclD.v + eosD.v);
    const rCfo = cfRow(isAr ? 'صافي التدفقات النقدية من الأنشطة التشغيلية' : 'Net cash from operating activities', `SUM(C${rOpStart}:C${rOpEnd})`, cfoVal, '', true);

    styleSectionBanner(wsCF, cr, isAr ? 'ثانياً: التدفقات النقدية من الأنشطة الاستثمارية' : 'Investing Activities', 2, 4); cr++;
    const rInvStart = cr;
    // fixed-asset movement lives once, in CFO, as the depreciation add-back
    const invReD = delta('inv_re');
    cfRow(isAr ? 'إضافات استثمارات عقارية' : 'Additions to investment properties', `-(${invReD.f})`, -invReD.v);
    const invFnD = delta('inv_funds');
    cfRow(isAr ? 'متحصلات تصفية الاستثمار في صناديق عقارية' : 'Proceeds from real estate funds', `-(${invFnD.f})`, -invFnD.v);
    const rInvEnd = cr - 1;
    const cfiVal = -invReD.v - invFnD.v;
    const rCfi = cfRow(isAr ? 'صافي التدفقات النقدية من الأنشطة الاستثمارية' : 'Net cash from investing activities', `SUM(C${rInvStart}:C${rInvEnd})`, cfiVal, '', true);

    styleSectionBanner(wsCF, cr, isAr ? 'ثالثاً: التدفقات النقدية من الأنشطة التمويلية' : 'Financing Activities', 2, 4); cr++;
    const rFinStart = cr;
    const loanD = delta('loans_lt');
    cfRow(isAr ? 'صافي التغير في القروض طويلة الأجل' : 'Net change in long-term loans', `(${loanD.f})`, loanD.v);
    const rpCrD = delta('related_cr');
    const rpDrD = delta('related_dr');
    cfRow(isAr ? 'صافي حركة حسابات الأطراف ذات العلاقة' : 'Net related-party movements', `(${rpCrD.f})-(${rpDrD.f})`, rpCrD.v - rpDrD.v);
    const retD = delta('retained');
    // retained movement net of the prior-period result: the previous profit
    // sits on its own equity line in the comparative column and closes into
    // retained earnings without any cash movement, so it is backed out here
    cfRow(isAr ? 'التغير في الأرباح المبقاة والتسويات' : 'Change in retained earnings',
      `(${retD.f})-(${ISNAME}!${isCell.net_profit.prev})`, retD.v - INC.prevNetProfit,
      isAr ? 'صافي الحركة باستبعاد نتيجة الفترة السابقة المرحلة (غير نقدي)' : 'Net of prior-period result reclass (non-cash)');
    // capital + reserves + prior-year adjustments (equity movements other
    // than retained earnings above and the period result already in CFO)
    const capD = delta('capital');
    const resD = delta('reserves');
    const priorD = delta('prior_adj');
    const eqMovF = `(${capD.f})+(${resD.f})+(${priorD.f})`;
    const eqMovV = capD.v + resD.v + priorD.v;
    cfRow(isAr ? 'التغير في رأس المال والاحتياطيات والتسويات' : 'Change in capital, reserves & adjustments',
      eqMovF, eqMovV,
      isAr ? 'حركات حقوق الملكية غير الناتجة عن نتيجة الفترة' : 'Equity movements other than the period result');
    const rFinEnd = cr - 1;
    const cffVal = loanD.v + (rpCrD.v - rpDrD.v) + (retD.v - INC.prevNetProfit) + eqMovV;
    const rCff = cfRow(isAr ? 'صافي التدفقات النقدية من الأنشطة التمويلية' : 'Net cash from financing activities', `SUM(C${rFinStart}:C${rFinEnd})`, cffVal, '', true);

    const banksLine = P.lines.find(x => x.key === 'banks') || { cur: 0, prev: 0 };
    const odLine = P.lines.find(x => x.key === 'overdraft') || { cur: 0, prev: 0 };
    const openCash = (banksLine.prev || 0) - (odLine.prev || 0);
    const closeCash = (banksLine.cur || 0) - (odLine.cur || 0);
    // Reconciler before the net-change line: if either trial balance column
    // does not balance, or unmapped "other" position lines (keys `other_` +
    // section — distinct from the mapped other_debit / other_credit lines)
    // moved without a dedicated cash-flow line, the gap flows into the cash
    // tie, so it is disclosed here (0.00 on any balanced, fully-mapped pair).
    // Unmapped assets enter with a minus (same side as cash in the balance
    // identity); unmapped liabilities and equity with a plus.
    const otherKeys = P.lines
      .filter(l => /^other_(currentAssets|nonCurrentAssets|currentLiabilities|nonCurrentLiabilities|equity)$/.test(l.key))
      .map(l => l.key);
    const otherSign = k => /^other_(currentAssets|nonCurrentAssets)$/.test(k) ? -1 : 1;
    const otherMovV = otherKeys.reduce((a, k) => {
      const l = P.lines.find(x => x.key === k);
      return a + otherSign(k) * ((l.cur || 0) - (l.prev || 0));
    }, 0);
    const otherMovF = otherKeys
      .filter(k => bsCell[k] && Math.abs(((P.lines.find(x => x.key === k).cur || 0) - (P.lines.find(x => x.key === k).prev || 0))) > 0.005)
      .map(k => `${otherSign(k) < 0 ? '-' : '+'}(${BSNAME}!${bsCell[k].cur}-${BSNAME}!${bsCell[k].prev})`)
      .join('');
    const curImb = P.totalAssets - (P.totalLiabilities + P.totalEquity);
    const prevImb = P.totalAssetsPrev - (P.totalLiabilitiesPrev + P.totalEquityPrev);
    const rImb = cfRow(isAr ? 'تسوية فرق توازن ميزان الفترة السابقة' : 'Trial-balance imbalance reconciliation',
      `(${BSNAME}!${bsCell.total_assets.cur}-${BSNAME}!${bsCell.total_le.cur})-(${BSNAME}!${bsCell.total_assets.prev}-${BSNAME}!${bsCell.total_le.prev})${otherMovF}`,
      curImb - prevImb + otherMovV,
      isAr ? 'فرق توازن الحالي − السابق + حركة الحسابات غير المصنفة' : 'Current imbalance − prior imbalance + unmapped-account movements');
    const netChange = cfoVal + cfiVal + cffVal + (curImb - prevImb) + otherMovV;
    cfRow(isAr ? 'صافي التغير في النقد وما في حكمه خلال الفترة' : 'Net change in cash & equivalents', `C${rCfo}+C${rCfi}+C${rCff}+C${rImb}`, netChange, '', true);
    const odCell = bsCell.overdraft || null;
    const openF = odCell ? `${BSNAME}!${bsCell.banks.prev}-${BSNAME}!${odCell.prev}` : `${BSNAME}!${bsCell.banks.prev}`;
    const closeF = odCell ? `${BSNAME}!${bsCell.banks.cur}-${BSNAME}!${odCell.cur}` : `${BSNAME}!${bsCell.banks.cur}`;
    cfRow(isAr ? 'صافي النقد في بداية الفترة' : 'Opening net cash', openF, openCash);
    cfRow(isAr ? 'صافي النقد في نهاية الفترة' : 'Closing net cash', closeF, closeCash, isAr ? 'النقد لدى البنوك − سحوبات على المكشوف' : 'Cash & Banks − Overdraft', false, true);
  }

  // ================= SHEET 6: النسب المالية (Exact v8 8-Col B..I Wide Layout) =================
  {
    setupSheet(wsR, { grid: false, landscape: true });
    addV8Header(wsR, isAr ? 'تحليل النسب والمؤشرات المالية والرافعة البنكية' : 'Financial Ratio & Bank Leverage Analysis',
      isAr ? 'مقارنة مؤشرات السيولة والنشاط والرافعة المالية والربحية بين الفترتين ومعايير البنك' : 'Liquidity, activity, bank leverage & profitability ratios', 'I');
    wsR.getRow(4).values = isAr
      ? [null, 'المؤشر المالي', 'المعادلة المحاسبية', 'الحالي', 'السابق', 'معيار البنك', 'التقييم', 'التفسير المالي', 'التوصية التنفيذية']
      : [null, 'Ratio', 'Formula', 'Current', 'Previous', 'Benchmark', 'Status', 'Financial Interpretation', 'Executive Action'];
    styleTableHeader(wsR, 4, 2, 9);
    wsR.getColumn(2).width = 34; wsR.getColumn(3).width = 38;
    wsR.getColumn(4).width = 14; wsR.getColumn(5).width = 14; wsR.getColumn(6).width = 14;
    wsR.getColumn(7).width = 13; wsR.getColumn(8).width = 42; wsR.getColumn(9).width = 42;

    const BSNAME = `'${N.bs}'`;
    const ISNAME = `'${N.is}'`;
    // zero-only lines are omitted from the Balance Sheet, so absent cells
    // resolve to a literal 0 rather than a dangling reference
    const sRef = key => bsCell[key] ? `${BSNAME}!${bsCell[key].cur}` : '0';
    const sPrev = key => bsCell[key] ? `${BSNAME}!${bsCell[key].prev}` : '0';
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
      debt_to_equity: [`IF(${sRef('total_eq')}=0,"—",${sRef('total_liab')}/ABS(${sRef('total_eq')}))`,
                       `IF(${sPrev('total_eq')}=0,"—",${sPrev('total_liab')}/ABS(${sPrev('total_eq')}))`],
      equity_multiplier: [`IF(${sRef('total_eq')}=0,"—",${sRef('total_assets')}/ABS(${sRef('total_eq')}))`,
                          `IF(${sPrev('total_eq')}=0,"—",${sPrev('total_assets')}/ABS(${sPrev('total_eq')}))`],
      lt_debt_to_equity: [bsCell.loans_lt ? `IF(${sRef('total_eq')}=0,"—",${sRef('loans_lt')}/ABS(${sRef('total_eq')}))` : null,
                          bsCell.loans_lt ? `IF(${sPrev('total_eq')}=0,"—",${sPrev('loans_lt')}/ABS(${sPrev('total_eq')}))` : null],
      gross_margin: [`IF(${iRef('total_rev')}=0,"—",${iRef('gross_profit')}/${iRef('total_rev')})`,
                     `IF(${iPrev('total_rev')}=0,"—",${iPrev('gross_profit')}/${iPrev('total_rev')})`],
      net_margin: [`IF(${iRef('total_rev')}=0,"—",${iRef('net_profit')}/${iRef('total_rev')})`,
                   `IF(${iPrev('total_rev')}=0,"—",${iPrev('net_profit')}/${iPrev('total_rev')})`],
      roe: [`IF(${sRef('total_eq')}=0,"—",${iRef('net_profit')}/ABS(${sRef('total_eq')}))`,
            `IF(${sPrev('total_eq')}=0,"—",${iPrev('net_profit')}/ABS(${sPrev('total_eq')}))`],
      expense_ratio: [`IF(${iRef('total_rev')}=0,"—",${iRef('total_expenses')}/${iRef('total_rev')})`,
                      `IF(${iPrev('total_rev')}=0,"—",${iPrev('total_expenses')}/${iPrev('total_rev')})`],
    };
    const DIRS = Object.fromEntries(ratioDefs.map(d => [d.key, d.dir]));
    const ST = { ok: isAr ? 'سليم' : 'Healthy', watch: isAr ? 'متابعة' : 'Watch', issue: isAr ? 'مشكلة' : 'Issue', na: '—' };
    let rr = 5;
    let lastSection = null;
    for (const row of state.ratios) {
      if (row.sectionAr && row.sectionAr !== lastSection) {
        styleSectionBanner(wsR, rr, isAr ? row.sectionAr : row.sectionEn, 2, 9); rr++;
        lastSection = row.sectionAr;
      }
      const interp = isAr ? (row.issueAr || 'ضمن النطاق المقبول وفق سياسات الائتمان.') : (row.issueEn || 'Within acceptable credit guidelines.');
      const action = isAr ? (row.solAr || '') : (row.solEn || '');
      const linesNeeded = Math.max(2, Math.ceil(Math.max(interp.length, action.length) / 36));
      const dynH = Math.max(34, linesNeeded * 18);

      wsR.getCell(rr, 2).value = isAr ? row.ar : row.en;
      wsR.getCell(rr, 3).value = isAr ? row.formulaAr : row.formulaEn;
      const f = F[row.key];
      wsR.getCell(rr, 4).value = f && f[0] ? withResult({ formula: f[0] }, row.actual) : (Number.isFinite(row.actual) ? row.actual : '—');
      wsR.getCell(rr, 5).value = f && f[1] ? withResult({ formula: f[1] }, row.previous) : (Number.isFinite(row.previous) ? row.previous : '—');
      wsR.getCell(rr, 6).value = withResult({ formula: `'${N.settings}'!C${benchRow[row.key]}` }, row.benchmark);
      // Live status formula only when JS has a real band — guarantees Excel's
      // evaluated status never contradicts the cached text and its fill/font colors.
      if (f && f[0] && ['ok', 'watch', 'issue'].includes(row.status)) {
        const fRef = `F${rr}`;
        const statusFx = DIRS[row.key] === 'up'
          ? `IF('${N.settings}'!C${tbBalRow}="FALSE","${ST.na}",IF(NOT(ISNUMBER(D${rr})),"${ST.na}",IF(D${rr}>=${fRef},"${ST.ok}",IF(D${rr}>=${fRef}*0.8,"${ST.watch}","${ST.issue}"))))`
          : `IF('${N.settings}'!C${tbBalRow}="FALSE","${ST.na}",IF(NOT(ISNUMBER(D${rr})),"${ST.na}",IF(D${rr}<=${fRef},"${ST.ok}",IF(D${rr}<=${fRef}*1.2,"${ST.watch}","${ST.issue}"))))`;
        wsR.getCell(rr, 7).value = { formula: statusFx, result: ST[row.status] };
      } else {
        wsR.getCell(rr, 7).value = ST[row.status] ?? ST.na;
      }
      wsR.getCell(rr, 8).value = interp;
      wsR.getCell(rr, 9).value = action;

      styleDataRow(wsR, rr, 2, 9, false, dynH);
      wsR.getCell(rr, 2).font = { name: 'Calibri', bold: true, size: 11, color: { argb: C_DARK_TEXT } };
      wsR.getCell(rr, 2).alignment = alignRight();
      wsR.getCell(rr, 3).font = { name: 'Calibri', size: 10, color: { argb: C_MUTED_TEXT } };
      wsR.getCell(rr, 3).alignment = alignRight();
      wsR.getCell(rr, 4).font = { name: 'Calibri', bold: true, size: 11, color: { argb: C_DARK_TEXT } };
      for (const c of [4, 5, 6]) {
        wsR.getCell(rr, c).numFmt = row.fmt === 'pct' ? '0.0%' : row.fmt === 'days' ? '#,##0' : '0.00"x"';
        wsR.getCell(rr, c).alignment = alignCenter();
      }
      wsR.getCell(rr, 7).alignment = alignCenter();
      wsR.getCell(rr, 8).alignment = alignRight();
      wsR.getCell(rr, 9).alignment = alignRight();

      const fillFor = row.status === 'ok' ? 'FFDCFCE7' : row.status === 'watch' ? 'FFFEF3C7' : row.status === 'issue' ? 'FFFEE2E2' : null;
      const fontFor = row.status === 'ok' ? 'FF166534' : row.status === 'watch' ? 'FF92400E' : row.status === 'issue' ? 'FF991B1B' : C_DARK_TEXT;
      if (fillFor) {
        wsR.getCell(rr, 7).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillFor } };
        wsR.getCell(rr, 7).font = { name: 'Calibri', bold: true, size: 10.5, color: { argb: fontFor } };
      }
      rr++;
    }

    // Dynamic conditional formatting keeps fill/font in lockstep with the
    // status text Excel evaluates, so the two can never disagree.
    wsR.addConditionalFormatting({
      ref: `G5:G${rr - 1}`,
      rules: [
        { type: 'cellIs', operator: 'equal', formulae: [`"${ST.ok}"`], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFDCFCE7' } }, font: { bold: true, color: { argb: 'FF166534' } } } },
        { type: 'cellIs', operator: 'equal', formulae: [`"${ST.watch}"`], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFFEF3C7' } }, font: { bold: true, color: { argb: 'FF92400E' } } } },
        { type: 'cellIs', operator: 'equal', formulae: [`"${ST.issue}"`], style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFFEE2E2' } }, font: { bold: true, color: { argb: 'FF991B1B' } } } },
      ],
    });
  }

  // ================= SHEET 7: مقارنة المركز المالي (Cols B..G + Chart 5 Below) =================
  let pcEndRow = 5;
  {
    setupSheet(wsPC, { grid: false });
    addV8Header(wsPC, isAr ? 'مقارنة بنود المركز المالي الرئيسية' : 'Key Position Lines Comparison',
      `${isAr ? 'تحليل الفروقات ونسب التغير في الأصول والالتزامات' : 'Variance analysis of key position lines'} — ${periodStr}`, 'G');
    wsPC.getRow(4).values = isAr
      ? [null, 'البند', colCur, colPrev, 'قيمة التغير', 'نسبة التغير', 'التحليل المالي للفروقات']
      : [null, 'Line Item', colCur, colPrev, 'Variance', '%', 'Variance Analysis'];
    styleTableHeader(wsPC, 4, 2, 7);
    wsPC.getColumn(2).width = 28; wsPC.getColumn(3).width = 22; wsPC.getColumn(4).width = 22;
    wsPC.getColumn(5).width = 22; wsPC.getColumn(6).width = 15; wsPC.getColumn(7).width = 64;
    const BSNAME = `'${N.bs}'`;
    // Data-driven variance commentary: exact amounts, % change and specific
    // balance-sheet drivers per line key (deterministic, no external AI).
    const pcComment = (key, cur, prev) => {
      const delta = (cur || 0) - (prev || 0);
      const pct = (prev && prev > 0) ? ((delta / prev) * 100) : null;
      const pctTxt = pct !== null ? `${Math.abs(pct).toFixed(1)}%` : '';
      const dirAr = delta > 0 ? 'ارتفاع' : 'انخفاض';
      const dirEn = delta > 0 ? 'rose' : 'fell';
      if (Math.abs(delta) < 1) {
        return isAr ? 'رصيد مستقر دون تغيير بين الفترتين.' : 'Unchanged balance across periods.';
      }
      const baseAr = `${dirAr} البند من ${fmtShortM(prev)} إلى ${fmtShortM(cur)} ريال (فرق ${fmtShortM(Math.abs(delta))}${pct ? ` أي ${pctTxt}` : ''}).`;
      const baseEn = `The line ${dirEn} from ${fmtShortM(prev)} to ${fmtShortM(cur)} (delta ${fmtShortM(Math.abs(delta))}${pct ? `, ${pctTxt}` : ''}).`;
      const dir = delta > 0 ? 'up' : 'down';
      const driverAr = {
        banks: 'نمو النقد لدى البنوك يعزز القدرة على سداد الالتزامات الفورية وتسوية أي سحب على المكشوف.',
        overdraft: 'توسع السحب على المكشوف يرفع كلفة التمويل قصير الأجل — يُدرس تسويته من فائض النقد.',
        receivables: 'نمو الذمم المدينة يجمّد نقدية التشغيل — متابعة أعمار الديون وتكثيف التحصيل.',
        wip: 'تراكم أعمال تحت التنفيذ يجمّد رأس مال العامل — تسريع الفوترة على مراحل الإنجاز.',
        fixed_assets: dir === 'up'
          ? 'توسع الأصول الثابتة يرفع قاعدة الإهلاك المستقبلية ويستلزم تقييم العائد على الاستثمار.'
          : 'انخفاض صافي الأصول الثابتة يتبع إهلاك الفترة — متابعة كفاية الاستثمار الرأسمالي للتجديد.',
        inv_re: 'نمو الاستثمارات العقارية يدعم التدفقات التشغيلية المستقبلية وخدمة القروض طويلة الأجل.',
        inv_funds: 'حركة صناديق الاستثمار العقارية تعكس إعادة توظيف فائض السيولة.',
        related_dr: 'توسع أرصدة الأطراف ذات العلاقة المدينة — توثيقها وتسويتها وفق محاضر معتمدة.',
        suppliers: 'ارتفاع أرصدة الموردين يعكس توسع المشتريات — جدولة سداد واضحة تحفظ شروط الائتمان.',
        other_credit: 'حركة الذمم الدائنة الأخرى — مطابقة أرصدتها مع كشوفات أصحابها.',
        related_cr: 'حركة أرصدة الأطراف ذات العلاقة الدائنة — توثيقها وتسويتها وفق محاضر معتمدة.',
        loans_lt: 'حركة القروض طويلة الأجل تغيّر هيكل الرافعة البنكية — ربط السداد بتدفقات التشغيل والاستثمارات.',
        emp_prov: 'حركة مخصص نهاية الخدمة تتبع أعداد ونِداوات الموظفين وفق المعيار المحاسبي.',
        inv_loss: 'حركة التزام خسائر الاستثمار — الإفصاح عن أسبابه في الإيضاحات.',
      }[key] || '';
      const driverEn = {
        banks: 'Growth in cash at banks strengthens the ability to settle immediate obligations and clear any overdraft.',
        overdraft: 'A wider overdraft raises short-term funding cost — consider settling it from excess cash.',
        receivables: 'Receivables growth locks up operating cash — monitor aging and intensify collection.',
        wip: 'WIP build-up freezes working capital — accelerate milestone billing.',
        fixed_assets: dir === 'up'
          ? 'Fixed-asset expansion raises the future depreciation base and warrants an ROI review.'
          : 'The fall in net fixed assets tracks period depreciation — watch renewal capex adequacy.',
        inv_re: 'Investment-property growth supports future operating flows and long-term loan service.',
        inv_funds: 'Real-estate fund movement reflects redeployment of surplus liquidity.',
        related_dr: 'Growth in related-party debit balances — document and settle per approved minutes.',
        suppliers: 'Higher supplier balances reflect purchase expansion — a clear repayment schedule preserves credit terms.',
        other_credit: 'Movement in other payables — reconcile balances with counterparties.',
        related_cr: 'Movement in related-party credit balances — document and settle per approved minutes.',
        loans_lt: 'Long-term loan movement shifts the bank leverage structure — match repayment to operating and investment flows.',
        emp_prov: 'End-of-service provision movement tracks headcount and per the accounting standard.',
        inv_loss: 'Investment loss commitment movement — disclose its causes in the notes.',
      }[key] || '';
      return isAr ? `${baseAr} ${driverAr}`.trim() : `${baseEn} ${driverEn}`.trim();
    };
    let pcr = 5;
    for (const line of P.lines.filter(l => l.section !== 'equity')) {
      if (line.key.startsWith('other_') && Math.abs(line.cur || 0) < 0.005 && Math.abs(line.prev || 0) < 0.005) continue;
      const cell = bsCell[line.key];
      const delta = (line.cur || 0) - (line.prev || 0);
      const comment = pcComment(line.key, line.cur, line.prev);

      wsPC.getCell(pcr, 2).value = isAr ? line.ar : line.en;
      wsPC.getCell(pcr, 3).value = cell ? withResult({ formula: `${BSNAME}!${cell.cur}` }, line.cur) : line.cur;
      wsPC.getCell(pcr, 4).value = cell ? withResult({ formula: `${BSNAME}!${cell.prev}` }, line.prev) : line.prev;
      wsPC.getCell(pcr, 5).value = withResult({ formula: `C${pcr}-D${pcr}` }, delta);
      wsPC.getCell(pcr, 6).value = withResult({ formula: pctFormula(`C${pcr}`, `D${pcr}`) }, pctVal(line.cur, line.prev));
      wsPC.getCell(pcr, 7).value = comment;

      const dynH = Math.max(36, Math.ceil(comment.length / 44) * 19);
      styleDataRow(wsPC, pcr, 2, 7, (pcr - 5) % 2 === 1, dynH);
      wsPC.getCell(pcr, 2).font = { name: 'Calibri', bold: true, size: 11, color: { argb: C_DARK_TEXT } };
      wsPC.getCell(pcr, 2).alignment = alignRight();
      for (let c = 3; c <= 5; c++) { wsPC.getCell(pcr, c).numFmt = moneyFmt; wsPC.getCell(pcr, c).alignment = alignNum(); }
      wsPC.getCell(pcr, 6).numFmt = '0.0%'; wsPC.getCell(pcr, 6).alignment = alignCenter();
      wsPC.getCell(pcr, 7).alignment = alignRight();
      pcr++;
    }
    pcEndRow = pcr - 1;
  }

  // ================= SHEET 8: مقارنة الإيرادات والمصاريف (Cols B..G + Charts 6 & 7 Below) =================
  let icEndRow = 5;
  {
    setupSheet(wsIC, { grid: false });
    addV8Header(wsIC, isAr ? 'مقارنة الإيرادات والتكاليف والمصاريف الخمسة' : 'Revenue, Costs & Expenses Comparison',
      `${isAr ? 'تحليل الفروقات في الإيرادات وبنود التكلفة والمصروفات' : 'Variance analysis of revenue & expenses'} — ${periodStr}`, 'G');
    wsIC.getRow(4).values = isAr
      ? [null, 'البند', colCur, colPrev, 'قيمة التغير', 'نسبة التغير', 'التحليل المالي للفروقات']
      : [null, 'Line Item', colCur, colPrev, 'Variance', '%', 'Variance Analysis'];
    styleTableHeader(wsIC, 4, 2, 7);
    wsIC.getColumn(2).width = 32; wsIC.getColumn(3).width = 22; wsIC.getColumn(4).width = 22;
    wsIC.getColumn(5).width = 22; wsIC.getColumn(6).width = 15; wsIC.getColumn(7).width = 64;
    const ISNAME = `'${N.is}'`;
    // Data-driven revenue/expense variance commentary with exact amounts,
    // % changes and specific drivers (deterministic).
    const icComment = (key, cur, prev) => {
      const delta = (cur || 0) - (prev || 0);
      const pct = (prev && prev > 0) ? ((delta / prev) * 100) : null;
      const pctTxt = pct !== null ? `${Math.abs(pct).toFixed(1)}%` : '';
      if (Math.abs(delta) < 1) {
        return isAr ? 'بند ثابت بين الفترتين دون تغيير.' : 'Stable across periods.';
      }
      const dirAr = delta > 0 ? 'زيادة' : 'انخفاض';
      const dirEn = delta > 0 ? 'grew' : 'declined';
      const baseAr = `${dirAr} من ${fmtShortM(prev)} إلى ${fmtShortM(cur)} ريال (فرق ${fmtShortM(Math.abs(delta))}${pct !== null ? ` أي ${pctTxt}` : ''}).`;
      const baseEn = `${dirEn} from ${fmtShortM(prev)} to ${fmtShortM(cur)} (delta ${fmtShortM(Math.abs(delta))}${pct !== null ? `, ${pctTxt}` : ''}).`;
      const driverAr = {
        total_rev: cur > prev ? 'قفزة في الإيرادات تعكس توسع النشاط ورفع قاعدة الربحية — يُربط التوسع بضبط التكلفة الحدية.' : 'تراجع الإيرادات يستلزم مراجعة تسعير وحجم المشاريع قبل انعكاسه على الهوامش.',
        purchases: cur > prev ? 'ارتفاع تكلفة النشاط يتبع توسع الإيرادات — مراجعة أسعار المشتريات لإبقاء الهامش الإجمالي.' : 'انخفاض تكلفة النشاط يحسّن الهامش الإجمالي المباشر.',
        op_exp: 'مصاريف التشغيل تتحرك مع حجم النشاط — تحليلها مقابل كل ريال إيراد جديد.',
        gross_profit: 'حركة مجمل الربح تحدد اتجاه الهامش الإجمالي وقدرة التشغيل على تمويل المصاريف الأخرى.',
        admin_exp: 'ضبط المصاريف الإدارية عند توسع النشاط لأنها البند الأكبر قابل للاقتصاد.',
        advertising: 'مصاريف الدعاية تُقاس بعائدها على نمو الإيراد وليس بمقدارها المطلق.',
        financing: 'مصاريف التمويل تتبع حجم الاقتراض والسحب على المكشوف — مراجعة كلفة الدين.',
        net_profit: 'صافي الربح هو محصلة الفروقات أعلاه — يُربط تحركه بتغير الإيراد وكل بند تكلفة.',
      }[key] || '';
      const driverEn = {
        total_rev: cur > prev ? 'A revenue jump reflecting activity expansion and a bigger profit base — pair growth with marginal cost control.' : 'A revenue decline warrants a pricing and project-volume review before margins erode.',
        purchases: cur > prev ? 'Activity cost tracks revenue growth — review purchase pricing to defend gross margin.' : 'Lower activity cost directly improves gross margin.',
        op_exp: 'Operating expenses move with activity volume — analyze them per riyal of new revenue.',
        gross_profit: 'Gross profit movement sets the gross-margin trend and the capacity to fund other expenses.',
        admin_exp: 'Keep administrative costs controlled as activity expands; they are the largest economizable line.',
        advertising: 'Advertising spend is measured by its return on revenue growth, not its absolute size.',
        financing: 'Financing costs track borrowing and overdraft usage — review the cost of debt.',
        net_profit: 'Net profit nets off all the variances above — tie its movement to revenue and each cost line.',
      }[key] || '';
      return isAr ? `${baseAr} ${driverAr}`.trim() : `${baseEn} ${driverEn}`.trim();
    };
    let icr = 5;
    const icRow = (label, curF, curV, prevF, prevV, isBold = false, key = '') => {
      const delta = (curV || 0) - (prevV || 0);
      const comment = icComment(key, curV, prevV);

      wsIC.getCell(icr, 2).value = label;
      wsIC.getCell(icr, 3).value = withResult({ formula: curF }, curV);
      wsIC.getCell(icr, 4).value = withResult({ formula: prevF }, prevV);
      wsIC.getCell(icr, 5).value = withResult({ formula: `C${icr}-D${icr}` }, delta);
      wsIC.getCell(icr, 6).value = withResult({ formula: pctFormula(`C${icr}`, `D${icr}`) }, pctVal(curV, prevV));
      wsIC.getCell(icr, 7).value = comment;

      const dynH = Math.max(36, Math.ceil(comment.length / 44) * 19);
      if (isBold) styleSubtotalRow(wsIC, icr, 2, 7, false);
      else styleDataRow(wsIC, icr, 2, 7, (icr - 5) % 2 === 1, dynH);
      if (isBold) wsIC.getRow(icr).height = dynH;

      wsIC.getCell(icr, 2).font = { name: 'Calibri', bold: true, size: 11, color: { argb: C_DARK_TEXT } };
      wsIC.getCell(icr, 2).alignment = alignRight();
      for (let c = 3; c <= 5; c++) { wsIC.getCell(icr, c).numFmt = moneyFmt; wsIC.getCell(icr, c).alignment = alignNum(); }
      wsIC.getCell(icr, 6).numFmt = '0.0%'; wsIC.getCell(icr, 6).alignment = alignCenter();
      wsIC.getCell(icr, 7).alignment = alignRight();
      icr++;
    };

    icRow(isAr ? 'إجمالي الإيرادات' : 'Total revenue', `${ISNAME}!${isCell.total_rev.cur}`, INC.revenue, `${ISNAME}!${isCell.total_rev.prev}`, INC.revenuePrev, true, 'total_rev');
    icRow(isAr ? 'تكلفة النشاط والمشتريات' : 'Cost of activity and purchases', `${ISNAME}!${isCell.purchases.cur}`, INC.purchases, `${ISNAME}!${isCell.purchases.prev}`, INC.prev.purchases, false, 'purchases');
    icRow(isAr ? 'مصاريف التشغيل' : 'Operating expenses', `${ISNAME}!${isCell.op_exp.cur}`, INC.opExpenses, `${ISNAME}!${isCell.op_exp.prev}`, INC.prev.opExpenses, false, 'op_exp');
    icRow(isAr ? 'مجمل الربح / (الخسارة)' : 'Gross profit', `${ISNAME}!${isCell.gross_profit.cur}`, INC.grossProfit, `${ISNAME}!${isCell.gross_profit.prev}`, INC.prevGrossProfit, true, 'gross_profit');
    icRow(isAr ? 'مصاريف إدارية وعمومية' : 'Administrative & general expenses', `${ISNAME}!${isCell.admin_exp.cur}`, INC.adminExpenses, `${ISNAME}!${isCell.admin_exp.prev}`, INC.prev.adminExpenses, false, 'admin_exp');
    icRow(isAr ? 'مصاريف دعاية وإعلان' : 'Advertising and publicity expenses', `${ISNAME}!${isCell.advertising.cur}`, INC.advertising, `${ISNAME}!${isCell.advertising.prev}`, INC.prev.advertising, false, 'advertising');
    icRow(isAr ? 'مصاريف تمويل' : 'Financing expenses', `${ISNAME}!${isCell.financing.cur}`, INC.financing, `${ISNAME}!${isCell.financing.prev}`, INC.prev.financing, false, 'financing');
    icRow(isAr ? 'صافي ربح / (خسارة) الفترة' : 'Net profit for the period', `${ISNAME}!${isCell.net_profit.cur}`, INC.netProfit, `${ISNAME}!${isCell.net_profit.prev}`, INC.prevNetProfit, true, 'net_profit');
    icEndRow = icr - 1;
  }

  // ================= SHEET 9: الإيضاحات (21 Notes Starting at Column B) =================
  {
    setupSheet(wsN, { grid: false });
    addV8Header(wsN, isAr ? 'الإيضاحات المتممة للقوائم المالية' : 'Notes to the Financial Statements',
      `${isAr ? 'تفصيل مطابق 100% لكل بند من بنود المركز المالي وقائمة الدخل' : '1-to-1 breakdown of Position & Income Statement lines'} — ${periodStr}`, 'G');
    wsN.getColumn(2).width = 22; wsN.getColumn(3).width = 48; wsN.getColumn(4).width = 22;
    wsN.getColumn(5).width = 22; wsN.getColumn(6).width = 20; wsN.getColumn(7).width = 20;
    const notes = state.notes
      || ((typeof buildNotes !== 'undefined' ? buildNotes : require('./notes.js').buildNotes)(state.statements, tb, isAr ? 'ar' : 'en'));
    let nr = 5;
    for (const note of notes) {
      styleSectionBanner(wsN, nr, isAr ? note.ar : note.en, 2, note.schedule ? 11 : 5);
      nr++;
      if (note.schedule) {
        const sched = note.schedule;
        const heads = isAr
          ? [null, 'فئة الأصول', 'تكلفة أول المدة', 'إضافات', 'استبعاد', 'التكلفة نهاية المدة',
             'مجمع الإهلاك أول المدة', 'إهلاك الفترة', 'إهلاك الاستبعاد', 'مجمع الإهلاك نهاية المدة', 'صافي القيمة الدفترية']
          : [null, 'Asset class', 'Opening cost', 'Additions', 'Disposals', 'Closing cost',
             'Opening depr.', 'Period depr.', 'Depr. disposals', 'Closing depr.', 'Net book value'];
        wsN.getRow(nr).values = heads;
        styleTableHeader(wsN, nr, 2, 11);
        for (let c = 8; c <= 11; c++) wsN.getColumn(c).width = 20;
        nr++;
        for (const [rIdx, row2] of [...sched.rows, sched.total].entries()) {
          const isTot = row2.cls.key === 'total';
          wsN.getCell(nr, 2).value = isAr ? row2.cls.ar : row2.cls.en;
          const vals = [row2.openingCost, row2.additions, row2.disposals, row2.closingCost,
            row2.openingDep, row2.periodDepreciation, row2.depDisposals, row2.closingDep, row2.netBookValue];
          vals.forEach((v, i) => {
            wsN.getCell(nr, i + 3).value = v;
            wsN.getCell(nr, i + 3).numFmt = moneyFmt;
            wsN.getCell(nr, i + 3).alignment = alignNum();
          });
          if (isTot) styleSubtotalRow(wsN, nr, 2, 11, true);
          else styleDataRow(wsN, nr, 2, 11, rIdx % 2 === 1, 24);
          wsN.getCell(nr, 2).alignment = alignRight();
          nr++;
        }
      } else if (note.breakdown) {
        wsN.getRow(nr).values = isAr ? [null, 'البيان', 'السابق', 'الحالي', 'التغير'] : [null, 'Line', 'Previous', 'Current', 'Variance'];
        styleTableHeader(wsN, nr, 2, 5);
        nr++;
        for (const [bIdx, b] of note.breakdown.entries()) {
          wsN.getCell(nr, 2).value = isAr ? b.ar : b.en;
          wsN.getCell(nr, 3).value = b.prev || 0;
          wsN.getCell(nr, 4).value = b.cur || 0;
          wsN.getCell(nr, 5).value = (b.cur || 0) - (b.prev || 0);
          styleDataRow(wsN, nr, 2, 5, bIdx % 2 === 1, 24);
          wsN.getCell(nr, 2).alignment = alignRight();
          for (let c = 3; c <= 5; c++) { wsN.getCell(nr, c).numFmt = moneyFmt; wsN.getCell(nr, c).alignment = alignNum(); }
          nr++;
        }
        wsN.getCell(nr, 2).value = isAr ? 'الإجمالي' : 'Total';
        wsN.getCell(nr, 3).value = note.previous || 0;
        wsN.getCell(nr, 4).value = note.current || 0;
        wsN.getCell(nr, 5).value = (note.current || 0) - (note.previous || 0);
        styleSubtotalRow(wsN, nr, 2, 5, false);
        wsN.getCell(nr, 2).alignment = alignRight();
        for (let c = 3; c <= 5; c++) { wsN.getCell(nr, c).numFmt = moneyFmt; wsN.getCell(nr, c).alignment = alignNum(); }
        nr++;
      } else if (note.items && note.items.length) {
        wsN.getRow(nr).values = isAr ? [null, 'رقم الحساب', 'اسم الحساب', 'السابق', 'الحالي'] : [null, 'Code', 'Account Name', 'Previous', 'Current'];
        styleTableHeader(wsN, nr, 2, 5);
        nr++;
        for (const [iIdx, item] of note.items.slice(0, 120).entries()) {
          wsN.getCell(nr, 2).value = item.code;
          wsN.getCell(nr, 3).value = item.name;
          wsN.getCell(nr, 4).value = item.prev || 0;
          wsN.getCell(nr, 5).value = item.balance || 0;
          styleDataRow(wsN, nr, 2, 5, iIdx % 2 === 1, 23);
          wsN.getCell(nr, 2).alignment = alignCenter();
          wsN.getCell(nr, 3).alignment = alignRight();
          wsN.getCell(nr, 4).numFmt = moneyFmt; wsN.getCell(nr, 4).alignment = alignNum();
          wsN.getCell(nr, 5).numFmt = moneyFmt; wsN.getCell(nr, 5).alignment = alignNum();
          nr++;
        }
        wsN.getCell(nr, 3).value = isAr ? 'مجموع الإيضاح' : 'Note Total';
        wsN.getCell(nr, 4).value = note.previous || 0;
        wsN.getCell(nr, 5).value = note.current || 0;
        styleSubtotalRow(wsN, nr, 2, 5, false);
        wsN.getCell(nr, 3).alignment = alignRight();
        wsN.getCell(nr, 4).numFmt = moneyFmt; wsN.getCell(nr, 4).alignment = alignNum();
        wsN.getCell(nr, 5).numFmt = moneyFmt; wsN.getCell(nr, 5).alignment = alignNum();
        nr++;
      }
      nr++;
    }
  }

  // ================= SHEET 1: الملخص التنفيذي (Exact v8 Full-Width RTL Executive Dashboard) =================
  setupSheet(wsExec, { grid: false, landscape: true, zoom: 95 });
  wsExec.getColumn(1).width = 4;
  wsExec.getColumn(2).width = 24; wsExec.getColumn(3).width = 14; wsExec.getColumn(4).width = 14;
  wsExec.getColumn(5).width = 24; wsExec.getColumn(6).width = 14; wsExec.getColumn(7).width = 14;
  wsExec.getColumn(8).width = 20; wsExec.getColumn(9).width = 14; wsExec.getColumn(10).width = 14;
  wsExec.getColumn(11).width = 14; wsExec.getColumn(12).width = 20; wsExec.getColumn(13).width = 14; wsExec.getColumn(14).width = 14;

  // Clean v8 Title (NO workspace/account name)
  addV8Header(wsExec, isAr ? 'التقرير المالي التنفيذي المعتمد' : 'Approved Executive Financial Report',
    `${isAr ? 'تحليل مقارن لهيكل الأصول والالتزامات والربحية' : 'Executive Comparative Analysis'} — ${periodStr}`, 'M');

  const BSNAME = `'${N.bs}'`;
  const ISNAME = `'${N.is}'`;
  const crVal = P.sections.currentLiabilities.current ? P.sections.currentAssets.current / P.sections.currentLiabilities.current : 0;
  const revDeltaPct = INC.revenuePrev > 0 ? ((INC.revenue - INC.revenuePrev) / INC.revenuePrev) * 100 : 0;
  const eqDeltaPct = P.totalEquityPrev > 0 ? ((P.totalEquity - P.totalEquityPrev) / P.totalEquityPrev) * 100 : 0;
  // line-level figures feeding the data-driven executive commentary
  const bsLine = key => P.lines.find(l => l.key === key) || { cur: 0, prev: 0 };
  const cashCur = bsLine('banks').cur || 0;
  const overdraftCur = bsLine('overdraft').cur || 0;
  const invReCur = bsLine('inv_re').cur || 0;
  const invRePrev = bsLine('inv_re').prev || 0;
  const arCur = bsLine('receivables').cur || 0;
  const arPrev = bsLine('receivables').prev || 0;
  const wipCur = bsLine('wip').cur || 0;
  const loansCur = bsLine('loans_lt').cur || 0;
  const revJump = INC.revenue - INC.revenuePrev;
  const invReGrowth = invReCur - invRePrev;
  const netDelta = INC.netProfit - INC.prevNetProfit;
  const sgn = v => (v >= 0 ? '+' : '−');

  const kpis = [
    {
      label: isAr ? 'إجمالي الأصول' : 'Total Assets',
      f: `${BSNAME}!${bsCell.total_assets.cur}`, v: P.totalAssets, fmt: moneyFmt, accent: C_COBALT,
      sub: isAr ? `مقابل ${fmtShortM(P.totalAssetsPrev)} في الفترة السابقة` : `vs ${fmtShortM(P.totalAssetsPrev)} prior`,
    },
    {
      label: isAr ? 'إجمالي الالتزامات' : 'Total Liabilities',
      f: `${BSNAME}!${bsCell.total_liab.cur}`, v: P.totalLiabilities, fmt: moneyFmt, accent: C_CORAL,
      sub: isAr ? `${P.totalAssets > 0 ? ((P.totalLiabilities / P.totalAssets) * 100).toFixed(1) : '0.0'}% من إجمالي الأصول` : 'of Total Assets',
    },
    {
      label: isAr ? 'إجمالي حقوق الملكية' : 'Total Equity',
      f: `${BSNAME}!${bsCell.total_eq.cur}`, v: P.totalEquity, fmt: moneyFmt, accent: C_CHARCOAL,
      sub: isAr ? `${eqDeltaPct >= 0 ? '+' : ''}${eqDeltaPct.toFixed(1)}% عن السابق (${fmtShortM(P.totalEquityPrev)})` : `vs ${fmtShortM(P.totalEquityPrev)} prior`,
    },
    {
      label: isAr ? 'نسبة التداول (السيولة)' : 'Current Ratio',
      f: `IF(${BSNAME}!${bsCell.total_cl.cur}=0,0,${BSNAME}!${bsCell.total_ca.cur}/${BSNAME}!${bsCell.total_cl.cur})`, v: crVal, fmt: '0.00"x"', accent: 'FF166534',
      sub: isAr ? 'المعيار البنكي: 1.50x' : 'Bank Benchmark: 1.50x',
    },
    {
      label: isAr ? 'إجمالي الإيرادات' : 'Total Revenue',
      f: `${ISNAME}!${isCell.total_rev.cur}`, v: INC.revenue, fmt: moneyFmt, accent: 'FF1D4ED8',
      sub: isAr ? `${revDeltaPct >= 0 ? '+' : ''}${revDeltaPct.toFixed(1)}% عن السابق (${fmtShortM(INC.revenuePrev)})` : `vs ${fmtShortM(INC.revenuePrev)} prior`,
    },
    {
      label: isAr ? 'إجمالي التكاليف والمصروفات' : 'Total Costs & Expenses',
      f: `${ISNAME}!${isCell.total_expenses.cur}`, v: INC.totalUses, fmt: moneyFmt, accent: C_CORAL,
      sub: isAr ? `مقابل ${fmtShortM(INC.prevDirectCosts + INC.prevBelowGross)} في الفترة السابقة` : 'vs prior period',
    },
    {
      label: isAr ? 'مجمل الربح' : 'Gross Profit',
      f: `${ISNAME}!${isCell.gross_profit.cur}`, v: INC.grossProfit, fmt: moneyFmt, accent: C_COBALT,
      sub: isAr ? `هامش مجمل الربح ${INC.revenue > 0 ? ((INC.grossProfit / INC.revenue) * 100).toFixed(1) : '0.0'}%` : 'Gross Margin',
    },
    {
      label: isAr ? 'صافي ربح الفترة' : 'Net Profit',
      f: `${ISNAME}!${isCell.net_profit.cur}`, v: INC.netProfit, fmt: moneyFmt, accent: 'FF166534',
      sub: isAr ? `هامش صافي الربح ${INC.revenue > 0 ? ((INC.netProfit / INC.revenue) * 100).toFixed(1) : '0.0'}%` : 'Net Margin',
    },
  ];

  const starts = ['B', 'E', 'H', 'K'];
  kpis.forEach((kp, i) => {
    const rTop = i < 4 ? 4 : 8;
    const col1 = starts[i % 4];
    const colIdx = col1.charCodeAt(0);
    const colEnd = String.fromCharCode(colIdx + 2);
    wsExec.mergeCells(`${col1}${rTop}:${colEnd}${rTop}`);
    wsExec.mergeCells(`${col1}${rTop + 1}:${colEnd}${rTop + 1}`);
    wsExec.mergeCells(`${col1}${rTop + 2}:${colEnd}${rTop + 2}`);

    const cTitle = wsExec.getCell(`${col1}${rTop}`);
    cTitle.value = kp.label;
    cTitle.font = { name: 'Calibri', bold: true, size: 10, color: { argb: C_MUTED_TEXT } };
    cTitle.alignment = alignCenter();

    const cVal = wsExec.getCell(`${col1}${rTop + 1}`);
    cVal.value = withResult({ formula: kp.f }, kp.v);
    cVal.numFmt = kp.fmt;
    cVal.font = { name: 'Calibri', bold: true, size: 15, color: { argb: kp.accent } };
    cVal.alignment = alignCenter();

    const cSub = wsExec.getCell(`${col1}${rTop + 2}`);
    cSub.value = kp.sub;
    cSub.font = { name: 'Calibri', bold: true, size: 9.5, color: { argb: 'FF166534' } };
    cSub.alignment = alignCenter();

    for (let ci = colIdx; ci <= colIdx + 2; ci++) {
      const cc = String.fromCharCode(ci);
      wsExec.getCell(`${cc}${rTop}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
      wsExec.getCell(`${cc}${rTop}`).border = { top: { style: 'thin', color: { argb: C_BORDER } }, left: { style: 'thin', color: { argb: C_BORDER } }, right: { style: 'thin', color: { argb: C_BORDER } } };
      wsExec.getCell(`${cc}${rTop + 1}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
      wsExec.getCell(`${cc}${rTop + 1}`).border = { left: { style: 'thin', color: { argb: C_BORDER } }, right: { style: 'thin', color: { argb: C_BORDER } } };
      wsExec.getCell(`${cc}${rTop + 2}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
      wsExec.getCell(`${cc}${rTop + 2}`).border = { bottom: { style: 'medium', color: { argb: kp.accent } }, left: { style: 'thin', color: { argb: C_BORDER } }, right: { style: 'thin', color: { argb: C_BORDER } } };
    }
  });
  wsExec.getRow(4).height = 20; wsExec.getRow(5).height = 28; wsExec.getRow(6).height = 20;
  wsExec.getRow(7).height = 10;
  wsExec.getRow(8).height = 20; wsExec.getRow(9).height = 28; wsExec.getRow(10).height = 20;
  wsExec.getRow(11).height = 10;

  // Executive Narrative Summary Box (Rows 12..16, Cols B..M) — matches v8
  wsExec.mergeCells('B12:M12');
  const narHdr = wsExec.getCell('B12');
  narHdr.value = isAr ? `القراءة المالية التنفيذية المعتمدة (${periodStr})` : `Executive Financial Commentary (${periodStr})`;
  narHdr.font = { name: 'Calibri', bold: true, size: 11, color: { argb: C_WHITE } };
  narHdr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: C_COBALT } };
  narHdr.alignment = alignRight();
  wsExec.getRow(12).height = 24;

  const bullets = isAr ? [
    `1. الأداء والربحية: بلغت الإيرادات الإجمالية ${fmtShortM(INC.revenue)} ريال مقابل ${fmtShortM(INC.revenuePrev)} ريال في الفترة السابقة (${sgn(revJump)}${fmtShortM(Math.abs(revJump))} ريال${INC.revenuePrev > 0 ? ` أي ${Math.abs(revDeltaPct).toFixed(1)}%` : ''})، بحركة مجمل ربح ${sgn(INC.grossProfit - INC.prevGrossProfit)}${fmtShortM(Math.abs(INC.grossProfit - INC.prevGrossProfit))} ريال (هامش ${INC.revenue > 0 ? ((INC.grossProfit / INC.revenue) * 100).toFixed(1) : '0.0'}%) وصافي ربح ${sgn(netDelta)}${fmtShortM(Math.abs(netDelta))} ريال ليبلغ ${fmtShortM(INC.netProfit)} ريال (هامش ${INC.revenue > 0 ? ((INC.netProfit / INC.revenue) * 100).toFixed(1) : '0.0'}%).`,
    `2. المركز المالي وفق معيار IAS 1: بلغ إجمالي الأصول ${fmtShortM(P.totalAssets)} ريال (متداولة ${fmtShortM(P.sections.currentAssets.current)} ريال + غير متداولة ${fmtShortM(P.sections.nonCurrentAssets.current)} ريال${invReGrowth > 0 ? `، مدفوعة بنمو الاستثمارات العقارية ${sgn(invReGrowth)}${fmtShortM(Math.abs(invReGrowth))} ريال لتصل إلى ${fmtShortM(invReCur)} ريال` : ''}) مقابل إجمالي التزامات ${fmtShortM(P.totalLiabilities)} ريال وحقوق ملكية ${fmtShortM(P.totalEquity)} ريال (${sgn(eqDeltaPct)}${Math.abs(eqDeltaPct).toFixed(1)}%).`,
    `3. السيولة والرافعة البنكية: سجلت نسبة التداول ${crVal.toFixed(2)}x مقابل المعيار البنكي 1.50x، بنقد وبنوك ${fmtShortM(cashCur)} ريال تغطي ${P.sections.currentLiabilities.current > 0 ? ((cashCur / P.sections.currentLiabilities.current) * 100).toFixed(1) : '0.0'}% من الخصوم المتداولة${overdraftCur > 0 ? ` مع سحب على المكشوف ${fmtShortM(overdraftCur)} ريال يُوصى بتسويته من الفائض النقدي` : ''}، وذمم مدينة ${fmtShortM(arCur)} ريال (${sgn(arCur - arPrev)}${fmtShortM(Math.abs(arCur - arPrev))} ريال) وأعمال تحت تنفيذ ${fmtShortM(wipCur)} ريال تتطلب متابعة دورانها وخدمة قروض طويلة الأجل ${fmtShortM(loansCur)} ريال.`,
    `4. هيكل التمويل: بلغت نسبة الالتزامات إلى الأصول ${P.totalAssets > 0 ? ((P.totalLiabilities / P.totalAssets) * 100).toFixed(1) : '0.0'}% (السقف البنكي 65.0%) ونسبة حقوق الملكية إلى الأصول ${P.totalAssets > 0 ? ((P.totalEquity / P.totalAssets) * 100).toFixed(1) : '0.0'}%، ما يعكس مدى اعتماد الشركة على التمويل الخارجي مقابل مواردها الذاتية${cashCur - overdraftCur > 0 ? `؛ ويتيح الفائض النقدي الصافي ${fmtShortM(cashCur - overdraftCur)} ريال خفض الاعتماد على التمويل قصير الأجل` : ''}.`,
  ] : [
    `1. Profitability: Total revenue reached ${fmtShortM(INC.revenue)} vs ${fmtShortM(INC.revenuePrev)} prior (${sgn(revJump)}${fmtShortM(Math.abs(revJump))}${INC.revenuePrev > 0 ? `, ${Math.abs(revDeltaPct).toFixed(1)}%` : ''}), with gross profit moving ${sgn(INC.grossProfit - INC.prevGrossProfit)}${fmtShortM(Math.abs(INC.grossProfit - INC.prevGrossProfit))} (margin ${INC.revenue > 0 ? ((INC.grossProfit / INC.revenue) * 100).toFixed(1) : '0.0'}%) and net profit ${sgn(netDelta)}${fmtShortM(Math.abs(netDelta))} to ${fmtShortM(INC.netProfit)} (margin ${INC.revenue > 0 ? ((INC.netProfit / INC.revenue) * 100).toFixed(1) : '0.0'}%).`,
    `2. Financial Position (IAS 1): Total assets stand at ${fmtShortM(P.totalAssets)} (current ${fmtShortM(P.sections.currentAssets.current)} + non-current ${fmtShortM(P.sections.nonCurrentAssets.current)}${invReGrowth > 0 ? `, driven by investment-property growth of ${sgn(invReGrowth)}${fmtShortM(Math.abs(invReGrowth))} to ${fmtShortM(invReCur)}` : ''}) against total liabilities of ${fmtShortM(P.totalLiabilities)} and total equity of ${fmtShortM(P.totalEquity)} (${sgn(eqDeltaPct)}${Math.abs(eqDeltaPct).toFixed(1)}%).`,
    `3. Liquidity & Leverage: Current ratio is ${crVal.toFixed(2)}x against the 1.50x bank benchmark, with cash & banks of ${fmtShortM(cashCur)} covering ${P.sections.currentLiabilities.current > 0 ? ((cashCur / P.sections.currentLiabilities.current) * 100).toFixed(1) : '0.0'}% of current liabilities${overdraftCur > 0 ? ` and a ${fmtShortM(overdraftCur)} overdraft recommended for settlement from excess cash` : ''}; receivables of ${fmtShortM(arCur)} (${sgn(arCur - arPrev)}${fmtShortM(Math.abs(arCur - arPrev))}) and WIP of ${fmtShortM(wipCur)} need turnover monitoring, alongside ${fmtShortM(loansCur)} of long-term loan service.`,
    `4. Funding Structure: Liabilities represent ${P.totalAssets > 0 ? ((P.totalLiabilities / P.totalAssets) * 100).toFixed(1) : '0.0'}% of total assets (65.0% bank ceiling) versus ${P.totalAssets > 0 ? ((P.totalEquity / P.totalAssets) * 100).toFixed(1) : '0.0'}% funded by equity${cashCur - overdraftCur > 0 ? `; net excess cash of ${fmtShortM(cashCur - overdraftCur)} allows reducing short-term funding reliance` : ''}.`,
  ];
  bullets.forEach((txt, idx) => {
    const rr = 13 + idx;
    wsExec.mergeCells(`B${rr}:M${rr}`);
    for (let c = 2; c <= 13; c++) {
      wsExec.getCell(rr, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: idx % 2 === 0 ? C_ZEBRA : C_WHITE } };
      wsExec.getCell(rr, c).border = CELL_BORDER;
    }
    const c = wsExec.getCell(rr, 2);
    c.value = txt;
    c.font = { name: 'Calibri', size: 10.5, color: { argb: C_DARK_TEXT } };
    c.alignment = alignRight();
    wsExec.getRow(rr).height = 24;
  });

  // Chart Reference Tables at Row 48 (Charts sit visually across Rows 17..46)
  wsExec.getCell('B48').value = isAr ? 'البند' : 'Asset';
  wsExec.getCell('C48').value = isAr ? 'القيمة' : 'Value';
  const assetItems = P.lines.filter(l => ['inv_re', 'wip', 'related_dr', 'other_debit', 'banks', 'receivables', 'fixed_assets', 'inv_funds'].includes(l.key) && Math.abs(l.cur) > 0.01).slice(0, 6);
  assetItems.forEach((l, idx) => {
    const rr = 49 + idx;
    wsExec.getCell(rr, 2).value = isAr ? l.ar : l.en;
    wsExec.getCell(rr, 3).value = withResult({ formula: `${BSNAME}!${bsCell[l.key].cur}` }, Math.max(0, l.cur));
    wsExec.getCell(rr, 3).numFmt = moneyFmt;
  });
  const assetMaxRow = 48 + Math.max(1, assetItems.length);

  wsExec.getCell('E48').value = isAr ? 'البند' : 'Liability/Equity';
  wsExec.getCell('F48').value = isAr ? 'القيمة' : 'Value';
  const leItems = [
    ...P.lines.filter(l => ['loans_lt', 'related_cr', 'suppliers', 'overdraft', 'other_credit', 'emp_prov', 'inv_loss'].includes(l.key) && Math.abs(l.cur) > 0.01).slice(0, 4)
      .map(l => ({ lbl: isAr ? l.ar : l.en, f: `${BSNAME}!${bsCell[l.key].cur}`, v: Math.max(0, l.cur) })),
    { lbl: isAr ? 'إجمالي حقوق الملكية' : 'Total Equity', f: `${BSNAME}!${bsCell.total_eq.cur}`, v: Math.max(0, P.totalEquity) },
  ];
  leItems.forEach((it, idx) => {
    const rr = 49 + idx;
    wsExec.getCell(rr, 5).value = it.lbl;
    wsExec.getCell(rr, 6).value = withResult({ formula: it.f }, it.v);
    wsExec.getCell(rr, 6).numFmt = moneyFmt;
  });
  const leMaxRow = 48 + Math.max(1, leItems.length);

  wsExec.getCell('H48').value = isAr ? 'البند' : 'Line';
  wsExec.getCell('I48').value = isAr ? 'الحالي' : 'Current';
  wsExec.getCell('J48').value = isAr ? 'السابق' : 'Previous';
  const isChartRows = [
    { lbl: isAr ? 'إجمالي الإيرادات' : 'Revenue', fC: `${ISNAME}!${isCell.total_rev.cur}`, vC: INC.revenue, fP: `${ISNAME}!${isCell.total_rev.prev}`, vP: INC.revenuePrev },
    { lbl: isAr ? 'تكلفة النشاط' : 'COGS', fC: `${ISNAME}!${isCell.purchases.cur}`, vC: INC.purchases, fP: `${ISNAME}!${isCell.purchases.prev}`, vP: INC.prev.purchases },
    { lbl: isAr ? 'مصاريف التشغيل' : 'Operating', fC: `${ISNAME}!${isCell.op_exp.cur}`, vC: INC.opExpenses, fP: `${ISNAME}!${isCell.op_exp.prev}`, vP: INC.prev.opExpenses },
    { lbl: isAr ? 'مصاريف إدارية' : 'Admin', fC: `${ISNAME}!${isCell.admin_exp.cur}`, vC: INC.adminExpenses, fP: `${ISNAME}!${isCell.admin_exp.prev}`, vP: INC.prev.adminExpenses },
    { lbl: isAr ? 'صافي الربح' : 'Net Profit', fC: `${ISNAME}!${isCell.net_profit.cur}`, vC: INC.netProfit, fP: `${ISNAME}!${isCell.net_profit.prev}`, vP: INC.prevNetProfit },
  ];
  isChartRows.forEach((it, idx) => {
    const rr = 49 + idx;
    wsExec.getCell(rr, 8).value = it.lbl;
    wsExec.getCell(rr, 9).value = withResult({ formula: it.fC }, it.vC);
    wsExec.getCell(rr, 10).value = withResult({ formula: it.fP }, it.vP);
    wsExec.getCell(rr, 9).numFmt = moneyFmt;
    wsExec.getCell(rr, 10).numFmt = moneyFmt;
  });
  const isMaxRow = 48 + isChartRows.length;

  wsExec.getCell('L48').value = isAr ? 'المؤشر' : 'Ratio';
  wsExec.getCell('M48').value = isAr ? 'الشركة' : 'Actual';
  wsExec.getCell('N48').value = isAr ? 'المعيار' : 'Benchmark';
  const validRatios = (state.ratios || []).filter(r => r.actual !== null && Number.isFinite(r.actual) && r.benchmark > 0).slice(0, 6);
  validRatios.forEach((rt, idx) => {
    const rr = 49 + idx;
    const normAct = Math.min(2.5, Math.max(0, rt.actual / rt.benchmark));
    wsExec.getCell(rr, 12).value = isAr ? rt.ar : rt.en;
    wsExec.getCell(rr, 13).value = Number(normAct.toFixed(3));
    wsExec.getCell(rr, 14).value = 1.0;
    wsExec.getCell(rr, 13).numFmt = '0%';
    wsExec.getCell(rr, 14).numFmt = '0%';
  });
  const ratMaxRow = 48 + Math.max(1, validRatios.length);

  for (const [c1, c2] of [[2, 3], [5, 6], [8, 10], [12, 14]]) {
    styleTableHeader(wsExec, 48, c1, c2);
    const maxR = c1 === 2 ? assetMaxRow : c1 === 5 ? leMaxRow : c1 === 8 ? isMaxRow : ratMaxRow;
    for (let rr = 49; rr <= maxR; rr++) {
      styleDataRow(wsExec, rr, c1, c2, (rr - 49) % 2 === 1, 22);
      wsExec.getCell(rr, c1).alignment = alignRight();
    }
  }

  const chartMeta = {
    isAr,
    chartMode: state.chartType || 'bar',
    execSheetIndex: wb.worksheets.findIndex(w => w.name === N.exec) + 1,
    pcSheetIndex: wb.worksheets.findIndex(w => w.name === N.pc) + 1,
    icSheetIndex: wb.worksheets.findIndex(w => w.name === N.ic) + 1,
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

  return { wb, structure: { totalsRow, bsCell, isCell, benchRow, tbBalanced, yoyRow }, chartMeta };
}

// ============================================================================
// OOXML NATIVE CHART INJECTOR (Borderless Clean v8 Charts + RTL Guard)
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
  <c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="E2E8F0"/></a:solidFill></a:ln></c:spPr>
  <c:chart>
    <c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1150" b="1"><a:solidFill><a:srgbClr val="1E3A8A"/></a:solidFill></a:defRPr></a:pPr><a:r><a:rPr lang="ar-SA" sz="1150" b="1"/><a:t>${xmlEsc(title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>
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

  // Horizontal bars put categories on the vertical axis and values on the bottom axis.
  const catAxPos = dir === 'bar' ? 'l' : 'b';
  const valAxPos = dir === 'bar' ? 'b' : 'l';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:style val="10"/>
  <c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="E2E8F0"/></a:solidFill></a:ln></c:spPr>
  <c:chart>
    <c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1150" b="1"><a:solidFill><a:srgbClr val="1E3A8A"/></a:solidFill></a:defRPr></a:pPr><a:r><a:rPr lang="ar-SA" sz="1150" b="1"/><a:t>${xmlEsc(title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>
    <c:plotArea>
      <c:layout/>
      ${plotTag}
      <c:catAx><c:axId val="10"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${catAxPos}"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:lblOffset val="100"/><c:crossAx val="100"/><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="900"><a:solidFill><a:srgbClr val="1E293B"/></a:solidFill></a:defRPr></a:pPr></a:p></c:txPr></c:catAx>
      <c:valAx><c:axId val="100"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${valAxPos}"/><c:majorGridlines/><c:crossAx val="10"/></c:valAx>
    </c:plotArea>
    <c:legend><c:legendPos val="r"/><c:overlay val="0"/></c:legend>
    <c:plotVisOnly val="1"/>
  </c:chart>
</c:chartSpace>`;
}

function buildDrawingXml(anchors) {
  const items = anchors.map((a, i) => `
  <xdr:oneCellAnchor>
    <xdr:from><xdr:col>${a.col}</xdr:col><xdr:colOff>${a.colOff ?? 0}</xdr:colOff><xdr:row>${a.row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>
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
  const { isAr, chartMode, execSheetIndex, pcSheetIndex, icSheetIndex, execSheetName, pcSheetName, icSheetName, assetMaxRow, leMaxRow, isMaxRow, ratMaxRow, pcEndRow, icEndRow } = meta;

  const EX = `'${execSheetName}'`;
  const PC = `'${pcSheetName}'`;
  const IC = `'${icSheetName}'`;
  const palette = ['1E3A8A', 'D95D39', '1E293B', '15803D', '3B82F6', '94A3B8'];

  const charts = [
    buildDoughnutChartXml(isAr ? 'توزيع هيكل الأصول' : 'Asset Structure', `${EX}!$C$48`, `${EX}!$B$49:$B$${assetMaxRow}`, `${EX}!$C$49:$C$${assetMaxRow}`, palette),
    buildDoughnutChartXml(isAr ? 'توزيع هيكل الالتزامات وحقوق الملكية' : 'Liabilities & Equity Structure', `${EX}!$F$48`, `${EX}!$E$49:$E$${leMaxRow}`, `${EX}!$F$49:$F$${leMaxRow}`, palette),
    buildSeriesChartXml(chartMode, isAr ? 'مقارنة الإيرادات والمصاريف والأرباح' : 'Revenue & Expenses Comparison', `${EX}!$H$49:$H$${isMaxRow}`, [
      { titleRef: `${EX}!$I$48`, valRange: `${EX}!$I$49:$I$${isMaxRow}`, color: '1E3A8A' },
      { titleRef: `${EX}!$J$48`, valRange: `${EX}!$J$49:$J$${isMaxRow}`, color: '94A3B8' },
    ]),
    buildSeriesChartXml(chartMode === 'donut' ? 'hbar' : chartMode, isAr ? 'مؤشرات الأداء والرافعة مقابل معيار البنك' : 'Ratios vs Bank Benchmark', `${EX}!$L$49:$L$${ratMaxRow}`, [
      { titleRef: `${EX}!$M$48`, valRange: `${EX}!$M$49:$M$${ratMaxRow}`, color: '1E3A8A' },
      { titleRef: `${EX}!$N$48`, valRange: `${EX}!$N$49:$N$${ratMaxRow}`, color: 'D95D39' },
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

  const attachDrawingToSheet = async (sheetIdx, drawingIdx, anchors, chartIndices) => {
    if (sheetIdx < 1) return;
    const sheetPath = `xl/worksheets/sheet${sheetIdx}.xml`;
    const relsPath = `xl/worksheets/_rels/sheet${sheetIdx}.xml.rels`;
    zip.file(`xl/drawings/drawing${drawingIdx}.xml`, buildDrawingXml(anchors));
    zip.file(`xl/drawings/_rels/drawing${drawingIdx}.xml.rels`, buildDrawingRelsXml(chartIndices));

    const sheetXml = zip.file(sheetPath);
    if (!sheetXml) return;
    let sXml = await sheetXml.async('string');
    if (isAr && sXml.includes('<sheetView ') && !sXml.includes('rightToLeft="1"')) {
      sXml = sXml.replace('<sheetView ', '<sheetView rightToLeft="1" ');
    }
    let rXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`;
    if (zip.file(relsPath)) rXml = await zip.file(relsPath).async('string');
    const rId = `rIdDraw${drawingIdx}`;
    if (!rXml.includes(rId)) {
      rXml = rXml.replace('</Relationships>', `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${drawingIdx}.xml"/></Relationships>`);
      zip.file(relsPath, rXml);
    }
    if (!sXml.includes(`r:id="${rId}"`)) {
      if (sXml.includes('<extLst>')) {
        sXml = sXml.replace('<extLst>', `<drawing r:id="${rId}"/><extLst>`);
      } else {
        sXml = sXml.replace('</worksheet>', `<drawing r:id="${rId}"/></worksheet>`);
      }
      zip.file(sheetPath, sXml);
    }
  };

  await attachDrawingToSheet(execSheetIndex, 1, [
    { col: 1, colOff: 0, row: 17, cx: 6650000, cy: 2300000 },
    { col: 7, colOff: 0, row: 17, cx: 6650000, cy: 2300000 },
    { col: 1, colOff: 0, row: 32, cx: 6650000, cy: 2400000 },
    { col: 7, colOff: 0, row: 32, cx: 6650000, cy: 2400000 },
  ], [1, 2, 3, 4]);

  await attachDrawingToSheet(pcSheetIndex, 2, [
    { col: 1, row: pcEndRow + 2, cx: 10200000, cy: 3100000 },
  ], [5]);

  await attachDrawingToSheet(icSheetIndex, 3, [
    { col: 1, colOff: 0, row: icEndRow + 2, cx: 5200000, cy: 3000000 },
    { col: 5, colOff: 0, row: icEndRow + 2, cx: 5800000, cy: 3000000 },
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

async function downloadExcel(state, lang) {
  const ExcelJS = window.ExcelJS;
  const effectiveLang = lang === 'en' ? 'en' : 'ar';
  const result = buildWorkbook({ ...state, lang: effectiveLang }, ExcelJS);
  const audit = auditWorkbook(result);
  if (!audit.ok) {
    throw new Error('Workbook failed formula audit: ' + audit.problems.slice(0, 3).join('; '));
  }
  const rawBuf = new Uint8Array(await result.wb.xlsx.writeBuffer());
  const finalBuf = await injectChartsIntoBuffer(rawBuf, result.wb, result.chartMeta);
  const blob = new Blob([finalBuf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const dateStamp = (state.period || new Date().toISOString().slice(0, 10)).replace(/[\/:*?"<>|⇄\s]+/g, '-').replace(/-+/g, '-');
  a.download = effectiveLang === 'en'
    ? `Approved-Financial-Report-${dateStamp}.xlsx`
    : `التقرير-المالي-المعتمد-${dateStamp}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { buildWorkbook, downloadExcel, auditWorkbook, ref, injectChartsIntoBuffer };
}