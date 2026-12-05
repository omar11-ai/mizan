// Shared 100%-synthetic chart of accounts for MIZAN sample data (v8).
// Fictional company: شركة الأفق للتجارة العامة / Horizon General Trading Co.
// Every account code and label here is invented for this project; nothing
// derives from any real chart of accounts or trial balance.
//
// Sign convention matches the app's expectations (see src/mapping.js):
//   1* assets, 5* / 6* uses  → debit (positive) balances
//   2* liabilities, 3* equity, 4* revenue → credit (negative) balances
// Each entry: [code, Arabic name, English name, prev, end]
// `prev` and `end` are signed leaf balances of a closed book (Σ = 0).

export const COMPANY = {
  ar: 'شركة الأفق للتجارة العامة',
  en: 'Horizon General Trading Co.',
  periodEn: 'Sample period',
  periodAr: 'فترة تجريبية',
};

export const LEAVES = [
  // ---- 11 current assets ----
  ['2162', 'أطراف ذات علاقة - سلفة للشريك', 'Related party — partner advance', 120000.0, 150000.0],
  ['1111', 'الصندوق', 'Cash box', 680000.0, 1294000.0],
  ['111201', 'الحساب الجاري الرئيسي', 'Main checking account', 372000.0, 400000.0],
  ['111202', 'حساب التشغيل', 'Operating account', 300000.0, 265000.0],
  ['1121', 'العملاء - محلي', 'Receivables — local', 520000.0, 611000.0],
  ['1122', 'العملاء - تصدير', 'Receivables — export', 180000.0, 224000.0],
  ['1131', 'ذمم العاملين', 'Staff receivables', 45000.0, 38000.0],
  ['1152', 'مصروفات مدفوعة مقدماً', 'Prepaid expenses', 96000.0, 87500.0],
  ['1154', 'ضريبة القيمة المضافة (مدين)', 'VAT (debit)', 64000.0, 71800.0],
  ['1161', 'أعمال تحت التنفيذ - مشروع المقر', 'Work in progress — HQ project', 840000.0, 995000.0],
  ['1171', 'مخزون بضاعة', 'Inventory — merchandise', 120000.0, 155000.0],
  ['1181', 'أوراق قبض', 'Notes receivable', 90000.0, 105000.0],
  ['1191', 'دفعات مقدمة للمقاولين', 'Advances to contractors', 135000.0, 158000.0],
  // ---- 12 non-current assets ----
  // fixed assets cost: names carry the v8 asset classes (Note 5 roll-forward)
  ['1211', 'سيارات', 'Vehicles', 240000.0, 240000.0],
  ['1212', 'الأثاث والمفروشات', 'Furniture and furnishings', 180000.0, 205000.0],
  ['1213', 'العدد والأدوات', 'Tools and equipment', 95000.0, 95000.0],
  ['1214', 'كمبيوترات وطابعات', 'Computers and printers', 130000.0, 158000.0],
  // accumulated depreciation (contra, credit-negative)
  ['2131', 'مجمع إهلاك السيارات', 'Acc. dep. — vehicles', -105000.0, -125000.0],
  ['2132', 'مجمع إهلاك الأثاث', 'Acc. dep. — furniture', -72000.0, -88000.0],
  ['2133', 'مجمع إهلاك العدد', 'Acc. dep. — tools', -48000.0, -63000.0],
  ['2134', 'مجمع إهلاك الكمبيوترات', 'Acc. dep. — computers', -95000.0, -118000.0],
  ['1241', 'استثمارات عقارية', 'Investment properties', 640000.0, 700000.0],
  ['1261', 'الاستثمار في صناديق عقارية', 'Investments in real-estate funds', 310000.0, 340000.0],
  // ---- 21 current liabilities (credit-negative) ----
  ['2111', 'الموردون', 'Suppliers / trade payables', -610000.0, -742000.0],
  ['212201', 'ذمم دائنة أخرى', 'Other payables', -95000.0, -118500.0],
  ['212202', 'مصاريف مستحقة', 'Accrued expenses', -140000.0, -121300.0],
  ['2141', 'مخصصات', 'Provisions', -60000.0, -55000.0],
  ['2151', 'قرض قصير الأجل', 'Short-term loan', -220000.0, -782000.0],
  ['2181', 'مقاولو الباطن', 'Subcontractors', -88000.0, -96500.0],
  ['2191', 'دفعات مقدمة من العملاء', 'Advances from customers', -110000.0, -132000.0],
  // ---- 22 non-current liabilities ----
  ['2161', 'أطراف ذات علاقة - قرض الشريك', 'Related party — partner loan', -400000.0, -450000.0],
  ['2211', 'قرض طويل الأجل', 'Long-term loan', -800000.0, -710000.0],
  ['2221', 'مخصصات منافع نهاية الخدمة', 'End-of-service benefits provision', -175000.0, -192000.0],
  ['2241', 'التزام خسائر الاستثمار', 'Investment loss commitment', -65000.0, -78000.0],
  // ---- 31 equity ----
  ['3111', 'رأس المال', 'Capital', -2000000.0, -2000000.0],
  ['3121', 'الأرباح والخسائر المدورة', 'Retained earnings', -74000.0, -74000.0],
  // ---- 41 revenue (opens the year at zero) ----
  ['4111', 'إيرادات النشاط', 'Operating revenue', 0.0, -1650000.0],
  ['4141', 'إيرادات الإيجارات', 'Rental revenue', 0.0, -180000.0],
  // ---- 5x expenses ----
  ['5111', 'المشتريات', 'Purchases', 0.0, 720000.0],
  ['5221', 'مصاريف التشغيل', 'Operating expenses', 0.0, 76000.0],
  ['5211', 'رواتب وأجور', 'Salaries and wages', 0.0, 310000.0],
  ['5212', 'إيجارات', 'Rent expense', 0.0, 120000.0],
  ['5213', 'مصاريف إدارية وعمومية أخرى', 'Other admin & general expenses', 0.0, 84500.0],
  ['5210502', 'مصاريف دعاية وإعلان', 'Advertising and publicity expenses', 0.0, 62000.0],
  ['5210601', 'مصاريف تمويل وبنوك', 'Financing and bank charges', 0.0, 41500.0],
  ['5311', 'الإهلاكات', 'Depreciation', 0.0, 69000.0],
  // ---- 3x equity closing plug: years' results carried to reserves ----
  ['3131', 'الاحتياطيات', 'Reserves', 0.0, 0.0],
];

// Deliberate edge-case leaf values for the stress file (same chart, mutated):
export const EDGE_CASES = {
  overdraftAccount: '111201',   // checking account goes negative → overdraft reclass
  unbalancedLeaf: '5213',       // inflated debit → debits ≠ credits (red-flag demo)
  zeroCurrentLiab: /^21/,       // every 21* leaf zeroed → zero-divisor ratio demo
  watchLeaf: '1212',            // isolated +10% line (watch boundary)
  issueLeaf: '1241',            // isolated +30% line (issue boundary)
  negativeAssetLeaf: '1261',    // credit-negative asset (netting demo)
};
