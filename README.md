# MIZAN · ميزان

**Bilingual (Arabic/English) financial reporting engine — from a trial balance to a bank-ready reporting package, entirely in the browser.**

محرّك تقارير مالية ثنائي اللغة (عربي/إنجليزي): يحوّل ميزان المراجعة إلى حزمة تقارير جاهزة للبنك — بالكامل داخل المتصفح.

---

## What it does

Drop a standard six-column trial balance `.xlsx` (account no. · name · previous balance · debit · credit · current balance) and MIZAN produces, with zero network calls:

1. **Validation & Executive Overview** — balance check recomputed from raw leaf sums, parent/leaf hierarchy verification, key figures, expense-health call-out, and a break-even revenue banner.
2. **The four statements** — Financial Position, Income Statement, Changes in Equity, Cash Flow — plus Notes with leaf-level breakdowns. Sign-correct, with automatic bank-overdraft reclassification under current liabilities.
3. **Ratios table** — each row pairs the ratio with its formula, actual, benchmark, status badge, the specific issue found, and the recommended solution.
4. **Period-over-period analysis** — current vs. previous with deterministic status thresholds, top-mover reasons, and paired solutions.
5. **Charts** — asset composition, revenue vs. expenses, ratios vs. benchmarks; bilingual labels.
6. **Formula-driven Excel export** — the downloaded workbook chains live Excel formulas back to the Trial Balance sheet, so editing one master figure recalculates statements, ratios, and charts inside Excel.

## Privacy by architecture

Everything runs client-side. No backend, no accounts, no AI APIs, no telemetry — the file is parsed in the browser and never leaves the machine. Only the language preference persists (localStorage).

## Data provenance (hackathon compliance)

All sample data in this repository is **100% synthetic**, generated for a fictional company:

> شركة الأفق للتجارة العامة — Horizon General Trading Co.

The bundled samples (`sample/`) use a generic standard chart of accounts (Cash, Receivables, Inventory, Equipment, Payables, Capital, Sales Revenue, Operating Expenses…) with perfectly balanced fabricated figures. The engine was **validated against large-scale trial-balance scenarios with multiple hundreds of accounts** during development, but no proprietary data, real company names, or real figures exist in the codebase, samples, tests, documentation, or git history. `.gitignore` excludes all local `*.xlsx` files except the bundled synthetic samples.

## The stress sample

`sample/ميزان-اختبار-الحدود-STRESS.xlsx` deliberately exercises edge cases: an overdrawn bank leaf, zero current liabilities (ratio zero-divisors), threshold-boundary variances (exactly +10% and +30%), a credit-negative asset leaf, and a deliberately unbalanced book (debits ≠ credits) that must raise a red flag without crashing.

## Regenerating the samples

```bash
node tools/make-sample.mjs    # rebuilds sample/ميزان-نموذجي-DEMO.xlsx
node tools/make-stress.mjs    # rebuilds sample/ميزان-اختبار-الحدود-STRESS.xlsx
node tools/verify-suite.mjs   # full regression suite (parse → statements → export → verification)
```

The generators build from `tools/synthetic-coa.mjs` — a self-contained fictional chart of accounts. No real workbook is ever read.

## Stack & layout

Plain HTML/CSS/JavaScript, fully client-side. SheetJS (parse), ExcelJS (export), Chart.js (charts) — all vendored in `libs/`, no CDN at runtime.

```
├── index.html            # app shell
├── src/
│   ├── tb-parse.js       # parser + hierarchy validator (pure logic)
│   ├── mapping.js        # account-code prefix → statement line rules
│   ├── statements.js     # statement engine (sign flips, reclassification)
│   ├── summary.js        # executive summary + break-even
│   ├── ratios.js         # ratio engine with status bands
│   ├── yoy.js            # period-over-period analysis
│   ├── charts.js / native-charts.js
│   ├── excel-export.js   # formula-driven ExcelJS export
│   ├── verification.js   # independent recomputation checks
│   └── i18n/             # AR/EN UI strings
├── sample/               # 100% synthetic bundled samples
├── tools/                # sample generators + regression suite (dev-only)
└── libs/                 # vendored SheetJS / ExcelJS / Chart.js / JSZip
```

## Run it

Static site — serve the folder and open it:

```bash
npx serve .        # or any static file server
```

Then drag a trial balance `.xlsx` onto the drop zone (or click "Load Sample File").

## License

Hackathon project — all sample data synthetic; see Data provenance above.
