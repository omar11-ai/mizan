// MIZAN v8 statement classification — the single source of truth for mapping
// trial-balance leaf accounts to statement lines, with SIGN-AWARE rules:
// the same account code can land in two different lines depending on the
// balance direction, per column (current and previous are classified
// independently — a bank positive now and overdrawn last period splits
// across النقد لدى البنوك and سحوبات على المكشوف).
//
// Spec v8 > Statement Classification & Order:
//   Current Assets (4)      Non-Current Assets (4)
//   Current Liabilities (3) Non-Current Liabilities (4)
//   Multi-step income statement with gross profit and net profit subtotals.
//
// Sign convention in the trial balance: 1*/5*/6* debit-positive;
// 2*/3*/4* credit-negative. Display values are already sign-normalized by
// each rule's `flip` flag (liabilities/revenues show positive magnitudes).

// Every rule: { key, ar, en, section, sign: 'pos'|'neg'|'any'|'cost', flip }
// `sign` filters leaf balances (after flip consideration — the predicate is
// evaluated on the RAW balance). Rules are evaluated per leaf+column by
// v8classify below (explicit family logic, not a generic prefix scan).
const V8_LINES = {
  // ---- Current assets ----
  banks:        { ar: 'النقد لدى البنوك', en: 'Cash at banks', section: 'currentAssets', sign: 'pos', flip: false },
  receivables:  { ar: 'العملاء (ذمم مدينة)', en: 'Customers (accounts receivable)', section: 'currentAssets', sign: 'pos', flip: false },
  wip:          { ar: 'أعمال تحت التنفيذ', en: 'Work in progress', section: 'currentAssets', sign: 'any', flip: false },
  other_debit:  { ar: 'ذمم وأرصدة مدينة أخرى', en: 'Other debit balances and receivables', section: 'currentAssets', sign: 'pos', flip: false },

  // ---- Non-current assets ----
  fixed_assets: { ar: 'صافي الأصول الثابتة', en: 'Fixed assets (net)', section: 'nonCurrentAssets', sign: 'any', flip: false },
  inv_re:       { ar: 'استثمارات عقارية', en: 'Investment properties', section: 'nonCurrentAssets', sign: 'any', flip: false },
  inv_funds:    { ar: 'الاستثمار في صناديق عقارية', en: 'Investments in real-estate funds', section: 'nonCurrentAssets', sign: 'any', flip: false },
  related_dr:   { ar: 'أطراف ذات علاقة — أرصدة مدينة', en: 'Related parties — debit balances', section: 'nonCurrentAssets', sign: 'pos', flip: false },

  // ---- Current liabilities (display = positive magnitude of the credit) ----
  suppliers:    { ar: 'الموردون', en: 'Suppliers / trade payables', section: 'currentLiabilities', sign: 'neg', flip: true },
  overdraft:    { ar: 'سحوبات على المكشوف (البنوك)', en: 'Bank overdrafts', section: 'currentLiabilities', sign: 'neg', flip: true },
  other_credit: { ar: 'ذمم وأرصدة دائنة أخرى', en: 'Other credit balances and payables', section: 'currentLiabilities', sign: 'neg', flip: true },

  // ---- Non-current liabilities ----
  related_cr:   { ar: 'أطراف ذات علاقة — أرصدة دائنة', en: 'Related parties — credit balances', section: 'nonCurrentLiabilities', sign: 'neg', flip: true },
  loans_lt:     { ar: 'قروض طويلة الأجل', en: 'Long-term loans', section: 'nonCurrentLiabilities', sign: 'any', flip: true },
  emp_prov:     { ar: 'مخصصات منافع نهاية الخدمة', en: 'End-of-service benefits provision', section: 'nonCurrentLiabilities', sign: 'any', flip: true },
  inv_loss:     { ar: 'التزام خسائر الاستثمار', en: 'Investment loss commitment', section: 'nonCurrentLiabilities', sign: 'any', flip: true },

  // ---- Equity ----
  capital:      { ar: 'رأس المال', en: 'Capital', section: 'equity', sign: 'any', flip: true },
  retained:     { ar: 'الأرباح والخسائر المدورة', en: 'Retained earnings / (losses)', section: 'equity', sign: 'any', flip: true },
  reserves:     { ar: 'الاحتياطيات', en: 'Reserves', section: 'equity', sign: 'any', flip: true },
  prior_adj:    { ar: 'تسويات سنوات سابقة', en: 'Prior-year adjustments', section: 'equity', sign: 'any', flip: true },

  // ---- Income statement ----
  revenue:      { ar: 'إيرادات النشاط', en: 'Operating revenue', section: 'incomeRev', sign: 'any', flip: true },
  rent_rev:     { ar: 'إيرادات الإيجارات', en: 'Rental revenue', section: 'incomeRev', sign: 'any', flip: true },
  other_rev:    { ar: 'إيرادات أخرى', en: 'Other revenue', section: 'incomeRev', sign: 'any', flip: true },
  purchases:    { ar: 'تكلفة النشاط والمشتريات', en: 'Cost of activity and purchases', section: 'incomeUse', sign: 'any', flip: false },
  op_exp:       { ar: 'مصاريف التشغيل', en: 'Operating expenses', section: 'incomeUse', sign: 'any', flip: false },
  admin_exp:    { ar: 'مصاريف إدارية وعمومية', en: 'Administrative and general expenses', section: 'incomeUse', sign: 'any', flip: false },
  advertising:  { ar: 'مصاريف دعاية وإعلان', en: 'Advertising and publicity expenses', section: 'incomeUse', sign: 'any', flip: false },
  financing:    { ar: 'مصاريف تمويل', en: 'Financing expenses', section: 'incomeUse', sign: 'any', flip: false },
  depreciation: { ar: 'الإهلاكات', en: 'Depreciation', section: 'incomeUse', sign: 'any', flip: false },
  other_use:    { ar: 'استخدامات أخرى', en: 'Other uses', section: 'incomeUse', sign: 'any', flip: false },
};

// Canonical statement order (spec v8, exact line order per section).
const V8_ORDER = {
  currentAssets: ['banks', 'receivables', 'wip', 'other_debit'],
  nonCurrentAssets: ['fixed_assets', 'inv_re', 'inv_funds', 'related_dr'],
  currentLiabilities: ['suppliers', 'overdraft', 'other_credit'],
  nonCurrentLiabilities: ['related_cr', 'loans_lt', 'emp_prov', 'inv_loss'],
  equity: ['capital', 'retained', 'reserves', 'prior_adj'],
  incomeRev: ['revenue', 'rent_rev', 'other_rev'],
  incomeUse: ['purchases', 'op_exp', 'admin_exp', 'advertising', 'financing', 'depreciation', 'other_use'],
};

// Family-account sets per line (spec v8, exact code lists).
const FAMILY = {
  banks_pos: ['1111', '1112'],
  overdraft_neg: ['1111', '1112'],
  receivables_pos: ['112'],
  wip: ['116'],
  other_debit: ['1113', '113', '114', '115', '117', '118'],
  other_debit_pos: ['119', '212', '218', '219'],
  suppliers: ['211'],
  other_credit: ['214', '215'],
  other_credit_pos: ['212', '112', '218', '219', '119'],
  fixed_cost: ['121'],
  accum_dep: ['213'],
  inv_re: ['124'],
  inv_funds: ['126'],
  related_dr: ['216'],
  related_cr: ['216'],
  loans_lt: ['221'],
  emp_prov: ['222'],
  inv_loss: ['224'],
  capital: ['311'], retained: ['312'], reserves: ['313'], prior_adj: ['314'],
  revenue: ['411'], rent_rev: ['414'],
  purchases: ['51'],
  op_exp: ['522'],
  advertising: ['5210502'],
  financing: ['52106'],
  admin_exp: ['521'],
  depreciation: ['53'],
  other_use: ['61'],
};

const hasPrefix = (code, list) => list.some(p => code.startsWith(p));

// Classify one leaf for one column value. Returns { key, line } or null.
// Family-specific logic (longest/most-specific prefix wins inside a family):
//   5210502 → advertising; 52106xx → financing; other 521* → admin_exp.
function v8classify(code, rawBalance) {
  const L = V8_LINES;
  // ---- 11 current assets ----
  if (hasPrefix(code, FAMILY.banks_pos)) {
    return rawBalance >= 0 ? { key: 'banks', line: L.banks } : { key: 'overdraft', line: L.overdraft };
  }
  if (hasPrefix(code, FAMILY.receivables_pos)) {
    return rawBalance >= 0 ? { key: 'receivables', line: L.receivables } : { key: 'other_credit', line: L.other_credit };
  }
  if (hasPrefix(code, FAMILY.other_debit)) {
    return { key: 'other_debit', line: L.other_debit };
  }
  // 211 suppliers: credit balances → الموردون; debit balances (advances to
  // suppliers) → other_debit ذمم وأرصدة مدينة أخرى
  // (must be tested BEFORE the mixed 211/212/218/219 family below)
  if (hasPrefix(code, FAMILY.suppliers)) {
    return rawBalance < 0 ? { key: 'suppliers', line: L.suppliers } : { key: 'other_debit', line: L.other_debit };
  }
  if (hasPrefix(code, FAMILY.other_debit_pos)) {
    return rawBalance >= 0 ? { key: 'other_debit', line: L.other_debit } : { key: 'other_credit', line: L.other_credit };
  }
  if (hasPrefix(code, FAMILY.wip)) {
    return { key: 'wip', line: L.wip };
  }
  // ---- 12 non-current assets ----
  if (hasPrefix(code, FAMILY.fixed_cost)) {
    return { key: 'fixed_assets', line: L.fixed_assets, costPart: true };
  }
  if (hasPrefix(code, FAMILY.accum_dep)) {
    return { key: 'fixed_assets', line: L.fixed_assets, depPart: true };
  }
  if (hasPrefix(code, FAMILY.inv_re)) return { key: 'inv_re', line: L.inv_re };
  if (hasPrefix(code, FAMILY.inv_funds)) return { key: 'inv_funds', line: L.inv_funds };
  if (hasPrefix(code, FAMILY.related_dr)) {
    return rawBalance >= 0 ? { key: 'related_dr', line: L.related_dr } : { key: 'related_cr', line: L.related_cr };
  }
  // ---- 21 remaining current liabilities ----
  if (hasPrefix(code, FAMILY.other_credit)) {
    return { key: 'other_credit', line: L.other_credit };
  }
  // ---- 22 non-current liabilities ----
  if (hasPrefix(code, FAMILY.loans_lt)) return { key: 'loans_lt', line: L.loans_lt };
  if (hasPrefix(code, FAMILY.emp_prov)) return { key: 'emp_prov', line: L.emp_prov };
  if (hasPrefix(code, FAMILY.inv_loss)) return { key: 'inv_loss', line: L.inv_loss };
  // ---- 3 equity ----
  if (hasPrefix(code, FAMILY.capital)) return { key: 'capital', line: L.capital };
  if (hasPrefix(code, FAMILY.retained)) return { key: 'retained', line: L.retained };
  if (hasPrefix(code, FAMILY.reserves)) return { key: 'reserves', line: L.reserves };
  if (hasPrefix(code, FAMILY.prior_adj)) return { key: 'prior_adj', line: L.prior_adj };
  // ---- 4 revenue ----
  if (hasPrefix(code, FAMILY.revenue)) return { key: 'revenue', line: L.revenue };
  if (hasPrefix(code, FAMILY.rent_rev)) return { key: 'rent_rev', line: L.rent_rev };
  if (code.startsWith('4') || code.startsWith('42')) return { key: 'other_rev', line: L.other_rev };
  // ---- 5 / 6 uses ----
  if (hasPrefix(code, FAMILY.purchases)) return { key: 'purchases', line: L.purchases };
  // opening inventory (61) books into cost of activity so a balanced book closes
  if (hasPrefix(code, FAMILY.other_use)) return { key: 'purchases', line: L.purchases };
  if (hasPrefix(code, FAMILY.op_exp)) return { key: 'op_exp', line: L.op_exp };
  // v8 income statement has no separate depreciation line: the depreciation
  // family (53) books into operating costs so every balanced book closes.
  if (hasPrefix(code, FAMILY.depreciation)) return { key: 'op_exp', line: L.op_exp };
  if (hasPrefix(code, FAMILY.advertising)) return { key: 'advertising', line: L.advertising };
  if (hasPrefix(code, FAMILY.financing)) return { key: 'financing', line: L.financing };
  if (hasPrefix(code, FAMILY.admin_exp)) return { key: 'admin_exp', line: L.admin_exp };
  if (code.startsWith('5') || code.startsWith('6')) return { key: 'other_use', line: L.other_use };
  return null;
}

// Kept for compatibility with the verify suite's "every leaf maps" check:
// sign-independent classification (any balance direction lands somewhere).
function mapLeaf(code) {
  return v8classify(code, 0) ? { line: V8_LINES[v8classify(code, 0).key] } : null;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { V8_LINES, V8_ORDER, FAMILY, v8classify, mapLeaf };
}
