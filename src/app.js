// App conductor: IndexedDB multi-company vault persistence, JSON Backup,
// SHA-256 PIN hashing, single-budget mode, Zoho Normalizer, and Full Two-Budget Comparison Dashboard mode.

const LEGACY_VAULT_KEY = 'mizan_vault_v1';
const IDB_NAME = 'mizan_vault_db';
const IDB_STORE = 'vault_store';
const IDB_RECORD_KEY = 'primary_vault';

let __vaultCache = { workspaces: [], activeWorkspaceId: null, activeReportId: null };

const state = {
  lang: getLang(),
  company: '',
  period: '',
  fileName: '',
  tb: null,
  rawCurrentTb: null,
  prevTB: null,
  statements: null,
  activeTab: 'overview',
  substmt: 'position',
  chartType: 'donut',
  homeGateOpen: false,
  unlockTarget: null,
  deleteTarget: null,
  comparisonMode: false,
  compareCurId: null,
  comparePrevId: null,
  savedComparison: null,
  activeWorkspaceId: null,
  activeWorkspace: null,
  activeReportId: null,
  budgetTargets: null,
  budgetSource: null,
  zohoNormalized: null,
  zohoPendingTb: null,
  zohoPendingFile: '',
};

// ============================================================================
// 1. INDEXEDDB STORAGE ENGINE
// ============================================================================

function openMizanIDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function initVaultFromIDB() {
  try {
    const db = await openMizanIDB();
    const stored = await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_RECORD_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });

    if (stored && Array.isArray(stored.workspaces)) {
      __vaultCache = {
        workspaces: stored.workspaces,
        activeWorkspaceId: stored.activeWorkspaceId || null,
        activeReportId: stored.activeReportId || null,
      };
      return __vaultCache;
    }

    const legacyRaw = localStorage.getItem(LEGACY_VAULT_KEY);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw);
      if (parsed && Array.isArray(parsed.workspaces)) {
        __vaultCache = {
          workspaces: parsed.workspaces,
          activeWorkspaceId: parsed.activeWorkspaceId || null,
          activeReportId: parsed.activeReportId || null,
        };
        await persistVaultToIDB(__vaultCache);
        localStorage.removeItem(LEGACY_VAULT_KEY);
      }
    }
  } catch (e) {
    try {
      const raw = localStorage.getItem(LEGACY_VAULT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        __vaultCache = {
          workspaces: Array.isArray(parsed.workspaces) ? parsed.workspaces : [],
          activeWorkspaceId: parsed.activeWorkspaceId || null,
          activeReportId: parsed.activeReportId || null,
        };
      }
    } catch (_) {}
  }
  return __vaultCache;
}

async function persistVaultToIDB(vault) {
  try {
    const db = await openMizanIDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(vault, IDB_RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    try {
      localStorage.setItem(LEGACY_VAULT_KEY, JSON.stringify(vault));
    } catch (_) {}
  }
}

function loadVault() {
  return __vaultCache;
}

function saveVault(vault) {
  __vaultCache = vault;
  persistVaultToIDB(vault);
}

function getWorkspacesList() {
  return __vaultCache.workspaces || [];
}

// ============================================================================
// 2. SHA-256 PIN HASHING
// ============================================================================

async function hashWorkspacePin(rawPin) {
  const clean = String(rawPin || '').trim();
  if (!clean) return '';
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('mizan_pin_v1:' + clean));
      const hex = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
      return 'sha256:' + hex;
    }
  } catch (_) {}
  return clean;
}

async function verifyWorkspacePin(storedPin, enteredPin) {
  if (!storedPin) return true;
  const clean = String(enteredPin || '').trim();
  if (!clean) return false;
  if (storedPin.startsWith('sha256:')) {
    const hashed = await hashWorkspacePin(clean);
    return hashed === storedPin;
  }
  return storedPin === clean;
}

// ============================================================================
// 2.5 EXCEL BUDGET AUTO-DETECTION
// ============================================================================

const BUDGET_SHEET_NAME_RE = /budget|الموازنة|تقدير|estimate/i;
const BUDGET_COLUMN_HEADER_RE = /budget|target|plan|الموازنة|المستهدف|المخطط|التقديري/i;
const BUDGET_CODE_COL_HEADER = 'رقم الحساب';
const BUDGET_BALANCE_COL_HEADER = 'الرصيد الحالي';
const BUDGET_MIN_ROWS = 1;

function budgetToNum(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (v === null || v === undefined || v === '') return null;
  const n = Number(String(v).replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : null;
}

function findBudgetHeaderRow(rows) {
  for (let i = 0; i < Math.min(10, rows.length); i++) {
    const header = (rows[i] || []).map(c => String(c ?? '').trim());
    const codeIdx = header.indexOf(BUDGET_CODE_COL_HEADER);
    if (codeIdx === -1) continue;
    const nameIdx = header.indexOf('اسم الحساب');
    let budgetIdx = -1;
    for (let j = 0; j < header.length; j++) {
      if (j === codeIdx) continue;
      if (BUDGET_COLUMN_HEADER_RE.test(header[j])) { budgetIdx = j; break; }
    }
    return { headerRowIdx: i, codeIdx, nameIdx, budgetIdx };
  }
  return null;
}

function extractBudgetTargetsFromRows(rows, headerRowIdx, codeIdx, nameIdx, valueIdx) {
  const targets = {};
  let valued = 0;
  for (let i = headerRowIdx + 1; i < rows.length; i++) {
    const r = rows[i] || [];
    const code = String(r[codeIdx] ?? '').trim();
    if (!code || code.toLowerCase() === 'nan') continue;
    if (nameIdx !== -1 && String(r[nameIdx] ?? '').trim() === 'المجموع') continue;
    const val = budgetToNum(r[valueIdx]);
    if (val === null) continue;
    targets[code] = val;
    valued++;
  }
  return valued >= BUDGET_MIN_ROWS ? targets : null;
}

function sheetToRows(sheet) {
  return XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: null });
}

function detectTargetsOnBudgetSheet(sheet) {
  const rows = sheetToRows(sheet);
  const h = findBudgetHeaderRow(rows);
  if (!h) return null;
  const balanceIdx = (rows[h.headerRowIdx] || []).map(c => String(c ?? '').trim())
    .indexOf(BUDGET_BALANCE_COL_HEADER);
  if (balanceIdx === -1) return null;
  return extractBudgetTargetsFromRows(rows, h.headerRowIdx, h.codeIdx, h.nameIdx, balanceIdx);
}

function detectTargetsOnBudgetColumn(sheet) {
  const rows = sheetToRows(sheet);
  const h = findBudgetHeaderRow(rows);
  if (!h || h.budgetIdx === -1) return null;
  return extractBudgetTargetsFromRows(rows, h.headerRowIdx, h.codeIdx, h.nameIdx, h.budgetIdx);
}

function rollupBudgetTargets(codeTargets, sampleTb) {
  if (!codeTargets) return null;
  const classify = (typeof v8classify !== 'undefined')
    ? v8classify
    : (typeof require !== 'undefined' ? require('./mapping.js').v8classify : null);
  if (!classify) return null;
  const lines = (typeof V8_LINES !== 'undefined')
    ? V8_LINES
    : (typeof require !== 'undefined' ? require('./mapping.js').V8_LINES : null);
  if (!lines) return null;

  const leafMap = new Map((sampleTb && sampleTb.leaves || []).map(l => [l.code, l]));
  const codes = Object.keys(codeTargets);
  const allCodes = new Set([...codes, ...(sampleTb && sampleTb.rows || []).map(r => r.code)]);
  const parentCodes = new Set(codes.filter(c =>
    [...allCodes].some(o => o !== c && o.startsWith(c))));
  const rolled = {};
  let real = 0;
  for (const [code, val] of Object.entries(codeTargets)) {
    if (val === null || val === undefined || !Number.isFinite(val) || Math.abs(val) < 0.01) continue;
    if (parentCodes.has(code)) continue;
    const leaf = leafMap.get(code);
    const cls = classify(code, leaf ? leaf.balance : val);
    if (!cls) continue;
    if (!(cls.key in rolled)) rolled[cls.key] = 0;
    rolled[cls.key] += (lines[cls.key] && lines[cls.key].flip) ? -val : val;
    real++;
  }
  if (real < BUDGET_MIN_ROWS) return null;
  for (const k of Object.keys(rolled)) {
    if (Math.abs(rolled[k]) < 0.01) delete rolled[k];
  }
  return Object.keys(rolled).length ? rolled : null;
}

function detectBudgetFromWorkbook(wb, tb) {
  if (!wb || !wb.SheetNames || !wb.Sheets) return { budgetTargets: null, budgetSource: null };
  let codeTargets = null;
  for (const name of wb.SheetNames) {
    const sheet = wb.Sheets[name];
    if (!sheet || !sheet['!ref']) continue;
    if (BUDGET_SHEET_NAME_RE.test(name)) {
      codeTargets = detectTargetsOnBudgetSheet(sheet);
      if (codeTargets) break;
    }
  }
  if (!codeTargets) {
    for (const name of wb.SheetNames) {
      const sheet = wb.Sheets[name];
      if (!sheet || !sheet['!ref']) continue;
      codeTargets = detectTargetsOnBudgetColumn(sheet);
      if (codeTargets) break;
    }
  }
  if (!codeTargets) return { budgetTargets: null, budgetSource: null };
  const budgetTargets = rollupBudgetTargets(codeTargets, tb);
  if (!budgetTargets) return { budgetTargets: null, budgetSource: null };
  return { budgetTargets, budgetSource: 'excel' };
}

// ============================================================================
// 3. BACKUP EXPORT & RESTORE (.json)
// ============================================================================

function exportVaultBackupFile() {
  const payload = {
    app: 'MIZAN',
    version: 1,
    exportedAt: new Date().toISOString(),
    workspaces: __vaultCache.workspaces || [],
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `mizan-backup-${dateStamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

window.__mizanExportVaultBackup = exportVaultBackupFile;

async function importVaultBackupFile(file) {
  const text = await file.text();
  const parsed = JSON.parse(text);
  if (!parsed || !Array.isArray(parsed.workspaces)) {
    throw new Error('Invalid backup file');
  }
  const vault = loadVault();
  const existingIds = new Set(vault.workspaces.map(w => w.id));
  let addedCount = 0;
  for (const ws of parsed.workspaces) {
    if (!ws || !ws.name) continue;
    if (existingIds.has(ws.id)) {
      const idx = vault.workspaces.findIndex(w => w.id === ws.id);
      vault.workspaces[idx] = ws;
    } else {
      vault.workspaces.push(ws);
    }
    addedCount++;
  }
  saveVault(vault);
  return addedCount;
}

// ============================================================================
// 4. TWO-BUDGET MERGER ENGINE
// ============================================================================

function parsePeriodDate(str) {
  const s = String(str || '').trim();
  if (!s) return NaN;
  let m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) {
    const d = parseInt(m[1], 10), mo = parseInt(m[2], 10), y = parseInt(m[3], 10);
    const ts = new Date(y, mo - 1, d).getTime();
    return Number.isFinite(ts) ? ts : NaN;
  }
  m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    const y = parseInt(m[1], 10), mo = parseInt(m[2], 10), d = parseInt(m[3], 10);
    const ts = new Date(y, mo - 1, d).getTime();
    return Number.isFinite(ts) ? ts : NaN;
  }
  return NaN;
}

function orderReportsChronologically(repA, repB) {
  const ta = parsePeriodDate(repA && (repA.period || repA.fileName));
  const tb = parsePeriodDate(repB && (repB.period || repB.fileName));
  if (Number.isFinite(ta) && Number.isFinite(tb) && tb > ta) return [repB, repA];
  return [repA, repB];
}

function mergeTrialBalancesForComparison(curTb, prevTb) {
  const prevLeafMap = new Map();
  for (const pl of (prevTb.leaves || [])) {
    prevLeafMap.set(pl.code, pl);
  }
  const curCodes = new Set((curTb.leaves || []).map(l => l.code));

  const mergedLeaves = (curTb.leaves || []).map(cl => {
    const pl = prevLeafMap.get(cl.code);
    return {
      ...cl,
      prev: pl ? pl.balance : 0,
    };
  });

  for (const pl of (prevTb.leaves || [])) {
    if (!curCodes.has(pl.code)) {
      mergedLeaves.push({
        ...pl,
        prev: pl.balance,
        debit: 0,
        credit: 0,
        balance: 0,
      });
    }
  }

  const mergedRows = (curTb.rows || []).map(cr => {
    const pr = (prevTb.rows || []).find(x => x.code === cr.code);
    return {
      ...cr,
      prev: pr ? pr.balance : 0,
    };
  });

  return {
    ...curTb,
    rows: mergedRows,
    leaves: mergedLeaves,
  };
}

function activateFullComparison(curRep, prevRep, opts) {
  if (!curRep || !curRep.tb || !prevRep || !prevRep.tb) return;
  const persistPair = !(opts && opts.noPersist === true);
  [curRep, prevRep] = orderReportsChronologically(curRep, prevRep);
  state.comparisonMode = true;
  state.compareCurId = curRep.id;
  state.comparePrevId = prevRep.id;
  state.prevTB = prevRep.tb;

  const curLabel = curRep.period || curRep.fileName || 'Current';
  const prevLabel = prevRep.period || prevRep.fileName || 'Previous';
  state.period = `${curLabel}  ⇄  ${prevLabel}`;
  state.fileName = `${curLabel} vs ${prevLabel}`;

  if (persistPair) persistComparisonPairToWorkspace(curRep, prevRep, curLabel, prevLabel);

  const mergedTb = mergeTrialBalancesForComparison(curRep.tb, prevRep.tb);
  hydrateReportIntoState(mergedTb, state.fileName, false, true);
}

function persistComparisonPairToWorkspace(curRep, prevRep, curLabel, prevLabel) {
  const vault = loadVault();
  const ws = vault.workspaces.find(w => w.id === state.activeWorkspaceId);
  if (!ws) return;
  ws.comparisons = Array.isArray(ws.comparisons) ? ws.comparisons : [];
  const pairKey = `${curRep.id}|${prevRep.id}`;
  const existing = ws.comparisons.find(cp => `${cp.curId}|${cp.prevId}` === pairKey);
  if (existing) {
    existing.label = `${curLabel} ← ${prevLabel}`;
    existing.usedAt = Date.now();
  } else {
    ws.comparisons.unshift({
      id: 'cmp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      curId: curRep.id,
      prevId: prevRep.id,
      label: `${curLabel} ← ${prevLabel}`,
      usedAt: Date.now(),
    });
  }
  ws.comparisons.sort((a, b) => (b.usedAt || 0) - (a.usedAt || 0));
  saveVault(vault);
}

window.__mizanLoadSavedComparison = (cmpId) => {
  const ws = state.activeWorkspace;
  if (!ws || !Array.isArray(ws.comparisons)) return;
  const cp = ws.comparisons.find(c => c.id === cmpId);
  if (!cp) return;
  const reports = ws.reports || [];
  const curRep = reports.find(r => r.id === cp.curId);
  const prevRep = reports.find(r => r.id === cp.prevId);
  if (curRep && prevRep && window.__mizanRunFullComparison) {
    window.__mizanRunFullComparison(cp.curId, cp.prevId);
  }
};

// ============================================================================
// 5. WORKSPACE SESSION & REPORT PERSISTENCE
// ============================================================================

function persistCurrentReportToWorkspace(forceNewReport = false) {
  if (!state.activeWorkspaceId || !state.rawCurrentTb || state.comparisonMode) return;
  const vault = loadVault();
  const ws = vault.workspaces.find(w => w.id === state.activeWorkspaceId);
  if (!ws) return;
  ws.reports = ws.reports || [];

  const computedPeriod = state.period || extractPeriodFromFilename(state.fileName) || new Date().toLocaleDateString('en-GB');
  const existingByPeriod = ws.reports.find(r => r.period === computedPeriod || r.fileName === state.fileName);

  const reportId = forceNewReport
    ? ('rep_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5))
    : (existingByPeriod ? existingByPeriod.id : (state.activeReportId || ('rep_' + Date.now())));

  const snapshot = {
    id: reportId,
    fileName: state.fileName,
    period: computedPeriod,
    updatedAt: Date.now(),
    tb: state.rawCurrentTb,
    benchmarks: (state.settings && state.settings.benchmarks) ? { ...state.settings.benchmarks } : null,
    budgetTargets: state.budgetTargets,
    budgetSource: state.budgetSource,
  };
  const idx = ws.reports.findIndex(r => r.id === reportId);
  if (idx >= 0) ws.reports[idx] = snapshot;
  else ws.reports.unshift(snapshot);

  ws.reports.sort((a, b) => {
    const ta = parsePeriodDate(a.period || a.fileName);
    const tb = parsePeriodDate(b.period || b.fileName);
    return (Number.isFinite(ta) ? ta : -Infinity) - (Number.isFinite(tb) ? tb : -Infinity);
  });

  state.activeReportId = reportId;
  state.activeWorkspace = ws;
  vault.activeWorkspaceId = ws.id;
  vault.activeReportId = reportId;
  saveVault(vault);
}

function openWorkspaceSession(ws, preferredReportId) {
  state.activeWorkspaceId = ws.id;
  state.activeWorkspace = ws;
  state.company = ws.name;
  state.homeGateOpen = false;
  state.unlockTarget = null;
  state.deleteTarget = null;
  state.comparisonMode = false;
  state.prevTB = null;
  state.savedComparison = null;

  const vault = loadVault();
  vault.activeWorkspaceId = ws.id;

  const reports = ws.reports || [];
  const targetRep = reports.find(r => r.id === preferredReportId) || reports[0] || null;
  if (targetRep && targetRep.tb) {
    state.activeReportId = targetRep.id;
    vault.activeReportId = targetRep.id;
    saveVault(vault);
    state.period = targetRep.period || '';
    state.settings = defaultSettings();
    if (targetRep.benchmarks) {
      state.settings.benchmarks = { ...state.settings.benchmarks, ...targetRep.benchmarks };
    }
    hydrateReportIntoState(targetRep.tb, targetRep.fileName, false, false,
      { budgetTargets: targetRep.budgetTargets || null, budgetSource: targetRep.budgetSource || null });
  } else {
    state.activeReportId = null;
    vault.activeReportId = null;
    saveVault(vault);
    state.tb = null;
    state.rawCurrentTb = null;
    state.budgetTargets = null;
    state.budgetSource = null;
    state.statements = null;
    state.summary = null;
    state.ratios = null;
    state.yoy = null;
    state.verification = null;
    state.fileName = '';
    document.getElementById('btn-download').hidden = true;
    showTopbar(true);
    setFileChip();
    renderCurrentView();
  }
}

window.__mizanSetActiveTab = (tab) => { state.activeTab = tab; renderCurrentView(); };
window.__mizanSetSubStmt = (sub) => { state.substmt = sub; state.activeTab = 'statements'; renderCurrentView(); };

window.__mizanOpenComparisonDashboard = () => {
  const reports = (state.activeWorkspace && state.activeWorkspace.reports) ? state.activeWorkspace.reports : [];
  state.comparisonMode = true;
  if (reports.length >= 2) {
    const activeRep = reports.find(r => r.id === state.activeReportId) || reports[0];
    const otherRep = reports.find(r => r.id !== activeRep.id) || reports[1];
    const [curRep, prevRep] = orderReportsChronologically(activeRep, otherRep);
    activateFullComparison(curRep, prevRep);
  } else {
    renderCurrentView();
  }
};

window.__mizanRunFullComparison = (curId, prevId) => {
  const reports = (state.activeWorkspace && state.activeWorkspace.reports) ? state.activeWorkspace.reports : [];
  const curRep = reports.find(r => r.id === curId);
  const prevRep = reports.find(r => r.id === prevId);
  if (curRep && prevRep) {
    activateFullComparison(curRep, prevRep);
  }
};

window.__mizanCompareFile = async (file) => {
  try {
    const prevTb = await loadCompareFile(file);
    const curTb = state.rawCurrentTb || state.tb;
    if (!curTb) return;
    const fakeCurRep = { id: state.activeReportId || 'cur', period: state.period || state.fileName, fileName: state.fileName, tb: curTb };
    const fakePrevRep = { id: 'ext_' + Date.now(), period: extractPeriodFromFilename(file.name) || file.name, fileName: file.name, tb: prevTb };
    activateFullComparison(fakeCurRep, fakePrevRep, { noPersist: true });
  } catch (err) {
    console.error('compare failed', err);
  }
};

window.__mizanCompareSavedReport = (otherReportId) => {
  if (!state.activeWorkspace || !state.tb) return;
  const reports = state.activeWorkspace.reports || [];
  const curRep = reports.find(r => r.id === state.activeReportId) || { id: 'cur', period: state.period, fileName: state.fileName, tb: state.rawCurrentTb || state.tb };
  const prevRep = reports.find(r => r.id === otherReportId);
  if (prevRep) activateFullComparison(curRep, prevRep);
};

window.__mizanSetBenchmark = (key, value) => {
  if (Number.isFinite(value) && value > 0 && state.tb) {
    state.settings.benchmarks[key] = value;
    state.ratios = computeRatios(state.statements, state.summary, state.settings, state.tb);
    state.yoy = computeYoY(state.statements, state.tb, state.settings);
    state.verification = runVerification(state);
    persistCurrentReportToWorkspace();
    renderCurrentView();
  }
};

window.__mizanSaveBudgetTargets = (targets) => {
  if (!state.activeWorkspaceId || !(state.rawCurrentTb || state.tb)) return false;
  const clean = {};
  let real = 0;
  for (const [k, v] of Object.entries(targets || {})) {
    const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/,/g, '').trim());
    if (!Number.isFinite(n) || Math.abs(n) < 0.01) continue;
    clean[k] = n;
    real++;
  }
  const hasTargets = real > 0;
  state.budgetTargets = hasTargets ? clean : null;
  state.budgetSource = hasTargets ? 'manual' : null;

  const reportId = state.comparisonMode ? state.compareCurId : state.activeReportId;
  const vault = loadVault();
  const ws = vault.workspaces.find(w => w.id === state.activeWorkspaceId);
  if (ws) {
    const rep = (ws.reports || []).find(r => r.id === reportId);
    if (rep) {
      rep.budgetTargets = state.budgetTargets;
      rep.budgetSource = state.budgetSource;
      rep.updatedAt = Date.now();
      saveVault(vault);
    }
  }
  state.activeWorkspace = ws || state.activeWorkspace;
  return true;
};

window.__mizanSwitchReport = (reportId) => {
  if (!state.activeWorkspace) return;
  const rep = (state.activeWorkspace.reports || []).find(r => r.id === reportId);
  if (!rep || !rep.tb) return;
  state.comparisonMode = false;
  state.prevTB = null;
  state.activeReportId = rep.id;
  state.period = rep.period || '';
  state.savedComparison = null;
  state.settings = defaultSettings();
  if (rep.benchmarks) {
    state.settings.benchmarks = { ...state.settings.benchmarks, ...rep.benchmarks };
  }
  const vault = loadVault();
  vault.activeReportId = rep.id;
  saveVault(vault);
  hydrateReportIntoState(rep.tb, rep.fileName, false, false,
    { budgetTargets: rep.budgetTargets || null, budgetSource: rep.budgetSource || null });
};

window.__mizanLoadFileIntoWs = (file) => {
  state.comparisonMode = false;
  state.prevTB = null;
  state.activeReportId = null;
  state.period = '';
  state.savedComparison = null;
  readTrialBalanceFile(
    file,
    (tb, fileName, workbook) => onParsed(tb, fileName, workbook),
    err => {
      const slot = document.getElementById('ws-status-slot');
      if (slot) slot.innerHTML = `<div class="error-box">${escHtml(lang === 'ar' ? err.msgAr : err.msgEn)}</div>`;
    }
  );
};

window.__mizanLoadFilesIntoWs = async (files) => {
  if (!state.activeWorkspaceId) return;
  const list = Array.from(files || []).filter(f => f && /\.(xlsx|xls)$/i.test(f.name));
  if (!list.length) return;

  const vault = loadVault();
  const ws = vault.workspaces.find(w => w.id === state.activeWorkspaceId);
  if (!ws) return;
  ws.reports = ws.reports || [];

  const slot = document.getElementById('ws-status-slot');
  const showErr = (msg) => {
    if (slot) slot.innerHTML = `<div class="error-box">${escHtml(msg)}</div>`;
  };
  const parseOne = (file) => new Promise((resolve) => {
    readTrialBalanceFile(
      file,
      (tb, fileName, workbook) => resolve({ ok: true, tb, fileName, file, workbook }),
      err => resolve({ ok: false, file, msgAr: err.msgAr, msgEn: err.msgEn })
    );
  });

  const existingKeys = new Set();
  for (const r of ws.reports) {
    if (r.period) existingKeys.add(r.period);
    if (r.fileName) existingKeys.add(r.fileName);
  }
  let saved = 0;
  let failed = 0;

  for (const file of list) {
    const res = await parseOne(file);
    if (!res.ok) {
      failed++;
      showErr(lang === 'ar' ? res.msgAr : res.msgEn);
      continue;
    }
    const periodFromFile = (res.tb && res.tb.zohoNormalized && res.tb.zohoNormalized.period) || extractPeriodFromFilename(res.fileName);
    const dedupeKey = periodFromFile || res.fileName;
    if (existingKeys.has(dedupeKey)) {
      continue;
    }
    existingKeys.add(dedupeKey);
    const budget = res.workbook ? detectBudgetFromWorkbook(res.workbook, res.tb) : null;
    ws.reports.unshift({
      id: 'rep_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      fileName: res.fileName,
      period: periodFromFile || new Date().toLocaleDateString('en-GB'),
      updatedAt: Date.now(),
      tb: res.tb,
      benchmarks: null,
      budgetTargets: budget ? budget.budgetTargets : null,
      budgetSource: budget ? budget.budgetSource : null,
    });
    saved++;
  }

  if (saved > 0) {
    ws.reports.sort((a, b) => {
      const ta = parsePeriodDate(a.period || a.fileName);
      const tb = parsePeriodDate(b.period || b.fileName);
      const va = Number.isFinite(ta) ? ta : -Infinity;
      const vb = Number.isFinite(tb) ? tb : -Infinity;
      return va - vb;
    });

    const newest = ws.reports[ws.reports.length - 1];
    vault.activeWorkspaceId = ws.id;
    vault.activeReportId = newest.id;
    saveVault(vault);

    state.comparisonMode = false;
    state.prevTB = null;
    state.savedComparison = null;
    state.activeWorkspace = ws;
    state.activeReportId = newest.id;
    state.period = newest.period || '';
    state.settings = defaultSettings();
    if (newest.benchmarks) {
      state.settings.benchmarks = { ...state.settings.benchmarks, ...newest.benchmarks };
    }

    if (slot) slot.innerHTML = '';
    hydrateReportIntoState(newest.tb, newest.fileName, false, false,
      { budgetTargets: newest.budgetTargets || null, budgetSource: newest.budgetSource || null });
  } else if (failed === 0 && slot) {
    slot.innerHTML = `<div class="reading-note">${escHtml(lang === 'ar'
      ? 'جميع الملفات المختارة محفوظة مسبقاً بنفس الفترة.'
      : 'All selected files are already saved with the same period.')}</div>`;
  }
};

window.__mizanLoadSampleIntoWs = async () => {
  state.comparisonMode = false;
  state.prevTB = null;
  state.activeReportId = null;
  state.period = '';
  state.savedComparison = null;
  try {
    const { tb, fileName, workbook } = await loadSampleFile();
    onParsed(tb, fileName, workbook);
  } catch (err) {
    console.error(err);
  }
};

// ============================================================================
// 6. ZOHO BOOKS / ERP TRIAL BALANCE NORMALIZER ACTIONS
// ============================================================================

window.__mizanNormalizeZohoFile = (file) => {
  if (!file) return;
  const slot = document.getElementById('zoho-status-slot');
  if (slot) {
    slot.innerHTML = `<div class="reading-note">${escHtml(lang === 'ar'
      ? `جاري قراءة وتجميع الملف: ${file.name}...`
      : `Reading and grouping file: ${file.name}...`)}</div>`;
  }
  readTrialBalanceFile(
    file,
    (tb, fileName) => {
      state.comparisonMode = false;
      state.prevTB = null;
      state.savedComparison = null;
      state.activeReportId = null;
      state.period = (tb && tb.zohoNormalized && tb.zohoNormalized.period) || extractPeriodFromFilename(fileName) || '';
      if (!state.company && tb && tb.zohoNormalized && tb.zohoNormalized.companyName) {
        state.company = tb.zohoNormalized.companyName;
      }

      if (tb && tb.zohoNormalized) {
        state.zohoNormalized = tb.zohoNormalized;
        state.zohoPendingTb = tb;
        state.zohoPendingFile = fileName;
        // Persist into workspace right away so it also appears under الميزانيات الفردية
        hydrateReportIntoState(tb, fileName, true, false, null);
        state.activeTab = 'zoho_clean';
        renderCurrentView();
        const afterSlot = document.getElementById('zoho-status-slot');
        if (afterSlot) {
          afterSlot.innerHTML = `<div class="reading-note" style="margin-bottom:14px;">${escHtml(lang === 'ar'
            ? `تمت قراءة وتجميع الملف "${fileName}" بنجاح (${tb.zohoNormalized.totals.accountCount} حساب في 22 بنداً) — يمكنك استعراض التجميعة أو الضغط على "اعتماد وتشغيل الميزانية في MIZAN".`
            : `Loaded & grouped "${fileName}" (${tb.zohoNormalized.totals.accountCount} accounts in 22 groups).`)}</div>`;
        }
      } else {
        state.activeTab = 'overview';
        onParsed(tb, fileName, null);
      }
    },
    err => {
      const errSlot = document.getElementById('zoho-status-slot');
      if (errSlot) errSlot.innerHTML = `<div class="error-box">${escHtml(lang === 'ar' ? err.msgAr : err.msgEn)}</div>`;
    }
  );
};

window.__mizanApplyNormalizedZoho = () => {
  const tb = state.zohoPendingTb || (state.zohoNormalized && typeof buildMizanTbFromZoho === 'function' ? buildMizanTbFromZoho(state.zohoNormalized) : null);
  const fileName = state.zohoPendingFile || (state.zohoNormalized && state.zohoNormalized.fileName) || state.fileName || 'Zoho_Cleaned.xlsx';
  if (!tb) return;
  if (!state.company && state.zohoNormalized && state.zohoNormalized.companyName) {
    state.company = state.zohoNormalized.companyName;
  }
  if (state.zohoNormalized && state.zohoNormalized.period) {
    state.period = state.zohoNormalized.period;
  }
  state.comparisonMode = false;
  state.prevTB = null;
  state.activeTab = 'overview';
  hydrateReportIntoState(tb, fileName, true, false, null);
};

window.__mizanDownloadCleanedZoho = async () => {
  const norm = state.zohoNormalized || (state.tb && state.tb.zohoNormalized);
  if (!norm || typeof downloadCleanedZohoExcel !== 'function') return;
  await downloadCleanedZohoExcel(norm, lang);
};

function showTopbar(show) {
  document.getElementById('topbar').hidden = !show;
}

function setFileChip() {
  const chip = document.getElementById('file-chip');
  chip.textContent = state.fileName || state.company || '';
  chip.title = state.fileName || state.company || '';
}

function renderCurrentView() {
  if (state.tb || state.activeWorkspace) {
    renderAppView(state, state.activeTab);
  } else {
    destroyCharts();
    renderHome(state, homeHandlers());
  }
}

function homeHandlers() {
  return {
    getWorkspaces: getWorkspacesList,
    onOpenGate: (open) => {
      state.homeGateOpen = open;
      state.unlockTarget = null;
      state.deleteTarget = null;
      renderHomeStatus('clear');
      renderCurrentView();
    },
    onExportBackup: () => {
      exportVaultBackupFile();
      renderHomeStatus('success', 'تم تنزيل ملف النسخة الاحتياطية بنجاح.', 'Backup file downloaded successfully.');
    },
    onImportBackup: async (file) => {
      try {
        const count = await importVaultBackupFile(file);
        renderCurrentView();
        renderHomeStatus(
          'success',
          `تمت استعادة ${count} ${count === 1 ? 'شركة' : 'شركات'} بنجاح.`,
          `Successfully restored ${count} workspace(s).`
        );
      } catch (err) {
        renderHomeStatus('error', 'ملف النسخة الاحتياطية غير صالح.', 'Invalid backup JSON file.');
      }
    },
    onCreateWorkspace: async (name, pin) => {
      const vault = loadVault();
      const hashedPin = await hashWorkspacePin(pin);
      const newWs = {
        id: 'ws_' + Date.now(),
        name,
        pin: hashedPin,
        createdAt: Date.now(),
        reports: [],
      };
      vault.workspaces.unshift(newWs);
      saveVault(vault);
      openWorkspaceSession(newWs, null);
    },
    onSelectWorkspace: (wsId) => {
      const ws = getWorkspacesList().find(w => w.id === wsId);
      if (!ws) return;
      state.deleteTarget = null;
      renderHomeStatus('clear');
      if (ws.pin) {
        state.unlockTarget = { id: ws.id, name: ws.name };
        renderCurrentView();
      } else {
        openWorkspaceSession(ws, null);
      }
    },
    onUnlockWorkspace: async (wsId, enteredPin) => {
      const ws = getWorkspacesList().find(w => w.id === wsId);
      if (!ws) return;
      const ok = await verifyWorkspacePin(ws.pin, enteredPin);
      if (ok) {
        openWorkspaceSession(ws, null);
      } else {
        renderHomeStatus('error', 'رمز الحماية غير صحيح.', 'Incorrect PIN.');
      }
    },
    onCancelUnlock: () => {
      state.unlockTarget = null;
      renderHomeStatus('clear');
      renderCurrentView();
    },
    onRequestDeleteWorkspace: (wsId) => {
      const ws = getWorkspacesList().find(w => w.id === wsId);
      if (!ws) return;
      state.unlockTarget = null;
      state.deleteTarget = { id: ws.id, name: ws.name, hasPin: Boolean(ws.pin) };
      renderHomeStatus('clear');
      renderCurrentView();
    },
    onConfirmDeleteWorkspace: async (wsId, enteredPin) => {
      const vault = loadVault();
      const ws = vault.workspaces.find(w => w.id === wsId);
      if (!ws) return;
      if (ws.pin) {
        const ok = await verifyWorkspacePin(ws.pin, enteredPin);
        if (!ok) {
          renderHomeStatus('error', 'رمز الحماية غير صحيح — لم يتم حذف الشركة.', 'Incorrect PIN — workspace was not deleted.');
          return;
        }
      }
      vault.workspaces = vault.workspaces.filter(w => w.id !== wsId);
      if (vault.activeWorkspaceId === wsId) {
        vault.activeWorkspaceId = null;
        vault.activeReportId = null;
      }
      saveVault(vault);
      state.deleteTarget = null;
      state.unlockTarget = null;
      renderHomeStatus('clear');
      renderCurrentView();
    },
    onCancelDeleteWorkspace: () => {
      state.deleteTarget = null;
      renderHomeStatus('clear');
      renderCurrentView();
    },
    onFile: file => {
      renderHomeStatus('reading');
      readTrialBalanceFile(
        file,
        (tb, fileName, workbook) => onParsed(tb, fileName, workbook),
        err => {
          renderHomeStatus('error', err.msgAr, err.msgEn);
        }
      );
    },
    onFiles: files => {
      renderHomeStatus('reading');
      let done = 0;
      let lastErr = null;
      const list = Array.from(files || []);
      const next = () => {
        if (done >= list.length) {
          if (lastErr) renderHomeStatus('error', lastErr.msgAr, lastErr.msgEn);
          return;
        }
        const file = list[done++];
        readTrialBalanceFile(
          file,
          (tb, fileName, workbook) => { onParsed(tb, fileName, workbook); next(); },
          err => { lastErr = err; next(); }
        );
      };
      next();
    },
    onCompany: v => { state.company = v; },
    onPeriod: v => { state.period = v; },
    onSample: async () => {
      renderHomeStatus('reading');
      try {
        const { tb, fileName, workbook } = await loadSampleFile();
        onParsed(tb, fileName, workbook);
      } catch (err) {
        if (err && err.msgAr) renderHomeStatus('error', err.msgAr, err.msgEn);
        else renderHomeStatus('error', t('errors.read_fail'), t('errors.read_fail'));
      }
    },
    onStress: async () => {
      renderHomeStatus('reading');
      try {
        const { tb, fileName, workbook } = await loadStressFile();
        onParsed(tb, fileName, workbook);
      } catch (err) {
        if (err && err.msgAr) renderHomeStatus('error', err.msgAr, err.msgEn);
        else renderHomeStatus('error', t('errors.read_fail'), t('errors.read_fail'));
      }
    },
  };
}

function hydrateReportIntoState(tb, fileName, shouldPersist, isMergedComparison = false, budget = null) {
  document.getElementById('btn-download').hidden = false;
  if (!isMergedComparison) {
    state.rawCurrentTb = tb;
  }
  if (tb && tb.zohoNormalized) {
    state.zohoNormalized = tb.zohoNormalized;
  }
  state.budgetTargets = (budget && budget.budgetTargets) || null;
  state.budgetSource = (budget && budget.budgetTargets) ? (budget.budgetSource || null) : null;
  const fp = fingerprintTB(tb);
  if (state.lastFingerprint && state.lastTB !== tb) {
    const d = diffTBs(state.lastTB, tb);
    state.sourceChange = { prev: state.lastFingerprint, next: fp, diff: d };
  } else {
    state.sourceChange = null;
  }
  state.lastFingerprint = fp;
  state.lastTB = tb;
  state.tb = tb;
  state.statements = buildStatements(tb);
  state.summary = buildSummary(state.statements);
  state.settings = state.settings || defaultSettings();
  state.ratios = computeRatios(state.statements, state.summary, state.settings, tb);
  state.yoy = computeYoY(state.statements, tb, state.settings);
  state.verification = runVerification(state);
  state.notes = buildNotes(state.statements, tb, lang);
  window.__mizanNotes = state.notes;
  state.substmt = 'position';
  state.fileName = fileName;
  if (tb && tb.zohoNormalized && tb.zohoNormalized.period) {
    state.period = tb.zohoNormalized.period;
  } else if (!state.period) {
    state.period = extractPeriodFromFilename(fileName);
  }

  if (shouldPersist) {
    persistCurrentReportToWorkspace();
  }
  showTopbar(true);
  setFileChip();
  renderCurrentView();
}

function onParsed(tb, fileName, workbook) {
  state.comparisonMode = false;
  state.prevTB = null;
  const budget = workbook ? detectBudgetFromWorkbook(workbook, tb) : null;
  hydrateReportIntoState(tb, fileName, true, false, budget);
}

function resetToHome() {
  document.getElementById('btn-download').hidden = true;
  document.body.classList.remove('is-dashboard');
  state.tb = null;
  state.rawCurrentTb = null;
  state.prevTB = null;
  state.comparisonMode = false;
  state.statements = null;
  state.summary = null;
  state.ratios = null;
  state.yoy = null;
  state.verification = null;
  state.settings = defaultSettings();
  state.sourceChange = null;
  state.savedComparison = null;
  state.activeTab = 'overview';
  state.substmt = 'position';
  state.fileName = '';
  state.period = '';
  state.budgetTargets = null;
  state.budgetSource = null;
  state.zohoNormalized = null;
  state.zohoPendingTb = null;
  state.zohoPendingFile = '';
  state.activeWorkspaceId = null;
  state.activeWorkspace = null;
  state.activeReportId = null;
  state.homeGateOpen = getWorkspacesList().length > 0;

  const vault = loadVault();
  vault.activeWorkspaceId = null;
  vault.activeReportId = null;
  saveVault(vault);

  showTopbar(false);
  renderCurrentView();
}

async function main() {
  await initLang();
  await initVaultFromIDB();

  document.getElementById('brand').textContent = t('app.title');
  document.getElementById('btn-lang').textContent = lang === 'ar' ? '[ EN ]' : '[ AR ]';
  document.getElementById('btn-new').textContent = lang === 'ar' ? 'مساحات العمل' : 'Workspaces';
  document.getElementById('btn-download').textContent = t('topbar.download');

  document.getElementById('btn-lang').addEventListener('click', () => {
    setLang(lang === 'ar' ? 'en' : 'ar');
    document.getElementById('btn-lang').textContent = lang === 'ar' ? '[ EN ]' : '[ AR ]';
    document.getElementById('btn-new').textContent = lang === 'ar' ? 'مساحات العمل' : 'Workspaces';
    document.getElementById('btn-download').textContent = t('topbar.download');
    document.getElementById('brand').textContent = t('app.title');
    renderCurrentView();
  });

  document.getElementById('btn-new').addEventListener('click', resetToHome);
  document.getElementById('btn-download').addEventListener('click', async () => {
    if (!state.tb) return;
    try {
      await downloadExcel(state, getLang());
    } catch (e) {
      console.error('export failed', e);
    }
  });

  const vault = loadVault();
  if (vault.activeWorkspaceId) {
    const savedWs = vault.workspaces.find(w => w.id === vault.activeWorkspaceId);
    if (savedWs && !savedWs.pin) {
      openWorkspaceSession(savedWs, vault.activeReportId);
      return;
    }
  }

  showTopbar(false);
  renderCurrentView();
}

if (typeof buildStatements === 'undefined' && typeof require !== 'undefined') {
  var { buildStatements } = require('./statements.js');
  var { buildSummary } = require('./summary.js');
  var { computeRatios } = require('./ratios.js');
  var { defaultSettings } = require('./settings.js');
  var { computeYoY, yoyReason, yoySolution } = require('./yoy.js');
  var { buildNotes } = require('./notes.js');
  var { downloadExcel } = require('./excel-export.js');
  var { runVerification } = require('./verification.js');
  var { fingerprintTB, diffTBs } = require('./fingerprint.js');
}

main();