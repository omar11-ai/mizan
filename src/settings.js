// Session settings: ratio benchmarks (defaults, user-overridable) and YoY
// thresholds. On screen the learner can edit benchmarks in the ratios table;
// in the exported workbook they live in the Settings sheet.

const DEFAULT_SETTINGS = {
  benchmarks: {
    current_ratio: 1.5,
    quick_ratio: 1.0,
    cash_ratio: 0.2,
    wip_turnover: 0.5,
    debt_to_equity: 2.0,
    gross_margin: 0.25,
    net_margin: 0.05,
    roe: 0.08,
    expense_ratio: 0.8,
    collection_days: 90,
    be_coverage: 1.2,
  },
  yoy: { watchPct: 0.10, issuePct: 0.30, materialPct: 0.005 },
};

function defaultSettings() {
  return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DEFAULT_SETTINGS, defaultSettings };
}
