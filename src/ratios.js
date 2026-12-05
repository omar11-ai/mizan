// MIZAN v8 ratio engine: liquidity, profitability, activity, and bank
// leverage sections, default benchmarks (user-overridable via settings),
// status bands, and 1-to-1 issue/solution text per row. Both the current
// and prior period values are computed for every ratio.
//
// Spec v8 > RATIOS & BANK LEVERAGE:
//   Activity: معدل دوران المخزون/أعمال تحت التنفيذ (COGS/WIP),
//             فترة تحصيل الذمم المدينة ((Debit AR / Revenue) × 365)
//   Bank leverage: Debt-to-Assets (≤65%), Debt-to-Equity (≤2.00x),
//             Equity Multiplier (≤3.00x), LT Debt/Equity (≤1.50x)

const RATIO_SECTIONS = [
  {
    key: 'liquidity', ar: 'نسب السيولة', en: 'Liquidity ratios',
    ratios: [
      {
        key: 'current_ratio', dir: 'up',
        ar: 'نسبة التداول', en: 'Current ratio',
        formulaAr: 'الأصول المتداولة ÷ الخصوم المتداولة', formulaEn: 'Current assets ÷ current liabilities',
        benchmark: 1.5, fmt: 'x',
        issue: { ok: null, warn: 'قيمة النسبة أقل من المستوى المطلوب.', bad: 'نسبة التداول منخفضة — قد يواجه صعوبة في سداد التزامات قصيرة الأجل.' },
        sol: 'زيادة الأصول المتداولة (تحصيل العملاء، تقليل المخزون) أو جدولة الالتزامات قصيرة الأجل.',
      },
      {
        key: 'quick_ratio', dir: 'up',
        ar: 'النسبة السريعة', en: 'Quick ratio',
        formulaAr: '(الأصول المتداولة − المخزون − الدفعات المقدمة) ÷ الخصوم المتداولة', formulaEn: '(Current assets − inventory − prepayments) ÷ current liabilities',
        benchmark: 1.0, fmt: 'x',
        issue: { ok: null, warn: 'النسبة السريعة على الحد.', bad: 'النسبة السريعة منخفضة — الاعتماد على المخزون لتغطية الالتزامات.' },
        sol: 'التركيز على تحصيل الذمم المدينة وتقليل المخزون بطيء الحركة.',
      },
      {
        key: 'cash_ratio', dir: 'up',
        ar: 'نسبة النقدية', en: 'Cash ratio',
        formulaAr: '(النقد والبنوك) ÷ الخصوم المتداولة', formulaEn: '(Cash & banks) ÷ current liabilities',
        benchmark: 0.2, fmt: 'x',
        issue: { ok: null, warn: 'السيولة النقدية على الحد.', bad: 'النقدية لا تكفي لتغطية جزء مناسب من الالتزامات الفورية.' },
        sol: 'إعداد خطة تدفق نقدي وتحويل جزء من الاستثمارات قصيرة الأجل إلى نقدية.',
      },
    ],
  },
  {
    key: 'activity', ar: 'نسب النشاط', en: 'Activity ratios',
    ratios: [
      {
        key: 'wip_turnover', dir: 'up',
        ar: 'معدل دوران المخزون / أعمال تحت التنفيذ', en: 'Inventory / WIP turnover',
        formulaAr: 'تكلفة النشاط والمشتريات ÷ أعمال تحت التنفيذ', formulaEn: 'COGS ÷ WIP',
        benchmark: 1.0, fmt: 'x',
        issue: { ok: null, warn: 'دوران أعمال تحت التنفيذ على الحد.', bad: 'دوران منخفض — رأس المال مجمّد في أعمال تحت التنفيذ.' },
        sol: 'مراجعة نسب إتمام المشاريع وتسريع الفوترة على مراحل الإنجاز.',
      },
      {
        key: 'collection_days', dir: 'down',
        ar: 'فترة تحصيل الذمم المدينة بالأيام', en: 'Receivables collection period (days)',
        formulaAr: '(العملاء ÷ إجمالي الإيرادات) × 365', formulaEn: '(Debit AR ÷ total revenue) × 365',
        benchmark: 90, fmt: 'days',
        issue: { ok: null, warn: 'فترة التحصيل تجاوزت المفضل.', bad: 'فترة التحصيل طويلة — الذمم المدينة تشلّ السيولة.' },
        sol: 'تفعيل سياسة ائتمان وتحصيل (خصم تعجيل سداد، تقرير أعمار ديون شهري).',
      },
    ],
  },
  {
    key: 'leverage', ar: 'نسب الرفع المالي البنكية', en: 'Bank leverage ratios',
    ratios: [
      {
        key: 'debt_to_assets', dir: 'down',
        ar: 'نسبة إجمالي الديون إلى الأصول', en: 'Debt-to-assets',
        formulaAr: 'إجمالي الالتزامات ÷ إجمالي الأصول', formulaEn: 'Total liabilities ÷ total assets',
        benchmark: 0.65, fmt: 'pct',
        issue: { ok: null, warn: 'الديون قاربت 65% من الأصول.', bad: 'الديون تتجاوز الحد البنكي (65%) — التمويل مثقل بالاقتراض.' },
        sol: 'خفض الالتزامات أو زيادة الأصول عبر أرباح محتجزة أو رأس مال إضافي.',
      },
      {
        key: 'debt_to_equity', dir: 'down',
        ar: 'نسبة المديونية إلى حقوق الملكية', en: 'Debt-to-equity',
        formulaAr: 'إجمالي الالتزامات ÷ حقوق الملكية', formulaEn: 'Total liabilities ÷ equity',
        benchmark: 2.0, fmt: 'x',
        issue: { ok: null, warn: 'المديونية أعلى من المستوى المفضل.', bad: 'المديونية مرتفعة — الاعتماد الكبير على الاقتراض يرفع المخاطر.' },
        sol: 'دراسة إعادة هيكلة القروض أو زيادة رأس المال قبل التوسع في الاقتراض.',
      },
      {
        key: 'equity_multiplier', dir: 'down',
        ar: 'مضاعف حقوق الملكية', en: 'Equity multiplier',
        formulaAr: 'إجمالي الأصول ÷ حقوق الملكية', formulaEn: 'Total assets ÷ equity',
        benchmark: 3.0, fmt: 'x',
        issue: { ok: null, warn: 'مضاعف حقوق الملكية على الحد.', bad: 'مضاعف مرتفع — هيكل التمويل شديد الاعتماد على الدين.' },
        sol: 'إعادة توازن هيكل التمويل بين الدين وحقوق الملكية قبل التوسع.',
      },
      {
        key: 'lt_debt_to_equity', dir: 'down',
        ar: 'القروض طويلة الأجل إلى حقوق الملكية', en: 'Long-term debt to equity',
        formulaAr: 'القروض طويلة الأجل ÷ حقوق الملكية', formulaEn: 'Long-term loans ÷ equity',
        benchmark: 1.5, fmt: 'x',
        issue: { ok: null, warn: 'القروض طويلة الأجل قاربت حد حقوق الملكية.', bad: 'القروض طويلة الأجل تتجاوز الحد البنكي (1.5x).' },
        sol: 'جدولة سداد أسرع للقروض طويلة الأجل أو تحويل جزء منها إلى تمويل مالك.',
      },
    ],
  },
  {
    key: 'profitability', ar: 'نسب الربحية والأداء', en: 'Profitability & performance',
    ratios: [
      {
        key: 'gross_margin', dir: 'up',
        ar: 'هامش الربح الإجمالي', en: 'Gross margin',
        formulaAr: 'مجمل الربح ÷ الإيرادات', formulaEn: 'Gross profit ÷ revenue',
        benchmark: 0.25, fmt: 'pct',
        issue: { ok: null, warn: 'الهامش الإجمالي أدنى من المستهدف.', bad: 'الهامش الإجمالي ضعيف — تكلفة النشاط تستهلك معظم الإيراد.' },
        sol: 'مراجعة أسعار البيع وإعادة التفاوض مع الموردين لخفض تكلفة المشتريات.',
      },
      {
        key: 'net_margin', dir: 'up',
        ar: 'هامش صافي الربح', en: 'Net margin',
        formulaAr: 'صافي ربح الفترة ÷ الإيرادات', formulaEn: 'Net profit ÷ revenue',
        benchmark: 0.05, fmt: 'pct',
        issue: { ok: null, warn: 'هامش الربح الصافي على الحد.', bad: 'هامش الربح الصافي منخفض أو سالب.' },
        sol: 'خفض بنود المصروفات الأكبر ومراجعة تسعير المشاريع الجديدة.',
      },
      {
        key: 'roe', dir: 'up',
        ar: 'العائد على حقوق الملكية', en: 'Return on equity',
        formulaAr: 'صافي الربح ÷ حقوق الملكية', formulaEn: 'Net profit ÷ equity',
        benchmark: 0.08, fmt: 'pct',
        issue: { ok: null, warn: 'العائد على حقوق الملكية أدنى من المستهدف.', bad: 'العائد على حقوق الملكية ضعيف.' },
        sol: 'تحسين استغلال الأصول ودراسة توزيعات أقل مؤقتاً لتعزيز النمو.',
      },
      {
        key: 'expense_ratio', dir: 'down',
        ar: 'المصروفات إلى الإيرادات', en: 'Expense-to-revenue',
        formulaAr: 'إجمالي التكاليف والمصروفات ÷ الإيرادات', formulaEn: 'Total costs & expenses ÷ revenue',
        benchmark: 0.8, fmt: 'pct',
        issue: { ok: null, warn: 'المصروفات قاربت الحد الأقصى المقبول.', bad: 'المصروفات تستهلك معظم الإيرادات.' },
        sol: 'حصر أكبر 5 بنود مصروف ووضع خطة تخفيض ربع سنوية.',
      },
    ],
  },
];

// Flat list (used by the export and the pixel-matrix chart).
const RATIO_DEFS = RATIO_SECTIONS.flatMap(s => s.ratios);

// Compute every ratio for both periods. settings.benchmarks overrides.
function computeRatios(statements, summary, settings, tb) {
  const inc = statements.income;
  const p = statements.position;
  const k = summary.keyFigures;

  const sec = name => p.sections[name];
  const lineCur = key => (p.lines.find(l => l.key === key) || { cur: 0, prev: 0 });
  const linePrev = key => {
    const l = lineCur(key);
    return { cur: l.prev ?? 0 };
  };

  // period-specific figure bundles: current uses the live model; prior uses
  // the previous columns of the same lines (spec: compute for both periods)
  const figures = period => {
    const isCur = period === 'cur';
    const ca = isCur ? sec('currentAssets').current : sec('currentAssets').previous;
    const cl = isCur ? sec('currentLiabilities').current : sec('currentLiabilities').previous;
    const ncl = isCur ? sec('nonCurrentLiabilities').current : sec('nonCurrentLiabilities').previous;
    const ta = isCur ? p.totalAssets : p.totalAssetsPrev;
    const eq = isCur ? p.totalEquity : p.totalEquityPrev;
    const rev = isCur ? inc.revenue : inc.revenuePrev;
    const cogs = isCur ? inc.directCosts : inc.prevDirectCosts;
    const ar = isCur ? lineCur('receivables').cur : lineCur('receivables').prev;
    const wip = isCur ? lineCur('wip').cur : lineCur('wip').prev;
    const loans = isCur ? lineCur('loans_lt').cur : lineCur('loans_lt').prev;
    const cash = isCur ? lineCur('banks').cur : lineCur('banks').prev;
    const invPrepay = p.lines.filter(l => ['wip', 'other_debit'].includes(l.key))
      .reduce((a, l) => a + (isCur ? l.cur : (l.prev ?? 0)), 0);
    const grossProfit = rev - cogs;
    const netProfit = isCur ? inc.netProfit : inc.prevNetProfit;
    return { ca, cl, ncl, ta, eq, rev, cogs, ar, wip, loans, cash, invPrepay, grossProfit, netProfit };
  };
  const cur = figures('cur');
  const prev = figures('prev');

  const rawActuals = f => ({
    current_ratio: f.cl > 0 ? f.ca / f.cl : null,
    quick_ratio: f.cl > 0 ? (f.ca - f.wip) / f.cl : null,
    cash_ratio: f.cl > 0 ? f.cash / f.cl : null,
    wip_turnover: f.wip > 0 ? f.cogs / f.wip : null,
    collection_days: f.rev > 0 ? (f.ar / f.rev) * 365 : null,
    debt_to_assets: f.ta > 0 ? (f.cl + f.ncl) / f.ta : null,
    debt_to_equity: f.eq !== 0 ? (f.cl + f.ncl) / Math.abs(f.eq) : null,
    equity_multiplier: f.eq !== 0 ? f.ta / Math.abs(f.eq) : null,
    lt_debt_to_equity: f.eq !== 0 ? f.loans / Math.abs(f.eq) : null,
    gross_margin: f.rev > 0 ? f.grossProfit / f.rev : null,
    net_margin: f.rev > 0 ? f.netProfit / f.rev : null,
    roe: f.eq !== 0 ? f.netProfit / Math.abs(f.eq) : null,
    expense_ratio: f.rev > 0 ? f.cogs / f.rev : null,
  });
  const actuals = rawActuals(cur);
  const previousActuals = rawActuals(prev);

  const tbBalanced = !tb || !tb.checks || tb.checks.balanced !== false;
  let usesComplete = true;
  if (tb && tb.leaves) {
    const raw5x = tb.leaves.filter(l => l.code.startsWith('5') || l.code.startsWith('6'))
      .reduce((a, l) => a + l.balance, 0);
    usesComplete = Math.abs(raw5x - (inc.totalUses || 0)) < 0.01;
  }

  const rows = [];
  for (const section of RATIO_SECTIONS) {
    for (const def of section.ratios) {
      const actual = actuals[def.key];
      const prior = previousActuals[def.key];
      const bench = (settings && settings.benchmarks && settings.benchmarks[def.key] !== undefined)
        ? settings.benchmarks[def.key] : def.benchmark;
      let status = 'na';
      if (actual !== null && Number.isFinite(actual) && bench > 0) {
        const meets = def.dir === 'up' ? actual >= bench : actual <= bench;
        const nearMiss = def.dir === 'up'
          ? actual >= bench * 0.8 : actual <= bench * 1.2;
        status = meets ? 'ok' : (nearMiss ? 'watch' : 'issue');
      }
      if (!tbBalanced) status = 'na';
      if (!usesComplete && ['gross_margin', 'net_margin', 'roe'].includes(def.key)) status = 'na';
      const issueKey = status === 'ok' ? 'ok' : status === 'watch' ? 'warn' : status === 'issue' ? 'bad' : 'warn';
      rows.push({
        key: def.key, section: section.key, sectionAr: section.ar, sectionEn: section.en,
        ar: def.ar, en: def.en,
        formulaAr: def.formulaAr, formulaEn: def.formulaEn,
        actual, previous: prior, benchmark: bench, fmt: def.fmt, status,
        issueAr: !tbBalanced ? 'التقييم معطّل — ميزان المراجعة غير متوازن.'
          : status === 'na' ? 'لا يمكن الحساب — قسمة على صفر.' : (def.issue[issueKey] ?? null),
        issueEn: !tbBalanced ? 'Status disabled — the trial balance is unbalanced.'
          : status === 'na' ? 'Cannot compute — division by zero.' : ISSUE_EN[def.key]?.[issueKey] ?? null,
        solAr: def.sol, solEn: SOL_EN[def.key],
      });
    }
  }
  return rows;
}

const ISSUE_EN = {
  current_ratio: { warn: 'The ratio is below the required level.', bad: 'Low current ratio — may struggle to settle short-term obligations.' },
  quick_ratio: { warn: 'Quick ratio is borderline.', bad: 'Low quick ratio — reliance on inventory to cover obligations.' },
  cash_ratio: { warn: 'Cash liquidity is borderline.', bad: 'Cash does not cover a comfortable share of immediate obligations.' },
  wip_turnover: { warn: 'WIP turnover is borderline.', bad: 'Low turnover — capital is tied up in work in progress.' },
  collection_days: { warn: 'Collection period exceeds the preferred level.', bad: 'Long collection period — receivables are tying up liquidity.' },
  debt_to_assets: { warn: 'Debt is approaching the 65% asset ceiling.', bad: 'Debt exceeds the bank benchmark (65% of assets).' },
  debt_to_equity: { warn: 'Leverage is above the preferred level.', bad: 'High leverage — heavy reliance on borrowing raises risk.' },
  equity_multiplier: { warn: 'The equity multiplier is borderline.', bad: 'High multiplier — the funding structure leans too heavily on debt.' },
  lt_debt_to_equity: { warn: 'Long-term loans approach the equity limit.', bad: 'Long-term debt exceeds the bank benchmark (1.5x equity).' },
  gross_margin: { warn: 'Gross margin is below target.', bad: 'Weak gross margin — cost of activity consumes most of revenue.' },
  net_margin: { warn: 'Net margin is borderline.', bad: 'Net margin is low or negative.' },
  roe: { warn: 'Return on equity is below target.', bad: 'Weak return on equity.' },
  expense_ratio: { warn: 'Expenses are approaching the acceptable ceiling.', bad: 'Expenses consume most of revenue.' },
};
const SOL_EN = {
  current_ratio: 'Grow current assets (collections, lower inventory) or reschedule short-term obligations.',
  quick_ratio: 'Focus on receivables collection and reducing slow-moving inventory.',
  cash_ratio: 'Prepare a cash-flow plan and convert short-term investments to cash.',
  wip_turnover: 'Review project completion percentages and accelerate milestone billing.',
  collection_days: 'Enforce a credit & collection policy (early-payment discount, monthly aging report).',
  debt_to_assets: 'Reduce liabilities or grow assets through retained earnings or additional capital.',
  debt_to_equity: 'Consider loan restructuring or a capital increase before further borrowing.',
  equity_multiplier: 'Rebalance the funding structure between debt and equity before expanding.',
  lt_debt_to_equity: 'Schedule faster repayment of long-term loans or convert part to owner financing.',
  gross_margin: 'Review selling prices and renegotiate supplier costs.',
  net_margin: 'Cut the largest expense lines and review pricing of new projects.',
  roe: 'Improve asset utilization and consider lower distributions temporarily.',
  expense_ratio: 'Identify the top 5 expense lines and set a quarterly reduction plan.',
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { RATIO_SECTIONS, RATIO_DEFS, computeRatios };
}
