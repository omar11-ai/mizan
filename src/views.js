// Post-upload Calm Luxury Dashboard with Full Two-Budget Comparison, Zoho Normalizer & Interactive Visualizations.

let __pixelChartMode = 'ratios';
let __donutSideMode = 'assets';
let __chartTypeMode = 'wave'; // wave | tiles | donut | bar | hbar | matrix
let __ditherDonutTab = 'assets';
let __ditherDonutChart = null;
let __cctIdx = 0;
let __dashSearchQuery = '';
let __auditDrawerOpen = false;
let __wsDropdownOpen = false;
let __ddUnlockTarget = null;
let __ddPinError = false;
let __waveHiddenSeries = new Set();
let __waveMetricTab = 'revexp';

const SVG_ICONS = {
  overview: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  statements: '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>',
  ratios: '<svg viewBox="0 0 24 24"><line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg>',
  charts: '<svg viewBox="0 0 24 24"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
  budget: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="2"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="12" y1="14" x2="17" y2="14"/></svg>',
  zoho_clean: '<svg viewBox="0 0 24 24"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
  calendar: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
  folder: '<svg viewBox="0 0 24 24"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
  compare: '<svg viewBox="0 0 24 24"><rect x="4.5" y="10" width="5.5" height="11" rx="1.5"/><rect x="14" y="4" width="5.5" height="17" rx="1.5"/></svg>',
  comparePair: '<svg viewBox="0 0 24 24" fill="none"><rect x="3.5" y="12" width="4" height="8" rx="1.2"/><rect x="10" y="7" width="4" height="13" rx="1.2"/><rect x="16.5" y="3.5" width="4" height="16.5" rx="1.2"/></svg>',
  download: '<svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  alert: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
  chevrons: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="7 15 12 20 17 15"/><polyline points="7 9 12 4 17 9"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
  trend: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 11.5 6 7.5l3 3 5-6"/></svg>',
};

function renderAppView(state, activeTab) {
  document.body.classList.remove('is-home');
  document.body.classList.add('is-dashboard');
  const app = document.getElementById('app');
  const tab = activeTab || 'overview';
  const companyDisplay = state.company || (state.activeWorkspace && state.activeWorkspace.name) || (lang === 'ar' ? 'الميزانية الحالية' : 'Active Ledger');
  const periodDisplay = state.period || state.fileName || (lang === 'ar' ? 'الفترة الحالية' : 'Current Period');

  const sidebarHtml = renderSidebar(state, tab, companyDisplay);
  const topbarHtml = renderMainTopbar(state, tab, companyDisplay);

  if (!state.tb && state.activeWorkspace && tab !== 'zoho_clean') {
    app.innerHTML = `
      <div class="dash-shell">
        ${sidebarHtml}
        <div class="dash-main">
          ${topbarHtml}
          <div class="dash-content">
            <div class="empty-ws-card" id="ws-empty-drop">
              <h3>${lang === 'ar' ? `مساحة عمل: ${escHtml(companyDisplay)}` : `Workspace: ${escHtml(companyDisplay)}`}</h3>
              <p>${lang === 'ar'
                ? 'ارفع ميزانية أو أكثر (.xlsx / .xls) لهذه الشركة — يدعم النظام الصيغة القياسية وملفات Zoho Books مباشرة.'
                : 'Upload 1 or more Trial Balances (.xlsx / .xls) — supports both standard MIZAN and Zoho Books exports.'}</p>
              <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap;">
                <button type="button" class="ctrl-pill dark" id="btn-ws-upload">${lang === 'ar' ? 'رفع ميزانية أو أكثر (.xlsx / .xls)' : 'Upload Trial Balances (.xlsx / .xls)'}</button>
                <button type="button" class="ctrl-pill" id="btn-ws-sample">${t('home.sample')}</button>
              </div>
              <input type="file" id="ws-file-input" accept=".xlsx,.xls" multiple hidden>
              <div id="ws-status-slot"></div>
            </div>
          </div>
        </div>
      </div>
    `;
    wireDashboardShell(app, state);
    return;
  }

  let mainBody = '';
  if (tab === 'zoho_clean') {
    mainBody = renderZohoNormalizerView(state, companyDisplay, periodDisplay);
  } else {
    const tb = state.tb;
    const c = tb.checks;

    const noticeItems = [];
    if (!c.balanced) {
      noticeItems.push({
        id: 'unbalanced-banner',
        text: t('unbalanced.banner')
          .replace('{diff}', fmtAmount(Math.abs(c.balanceDiff || 0)))
          .replace('{side}', (c.balanceDiff || 0) >= 0 ? t('unbalanced.debit_high') : t('unbalanced.credit_high')),
      });
    }
    if (!c.totalsRowHonest) {
      noticeItems.push({
        id: 'totals-dishonest',
        text: t('source.totals_dishonest').replace('{diff}', fmtAmount(c.balanceDiff)),
      });
    }

    const comparisonSelectorBar = state.comparisonMode ? renderComparisonSelectorBar(state) : '';

    if (tab === 'overview') {
      mainBody = renderOverviewDashboard(state, companyDisplay, periodDisplay, noticeItems, comparisonSelectorBar);
    } else if (tab === 'statements') {
      mainBody = comparisonSelectorBar + renderStatementsView(state, state.substmt);
    } else if (tab === 'ratios') {
      mainBody = comparisonSelectorBar + renderRatiosView(state);
    } else if (tab === 'charts') {
      mainBody = comparisonSelectorBar + renderBespokeChartsView(state, companyDisplay, periodDisplay);
    } else if (tab === 'budget') {
      mainBody = renderBudgetView(state, companyDisplay, periodDisplay);
    }
  }

  app.innerHTML = `
    <div class="dash-shell">
      ${sidebarHtml}
      <div class="dash-main">
        ${topbarHtml}
        <div class="dash-content">
          ${mainBody}
        </div>
      </div>
    </div>
  `;

  wireDashboardShell(app, state);
}

// ============================================================================
// FULL TWO-BUDGET COMPARISON SELECTOR BAR
// ============================================================================

function renderComparisonSelectorBar(state) {
  const reports = (state.activeWorkspace && state.activeWorkspace.reports) ? state.activeWorkspace.reports : [];
  const cmpPillDropdown = (id, selectedId, labelHtml) => {
    const selected = reports.find(r => r.id === selectedId) || reports[0] || null;
    const selectedLbl = selected ? (selected.period || selected.fileName || 'Budget') : '—';
    const itemsHtml = reports.map(r => {
      const lbl = r.period || r.fileName || 'Budget';
      const isSel = selected && r.id === selected.id;
      return `
        <button type="button" class="cmp-dd-item${isSel ? ' selected' : ''}" data-cmp-dd-value="${escAttr(r.id)}" data-cmp-dd-for="${id}">
          <span>${escHtml(lbl)}</span>
          ${isSel ? '<span class="cmp-dd-check">✓</span>' : ''}
        </button>
      `;
    }).join('');
    return `
      <div class="cmp-pill-dd" id="${id}">
        <button type="button" class="cmp-pill-trigger" data-cmp-dd-toggle="${id}">
          <span class="cmp-pill-tag">${labelHtml}</span>
          <span class="cmp-pill-value">${escHtml(selectedLbl)}</span>
          <svg class="cmp-pill-caret" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="cmp-dd-menu" data-cmp-dd-menu="${id}" hidden>
          ${itemsHtml}
        </div>
      </div>
    `;
  };

  return `
    <div class="panel-card cmp-selector-bar">
      <div class="cmp-bar-row">
        <div class="cmp-bar-head">
          <span class="cmp-bar-icon">
            ${SVG_ICONS.compare}
          </span>
          <div>
            <div class="cmp-bar-title">
              ${lang === 'ar' ? 'لوحة مقارنة الميزانيات الشاملة (v8)' : 'Full Two-Budget Comparison Dashboard (v8)'}
            </div>
            <div class="cmp-bar-sub">
              ${lang === 'ar'
                ? 'جميع القوائم المالية والنسب والتدفقات النقدية وملف الإكسيل الـ 12 شيت تعرض المقارنة الكاملة بين الفترتين'
                : 'All statements, ratios, cash flows & 12-sheet Excel export reflect the full comparison'}
            </div>
          </div>
        </div>

        ${reports.length >= 2 ? `
          <div class="cmp-bar-controls">
            ${cmpPillDropdown('cmp-select-cur', state.compareCurId, lang === 'ar' ? 'الحالي' : 'Current')}
            ${cmpPillDropdown('cmp-select-prev', state.comparePrevId, lang === 'ar' ? 'السابق' : 'Previous')}
            <button type="button" class="ctrl-pill dark" id="btn-apply-full-cmp">
              ${lang === 'ar' ? 'تحديث المقارنة' : 'Apply'}
            </button>
          </div>
        ` : `
          <div style="display:flex; align-items:center; gap:10px;">
            <span class="muted-note">${lang === 'ar' ? 'ارفع ميزانية ثانية لتفعيل المقارنة الكاملة بين فترتين' : 'Upload a second budget to compare two periods'}</span>
            <button type="button" class="ctrl-pill dark" id="btn-compare-external">${lang === 'ar' ? '+ رفع ميزانية للمقارنة' : '+ Upload Budget'}</button>
          </div>
        `}
      </div>
    </div>
  `;
}

// ============================================================================
// SIDEBAR
// ============================================================================

function renderSidebar(state, activeTab, companyDisplay) {
  const menuTitle = lang === 'ar' ? 'القائمة الرئيسية' : 'MAIN MENU';
  const budgetsTitle = lang === 'ar' ? 'الميزانيات الفردية' : 'SINGLE BUDGETS';
  const compareTitle = lang === 'ar' ? 'مقارنة الملفات' : 'FILE COMPARISON';
  const toolsTitle = lang === 'ar' ? 'أدوات النسخ والبوابة' : 'VAULT & BACKUP';

  const allWorkspaces = (typeof getWorkspacesList === 'function' ? getWorkspacesList() : []) || [];
  const ddItems = allWorkspaces.map(ws => {
    const isCurrent = ws.id === state.activeWorkspaceId;
    return `
      <button type="button" class="ws-dd-item${isCurrent ? ' current' : ''}" data-dd-ws="${escAttr(ws.id)}">
        <span>${escHtml(ws.name)}</span>
        ${ws.pin ? SVG_ICONS.lock : ''}
      </button>
    `;
  }).join('');

  const ddPinPrompt = __ddUnlockTarget ? `
    <div class="ws-dd-pin-box">
      <span>${lang === 'ar' ? `رمز حماية: ${escHtml(__ddUnlockTarget.name)}` : `PIN for ${escHtml(__ddUnlockTarget.name)}`}</span>
      <div class="ws-dd-pin-row">
        <input type="password" inputmode="numeric" maxlength="6" id="dd-pin-input" placeholder="••••" aria-label="PIN">
        <button type="button" class="sleek-btn dark" style="padding:7px 14px;" id="dd-pin-submit">${lang === 'ar' ? 'فتح' : 'Go'}</button>
      </div>
      ${__ddPinError ? `<span style="color:var(--red); font-size:0.74rem;">${lang === 'ar' ? 'الرمز غير صحيح' : 'Incorrect PIN'}</span>` : ''}
    </div>` : '';

  const dropdownHtml = `
    <div class="ws-dropdown" id="ws-dropdown" ${__wsDropdownOpen ? '' : 'hidden'}>
      ${ddItems}
      ${ddPinPrompt}
      ${allWorkspaces.length > 0 ? '<div class="ws-dd-divider"></div>' : ''}
      <button type="button" class="ws-dd-item" id="dd-create-new">
        <span>+ ${lang === 'ar' ? 'إنشاء شركة / مساحة جديدة' : 'New Company Workspace'}</span>
      </button>
    </div>
  `;

  const navItems = [
    ['overview', SVG_ICONS.overview, t('tabs.overview')],
    ['statements', SVG_ICONS.statements, t('tabs.statements')],
    ['ratios', SVG_ICONS.ratios, t('tabs.ratios')],
    ['charts', SVG_ICONS.charts, t('tabs.charts')],
    ['budget', SVG_ICONS.budget, lang === 'ar' ? 'الموازنة التقديرية' : 'Budget'],
    ['zoho_clean', SVG_ICONS.zoho_clean, lang === 'ar' ? 'تهيئة وتجميع الميزان' : 'Zoho TB Cleaner'],
  ].map(([k, icon, label]) => `
    <button type="button" class="sb-nav-btn${k === activeTab ? ' active' : ''}" data-tab="${k}">
      ${icon}
      <span>${escHtml(label)}</span>
    </button>
  `).join('');

  const reports = (state.activeWorkspace && state.activeWorkspace.reports) ? state.activeWorkspace.reports : [];
  const periodItems = reports.map(rep => {
    const isAct = !state.comparisonMode && rep.id === state.activeReportId;
    const lbl = rep.period || rep.fileName || 'Period';
    return `
      <button type="button" class="sb-nav-btn${isAct ? ' active' : ''}" data-switch-report="${escAttr(rep.id)}">
        ${SVG_ICONS.calendar}
        <span>${escHtml(lbl)}</span>
      </button>
    `;
  }).join('');

  const savedComparisons = (state.activeWorkspace && Array.isArray(state.activeWorkspace.comparisons))
    ? state.activeWorkspace.comparisons : [];
  const comparisonItems = savedComparisons.map(cp => {
    const isAct = state.comparisonMode && cp.curId === state.compareCurId && cp.prevId === state.comparePrevId;
    return `
      <button type="button" class="sb-nav-btn sb-comparison-btn${isAct ? ' active' : ''}" data-load-comparison="${escAttr(cp.id)}">
        ${SVG_ICONS.comparePair}
        <span>${escHtml(cp.label)}</span>
      </button>
    `;
  }).join('');

  const ownerName = lang === 'ar' ? 'المدير المالي' : 'Workspace Owner';
  const ownerSub = lang === 'ar' ? 'IndexedDB محلي' : 'IndexedDB Vault';
  const avatarLetter = (companyDisplay || 'M').trim().charAt(0).toUpperCase();

  return `
    <aside class="dash-sidebar">
      <div class="sb-top-group">
        <div class="sb-switcher-wrap">
          <div class="sb-company-box" id="sb-switch-ws" role="button" tabindex="0">
            <div class="sb-company-info">
              <span class="sb-brand-mini">MIZAN</span>
              <span class="sb-company-name">${escHtml(companyDisplay)}</span>
            </div>
            <span class="sb-arrows">${SVG_ICONS.chevrons}</span>
          </div>
          ${dropdownHtml}
        </div>

        <div class="sb-section">
          <div class="sb-section-label">${menuTitle}</div>
          ${navItems}
        </div>

        <div class="sb-short-divider"></div>

        <div class="sb-section">
          <div class="sb-section-label">${budgetsTitle}</div>
          ${periodItems}
          <button type="button" class="sb-nav-btn" id="sb-add-period">
            ${SVG_ICONS.plus}
            <span>${lang === 'ar' ? 'إضافة ميزانية جديدة' : 'Add New Budget'}</span>
          </button>
          <input type="file" id="sb-period-input" accept=".xlsx,.xls" multiple hidden>
        </div>

        <div class="sb-short-divider"></div>

        <div class="sb-section">
          <div class="sb-section-label">${compareTitle}</div>
          <button type="button" class="sb-nav-btn${state.comparisonMode && !state.savedComparison ? ' active' : ''}" id="btn-compare" data-testid="btn-compare">
            ${SVG_ICONS.compare}
            <span>${lang === 'ar' ? 'مقارنة الملفات' : 'Compare Files'}</span>
          </button>
          ${comparisonItems}
          <input type="file" id="compare-input" accept=".xlsx,.xls" hidden>
        </div>

        <div class="sb-short-divider"></div>

        <div class="sb-section">
          <div class="sb-section-label">${toolsTitle}</div>
          <button type="button" class="sb-nav-btn" id="sb-export-backup">
            ${SVG_ICONS.download}
            <span>${lang === 'ar' ? 'نسخة احتياطية (.json)' : 'Backup Vault (.json)'}</span>
          </button>
          <button type="button" class="sb-nav-btn" id="sb-all-workspaces">
            ${SVG_ICONS.folder}
            <span>${lang === 'ar' ? 'بوابة الشركات الرئيسية' : 'Workspaces Portal'}</span>
          </button>
        </div>
      </div>

      <div class="sb-footer-wrap">
        <div class="sb-short-divider" style="margin-bottom: 14px;"></div>
        <div class="sb-user-card">
          <div class="sb-user-left">
            <div class="sb-avatar">${escHtml(avatarLetter)}</div>
            <div class="sb-user-meta">
              <span class="sb-user-name">${escHtml(companyDisplay)}</span>
              <span class="sb-user-role">${ownerName} • ${ownerSub}</span>
            </div>
          </div>
        </div>
      </div>
    </aside>
  `;
}

// ============================================================================
// MAIN TOP UTILITY BAR
// ============================================================================

function renderMainTopbar(state, tab, companyDisplay) {
  const tabNames = {
    overview: state.comparisonMode
      ? (lang === 'ar' ? 'داشبورد مقارنة الميزانيات' : 'Comparison Dashboard')
      : t('tabs.overview'),
    statements: t('tabs.statements'),
    ratios: t('tabs.ratios'),
    charts: t('tabs.charts'),
    budget: lang === 'ar' ? 'الموازنة التقديرية' : 'Budget',
    zoho_clean: lang === 'ar' ? 'تهيئة وتجميع الميزان (Zoho Books)' : 'Zoho TB Normalizer',
  };
  const rootCrumb = lang === 'ar' ? 'مساحات العمل' : 'Workspaces';
  const sep = lang === 'ar' ? '‹' : '›';
  const searchPlaceholder = lang === 'ar' ? 'بحث في الحسابات والبنود...' : 'Search accounts & lines...';
  const nextLangLabel = lang === 'ar' ? '[ EN ]' : '[ عربي ]';

  return `
    <div class="dash-topbar">
      <div class="dash-breadcrumb">
        <span>${rootCrumb}</span>
        <span>${sep}</span>
        <span>${escHtml(companyDisplay)}</span>
        <span>${sep}</span>
        <strong>${escHtml(tabNames[tab] || tabNames.overview)}</strong>
      </div>

      <div class="dash-top-controls">
        <div class="dash-search-box">
          ${SVG_ICONS.search}
          <input type="search" class="dash-search-input" id="dash-search-input" value="${escAttr(__dashSearchQuery)}" placeholder="${escAttr(searchPlaceholder)}">
        </div>
        <button type="button" class="icon-sq-btn" id="dash-lang-btn">${nextLangLabel}</button>
      </div>
    </div>
  `;
}

// ============================================================================
// CLEAN OVERVIEW DASHBOARD
// ============================================================================

function renderOverviewDashboard(state, companyDisplay, periodDisplay, noticeItems, comparisonSelectorBar) {
  const k = state.summary.keyFigures;
  const p = state.statements.position;
  const inc = state.statements.income;

  const noticePillHtml = noticeItems.length > 0 ? `
    <button type="button" class="ctrl-pill notice-pill" id="btn-toggle-audit-drawer">
      ${SVG_ICONS.alert}
      <span>${noticeItems.length} ${lang === 'ar' ? (noticeItems.length === 1 ? 'ملاحظة تدقيق' : 'ملاحظات تدقيق') : (noticeItems.length === 1 ? 'Audit Notice' : 'Audit Notices')}</span>
    </button>` : '';

  const auditDrawerHtml = noticeItems.length > 0 ? `
    <div class="audit-drawer" id="audit-drawer" ${__auditDrawerOpen ? '' : 'hidden'}>
      ${noticeItems.map(n => `
        <div class="audit-item" data-testid="${escAttr(n.id)}">
          <span class="audit-dot"></span>
          <span>${escHtml(n.text)}</span>
        </div>
      `).join('')}
    </div>` : '';

  const fmtDeltaSub = (cur, prev, fallback) => {
    if (!state.comparisonMode || !Number.isFinite(prev) || Math.abs(prev) < 0.01) return fallback;
    const pct = ((cur - prev) / Math.abs(prev)) * 100;
    const sign = pct >= 0 ? '+' : '';
    return `${sign}${pct.toFixed(1)}% ${lang === 'ar' ? 'عن السابق' : 'vs prior'}`;
  };

  const kpiCard = (label, value, sub, sparkHeights, highlight = false) => `
    <div class="nkpi-outer">
      <div class="nkpi-inner">
        <div class="nkpi-text">
          <span class="nkpi-label">${escHtml(label)}</span>
          <span class="nkpi-number">${value}</span>
        </div>
        <div class="nkpi-spark" aria-hidden="true">
          ${sparkHeights.map((h, i) => `<i${i === 3 ? ' class="pk"' : ''} style="height:${h}%; animation-delay:${(0.04 + i * 0.04).toFixed(2)}s"></i>`).join('')}
        </div>
      </div>
      <div class="nkpi-footer">
        <span class="nkpi-info-icon">i</span>
        <span class="nkpi-delta ${highlight ? 'up' : 'neutral'}">${sub}</span>
      </div>
    </div>
  `;
  const SPARKS = [
    [36, 52, 44, 92, 64, 48, 70],
    [30, 48, 62, 96, 56, 74, 42],
    [40, 58, 35, 88, 68, 50, 62],
    [46, 66, 52, 94, 60, 78, 45],
    [52, 40, 66, 90, 58, 72, 48],
    [44, 60, 38, 86, 62, 50, 76],
    [38, 56, 48, 90, 66, 54, 68],
    [42, 64, 50, 92, 58, 70, 46],
  ];
  const L = l => (lang === 'ar' ? l[0] : l[1]);
  const cr = (state.ratios || []).find(r => r.key === 'current_ratio');

  const nestedKpis = `
    <div class="nested-kpi-grid">
      ${kpiCard(L(['إجمالي الأصول', 'TOTAL ASSETS']), fmtAmount(k.totalAssets),
        fmtDeltaSub(k.totalAssets, p.totalAssetsPrev, `${state.tb.leaves.length} ${lang === 'ar' ? 'حساب فرعي' : 'accounts'}`), SPARKS[0])}
      ${kpiCard(L(['إجمالي الالتزامات', 'TOTAL LIABILITIES']), fmtAmount(k.totalLiabilities),
        fmtDeltaSub(k.totalLiabilities, p.totalLiabilitiesPrev, `${lang === 'ar' ? 'خصوم متداولة' : 'Current'} ${fmtAmount(k.currentLiabilities)}`), SPARKS[1])}
      ${kpiCard(L(['إجمالي حقوق الملكية', 'TOTAL EQUITY']), fmtAmount(k.equity),
        fmtDeltaSub(k.equity, p.totalEquityPrev, `${lang === 'ar' ? 'رأس المال ونتيجة الفترة' : 'Capital + period result'}`), SPARKS[2], true)}
      ${kpiCard(L(['نسبة التداول', 'CURRENT RATIO']),
        cr && Number.isFinite(cr.actual) ? cr.actual.toFixed(2) + 'x' : '—',
        cr && Number.isFinite(cr.previous) && state.comparisonMode
          ? `${lang === 'ar' ? 'السابق:' : 'Prior:'} ${cr.previous.toFixed(2)}x`
          : `${lang === 'ar' ? 'المعيار البنكي: 1.50x' : 'Benchmark: 1.50x'}`,
        SPARKS[3], true)}
      ${kpiCard(L(['إجمالي الإيرادات', 'TOTAL REVENUE']), fmtAmount(k.revenue),
        fmtDeltaSub(k.revenue, inc.revenuePrev, `${lang === 'ar' ? 'نشاط + إيجارات' : 'Operating + rentals'}`), SPARKS[4], true)}
      ${kpiCard(L(['إجمالي التكاليف والمصروفات', 'TOTAL COSTS & EXPENSES']), fmtAmount(k.totalExpenses),
        fmtDeltaSub(k.totalExpenses, inc.prevDirectCosts + inc.prevBelowGross, k.revenue > 0 ? `${lang === 'ar' ? 'من الإيراد' : 'of revenue'} ${fmtPct(k.totalExpenses / k.revenue)}` : '—'), SPARKS[5])}
      ${kpiCard(L(['مجمل الربح', 'GROSS PROFIT']), fmtAmount(k.grossProfit),
        k.revenue > 0 ? `${lang === 'ar' ? 'هامش' : 'Margin'} ${fmtPct(k.grossProfit / k.revenue)}` : '—', SPARKS[6])}
      ${kpiCard(L(['صافي ربح الفترة', 'NET PROFIT']), fmtAmount(k.netProfit),
        fmtDeltaSub(k.netProfit, inc.prevNetProfit, k.revenue > 0 ? `${lang === 'ar' ? 'هامش' : 'Margin'} ${fmtPct(k.netProfit / k.revenue)}` : '—'),
        SPARKS[7], k.netProfit >= 0)}
    </div>
  `;

  const chartsRow = `
    <div class="overview-flagship-stack">
      ${renderCellColumnTrend(state)}
      ${renderDitherDonutPanel(state)}
    </div>
  `;

  const bottomTable = renderExecutiveSummaryTable(state);

  return `
    <div class="dash-title-row">
      <h1>${escHtml(companyDisplay)}</h1>
      <div class="dash-action-pills">
        ${noticePillHtml}
        <span class="ctrl-pill">${escHtml(periodDisplay)}</span>
        <button type="button" class="ctrl-pill" id="main-add-period">+ ${lang === 'ar' ? 'إضافة ميزانية' : 'Add Budget'}</button>
        <button type="button" class="ctrl-pill dark" id="main-export-excel">${t('topbar.download')} ↗</button>
      </div>
    </div>
    ${auditDrawerHtml}
    ${comparisonSelectorBar}
    ${nestedKpis}
    ${chartsRow}
    ${bottomTable}
  `;
}

// ============================================================================
// SMOOTH DOTTED-AREA WAVE CHART
// ============================================================================

function getDottedWaveSeries(state) {
  const k = state.summary.keyFigures;
  const p = state.statements.position;
  const inc = state.statements.income;

  if (__waveMetricTab === 'position') {
    const secKeys = ['currentAssets', 'nonCurrentAssets', 'currentLiabilities', 'nonCurrentLiabilities', 'equity'];
    const labels = secKeys.map(sk => (lang === 'ar' ? p.sections[sk].ar : p.sections[sk].en));
    const curVals = secKeys.map(sk => Math.max(0, p.sections[sk].current));
    const prevVals = secKeys.map(sk => Math.max(0, p.sections[sk].previous));
    const deltaPct = (Number.isFinite(p.totalAssetsPrev) && Math.abs(p.totalAssetsPrev) > 0.01)
      ? ((p.totalAssets - p.totalAssetsPrev) / Math.abs(p.totalAssetsPrev)) * 100
      : 0;
    return {
      title: lang === 'ar' ? 'المركز المالي — الحالي مقابل السابق' : 'Financial Position — Current vs Prior',
      sub: escHtml(state.period || (lang === 'ar' ? 'تحليل مقارن للبنود' : 'Comparative Ledger')),
      headline: fmtAmount(k.totalAssets),
      delta: deltaPct,
      labels,
      series: [
        { key: 'cur', label: lang === 'ar' ? 'الفترة الحالية' : 'Current Period', color: '#163E9A', values: curVals },
        { key: 'prev', label: lang === 'ar' ? 'الفترة السابقة' : 'Prior Period', color: '#DE5C3A', values: prevVals },
      ],
    };
  }

  const rows = [
    { lbl: lang === 'ar' ? 'إيراد النشاط' : 'Operating Rev', cur: Math.max(0, inc.lines.find(l => l.key === 'revenue')?.cur || 0), prev: Math.max(0, inc.lines.find(l => l.key === 'revenue')?.prev || 0) },
    { lbl: lang === 'ar' ? 'إجمالي الإيرادات' : 'Total Revenue', cur: Math.max(0, inc.revenue), prev: Math.max(0, inc.revenuePrev) },
    { lbl: lang === 'ar' ? 'مجمل الربح' : 'Gross Profit', cur: Math.max(0, inc.grossProfit), prev: Math.max(0, inc.prevGrossProfit) },
    { lbl: lang === 'ar' ? 'التكاليف المباشرة' : 'Direct Costs', cur: Math.max(0, inc.directCosts), prev: Math.max(0, inc.prevDirectCosts) },
    { lbl: lang === 'ar' ? 'المصاريف الإدارية' : 'Admin & Mktg', cur: Math.max(0, inc.belowGross), prev: Math.max(0, inc.prevBelowGross) },
    { lbl: lang === 'ar' ? 'صافي الربح' : 'Net Profit', cur: Math.max(0, inc.netProfit), prev: Math.max(0, inc.prevNetProfit) },
  ];
  const deltaPct = (Number.isFinite(inc.revenuePrev) && Math.abs(inc.revenuePrev) > 0.01)
    ? ((inc.revenue - inc.revenuePrev) / Math.abs(inc.revenuePrev)) * 100
    : (inc.revenue > 0 ? 100 : 0);

  return {
    title: lang === 'ar' ? 'منحنى الإيرادات والتكاليف والأرباح' : 'Revenue, Costs & Profit Flow',
    sub: escHtml(state.period || (lang === 'ar' ? 'التحليل المرحلي للقائمة' : 'Income Statement Trajectory')),
    headline: fmtAmount(k.revenue),
    delta: deltaPct,
    labels: rows.map(r => r.lbl),
    series: [
      { key: 'cur', label: lang === 'ar' ? 'الفترة الحالية' : 'Current Period', color: '#163E9A', values: rows.map(r => r.cur) },
      { key: 'prev', label: lang === 'ar' ? 'الفترة السابقة' : 'Prior Period', color: '#DE5C3A', values: rows.map(r => r.prev) },
    ],
  };
}

function buildSmoothSvgPath(pts) {
  if (!pts.length) return '';
  if (pts.length === 1) return `M ${pts[0][0]},${pts[0][1]}`;
  let d = `M ${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
    const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
    const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${cp1x.toFixed(2)},${cp1y.toFixed(2)} ${cp2x.toFixed(2)},${cp2y.toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  return d;
}

function renderDottedWaveChart(state, uid = 'wave1') {
  const cfg = getDottedWaveSeries(state);
  const visibleSeries = cfg.series.filter(s => !__waveHiddenSeries.has(s.key));
  const activeSeries = visibleSeries.length ? visibleSeries : cfg.series;
  const allVals = activeSeries.flatMap(s => s.values);
  const top = cctNiceMax(Math.max(1, ...allVals));
  const n = cfg.labels.length;

  const W = 820, H = 225, padL = 54, padR = 24, padT = 16, padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const xAt = i => padL + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const yAt = v => padT + (1 - Math.max(0, v) / top) * plotH;
  const baseY = padT + plotH;

  const ticks = [1, 0.75, 0.5, 0.25, 0];
  const gridSvg = ticks.map(f => {
    const y = yAt(top * f);
    return `
      <line x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}" stroke="rgba(20,22,28,0.09)" stroke-dasharray="3 4" />
      <text x="${padL - 10}" y="${y}" text-anchor="end" dominant-baseline="middle" font-size="11" fill="rgba(20,22,28,0.48)" class="num">${formatCompactAxis(top * f)}</text>
    `;
  }).join('');

  const xLabelsSvg = cfg.labels.map((lbl, i) => `
    <text x="${xAt(i)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="rgba(20,22,28,0.55)">${escHtml(lbl.slice(0, 14))}</text>
  `).join('');

  const patternsSvg = cfg.series.map((s, idx) => `
    <pattern id="${uid}-dots-${idx}" width="5" height="5" patternUnits="userSpaceOnUse">
      <circle cx="1.3" cy="1.3" r="1.1" fill="${s.color}" fill-opacity="0.72" />
      <circle cx="3.8" cy="3.8" r="1.1" fill="${s.color}" fill-opacity="0.72" />
    </pattern>
  `).join('');

  const seriesSvg = cfg.series.map((s, idx) => {
    if (__waveHiddenSeries.has(s.key)) return '';
    const pts = s.values.map((v, i) => [xAt(i), yAt(v)]);
    const lineD = buildSmoothSvgPath(pts);
    const areaD = `${lineD} L ${pts[pts.length - 1][0].toFixed(2)},${baseY} L ${pts[0][0].toFixed(2)},${baseY} Z`;
    const lastPt = pts[pts.length - 1];
    return `
      <path d="${areaD}" fill="url(#${uid}-dots-${idx})" opacity="${idx === 0 ? '0.68' : '0.32'}" />
      <path class="cl-stroke" d="${lineD}" fill="none" stroke="${s.color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
      ${idx === 0 && lastPt ? `
        <g class="cl-pulse-wrap" transform="translate(${lastPt[0].toFixed(2)}, ${lastPt[1].toFixed(2)})">
          <circle class="cl-pulse-ring" r="7" fill="${s.color}" />
          <circle r="7.5" fill="#fbf9f4" />
          <circle r="4.5" fill="${s.color}" />
        </g>
      ` : ''}
    `;
  }).join('');

  const hitZonesSvg = cfg.labels.map((lbl, i) => {
    const colW = plotW / Math.max(1, n);
    const x = xAt(i) - colW / 2;
    const curV = cfg.series[0]?.values[i] ?? 0;
    const prevV = cfg.series[1]?.values[i] ?? 0;
    return `<rect class="cl-hit-col" x="${x}" y="${padT}" width="${colW}" height="${plotH}" fill="transparent"
      data-cl-idx="${i}" data-cl-x="${xAt(i)}" data-cl-y="${yAt(curV)}"
      data-cl-title="${escAttr(lbl)}"
      data-cl-cur="${escAttr(fmtAmount(curV))}"
      data-cl-prev="${escAttr(fmtAmount(prevV))}" />`;
  }).join('');

  const isUp = cfg.delta >= 0;
  const deltaCls = isUp ? 'cl-delta-up' : 'cl-delta-down';
  const deltaArrow = isUp ? '▲' : '▼';

  return `
    <div class="cl-card" id="${uid}-card">
      <div class="cl-head">
        <div>
          <div class="cl-title-row">
            <span class="cl-title">${escHtml(cfg.title)}</span>
            <div class="cl-sub-tabs">
              <button type="button" class="${__waveMetricTab === 'revexp' ? 'active' : ''}" data-wave-tab="revexp">${lang === 'ar' ? 'الإيرادات والأرباح' : 'Revenue & Profit'}</button>
              <button type="button" class="${__waveMetricTab === 'position' ? 'active' : ''}" data-wave-tab="position">${lang === 'ar' ? 'المركز المالي' : 'Position'}</button>
            </div>
          </div>
          <div class="cl-headline-row">
            <strong class="cl-big-num">${escHtml(cfg.headline)}</strong>
            <span class="cl-delta-pill ${deltaCls}">${deltaArrow} ${Math.abs(cfg.delta).toFixed(1)}%</span>
          </div>
          <div class="cl-desc">${cfg.sub}</div>
        </div>
        <div class="cl-glyph-btn" aria-hidden="true">${SVG_ICONS.trend}</div>
      </div>

      <div class="cl-stage" id="${uid}-stage">
        <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none" class="cl-svg">
          <defs>${patternsSvg}</defs>
          ${gridSvg}
          ${xLabelsSvg}
          ${seriesSvg}
          <line id="${uid}-crosshair" x1="0" x2="0" y1="${padT}" y2="${baseY}" stroke="#22242A" stroke-opacity="0.3" stroke-dasharray="3 3" hidden />
          <circle id="${uid}-dot-cur" r="5" fill="#163E9A" stroke="#fbf9f4" stroke-width="2.5" hidden />
          ${hitZonesSvg}
        </svg>

        <div class="cl-tooltip" id="${uid}-tip" hidden>
          <div class="cl-tt-head" id="${uid}-tt-title"></div>
          <div class="cl-tt-row">
            <span><i style="background:#163E9A"></i>${escHtml(cfg.series[0].label)}</span>
            <strong id="${uid}-tt-cur"></strong>
          </div>
          <div class="cl-tt-row">
            <span><i style="background:#DE5C3A"></i>${escHtml(cfg.series[1].label)}</span>
            <strong id="${uid}-tt-prev"></strong>
          </div>
        </div>
      </div>

      <div class="cl-legend">
        ${cfg.series.map(s => {
          const isOff = __waveHiddenSeries.has(s.key);
          return `
            <button type="button" class="cl-leg-btn${isOff ? ' off' : ''}" data-wave-series="${s.key}">
              <i style="background:${s.color}"></i>
              <span>${escHtml(s.label)}</span>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function wireDottedWaveChart(app, state, uid = 'wave1') {
  const card = document.getElementById(`${uid}-card`);
  if (!card) return;
  const stage = document.getElementById(`${uid}-stage`);
  const tip = document.getElementById(`${uid}-tip`);
  const ttTitle = document.getElementById(`${uid}-tt-title`);
  const ttCur = document.getElementById(`${uid}-tt-cur`);
  const ttPrev = document.getElementById(`${uid}-tt-prev`);
  const crosshair = document.getElementById(`${uid}-crosshair`);
  const dotCur = document.getElementById(`${uid}-dot-cur`);

  card.querySelectorAll('.cl-hit-col').forEach(rect => {
    rect.addEventListener('mouseenter', () => {
      const cx = parseFloat(rect.dataset.clX || '0');
      const cy = parseFloat(rect.dataset.clY || '0');
      if (crosshair) {
        crosshair.setAttribute('x1', cx);
        crosshair.setAttribute('x2', cx);
        crosshair.removeAttribute('hidden');
      }
      if (dotCur && !__waveHiddenSeries.has('cur')) {
        dotCur.setAttribute('cx', cx);
        dotCur.setAttribute('cy', cy);
        dotCur.removeAttribute('hidden');
      }
      if (tip) {
        ttTitle.textContent = rect.dataset.clTitle || '';
        ttCur.textContent = rect.dataset.clCur || '';
        ttPrev.textContent = rect.dataset.clPrev || '';
        const pctX = (cx / 820) * 100;
        tip.style.left = `clamp(90px, ${pctX}%, calc(100% - 90px))`;
        tip.hidden = false;
      }
    });
  });

  stage?.addEventListener('mouseleave', () => {
    if (tip) tip.hidden = true;
    crosshair?.setAttribute('hidden', 'true');
    dotCur?.setAttribute('hidden', 'true');
  });

  card.querySelectorAll('[data-wave-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      __waveMetricTab = btn.dataset.waveTab;
      renderAppView(state, state.activeTab);
    });
  });

  card.querySelectorAll('[data-wave-series]').forEach(btn => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.waveSeries;
      if (__waveHiddenSeries.has(k)) __waveHiddenSeries.delete(k);
      else __waveHiddenSeries.add(k);
      renderAppView(state, state.activeTab);
    });
  });
}

// ============================================================================
// POSITION COLUMNS & HORIZONTAL CHARTS
// ============================================================================

function renderPositionColumnsChart(state) {
  const p = state.statements.position;
  const secKeys = ['currentAssets', 'nonCurrentAssets', 'currentLiabilities', 'nonCurrentLiabilities', 'equity'];
  const secs = secKeys.map(kk => p.sections[kk]);
  const maxVal = Math.max(...secs.map(s => Math.max(Math.abs(s.current), Math.abs(s.previous))), 1);
  const items = secs.map((s, i) => ({
    label: lang === 'ar' ? s.ar : s.en,
    curPct: Math.max(3, Math.round(Math.abs(s.current) / maxVal * 100)),
    prevPct: Math.max(3, Math.round(Math.abs(s.previous) / maxVal * 100)),
    cur: s.current, prev: s.previous, i,
  }));
  return `
    <div class="panel-card">
      <div class="panel-head">
        <span class="panel-title">${lang === 'ar' ? 'بنود المركز المالي — الحالي مقابل السابق' : 'POSITION LINES — CURRENT VS PREVIOUS'}</span>
        <div class="chart-legend">
          <span class="legend-item"><i class="legend-sq" style="background:#163E9A;"></i>${lang === 'ar' ? 'الحالي' : 'CURRENT'}</span>
          <span class="legend-item"><i class="legend-sq gray"></i>${lang === 'ar' ? 'السابق' : 'PREVIOUS'}</span>
        </div>
      </div>
      <div class="bar-chart-hover-tip" id="bar-chart-tip" hidden>
        <div class="bar-tip-title" id="bar-tip-title"></div>
        <div class="bar-tip-rows">
          <span class="bar-tip-amount" id="bar-tip-amount"></span>
          <span class="bar-tip-pct" id="bar-tip-pct"></span>
        </div>
      </div>
      <div class="thin-bars-wrap" style="display:grid; grid-template-columns:repeat(5,1fr); gap:18px; align-items:end; height:240px; padding-top:10px;">
        ${items.map(it => `
          <div style="display:flex; flex-direction:column; align-items:center; gap:6px; height:100%; justify-content:flex-end;">
            <div style="display:flex; gap:6px; align-items:flex-end; height:100%; width:100%; justify-content:center;">
              <div class="bar-cell silver" style="width:26%; height:${it.prevPct}%;" data-bar-label="${escAttr(it.label)}" data-bar-val="${escAttr(fmtAmount(it.prev))}" data-bar-pct="${it.prevPct}" data-bar-kind="prev"></div>
              <div class="bar-cell cobalt" style="width:26%; height:${it.curPct}%;" data-bar-label="${escAttr(it.label)}" data-bar-val="${escAttr(fmtAmount(it.cur))}" data-bar-pct="${it.curPct}" data-bar-kind="cur"></div>
            </div>
            <span style="font-size:0.74rem; color:var(--muted); white-space:nowrap;">${escHtml(it.label)}</span>
          </div>`).join('')}
      </div>
    </div>
  `;
}

function renderPositionHorizontalChart(state) {
  const p = state.statements.position;
  const secKeys = ['currentAssets', 'nonCurrentAssets', 'currentLiabilities', 'nonCurrentLiabilities', 'equity'];
  const secs = secKeys.map(kk => p.sections[kk]);
  const maxVal = Math.max(...secs.map(s => Math.max(Math.abs(s.current), Math.abs(s.previous))), 1);
  const items = secs.map((s, i) => ({
    label: lang === 'ar' ? s.ar : s.en,
    curPct: Math.max(3, Math.round(Math.abs(s.current) / maxVal * 100)),
    prevPct: Math.max(3, Math.round(Math.abs(s.previous) / maxVal * 100)),
    cur: s.current, prev: s.previous, i,
  }));
  return `
    <div class="panel-card">
      <div class="panel-head">
        <span class="panel-title">${lang === 'ar' ? 'بنود المركز المالي (أفقي) — الحالي مقابل السابق' : 'POSITION LINES (HORIZONTAL)'}</span>
        <div class="chart-legend">
          <span class="legend-item"><i class="legend-sq dark"></i>${lang === 'ar' ? 'الحالي' : 'CURRENT'}</span>
          <span class="legend-item"><i class="legend-sq gray"></i>${lang === 'ar' ? 'السابق' : 'PREVIOUS'}</span>
        </div>
      </div>
      <div class="hbar-list" style="padding-top:8px;">
        ${items.map(it => `
          <div class="hbar-item">
            <div class="hbar-top">
              <span>${escHtml(it.label)}</span>
              <strong>${fmtAmount(it.cur)} <span style="color:var(--muted); font-weight:400;">/ ${fmtAmount(it.prev)}</span></strong>
            </div>
            <div class="hbar-track"><div class="hbar-fill hbar-grad-charcoal" style="width:${it.curPct}%;"></div></div>
            <div class="hbar-track" style="height:7px; margin-top:-2px;"><div class="hbar-fill hbar-grad-silver" style="width:${it.prevPct}%;"></div></div>
          </div>`).join('')}
      </div>
    </div>
  `;
}

// ============================================================================
// STRUCTURE DONUT DATA & CANVAS DITHER DONUT
// ============================================================================

function structureDonutData(state, which) {
  const p = state.statements.position;
  if (which === 'assets') {
    const lines = p.lines.filter(l =>
      ['banks', 'receivables', 'wip', 'other_debit', 'fixed_assets', 'inv_re', 'inv_funds', 'related_dr'].includes(l.key)
      && Math.abs(l.cur) > 0.01);
    return {
      title: lang === 'ar' ? 'توزيع هيكل الأصول' : 'ASSET STRUCTURE',
      center: lang === 'ar' ? 'إجمالي الأصول' : 'Total Assets',
      total: p.totalAssets,
      items: lines.map(l => ({ label: lang === 'ar' ? l.ar : l.en, val: l.cur })),
    };
  }
  const lines = p.lines.filter(l =>
    ['suppliers', 'overdraft', 'other_credit', 'related_cr', 'loans_lt', 'emp_prov', 'inv_loss'].includes(l.key)
    && Math.abs(l.cur) > 0.01);
  const eqItems = [{ label: lang === 'ar' ? 'إجمالي حقوق الملكية' : 'Total Equity', val: p.totalEquity }];
  return {
    title: lang === 'ar' ? 'هيكل الالتزامات والملكية' : 'LIABILITIES & EQUITY',
    center: lang === 'ar' ? 'الالتزامات والملكية' : 'Liab. & Equity',
    total: p.totalLiabilities + p.totalEquity,
    items: [...lines.map(l => ({ label: lang === 'ar' ? l.ar : l.en, val: l.cur })), ...eqItems],
  };
}

const DITHER_DONUT_COLORS = ['#22242A', '#163E9A', '#DE5C3A', '#475569', '#64748B', '#94A3B8'];

function ditherDonutData(state, which) {
  if (which === 'expenses') {
    const inc = state.statements.income;
    const items = [
      { label: lang === 'ar' ? 'تكلفة النشاط والمشتريات' : 'Cost of activity and purchases', val: inc.purchases },
      { label: lang === 'ar' ? 'مصاريف التشغيل' : 'Operating expenses', val: inc.opExpenses },
      { label: lang === 'ar' ? 'مصاريف إدارية وعمومية' : 'Administrative and general expenses', val: inc.adminExpenses },
      { label: lang === 'ar' ? 'مصاريف دعاية وإعلان' : 'Advertising and publicity expenses', val: inc.advertising },
      { label: lang === 'ar' ? 'مصاريف تمويل' : 'Financing expenses', val: inc.financing },
    ].filter(i => i.val > 0.01);
    return {
      title: lang === 'ar' ? 'توزيع المصروفات' : 'Expense Distribution',
      sub: lang === 'ar' ? 'توزيع بنود التكاليف والمصروفات الفعلية' : 'Dithered canvas breakdown of costs & expenses',
      center: lang === 'ar' ? 'إجمالي المصروفات' : 'Total Expenses',
      total: items.reduce((a, i) => a + i.val, 0),
      items,
    };
  }
  const data = structureDonutData(state, which === 'liabilities' ? 'liabilities' : 'assets');
  const positives = data.items.filter(i => i.val > 0.01);
  const total = positives.reduce((a, i) => a + i.val, 0);
  return {
    ...data,
    sub: lang === 'ar' ? 'رسم تفاعلي بالفيزياء الحية لبنود الميزانية' : 'Dithered canvas chart with real-time spring physics',
    items: positives,
    total,
  };
}

const DITHER_DONUT_GEO = { rIn: 55, rOut: 86, cr: 6, gap: 0.07, cell: 4.5 };

function ditherHash(x, y) {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function drawRoundedWedge(ctx, cx, cy, rIn, rOut, aStart, aEnd, cr) {
  const sweep = aEnd - aStart;
  const maxCr = Math.min(cr, (rOut - rIn) / 2, (sweep * rIn) / 2);
  if (sweep <= 0.001) return;
  const aStartIn = aStart + maxCr / rIn;
  const aEndIn = aEnd - maxCr / rIn;
  const aStartOut = aStart + maxCr / rOut;
  const aEndOut = aEnd - maxCr / rOut;

  ctx.moveTo(cx + rIn * Math.cos(aStartIn), cy + rIn * Math.sin(aStartIn));
  ctx.arc(cx, cy, rIn, aStartIn, aEndIn);
  ctx.arcTo(cx + rIn * Math.cos(aEnd), cy + rIn * Math.sin(aEnd), cx + rOut * Math.cos(aEnd), cy + rOut * Math.sin(aEnd), maxCr);
  ctx.arcTo(cx + rOut * Math.cos(aEnd), cy + rOut * Math.sin(aEnd), cx + rOut * Math.cos(aEndOut), cy + rOut * Math.sin(aEndOut), maxCr);
  ctx.arc(cx, cy, rOut, aEndOut, aStartOut, true);
  ctx.arcTo(cx + rOut * Math.cos(aStart), cy + rOut * Math.sin(aStart), cx + rIn * Math.cos(aStart), cy + rIn * Math.sin(aStart), maxCr);
  ctx.arcTo(cx + rIn * Math.cos(aStart), cy + rIn * Math.sin(aStart), cx + rIn * Math.cos(aStartIn), cy + rIn * Math.sin(aStartIn), maxCr);
}

function ditherDonutSlices(items) {
  const total = items.reduce((a, i) => a + i.val, 0) || 1;
  const g = DITHER_DONUT_GEO;
  let a = -Math.PI / 2;
  return items.map((it, idx) => {
    const frac = it.val / total;
    const sweep = frac * Math.PI * 2;
    const aStart = a + g.gap / 2;
    const aEnd = Math.max(aStart, a + sweep - g.gap / 2);
    a += sweep;
    return {
      ...it, idx, frac,
      pct: Math.round(frac * 100),
      color: DITHER_DONUT_COLORS[idx % DITHER_DONUT_COLORS.length],
      aStart, aEnd, mid: (aStart + aEnd) / 2,
    };
  });
}

function mountDitherDonutCanvas(canvas, options) {
  const GEO = DITHER_DONUT_GEO;
  const LOGICAL = 200;
  const CENTER = 100;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ctx = canvas.getContext('2d');
  canvas.width = LOGICAL * dpr;
  canvas.height = LOGICAL * dpr;

  let slices = ditherDonutSlices(options.items);
  let fromShares = slices.map(s => s.frac);
  let targetShares = slices.map(s => s.frac);
  let dispShares = slices.map(s => s.frac);
  let morphStart = 0;
  let hoveredIdx = -1;
  let time = 0;
  let disposed = false;

  const smoothstep = (min, max, val) => {
    const x = Math.max(0, Math.min(1, (val - min) / (max - min)));
    return x * x * (3 - 2 * x);
  };

  function setItems(newItems) {
    const next = ditherDonutSlices(newItems);
    fromShares = dispShares.slice();
    while (fromShares.length < next.length) fromShares.push(0);
    targetShares = next.map(s => s.frac);
    dispShares = fromShares.slice();
    slices = next;
    morphStart = performance.now();
    hoveredIdx = -1;
    if (options.onHover) options.onHover(null);
  }

  function setHover(idx) {
    if (hoveredIdx === idx) return;
    hoveredIdx = idx;
    if (options.onHover) options.onHover(idx >= 0 && idx < slices.length ? slices[idx] : null);
  }

  function hitTest(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * LOGICAL;
    const y = ((clientY - rect.top) / rect.height) * LOGICAL;
    const dx = x - CENTER, dy = y - CENTER;
    const dist = Math.hypot(dx, dy);
    if (dist < GEO.rIn - 5 || dist > GEO.rOut + 8) return -1;
    let startAngle = -Math.PI / 2;
    for (let i = 0; i < dispShares.length; i++) {
      const sweep = dispShares[i] * Math.PI * 2;
      let a = Math.atan2(dy, dx) - startAngle;
      while (a < 0) a += Math.PI * 2;
      while (a >= Math.PI * 2) a -= Math.PI * 2;
      if (a <= sweep) return i;
      startAngle += sweep;
    }
    return -1;
  }

  function frame(now) {
    if (disposed) return;
    time += reduceMotion ? 0 : 0.02;
    const t = reduceMotion || morphStart === 0 ? 1 : Math.min(1, (now - morphStart) / 500);
    const e = 1 - Math.pow(2, -10 * t);
    for (let i = 0; i < targetShares.length; i++) {
      dispShares[i] = (fromShares[i] || 0) + (targetShares[i] - (fromShares[i] || 0)) * e;
    }

    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(dpr, dpr);

    let startAngle = -Math.PI / 2;
    for (let i = 0; i < dispShares.length; i++) {
      const share = dispShares[i];
      if (!share || share <= 0.001) continue;
      const sweep = share * Math.PI * 2;
      const aStart = startAngle + GEO.gap / 2;
      const aEnd = Math.max(aStart, startAngle + sweep - GEO.gap / 2);
      const isHovered = hoveredIdx === i;
      const isAnyHovered = hoveredIdx !== -1;
      const sliceColor = slices[i]?.color || DITHER_DONUT_COLORS[i % DITHER_DONUT_COLORS.length];

      ctx.save();
      if (isHovered) {
        const mid = (aStart + aEnd) / 2;
        ctx.translate(Math.cos(mid) * 6, Math.sin(mid) * 6);
      }
      ctx.beginPath();
      drawRoundedWedge(ctx, CENTER, CENTER, GEO.rIn, GEO.rOut, aStart, aEnd, GEO.cr);
      ctx.clip();

      ctx.globalAlpha = isHovered ? 1.0 : isAnyHovered ? 0.28 : 0.88;
      ctx.fillStyle = sliceColor;

      const cell = GEO.cell;
      for (let x = 14; x <= 186; x += cell) {
        for (let y = 14; y <= 186; y += cell) {
          const dx = x - CENTER, dy = y - CENTER;
          const dist = Math.hypot(dx, dy);
          if (dist < GEO.rIn - cell || dist > GEO.rOut + cell) continue;
          let normA = Math.atan2(dy, dx) - aStart;
          while (normA < 0) normA += Math.PI * 2;
          while (normA >= Math.PI * 2) normA -= Math.PI * 2;
          if (normA > aEnd - aStart) continue;

          const fullness = smoothstep(0.55, 1.0, (dist - GEO.rIn) / (GEO.rOut - GEO.rIn));
          const waveRaw = reduceMotion ? 0 : Math.sin(dist * 0.1 - time) + Math.sin(Math.atan2(dy, dx) * 3 + time * 1.5);
          const wave = smoothstep(-1.5, 1.5, waveRaw);
          const jitter = ditherHash(x, y);
          const size = cell * ((isHovered ? 0.52 : 0.42) + 0.34 * fullness + 0.22 * wave) * (0.8 + 0.35 * jitter);
          ctx.fillRect(x - size / 2, y - size / 2, size, size);
        }
      }
      ctx.restore();
      startAngle += sweep;
    }
    ctx.restore();
    requestAnimationFrame(frame);
  }

  canvas.addEventListener('mousemove', e => setHover(hitTest(e.clientX, e.clientY)));
  canvas.addEventListener('mouseleave', () => setHover(-1));
  requestAnimationFrame(frame);

  return { setItems, setHover, dispose() { disposed = true; } };
}

function renderDitherDonutPanel(state) {
  const data = ditherDonutData(state, __ditherDonutTab);
  const total = data.items.reduce((a, i) => a + i.val, 0) || 1;
  const tabs = [
    ['assets', lang === 'ar' ? 'الأصول' : 'Assets'],
    ['liabilities', lang === 'ar' ? 'الالتزامات والملكية' : 'Liab & Eq'],
    ['expenses', lang === 'ar' ? 'المصروفات' : 'Expenses'],
  ];
  const rows = data.items.map((it, idx) => {
    const color = DITHER_DONUT_COLORS[idx % DITHER_DONUT_COLORS.length];
    const pct = Math.round((it.val / total) * 100);
    return `
      <div class="dither-light-row" data-dither-idx="${idx}">
        <div class="dither-light-left">
          <span class="dither-dot" style="background:${color};"></span>
          <span class="dither-light-name">${escHtml(it.label)}</span>
        </div>
        <div class="dither-light-right">
          <span class="dither-light-val">${fmtAmount(it.val)}</span>
          <span class="dither-light-pct">${pct}%</span>
        </div>
      </div>
    `;
  }).join('');

  return `
    <div class="dither-light-card">
      <div class="dither-light-head">
        <div class="dither-light-title-wrap">
          <div class="dither-light-icon">${SVG_ICONS.overview}</div>
          <div>
            <h4 class="dither-light-title" id="dither-panel-title">${escHtml(data.title)}</h4>
            <p class="dither-light-sub">${escHtml(data.sub)}</p>
          </div>
        </div>
        <div class="dither-light-tabs" id="dither-tab-toggle">
          ${tabs.map(([id, lbl]) => `<button type="button" class="${__ditherDonutTab === id ? 'active' : ''}" data-dither-tab="${id}">${escHtml(lbl)}</button>`).join('')}
        </div>
      </div>

      <div class="dither-light-body">
        <div class="dither-light-canvas-box">
          <canvas id="dither-donut-canvas" width="200" height="200"></canvas>
          <div class="dither-light-readout" id="dither-light-readout">
            <span id="dither-center-name">${escHtml(data.center)}</span>
            <strong id="dither-center-val">${formatCompactAxis(data.total)}</strong>
          </div>
        </div>
        <div class="dither-light-list" id="dither-legend-list">
          ${rows}
        </div>
      </div>
    </div>
  `;
}

function wireDitherDonutPanel(app, state) {
  const canvas = document.getElementById('dither-donut-canvas');
  if (!canvas) return;
  const centerName = document.getElementById('dither-center-name');
  const centerVal = document.getElementById('dither-center-val');
  const panelTitle = document.getElementById('dither-panel-title');
  const legendList = document.getElementById('dither-legend-list');
  const tabToggle = document.getElementById('dither-tab-toggle');

  const currentData = () => ditherDonutData(state, __ditherDonutTab);
  const showSlice = (slice) => {
    const data = currentData();
    if (!slice) {
      centerName.textContent = data.center;
      centerVal.textContent = formatCompactAxis(data.total);
    } else {
      centerName.textContent = slice.label;
      centerVal.textContent = `${slice.pct}%`;
    }
  };

  if (__ditherDonutChart) __ditherDonutChart.dispose();
  __ditherDonutChart = mountDitherDonutCanvas(canvas, {
    items: currentData().items,
    onHover: showSlice,
  });

  const bindRows = () => {
    legendList.querySelectorAll('.dither-light-row').forEach(row => {
      const idx = parseInt(row.dataset.ditherIdx, 10);
      row.addEventListener('mouseenter', () => {
        row.classList.add('hovered');
        if (__ditherDonutChart) __ditherDonutChart.setHover(idx);
      });
      row.addEventListener('mouseleave', () => {
        row.classList.remove('hovered');
        if (__ditherDonutChart) __ditherDonutChart.setHover(-1);
      });
    });
  };
  bindRows();

  tabToggle?.querySelectorAll('[data-dither-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      __ditherDonutTab = btn.dataset.ditherTab;
      const data = currentData();
      const total = data.items.reduce((a, i) => a + i.val, 0) || 1;
      tabToggle.querySelectorAll('[data-dither-tab]').forEach(b => b.classList.toggle('active', b === btn));
      panelTitle.textContent = data.title;
      __ditherDonutChart.setItems(data.items);
      showSlice(null);
      legendList.innerHTML = data.items.map((it, idx) => {
        const color = DITHER_DONUT_COLORS[idx % DITHER_DONUT_COLORS.length];
        const pct = Math.round((it.val / total) * 100);
        return `
          <div class="dither-light-row" data-dither-idx="${idx}">
            <div class="dither-light-left">
              <span class="dither-dot" style="background:${color};"></span>
              <span class="dither-light-name">${escHtml(it.label)}</span>
            </div>
            <div class="dither-light-right">
              <span class="dither-light-val">${fmtAmount(it.val)}</span>
              <span class="dither-light-pct">${pct}%</span>
            </div>
          </div>
        `;
      }).join('');
      bindRows();
    });
  });
}

// ============================================================================
// CELL COLUMN TREND
// ============================================================================

function cctNiceMax(max) {
  if (!(max > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(max)));
  for (const m of [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10]) if (m * p >= max) return m * p;
  return 10 * p;
}

function getCctMetrics(state) {
  const k = state.summary.keyFigures;
  const p = state.statements.position;
  const inc = state.statements.income;

  const buildDenseCols = (leaves, fallbackLines) => {
    const raw = (leaves && leaves.length >= 6)
      ? leaves.slice(0, 42).map(l => ({ label: `${l.code} ${l.name}`, val: Math.abs(l.balance || l.cur || 0) })).filter(x => x.val > 0)
      : fallbackLines.map(l => ({ label: lang === 'ar' ? l.ar : l.en, val: Math.abs(l.cur || l.actual || 0) }));
    if (raw.length >= 24) return raw;
    const out = [];
    const target = 36;
    for (let i = 0; i < target; i++) {
      const src = raw[i % Math.max(1, raw.length)] || { label: '—', val: 0 };
      const jitter = 0.88 + (((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1) * 0.24;
      out.push({ label: src.label, val: src.val * jitter });
    }
    return out;
  };

  const assetLeaves = (state.tb && state.tb.leaves || []).filter(l => String(l.code).startsWith('1'));
  const liabLeaves = (state.tb && state.tb.leaves || []).filter(l => String(l.code).startsWith('2') || String(l.code).startsWith('3'));
  const revExpLeaves = (state.tb && state.tb.leaves || []).filter(l => String(l.code).startsWith('4') || String(l.code).startsWith('5'));
  const ratioLines = (state.ratios || []).filter(r => r.actual !== null && Number.isFinite(r.actual));

  const pctDelta = (cur, prev) => (Number.isFinite(prev) && Math.abs(prev) > 0.01) ? ((cur - prev) / Math.abs(prev)) * 100 : 0;

  const cAssets = buildDenseCols(assetLeaves, p.lines.filter(l => ['currentAssets', 'nonCurrentAssets'].includes(l.section)));
  const cLiab = buildDenseCols(liabLeaves, p.lines.filter(l => ['currentLiabilities', 'nonCurrentLiabilities', 'equity'].includes(l.section)));
  const cRev = buildDenseCols(revExpLeaves, inc.lines);
  const cRatios = buildDenseCols([], ratioLines.map(r => ({ ar: r.ar, en: r.en, cur: r.actual })));

  return [
    {
      key: 'assets',
      label: lang === 'ar' ? 'إجمالي الأصول' : 'Total Assets',
      accent: '#163E9A',
      summary: formatCompactAxis(k.totalAssets),
      delta: pctDelta(k.totalAssets, p.totalAssetsPrev),
      higherIsBetter: true,
      labels: cAssets.map(x => x.label),
      values: cAssets.map(x => x.val),
      fmt: v => fmtAmount(v),
    },
    {
      key: 'liabilities',
      label: lang === 'ar' ? 'إجمالي الالتزامات' : 'Total Liabilities',
      accent: '#DE5C3A',
      summary: formatCompactAxis(k.totalLiabilities),
      delta: pctDelta(k.totalLiabilities, p.totalLiabilitiesPrev),
      higherIsBetter: false,
      labels: cLiab.map(x => x.label),
      values: cLiab.map(x => x.val),
      fmt: v => fmtAmount(v),
    },
    {
      key: 'income',
      label: lang === 'ar' ? 'إجمالي الإيرادات' : 'Total Revenue',
      accent: '#163E9A',
      summary: formatCompactAxis(k.revenue),
      delta: pctDelta(k.revenue, inc.revenuePrev),
      higherIsBetter: true,
      labels: cRev.map(x => x.label),
      values: cRev.map(x => x.val),
      fmt: v => fmtAmount(v),
    },
    {
      key: 'profit',
      label: lang === 'ar' ? 'صافي ربح الفترة' : 'Net Profit',
      accent: '#22242A',
      summary: formatCompactAxis(k.netProfit),
      delta: pctDelta(k.netProfit, inc.prevNetProfit),
      higherIsBetter: true,
      labels: cRatios.map(x => x.label),
      values: cRatios.map(x => x.val),
      fmt: v => v.toFixed(2) + 'x',
    },
  ];
}

function renderCellColumnTrend(state) {
  const metrics = getCctMetrics(state);
  const m = metrics[Math.min(__cctIdx, metrics.length - 1)];
  const ROWS = 12;
  const top = cctNiceMax(Math.max(0, ...m.values));
  const levels = m.values.map(v => (v <= 0 ? 0 : Math.min(ROWS, Math.max(1, Math.round((v / top) * ROWS)))));

  const colsHtml = levels.map((lv, c) => {
    let cells = '';
    for (let r = 0; r < ROWS; r++) {
      const cls = 'cct-cell' + (r < lv ? ' cct-on' : '') + (r === lv - 1 && lv < ROWS ? ' cct-cap1' : '');
      cells += `<span class="${cls}" style="--c:${c};--r:${r};--flip:${__cctIdx % 2 ? 'cct-b' : 'cct-a'}"></span>`;
    }
    return `<div class="cct-col" data-cct-col="${c}" data-cct-label="${escAttr(m.labels[c] || '')}" data-cct-val="${escAttr(m.fmt(m.values[c] || 0))}" data-cct-lv="${lv}">${cells}</div>`;
  }).join('');

  const yTicks = [1, 0.75, 0.5, 0.25].map(f =>
    `<span style="top:${(1 - f) * 100}%">${formatCompactAxis(top * f)}</span>`
  ).join('');

  const gridLines = [0.25, 0.5, 0.75, 1].map(f =>
    `<span class="cct-grid" style="top:${(1 - f) * 100}%"></span>`
  ).join('');

  const tickCount = 6;
  const xTicks = Array.from({ length: tickCount }, (_, i) => {
    const idx = Math.min(m.labels.length - 1, Math.floor((i / tickCount) * m.labels.length));
    const lbl = (m.labels[idx] || '').split(' ')[0];
    return `<span style="left:${((i + 0.5) / tickCount) * 100}%">${escHtml(lbl)}</span>`;
  }).join('');

  const icons = [
    'M4 18l5-6 4 3 7-9',
    'M12 8v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
    'M12 9v4M12 17h.01M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
    'M4 7h16M4 12h10M4 17h6',
  ];

  const tabsHtml = metrics.map((x, i) => {
    const isGood = x.delta === 0 ? '' : (x.delta > 0) === x.higherIsBetter ? 'cct-good' : 'cct-bad';
    const dStr = `${x.delta > 0 ? '+' : x.delta < 0 ? '−' : ''}${Math.abs(x.delta).toFixed(1)}%`;
    return `
      <button type="button" class="cct-tab" aria-selected="${i === __cctIdx}" data-cct-tab-idx="${i}">
        <span class="cct-tl">
          <span class="cct-ic"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[i % 4]}"/></svg></span>
          ${escHtml(x.label)}
        </span>
        <span class="cct-tv">${escHtml(x.summary)}</span>
        <span class="cct-td"><span class="${isGood}">${dStr}</span> ${lang === 'ar' ? 'عن الفترة السابقة' : 'vs prior period'}</span>
      </button>
    `;
  }).join('');

  return `
    <div class="cct-root" id="cct-root" style="--cct-accent:${m.accent};--n:${metrics.length};--k:${__cctIdx};--h:clamp(180px,24vw,230px);">
      <div class="cct-head">
        <div>
          <div class="cct-title">${lang === 'ar' ? 'مؤشرات الأداء والتوزيع المحاسبي' : 'Financial Performance Ledger'}</div>
          <div class="cct-cap">${escHtml(state.period || (lang === 'ar' ? 'الفترة المالية المعتمدة' : 'Approved Financial Period'))}</div>
        </div>
        <span class="cct-badge">${escHtml(m.label)}</span>
      </div>

      <div class="cct-chart">
        <div class="cct-y">${yTicks}</div>
        <div class="cct-plot" id="cct-plot">
          ${gridLines}
          ${colsHtml}
          <span class="cct-line" id="cct-line"></span>
          <div class="cct-tip" id="cct-tip">
            <div class="cct-tip-d" id="cct-tip-d"></div>
            <div class="cct-tip-v"><i></i><span id="cct-tip-v"></span></div>
          </div>
        </div>
        <div class="cct-x">
          ${xTicks}
          <span class="cct-pin" id="cct-pin"></span>
        </div>
      </div>

      <div class="cct-tabs">
        <span class="cct-ind"></span>
        ${tabsHtml}
      </div>
    </div>
  `;
}

function wireCellColumnTrend(app, state) {
  const root = document.getElementById('cct-root');
  if (!root) return;
  const cols = root.querySelectorAll('.cct-col');
  const line = document.getElementById('cct-line');
  const tip = document.getElementById('cct-tip');
  const tipD = document.getElementById('cct-tip-d');
  const tipV = document.getElementById('cct-tip-v');
  const pin = document.getElementById('cct-pin');
  const n = cols.length || 1;

  cols.forEach((col, idx) => {
    col.addEventListener('mouseenter', () => {
      root.classList.add('cct-hot');
      cols.forEach(c => c.classList.toggle('cct-act', c === col));
      const pct = ((idx + 0.5) / n) * 100;
      const lv = parseInt(col.dataset.cctLv || '0', 10);
      const tipTop = (1 - lv / 12) * 100;
      if (line) line.style.left = pct + '%';
      if (pin) { pin.style.left = pct + '%'; pin.textContent = (col.dataset.cctLabel || '').slice(0, 18); }
      if (tip) {
        tip.classList.toggle('cct-flipx', pct > 66);
        tip.style.left = pct + '%';
        tip.style.top = `clamp(26px, ${tipTop}%, calc(100% - 26px))`;
        if (tipD) tipD.textContent = col.dataset.cctLabel || '';
        if (tipV) tipV.textContent = col.dataset.cctVal || '';
      }
    });
  });

  document.getElementById('cct-plot')?.addEventListener('mouseleave', () => {
    root.classList.remove('cct-hot');
    cols.forEach(c => c.classList.remove('cct-act'));
  });

  root.querySelectorAll('[data-cct-tab-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      __cctIdx = parseInt(btn.dataset.cctTabIdx, 10);
      renderAppView(state, state.activeTab);
    });
  });
}

function formatCompactAxis(v) {
  const n = Math.abs(v);
  if (n >= 1e6) return (n / 1e6).toFixed(0) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(0) + 'K';
  return n.toFixed(0);
}

function shortRatioTitle(r) {
  const mapAr = {
    current_ratio: 'التداول', quick_ratio: 'السريعة', cash_ratio: 'النقدية',
    wip_turnover: 'دوران المخزون', collection_days: 'التحصيل', debt_to_assets: 'الديون/الأصول',
    debt_to_equity: 'المديونية', equity_multiplier: 'المضاعف', lt_debt_to_equity: 'القروض/الملكية',
    gross_margin: 'مجمل الربح', net_margin: 'صافي الربح', roe: 'العائد للملكية', expense_ratio: 'المصاريف',
  };
  const mapEn = {
    current_ratio: 'Current', quick_ratio: 'Quick', cash_ratio: 'Cash',
    wip_turnover: 'Turnover', collection_days: 'Days', debt_to_assets: 'Debt/Ast',
    debt_to_equity: 'Debt/Eq', equity_multiplier: 'Eq.Mult', lt_debt_to_equity: 'LT/Eq',
    gross_margin: 'Gross %', net_margin: 'Net %', roe: 'ROE %', expense_ratio: 'Exp %',
  };
  return (lang === 'ar' ? mapAr[r.key] : mapEn[r.key]) || (lang === 'ar' ? r.ar : r.en);
}

function getPixelSeries(state, mode) {
  if (mode === 'ratios') {
    const valid = (state.ratios || []).filter(r => r.actual !== null && Number.isFinite(r.actual) && r.benchmark > 0).slice(0, 7);
    return {
      title: lang === 'ar' ? 'مؤشرات الشركة كنسبة من معيار البنك' : 'COMPANY RATIOS (% OF BANK BENCHMARK)',
      headlineLabel: lang === 'ar' ? 'النسب المطابقة للمعيار:' : 'Compliant Ratios:',
      headlineVal: `${valid.filter(r => r.status === 'ok').length} / ${valid.length}`,
      legendBench: lang === 'ar' ? 'معيار البنك (100%)' : 'BANK BENCHMARK (100%)',
      legendActual: lang === 'ar' ? 'أداء الشركة الفعلي' : 'COMPANY ACTUAL',
      yLabels: ['200%', '150%', '100%', '50%', '0%'],
      items: valid.map(r => {
        const multipleOfBench = Math.max(0, r.actual) / r.benchmark;
        return {
          label: shortRatioTitle(r), fullLabel: lang === 'ar' ? r.ar : r.en,
          benchRatio: 0.5, actualRatio: Math.min(1, Math.max(0.05, multipleOfBench * 0.5)),
          benchFmt: fmtRatio(r.benchmark, r.fmt), actualFmt: `${fmtRatio(r.actual, r.fmt)} (${Math.round(multipleOfBench * 100)}%)`,
        };
      }),
    };
  }
  if (mode === 'revexp') {
    const lines = state.statements.income.lines.filter(l => Math.abs(l.cur) > 0.005 || Math.abs(l.prev) > 0.005).slice(0, 7);
    const maxVal = Math.max(...lines.map(l => Math.max(Math.abs(l.cur), Math.abs(l.prev))), 1);
    return {
      title: lang === 'ar' ? 'مقارنة بنود الإيرادات والمصروفات' : 'REVENUE & EXPENSE COMPARISON',
      headlineLabel: lang === 'ar' ? 'إجمالي الإيرادات:' : 'Total Revenue:',
      headlineVal: fmtAmount(state.summary.keyFigures.revenue),
      legendBench: lang === 'ar' ? 'الفترة السابقة' : 'PRIOR PERIOD',
      legendActual: lang === 'ar' ? 'الفترة الحالية' : 'CURRENT PERIOD',
      yLabels: [formatCompactAxis(maxVal), formatCompactAxis(maxVal * 0.75), formatCompactAxis(maxVal * 0.5), formatCompactAxis(maxVal * 0.25), '0'],
      items: lines.map(l => ({
        label: (lang === 'ar' ? l.ar : l.en).slice(0, 12), fullLabel: lang === 'ar' ? l.ar : l.en,
        benchRatio: Math.abs(l.prev) > 0 ? Math.min(1, Math.max(0.05, Math.abs(l.prev) / maxVal)) : 0,
        actualRatio: Math.abs(l.cur) > 0 ? Math.min(1, Math.max(0.05, Math.abs(l.cur) / maxVal)) : 0,
        benchFmt: fmtAmount(l.prev), actualFmt: fmtAmount(l.cur),
      })),
    };
  }
  const secKeys = ['currentAssets', 'nonCurrentAssets', 'currentLiabilities', 'nonCurrentLiabilities', 'equity'];
  const secs = secKeys.map(k => state.statements.position.sections[k]);
  const maxVal = Math.max(...secs.map(s => Math.max(Math.abs(s.current), Math.abs(s.previous))), 1);
  return {
    title: lang === 'ar' ? 'مقارنة بنود المركز المالي' : 'BALANCE SHEET COMPARISON',
    headlineLabel: lang === 'ar' ? 'إجمالي الأصول:' : 'Total Assets:',
    headlineVal: fmtAmount(state.statements.position.totalAssets),
    legendBench: lang === 'ar' ? 'الفترة السابقة' : 'PRIOR PERIOD',
    legendActual: lang === 'ar' ? 'الفترة الحالية' : 'CURRENT PERIOD',
    yLabels: [formatCompactAxis(maxVal), formatCompactAxis(maxVal * 0.75), formatCompactAxis(maxVal * 0.5), formatCompactAxis(maxVal * 0.25), '0'],
    items: secs.map(s => ({
      label: (lang === 'ar' ? s.ar : s.en).slice(0, 13), fullLabel: lang === 'ar' ? s.ar : s.en,
      benchRatio: Math.abs(s.previous) > 0 ? Math.min(1, Math.max(0.05, Math.abs(s.previous) / maxVal)) : 0,
      actualRatio: Math.abs(s.current) > 0 ? Math.min(1, Math.max(0.05, Math.abs(s.current) / maxVal)) : 0,
      benchFmt: fmtAmount(s.previous), actualFmt: fmtAmount(s.current),
    })),
  };
}

function renderPixelMatrixPanel(state) {
  const data = getPixelSeries(state, __pixelChartMode);
  const ROWS = 18;
  const buildTrack = (activeCount, activeClass, colDelayOffset) => {
    let html = '';
    for (let r = 0; r < ROWS; r++) {
      const isOn = r < activeCount;
      html += `<span class="px-dot${isOn ? ' ' + activeClass : ''}" style="animation-delay:${(colDelayOffset + r * 0.012).toFixed(2)}s"></span>`;
    }
    return html;
  };
  const pairsHtml = data.items.map((item, idx) => `
    <div class="px-pair" data-px-idx="${idx}" data-px-title="${escAttr(item.fullLabel)}" data-px-act="${escAttr(item.actualFmt)}" data-px-bnc="${escAttr(item.benchFmt)}">
      <div class="px-col-track">${buildTrack(Math.round(item.benchRatio * ROWS), 'bench-on', idx * 0.04)}</div>
      <div class="px-col-track">${buildTrack(Math.round(item.actualRatio * ROWS), 'actual-on', idx * 0.04 + 0.03)}</div>
    </div>
  `).join('');

  return `
    <div class="panel-card">
      <div class="panel-head">
        <span class="panel-title">${escHtml(data.title)}</span>
        <div class="seg-toggle" id="px-mode-toggle">
          <button type="button" class="${__pixelChartMode === 'ratios' ? 'active' : ''}" data-px-mode="ratios">${lang === 'ar' ? 'النسب vs البنك' : 'Ratios vs Bank'}</button>
          <button type="button" class="${__pixelChartMode === 'revexp' ? 'active' : ''}" data-px-mode="revexp">${lang === 'ar' ? 'الإيرادات والمصروفات' : 'Rev & Exp'}</button>
          <button type="button" class="${__pixelChartMode === 'position' ? 'active' : ''}" data-px-mode="position">${lang === 'ar' ? 'المركز المالي' : 'Position'}</button>
        </div>
      </div>
      <div class="panel-sub-row">
        <div class="panel-big-stat"><span>${escHtml(data.headlineLabel)}</span><strong>${escHtml(data.headlineVal)}</strong></div>
        <div class="chart-legend">
          <span class="legend-item"><i class="legend-sq gray"></i>${escHtml(data.legendBench)}</span>
          <span class="legend-item"><i class="legend-sq dark"></i>${escHtml(data.legendActual)}</span>
        </div>
      </div>
      <div class="px-chart-layout">
        <div class="px-yaxis" aria-hidden="true">${data.yLabels.map(lbl => `<span>${escHtml(lbl)}</span>`).join('')}</div>
        <div class="px-matrix-main">
          <div class="px-tooltip" id="px-tooltip" hidden>
            <div class="px-tt-title" id="px-tt-title"></div>
            <div class="px-tt-row"><span>${escHtml(data.legendActual)}</span><strong id="px-tt-act"></strong></div>
            <div class="px-tt-row"><span>${escHtml(data.legendBench)}</span><strong id="px-tt-bnc"></strong></div>
          </div>
          <div class="px-skyline-grid">${pairsHtml}</div>
          <div class="px-group-labels">${data.items.map(item => `<span>${escHtml(item.label)}</span>`).join('')}</div>
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// BESPOKE CHARTS TAB
// ============================================================================

function renderBespokeChartsView(state, companyDisplay, periodDisplay) {
  const k = state.summary.keyFigures;
  const activeMode = state.chartType || __chartTypeMode || 'wave';
  const modeLabels = [
    ['wave', lang === 'ar' ? 'تموجات منقّطة' : 'Dotted Wave'],
    ['tiles', lang === 'ar' ? 'مربعات الأداء' : 'Tile Matrix'],
    ['donut', lang === 'ar' ? 'دائري منمّل' : 'Dither Donut'],
    ['bar', lang === 'ar' ? 'أعمدة' : 'Columns'],
    ['hbar', lang === 'ar' ? 'أفقي' : 'Horizontal'],
    ['matrix', lang === 'ar' ? 'مصفوفة مقارنة' : 'Compare Matrix'],
  ];
  const switcherHtml = `
    <div class="seg-toggle" id="chart-type-toggle" style="margin-bottom:14px;">
      ${modeLabels.map(([m, lbl]) =>
        `<button type="button" class="${activeMode === m ? 'active' : ''}" data-chart-mode="${m}">${escHtml(lbl)}</button>`).join('')}
    </div>
  `;

  let mainVisual = '';
  if (activeMode === 'wave') mainVisual = renderDottedWaveChart(state, 'charts-wave');
  else if (activeMode === 'tiles') mainVisual = renderCellColumnTrend(state);
  else if (activeMode === 'matrix') mainVisual = renderPixelMatrixPanel(state);
  else if (activeMode === 'donut') mainVisual = renderDitherDonutPanel(state);
  else if (activeMode === 'hbar') mainVisual = renderPositionHorizontalChart(state);
  else mainVisual = renderPositionColumnsChart(state);

  const revExpItems = [
    { label: lang === 'ar' ? 'إجمالي الإيرادات' : 'Total Revenue', val: k.revenue, muted: false },
    { label: lang === 'ar' ? 'التكلفة المباشرة والتشغيل' : 'Direct & Operating Costs', val: k.directCosts, muted: true },
    { label: lang === 'ar' ? 'مجمل الربح' : 'Gross Profit', val: k.grossProfit, muted: false },
    { label: lang === 'ar' ? 'إجمالي التكاليف والمصروفات' : 'Total Costs & Expenses', val: k.totalExpenses, muted: true },
    { label: lang === 'ar' ? 'صافي ربح الفترة' : 'Net Profit', val: k.netProfit, muted: false },
  ];
  const maxRevExp = Math.max(...revExpItems.map(i => Math.abs(i.val)), 1);
  const revExpBars = revExpItems.map(item => {
    const pct = Math.min(100, Math.max(4, Math.round((Math.abs(item.val) / maxRevExp) * 100)));
    return `
      <div class="hbar-item">
        <div class="hbar-top"><span>${escHtml(item.label)}</span><strong>${fmtAmount(item.val)}</strong></div>
        <div class="hbar-track"><div class="hbar-fill${item.muted ? ' muted' : ''}" style="width:${pct}%;"></div></div>
      </div>
    `;
  }).join('');

  const ratioItems = (state.ratios || []).filter(r => r.actual !== null && Number.isFinite(r.actual) && r.benchmark > 0);
  const ratioBars = ratioItems.map(r => {
    const cap = Math.max(Math.abs(r.actual), r.benchmark, 0.01);
    const actPct = Math.min(100, Math.max(6, Math.round((Math.abs(r.actual) / cap) * 100)));
    const bncPct = Math.min(100, Math.max(6, Math.round((r.benchmark / cap) * 100)));
    return `
      <div class="hbar-item">
        <div class="hbar-top">
          <span>${escHtml(lang === 'ar' ? r.ar : r.en)}</span>
          <strong>${fmtRatio(r.actual, r.fmt)} <span style="color:var(--muted); font-weight:400;">/ ${fmtRatio(r.benchmark, r.fmt)}</span></strong>
        </div>
        <div class="hbar-track"><div class="hbar-fill" style="width:${actPct}%;"></div></div>
        <div class="hbar-track" style="height:7px; margin-top:-2px;"><div class="hbar-fill muted" style="width:${bncPct}%;"></div></div>
      </div>
    `;
  }).join('');

  return `
    <div class="dash-title-row">
      <h1>${t('charts.title')}</h1>
      <div class="dash-action-pills">
        <span class="ctrl-pill">${escHtml(periodDisplay)}</span>
        <button type="button" class="ctrl-pill dark" id="main-export-excel">${t('topbar.download')} ↗</button>
      </div>
    </div>

    ${switcherHtml}
    ${mainVisual}

    <div class="charts-grid" style="margin-top:16px;">
      <div class="panel-card">
        <div class="panel-head"><span class="panel-title">${lang === 'ar' ? 'الإيرادات مقابل التكاليف' : 'REVENUE VS COSTS'}</span></div>
        <div class="hbar-list">${revExpBars}</div>
      </div>

      <div class="panel-card">
        <div class="panel-head">
          <span class="panel-title">${t('charts.ratio_bench')}</span>
          <div class="chart-legend">
            <span class="legend-item"><i class="legend-sq dark"></i>${lang === 'ar' ? 'نسبة الشركة' : 'COMPANY ACTUAL'}</span>
            <span class="legend-item"><i class="legend-sq gray"></i>${lang === 'ar' ? 'معيار البنك' : 'BANK BENCHMARK'}</span>
          </div>
        </div>
        <div class="hbar-list" style="max-height:360px; overflow:auto;">${ratioBars}</div>
      </div>
    </div>
  `;
}

// ============================================================================
// BOTTOM FULL-WIDTH EXECUTIVE TABLE
// ============================================================================

function renderExecutiveSummaryTable(state) {
  const s = state.statements;
  const p = s.position;
  const i = s.income;
  const c = state.tb.checks;

  const summaryRows = [
    { name: lang === 'ar' ? 'الأصول المتداولة' : 'Current Assets', cur: p.sections.currentAssets.current, prev: p.sections.currentAssets.previous, status: 'ok', note: lang === 'ar' ? 'مطابق لدفتر الأستاذ' : 'Verified' },
    { name: lang === 'ar' ? 'الأصول غير المتداولة' : 'Non-Current Assets', cur: p.sections.nonCurrentAssets.current, prev: p.sections.nonCurrentAssets.previous, status: 'ok', note: lang === 'ar' ? 'مطابق لدفتر الأستاذ' : 'Verified' },
    { name: lang === 'ar' ? 'الالتزامات المتداولة' : 'Current Liabilities', cur: p.sections.currentLiabilities.current, prev: p.sections.currentLiabilities.previous, status: 'ok', note: lang === 'ar' ? 'مطابق لدفتر الأستاذ' : 'Verified' },
    { name: lang === 'ar' ? 'حقوق الملكية' : 'Total Equity', cur: p.sections.equity.current, prev: p.sections.equity.previous, status: s.identity.ok ? 'ok' : 'issue', note: s.identity.ok ? (lang === 'ar' ? 'الميزانية متوازنة' : 'Balanced') : (lang === 'ar' ? 'فرق في الميزانية' : 'Imbalance') },
    { name: lang === 'ar' ? 'إجمالي الإيرادات' : 'Total Revenue', cur: i.revenue, prev: i.revenuePrev, status: i.revenue > 0 ? 'ok' : 'warn', note: lang === 'ar' ? 'قائمة الدخل' : 'Income Statement' },
    { name: lang === 'ar' ? 'صافي الربح / (الخسارة)' : 'Net Profit / (Loss)', cur: i.netProfit, prev: i.prevNetProfit, status: i.netProfit >= 0 ? 'ok' : 'warn', note: c.balanced ? (lang === 'ar' ? 'مدقق حسابياً' : 'Audited') : (lang === 'ar' ? 'يتطلب مراجعة التوازن' : 'Needs Review') },
  ];

  const q = __dashSearchQuery.trim().toLowerCase();
  const filtered = q ? summaryRows.filter(r => r.name.toLowerCase().includes(q) || r.note.toLowerCase().includes(q)) : summaryRows;

  const badge = (st) => st === 'ok' ? `<span class="badge pass">${t('common.ok')}</span>`
    : st === 'warn' ? `<span class="badge warn">${t('common.watch')}</span>`
    : `<span class="badge fail">${t('common.issue')}</span>`;

  const trs = filtered.map(r => {
    const diff = r.prev !== 0 ? ((r.cur - r.prev) / Math.abs(r.prev)) : null;
    const diffStr = diff === null ? '—' : `${diff >= 0 ? '+' : ''}${(diff * 100).toFixed(1)}%`;
    return `
      <tr>
        <td><strong>${escHtml(r.name)}</strong></td>
        <td class="num">${fmtAmount(r.cur)}</td>
        <td class="num">${fmtAmount(r.prev)}</td>
        <td class="num">${diffStr}</td>
        <td style="text-align:center;">${badge(r.status)}</td>
        <td class="muted-note">${escHtml(r.note)}</td>
      </tr>
    `;
  }).join('');

  return `
    <div class="panel-card">
      <div class="panel-head">
        <span class="panel-title">${lang === 'ar' ? 'ملخص القوائم المالية والتدقيق المحاسبي' : 'FINANCIAL STATEMENT SUMMARY'}</span>
        <div style="display:flex; gap:8px;">
          <button type="button" class="ctrl-pill" data-tab="statements">${t('tabs.statements')} ↗</button>
          <button type="button" class="ctrl-pill" data-tab="ratios">${t('tabs.ratios')} ↗</button>
        </div>
      </div>
      <table class="stmt-table">
        <thead>
          <tr>
            <th>${t('stmt.line')}</th>
            <th class="num">${t('stmt.current')}</th>
            <th class="num">${t('stmt.previous')}</th>
            <th class="num">${t('yoy.variance')}</th>
            <th style="text-align:center;">${t('ratios.status')}</th>
            <th>${lang === 'ar' ? 'حالة التدقيق' : 'Audit Check'}</th>
          </tr>
        </thead>
        <tbody>${trs}</tbody>
      </table>
    </div>
  `;
}

// ============================================================================
// WIRE ALL INTERACTIONS
// ============================================================================

function wireDashboardShell(app, state) {
  app.querySelectorAll('[data-tab]').forEach(b => {
    b.addEventListener('click', () => {
      if (b.disabled) return;
      __wsDropdownOpen = false;
      window.__mizanSetActiveTab(b.dataset.tab);
    });
  });

  app.querySelectorAll('[data-substmt]').forEach(b => {
    b.addEventListener('click', () => window.__mizanSetSubStmt(b.dataset.substmt));
  });

  const notesToggleAll = document.getElementById('btn-notes-toggle-all');
  if (notesToggleAll) {
    notesToggleAll.addEventListener('click', () => {
      __notesAllOpen = !__notesAllOpen;
      app.querySelectorAll('tr.note-detail-row').forEach(row => {
        row.hidden = !__notesAllOpen;
      });
      app.querySelectorAll('tr.note-master-row').forEach(row => {
        row.classList.toggle('open', __notesAllOpen);
        row.setAttribute('aria-expanded', String(__notesAllOpen));
      });
      notesToggleAll.textContent = __notesAllOpen
        ? (lang === 'ar' ? 'طي الكل' : 'Collapse All')
        : (lang === 'ar' ? 'فتح الكل' : 'Expand All');
    });
  }

  app.querySelectorAll('[data-note-toggle]').forEach(row => {
    row.addEventListener('click', () => {
      const idx = row.dataset.noteToggle;
      const detail = app.querySelector(`[data-note-detail="${idx}"]`);
      if (!detail) return;
      const willOpen = detail.hidden;
      detail.hidden = !willOpen;
      row.classList.toggle('open', willOpen);
      row.setAttribute('aria-expanded', String(willOpen));
    });
  });

  app.querySelectorAll('[data-switch-report]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (window.__mizanSwitchReport) window.__mizanSwitchReport(btn.dataset.switchReport);
    });
  });

  const triggerAddPeriod = () => {
    const inp = document.getElementById('sb-period-input');
    if (inp) inp.click();
  };
  document.getElementById('sb-add-period')?.addEventListener('click', triggerAddPeriod);
  document.getElementById('main-add-period')?.addEventListener('click', triggerAddPeriod);
  const sbInp = document.getElementById('sb-period-input');
  if (sbInp) sbInp.addEventListener('change', () => {
    if (window.__mizanLoadFilesIntoWs && sbInp.files && sbInp.files.length) {
      window.__mizanLoadFilesIntoWs(sbInp.files);
    }
    sbInp.value = '';
  });

  document.getElementById('sb-switch-ws')?.addEventListener('click', (e) => {
    e.stopPropagation();
    __wsDropdownOpen = !__wsDropdownOpen;
    __ddUnlockTarget = null;
    __ddPinError = false;
    renderAppView(state, state.activeTab);
  });

  app.querySelectorAll('[data-dd-ws]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const wsId = btn.dataset.ddWs;
      if (wsId === state.activeWorkspaceId) {
        __wsDropdownOpen = false;
        renderAppView(state, state.activeTab);
        return;
      }
      const ws = (typeof getWorkspacesList === 'function' ? getWorkspacesList() : []).find(w => w.id === wsId);
      if (!ws) return;
      if (ws.pin) {
        __ddUnlockTarget = { id: ws.id, name: ws.name };
        __ddPinError = false;
        renderAppView(state, state.activeTab);
        document.getElementById('dd-pin-input')?.focus();
      } else {
        __wsDropdownOpen = false;
        __ddUnlockTarget = null;
        if (typeof openWorkspaceSession === 'function') openWorkspaceSession(ws, null);
      }
    });
  });

  const ddPinSubmit = document.getElementById('dd-pin-submit');
  if (ddPinSubmit && __ddUnlockTarget) {
    const ddPinInp = document.getElementById('dd-pin-input');
    const tryDdUnlock = async () => {
      const ws = (typeof getWorkspacesList === 'function' ? getWorkspacesList() : []).find(w => w.id === __ddUnlockTarget.id);
      const isOk = ws && (typeof verifyWorkspacePin === 'function'
        ? await verifyWorkspacePin(ws.pin, (ddPinInp?.value || '').trim())
        : ws.pin === (ddPinInp?.value || '').trim());
      if (isOk) {
        __wsDropdownOpen = false;
        __ddUnlockTarget = null;
        __ddPinError = false;
        if (typeof openWorkspaceSession === 'function') openWorkspaceSession(ws, null);
      } else {
        __ddPinError = true;
        renderAppView(state, state.activeTab);
        document.getElementById('dd-pin-input')?.focus();
      }
    };
    ddPinSubmit.addEventListener('click', tryDdUnlock);
    ddPinInp?.addEventListener('keydown', (e) => { if (e.key === 'Enter') tryDdUnlock(); });
  }

  const goWorkspaces = () => {
    __wsDropdownOpen = false;
    __ddUnlockTarget = null;
    const btnNew = document.getElementById('btn-new');
    if (btnNew) btnNew.click();
  };
  document.getElementById('dd-create-new')?.addEventListener('click', goWorkspaces);
  document.getElementById('sb-all-workspaces')?.addEventListener('click', goWorkspaces);

  document.getElementById('sb-export-backup')?.addEventListener('click', () => {
    if (window.__mizanExportVaultBackup) window.__mizanExportVaultBackup();
  });

  document.getElementById('dash-lang-btn')?.addEventListener('click', () => {
    const topLang = document.getElementById('btn-lang');
    if (topLang) topLang.click();
  });

  document.getElementById('main-export-excel')?.addEventListener('click', () => {
    const topDl = document.getElementById('btn-download');
    if (topDl) topDl.click();
  });

  document.getElementById('btn-toggle-audit-drawer')?.addEventListener('click', () => {
    __auditDrawerOpen = !__auditDrawerOpen;
    const drawer = document.getElementById('audit-drawer');
    if (drawer) drawer.hidden = !__auditDrawerOpen;
  });

  const cmpBtn = document.getElementById('btn-compare');
  const cmpInp = document.getElementById('compare-input');
  if (cmpBtn) {
    cmpBtn.addEventListener('click', () => {
      if (window.__mizanOpenComparisonDashboard) window.__mizanOpenComparisonDashboard();
    });
  }

  app.querySelectorAll('[data-load-comparison]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (window.__mizanLoadSavedComparison) window.__mizanLoadSavedComparison(btn.dataset.loadComparison);
    });
  });

  const selectedCmp = { cur: state.compareCurId, prev: state.comparePrevId };
  const applyCmpBtn = document.getElementById('btn-apply-full-cmp');

  const closeAllCmpMenus = (exceptId) => {
    app.querySelectorAll('.cmp-dd-menu').forEach(menu => {
      if (menu.dataset.cmpDdMenu !== exceptId) menu.hidden = true;
    });
    app.querySelectorAll('.cmp-pill-trigger').forEach(trig => {
      if (trig.dataset.cmpDdToggle !== exceptId) trig.setAttribute('aria-expanded', 'false');
    });
  };

  app.querySelectorAll('.cmp-pill-trigger').forEach(trig => {
    trig.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = trig.dataset.cmpDdToggle;
      const menu = app.querySelector(`.cmp-dd-menu[data-cmp-dd-menu="${id}"]`);
      if (!menu) return;
      const willOpen = menu.hidden;
      closeAllCmpMenus(willOpen ? id : null);
      menu.hidden = !willOpen;
      trig.setAttribute('aria-expanded', String(willOpen));
    });
    trig.setAttribute('aria-expanded', 'false');
    trig.setAttribute('aria-haspopup', 'listbox');
  });

  app.querySelectorAll('.cmp-dd-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = item.dataset.cmpDdFor;
      const val = item.dataset.cmpDdValue;
      const which = id === 'cmp-select-cur' ? 'cur' : 'prev';
      selectedCmp[which] = val;
      const menu = app.querySelector(`.cmp-dd-menu[data-cmp-dd-menu="${id}"]`);
      if (menu) menu.hidden = true;
      const trig = app.querySelector(`.cmp-pill-trigger[data-cmp-dd-toggle="${id}"]`);
      if (trig) {
        const valueEl = trig.querySelector('.cmp-pill-value');
        if (valueEl) valueEl.textContent = item.querySelector('span')?.textContent || '';
        trig.setAttribute('aria-expanded', 'false');
      }
      if (applyCmpBtn && window.__mizanRunFullComparison) {
        window.__mizanRunFullComparison(selectedCmp.cur, selectedCmp.prev);
      }
    });
  });

  document.addEventListener('click', () => closeAllCmpMenus(null), { once: true });

  applyCmpBtn?.addEventListener('click', () => {
    if (window.__mizanRunFullComparison && selectedCmp.cur && selectedCmp.prev) {
      window.__mizanRunFullComparison(selectedCmp.cur, selectedCmp.prev);
    }
  });
  document.getElementById('btn-compare-external')?.addEventListener('click', () => {
    if (cmpInp) cmpInp.click();
  });
  if (cmpInp) {
    cmpInp.addEventListener('change', async () => {
      const f = cmpInp.files && cmpInp.files[0];
      if (f && window.__mizanCompareFile) await window.__mizanCompareFile(f);
      cmpInp.value = '';
    });
  }

  if (state.tb) {
    wireDitherDonutPanel(app, state);
    wireCellColumnTrend(app, state);
    wireDottedWaveChart(app, state, 'charts-wave');
    wireDottedWaveChart(app, state, 'cmp-wave');
    wireBudgetFlagshipChart(state, budgetComparisonRows(state));
  }

  const barTip = document.getElementById('bar-chart-tip');
  if (barTip) {
    app.querySelectorAll('.bar-cell').forEach(cell => {
      cell.addEventListener('mouseenter', () => {
        document.getElementById('bar-tip-title').textContent =
          (cell.dataset.barLabel || '') + (cell.dataset.barKind === 'cur'
            ? (lang === 'ar' ? ' — الحالي' : ' — Current')
            : (lang === 'ar' ? ' — السابق' : ' — Previous'));
        document.getElementById('bar-tip-amount').textContent = cell.dataset.barVal || '';
        document.getElementById('bar-tip-pct').textContent = (cell.dataset.barPct || '') + '%';
        barTip.hidden = false;
      });
      cell.addEventListener('mouseleave', () => { barTip.hidden = true; });
    });
  }

  app.querySelectorAll('[data-chart-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      __chartTypeMode = btn.dataset.chartMode;
      state.chartType = btn.dataset.chartMode;
      renderAppView(state, state.activeTab);
    });
  });

  app.querySelectorAll('[data-px-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      __pixelChartMode = btn.dataset.pxMode;
      renderAppView(state, state.activeTab);
    });
  });

  const tooltip = document.getElementById('px-tooltip');
  if (tooltip) {
    const ttTitle = document.getElementById('px-tt-title');
    const ttAct = document.getElementById('px-tt-act');
    const ttBnc = document.getElementById('px-tt-bnc');
    app.querySelectorAll('[data-px-idx]').forEach(col => {
      col.addEventListener('mouseenter', () => {
        ttTitle.textContent = col.dataset.pxTitle;
        ttAct.textContent = col.dataset.pxAct;
        ttBnc.textContent = col.dataset.pxBnc;
        tooltip.hidden = false;
      });
      col.addEventListener('mouseleave', () => {
        tooltip.hidden = true;
      });
    });
  }

  const searchInp = document.getElementById('dash-search-input');
  if (searchInp) {
    searchInp.addEventListener('input', (e) => {
      __dashSearchQuery = e.target.value;
      const pos = searchInp.selectionStart;
      renderAppView(state, state.activeTab);
      const nextInp = document.getElementById('dash-search-input');
      if (nextInp) {
        nextInp.focus();
        nextInp.setSelectionRange(pos, pos);
      }
    });
  }

  app.querySelectorAll('[data-bench]').forEach(inp => {
    inp.addEventListener('change', () => {
      window.__mizanSetBenchmark(inp.dataset.bench, parseFloat(inp.value));
    });
  });

  // ---- Standalone Budget tab (الموازنة التقديرية) interactions ----
  document.getElementById('btn-add-budget')?.addEventListener('click', () => {
    __budgetEditMode = true;
    renderAppView(state, state.activeTab);
    document.querySelector('.budget-target-input')?.focus();
  });
  document.getElementById('btn-edit-budget')?.addEventListener('click', () => {
    __budgetEditMode = true;
    renderAppView(state, state.activeTab);
    document.querySelector('.budget-target-input')?.focus();
  });
  document.getElementById('btn-budget-cancel')?.addEventListener('click', () => {
    __budgetEditMode = false;
    renderAppView(state, state.activeTab);
  });
  document.getElementById('btn-budget-save')?.addEventListener('click', () => {
    const targets = {};
    app.querySelectorAll('.budget-target-input').forEach(inp => {
      if (inp.dataset.budgetKey) targets[inp.dataset.budgetKey] = inp.value;
    });
    __budgetEditMode = false;
    let savedOk = false;
    if (window.__mizanSaveBudgetTargets) {
      savedOk = window.__mizanSaveBudgetTargets(targets) === true;
    }
    __budgetSavedAt = savedOk ? Date.now() : 0;
    state.activeTab = 'budget';
    renderAppView(state, state.activeTab);
    showBudgetSavedToast();
  });

  // ---- Zoho TB Normalizer interactions ----
  const zohoInp = document.getElementById('zoho-file-input');
  document.getElementById('btn-zoho-upload')?.addEventListener('click', () => zohoInp?.click());
  zohoInp?.addEventListener('change', () => {
    const f = zohoInp.files && zohoInp.files[0];
    if (f && window.__mizanNormalizeZohoFile) window.__mizanNormalizeZohoFile(f);
    zohoInp.value = '';
  });
  document.getElementById('btn-zoho-download')?.addEventListener('click', () => {
    if (window.__mizanDownloadCleanedZoho) window.__mizanDownloadCleanedZoho();
  });
  document.getElementById('btn-zoho-apply')?.addEventListener('click', () => {
    if (window.__mizanApplyNormalizedZoho) window.__mizanApplyNormalizedZoho();
  });
  app.querySelectorAll('[data-zoho-group-toggle]').forEach(row => {
    row.addEventListener('click', () => {
      const code = row.dataset.zohoGroupToggle;
      const detail = app.querySelector(`[data-zoho-group-detail="${code}"]`);
      if (!detail) return;
      const willOpen = detail.hidden;
      detail.hidden = !willOpen;
      row.classList.toggle('open', willOpen);
    });
  });

  const emptyDrop = document.getElementById('ws-empty-drop');
  if (emptyDrop) {
    const wsInp = document.getElementById('ws-file-input');
    document.getElementById('btn-ws-upload')?.addEventListener('click', (e) => { e.stopPropagation(); wsInp.click(); });
    document.getElementById('btn-ws-sample')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (window.__mizanLoadSampleIntoWs) window.__mizanLoadSampleIntoWs();
    });
    emptyDrop.addEventListener('dragover', e => { e.preventDefault(); emptyDrop.classList.add('drag'); });
    emptyDrop.addEventListener('dragleave', () => emptyDrop.classList.remove('drag'));
    emptyDrop.addEventListener('drop', e => {
      e.preventDefault();
      emptyDrop.classList.remove('drag');
      if (window.__mizanLoadFilesIntoWs && e.dataTransfer.files && e.dataTransfer.files.length) {
        window.__mizanLoadFilesIntoWs(e.dataTransfer.files);
      }
    });
    wsInp?.addEventListener('change', () => {
      if (window.__mizanLoadFilesIntoWs && wsInp.files && wsInp.files.length) {
        window.__mizanLoadFilesIntoWs(wsInp.files);
      }
      wsInp.value = '';
    });
  }
}

function showBudgetSavedToast() {
  const slot = document.getElementById('budget-toast-slot');
  if (!slot) return;
  const isAr = lang === 'ar';
  const ok = __budgetSavedAt > 0;
  slot.innerHTML = `
    <div class="budget-toast${ok ? '' : ' error'}" data-testid="budget-saved-toast" role="status">
      <span class="budget-toast-dot"></span>
      <span>${escHtml(ok
        ? (isAr ? 'تم حفظ الموازنة التقديرية' : 'Budget saved successfully')
        : (isAr ? 'تعذر الحفظ — تأكد من وجود ميزان محفوظ لهذه الفترة' : 'Save failed — make sure a saved trial balance exists for this period'))}</span>
    </div>`;
  const el = slot.firstElementChild;
  if (!el) return;
  setTimeout(() => {
    el.classList.add('fade');
    setTimeout(() => { if (el.parentNode) el.remove(); }, 450);
  }, 3200);
}

// ---- Executive summary helpers ----

function renderKeyFigures(summary) {
  const k = summary.keyFigures;
  const rows = [
    ['key_revenue', k.revenue], ['key_net', k.netProfit], ['key_assets', k.totalAssets],
    ['key_equity', k.equity], ['key_cash', k.cash], ['key_recv', k.receivables],
    ['key_expenses', k.totalExpenses],
  ];
  return rows.map(([key, v]) =>
    `<div class="check-row"><span>${t('summary.' + key)}</span><span class="detail num">${fmtAmount(v)}</span></div>`
  ).join('');
}

function renderExpenseHealth(summary) {
  const h = summary.expenseHealth;
  const cls = h.status === 'good' ? 'pass' : h.status === 'watch' ? 'warn' : h.status === 'issue' ? 'fail' : '';
  let text;
  if (h.status === 'na') text = t('summary.health_na');
  else {
    const ratio = fmtPct(h.ratio);
    text = t('summary.health_' + h.status).replace('{ratio}', ratio);
  }
  return `<h3>${t('summary.health_title')}</h3>
    <div class="check-row ${cls}"><span>${escHtml(text)}</span></div>`;
}

function renderBreakEven(summary) {
  const be = summary.breakEvenRevenue;
  let text;
  if (be.status === 'uncoverable') {
    text = t('summary.be_uncoverable');
  } else {
    const state = be.covered
      ? t('summary.be_covered').replace('{gap}', fmtAmount(Math.abs(be.gap)))
      : t('summary.be_not_covered').replace('{gap}', fmtAmount(Math.abs(be.gap)));
    text = t('summary.be_computed')
      .replace('{required}', fmtAmount(be.requiredRevenue))
      .replace('{revenue}', fmtAmount(summary.keyFigures.revenue))
      .replace('{state}', state);
  }
  const cls = be.status === 'uncoverable' || (be.status === 'computed' && !be.covered) ? 'fail' : 'pass';
  return `<h3>${t('summary.be_title')}</h3>
    <div class="check-row ${cls}"><span>${escHtml(text)}</span></div>
    <div class="check-row"><span>${t('summary.be_fixed').replace('{fixed}', '')}</span>
      <span class="detail num">${fmtAmount(be.fixedCosts)}</span></div>`;
}

function fmtRatio(v, fmt) {
  if (v === null || v === undefined || !Number.isFinite(v)) return t('summary.na');
  if (fmt === 'pct') return fmtPct(v);
  if (fmt === 'days') return Math.round(v) + ' ' + t('ratios.days');
  return v.toFixed(2) + 'x';
}

function renderRatiosView(state) {
  const rows = state.ratios;
  const badge = (st) => st === 'ok' ? `<span class="badge pass">${t('common.ok')}</span>`
    : st === 'watch' ? `<span class="badge warn">${t('common.watch')}</span>`
    : st === 'issue' ? `<span class="badge fail">${t('common.issue')}</span>`
    : `<span class="badge">${t('summary.na')}</span>`;
  const trs = rows.map(r => `<tr>
      <td>${escHtml(lang === 'ar' ? r.ar : r.en)}</td>
      <td class="formula">${escHtml(lang === 'ar' ? r.formulaAr : r.formulaEn)}</td>
      <td class="num">${fmtRatio(r.actual, r.fmt)}</td>
      <td class="num">${fmtRatio(r.previous, r.fmt)}</td>
      <td class="num"><input type="number" step="any" value="${r.benchmark}" data-bench="${r.key}" class="bench-input"></td>
      <td class="center">${badge(r.status)}</td>
      <td>${escHtml(lang === 'ar' ? (r.issueAr ?? '') : (r.issueEn ?? ''))}</td>
      <td>${escHtml(lang === 'ar' ? r.solAr : r.solEn)}</td>
    </tr>`).join('');
  return `
    <div class="dash-title-row">
      <h1>${t('ratios.title')}</h1>
      <div class="dash-action-pills">
        <button type="button" class="ctrl-pill dark" id="main-export-excel">${t('topbar.download')} ↗</button>
      </div>
    </div>
    <div class="card">
      <table class="stmt-table ratio-table">
        <thead><tr>
          <th>${t('ratios.name')}</th><th>${t('ratios.formula')}</th>
          <th class="num">${t('ratios.actual')}</th><th class="num">${t('stmt.previous')}</th><th class="num">${t('ratios.benchmark')}</th>
          <th class="center">${t('ratios.status')}</th>
          <th>${t('ratios.issue')}</th><th>${t('ratios.solution')}</th>
        </tr></thead>
        <tbody>${trs}</tbody>
      </table>
    </div>`;
}

function renderVerificationView(state) {
  const v = state.verification;
  if (!v) return '';
  const rows = v.checks.map(c =>
    `<tr class="${c.pass ? '' : 'fail-row'}">
      <td>${escHtml(c.label)}</td>
      <td class="num">${fmtAmount(c.expected)}</td>
      <td class="num">${fmtAmount(c.actual)}</td>
      <td class="center">${c.pass ? '<span class="badge pass">✓</span>' : '<span class="badge fail">✗</span>'}</td>
    </tr>`).join('');
  return `<h3>${t('verify.title')} ${v.ok ? `<span class="badge pass">${t('verify.all_ok')}</span>` : `<span class="badge fail">${t('verify.mismatch')}</span>`}</h3>
    <p class="muted-note">${t('verify.note')}</p>
    <table class="stmt-table">
      <thead><tr><th>${t('verify.check')}</th><th class="num">${t('verify.expected')}</th>
      <th class="num">${t('verify.shown')}</th><th class="center">${t('ratios.status')}</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function renderYoYView(state) {
  const rows = (state.yoy || []).filter(r => r.status !== 'na');
  const badge = (st) => st === 'ok' ? `<span class="badge pass">${t('common.ok')}</span>`
    : st === 'watch' ? `<span class="badge warn">${t('common.watch')}</span>`
    : st === 'issue' ? `<span class="badge fail">${t('common.issue')}</span>`
    : `<span class="badge">${t('yoy.new')}</span>`;
  const trs = rows.map(r => {
    const meaningful = r.previous > 0 && Math.abs(r.previous) >= (r.materiality ?? 0);
    const pct = !meaningful ? t('yoy.nm')
      : (r.variancePct >= 0 ? '+' : '') + (r.variancePct * 100).toFixed(1) + '%';
    const shownStatus = meaningful ? r.status : (r.previous === 0 && r.current !== 0 ? 'new' : 'na');
    return `<tr>
      <td>${escHtml(lang === 'ar' ? r.ar : r.en)}</td>
      <td class="num">${fmtAmount(r.current)}</td>
      <td class="num">${fmtAmount(r.previous)}</td>
      <td class="num">${fmtAmount(r.varianceAbs)}</td>
      <td class="num">${pct}</td>
      <td class="center">${badge(shownStatus)}</td>
      <td>${escHtml(yoyReason(r, lang))}</td>
      <td>${escHtml(yoySolution(r, lang))}</td>
    </tr>`;
  }).join('');
  return `<h3>${t('yoy.title')}</h3>
    <table class="stmt-table ratio-table">
      <thead><tr>
        <th>${t('stmt.line')}</th>
        <th class="num">${t('stmt.current')}</th><th class="num">${t('stmt.previous')}</th>
        <th class="num">${t('yoy.variance')}</th><th class="num">%</th>
        <th class="center">${t('ratios.status')}</th>
        <th>${t('yoy.reason')}</th><th>${t('ratios.solution')}</th>
      </tr></thead>
      <tbody>${trs}</tbody>
    </table>`;
}

function stmtLineName(l) { return lang === 'ar' ? l.ar : l.en; }

function renderStatementsView(state, tab) {
  const s = state.statements;
  const which = tab || 'position';
  const titles = {
    position: { ar: 'قائمة المركز المالي', en: 'Statement of Financial Position' },
    income: { ar: 'قائمة الدخل', en: 'Income Statement' },
    equity: { ar: 'قائمة التغيرات في حقوق الملكية', en: 'Statement of Changes in Equity' },
    notes: { ar: 'الملاحظات المكملة للقوائم المالية', en: 'Notes to the Financial Statements' },
    compare_position: { ar: 'مقارنة بنود المركز المالي الرئيسية', en: 'Key Position Lines Comparison' },
    compare_income: { ar: 'مقارنة الإيرادات والتكاليف والمصاريف', en: 'Revenue & Expenses Comparison' },
  };
  const head = `
    <div class="dash-title-row">
      <h1>${lang === 'ar' ? titles[which].ar : titles[which].en}</h1>
      <div class="dash-action-pills">
        <button type="button" class="ctrl-pill dark" id="main-export-excel">${t('topbar.download')} ↗</button>
      </div>
    </div>`;

  let body = '';
  if (which === 'position') body = renderPosition(s);
  else if (which === 'income') body = renderIncome(s);
  else if (which === 'equity') body = renderEquityChange(s);
  else if (which === 'notes') body = renderNotes(s);
  else if (which === 'compare_position') body = renderComparisonView(state, 'position');
  else if (which === 'compare_income') body = renderComparisonView(state, 'income');

  const subtabs = ['position', 'income', 'equity', 'notes', 'compare_position', 'compare_income'].map(k => {
    const active = k === which ? ' class="active"' : '';
    const label = lang === 'ar' ? titles[k].ar : titles[k].en;
    return `<button${active} data-substmt="${k}">${label}</button>`;
  }).join('');

  return `${head}<div class="tabbar">${subtabs}</div>${body}`;
}

function stmtTable(rows) {
  return `<table class="stmt-table">
    <thead><tr>
      <th>${t('stmt.line')}</th><th class="num">${t('stmt.current')}</th><th class="num">${t('stmt.previous')}</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function renderPosition(s) {
  const p = s.position;
  const rows = [];
  const renderSection = (key) => {
    const sec = p.sections[key];
    rows.push(`<tr class="section-row"><td>${lang === 'ar' ? sec.ar : sec.en}</td><td></td><td></td></tr>`);
    for (const l of p.lines.filter(l => l.section === key)) {
      const name = stmtLineName(l);
      rows.push(`<tr><td class="line-name">${escHtml(name)}</td>
        <td class="num">${fmtAmount(l.cur)}</td><td class="num">${fmtAmount(l.prev)}</td></tr>`);
    }
    rows.push(`<tr class="total-row"><td>${lang === 'ar' ? 'إجمالي ' + sec.ar : 'Total ' + sec.en}</td>
      <td class="num">${fmtAmount(sec.current)}</td><td class="num">${fmtAmount(sec.previous)}</td></tr>`);
  };
  renderSection('currentAssets');
  renderSection('nonCurrentAssets');
  rows.push(`<tr class="grand-row"><td>${t('stmt.total_assets')}</td>
    <td class="num">${fmtAmount(p.totalAssets)}</td><td class="num">${fmtAmount(p.totalAssetsPrev)}</td></tr>`);
  renderSection('currentLiabilities');
  renderSection('nonCurrentLiabilities');
  renderSection('equity');
  const L = p.sections.currentLiabilities.current + p.sections.nonCurrentLiabilities.current;
  const Lp = p.sections.currentLiabilities.previous + p.sections.nonCurrentLiabilities.previous;
  rows.push(`<tr class="grand-row"><td>${t('stmt.total_liab_equity')}</td>
    <td class="num">${fmtAmount(L + p.sections.equity.current)}</td><td class="num">${fmtAmount(Lp + p.sections.equity.previous)}</td></tr>`);
  rows.push(`<tr class="${s.identity.ok ? 'check-ok' : 'check-fail'}"><td>${t('stmt.balance_check')}</td>
    <td class="num">${fmtAmount(s.identity.diff)}</td><td></td></tr>`);
  return `<div class="card">${stmtTable(rows.join(''))}</div>`;
}

function renderIncome(s) {
  const i = s.income;
  const rows = [];
  const line = (name, cur, prev, cls = '') =>
    `<tr class="${cls}"><td>${escHtml(name)}</td><td class="num">${fmtAmount(cur)}</td><td class="num">${fmtAmount(prev)}</td></tr>`;
  const lineByKey = key => i.lines.find(l => l.key === key);
  const emitLine = key => {
    const l = lineByKey(key);
    if (l) rows.push(line(stmtLineName(l), l.cur, l.prev));
    else rows.push(line(key, 0, 0));
  };
  emitLine('revenue');
  emitLine('rent_rev');
  rows.push(line(lang === 'ar' ? 'إجمالي الإيرادات' : 'Total revenue', i.revenue, i.revenuePrev, 'total-row'));
  emitLine('purchases');
  emitLine('op_exp');
  rows.push(line(lang === 'ar' ? 'مجمل الربح' : 'Gross profit', i.grossProfit,
    i.revenuePrev - i.prevDirectCosts, 'total-row'));
  rows.push(line(lang === 'ar' ? 'نسبة مجمل الربح' : 'Gross margin %',
    i.grossMargin !== null ? fmtPct(i.grossMargin) : '—',
    i.revenuePrev > 0 ? fmtPct((i.revenuePrev - i.prevDirectCosts) / i.revenuePrev) : '—'));
  emitLine('admin_exp');
  emitLine('advertising');
  emitLine('financing');
  rows.push(line(t('stmt.net_profit'), i.netProfit, i.prevNetProfit, 'grand-row'));
  rows.push(line(lang === 'ar' ? 'نسبة صافي الربح' : 'Net margin %',
    i.netMargin !== null ? fmtPct(i.netMargin) : '—',
    i.revenuePrev > 0 ? fmtPct(i.prevNetProfit / i.revenuePrev) : '—'));
  return `<div class="card">${stmtTable(rows.join(''))}</div>`;
}

function renderEquityChange(s) {
  const e = s.equity;
  const rows = [];
  const line = (name, cur, prev, cls = '') =>
    `<tr class="${cls}"><td>${escHtml(name)}</td><td class="num">${fmtAmount(cur)}</td><td class="num">${fmtAmount(prev)}</td></tr>`;
  rows.push(line(t('stmt.eq_capital'), e.capital.current ?? e.capital.cur, e.capital.previous ?? e.capital.prev));
  rows.push(line(t('stmt.eq_reserves'), e.reserves.current ?? e.reserves.cur, e.reserves.previous ?? e.reserves.prev));
  rows.push(line(t('stmt.eq_retained'), e.retained.current ?? e.retained.cur, e.retained.previous ?? e.retained.prev));
  rows.push(line(t('stmt.eq_prior'), e.priorAdjustments.current ?? e.priorAdjustments.cur, e.priorAdjustments.previous ?? e.priorAdjustments.prev));
  rows.push(line(t('stmt.eq_net_profit'), e.netProfit.current, e.netProfit.prev ?? 0));
  rows.push(line(e.total.ar !== undefined && lang === 'ar' ? e.total.ar : e.total.en, e.total.current, e.total.previous, 'grand-row'));
  return `<div class="card">${stmtTable(rows.join(''))}</div>`;
}

// ============================================================================
// TWO DEDICATED PERIOD-COMPARISON VIEWS
// ============================================================================

function comparisonRowsFor(state, kind) {
  const s = state.statements;
  if (kind === 'position') {
    return s.position.lines
      .filter(l => l.section !== 'equity' || l.key === 'net_profit')
      .map(l => ({ ar: l.ar, en: l.en, cur: l.cur ?? 0, prev: l.prev ?? 0 }));
  }
  const i = s.income;
  const byKey = key => i.lines.find(l => l.key === key) || { ar: key, en: key, cur: 0, prev: 0 };
  const row = (ar, en, cur, prev) => ({ ar, en, cur: cur ?? 0, prev: prev ?? 0 });
  return [
    row('إيرادات النشاط', 'Operating revenue', byKey('revenue').cur, byKey('revenue').prev),
    row('إيرادات الإيجارات', 'Rental revenue', byKey('rent_rev').cur, byKey('rent_rev').prev),
    row('إجمالي الإيرادات', 'Total revenue', i.revenue, i.revenuePrev),
    row('تكلفة النشاط والمشتريات', 'Cost of activity and purchases', i.purchases, i.prev.purchases),
    row('مصاريف التشغيل', 'Operating expenses', i.opExpenses, i.prev.opExpenses),
    row('مجمل الربح', 'Gross profit', i.grossProfit, i.prevGrossProfit),
    row('مصاريف إدارية وعمومية', 'Administrative & general expenses', i.adminExpenses, i.prev.adminExpenses),
    row('مصاريف دعاية وإعلان', 'Advertising and publicity expenses', i.advertising, i.prev.advertising),
    row('مصاريف تمويل', 'Financing expenses', i.financing, i.prev.financing),
    row('صافي ربح الفترة', 'Net profit for the period', i.netProfit, i.prevNetProfit),
  ];
}

function renderComparisonView(state, kind) {
  __waveMetricTab = kind === 'position' ? 'position' : 'revexp';
  const rows = comparisonRowsFor(state, kind);

  const trs = rows.map(r => {
    const delta = r.cur - r.prev;
    const pct = r.prev !== 0 ? (delta / Math.abs(r.prev)) : null;
    const pctStr = pct === null ? '—' : `${pct >= 0 ? '+' : ''}${(pct * 100).toFixed(1)}%`;
    return `<tr>
      <td>${escHtml(lang === 'ar' ? r.ar : r.en)}</td>
      <td class="num">${fmtAmount(r.cur)}</td>
      <td class="num">${fmtAmount(r.prev)}</td>
      <td class="num">${fmtAmount(delta)}</td>
      <td class="num">${pctStr}</td>
    </tr>`;
  }).join('');

  return `
    ${renderDottedWaveChart(state, 'cmp-wave')}
    <div class="card" style="margin-top:18px;">
      <table class="stmt-table">
        <thead><tr>
          <th>${t('stmt.line')}</th>
          <th class="num">${t('stmt.current')}</th>
          <th class="num">${t('stmt.previous')}</th>
          <th class="num">${t('yoy.variance')}</th>
          <th class="num">%</th>
        </tr></thead>
        <tbody>${trs}</tbody>
      </table>
    </div>
  `;
}

// ============================================================================
// STANDALONE BUDGET TAB (الموازنة التقديرية)
// ============================================================================

let __budgetEditMode = false;
let __budgetSavedAt = 0;

const LEGACY_BUDGET_KEY_ALIASES = {
  op_exp: 'opExpenses',
  admin_exp: 'adminExpenses',
  net_profit: 'netProfit',
};

function getAllBudgetLines(state) {
  const posLines = (state.statements && state.statements.position && state.statements.position.lines) || [];
  const incLines = (state.statements && state.statements.income && state.statements.income.lines) || [];
  const inc = (state.statements && state.statements.income) || {};

  const all = [];
  const seen = new Set();

  for (const l of incLines) {
    if (!l || !l.key || seen.has(l.key)) continue;
    seen.add(l.key);
    const upIsGood = (l.key === 'revenue' || l.key === 'rent_rev');
    all.push({
      key: l.key,
      ar: l.ar,
      en: l.en,
      upIsGood,
      actual: l.cur ?? 0,
      prev: l.prev ?? 0,
      group: 'income',
    });
  }

  if (!seen.has('netProfit')) {
    seen.add('netProfit');
    all.push({
      key: 'netProfit',
      ar: 'صافي ربح الفترة',
      en: 'Net profit for the period',
      upIsGood: true,
      actual: inc.netProfit ?? 0,
      prev: inc.prevNetProfit ?? 0,
      group: 'income',
    });
  }

  for (const l of posLines) {
    if (!l || !l.key || l.key === 'net_profit' || seen.has(l.key)) continue;
    seen.add(l.key);
    const upIsGood = (l.section === 'currentAssets' || l.section === 'nonCurrentAssets' || l.section === 'equity');
    all.push({
      key: l.key,
      ar: l.ar,
      en: l.en,
      upIsGood,
      actual: l.cur ?? 0,
      prev: l.prev ?? 0,
      group: 'position',
    });
  }

  return all;
}

function getSavedBudgetTargetRaw(targets, key) {
  if (!targets) return null;
  if (Object.prototype.hasOwnProperty.call(targets, key)) return targets[key];
  const alias = LEGACY_BUDGET_KEY_ALIASES[key];
  if (alias && Object.prototype.hasOwnProperty.call(targets, alias)) return targets[alias];
  return null;
}

function budgetTargetEntered(target) {
  if (target === null || target === undefined || target === '') return false;
  const n = Number(target);
  return Number.isFinite(n) && n !== 0;
}

function budgetComparisonRows(state) {
  const targets = state.budgetTargets || {};
  const lines = getAllBudgetLines(state);
  const rows = [];
  for (const def of lines) {
    const raw = getSavedBudgetTargetRaw(targets, def.key);
    if (!budgetTargetEntered(raw)) continue;
    rows.push({
      key: def.key,
      name: lang === 'ar' ? def.ar : def.en,
      upIsGood: def.upIsGood,
      group: def.group,
      change: def.actual - def.prev,
      target: Number(raw),
    });
  }
  return rows;
}

function bNum(v) {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.abs(v || 0));
}

function budgetStatus(r) {
  const diff = r.change - r.target;
  const pct = r.target !== 0 ? diff / Math.abs(r.target) : null;
  const favorable = r.upIsGood ? diff >= 0 : diff <= 0;
  const onBudget = pct !== null && Math.abs(pct) <= 0.02;
  const severe = pct !== null && Math.abs(pct) >= 0.15;
  if (onBudget) {
    return { key: 'on', cls: 'pass', favorable: true, severe: false, diff, pct,
      ar: 'ضمن الموازنة', en: 'On budget' };
  }
  if (favorable) {
    return { key: 'fav', cls: 'pass', favorable: true, severe, diff, pct,
      ar: 'محقق', en: 'Achieved' };
  }
  return {
    key: r.upIsGood ? 'below' : 'over', cls: severe ? 'fail' : 'warn',
    favorable: false, severe, diff, pct,
    ar: r.upIsGood ? 'أقل من المستهدف' : 'تجاوز الموازنة',
    en: r.upIsGood ? 'Below target' : 'Over budget',
  };
}

function budgetDiagnosis(state, r, st) {
  const isAr = lang === 'ar';
  const M = v => bNum(v) + (isAr ? ' ريال' : '');
  const pctStr = st.pct === null ? '—' : `${st.pct >= 0 ? '+' : '−'}${Math.abs(st.pct * 100).toFixed(1)}%`;
  const severeTxt = st.severe
    ? (st.favorable
      ? (isAr ? ' — انحراف جوهري يلزم توثيق مصدره وتفسيره' : ' — a material variance whose source must be documented and explained')
      : (isAr ? ' — انحراف جوهري يستوجب تدخلاً' : ' — a material variance that calls for action'))
    : '';
  const C = M(r.change), B = M(r.target), V = M(st.diff);
  const inc = state.statements.income;
  const pos = state.statements.position;

  if (st.key === 'on') {
    return {
      issue: isAr
        ? `التغير الفعلي لبند "${r.name}" مطابق للموازنة: التغير ${C} مقابل الموازنة ${B} بفارق ${V} (${pctStr}) — البند يُدار وفق الخطة المعتمدة.`
        : `The line "${r.name}" is on budget: change of ${C} against budget ${B}, a gap of ${V} (${pctStr}) — managed to plan.`,
      solution: isAr
        ? 'الحفاظ على مستوى الضبط الحالي مع متابعة البند ضمن المراجعة الدورية دون إجراءات تصحيحية.'
        : 'Maintain the current control level and monitor in periodic reviews.',
    };
  }

  if (r.key === 'revenue' || r.key === 'rent_rev') {
    if (st.favorable) {
      return {
        issue: isAr
          ? `التغير الفعلي في ${r.name} (${C}) تجاوز الموازنة التقديرية (${B}) بفائض ${V} (${pctStr})${severeTxt} — نمو فوق الخطة يعكس نشاطاً أو تحصيلاً أعلى مما افترضه التقدير.`
          : `Actual change in ${r.name} (${C}) beat the budget (${B}) by ${V} (${pctStr})${severeTxt}.`,
        solution: isAr
          ? 'توثيق مصادر الفائض (كميات/أسعار/توقيت) وتحويله إلى خطة تحصيل نقدي ملزمة، مع إعادة تقدير موازنة الفترة القادمة على أساس واقعي.'
          : 'Document surplus drivers, convert into a committed collection plan, and rebase next period’s budget.',
      };
    }
    const wip = pos.lines.find(l => l.key === 'wip')?.cur ?? 0;
    const recv = pos.lines.find(l => l.key === 'receivables')?.cur ?? 0;
    return {
      issue: isAr
        ? `التغير الفعلي في ${r.name} (${C}) دون الموازنة التقديرية (${B}) بفجوة ${V} (${pctStr})${severeTxt} — عجز في تحقيق المستهدف يشير إلى نمو مبيعات أو اعتمادات أقل من المخطط.`
        : `Actual change in ${r.name} (${C}) fell short of budget (${B}) by ${V} (${pctStr})${severeTxt}.`,
      solution: isAr
        ? `خطة استرداد ربع سنوية: تسريع فوترة أعمال تحت التنفيذ (${M(wip)}) وتفعيل تحصيل الذمم المدينة (${M(recv)})، مع مراجعة التسعير وقنوات البيع لسد الفجوة (${V}).`
        : `Accelerate WIP billing (${M(wip)}) and receivables collection (${M(recv)}) to close the ${V} gap.`,
    };
  }

  if (r.key === 'netProfit') {
    if (st.favorable) {
      const marginTxt = inc.netMargin !== null && inc.revenue > 0
        ? (isAr ? ` الهامش الفعلي ${fmtPct(inc.netMargin)}.` : ` Actual margin ${fmtPct(inc.netMargin)}.`)
        : '';
      return {
        issue: isAr
          ? `التغير الفعلي في صافي الربح (${C}) تجاوز الموازنة التقديرية (${B}) بفائض ${V} (${pctStr})${severeTxt} — تحسّن فوق الخطة.${marginTxt}`
          : `Actual net-profit change (${C}) beat budget (${B}) by ${V} (${pctStr})${severeTxt}.${marginTxt}`,
        solution: isAr
          ? 'تحديد مصادر الفائض (إيراد أو ضبط تكلفة) وتثبيتها في تقديرات الفترة القادمة مع خطة صرف نقدي منظم للفائض.'
          : 'Lock in surplus drivers and allocate surplus cash systematically.',
      };
    }
    return {
      issue: isAr
        ? `التغير الفعلي في صافي الربح (${C}) دون الموازنة التقديرية (${B}) بفجوة ${V} (${pctStr})${severeTxt} — النتيجة دون الخطة.`
        : `Actual net-profit change (${C}) missed budget (${B}) by ${V} (${pctStr})${severeTxt}.`,
      solution: isAr
        ? `مراجعة أكبر انحرافين (الإيراد أولاً ثم أكبر بند مصروف) وخطة تصحيح ربع سنوية لسد ${V}.`
        : `Review the top two variances (revenue and largest expense) to close ${V}.`,
    };
  }

  if (r.group === 'position') {
    if (st.favorable) {
      return {
        issue: isAr
          ? `حركة بند "${r.name}" (${C}) جاءت أفضل من الموازنة التقديرية (${B}) بفارق إيجابي ${V} (${pctStr})${severeTxt}.`
          : `Movement in "${r.name}" (${C}) outperformed budget (${B}) by ${V} (${pctStr})${severeTxt}.`,
        solution: isAr
          ? 'تثبيت السياسة التشغيلية أو التمويلية التي حققت هذا التحسن في موازنة الفترة القادمة.'
          : 'Maintain the operational/financing policy driving this improvement.',
      };
    }
    return {
      issue: isAr
        ? `حركة بند "${r.name}" (${C}) انحرفت عن الموازنة التقديرية (${B}) بفارق ${V} (${pctStr})${severeTxt} — يتطلب مراجعة حركة الحسابات الفرعية للبند.`
        : `Movement in "${r.name}" (${C}) deviated from budget (${B}) by ${V} (${pctStr})${severeTxt}.`,
      solution: isAr
        ? `مراجعة كشف حركة "${r.name}" في الإيضاحات وتحديد القيود المؤثرة لمعالجة الفارق (${V}) خلال الفترة القادمة.`
        : `Review sub-account movements for "${r.name}" in Notes and address the ${V} variance.`,
    };
  }

  if (st.favorable) {
    return {
      issue: isAr
        ? `التغير الفعلي في ${r.name} (${C}) أقل من الموازنة التقديرية (${B}) بوفر ${V} (${pctStr})${severeTxt} — انضباط في نمو الإنفاق يحسّن النتيجة.`
        : `Actual change in ${r.name} (${C}) is below budget (${B}) by ${V} (${pctStr})${severeTxt}.`,
      solution: isAr
        ? 'التحقق أن الوفر ناتج عن كفاءة لا عن تأجيل التزامات، ثم تثبيته في موازنة الفترة القادمة.'
        : 'Confirm savings stem from efficiency rather than deferred bills, then lock into next budget.',
    };
  }
  return {
    issue: isAr
      ? `التغير الفعلي في ${r.name} (${C}) تجاوز الموازنة التقديرية (${B}) بزيادة ${V} (${pctStr})${severeTxt} — نمو إنفاق أعلى من الخطة يضغط على النتيجة مباشرة.`
      : `Actual change in ${r.name} (${C}) exceeded budget (${B}) by ${V} (${pctStr})${severeTxt}.`,
    solution: isAr
      ? `حصر أكبر بنود المصروف من دفتر الأستاذ ووضع سقف إنفاق شهري لخفض الفارق (${V}) قبل نهاية الفترة.`
      : `Audit detail accounts from the ledger and set a monthly spend cap to cut ${V}.`,
  };
}

function renderBudgetView(state, companyDisplay, periodDisplay) {
  const isAr = lang === 'ar';
  const rows = budgetComparisonRows(state);
  const entered = rows.length > 0;
  const viewTitle = isAr ? 'الموازنة التقديرية' : 'Budget';

  const head = `
    <div class="dash-title-row">
      <h1>${escHtml(viewTitle)}</h1>
      <div class="dash-action-pills">
        <span class="ctrl-pill">${escHtml(periodDisplay)}</span>
        <button type="button" class="ctrl-pill dark" id="main-export-excel">${t('topbar.download')} ↗</button>
      </div>
    </div>
    <div id="budget-toast-slot"></div>`;

  let body = '';
  if (__budgetEditMode) {
    body = renderBudgetEntryForm(state);
  } else if (entered) {
    body = renderBudgetChangeVsTargetView(state, rows);
  } else {
    body = renderBudgetEmptyState();
  }

  return `${head}${body}`;
}

function renderBudgetBadge(state) {
  if (state.budgetSource === 'excel') {
    return `<span class="budget-source-badge excel">${SVG_ICONS.trend}<span>${lang === 'ar' ? 'مكتشفة تلقائياً من ملف الإكسيل' : 'Auto-detected from Excel file'}</span></span>`;
  }
  if (state.budgetSource === 'manual') {
    return `<span class="budget-source-badge manual"><span class="budget-dot"></span><span>${lang === 'ar' ? 'إدخال يدوي محفوظ' : 'Saved manual entry'}</span></span>`;
  }
  return '';
}

function renderBudgetKpiStrip(state, rows) {
  const isAr = lang === 'ar';
  const changeLbl = isAr ? 'التغير الفعلي' : 'Actual Change';
  const targetLbl = isAr ? 'الموازنة التقديرية' : 'Budget Target';
  const cards = rows.map((r, i) => {
    const st = budgetStatus(r);
    const pctStr = st.pct !== null ? `${st.pct >= 0 ? '+' : ''}${(st.pct * 100).toFixed(1)}%` : '—';
    const deltaLbl = isAr
      ? `${st.favorable ? 'ضمن الموازنة' : 'انحراف عن الموازنة'} ${pctStr}`
      : `${st.favorable ? 'Within budget' : 'Off budget'} ${pctStr}`;
    const sparkHeights = [38, 56, 48, 90, 62, 50, 72].map((h, j) =>
      Math.max(12, Math.round(h * (0.8 + 0.3 * Math.abs(Math.sin((i + 1) * (j + 2)))))));
    return `
      <div class="nkpi-outer budget-nkpi">
        <div class="nkpi-inner">
          <div class="nkpi-text">
            <span class="nkpi-label">${escHtml(r.name)}</span>
            <span class="nkpi-number">${escHtml(fmtAmount(r.change))}</span>
          </div>
          <div class="nkpi-spark" aria-hidden="true">
            ${sparkHeights.map((h, j) => `<i${j === 3 ? ' class="pk"' : ''} style="height:${h}%; animation-delay:${(0.04 + j * 0.04).toFixed(2)}s"></i>`).join('')}
          </div>
        </div>
        <div class="nkpi-footer">
          <span class="nkpi-info-icon">i</span>
          <span class="nkpi-delta ${st.favorable ? 'up' : 'down'}">${escHtml(deltaLbl)}</span>
        </div>
        <div class="budget-nkpi-target">
          <span>${escHtml(targetLbl)}: <strong class="budget-target-num">${escHtml(fmtAmount(r.target))}</strong></span>
          <span class="budget-nkpi-chg">${escHtml(changeLbl)}: <strong>${escHtml(fmtAmount(r.change))}</strong></span>
        </div>
      </div>`;
  }).join('');
  return `<div class="nested-kpi-grid">${cards}</div>`;
}

function renderBudgetFlagshipChart(state, rows) {
  const isAr = lang === 'ar';
  if (!rows.length) return '';
  const changeColor = '#163E9A';
  const targetColor = '#DE5C3A';
  const top = cctNiceMax(Math.max(1, ...rows.flatMap(r => [Math.abs(r.change), Math.abs(r.target)])));
  const barPct = v => Math.abs(v) > 0 ? Math.min(100, Math.max(4, Math.round((Math.abs(v) / top) * 100))) : 0;

  const groupsHtml = rows.map((r, i) => `
    <div class="budget-chart-group" data-bc-idx="${i}" title="${escAttr(r.name)}">
      <div class="budget-chart-pair">
        <div class="budget-chart-col">
          <div class="budget-chart-bar change" style="height:${barPct(r.change)}%;"></div>
        </div>
        <div class="budget-chart-col">
          <div class="budget-chart-bar target" style="height:${barPct(r.target)}%;"></div>
        </div>
      </div>
    </div>
  `).join('');

  const legend = `
    <div class="cl-legend">
      <span class="cl-leg-btn" style="cursor:default;">
        <i style="background:${changeColor};"></i>
        <span>${isAr ? 'التغير الفعلي' : 'Actual Change'}</span>
      </span>
      <span class="cl-leg-btn" style="cursor:default;">
        <i style="background:${targetColor};"></i>
        <span>${isAr ? 'الموازنة التقديرية' : 'Budget Target'}</span>
      </span>
    </div>`;

  const overCount = rows.filter(r => !budgetStatus(r).favorable).length;
  const headlinePct = ((rows.length - overCount) / rows.length) * 100;
  const withinLbl = isAr ? 'نسبة البنود ضمن الموازنة' : 'Budgeted lines within target';
  const caption = isAr
    ? 'مقارنة التغير الفعلي (فعلي − سابق) مع الموازنة التقديرية للبنود المدخلة فقط'
    : 'Actual change (current − previous) vs. the entered budget targets, budgeted lines only';

  return `
    <div class="cct-root budget-flagship" style="--cct-accent:#163E9A;--h:clamp(200px,26vw,250px);">
      <div class="cct-head">
        <div>
          <div class="cct-title">${isAr ? 'مقارنة التغير مع الموازنة التقديرية' : 'Change vs. Budget Target'}</div>
          <div class="cct-cap">${escHtml(caption)}</div>
          <div class="cl-headline-row">
            <strong class="cl-big-num">${headlinePct.toFixed(0)}%</strong>
            <span class="cl-delta-pill ${overCount === 0 ? 'cl-delta-up' : 'cl-delta-down'}">
              ${overCount === 0 ? '▲' : '▼'} ${overCount === 0
                ? (isAr ? 'كل البنود ضمن الموازنة' : 'all lines on budget')
                : (isAr ? `${overCount} بند خارج الموازنة` : `${overCount} line(s) off budget`)}
            </span>
          </div>
          <div class="cl-desc">${escHtml(withinLbl)} — ${rows.length - overCount} / ${rows.length}</div>
        </div>
        <span class="cct-badge">${SVG_ICONS.budget}</span>
      </div>

      <div class="cct-chart budget-chart-wrap">
        <div class="cct-y">
          <span style="top:0%">${formatCompactAxis(top)}</span>
          <span style="top:25%">${formatCompactAxis(top * 0.75)}</span>
          <span style="top:50%">${formatCompactAxis(top * 0.5)}</span>
          <span style="top:75%">${formatCompactAxis(top * 0.25)}</span>
          <span style="top:100%">0</span>
        </div>
        <div class="cct-plot budget-chart-plot">
          <span class="cct-grid" style="top:0%"></span>
          <span class="cct-grid" style="top:25%"></span>
          <span class="cct-grid" style="top:50%"></span>
          <span class="cct-grid" style="top:75%"></span>
          ${groupsHtml}
          <div class="cct-tip" id="budget-chart-tip">
            <div class="cct-tip-d" id="budget-tip-d"></div>
            <div class="cct-tip-v"><i></i><span id="budget-tip-chg"></span></div>
          </div>
        </div>
        <div class="cct-x budget-chart-x">
          <div class="budget-chart-xlbls">${rows.map(r =>
            `<span title="${escAttr(r.name)}">${escHtml(r.name.length > 18 ? r.name.slice(0, 17) + '…' : r.name)}</span>`).join('')}</div>
          <span class="cct-pin" id="budget-chart-pin"></span>
        </div>
      </div>

      ${legend}
    </div>
  `;
}

function wireBudgetFlagshipChart(state, rows) {
  const plot = document.querySelector('.budget-chart-plot');
  const tip = document.getElementById('budget-chart-tip');
  if (!plot || !tip) return;
  const root = plot.closest('.budget-flagship');
  const tipD = document.getElementById('budget-tip-d');
  const tipChg = document.getElementById('budget-tip-chg');
  const pin = document.getElementById('budget-chart-pin');
  const groups = plot.querySelectorAll('.budget-chart-group');
  const n = groups.length || 1;
  const isAr = lang === 'ar';
  groups.forEach((g, idx) => {
    g.addEventListener('mouseenter', () => {
      const r = rows[idx];
      if (!r) return;
      const st = budgetStatus(r);
      if (root) root.classList.add('cct-hot');
      plot.classList.add('budget-hot');
      groups.forEach(x => x.classList.toggle('budget-act', x === g));
      const pct = ((idx + 0.5) / n) * 100;
      const niceTop = cctNiceMax(Math.max(1, ...rows.flatMap(rr => [Math.abs(rr.change), Math.abs(rr.target)])));
      const lvPct = Math.min(100, (Math.abs(r.change) / niceTop) * 100);
      if (pin) {
        pin.style.left = pct + '%';
        pin.textContent = r.name.slice(0, 18);
      }
      if (tip) {
        tip.classList.toggle('cct-flipx', pct > 66);
        tip.style.left = pct + '%';
        tip.style.top = `clamp(26px, ${(1 - lvPct / 100) * 100}%, calc(100% - 26px))`;
        if (tipD) tipD.textContent = r.name;
        if (tipChg) {
          tipChg.textContent = isAr
            ? `التغير ${fmtAmount(r.change)} • الموازنة ${fmtAmount(r.target)} • ${st.favorable ? 'ضمن الموازنة' : 'خارج الموازنة'}`
            : `Change ${fmtAmount(r.change)} • Budget ${fmtAmount(r.target)} • ${st.favorable ? 'within budget' : 'off budget'}`;
        }
      }
    });
  });
  plot.addEventListener('mouseleave', () => {
    if (root) root.classList.remove('cct-hot');
    plot.classList.remove('budget-hot');
    groups.forEach(x => x.classList.remove('budget-act'));
  });
}

function renderBudgetCompactTable(state, rows) {
  const isAr = lang === 'ar';
  const trs = rows.map(r => {
    const st = budgetStatus(r);
    const pctStr = st.pct !== null ? `${st.pct >= 0 ? '+' : ''}${(st.pct * 100).toFixed(1)}%` : '—';
    const diffCls = st.favorable ? 'budget-diff-ok' : 'budget-diff-bad';
    return `
      <tr>
        <td class="line-name">${escHtml(r.name)}</td>
        <td class="num budget-change-cell">${fmtAmount(r.change)}</td>
        <td class="num budget-target-cell">${fmtAmount(r.target)}</td>
        <td class="num ${diffCls}">${fmtAmount(st.diff)}</td>
        <td class="num ${diffCls}">${pctStr}</td>
        <td class="center"><span class="badge ${st.cls}">${escHtml(isAr ? st.ar : st.en)}</span></td>
      </tr>`;
  }).join('');

  return `
    <div class="panel-card budget-table-card">
      <div class="panel-head">
        <span class="panel-title">${isAr ? 'الأرقام — التغير مقابل الموازنة التقديرية' : 'NUMBERS — CHANGE VS. BUDGET'}</span>
        <div class="chart-legend">
          <span class="legend-item"><i class="legend-sq" style="background:#163E9A;"></i>${isAr ? 'التغير' : 'CHANGE'}</span>
          <span class="legend-item"><i class="legend-sq" style="background:#DE5C3A;"></i>${isAr ? 'الموازنة' : 'BUDGET'}</span>
        </div>
      </div>
      <table class="stmt-table budget-compact-table">
        <thead><tr>
          <th>${t('stmt.line')}</th>
          <th class="num">${isAr ? 'التغير الفعلي' : 'Actual Change'}</th>
          <th class="num">${isAr ? 'الموازنة التقديرية' : 'Budget Target'}</th>
          <th class="num">${isAr ? 'الفارق' : 'Diff'}</th>
          <th class="num">${isAr ? 'النسبة %' : '%'}</th>
          <th style="text-align:center;">${isAr ? 'الحالة' : 'Status'}</th>
        </tr></thead>
        <tbody>${trs}</tbody>
      </table>
    </div>
  `;
}

function renderBudgetDiagGrid(state, rows) {
  const isAr = lang === 'ar';
  const cards = rows.map(r => {
    const st = budgetStatus(r);
    const d = budgetDiagnosis(state, r, st);
    const pctStr = st.pct !== null ? `${st.pct >= 0 ? '+' : ''}${(st.pct * 100).toFixed(1)}%` : '—';
    const tone = st.favorable ? 'ok' : 'bad';
    const badgeTxt = isAr ? st.ar : st.en;
    return `
      <div class="budget-diag-card ${tone}">
        <div class="budget-diag-head">
          <h4 class="budget-diag-title">${escHtml(r.name)}</h4>
          <span class="badge ${st.cls}">${escHtml(badgeTxt)}</span>
        </div>
        <div class="budget-diag-nums">
          <span><em>${isAr ? 'التغير الفعلي' : 'Change'}</em><strong>${escHtml(fmtAmount(r.change))}</strong></span>
          <span><em>${isAr ? 'الموازنة' : 'Budget'}</em><strong>${escHtml(fmtAmount(r.target))}</strong></span>
          <span class="${tone}"><em>${isAr ? 'الفارق' : 'Diff'}</em><strong>${escHtml(fmtAmount(st.diff))} (${pctStr})</strong></span>
        </div>
        <div class="budget-diag-block problem">
          <span class="budget-diag-block-label">${isAr ? 'المشكلة / السبب' : 'Cause / Analysis'}</span>
          <p>${escHtml(d.issue)}</p>
        </div>
        <div class="budget-diag-block solution">
          <span class="budget-diag-block-label">${isAr ? 'الحل المقترح' : 'Recommended Action'}</span>
          <p>${escHtml(d.solution)}</p>
        </div>
      </div>`;
  }).join('');
  return `
    <div class="budget-diag-grid">
      ${cards}
    </div>
  `;
}

function renderBudgetChangeVsTargetView(state, rows) {
  const isAr = lang === 'ar';
  return `
    <div class="budget-compare-head">
      ${renderBudgetBadge(state)}
      <button type="button" class="ctrl-pill dark" id="btn-edit-budget">${isAr ? 'تعديل الموازنة' : 'Edit Budget'}</button>
    </div>
    ${renderBudgetKpiStrip(state, rows)}
    ${renderBudgetFlagshipChart(state, rows)}
    ${renderBudgetCompactTable(state, rows)}
    ${renderBudgetDiagGrid(state, rows)}
  `;
}

function renderBudgetEmptyState() {
  return `
    <div class="budget-empty-card">
      <div class="budget-empty-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="4" width="18" height="17" rx="2"></rect>
          <line x1="8" y1="2" x2="8" y2="6"></line>
          <line x1="16" y1="2" x2="16" y2="6"></line>
          <line x1="3" y1="10" x2="21" y2="10"></line>
        </svg>
      </div>
      <h3>${lang === 'ar' ? 'لا توجد موازنة تقديرية لهذه الفترة' : 'No budget targets set for this period yet'}</h3>
      <p class="muted-note">${lang === 'ar'
        ? 'لم يتم العثور على بيانات موازنة في ملف الإكسيل المرفوع، ولم يتم إدخال أي مستهدفات يدوياً بعد. أضف موازنة تقديرية لبدء مقارنة التغير مقابل الموازنة.'
        : 'No budget sheet or target column was detected in the uploaded Excel file, and no manual targets have been entered yet. Add budget targets to start comparing change vs. budget.'}</p>
      <button type="button" class="ctrl-pill dark" id="btn-add-budget">${lang === 'ar' ? 'إضافة موازنة تقديرية' : 'Add Budget Targets'}</button>
    </div>
  `;
}

function renderBudgetEntryForm(state) {
  const isAr = lang === 'ar';
  const targets = state.budgetTargets || {};
  const allLines = getAllBudgetLines(state);
  const incomeLines = allLines.filter(l => l.group === 'income');
  const positionLines = allLines.filter(l => l.group === 'position');

  const renderGroupRows = (list) => list.map(def => {
    const change = def.actual - def.prev;
    const name = isAr ? def.ar : def.en;
    const raw = getSavedBudgetTargetRaw(targets, def.key);
    const echo = (raw === null || raw === undefined) ? '' : String(raw);
    return `
      <div class="budget-entry-row">
        <span class="budget-entry-name">${escHtml(name)}</span>
        <span class="budget-entry-change">${isAr ? 'التغير الفعلي' : 'Change'}: <strong>${escHtml(fmtAmount(change))}</strong></span>
        <input type="number" step="any" class="budget-target-input" data-budget-key="${escAttr(def.key)}"
          value="${escAttr(echo)}"
          placeholder=""
          aria-label="${escAttr(name)}">
      </div>`;
  }).join('');

  return `
    <div class="card budget-entry-card">
      <div class="budget-compare-head">
        <span class="budget-form-title">${isAr ? 'إدخال الموازنة التقديرية' : 'Budget Target Entry'}</span>
        <div style="display:flex; gap:8px;">
          <button type="button" class="ctrl-pill" id="btn-budget-cancel">${isAr ? 'إلغاء' : 'Cancel'}</button>
          <button type="button" class="ctrl-pill dark" id="btn-budget-save">${isAr ? 'حفظ الموازنة' : 'Save Budget'}</button>
        </div>
      </div>
      <p class="muted-note" style="margin:0 0 16px 0;">${isAr
        ? 'أدخل الموازنة التقديرية في البنود التي تريد متابعتها فقط — ستظهر في لوحة المقارنة والرسوم والتحليل، وتُتجاهل أي خانة فارغة.'
        : 'Enter budget targets only for the lines you want to track — empty fields are ignored.'}</p>

      <div style="font-size:0.84rem; font-weight:700; color:var(--obsidian); margin:6px 0 10px;">
        ${isAr ? 'بنود قائمة الدخل والأرباح' : 'Income Statement Lines'}
      </div>
      <div class="budget-entry-list" style="margin-bottom:20px;">${renderGroupRows(incomeLines)}</div>

      <div style="font-size:0.84rem; font-weight:700; color:var(--obsidian); margin:6px 0 10px;">
        ${isAr ? 'بنود قائمة المركز المالي (الأصول والالتزامات والملكية)' : 'Statement of Financial Position Lines'}
      </div>
      <div class="budget-entry-list">${renderGroupRows(positionLines)}</div>
    </div>
  `;
}

// ============================================================================
// ZOHO BOOKS / ERP TRIAL BALANCE NORMALIZER VIEW (تهيئة وتجميع الميزان)
// ============================================================================

function renderZohoNormalizerView(state, companyDisplay, periodDisplay) {
  const isAr = lang === 'ar';
  const norm = state.zohoNormalized || (state.tb && state.tb.zohoNormalized) || null;

  const head = `
    <div class="dash-title-row">
      <h1>${isAr ? 'تهيئة وتجميع الميزان (Zoho Books)' : 'Trial Balance Normalizer (Zoho Books)'}</h1>
      <div class="dash-action-pills">
        <button type="button" class="ctrl-pill" id="btn-zoho-upload">+ ${isAr ? 'رفع ملف Zoho خام (.xlsx / .xls)' : 'Upload Raw Zoho File'}</button>
        ${norm ? `
          <button type="button" class="ctrl-pill" id="btn-zoho-download">${isAr ? 'تنزيل ميزان منظّم (.xlsx)' : 'Download Cleaned (.xlsx)'} ↓</button>
          <button type="button" class="ctrl-pill dark" id="btn-zoho-apply">${isAr ? 'اعتماد وتشغيل الميزانية في MIZAN' : 'Run Full Budget in MIZAN'} ↗</button>
        ` : ''}
      </div>
    </div>
    <input type="file" id="zoho-file-input" accept=".xlsx,.xls" hidden>
    <div id="zoho-status-slot"></div>
  `;

  if (!norm) {
    return `${head}
      <div class="budget-empty-card">
        <h3>${isAr ? 'تحويل وتجميع ميزان المراجعة الخام تلقائياً' : 'Automatically Clean & Group Raw Zoho Trial Balances'}</h3>
        <p class="muted-note">${isAr
          ? 'ارفع ملف ميزان المراجعة بصيغة Zoho Books — سيقوم النظام بفصل القيود المباشرة، وتجميع البنود المتشابهة في 22 بنداً موحداً (العملاء، السلف، العهد، البنوك، المخزون، الموردون والمقاولون، الإيرادات والمصاريف)، وضبط التوازن الحسابي 100%.'
          : 'Upload a Zoho Books Trial Balance export — MIZAN will separate direct parent postings, group similar accounts into 22 canonical buckets, and verify 100% debit/credit balance.'}</p>
        <button type="button" class="ctrl-pill dark" id="btn-zoho-upload-empty" onclick="document.getElementById('zoho-file-input').click()">
          ${isAr ? 'اختيار ملف Zoho Books (.xlsx / .xls)' : 'Select Zoho Books File (.xlsx / .xls)'}
        </button>
      </div>
    `;
  }

  const t = norm.totals;
  const isBalanced = Math.abs(t.diff) <= 1.0;

  const kpis = `
    <div class="nested-kpi-grid" style="grid-template-columns: repeat(4, 1fr); margin-bottom: 18px;">
      <div class="nkpi-outer">
        <div class="nkpi-inner"><div class="nkpi-text">
          <span class="nkpi-label">${isAr ? 'إجمالي الحركة المدينة' : 'TOTAL DEBIT'}</span>
          <span class="nkpi-number">${fmtAmount(t.dr)}</span>
        </div></div>
        <div class="nkpi-footer"><span class="nkpi-info-icon">i</span><span class="nkpi-delta up">${t.accountCount} ${isAr ? 'حساب فعّال' : 'active accounts'}</span></div>
      </div>
      <div class="nkpi-outer">
        <div class="nkpi-inner"><div class="nkpi-text">
          <span class="nkpi-label">${isAr ? 'إجمالي الحركة الدائنة' : 'TOTAL CREDIT'}</span>
          <span class="nkpi-number">${fmtAmount(t.cr)}</span>
        </div></div>
        <div class="nkpi-footer"><span class="nkpi-info-icon">i</span><span class="nkpi-delta up">${t.groupCount} ${isAr ? 'بند مجمّع' : 'grouped buckets'}</span></div>
      </div>
      <div class="nkpi-outer">
        <div class="nkpi-inner"><div class="nkpi-text">
          <span class="nkpi-label">${isAr ? 'فرق التوازن الحسابي' : 'BALANCE DIFFERENCE'}</span>
          <span class="nkpi-number">${fmtAmount(Math.abs(t.diff))}</span>
        </div></div>
        <div class="nkpi-footer"><span class="nkpi-info-icon">i</span><span class="nkpi-delta ${isBalanced ? 'up' : 'down'}">${isBalanced ? (isAr ? 'متزن 100%' : '100% Balanced') : (isAr ? 'يوجد فرق' : 'Imbalance')}</span></div>
      </div>
      <div class="nkpi-outer">
        <div class="nkpi-inner"><div class="nkpi-text">
          <span class="nkpi-label">${isAr ? 'قيود رئيسية مفصولة' : 'DIRECT PARENT POSTINGS'}</span>
          <span class="nkpi-number">${t.directParentCount}</span>
        </div></div>
        <div class="nkpi-footer"><span class="nkpi-info-icon">i</span><span class="nkpi-delta neutral">${isAr ? 'تم منع تكرار الجمع' : 'Double-count prevented'}</span></div>
      </div>
    </div>
  `;

  let lastSec = '';
  const groupRowsHtml = norm.groups.map(g => {
    let secRow = '';
    if (g.secAr !== lastSec) {
      lastSec = g.secAr;
      secRow = `<tr class="section-row"><td colspan="7">${escHtml(`${g.mainAr} — ${g.secAr}`)}</td></tr>`;
    }
    const subRows = g.items.map(acc => `
      <tr>
        <td class="muted-note" style="font-size:0.78rem;">${escHtml(acc.origGroup)}</td>
        <td>${escHtml(acc.name)}</td>
        <td class="num">${fmtAmount(acc.ob)}</td>
        <td class="num">${fmtAmount(acc.dr)}</td>
        <td class="num">${fmtAmount(acc.cr)}</td>
        <td class="num">${fmtAmount(acc.cb)}</td>
      </tr>
    `).join('');

    return `${secRow}
      <tr class="note-master-row" data-zoho-group-toggle="${escAttr(g.code)}" style="cursor:pointer;">
        <td class="note-chevron-cell"><span class="note-chevron">▸</span></td>
        <td class="num code"><strong>${escHtml(g.code)}</strong></td>
        <td><strong>${escHtml(isAr ? g.ar : g.en)}</strong> <span class="note-count-pill">${g.count}</span></td>
        <td class="num">${fmtAmount(g.ob)}</td>
        <td class="num">${fmtAmount(g.dr)}</td>
        <td class="num">${fmtAmount(g.cr)}</td>
        <td class="num"><strong>${fmtAmount(g.cb)}</strong></td>
      </tr>
      <tr class="note-detail-row" data-zoho-group-detail="${escAttr(g.code)}" hidden>
        <td colspan="7">
          ${g.items.length ? `
            <table class="stmt-table">
              <thead><tr>
                <th>${isAr ? 'المسار الأصلي' : 'Original Path'}</th>
                <th>${isAr ? 'اسم الحساب' : 'Account Name'}</th>
                <th class="num">${isAr ? 'أول المدة' : 'Opening'}</th>
                <th class="num">${isAr ? 'مدين' : 'Debit'}</th>
                <th class="num">${isAr ? 'دائن' : 'Credit'}</th>
                <th class="num">${isAr ? 'آخر المدة' : 'Closing'}</th>
              </tr></thead>
              <tbody>${subRows}</tbody>
            </table>
          ` : `<p class="muted-note">${isAr ? 'لا توجد حسابات فرعية تحت هذا البند.' : 'No accounts in this bucket.'}</p>`}
        </td>
      </tr>
    `;
  }).join('');

  return `${head}
    ${kpis}
    <div class="card">
      <div class="panel-head" style="margin-bottom:10px;">
        <span class="panel-title">${isAr ? 'ميزان المراجعة المجمّع (اضغط على أي بند لعرض حساباته الفرعية)' : 'GROUPED TRIAL BALANCE (CLICK ANY ROW TO EXPAND)'}</span>
        <span class="muted-note">${escHtml(norm.fileName)}</span>
      </div>
      <table class="stmt-table">
        <thead><tr>
          <th class="note-chevron-cell"></th>
          <th>${isAr ? 'الكود' : 'Code'}</th>
          <th>${isAr ? 'البند المجمّع الموحّد' : 'Unified Group'}</th>
          <th class="num">${isAr ? 'أول المدة' : 'Opening'}</th>
          <th class="num">${isAr ? 'مدين' : 'Debit'}</th>
          <th class="num">${isAr ? 'دائن' : 'Credit'}</th>
          <th class="num">${isAr ? 'آخر المدة' : 'Closing'}</th>
        </tr></thead>
        <tbody>
          ${groupRowsHtml}
          <tr class="grand-row">
            <td></td>
            <td>${isAr ? 'المجموع' : 'Total'}</td>
            <td>${isAr ? `إجمالي ${t.accountCount} حساب` : `Total ${t.accountCount} accounts`}</td>
            <td class="num">${fmtAmount(t.ob)}</td>
            <td class="num">${fmtAmount(t.dr)}</td>
            <td class="num">${fmtAmount(t.cr)}</td>
            <td class="num">${fmtAmount(t.cb)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  `;
}

// ============================================================================
// COLLAPSIBLE NOTES
// ============================================================================

let __notesAllOpen = false;

function noteDetailCount(note) {
  if (note.schedule) return note.schedule.rows?.length || 0;
  if (note.breakdown) return note.breakdown.length;
  return note.items?.length || 0;
}

function renderNotes(s) {
  const notes = (typeof window !== 'undefined' && window.__mizanNotes)
    ? window.__mizanNotes : [];
  if (!notes.length) return '';
  const unit = lang === 'ar' ? 'حساب' : 'account' + (lang === 'ar' ? '' : 's');
  const rows = notes.map((note, idx) => {
    const title = lang === 'ar' ? note.ar : note.en;
    const count = noteDetailCount(note);
    const open = __notesAllOpen;
    let inner = '';
    if (note.schedule) {
      const sched = note.schedule;
      const th = (ar, en) => `<th class="num">${lang === 'ar' ? ar : en}</th>`;
      inner = `
        <table class="stmt-table">
          <thead><tr><th>${lang === 'ar' ? 'فئة الأصول' : 'Asset class'}</th>
            ${th('تكلفة أول المدة', 'Opening cost')}${th('إضافات', 'Additions')}${th('مبيعات/استبعاد', 'Disposals')}
            ${th('التكلفة نهاية المدة', 'Closing cost')}${th('مجمع الإهلاك أول المدة', 'Opening depr.')}
            ${th('إهلاك الفترة', 'Period depr.')}${th('إهلاك الاستبعاد', 'Depr. disposals')}
            ${th('مجمع الإهلاك نهاية المدة', 'Closing depr.')}${th('صافي القيمة الدفترية', 'Net book value')}
          </tr></thead>
          <tbody>
            ${sched.rows.map(r => `<tr>
              <td>${escHtml(lang === 'ar' ? r.cls.ar : r.cls.en)}</td>
              <td class="num">${fmtAmount(r.openingCost)}</td><td class="num">${fmtAmount(r.additions)}</td>
              <td class="num">${fmtAmount(r.disposals)}</td><td class="num">${fmtAmount(r.closingCost)}</td>
              <td class="num">${fmtAmount(r.openingDep)}</td><td class="num">${fmtAmount(r.periodDepreciation)}</td>
              <td class="num">${fmtAmount(r.depDisposals)}</td><td class="num">${fmtAmount(r.closingDep)}</td>
              <td class="num">${fmtAmount(r.netBookValue)}</td>
            </tr>`).join('')}
            <tr class="grand-row">
              <td>${escHtml(lang === 'ar' ? sched.total.cls.ar : sched.total.cls.en)}</td>
              <td class="num">${fmtAmount(sched.total.openingCost)}</td><td class="num">${fmtAmount(sched.total.additions)}</td>
              <td class="num">${fmtAmount(sched.total.disposals)}</td><td class="num">${fmtAmount(sched.total.closingCost)}</td>
              <td class="num">${fmtAmount(sched.total.openingDep)}</td><td class="num">${fmtAmount(sched.total.periodDepreciation)}</td>
              <td class="num">${fmtAmount(sched.total.depDisposals)}</td><td class="num">${fmtAmount(sched.total.closingDep)}</td>
              <td class="num">${fmtAmount(sched.total.netBookValue)}</td>
            </tr>
          </tbody>
        </table>`;
    } else if (note.breakdown) {
      inner = `<table class="stmt-table"><tbody>
        ${note.breakdown.map(b => `<tr>
          <td>${escHtml(lang === 'ar' ? b.ar : b.en)}</td>
          <td class="num">${fmtAmount(b.cur)}</td><td class="num">${fmtAmount(b.prev)}</td>
        </tr>`).join('')}
        <tr class="total-row"><td>${lang === 'ar' ? 'الإجمالي' : 'Total'}</td>
          <td class="num">${fmtAmount(note.current)}</td><td class="num">${fmtAmount(note.previous)}</td></tr>
      </tbody></table>`;
    } else if (note.items && note.items.length) {
      inner = `<table class="stmt-table"><thead><tr>
        <th>${t('stmt.account')}</th><th>${t('stmt.line')}</th>
        <th class="num">${t('stmt.current')}</th><th class="num">${t('stmt.previous')}</th>
      </tr></thead><tbody>
        ${note.items.map(i => `<tr><td class="num code">${escHtml(i.code)}</td>
          <td>${escHtml(i.name)}</td>
          <td class="num">${fmtAmount(i.balance)}</td><td class="num">${fmtAmount(i.prev)}</td></tr>`).join('')}
        <tr class="total-row"><td colspan="2">${lang === 'ar' ? 'الإجمالي' : 'Total'}</td>
          <td class="num">${fmtAmount(note.current)}</td><td class="num">${fmtAmount(note.previous)}</td></tr>
      </tbody></table>`;
    } else {
      inner = `<p class="muted-note">${lang === 'ar' ? 'لا توجد أرصدة تحت هذا البند في الفترة الحالية.' : 'No balances under this line in the current period.'}</p>`;
    }
    return `
      <tr class="note-master-row${open ? ' open' : ''}" data-note-toggle="${idx}" aria-expanded="${open}">
        <td class="note-chevron-cell"><span class="note-chevron">▸</span></td>
        <td class="note-title-cell">
          <span class="note-title-text">${escHtml(title)}</span>
          ${count ? `<span class="note-count-pill">${count} ${unit}</span>` : ''}
        </td>
        <td class="num">${fmtAmount(note.current)}</td>
        <td class="num">${fmtAmount(note.previous)}</td>
      </tr>
      <tr class="note-detail-row"${open ? '' : ' hidden'} data-note-detail="${idx}">
        <td colspan="4">${inner}</td>
      </tr>`;
  }).join('');
  const expandLabel = __notesAllOpen
    ? (lang === 'ar' ? 'طي الكل' : 'Collapse All')
    : (lang === 'ar' ? 'فتح الكل' : 'Expand All');
  return `
    <div class="card notes-card">
      <div class="notes-card-head">
        <h3>${lang === 'ar' ? 'ملخص الملاحظات' : 'Notes Summary'}</h3>
        <button type="button" class="ctrl-pill" id="btn-notes-toggle-all">${expandLabel}</button>
      </div>
      <table class="stmt-table notes-master-table">
        <thead><tr>
          <th class="note-chevron-cell"></th>
          <th>${t('stmt.line')}</th>
          <th class="num">${t('stmt.current')}</th>
          <th class="num">${t('stmt.previous')}</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}