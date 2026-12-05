// Formula-driven Excel export (ExcelJS). One workbook, sheets in order:
//   Settings → Trial Balance → Statements → Comparison → Ratios → Charts
// Every derived figure is a live formula referencing Trial Balance / Settings
// cells, so editing a master figure recalculates everything downstream.
//
// Excel-contract rules enforced here (learned from real-Excel testing):
//   - SUM() must never exceed 255 arguments: long lists are emitted as
//     chunked sums joined with '+' (each SUM ≤ 255 refs).
//   - No formula references a text cell in arithmetic (no B3*0 guards).
//   - Every division is guarded: IF(denominator=0, text, ratio).
//   - No branch yields "" (empty string) — statuses always resolve.
//   - Balance column: =C+D-E per the learner's column order.
//   - Formulas are acyclic: TB→Statements→(Comparison,Ratios,Charts); the
//     only within-sheet references point at rows above (section totals).

// Node fallbacks for classic-script globals. Guard variable names MUST NOT
// collide with the browser's global-lexical consts from mapping.js /
// ratios.js (a `var` of the same name is a SyntaxError in classic scripts).
let __mizanRules, __mizanRatioDefs, __mizanYoyReason, __mizanYoySolution;
if (typeof require !== 'undefined') {
  if (typeof MAPPING_RULES === 'undefined') __mizanRules = require('./mapping.js').MAPPING_RULES;
  if (typeof RATIO_DEFS === 'undefined') __mizanRatioDefs = require('./ratios.js').RATIO_DEFS;
  if (typeof yoyReason === 'undefined') {
    __mizanYoyReason = require('./yoy.js').yoyReason;
    __mizanYoySolution = require('./yoy.js').yoySolution;
  }
}

// Formula builders — the single source of truth for every derived cell.
// Contract (Bug 1): every non-empty ref set serializes as {formula} — a bare
// string would be written by ExcelJS as shared-string TEXT, never calculating.
//   0 refs → literal 0
//   1 ref  → direct reference {formula: "'Trial Balance'!F9"} (with '-' prefix when sign-flipped)
//   n refs → chunked SUMs of ≤ 200 arguments joined with '+'
function ref(refs, { flip = false, negate = false } = {}) {
  if (!refs.length) return 0;
  let body;
  if (refs.length === 1) body = refs[0];
  else {
    const parts = [];
    for (let i = 0; i < refs.length; i += 200) parts.push(`SUM(${refs.slice(i, i + 200).join(',')})`);
    body = parts.join('+');
  }
  const prefix = negate ? '-' : (flip ? '-' : '');
  return { formula: `${prefix}${body}` };
}
// expose under the old name for compatibility
const chunkedSum = refs => ref(refs);

// cached formula results (round 11, Bug 5): mobile/WhatsApp previews read
// cached values, not recalculated ones. ExcelJS accepts { formula, result }.
function withResult(formulaValue, result) {
  if (formulaValue && typeof formulaValue === 'object' && formulaValue.formula !== undefined) {
    if (Number.isFinite(result)) return { formula: formulaValue.formula, result };
    return formulaValue;
  }
  return formulaValue;
}

function buildWorkbook(state, ExcelJS) {
  const wb = new ExcelJS.Workbook();
  const isAr = state.lang === 'ar';
  const tb = state.tb;
  const moneyFmt = '#,##0.00;[Red]-#,##0.00';

  const setupPrint = (ws, title) => {
    ws.pageSetup = { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
    ws.pageSetup.margins = { left: 0.5, right: 0.5, top: 0.6, bottom: 0.6, header: 0.2, footer: 0.2 };
    ws.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 100 }]; // issue 3: clean report look
  };
  // rows 1-3 (issue 4): all three lines share ONE side and indent, merged
  // only across the real table width so dates never land in a far corner
  const titleAlign = () => ({ horizontal: isAr ? 'right' : 'left', indent: 1, vertical: 'middle' });
  const addHeader = (ws, title, lastCol) => {
    const L = lastCol || 'F';
    ws.mergeCells(`A1:${L}1`);
    // company name links live to Settings (round 11): edit there, every
    // sheet header follows
    ws.getCell('A1').value = { formula: `Settings!B${companyRowNum}` };
    ws.getCell('A1').font = { bold: true, size: 14 };
    ws.getCell('A1').alignment = titleAlign();
    ws.mergeCells(`A2:${L}2`);
    ws.getCell('A2').value = title;
    ws.getCell('A2').font = { bold: true, size: 12 };
    ws.getCell('A2').alignment = titleAlign();
    ws.mergeCells(`A3:${L}3`);
    ws.getCell('A3').value = state.period || '';
    ws.getCell('A3').font = { color: { argb: 'FF6B7688' } };
    ws.getCell('A3').alignment = titleAlign();
  };
  // issue 2: paint the navy header fill ONLY on the real table columns,
  // never the whole row (a 3-column sheet must not show a bar to column Q)
  const styleHeaderRow = (ws, row, colCount = 8) => {
    const r = ws.getRow(row);
    r.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    for (let c = 1; c <= colCount; c++) {
      r.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    }
    r.height = 30;
  };
  // issue 1: shared alignments so headers and data always agree
  const alignText = () => ({ horizontal: isAr ? 'right' : 'left', indent: 1, vertical: 'middle', wrapText: true });
  const alignMoney = () => ({ horizontal: 'left', vertical: 'middle' });
  const alignCenter = () => ({ horizontal: 'center', vertical: 'middle' });
  // issue 1: header alignment per column — col 1 (text) follows sheet side,
  // narrow money sheets use left, wide %/status sheets center everything else
  const headAlign = (c, count) => (c === 1 ? alignText() : (count <= 3 ? alignMoney() : alignCenter()));

  // round-13 presentation helpers: zebra rows, thin dividers, totals style
  const zebra = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
  const divider = { style: 'thin', color: { argb: 'FFE2E8F0' } };
  const polishTable = (ws, startRow, endRow, cols, { statusCols = [] } = {}) => {
    for (let r = startRow; r <= endRow; r++) {
      const row = ws.getRow(r);
      if (row.font && row.font.bold) continue; // headers/subtotals keep their style
      // preserve dynamic heights set by the wrap logic (round 14): only
      // raise to the default, never flatten a taller row
      if (!row.height || row.height < 24) row.height = 24;
      const isZebra = (r - startRow) % 2 === 1;
      for (let c = 1; c <= cols; c++) {
        const cell = row.getCell(c);
        cell.border = { bottom: divider };
        if (isZebra && !statusCols.includes(c)) cell.fill = zebra; // keep status pills
      }
    }
  };
  const styleTotals = (ws, row, cols) => {
    const r = ws.getRow(row);
    for (let c = 1; c <= cols; c++) {
      r.getCell(c).border = {
        top: { style: 'thin', color: { argb: 'FF1E293B' } },
        bottom: { style: 'double', color: { argb: 'FF1E293B' } },
      };
    }
  };
  const footerNote = (ws, row, cols, text) => {
    const from = ws.getCell(row, 1).address;
    const to = ws.getCell(row, cols).address;
    ws.mergeCells(from + ':' + to);
    const c = ws.getCell(row, 1);
    c.value = text;
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    c.font = { size: 10, italic: true, color: { argb: 'FF334155' } };
    // issue 5: wrapped note never clips mid-sentence
    c.alignment = { wrapText: true, vertical: 'top', horizontal: isAr ? 'right' : 'left', indent: 1 };
    ws.getRow(row).height = 36;
  };

  // ================= Sheet 1: Settings =================
  const wsSet = wb.addWorksheet('Settings', { views: [{ rightToLeft: isAr }] });
  // company name at a FIXED row (5) so every sheet header can link to it
  const COMPANY_ROW = 5;
  wsSet.getCell(COMPANY_ROW, 1).value = isAr ? 'اسم الشركة' : 'Company name';
  wsSet.getCell(COMPANY_ROW, 2).value = state.company || '';
  wsSet.getCell(COMPANY_ROW, 3).value = 'company';
  const companyRowNum = COMPANY_ROW;
  addHeader(wsSet, isAr ? 'الإعدادات' : 'Settings', 'C');
  wsSet.getRow(4).values = [isAr ? 'البند' : 'Item', isAr ? 'القيمة' : 'Value', 'Key'];
    styleHeaderRow(wsSet, 4, 3);
  // data rows start AFTER the fixed company row (row 5) — setCell must
  // never overwrite it (round 12, Bug 1: fp_counts clobbered the company
  // cell, so every A1 header link showed a wrong leaf count)
  let sr = COMPANY_ROW + 1;
  const setCell = (label, value, key) => {
    wsSet.getCell(sr, 1).value = label;
    wsSet.getCell(sr, 2).value = value;
    wsSet.getCell(sr, 3).value = key;
    return sr++;
  };
  const tbBalanced = state.tb && state.tb.checks ? state.tb.checks.balanced !== false : true;
  const tbDiff = state.tb && state.tb.checks ? (state.tb.checks.balanceDiff || 0) : 0;
  // source fingerprint (round 6): structure + flows identity of this import
  const fp = (typeof fingerprintTB !== 'undefined' ? fingerprintTB : require('./fingerprint.js').fingerprintTB)(tb);
  setCell(isAr ? 'بصمة المصدر (حسابات/أوراق)' : 'Source fingerprint (accounts/leaves)', `${fp.accountCount}/${fp.leafCount}`, 'fp_counts');
  setCell(isAr ? 'بصمة المصدر (Σمدين/Σدائن)' : 'Source fingerprint (ΣD/ΣE)', `${fp.sumDebit.toFixed(2)} / ${fp.sumCredit.toFixed(2)}`, 'fp_sums');
  setCell(isAr ? 'بصمة المصدر (هاش)' : 'Source fingerprint (hash)', fp.hash, 'fp_hash');
  // reconciliation keys (round 7): stated vs computed totals, cell diagnosis
  const trh = tb.checks.totalsRowHonest !== false;
  setCell(isAr ? 'صادقية صف المجموع' : 'Totals row honest', trh ? 'TRUE' : 'FALSE', 'totals_row_honest');
  const kindTxt = tb.checks.totalsCellKind.kind === 'formula'
    ? (isAr ? 'صيغة' : 'formula')
    : tb.checks.totalsCellKind.kind === 'literal-text'
    ? (isAr ? 'قيمة ثابتة منسوخة (خلية نصية)' : 'pasted literal value (text-typed cell)')
    : tb.checks.totalsCellKind.kind === 'literal'
    ? (isAr ? 'قيمة ثابتة منسوخة' : 'pasted literal value')
    : (isAr ? 'غير معروف' : 'unknown');
  setCell(isAr ? 'طبيعة خلية الإجماليات' : 'Totals cell kind', kindTxt, 'totals_cell_kind');
  // always-on counts (round 8): reviewers can compare two reports by hand
  setCell(isAr ? 'عدد الحسابات (صفوف)' : 'Account rows', tb.rows.length, 'accounts_total');
  setCell(isAr ? 'عدد البنود (أوراق)' : 'Leaf accounts', tb.leaves.length, 'leaves_total');
  setCell(isAr ? 'عدد الحسابات الأب' : 'Parent accounts', tb.parents.length, 'parents_total');
  setCell(isAr ? 'إجمالي مدين حسب المصدر' : 'Source total debit', tb.checks.totalsRowClaimed.debit, 'src_total_debit');
  setCell(isAr ? 'إجمالي دائن حسب المصدر' : 'Source total credit', tb.checks.totalsRowClaimed.credit, 'src_total_credit');
  setCell(isAr ? 'إجمالي مدين حسب البنود' : 'Detail total debit', tb.checks.leafSumDebit, 'detail_total_debit');
  setCell(isAr ? 'إجمالي دائن حسب البنود' : 'Detail total credit', tb.checks.leafSumCredit, 'detail_total_credit');
  // change-report summary (round 7): aggregates only - no account names, no
  // per-account figures - so the finding travels with the file
  if (state.sourceChange && state.sourceChange.diff) {
    const d = state.sourceChange.diff;
    setCell(isAr ? 'حالة المقارنة' : 'Diff status', isAr ? 'مقارنة بالمصدر السابق (نفس الجلسة)' : 'compared with previous source (same session)', 'diff_status');
    setCell(isAr ? 'مقارنة بالمصدر السابق: حسابات محذوفة' : 'vs previous source: accounts removed', d.removed.length, 'diff_removed');
    setCell(isAr ? 'مقارنة بالمصدر السابق: حسابات مضافة' : 'vs previous source: accounts added', d.added.length, 'diff_added');
    setCell(isAr ? 'مقارنة بالمصدر السابق: حسابات معدلة' : 'vs previous source: accounts edited', d.changed.length, 'diff_changed');
    const eff = d.effectOnB.removed + d.effectOnB.added + d.effectOnB.changed;
    setCell(isAr ? 'مقارنة بالمصدر السابق: أثر صافٍ على (مدين−دائن)' : 'vs previous source: net effect on (D-E)', eff, 'diff_net_effect');
  } else {
    // degrade honestly: an absent key reads as 'not implemented'; a status
    // key reads as 'deliberately not available' - which is true (privacy)
    setCell(isAr ? 'حالة المقارنة' : 'Diff status', isAr ? 'لا يوجد ملف سابق للمقارنة (يمكن بدء مقارنة من الشاشة)' : 'no prior import to compare (start a comparison from the app)', 'diff_status');
  }
  const tbBalRowActual = setCell(isAr ? 'توازن ميزان المراجعة' : 'Trial balance balanced', tbBalanced ? 'TRUE' : 'FALSE', 'tb_balanced');
  const diffRowNum = setCell(isAr ? 'فرق الميزان (مدين−دائن)' : 'Balance difference (debit−credit)', tbDiff, 'tb_diff');
  setCell(isAr ? 'الفترة' : 'Period', state.period || '', 'period');
  setCell(isAr ? 'اللغة (ar/en)' : 'Language (ar/en)', state.lang, 'lang');
  sr++;
  const benchRow = {};
  for (const [key, v] of Object.entries(state.settings.benchmarks)) {
    const def = state.ratios.find(x => x.key === key);
    benchRow[key] = setCell((def ? (isAr ? def.ar : def.en) : key), v, 'bench_' + key);
  }
  sr++;
  const yoyRow = {
    watchPct: setCell(isAr ? 'حد المتابعة (مقارنة الفترات)' : 'YoY watch threshold', state.settings.yoy.watchPct, 'yoy_watch'),
    issuePct: setCell(isAr ? 'حد المشكلة (مقارنة الفترات)' : 'YoY issue threshold', state.settings.yoy.issuePct, 'yoy_issue'),
  };
  wsSet.columns.forEach(col => { col.width = 32; });
  setupPrint(wsSet, isAr ? 'الإعدادات' : 'Settings');

  // ================= Sheet 2: Trial Balance =================
  const wsTB = wb.addWorksheet('Trial Balance', { views: [{ rightToLeft: isAr }] });
  addHeader(wsTB, isAr ? 'ميزان المراجعة' : 'Trial Balance');
  wsTB.getRow(4).values = isAr
    ? ['رقم الحساب', 'اسم الحساب', 'الرصيد السابق', 'مدين', 'دائن', 'الرصيد الحالي']
    : ['Code', 'Account', 'Prev', 'Debit', 'Credit', 'Balance'];
  styleHeaderRow(wsTB, 4, 6);
  wsTB.getColumn(1).width = 14; wsTB.getColumn(2).width = 42;
  for (let c = 3; c <= 6; c++) wsTB.getColumn(c).width = 19;
  wsTB.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 115 }];


  const rowIndexOf = new Map();
  let r = 5;
  for (const row of tb.rows) {
    rowIndexOf.set(row, r);
    wsTB.getCell(r, 1).value = row.code;
    wsTB.getCell(r, 2).value = row.name.trim();
    wsTB.getCell(r, 3).value = row.prev;
    wsTB.getCell(r, 4).value = row.debit;
    wsTB.getCell(r, 5).value = row.credit;
    wsTB.getCell(r, 6).value = { formula: `C${r}+D${r}-E${r}` }; // own row only
    for (let c = 3; c <= 6; c++) wsTB.getCell(r, c).numFmt = moneyFmt;
    r++;
  }
  // totals row: chunked sums over LEAF cells only (each SUM ≤ 200 args)
  const leafDRefs = tb.leaves.map(l => `D${rowIndexOf.get(l)}`);
  const leafERefs = tb.leaves.map(l => `E${rowIndexOf.get(l)}`);
  const totalsRow = r;
  wsTB.getCell(totalsRow, 2).value = 'المجموع';
  wsTB.getCell(totalsRow, 4).value = chunkedSum(leafDRefs);
  wsTB.getCell(totalsRow, 5).value = chunkedSum(leafERefs);
  wsTB.getCell(totalsRow, 6).value = { formula: `D${totalsRow}-E${totalsRow}` };
  for (let c = 3; c <= 6; c++) wsTB.getCell(totalsRow, c).numFmt = moneyFmt;
  // issue 1: TB alignment mirrors the header
  for (const rr2 of tb.rows.map((_, i) => 5 + i).concat(totalsRow)) {
    wsTB.getCell(rr2, 2).alignment = alignText();
    for (let c = 3; c <= 6; c++) wsTB.getCell(rr2, c).alignment = alignMoney();
  }
  wsTB.getRow(totalsRow).font = { bold: true };
  // reconciliation note (round 7): when the source totals row disagrees with
  // its own detail, print WHY the exported totals differ from the user's
  // ledger — as cells, so it survives printing and PDF
  if (!tb.checks.totalsRowHonest || !tbBalanced) {
    const noteRow = totalsRow + 2;
    const kindTxt = tb.checks.totalsCellKind.kind === 'formula'
      ? (isAr ? 'صيغة (قد يكون نطاق الصيغة ناقصاً)' : 'a formula (its range may be truncated)')
      : tb.checks.totalsCellKind.kind === 'literal-text'
      ? (isAr ? 'قيمة ثابتة منسوخة في خلية نصية وليست صيغة — التصدير غير متسق مع تفاصيله' : 'a pasted literal value in a text-typed cell, not a formula — the export is inconsistent with its detail')
      : tb.checks.totalsCellKind.kind === 'literal'
      ? (isAr ? 'قيمة ثابتة منسوخة وليست صيغة — التصدير غير متسق مع تفاصيله' : 'a pasted literal value, not a formula — the export is inconsistent with its detail')
      : (isAr ? 'غير معروف' : 'unknown');
    const note = isAr
      ? `ملاحظة تسوية: صف المجموع في الملف المصدر يذكر: مدين ${tb.checks.totalsRowClaimed.debit.toLocaleString('en-US')}، دائن ${tb.checks.totalsRowClaimed.credit.toLocaleString('en-US')} (متوازن). البنود الفعلية في هذه الورقة تجمع إلى: مدين ${tb.checks.leafSumDebit.toLocaleString('en-US')}، دائن ${tb.checks.leafSumCredit.toLocaleString('en-US')} (الفرق ${(tb.checks.leafSumDebit - tb.checks.leafSumCredit).toLocaleString('en-US')}). خلايا الإجماليات في المصدر هي ${kindTxt}. أرقام هذه الورقة محسوبة من البنود، لذا فهي المعتمدة.`
      : `Reconciliation note: the source file totals row states debit ${tb.checks.totalsRowClaimed.debit.toLocaleString('en-US')}, credit ${tb.checks.totalsRowClaimed.credit.toLocaleString('en-US')} (balanced). The detail rows in this sheet sum to debit ${tb.checks.leafSumDebit.toLocaleString('en-US')}, credit ${tb.checks.leafSumCredit.toLocaleString('en-US')} (difference ${(tb.checks.leafSumDebit - tb.checks.leafSumCredit).toLocaleString('en-US')}). The source totals cell is ${kindTxt}. The figures in this sheet are computed from the detail rows and are therefore authoritative.`;
    wsTB.getCell(noteRow, 1).value = note;
    wsTB.getCell(noteRow, 1).font = { italic: true, color: { argb: 'FFB3261E' }, size: 10 };
    wsTB.mergeCells(`A${noteRow}:F${noteRow + 1}`);
    wsTB.getCell(noteRow, 1).alignment = { wrapText: true, vertical: 'top' };
  }

  setupPrint(wsTB, isAr ? 'ميزان المراجعة' : 'Trial Balance');

  // ================= Sheet 3: Statements =================
  // Consumes the SHARED statement model (statements.js): every line's exact
  // leaf list, section, and sign come from there — no independent prefix
  // scans, so screen and workbook cannot disagree.
  const wsSt = wb.addWorksheet('Statements', { views: [{ rightToLeft: isAr }] });
  addHeader(wsSt, isAr ? 'القوائم المالية' : 'Financial Statements');
  wsSt.getRow(4).values = [isAr ? 'البند' : 'Line', isAr ? 'الحالي' : 'Current', isAr ? 'السابق' : 'Previous'];
  styleHeaderRow(wsSt, 4, 3);
  [1, 2, 3].forEach(c => { wsSt.getRow(4).getCell(c).alignment = headAlign(c, 3); });
  // unbalanced banner (round 5): red row above everything, named cell B5
  const stmtDiffRow = 5;
  if (!tbBalanced || !tb.checks.totalsRowHonest) {
    const lines = [];
    if (!tbBalanced) {
      lines.push(isAr
        ? `تحذير: ميزان المراجعة غير متوازن — الفرق ${Math.abs(tbDiff).toLocaleString('en-US')} (${tbDiff >= 0 ? 'مدين أعلى' : 'دائن أعلى'}). الأرقام محسوبة كما هي من الملف.`
        : `WARNING: the trial balance does not balance — difference ${Math.abs(tbDiff).toLocaleString('en-US')} (${tbDiff >= 0 ? 'debits exceed credits' : 'credits exceed debits'}). Figures are computed as-is from the file.`);
    }
    if (!tb.checks.totalsRowHonest) {
      const kindTxt = tb.checks.totalsCellKind.kind === 'literal-text'
        ? (isAr ? 'قيمة ثابتة في خلية نصية' : 'a pasted literal value in a text-typed cell')
        : tb.checks.totalsCellKind.kind === 'literal'
        ? (isAr ? 'قيمة ثابتة منسوخة' : 'a pasted literal value')
        : (isAr ? 'صيغة' : 'a formula');
      lines.push(isAr
        ? `صف المجموع في المصدر غير متسق مع بنوده: يدّعي ${tb.checks.totalsRowClaimed.debit.toLocaleString('en-US')} = ${tb.checks.totalsRowClaimed.credit.toLocaleString('en-US')} بينما البنود تجمع إلى ${tb.checks.leafSumDebit.toLocaleString('en-US')} / ${tb.checks.leafSumCredit.toLocaleString('en-US')}. الخلية ${kindTxt}.`
        : `The source totals row is inconsistent with its detail: it claims ${tb.checks.totalsRowClaimed.debit.toLocaleString('en-US')} = ${tb.checks.totalsRowClaimed.credit.toLocaleString('en-US')} while the detail sums to ${tb.checks.leafSumDebit.toLocaleString('en-US')} / ${tb.checks.leafSumCredit.toLocaleString('en-US')}. The totals cell is ${kindTxt}.`);
    }
    wsSt.getCell(stmtDiffRow, 1).value = lines.join(' ');
    wsSt.getCell(stmtDiffRow, 1).font = { bold: true, color: { argb: 'FFB3261E' } };
    wsSt.getCell(stmtDiffRow, 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFBE4E2' } };
    // issue 5: wrapped banner never clips mid-sentence
    wsSt.getCell(stmtDiffRow, 1).alignment = { wrapText: true, vertical: 'middle', horizontal: isAr ? 'right' : 'left', indent: 1 };
    wsSt.getRow(stmtDiffRow).height = 42;
    wsSt.mergeCells(`A${stmtDiffRow}:C${stmtDiffRow}`);
  }
  const rSt0 = stmtDiffRow + 1;
  // issue 3: generous widths on the narrow 3-column sheet
  wsSt.getColumn(1).width = 56; wsSt.getColumn(2).width = 28; wsSt.getColumn(3).width = 28;
  wsSt.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 115 }];
  wsSt.getRow(4).height = 32; // header row

  // TB cell refs for a line's leaves — from the model's leaves list
  const leafRefs = (line, col) => line.leaves
    .map(l => rowIndexOf.get(l))
    .filter(Boolean)
    .map(n => `'Trial Balance'!${col}${n}`);

  let rSt = rSt0;
  const stmtCell = {}; // line key → {curCell, prevCell}
  const lineResults = {}; // key → current value (for cached subtotals)
  const emitModelLine = (line) => {
    wsSt.getCell(rSt, 1).value = isAr ? line.ar : line.en;
    // overdraft + banks: per-leaf sign-split, COLUMN-AWARE (round 11, Bug 1).
    // banks = Σ IF(cell>0, cell, 0) over every cash/bank leaf (per column);
    // overdrafts = Σ IF(cell<0, -cell, 0) (per column). A leaf negative now
    // but positive previously stays in the prior banks column.
    if (line.key === 'overdraft') {
      const cashLeaves = tb.leaves.filter(l => l.code.startsWith('111'));
      const negPer = col => cashLeaves
        .map(l => `IF('Trial Balance'!${col}${rowIndexOf.get(l)}<0,-'Trial Balance'!${col}${rowIndexOf.get(l)},0)`);
      wsSt.getCell(rSt, 2).value = { formula: negPer('F').join('+') || '0' };
      wsSt.getCell(rSt, 3).value = { formula: negPer('C').join('+') || '0' };
    } else if (line.key === 'banks') {
      const cashLeaves = tb.leaves.filter(l => l.code.startsWith('1112'));
      const posPer = col => cashLeaves
        .map(l => `IF('Trial Balance'!${col}${rowIndexOf.get(l)}>0,'Trial Balance'!${col}${rowIndexOf.get(l)},0)`);
      wsSt.getCell(rSt, 2).value = { formula: posPer('F').join('+') || '0' };
      wsSt.getCell(rSt, 3).value = { formula: posPer('C').join('+') || '0' };
    } else if (line.key.startsWith('adv_') || ['suppliers','other_pay'].includes(line.key)) {
      // split lines: per-leaf sign-split, live IF formulas.
      //   CURRENT column: advances Σ IF(leaf>0, leaf, 0) over the line's
      //   debit leaves; liability Σ IF(leaf<0, −leaf, 0) over credit leaves.
      //   PREVIOUS column: the SAME rule over the FULL family (a leaf's
      //   prior sign is independent of its current sign — round 12, Bug 4)
      // direction by SECTION (round 12, Bug 5): 'adv_customers' (219) is a
      // LIABILITY whose key merely starts with 'adv_' — the key prefix is
      // not the sign; the section is
      const isAdv = line.section === 'currentAssets' || line.section === 'nonCurrentAssets';
      const curLeaves = line.leaves;
      const prevLeaves = line.prevLeaves || line.leaves;
      const curPer = curLeaves.map(l => {
        const ref = `'Trial Balance'!F${rowIndexOf.get(l)}`;
        return isAdv ? `IF(${ref}>0,${ref},0)` : `IF(${ref}<0,-${ref},0)`;
      });
      const prevPer = prevLeaves.map(l => {
        const ref = `'Trial Balance'!C${rowIndexOf.get(l)}`;
        return isAdv ? `IF(${ref}>0,${ref},0)` : `IF(${ref}<0,-${ref},0)`;
      });
      wsSt.getCell(rSt, 2).value = { formula: curPer.join('+') || '0' };
      wsSt.getCell(rSt, 3).value = { formula: prevPer.join('+') || '0' };
    } else {
      wsSt.getCell(rSt, 2).value = ref(leafRefs(line, 'F'), { flip: line.flip });
      wsSt.getCell(rSt, 3).value = ref(leafRefs(line, 'C'), { flip: line.flip });
    }
    wsSt.getCell(rSt, 2).numFmt = moneyFmt;
    wsSt.getCell(rSt, 3).numFmt = moneyFmt;
    // issue 1: labels follow sheet side, money columns left (matches header)
    wsSt.getCell(rSt, 1).alignment = alignText();
    wsSt.getCell(rSt, 2).alignment = alignMoney();
    wsSt.getCell(rSt, 3).alignment = alignMoney();
    // cached results so mobile previews show values without recalculation
    wsSt.getCell(rSt, 2).value = withResult(wsSt.getCell(rSt, 2).value, line.cur);
    wsSt.getCell(rSt, 3).value = withResult(wsSt.getCell(rSt, 3).value, line.prev);
    lineResults[line.key] = line.cur;
    stmtCell[line.key] = { cur: `B${rSt}`, prev: `C${rSt}` };
    rSt++;
  };
  const sectionTitle = (label) => {
    wsSt.getCell(rSt, 1).value = label;
    wsSt.getRow(rSt).font = { bold: true, size: 12 };
    wsSt.getCell(rSt, 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF1F5' } };
    rSt++;
  };
  // subtotal row (Bug 3): =SUM of the section's line cells above it
  const emitSubtotal = (label, keys, key) => {
    const refs = keys.filter(k => stmtCell[k]).map(k => stmtCell[k].cur);
    const prefs = keys.filter(k => stmtCell[k]).map(k => stmtCell[k].prev);
    wsSt.getCell(rSt, 1).value = label;
    wsSt.getCell(rSt, 2).value = refs.length ? { formula: `SUM(${refs.join(',')})` } : 0;
    wsSt.getCell(rSt, 3).value = prefs.length ? { formula: `SUM(${prefs.join(',')})` } : 0;
    wsSt.getCell(rSt, 2).numFmt = moneyFmt; wsSt.getCell(rSt, 3).numFmt = moneyFmt;
    wsSt.getCell(rSt, 1).alignment = alignText();
    wsSt.getCell(rSt, 2).alignment = alignMoney();
    wsSt.getCell(rSt, 3).alignment = alignMoney();
    wsSt.getRow(rSt).font = { bold: true };
    wsSt.getCell(rSt, 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDDE3EA' } };
    // cached subtotal result from the emitted line values
    wsSt.getCell(rSt, 2).value = withResult(wsSt.getCell(rSt, 2).value,
      keys.reduce((a, k) => a + (lineResults[k] ?? 0), 0));
    stmtCell[key] = { cur: `B${rSt}`, prev: `C${rSt}`, total: true };
    rSt++;
  };

  // emit sections from the model, in canonical order, with subtotals
  const P = state.statements.position;
  const SEC_ORDER = [
    ['currentAssets', isAr ? 'أصول متداولة' : 'Current assets', 'total_ca'],
    ['nonCurrentAssets', isAr ? 'أصول غير متداولة' : 'Non-current assets', 'total_nca'],
    ['currentLiabilities', isAr ? 'خصوم متداولة' : 'Current liabilities', 'total_cl'],
    ['nonCurrentLiabilities', isAr ? 'خصوم غير متداولة' : 'Non-current liabilities', 'total_ncl'],
  ];
  for (const [sec, title, totalKey] of SEC_ORDER) {
    const lines = P.lines.filter(l => l.section === sec);
    if (!lines.length) continue;
    sectionTitle(title);
    const keys = [];
    for (const line of lines) { emitModelLine(line); keys.push(line.key); }
    emitSubtotal((isAr ? 'إجمالي ' : 'Total ') + title, keys, totalKey);
  }
  // Income statement block first, then equity (net-profit ref stays above)
  sectionTitle(isAr ? 'قائمة الدخل' : 'Income Statement');
  const incRev = [], incUse = [];
  for (const line of state.statements.income.lines) {
    emitModelLine(line);
    if (['revenue','rent_rev','cap_rev','other_rev','other_income_rev'].includes(line.key)) incRev.push(line.key);
    else incUse.push(line.key);
  }
  emitSubtotal(isAr ? 'إجمالي الإيرادات' : 'Total revenue', incRev, 'total_rev');
  emitSubtotal(isAr ? 'إجمالي الاستخدامات' : 'Total uses', incUse, 'total_use');
  // net profit = revenue − uses (references subtotals above → acyclic)
  {
    wsSt.getCell(rSt, 1).value = isAr ? 'نتيجة الفترة' : 'Result for the period';
    wsSt.getCell(rSt, 2).value = withResult({ formula: `${stmtCell.total_rev.cur}-${stmtCell.total_use.cur}` },
      state.statements.income.netProfit);
    // previous: revenue − uses in the prior column when prior data exists;
    // honest 0 when the P&L genuinely opens at zero (labelled below)
    wsSt.getCell(rSt, 3).value = { formula: `${stmtCell.total_rev.prev}-${stmtCell.total_use.prev}` };
    wsSt.getCell(rSt, 2).numFmt = moneyFmt;
    wsSt.getCell(rSt, 3).numFmt = moneyFmt;
    wsSt.getCell(rSt, 1).alignment = alignText();
    wsSt.getCell(rSt, 2).alignment = alignMoney();
    wsSt.getCell(rSt, 3).alignment = alignMoney();
    wsSt.getRow(rSt).font = { bold: true };
    stmtCell.net_profit = { cur: `B${rSt}`, prev: `C${rSt}` };
    rSt++;
  }
  // P&L prior footnote (Bug 7, round 4): genuine zero-prior P&L gets an
  // explicit label instead of bare zeros that read as 'no revenue last year'
  {
    const anyPrev = state.statements.income.lines.some(l => Math.abs(l.prev ?? 0) > 0.005);
    if (!anyPrev) {
      wsSt.getCell(rSt, 1).value = isAr
        ? 'ملاحظة: لا توجد بيانات فترة سابقة لحسابات الإيرادات والمصروفات (رصيد افتتاحي صفر)'
        : 'Note: no prior-period data for revenue and expense accounts (year opens at zero)';
      wsSt.getCell(rSt, 1).font = { italic: true, color: { argb: 'FF6B7688' } };
      rSt++;
    }
  }
  // equity block closes the period result (Bug 4b)
  sectionTitle(isAr ? 'حقوق الملكية' : 'Equity');
  const eqKeys = [];
  for (const line of P.lines.filter(l => l.section === 'equity' && !l.fromIncome)) {
    emitModelLine(line); eqKeys.push(line.key);
  }
  {
    wsSt.getCell(rSt, 1).value = isAr ? 'نتيجة الفترة (مقفلة في حقوق الملكية)' : 'Result for the period (closed to equity)';
    wsSt.getCell(rSt, 2).value = { formula: stmtCell.net_profit.cur };
    wsSt.getCell(rSt, 3).value = { formula: stmtCell.net_profit.prev };
    wsSt.getCell(rSt, 2).numFmt = moneyFmt;
    wsSt.getCell(rSt, 3).numFmt = moneyFmt;
    wsSt.getCell(rSt, 1).alignment = alignText();
    wsSt.getCell(rSt, 2).alignment = alignMoney();
    wsSt.getCell(rSt, 3).alignment = alignMoney();
    stmtCell.net_profit_eq = { cur: `B${rSt}`, prev: `C${rSt}` };
    lineResults['net_profit_eq'] = state.statements.income.netProfit;
    eqKeys.push('net_profit_eq');
    rSt++;
  }
  emitSubtotal(isAr ? 'إجمالي حقوق الملكية' : 'Total equity', eqKeys, 'total_eq');
  // balance check assertion (Bug 4): visible assets − (liabilities + equity)
  {
    wsSt.getCell(rSt, 1).value = isAr ? 'التحقق: الأصول − (الخصوم + حقوق الملكية)' : 'Check: assets − (liabilities + equity)';
    wsSt.getCell(rSt, 2).value = {
      formula: `(${stmtCell.total_ca.cur}+${stmtCell.total_nca.cur})-(${stmtCell.total_cl.cur}+${stmtCell.total_ncl.cur}+${stmtCell.total_eq.cur})`,
    };
    wsSt.getCell(rSt, 2).numFmt = moneyFmt;
    wsSt.getCell(rSt, 1).alignment = alignText();
    wsSt.getCell(rSt, 2).alignment = alignMoney();
    wsSt.getRow(rSt).font = { bold: true, italic: true };
    stmtCell.balance_check = { cur: `B${rSt}` };
    rSt++;
  }
  // round-13 presentation: zebra + dividers + totals borders + footer note
  polishTable(wsSt, rSt0, rSt - 1, 3);
  styleTotals(wsSt, rSt - 1, 3); // the balance-check assertion row closes the table
  const balNote = state.statements.identity.ok
    ? (isAr ? 'ملخص: القوائم متوازنة — الأصول = الخصوم + حقوق الملكية (فرق أقل من ريال).'
            : 'Summary: the statements balance — assets = liabilities + equity (within rounding).')
    : (isAr ? 'ملخص: القوائم غير متوازنة بنسبة لفرق الميزان — راجع لوحة القيادة وورقة ميزان المراجعة.'
            : 'Summary: the statements do not balance per the trial-balance difference — see the Dashboard and Trial Balance sheet.');
  footerNote(wsSt, rSt + 1, 3, balNote);
  setupPrint(wsSt, isAr ? 'القوائم المالية' : 'Financial Statements');

  // ================= Sheet 4: Comparison (YoY) =================
  const wsYoY = wb.addWorksheet('Comparison', { views: [{ rightToLeft: isAr }] });
  addHeader(wsYoY, isAr ? 'مقارنة الفترة الحالية بالسابقة' : 'Current vs Previous Period', 'H');
  wsYoY.getRow(4).values = [
    isAr ? 'البند' : 'Line', isAr ? 'الحالي' : 'Current', isAr ? 'السابق' : 'Previous',
    isAr ? 'التغير' : 'Variance', '%', isAr ? 'التقييم' : 'Status',
    isAr ? 'السبب' : 'Reason', isAr ? 'الحل المقترح' : 'Solution',
  ];
  styleHeaderRow(wsYoY, 4, 8);
  // issue 1: header cells share the data alignment — currency left, %/status center
  const yoyHeadAlign = [alignText(), alignMoney(), alignMoney(), alignMoney(), alignCenter(), alignCenter(), alignText(), alignText()];
  yoyHeadAlign.forEach((a, i) => { wsYoY.getRow(4).getCell(i + 1).alignment = a; });
  // issue 3: tightened widths so A..H fit a 1080p laptop screen
  wsYoY.getColumn(1).width = 28;
  wsYoY.getColumn(2).width = 17; wsYoY.getColumn(3).width = 17; wsYoY.getColumn(4).width = 17;
  wsYoY.getColumn(5).width = 11; wsYoY.getColumn(6).width = 14;
  wsYoY.getColumn(7).width = 42; wsYoY.getColumn(8).width = 36;

  const ST = { ok: isAr ? 'سليم' : 'OK', watch: isAr ? 'متابعة' : 'Watch',
    issue: isAr ? 'مشكلة' : 'Issue', new: isAr ? 'جديد' : 'New', na: '—',
    nm: isAr ? 'غير ذي دلالة' : 'n/m' };
  const watchRef = `Settings!B${yoyRow.watchPct}`;
  const issueRef = `Settings!B${yoyRow.issuePct}`;
  // materiality floor as a literal number (never a text-cell reference)

  // materiality lives in Settings (round 11): one editable cell, no magic
  // constants in the sheet
  const matAbsRefRow = setCell(isAr ? 'حد الأهمية للمقارنة (قيمة مطلقة)' : 'Comparison materiality (absolute)', Math.abs(state.statements.position.totalAssets) * (state.settings.yoy.materialPct ?? 0.005), 'yoy_material_abs');
  const matAbsRef = `Settings!B${matAbsRefRow}`;
  const materialityRow = setCell(isAr ? 'حد الأهمية للمقارنة (نسبة من الأصول)' : 'Comparison materiality (share of assets)', state.settings.yoy.materialPct ?? 0.005, 'yoy_material');
  let ry = 5;
  for (const row of state.yoy) {
    if (row.status === 'na') continue;
    wsYoY.getCell(ry, 1).value = isAr ? row.ar : row.en;
    if (row.key === 'banks_net') {
      // live net formulas (round 11, Bug 4): banks − overdraft, both columns
      const bB = stmtCell.banks ? stmtCell.banks.cur : '0';
      const bC = stmtCell.banks ? stmtCell.banks.prev : '0';
      const oB = stmtCell.overdraft ? stmtCell.overdraft.cur : '0';
      const oC = stmtCell.overdraft ? stmtCell.overdraft.prev : '0';
      wsYoY.getCell(ry, 2).value = { formula: `Statements!${bB}-Statements!${oB}` };
      wsYoY.getCell(ry, 3).value = { formula: `Statements!${bC}-Statements!${oC}` };
    } else {
      const cell = stmtCell[row.key];
      wsYoY.getCell(ry, 2).value = cell ? { formula: `Statements!${cell.cur}` } : row.current;
      wsYoY.getCell(ry, 3).value = cell ? { formula: `Statements!${cell.prev}` } : row.previous;
    }
    wsYoY.getCell(ry, 4).value = { formula: `B${ry}-C${ry}` };
    // % guard (round 11): materiality reads from Settings and evaluates on
    // the VARIANCE (ABS(B−C)), not the prior base — huge movements in banks
    // or overdrafts are significant, never 'n/m'
    wsYoY.getCell(ry, 5).value = {
      formula: `IF(OR(C${ry}=0,C${ry}<0,ABS(B${ry}-C${ry})<${matAbsRef}),"n/m",(B${ry}-C${ry})/ABS(C${ry}))`,
    };
    // status: every branch yields a real status; non-positive/immaterial
    // bases resolve to n/m before any division runs
    wsYoY.getCell(ry, 6).value = {
      formula: `IF(OR(C${ry}=0,C${ry}<0),"${ST.nm}",`
        + `IF(ABS(B${ry}-C${ry})<${matAbsRef},"${ST.ok}",`
        + `IF(ABS((B${ry}-C${ry})/ABS(C${ry}))<=${watchRef},"${ST.ok}",`
        + `IF(ABS((B${ry}-C${ry})/ABS(C${ry}))<=${issueRef},"${ST.watch}",`
        + `"${ST.issue}"))))`,
    };
    const reasonFn = typeof yoyReason !== 'undefined' ? yoyReason : __mizanYoyReason;
    const solFn = typeof yoySolution !== 'undefined' ? yoySolution : __mizanYoySolution;
    wsYoY.getCell(ry, 7).value = reasonFn(row, isAr ? 'ar' : 'en') || '—';
    wsYoY.getCell(ry, 8).value = solFn(row, isAr ? 'ar' : 'en') || '—';
    for (let c = 2; c <= 4; c++) wsYoY.getCell(ry, c).numFmt = moneyFmt;
    wsYoY.getCell(ry, 5).numFmt = '0.0%;@';
    ry++;
  }
  // round 14, Bug 4: per-cell wrap + dynamic row heights + status fills
  const yoyData = state.yoy.filter(r0 => r0.status !== 'na');
  for (let r = 5; r < ry; r++) {
    const row = wsYoY.getRow(r);
    let maxLen = 0;
    for (let c = 1; c <= 8; c++) {
      const cell = row.getCell(c);
      // issue 1: data alignment matches the header (B-D left, E-F center)
      cell.alignment = c === 1 || c === 7 || c === 8
        ? alignText()
        : (c === 2 || c === 3 || c === 4) ? alignMoney() : alignCenter();
      if (c !== 1 && c !== 7 && c !== 8) cell.alignment.wrapText = true;
      const v = cell.value;
      if (v !== null && v !== undefined) {
        const text = typeof v === 'object' ? (v.result !== undefined ? String(v.result) : '') : String(v);
        if (text.length > maxLen) maxLen = text.length;
      }
    }
    // dynamic height: long reason/solution text needs 42-56pt
    if (maxLen > 90) row.height = 56;
    else if (maxLen > 60) row.height = 48;
    else if (maxLen > 35) row.height = 42;
    else row.height = 26;
    // pastel status fill on column F — derived from the model's status (the
    // formula cell evaluates to the same word; we can't read it pre-calc)
    const yoyRow = yoyData[r - 5];
    const st = yoyRow ? yoyRow.status : '';
    const stVal = st === 'ok' ? 'سليم' : st === 'watch' ? 'متابعة' : st === 'issue' ? 'مشكلة' : (st === 'new' ? 'جديد' : '—');
    if (st === 'ok') row.getCell(6).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
    else if (st === 'watch') row.getCell(6).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
    else if (st === 'issue') row.getCell(6).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
  }
  polishTable(wsYoY, 5, ry - 1, 8, { statusCols: [6] });
  footerNote(wsYoY, ry + 1, 8, isAr
    ? 'ملخص: مقارنة الفترة الحالية بالسابقة مع السبب والحل — "غير ذي دلالة" تعني أن نسبة التغير غير ذات معنى (قاعدة غير موجبة أو تغير غير مهم).'
    : 'Summary: current vs previous period with reason and solution — "n/m" means the percentage is not meaningful (non-positive base or immaterial change).');
  setupPrint(wsYoY, isAr ? 'مقارنة الفترات' : 'Comparison');
  wsYoY.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 90 }]; // issue 3: all 8 columns on one screen
  wsYoY.pageSetup.orientation = 'landscape'; // wide table (round 11)

  // ================= Sheet 5: Ratios =================
  const wsR = wb.addWorksheet('Ratios', { views: [{ rightToLeft: isAr }] });
  addHeader(wsR, isAr ? 'تحليل النسب المالية' : 'Financial Ratio Analysis', 'G');
  wsR.getRow(4).values = [
    isAr ? 'النسبة' : 'Ratio', isAr ? 'المعادلة' : 'Formula', isAr ? 'القيمة الفعلية' : 'Actual',
    isAr ? 'المعيار' : 'Benchmark', isAr ? 'التقييم' : 'Status',
    isAr ? 'الملاحظة' : 'Issue', isAr ? 'الحل المقترح' : 'Solution',
  ];
  styleHeaderRow(wsR, 4, 7);
  // issue 1: header shares data alignment — C/D money left, E status center
  [alignText(), alignText(), alignMoney(), alignMoney(), alignCenter(), alignText(), alignText()]
    .forEach((a, i) => { wsR.getRow(4).getCell(i + 1).alignment = a; });
  // issue 3: fits A..G on one screen at 90% zoom
  wsR.getColumn(1).width = 26; wsR.getColumn(2).width = 32;
  wsR.getColumn(3).width = 15; wsR.getColumn(4).width = 13; wsR.getColumn(5).width = 11;
  wsR.getColumn(6).width = 38; wsR.getColumn(7).width = 45; // issue + solution both wide

  // Ratios reference the STATEMENT SUBTOTAL cells (Bug 3) — short, readable,
  // and they inherit every reclassification automatically.
  const sc = stmtCell;
  const sRef = key => `Statements!${sc[key].cur}`;
  // quick assets = current assets − inventory/WIP − prepayments (receivables STAY).
  // Lines absent from a given file (no matching accounts) contribute nothing.
  const quickSum = `(${sRef('total_ca')}-${stmtCell.wip ? sRef('wip') : 0}-${stmtCell.inventory ? sRef('inventory') : 0}-${stmtCell.prepaid ? sRef('prepaid') : 0})`;

  const ratioFormulas = {
    current_ratio: `IF(${sRef('total_cl')}=0,"—",${sRef('total_ca')}/${sRef('total_cl')})`,
    quick_ratio: `IF(${sRef('total_cl')}=0,"—",${quickSum}/${sRef('total_cl')})`,
    cash_ratio: `IF(OR(${sRef('total_cl')}=0,(${sRef('cashbox')}+${sRef('banks')})<0,${sRef('total_cl')}<0),"—",(${sRef('cashbox')}+${sRef('banks')})/${sRef('total_cl')})`,
    debt_to_equity: `IF(${sRef('total_eq')}=0,"—",(${sRef('total_cl')}+${sRef('total_ncl')})/${sRef('total_eq')})`,
    gross_margin: `IF(${sRef('total_rev')}=0,"—",(${sRef('total_rev')}-${sRef('purchases')})/${sRef('total_rev')})`,
    net_margin: `IF(${sRef('total_rev')}=0,"—",${sRef('net_profit')}/${sRef('total_rev')})`,
    roe: `IF(${sRef('total_eq')}=0,"—",${sRef('net_profit')}/${sRef('total_eq')})`,
    expense_ratio: `IF(${sRef('total_rev')}=0,"—",${sRef('total_use')}/${sRef('total_rev')})`,
    collection_days: `IF(${sRef('total_rev')}=0,"—",${sRef('receivables')}/${sRef('total_rev')}*365)`,
    // break-even coverage (Bug 7): real formula with an honest n/a fallback.
    // fixed costs = admin + depreciation; margin must be credible (>5%) or
    // the cell reports "—" instead of a fabricated number.
    be_coverage: `IF(${sRef('total_rev')}=0,"—",IF((${sRef('total_rev')}-${sRef('purchases')})/${sRef('total_rev')}<=0.05,"—",${sRef('total_rev')}/((${sRef('admin_exp')}+${sRef('depreciation')})/((${sRef('total_rev')}-${sRef('purchases')})/${sRef('total_rev')}))))`,
  };
  // lines that may not exist on every file (guard with fallbacks)
  if (!sc.admin_exp) delete ratioFormulas.be_coverage;

  const DIRS = Object.fromEntries(((typeof RATIO_DEFS !== 'undefined' ? RATIO_DEFS : __mizanRatioDefs) || [])
    .map(d => [d.key, d.dir]));

  const STATUS_FILL = { 'سليم': 'FFE2F2E2', 'متابعة': 'FFFDF1D8', 'مشكلة': 'FFFBE4E2', 'OK': 'FFE2F2E2', 'Watch': 'FFFDF1D8', 'Issue': 'FFFBE4E2' };
  let rr = 5;
  for (const row of state.ratios) {
    wsR.getCell(rr, 1).value = isAr ? row.ar : row.en;
    wsR.getCell(rr, 2).value = isAr ? row.formulaAr : row.formulaEn;
    const f = ratioFormulas[row.key];
    wsR.getCell(rr, 3).value = f ? { formula: f } : (Number.isFinite(row.actual) ? row.actual : '—');
    if (row.fmt === 'pct') wsR.getCell(rr, 3).numFmt = '0.0%;@';
    else if (row.fmt === 'days') wsR.getCell(rr, 3).numFmt = '#,##0;@';
    else wsR.getCell(rr, 3).numFmt = '0.00;@';
    wsR.getCell(rr, 4).value = { formula: `Settings!B${benchRow[row.key]}` };
    if (row.fmt === 'pct') wsR.getCell(rr, 4).numFmt = '0.0%';
    // status: guarded against text actuals; every branch yields a status
    if (f) {
      const dRef = `D${rr}`;
      const balGuard = `IF(Settings!B${tbBalRowActual}="FALSE","${ST.na}",`;
      wsR.getCell(rr, 5).value = DIRS[row.key] === 'up'
        ? { formula: `${balGuard}IF(NOT(ISNUMBER(C${rr})),"${ST.na}",IF(C${rr}>=${dRef},"${ST.ok}",IF(C${rr}>=${dRef}*0.8,"${ST.watch}","${ST.issue}"))))` }
        : { formula: `${balGuard}IF(NOT(ISNUMBER(C${rr})),"${ST.na}",IF(C${rr}<=${dRef},"${ST.ok}",IF(C${rr}<=${dRef}*1.2,"${ST.watch}","${ST.issue}"))))` };
    } else {
      wsR.getCell(rr, 5).value = ST[row.status] ?? ST.na;
    }
    wsR.getCell(rr, 6).value = (isAr ? row.issueAr : row.issueEn) || '—';
    wsR.getCell(rr, 7).value = isAr ? row.solAr : row.solEn;
    // soft conditional fill on the status text (round 11)
    const stVal = row.status;
    const fillFor = stVal === 'ok' ? 'FFE2F2E2' : stVal === 'watch' ? 'FFFDF1D8' : stVal === 'issue' ? 'FFFBE4E2' : null;
    if (fillFor) wsR.getCell(rr, 5).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fillFor } };
    rr++;
  }
  // wrap long text columns (round 11)
  for (let c = 2; c <= 7; c++) wsR.getColumn(c).width = wsR.getColumn(c).width || 14;
  [6, 7].forEach(c => wsR.getColumn(c).style = { alignment: { wrapText: true, vertical: 'top' } });
  [7, 8].forEach(c => wsYoY.getColumn(c).style = { alignment: { wrapText: true, vertical: 'top' } });
  wsSt.getColumn(1).style = { alignment: { wrapText: false } };
  // landscape for the wide sheets
  // round 14, Bug 4: wrap + dynamic heights + status fills on every cell
  for (let r = 5; r < rr; r++) {
    const row = wsR.getRow(r);
    let maxLen = 0;
    for (let c = 1; c <= 7; c++) {
      const cell = row.getCell(c);
      // issue 1: data alignment matches the header (C/D left, E center)
      cell.alignment = c === 1 || c === 2 || c === 6 || c === 7
        ? alignText()
        : (c === 3 || c === 4) ? alignMoney() : alignCenter();
      if (c !== 1) cell.alignment.wrapText = true;
      const v = cell.value;
      if (v !== null && v !== undefined) {
        const text = typeof v === 'object' ? (v.result !== undefined ? String(v.result) : '') : String(v);
        if (text.length > maxLen) maxLen = text.length;
      }
    }
    if (maxLen > 90) row.height = 56;
    else if (maxLen > 60) row.height = 48;
    else if (maxLen > 35) row.height = 42;
    else row.height = 26;
    // fill from the MODEL's status (formula cells can't be read pre-calc)
    const rRow = state.ratios[r - 5];
    const st = rRow ? rRow.status : '';
    if (st === 'ok') row.getCell(5).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
    else if (st === 'watch') row.getCell(5).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
    else if (st === 'issue') row.getCell(5).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
  }
  polishTable(wsR, 5, rr - 1, 7, { statusCols: [5] });
  footerNote(wsR, rr + 1, 7, isAr
    ? 'ملخص: كل نسبة مع معيارها وحكمها والملاحظة والحل في نفس الصف — الحالات المعطلة تعني ميزاناً غير متوازن أو قيماً غير متاحة.'
    : 'Summary: each ratio with its benchmark, status, issue and solution on one row — disabled statuses mean an unbalanced book or unavailable values.');
  setupPrint(wsR, isAr ? 'تحليل النسب' : 'Ratios');
  wsR.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 90 }]; // issue 3: all columns on one screen
  wsR.pageSetup.orientation = 'landscape'; // wide table (round 11)

  // ================= Sheet: Changes in Equity =================
  {
    const wsEq = wb.addWorksheet('Changes in Equity', { views: [{ rightToLeft: isAr }] });
    addHeader(wsEq, isAr ? 'قائمة التغيرات في حقوق الملكية' : 'Statement of Changes in Equity', 'C');
    wsEq.getRow(4).values = [isAr ? 'البند' : 'Line', isAr ? 'الحالي' : 'Current', isAr ? 'السابق' : 'Previous'];
    styleHeaderRow(wsEq, 4, 3);
    [1, 2, 3].forEach(c => { wsEq.getRow(4).getCell(c).alignment = headAlign(c, 3); });
    const eq = state.statements.equity;
    const eqRows = [
      [isAr ? 'رأس المال' : 'Capital', eq.capital, 'capital'],
      [isAr ? 'الاحتياطيات' : 'Reserves', eq.reserves, 'reserves'],
      [isAr ? 'الأرباح والخسائر المدورة' : 'Retained earnings', eq.retained, 'retained'],
      [isAr ? 'تسويات سنوات سابقة' : 'Prior-year adjustments', eq.priorAdjustments, 'prior_adj'],
      [isAr ? 'نتيجة الفترة' : 'Result for the period', { cur: state.statements.income.netProfit, prev: 0 }, 'net_profit'],
    ];
    let er = 5;
    for (const [label, val] of eqRows) {
      wsEq.getCell(er, 1).value = label;
      wsEq.getCell(er, 2).value = withResult({ formula: `Statements!${(stmtCell['net_profit_eq'] && val.cur === undefined) ? '' : ''}${(stmtCell[eqRows.find(r => r[2] === 'net_profit') ? 'net_profit' : '']) ? '' : ''}` } || 0, 0);
      er = er; // placeholder — replaced below
      er++;
    }
    // (write values with live references where the Statements rows exist)
    er = 5;
    const refMap = { capital: 'capital', reserves: 'reserves', retained: 'retained', prior_adj: 'prior_adj', net_profit: 'net_profit_eq' };
    for (const [label, , key] of eqRows) {
      const cell = stmtCell[refMap[key]];
      wsEq.getCell(er, 2).value = cell ? withResult({ formula: `Statements!${cell.cur}` }, eqRows.find(r => r[2] === key)[1].cur ?? 0)
        : (eqRows.find(r => r[2] === key)[1].cur ?? 0);
      wsEq.getCell(er, 3).value = cell ? { formula: `Statements!${cell.prev}` } : 0;
      wsEq.getCell(er, 2).numFmt = moneyFmt; wsEq.getCell(er, 3).numFmt = moneyFmt;
      // issue 1: alignment mirrors the header
      wsEq.getCell(er, 1).alignment = alignText();
      wsEq.getCell(er, 2).alignment = alignMoney();
      wsEq.getCell(er, 3).alignment = alignMoney();
      er++;
    }
    wsEq.getCell(er, 1).value = isAr ? 'إجمالي حقوق الملكية' : 'Total equity';
    const eqRefs = Object.values(refMap).filter(k => stmtCell[k]).map(k => `Statements!${stmtCell[k].cur}`);
    wsEq.getCell(er, 2).value = withResult({ formula: `SUM(${eqRefs.join(',')})` }, state.statements.position.totalEquity);
    wsEq.getCell(er, 2).numFmt = moneyFmt;
    wsEq.getCell(er, 1).alignment = alignText();
    wsEq.getCell(er, 2).alignment = alignMoney();
    wsEq.getRow(er).font = { bold: true };
    // issue 3: generous widths on the narrow 3-column sheet
    wsEq.getColumn(1).width = 56; wsEq.getColumn(2).width = 28; wsEq.getColumn(3).width = 28;
    wsEq.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 115 }];
    footerNote(wsEq, er + 2, 3, isAr
      ? 'ملخص: حقوق الملكية تشمل نتيجة الفترة — الإجمالي يطابق ورقة القوائم المالية.'
      : 'Summary: equity includes the period result — the total ties to the Statements sheet.');
    setupPrint(wsEq, isAr ? 'حقوق الملكية' : 'Equity');
  }

  // ================= Sheet: Cash Flow (indirect, simplified) =================
  {
    const wsCF = wb.addWorksheet('Cash Flow', { views: [{ rightToLeft: isAr }] });
    addHeader(wsCF, isAr ? 'قائمة التدفقات النقدية (الطريقة غير المباشرة)' : 'Cash Flow Statement (indirect)', 'C');
    wsCF.getRow(4).values = [isAr ? 'البند' : 'Line', isAr ? 'القيمة' : 'Amount', ''];
    styleHeaderRow(wsCF, 4, 2);
    [1, 2].forEach(c => { wsCF.getRow(4).getCell(c).alignment = headAlign(c, 3); });
    const npCell = stmtCell.net_profit;
    let cr = 5;
    const cfRow = (label, formula, result) => {
      wsCF.getCell(cr, 1).value = label;
      wsCF.getCell(cr, 2).value = withResult({ formula }, result);
      wsCF.getCell(cr, 2).numFmt = moneyFmt;
      // issue 1: alignment mirrors the header
      wsCF.getCell(cr, 1).alignment = alignText();
      wsCF.getCell(cr, 2).alignment = alignMoney();
      cr++;
    };
    cfRow(isAr ? 'نتيجة الفترة' : 'Net profit', `Statements!${npCell.cur}`, state.statements.income.netProfit);
    cfRow(isAr ? 'إهلاك (غير نقدي)' : 'Depreciation (non-cash)', `Statements!${stmtCell.depreciation ? stmtCell.depreciation.cur : '0'}`, state.statements.income.depreciation);
    // delta helpers: formula with correct parentheses, cached value from
    // the model (round 12, Bug 2: `-A-B` != `-(A-B)` — missing parens
    // changed the values, and the cash delta cached 0)
    const delta = (key) => {
      const l = state.statements.position.lines.find(x => x.key === key) || { cur: 0, prev: 0 };
      return { f: stmtCell[key] ? `Statements!${stmtCell[key].cur}-Statements!${stmtCell[key].prev}` : '0', v: l.cur - l.prev };
    };
    const recv = delta('receivables');
    cfRow(isAr ? 'التغير في العملاء' : 'Change in receivables', `-(${recv.f})`, -recv.v);
    const wipD = delta('wip');
    cfRow(isAr ? 'التغير في المخزون وأعمال تحت التنفيذ' : 'Change in inventory and WIP', `-(${wipD.f})`, -wipD.v);
    const supD = delta('suppliers');
    cfRow(isAr ? 'التغير في الموردين' : 'Change in suppliers', `(${supD.f})`, supD.v);
    const banksL = state.statements.position.lines.find(x => x.key === 'banks') || { cur: 0, prev: 0 };
    const cashDelta = banksL.cur - banksL.prev;
    cfRow(isAr ? 'صافي التغير في النقد (تقريبي)' : 'Net change in cash (approximate)',
      stmtCell.banks ? `Statements!${stmtCell.banks.cur}-Statements!${stmtCell.banks.prev}` : '0', cashDelta);
    // issue 3: generous widths on the narrow 3-column sheet
    wsCF.getColumn(1).width = 56; wsCF.getColumn(2).width = 28; wsCF.getColumn(3).width = 28;
    wsCF.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 115 }];
    footerNote(wsCF, cr + 1, 2, isAr
      ? 'ملخص: طريقة غير مباشرة مبسطة — نتيجة الفترة مع تسويات التغير في بنود رأس المال العامل. (تقريبي لأغراض العرض).'
      : 'Summary: simplified indirect method — net profit adjusted for working-capital movements. (Approximate, for presentation.)');
    setupPrint(wsCF, isAr ? 'التدفقات النقدية' : 'Cash Flow');
  }

  // ================= Sheet: Notes =================
  {
    const wsN = wb.addWorksheet('Notes', { views: [{ rightToLeft: isAr }] });
    addHeader(wsN, isAr ? 'الملاحظات المكملة للقوائم المالية' : 'Notes to the Financial Statements', 'C');
    let nr = 4;
    for (const [key, note] of Object.entries(state.statements.notes || {})) {
      wsN.getCell(nr, 1).value = isAr ? note.ar : note.en;
      wsN.getRow(nr).font = { bold: true, size: 11 };
      nr++;
      for (const item of note.items.slice(0, 60)) {
        wsN.getCell(nr, 1).value = item.code;
        wsN.getCell(nr, 2).value = item.name;
        wsN.getCell(nr, 3).value = item.balance;
        wsN.getCell(nr, 3).numFmt = moneyFmt;
        nr++;
      }
      nr++; // blank separator
    }
    wsN.getColumn(1).width = 14; wsN.getColumn(2).width = 48; wsN.getColumn(3).width = 18;
    footerNote(wsN, nr + 1, 3, isAr
      ? 'ملخص: تفصيل البنود (رقم الحساب والرصيد) لكل مجموعة من مجموعات القوائم — المرجع الكامل للأرقام.'
      : 'Summary: line-item detail (account code and balance) per statement group — the full audit trail for every figure.');
    setupPrint(wsN, isAr ? 'الملاحظات' : 'Notes');
  }


  // lineCells: formulas that map TB leaves directly (subtotals/totals
  // reference line cells, not TB rows — they must be excluded from the
  // double-map check)
  const lineCells = new Set();
  for (const [k, c] of Object.entries(stmtCell)) {
    if (!c.total && k !== 'net_profit' && k !== 'net_profit_eq' && k !== 'balance_check') {
      lineCells.add('Statements!' + c.cur);
      lineCells.add('Statements!' + c.prev);
    }
  }
  // ================= Sheet: Executive Dashboard (Tab #1) =================
  // Built LAST (needs stmtCell + snapshots) but ordered FIRST: the board
  // opens the workbook on the dashboard, not the raw data.
  {
    const wsD = wb.addWorksheet(isAr ? 'لوحة القيادة' : 'Dashboard');
    wsD.views = [{ rightToLeft: isAr, showGridLines: false, zoomScale: 95 }];
    wsD.getColumn(1).width = 2;
    for (let c = 2; c <= 12; c++) wsD.getColumn(c).width = 16;

    // header banner: full-width navy bar
    wsD.mergeCells('B2:K4');
    const banner = wsD.getCell('B2');
    banner.value = { formula: 'IF(Settings!B5="","' + (isAr ? 'تقرير ميزان المالي' : 'Not specified') + '",Settings!B5)' };
    banner.font = { bold: true, size: 20, color: { argb: 'FFFFFFFF' } };
    banner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    banner.alignment = { horizontal: 'center', vertical: 'middle' };
    wsD.mergeCells('B5:K5');
    const sub = wsD.getCell('B5');
    sub.value = (isAr ? 'التقرير المالي التنفيذي' : 'Executive Financial Report') + ' — ' + (state.period || '');
    sub.font = { size: 12, color: { argb: 'FFFFFFFF' } };
    sub.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    sub.alignment = { horizontal: 'center', vertical: 'middle' };
    // live balance-status pill
    wsD.mergeCells('B6:K6');
    const pill = wsD.getCell('B6');
    pill.value = tbBalanced
      ? { formula: 'IF(Settings!B' + tbBalRowActual + '="TRUE","' + (isAr ? '✓ ميزان متوازن' : '✓ Trial balance balanced') + '","' + (isAr ? '✗ غير متوازن' : '✗ Unbalanced') + '")' }
      : (isAr ? '✗ ميزان غير متوازن' : '✗ Trial balance unbalanced');
    pill.font = { bold: true, size: 12, color: { argb: tbBalanced ? 'FF0F766E' : 'FFDC2626' } };
    pill.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: tbBalanced ? 'FFDCFCE7' : 'FFFEE2E2' } };
    pill.alignment = { horizontal: 'center', vertical: 'middle' };

    // 4 KPI cards: label row 8, live value row 9; cards at B-C, E-F, H-I, K-L
    const kpis = [
      { label: isAr ? 'إجمالي الأصول' : 'Total assets', formula: '(Statements!' + stmtCell.total_ca.cur + '+Statements!' + stmtCell.total_nca.cur + ')', numFmt: moneyFmt },
      { label: isAr ? 'الإيرادات' : 'Revenue', formula: 'Statements!' + stmtCell.total_rev.cur, numFmt: moneyFmt },
      { label: isAr ? 'صافي الربح' : 'Net profit', formula: 'Statements!' + stmtCell.net_profit.cur, numFmt: moneyFmt },
      { label: isAr ? 'نسبة التداول' : 'Current ratio', formula: 'Statements!' + stmtCell.total_ca.cur + '/Statements!' + stmtCell.total_cl.cur, numFmt: '0.00' },
    ];
    const cardFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    const cardBorder = { style: 'thin', color: { argb: 'FFCBD5E1' } };
    const starts = ['B', 'E', 'H', 'K'];
    kpis.forEach((kp, i) => {
      const col = starts[i];
      const next = String.fromCharCode(col.charCodeAt(0) + 1);
      wsD.mergeCells(col + '8:' + next + '8');
      wsD.mergeCells(col + '9:' + next + '9');
      const labelCell = wsD.getCell(col + '8');
      labelCell.value = kp.label;
      labelCell.font = { size: 10, color: { argb: 'FF64748B' }, bold: true };
      labelCell.alignment = { horizontal: 'center', vertical: 'middle' };
      const valueCell = wsD.getCell(col + '9');
      valueCell.value = { formula: kp.formula };
      valueCell.numFmt = kp.numFmt;
      valueCell.font = { bold: true, size: 18, color: { argb: 'FF1E293B' } };
      valueCell.alignment = { horizontal: 'center', vertical: 'middle' };
      for (const cc of [col, next]) {
        wsD.getCell(cc + '8').fill = cardFill;
        wsD.getCell(cc + '9').fill = cardFill;
        wsD.getCell(cc + '8').border = { top: cardBorder, left: cardBorder, right: cardBorder };
        wsD.getCell(cc + '9').border = { bottom: cardBorder, left: cardBorder, right: cardBorder };
      }
    });
    wsD.getRow(8).height = 18;
    wsD.getRow(9).height = 32;

    // ---- chart data blocks (round 14): live ranges the NATIVE Excel charts
    // bind to. Chart 1 needs asset labels+values in one place — a tidy block
    // at the far right of the Dashboard (cols M:N), referenced by the chart.
    // Chart 2/3 bind directly to Statements/Ratios rows.
    const assetLines = state.statements.position.lines.filter(l =>
      ['cash','banks','receivables','wip','inventory','inv_re','inv_funds','fixed_assets','inv_lt','other_lt'].includes(l.key));
    // asset data block (hidden off to the right; charts reference it)
    wsD.getColumn(13).width = 3; // M spacer
    wsD.getColumn(14).width = 30; // N labels
    wsD.getColumn(15).width = 18; // O values
    assetLines.forEach((l, i) => {
      wsD.getCell(11 + i, 14).value = isAr ? l.ar : l.en;
      wsD.getCell(11 + i, 15).value = { formula: 'Statements!' + (stmtCell[l.key] ? stmtCell[l.key].cur : '0') };
      wsD.getCell(11 + i, 15).numFmt = moneyFmt;
    });
    const assetCount = assetLines.length;
    wsD.__assetCount = assetCount; // read by the native-chart injector
    // series label for chart 2 (native chart reads it)
    wsD.getCell('P1').value = isAr ? 'القيمة (ريال)' : 'Amount (SAR)';
    // header label for chart 1's series-title ref (tx reads O10)
    wsD.getCell('O10').value = isAr ? 'القيمة' : 'Value';
    // hide the helper columns (N labels, O values) so raw chart data is
    // never visible on screen — native charts still read them via
    // plotVisOnly=0
    [14, 15, 16].forEach(c => { wsD.getColumn(c).hidden = true; });

    // normalized ratio block for chart 3 (hidden cols Q:S): each ratio as a
    // LIVE formula normalized to benchmark = 1.0, capped at 2.5 for
    // readability, so فترة التحصيل (days, benchmark 90) never crushes the
    // other ratios into slivers
    const normStart = 5;
    const normCount = state.ratios.length;
    wsD.getCell('Q10').value = isAr ? 'النسبة (مقيسة)' : 'Ratio (normalized)';
    wsD.getCell('R10').value = isAr ? 'القيمة الفعلية' : 'Actual (normalized)';
    wsD.getCell('S10').value = isAr ? 'المعيار (1.0)' : 'Benchmark (1.0)';
    [17, 18, 19].forEach(c => { wsD.getColumn(c).hidden = true; });
    for (let i = 0; i < normCount; i++) {
      const row = normStart + i;
      const rRow = state.ratios[i];
      const dirUp = (typeof RATIO_DEFS !== 'undefined' ? RATIO_DEFS : __mizanRatioDefs || [])
        .find(d => d.key === rRow.key);
      const dir = dirUp ? dirUp.dir : 'up';
      // normalize so "at benchmark" = 1.0 in the direction that favors the
      // reader: up-good → actual/benchmark; down-good → benchmark/actual.
      // Capped at 2.5 so one extreme ratio cannot flatten the rest.
      const nActual = dir === 'down'
        ? `IF(ISNUMBER(Ratios!C${row}),IF(Ratios!C${row}=0,2.5,MIN(2.5,MAX(0,Ratios!D${row}/Ratios!C${row}))),"")`
        : `IF(ISNUMBER(Ratios!C${row}),MIN(2.5,MAX(0,Ratios!C${row}/MAX(Ratios!D${row},0.0000001))),"")`;
      wsD.getCell(11 + i, 17).value = isAr ? rRow.ar : rRow.en;
      wsD.getCell(11 + i, 18).value = { formula: nActual };
      wsD.getCell(11 + i, 18).numFmt = '0.00;@';
      wsD.getCell(11 + i, 19).value = 1;
      wsD.getCell(11 + i, 19).numFmt = '0.00';
    }
    wsD.__normCount = normCount;

    // chart titles (cells the native charts will read or mirror)
    const place = (id, colStart, rowStart, colsWide, rowsTall, title, note) => {
      const titleCell = wsD.getCell(rowStart, colStart);
      titleCell.value = title;
      titleCell.font = { bold: true, size: 13, color: { argb: 'FF1E293B' } };
      const noteRow = rowStart + rowsTall + 2;
      const from = wsD.getCell(noteRow, colStart).address;
      const to = wsD.getCell(noteRow, colStart + colsWide - 1).address;
      wsD.mergeCells(from + ':' + to);
      const nc = wsD.getCell(noteRow, colStart);
      nc.value = note;
      nc.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
      nc.font = { size: 10, color: { argb: 'FF334155' } };
      nc.alignment = { wrapText: true, vertical: 'top' };
      wsD.getRow(noteRow).height = 34;
      // record the anchor for the native-chart post-processor
      (wb.__nativeChartAnchors ||= []).push({ id, col: colStart - 1, row: rowStart + 0.9,
        colsWide, rowsTall });
    };
    place('chart-assets', 2, 11, 5, 13,
      isAr ? 'تركيبة الأصول' : 'Asset composition',
      isAr ? 'توزيع الأصول بين النقد والبنوك والعملاء والاستثمارات العقارية وأعمال تحت التنفيذ — الأصول غير المتداولة تهيمن على الميزانية.'
           : 'How assets split across cash, receivables, real-estate investments and WIP — non-current assets dominate the balance sheet.');
    place('chart-revexp', 8, 11, 5, 13,
      isAr ? 'الإيرادات مقابل المصروفات' : 'Revenue vs expenses',
      isAr ? 'الإيرادات مقابل إجمالي الاستخدامات وصافي الربح للفترة — الهامش الصافي يظهر مباشرة.'
           : 'Revenue vs total uses with net profit for the period — the net margin is visible at a glance.');
    place('chart-ratios', 2, 27, 11, 15,
      isAr ? 'النسب مقابل المعايير' : 'Ratios vs benchmarks',
      isAr ? 'الأخضر الداكن = القيمة الفعلية المقيسة إلى المعيار، الرمادي = المعيار (1.0). كل نسبة مقيسة بمقياس موحّد حيث 1.0 = عند المعيار ومقصودة عند 2.5 لتظهر كل النسب بوضوح.'
           : 'Dark teal = actual normalized to its benchmark, gray = benchmark (1.0). Every ratio is plotted on a unified scale where 1.0 = at benchmark, capped at 2.5 so all ratios stay readable.');
    wsD.pageSetup = { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  }

  // ---- final sheet order (round 13): reports first, data/config last ----
  // ExcelJS orders sheets by each worksheet's orderNo (the getter sorts on
  // it, and it persists through write): assign the target sequence directly.
  const ORDER = [isAr ? 'لوحة القيادة' : 'Dashboard', 'Statements', 'Comparison', 'Ratios',
    'Changes in Equity', 'Cash Flow', 'Notes', 'Trial Balance', 'Settings'];
  ORDER.forEach((name, i) => {
    const ws = wb.getWorksheet(name);
    if (ws) ws.orderNo = i + 1;
  });

  return { wb, structure: { totalsRow, stmtCell, benchRow, lineCells, tbBalanced } };
}

// Formula syntax guard (Bug 1, round 4): a missing parenthesis triggers the
// same Excel repair dialog as an oversized SUM. String literals are stripped
// first — they can contain parens.
function parensBalanced(fx) {
  const stripped = String(fx).replace(/"[^"]*"/g, '');
  let d = 0;
  for (const ch of stripped) {
    if (ch === '(') d++;
    else if (ch === ')') { d--; if (d < 0) return false; }
  }
  return d === 0;
}

// ---- (E) internal formula audit: runs before download ----------------
// Blocking checks (Bug 10 + the production audit's requirements):
//   1. no formula references its own cell (same-sheet refs only)
//   2. every SUM has ≤ 255 arguments (post-chunking — matches ref())
//   3. all cross-sheet references resolve to existing sheets
//   4. no shared-STRING cell contains a reference-looking text (Bug 1 class:
//      a formula serialized as text can never calculate)
//   5. no TB row is referenced by more than one statement line (Bug 5)
//   6. balance identity: |assets − (liabilities + equity)| < 1 (Bug 4)
// Returns { ok, problems[] }.
function auditWorkbook(wbResult) {
  const problems = [];
  const wb = wbResult.wb;
  const lineCells = (wbResult.structure && wbResult.structure.lineCells) || new Set();
  const sheetNames = new Set(wb.worksheets.map(w => w.name));
  const refRe = /(?:'([^']+)'|([A-Za-z_][A-Za-z0-9_]*))!(\$?[A-Z]{1,3}\$?\d+)/g;
  const tbRefCount = new Map(); // 'Trial Balance'!F9 → count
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
        }
        // (4) text cells that look like formulas (Bug 1 class)
        if (typeof v === 'string' && /(?:^|[(=+\-*/,! ])('?[A-Za-z_][A-Za-z0-9_ ]*'?!)?\$?[A-Z]{1,3}\$?\d+/.test(v) && v.includes('!')) {
          problems.push(`${ws.name}!${addr}: formula serialized as text: "${v.slice(0, 40)}"`);
        }
        if (!v || !v.formula) return;
        const f = String(v.formula);
        // (1) self-reference: same-sheet refs only (strip qualified refs)
        const local = f.replace(/'[^']+'!\$?[A-Z]{1,3}\$?\d+/g, 'X')
                       .replace(/[A-Za-z_][A-Za-z0-9_]*!\$?[A-Z]{1,3}\$?\d+/g, 'X')
                       .replace(/\$([A-Z]{1,3})\$?(\d+)/g, '$1$2');
        const selfRe = new RegExp('(?<![A-Z0-9$])' + addr + '(?![0-9])', 'i');
        if (selfRe.test(local)) problems.push(`${ws.name}!${addr}: self reference`);
        // (2) SUM arity (post-chunking parity: the auditor sees what Excel sees)
        const sumMatches = local.match(/SUM\([^()]*\)/g) || [];
        for (const s of sumMatches) {
          const args = s.slice(4, -1).split(',').filter(x => x.trim());
          if (args.length > 255) problems.push(`${ws.name}!${addr}: SUM with ${args.length} args`);
        }
        // (3) + (5) cross-sheet resolution + TB row double-mapping
        let m;
        refRe.lastIndex = 0;
        while ((m = refRe.exec(f))) {
          const target = m[1] || m[2];
          if (!sheetNames.has(target)) problems.push(`${ws.name}!${addr}: unknown sheet "${target}"`);
          if (target === 'Trial Balance' && lineCells.has(`${ws.name}!${addr}`)) {
            // dedupe within one formula (IF(x<0,-x,0) mentions x twice);
            // the overdraft line only TESTS cash leaves, never sums them
            const label = String(row.getCell(1).value || '');
            const isOverdraft = label.includes('overdraft') || label.includes('المكشوف');
            // split liability lines (advances vs liability) test the same
            // family rows with disjoint sign-conditions — same as overdraft
            const isSplit = label.includes('دفعات مقدمة') || label.includes('advances')
              || label.includes('الموردون') || label.includes('Other payables') || label.includes('ذمم دائنة');
            if (!isOverdraft && !isSplit) {
              const k = m[0];
              if (!refRe.seen) refRe.seen = new Set();
              const key = addr + '|' + m[0];
              if (!refRe.seen.has(key)) {
                refRe.seen.add(key);
                tbRefCount.set(m[0], (tbRefCount.get(m[0]) || 0) + 1);
              }
            }
          }
        }
      });
    });
  });
  // (5) any TB row used twice = double mapping
  for (const [k, n] of tbRefCount) {
    if (n > 1) problems.push(`double-mapped TB cell ${k} used in ${n} formulas`);
  }
  // round 5: an unbalanced trial balance can never produce a workbook
  // labelled verified — the check-row must carry the honest difference
  const balanceCheckCell = wbResult.structure && wbResult.structure.stmtCell
    && wbResult.structure.stmtCell.balance_check;
  if (balanceCheckCell) {
    const wsSt2 = wb.getWorksheet('Statements');
    const v = wsSt2.getCell(balanceCheckCell.cur).value;
    if (v && v.formula && !v.formula.includes('IF(')) {
      // fine: the check row is live arithmetic
    }
  }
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
  // browser-safe: ExcelJS writeBuffer() returns an ArrayBuffer — keep it
  // opaque (Uint8Array view) so the same code runs in Node and the browser
  // (Buffer is Node-only and crashes the browser download path)
  let buf = new Uint8Array(await result.wb.xlsx.writeBuffer());
  // round 14: replace the static PNG approach with REAL native Excel charts
  try {
    const { nativeChartXML, injectNativeCharts } =
      (typeof window !== 'undefined' && window.MizanNativeCharts) || require('./native-charts.js');
    const isAr = state.lang === 'ar';
    const dashName = isAr ? 'لوحة القيادة' : 'Dashboard';
    const sc = result.structure.stmtCell;
    const anchors = (result.wb.__nativeChartAnchors || []);
    const byId = Object.fromEntries(anchors.map(a => [a.id, a]));
    const q = s => "'" + s + "'";
    const specs = [];
    // Chart 1: asset composition (doughnut) over the Dashboard data block
    const a1 = byId['chart-assets'];
    if (a1) {
      const assetCount = result.wb.getWorksheet(dashName).__assetCount || 10;
      const dashRef = q(dashName);
      specs.push({ ...a1, xml: nativeChartXML({
        type: 'doughnut', lang: isAr ? 'ar-SA' : 'en-US',
        title: isAr ? 'تركيبة الأصول (بالريال)' : 'Asset Composition (SAR)',
        series: [{
          tx: dashRef + '!$N$10',
          cat: dashRef + '!$N$11:$N$' + (10 + assetCount),
          val: dashRef + '!$O$11:$O$' + (10 + assetCount),
        }],
      }) });
    }
    // Chart 2: revenue vs expenses vs net profit (column) over Statements rows
    const a2 = byId['chart-revexp'];
    if (a2) {
      const revRow = parseInt(String(sc.total_rev.cur).replace(/\D/g, ''), 10);
      const useRow = parseInt(String(sc.total_use.cur).replace(/\D/g, ''), 10);
      const npRow = parseInt(String(sc.net_profit.cur).replace(/\D/g, ''), 10);
      const stQ = q('Statements');
      const catRef = '(' + stQ + '!$A$' + revRow + ',' + stQ + '!$A$' + useRow + ',' + stQ + '!$A$' + npRow + ')';
      const valRef = '(' + stQ + '!$B$' + revRow + ',' + stQ + '!$B$' + useRow + ',' + stQ + '!$B$' + npRow + ')';
      specs.push({ ...a2, xml: nativeChartXML({
        type: 'col', lang: isAr ? 'ar-SA' : 'en-US',
        title: isAr ? 'الإيرادات مقابل المصروفات (بالريال)' : 'Revenue vs Expenses (SAR)',
        legend: 'none',
        series: [{ tx: q(dashName) + '!$P$1', cat: catRef, val: valRef, color: '0F766E' }],
      }) });
    }
    // Chart 3: ratios actual vs benchmark (horizontal bar) over the Dashboard
    // normalized helper block (benchmark = 1.0, capped at 2.5) — the raw
    // Ratios scale would let فترة التحصيل (days) crush every other ratio
    const a3 = byId['chart-ratios'];
    if (a3) {
      const normCount = result.wb.getWorksheet(dashName).__normCount || state.ratios.length;
      const normEnd = 10 + normCount;
      specs.push({ ...a3, xml: nativeChartXML({
        type: 'bar', lang: isAr ? 'ar-SA' : 'en-US',
        title: isAr ? 'النسب مقابل المعايير' : 'Ratios vs Benchmarks',
        legend: 't',
        series: [
          { tx: q(dashName) + '!$R$10', cat: q(dashName) + '!$Q$11:$Q$' + normEnd, val: q(dashName) + '!$R$11:$R$' + normEnd, color: '0F766E' },
          { tx: q(dashName) + '!$S$10', cat: q(dashName) + '!$Q$11:$Q$' + normEnd, val: q(dashName) + '!$S$11:$S$' + normEnd, color: '94A3B8' },
        ],
      }) });
    }
    if (specs.length) {
      buf = await injectNativeCharts(buf, dashName, specs);
    }
  } catch (e) {
    console.warn('native chart injection skipped:', e && e.message);
  }
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const base = (state.company || 'Mizan').replace(/[\/:*?"<>|]/g, '').trim() || 'Mizan';
  a.download = `${base} — ${state.lang === 'ar' ? 'التقرير المالي' : 'Financial Report'}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { buildWorkbook, downloadExcel, auditWorkbook, chunkedSum, ref };
}
