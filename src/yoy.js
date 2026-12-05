// Period-over-period (YoY) analysis — dad's requirement.
// For key statement lines: current vs previous, variance (+/-%), status
// (ok/watch/issue/new/n/a), a deterministic reason naming the top-mover
// leaves, and a paired solution. Implements spec.md >
// Period-over-Period (YoY) Analysis Rules.

// Lines included in the YoY analysis (key figures + major statement lines).
// Line-label overrides for the Comparison sheet (round 9): banks shown
// gross of the separately-listed overdraft must say so, and a net line
// saves the reader from adding gross + overdraft.
const COMPARISON_LABELS = {
  banks: { ar: 'البنوك (إجمالي قبل المكشوف)', en: 'Banks (gross of overdraft)' },
};
const COMPARISON_EXTRA = {
  banks_net: { ar: 'صافي البنوك (بعد المكشوف)', en: 'Net banks (after overdraft)', base: 'banks' },
};

const YOY_LINES = [
  // position lines by key
  'cash', 'banks', 'receivables', 'wip', 'inventory', 'inv_re', 'inv_funds',
  'fixed_assets', 'inv_sub', 'intangibles', 'suppliers', 'related', 'loans_lt', 'overdraft', 'net_profit',
  // income lines by key
  'revenue', 'purchases', 'admin_exp', 'op_exp', 'depreciation',
];

// Fixed per-line-type context phrases and solutions (bilingual). Keyed by
// line key; default falls back to generic movement text.
const REASON_PHRASES = {
  receivables: {
    ar: 'تحول مركز العملاء من {prevSign} إلى {curSign}',
    en: 'Receivables moved from {prevSign} to {curSign}',
  },
  default: {
    ar: 'تغير البند من {prev} إلى {cur}',
    en: 'Line moved from {prev} to {cur}',
  },
};

const SOLUTION_PHRASES = {
  receivables: { ar: 'مراجعة سياسة التحصيل وأعمار الديون؛ والتحقق من أرصدة العملاء الجدد.',
    en: 'Review the collection policy and aging; verify new customer balances.' },
  suppliers: { ar: 'مراجعة جدول السداد مع الموردين الرئيسيين.',
    en: 'Review the repayment schedule with key suppliers.' },
  related: { ar: 'تسوية حسابات الأطراف ذات العلاقة وتوثيقها بمحاضر.',
    en: 'Settle and document related-party balances with minutes.' },
  loans_lt: { ar: 'مراجعة جدول إعادة السداد للقروض وإعادة التقييم عند تغير كبير.',
    en: 'Review the loan repayment schedule; reassess on material change.' },
  inv_re: { ar: 'التحقق من التقييم العادل للاستثمارات العقارية وتوثيق الخسائر/الأرباح.',
    en: 'Verify fair valuation of investment properties and document gains/losses.' },
  inv_funds: { ar: 'تأكيد تصريف الاستثمار واعتماد نتيجة البيع في النتائج.',
    en: 'Confirm the fund disposal and reflect its result in the statements.' },
  cash: { ar: 'إعداد خطة تدفق نقدي للفترة القادمة.',
    en: 'Prepare a cash-flow plan for the coming period.' },
  banks: { ar: 'مراجعة أوضاع الحسابات البنكية والسحب على المكشوف.',
    en: 'Review bank account positions and overdraft usage.' },
  overdraft: { ar: 'خطة سداد السحب على المكشوف بالتنسيق مع البنك.',
    en: 'Plan overdraft repayment in coordination with the bank.' },
  wip: { ar: 'مراجعة نسب إتمام المشاريع تحت التنفيذ والاعتمادات المرتبطة بها.',
    en: 'Review project completion percentages and linked billings.' },
  revenue: { ar: 'تحليل مصادر الإيراد ومقارنة الخطة بالفعلي.',
    en: 'Analyze revenue sources; compare plan vs actual.' },
  purchases: { ar: 'مراجعة سياسة الشراء وفرص خفض التكلفة.',
    en: 'Review purchasing policy and cost-reduction opportunities.' },
  admin_exp: { ar: 'حصر أكبر بنود المصروفات الإدارية ووضع خطة ضبط.',
    en: 'Identify the largest admin expense lines and set a control plan.' },
  op_exp: { ar: 'تحليل مصاريف التشغيل مقابل حجم النشاط.',
    en: 'Analyze operating expenses against activity volume.' },
  default: { ar: 'مراجعة حركة البند والتحقق من سبب التغير.',
    en: 'Review the line movement and verify the cause.' },
};

// Compute YoY rows for the key lines. settings.yoy = {watchPct, issuePct,
// materialPct}; materiality floor is a share of total assets.
function computeYoY(statements, tb, settings) {
  const y = (settings && settings.yoy) || { watchPct: 0.10, issuePct: 0.30, materialPct: 0.005 };
  const materiality = Math.abs(statements.position.totalAssets) * (y.materialPct ?? 0.005);
  const p = statements.position;
  const rows = [];

  const allLines = [...p.lines, ...statements.income.lines];
  for (const line of allLines) {
    if (!YOY_LINES.includes(line.key)) continue;
    const cur = line.cur ?? 0;
    const prev = line.prev ?? 0;
    const varianceAbs = cur - prev;
    const variancePct = prev !== 0 ? varianceAbs / Math.abs(prev) : null;

    let status;
    if (prev === 0 && cur === 0) status = 'na';
    else if (prev === 0) status = 'new';
    else if (Math.abs(varianceAbs) < materiality) status = 'ok';
    else if (variancePct !== null) {
      const ap = Math.abs(variancePct);
      if (ap <= (y.watchPct ?? 0.10)) status = 'ok';
      else if (ap <= (y.issuePct ?? 0.30)) status = 'watch';
      else status = 'issue';
    } else status = 'ok';

    // top movers: decompose the line's variance into leaf-level changes
    let topMovers = [];
    if (status === 'watch' || status === 'issue') {
      topMovers = leafMoversFor(line, tb)
        .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
        .slice(0, 3);
    }

    const labelOv = COMPARISON_LABELS[line.key];
  rows.push({
    key: line.key, ar: (labelOv ? labelOv.ar : line.ar), en: (labelOv ? labelOv.en : line.en),
      current: cur, previous: prev,
      varianceAbs, variancePct, status, topMovers,
      materiality,
    });
  }
  // net banks row (round 9): banks gross − overdraft, so the reader cannot
  // double-count the overdraft shown separately
  const banksRow = rows.find(r => r.key === 'banks');
  const odRow = rows.find(r => r.key === 'overdraft');
  if (banksRow && odRow) {
    const net = { ...banksRow,
      key: 'banks_net',
      ar: COMPARISON_EXTRA.banks_net.ar, en: COMPARISON_EXTRA.banks_net.en,
      current: banksRow.current - odRow.current,
      previous: banksRow.previous - odRow.previous,
    };
    net.varianceAbs = net.current - net.previous;
    net.variancePct = net.previous !== 0 ? net.varianceAbs / Math.abs(net.previous) : null;
    net.topMovers = [];
    const idx = rows.findIndex(r => r.key === 'overdraft');
    rows.splice(idx + 1, 0, net);
  }
  // -0.00 normalization (round 9): prior-period zeros must print 0.00, never
  // negative zero
  for (const r of rows) {
    if (Math.abs(r.current) < 0.005) r.current = 0;
    if (Math.abs(r.previous) < 0.005) r.previous = 0;
    if (Math.abs(r.varianceAbs) < 0.005) r.varianceAbs = 0;
  }
  return rows;
}

// Leaf-level changes under the line's account family, using the mapping.
function leafMoversFor(line, tb) {
  // MAPPING_RULES is a classic-script global; under Node, require it.
  const rules = (typeof MAPPING_RULES !== 'undefined')
    ? MAPPING_RULES
    : (require('./mapping.js') || {}).MAPPING_RULES || [];
  const rule = rules.find(r => r.line === line.key);
  if (!rule) return [];
  const leaves = tb.leaves.filter(l => l.code.startsWith(rule.prefix));
  return leaves
    .map(l => ({ code: l.code, name: l.name, change: l.balance - l.prev, prev: l.prev }))
    .filter(m => Math.abs(m.change) > 0.005);
}

// Render helpers for reason/solution text (used by views and the export).
function yoyReason(row, lang) {
  if (row.status === 'na') return lang === 'ar' ? '—' : '—';
  if (row.status === 'new') {
    return lang === 'ar'
      ? 'بند جديد هذه الفترة (لا يوجد رصيد سابق).'
      : 'New this period (no previous balance).';
  }
  if (row.status !== 'watch' && row.status !== 'issue') return '';
  const phrase = REASON_PHRASES[row.key] || REASON_PHRASES.default;
  const fmt = v => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.abs(v));
  let text = (lang === 'ar' ? phrase.ar : phrase.en)
    .replace('{prev}', fmt(row.previous))
    .replace('{cur}', fmt(row.current))
    .replace('{prevSign}', (row.previous < 0 ? '−' : '+') + fmt(row.previous))
    .replace('{curSign}', (row.current < 0 ? '−' : '+') + fmt(row.current));
  if (row.topMovers.length) {
    const m = row.topMovers[0];
    const more = row.topMovers.length > 1
      ? (lang === 'ar' ? ` (+${row.topMovers.length - 1} حسابات أخرى)` : ` (+${row.topMovers.length - 1} more accounts)`)
      : '';
    text += lang === 'ar'
      ? ` — أكبر مسهم: ${m.code} ${m.name.trim()} (${m.change >= 0 ? '+' : '−'}${fmt(m.change)})${more}`
      : ` — top mover: ${m.code} ${m.name.trim()} (${m.change >= 0 ? '+' : '−'}${fmt(m.change)})${more}`;
  }
  return text;
}

function yoySolution(row, lang) {
  if (row.status !== 'watch' && row.status !== 'issue') return '';
  const s = SOLUTION_PHRASES[row.key] || SOLUTION_PHRASES.default;
  return lang === 'ar' ? s.ar : s.en;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { YOY_LINES, computeYoY, yoyReason, yoySolution, leafMoversFor };
}
