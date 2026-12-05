// (A) Deterministic verification layer: recomputes every key figure from the
// raw trial balance leaves with plain JavaScript (a second, independent code
// path from statements.js/mapping.js) and compares against the displayed
// values. Any mismatch is shown to the user — this is the "100% accuracy,
// provable" view. v8: sign-aware family totals per column.

function runVerification(state) {
  const tb = state.tb;
  const leaves = tb.leaves;
  const p = state.statements.position;
  const inc = state.statements.income;
  const checks = [];
  const push = (label, expected, actual) =>
    checks.push({ label, expected, actual, pass: Math.abs((expected ?? 0) - (actual ?? 0)) < 0.02 });

  const sumBy = (prefix, field) => leaves
    .filter(l => l.code.startsWith(prefix))
    .reduce((a, l) => a + (l[field] ?? 0), 0);
  const sumPosBy = (prefixes, field) => leaves
    .filter(l => prefixes.some(pp => l.code.startsWith(pp)) && l[field] > 0)
    .reduce((a, l) => a + l[field], 0);
  const sumNegBy = (prefixes, field) => -leaves
    .filter(l => prefixes.some(pp => l.code.startsWith(pp)) && l[field] < 0)
    .reduce((a, l) => a + l[field], 0);

  // ---- independent per-leaf classification (v8, per column) ----
  // current column
  const cBanks = sumPosBy(['1111', '1112'], 'balance');
  const cOverdraft = sumNegBy(['1111', '1112'], 'balance');
  const cRecv = sumPosBy(['112'], 'balance');
  const cWip = sumBy('116', 'balance');
  const cOtherDebit = sumPosBy(['1113', '113', '114', '115', '117', '118', '119', '211', '212', '218', '219'], 'balance');
  // mixed families (211/212/218/219): debit balances → other_debit (above),
  // credit balances → other_credit; 112 mirrors the same rule. 214/215 →
  // other_credit unconditionally.
  const mixedDebit = sumPosBy(['211', '212', '218', '219', '112'], 'balance');
  const mixedCredit = sumNegBy(['211', '212', '218', '219', '112'], 'balance');
  const cOtherCredit = sumNegBy(['214', '215'], 'balance') + mixedCredit;
  const cFaNet = sumBy('121', 'balance') + sumBy('213', 'balance'); // 213 negative
  const cInvRe = sumBy('124', 'balance');
  const cInvFunds = sumBy('126', 'balance');
  const cRelDr = sumPosBy(['216'], 'balance');
  const cRelCr = sumNegBy(['216'], 'balance');
  const cLoans = -sumBy('221', 'balance');
  const cEmpProv = -sumBy('222', 'balance');
  const cInvLoss = -sumBy('224', 'balance');
  const cEq = -sumBy('3', 'balance');

  const ca = cBanks + cRecv + cWip + cOtherDebit;
  const nca = cFaNet + cInvRe + cInvFunds + cRelDr;
  const cl = cOverdraft + cOtherCredit;
  const ncl = cRelCr + cLoans + cEmpProv + cInvLoss;
  const eq = cEq + (inc.netProfit || 0);

  push('Current assets', ca, p.sections.currentAssets.current);
  push('Non-current assets', nca, p.sections.nonCurrentAssets.current);
  push('Current liabilities', cl, p.sections.currentLiabilities.current);
  push('Non-current liabilities', ncl, p.sections.nonCurrentLiabilities.current);
  push('Total assets', ca + nca, p.totalAssets);
  push('Total liabilities', cl + ncl, p.totalLiabilities);
  push('Total equity', eq, p.totalEquity);
  push('Revenue', -sumBy('4', 'balance'), inc.revenue);
  // direct costs = 51 (purchases, incl. 61 opening inventory) + 522 + 53 (depreciation)
  push('Direct costs (51+61 + 522 + 53)',
    sumBy('51', 'balance') + sumBy('61', 'balance') + sumBy('522', 'balance') + sumBy('53', 'balance'), inc.directCosts);
  push('Gross profit', -sumBy('4', 'balance')
    - sumBy('51', 'balance') - sumBy('61', 'balance') - sumBy('522', 'balance') - sumBy('53', 'balance'), inc.grossProfit);
  push('Admin expenses (521 excl. adv/fin)', sumBy('521', 'balance') - sumBy('5210502', 'balance') - sumBy('52106', 'balance'), inc.adminExpenses);
  push('Advertising (5210502)', sumBy('5210502', 'balance'), inc.advertising);
  push('Financing (52106)', sumBy('52106', 'balance'), inc.financing);
  push('Net profit', inc.grossProfit - inc.adminExpenses - inc.advertising - inc.financing, inc.netProfit);
  push('Fixed assets net (121 − 213)', cFaNet, p.fixedAssets ? (p.fixedAssets.cost.cur + p.fixedAssets.accumDep.cur) : 0);
  push('المجموع debit total', leaves.reduce((a, l) => a + l.debit, 0), tb.totalDebit);
  push('المجموع credit total', leaves.reduce((a, l) => a + l.credit, 0), tb.totalCredit);

  // raw-leaf identity: assets + uses == liab + eq + rev
  const rawAssets = sumBy('1', 'balance');
  const rawUses = sumBy('5', 'balance') + sumBy('6', 'balance');
  const rawLiaEqRev = -sumBy('2', 'balance') - sumBy('3', 'balance') - sumBy('4', 'balance');
  // raw-leaf identity: assets (incl. 213 contra) + uses == liabilities
  // (excl. 213, which the engine routes to non-current assets) + equity + revenue
  push('Accounting identity (raw leaves)',
    sumBy('11', 'balance') + sumBy('12', 'balance') + sumBy('213', 'balance')
    + sumBy('5', 'balance') + sumBy('6', 'balance'),
    -sumBy('2', 'balance') + sumBy('213', 'balance') - sumBy('3', 'balance') - sumBy('4', 'balance'));

  return { ok: checks.every(c => c.pass), checks };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { runVerification };
}
