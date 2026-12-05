// Dev-only: regenerate the bundled DEMO sample workbook.
// 100% synthetic data for the fictional company
// شركة الأفق للتجارة العامة / Horizon General Trading Co.
// No real trial balance is ever read. Run: node tools/make-sample.mjs
import { writeFileSync } from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
globalThis.XLSX = require('../libs/xlsx.full.min.js');
const { parseTrialBalance } = require('../src/tb-parse.js');
import { buildRows, buildAOA } from './sample-builder.mjs';
import { EDGE_CASES } from './synthetic-coa.mjs';

const { rows } = buildRows();

const wbOut = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wbOut, XLSX.utils.aoa_to_sheet(buildAOA(rows)), 'Sheet1');
writeFileSync('sample/ميزان-نموذجي-DEMO.xlsx',
  XLSX.write(wbOut, { type: 'buffer', bookType: 'xlsx' }));

const tb = parseTrialBalance(wbOut.Sheets['Sheet1']);
console.log('rows:', tb.rows.length, 'leaves:', tb.leaves.length, 'parents:', tb.parents.length,
  'balanced:', tb.checks.balanced, 'mismatches:', tb.checks.hierarchyMismatches.length,
  'anomalies:', tb.checks.otherAnomalies.length);
console.log('totals debit=credit:', tb.totalDebit.toFixed(2));
console.log('overdraft candidates (expect none in DEMO):',
  tb.checks.overdraftCandidates.map(o => o.code));
