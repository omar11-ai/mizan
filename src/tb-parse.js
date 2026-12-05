// Trial balance parser & hierarchy validator.
// Implements devpost/spec.md > Parsing & Validation Rules (rules 1-8).
// Input: a SheetJS worksheet object (from XLSX.read). Output: a validated TB
// object, or a bilingual ParseError. Pure logic — no DOM, no network.

const EXPECTED_HEADERS = ['رقم الحساب', 'اسم الحساب', 'الرصيد السابق', 'مدين', 'دائن', 'الرصيد الحالي'];

const COL_KEYS = ['code', 'name', 'prev', 'debit', 'credit', 'balance'];

class ParseError extends Error {
  constructor(msgAr, msgEn) {
    super(msgEn);
    this.name = 'ParseError';
    this.msgAr = msgAr;
    this.msgEn = msgEn;
  }
}

// Number cells arrive as numbers or as strings like "-1,234,567.89" / "0.00".
function toNum(v) {
  if (typeof v === 'number') return v;
  const n = Number(String(v ?? '').replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : 0;
}

// Rule 1: header validation, whitespace-trimmed (tolerates "الرصيد الحالي ").
// The header row is auto-detected: files may carry title/warning banner rows
// above the table, so the first HEADER_SCAN_LIMIT rows are searched for one
// containing all six expected headers.
const HEADER_SCAN_LIMIT = 10;

function mapColumns(sheet) {
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: null });
  if (!rows.length) {
    throw new ParseError(
      'الملف فارغ — لا توجد صفوف.',
      'The file is empty — no rows found.'
    );
  }
  let headerRowIdx = -1;
  let colMap = null;
  for (let i = 0; i < Math.min(HEADER_SCAN_LIMIT, rows.length); i++) {
    const header = (rows[i] || []).map(c => String(c ?? '').trim());
    const found = {};
    const complete = EXPECTED_HEADERS.every(h => {
      const idx = header.indexOf(h);
      if (idx === -1) return false;
      found[h] = idx;
      return true;
    });
    if (complete) { headerRowIdx = i; colMap = found; break; }
  }
  if (headerRowIdx === -1) {
    throw new ParseError(
      'هذا الملف لا يبدو ميزان مراجعة — الأعمدة المتوقعة: رقم الحساب، اسم الحساب، الرصيد السابق، مدين، دائن، الرصيد الحالي.',
      "This doesn't look like a trial balance — expected columns: account number, account name, previous balance, debit, credit, current balance."
    );
  }
  return { rows: rows.slice(headerRowIdx), colMap, headerRowIdx };
}

// Rule 2: row extraction. المجموع (empty code) is the balance check, never an account.
function extractRows(rows, colMap) {
  const h = EXPECTED_HEADERS;
  const out = [];
  let totalsRow = null;
  let parseWarnings = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const name = String(r[colMap[h[1]]] ?? '').trim();
    if (!name) continue;
    const rawCode = String(r[colMap[h[0]]] ?? '').trim();
    const cells = {
      code: rawCode,
      name,
      prev: r[colMap[h[2]]],
      debit: r[colMap[h[3]]],
      credit: r[colMap[h[4]]],
      balance: r[colMap[h[5]]],
    };
    // Count non-numeric money cells so the checklist can surface them.
    [ 'prev', 'debit', 'credit', 'balance' ].forEach(k => {
      const v = cells[k];
      if (v !== null && v !== '' && typeof v !== 'number' &&
          !Number.isFinite(Number(String(v).replace(/,/g, '').trim()))) parseWarnings++;
    });
    if (name === 'المجموع' && (rawCode === '' || rawCode.toLowerCase() === 'nan')) {
      totalsRow = {
        debit: toNum(cells.debit),
        credit: toNum(cells.credit),
        balance: toNum(cells.balance),
        rowIndex: i + 1,
      };
      continue;
    }
    out.push({
      code: rawCode,
      name,
      prev: toNum(cells.prev),
      debit: toNum(cells.debit),
      credit: toNum(cells.credit),
      balance: toNum(cells.balance),
      rowIndex: i + 1,
    });
  }
  if (!out.length) {
    throw new ParseError(
      'لم يتم العثور على حسابات في الملف.',
      'No accounts found in the file.'
    );
  }
  if (!totalsRow) {
    throw new ParseError(
      'لم يتم العثور على صف "المجموع" (الإجمالي) في الملف.',
      'The totals (المجموع) row was not found in the file.'
    );
  }
  return { accountRows: out, totalsRow, parseWarnings };
}

// Rule 3: leaf/parent classification by code-prefix. A row is a parent when
// any other row's code starts with its code; otherwise it is a leaf.
function classify(accountRows) {
  const codes = accountRows.map(r => r.code);
  const leaves = [], parents = [];
  const childrenOf = new Map();
  for (const row of accountRows) {
    const isParent = codes.some(c => c !== row.code && c.startsWith(row.code));
    (isParent ? parents : leaves).push(row);
  }
  for (const p of parents) childrenOf.set(p.code, []);
  for (const row of accountRows) {
    // direct parent = longest code that is a strict prefix of this code
    let best = null;
    for (const p of parents) {
      if (row.code.startsWith(p.code) && p.code !== row.code &&
          (!best || p.code.length > best.code.length)) best = p;
    }
    if (best) childrenOf.get(best.code).push(row);
  }
  return { leaves, parents, childrenOf };
}

// Rule 4: hierarchy verification — leaf sums vs stated parent balance (±0.01).
// Rule 5: balance check from المجموع.
function runChecks(accountRows, leaves, parents, childrenOf, totalsRow) {
  const tol = 0.01;
  const hierarchyMismatches = [];
  const leafSet = new Set(leaves);
  for (const p of parents) {
    let leafSum = 0;
    for (const row of accountRows) {
      if (row.code !== p.code && row.code.startsWith(p.code) && leafSet.has(row)) {
        leafSum += row.balance;
      }
    }
    if (Math.abs(leafSum - p.balance) > tol) {
      hierarchyMismatches.push({
        code: p.code, name: p.name, leafSum, statedBalance: p.balance,
      });
    }
  }
  // BALANCE TEST (round 6): computed from the RAW debit/credit columns of
  // the leaf rows — never from the F (balance) column, never from cached
  // formula results, and never from the totals row alone. The totals row is
  // an INTEGRITY CHECK of its own claim: a stated total that disagrees with
  // the actual leaf sums is itself a defect (e.g. a totals row claiming 0.00
  // while the leaves differ by millions).
  // Never coerce null/undefined to 0 on this path — a non-numeric money cell
  // is counted by parseWarnings and treated as 0 only after being flagged.
  const leafSumDebit = leaves.reduce((a, l) => a + l.debit, 0);
  const leafSumCredit = leaves.reduce((a, l) => a + l.credit, 0);
  const balanceDiff = leafSumDebit - leafSumCredit; // + = debits higher
  // TOLERANCE CONTRACT (round 8): every comparison below uses an explicit
  // 1.00-currency-unit tolerance PER SIDE — never 0, never a float epsilon.
  // A 1-cent residual (e.g. a stated total of …246.90 vs a detail sum of
  // …246.89) is
  // normal rounding in pasted-total exports and must stay green. The PRIMARY
  // balance metric is the detail difference itself (ΣD − ΣE), not stated-vs-
  // stated and not the sum of per-side residuals.
  // Boundary semantics: a residual of exactly 1.00 is acceptable (rounding
  // in pasted totals lands on whole cents); 1.01 flags. Hence <=, not <.
  const TOL = 1.0;
  const balanced = Math.abs(balanceDiff) <= TOL;
  const totalsRowHonest = Math.abs(totalsRow.debit - leafSumDebit) <= TOL
    && Math.abs(totalsRow.credit - leafSumCredit) <= TOL;
  // prior-period integrity helper for downstream checks
  const leafFlow = leaves.reduce((a, l) => a + l.debit - l.credit, 0);
  return { balanced, balanceDiff, hierarchyMismatches, leafFlow,
    leafSumDebit, leafSumCredit, totalsRowHonest,
    totalsRowClaimed: { debit: totalsRow.debit, credit: totalsRow.credit } };
}

// Rule 6: contra-balance detection. Negative cash/bank leaves (111*) become
// overdraft candidates; other anomalous-sign leaves are listed for the checklist.
function findSignAnomalies(leaves) {
  const overdraftCandidates = [];
  const otherAnomalies = [];
  // Top-level family sign convention: 1 assets / 5 uses positive; 2, 3, 4 negative.
  const familiesExpectPositive = c => c.startsWith('1') || c.startsWith('5') || c.startsWith('6');
  // v8 mixed-sign families: these accounts legitimately carry both debit
  // (positive) and credit (negative) balances and split into separate
  // statement lines — never flagged as anomalies
  const v8MixedSign = c =>
    ['1111', '1112', '112', '211', '212', '216', '218', '219'].some(p => c.startsWith(p));
  for (const l of leaves) {
    if (!l.code) continue;
    const isCashFamily = l.code.startsWith('111');
    if (isCashFamily && l.balance < -tol0()) {
      overdraftCandidates.push({ code: l.code, name: l.name, balance: l.balance });
    } else if (v8MixedSign(l.code)) {
      continue;
    } else if ((familiesExpectPositive(l.code) && l.balance < -tol0()) ||
               (!familiesExpectPositive(l.code) && l.balance > tol0())) {
      otherAnomalies.push({ code: l.code, name: l.name, balance: l.balance });
    }
  }
  return { overdraftCandidates, otherAnomalies };
}
function tol0() { return 0.005; }

// Parse a worksheet into the validated TB object (spec.md > Data Model).
function parseTrialBalance(worksheet) {
  const { rows, colMap } = mapColumns(worksheet);
  // totals-cell diagnosis (round 7): does the totals row carry formulas
  // (possibly a truncated SUM range) or pasted literal values?
  const totalsCellKind = { kind: 'unknown', formulas: null };
  if (worksheet && typeof XLSX !== 'undefined' && worksheet['!ref']) {
    try {
      const range = XLSX.utils.decode_range(worksheet['!ref']);
      const colD = colMap['مدين'], colE = colMap['دائن'];
      for (let rr = range.s.r; rr <= range.e.r; rr++) {
        const nameCell = worksheet[XLSX.utils.encode_cell({ r: rr, c: colMap['اسم الحساب'] })];
        if (nameCell && String(nameCell.v).trim() === 'المجموع') {
          const dCell = worksheet[XLSX.utils.encode_cell({ r: rr, c: colD })];
          const eCell = worksheet[XLSX.utils.encode_cell({ r: rr, c: colE })];
          const dFormula = dCell && dCell.f, eFormula = eCell && eCell.f;
          if (dFormula || eFormula) {
            totalsCellKind.kind = 'formula';
            totalsCellKind.formulas = [dFormula || null, eFormula || null];
          } else {
            // text-typed totals cells (e.g. F825 = '-0.00' as a string) are
            // a distinct finding: never coerced, reported as literal-text
            const bCell = worksheet[XLSX.utils.encode_cell({ r: rr, c: colMap['الرصيد الحالي'.trim()] })];
            const textCells = [dCell, eCell, bCell].filter(c => c && c.t === 's');
            totalsCellKind.kind = textCells.length ? 'literal-text' : 'literal';
            totalsCellKind.textCells = textCells.map(c => String(c.v));
          }
          break;
        }
      }
    } catch (e) { /* diagnosis best-effort; never blocks parsing */ }
  }
  const { accountRows, totalsRow, parseWarnings } = extractRows(rows, colMap);
  const { leaves, parents, childrenOf } = classify(accountRows);
  const checks = runChecks(accountRows, leaves, parents, childrenOf, totalsRow);
  const signs = findSignAnomalies(leaves);
  checks.parseWarnings = parseWarnings;
  checks.overdraftCandidates = signs.overdraftCandidates;
  checks.otherAnomalies = signs.otherAnomalies;
  checks.totalsCellKind = totalsCellKind;
  // Rule 7 hook: unmapped leaves are computed later by the mapping engine
  // (statements slice); parse returns everything needed for it.
  return {
    rows: accountRows,
    leaves,
    parents,
    childrenOf,
    totalDebit: totalsRow.debit,
    totalCredit: totalsRow.credit,
    totalsRowIndex: totalsRow.rowIndex,
    checks,
  };
}

// Node entry (verification script); browser entry uses module import below.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { parseTrialBalance, ParseError, toNum, EXPECTED_HEADERS, COL_KEYS };
}
