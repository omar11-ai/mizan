// Dev-only: regenerate the bundled STRESS sample workbook from the SAME
// synthetic chart of accounts (no real data is ever read).
// Deliberate edge cases (all clearly fabricated):
//   1. overdrawn bank (checking account negative → overdraft reclass)
//   2. zero current liabilities (ratio zero-divisor handling)
//   3. P&L prev = 0, current ≠ 0 (YoY "new" status — built into the COA)
//   4. variances exactly at +10% / +30% (watch/issue boundary tests)
//   5. credit-negative asset leaf (contra/netting demo)
//   6. deliberately unbalanced (debits ≠ credits → red flag, no crash)
// Run: node tools/make-stress.mjs
import { writeFileSync } from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
globalThis.XLSX = require('../libs/xlsx.full.min.js');
const { parseTrialBalance } = require('../src/tb-parse.js');
import { buildRows, buildAOA } from './sample-builder.mjs';
import { EDGE_CASES } from './synthetic-coa.mjs';

const r2 = x => Math.round(x * 100) / 100;
const { rows } = buildRows();
const leaf = code => rows.find(r => r.leaf && r.code === code);

// case 5: credit-negative asset leaf (software licenses)
const neg = leaf(EDGE_CASES.negativeAssetLeaf);
neg.prev = 0; neg.balance = -7500;

// case 1: overdrawn bank
const bank = leaf(EDGE_CASES.overdraftAccount);
bank.prev = 50000; bank.balance = -200000;

// case 4: isolate exact-threshold movers
// fixed-assets line: only 1214 nonzero → exactly +10% on the line
for (const p of ['1211', '1213', '1214']) {
  for (const r of rows) if (r.leaf && r.code.startsWith(p)) { r.prev = 0; r.balance = 0; }
}
const fa = leaf(EDGE_CASES.watchLeaf);
fa.prev = 100000; fa.balance = 110000; // exactly +10% on the line
// investment properties (single leaf 1241): exactly +30%
const inv = leaf(EDGE_CASES.issueLeaf);
inv.prev = 100000; inv.balance = 130000; // exactly +30% on the line

// case 2: zero current liabilities — zero every 21* leaf
for (const r of rows) if (r.leaf && EDGE_CASES.zeroCurrentLiab.test(r.code)) { r.balance = 0; r.prev = 0; }

// recompute movements, then close the book on the accrued-expenses leaf
const isDebitFamily = c => c.startsWith('1') || c.startsWith('5') || c.startsWith('6');
function closeBook(field) {
  for (const r of rows) {
    if (!r.leaf) continue;
    if (r === neg || r === bank || EDGE_CASES.zeroCurrentLiab.test(r.code)) continue;
    // threshold leaves and P&L keep their fixed prev values; end values follow below
  }
  // fixed anchors (never touched by the closer): bank, neg asset, threshold leaves
  const anchors = new Set([bank, neg, fa, inv]);
  const drSum = () => r2(rows.filter(r => r.leaf && isDebitFamily(r.code) && !anchors.has(r))
    .reduce((a, r) => a + r[field], 0));
  const crOthers = () => rows.filter(r => r.leaf && !isDebitFamily(r.code) && !anchors.has(r))
    .reduce((a, r) => a + r[field], 0);
  const fixedTotal = () => r2([...anchors, ...rows.filter(r => r.leaf && EDGE_CASES.zeroCurrentLiab.test(r.code))]
    .reduce((a, r) => a + r[field], 0));
  // scale free credit-family leaves so Σ(all leaves) == 0, then dump dust on the closer
  const target = -r2(drSum() + crOthers() + fixedTotal());
  const freeCr = rows.filter(r => r.leaf && !isDebitFamily(r.code) && !anchors.has(r)
    && !EDGE_CASES.zeroCurrentLiab.test(r.code));
  const curSum = freeCr.reduce((a, r) => a + r[field], 0);
  for (const r of freeCr) r[field] = r2(r[field] + target * (curSum ? r[field] / curSum : 1 / freeCr.length));
  const closer = leaf('212202'); // accrued expenses — the closing plug
  if (curSum === 0) {
    // freeCr were all zero: just dump the whole target on the closer
    closer[field] = r2(closer[field] + target);
  } else {
    const res = r2(rows.filter(r => r.leaf).reduce((a, r) => a + r[field], 0));
    if (Math.abs(res) > 0.005) closer[field] = r2(closer[field] - res);
  }
  if (isDebitFamily(closer.code) === false && closer[field] > 0) {
    // closer flipped positive — spread back over free credit leaves
    const excess = closer[field];
    closer[field] = 0;
    for (const r of freeCr) if (r !== closer) r[field] = r2(r[field] - excess / (freeCr.length - 1));
  }
}
closeBook('prev');
closeBook('balance');

// movement presentation
for (const r of rows) {
  if (!r.leaf) continue;
  const delta = r2(r.balance - r.prev);
  r.debit = delta >= 0 ? delta : 0;
  r.credit = delta < 0 ? -delta : 0;
}

// case 6: deliberately UNBALANCED — inflate one debit leaf without a matching credit
const unbal = leaf(EDGE_CASES.unbalancedLeaf);
unbal.debit = r2(unbal.debit + 12345.67);

// parent rollups (recompute after mutations)
for (const r of rows) {
  if (r.leaf) continue;
  const kids = rows.filter(x => x.leaf && x.code.startsWith(r.code) && x.code !== r.code);
  r.prev = r2(kids.reduce((a, x) => a + x.prev, 0));
  r.balance = r2(kids.reduce((a, x) => a + x.balance, 0));
  r.debit = r2(kids.reduce((a, x) => a + x.debit, 0));
  r.credit = r2(kids.reduce((a, x) => a + x.credit, 0));
}

const wbOut = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wbOut, XLSX.utils.aoa_to_sheet(buildAOA(rows)), 'Sheet1');
writeFileSync('sample/ميزان-اختبار-الحدود-STRESS.xlsx',
  XLSX.write(wbOut, { type: 'buffer', bookType: 'xlsx' }));

const tb = parseTrialBalance(wbOut.Sheets['Sheet1']);
console.log('rows:', tb.rows.length, 'leaves:', tb.leaves.length, 'parents:', tb.parents.length);
console.log('balanced (expect FALSE, case 6):', tb.checks.balanced,
  '| diff:', (tb.checks.leafSumDebit - tb.checks.leafSumCredit).toFixed(2));
console.log('hierarchy mismatches:', tb.checks.hierarchyMismatches.length);
console.log('overdraft candidates (expect ' + EDGE_CASES.overdraftAccount + '):',
  tb.checks.overdraftCandidates.map(o => o.code));
console.log('anomalies (expect the negative asset leaf):',
  tb.checks.otherAnomalies.filter(a => a.code.startsWith('12')).map(a => a.code + ':' + a.balance));
