// MIZAN v8 ratio engine: liquidity, profitability, activity, and bank
// leverage sections, default benchmarks (user-overridable via settings),
// status bands, and a dynamic, data-driven Financial Narrative & Diagnostic
// Engine. Every issue/solution text is built from the actual computed
// figures — exact coverage multiples, prior-period comparisons, multiples
// vs. the bank benchmark, and balance-sheet-aware action items for BOTH
// compliant and non-compliant rows. Pure deterministic JS — no external
// AI service.
//
// Spec v8 > RATIOS & BANK LEVERAGE:
//   Activity: معدل دوران المخزون/أعمال تحت التنفيذ (purchases/WIP),
//             فترة تحصيل الذمم المدينة ((Debit AR / Revenue) × 365)
//   Bank leverage: Debt-to-Assets (≤65%), Debt-to-Equity (≤2.00x),
//             Equity Multiplier (≤3.00x), LT Debt/Equity (≤1.50x)

const RATIO_SECTIONS = [
  {
    key: 'liquidity',
    ar: 'أولاً: نسب السيولة قصيرة الأجل', en: 'I. Short-term liquidity ratios',
    ratios: [
      {
        key: 'current_ratio', dir: 'up',
        ar: 'نسبة التداول', en: 'Current ratio',
        formulaAr: 'الأصول المتداولة ÷ الخصوم المتداولة', formulaEn: 'Current assets ÷ current liabilities',
        benchmark: 1.5, fmt: 'x',
      },
      {
        key: 'quick_ratio', dir: 'up',
        ar: 'النسبة السريعة', en: 'Quick ratio',
        formulaAr: '(النقد والبنوك + العملاء) ÷ الخصوم المتداولة', formulaEn: '(Cash & banks + receivables) ÷ current liabilities',
        benchmark: 1.0, fmt: 'x',
      },
      {
        key: 'cash_ratio', dir: 'up',
        ar: 'نسبة النقدية', en: 'Cash ratio',
        formulaAr: '(النقد والبنوك) ÷ الخصوم المتداولة', formulaEn: '(Cash & banks) ÷ current liabilities',
        benchmark: 0.2, fmt: 'x',
      },
    ],
  },
  {
    key: 'activity',
    ar: 'ثانياً: نسب كفاءة النشاط ودوران رأس المال العامل', en: 'II. Activity efficiency & working-capital turnover ratios',
    ratios: [
      {
        key: 'wip_turnover', dir: 'up',
        ar: 'معدل دوران المخزون / أعمال تحت التنفيذ', en: 'Inventory / WIP turnover',
        formulaAr: 'تكلفة النشاط والمشتريات ÷ أعمال تحت التنفيذ', formulaEn: 'Cost of activity & purchases ÷ WIP',
        benchmark: 0.5, fmt: 'x',
      },
      {
        key: 'collection_days', dir: 'down',
        ar: 'فترة تحصيل الذمم المدينة بالأيام', en: 'Receivables collection period (days)',
        formulaAr: '(العملاء ÷ إجمالي الإيرادات) × 365', formulaEn: '(Debit AR ÷ total revenue) × 365',
        benchmark: 90, fmt: 'days',
      },
    ],
  },
  {
    key: 'leverage',
    ar: 'ثالثاً: نسب الرافعة المالية والملاءة البنكية', en: 'III. Financial leverage & bank solvency ratios',
    ratios: [
      {
        key: 'debt_to_assets', dir: 'down',
        ar: 'نسبة إجمالي الديون إلى الأصول', en: 'Debt-to-assets',
        formulaAr: 'إجمالي الالتزامات ÷ إجمالي الأصول', formulaEn: 'Total liabilities ÷ total assets',
        benchmark: 0.65, fmt: 'pct',
      },
      {
        key: 'debt_to_equity', dir: 'down',
        ar: 'نسبة المديونية إلى حقوق الملكية', en: 'Debt-to-equity',
        formulaAr: 'إجمالي الالتزامات ÷ حقوق الملكية', formulaEn: 'Total liabilities ÷ equity',
        benchmark: 2.0, fmt: 'x',
      },
      {
        key: 'equity_multiplier', dir: 'down',
        ar: 'مضاعف حقوق الملكية', en: 'Equity multiplier',
        formulaAr: 'إجمالي الأصول ÷ حقوق الملكية', formulaEn: 'Total assets ÷ equity',
        benchmark: 3.0, fmt: 'x',
      },
      {
        key: 'lt_debt_to_equity', dir: 'down',
        ar: 'القروض طويلة الأجل إلى حقوق الملكية', en: 'Long-term debt to equity',
        formulaAr: 'القروض طويلة الأجل ÷ حقوق الملكية', formulaEn: 'Long-term loans ÷ equity',
        benchmark: 1.5, fmt: 'x',
      },
    ],
  },
  {
    key: 'profitability',
    ar: 'رابعاً: نسب الربحية والكفاءة التشغيلية', en: 'IV. Profitability & operating efficiency ratios',
    ratios: [
      {
        key: 'gross_margin', dir: 'up',
        ar: 'هامش الربح الإجمالي', en: 'Gross margin',
        formulaAr: 'مجمل الربح ÷ الإيرادات', formulaEn: 'Gross profit ÷ revenue',
        benchmark: 0.25, fmt: 'pct',
      },
      {
        key: 'net_margin', dir: 'up',
        ar: 'هامش صافي الربح', en: 'Net margin',
        formulaAr: 'صافي ربح الفترة ÷ الإيرادات', formulaEn: 'Net profit ÷ revenue',
        benchmark: 0.05, fmt: 'pct',
      },
      {
        key: 'roe', dir: 'up',
        ar: 'العائد على حقوق الملكية', en: 'Return on equity',
        formulaAr: 'صافي الربح ÷ حقوق الملكية', formulaEn: 'Net profit ÷ equity',
        benchmark: 0.08, fmt: 'pct',
      },
      {
        key: 'expense_ratio', dir: 'down',
        ar: 'المصروفات إلى الإيرادات', en: 'Expense-to-revenue',
        formulaAr: 'إجمالي التكاليف والمصروفات ÷ الإيرادات', formulaEn: 'Total costs & expenses ÷ revenue',
        benchmark: 0.8, fmt: 'pct',
      },
    ],
  },
];

// Flat list (used by the export and the pixel-matrix chart).
const RATIO_DEFS = RATIO_SECTIONS.flatMap(s => s.ratios);

// ============================================================================
// FINANCIAL NARRATIVE & DIAGNOSTIC ENGINE (pure deterministic JS)
// ----------------------------------------------------------------------------
// Template builders that inject the actual computed numbers, prior-period
// comparisons, multiples vs. the bank benchmark, and balance-sheet-aware
// action items. Bilingual (ar/en); every text works for BOTH compliant
// (سليم) and non-compliant (متابعة/مشكلة) rows.
// ============================================================================

const fmtX = v => (Number.isFinite(v) ? v.toFixed(2) : '—');
const _fmtRatioPct = v => (Number.isFinite(v) ? (v * 100).toFixed(1) : '—');
const fmtDays = v => (Number.isFinite(v) ? String(Math.round(v)) : '—');
const fmtM = v => {
  if (!Number.isFinite(v)) return '—';
  const n = Math.abs(v);
  const sign = v < 0 ? '−' : '';
  if (n >= 1e6) return `${sign}${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${sign}${(n / 1e3).toFixed(1)}K`;
  return `${sign}${n.toFixed(0)}`;
};
const fmtFull = v => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(v);

// value formatted per the ratio's own unit
const fmtBy = (v, f) => f === 'pct' ? _fmtRatioPct(v) + '%' : f === 'days' ? fmtDays(v) : fmtX(v) + 'x';

// trend clause comparing current vs prior, e.g. "ارتفاعاً من 2.60x في الفترة السابقة"
const trendAr = (cur, prev, f) => {
  if (!Number.isFinite(cur) || !Number.isFinite(prev)) return '';
  if (Math.abs(cur - prev) < 1e-9) return `مستقرة عند ${fmtBy(prev, f)}`;
  return cur > prev
    ? `مرتفعة عن ${fmtBy(prev, f)} في الفترة السابقة`
    : `منخفضة عن ${fmtBy(prev, f)} في الفترة السابقة`;
};
const trendEn = (cur, prev, f) => {
  if (!Number.isFinite(cur) || !Number.isFinite(prev)) return '';
  if (Math.abs(cur - prev) < 1e-9) return `stable at ${fmtBy(prev, f)}`;
  return cur > prev ? `up from ${fmtBy(prev, f)} prior` : `down from ${fmtBy(prev, f)} prior`;
};

// gap multiple vs benchmark: "1.44 ضعف المعيار" / "0.71x of benchmark"
const gapMultAr = (cur, bench) => (Number.isFinite(cur) && bench ? (cur / bench).toFixed(2) : '—');
const gapMultEn = (cur, bench) => (Number.isFinite(cur) && bench ? (cur / bench).toFixed(2) : '—');

// sign-aware direction word for "meets/exceeds/trails"
const meetsAr = (dir, ok) => dir === 'up'
  ? (ok ? 'تتجاوز المعيار' : 'أدنى من المعيار')
  : (ok ? 'ضمن حد المعيار' : 'تتجاوز حد المعيار');
const meetsEn = (dir, ok) => dir === 'up'
  ? (ok ? 'exceeds the benchmark' : 'trails the benchmark')
  : (ok ? 'is within the benchmark ceiling' : 'exceeds the benchmark ceiling');

// Sentence for the prior-period comparison; empty when no prior data.
const priorClauseAr = (cur, prev, f) => {
  if (!Number.isFinite(prev)) return '';
  if (Math.abs(cur - prev) < 1e-9) return `، ${trendAr(cur, prev, f)}`;
  return `، ${trendAr(cur, prev, f)} (فرق ${fmtBy(Math.abs(cur - prev), f)})`;
};
const priorClauseEn = (cur, prev, f) => {
  if (!Number.isFinite(prev)) return '';
  if (Math.abs(cur - prev) < 1e-9) return `, ${trendEn(cur, prev, f)}`;
  return `, ${trendEn(cur, prev, f)} (delta ${fmtBy(Math.abs(cur - prev), f)})`;
};

// The engine: builds { issueAr, issueEn, solAr, solEn } from live figures.
// ctx.cur / ctx.prev / ctx.fig are the per-period figure bundles (fig also
// carries overdraft, cash, loans, invRe, suppliers, wip… so action items can
// name exact balance-sheet amounts).
function narrativeFor(def, status, actual, prior, bench, fig, figPrev, lang) {
  const f = def.fmt;
  const key = def.key;
  const ok = status === 'ok';
  const watch = status === 'watch';
  const overdraft = fig.overdraft || 0;
  const hasPrior = Number.isFinite(prior);

  // ---------- issueAr / issueEn (financial interpretation) ----------
  let issueAr, issueEn;

  switch (key) {
    case 'current_ratio':
      issueAr = `تغطي الأصول المتداولة (${fmtM(fig.ca)} ريال) الخصوم المتداولة (${fmtM(fig.cl)} ريال) بمعدل ${fmtX(actual)}x — ${meetsAr('up', ok)} البنكي ${fmtX(bench)}x بفارق ${(actual - bench).toFixed(2)}x${priorClauseAr(actual, prior, f)}. ${ok
        ? (overdraft > 0
          ? `التغطية مريحة رغم وجود سحب على المكشوف بمقدار ${fmtM(overdraft)} ريال ضمن الخصوم المتداولة.`
          : 'التغطية مريحة ولا توجد ضغوط على الالتزامات قصيرة الأجل.')
        : `فجوة ${fmtM((bench * fig.cl) - fig.ca)} ريال في الأصول المتداولة لبلوغ مستوى التغطية المطلوب.`}`;
      issueEn = `Current assets (${fmtM(fig.ca)}) cover current liabilities (${fmtM(fig.cl)}) at ${fmtX(actual)}x — ${meetsEn('up', ok)} of ${fmtX(bench)}x by ${(actual - bench).toFixed(2)}x${priorClauseEn(actual, prior, f)}. ${ok
        ? (overdraft > 0
          ? `Coverage is comfortable despite a ${fmtM(overdraft)} bank overdraft inside current liabilities.`
          : 'Coverage is comfortable with no short-term obligation pressure.')
        : `A ${fmtM((bench * fig.cl) - fig.ca)} gap in current assets is needed to reach the required coverage.`}`;
      break;

    case 'quick_ratio':
      issueAr = `الأصول السريعة (نقد وبنوك ${fmtM(fig.cash)} ريال + عملاء ${fmtM(fig.ar)} ريال = ${fmtM(fig.cash + fig.ar)} ريال) تغطي ${_fmtRatioPct(actual)}% من الخصوم المتداولة (${fmtM(fig.cl)} ريال) بنسبة ${fmtX(actual)}x مقابل معيار ${fmtX(bench)}x${priorClauseAr(actual, prior, f)}. ${ok
        ? 'الاعتماد على النقد والذمم المدينة كافٍ لسداد الالتزامات الفورية دون المخزون.'
        : `ضغط سيولة من الدفعات المقدمة للموردين وأعمال تحت التنفيذ (${fmtM(fig.wip)} ريال) المطلوب تحويلها لتحصيل سريع — يلزم تعزيز سريع بمقدار ${fmtM((bench * fig.cl) - (fig.cash + fig.ar))} ريال.`}`;
      issueEn = `Quick assets (cash & banks ${fmtM(fig.cash)} + receivables ${fmtM(fig.ar)} = ${fmtM(fig.cash + fig.ar)}) cover ${_fmtRatioPct(actual)}% of current liabilities (${fmtM(fig.cl)}) at ${fmtX(actual)}x vs the ${fmtX(bench)}x benchmark${priorClauseEn(actual, prior, f)}. ${ok
        ? 'Cash and receivables are sufficient to settle immediate obligations without relying on inventory.'
        : `Liquidity pressure from supplier advances and WIP (${fmtM(fig.wip)}) that must convert to cash — a ${fmtM((bench * fig.cl) - (fig.cash + fig.ar))} boost is required.`}`;
      break;

    case 'cash_ratio':
      issueAr = `النقد والبنوك (${fmtM(fig.cash)} ريال) يغطي ${_fmtRatioPct(actual)}% من الخصوم المتداولة (${fmtM(fig.cl)} ريال) بنسبة ${fmtX(actual)}x — ${meetsAr('up', ok)} البنكي ${_fmtRatioPct(bench)}%${priorClauseAr(actual, prior, f)}. ${ok
        ? (overdraft > 0
          ? `التغطية النقدية مريحة مع مراعاة سحب مكشوف قائم بمقدار ${fmtM(overdraft)} ريال.`
          : 'التغطية النقدية الفورية مريحة.')
        : `الفجوة النقدية الفورية ${fmtM((bench * fig.cl) - fig.cash)} ريال لبلوغ الحد الأدنى للتغطية الفورية.`}`;
      issueEn = `Cash & banks (${fmtM(fig.cash)}) cover ${_fmtRatioPct(actual)}% of current liabilities (${fmtM(fig.cl)}) at ${fmtX(actual)}x — ${meetsEn('up', ok)} of ${_fmtRatioPct(bench)}%${priorClauseEn(actual, prior, f)}. ${ok
        ? (overdraft > 0
          ? `Cash coverage is comfortable noting an outstanding overdraft of ${fmtM(overdraft)}.`
          : 'Immediate cash coverage is comfortable.')
        : `An immediate cash gap of ${fmtM((bench * fig.cl) - fig.cash)} against the minimum coverage floor.`}`;
      break;

    case 'wip_turnover':
      issueAr = `تكلفة النشاط والمشتريات (${fmtM(fig.purchases)} ريال) مقابل أعمال تحت التنفيذ (${fmtM(fig.wip)} ريال) بدوران ${fmtX(actual)}x — أي أن WIP يتجدد كل ${(12 / (actual || 1)).toFixed(1)} شهراً تقريباً${priorClauseAr(actual, prior, f)}، مقابل معيار ${fmtX(bench)}x. ${ok
        ? 'رأس المال العامل يتحول بمعدل كافٍ يخدم دورة التشغيل.'
        : `رأس مال مجمّد بمقدار ${fmtM(fig.wip)} ريال في أعمال تحت التنفيذ — كل بطء 0.1x في الدوران يعطل ${fmtM(fig.wip * 0.1)} ريال تقريباً من التدفق.`}`;
      issueEn = `Activity cost and purchases (${fmtM(fig.purchases)}) against WIP (${fmtM(fig.wip)}) gives a turnover of ${fmtX(actual)}x — WIP renews roughly every ${(12 / (actual || 1)).toFixed(1)} months${priorClauseEn(actual, prior, f)}, vs the ${fmtX(bench)}x benchmark. ${ok
        ? 'Working capital cycles fast enough to serve operations.'
        : `${fmtM(fig.wip)} of capital is locked in WIP — each 0.1x of slower turnover idles roughly ${fmtM(fig.wip * 0.1)} of flow.`}`;
      break;

    case 'collection_days':
      issueAr = `الذمم المدينة (${fmtM(fig.ar)} ريال) تمثل ${_fmtRatioPct(fig.rev > 0 ? fig.ar / fig.rev : null)}% من الإيرادات (${fmtM(fig.rev)} ريال) بفترة تحصيل ${fmtDays(actual)} يوماً${priorClauseAr(actual, prior, f)}، مقابل حد ${fmtDays(bench)} يوماً — ${meetsAr('down', ok)}. ${ok
        ? 'دورة التحصيل تسمح بتمويل التشغيل دون ضغط.'
        : `تأخر التحصيل ${fmtDays(actual - bench)} يوماً عن الحد يجمّد نقدية تقديرية ${fmtM((fig.ar / 365) * (actual - bench))} ريال.`}`;
      issueEn = `Receivables (${fmtM(fig.ar)}) equal ${_fmtRatioPct(fig.rev > 0 ? fig.ar / fig.rev : null)}% of revenue (${fmtM(fig.rev)}) with a ${fmtDays(actual)}-day collection period${priorClauseEn(actual, prior, f)}, against the ${fmtDays(bench)}-day limit — ${meetsEn('down', ok)}. ${ok
        ? 'The collection cycle funds operations without pressure.'
        : `Collecting ${fmtDays(actual - bench)} days beyond the limit freezes an estimated ${fmtM((fig.ar / 365) * (actual - bench))} of cash.`}`;
      break;

    case 'debt_to_assets':
      issueAr = `إجمالي الالتزامات (${fmtM(fig.liab)} ريال) يمول ${_fmtRatioPct(actual)}% من إجمالي الأصول (${fmtM(fig.ta)} ريال) مقابل سقف ${_fmtRatioPct(bench)}%${priorClauseAr(actual, prior, f)} — ${meetsAr('down', ok)} بهامش ${_fmtRatioPct(bench - actual)}%. ${ok
        ? 'هيكل التمويل يحقق الملاءة المطلوبة وفق سياسات الائتمان.'
        : (watch
          ? `تجاوز تقديري ${fmtM((actual - bench) * fig.ta)} ريال من الالتزامات فوق الحد البنكي — متابعة قبل أي اقتراض جديد.`
          : `التمويل مثقل بالاقتراض: يلزم خفض الالتزامات أو زيادة الأصول بمقدار ${fmtM((actual - bench) * fig.ta)} ريال لبلوغ السقف.`)}`;
      issueEn = `Total liabilities (${fmtM(fig.liab)}) fund ${_fmtRatioPct(actual)}% of total assets (${fmtM(fig.ta)}) against the ${_fmtRatioPct(bench)}% ceiling${priorClauseEn(actual, prior, f)} — ${meetsEn('down', ok)} with a ${_fmtRatioPct(bench - actual)}% margin. ${ok
        ? 'The funding structure meets the required solvency under credit policy.'
        : (watch
          ? `Roughly ${fmtM((actual - bench) * fig.ta)} of liabilities sit above the bank ceiling — monitor before any new borrowing.`
          : `Debt-heavy funding: reduce liabilities or add ${fmtM((actual - bench) * fig.ta)} of assets to reach the ceiling.`)}`;
      break;

    case 'debt_to_equity':
      issueAr = `كل ريال حقوق ملكية (${fmtM(fig.eq)} ريال) يقابله ${fmtX(actual)} ريال التزامات مقابل معيار ${fmtX(bench)}x${priorClauseAr(actual, prior, f)} — ${meetsAr('down', ok)} بفارق ${(bench - actual).toFixed(2)}x. ${ok
        ? `الاعتماد على الاقتراض محدود: حقوق الملكية تغطي ${_fmtRatioPct(fig.eq / (fig.eq + fig.liab))}% من هيكل التمويل.`
        : `الفجوة ${fmtM((actual - bench) * Math.abs(fig.eq))} ريال من حقوق الملكية (أو خفض مكافئ في الالتزامات) لإعادة المديونية للحد البنكي.`}`;
      issueEn = `Every riyal of equity (${fmtM(fig.eq)}) carries ${fmtX(actual)} of liabilities vs the ${fmtX(bench)}x benchmark${priorClauseEn(actual, prior, f)} — ${meetsEn('down', ok)} by ${(bench - actual).toFixed(2)}x. ${ok
        ? `Reliance on borrowing is contained: equity funds ${_fmtRatioPct(fig.eq / (fig.eq + fig.liab))}% of the structure.`
        : `A ${fmtM((actual - bench) * Math.abs(fig.eq))} equity injection (or equivalent liability reduction) restores the bank limit.`}`;
      break;

    case 'equity_multiplier':
      issueAr = `الأصول البالغة ${fmtM(fig.ta)} ريال مُموّلة بمضاعف ${fmtX(actual)}x من حقوق الملكية (${fmtM(fig.eq)} ريال) مقابل معيار ${fmtX(bench)}x${priorClauseAr(actual, prior, f)} — ${meetsAr('down', ok)}. ${ok
        ? `كل ريال ملكية يدير ${fmtX(actual)}x من الأصول — كفاءة توظيف جيدة دون مخاطرة رافعة.`
        : (watch
          ? 'الرافعة تقترب من الحد البنكي — ضبط أي توسع تمويلي جديد.'
          : `هيكل التمويل شديد الاعتماد على الدين: يلزم ضخ ${fmtM(fig.ta / bench - Math.abs(fig.eq))} ريال حقوق ملكية لخفض المضاعف إلى ${fmtX(bench)}x.`)}`;
      issueEn = `Assets of ${fmtM(fig.ta)} are leveraged ${fmtX(actual)}x off equity (${fmtM(fig.eq)}) vs the ${fmtX(bench)}x benchmark${priorClauseEn(actual, prior, f)} — ${meetsEn('down', ok)}. ${ok
        ? `Each riyal of equity drives ${fmtX(actual)}x of assets — good deployment without leverage risk.`
        : (watch
          ? 'Leverage is approaching the bank limit — control any new financing expansion.'
          : `The funding structure leans on debt: inject ${fmtM(fig.ta / bench - Math.abs(fig.eq))} of equity to bring the multiplier to ${fmtX(bench)}x.`)}`;
      break;

    case 'lt_debt_to_equity':
      issueAr = `القروض طويلة الأجل (${fmtM(fig.loans)} ريال) تعادل ${fmtX(actual)}x من حقوق الملكية (${fmtM(fig.eq)} ريال) مقابل حد ${fmtX(bench)}x${priorClauseAr(actual, prior, f)} — ${meetsAr('down', ok)} بفارق ${(bench - actual).toFixed(2)}x. ${ok
        ? `خدمة القروض مدعومة بتدفقات ${fig.invRe > 0 ? `الاستثمارات العقارية (${fmtM(fig.invRe)} ريال)` : 'التشغيل'} وقدرة ملائية كافية.`
        : `الفجوة ${fmtM((actual - bench) * Math.abs(fig.eq))} ريال: جدولة سداد أسرع أو تحويل جزء من القروض لتمويل مالك/شريك.`}`;
      issueEn = `Long-term loans (${fmtM(fig.loans)}) stand at ${fmtX(actual)}x of equity (${fmtM(fig.eq)}) vs the ${fmtX(bench)}x limit${priorClauseEn(actual, prior, f)} — ${meetsEn('down', ok)} by ${(bench - actual).toFixed(2)}x. ${ok
        ? `Loan service is supported by ${fig.invRe > 0 ? `investment-property cash flows (${fmtM(fig.invRe)})` : 'operating flows'} and adequate solvency.`
        : `A ${fmtM((actual - bench) * Math.abs(fig.eq))} gap: accelerate repayment or convert part of the loans to owner/partner financing.`}`;
      break;

    case 'gross_margin':
      issueAr = `مجمل الربح ${fmtM(fig.grossProfit)} ريال من إيرادات ${fmtM(fig.rev)} ريال بهامش ${_fmtRatioPct(actual)}%${priorClauseAr(actual, prior, f)} — ${meetsAr('up', ok)} البنكي ${_fmtRatioPct(bench)}% بـ ${gapMultAr(actual, bench)}x من قيمته. ${ok
        ? `كل 100 ريال مبيعات تحقق ${fmtFull((fig.grossProfit / (fig.rev || 1)) * 100)} ريال قبل المصاريف — تسعير وتكلفة تحت السيطرة.`
        : `تكلفة النشاط تستهلك ${_fmtRatioPct(1 - actual)}% من الإيراد; الوصول للمعيار يتطلب رفع الهامش ${_fmtRatioPct(bench - actual)} (نحو ${fmtM((bench - actual) * fig.rev)} ريال).`}`;
      issueEn = `Gross profit of ${fmtM(fig.grossProfit)} on revenue of ${fmtM(fig.rev)} yields a ${_fmtRatioPct(actual)}% margin${priorClauseEn(actual, prior, f)} — ${meetsEn('up', ok)} of ${_fmtRatioPct(bench)}% at ${gapMultEn(actual, bench)}x its level. ${ok
        ? `Every 100 of sales earns ${fmtFull((fig.grossProfit / (fig.rev || 1)) * 100)} before expenses — pricing and cost are under control.`
        : `Cost of activity consumes ${_fmtRatioPct(1 - actual)}% of revenue; meeting the benchmark needs a ${_fmtRatioPct(bench - actual)} margin lift (≈${fmtM((bench - actual) * fig.rev)}).`}`;
      break;

    case 'net_margin':
      issueAr = `صافي الربح ${fmtM(fig.netProfit)} ريال من إيرادات ${fmtM(fig.rev)} ريال بهامش ${_fmtRatioPct(actual)}%${priorClauseAr(actual, prior, f)} — ${meetsAr('up', ok)} المستهدف ${_fmtRatioPct(bench)}% بـ ${gapMultAr(actual, bench)}x من قيمته. ${ok
        ? `ربحية صافية قوية تحافظ عليها المتابعة الدورية لأكبر بنود المصروف.`
        : (watch
          ? 'الهامش الصافي على الحد — ضبط المصاريف الإدارية والتمويلية قبل انعكاسه.'
          : `الوصول للمستهدف يتطلب تحسين النتيجة بمقدار ${fmtM((bench - actual) * fig.rev)} ريال (خفض مصاريف أو رفع إيراد مكافئ).`)}`;
      issueEn = `Net profit of ${fmtM(fig.netProfit)} on revenue of ${fmtM(fig.rev)} gives a ${_fmtRatioPct(actual)}% margin${priorClauseEn(actual, prior, f)} — ${meetsEn('up', ok)} of the ${_fmtRatioPct(bench)}% target at ${gapMultEn(actual, bench)}x its level. ${ok
        ? `Strong net profitability; keep periodic review of the largest expense lines.`
        : (watch
          ? 'Net margin is borderline — control admin and financing costs before they bite.'
          : `Meeting the target needs a ${fmtM((bench - actual) * fig.rev)} result improvement (cost cuts or equivalent revenue).`)}`;
      break;

    case 'roe':
      issueAr = `صافي الربح ${fmtM(fig.netProfit)} ريال على حقوق ملكية ${fmtM(fig.eq)} ريال يحقق عائداً ${_fmtRatioPct(actual)}%${priorClauseAr(actual, prior, f)} — ${meetsAr('up', ok)} المستهدف ${_fmtRatioPct(bench)}% بـ ${gapMultAr(actual, bench)}x من قيمته. ${ok
        ? `كل 100 ريال ملكية تولد ${fmtFull((fig.netProfit / (Math.abs(fig.eq) || 1)) * 100)} ريال ربحاً سنوياً — جاذبية استثمارية محتفظ بها.`
        : `تحسين العائد يتطلب رفع النتيجة ${fmtM((bench - actual) * Math.abs(fig.eq))} ريال أو خفض قاعدة الملكية غير المُشغّلة.`}`;
      issueEn = `Net profit of ${fmtM(fig.netProfit)} on equity of ${fmtM(fig.eq)} delivers a ${_fmtRatioPct(actual)}% return${priorClauseEn(actual, prior, f)} — ${meetsEn('up', ok)} of the ${_fmtRatioPct(bench)}% target at ${gapMultEn(actual, bench)}x its level. ${ok
        ? `Every 100 of equity generates ${fmtFull((fig.netProfit / (Math.abs(fig.eq) || 1)) * 100)} of annual profit — investment appeal retained.`
        : `Improving the return needs ${fmtM((bench - actual) * Math.abs(fig.eq))} more profit or redeploying idle equity.`}`;
      break;

    case 'expense_ratio':
      issueAr = `إجمالي التكاليف والمصروفات ${fmtM(fig.totalUses)} ريال يستهلك ${_fmtRatioPct(actual)}% من الإيرادات (${fmtM(fig.rev)} ريال) مقابل حد ${_fmtRatioPct(bench)}%${priorClauseAr(actual, prior, f)} — ${meetsAr('down', ok)}. ${ok
        ? `كل 100 ريال إيراد يذهب ${fmtFull(actual * 100)} ريال تكاليف — كفاءة تشغيلية محترمة.`
        : `الفائض فوق الحد ${fmtM((actual - bench) * fig.rev)} ريال: أكبر بندي مصروف هما ${fmtM(fig.cogs)} ريال تكلفة نشاط و ${fmtM(fig.belowGross)} ريال مصاريف أخرى.`}`;
      issueEn = `Total costs & expenses of ${fmtM(fig.totalUses)} consume ${_fmtRatioPct(actual)}% of revenue (${fmtM(fig.rev)}) vs the ${_fmtRatioPct(bench)}% ceiling${priorClauseEn(actual, prior, f)} — ${meetsEn('down', ok)}. ${ok
        ? `Every 100 of revenue spends ${fmtFull(actual * 100)} on costs — respectable operating efficiency.`
        : `${fmtM((actual - bench) * fig.rev)} above the ceiling: the two largest lines are ${fmtM(fig.cogs)} activity cost and ${fmtM(fig.belowGross)} other expenses.`}`;
      break;

    default:
      issueAr = `القيمة الحالية ${fmtBy(actual, f)} مقابل معيار ${fmtBy(bench, f)}${priorClauseAr(actual, prior, f)}.`;
      issueEn = `Current value ${fmtBy(actual, f)} against benchmark ${fmtBy(bench, f)}${priorClauseEn(actual, prior, f)}.`;
  }

  // ---------- solAr / solEn (executive action) ----------
  let solAr, solEn;

  switch (key) {
    case 'current_ratio':
      if (ok && overdraft > 0) {
        solAr = `تسوية السحب على المكشوف (${fmtM(overdraft)} ريال) من فائض النقد والبنوك (${fmtM(fig.cash)} ريال) لخفض كلفة التمويل قصير الأجل مع إبقاء التغطية فوق ${fmtX(bench)}x.`;
        solEn = `Settle the bank overdraft (${fmtM(overdraft)}) from excess cash (${fmtM(fig.cash)}) to cut short-term funding cost while keeping coverage above ${fmtX(bench)}x.`;
      } else if (ok) {
        solAr = `الحفاظ على التغطية عبر تخصيص الفائض النقدي (${fmtM(fig.cash - overdraft)} ريال) لجدول سداد ملزم يُراجع شهرياً.`;
        solEn = `Maintain coverage by committing excess cash (${fmtM(fig.cash - overdraft)}) to a monthly-reviewed payment schedule.`;
      } else {
        solAr = `تحصيل ${fmtM(fig.ar)} ريال ذمم مدينة وتسريع دوران ${fmtM(fig.wip)} ريال أعمال تحت التنفيذ، أو جدولة ${fmtM(fig.cl)} ريال التزامات متداولة مع البنوك والموردين.`;
        solEn = `Collect ${fmtM(fig.ar)} of receivables, accelerate ${fmtM(fig.wip)} of WIP turnover, or reschedule ${fmtM(fig.cl)} of current liabilities with banks and suppliers.`;
      }
      break;

    case 'quick_ratio':
      if (ok) {
        solAr = `إبقاء نسبة النقد والذمم المتداولة فوق ${fmtX(bench)}x مع مراقبة أعمار ${fmtM(fig.ar)} ريال العملاء شهرياً.`;
        solEn = `Keep cash and quick receivables above ${fmtX(bench)}x with monthly aging review of the ${fmtM(fig.ar)} receivables book.`;
      } else {
        solAr = `خطة تحصيل عاجلة للعملاء (${fmtM(fig.ar)} ريال) مع تسريع فوترة أعمال تحت التنفيذ (${fmtM(fig.wip)} ريال) وتحويل دفعات مقدمة للموردين إلى شروط سداد ممتدة.`;
        solEn = `Urgent collection plan for receivables (${fmtM(fig.ar)}), faster milestone billing of WIP (${fmtM(fig.wip)}), and extending supplier-advance terms.`;
      }
      break;

    case 'cash_ratio':
      if (ok && overdraft > 0) {
        solAr = `استخدام جزء من النقد الفائض لتسوية ${fmtM(overdraft)} ريال سحب على المكشوف مع الإبقاء على تغطية فورية لا تقل عن ${_fmtRatioPct(bench)}%.`;
        solEn = `Use part of the excess cash to clear the ${fmtM(overdraft)} overdraft while keeping immediate coverage at or above ${_fmtRatioPct(bench)}%.`;
      } else if (ok) {
        solAr = `إبقاء حد أدنى نقدية يغطي ${_fmtRatioPct(bench)}% من الخصوم المتداولة (${fmtM(bench * fig.cl)} ريال) في خطة تدفق نقدي ربع سنوية.`;
        solEn = `Hold a minimum cash floor of ${_fmtRatioPct(bench)}% of current liabilities (${fmtM(bench * fig.cl)}) in a quarterly cash-flow plan.`;
      } else {
        solAr = `خطة تدفق نقدي أسبوعية وتحويل ${fmtM((bench * fig.cl) - fig.cash)} ريال من الاستثمارات قصيرة الأجل/تحصيلات سريعة لتغطية الفجوة الفورية.`;
        solEn = `A weekly cash-flow plan and converting ${fmtM((bench * fig.cl) - fig.cash)} from short-term investments/fast collections to cover the immediate gap.`;
      }
      break;

    case 'wip_turnover':
      if (ok) {
        solAr = `مواصلة تسريع الفوترة على مراحل الإنجاز للحفاظ على دوران أعمال تحت التنفيذ فوق ${fmtX(bench)}x.`;
        solEn = `Keep accelerating milestone billing to hold WIP turnover above ${fmtX(bench)}x.`;
      } else {
        solAr = `مراجعة نسب إتمام المشاريع (${fmtM(fig.wip)} ريال أعمال تحت التنفيذ) وتسريع الفوترة على مراحل الإنجاز لتحرير رأس المال المجمّد وتحقيق دوران ${fmtX(bench)}x على الأقل.`;
        solEn = `Review project completion percentages (${fmtM(fig.wip)} of WIP) and accelerate milestone billing to release locked capital and reach at least ${fmtX(bench)}x turnover.`;
      }
      break;

    case 'collection_days':
      if (ok) {
        solAr = `مواصلة سياسة الائتمان والتحصيل الحالية (خصم تعجيل سداد + تقرير أعمار شهري) للحفاظ على الفترة دون ${fmtDays(bench)} يوماً.`;
        solEn = `Keep the current credit and collection policy (early-payment discount + monthly aging) to hold the period under ${fmtDays(bench)} days.`;
      } else {
        solAr = `تفعيل سياسة ائتمان وتحصيل: خصم تعجيل سداد، تقرير أعمار ديون شهري، ومتابعة أكبر أرصدة العملاء — الهدف تقليص الفترة ${fmtDays(actual - bench)} يوماً لتحرير ${fmtM((fig.ar / 365) * (actual - bench))} ريال.`;
        solEn = `Enforce a credit & collection policy: early-payment discount, monthly aging report, and follow-up on the largest customer balances — target cutting ${fmtDays(actual - bench)} days to free ${fmtM((fig.ar / 365) * (actual - bench))} of cash.`;
      }
      break;

    case 'debt_to_assets':
      if (ok) {
        solAr = `الحد الأقصى للاقتراض الجديد دون كسر سقف ${_fmtRatioPct(bench)}% هو ${fmtM(bench * fig.ta - fig.liab)} ريال تقريباً — جدولته على تدفقات التشغيل.`;
        solEn = `Maximum new borrowing before breaking the ${_fmtRatioPct(bench)}% ceiling is about ${fmtM(bench * fig.ta - fig.liab)} — schedule it against operating flows.`;
      } else {
        solAr = `خفض الالتزامات أو زيادة الأصول (أرباح محتجزة/رأس مال) بمقدار ${fmtM((actual - bench) * fig.ta)} ريال، وإيقاف أي اقتراض جديد حتى عودة النسبة دون ${_fmtRatioPct(bench)}%.`;
        solEn = `Reduce liabilities or grow assets (retained earnings/capital) by ${fmtM((actual - bench) * fig.ta)}, and freeze new borrowing until the ratio returns below ${_fmtRatioPct(bench)}%.`;
      }
      break;

    case 'debt_to_equity':
      if (ok) {
        solAr = `قبل أي توسع اقتراضي: حد المديونية الآمن ${fmtX(bench)}x يعني سقف التزامات إجمالي ${fmtM(bench * Math.abs(fig.eq))} ريال (هامش ${fmtM(bench * Math.abs(fig.eq) - fig.liab)} ريال).`;
        solEn = `Before any borrowing expansion: the ${fmtX(bench)}x safe limit implies a total-liability ceiling of ${fmtM(bench * Math.abs(fig.eq))} (headroom ${fmtM(bench * Math.abs(fig.eq) - fig.liab)}).`;
      } else {
        solAr = `دراسة إعادة هيكلة القروض أو زيادة رأس المال بمقدار ${fmtM((actual - bench) * Math.abs(fig.eq))} ريال قبل التوسع في الاقتراض، مع توجيه فائض التدفق النقدي لخفض الدين أولاً.`;
        solEn = `Consider loan restructuring or a capital increase of ${fmtM((actual - bench) * Math.abs(fig.eq))} before further borrowing, directing surplus cash flow to debt reduction first.`;
      }
      break;

    case 'equity_multiplier':
      if (ok) {
        solAr = `الحفاظ على التوازن بين الدين والملكية عند المضاعف الحالي (${fmtX(actual)}x) — أي توسع أصولي بمقدار ${fmtM(1)} ريال يُموّل بنسبة مماثلة.`;
        solEn = `Keep the debt/equity balance at the current multiplier (${fmtX(actual)}x) — fund any asset growth proportionally.`;
      } else {
        solAr = `إعادة توازن هيكل التمويل: ضخ ${fmtM(fig.ta / bench - Math.abs(fig.eq))} ريال حقوق ملكية أو خفض ${fmtM(fig.ta - bench * Math.abs(fig.eq))} ريال من الأصول الممولة بالدين قبل التوسع.`;
        solEn = `Rebalance the funding structure: inject ${fmtM(fig.ta / bench - Math.abs(fig.eq))} of equity or reduce ${fmtM(fig.ta - bench * Math.abs(fig.eq))} of debt-funded assets before expanding.`;
      }
      break;

    case 'lt_debt_to_equity':
      if (ok) {
        solAr = `${fig.invRe > 0 ? `ربط جدول سداد القروض (${fmtM(fig.loans)} ريال) بتدفقات الاستثمارات العقارية (${fmtM(fig.invRe)} ريال) والتشغيل` : `ربط جدول سداد القروض (${fmtM(fig.loans)} ريال) بتدفقات التشغيل`} مع مراجعة نصف سنوية للملاءة.`;
        solEn = `${fig.invRe > 0 ? `Match the loan repayment schedule (${fmtM(fig.loans)}) to investment-property (${fmtM(fig.invRe)}) and operating cash flows` : `Match the loan repayment schedule (${fmtM(fig.loans)}) to operating cash flows`} with a semi-annual solvency review.`;
      } else {
        solAr = `جدولة سداد أسرع للقروض طويلة الأجل (${fmtM(fig.loans)} ريال) مدعومة بتدفقات ${fig.invRe > 0 ? `الاستثمارات العقارية (${fmtM(fig.invRe)} ريال)` : 'التشغيل'}، أو تحويل ${fmtM((actual - bench) * Math.abs(fig.eq))} ريال منها إلى تمويل مالك/شريك.`;
        solEn = `Schedule faster repayment of long-term loans (${fmtM(fig.loans)}) supported by ${fig.invRe > 0 ? `investment-property cash flows (${fmtM(fig.invRe)})` : 'operating flows'}, or convert ${fmtM((actual - bench) * Math.abs(fig.eq))} of them to owner/partner financing.`;
      }
      break;

    case 'gross_margin':
      if (ok) {
        solAr = `تثبيت الهامش الحالي (${_fmtRatioPct(actual)}%) عبر مراجعة سعرية نصف سنوية وإعادة تفاوض مع أكبر الموردين لكل ${fmtM(fig.cogs)} ريال تكلفة.`;
        solEn = `Lock in the current margin (${_fmtRatioPct(actual)}%) via semi-annual pricing reviews and renegotiation with top suppliers on every ${fmtM(fig.cogs)} of cost.`;
      } else {
        solAr = `مراجعة أسعار البيع وإعادة التفاوض مع الموردين لخفض تكلفة النشاط (${fmtM(fig.cogs)} ريال) — كل ${_fmtRatioPct(0.01)} تحسن في الهامش يعادل ${fmtM(0.01 * fig.rev)} ريال.`;
        solEn = `Review selling prices and renegotiate supplier costs (${fmtM(fig.cogs)}) — every ${_fmtRatioPct(0.01)} of margin improvement equals ${fmtM(0.01 * fig.rev)}.`;
      }
      break;

    case 'net_margin':
      if (ok) {
        solAr = `الحفاظ على الهامش الصافي (${_fmtRatioPct(actual)}%) عبر ضبط بنود المصروف الكبرى (${fmtM(fig.belowGross)} ريال مصاريف تحت مجمل الربح) عند أي توسع نشاط.`;
        solEn = `Preserve the net margin (${_fmtRatioPct(actual)}%) by controlling the largest expense lines (${fmtM(fig.belowGross)} below gross profit) during any growth.`;
      } else {
        solAr = `خفض أكبر بنود المصروفات (${fmtM(fig.belowGross)} ريال إدارية وتسويقية وتمويلية) ومراجعة تسعير المشاريع الجديدة — الهدف رفع الهامش ${_fmtRatioPct(Math.abs(bench - actual))} أي ${fmtM(Math.abs(bench - actual) * fig.rev)} ريال.`;
        solEn = `Cut the largest expense lines (${fmtM(fig.belowGross)} admin, marketing, financing) and review new-project pricing — target a ${_fmtRatioPct(Math.abs(bench - actual))} margin lift, i.e. ${fmtM(Math.abs(bench - actual) * fig.rev)}.`;
      }
      break;

    case 'roe':
      if (ok) {
        solAr = `تعزيز العائد (${_fmtRatioPct(actual)}%) بإعادة تشغيل الأصول غير المنتجة في الأنشطة الأعلى ربحية مع دراسة توزيعات متوازنة.`;
        solEn = `Reinforce the return (${_fmtRatioPct(actual)}%) by redeploying under-productive assets into higher-margin activity with balanced distributions.`;
      } else {
        solAr = `تحسين استغلال الأصول لرفع النتيجة بمقدار ${fmtM((bench - actual) * Math.abs(fig.eq))} ريال، مع دراسة توزيعات أقل مؤقتاً لتعزيز النمو ورفع العائد نحو ${_fmtRatioPct(bench)}%.`;
        solEn = `Improve asset utilization to lift profit by ${fmtM((bench - actual) * Math.abs(fig.eq))}, and consider temporarily lower distributions to fund growth toward ${_fmtRatioPct(bench)}%.`;
      }
      break;

    case 'expense_ratio':
      if (ok) {
        solAr = `مواصلة ضبط بنية التكاليف (${fmtM(fig.totalUses)} ريال مقابل ${fmtM(fig.rev)} ريال إيراد) مع لوحة متابعة شهرية لأكبر 5 بنود مصروف.`;
        solEn = `Keep the cost structure (${fmtM(fig.totalUses)} against ${fmtM(fig.rev)} revenue) in check with a monthly dashboard of the top 5 expense lines.`;
      } else {
        solAr = `حصر أكبر 5 بنود مصروف وخطة تخفيض ربع سنوية (${fmtM((actual - bench) * fig.rev)} ريال مطلوبة) مع مراجعة عقود الخدمات المتكررة.`;
        solEn = `Identify the top 5 expense lines and a quarterly reduction plan (${fmtM((actual - bench) * fig.rev)} required), reviewing recurring service contracts.`;
      }
      break;

    default:
      solAr = 'مراجعة حركة البند والتحقق من سبب التغير.';
      solEn = 'Review the line movement and verify the cause.';
  }

  return lang === 'en' ? { issue: issueEn, sol: solEn } : { issue: issueAr, sol: solAr };
}

// Compute every ratio for both periods. settings.benchmarks overrides.
function computeRatios(statements, summary, settings, tb) {
  const inc = statements.income;
  const p = statements.position;
  const k = summary.keyFigures;

  const lineCur = key => (p.lines.find(l => l.key === key) || { cur: 0, prev: 0 });

  // period-specific figure bundles: current uses the live model; prior uses
  // the previous columns of the same lines (spec: compute for both periods)
  const figures = period => {
    const isCur = period === 'cur';
    const ca = isCur ? p.sections.currentAssets.current : p.sections.currentAssets.previous;
    const cl = isCur ? p.sections.currentLiabilities.current : p.sections.currentLiabilities.previous;
    const ncl = isCur ? p.sections.nonCurrentLiabilities.current : p.sections.nonCurrentLiabilities.previous;
    const ta = isCur ? p.totalAssets : p.totalAssetsPrev;
    const eq = isCur ? p.totalEquity : p.totalEquityPrev;
    const liab = isCur ? p.totalLiabilities : p.totalLiabilitiesPrev;
    const rev = isCur ? inc.revenue : inc.revenuePrev;
    const cogs = isCur ? inc.directCosts : inc.prevDirectCosts;
    // v8 label "تكلفة النشاط والمشتريات" is the purchases line (17), not full direct costs
    const purchases = isCur ? inc.purchases : inc.prev.purchases;
    const ar = isCur ? lineCur('receivables').cur : lineCur('receivables').prev;
    const wip = isCur ? lineCur('wip').cur : lineCur('wip').prev;
    const loans = isCur ? lineCur('loans_lt').cur : lineCur('loans_lt').prev;
    const cash = isCur ? lineCur('banks').cur : lineCur('banks').prev;
    const overdraft = isCur ? (lineCur('overdraft').cur || 0) : (lineCur('overdraft').prev || 0);
    const invRe = isCur ? lineCur('inv_re').cur : lineCur('inv_re').prev;
    const grossProfit = rev - cogs;
    const netProfit = isCur ? inc.netProfit : inc.prevNetProfit;
    const belowGross = isCur ? inc.belowGross : inc.prevBelowGross;
    const totalUses = isCur ? inc.totalUses : (inc.prevDirectCosts + inc.prevBelowGross);
    return {
      ca, cl, ncl, ta, eq, liab, rev, cogs, purchases, ar, wip, loans, cash,
      overdraft, invRe, grossProfit, netProfit, belowGross, totalUses,
    };
  };
  const cur = figures('cur');
  const prev = figures('prev');

  const rawActuals = f => ({
    current_ratio: f.cl > 0 ? f.ca / f.cl : null,
    // v8 strict quick ratio: (cash & banks + receivables) / current liabilities
    quick_ratio: f.cl > 0 ? (f.cash + f.ar) / f.cl : null,
    cash_ratio: f.cl > 0 ? f.cash / f.cl : null,
    wip_turnover: f.wip > 0 ? f.purchases / f.wip : null,
    collection_days: f.rev > 0 ? (f.ar / f.rev) * 365 : null,
    debt_to_assets: f.ta > 0 ? f.liab / f.ta : null,
    debt_to_equity: f.eq !== 0 ? f.liab / Math.abs(f.eq) : null,
    equity_multiplier: f.eq !== 0 ? f.ta / Math.abs(f.eq) : null,
    lt_debt_to_equity: f.eq !== 0 ? f.loans / Math.abs(f.eq) : null,
    gross_margin: f.rev > 0 ? f.grossProfit / f.rev : null,
    net_margin: f.rev > 0 ? f.netProfit / f.rev : null,
    roe: f.eq !== 0 ? f.netProfit / Math.abs(f.eq) : null,
    expense_ratio: f.rev > 0 ? f.totalUses / f.rev : null,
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

      let issueAr, issueEn, solAr, solEn;
      if (!tbBalanced) {
        issueAr = 'التقييم معطّل — ميزان المراجعة غير متوازن.';
        issueEn = 'Status disabled — the trial balance is unbalanced.';
        solAr = 'تصحيح اختلال الميزان أولاً ثم إعادة احتساب المؤشرات.';
        solEn = 'Correct the trial balance imbalance first, then recompute the ratios.';
      } else if (status === 'na') {
        issueAr = 'لا يمكن الحساب — قسمة على صفر.';
        issueEn = 'Cannot compute — division by zero.';
        solAr = 'استكمال بيانات الفترة لتمكين احتساب هذا المؤشر.';
        solEn = 'Complete the period data to enable this ratio.';
      } else {
        const arText = narrativeFor(def, status, actual, prior, bench, cur, prev, 'ar');
        const enText = narrativeFor(def, status, actual, prior, bench, cur, prev, 'en');
        issueAr = arText.issue;
        issueEn = enText.issue;
        solAr = arText.sol;
        solEn = enText.sol;
      }
      rows.push({
        key: def.key, section: section.key, sectionAr: section.ar, sectionEn: section.en,
        ar: def.ar, en: def.en,
        formulaAr: def.formulaAr, formulaEn: def.formulaEn,
        actual, previous: prior, benchmark: bench, fmt: def.fmt, status,
        issueAr, issueEn, solAr, solEn,
      });
    }
  }
  return rows;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { RATIO_SECTIONS, RATIO_DEFS, computeRatios, narrativeFor };
}
