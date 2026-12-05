// Statement engine: leaf aggregation → four statements + notes.
// Implements spec.md > Statement & Ratio Formulas and Parsing & Validation
// Rules (rules 6-8).
//
// THE SINGLE SOURCE OF TRUTH for statement structure. Both the screen
// (views.js) and the Excel export (excel-export.js) consume this model, so
// they cannot disagree.
//
// Core invariants (bug-fix round 3, from the production audit):
//   1. Each leaf is assigned to EXACTLY ONE statement line, by
//      longest-prefix match (mapLeaf). No line's ref set overlaps another's.
//   2. Every line carries its exact leaf list, so the export builds formulas
//      from line.leaves — never from a fresh prefix scan.
//   3. Sign convention: assets/uses positive; liabilities/equity/revenue
//      negative in the file. Display = family-normalized signed value
//      (liability lines show the amount owed; a net-debit liability family
//      shows negative inside its section — honest "advances" presentation).
//   4. The overdraft reclass removes ONLY negative cash/bank LEAVES
//      (leaf-level, never net-of-family).
//   5. Equity section closes the period result: equity_total =
//      equity accounts + net profit, and the balance-sheet identity is
//      asserted with a visible check.

// NOTE_TITLES: a note key can collect items from several mapping rules; the
// note's own title must not depend on rule order.
const NOTE_TITLES = {
  banks: { ar: 'النقد والصندوق والبنوك', en: 'Cash, cash box and banks' },
};

// mapLeaf comes from mapping.js (classic-script global in the browser).
// Under Node, require it explicitly.
if (typeof mapLeaf === 'undefined' && typeof require !== 'undefined') {
  var { mapLeaf } = require('./mapping.js');
}

function buildStatements(tb) {
  const notes = {};          // note key → { ar, en, items: [...] }
  const unmapped = [];       // spec rule 7: visible, never dropped

  // ---- 1. assign every leaf to exactly one line (longest-prefix) ----
  const byLine = new Map();  // stmt:lineKey → { cur, prev, rule, leaves: [] }
  const assigned = new Set(); // leaf codes consumed by overdraft reclass
  for (const leaf of tb.leaves) {
    const rule = mapLeaf(leaf.code);
    if (!rule) {
      unmapped.push({ code: leaf.code, name: leaf.name, balance: leaf.balance, prev: leaf.prev });
      continue;
    }
    const key = rule.stmt + ':' + rule.line;
    if (!byLine.has(key)) byLine.set(key, { cur: 0, prev: 0, rule, leaves: [] });
    const agg = byLine.get(key);
    agg.cur += leaf.balance;
    agg.prev += leaf.prev;
    agg.leaves.push(leaf);
    if (rule.note) {
      if (!notes[rule.note]) {
        const tt = NOTE_TITLES[rule.note] || { ar: rule.ar, en: rule.en };
        notes[rule.note] = { ar: tt.ar, en: tt.en, items: [] };
      }
      notes[rule.note].items.push({ code: leaf.code, name: leaf.name, balance: leaf.balance, prev: leaf.prev });
    }
  }

  // ---- 2. overdraft reclassification (leaf-level, column-aware) ----
  // A leaf negative in the CURRENT period moves to overdrafts for the
  // current column only — if its PREVIOUS balance was positive, the previous
  // column keeps it in banks (round 11, Bug 1: a blanket removal dropped
  // real prior bank balances and broke the previous-year sheet).
  let overdraftCur = 0, overdraftPrev = 0;
  const overdraftLeaves = [];
  const cashAgg = byLine.get('position:cash');
  const cashboxAgg = byLine.get('position:cashbox');
  const banksAgg = byLine.get('position:banks');
  for (const cand of tb.checks.overdraftCandidates) {
    const leaf = tb.leaves.find(l => l.code === cand.code);
    if (!leaf) continue;
    assigned.add(leaf.code);
    // current column: negative balance → overdraft
    if (leaf.balance < 0) overdraftCur += leaf.balance;
    // previous column: negative prior → overdraft; positive prior STAYS in banks
    if (leaf.prev < 0) overdraftPrev += leaf.prev;
    overdraftLeaves.push({ code: leaf.code, name: leaf.name, balance: leaf.balance, prev: leaf.prev });
    // remove from the aggregates column-aware:
    for (const agg of [cashAgg, cashboxAgg, banksAgg]) {
      if (agg) {
        const i = agg.leaves.findIndex(l => l.code === leaf.code);
        if (i !== -1) {
          agg.leaves.splice(i, 1);
          agg.cur -= leaf.balance;           // always: current is negative
          if (leaf.prev < 0) agg.prev -= leaf.prev; // only when prior is also an overdraft
        }
      }
    }
    if (notes.banks) notes.banks.items = notes.banks.items.filter(it => it.code !== leaf.code);
  }

  // ---- 3. build line records (family sign normalization) ----
  const flipSections = new Set(['currentLiabilities', 'nonCurrentLiabilities', 'equity']);
  const flipIncome = new Set(['revenue', 'rent_rev', 'cap_rev', 'other_rev']);
  const positionLines = [], incomeLines = [];
  for (const [key, agg] of byLine) {
    const [stmt, lineKey] = key.split(':');
    const rule = agg.rule;
    const flip = (rule.stmt === 'income' && flipIncome.has(rule.line)) || flipSections.has(rule.section);
    const rec = {
      key: lineKey, ar: rule.ar, en: rule.en, section: rule.section,
      flip, leaves: agg.leaves, leafCodes: agg.leaves.map(l => l.code),
      cur: flip ? -agg.cur : agg.cur,
      prev: flip ? -agg.prev : agg.prev,
    };
    if (stmt === 'position') positionLines.push(rec); else incomeLines.push(rec);
  }

  // ---- 3b. per-leaf debit/credit split for mixed liability lines (round 11,
  // replacing the round-6 net-family flip). Suppliers routinely carry BOTH
  // debit-balance prepayments and credit-balance payables; netting them into
  // one number hides real liabilities. Split per leaf: debit balances become
  // an advances line under current assets; credit balances stay in the
  // liability line. Same treatment column-aware for the previous period.
  for (const rec of [...positionLines]) {
    if (!rec.section || !rec.section.includes('Liabilities')) continue;
    if (rec.key === 'overdraft') continue;
    const debitLeaves = rec.leaves.filter(l => l.balance > 0);
    if (!debitLeaves.length) continue;
    const creditLeaves = rec.leaves.filter(l => l.balance <= 0);
    // advances line: debit-balance leaves for the CURRENT column. The
    // PREVIOUS column follows the same per-leaf rule independent of the
    // current sign (round 12, Bug 4): positive prior → advance then;
    // negative prior → liability then.
    const familyLeaves = rec.leaves; // full family before the split
    const advCur = debitLeaves.reduce((a, l) => a + l.balance, 0);
    const advPrevAll = familyLeaves.reduce((a, l) => a + Math.max(0, l.prev), 0);
    positionLines.push({
      key: 'adv_' + rec.key, ar: (rec.ar || '') + ' — مدين (دفعات مقدمة)', en: (rec.en || '') + ' — debit (advances)',
      section: rec.section === 'currentLiabilities' ? 'currentAssets' : 'nonCurrentAssets',
      flip: false, leaves: debitLeaves, leafCodes: debitLeaves.map(l => l.code),
      cur: advCur, prev: advPrevAll,
      prevLeaves: familyLeaves, // full family: the prev formula needs every leaf
    });
    // the liability line keeps credit-balance leaves; its previous column
    // is the liability-side priors of the WHOLE family (per-leaf), positive
    rec.leaves = creditLeaves;
    rec.leafCodes = creditLeaves.map(l => l.code);
    rec.cur = creditLeaves.reduce((a, l) => a + (-l.balance), 0);
    rec.prev = -familyLeaves.reduce((a, l) => a + Math.min(0, l.prev), 0);
    rec.prevLeaves = familyLeaves;
  }

  // overdraft line under current liabilities (positive magnitude)
  if (overdraftCur !== 0 || overdraftPrev !== 0) {
    positionLines.push({
      key: 'overdraft', ar: 'سحوبات على المكشوف (البنوك)', en: 'Bank overdrafts',
      section: 'currentLiabilities', flip: true,
      leaves: tb.leaves.filter(l => assigned.has(l.code)),
      leafCodes: overdraftLeaves.map(o => o.code),
      cur: -overdraftCur, prev: -overdraftPrev,
    });
    notes.overdraft = { ar: 'سحوبات على المكشوف', en: 'Bank overdrafts', items: overdraftLeaves };
  }

  // ---- 4. unmapped → visible "Other" lines (rule 7) ----
  if (unmapped.length) {
    const famSection = code => {
      if (code.startsWith('1')) return code.startsWith('12') ? 'nonCurrentAssets' : 'currentAssets';
      if (code.startsWith('2')) return code.startsWith('22') ? 'nonCurrentLiabilities' : 'currentLiabilities';
      if (code.startsWith('3')) return 'equity';
      if (code.startsWith('4')) return 'income_rev';
      return 'income_use';
    };
    const groups = new Map();
    for (const u of unmapped) {
      const sec = famSection(u.code);
      if (!groups.has(sec)) groups.set(sec, { cur: 0, prev: 0, leaves: [], codes: [] });
      const g = groups.get(sec);
      const flip = sec.includes('Liabilities') || sec === 'equity' || sec === 'income_rev';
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
    notes.unmapped = { ar: 'حسابات غير مصنفة', en: 'Unmapped accounts', items: unmapped };
  }

  // ---- 5. income statement ----
  const sumKeys = (lines, keys, field) => lines.filter(l => keys.includes(l.key))
    .reduce((a, l) => a + (l[field] ?? 0), 0);
  const REV_KEYS = ['revenue', 'rent_rev', 'cap_rev', 'other_rev', 'other_income_rev'];
  const income = {
    lines: incomeLines,
    revenue: sumKeys(incomeLines, REV_KEYS, 'cur'),
    purchases: sumKeys(incomeLines, ['purchases'], 'cur'),
    adminExpenses: sumKeys(incomeLines, ['admin_exp'], 'cur'),
    operatingExpenses: sumKeys(incomeLines, ['op_exp'], 'cur'),
    depreciation: sumKeys(incomeLines, ['depreciation'], 'cur'),
    openingInventory: sumKeys(incomeLines, ['opening_inv'], 'cur'),
    otherUses: sumKeys(incomeLines, ['other_income_use'], 'cur'),
  };
  income.totalUses = income.purchases + income.adminExpenses + income.operatingExpenses
    + income.depreciation + income.otherUses + income.openingInventory;
  income.netProfit = income.revenue - income.totalUses;

  // net-profit line record (lives in the equity block; references above it)
  const netProfitLine = {
    key: 'net_profit', ar: 'نتيجة الفترة', en: 'Result for the period',
    section: 'equity', flip: false, leaves: [], leafCodes: [],
    cur: income.netProfit, prev: 0, fromIncome: true,
  };

  // ---- 6. financial position with grand totals (Bug 3) ----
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
  // equity closes the period result (Bug 4b)
  positionLines.push(netProfitLine);
  position.sections.equity.current += income.netProfit;

  position.totalAssets = position.sections.currentAssets.current + position.sections.nonCurrentAssets.current;
  position.totalAssetsPrev = position.sections.currentAssets.previous + position.sections.nonCurrentAssets.previous;
  position.totalLiabilities = position.sections.currentLiabilities.current + position.sections.nonCurrentLiabilities.current;
  position.totalLiabilitiesPrev = position.sections.currentLiabilities.previous + position.sections.nonCurrentLiabilities.previous;
  position.totalEquity = position.sections.equity.current;
  position.totalEquityPrev = position.sections.equity.previous;

  // balance assertion (Bug 4: visible, auditable)
  const identityDiff = position.totalAssets - (position.totalLiabilities + position.totalEquity);
  const identity = { ok: Math.abs(identityDiff) < 1.0, diff: identityDiff };

  // ---- 7b. family completeness (round 9) ----
  // Every top-level TB family with a non-zero leaf total must be assigned to
  // exactly one statement line. A non-zero family mapped to NO line renders
  // as a silent 0.00 — the failure class the round-9 audit feared. This
  // surfaces as an explicit defect instead.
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

  // ---- 8. prior-period integrity (round 5, Bug 2) ----
  // Accounts carrying a previous balance whose codes are absent from the
  // current leaf set make the period comparison structurally unreliable.
  // (a) movement identity: Σ prior + Σ(debit − credit) ≈ Σ current. A
  // large residual means the prior column cannot be reconciled with the
  // current balances — comparing the two periods is unreliable.
  const priorSum = tb.leaves.reduce((a, l) => a + l.prev, 0);
  const flowSum = tb.leaves.reduce((a, l) => a + (l.debit - l.credit), 0);
  const curSum = tb.leaves.reduce((a, l) => a + l.balance, 0);
  const movementResidual = priorSum + flowSum - curSum;
  // (b) parent hint: a parent carrying a prior balance whose current leaves
  // all open at zero — suggests the account set changed between periods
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

  // ---- 7. changes in equity ----
  const eqLine = k => positionLines.find(l => l.key === k) || { cur: 0, prev: 0, ar: '', en: '' };
  const equity = {
    capital: eqLine('capital'), reserves: eqLine('reserves'),
    retained: eqLine('retained'), priorAdjustments: eqLine('prior_adj'),
    netProfit: { ar: netProfitLine.ar, en: netProfitLine.en, cur: income.netProfit, prev: 0 },
    total: {
      ar: 'إجمالي حقوق الملكية', en: 'Total equity',
      cur: position.totalEquity, prev: position.totalEquityPrev,
    },
  };

  return { position, income, equity, notes, unmapped, identity, priorIntegrity,
    completeness: { ok: unmappedFamilies.length === 0, unmappedFamilies } };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { buildStatements };
}
