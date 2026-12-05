// Source fingerprint (round 6): a compact identity of the imported trial
// balance — account/leaf counts, ΣD, ΣE, and a stable hash of the sorted
// (code, debit, credit) tuples. Stored in the exported Settings sheet so two
// imports can be compared and the app can state plainly what changed.
// Never contains balances — only structure and flows.

function fingerprintTB(tb) {
  const tuples = tb.leaves
    .map(l => [l.code, l.debit.toFixed(2), l.credit.toFixed(2)])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  // FNV-1a over the tuple text
  let hash = 0x811c9dc5;
  const text = tuples.map(t => t.join('|')).join(';');
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = (hash * 0x01000193) >>> 0;
  }
  return {
    accountCount: tb.rows.length,
    leafCount: tb.leaves.length,
    sumDebit: tb.checks.leafSumDebit,
    sumCredit: tb.checks.leafSumCredit,
    hash: hash.toString(16).padStart(8, '0'),
  };
}

// Change report between two fingerprints' underlying TBs (not just hashes):
// accounts added / removed / changed (net effect on D−E each).
function diffTBs(tbA, tbB) {
  const mapA = new Map(tbA.leaves.map(l => [l.code, l]));
  const mapB = new Map(tbB.leaves.map(l => [l.code, l]));
  const removed = [], added = [], changed = [];
  for (const [code, l] of mapA) {
    if (!mapB.has(code)) removed.push({ code, name: l.name, net: l.debit - l.credit });
    else {
      const b = mapB.get(code);
      if (Math.abs(l.debit - b.debit) > 0.005 || Math.abs(l.credit - b.credit) > 0.005) {
        changed.push({ code, name: l.name, net: (b.debit - b.credit) - (l.debit - l.credit) });
      }
    }
  }
  for (const [code, l] of mapB) {
    if (!mapA.has(code)) added.push({ code, name: l.name, net: l.debit - l.credit });
  }
  // net effect on (B − A): what the ledger change did to D−E
  const effectOnB = {
    removed: -removed.reduce((a, x) => a + x.net, 0),
    added: added.reduce((a, x) => a + x.net, 0),
    changed: changed.reduce((a, x) => a + x.net, 0),
  };
  return { removed, added, changed, effectOnB };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { fingerprintTB, diffTBs };
}
