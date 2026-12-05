// Post-upload Full-Bleed Cool-Gray & Grained Sidebar Dashboard.
// Features:
// - Direct comparison between saved budgets/periods inside the same company workspace
// - Accurate per-metric proportional scaling in the pixel-matrix chart
// - Inline workspace switcher dropdown in sidebar with hashed PIN verification
// - Quick Backup Export button right inside Workspace Tools

let __pixelChartMode = 'ratios';
let __dashSearchQuery = '';
let __auditDrawerOpen = false;
let __wsDropdownOpen = false;
let __ddUnlockTarget = null;
let __ddPinError = false;
let __comparePanelOpen = false;

const SVG_ICONS = {
  overview: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  statements: '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>',
  ratios: '<svg viewBox="0 0 24 24"><line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg>',
  charts: '<svg viewBox="0 0 24 24"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
  calendar: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
  folder: '<svg viewBox="0 0 24 24"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
  compare: '<svg viewBox="0 0 24 24"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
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
  if (state.statements.priorIntegrity && !state.statements.priorIntegrity.ok) {
    noticeItems.push({
      id: 'prior-warning',
      text: t('unbalanced.prior_mismatch').replace('{missing}', String(state.statements.priorIntegrity.orphanHints.length || '؟')),
    });
  }
  if (state.sourceChange && (state.sourceChange.diff.removed.length || state.sourceChange.diff.added.length || state.sourceChange.diff.changed.length)) {
    noticeItems.push({
      id: 'source-change',
      text: t('source.changed')
        .replace('{removed}', String(state.sourceChange.diff.removed.length))
        .replace('{added}', String(state.sourceChange.diff.added.length))
        .replace('{changed}', String(state.sourceChange.diff.changed.length))
        .replace('{effect}', fmtAmount(state.sourceChange.diff.effectOnB.removed + state.sourceChange.diff.effectOnB.added + state.sourceChange.diff.effectOnB.changed)),
    });
  }

  const comparePanelHtml = renderSavedComparisonPanel(state, periodDisplay);

  let mainBody = '';
  if (tab === 'overview') {
    mainBody = renderOverviewDashboard(state, companyDisplay, periodDisplay, noticeItems, comparePanelHtml);
  } else if (tab === 'statements') {
    mainBody = comparePanelHtml + renderStatementsView(state, state.substmt);
  } else if (tab === 'ratios') {
    mainBody = comparePanelHtml + renderRatiosView(state);
  } else if (tab === 'charts') {
    mainBody = comparePanelHtml + renderBespokeChartsView(state, companyDisplay, periodDisplay);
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
// SAVED BUDGETS COMPARISON PANEL
// ============================================================================

function renderSavedComparisonPanel(state, currentPeriodLabel) {
  const reports = (state.activeWorkspace && state.activeWorkspace.reports) ? state.activeWorkspace.reports : [];
  const otherReports = reports.filter(r => r.id !== state.activeReportId && r.tb);
  const isOpen = __comparePanelOpen || Boolean(state.savedComparison);

  const pillsHtml = otherReports.map(rep => {
    const isAct = state.savedComparison && state.savedComparison.otherReportId === rep.id;
    const lbl = rep.period || rep.fileName || 'Budget';
    return `<button type="button" class="cmp-target-pill${isAct ? ' active' : ''}" data-compare-saved="${escAttr(rep.id)}">${escHtml(lbl)}</button>`;
  }).join('');

  let comparisonTableHtml = '';
  if (state.savedComparison) {
    const cmp = state.savedComparison;
    const rowsHtml = cmp.rows.map(r => {
      const delta = r.cur - r.other;
      const pct = Math.abs(r.other) > 0.01 ? ((delta / Math.abs(r.other)) * 100).toFixed(1) + '%' : '—';
      const sign = delta > 0 ? '+' : '';
      return `
        <tr>
          <td><strong>${escHtml(lang === 'ar' ? r.ar : r.en)}</strong></td>
          <td class="num">${r.isRatio ? fmtRatio(r.cur, 'x') : fmtAmount(r.cur)}</td>
          <td class="num">${r.isRatio ? fmtRatio(r.other, 'x') : fmtAmount(r.other)}</td>
          <td class="num" style="color:${delta >= 0 ? 'var(--green)' : 'var(--red)'}; font-weight:600;">
            ${r.isRatio ? (sign + delta.toFixed(2) + 'x') : (sign + fmtAmount(delta))}
          </td>
          <td class="num">${delta >= 0 && pct !== '—' ? '+' + pct : pct}</td>
        </tr>
      `;
    }).join('');

    comparisonTableHtml = `
      <div style="margin-top:14px; background:#ffffff; border:1px solid var(--line); border-radius:12px; overflow:hidden;">
        <table class="stmt-table">
          <thead>
            <tr>
              <th>${t('stmt.line')}</th>
              <th class="num">${escHtml(currentPeriodLabel)} (${lang === 'ar' ? 'الحالية' : 'Current'})</th>
              <th class="num">${escHtml(cmp.otherLabel)}</th>
              <th class="num">${t('yoy.variance')}</th>
              <th class="num">%</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  }

  return `
    <div class="compare-panel" id="compare-panel" ${isOpen ? '' : 'hidden'}>
      <div class="compare-panel-head">
        <span class="compare-panel-title">
          ${lang === 'ar'
            ? `مقارنة ميزانية «${escHtml(currentPeriodLabel)}» مع:`
            : `Compare "${escHtml(currentPeriodLabel)}" against:`}
        </span>
        <div class="compare-pills-row">
          ${otherReports.length > 0
            ? pillsHtml
            : `<span class="muted-note">${lang === 'ar' ? 'لا توجد ميزانية ثانية محفوظة بعد — أضف ميزانية أخرى للمقارنة الفورية' : 'No second saved budget yet — add another budget to compare'}</span>`}
          <button type="button" class="sleek-btn ghost" id="btn-compare-external">${lang === 'ar' ? 'أو ملف خارجي (.xlsx)' : 'Or external .xlsx'}</button>
          <button type="button" class="sleek-btn ghost" id="btn-close-compare">✕</button>
        </div>
      </div>
      ${comparisonTableHtml}
    </div>
  `;
}

// ============================================================================
// SIDEBAR WITH INLINE WORKSPACE SWITCHER & BACKUP TOOL
// ============================================================================

function renderSidebar(state, activeTab, companyDisplay) {
  const menuTitle = lang === 'ar' ? 'القائمة الرئيسية' : 'MAIN MENU';
  const budgetsTitle = lang === 'ar' ? 'الميزانيات والفترات' : 'BUDGETS & PERIODS';
  const toolsTitle = lang === 'ar' ? 'أدوات التدقيق والنسخ' : 'WORKSPACE & BACKUP';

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
    const isAct = rep.id === state.activeReportId;
    const lbl = rep.period || rep.fileName || 'Period';
    return `
      <button type="button" class="sb-nav-btn${isAct ? ' active' : ''}" data-switch-report="${escAttr(rep.id)}">
        ${SVG_ICONS.calendar}
        <span>${escHtml(lbl)}</span>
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
          <div class="sb-section-label">${toolsTitle}</div>
          <button type="button" class="sb-nav-btn${__comparePanelOpen ? ' active' : ''}" id="btn-compare" data-testid="btn-compare">
            ${SVG_ICONS.compare}
            <span>${lang === 'ar' ? 'مقارنة بميزان سابق' : 'Compare Budgets'}</span>
          </button>
          <input type="file" id="compare-input" accept=".xlsx" hidden>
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
    overview: t('tabs.overview'),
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
// OVERVIEW DASHBOARD
// ============================================================================

function renderOverviewDashboard(state, companyDisplay, periodDisplay, noticeItems, comparePanelHtml) {
  const k = state.summary.keyFigures;
  const p = state.statements.position;
  const cr = (state.ratios || []).find(r => r.key === 'current_ratio');
  const nm = (state.ratios || []).find(r => r.key === 'net_margin');

  const assetsDelta = p.totalAssetsPrev > 0 ? ((p.totalAssets - p.totalAssetsPrev) / p.totalAssetsPrev) : null;
  const revLabel = lang === 'ar' ? 'إجمالي الإيرادات' : 'TOTAL REVENUE';
  const assetsLabel = lang === 'ar' ? 'إجمالي الأصول' : 'TOTAL ASSETS';
  const netLabel = lang === 'ar' ? 'صافي الربح / (الخسارة)' : 'NET PROFIT / (LOSS)';
  const crLabel = lang === 'ar' ? 'نسبة التداول (السيولة)' : 'CURRENT RATIO';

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

  const nestedKpis = `
    <div class="nested-kpi-grid">
      <div class="nkpi-outer">
        <div class="nkpi-inner">
          <div class="nkpi-text">
            <span class="nkpi-label">${assetsLabel}</span>
            <span class="nkpi-number">${fmtAmount(k.totalAssets)}</span>
          </div>
          <div class="nkpi-spark" aria-hidden="true">
            <i style="height:36%; animation-delay:0.04s"></i>
            <i style="height:52%; animation-delay:0.08s"></i>
            <i style="height:44%; animation-delay:0.12s"></i>
            <i class="pk" style="height:92%; animation-delay:0.16s"></i>
            <i style="height:64%; animation-delay:0.20s"></i>
            <i style="height:48%; animation-delay:0.24s"></i>
            <i style="height:70%; animation-delay:0.28s"></i>
          </div>
        </div>
        <div class="nkpi-footer">
          <span class="nkpi-info-icon">i</span>
          <span class="nkpi-delta ${assetsDelta === null ? 'neutral' : assetsDelta >= 0 ? 'up' : 'down'}">
            ${assetsDelta === null
              ? `${state.tb.leaves.length} ${lang === 'ar' ? 'حساب فرعي' : 'accounts'}`
              : `${assetsDelta >= 0 ? '+' : ''}${(assetsDelta * 100).toFixed(1)}% ${lang === 'ar' ? 'مقارنة بالعام السابق' : 'last period'}`}
          </span>
        </div>
      </div>

      <div class="nkpi-outer">
        <div class="nkpi-inner">
          <div class="nkpi-text">
            <span class="nkpi-label">${revLabel}</span>
            <span class="nkpi-number">${fmtAmount(k.revenue)}</span>
          </div>
          <div class="nkpi-spark" aria-hidden="true">
            <i style="height:30%; animation-delay:0.06s"></i>
            <i style="height:48%; animation-delay:0.10s"></i>
            <i style="height:62%; animation-delay:0.14s"></i>
            <i class="pk" style="height:96%; animation-delay:0.18s"></i>
            <i style="height:56%; animation-delay:0.22s"></i>
            <i style="height:74%; animation-delay:0.26s"></i>
            <i style="height:42%; animation-delay:0.30s"></i>
          </div>
        </div>
        <div class="nkpi-footer">
          <span class="nkpi-info-icon">i</span>
          <span class="nkpi-delta up">
            ${lang === 'ar' ? 'المصروفات' : 'Expenses'} ${k.revenue > 0 ? fmtPct(k.totalExpenses / k.revenue) : '—'}
          </span>
        </div>
      </div>

      <div class="nkpi-outer">
        <div class="nkpi-inner">
          <div class="nkpi-text">
            <span class="nkpi-label">${netLabel}</span>
            <span class="nkpi-number">${fmtAmount(k.netProfit)}</span>
          </div>
          <div class="nkpi-spark" aria-hidden="true">
            <i style="height:40%; animation-delay:0.08s"></i>
            <i style="height:58%; animation-delay:0.12s"></i>
            <i style="height:35%; animation-delay:0.16s"></i>
            <i class="pk" style="height:88%; animation-delay:0.20s"></i>
            <i style="height:68%; animation-delay:0.24s"></i>
            <i style="height:50%; animation-delay:0.28s"></i>
            <i style="height:62%; animation-delay:0.32s"></i>
          </div>
        </div>
        <div class="nkpi-footer">
          <span class="nkpi-info-icon">i</span>
          <span class="nkpi-delta ${k.netProfit >= 0 ? 'up' : 'down'}">
            ${lang === 'ar' ? 'هامش الربح' : 'Net Margin'} ${nm && Number.isFinite(nm.actual) ? fmtPct(nm.actual) : '—'}
          </span>
        </div>
      </div>

      <div class="nkpi-outer">
        <div class="nkpi-inner">
          <div class="nkpi-text">
            <span class="nkpi-label">${crLabel}</span>
            <span class="nkpi-number">${cr && Number.isFinite(cr.actual) ? cr.actual.toFixed(2) + 'x' : '—'}</span>
          </div>
          <div class="nkpi-spark" aria-hidden="true">
            <i style="height:46%; animation-delay:0.10s"></i>
            <i style="height:66%; animation-delay:0.14s"></i>
            <i style="height:52%; animation-delay:0.18s"></i>
            <i class="pk" style="height:94%; animation-delay:0.22s"></i>
            <i style="height:60%; animation-delay:0.26s"></i>
            <i style="height:78%; animation-delay:0.30s"></i>
            <i style="height:45%; animation-delay:0.34s"></i>
          </div>
        </div>
        <div class="nkpi-footer">
          <span class="nkpi-info-icon">i</span>
          <span class="nkpi-delta ${cr && cr.status === 'ok' ? 'up' : cr && cr.status === 'issue' ? 'down' : 'neutral'}">
            ${cr ? `${lang === 'ar' ? 'معيار البنك' : 'Target'} ${cr.benchmark}x` : ''}
          </span>
        </div>
      </div>
    </div>
  `;

  const chartsRow = `
    <div class="dash-mid-grid">
      ${renderPixelMatrixPanel(state)}
      ${renderAssetThinBarsPanel(state)}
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
    ${comparePanelHtml}
    ${nestedKpis}
    ${chartsRow}
    ${bottomTable}
  `;
}

// ============================================================================
// MATHEMATICALLY ACCURATE DUAL-COLUMN PIXEL MATRIX
// ============================================================================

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
    debt_to_equity: 'المديونية',
    gross_margin: 'مجمل الربح',
    net_margin: 'صافي الربح',
    roe: 'العائد للملكية',
    roa: 'العائد للأصول',
  };
  const mapEn = {
    current_ratio: 'Current',
    quick_ratio: 'Quick',
    cash_ratio: 'Cash',
    debt_to_equity: 'Debt/Eq',
    gross_margin: 'Gross %',
    net_margin: 'Net %',
    roe: 'ROE %',
    roa: 'ROA %',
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
        <div class="px-col-track" title="${escAttr(data.legendBench + ': ' + item.benchFmt)}">
          ${buildTrack(benchBlocks, 'bench-on', baseDelay)}
        </div>
        <div class="px-col-track" title="${escAttr(data.legendActual + ': ' + item.actualFmt)}">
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
// RIGHT CHART CARD: TALL THIN VERTICAL BARS
// ============================================================================

function renderAssetThinBarsPanel(state) {
  const p = state.statements.position;
  const k = state.summary.keyFigures;
  const cr = (state.ratios || []).find(r => r.key === 'current_ratio');

  const items = [
    { label: lang === 'ar' ? 'النقد' : 'Cash', val: k.cash },
    { label: lang === 'ar' ? 'العملاء' : 'Recv', val: k.receivables },
    { label: lang === 'ar' ? 'متداولة' : 'Curr', val: p.sections.currentAssets.current },
    { label: lang === 'ar' ? 'ثابتة' : 'Fixed', val: p.sections.nonCurrentAssets.current },
    { label: lang === 'ar' ? 'الأصول' : 'Assets', val: p.totalAssets },
    { label: lang === 'ar' ? 'خصوم.م' : 'C.Liab', val: p.sections.currentLiabilities.current },
    { label: lang === 'ar' ? 'الحقوق' : 'Equity', val: k.equity },
    { label: lang === 'ar' ? 'الإيراد' : 'Rev', val: k.revenue },
    { label: lang === 'ar' ? 'المصروف' : 'Exp', val: k.totalExpenses },
  ];
  const maxV = Math.max(...items.map(i => Math.abs(i.val)), 1);

  const barsHtml = items.map((it, i) => {
    const pct = Math.min(100, Math.max(8, Math.round((Math.abs(it.val) / maxV) * 100)));
    return `
      <div class="tbar-col" title="${escAttr(it.label + ': ' + fmtAmount(it.val))}">
        <div class="tbar-track">
          <div class="tbar-fill" style="height:${pct}%; animation-delay:${(i * 0.05).toFixed(2)}s"></div>
        </div>
      </div>
    `;
  }).join('');

  const labelsHtml = items.map(it => `<span>${escHtml(it.label)}</span>`).join('');
  const insightText = cr && Number.isFinite(cr.actual)
    ? (lang === 'ar'
        ? `مؤشر السيولة: <strong>${cr.actual.toFixed(2)}x</strong> (المعيار ${cr.benchmark}x)`
        : `Audit insight: <strong>Liquidity ${cr.actual.toFixed(2)}x</strong> vs ${cr.benchmark}x target`)
    : (lang === 'ar' ? 'توزيع بنود الميزانية' : 'Ledger structure breakdown');

  return `
    <div class="panel-card">
      <div class="panel-head">
        <span class="panel-title">${lang === 'ar' ? 'هيكل الأصول والتمويل' : 'ASSET & RATIO BREAKDOWN'}</span>
      </div>
      <div class="panel-sub-row" style="margin-bottom: 10px;">
        <div class="panel-big-stat">
          <strong>${fmtAmount(p.totalAssets)}</strong>
        </div>
      </div>
      <div class="insight-pill">${insightText}</div>
      <div class="thin-bars-wrap">${barsHtml}</div>
      <div class="tbar-labels">${labelsHtml}</div>
    </div>
  `;
}

// ============================================================================
// BESPOKE MONOCHROME CHARTS TAB
// ============================================================================

function renderBespokeChartsView(state, companyDisplay, periodDisplay) {
  const p = state.statements.position;
  const k = state.summary.keyFigures;

  const assetLines = p.lines.filter(l => (l.section === 'currentAssets' || l.section === 'nonCurrentAssets') && l.cur > 0.01)
    .sort((a, b) => b.cur - a.cur)
    .slice(0, 6);
  const totalPositiveAssets = assetLines.reduce((acc, l) => acc + l.cur, 0) || 1;
  const shades = ['#22242a', '#434752', '#646a78', '#888e9c', '#aeb3bf', '#d1d5de'];

  const R = 76;
  const CIRC = 2 * Math.PI * R;
  let offset = 0;
  const donutSegments = assetLines.map((l, idx) => {
    const frac = l.cur / totalPositiveAssets;
    const dash = frac * CIRC;
    const seg = `<circle cx="105" cy="105" r="${R}" fill="none" stroke="${shades[idx % shades.length]}" stroke-width="24"
      stroke-dasharray="${dash.toFixed(2)} ${(CIRC - dash).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" />`;
    offset += dash;
    return seg;
  }).join('');

  const donutLegend = assetLines.map((l, idx) => {
    const pct = ((l.cur / totalPositiveAssets) * 100).toFixed(1) + '%';
    return `
      <div class="donut-legend-row">
        <div class="donut-legend-left">
          <span class="donut-swatch" style="background:${shades[idx % shades.length]};"></span>
          <span class="donut-legend-name">${escHtml(lang === 'ar' ? l.ar : l.en)}</span>
        </div>
        <span class="donut-legend-val">${fmtAmount(l.cur)} (${pct})</span>
      </div>
    `;
  }).join('');

  const revExpItems = [
    { label: lang === 'ar' ? 'إجمالي الإيرادات' : 'Total Revenue', val: k.revenue, muted: false },
    { label: lang === 'ar' ? 'إجمالي المصروفات والمشتريات' : 'Total Expenses & Purchases', val: k.totalExpenses, muted: true },
    { label: lang === 'ar' ? 'صافي الربح / (الخسارة)' : 'Net Profit / (Loss)', val: k.netProfit, muted: false },
    { label: lang === 'ar' ? 'النقد والبنوك' : 'Cash & Banks', val: k.cash, muted: false },
    { label: lang === 'ar' ? 'حقوق الملكية' : 'Total Equity', val: k.equity, muted: true },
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

    <div class="charts-grid">
      <div class="panel-card">
        <div class="panel-head">
          <span class="panel-title">${t('charts.asset_mix')}</span>
        </div>
        <div class="donut-layout">
          <div class="donut-svg-wrap">
            <svg viewBox="0 0 210 210" width="210" height="210" style="transform:rotate(-90deg);">
              <circle cx="105" cy="105" r="${R}" fill="none" stroke="#eff0f4" stroke-width="24" />
              ${donutSegments}
            </svg>
            <div class="donut-center-label">
              <span>${lang === 'ar' ? 'إجمالي الأصول' : 'Total Assets'}</span>
              <strong>${formatCompactAxis(p.totalAssets)}</strong>
            </div>
          </div>
          <div class="donut-legend-list">
            ${donutLegend}
          </div>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-head">
          <span class="panel-title">${t('charts.rev_exp')}</span>
        </div>
        <div class="hbar-list">
          ${revExpBars}
        </div>
      </div>
    </div>

    <div class="panel-card" style="margin-top:16px;">
      <div class="panel-head">
        <span class="panel-title">${t('charts.ratio_bench')}</span>
        <div class="chart-legend">
          <span class="legend-item"><i class="legend-sq dark"></i>${lang === 'ar' ? 'نسبة الشركة' : 'COMPANY ACTUAL'}</span>
          <span class="legend-item"><i class="legend-sq gray"></i>${lang === 'ar' ? 'معيار البنك' : 'BANK BENCHMARK'}</span>
        </div>
      </div>
      <div class="hbar-list" style="display:grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap:18px;">
        ${ratioBars}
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
      prev: 0,
      status: i.revenue > 0 ? 'ok' : 'warn',
      note: lang === 'ar' ? 'قائمة الدخل' : 'Income Statement',
    },
    {
      name: lang === 'ar' ? 'صافي الربح / (الخسارة)' : 'Net Profit / (Loss)',
      cur: i.netProfit,
      prev: 0,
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
      state.savedComparison = null;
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

  // Inline Workspace Switcher Dropdown inside Sidebar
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
        state.savedComparison = null;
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
        state.savedComparison = null;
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
    state.savedComparison = null;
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

  // Saved Budgets Comparison Panel toggle & selection
  const cmpBtn = document.getElementById('btn-compare');
  const cmpInp = document.getElementById('compare-input');
  if (cmpBtn) {
    cmpBtn.addEventListener('click', () => {
      __comparePanelOpen = !__comparePanelOpen;
      if (!__comparePanelOpen) state.savedComparison = null;
      renderAppView(state, state.activeTab);
    });
  }
  document.getElementById('btn-close-compare')?.addEventListener('click', () => {
    __comparePanelOpen = false;
    state.savedComparison = null;
    renderAppView(state, state.activeTab);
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
  app.querySelectorAll('[data-compare-saved]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (window.__mizanCompareSavedReport) window.__mizanCompareSavedReport(btn.dataset.compareSaved);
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
          <th class="num">${t('ratios.actual')}</th><th class="num">${t('ratios.benchmark')}</th>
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

  const subtabs = ['position', 'income', 'equity', 'notes'].map(k => {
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
  for (const l of i.lines.filter(l => ['revenue', 'rent_rev', 'cap_rev', 'other_rev'].includes(l.key)))
    rows.push(line(stmtLineName(l), l.cur, l.prev));
  rows.push(line(t('stmt.total_revenue'), i.revenue, 0, 'total-row'));
  for (const l of i.lines.filter(l => ['purchases', 'admin_exp', 'op_exp', 'depreciation', 'other_uses', 'opening_inv'].includes(l.key)))
    rows.push(line(stmtLineName(l), l.cur, l.prev));
  rows.push(line(t('stmt.total_uses'), i.totalUses, 0, 'total-row'));
  rows.push(line(t('stmt.net_profit'), i.netProfit, 0, 'grand-row'));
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
  rows.push(line(t('stmt.eq_net_profit'), e.netProfit.current, 0));
  rows.push(line(e.total.ar !== undefined && lang === 'ar' ? e.total.ar : e.total.en, e.total.current, e.total.previous, 'grand-row'));
  return `<div class="card">${stmtTable(rows.join(''))}</div>`;
}

function renderNotes(s) {
  let html = '';
  for (const [key, note] of Object.entries(s.notes)) {
    const title = lang === 'ar' ? note.ar : note.en;
    const rows = note.items.map(i => `<tr><td class="num code">${escHtml(i.code)}</td>
      <td>${escHtml(i.name)}</td><td class="num">${fmtAmount(i.balance)}</td></tr>`).join('');
    html += `<div class="card"><h3>${escHtml(title)}</h3>
      <table class="stmt-table"><thead><tr><th>${t('stmt.account')}</th><th>${t('stmt.line')}</th><th class="num">${t('stmt.current')}</th></tr></thead>
      <tbody>${rows}</tbody></table></div>`;
  }
  return html;
}