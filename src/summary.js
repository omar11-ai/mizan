// Executive summary: key figures, expense health verdict, break-even revenue.
// v8 income model: directCosts (purchases + operating) vs below-gross
// expenses (admin + advertising + financing). Pure deterministic logic.

function buildSummary(statements) {
  const i = statements.income;
  const p = statements.position;

  // ---- key figures (8 executive KPIs, spec v8) ----
  const keyFigures = {
    totalAssets: p.totalAssets,
    totalLiabilities: p.totalLiabilities,
    equity: p.totalEquity,
    currentAssets: p.sections.currentAssets.current,
    currentLiabilities: p.sections.currentLiabilities.current,
    revenue: i.revenue,
    totalExpenses: i.totalUses,
    grossProfit: i.grossProfit,
    netProfit: i.netProfit,
    cash: p.lines.filter(l => l.key === 'banks')
      .reduce((a, l) => a + l.cur, 0),
    receivables: (p.lines.find(l => l.key === 'receivables') || { cur: 0 }).cur,
    wip: (p.lines.find(l => l.key === 'wip') || { cur: 0 }).cur,
    loans_lt: (p.lines.find(l => l.key === 'loans_lt') || { cur: 0 }).cur,
    directCosts: i.directCosts,
  };

  // ---- expense health (plain-language verdict) ----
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

  // ---- break-even revenue ----
  const fixedCosts = i.adminExpenses + i.advertising + i.financing;
  const grossMargin = keyFigures.revenue > 0
    ? i.grossProfit / keyFigures.revenue : null;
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
