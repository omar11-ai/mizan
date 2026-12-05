// Account-code-prefix → statement line mapping. Bilingual line names.
// Rule order matters: the FIRST matching rule wins, so specific prefixes
// precede generic ones (e.g. 1112 banks before 111 cash-family).
// Implements spec.md > Components (Statement Engine, mapping.js) and
// Parsing & Validation Rules (rule 7: code-prefix matching).

// Each rule: prefix (string match on the account code), statement + line key.
// Statements: 'position' (Financial Position), 'income', 'equity', notes only.
const MAPPING_RULES = [
  // ---- Financial Position: current assets (11*) ----
  { prefix: '111',   stmt: 'position', section: 'currentAssets',  line: 'cash',            ar: 'النقد بالصندوق ولدى البنوك', en: 'Cash at bank and in hand' },
  { prefix: '1112',  stmt: 'position', section: 'currentAssets',  line: 'banks',           ar: 'البنوك', en: 'Banks', note: 'banks' },
  { prefix: '1111',  stmt: 'position', section: 'currentAssets',  line: 'cashbox',         ar: 'الصندوق', en: 'Cash box', note: 'banks' },
  { prefix: '112',   stmt: 'position', section: 'currentAssets',  line: 'receivables',     ar: 'العملاء (ذمم مدينة)', en: 'Receivables', note: 'receivables' },
  { prefix: '1113',  stmt: 'position', section: 'currentAssets',  line: 'staff_adv',       ar: 'عهد الموظفين', en: 'Employee custodies' },
  { prefix: '113',   stmt: 'position', section: 'currentAssets',  line: 'staff_other',     ar: 'ذمم العاملين', en: 'Staff receivables' },
  { prefix: '114',   stmt: 'position', section: 'currentAssets',  line: 'lc_docs',         ar: 'اعتمادات مستندية', en: 'Letters of credit' },
  { prefix: '115',   stmt: 'position', section: 'currentAssets',  line: 'other_recv',      ar: 'ذمم مدينة أخرى', en: 'Other receivables' },
  { prefix: '1152',  stmt: 'position', section: 'currentAssets',  line: 'prepaid',         ar: 'مصروفات مدفوعة مقدماً', en: 'Prepaid expenses' },
  { prefix: '1153',  stmt: 'position', section: 'currentAssets',  line: 'accrued_rev',     ar: 'إيرادات مستحقة', en: 'Accrued revenue' },
  { prefix: '1154',  stmt: 'position', section: 'currentAssets',  line: 'vat_debit',       ar: 'ضريبة القيمة المضافة (مدين)', en: 'VAT (debit)' },
  { prefix: '116',   stmt: 'position', section: 'currentAssets',  line: 'wip',             ar: 'أعمال تحت التنفيذ', en: 'Work in progress', note: 'wip' },
  { prefix: '117',   stmt: 'position', section: 'currentAssets',  line: 'inventory',       ar: 'مخزون عقاري', en: 'Real-estate inventory', note: 'inventory' },
  { prefix: '118',   stmt: 'position', section: 'currentAssets',  line: 'notes_recv',      ar: 'أوراق قبض', en: 'Notes receivable' },
  { prefix: '119',   stmt: 'position', section: 'currentAssets',  line: 'adv_contractors', ar: 'دفعات مقدمة للمقاولين', en: 'Advances to contractors' },

  // ---- Financial Position: non-current assets (12*) ----
  { prefix: '121',   stmt: 'position', section: 'nonCurrentAssets', line: 'fixed_assets',  ar: 'أصول ثابتة (صافي)', en: 'Fixed assets (net)' },
  { prefix: '122',   stmt: 'position', section: 'nonCurrentAssets', line: 'inv_sub',       ar: 'استثمارات في شركات تابعة', en: 'Investments in subsidiaries' },
  { prefix: '123',   stmt: 'position', section: 'nonCurrentAssets', line: 'intangibles',   ar: 'أصول غير ملموسة', en: 'Intangible assets' },
  { prefix: '124',   stmt: 'position', section: 'nonCurrentAssets', line: 'inv_re',        ar: 'استثمارات عقارية', en: 'Investment properties', note: 'inv_re' },
  { prefix: '125',   stmt: 'position', section: 'nonCurrentAssets', line: 'inv_lt',        ar: 'استثمارات مالية طويلة الأجل', en: 'Long-term financial investments' },
  { prefix: '126',   stmt: 'position', section: 'nonCurrentAssets', line: 'inv_funds',     ar: 'الاستثمار في صناديق عقارية', en: 'Investments in real-estate funds' },
  { prefix: '127',   stmt: 'position', section: 'nonCurrentAssets', line: 'other_lt',      ar: 'أصول أخرى طويلة الأجل', en: 'Other non-current assets' },

  // ---- Financial Position: current liabilities (21*) ----
  // (negative in the file; engine flips signs for display)
  { prefix: '211',   stmt: 'position', section: 'currentLiabilities',  line: 'suppliers',   ar: 'الموردون', en: 'Suppliers / trade payables', note: 'suppliers' },
  { prefix: '212',   stmt: 'position', section: 'currentLiabilities',  line: 'other_pay',   ar: 'ذمم دائنة أخرى', en: 'Other payables' },
  { prefix: '213',   stmt: 'position', section: 'nonCurrentAssets',    line: 'accum_dep',   ar: 'مجمع الإهلاك (أصل مقابل)', en: 'Accumulated depreciation (contra-asset)', note: 'accum_dep' },
  { prefix: '214',   stmt: 'position', section: 'currentLiabilities',  line: 'provisions',  ar: 'مخصصات', en: 'Provisions' },
  { prefix: '215',   stmt: 'position', section: 'currentLiabilities',  line: 'loans_st',    ar: 'قروض قصيرة الأجل', en: 'Short-term loans' },
  { prefix: '216',   stmt: 'position', section: 'nonCurrentLiabilities', line: 'related',    ar: 'أطراف ذات علاقة', en: 'Related parties', note: 'related' },
  { prefix: '217',   stmt: 'position', section: 'currentLiabilities',  line: 'loans_st_lt', ar: 'المستحق خلال السنة من القروض طويلة الأجل', en: 'Current portion of long-term loans' },
  { prefix: '218',   stmt: 'position', section: 'currentLiabilities',  line: 'subcontract', ar: 'مقاولو الباطن', en: 'Subcontractors' },
  { prefix: '219',   stmt: 'position', section: 'currentLiabilities',  line: 'adv_customers', ar: 'دفعات مقدمة من العملاء', en: 'Advances from customers' },
  { prefix: '2126',  stmt: 'position', section: 'currentLiabilities',  line: 'unearned',    ar: 'إيرادات محصلة مقدماً', en: 'Unearned revenue' },

  // ---- Financial Position: non-current liabilities (22*) ----
  { prefix: '221',   stmt: 'position', section: 'nonCurrentLiabilities', line: 'loans_lt',  ar: 'قروض طويلة الأجل', en: 'Long-term loans', note: 'loans_lt' },
  { prefix: '222',   stmt: 'position', section: 'nonCurrentLiabilities', line: 'emp_prov',  ar: 'مخصصات الموظفين (منافع نهاية الخدمة)', en: 'Employee end-of-service benefits' },
  { prefix: '223',   stmt: 'position', section: 'nonCurrentLiabilities', line: 'lease_lt',  ar: 'التزامات عقود إيجار طويلة الأجل', en: 'Long-term lease obligations' },
  { prefix: '224',   stmt: 'position', section: 'nonCurrentLiabilities', line: 'inv_loss',  ar: 'التزام خسائر الاستثمار', en: 'Investment loss commitment' },

  // ---- Financial Position: equity (31*) ----
  { prefix: '311',   stmt: 'position', section: 'equity', line: 'capital',   ar: 'رأس المال', en: 'Capital' },
  { prefix: '312',   stmt: 'position', section: 'equity', line: 'retained',  ar: 'الأرباح والخسائر المدورة', en: 'Retained earnings / (losses)' },
  { prefix: '313',   stmt: 'position', section: 'equity', line: 'reserves',  ar: 'الاحتياطيات', en: 'Reserves' },
  { prefix: '314',   stmt: 'position', section: 'equity', line: 'prior_adj', ar: 'تسويات سنوات سابقة', en: 'Prior-year adjustments' },

  // ---- Income statement (41/42 revenue, 51/52/53 uses) ----
  { prefix: '411',   stmt: 'income', line: 'revenue',     ar: 'إيرادات النشاط', en: 'Operating revenue', note: 'revenue' },
  { prefix: '414',   stmt: 'income', line: 'rent_rev',    ar: 'إيرادات الإيجار', en: 'Rental revenue' },
  { prefix: '421',   stmt: 'income', line: 'cap_rev',     ar: 'إيرادات رأسمالية', en: 'Capital gains' },
  { prefix: '422',   stmt: 'income', line: 'other_rev',   ar: 'إيرادات أخرى', en: 'Other revenue' },
  { prefix: '51',    stmt: 'income', line: 'purchases',   ar: 'المشتريات', en: 'Purchases', note: 'purchases' },
  { prefix: '521',   stmt: 'income', line: 'admin_exp',   ar: 'مصاريف إدارية وعمومية', en: 'Administrative & general expenses', note: 'admin_exp' },
  { prefix: '522',   stmt: 'income', line: 'op_exp',      ar: 'مصاريف تشغيلية', en: 'Operating expenses', note: 'op_exp' },
  { prefix: '53',    stmt: 'income', line: 'depreciation', ar: 'الإهلاكات', en: 'Depreciation' },

  // ---- Closing accounts (6*): opening inventory, notes only ----
  { prefix: '61',    stmt: 'income', line: 'opening_inv', ar: 'بضاعة أول المدة', en: 'Opening inventory' },
];

// Map a leaf account to its statement rule. Returns the first rule whose
// prefix is a prefix of the code, with exact-code overrides applied first.
const EXACT_OVERRIDES = [
  // none yet — hook for dad's standard line-item list refinements
];

function mapLeaf(code) {
  for (const r of EXACT_OVERRIDES) if (r.code === code) return MAPPING_RULES.find(m => m.line === r.line);
  // longest-prefix match wins (specific before generic)
  let best = null;
  for (const r of MAPPING_RULES) {
    if (code.startsWith(r.prefix)) {
      if (!best || r.prefix.length > best.prefix.length) best = r;
    }
  }
  return best;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MAPPING_RULES, mapLeaf };
}
