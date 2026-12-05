// App conductor: IndexedDB multi-company vault persistence (with automatic migration
// from legacy localStorage), JSON Backup Export/Restore, SHA-256 PIN hashing,
// safe deletion guard, and direct saved-budget comparison.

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
  statements: null,
  activeTab: 'overview',
  substmt: 'position',
  chartType: 'bar',
  homeGateOpen: false,
  unlockTarget: null,
  deleteTarget: null,
  savedComparison: null,
  activeWorkspaceId: null,
  activeWorkspace: null,
  activeReportId: null,
};

// ============================================================================
// 1. INDEXEDDB STORAGE ENGINE (Large Capacity + Auto-Migration from localStorage)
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

    // One-time seamless migration from legacy localStorage if present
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
    // Fallback to localStorage if IndexedDB is blocked in restricted mode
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
// 2. LIGHTWEIGHT SHA-256 PIN HASHING (Web Crypto API)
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
  // Backwards compatibility with legacy plain-text PINs
  return storedPin === clean;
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
// 4. WORKSPACE SESSION & REPORT PERSISTENCE
// ============================================================================

function persistCurrentReportToWorkspace() {
  if (!state.activeWorkspaceId || !state.tb) return;
  const vault = loadVault();
  const ws = vault.workspaces.find(w => w.id === state.activeWorkspaceId);
  if (!ws) return;
  ws.reports = ws.reports || [];
  const reportId = state.activeReportId || ('rep_' + Date.now());
  const snapshot = {
    id: reportId,
    fileName: state.fileName,
    period: state.period || extractPeriodFromFilename(state.fileName) || new Date().toLocaleDateString('en-GB'),
    updatedAt: Date.now(),
    tb: state.tb,
    benchmarks: (state.settings && state.settings.benchmarks) ? { ...state.settings.benchmarks } : null,
  };
  const idx = ws.reports.findIndex(r => r.id === reportId);
  if (idx >= 0) ws.reports[idx] = snapshot;
  else ws.reports.unshift(snapshot);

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
    hydrateReportIntoState(targetRep.tb, targetRep.fileName, false);
  } else {
    state.activeReportId = null;
    vault.activeReportId = null;
    saveVault(vault);
    state.tb = null;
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

window.__mizanCompareFile = async (file) => {
  try {
    const prevTb = await loadCompareFile(file);
    const otherStatements = buildStatements(prevTb);
    const otherSummary = buildSummary(otherStatements);
    const otherRatios = computeRatios(otherStatements, otherSummary, state.settings, prevTb);
    state.savedComparison = buildComparisonModel('ext', file.name, otherSummary, otherRatios);
    state.sourceChange = {
      prev: fingerprintTB(prevTb), next: fingerprintTB(state.tb),
      diff: diffTBs(prevTb, state.tb),
    };
    state.prevTB = prevTb;
    renderCurrentView();
  } catch (err) {
    console.error('compare failed', err);
  }
};

window.__mizanCompareSavedReport = (otherReportId) => {
  if (!state.activeWorkspace || !state.tb) return;
  const rep = (state.activeWorkspace.reports || []).find(r => r.id === otherReportId);
  if (!rep || !rep.tb) return;
  const otherStatements = buildStatements(rep.tb);
  const otherSummary = buildSummary(otherStatements);
  const otherRatios = computeRatios(otherStatements, otherSummary, state.settings, rep.tb);
  const label = rep.period || rep.fileName || 'Saved Budget';
  state.prevTB = rep.tb;
  state.savedComparison = buildComparisonModel(rep.id, label, otherSummary, otherRatios);
  renderCurrentView();
};

function buildComparisonModel(otherId, otherLabel, otherSummary, otherRatios) {
  const curK = state.summary.keyFigures;
  const othK = otherSummary.keyFigures;
  const curCr = (state.ratios || []).find(r => r.key === 'current_ratio');
  const othCr = (otherRatios || []).find(r => r.key === 'current_ratio');
  return {
    otherReportId: otherId,
    otherLabel,
    rows: [
      { ar: 'إجمالي الأصول', en: 'Total Assets', cur: curK.totalAssets, other: othK.totalAssets },
      { ar: 'إجمالي الإيرادات', en: 'Total Revenue', cur: curK.revenue, other: othK.revenue },
      { ar: 'إجمالي المصروفات والمشتريات', en: 'Total Expenses', cur: curK.totalExpenses, other: othK.totalExpenses },
      { ar: 'صافي الربح / (الخسارة)', en: 'Net Profit / (Loss)', cur: curK.netProfit, other: othK.netProfit },
      { ar: 'النقد والبنوك', en: 'Cash & Banks', cur: curK.cash, other: othK.cash },
      { ar: 'حقوق الملكية', en: 'Total Equity', cur: curK.equity, other: othK.equity },
      {
        ar: 'نسبة التداول',
        en: 'Current Ratio',
        cur: curCr && Number.isFinite(curCr.actual) ? curCr.actual : 0,
        other: othCr && Number.isFinite(othCr.actual) ? othCr.actual : 0,
        isRatio: true,
      },
    ],
  };
}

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

window.__mizanSwitchReport = (reportId) => {
  if (!state.activeWorkspace) return;
  const rep = (state.activeWorkspace.reports || []).find(r => r.id === reportId);
  if (!rep || !rep.tb) return;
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
  hydrateReportIntoState(rep.tb, rep.fileName, false);
};

window.__mizanLoadFileIntoWs = (file) => {
  state.activeReportId = null;
  state.period = '';
  state.savedComparison = null;
  readTrialBalanceFile(
    file,
    (tb, fileName) => onParsed(tb, fileName),
    err => {
      const slot = document.getElementById('ws-status-slot');
      if (slot) slot.innerHTML = `<div class="error-box">${escHtml(lang === 'ar' ? err.msgAr : err.msgEn)}</div>`;
    }
  );
};

window.__mizanLoadSampleIntoWs = async () => {
  state.activeReportId = null;
  state.period = '';
  state.savedComparison = null;
  try {
    const { tb, fileName } = await loadSampleFile();
    onParsed(tb, fileName);
  } catch (err) {
    console.error(err);
  }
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
        (tb, fileName) => onParsed(tb, fileName),
        err => {
          renderHomeStatus('error', err.msgAr, err.msgEn);
        }
      );
    },
    onCompany: v => { state.company = v; },
    onPeriod: v => { state.period = v; },
    onSample: async () => {
      renderHomeStatus('reading');
      try {
        const { tb, fileName } = await loadSampleFile();
        onParsed(tb, fileName);
      } catch (err) {
        if (err && err.msgAr) renderHomeStatus('error', err.msgAr, err.msgEn);
        else renderHomeStatus('error', t('errors.read_fail'), t('errors.read_fail'));
      }
    },
    onStress: async () => {
      renderHomeStatus('reading');
      try {
        const { tb, fileName } = await loadStressFile();
        onParsed(tb, fileName);
      } catch (err) {
        if (err && err.msgAr) renderHomeStatus('error', err.msgAr, err.msgEn);
        else renderHomeStatus('error', t('errors.read_fail'), t('errors.read_fail'));
      }
    },
  };
}

function hydrateReportIntoState(tb, fileName, shouldPersist) {
  document.getElementById('btn-download').hidden = false;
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
  if (!state.period) state.period = extractPeriodFromFilename(fileName);

  if (shouldPersist) {
    persistCurrentReportToWorkspace();
  }
  showTopbar(true);
  setFileChip();
  renderCurrentView();
}

function onParsed(tb, fileName) {
  hydrateReportIntoState(tb, fileName, true);
}

function resetToHome() {
  document.getElementById('btn-download').hidden = true;
  document.body.classList.remove('is-dashboard');
  state.tb = null;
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
      await downloadExcel(state);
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