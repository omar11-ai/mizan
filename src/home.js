// Home & Multi-Company Workspace Vault Gate.
// Features:
// - Flagship grainy risograph landing page
// - Local multi-company workspace creation & sleek PIN-protected login
// - Safe deletion guard & full JSON Backup Export / Restore

function renderHome(state, handlers) {
  document.body.classList.add('is-home');
  document.body.classList.remove('is-dashboard');
  const app = document.getElementById('app');
  const nextLangLabel = lang === 'ar' ? '[ EN ]' : '[ AR ]';
  const eyebrowText = lang === 'ar'
    ? 'محرك التدقيق المحاسبي والقوائم المالية'
    : 'TRIAL BALANCE AUDIT & REPORTING ENGINE';
  const headlineTop = lang === 'ar' ? 'وضوح مالي،' : 'Financial clarity,';
  const headlineSerif = lang === 'ar' ? 'بميزانٍ دقيق.' : 'perfectly balanced.';
  const subText = lang === 'ar'
    ? 'أنشئ مساحة عمل مستقلة لكل شركة، احفظ ميزانياتك على جهازك بأمان، وقارن الفترات المالية والقوائم المعتمدة في أي وقت.'
    : 'Create dedicated local workspaces for each company, keep your financial statements saved privately on your device, and compare periods anytime.';
  const heroSubMeta = lang === 'ar'
    ? 'قوائم مالية مدققة آلياً — دقة عشرية كاملة، وخصوصية تامة على جهازك.'
    : 'Auto-audited financial statements — decimal-precise, fully private on your device.';
  const enterLabel = lang === 'ar' ? 'دخول مساحة العمل' : 'Enter Workspace';
  const quickUploadLabel = lang === 'ar' ? 'رفع سريع بدون حفظ' : 'Quick upload';

  const gridHtml = lang === 'ar' ? `
      <div class="landing-grid" aria-hidden="true">
        <div class="v-line" style="left: 9%;"></div>
        <div class="v-line" style="left: 26%;"></div>
        <div class="v-line" style="left: 44%;"></div>
        <div class="h-line" style="top: 34%;"></div>
        <div class="h-line" style="top: 66%;"></div>
        <div class="h-line" style="top: 86%;"></div>
        <span class="scale-tag" style="top: 31%; left: 10%;">250M</span>
        <span class="scale-tag" style="top: 63%; left: 10%;">100M</span>
        <span class="scale-tag" style="top: 83%; left: 10%;">DECIMAL-PRECISE</span>
      </div>` : `
      <div class="landing-grid" aria-hidden="true">
        <div class="v-line" style="left: 56%;"></div>
        <div class="v-line" style="left: 74%;"></div>
        <div class="v-line" style="left: 91%;"></div>
        <div class="h-line" style="top: 34%;"></div>
        <div class="h-line" style="top: 66%;"></div>
        <div class="h-line" style="top: 86%;"></div>
        <span class="scale-tag" style="top: 31%; left: 75%;">250M</span>
        <span class="scale-tag" style="top: 63%; left: 75%;">100M</span>
        <span class="scale-tag" style="top: 83%; left: 75%;">DECIMAL-PRECISE</span>
      </div>`;

  const workspaces = (handlers.getWorkspaces ? handlers.getWorkspaces() : []) || [];
  const inVaultGate = Boolean(state.homeGateOpen);

  let mainContent = '';
  if (!inVaultGate) {
    const savedBadge = workspaces.length > 0 ? ` (${workspaces.length})` : '';
    mainContent = `
      <div class="eyebrow-row">
        <span class="eyebrow-dot"></span>
        <span>${eyebrowText}</span>
      </div>

      <h1 class="hero-headline">
        ${headlineTop}
        <span class="serif-accent">${headlineSerif}</span>
      </h1>

      <p class="hero-sub">${subText}</p>
      <p class="hero-sub-meta">${heroSubMeta}</p>

      <div class="hero-actions">
        <button type="button" class="pill-btn primary" id="btn-enter-vault">
          <span>${enterLabel}${savedBadge}</span>
          <span class="arrow">↗</span>
        </button>
        <button type="button" class="pill-btn secondary" id="btn-sample" data-testid="btn-sample">
          ${t('home.sample')}
        </button>
      </div>

      <div class="hero-meta-bar">
        <button type="button" class="meta-toggle" id="btn-quick-upload">
          <span id="dz-main">${quickUploadLabel} (.xlsx)</span>
        </button>
        <button type="button" class="meta-toggle" id="btn-stress" data-testid="btn-stress">${t('home.stress')}</button>
      </div>
    `;
  } else {
    const lockSvg = '<svg viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
    const wsCards = workspaces.length === 0
      ? `<div class="ws-empty">${lang === 'ar'
          ? 'لا توجد شركات محفوظة بعد. أنشئ أول مساحة عمل على اليسار أو استعد نسخة احتياطية.'
          : 'No saved company workspaces yet. Create your first workspace or restore a backup.'}</div>`
      : workspaces.map(ws => {
          const count = (ws.reports || []).length;
          const metaStr = lang === 'ar'
            ? `${count} ${count === 1 ? 'ميزانية محفوظة' : 'ميزانيات محفوظة'}`
            : `${count} saved ${count === 1 ? 'report' : 'reports'}`;
          const lockHtml = ws.pin
            ? `<span class="lock-pill">${lockSvg} ${lang === 'ar' ? 'محمي برمز' : 'PIN'}</span>`
            : `<span class="lock-pill">${lang === 'ar' ? 'مفتوح' : 'Open'}</span>`;
          return `
            <div class="ws-card" data-ws-id="${escAttr(ws.id)}" role="button" tabindex="0">
              <div class="ws-card-main">
                <span class="ws-card-name">${escHtml(ws.name)}</span>
                <span class="ws-card-meta">${metaStr}</span>
              </div>
              <div class="ws-card-right">
                ${lockHtml}
                <button type="button" class="ws-del-btn" data-ws-del="${escAttr(ws.id)}" title="${lang === 'ar' ? 'حذف الشركة' : 'Delete Workspace'}">✕</button>
              </div>
            </div>`;
        }).join('');

    const unlockSlot = state.unlockTarget ? `
      <div class="pin-unlock-box" id="pin-unlock-box">
        <div class="pin-unlock-top">
          <strong>${lang === 'ar' ? `رمز حماية مساحة: ${escHtml(state.unlockTarget.name)}` : `Unlock: ${escHtml(state.unlockTarget.name)}`}</strong>
          <span style="font-size:0.78rem; color:var(--muted);">${lang === 'ar' ? 'أدخل رمز PIN' : 'Enter PIN'}</span>
        </div>
        <div class="pin-unlock-row">
          <input type="password" inputmode="numeric" maxlength="6" id="unlock-pin-input" placeholder="••••" aria-label="PIN">
          <button type="button" class="sleek-btn dark" id="btn-unlock-submit">${lang === 'ar' ? 'دخول' : 'Unlock'}</button>
          <button type="button" class="sleek-btn ghost" id="btn-unlock-cancel">${lang === 'ar' ? 'إلغاء' : 'Cancel'}</button>
        </div>
      </div>` : '';

    const deleteSlot = state.deleteTarget ? `
      <div class="delete-guard-box" id="delete-guard-box">
        <div class="pin-unlock-top">
          <strong>${lang === 'ar' ? `تحذير: حذف مساحة «${escHtml(state.deleteTarget.name)}»` : `Warning: Delete "${escHtml(state.deleteTarget.name)}"`}</strong>
        </div>
        <div class="delete-guard-sub">
          ${state.deleteTarget.hasPin
            ? (lang === 'ar'
                ? 'سيتم مسح الشركة وجميع ميزانياتها المحفوظة نهائياً. أدخل رمز الحماية (PIN) لتأكيد الحذف:'
                : 'This will permanently erase the company and all saved reports. Enter the PIN to confirm deletion:')
            : (lang === 'ar'
                ? 'سيتم مسح الشركة وجميع ميزانياتها المحفوظة نهائياً من هذا الجهاز ولا يمكن التراجع.'
                : 'This will permanently erase the company and all saved reports from this device.')}
        </div>
        <div class="pin-unlock-row">
          ${state.deleteTarget.hasPin ? `<input type="password" inputmode="numeric" maxlength="6" id="delete-pin-input" placeholder="••••" aria-label="Confirm PIN">` : ''}
          <button type="button" class="sleek-btn danger" id="btn-delete-confirm">${lang === 'ar' ? 'تأكيد الحذف النهائي' : 'Confirm Delete'}</button>
          <button type="button" class="sleek-btn ghost" id="btn-delete-cancel">${lang === 'ar' ? 'إلغاء' : 'Cancel'}</button>
        </div>
      </div>` : '';

    mainContent = `
      <div class="vault-shell">
        <div class="vault-head">
          <div>
            <h2>${lang === 'ar' ? 'بوابة مساحات العمل والشركات' : 'Company Workspaces Vault'}</h2>
            <p>${lang === 'ar'
              ? 'اختر شركة محفوظة في IndexedDB لاستكمال عملك، أو صدّر/استعد نسخة احتياطية.'
              : 'Select a saved company workspace in IndexedDB, or export/restore a full backup.'}</p>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            ${workspaces.length > 0 ? `<button type="button" class="sleek-btn ghost" id="btn-export-backup">${lang === 'ar' ? '↓ تصدير نسخة احتياطية' : '↓ Export Backup'}</button>` : ''}
            <button type="button" class="sleek-btn ghost" id="btn-import-backup">${lang === 'ar' ? '↑ استعادة نسخة' : '↑ Restore Backup'}</button>
            <input type="file" id="backup-file-input" accept=".json" hidden>
            <button type="button" class="sleek-btn ghost" id="btn-back-hero">${lang === 'ar' ? '→ رجوع' : '← Back'}</button>
          </div>
        </div>

        <div class="vault-grid">
          <div>
            <div class="vault-col-title">${lang === 'ar' ? 'الشركات المسجلة على هذا الجهاز (IndexedDB)' : 'Saved Workspaces on This Device (IndexedDB)'}</div>
            <div class="ws-list">${wsCards}</div>
            ${unlockSlot}
            ${deleteSlot}
          </div>

          <div>
            <div class="vault-col-title">${lang === 'ar' ? 'إنشاء مساحة شركة جديدة' : 'Create New Company Space'}</div>
            <form class="vault-form" id="create-ws-form">
              <label>
                ${lang === 'ar' ? 'اسم الشركة أو النشاط' : 'Company or Entity Name'}
                <input type="text" id="new-ws-name" required placeholder="${lang === 'ar' ? 'مثال: شركة الأفق للتجارة العامة' : 'e.g. Horizon General Trading Co.'}">
              </label>
              <label>
                ${lang === 'ar' ? 'رمز حماية PIN (اختياري — 4 أرقام)' : 'Security PIN (optional — 4 digits)'}
                <input type="password" inputmode="numeric" maxlength="6" id="new-ws-pin" class="pin-field" placeholder="••••">
              </label>
              <button type="submit" class="pill-btn primary" style="width:100%; justify-content:center; padding: 15px 24px;">
                <span>${lang === 'ar' ? 'إنشاء والدخول للوحة التحكم' : 'Create & Open Workspace'}</span>
                <span class="arrow">↗</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    `;
  }

  app.innerHTML = `
    <section class="landing-stage" id="dropzone" data-testid="dropzone">
      <div class="landing-grain" aria-hidden="true"></div>
      ${gridHtml}

      <nav class="landing-nav">
        <span class="wordmark">MIZAN</span>
        <div class="nav-actions">
          <button type="button" class="lang-pill" id="home-lang-btn">${nextLangLabel}</button>
        </div>
      </nav>

      <div class="landing-body">
        ${mainContent}
        <input type="file" id="file-input" accept=".xlsx" multiple hidden>
        <div id="status-slot"></div>
      </div>
    </section>
  `;

  const dz = document.getElementById('dropzone');
  const input = document.getElementById('file-input');
  const homeLangBtn = document.getElementById('home-lang-btn');

  homeLangBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const topLangBtn = document.getElementById('btn-lang');
    if (topLangBtn) topLangBtn.click();
  });

  dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('drag'); });
  dz.addEventListener('dragleave', e => {
    if (!dz.contains(e.relatedTarget)) dz.classList.remove('drag');
  });
  dz.addEventListener('drop', e => {
    e.preventDefault();
    dz.classList.remove('drag');
    const xlsxFiles = Array.from(e.dataTransfer.files || []).filter(f => /\.xlsx$/i.test(f.name));
    if (xlsxFiles.length) handlers.onFiles(xlsxFiles);
    else if (e.dataTransfer.files && e.dataTransfer.files[0]) handlers.onFile(e.dataTransfer.files[0]);
  });

  input.addEventListener('change', () => {
    const xlsxFiles = Array.from(input.files || []).filter(f => /\.xlsx$/i.test(f.name));
    if (xlsxFiles.length) handlers.onFiles(xlsxFiles);
    else if (input.files && input.files[0]) handlers.onFile(input.files[0]);
    input.value = '';
  });

  if (!inVaultGate) {
    document.getElementById('btn-enter-vault').addEventListener('click', (e) => {
      e.stopPropagation();
      handlers.onOpenGate(true);
    });
    document.getElementById('btn-quick-upload').addEventListener('click', (e) => {
      e.stopPropagation();
      input.click();
    });
    document.getElementById('btn-sample').addEventListener('click', (e) => {
      e.stopPropagation();
      handlers.onSample();
    });
    document.getElementById('btn-stress').addEventListener('click', (e) => {
      e.stopPropagation();
      handlers.onStress();
    });
    dz.addEventListener('click', (e) => {
      if (e.target === dz || e.target.classList.contains('landing-body') || e.target.classList.contains('landing-grid')) {
        input.click();
      }
    });
  } else {
    document.getElementById('btn-back-hero').addEventListener('click', () => handlers.onOpenGate(false));

    document.getElementById('btn-export-backup')?.addEventListener('click', () => {
      if (handlers.onExportBackup) handlers.onExportBackup();
    });
    const backupInp = document.getElementById('backup-file-input');
    document.getElementById('btn-import-backup')?.addEventListener('click', () => backupInp?.click());
    backupInp?.addEventListener('change', () => {
      const f = backupInp.files && backupInp.files[0];
      if (f && handlers.onImportBackup) handlers.onImportBackup(f);
      backupInp.value = '';
    });

    document.getElementById('create-ws-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('new-ws-name').value.trim();
      const pin = document.getElementById('new-ws-pin').value.trim();
      if (name && handlers.onCreateWorkspace) await handlers.onCreateWorkspace(name, pin);
    });

    app.querySelectorAll('[data-ws-id]').forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-ws-del]')) return;
        handlers.onSelectWorkspace(card.dataset.wsId);
      });
    });

    app.querySelectorAll('[data-ws-del]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (handlers.onRequestDeleteWorkspace) handlers.onRequestDeleteWorkspace(btn.dataset.wsDel);
      });
    });

    const unlockSubmit = document.getElementById('btn-unlock-submit');
    if (unlockSubmit) {
      const pinInput = document.getElementById('unlock-pin-input');
      pinInput.focus();
      const submitPin = async () => await handlers.onUnlockWorkspace(state.unlockTarget.id, pinInput.value.trim());
      unlockSubmit.addEventListener('click', submitPin);
      pinInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitPin(); });
      document.getElementById('btn-unlock-cancel').addEventListener('click', () => handlers.onCancelUnlock());
    }

    const delConfirm = document.getElementById('btn-delete-confirm');
    if (delConfirm && state.deleteTarget) {
      const delPinInp = document.getElementById('delete-pin-input');
      if (delPinInp) delPinInp.focus();
      const submitDelete = async () => await handlers.onConfirmDeleteWorkspace(state.deleteTarget.id, delPinInp ? delPinInp.value.trim() : '');
      delConfirm.addEventListener('click', submitDelete);
      if (delPinInp) delPinInp.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitDelete(); });
      document.getElementById('btn-delete-cancel').addEventListener('click', () => handlers.onCancelDeleteWorkspace());
    }
  }
}

function renderHomeStatus(kind, messageAr, messageEn) {
  const slot = document.getElementById('status-slot');
  if (!slot) return;
  if (kind === 'reading') {
    slot.innerHTML = `<div class="reading-note">${t('home.reading')}</div>`;
  } else if (kind === 'error') {
    const msg = lang === 'ar' ? messageAr : messageEn;
    slot.innerHTML = `<div class="error-box" data-testid="error-box">${escHtml(msg)}</div>`;
  } else if (kind === 'success') {
    const msg = lang === 'ar' ? messageAr : messageEn;
    slot.innerHTML = `<div class="reading-note" style="color:var(--green); font-weight:600;">✓ ${escHtml(msg)}</div>`;
  } else {
    slot.innerHTML = '';
  }
}

function escHtml(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
function escAttr(s) { return escHtml(s ?? ''); }

function extractPeriodFromFilename(fileName) {
  const m = String(fileName).match(/(\d{1,2}-\d{1,2}-\d{4})/);
  return m ? m[1] : '';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { renderHome, renderHomeStatus, extractPeriodFromFilename, escHtml, escAttr };
}