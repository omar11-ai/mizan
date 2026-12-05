// Number formatting shared by all views and exports.
// Western digits with thousands separators in both languages (settled PRD decision).

const nf2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

function fmtAmount(n) {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  // normalize -0 (and sub-cent dust) to plain 0 (Bug 9)
  if (Math.abs(n) < 0.005) n = 0;
  return nf2.format(n);
}

function fmtCompact(n) {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  return nf0.format(n);
}

function fmtPct(n) {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  return nf2.format(n * 100) + '%';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { fmtAmount, fmtCompact, fmtPct };
}
