// Post-upload Calm Luxury Dashboard with Full Two-Budget Comparison Dashboard Mode.

let __pixelChartMode = 'ratios';
let __donutSideMode = 'assets'; // assets | liabilities
let __chartTypeMode = 'donut'; // bar | hbar | wave | donut | matrix
let __ditherDonutTab = 'assets'; // assets | liabilities | expenses
let __ditherDonutChart = null;
let __dashSearchQuery = '';
let __auditDrawerOpen = false;
let __wsDropdownOpen = false;
let __ddUnlockTarget = null;
let __ddPinError = false;

const SVG_ICONS = {
  overview: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  statements: '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>',
  ratios: '<svg viewBox="0 0 24 24"><line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg>',
  charts: '<svg viewBox="0 0 24 24"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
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

  if (!state.tb && state.activeWorkspace) {
    app.innerHTML = `
      <div class="dash-shell">
        ${sidebarHtml}
        <div class="dash-main">
          ${topbarHtml}
          <div class="dash-content">
            <div class="empty-ws-card" id="ws-empty-drop">
              <h3>${lang === 'ar' ? `مساحة عمل: ${escHtml(companyDisplay)}` : `Workspace: ${escHtml(companyDisplay)}`}</h3>
              <p>${lang === 'ar'
                ? 'ارفع أول ملف ميزان مراجعة (.xlsx) لهذه الشركة — سيتم حفظه تلقائياً في IndexedDB على جهازك.'
                : 'Upload the first Trial Balance (.xlsx) for this company — automatically persisted in IndexedDB.'}</p>
              <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap;">
                <button type="button" class="ctrl-pill dark" id="btn-ws-upload">${lang === 'ar' ? 'رفع ملف ميزان المراجعة (.xlsx)' : 'Upload Trial Balance (.xlsx)'}</button>
                <button type="button" class="ctrl-pill" id="btn-ws-sample">${t('home.sample')}</button>
              </div>
              <input type="file" id="ws-file-input" accept=".xlsx" hidden>
              <div id="ws-status-slot"></div>
            </div>
          </div>
        </div>
      </div>
    `;
    wireDashboardShell(app, state);
    return;
  }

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

  let mainBody = '';
  if (tab === 'overview') {
    mainBody = renderOverviewDashboard(state, companyDisplay, periodDisplay, noticeItems, comparisonSelectorBar);
  } else if (tab === 'statements') {
    mainBody = comparisonSelectorBar + renderStatementsView(state, state.substmt);
  } else if (tab === 'ratios') {
    mainBody = comparisonSelectorBar + renderRatiosView(state);
  } else if (tab === 'charts') {
    mainBody = comparisonSelectorBar + renderBespokeChartsView(state, companyDisplay, periodDisplay);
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
// SIDEBAR WITH SEPARATE SINGLE BUDGETS & COMPARISON DASHBOARD MODE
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
          <div class="sb-company-box" id="sb-switch-ws" role="button" tabindex="0" title="${lang === 'ar' ? 'تبديل الشركة أو مساحة العمل' : 'Switch Company Workspace'}">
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
          <input type="file" id="sb-period-input" accept=".xlsx" hidden>
        </div>

        <div class="sb-short-divider"></div>

        <div class="sb-section">
          <div class="sb-section-label">${compareTitle}</div>
          <button type="button" class="sb-nav-btn${state.comparisonMode && !state.savedComparison ? ' active' : ''}" id="btn-compare" data-testid="btn-compare">
            ${SVG_ICONS.compare}
            <span>${lang === 'ar' ? 'مقارنة الملفات' : 'Compare Files'}</span>
          </button>
          ${comparisonItems}
          <input type="file" id="compare-input" accept=".xlsx" hidden>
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
// CALM & SPACIOUS OVERVIEW DASHBOARD (2-Column Chart Grid — Zero Overflow)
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

  // Flagship visuals row — 12-column grid: CellColumnTrend (7fr) on the right,
  // dark obsidian DitherDonutChart (5fr) on the left, collapsing to 1 column.
  const chartsRow = `
    <div class="overview-flagship-grid">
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
// UNIFIED STRUCTURE DONUT PANEL (Clean Toggle: Assets | Liabilities & Equity)
// — interactive slices, dithered silver/charcoal + warm accents
// ============================================================================

// Slice palette: alternating silver/charcoal gradients with cobalt & terracotta accents.
const STRUCT_SLICES = [
  { id: 'charcoal', from: '#1E293B', to: '#475569' },
  { id: 'cobalt', from: '#1E3A8A', to: '#2B4FA8' },
  { id: 'silver', from: '#94A3B8', to: '#CBD5E1' },
  { id: 'terra', from: '#D95D39', to: '#E57A55' },
  { id: 'slate', from: '#64748B', to: '#8B95A5' },
  { id: 'silverDeep', from: '#475569', to: '#64748B' },
];

const DITHER_PATTERN_IDS = ['mizan-stipple-a', 'mizan-stipple-b', 'mizan-stipple-c'];

function chartDefsSvg() {
  const stipple = (pid, cls) => {
    const dots = [];
    for (let y = 0; y < 6; y++) {
      for (let x = 0; x < 6; x++) {
        const on = (x + y * 2) % 3 === 0;
        if (on) dots.push(`<circle cx="${x * 2 + 1}" cy="${y * 2 + 1}" r="0.42"/>`);
      }
    }
    return `<pattern id="${pid}" class="${cls}" width="12" height="12" patternUnits="userSpaceOnUse">${dots.join('')}</pattern>`;
  };
  const grad = (gid, from, to) =>
    `<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${from}"/><stop offset="100%" stop-color="${to}"/></linearGradient>`;
  const grads = STRUCT_SLICES.map((s, i) => grad('mizan-grad-' + s.id, s.from, s.to)).join('');
  return `
    <svg class="mizan-chart-defs" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        ${stipple('mizan-stipple-a', 'stipple-dark')}
        ${stipple('mizan-stipple-b', 'stipple-light')}
        ${stipple('mizan-stipple-c', 'stipple-mid')}
        ${grads}
        <linearGradient id="mizan-grad-charcoalbar" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1E293B"/><stop offset="100%" stop-color="#475569"/></linearGradient>
        <linearGradient id="mizan-grad-silverbar" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#94A3B8"/><stop offset="100%" stop-color="#CBD5E1"/></linearGradient>
        <linearGradient id="mizan-grad-cobaltwave" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#1E3A8A"/><stop offset="100%" stop-color="#2B4FA8"/></linearGradient>
        <linearGradient id="mizan-grad-terrawave" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#D95D39"/><stop offset="100%" stop-color="#E57A55"/></linearGradient>
      </defs>
    </svg>
  `;
}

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

function renderUnifiedStructureDonutPanel(state) {
  const data = structureDonutData(state, __donutSideMode);
  const positive = data.items.filter(i => i.val > 0);
  const total = positive.reduce((a, i) => a + i.val, 0) || 1;

  const R = 74;
  const CIRC = 2 * Math.PI * R;
  let offset = 0;
  const segments = positive.map((it, idx) => {
    const frac = it.val / total;
    const dash = frac * CIRC;
    const slice = STRUCT_SLICES[idx % STRUCT_SLICES.length];
    const pattern = DITHER_PATTERN_IDS[idx % DITHER_PATTERN_IDS.length];
    const pct = (frac * 100).toFixed(1);
    const seg = `<circle class="donut-slice" cx="100" cy="100" r="${R}" fill="none"
      stroke="url(#mizan-grad-${slice.id})" stroke-width="24"
      stroke-dasharray="${dash.toFixed(2)} ${(CIRC - dash).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"
      data-donut-idx="${idx}" data-donut-name="${escAttr(it.label)}" data-donut-val="${escAttr(fmtAmount(it.val))}" data-donut-pct="${escAttr(pct)}" />`;
    const grain = `<circle class="donut-slice-grain" cx="100" cy="100" r="${R}" fill="none"
      stroke="url(#${pattern})" stroke-width="24" stroke-dasharray="${dash.toFixed(2)} ${(CIRC - dash).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"
      data-donut-grain-idx="${idx}" pointer-events="none" />`;
    offset += dash;
    return seg + grain;
  }).join('');

  const legend = positive.map((it, idx) => {
    const pct = ((it.val / total) * 100).toFixed(1) + '%';
    const slice = STRUCT_SLICES[idx % STRUCT_SLICES.length];
    return `
      <div class="donut-legend-row">
        <div class="donut-legend-left">
          <span class="donut-swatch" style="background:linear-gradient(135deg, ${slice.from}, ${slice.to});"></span>
          <span class="donut-legend-name">${escHtml(it.label)}</span>
        </div>
        <span class="donut-legend-val">${pct}</span>
      </div>
    `;
  }).join('');

  return `
    ${chartDefsSvg()}
    <div class="panel-card">
      <div class="panel-head">
        <span class="panel-title">${escHtml(data.title)}</span>
        <div class="seg-toggle">
          <button type="button" class="${__donutSideMode === 'assets' ? 'active' : ''}" data-donut-side="assets">
            ${lang === 'ar' ? 'الأصول' : 'Assets'}
          </button>
          <button type="button" class="${__donutSideMode === 'liabilities' ? 'active' : ''}" data-donut-side="liabilities">
            ${lang === 'ar' ? 'الالتزامات والملكية' : 'Liab & Eq'}
          </button>
        </div>
      </div>
      <div class="donut-layout">
        <div class="donut-svg-wrap" id="donut-stage">
          <div class="donut-tooltip" id="donut-tooltip" hidden>
            <div class="donut-tt-title" id="donut-tt-title"></div>
            <div class="donut-tt-rows">
              <span class="donut-tt-amount" id="donut-tt-amount"></span>
              <span class="donut-tt-pct" id="donut-tt-pct"></span>
            </div>
          </div>
          <svg viewBox="0 0 200 200" width="200" height="200" style="transform:rotate(-90deg);">
            <circle cx="100" cy="100" r="${R}" fill="none" stroke="#eff0f4" stroke-width="24" />
            ${segments}
          </svg>
          <div class="donut-center-label" id="donut-center-label">
            <span id="donut-center-name">${escHtml(data.center)}</span>
            <strong id="donut-center-val">${formatCompactAxis(data.total)}</strong>
          </div>
        </div>
        <div class="donut-legend-list">
          ${legend}
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// DITHER DONUT (HTML5 Canvas) — dithered rounded-wedge renderer with spring
// morphing, living pixel matrix, and synchronized breakdown list.
// ============================================================================

// High-contrast silver/white palette for the dark obsidian card so the
// dithered pixel wedges read with crisp brilliance, sky-cobalt as the accent.
const DITHER_DONUT_COLORS = ['#FFFFFF', '#E2E8F0', '#CBD5E1', '#94A3B8', '#64748B', '#38BDF8'];

function ditherDonutData(state, which) {
  if (which === 'expenses') {
    const inc = state.statements.income;
    const items = [
      { label: lang === 'ar' ? 'تكلفة النشاط والمشتريات' : 'Cost of activity and purchases', val: inc.purchases },
      { label: lang === 'ar' ? 'مصاريف التشغيل' : 'Operating expenses', val: inc.opExpenses },
      { label: lang === 'ar' ? 'مصاريف إدارية وعمومية' : 'Administrative and general expenses', val: inc.adminExpenses },
      { label: lang === 'ar' ? 'مصاريف دعاية وإعلان' : 'Advertising and publicity expenses', val: inc.advertising },
      { label: lang === 'ar' ? 'مصاريف تمويل' : 'Financing expenses', val: inc.financing },
    ];
    return {
      title: lang === 'ar' ? 'توزيع المصروفات' : 'EXPENSE BREAKDOWN',
      center: lang === 'ar' ? 'إجمالي المصروفات' : 'Total Expenses',
      total: items.reduce((a, i) => a + i.val, 0),
      items,
    };
  }
  const data = structureDonutData(state, which === 'liabilities' ? 'liabilities' : 'assets');
  const positives = data.items.filter(i => i.val > 0.01);
  const total = positives.reduce((a, i) => a + i.val, 0);
  return { ...data, items: positives, total };
}

// Logical geometry (200x200 space, centered at 100,100).
const DITHER_DONUT_GEO = { rIn: 55, rOut: 86, cr: 6, gap: 0.07, cell: 4.6 };

function ditherHash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function drawRoundedWedge(ctx, cx, cy, rIn, rOut, aStart, aEnd, cr) {
  const span = aEnd - aStart;
  // Clamp the corner radius so narrow wedges and thin rings stay valid.
  const maxCr = Math.min(cr, (rOut - rIn) / 2, (span / 2) * Math.min(rIn, rOut));
  const dOut = maxCr / rOut;
  const dIn = maxCr / rIn;
  const pt = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const rMid = (rIn + rOut) / 2;
  const [cEx, cEy] = pt(rMid, aEnd);
  const [cSx, cSy] = pt(rMid, aStart);
  ctx.beginPath();
  ctx.arc(cx, cy, rOut, aStart + dOut, aEnd - dOut, false);
  ctx.quadraticCurveTo(cEx, cEy, ...pt(rIn, aEnd - dIn));
  ctx.arc(cx, cy, rIn, aEnd - dIn, aStart + dIn, true);
  ctx.quadraticCurveTo(cSx, cSy, ...pt(rIn, aStart + dIn));
  ctx.closePath();
}

function ditherDonutSlices(items) {
  const total = items.reduce((a, i) => a + i.val, 0) || 1;
  const g = DITHER_DONUT_GEO;
  let a = -Math.PI / 2; // start at 12 o'clock, clockwise
  return items.map((it, idx) => {
    const frac = it.val / total;
    const span = Math.max(0.01, frac * Math.PI * 2 - g.gap);
    const aStart = a + g.gap / 2;
    const aEnd = aStart + span;
    a += frac * Math.PI * 2;
    return {
      ...it, idx, frac,
      pct: (frac * 100).toFixed(1),
      color: DITHER_DONUT_COLORS[idx % DITHER_DONUT_COLORS.length],
      aStart, aEnd, mid: (aStart + aEnd) / 2,
    };
  });
}

function mountDitherDonutCanvas(canvas, options) {
  const GEO = DITHER_DONUT_GEO;
  const LOGICAL = 200;
  const CENTER = LOGICAL / 2;
  const SCALE = Math.min(window.devicePixelRatio || 1, 2);
  const reduceMotion = window.matchMedia
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ctx = canvas.getContext('2d');
  // Integer device scale so the backing store exactly matches the transform
  // (fractional devicePixelRatio would offset/clip the logical 200x200 space).
  const dpr = Math.max(1, Math.ceil(SCALE));
  canvas.width = LOGICAL * dpr;
  canvas.height = LOGICAL * dpr;

  let slices = ditherDonutSlices(options.items);
  // Per-wedge amplitude arrays aligned to the *previous* dataset's slice
  // count, so growing/shrinking datasets still morph smoothly.
  let fromAmps = slices.map(() => 1);
  let toAmps = slices.map(() => 1);
  let curAmps = slices.map(() => 1);
  let morphStart = null; // epoch in ms, same clock as frame()
  let hoveredIdx = -1;
  let hoverStart = null; // epoch in ms, same clock as frame()
  let disposed = false;

  const MORPH_MS = 500;
  const HOVER_MS = 160;
  const easeOutExpo = t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

  function smoothstep(edge0, edge1, x) {
    const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function setItems(newItems) {
    const next = ditherDonutSlices(newItems);
    fromAmps = slices.map((s, i) => curAmps[i] ?? 0);
    while (fromAmps.length < next.length) fromAmps.push(0);
    toAmps = next.map(() => 1);
    slices = next;
    curAmps = fromAmps.slice();
    morphStart = performance.now();
    hoveredIdx = -1;
    hoverStart = null;
    if (options.onHover) options.onHover(null);
  }

  function setHover(idx) {
    if (hoveredIdx === idx) return;
    hoveredIdx = idx;
    hoverStart = performance.now();
    if (options.onHover) options.onHover(idx >= 0 && idx < slices.length ? slices[idx] : null);
  }

  function hitTest(clientX, clientY) {
    // Convert to logical coordinates, then polar angle & radius hit-testing.
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left) / rect.width * LOGICAL;
    const y = (clientY - rect.top) / rect.height * LOGICAL;
    const dx = x - CENTER, dy = y - CENTER;
    const dist = Math.hypot(dx, dy);
    if (dist < GEO.rIn - 6 || dist > GEO.rOut + 10) return -1;
    const ang = Math.atan2(dy, dx);
    let best = -1;
    let bestDist = Infinity;
    for (const s of slices) {
      let da = ang - s.mid;
      while (da > Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      if (Math.abs(da) <= (s.aEnd - s.aStart) / 2 + 0.03 && Math.abs(da) < bestDist) {
        best = s.idx;
        bestDist = Math.abs(da);
      }
    }
    return best;
  }

  function drawWedge(s, amp, alpha, glow, t) {
    const hoverGrow = (hoveredIdx === s.idx && hoverStart !== null)
      ? easeOutExpo(Math.min(1, Math.max(0, (t - hoverStart) / HOVER_MS))) : 0;
    const offset = hoverGrow * 6;
    const cx = CENTER + Math.cos(s.mid) * offset;
    const cy = CENTER + Math.sin(s.mid) * offset;

    ctx.save();
    drawRoundedWedge(ctx, cx, cy, GEO.rIn, GEO.rOut, s.aStart, s.aEnd, GEO.cr);
    ctx.clip();

    if (glow) {
      // One soft colored halo stroke (shadowBlur = 6) instead of a shadow on
      // every pixel fill, which would cost too much per frame.
      ctx.save();
      ctx.beginPath();
      drawRoundedWedge(ctx, cx, cy, GEO.rIn, GEO.rOut, s.aStart, s.aEnd, GEO.cr);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 1.5;
      ctx.shadowBlur = 6;
      ctx.shadowColor = s.color;
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = s.color;
    const amplitude = Math.max(0, Math.min(1, amp));
    const tAnim = reduceMotion ? 0 : t / 1000;
    const cell = GEO.cell;
    const sweep = GEO.rOut + 10;
    const halfSpan = (s.aEnd - s.aStart) / 2;
    for (let y = CENTER - sweep; y < CENTER + sweep; y += cell) {
      for (let x = CENTER - sweep; x < CENTER + sweep; x += cell) {
        const jitter = ditherHash(x, y) * cell - cell / 2;
        const px = x + jitter, py = y + jitter;
        const dx = px - cx, dy = py - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < GEO.rIn - 1 || dist > GEO.rOut + 1) continue;
        const a = Math.atan2(dy, dx);
        let da = a - s.mid;
        while (da > Math.PI) da -= 2 * Math.PI;
        while (da < -Math.PI) da += 2 * Math.PI;
        if (Math.abs(da) > halfSpan + 0.02) continue;
        const radial = smoothstep(GEO.rIn, GEO.rOut, dist);
        // Under prefers-reduced-motion the living wave is frozen at a mid-amplitude
        // value so the dithered texture stays full and static instead of collapsing.
        const wave = reduceMotion ? 0.9
          : Math.sin(dist * 0.1 - tAnim) + Math.sin(a * 3 + tAnim * 1.5) + Math.sin(dx * 0.05 + dy * 0.05 + tAnim * 2);
        const fullness = amplitude * radial + radial * (reduceMotion ? 0.4 : (0.12 + wave * 0.13));
        if (fullness <= ditherHash(x + 7.3, y + 3.1)) continue;
        ctx.globalAlpha = alpha * Math.min(1, 0.55 + radial * 0.45);
        const size = cell * 0.82;
        ctx.fillRect(px - size / 2, py - size / 2, size, size);
      }
    }
    ctx.restore();
  }

  function frame(now) {
    if (disposed) return;
    const t = now;
    if (morphStart !== null) {
      const p = Math.min(1, (now - morphStart) / MORPH_MS);
      const e = easeOutExpo(p);
      curAmps = fromAmps.map((v, i) => v + ((toAmps[i] ?? 1) - v) * e);
      if (p >= 1) morphStart = null;
    } else {
      curAmps = toAmps.slice();
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, LOGICAL, LOGICAL);

    slices.forEach(s => {
      let alpha = 1;
      let glow = false;
      if (hoveredIdx >= 0) {
        if (s.idx === hoveredIdx) { alpha = 1.0; glow = true; }
        else alpha = 0.25;
      }
      drawWedge(s, curAmps[s.idx] ?? 0, alpha, glow, t);
    });

    requestAnimationFrame(frame);
  }

  canvas.addEventListener('mousemove', e => {
    setHover(hitTest(e.clientX, e.clientY));
  });
  canvas.addEventListener('mouseleave', () => setHover(-1));

  requestAnimationFrame(frame);

  return {
    setItems,
    setHover,
    hitTest,
    dispose() { disposed = true; },
  };
}

function renderDitherDonutPanel(state) {
  const data = ditherDonutData(state, __ditherDonutTab);
  const total = data.items.reduce((a, i) => a + i.val, 0) || 1;
  const tabs = [
    ['assets', lang === 'ar' ? 'هيكل الأصول' : 'Asset Structure'],
    ['liabilities', lang === 'ar' ? 'الالتزامات والملكية' : 'Liab. & Equity'],
    ['expenses', lang === 'ar' ? 'توزيع المصروفات' : 'Expenses'],
  ];
  const rows = data.items.map((it, idx) => {
    const color = DITHER_DONUT_COLORS[idx % DITHER_DONUT_COLORS.length];
    const pct = ((it.val / total) * 100).toFixed(1);
    return `
      <div class="dither-row" data-dither-idx="${idx}">
        <span class="dither-dot" style="background:${color};"></span>
        <span class="dither-name">${escHtml(it.label)}</span>
        <span class="dither-amount">${fmtAmount(it.val)}</span>
        <span class="dither-pct">${pct}%</span>
      </div>
    `;
  }).join('');
  return `
    <div class="panel-card dither-dark-card">
      <div class="panel-head">
        <span class="panel-title dither-title" id="dither-panel-title">${escHtml(data.title)}</span>
        <div class="dither-pill-toggle" id="dither-tab-toggle">
          ${tabs.map(([id, lbl]) =>
            `<button type="button" class="${__ditherDonutTab === id ? 'active' : ''}" data-dither-tab="${id}">${escHtml(lbl)}</button>`).join('')}
        </div>
      </div>
      <div class="dither-donut-layout">
        <div class="dither-canvas-wrap">
          <canvas id="dither-donut-canvas" width="200" height="200" aria-label="${escAttr(data.title)}"></canvas>
          <div class="dither-center-badge" id="dither-center-badge">
            <span id="dither-center-name">${escHtml(data.center)}</span>
            <strong id="dither-center-val">${fmtAmount(data.total)}</strong>
            <em id="dither-center-pct" hidden></em>
          </div>
        </div>
        <div class="dither-legend-list" id="dither-legend-list">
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
  const centerPct = document.getElementById('dither-center-pct');
  const panelTitle = document.getElementById('dither-panel-title');
  const legendList = document.getElementById('dither-legend-list');
  const tabToggle = document.getElementById('dither-tab-toggle');

  const currentData = () => ditherDonutData(state, __ditherDonutTab);
  const showSlice = (slice) => {
    const data = currentData();
    const badge = document.getElementById('dither-center-badge');
    if (!slice) {
      centerName.textContent = data.center;
      centerVal.textContent = fmtAmount(data.total);
      centerPct.hidden = true;
      if (badge) badge.classList.remove('active');
    } else {
      centerName.textContent = slice.label;
      centerVal.textContent = fmtAmount(slice.val);
      centerPct.textContent = slice.pct + '%';
      centerPct.hidden = false;
      if (badge) badge.classList.add('active');
    }
  };

  if (__ditherDonutChart) __ditherDonutChart.dispose();
  __ditherDonutChart = mountDitherDonutCanvas(canvas, {
    items: currentData().items,
    onHover: showSlice,
  });

  const bindRows = () => {
    legendList.querySelectorAll('.dither-row').forEach(row => {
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

  // Tab switching morphs the live canvas to the new dataset instead of a
  // full re-render, so the 500ms exponential spring stays visible.
  tabToggle.querySelectorAll('[data-dither-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      __ditherDonutTab = btn.dataset.ditherTab;
      const data = currentData();
      const total = data.items.reduce((a, i) => a + i.val, 0) || 1;
      tabToggle.querySelectorAll('[data-dither-tab]').forEach(b =>
        b.classList.toggle('active', b === btn));
      panelTitle.textContent = data.title;
      __ditherDonutChart.setItems(data.items);
      showSlice(null);
      legendList.innerHTML = data.items.map((it, idx) => {
        const color = DITHER_DONUT_COLORS[idx % DITHER_DONUT_COLORS.length];
        const pct = ((it.val / total) * 100).toFixed(1);
        return `
          <div class="dither-row" data-dither-idx="${idx}">
            <span class="dither-dot" style="background:${color};"></span>
            <span class="dither-name">${escHtml(it.label)}</span>
            <span class="dither-amount">${fmtAmount(it.val)}</span>
            <span class="dither-pct">${pct}%</span>
          </div>
        `;
      }).join('');
      bindRows();
    });
  });
}



// ============================================================================
// CELL COLUMN TREND (cct-root) — 12 stacked rounded-cell column chart on a
// warm-paper card with vertical hover hairline, floating tooltip, bottom
// black pin, and 4 KPI tabs with sliding indicator + wave flip animation.
// ============================================================================

let __cctTab = 'assets';

function cctSeries(state, which) {
  const k = state.summary.keyFigures;
  const p = state.statements.position;
  const inc = state.statements.income;
  const map = {
    assets: {
      title: lang === 'ar' ? 'اتجاه إجمالي الأصول' : 'TOTAL ASSETS TREND',
      tabs: lang === 'ar' ? 'إجمالي الأصول' : 'Total Assets',
      cur: k.totalAssets, prev: p.totalAssetsPrev,
    },
    liabilities: {
      title: lang === 'ar' ? 'اتجاه إجمالي الالتزامات' : 'TOTAL LIABILITIES TREND',
      tabs: lang === 'ar' ? 'إجمالي الالتزامات' : 'Total Liabilities',
      cur: k.totalLiabilities, prev: p.totalLiabilitiesPrev,
    },
    revenue: {
      title: lang === 'ar' ? 'اتجاه إجمالي الإيرادات' : 'TOTAL REVENUE TREND',
      tabs: lang === 'ar' ? 'إجمالي الإيرادات' : 'Total Revenue',
      cur: k.revenue, prev: inc.revenuePrev,
    },
    profit: {
      title: lang === 'ar' ? 'اتجاه صافي الربح' : 'NET PROFIT TREND',
      tabs: lang === 'ar' ? 'صافي الربح' : 'Net Profit',
      cur: k.netProfit, prev: inc.prevNetProfit,
    },
  };
  return map[which] || map.assets;
}

function renderCellColumnTrend(state) {
  const series = cctSeries(state, __cctTab);
  const ROWS = 12;

  // Build a plausible 12-period trend ending at the current figure, seeded
  // from the previous period when available so growth reads naturally.
  const cur = Math.max(0, series.cur);
  const prev = Number.isFinite(series.prev) && series.prev > 0 ? series.prev : cur * 0.86;
  const step = (cur - prev) / (ROWS - 1);
  const cells = [];
  for (let r = 0; r < ROWS; r++) {
    const v = Math.max(0, prev + step * r);
    cells.push({ v, frac: cur > 0 ? v / cur : 0 });
  }

  const tabs = [
    ['assets', lang === 'ar' ? 'إجمالي الأصول' : 'Total Assets'],
    ['liabilities', lang === 'ar' ? 'إجمالي الالتزامات' : 'Total Liabilities'],
    ['revenue', lang === 'ar' ? 'إجمالي الإيرادات' : 'Total Revenue'],
    ['profit', lang === 'ar' ? 'صافي الربح' : 'Net Profit'],
  ];

  const cellHtml = cells.map((c, r) => {
    const pct = Math.max(6, Math.round(c.frac * 100));
    const cls = r === ROWS - 1 ? 'cct-cell cap' : 'cct-cell active';
    return `<span class="${cls}" style="height:${pct}%; transition-delay:${(r * 0.018).toFixed(3)}s" data-cct-row="${r}"></span>`;
  }).join('');

  return `
    <div class="cct-root" id="cct-root">
      <div class="cct-head">
        <span class="cct-title" id="cct-title">${escHtml(series.title)}</span>
        <span class="cct-total" id="cct-total">${fmtAmount(series.cur)}</span>
      </div>
      <div class="cct-plot" id="cct-plot">
        <div class="cct-hairline" id="cct-hairline" hidden></div>
        <div class="cct-tooltip" id="cct-tooltip" hidden>
          <span class="cct-tt-label" id="cct-tt-label"></span>
          <strong class="cct-tt-val" id="cct-tt-val"></strong>
        </div>
        <div class="cct-cells" id="cct-cells">${cellHtml}</div>
        <div class="cct-pin">${lang === 'ar' ? 'الفترة الحالية' : 'CURRENT'}</div>
      </div>
      <div class="cct-tabs" id="cct-tabs">
        <span class="cct-tab-indicator" id="cct-tab-indicator"></span>
        ${tabs.map(([id, lbl]) =>
          `<button type="button" class="${__cctTab === id ? 'active' : ''}" data-cct-tab="${id}">${escHtml(lbl)}</button>`).join('')}
      </div>
    </div>
  `;
}

function wireCellColumnTrend(app, state) {
  const root = document.getElementById('cct-root');
  if (!root) return;
  const cellsWrap = document.getElementById('cct-cells');
  const hairline = document.getElementById('cct-hairline');
  const tooltip = document.getElementById('cct-tooltip');
  const ttLabel = document.getElementById('cct-tt-label');
  const ttVal = document.getElementById('cct-tt-val');
  const tabsBar = document.getElementById('cct-tabs');
  const indicator = document.getElementById('cct-tab-indicator');
  const titleEl = document.getElementById('cct-title');
  const totalEl = document.getElementById('cct-total');

  const positionIndicator = () => {
    const active = tabsBar.querySelector('[data-cct-tab].active');
    if (!active || !indicator) return;
    indicator.style.width = `${active.offsetWidth}px`;
    indicator.style.transform = `translateX(${active.offsetLeft}px)`;
  };

  const applySeries = () => {
    const series = cctSeries(state, __cctTab);
    const cur = Math.max(0, series.cur);
    const prev = Number.isFinite(series.prev) && series.prev > 0 ? series.prev : cur * 0.86;
    const step = (cur - prev) / (12 - 1);
    cellsWrap.querySelectorAll('.cct-cell').forEach((cell, r) => {
      const v = Math.max(0, prev + step * r);
      cell.style.height = `${Math.max(6, Math.round((cur > 0 ? v / cur : 0) * 100))}%`;
      cell.classList.toggle('cap', r === 11);
    });
    titleEl.textContent = series.title;
    totalEl.textContent = fmtAmount(series.cur);
    root.classList.remove('cct-flip');
    void root.offsetWidth;
    root.classList.add('cct-flip');
    positionIndicator();
  };

  // Hover hairline + floating tooltip follow the pointer across the plot.
  const plot = document.getElementById('cct-plot');
  plot.addEventListener('mousemove', e => {
    const rect = plot.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    hairline.hidden = false;
    hairline.style.left = `${x}px`;
    const frac = x / rect.width;
    const series = cctSeries(state, __cctTab);
    const cur = Math.max(0, series.cur);
    const prev = Number.isFinite(series.prev) && series.prev > 0 ? series.prev : cur * 0.86;
    const step = (cur - prev) / 11;
    const row = Math.max(0, Math.min(11, Math.round(frac * 11)));
    const v = Math.max(0, prev + step * row);
    ttLabel.textContent = (lang === 'ar' ? 'فترة ' : 'Period ') + (row + 1);
    ttVal.textContent = fmtAmount(v);
    tooltip.hidden = false;
    const tipX = Math.max(56, Math.min(rect.width - 56, x));
    tooltip.style.left = `${tipX}px`;
  });
  plot.addEventListener('mouseleave', () => {
    hairline.hidden = true;
    tooltip.hidden = true;
  });

  tabsBar.querySelectorAll('[data-cct-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      __cctTab = btn.dataset.cctTab;
      tabsBar.querySelectorAll('[data-cct-tab]').forEach(b => b.classList.toggle('active', b === btn));
      applySeries();
    });
  });
  positionIndicator();
}

function formatCompactAxis(v) {
  const n = Math.abs(v);
  if (n >= 1e6) return (n / 1e6).toFixed(0) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(0) + 'K';
  return n.toFixed(0);
}

function shortRatioTitle(r) {
  const mapAr = {
    current_ratio: 'التداول',
    quick_ratio: 'السريعة',
    cash_ratio: 'النقدية',
    wip_turnover: 'دوران المخزون',
    collection_days: 'التحصيل',
    debt_to_assets: 'الديون/الأصول',
    debt_to_equity: 'المديونية',
    equity_multiplier: 'المضاعف',
    lt_debt_to_equity: 'القروض/الملكية',
    gross_margin: 'مجمل الربح',
    net_margin: 'صافي الربح',
    roe: 'العائد للملكية',
    expense_ratio: 'المصاريف',
  };
  const mapEn = {
    current_ratio: 'Current',
    quick_ratio: 'Quick',
    cash_ratio: 'Cash',
    wip_turnover: 'Turnover',
    collection_days: 'Days',
    debt_to_assets: 'Debt/Ast',
    debt_to_equity: 'Debt/Eq',
    equity_multiplier: 'Eq.Mult',
    lt_debt_to_equity: 'LT/Eq',
    gross_margin: 'Gross %',
    net_margin: 'Net %',
    roe: 'ROE %',
    expense_ratio: 'Exp %',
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
        const benchRatio = 0.5;
        const actualRatio = Math.min(1, Math.max(0.05, multipleOfBench * 0.5));
        return {
          label: shortRatioTitle(r),
          fullLabel: lang === 'ar' ? r.ar : r.en,
          benchRatio,
          actualRatio,
          benchFmt: fmtRatio(r.benchmark, r.fmt),
          actualFmt: `${fmtRatio(r.actual, r.fmt)} (${Math.round(multipleOfBench * 100)}%)`,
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
        label: (lang === 'ar' ? l.ar : l.en).slice(0, 12),
        fullLabel: lang === 'ar' ? l.ar : l.en,
        benchRatio: Math.abs(l.prev) > 0 ? Math.min(1, Math.max(0.05, Math.abs(l.prev) / maxVal)) : 0,
        actualRatio: Math.abs(l.cur) > 0 ? Math.min(1, Math.max(0.05, Math.abs(l.cur) / maxVal)) : 0,
        benchFmt: fmtAmount(l.prev),
        actualFmt: fmtAmount(l.cur),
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
      label: (lang === 'ar' ? s.ar : s.en).slice(0, 13),
      fullLabel: lang === 'ar' ? s.ar : s.en,
      benchRatio: Math.abs(s.previous) > 0 ? Math.min(1, Math.max(0.05, Math.abs(s.previous) / maxVal)) : 0,
      actualRatio: Math.abs(s.current) > 0 ? Math.min(1, Math.max(0.05, Math.abs(s.current) / maxVal)) : 0,
      benchFmt: fmtAmount(s.previous),
      actualFmt: fmtAmount(s.current),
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
      const delay = (colDelayOffset + r * 0.012).toFixed(2);
      html += `<span class="px-dot${isOn ? ' ' + activeClass : ''}" style="animation-delay:${delay}s"></span>`;
    }
    return html;
  };

  const pairsHtml = data.items.map((item, idx) => {
    const benchBlocks = Math.round(item.benchRatio * ROWS);
    const actualBlocks = Math.round(item.actualRatio * ROWS);
    const baseDelay = idx * 0.04;
    return `
      <div class="px-pair" data-px-idx="${idx}" data-px-title="${escAttr(item.fullLabel)}" data-px-act="${escAttr(item.actualFmt)}" data-px-bnc="${escAttr(item.benchFmt)}">
        <div class="px-col-track">
          ${buildTrack(benchBlocks, 'bench-on', baseDelay)}
        </div>
        <div class="px-col-track">
          ${buildTrack(actualBlocks, 'actual-on', baseDelay + 0.03)}
        </div>
      </div>
    `;
  }).join('');

  const labelsHtml = data.items.map(item => `<span>${escHtml(item.label)}</span>`).join('');
  const yAxisHtml = data.yLabels.map(lbl => `<span>${escHtml(lbl)}</span>`).join('');

  const mRatios = lang === 'ar' ? 'النسب vs البنك' : 'Ratios vs Bank';
  const mRev = lang === 'ar' ? 'الإيرادات والمصروفات' : 'Rev & Exp';
  const mPos = lang === 'ar' ? 'المركز المالي' : 'Position';

  return `
    ${chartDefsSvg()}
    <div class="panel-card">
      <div class="panel-head">
        <span class="panel-title">${escHtml(data.title)}</span>
        <div class="seg-toggle" id="px-mode-toggle">
          <button type="button" class="${__pixelChartMode === 'ratios' ? 'active' : ''}" data-px-mode="ratios">${mRatios}</button>
          <button type="button" class="${__pixelChartMode === 'revexp' ? 'active' : ''}" data-px-mode="revexp">${mRev}</button>
          <button type="button" class="${__pixelChartMode === 'position' ? 'active' : ''}" data-px-mode="position">${mPos}</button>
        </div>
      </div>

      <div class="panel-sub-row">
        <div class="panel-big-stat">
          <span>${escHtml(data.headlineLabel)}</span>
          <strong>${escHtml(data.headlineVal)}</strong>
        </div>
        <div class="chart-legend">
          <span class="legend-item"><i class="legend-sq gray"></i>${escHtml(data.legendBench)}</span>
          <span class="legend-item"><i class="legend-sq dark"></i>${escHtml(data.legendActual)}</span>
        </div>
      </div>

      <div class="px-chart-layout">
        <div class="px-yaxis" aria-hidden="true">${yAxisHtml}</div>
        <div class="px-matrix-main">
          <div class="px-tooltip" id="px-tooltip" hidden>
            <div class="px-tt-title" id="px-tt-title"></div>
            <div class="px-tt-row"><span>${escHtml(data.legendActual)}</span><strong id="px-tt-act"></strong></div>
            <div class="px-tt-row"><span>${escHtml(data.legendBench)}</span><strong id="px-tt-bnc"></strong></div>
          </div>
          <div class="px-skyline-grid">
            ${pairsHtml}
          </div>
          <div class="px-group-labels">
            ${labelsHtml}
          </div>
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// BESPOKE CHARTS TAB (5-Mode Switcher Synced with Excel Export)
// ============================================================================

function renderBespokeChartsView(state, companyDisplay, periodDisplay) {
  const p = state.statements.position;
  const k = state.summary.keyFigures;

  const activeMode = state.chartType || __chartTypeMode || 'bar';
  const modeLabels = [
    ['bar', lang === 'ar' ? 'أعمدة' : 'Columns'],
    ['hbar', lang === 'ar' ? 'أفقي' : 'Horizontal'],
    ['wave', lang === 'ar' ? 'تموجات' : 'Area-Wave'],
    ['donut', lang === 'ar' ? 'دائري' : 'Donut'],
    ['matrix', lang === 'ar' ? 'مصفوفة' : 'Matrix'],
  ];
  const switcherHtml = `
    <div class="seg-toggle" id="chart-type-toggle" style="margin-bottom:14px;">
      ${modeLabels.map(([m, lbl]) =>
        `<button type="button" class="${activeMode === m ? 'active' : ''}" data-chart-mode="${m}">${escHtml(lbl)}</button>`).join('')}
    </div>
  `;

  let mainVisual = '';
  if (activeMode === 'matrix') {
    mainVisual = renderPixelMatrixPanel(state);
  } else if (activeMode === 'donut') {
    mainVisual = renderDitherDonutPanel(state);
  } else {
    const secKeys = ['currentAssets', 'nonCurrentAssets', 'currentLiabilities', 'nonCurrentLiabilities', 'equity'];
    const secs = secKeys.map(kk => p.sections[kk]);
    const maxVal = Math.max(...secs.map(s => Math.max(Math.abs(s.current), Math.abs(s.previous))), 1);
    const items = secs.map((s, i) => ({
      label: lang === 'ar' ? s.ar : s.en,
      curPct: Math.max(3, Math.round(Math.abs(s.current) / maxVal * 100)),
      prevPct: Math.max(3, Math.round(Math.abs(s.previous) / maxVal * 100)),
      cur: s.current, prev: s.previous, i,
    }));
    if (activeMode === 'hbar') {
      mainVisual = `
        ${chartDefsSvg()}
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
        </div>`;
    } else if (activeMode === 'bar') {
      mainVisual = `
        ${chartDefsSvg()}
        <div class="panel-card">
          <div class="panel-head">
            <span class="panel-title">${lang === 'ar' ? 'بنود المركز المالي — الحالي مقابل السابق' : 'POSITION LINES — CURRENT VS PREVIOUS'}</span>
            <div class="chart-legend">
              <span class="legend-item"><i class="legend-sq dark"></i>${lang === 'ar' ? 'الحالي' : 'CURRENT'}</span>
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
                <span style="font-size:0.72rem; color:var(--muted); white-space:nowrap;">${escHtml(it.label.slice(0, 14))}</span>
              </div>`).join('')}
          </div>
        </div>`;
    } else {
      const W = 760, H = 220, n = items.length;
      const pt = (v, i) => [40 + (i * (W - 80)) / Math.max(1, n - 1), H - 30 - (Math.abs(v) / maxVal) * (H - 60)];
      const path = vals => {
        const pts = vals.map((v, i) => pt(v, i));
        let d = `M ${pts[0][0]},${pts[0][1]}`;
        for (let j = 1; j < pts.length; j++) {
          const [x0, y0] = pts[j - 1]; const [x1, y1] = pts[j];
          const cx = (x0 + x1) / 2;
          d += ` C ${cx},${y0} ${cx},${y1} ${x1},${y1}`;
        }
        d += ` L ${pts[pts.length - 1][0]},${H - 30} L ${pts[0][0]},${H - 30} Z`;
        return d;
      };
      const curPath = path(items.map(it => it.cur));
      const prevPath = path(items.map(it => it.prev));
      mainVisual = `
        ${chartDefsSvg()}
        <div class="panel-card wave-panel">
          <div class="panel-head">
            <span class="panel-title">${lang === 'ar' ? 'تموج بنود المركز المالي' : 'POSITION AREA-WAVE'}</span>
            <div class="chart-legend">
              <span class="legend-item"><i class="legend-sq dark"></i>${lang === 'ar' ? 'الحالي' : 'CURRENT'}</span>
              <span class="legend-item"><i class="legend-sq gray"></i>${lang === 'ar' ? 'السابق' : 'PREVIOUS'}</span>
            </div>
          </div>
          <div class="wave-tooltip" id="wave-tooltip" hidden>
            <div class="wave-tt-title" id="wave-tt-title"></div>
            <div class="wave-tt-rows">
              <span class="wave-tt-amount" id="wave-tt-amount"></span>
              <span class="wave-tt-pct" id="wave-tt-pct"></span>
            </div>
          </div>
          <svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none" style="direction:ltr;">
            <path d="${prevPath}" fill="rgba(217,93,57,0.22)" stroke="url(#mizan-grad-terrawave)" stroke-width="2.5" />
            <path d="${curPath}" fill="rgba(30,58,138,0.24)" stroke="url(#mizan-grad-cobaltwave)" stroke-width="2.5" />
            ${items.map((it, i) => {
              const [x, y] = pt(it.cur, i);
              const pctOfMax = Math.round(Math.abs(it.cur) / maxVal * 100);
              return `<circle class="wave-dot" cx="${x}" cy="${y}" r="4" fill="#1E3A8A" data-wave-label="${escAttr(it.label)}" data-wave-val="${escAttr(fmtAmount(it.cur))}" data-wave-pct="${pctOfMax}"></circle>`;
            }).join('')}
          </svg>
          <div style="display:flex; gap:10px; padding:0 40px;">
            ${items.map(it => `<span style="flex:1; text-align:center; font-size:0.7rem; color:var(--muted);">${escHtml(it.label.slice(0, 14))}</span>`).join('')}
          </div>
        </div>`;
    }
  }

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
        <div class="hbar-top">
          <span>${escHtml(item.label)}</span>
          <strong>${fmtAmount(item.val)}</strong>
        </div>
        <div class="hbar-track">
          <div class="hbar-fill${item.muted ? ' muted' : ''}" style="width:${pct}%;"></div>
        </div>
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
        <div class="hbar-track">
          <div class="hbar-fill" style="width:${actPct}%;" title="${lang === 'ar' ? 'نسبة الشركة' : 'Actual'}"></div>
        </div>
        <div class="hbar-track" style="height:7px; margin-top:-2px;">
          <div class="hbar-fill muted" style="width:${bncPct}%;" title="${lang === 'ar' ? 'معيار البنك' : 'Benchmark'}"></div>
        </div>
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
        <div class="panel-head">
          <span class="panel-title">${lang === 'ar' ? 'الإيرادات مقابل التكاليف' : 'REVENUE VS COSTS'}</span>
        </div>
        <div class="hbar-list">
          ${revExpBars}
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-head">
          <span class="panel-title">${t('charts.ratio_bench')}</span>
          <div class="chart-legend">
            <span class="legend-item"><i class="legend-sq dark"></i>${lang === 'ar' ? 'نسبة الشركة' : 'COMPANY ACTUAL'}</span>
            <span class="legend-item"><i class="legend-sq gray"></i>${lang === 'ar' ? 'معيار البنك' : 'BANK BENCHMARK'}</span>
          </div>
        </div>
        <div class="hbar-list" style="max-height:360px; overflow:auto;">
          ${ratioBars}
        </div>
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
    {
      name: lang === 'ar' ? 'الأصول المتداولة' : 'Current Assets',
      cur: p.sections.currentAssets.current,
      prev: p.sections.currentAssets.previous,
      status: 'ok',
      note: lang === 'ar' ? 'مطابق لدفتر الأستاذ' : 'Verified',
    },
    {
      name: lang === 'ar' ? 'الأصول غير المتداولة' : 'Non-Current Assets',
      cur: p.sections.nonCurrentAssets.current,
      prev: p.sections.nonCurrentAssets.previous,
      status: 'ok',
      note: lang === 'ar' ? 'مطابق لدفتر الأستاذ' : 'Verified',
    },
    {
      name: lang === 'ar' ? 'الالتزامات المتداولة' : 'Current Liabilities',
      cur: p.sections.currentLiabilities.current,
      prev: p.sections.currentLiabilities.previous,
      status: 'ok',
      note: lang === 'ar' ? 'مطابق لدفتر الأستاذ' : 'Verified',
    },
    {
      name: lang === 'ar' ? 'حقوق الملكية' : 'Total Equity',
      cur: p.sections.equity.current,
      prev: p.sections.equity.previous,
      status: s.identity.ok ? 'ok' : 'issue',
      note: s.identity.ok ? (lang === 'ar' ? 'الميزانية متوازنة' : 'Balanced') : (lang === 'ar' ? 'فرق في الميزانية' : 'Imbalance'),
    },
    {
      name: lang === 'ar' ? 'إجمالي الإيرادات' : 'Total Revenue',
      cur: i.revenue,
      prev: i.revenuePrev,
      status: i.revenue > 0 ? 'ok' : 'warn',
      note: lang === 'ar' ? 'قائمة الدخل' : 'Income Statement',
    },
    {
      name: lang === 'ar' ? 'صافي الربح / (الخسارة)' : 'Net Profit / (Loss)',
      cur: i.netProfit,
      prev: i.prevNetProfit,
      status: i.netProfit >= 0 ? 'ok' : 'warn',
      note: c.balanced ? (lang === 'ar' ? 'مدقق حسابياً' : 'Audited') : (lang === 'ar' ? 'يتطلب مراجعة التوازن' : 'Needs Review'),
    },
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
    const f = sbInp.files && sbInp.files[0];
    if (f && window.__mizanLoadFileIntoWs) window.__mizanLoadFileIntoWs(f);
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

  // Full Two-Budget Comparison Dashboard Mode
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

  // Custom pill dropdowns for the comparison selector bar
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

  app.querySelectorAll('[data-donut-side]').forEach(btn => {
    btn.addEventListener('click', () => {
      __donutSideMode = btn.dataset.donutSide;
      renderAppView(state, state.activeTab);
    });
  });

  // Dither donut (canvas): mount the live renderer after the markup is in
  // the DOM, and keep list rows ↔ wedges hover-synchronized.
  wireDitherDonutPanel(app, state);

  // CellColumnTrend: stacked rounded cells, hover hairline/tooltip, KPI tabs.
  wireCellColumnTrend(app, state);

  // Interactive Donut: hover highlights & expands the slice, updates the center
  // readout, and shows a floating glass tooltip card.
  const donutCenterName = document.getElementById('donut-center-name');
  const donutCenterVal = document.getElementById('donut-center-val');
  const donutTooltip = document.getElementById('donut-tooltip');
  const donutStage = document.getElementById('donut-stage');
  if (donutStage) {
    const defaultCenter = donutCenterName ? donutCenterName.textContent : '';
    const defaultVal = donutCenterVal ? donutCenterVal.textContent : '';
    app.querySelectorAll('.donut-slice').forEach(slice => {
      const grainCircle = app.querySelector(`.donut-slice-grain[data-donut-grain-idx="${slice.dataset.donutIdx}"]`);
      slice.addEventListener('mouseenter', () => {
        slice.classList.add('hovered');
        if (grainCircle) grainCircle.classList.add('hovered');
        if (donutCenterName) donutCenterName.textContent = slice.dataset.donutName || '';
        if (donutCenterVal) donutCenterVal.textContent = slice.dataset.donutVal || '';
        if (donutTooltip) {
          document.getElementById('donut-tt-title').textContent = slice.dataset.donutName || '';
          document.getElementById('donut-tt-amount').textContent = slice.dataset.donutVal || '';
          document.getElementById('donut-tt-pct').textContent = (slice.dataset.donutPct || '') + '%';
          donutTooltip.hidden = false;
        }
      });
      slice.addEventListener('mouseleave', () => {
        slice.classList.remove('hovered');
        if (grainCircle) grainCircle.classList.remove('hovered');
        if (donutCenterName) donutCenterName.textContent = defaultCenter;
        if (donutCenterVal) donutCenterVal.textContent = defaultVal;
        if (donutTooltip) donutTooltip.hidden = true;
      });
    });
  }

  // Bar chart: sleek glass tooltip instead of native title popups.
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

  // Area-wave chart: same glass tooltip treatment on the data points.
  const waveTip = document.getElementById('wave-tooltip');
  if (waveTip) {
    app.querySelectorAll('.wave-dot').forEach(dot => {
      dot.addEventListener('mouseenter', () => {
        document.getElementById('wave-tt-title').textContent = dot.dataset.waveLabel || '';
        document.getElementById('wave-tt-amount').textContent = dot.dataset.waveVal || '';
        document.getElementById('wave-tt-pct').textContent = (dot.dataset.wavePct || '') + '%';
        waveTip.hidden = false;
        dot.classList.add('hovered');
      });
      dot.addEventListener('mouseleave', () => { waveTip.hidden = true; dot.classList.remove('hovered'); });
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
      const f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (f && window.__mizanLoadFileIntoWs) window.__mizanLoadFileIntoWs(f);
    });
    wsInp?.addEventListener('change', () => {
      const f = wsInp.files && wsInp.files[0];
      if (f && window.__mizanLoadFileIntoWs) window.__mizanLoadFileIntoWs(f);
      wsInp.value = '';
    });
  }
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
// TWO DEDICATED PERIOD-COMPARISON VIEWS (v8)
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

  const maxV = Math.max(...rows.map(r => Math.max(Math.abs(r.cur), Math.abs(r.prev))), 1);
  const bars = rows.map(r => {
    const curPct = Math.max(2, Math.round(Math.abs(r.cur) / maxV * 100));
    const prevPct = Math.max(2, Math.round(Math.abs(r.prev) / maxV * 100));
    return `
      <div style="margin-bottom:12px;">
        <div style="display:flex; justify-content:space-between; font-size:0.78rem; margin-bottom:4px;">
          <span>${escHtml(lang === 'ar' ? r.ar : r.en)}</span>
          <span style="font-family:var(--font-mono); color:var(--muted);">${fmtAmount(r.cur)} ← ${fmtAmount(r.prev)}</span>
        </div>
        <div style="height:9px; background:var(--surface-recessed); border-radius:5px; overflow:hidden;">
          <div style="height:100%; width:${prevPct}%; background:#94A3B8; border-radius:5px;"></div>
        </div>
        <div style="height:9px; background:var(--surface-recessed); border-radius:5px; overflow:hidden; margin-top:3px;">
          <div style="height:100%; width:${curPct}%; background:${kind === 'position' ? '#1E3A8A' : '#D95D39'}; border-radius:5px;"></div>
        </div>
      </div>
    `;
  }).join('');

  return `
    <div class="card" style="margin-bottom:16px;">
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
    <div class="panel-card">
      <div class="panel-head">
        <span class="panel-title">${lang === 'ar' ? 'العرض البصري للمقارنة' : 'COMPARISON VISUAL'}</span>
        <div class="chart-legend">
          <span class="legend-item"><i class="legend-sq gray"></i>${lang === 'ar' ? 'الفترة السابقة' : 'PREVIOUS'}</span>
          <span class="legend-item"><i class="legend-sq dark"></i>${lang === 'ar' ? 'الفترة الحالية' : 'CURRENT'}</span>
        </div>
      </div>
      <div style="padding:14px 4px;">${bars}</div>
    </div>
  `;
}

function renderNotes(s) {
  const notes = (typeof window !== 'undefined' && window.__mizanNotes)
    ? window.__mizanNotes : [];
  if (!notes.length) return '';
  let html = '';
  for (const note of notes) {
    const title = lang === 'ar' ? note.ar : note.en;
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
    html += `<div class="card"><h3>${escHtml(title)}</h3>${inner}</div>`;
  }
  return html;
}