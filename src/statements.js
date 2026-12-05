// MIZAN v8 statement engine: leaf aggregation → 15-line position statement,
// multi-step income statement, changes in equity, and the note dataset.
// Consumes the sign-aware classifier in mapping.js (v8classify) — each leaf
// is classified per column (current/previous), so a bank leaf negative now
// and positive last period splits across النقد لدى البنوك and المكشوف with
// column independence.
//
// Invariants kept from previous rounds:
//   1. every leaf is assigned to exactly one line per column (no double count)
//   2. liabilities/revenues/equity display positive magnitudes (flip)
//   3. fixed assets = Σ 121* (cost) − Σ 213* (accumulated depreciation)
//   4. equity closes the period result; the balance identity is asserted

// mapLeaf/v8classify come from mapping.js (classic-script global in browser).
if ((typeof v8classify === 'undefined' || typeof V8_LINES === 'undefined') && typeof require !== 'undefined') {
  var m8 = require('./mapping.js');
  var v8classify = m8.v8classify;
  var V8_LINES = m8.V8_LINES;
  var V8_ORDER = m8.V8_ORDER;
}

function buildStatements(tb) {
  const unmapped = []; // spec rule 7: visible, never dropped

  // ---- 1. per-column classification of every leaf ----
  // byKey: line key → { cur, prev, leaves: {cur:Set, prev:Set}, notes: [] }
  const byKey = new Map();
  const ensure = key => {
    if (!byKey.has(key)) byKey.set(key, {
      cur: 0, prev: 0,
      curLeaves: [], prevLeaves: [],
      noteItems: new Map(), // code → item (merged across columns)
    });
    return byKey.get(key);
  };
  for (const leaf of tb.leaves) {
    const cls = v8classify(leaf.code, leaf.balance);
    const clsPrev = v8classify(leaf.code, leaf.prev);
    if (!cls && !clsPrev) {
      unmapped.push({ code: leaf.code, name: leaf.name, balance: leaf.balance, prev: leaf.prev });
      continue;
    }
    for (const [cls2, val, field] of [[cls, leaf.balance, 'cur'], [clsPrev, leaf.prev, 'prev']]) {
      if (!cls2) continue;
      const agg = ensure(cls2.key);
      agg[field] += val;
      agg[field === 'cur' ? 'curLeaves' : 'prevLeaves'].push(leaf);
      // note detail: record the leaf under its line key (current column value
      // decides the display balance; the note lists every leaf of the family)
      if (!agg.noteItems.has(leaf.code)) {
        agg.noteItems.set(leaf.code, { code: leaf.code, name: leaf.name, balance: 0, prev: 0 });
      }
    }
  }

  // ---- 2. build line records (canonical order, sign-normalized) ----
  const positionLines = [], incomeLines = [];
  for (const [section, keys] of Object.entries(V8_ORDER)) {
    for (const key of keys) {
      const agg = byKey.get(key);
      const meta = V8_LINES[key];
      if (!agg) continue;
      const rec = {
        key, ar: meta.ar, en: meta.en, section,
        flip: meta.flip,
        leaves: agg.curLeaves.length ? agg.curLeaves : agg.prevLeaves,
        leafCodes: [...new Set([...agg.curLeaves, ...agg.prevLeaves].map(l => l.code))],
        curLeaves: agg.curLeaves, prevLeaves: agg.prevLeaves,
        cur: meta.flip ? -agg.cur : agg.cur,
        prev: meta.flip ? -agg.prev : agg.prev,
      };
      if (section.startsWith('income')) incomeLines.push(rec); else positionLines.push(rec);
    }
  }
  // unmapped → visible "Other" lines (rule 7)
  if (unmapped.length) {
    const famSection = code => {
      if (code.startsWith('1')) return code.startsWith('12') ? 'nonCurrentAssets' : 'currentAssets';
      if (code.startsWith('2')) return code.startsWith('22') ? 'nonCurrentLiabilities' : 'currentLiabilities';
      if (code.startsWith('3')) return 'equity';
      if (code.startsWith('4')) return 'incomeRev';
      return 'incomeUse';
    };
    const groups = new Map();
    for (const u of unmapped) {
      const sec = famSection(u.code);
      if (!groups.has(sec)) groups.set(sec, { cur: 0, prev: 0, leaves: [], codes: [] });
      const g = groups.get(sec);
      const flip = sec.includes('Liabilities') || sec === 'equity' || sec === 'incomeRev';
      g.cur += flip ? -u.balance : u.balance;
      g.prev += flip ? -u.prev : u.prev;
      g.leaves.push(u); g.codes.push(u.code);
    }
    for (const [sec, g] of groups) {
      const isPosition = !sec.startsWith('income');
      const rec = {
        key: 'other_' + sec, ar: 'أخرى (حسابات غير مصنفة)', en: 'Other (unmapped accounts)',
        section: isPosition ? sec : undefined,
        flip: true, leaves: g.leaves, leafCodes: g.codes, cur: g.cur, prev: g.prev,
      };
      if (isPosition) positionLines.push(rec); else incomeLines.push(rec);
    }
  }

  // ---- 3. income statement (multi-step, spec v8) ----
  const sumKeys = (keys, field) => incomeLines.filter(l => keys.includes(l.key))
    .reduce((a, l) => a + (l[field] ?? 0), 0);
  const income = {
    lines: incomeLines,
    revenue: sumKeys(['revenue', 'rent_rev', 'other_rev', 'other_incomeRev'], 'cur'),
    revenuePrev: sumKeys(['revenue', 'rent_rev', 'other_rev', 'other_incomeRev'], 'prev'),
    purchases: sumKeys(['purchases'], 'cur'),
    opExpenses: sumKeys(['op_exp'], 'cur'),
    adminExpenses: sumKeys(['admin_exp'], 'cur'),
    advertising: sumKeys(['advertising'], 'cur'),
    financing: sumKeys(['financing'], 'cur'),
    depreciation: sumKeys(['depreciation'], 'cur'),
    otherUses: sumKeys(['other_use', 'other_incomeUse'], 'cur'),
  };
  // previous column for each expense line (comparison view)
  income.prev = {
    purchases: sumKeys(['purchases'], 'prev'),
    opExpenses: sumKeys(['op_exp'], 'prev'),
    adminExpenses: sumKeys(['admin_exp'], 'prev'),
    advertising: sumKeys(['advertising'], 'prev'),
    financing: sumKeys(['financing'], 'prev'),
  };
  // direct & operating costs (above gross profit)
  income.directCosts = income.purchases + income.opExpenses;
  income.grossProfit = income.revenue - income.directCosts;
  income.grossMargin = income.revenue > 0 ? income.grossProfit / income.revenue : null;
  // below gross profit
  income.belowGross = income.adminExpenses + income.advertising + income.financing;
  income.netProfit = income.grossProfit - income.belowGross;
  income.netMargin = income.revenue > 0 ? income.netProfit / income.revenue : null;
  // previous-period mirrors
  income.prevDirectCosts = income.prev.purchases + income.prev.opExpenses;
  income.prevGrossProfit = income.revenuePrev - income.prevDirectCosts;
  income.prevBelowGross = income.prev.adminExpenses + income.prev.advertising + income.prev.financing;
  income.prevNetProfit = income.prevGrossProfit - income.prevBelowGross;
  // legacy aggregate (verification + summary still reference totalUses)
  income.totalUses = income.directCosts + income.belowGross;
  // legacy aliases
  income.operatingExpenses = income.opExpenses;
  income.openingInventory = 0;

  // net-profit line record (lives in the equity block)
  const netProfitLine = {
    key: 'net_profit', ar: 'نتيجة الفترة', en: 'Result for the period',
    section: 'equity', flip: false, leaves: [], leafCodes: [],
    cur: income.netProfit, prev: income.prevNetProfit, fromIncome: true,
  };

  // ---- 4. financial position with grand totals ----
  const position = { lines: positionLines, sections: {} };
  const sections = {
    currentAssets: { ar: 'أصول متداولة', en: 'Current assets' },
    nonCurrentAssets: { ar: 'أصول غير متداولة', en: 'Non-current assets' },
    currentLiabilities: { ar: 'خصوم متداولة', en: 'Current liabilities' },
    nonCurrentLiabilities: { ar: 'خصوم غير متداولة', en: 'Non-current liabilities' },
    equity: { ar: 'حقوق الملكية', en: 'Equity' },
  };
  const totalFor = (sec, field) => positionLines.filter(l => l.section === sec)
    .reduce((a, l) => a + (l[field] ?? 0), 0);
  for (const [k, names] of Object.entries(sections)) {
    position.sections[k] = { ...names, current: totalFor(k, 'cur'), previous: totalFor(k, 'prev') };
  }
  positionLines.push(netProfitLine);
  position.sections.equity.current += income.netProfit;
  position.sections.equity.previous += income.prevNetProfit;

  position.totalAssets = position.sections.currentAssets.current + position.sections.nonCurrentAssets.current;
  position.totalAssetsPrev = position.sections.currentAssets.previous + position.sections.nonCurrentAssets.previous;
  position.totalLiabilities = position.sections.currentLiabilities.current + position.sections.nonCurrentLiabilities.current;
  position.totalLiabilitiesPrev = position.sections.currentLiabilities.previous + position.sections.nonCurrentLiabilities.previous;
  position.totalEquity = position.sections.equity.current;
  position.totalEquityPrev = position.sections.equity.previous;

  const identityDiff = position.totalAssets - (position.totalLiabilities + position.totalEquity);
  const identity = { ok: Math.abs(identityDiff) < 1.0, diff: identityDiff };

  // ---- 5. fixed-assets net detail (cost − accum. dep, per column) ----
  const costAgg = byKey.get('fixed_assets');
  const faCost = { cur: 0, prev: 0 };
  const faDep = { cur: 0, prev: 0 };
  if (costAgg) {
    for (const leaf of costAgg.curLeaves) {
      if (leaf.code.startsWith('213')) faDep.cur += leaf.balance;
      else faCost.cur += leaf.balance;
    }
    for (const leaf of costAgg.prevLeaves) {
      if (leaf.code.startsWith('213')) faDep.prev += leaf.prev;
      else faCost.prev += leaf.prev;
    }
  }
  position.fixedAssets = { cost: faCost, accumDep: faDep };

  // ---- 6. changes in equity ----
  const eqLine = k => positionLines.find(l => l.key === k) || { cur: 0, prev: 0, ar: '', en: '' };
  const equity = {
    capital: eqLine('capital'), reserves: eqLine('reserves'),
    retained: eqLine('retained'), priorAdjustments: eqLine('prior_adj'),
    netProfit: { ar: netProfitLine.ar, en: netProfitLine.en, cur: income.netProfit, prev: income.prevNetProfit },
    total: {
      ar: 'إجمالي حقوق الملكية', en: 'Total equity',
      cur: position.totalEquity, prev: position.totalEquityPrev,
    },
  };

  // ---- 7. prior-period integrity ----
  const priorSum = tb.leaves.reduce((a, l) => a + l.prev, 0);
  const flowSum = tb.leaves.reduce((a, l) => a + (l.debit - l.credit), 0);
  const curSum = tb.leaves.reduce((a, l) => a + l.balance, 0);
  const movementResidual = priorSum + flowSum - curSum;
  const orphanHints = [];
  for (const parent of tb.parents) {
    if (Math.abs(parent.prev) <= 0.005) continue;
    const kids = tb.leaves.filter(l => l.code.startsWith(parent.code) && l.code !== parent.code);
    if (kids.length && kids.every(k => Math.abs(k.prev) <= 0.005) && Math.abs(parent.prev) > 0.005) {
      orphanHints.push({ code: parent.code, name: parent.name, prev: parent.prev });
    }
  }
  const priorIntegrity = {
    ok: Math.abs(movementResidual) < 1.0 && orphanHints.length === 0,
    movementResidual, orphanHints,
  };

  // ---- 8. family completeness ----
  const familyAssigned = new Set();
  for (const l of [...positionLines, ...incomeLines]) {
    for (const code of (l.leafCodes || [])) familyAssigned.add(code);
  }
  const unmappedFamilies = [];
  for (const fam of ['1', '2', '3', '4', '5', '6']) {
    const famLeaves = tb.leaves.filter(l => l.code.startsWith(fam));
    const famTotal = famLeaves.reduce((a, l) => a + l.balance, 0);
    const assignedCount = famLeaves.filter(l => familyAssigned.has(l.code)).length;
    if (Math.abs(famTotal) > 0.005 && assignedCount < famLeaves.length) {
      unmappedFamilies.push({ family: fam, total: famTotal,
        unassigned: famLeaves.filter(l => !familyAssigned.has(l.code)).map(l => l.code) });
    }
  }

  // ---- 9. notes dataset (feeding notes.js) ----
  const noteItems = {}; // line key → items[]
  for (const [key, agg] of byKey) {
    noteItems[key] = [...agg.noteItems.values()].map(item => {
      const leaf = tb.leaves.find(l => l.code === item.code);
      return { ...item, balance: leaf ? leaf.balance : 0, prev: leaf ? leaf.prev : 0 };
    });
  }

  return {
    position, income, equity, unmapped, identity, priorIntegrity,
    completeness: { ok: unmappedFamilies.length === 0, unmappedFamilies },
    noteItems,
    tbLeaves5x: tb.leaves.filter(l => l.code.startsWith('5') || l.code.startsWith('6'))
      .reduce((a, l) => a + l.balance, 0),
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { buildStatements };
}
