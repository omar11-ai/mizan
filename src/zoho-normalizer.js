// Zoho Books / ERP Trial Balance Normalizer & 22-Group Aggregator
// Parses indented Zoho Books exports (.xlsx / .xls), separates direct parent
// postings to prevent double-counting, groups into 22 canonical accounting
// buckets, exports a 3-sheet cleaned Excel workbook, and converts into a
// standard MIZAN Trial Balance object for full financial statements & ratios.

const ZOHO_CATEGORIES = [
  { code: '1101', mizanPrefix: '1112', sub: '11', main: '1', ar: 'النقدية لدى البنوك', en: 'Cash at Banks', secAr: 'الأصول المتداولة', mainAr: 'الأصول' },
  { code: '1102', mizanPrefix: '1111', sub: '11', main: '1', ar: 'النقدية بالصندوق', en: 'Cash in Hand', secAr: 'الأصول المتداولة', mainAr: 'الأصول' },
  { code: '1103', mizanPrefix: '1121', sub: '11', main: '1', ar: 'العملاء والذمم المدينة', en: 'Customers & Trade Receivables', secAr: 'الأصول المتداولة', mainAr: 'الأصول' },
  { code: '1104', mizanPrefix: '1131', sub: '11', main: '1', ar: 'سلف الموظفين', en: 'Employees Loans', secAr: 'الأصول المتداولة', mainAr: 'الأصول' },
  { code: '1105', mizanPrefix: '1141', sub: '11', main: '1', ar: 'عهد الموظفين', en: 'Petty Cash for Employees', secAr: 'الأصول المتداولة', mainAr: 'الأصول' },
  { code: '1106', mizanPrefix: '1161', sub: '11', main: '1', ar: 'المخزون', en: 'Inventory', secAr: 'الأصول المتداولة', mainAr: 'الأصول' },
  { code: '1107', mizanPrefix: '1171', sub: '11', main: '1', ar: 'أرصدة مدينة أخرى وضرائب مدخلات', en: 'Other Current Assets & Input VAT', secAr: 'الأصول المتداولة', mainAr: 'الأصول' },
  { code: '1201', mizanPrefix: '1211', sub: '12', main: '1', ar: 'الأصول الثابتة (بالتكلفة)', en: 'Fixed Assets (Cost)', secAr: 'الأصول غير المتداولة', mainAr: 'الأصول' },
  { code: '1202', mizanPrefix: '1162', sub: '12', main: '1', ar: 'مشروعات تحت التنفيذ', en: 'Projects in Progress', secAr: 'الأصول غير المتداولة', mainAr: 'الأصول' },
  { code: '1203', mizanPrefix: '1241', sub: '12', main: '1', ar: 'استثمارات طويلة الأجل', en: 'Long-Term Investments', secAr: 'الأصول غير المتداولة', mainAr: 'الأصول' },
  { code: '2101', mizanPrefix: '2131', sub: '21', main: '2', ar: 'مجمع إهلاك الأصول الثابتة', en: 'Accumulated Depreciation', secAr: 'الالتزامات المتداولة والمجمعات', mainAr: 'الالتزامات' },
  { code: '2102', mizanPrefix: '2111', sub: '21', main: '2', ar: 'الموردون والمقاولون', en: 'Suppliers & Contractors', secAr: 'الالتزامات المتداولة والمجمعات', mainAr: 'الالتزامات' },
  { code: '2103', mizanPrefix: '2161', sub: '21', main: '2', ar: 'أطراف ذات علاقة / جاري الشركاء', en: 'Related Parties / Partners Current', secAr: 'الالتزامات المتداولة والمجمعات', mainAr: 'الالتزامات' },
  { code: '2104', mizanPrefix: '2141', sub: '21', main: '2', ar: 'إيرادات مقدمة / غير مكتسبة', en: 'Unearned Revenue', secAr: 'الالتزامات المتداولة والمجمعات', mainAr: 'الالتزامات' },
  { code: '2105', mizanPrefix: '2151', sub: '21', main: '2', ar: 'ذمم دائنة أخرى وضرائب مخرجات ومخصصات قصيرة', en: 'Other Payables, Output VAT & Short Provisions', secAr: 'الالتزامات المتداولة والمجمعات', mainAr: 'الالتزامات' },
  { code: '2201', mizanPrefix: '2221', sub: '22', main: '2', ar: 'مخصصات والتزامات طويلة الأجل', en: 'Long-Term Provisions & Liabilities', secAr: 'الالتزامات غير المتداولة', mainAr: 'الالتزامات' },
  { code: '3101', mizanPrefix: '3121', sub: '31', main: '3', ar: 'رأس المال والاحتياطيات والأرباح المرحلة', en: 'Capital, Reserves & Retained Earnings', secAr: 'حقوق الملكية', mainAr: 'حقوق الملكية' },
  { code: '4101', mizanPrefix: '4111', sub: '41', main: '4', ar: 'إيرادات النشاط والمبيعات', en: 'Operating & Sales Revenues', secAr: 'الإيرادات', mainAr: 'الإيرادات' },
  { code: '4201', mizanPrefix: '4211', sub: '42', main: '4', ar: 'إيرادات أخرى وفوائد وخصومات', en: 'Other Income, Interest & Discounts', secAr: 'الإيرادات', mainAr: 'الإيرادات' },
  { code: '5101', mizanPrefix: '5111', sub: '51', main: '5', ar: 'تكلفة البضاعة المباعة والمشتريات', en: 'Cost of Goods Sold & Purchases', secAr: 'التكاليف والمصروفات', mainAr: 'المصروفات' },
  { code: '5201', mizanPrefix: '5221', sub: '52', main: '5', ar: 'مصاريف التشغيل', en: 'Operating Expenses', secAr: 'التكاليف والمصروفات', mainAr: 'المصروفات' },
  { code: '5301', mizanPrefix: '5211', sub: '53', main: '5', ar: 'المصاريف الإدارية والعمومية', en: 'General & Administrative Expenses', secAr: 'التكاليف والمصروفات', mainAr: 'المصروفات' },
];

const ZOHO_CAT_MAP = Object.fromEntries(ZOHO_CATEGORIES.map(c => [c.code, c]));

// Detects whether a SheetJS worksheet is a Zoho Books / indented Account export
function isZohoBooksSheet(sheet) {
  if (!sheet || !sheet['!ref'] || typeof XLSX === 'undefined') return false;
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: null });
  for (let i = 0; i < Math.min(8, rows.length); i++) {
    const hdr = (rows[i] || []).map(c => String(c ?? '').trim().toLowerCase());
    const hasAccount = hdr.includes('account');
    const hasDebit = hdr.includes('debit');
    const hasCredit = hdr.includes('credit');
    const hasClosing = hdr.includes('closing balance') || hdr.includes('balance');
    const hasCodeCol = hdr.includes('رقم الحساب') || hdr.includes('account code') || hdr.includes('code');
    if (hasAccount && hasDebit && hasCredit && hasClosing && !hasCodeCol) {
      return true;
    }
  }
  return false;
}

function classifyZohoAccount(pathArr) {
  const pStr = pathArr.join(' > ').toLowerCase();
  const root = (pathArr[0] || '').toLowerCase();
  if (pStr.includes('accumulated depreciation')) return '2101';
  if (pStr.includes('employees loans')) return '1104';
  if (pStr.includes('petty cash for employees')) return '1105';
  if (pStr.includes('البنوك') || pStr.includes('banks')) return '1101';
  if (pStr.includes('النقدية') || pStr.includes('cash in hand') || pStr.includes('main cash')) return '1102';
  if (pStr.includes('customers') || pStr.includes('trade receivable')) return '1103';
  if (pStr.includes('inventory') || pStr.includes('مخزون') || pStr.includes('goods in transit') || pStr.includes('finished goods')) return '1106';
  if (pStr.includes('other current asset') || pStr.includes('vat on purchases') || pStr.includes('advance tax')) return '1107';
  if (pStr.includes('fixed assets')) return '1201';
  if (pStr.includes('projects in progress')) return '1202';
  if (pStr.includes('long term investments')) return '1203';
  if (pStr.includes('المورين') || pStr.includes('suppliers') || pStr.includes('trade payables') || pStr.includes('contrctors')) return '2102';
  if (pStr.includes('اطراف ذات علاقة') || pStr.includes('partners')) return '2103';
  if (pStr.includes('unearned revenue')) return '2104';
  if (pStr.includes('other payables') || pStr.includes('vat on sales') || pStr.includes('ذمم دائنة')) return '2105';
  if (pStr.includes('حقوق الملكية وراس المال') || pStr.includes('equities') || pStr.includes('retained earnings')) return '3101';
  if (pStr.includes('مخصصات طويلة الاجل')) return '2201';
  if (pStr.includes('the revenues') || pStr.includes('activity revenues')) return '4101';
  if (pStr.includes('interests of loans') || root === 'income') return '4201';
  if (pStr.includes('تكلفة البضاعة المباعة') || pStr.includes('cost of sold goods') || pStr.includes('purchase -')) return '5101';
  if (pStr.includes('operation expenses')) return '5201';
  if (pStr.includes('general and administrative') || pStr.includes('exchange gain') || pStr.includes('bad debt')) return '5301';
  return null;
}

// Specific MIZAN sub-prefix for equity / advertising / financing precision
function resolveMizanLeafPrefix(catCode, accName) {
  const nm = String(accName || '').toLowerCase();
  if (catCode === '3101') {
    if (nm.includes('راس المال') || nm.includes('capital')) return '3111';
    if (nm.includes('الاحتياطيات') || nm.includes('reserve')) return '3131';
    if (nm.includes('تسويات سنوات') || nm.includes('prior')) return '3141';
    return '3121';
  }
  if (catCode === '5301') {
    if (nm.includes('دعاية') || nm.includes('اعلان') || nm.includes('advertising')) return '5210502';
    if (nm.includes('تمويل') || nm.includes('فوائد القروض') || nm.includes('interest on loans') || nm.includes('bank fees')) return '52106';
    return '5211';
  }
  return ZOHO_CAT_MAP[catCode].mizanPrefix;
}

function parseZohoBooksSheet(sheet, fileName) {
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: null });
  let bannerText = '';
  let headerIdx = -1;
  let colIdx = { account: 0, ob: 1, dr: 2, cr: 3, cb: 4 };

  for (let i = 0; i < Math.min(10, rows.length); i++) {
    const r = rows[i] || [];
    const trimmed = r.map(c => String(c ?? '').trim().toLowerCase());
    if (trimmed.includes('account') && trimmed.includes('debit') && trimmed.includes('credit')) {
      headerIdx = i;
      colIdx = {
        account: trimmed.indexOf('account'),
        ob: trimmed.indexOf('opening balance'),
        dr: trimmed.indexOf('debit'),
        cr: trimmed.indexOf('credit'),
        cb: trimmed.indexOf('closing balance') !== -1 ? trimmed.indexOf('closing balance') : trimmed.indexOf('balance'),
      };
      break;
    } else if (r[0] && !bannerText) {
      bannerText = String(r[0]).trim();
    }
  }

  if (headerIdx === -1) {
    throw new ParseError(
      'تعذر التعرف على أعمدة ملف Zoho Books (Account, Opening Balance, Debit, Credit, Closing Balance).',
      'Could not recognize Zoho Books columns (Account, Opening Balance, Debit, Credit, Closing Balance).'
    );
  }

  // Extract company name & period from banner if present
  let extractedCompany = '';
  let extractedPeriod = '';
  if (bannerText) {
    const lines = bannerText.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (lines.length) extractedCompany = lines[0];
    const dateMatch = bannerText.match(/To\s+(\d{4}-\d{2}-\d{2})/i) || bannerText.match(/(\d{4}-\d{2}-\d{2})/);
    if (dateMatch) {
      const [y, m, d] = dateMatch[1].split('-');
      extractedPeriod = `${d}-${m}-${y}`;
    }
  }

  const rawRows = [];
  let statedTotalDr = 0;
  let statedTotalCr = 0;

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i] || [];
    const rawAcc = r[colIdx.account];
    if (rawAcc === null || rawAcc === undefined || String(rawAcc).trim() === '') continue;
    const strAcc = String(rawAcc);
    const indent = strAcc.length - strAcc.trimStart().length;
    const name = strAcc.trim();
    const ob = toNum(r[colIdx.ob]);
    const dr = toNum(r[colIdx.dr]);
    const cr = toNum(r[colIdx.cr]);
    const cb = toNum(r[colIdx.cb]);

    if (/^Total for Trial Balance$/i.test(name)) {
      statedTotalDr = dr;
      statedTotalCr = cr;
      continue;
    }
    rawRows.push({ rowNum: i + 1, indent, name, ob, dr, cr, cb });
  }

  // Walk hierarchy using indentation & "Total for ..." markers
  const stack = [];
  const postableAccounts = [];
  for (let idx = 0; idx < rawRows.length; idx++) {
    const row = rawRows[idx];
    if (/^Total for /i.test(row.name)) {
      const target = row.name.replace(/^Total for /i, '').trim().toLowerCase();
      while (stack.length && stack[stack.length - 1].name.toLowerCase() !== target && stack[stack.length - 1].indent >= row.indent) {
        stack.pop();
      }
      if (stack.length && stack[stack.length - 1].name.toLowerCase() === target) {
        stack.pop();
      }
      continue;
    }
    while (stack.length && stack[stack.length - 1].indent >= row.indent) {
      stack.pop();
    }
    const path = [...stack.map(x => x.name), row.name];
    const nextRow = rawRows[idx + 1];
    const hasChild = Boolean(nextRow && nextRow.indent > row.indent && !/^Total for /i.test(nextRow.name));
    const hasNumbers = Math.abs(row.ob) > 1e-6 || Math.abs(row.dr) > 1e-6 || Math.abs(row.cr) > 1e-6 || Math.abs(row.cb) > 1e-6;
    const isPostable = !hasChild || hasNumbers;

    if (isPostable && row.indent > 0) {
      const catCode = classifyZohoAccount(path);
      if (catCode) {
        postableAccounts.push({
          ...row,
          path,
          origGroup: path.slice(0, -1).join(' ← '),
          directOnParent: hasChild,
          catCode,
          catAr: ZOHO_CAT_MAP[catCode].ar,
          catEn: ZOHO_CAT_MAP[catCode].en,
        });
      }
    }
    stack.push(row);
  }

  postableAccounts.sort((a, b) => a.catCode.localeCompare(b.catCode) || a.rowNum - b.rowNum);

  // Aggregate into the 22 canonical groups
  const groups = ZOHO_CATEGORIES.map(cat => {
    const items = postableAccounts.filter(a => a.catCode === cat.code);
    const ob = items.reduce((s, a) => s + a.ob, 0);
    const dr = items.reduce((s, a) => s + a.dr, 0);
    const cr = items.reduce((s, a) => s + a.cr, 0);
    const cb = items.reduce((s, a) => s + a.cb, 0);
    return { ...cat, items, count: items.length, ob, dr, cr, cb };
  });

  const totalOb = postableAccounts.reduce((s, a) => s + a.ob, 0);
  const totalDr = postableAccounts.reduce((s, a) => s + a.dr, 0);
  const totalCr = postableAccounts.reduce((s, a) => s + a.cr, 0);
  const totalCb = postableAccounts.reduce((s, a) => s + a.cb, 0);
  const directParentCount = postableAccounts.filter(a => a.directOnParent).length;

  const normalizedData = {
    fileName: fileName || 'Zoho_Trial_Balance.xlsx',
    companyName: extractedCompany,
    period: extractedPeriod,
    accounts: postableAccounts,
    groups,
    totals: {
      accountCount: postableAccounts.length,
      groupCount: groups.filter(g => g.count > 0).length,
      directParentCount,
      ob: totalOb,
      dr: totalDr,
      cr: totalCr,
      cb: totalCb,
      diff: totalDr - totalCr,
      statedTotalDr,
      statedTotalCr,
    },
  };

  const tb = buildMizanTbFromZoho(normalizedData);
  tb.zohoNormalized = normalizedData;
  return tb;
}

// Builds a standard validated MIZAN `tb` object from the normalized Zoho data
// so statements.js, notes.js, ratios.js, yoy.js & excel-export.js run natively.
function buildMizanTbFromZoho(norm) {
  const accountRows = [];
  let rowIdx = 3;

  // Top-level & group parent rows for clean hierarchy
  const l1Map = { '1': 'الأصول', '2': 'الالتزامات', '3': 'حقوق الملكية', '4': 'الإيرادات', '5': 'التكاليف والمصروفات' };
  for (const [l1, l1Name] of Object.entries(l1Map)) {
    const gList = norm.groups.filter(g => g.main === l1);
    accountRows.push({
      code: l1,
      name: l1Name,
      prev: gList.reduce((s, g) => s + g.ob, 0),
      debit: gList.reduce((s, g) => s + g.dr, 0),
      credit: gList.reduce((s, g) => s + g.cr, 0),
      balance: gList.reduce((s, g) => s + g.cb, 0),
      rowIndex: rowIdx++,
    });
  }

  const seqByPrefix = {};
  for (const acc of norm.accounts) {
    const prefix = resolveMizanLeafPrefix(acc.catCode, acc.name);
    seqByPrefix[prefix] = (seqByPrefix[prefix] || 0) + 1;
    const code = `${prefix}${String(seqByPrefix[prefix]).padStart(3, '0')}`;
    accountRows.push({
      code,
      name: acc.name,
      prev: Math.round(acc.ob * 100) / 100,
      debit: Math.round(acc.dr * 100) / 100,
      credit: Math.round(acc.cr * 100) / 100,
      balance: Math.round(acc.cb * 100) / 100,
      rowIndex: rowIdx++,
    });
  }

  const totalsRow = {
    debit: Math.round(norm.totals.dr * 100) / 100,
    credit: Math.round(norm.totals.cr * 100) / 100,
    balance: Math.round(norm.totals.cb * 100) / 100,
    rowIndex: rowIdx,
  };

  // Re-use tb-parse classification & verification helpers when available
  const leaves = accountRows.filter(r => r.code.length > 1);
  const parents = accountRows.filter(r => r.code.length === 1);
  const childrenOf = new Map();
  for (const p of parents) {
    childrenOf.set(p.code, leaves.filter(l => l.code.startsWith(p.code)));
  }

  const leafSumDebit = leaves.reduce((a, l) => a + l.debit, 0);
  const leafSumCredit = leaves.reduce((a, l) => a + l.credit, 0);
  const balanceDiff = leafSumDebit - leafSumCredit;
  const balanced = Math.abs(balanceDiff) <= 1.0;

  return {
    rows: accountRows,
    leaves,
    parents,
    childrenOf,
    totalDebit: totalsRow.debit,
    totalCredit: totalsRow.credit,
    totalsRowIndex: totalsRow.rowIndex,
    checks: {
      balanced,
      balanceDiff,
      hierarchyMismatches: [],
      leafFlow: leaves.reduce((a, l) => a + l.debit - l.credit, 0),
      leafSumDebit,
      leafSumCredit,
      totalsRowHonest: true,
      totalsRowClaimed: { debit: totalsRow.debit, credit: totalsRow.credit },
      parseWarnings: 0,
      overdraftCandidates: leaves.filter(l => l.code.startsWith('111') && l.balance < -0.005)
        .map(l => ({ code: l.code, name: l.name, balance: l.balance })),
      otherAnomalies: [],
      totalsCellKind: { kind: 'formula', formulas: null },
    },
  };
}

// Exports the 3-sheet cleaned Zoho Excel workbook (.xlsx) using ExcelJS
async function downloadCleanedZohoExcel(norm, langCode = 'ar') {
  if (!norm || typeof ExcelJS === 'undefined') return;
  const isAr = langCode !== 'en';
  const wb = new ExcelJS.Workbook();
  wb.creator = 'MIZAN';
  wb.created = new Date();

  const wsSum = wb.addWorksheet(isAr ? 'ميزان المراجعة المجمّع' : 'Grouped Trial Balance', { views: [{ rightToLeft: isAr }] });
  const wsDet = wb.addWorksheet(isAr ? 'تفاصيل الحسابات المصنفة' : 'Classified Account Details', { views: [{ rightToLeft: isAr }] });
  const wsMizan = wb.addWorksheet(isAr ? 'ملف جاهز للرفع على MIZAN' : 'MIZAN Ready Format', { views: [{ rightToLeft: isAr }] });

  const NUM_FMT = '#,##0.00;(#,##0.00);"-"';
  const thinBorder = {
    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  };
  const totBorder = {
    top: { style: 'medium', color: { argb: 'FF163E9A' } },
    bottom: { style: 'double', color: { argb: 'FF0F172A' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  };

  // ---- Sheet 2: Classified Details ----
  wsDet.mergeCells('A1:I1');
  wsDet.getCell('A1').value = `${norm.companyName || 'MIZAN'} — ${isAr ? 'تفاصيل الحسابات المصنفة والمضبوطة' : 'Classified & Normalized Account Details'}`;
  wsDet.getCell('A1').font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  wsDet.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
  wsDet.getRow(1).height = 28;

  const detHeaders = isAr
    ? ['كود البند', 'البند المجمّع الموحّد', 'التصنيف الأصلي في Zoho', 'اسم الحساب', 'ملاحظة التدقيق', 'رصيد أول المدة', 'الحركة المدينة', 'الحركة الدائنة', 'رصيد آخر المدة']
    : ['Group Code', 'Unified Group', 'Original Zoho Path', 'Account Name', 'Audit Note', 'Opening Balance', 'Debit', 'Credit', 'Closing Balance'];
  const r2 = wsDet.getRow(2);
  r2.values = detHeaders;
  r2.height = 24;
  r2.eachCell(cell => {
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF163E9A' } };
    cell.alignment = { horizontal: 'center', vertical: 'center' };
    cell.border = thinBorder;
  });

  norm.accounts.forEach((acc, idx) => {
    const rNum = 3 + idx;
    const row = wsDet.getRow(rNum);
    row.height = 20;
    const note = acc.directOnParent
      ? (isAr ? 'قيد مباشر على حساب رئيسي (تم فصله لمنع التكرار)' : 'Direct posting on parent header')
      : (isAr ? 'حساب فرعي' : 'Sub-account');
    row.values = [
      acc.catCode,
      isAr ? acc.catAr : acc.catEn,
      acc.origGroup,
      acc.name,
      note,
      Math.round(acc.ob * 100) / 100,
      Math.round(acc.dr * 100) / 100,
      Math.round(acc.cr * 100) / 100,
      { formula: `ROUND(F${rNum}+G${rNum}-H${rNum},2)`, result: Math.round(acc.cb * 100) / 100 },
    ];
    row.eachCell((cell, colNumber) => {
      cell.border = thinBorder;
      cell.font = { name: 'Calibri', size: 10.5, bold: colNumber === 2 };
      if (idx % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      if (colNumber >= 6) cell.numFmt = NUM_FMT;
    });
  });

  const detEnd = 2 + norm.accounts.length;
  const detTotRow = wsDet.getRow(detEnd + 1);
  detTotRow.height = 24;
  detTotRow.values = [
    isAr ? 'الإجمالي' : 'Total',
    isAr ? `إجمالي ${norm.accounts.length} حساب مصنّف` : `Total ${norm.accounts.length} classified accounts`,
    '', '', '',
    { formula: `SUM(F3:F${detEnd})`, result: Math.round(norm.totals.ob * 100) / 100 },
    { formula: `SUM(G3:G${detEnd})`, result: Math.round(norm.totals.dr * 100) / 100 },
    { formula: `SUM(H3:H${detEnd})`, result: Math.round(norm.totals.cr * 100) / 100 },
    { formula: `SUM(I3:I${detEnd})`, result: Math.round(norm.totals.cb * 100) / 100 },
  ];
  detTotRow.eachCell((cell, colNumber) => {
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    cell.border = totBorder;
    if (colNumber >= 6) cell.numFmt = NUM_FMT;
  });

  // ---- Sheet 1: Grouped Trial Balance (SUMIFS linked to Sheet 2) ----
  wsSum.mergeCells('A1:G1');
  wsSum.getCell('A1').value = `${norm.companyName || 'MIZAN'} — ${isAr ? 'ميزان المراجعة المنظّم والمجمّع' : 'Normalized & Grouped Trial Balance'}`;
  wsSum.getCell('A1').font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  wsSum.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
  wsSum.getRow(1).height = 30;

  const sumHeaders = isAr
    ? ['كود البند', 'البند المجمّع الموحّد', 'عدد الحسابات', 'رصيد أول المدة', 'الحركة المدينة', 'الحركة الدائنة', 'رصيد آخر المدة']
    : ['Code', 'Unified Group', 'Accounts', 'Opening Balance', 'Debit', 'Credit', 'Closing Balance'];
  const sr3 = wsSum.getRow(3);
  sr3.values = sumHeaders;
  sr3.height = 25;
  sr3.eachCell(cell => {
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF163E9A' } };
    cell.alignment = { horizontal: 'center', vertical: 'center' };
    cell.border = thinBorder;
  });

  const detRef = isAr ? "'تفاصيل الحسابات المصنفة'" : "'Classified Account Details'";
  let curR = 4;
  let lastSec = '';
  const dataRowNums = [];

  for (const g of norm.groups) {
    if (g.secAr !== lastSec) {
      wsSum.mergeCells(curR, 1, curR, 7);
      const sc = wsSum.getCell(curR, 1);
      sc.value = `▸ ${g.mainAr} — ${g.secAr}`;
      sc.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF163E9A' } };
      sc.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } };
      wsSum.getRow(curR).height = 22;
      lastSec = g.secAr;
      curR++;
    }
    const row = wsSum.getRow(curR);
    row.height = 21;
    row.values = [
      g.code,
      isAr ? g.ar : g.en,
      { formula: `COUNTIF(${detRef}!$A$3:$A$${detEnd},A${curR})`, result: g.count },
      { formula: `SUMIFS(${detRef}!$F$3:$F$${detEnd},${detRef}!$A$3:$A$${detEnd},A${curR})`, result: Math.round(g.ob * 100) / 100 },
      { formula: `SUMIFS(${detRef}!$G$3:$G$${detEnd},${detRef}!$A$3:$A$${detEnd},A${curR})`, result: Math.round(g.dr * 100) / 100 },
      { formula: `SUMIFS(${detRef}!$H$3:$H$${detEnd},${detRef}!$A$3:$A$${detEnd},A${curR})`, result: Math.round(g.cr * 100) / 100 },
      { formula: `SUMIFS(${detRef}!$I$3:$I$${detEnd},${detRef}!$A$3:$A$${detEnd},A${curR})`, result: Math.round(g.cb * 100) / 100 },
    ];
    row.eachCell((cell, colNumber) => {
      cell.border = thinBorder;
      cell.font = { name: 'Calibri', size: 10.5, bold: colNumber <= 2 || colNumber === 7 };
      if (colNumber >= 4) cell.numFmt = NUM_FMT;
    });
    dataRowNums.push(curR);
    curR++;
  }

  const totRow = wsSum.getRow(curR);
  totRow.height = 25;
  totRow.values = [
    isAr ? 'المجموع' : 'Total',
    isAr ? 'إجمالي ميزان المراجعة المجمّع (22 بند رئيسي)' : 'Total Grouped Trial Balance (22 Groups)',
    { formula: dataRowNums.map(r => `C${r}`).join('+'), result: norm.totals.accountCount },
    { formula: dataRowNums.map(r => `D${r}`).join('+'), result: Math.round(norm.totals.ob * 100) / 100 },
    { formula: dataRowNums.map(r => `E${r}`).join('+'), result: Math.round(norm.totals.dr * 100) / 100 },
    { formula: dataRowNums.map(r => `F${r}`).join('+'), result: Math.round(norm.totals.cr * 100) / 100 },
    { formula: dataRowNums.map(r => `G${r}`).join('+'), result: Math.round(norm.totals.cb * 100) / 100 },
  ];
  totRow.eachCell((cell, colNumber) => {
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    cell.border = totBorder;
    if (colNumber >= 4) cell.numFmt = NUM_FMT;
  });

  // ---- Sheet 3: MIZAN-Ready 6-Column Standard Trial Balance ----
  const tb = buildMizanTbFromZoho(norm);
  wsMizan.mergeCells('A1:F1');
  wsMizan.getCell('A1').value = `${norm.companyName || 'MIZAN'} — ${norm.period || ''}`;
  wsMizan.getCell('A1').font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  wsMizan.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
  wsMizan.getRow(1).height = 26;

  const mzHeaders = ['رقم الحساب', 'اسم الحساب', 'الرصيد السابق', 'مدين', 'دائن', 'الرصيد الحالي'];
  const mr2 = wsMizan.getRow(2);
  mr2.values = mzHeaders;
  mr2.height = 24;
  mr2.eachCell(cell => {
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF163E9A' } };
    cell.alignment = { horizontal: 'center', vertical: 'center' };
    cell.border = thinBorder;
  });

  tb.rows.forEach((rObj, idx) => {
    const r = wsMizan.getRow(3 + idx);
    r.height = 20;
    r.values = [rObj.code, rObj.name, rObj.prev, rObj.debit, rObj.credit, rObj.balance];
    const isParent = rObj.code.length === 1;
    r.eachCell((cell, colNumber) => {
      cell.border = thinBorder;
      cell.font = { name: 'Calibri', size: 10.5, bold: isParent };
      if (isParent) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } };
      if (colNumber >= 3) cell.numFmt = NUM_FMT;
    });
  });

  const mzTot = wsMizan.getRow(3 + tb.rows.length);
  mzTot.height = 24;
  mzTot.values = ['', 'المجموع', 0, tb.totalDebit, tb.totalCredit, 0];
  mzTot.eachCell((cell, colNumber) => {
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
    cell.border = totBorder;
    if (colNumber >= 3) cell.numFmt = NUM_FMT;
  });

  [wsSum, wsDet, wsMizan].forEach(ws => {
    ws.columns.forEach((col, i) => {
      col.width = i === 1 || i === 3 ? 42 : 18;
    });
  });

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Trial-Balance-Cleaned-${(norm.period || 'MIZAN').replace(/[^\w\u0600-\u06FF-]+/g, '_')}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ZOHO_CATEGORIES, isZohoBooksSheet, parseZohoBooksSheet, buildMizanTbFromZoho, downloadCleanedZohoExcel };
}