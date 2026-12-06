// MIZAN regression suite — dev-only, not part of the app.
// Runs the full pipeline (parse → statements → summary → ratios → YoY →
// Excel export → verification) against the two bundled SYNTHETIC samples
// and asserts structural properties rather than any real-world figures.
// No real trial balance is ever read.
// Run: node tools/verify-suite.mjs
import { readFileSync } from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
globalThis.XLSX = require('../libs/xlsx.full.min.js');
const ExcelJS = require('exceljs');
const { parseTrialBalance } = require('../src/tb-parse.js');
const { buildStatements } = require('../src/statements.js');
const { buildSummary } = require('../src/summary.js');
const { computeRatios } = require('../src/ratios.js');
const { computeYoY } = require('../src/yoy.js');
const { defaultSettings } = require('../src/settings.js');
const { buildWorkbook, auditWorkbook } = require('../src/excel-export.js');
const { runVerification } = require('../src/verification.js');
const { buildNotes } = require('../src/notes.js');

const DEMO = 'sample/ميزان-نموذجي-DEMO.xlsx';
const STRESS = 'sample/ميزان-اختبار-الحدود-STRESS.xlsx';

let pass = 0, fail = 0;
const check = (label, cond, detail) => {
  if (cond) { pass++; console.log('  ✓', label, detail ?? ''); }
  else { fail++; console.log('  ✗ FAIL:', label, detail ?? ''); }
};

const stateFor = (f, company) => {
  const tb = parseTrialBalance(XLSX.read(readFileSync(f), { type: 'buffer' }).Sheets['Sheet1']);
  const statements = buildStatements(tb);
  const summary = buildSummary(statements);
  const settings = defaultSettings();
  return {
    lang: 'en', company, period: 'p', tb, statements, summary, settings,
    ratios: computeRatios(statements, summary, settings), yoy: computeYoY(statements, tb, settings),
  };
};

console.log('\n[DEMO sample — synthetic, balanced]');
{
  const state = stateFor(DEMO, 'Horizon General Trading Co.');
  const tb = state.tb;
  check('balanced (Σ debits == Σ credits from raw leaves)', tb.checks.balanced);
  check('hierarchy intact (all parents roll up ±0.01)', tb.checks.hierarchyMismatches.length === 0,
    `${tb.checks.hierarchyMismatches.length} mismatches`);
  check('no non-numeric money cells', tb.checks.parseWarnings === 0);
  check('totals row honest (matches leaf sums)', tb.checks.totalsRowHonest);
  check('no overdraft candidates in the healthy demo', tb.checks.overdraftCandidates.length === 0);
  check('no sign anomalies in the healthy demo', tb.checks.otherAnomalies.length === 0);
  check('every leaf maps to a statement line', tb.leaves.every(l =>
    require('../src/mapping.js').mapLeaf(l.code)), 'all mapped');

  const res = buildWorkbook(state, ExcelJS);
  check('workbook builds without throwing', !!res && !!res.wb);
  check('formula audit passes', auditWorkbook(res).ok);
  const ver = runVerification(state, res.wb);
  check('in-app verification passes on the demo', ver.ok, JSON.stringify(ver.issues ?? ver.failures ?? []).slice(0, 200));

  // ---- v8 structure assertions ----
  const { RATIO_SECTIONS } = require('../src/ratios.js');
  const p8 = state.statements.position;
  const secCounts = Object.fromEntries(
    ['currentAssets', 'nonCurrentAssets', 'currentLiabilities', 'nonCurrentLiabilities'].map(k => [k, p8.lines.filter(l => l.section === k).length]));
  check('v8 BS: 4 current-asset lines', secCounts.currentAssets === 4, JSON.stringify(secCounts));
  check('v8 BS: 4 non-current-asset lines', secCounts.nonCurrentAssets === 4);
  check('v8 BS: 3 current-liability lines (overdraft appears only when a bank leaf is negative)',
    secCounts.currentLiabilities === (tb.checks.overdraftCandidates.length ? 3 : 2), JSON.stringify(secCounts));
  check('v8 BS: 4 non-current-liability lines', secCounts.nonCurrentLiabilities === 4);
  const order = p8.lines.filter(l => l.section === 'currentAssets').map(l => l.key).join(',');
  check('v8 BS order: banks→receivables→wip→other_debit', order === 'banks,receivables,wip,other_debit', order);
  const i8 = state.statements.income;
  check('v8 IS: gross profit = revenue − direct costs',
    Math.abs(i8.grossProfit - (i8.revenue - i8.directCosts)) < 0.01);
  check('v8 IS: net profit = gross − below-gross expenses',
    Math.abs(i8.netProfit - (i8.grossProfit - i8.adminExpenses - i8.advertising - i8.financing)) < 0.01);
  check('v8 IS: admin excludes advertising (5210502) and financing (52106)',
    state.tb.leaves.some(l => l.code.startsWith('5210502')) &&
    Math.abs(i8.adminExpenses + i8.advertising + i8.financing
      - state.tb.leaves.filter(l => l.code.startsWith('521')).reduce((a, l) => a + l.balance, 0)) < 0.01);
  const notes = buildNotes(state.statements, state.tb, 'en');
  check('v8: exactly 21 notes', notes.length === 21, String(notes.length));
  const sched = notes.find(n => n.num === 5)?.schedule;
  check('v8 Note 5: FA roll-forward schedule present', !!sched);
  if (sched) {
    const t = sched.total;
    check('v8 Note 5: roll-forward closes (cost)',
      Math.abs(t.openingCost + t.additions - t.disposals - t.closingCost) < 0.01);
    check('v8 Note 5: roll-forward closes (depreciation)',
      Math.abs(t.openingDep + t.periodDepreciation - t.depDisposals - t.closingDep) < 0.01);
    check('v8 Note 5: NBV = closing cost − closing depr',
      Math.abs(t.netBookValue - (t.closingCost - t.closingDep)) < 0.01);
    check('v8 Note 5: NBV ties to fixed-assets line',
      Math.abs(t.netBookValue - p8.lines.find(l => l.key === 'fixed_assets').cur) < 0.01);
  }
  const secNames = RATIO_SECTIONS.map(s => s.key);
  check('v8 ratio sections: liquidity/activity/leverage/profitability',
    JSON.stringify(secNames) === JSON.stringify(['liquidity', 'activity', 'leverage', 'profitability']), secNames.join(','));
  const r8 = state.ratios;
  check('v8 ratios: bank-leverage keys present',
    ['debt_to_assets', 'debt_to_equity', 'equity_multiplier', 'lt_debt_to_equity'].every(k => r8.some(r => r.key === k)));
  check('v8 ratios: activity keys present (wip_turnover, collection_days)',
    ['wip_turnover', 'collection_days'].every(k => r8.some(r => r.key === k)));
  check('v8 ratios: benchmarks (65% / 2.0x / 3.0x / 1.5x)',
    r8.find(r => r.key === 'debt_to_assets').benchmark === 0.65 &&
    r8.find(r => r.key === 'debt_to_equity').benchmark === 2.0 &&
    r8.find(r => r.key === 'equity_multiplier').benchmark === 3.0 &&
    r8.find(r => r.key === 'lt_debt_to_equity').benchmark === 1.5);
  check('v8 ratios: previous-period values computed for leverage',
    ['debt_to_assets', 'debt_to_equity', 'equity_multiplier', 'lt_debt_to_equity'].every(k => {
      const r = r8.find(x => x.key === k);
      return r.previous !== null && Number.isFinite(r.previous);
    }));
  const sheetNames = res.wb.worksheets.map(w => w.name);
  check('v8 export: 11 core sheets (no prev TB without comparison)',
    sheetNames.length === 11, sheetNames.join(' | '));
  check('v8 export: executive summary first', sheetNames[0] === 'Executive Summary');
  check('v8 export: presentation sheets hide gridlines',
    res.wb.getWorksheet('Financial Position').views[0].showGridLines === false);
  check('v8 export: 8 KPI value cells are live formulas on the summary',
    [5, 9].flatMap(rr2 => [2, 5, 8, 11].map(cc2 =>
      res.wb.getWorksheet('Executive Summary').getCell(rr2, cc2)))
      .every(c => c.value && c.value.formula !== undefined));
}

console.log('\n[v8: Arabic workbook (RTL sheets + Arabic names)]');
{
  const state = stateFor(DEMO, 'شركة تجريبية');
  state.lang = 'ar';
  state.notes = buildNotes(state.statements, state.tb, 'ar');
  const res = buildWorkbook(state, ExcelJS);
  check('Arabic workbook builds', !!res && !!res.wb);
  check('Arabic workbook: formula audit passes', auditWorkbook(res).ok);
  const names = res.wb.worksheets.map(w => w.name);
  check('Arabic workbook: 11 v8 sheet names in Arabic', names.length === 11 &&
    names[0] === 'الملخص التنفيذي' && names.includes('المركز المالي') &&
    names.includes('قائمة الدخل') && names.includes('الإيضاحات'), names.join(' | '));
  const bs = res.wb.getWorksheet('المركز المالي');
  check('Arabic workbook: RTL view on المركز المالي', bs.views[0].rightToLeft === true);
  check('Arabic workbook: v8 palette on header row (cobalt)',
    bs.getRow(4).getCell(2).fill.fgColor.argb === 'FF1E3A8A');
  // 12th sheet: simulate a comparison export with a previous TB
  state.prevTB = state.tb;
  const res2 = buildWorkbook(state, ExcelJS);
  check('Arabic workbook: 12 sheets when comparing two periods',
    res2.wb.worksheets.length === 12 && res2.wb.worksheets.map(w => w.name).includes('الميزان السابق'));
  check('Arabic workbook: audit passes with 12 sheets', auditWorkbook(res2).ok);
  // actually serialize to validate the OOXML
  const buf = Buffer.from(await res2.wb.xlsx.writeBuffer());
  const zip = XLSX.CFB || null;
  check('Arabic workbook: serializes to a valid xlsx (>20KB)', buf.length > 20000, buf.length + ' bytes');
}

console.log('\n[STRESS sample — synthetic, deliberate edge cases]');
{
  const state = stateFor(STRESS, 'Horizon Stress Case');
  const tb = state.tb;
  check('unbalanced input detected (debits ≠ credits, red flag)', !tb.checks.balanced);
  check('overdraft candidate detected on a 111* bank leaf',
    tb.checks.overdraftCandidates.length === 1 &&
    tb.checks.overdraftCandidates[0].code.startsWith('111'));
  check('credit-negative asset leaf surfaces as an anomaly',
    tb.checks.otherAnomalies.some(a => a.code.startsWith('12') && a.balance < 0));
  check('app does not crash on the unbalanced file', buildStatements(tb).position !== undefined);
  const res = buildWorkbook(state, ExcelJS);
  check('export still builds for the unbalanced file', !!res && !!res.wb);
  check('audit runs (blocking issues allowed, no crash)', typeof auditWorkbook(res) === 'object');
}

console.log('\n[negative tests]');
{
  let threw = null;
  try { parseTrialBalance(XLSX.utils.aoa_to_sheet([['a', 'b'], [1, 2]])); } catch (e) { threw = e; }
  check('missing headers throw ParseError', threw && threw.name === 'ParseError');
  check('error is bilingual', threw && typeof threw.msgAr === 'string' && typeof threw.msgEn === 'string');
  let threw2 = null;
  try {
    parseTrialBalance(XLSX.utils.aoa_to_sheet([
      ['رقم الحساب', 'اسم الحساب', 'الرصيد السابق', 'مدين', 'دائن', 'الرصيد الحالي'],
      ['1', 'الأصول', 0, 5, 5, 0],
    ]));
  } catch (e) { threw2 = e; }
  check('missing totals row throws ParseError', threw2 && threw2.name === 'ParseError');
}

console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
