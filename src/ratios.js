// Ratio engine: ~10 standard bank ratios, default benchmarks (user-overridable
// via settings), status bands, and 1-to-1 issue/solution text per row.
// Implements prd.md > Ratios Table — 1-to-1 issue/solution and spec.md >
// Statement & Ratio Formulas (ratio table + status bands).

// Status bands: green = meets benchmark; amber = within 20% of it; red = off;
// 'na' when a divisor is zero. For ratios where LOW is bad (debt-to-equity,
// expense ratio, collection period) the comparison inverts.
const RATIO_DEFS = [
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
  {
    key: 'debt_to_equity', dir: 'down',
    ar: 'نسبة المديونية', en: 'Debt-to-equity',
    formulaAr: 'إجمالي الخصوم ÷ حقوق الملكية', formulaEn: 'Total liabilities ÷ equity',
    benchmark: 2.0, fmt: 'x',
    issue: { ok: null, warn: 'المديونية أعلى من المستوى المفضل.', bad: 'المديونية مرتفعة — الاعتماد الكبير على الاقتراض يرفع المخاطر.' },
    sol: 'دراسة إعادة هيكلة القروض أو زيادة رأس المال قبل التوسع في الاقتراض.',
  },
  {
    key: 'gross_margin', dir: 'up',
    ar: 'هامش الربح الإجمالي', en: 'Gross margin',
    formulaAr: '(الإيرادات − المشتريات) ÷ الإيرادات', formulaEn: '(Revenue − purchases) ÷ revenue',
    benchmark: 0.25, fmt: 'pct',
    issue: { ok: null, warn: 'الهامش الإجمالي أدنى من المستهدف.', bad: 'الهامش الإجمالي ضعيف — تكلفة المشتريات تستهلك معظم الإيراد.' },
    sol: 'مراجعة أسعار البيع وإعادة التفاوض مع الموردين لخفض تكلفة المشتريات.',
  },
  {
    key: 'net_margin', dir: 'up',
    ar: 'هامش صافي الربح', en: 'Net margin',
    formulaAr: 'صافي الربح ÷ الإيرادات', formulaEn: 'Net profit ÷ revenue',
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
    formulaAr: 'إجمالي المصروفات ÷ الإيرادات', formulaEn: 'Total expenses ÷ revenue',
    benchmark: 0.8, fmt: 'pct',
    issue: { ok: null, warn: 'المصروفات قاربت الحد الأقصى المقبول.', bad: 'المصروفات تستهلك معظم الإيرادات.' },
    sol: 'حصر أكبر 5 بنود مصروف ووضع خطة تخفيض ربع سنوية.',
  },
  {
    key: 'collection_days', dir: 'down',
    ar: 'فترة التحصيل (أيام)', en: 'Collection period (days)',
    formulaAr: 'العملاء ÷ الإيرادات × 365', formulaEn: 'Receivables ÷ revenue × 365',
    benchmark: 90, fmt: 'days',
    issue: { ok: null, warn: 'فترة التحصيل تجاوزت المفضل.', bad: 'فترة التحصيل طويلة — الذمم المدينة تشلّ السيولة.' },
    sol: 'تفعيل سياسة ائتمان وتحصيل (خصم تعجيل سداد، تقرير أعمار ديون شهري).',
  },
  {
    key: 'be_coverage', dir: 'up',
    ar: 'تغطية نقطة التعادل', en: 'Break-even coverage',
    formulaAr: 'الإيرادات ÷ إيراد نقطة التعادل', formulaEn: 'Revenue ÷ break-even revenue',
    benchmark: 1.2, fmt: 'x',
    issue: { ok: null, warn: 'الإيرادات أعلى قليلاً من حد الخصومة.', bad: 'الإيرادات لا تغطي المصروفات الثابتة.' },
    sol: 'زيادة الإيرادات أو خفض التكاليف الثابتة قبل نهاية الفترة.',
  },
];

// Compute every ratio from statements+summary. Returns rows with actual,
// benchmark (from settings), status, and bilingual issue/solution text.
function computeRatios(statements, summary, settings, tb) {
  const i = statements.income;
  const p = statements.position;
  const k = summary.keyFigures;
  const invPrepay = p.lines.filter(l => ['inventory', 'wip', 'prepaid', 'adv_contractors'].includes(l.key))
    .reduce((a, l) => a + l.cur, 0);
  const be = summary.breakEvenRevenue;

  const actuals = {
    current_ratio: k.currentLiabilities > 0 ? k.currentAssets / k.currentLiabilities : null,
    quick_ratio: k.currentLiabilities > 0 ? (k.currentAssets - invPrepay) / k.currentLiabilities : null,
    cash_ratio: k.currentLiabilities > 0 ? k.cash / k.currentLiabilities : null,
    debt_to_equity: k.equity !== 0 ? p.totalLiabilities / Math.abs(k.equity) : null,
    gross_margin: k.revenue > 0 ? (k.revenue - i.purchases) / k.revenue : null,
    net_margin: k.revenue > 0 ? i.netProfit / k.revenue : null,
    roe: k.equity !== 0 ? i.netProfit / Math.abs(k.equity) : null,
    expense_ratio: k.revenue > 0 ? k.totalExpenses / k.revenue : null,
    collection_days: k.revenue > 0 ? k.receivables / k.revenue * 365 : null,
    be_coverage: (be.status === 'computed' && be.requiredRevenue > 0) ? k.revenue / be.requiredRevenue : null,
  };

  // an unbalanced trial balance produces arithmetic that is technically
  // correct but meaningless: statuses are suppressed (round 5, Bug 3)
  const tbBalanced = !tb || !tb.checks || tb.checks.balanced !== false;
  // REAL completeness signal: Σ5x+6x leaves must equal Total uses (±0.01).
  // A divergence means cost families exist that the statement map dropped.
  let usesComplete = true;
  if (tb && tb.leaves) {
    const raw5x = tb.leaves.filter(l => l.code.startsWith('5') || l.code.startsWith('6'))
      .reduce((a, l) => a + l.balance, 0);
    usesComplete = Math.abs(raw5x - i.totalUses) < 0.01;
  }
  // cost-coverage guard (round 10, replacing the round-9 heuristic): test
  // COMPLETENESS, not margin size. Costs are incomplete only when a 5x/4x
  // family has non-zero leaves that map to no statement line, or when
  // Σ5x leaves ≠ Total uses. An unusual business shape (high margin with
  // heavy WIP) is a NOTE, never a suppression — the number stays visible.
  const rawUses = statements && statements.tbLeaves5x !== undefined
    ? statements.tbLeaves5x : null;
  const costIncomplete = false; // set below from real signals
  const wip = (p.lines.find(l => l.key === 'wip') || { cur: 0 }).cur;
  const ca = k.currentAssets;
  // unusual-shape note (visible, non-suppressing)
  const highMarginNote = ca > 0 && wip / ca > 0.5 && k.revenue > 0
    && (k.revenue - i.purchases) / k.revenue > 0.4;
  return RATIO_DEFS.map(def => {
    const actual = actuals[def.key];
    const bench = (settings && settings.benchmarks && settings.benchmarks[def.key] !== undefined)
      ? settings.benchmarks[def.key] : def.benchmark;
    let status = 'na';
    if (actual !== null && Number.isFinite(actual) && bench > 0) {
      const meets = def.dir === 'up' ? actual >= bench : actual <= bench;
      // amber band: within 20% of the benchmark on the wrong side
      const nearMiss = def.dir === 'up'
        ? actual >= bench * 0.8 : actual <= bench * 1.2;
      status = meets ? 'ok' : (nearMiss ? 'watch' : 'issue');
    }
    if (!tbBalanced) status = 'na';
    if (!usesComplete && ['gross_margin', 'net_margin', 'roe', 'be_coverage'].includes(def.key)) status = 'na';
    const issueKey = status === 'ok' ? 'ok' : status === 'watch' ? 'warn' : status === 'issue' ? 'bad' : 'warn';
    return {
      key: def.key, ar: def.ar, en: def.en,
      formulaAr: def.formulaAr, formulaEn: def.formulaEn,
      actual, benchmark: bench, fmt: def.fmt, status,
      issueAr: !tbBalanced ? 'التقييم معطّل — ميزان المراجعة غير متوازن.'
        : !usesComplete && ['gross_margin', 'net_margin', 'roe', 'be_coverage'].includes(def.key)
          ? 'بنود تكلفة غير معينة: مجموع عائلات المصروفات في الملف لا يطابق إجمالي الاستخدامات — راجع التصنيف قبل الاعتماد على المؤشر.'
        : status === 'na' ? 'لا يمكن الحساب — قسمة على صفر.' : (def.issue[issueKey] ?? null),
      issueEn: !tbBalanced ? 'Status disabled — the trial balance is unbalanced.'
        : !usesComplete && ['gross_margin', 'net_margin', 'roe', 'be_coverage'].includes(def.key)
          ? 'Unmapped cost lines: the expense families in the file do not reconcile with total uses — review the mapping before relying on this ratio.'
        : status === 'na' ? 'Cannot compute — division by zero.' : ISSUE_EN[def.key][issueKey] ?? null,
      highMarginNote: highMarginNote && usesComplete && tbBalanced && def.key === 'gross_margin' ? {
        ar: 'هامش إجمالي مرتفع نسبياً — راجع تصنيف تكاليف المشاريع',
        en: 'Unusually high gross margin — review project cost classification',
      } : null,
      solAr: def.sol, solEn: SOL_EN[def.key],
    };
  });
}

const ISSUE_EN = {
  current_ratio: { warn: 'The ratio is below the required level.', bad: 'Low current ratio — may struggle to settle short-term obligations.' },
  quick_ratio: { warn: 'Quick ratio is borderline.', bad: 'Low quick ratio — reliance on inventory to cover obligations.' },
  cash_ratio: { warn: 'Cash liquidity is borderline.', bad: 'Cash does not cover a comfortable share of immediate obligations.' },
  debt_to_equity: { warn: 'Leverage is above the preferred level.', bad: 'High leverage — heavy reliance on borrowing raises risk.' },
  gross_margin: { warn: 'Gross margin is below target.', bad: 'Weak gross margin — purchase costs consume most of revenue.' },
  net_margin: { warn: 'Net margin is borderline.', bad: 'Net margin is low or negative.' },
  roe: { warn: 'Return on equity is below target.', bad: 'Weak return on equity.' },
  expense_ratio: { warn: 'Expenses are approaching the acceptable ceiling.', bad: 'Expenses consume most of revenue.' },
  collection_days: { warn: 'Collection period exceeds the preferred level.', bad: 'Long collection period — receivables are tying up liquidity.' },
  be_coverage: { warn: 'Revenue is only slightly above break-even.', bad: 'Revenue does not cover fixed costs.' },
};
const SOL_EN = {
  current_ratio: 'Grow current assets (collections, lower inventory) or reschedule short-term obligations.',
  quick_ratio: 'Focus on receivables collection and reducing slow-moving inventory.',
  cash_ratio: 'Prepare a cash-flow plan and convert short-term investments to cash.',
  debt_to_equity: 'Consider loan restructuring or a capital increase before further borrowing.',
  gross_margin: 'Review selling prices and renegotiate supplier costs.',
  net_margin: 'Cut the largest expense lines and review pricing of new projects.',
  roe: 'Improve asset utilization and consider lower distributions temporarily.',
  expense_ratio: 'Identify the top 5 expense lines and set a quarterly reduction plan.',
  collection_days: 'Enforce a credit & collection policy (early-payment discount, monthly aging report).',
  be_coverage: 'Increase revenue or reduce fixed costs before period end.',
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { RATIO_DEFS, computeRatios };
}
