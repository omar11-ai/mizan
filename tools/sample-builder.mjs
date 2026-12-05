// Shared builder: turns the synthetic chart of accounts into a 6-column
// trial-balance worksheet (same layout the parser expects: code, name,
// previous balance, debit, credit, current balance + a المجموع totals row).
// Debit/credit columns present the prev→end movement of each leaf; parents
// roll up their rounded leaf values. Both books are closed by construction.
import { COMPANY, LEAVES } from './synthetic-coa.mjs';

const r2 = x => Math.round(x * 100) / 100;

// Generic grouping-level labels (standard chart-of-accounts headings, not
// specific to any real entity's account list).
const PARENT_LABELS = {
  '1': ['الأصول', 'Assets'],
  '11': ['الأصول المتداولة', 'Current assets'],
  '111': ['النقد وما في حكمه', 'Cash and cash equivalents'],
  '1112': ['البنوك', 'Banks'],
  '112': ['العملاء', 'Receivables'],
  '113': ['ذمم العاملين', 'Staff receivables'],
  '115': ['أصول متداولة أخرى', 'Other current assets'],
  '117': ['المخزون', 'Inventory'],
  '118': ['أوراق القبض', 'Notes receivable'],
  '12': ['أصول غير متداولة', 'Non-current assets'],
  '121': ['أصول ثابتة', 'Fixed assets'],
  '122': ['استثمارات طويلة الأجل', 'Long-term investments'],
  '123': ['أصول غير ملموسة', 'Intangible assets'],
  '2': ['الالتزامات', 'Liabilities'],
  '21': ['التزامات متداولة', 'Current liabilities'],
  '211': ['الموردون', 'Suppliers'],
  '212': ['التزامات أخرى', 'Other payables'],
  '2122': ['ذمم دائنة أخرى', 'Other payables detail'],
  '2126': ['إيرادات مقدمة', 'Unearned revenue'],
  '213': ['مجمع الإهلاك', 'Accumulated depreciation'],
  '214': ['مخصصات', 'Provisions'],
  '215': ['قروض قصيرة الأجل', 'Short-term loans'],
  '219': ['دفعات مقدمة', 'Advances from customers'],
  '22': ['التزامات غير متداولة', 'Non-current liabilities'],
  '221': ['قروض طويلة الأجل', 'Long-term loans'],
  '222': ['مخصصات نهاية الخدمة', 'End-of-service benefits'],
  '3': ['حقوق الملكية', 'Equity'],
  '31': ['حقوق الملكية', 'Equity'],
  '311': ['رأس المال', 'Capital'],
  '312': ['الأرباح والخسائر المدورة', 'Retained earnings'],
  '313': ['الاحتياطيات', 'Reserves'],
  '4': ['الإيرادات', 'Revenue'],
  '41': ['إيرادات النشاط', 'Operating revenue'],
  '411': ['إيرادات النشاط', 'Operating revenue'],
  '42': ['إيرادات أخرى', 'Other revenue'],
  '422': ['إيرادات أخرى', 'Other revenue'],
  '5': ['المصاريف', 'Expenses'],
  '51': ['المشتريات', 'Purchases'],
  '511': ['المشتريات', 'Purchases'],
  '52': ['مصاريف التشغيل والإدارة', 'Operating & administrative expenses'],
  '521': ['مصاريف إدارية وعمومية', 'Administrative & general expenses'],
  '522': ['مصاريف تشغيلية', 'Operating expenses'],
  '53': ['الإهلاكات', 'Depreciation'],
  '531': ['الإهلاكات', 'Depreciation'],
  '6': ['حسابات الإقفال', 'Closing accounts'],
  '61': ['بضاعة أول المدة', 'Opening inventory'],
  '611': ['بضاعة أول المدة', 'Opening inventory'],
  '11120': ['حسابات جارية', 'Checking accounts'],
  '21220': ['ذمم دائنة أخرى', 'Other payables detail'],
  '21260': ['إيرادات مقدمة', 'Unearned revenue detail'],
};

// Build row objects from the leaf table (parents are derived by code prefix).
export function buildRows(leafOverrides) {
  const leaves = LEAVES.map(([code, ar, en, prev, end]) => ({
    code, ar, en, leaf: true,
    prev: leafOverrides && leafOverrides[code] ? leafOverrides[code].prev : prev,
    balance: leafOverrides && leafOverrides[code] ? leafOverrides[code].balance : end,
  }));
  const codes = leaves.map(l => l.code);
  const rows = [...leaves];
  for (const l of leaves) {
    // insert parents for every prefix that has no row yet
    for (let len = 1; len < l.code.length; len++) {
      const p = l.code.slice(0, len);
      if (rows.some(r => r.code === p)) continue;
      rows.push({ code: p, ar: null, en: null, leaf: false, prev: 0, balance: 0 });
    }
  }
  // stable order: numeric code sort keeps the tree readable
  rows.sort((a, b) => a.code.localeCompare(b.code));
  const isDebitFamily = c => c.startsWith('1') || c.startsWith('5') || c.startsWith('6');
  // movement presentation for leaves
  for (const r of rows) {
    if (!r.leaf) continue;
    const delta = r2(r.balance - r.prev);
    r.debit = delta >= 0 ? delta : 0;
    r.credit = delta < 0 ? -delta : 0;
  }
  // parent rollups
  for (const r of rows) {
    if (r.leaf) continue;
    r.prev = r2(rows.filter(x => x.leaf && x.code.startsWith(r.code) && x.code !== r.code)
      .reduce((a, x) => a + x.prev, 0));
    r.balance = r2(rows.filter(x => x.leaf && x.code.startsWith(r.code) && x.code !== r.code)
      .reduce((a, x) => a + x.balance, 0));
    r.debit = r2(rows.filter(x => x.leaf && x.code.startsWith(r.code) && x.code !== r.code)
      .reduce((a, x) => a + x.debit, 0));
    r.credit = r2(rows.filter(x => x.leaf && x.code.startsWith(r.code) && x.code !== r.code)
      .reduce((a, x) => a + x.credit, 0));
  }
  return { rows, isDebitFamily };
}

// Produce the AOA for XLSX.utils.aoa_to_sheet (bilingual name cell:
// Arabic primary, English in parentheses — generic labels only).
export function buildAOA(rows) {
  const out = [
    [COMPANY.ar + ' / ' + COMPANY.en],
    ['رقم الحساب', 'اسم الحساب', 'الرصيد السابق', 'مدين', 'دائن', 'الرصيد الحالي'],
  ];
  let sumD = 0, sumC = 0;
  for (const r of rows) {
    const name = r.leaf
      ? `${r.ar} — ${r.en}`
      : (() => { const L = PARENT_LABELS[r.code]; return L ? `${L[0]} — ${L[1]}` : 'مجموعة ' + r.code; })();
    out.push([r.code, name, r.prev.toFixed(2), r.debit.toFixed(2), r.credit.toFixed(2), r.balance.toFixed(2)]);
    if (r.leaf) { sumD += r.debit; sumC += r.credit; }
  }
  out.push(['', 'المجموع', '0.00', r2(sumD).toFixed(2), r2(sumC).toFixed(2), '0.00']);
  return out;
}
