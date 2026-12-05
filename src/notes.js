// MIZAN v8 notes engine: 21 notes matching 1-to-1 the exact line items of
// the financial position statement and the income statement, plus the
// Fixed Assets & Accumulated Depreciation roll-forward schedule (Note 5).
//
// The 21 notes:
//   1  النقد لدى البنوك           banks        (BS line 1)
//   2  العملاء (ذمم مدينة)        receivables  (BS line 2)
//   3  أعمال تحت التنفيذ          wip          (BS line 3)
//   4  ذمم وأرصدة مدينة أخرى      other_debit  (BS line 4)
//   5  صافي الأصول الثابتة        fixed_assets — roll-forward schedule
//   6  استثمارات عقارية           inv_re       (BS line 6)
//   7  الاستثمار في صناديق عقارية  inv_funds    (BS line 7)
//   8  أطراف ذات علاقة — أرصدة مدينة  related_dr (BS line 8)
//   9  الموردون                   suppliers    (BS line 9)
//   10 سحوبات على المكشوف         overdraft    (BS line 10)
//   11 ذمم وأرصدة دائنة أخرى      other_credit (BS line 11)
//   12 أطراف ذات علاقة — أرصدة دائنة  related_cr (BS line 12)
//   13 قروض طويلة الأجل           loans_lt     (BS line 13)
//   14 مخصصات منافع نهاية الخدمة   emp_prov     (BS line 14)
//   15 التزام خسائر الاستثمار     inv_loss     (BS line 15)
//   16 إجمالي الإيرادات           revenue + rent_rev (IS)
//   17 تكلفة النشاط والمشتريات    purchases    (IS)
//   18 مصاريف التشغيل             op_exp       (IS)
//   19 مصاريف إدارية وعمومية      admin_exp    (IS)
//   20 مصاريف دعاية وإعلان        advertising  (IS)
//   21 مصاريف تمويل               financing    (IS)

if ((typeof V8_LINES === 'undefined') && typeof require !== 'undefined') {
  var m8n = require('./mapping.js');
  var V8_LINES_N = m8n.V8_LINES;
}

// Asset classes for the Note 5 roll-forward (synthetic ledger carries cost
// under 121* sub-codes; the class is inferred from the account name).
const FA_CLASSES = [
  { key: 'vehicles',  ar: 'السيارات', en: 'Vehicles', match: /سيارات|vehicles/i },
  { key: 'furniture', ar: 'الأثاث والمفشنات', en: 'Furniture and furnishings', match: /أثاث|مفشنات|مفروشات|furniture/i },
  { key: 'tools',     ar: 'العدد والأدوات', en: 'Tools and equipment', match: /عدد|أدوات|tools/i },
  { key: 'computers', ar: 'كمبيوترات وطابعات', en: 'Computers and printers', match: /كمبيوتر|حاسب|طابعات|computer|printer/i },
  { key: 'buildings', ar: 'الأراضي والمباني', en: 'Land and buildings', match: /أرض|مبنى|مباني|land|building/i },
];
const FA_TOTAL = { key: 'total', ar: 'الإجمالي', en: 'Total', match: null };

// Synthetic roll-forward assumptions (the source TB carries closing cost and
// accumulated depreciation only; the movement columns derive from the
// period depreciation expense distributed pro-rata over class cost, with
// additions/disposals = 0 unless the closing cost moved against a zero
// opening — in which case the whole movement books as additions).
function buildFixedAssetSchedule(statements, tb) {
  const fa = statements.position.fixedAssets || { cost: { cur: 0, prev: 0 }, accumDep: { cur: 0, prev: 0 } };
  const leaves = (tb && tb.leaves ? tb.leaves : [])
    .filter(l => l.code.startsWith('121'));
  const depLeaves = (tb && tb.leaves ? tb.leaves : [])
    .filter(l => l.code.startsWith('213'));
  // period depreciation = the movement in accumulated depreciation (the v8
  // income statement books 53* into operating costs, so the 213* movement is
  // the reliable depreciation signal)
  const periodDep = depLeaves.reduce((a, l) => a + (l.balance - l.prev), 0) || 0;

  const rows = [];
  let any = false;
  for (const cls of FA_CLASSES) {
    const clsLeaves = leaves.filter(l => cls.match.test(l.name));
    const clsDep = depLeaves.filter(l => cls.match.test(l.name));
    const costCur = clsLeaves.reduce((a, l) => a + l.balance, 0);
    const costPrev = clsLeaves.reduce((a, l) => a + l.prev, 0);
    // accumulated depreciation is stored credit-negative; the roll-forward
    // presents positive depreciation magnitudes (Opening + Period − Disposals
    // = Closing) and NBV = closing cost − closing depreciation
    const depCur = -clsDep.reduce((a, l) => a + l.balance, 0);
    const depPrev = -clsDep.reduce((a, l) => a + l.prev, 0);
    if (costCur === 0 && costPrev === 0 && depCur === 0 && depPrev === 0) continue;
    any = true;
    // pro-rata share of the period depreciation over class cost
    const share = fa.cost.cur > 0 ? costCur / fa.cost.cur : 0;
    const depr = Math.abs(periodDep) * share;
    // additions: closing cost above opening books as additions; disposals
    const additions = Math.max(0, costCur - costPrev);
    const disposals = Math.max(0, costPrev - costCur);
    const depDisposals = 0;
    rows.push({
      cls,
      openingCost: costPrev, additions, disposals, closingCost: costCur,
      openingDep: depPrev, periodDepreciation: depr, depDisposals, closingDep: depCur,
      netBookValue: costCur - depCur,
    });
  }
  if (!any) return null;
  const total = {
    cls: FA_TOTAL,
    openingCost: rows.reduce((a, r) => a + r.openingCost, 0),
    additions: rows.reduce((a, r) => a + r.additions, 0),
    disposals: rows.reduce((a, r) => a + r.disposals, 0),
    closingCost: rows.reduce((a, r) => a + r.closingCost, 0),
    openingDep: rows.reduce((a, r) => a + r.openingDep, 0),
    periodDepreciation: rows.reduce((a, r) => a + r.periodDepreciation, 0),
    depDisposals: rows.reduce((a, r) => a + r.depDisposals, 0),
    closingDep: rows.reduce((a, r) => a + r.closingDep, 0),
    netBookValue: rows.reduce((a, r) => a + r.netBookValue, 0),
  };
  return { rows, total };
}

// Build the 21 notes from the statement model. Each note references the exact
// statement line it explains (1-to-1 with BS & IS line items).
function buildNotes(statements, tb, lang) {
  const L = (typeof V8_LINES !== 'undefined') ? V8_LINES
    : (typeof V8_LINES_N !== 'undefined' ? V8_LINES_N : null);
  const p = statements.position;
  const inc = statements.income;
  const items = statements.noteItems || {};
  const find = key => (p.lines.find(l => l.key === key) || inc.lines.find(l => l.key === key)) || { cur: 0, prev: 0 };

  const lineTotal = (key, field) => {
    const l = find(key);
    return field === 'prev' ? (l.prev ?? 0) : (l.cur ?? 0);
  };

  const notes = [];
  const add = (num, key, title, detail) => {
    notes.push({
      num, key,
      ar: `${num}. ${title.ar}`, en: `${num}. ${title.en}`,
      lineAr: title.ar, lineEn: title.en,
      current: lineTotal(key, 'cur'),
      previous: lineTotal(key, 'prev'),
      items: detail.items || [],
      schedule: detail.schedule || null,
      breakdown: detail.breakdown || null,
    });
  };

  const detail = key => ({ items: (items[key] || []).map(i => ({ ...i })) });
  const empty = { items: [] };

  // ---- Notes 1–4: current assets ----
  add(1, 'banks', L.banks, detail('banks'));
  add(2, 'receivables', L.receivables, detail('receivables'));
  add(3, 'wip', L.wip, detail('wip'));
  add(4, 'other_debit', L.other_debit, detail('other_debit'));
  // ---- Note 5: fixed assets roll-forward ----
  add(5, 'fixed_assets', L.fixed_assets, { schedule: buildFixedAssetSchedule(statements, tb) });
  // ---- Notes 6–8: non-current assets ----
  add(6, 'inv_re', L.inv_re, detail('inv_re'));
  add(7, 'inv_funds', L.inv_funds, detail('inv_funds'));
  add(8, 'related_dr', L.related_dr, detail('related_dr'));
  // ---- Notes 9–11: current liabilities ----
  add(9, 'suppliers', L.suppliers, detail('suppliers'));
  add(10, 'overdraft', L.overdraft, detail('overdraft'));
  add(11, 'other_credit', L.other_credit, detail('other_credit'));
  // ---- Notes 12–15: non-current liabilities ----
  add(12, 'related_cr', L.related_cr, detail('related_cr'));
  add(13, 'loans_lt', L.loans_lt, detail('loans_lt'));
  add(14, 'emp_prov', L.emp_prov, detail('emp_prov'));
  add(15, 'inv_loss', L.inv_loss, detail('inv_loss'));
  // ---- Note 16: revenue (aggregate of the two revenue lines) ----
  {
    const revItems = [
      ...(items.revenue || []),
      ...(items.rent_rev || []),
    ];
    add(16, 'revenue', { ar: 'إجمالي الإيرادات', en: 'Total revenue' },
      { items: revItems.map(i => ({ ...i })),
        breakdown: [
          { ar: L.revenue.ar, en: L.revenue.en, cur: lineTotal('revenue', 'cur'), prev: lineTotal('revenue', 'prev') },
          { ar: L.rent_rev.ar, en: L.rent_rev.en, cur: lineTotal('rent_rev', 'cur'), prev: lineTotal('rent_rev', 'prev') },
        ] });
  }
  // ---- Notes 17–21: the five expense notes ----
  add(17, 'purchases', L.purchases, detail('purchases'));
  add(18, 'op_exp', L.op_exp, detail('op_exp'));
  add(19, 'admin_exp', L.admin_exp, detail('admin_exp'));
  add(20, 'advertising', L.advertising, detail('advertising'));
  add(21, 'financing', L.financing, detail('financing'));

  return notes;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { buildNotes, buildFixedAssetSchedule, FA_CLASSES };
}
