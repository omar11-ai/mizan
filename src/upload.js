// File reading: real uploads (standard MIZAN .xlsx AND Zoho Books .xlsx/.xls) and bundled samples.

function parseAnyTrialBalanceSheet(sheet, fileName) {
  if (typeof isZohoBooksSheet === 'function' && isZohoBooksSheet(sheet)) {
    return parseZohoBooksSheet(sheet, fileName);
  }
  return parseTrialBalance(sheet);
}

// Reads an .xlsx or .xls File object, parses, and hands the TB to onParsed.
function readTrialBalanceFile(file, onParsed, onError) {
  if (!/\.(xlsx|xls)$/i.test(file.name)) {
    onError({ msgAr: t('errors.read_fail'), msgEn: t('errors.read_fail') });
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => onError({ msgAr: t('errors.read_fail'), msgEn: t('errors.read_fail') });
  reader.onload = e => {
    try {
      const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
      const tb = parseAnyTrialBalanceSheet(wb.Sheets[wb.SheetNames[0]], file.name);
      onParsed(tb, file.name, wb);
    } catch (err) {
      onError(err && err.msgAr ? err : { msgAr: t('errors.read_fail'), msgEn: t('errors.read_fail') });
    }
  };
  reader.readAsArrayBuffer(file);
}

async function loadSampleFile() {
  const res = await fetch('sample/ميزان-نموذجي-DEMO.xlsx');
  if (!res.ok) throw new Error('sample file missing');
  const buf = await res.arrayBuffer();
  const wb = XLSX.read(new Uint8Array(buf), { type: 'array' });
  return { tb: parseAnyTrialBalanceSheet(wb.Sheets[wb.SheetNames[0]], 'ميزان-نموذجي-DEMO.xlsx'), fileName: 'ميزان-نموذجي-DEMO.xlsx', workbook: wb };
}

async function loadStressFile() {
  const res = await fetch('sample/ميزان-اختبار-الحدود-STRESS.xlsx');
  if (!res.ok) throw new Error('stress file missing');
  const buf = await res.arrayBuffer();
  const wb = XLSX.read(new Uint8Array(buf), { type: 'array' });
  return { tb: parseAnyTrialBalanceSheet(wb.Sheets[wb.SheetNames[0]], 'ميزان-اختبار-الحدود-STRESS.xlsx'), fileName: 'ميزان-اختبار-الحدود-STRESS.xlsx', workbook: wb };
}

async function loadCompareFile(file) {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(new Uint8Array(buf), { type: 'array', cellFormula: true });
  return parseAnyTrialBalanceSheet(wb.Sheets[wb.SheetNames[0]], file.name);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { readTrialBalanceFile, loadSampleFile, loadStressFile, loadCompareFile, parseAnyTrialBalanceSheet };
}