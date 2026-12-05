// Shared test helpers (round 10): resolve statement rows by LABEL, never by
// numeric offset. The round-9 audit failure came from reading B{n} by assumed
// position; this helper makes label-first resolution the only method.
export function resolveStatementRow(ws, labelFragment) {
  let found = null;
  ws.eachRow((row, n) => {
    const label = String(row.getCell(1).value || '');
    if (label.includes(labelFragment) && found === null) found = { row: n, label };
  });
  if (found === null) throw new Error('no statement row matches: ' + labelFragment);
  return found;
}

// Evaluate an exported formula's referenced Trial Balance row: returns the
// value the formula will compute (prev + debit - credit), plus the account
// code at that row — the round-9 verification method, as a reusable check.
export function resolveFormulaRef(wsSt, wsTB, labelFragment) {
  const hit = resolveStatementRow(wsSt, labelFragment);
  const cell = wsSt.getRow(hit.row).getCell(2).value;
  if (!cell || !cell.formula) return { ...hit, formula: null, value: null, code: null };
  const m = String(cell.formula).match(/'Trial Balance'!F(\d+)/);
  if (!m) return { ...hit, formula: cell.formula, value: null, code: null };
  const n = Number(m[1]);
  const tbRow = wsTB.getRow(n);
  const value = (tbRow.getCell(3).value || 0) + (tbRow.getCell(4).value || 0) - (tbRow.getCell(5).value || 0);
  const neg = String(cell.formula).startsWith('-');
  return { ...hit, formula: cell.formula, value: neg ? -value : value,
    code: String(tbRow.getCell(1).value || '') };
}
