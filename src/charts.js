// Charts tab: asset composition, revenue vs expenses, ratios vs benchmarks.
// Chart.js instances are destroyed and re-created on language toggle (labels
// flip) — spec.md > Components (Charts). Print-safe sizes via CSS.

let chartInstances = [];

function destroyCharts() {
  chartInstances.forEach(c => { try { c.destroy(); } catch (e) {} });
  chartInstances = [];
}

// Executive palette (round 13): deep navy, muted teal, soft coral, slate —
// cohesive, print-safe, high contrast on white.
const CHART_COLORS = [
  '#1E293B', '#0F766E', '#DC2626', '#64748B', '#334155',
  '#0D9488', '#B91C1C', '#475569', '#134E4A', '#7F1D1D',
];

// White background plugin (snapshot rendering): Chart.js canvases are
// transparent by default; Excel shows them on a white sheet but faint text
// reads badly. Paint solid white + a subtle border before every draw.
const INK = '#0F172A'; // high-contrast dark text
const WHITE_BG = {
  id: 'whiteBg',
  beforeDraw(chart) {
    const { ctx } = chart;
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, chart.width, chart.height);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, chart.width - 1, chart.height - 1);
    ctx.restore();
  },
};

// Value labels plugin: bold dark numbers on/above bars, so each chart is
// self-explanatory without a magnifier.
const VALUE_LABELS = {
  id: 'valueLabels',
  afterDatasetsDraw(chart, args, opts) {
    if (!opts || !opts.enabled) return;
    const { ctx } = chart;
    ctx.save();
    ctx.font = 'bold 12px "Segoe UI", Tahoma, sans-serif';
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    for (const meta of chart.getDatasetMeta(0).data) {
      const v = meta.$context.parsed && (meta.$context.parsed.y !== undefined
        ? meta.$context.parsed.y : meta.$context.parsed);
      if (v === null || v === undefined || !Number.isFinite(v)) continue;
      const fmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
      const label = opts.fmt ? opts.fmt(v) : fmt.format(v);
      const horizontal = chart.options.indexAxis === 'y';
      const x = horizontal ? meta.x + 6 : meta.x;
      const y = horizontal ? meta.y : meta.y - 6;
      ctx.textAlign = horizontal ? 'left' : 'center';
      ctx.fillText(label, x, y);
    }
    ctx.restore();
  },
};

function renderChartsView(state) {
  destroyCharts();
  return `
    <div class="report-header">
      ${state.company ? `<div class="company">${escHtml(state.company)}</div>` : ''}
      <div class="title">${t('charts.title')}</div>
      ${state.period ? `<div class="period">${escHtml(state.period)}</div>` : ''}
    </div>
    <div class="charts-grid">
      <div class="card chart-card"><h3>${t('charts.asset_mix')}</h3>
        <canvas id="chart-assets" data-testid="chart-assets"></canvas></div>
      <div class="card chart-card"><h3>${t('charts.rev_exp')}</h3>
        <canvas id="chart-revexp" data-testid="chart-revexp"></canvas></div>
      <div class="card chart-card"><h3>${t('charts.ratio_bench')}</h3>
        <canvas id="chart-ratios" data-testid="chart-ratios"></canvas></div>
    </div>`;
}

// Called after the HTML above is inserted into the DOM.
// Shared chart configs (round 11 completion): one source for the on-screen
// charts and the Excel snapshot renders.
function buildChartConfigs(state, isArOverride) {
  const s = state.statements;
  const p = s.position;
  const k = state.summary.keyFigures;
  const isAr = isArOverride !== undefined ? isArOverride : lang === 'ar';
  const fmt0 = v => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(v);
  const fmtM = v => new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(v);

  // shared font spec: bold, dark, readable in print
  const inkFont = { family: '"Segoe UI", Tahoma, sans-serif', size: 13, weight: 'bold' };
  const titleFont = { family: '"Segoe UI", Tahoma, sans-serif', size: 16, weight: 'bold' };

  const assetLines = p.lines.filter(l =>
    ['cash','banks','receivables','wip','inventory','inv_re','inv_funds','fixed_assets','inv_lt','other_lt'].includes(l.key));

  const configs = {
    'chart-assets': {
      type: 'doughnut',
      data: {
        labels: assetLines.map(l => isAr ? l.ar : l.en),
        datasets: [{ data: assetLines.map(l => Math.max(0, l.cur)), backgroundColor: CHART_COLORS,
          borderColor: '#FFFFFF', borderWidth: 2 }],
      },
      options: {
        responsive: false, maintainAspectRatio: false, animation: false,
        cutout: '58%',
        plugins: {
          legend: { position: 'right', rtl: isAr, textDirection: isAr ? 'rtl' : 'ltr',
            labels: { color: INK, font: inkFont, padding: 10 } },
          title: { display: true, text: isAr ? 'تركيبة الأصول (بالريال)' : 'Asset Composition (SAR)',
            color: INK, font: titleFont, padding: { top: 8, bottom: 12 } },
          tooltip: { enabled: false },
        },
      },
      plugins: [WHITE_BG],
    },
    'chart-revexp': {
      type: 'bar',
      data: {
        labels: [t('summary.key_revenue'), t('summary.key_expenses'), t('stmt.net_profit')],
        datasets: [{ data: [k.revenue, k.totalExpenses, s.income.netProfit],
          backgroundColor: ['#0F766E', '#DC2626', '#1E293B'],
          borderColor: '#FFFFFF', borderWidth: 1, barPercentage: 0.6 }],
      },
      options: {
        responsive: false, maintainAspectRatio: false, animation: false,
        plugins: {
          legend: { display: false },
          title: { display: true, text: isAr ? 'الإيرادات مقابل المصروفات (بالريال)' : 'Revenue vs Expenses (SAR)',
            color: INK, font: titleFont, padding: { top: 8, bottom: 12 } },
          tooltip: { enabled: false },
          valueLabels: { enabled: true, fmt: fmt0 },
        },
        scales: {
          y: { ticks: { callback: fmt0, color: INK, font: inkFont },
            grid: { color: '#E2E8F0' } },
          x: { ticks: { color: INK, font: inkFont }, grid: { display: false } },
        },
      },
      plugins: [WHITE_BG, VALUE_LABELS],
    },
  };

  const rows = state.ratios.filter(r => r.actual !== null && Number.isFinite(r.actual));
  configs['chart-ratios'] = {
    type: 'bar',
    data: {
      labels: rows.map(r => isAr ? r.ar : r.en),
      datasets: [
        { label: t('ratios.actual'), data: rows.map(r => ratioNormalized(r)),
          backgroundColor: rows.map(r => r.status === 'ok' ? '#0F766E' : r.status === 'watch' ? '#B45309' : '#DC2626'),
          borderColor: '#FFFFFF', borderWidth: 1 },
        { label: t('ratios.benchmark'), data: rows.map(() => 1),
          backgroundColor: 'rgba(30,41,59,0.25)', borderColor: '#FFFFFF', borderWidth: 1 },
      ],
    },
    options: {
      indexAxis: 'y',
      responsive: false, maintainAspectRatio: false, animation: false,
      plugins: {
        legend: { rtl: isAr, textDirection: isAr ? 'rtl' : 'ltr',
          labels: { color: INK, font: inkFont } },
        title: { display: true,
          text: isAr ? 'النسب مقابل المعايير (1.0 = عند المعيار)' : 'Ratios vs Benchmarks (1.0 = at benchmark)',
          color: INK, font: titleFont, padding: { top: 8, bottom: 12 } },
        tooltip: { enabled: false },
        valueLabels: { enabled: false },
      },
      scales: {
        x: { ticks: { callback: fmtM, color: INK, font: inkFont },
          grid: { color: '#E2E8F0' } },
        y: { ticks: { color: INK, font: { ...inkFont, size: 12 } }, grid: { display: false } },
      },
    },
    plugins: [WHITE_BG],
  };
  return configs;
}

function mountCharts(state) {
  if (typeof Chart === 'undefined') return;
  destroyCharts();
  const configs = buildChartConfigs(state);
  for (const [id, cfg] of Object.entries(configs)) {
    const el = document.getElementById(id);
    if (el) chartInstances.push(new Chart(el, cfg));
  }
}

// normalize ratio to benchmark=1 (direction aware): >1 means "better than benchmark"
function ratioNormalized(r) {
  if (r.actual === null || !r.benchmark) return 0;
  const defs = (typeof RATIO_DEFS !== 'undefined' ? RATIO_DEFS : null);
  const list = defs || (typeof require !== 'undefined' ? require('./ratios.js').RATIO_DEFS : []);
  const dir = (list.find(d => d.key === r.key) || {}).dir;
  if (dir === 'up') return r.actual / r.benchmark;
  return r.benchmark / (r.actual || 1e-9); // down-is-better: benchmark/actual
}

// Chart snapshots (round 11 completion): render each chart offscreen at
// print resolution and return PNG data URLs for embedding in the Excel
// export. Runs on demand at download time; nothing persists.
const SNAPSHOT_SPECS = [
  { id: 'chart-assets', w: 900, h: 500 },
  { id: 'chart-revexp', w: 900, h: 500 },
  { id: 'chart-ratios', w: 900, h: 600 },
];

function chartSnapshots(state) {
  if (typeof Chart === 'undefined' || !document) return [];
  const out = [];
  const configs = buildChartConfigs(state);
  const temp = document.createElement('div');
  temp.style.cssText = 'position:fixed;left:-9999px;top:0;width:0;height:0;overflow:hidden;';
  document.body.appendChild(temp);
  try {
    for (const spec of SNAPSHOT_SPECS) {
      const canvas = document.createElement('canvas');
      canvas.width = spec.w; canvas.height = spec.h;
      temp.appendChild(canvas);
      // render the shared config onto this offscreen canvas
      const cfg = configs[spec.id];
      if (cfg) {
        const chart = new Chart(canvas, cfg);
        chart.draw();
        out.push({ id: spec.id, dataUrl: canvas.toDataURL('image/png') });
        chart.destroy();
      }
    }
  } finally {
    temp.remove();
  }
  return out;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { renderChartsView, mountCharts, ratioNormalized, destroyCharts, chartSnapshots };
}
