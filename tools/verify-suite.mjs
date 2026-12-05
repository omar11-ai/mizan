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
