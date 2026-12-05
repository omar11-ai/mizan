// Executive summary: key figures, expense health verdict, break-even revenue.
// Implements prd.md > Executive Summary & Break-even and spec.md >
// Statement & Ratio Formulas (break-even rules). Pure deterministic logic.

function buildSummary(statements) {
  const i = statements.income;
  const p = statements.position;

  // ---- key figures ----
  const keyFigures = {
    revenue: i.revenue,
    netProfit: i.netProfit,
    totalAssets: p.totalAssets,
    equity: p.sections.equity.current,
    currentAssets: p.sections.currentAssets.current,
    currentLiabilities: p.sections.currentLiabilities.current,
    cash: p.lines.filter(l => l.key === 'cash' || l.key === 'cashbox' || l.key === 'banks')
      .reduce((a, l) => a + l.cur, 0),
    receivables: (p.lines.find(l => l.key === 'receivables') || { cur: 0 }).cur,
    totalExpenses: i.purchases + i.adminExpenses + i.operatingExpenses
      + i.depreciation + i.otherUses + i.openingInventory,
  };

  // ---- expense health (plain-language verdict) ----
  // Deterministic rules: expense ratio vs revenue, with bands.
  let expenseHealth;
  const expenseRatio = keyFigures.revenue > 0
    ? keyFigures.totalExpenses / keyFigures.revenue : null;
  if (keyFigures.revenue === 0) {
    expenseHealth = { status: 'na', ratio: null };
  } else if (expenseRatio <= 0.6) {
    expenseHealth = { status: 'good', ratio: expenseRatio };
  } else if (expenseRatio <= 0.8) {
    expenseHealth = { status: 'watch', ratio: expenseRatio };
  } else {
    expenseHealth = { status: 'issue', ratio: expenseRatio };
  }

  // ---- break-even revenue (board indicator) ----
  // Fixed costs = admin & general expenses + depreciation (spec formula).
  // Break-even revenue = fixed costs / gross margin ratio, where gross
  // margin = (revenue − purchases) / revenue. Fall back to fixed costs /
  // (1 − expense-to-revenue) when the margin is unreliable (≤ 0).
  const fixedCosts = i.adminExpenses + i.depreciation;
  const grossMargin = keyFigures.revenue > 0
    ? (keyFigures.revenue - i.purchases) / keyFigures.revenue : null;
  let breakEvenRevenue;
  if (keyFigures.revenue === 0) {
    breakEvenRevenue = { status: 'uncoverable', requiredRevenue: null, fixedCosts };
  } else if (grossMargin !== null && grossMargin > 0.05) {
    breakEvenRevenue = {
      status: 'computed', fixedCosts,
      requiredRevenue: fixedCosts / grossMargin,
      grossMargin,
      gap: keyFigures.revenue - fixedCosts / grossMargin,
    };
  } else {
    // margin unreliable (≤ 5%): fallback formula
    const denom = 1 - expenseRatio;
    breakEvenRevenue = denom > 0.05
      ? { status: 'computed', fixedCosts, requiredRevenue: fixedCosts / denom, grossMargin, gap: keyFigures.revenue - fixedCosts / denom, fallback: true }
      : { status: 'uncoverable', fixedCosts, grossMargin };
  }
  if (breakEvenRevenue.status === 'computed') {
    breakEvenRevenue.covered = keyFigures.revenue >= breakEvenRevenue.requiredRevenue;
  }

  return { keyFigures, expenseHealth, breakEvenRevenue, expenseRatio };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { buildSummary };
}
