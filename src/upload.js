// File reading: real uploads and the bundled sample. Everything stays local.
// Implements prd.md > Upload & Reading; same pipeline for sample and upload.

// Reads an .xlsx File object, parses, and hands the TB to onParsed.
// onParsed(tb, fileName, workbook) / onError(err with msgAr + msgEn).
// The workbook is passed through so app.js can run budget auto-detection.
function readTrialBalanceFile(file, onParsed, onError) {
  if (!/\.xlsx$/i.test(file.name)) {
    onError({ msgAr: t('errors.read_fail'), msgEn: t('errors.read_fail') });
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => onError({ msgAr: t('errors.read_fail'), msgEn: t('errors.read_fail') });
  reader.onload = e => {
    try {
      const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
      const tb = parseTrialBalance(wb.Sheets[wb.SheetNames[0]]);
      onParsed(tb, file.name, wb);
    } catch (err) {
      onError(err && err.msgAr ? err : { msgAr: t('errors.read_fail'), msgEn: t('errors.read_fail') });
    }
  };
  reader.readAsArrayBuffer(file);
}

// Loads the bundled demo sample (same structure, fabricated figures) through
// the identical pipeline. fetch is local (same origin), no network leaves the app.
async function loadSampleFile() {
  const res = await fetch('sample/ميزان-نموذجي-DEMO.xlsx');
  if (!res.ok) throw new Error('sample file missing');
  const buf = await res.arrayBuffer();
  const wb = XLSX.read(new Uint8Array(buf), { type: 'array' });
  return { tb: parseTrialBalance(wb.Sheets[wb.SheetNames[0]]), fileName: 'ميزان-نموذجي-DEMO.xlsx', workbook: wb };
}

// Stress-test demo: deliberate edge cases (unbalanced, overdraft, zero CL,
// threshold-boundary variances, negative asset leaf). Same pipeline.
async function loadStressFile() {
  const res = await fetch('sample/ميزان-اختبار-الحدود-STRESS.xlsx');
  if (!res.ok) throw new Error('stress file missing');
  const buf = await res.arrayBuffer();
  const wb = XLSX.read(new Uint8Array(buf), { type: 'array' });
  return { tb: parseTrialBalance(wb.Sheets[wb.SheetNames[0]]), fileName: 'ميزان-اختبار-الحدود-STRESS.xlsx', workbook: wb };
}

// Optional in-session comparison (round 8): user supplies a previous trial
// balance; parsed in memory, handed back for diffing. Nothing persists.
async function loadCompareFile(file) {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(new Uint8Array(buf), { type: 'array', cellFormula: true });
  return parseTrialBalance(wb.Sheets[wb.SheetNames[0]]);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { readTrialBalanceFile, loadSampleFile, loadStressFile, loadCompareFile };
}
