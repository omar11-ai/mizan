---
doc: spec
status: approved
---

# Mizan (ميزان) — Technical Spec

Source: `prd.md` (all headings cited below), `scope.md` (The Unique Kernel, The POC Boundary).
Validated against large-scale trial-balance scenarios with hundreds of accounts (six-column layout: account no., name, previous balance, debit, credit, current balance). All bundled sample data is 100% synthetic — no proprietary figures anywhere in the repo.

## How This Works, In Plain Language

The whole app is **one HTML page plus JavaScript files in a folder** — open it in a browser, no server, no install. Everything happens in dad's browser; the numbers never leave his machine.

When he drops the Excel file on the upload zone, a library called SheetJS reads it the same way Excel does — it turns the sheet into a list of rows our code can walk through. Our parser then does three passes over those rows:

1. **Recognize the shape** — check the six expected Arabic column headers (ignoring extra spaces, so `الرصيد الحالي ` with its trailing space works), find the `المجموع` totals row at the bottom (empty account number), and read every account row.
2. **Build the family tree** — the account numbers are the tree: `1` is "الأصول" (the root), `11` is a child, `111` a grandchild, `1111` a bank-family leaf. An account is a **leaf** when no other account's number starts with it. Parents are display anchors only — we never add them up, or we'd count every number twice. (Verified on the synthetic samples and large-scale scenarios: the leaves under every parent add exactly to that parent's stated balance.)
3. **Map leaves to statement lines** — a mapping table (our own dictionary: "account numbers starting with `112` are العملاء / Receivables") assigns each leaf family to a line in one of the four statements. Anything the dictionary doesn't know isn't dropped — it goes to a visible "Other" line and is listed on the Overview so nothing disappears.

The app then: checks balance (the `المجموع` row: debit = credit, recomputed independently from raw leaf sums), applies the statement formulas, computes each ratio against its benchmark, draws the charts, and — for export — writes a new Excel workbook using a library called ExcelJS. The trick of the export: the numbers in the exported statements aren't typed-in values, they're **live Excel formulas** pointing back at cells in the workbook's own "Trial Balance" sheet — so when dad edits a figure in Excel, the statements, ratios and charts recalculate themselves, exactly like a workbook he'd have built by hand.

The browser is the only "computer" involved. The page works offline after the first load. Only one thing is ever remembered between visits: the language choice (AR/EN), on a browser "sticky note" called localStorage.

## The Core Journey Through the System

PRD ref: `prd.md > The Core Journey`.

1. **Arrival** — browser opens `index.html`. The app reads the language sticky note (default Arabic/RTL). Home view renders: drop zone, 3-step strip, Company/Period inputs, sample button. `prd.md > Language & Session`.
2. **Upload** — file drop → SheetJS `read()` → raw rows → `parseTrialBalance()` → error, or a validated TB object in memory → app switches to the Overview view. Invalid shape → bilingual error, stay on Home. `prd.md > Upload & Reading`.
3. **Validation & Overview** — the checks run (balance, hierarchy, unmapped leaves) and render as the checklist; the summary banner computes key figures, expense health, break-even revenue. This is the wow moment. `prd.md > Validation & Hierarchy`, `prd.md > Executive Summary & Break-even`.
4. **Review tabs** — the validated TB object feeds `buildStatements()` → four statements + notes; `computeRatios()` → ratio rows with status/issue/solution; charts render from the same computed object. Nothing re-reads the file. `prd.md > Statement Generation`, `prd.md > Ratios Table`, `prd.md > Charts`.
5. **Export** — "Download Excel" builds a fresh ExcelJS workbook: Trial Balance sheet (raw leaves+parents), Statements/Ratios/Charts sheets of live formulas referencing it, Settings sheet (benchmarks, unmapped mapping). One `.xlsx` download.
6. **Print** — each view is print-styled; every sheet and view carries the formal header (Company Name, Period, Report Title).

Data lives in one JavaScript object per session. Nothing is saved anywhere; "New File" resets to Home with everything cleared.

## Stack

No build step, no framework — the learner doesn't read large code files, so **many small files, one job each** beats a framework; everything runs by double-clicking `index.html`, and debugging happens in the browser's F12 console, not a toolchain.

| Piece | Choice | Why | Docs |
|---|---|---|---|
| Page structure | Plain HTML + CSS (`index.html`, `styles.css`) | No build step; works offline | [MDN HTML](https://developer.mozilla.org/en-US/docs/Web/HTML) |
| Logic | Modern vanilla JavaScript, ES modules (browser-native `<script type="module">`) | Zero toolchain; small files; async file reading is built in | [MDN JS modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules) |
| Charts | **Chart.js 4** | Print-safe, label-flippable on language toggle, free | https://www.chartjs.org/docs/v4/ |
| Excel read | **SheetJS (xlsx) community 0.20.x** | Reads `.xlsx` in the browser, handles the trailing-space header, string/number cells | https://docs.sheetjs.com/ |
| Excel write | **ExcelJS 4.4.x** | The reliable way to write **formulas** (not just values) + print page setup | https://github.com/exceljs/exceljs |
| i18n | A dictionary object per language (`src/i18n/ar.js`, `en.js`) | Full control of financial Arabic; instant flip; no library | — |
| Format & storage | GitHub (repo + GitHub Pages) | Free static hosting, matches required public repo | https://pages.github.com/ |

Versions to pin at install time (CDN or vendored `libs/` files — build Day 1 verifies which and records it in README). **Unverified note:** SheetJS's public npm registry publish is behind their own CDN — the build must check the working CDN/vendor URL for 0.20.x on Day 1. The POC loads the real file from disk in the browser, so ExcelJS is only needed as a script tag for the export, not on the server.

## Where It Runs and How Someone Tries It

- **Runtime:** any modern browser (Chrome/Edge latest — that's what dad uses). No server, no keys, no install.
- **Run it:** double-click `index.html`, or serve the folder (`npx serve .`) for the module-friendly version; the final method is decided on Day 1 and written in README (CDN modules work from `file://`, ES-module relative imports may not — that's exactly what Day 1 verifies).
- **Demo recording (for `6-ship`):** open the app → Arabic default → "Load Sample File" → walk the green validation checks, statements, ratios, charts → toggle to English → download the Excel workbook → show an edit in Excel recalculating statements. Record the screen. Sample file uses demo figures (hackathon T&Cs §16), never the real company numbers.
- **Optional deployment:** GitHub Pages (static, free). Decision recorded in build: at minimum the repo is public as required; Pages deploy if time allows. Local + video is sufficient for submission.

## Look and Feel

PRD ref: `prd.md > Look and Feel`, `scope.md > Inspiration & Identity`. Direction, not a design system.

- **Palette:** near-white paper background, deep navy header/ink, thin gray table rules, one accent (muted teal/green) for positives and headers; status colors green/amber/red only on badges and validation marks.
- **Typography:** Arabic-first — professional Arabic font stack (system Arabic fonts e.g. Segoe UI/Tahoma on Windows render Arabic cleanly; option to add "IBM Plex Sans Arabic" from Google Fonts if offline-first allows; Day 1 decides, offline wins over prettier). Numbers always LTR with thousands separators, even in RTL layout.
- **Density:** formal financial-report tables — right-aligned number columns, bold totals with top rules, alternating very subtle row tint. Not flashy, bank-document calm.
- **Print:** `@media print` — hide controls/nav, repeat header block, fit charts within page width, page margins.
- **Formal header block on every report surface:** Company Name (typed), Reporting Period (auto-extracted from filename when possible, editable), Report Title.

## Components

Each maps to a file in File Structure.

### Upload & File Reading — `upload.js`
Drag-and-drop + click-to-browse; reads the file as an ArrayBuffer; passes it to `tb-parse.js`. "Load Sample File" fetches `sample/ميزان-المراجعة-نموذجي.xlsx` (same structure, demo figures — clearly labeled as sample) and runs the identical pipeline. Shows a bilingual "reading…" state.
PRD ref: `prd.md > Upload & Reading`.

### Trial Balance Parser — `tb-parse.js` (the Day 1 build target)
Input: SheetJS worksheet. Steps (rules fully specified in **Parsing & Validation Rules** below): validate headers → extract rows → classify leaf vs parent → build tree → run checks → return a `TB` object. Emits a bilingual `ParseError` (expected columns named) for invalid files.
PRD ref: `prd.md > Upload & Reading`, `prd.md > Validation & Hierarchy`.

### Statement Engine — `statements.js`
Takes the `TB` object, applies the mapping table (`mapping.js`) leaf-families to statement lines, applies signs, performs the overdraft reclassification, and builds the four statement models + notes structures. Every line carries both current and previous amounts, feeding the YoY analysis (`yoy.js`). Cash Flow is indirect-method, computed from Income Statement lines + balance deltas (see **Formulas**).
PRD ref: `prd.md > Statement Generation`, and the Period-over-Period Comparison component below (dad's update).

### Period-over-Period Comparison (YoY) — `yoy.js` (new, dad's update)
For key statement lines (Financial Position sections and lines, key equity lines, key P&L lines): current vs previous value, variance (amount + %), a status, a plain-language reason, and a recommended solution — all in one row, same 1-to-1 philosophy as the ratios table. Thresholds and the analysis itself are deterministic rules, never AI. Details in **Period-over-Period (YoY) Analysis Rules**.
PRD refs: `prd.md > Statement Generation`, `prd.md > Ratios Table — 1-to-1 issue/solution` (shared row philosophy), dad's update (see Decisions).

### Executive Summary & Break-even — `summary.js`
Key figures, expense health verdict, break-even revenue computation and gap display.
PRD ref: `prd.md > Executive Summary & Break-even`.

### Ratio Engine — `ratios.js`
Computes ~10 ratios from statement outputs, evaluates against benchmarks (`DEFAULT_BENCHMARKS` in `settings.js`), picks status, and pairs each ratio with its specific issue text and recommended solution text (bilingual, templated by status and value). Division by zero → "n/a" state.
PRD ref: `prd.md > Ratios Table — 1-to-1 issue/solution`.

### Charts — `charts.js`
Chart.js instances for asset composition, revenue vs expenses, ratios vs benchmark; destroyed and re-created on language toggle (labels flip) and on theme-print. Print-safe sizes.
PRD ref: `prd.md > Charts`.

### Views & Navigation — `views.js`, `app.js`
`app.js` is the conductor: holds the session state object, wires upload → parse → statements → ratios → render. `views.js` renders each tab from the computed models and re-renders on language toggle. Top bar after upload: file name, AR/EN toggle, Download Excel, New File (resets all state). `home.js` handles the pre-upload view + Company/Period inputs + filename date auto-extraction.
PRD refs: `prd.md > Screens and Layout`, `prd.md > Language & Session`, `prd.md > States and Boundaries`.

### Language — `i18n/` + `lang.js`
`ar.js` and `en.js` dictionaries keyed like `app.title`, `stmt.cash`, `ratio.current_ratio.name/issue_good/issue_bad`… `lang.js` sets `document.documentElement.dir/lang`, persists choice to localStorage, triggers full re-render. Numbers formatted `Intl.NumberFormat('en-US')` (Western digits, thousands separators) in both languages — one numeral format is a settled PRD decision.
PRD ref: `prd.md > Language & Session`.

### Excel Export — `excel-export.js` (ExcelJS)
Builds the workbook: `Trial Balance` sheet → `Statements` → `Ratios` → `Charts` (native Excel charts) → `Settings`. Every derived figure is a formula referencing the Trial Balance / Settings sheets, so edits cascade (strategy detailed in **ExcelJS Export Formula Strategy**). Formal header block and print page setup on every sheet.
PRD ref: `prd.md > Excel Export`.

## Data Model

One session object in memory (`app.js`); everything below is derived from it, nothing persists except language.

```
Session {
  lang: 'ar' | 'en'              // persisted in localStorage key 'mizan_lang'
  company: string                // typed on Home, per-session
  period: string                 // typed or auto-extracted from filename (e.g. "2026-11-30")
  fileName: string
  tb: TB | null                  // null until upload succeeds
}

TB {
  rows: Row[]                    // account rows in sheet order
  leaves: Row[]                  // computed: no other code starts with this code
  parents: Row[]                 // 87 rows
  childrenOf: Map<code, Row[]>   // direct children (next-existing code length)
  totalDebit, totalCredit        // from المجموع row (NaN/empty code)
  checks: {
    balanced: boolean
    hierarchyMismatches: { code, name, leafSum, statedBalance }[]   // tol 0.01
    unmappedLeaves: { code, name, balance }[]                      // after mapping applied
  }
}

Row { code: string, name: string, prev: number, debit: number, credit: number, balance: number }

Statements {
  position:  { sections: { currentAssets, nonCurrentAssets, currentLiabilities, nonCurrentLiabilities, equity }[], ... }
  income:    { revenue, otherRevenue, purchases, adminExpenses, operatingExpenses, depreciation, netProfit }
  equity:    { capital, reserves, retained, priorAdjustments, netProfit, total }
  cashflow:  { netProfit, adjustments: { depreciation, receivablesΔ, payablesΔ, inventoryΔ... }, operating, investing, financing, netChange }
  notes:     { lineKey: string → leaf rows (code, name, balance) }[]
}
// Every statement line object carries BOTH periods:
Line { key, nameAr, nameEn, current: number, previous: number }

YoY {
  rows: {
    lineKey, name (AR/EN), current, previous,
    varianceAbs, variancePct,            // previous==0 → pct shown as "—"
    status: 'ok' | 'watch' | 'issue' | 'new' | 'n/a',
    reasonAr/En, solutionAr/En,          // from rule table, with top-mover leaf(s) named
    topMovers: { code, name, change }[]  // evidence behind the reason
  }[]
  settings: { watchPct: 10, issuePct: 30, materialAmount }   // editable in Settings
}
```

Sign convention (from the real file): assets/expenses/purchases leaves carry **positive** balances; liabilities, equity, and revenues carry **negative** balances. The engine flips liability/equity/revenue signs for display, and notes exceptions (negative asset leaves like the overdrawn bank).

Where each number lives: file → SheetJS rows → `TB` (once) → `Statements` → ratios → views/export, all in memory for the session. Leaving and returning: gone (by design). PRD ref: `prd.md > States and Boundaries` (persistence = language only).

## Parsing & Validation Rules

Implements `prd.md > Upload & Reading` and `prd.md > Validation & Hierarchy`. Verified against the real file.

1. **Header validation** — sheet 1; first row must contain, after trimming all whitespace: `رقم الحساب`, `اسم الحساب`, `الرصيد السابق`, `مدين`, `دائن`, `الرصيد الحالي` (trailing-space tolerant). Missing → bilingual error listing expected columns; stay on Home. Extra empty column(s) (real file has a 7th) are ignored.
2. **Row extraction** — rows where name is present. `المجموع` row (empty/NaN code, name `المجموع`) is captured as the balance check, never an account. Numeric cells: strings like `"-8554810.19"` and numbers both parsed via `Number(String(v).replace(/,/g,'').trim())` with `NaN→0` fallback and a parse-warning count surfaced in the checklist.
3. **Leaf/parent classification** — code as trimmed string. A row is a **parent** if any other row's code `startsWith` it, else a **leaf**. (Typical layouts: hundreds of leaves across code lengths 1–9.) Every figure is aggregated from leaves only.
4. **Hierarchy verification** — for each parent: sum of balances of all leaves under it vs the parent's stated balance, tolerance ±0.01. On the validated scenarios: all parents pass. Mismatches listed with the exact account (code + name + both values) and processing continues with a warning.
5. **Balance check** — المجموع row debit == credit (recomputed independently from raw leaf sums). Failure = red flag with both totals; statements still generated (PRD state).
6. **Signed/contra balances** — the engine treats a leaf's sign per its top-level family (1 assets, 2 liabilities, 3 equity, 4 revenues, 5 uses, 6 closing) but reclassifies anomalous leaves: a negative leaf under cash/banks (`111*`, e.g. an overdrawn bank leaf) moves to "Bank overdrafts (سحوبات على المكشوف)" under current liabilities, flagged in notes. Same rule for negative cash-box leaves. Other anomalous-sign leaves (e.g. debit-balance creditor) are listed in the validation checklist but kept in their family.
7. **Unmapped leaves** — leaves matching no mapping rule are parked in that statement's "Other / أخرى" line, and listed with code, name, and amount on Overview. The mapping table matches by **code-prefix** first (robust to leaf-code changes), with exact-code overrides.
8. **Zero families** — rows with 0 balance are kept in the tree (notes completeness) but produce no statement noise.

## Statement & Ratio Formulas

All amounts from leaf aggregation; sign-flipped per convention above. Netting of contra accounts (e.g. مجمع الاهلاك accumulated depreciation 213*, negative assets) is applied inside asset line formulas — real file: accumulated depreciation −408,608.84 nets against fixed assets.

**Income Statement** (`41*` + `42*` revenue, negative → flip): `Net profit = Revenue + Other revenue − Purchases (51) − Admin & general expenses (521) − Operating expenses (522) − Depreciation (53, currently 0 in file)`. Family 6 (closing inventory accounts, all zero) contributes 0 this period; kept in notes.

**Statement of Financial Position**: assets = leaves under `1` (split current `11*` / non-current `12*` at level-2), liabilities = `2*` (current `21*` / non-current `22*`), equity = `3*` (capital 311, reserves 313, retained 312, prior-year adjustments 314) **plus current-period net profit** from the Income Statement. Balance identity checked: assets = liabilities + equity (appears in the validation checklist). Rare liability-family leaves (e.g. investment-loss commitments) stay in non-current liabilities with a note.

**Changes in Equity**: opening capital + reserves + retained result + prior adjustments, add current net profit, total = closing equity (ties to Position statement).

**Period-over-Period (YoY) Analysis Rules** (dad's update; implements the component above):
Every key statement line gets a comparison row: `Line | Current (الرصيد الحالي) | Previous (الرصيد السابق) | Variance | % | Status | Reason | Solution`.
- **Data source:** the previous period is the file's own `الرصيد السابق` column — no second file needed. On the real file, balance-sheet groups carry real prior-period balances (e.g. assets 173.9M → 179.3M), while P&L accounts (4/5/6 families) open the year at zero — their "previous" value is the year-opening figure, so P&L YoY rows are marked `new` when previous = 0, not treated as a suspicious jump.
- **Status thresholds (deterministic, editable in Settings):** variance % within ±10% → `ok` (no flag); 10–30% → `watch` (amber); beyond 30% → `issue` (red); previous = 0 and current ≠ 0 → `new`; both zero → `n/a`. Amount materiality floor: variances below 0.5% of total assets are never flagged, so noise stays noise. Scenario check: receivables flipping credit → debit, or a large investment line being fully divested, flags as `issue` — correct behavior, those are material movements a director must see.
- **Reason (deterministic explanation, not AI):** for any `watch`/`issue` row, decompose the line's variance into its leaf-level changes and name the **top movers** (leaf code + name + amount). Example the rule will produce: "Receivables moved from a credit balance of 1.51M to a debit balance of 1.01M; largest single contributor: account 112xxxx (name), +2.5M." Plus per-line context phrases (bilingual) from a fixed phrase table keyed by line type and direction (e.g. "liability decreased materially — check repayments schedule").
- **Solution:** paired recommendation from a fixed per-line-type phrase table (e.g. receivables jump → "review collection policy and aging; verify the new debtor balances"), shown in the same row — 1-to-1, never a detached list.
- **Where it appears:** a YoY column pair + expandable flag on the statements themselves; a full YoY analysis section on the Overview tab; a **Comparison sheet** in the Excel export, formula-driven the same way as Statements (variance cells are `=C−D` formulas; status cells are `IF` formulas against Settings threshold cells, so dad can tune thresholds in Excel and watch flags re-grade).

**Cash Flow (indirect, simplified)**: start from net profit; add back depreciation; adjust for working-capital deltas (receivables `112*`, inventory `116*`+`117*`, prepayments `1152`, suppliers `211*`, accrued `212*`, VAT net `2124` − `1154`) — deltas computed vs **الرصيد السابق (previous balance column)**, which the file provides; investing = non-current-asset balance change; financing = loan + equity change. Deltas are the reason the parser keeps the previous-balance column.

**Ratios (~10, each with default benchmark, status bands, issue text, solution text — all bilingual, benchmarks editable):**

| Ratio | Formula | Default benchmark |
|---|---|---|
| Current ratio | Current assets / current liabilities | ≥ 1.5 |
| Quick ratio | (Current assets − inventory − prepayments) / current liabilities | ≥ 1.0 |
| Cash ratio | (Cash + banks) / current liabilities | ≥ 0.2 |
| Debt-to-equity | Total liabilities / equity | ≤ 2.0 |
| Gross margin | (Revenue − purchases) / revenue | ≥ 25% |
| Net margin | Net profit / revenue | ≥ 5% |
| Return on equity | Net profit / equity | ≥ 8% |
| Expense-to-revenue | Total expenses / revenue | ≤ 80% |
| Collection period (days) | Receivables / revenue × 365 | ≤ 90 days |
| Break-even coverage | Revenue / fixed-cost break-even revenue | ≥ 1.2 |

**Break-even revenue** (board indicator): fixed costs = admin & general expenses (521) + depreciation (53); break-even revenue = fixed costs / gross margin ratio (falling back to fixed costs / (1 − expense-to-revenue) when margin is unreliable); banner shows required revenue vs current revenue and the gap, with plain-language health text.

Status bands: green = meets benchmark; amber = within 20% of it; red = beyond; "n/a" when a divisor is zero (PRD state). The ratio list and exact benchmarks remain adjustable via the Settings sheet per `prd.md > Open Questions` (dad's line-item list refines mappings, not this table's shape).

## ExcelJS Export Formula Strategy

Implements `prd.md > Excel Export`. Verification criterion: open in real Excel, change one Trial Balance figure, statements/ratios recalculate.

Workbook sheets, in order:

1. **Trial Balance** — one row per account (leaves and parents), columns: code, name, previous, debit, credit, **current balance as live cell**. Balance column formula: `=prev+debit-credit` per row (matches the file's convention; verified on real rows). The `المجموع` row is `=SUM(leaf rows' debit)` and `=SUM(leaf rows' credit)` — sums **only leaf-row cells**, never parents. Named ranges or fixed ranges per leaf row set are computed at build time (leaf row indices are known then).
2. **Settings** — company name, period, language, benchmarks (one editable cell each), and the unmapped-leaves mapping list (leaf code → statement line, editable). Every downstream sheet references these cells (e.g. `Settings!C5`), never hardcoded values.
3. **Statements** — every statement line is a `SUM` over Trial Balance leaf-row balance cells of the mapped account ranges (e.g. receivables = `=SUM('Trial Balance'!F12:F18)` — ranges built at export time from the mapping's leaf sets), with sign flips as `=−SUM(...)`; each line has **both current and previous columns** (`prev` column of Trial Balance summed the same way); overdraft reclassification is live: the overdraft line pulls the `MIN(0, SUM(cash leaves))` style formula; totals are `=SUM(line cells)`; equity includes net profit cross-referenced from the income block on the same sheet. This is the whole point: edit any Trial Balance debit/credit → balance → statement line → total chain recalculates.
3b. **Comparison (YoY)** — one row per key line: current cell (reference to Statements), previous cell (reference to Statements), variance `=current−previous`, % `=IF(previous=0,"—",variance/ABS(previous))`, status `=IF` chain against Settings threshold cells, reason and solution text via `IF` on status with top-mover account names baked as text (the decomposition evidence). Dad edits a Trial Balance figure → comparison, variance, and status re-grade live in Excel.
4. **Ratios** — each actual-value cell is a formula referencing Statements cells and Settings benchmark cells; Status uses `IF(...)` text formulas so it flips in Excel too; issue/solution text columns use `IF(status=…)` per language selected in Settings.
5. **Charts** — native ExcelJS charts (bar: asset composition; column: revenue vs expenses; bar: ratio actual vs benchmark) bound to the Statements/Ratios cell ranges — so they recalc too.
6. Every sheet: formal header block (Company Name from Settings cell, Period, Report Title), print page setup (`portrait`, fit-to-width, repeat header rows), RTL sheet view when Arabic selected.

ExcelJS writes formulas as `{ formula: '...' }` cell values — values aren't cached, so cells show results the moment Excel opens and calculates (ExcelJS does support writing cached results; if cells appear blank until recalc in some viewers, that's the known tradeoff — Excel proper recalculates on open, which is the criterion that matters). Arabic sheet names work in ExcelJS; test on Day 2 of export build and fall back to English sheet names with Arabic headers if any viewer chokes.

## File Structure

```
hackthon/
├── index.html                  # the whole app: drop zone, tabs, top bar (one page)
├── styles.css                  # RTL/LTR, print styles, report tables, badges
├── libs/                       # vendored Chart.js / SheetJS / ExcelJS (or CDN pins — decided Day 1)
├── sample/
│   └── نموذج-ميزان-المراجعة.xlsx   # same structure as real file, DEMO figures (labeled)
├── src/
│   ├── app.js                  # conductor: session state, pipeline wiring, New File reset
│   ├── home.js                 # pre-upload view, Company/Period inputs, filename date extraction
│   ├── upload.js               # drag-drop/click/sample file reading
│   ├── tb-parse.js             # Day 1 target: parser + leaf/parent + validation checks
│   ├── mapping.js              # account-code-prefix → statement line mapping table (bilingual line names)
│   ├── statements.js           # four statements + notes + sign/reclass rules (current + previous per line)
│   ├── yoy.js                  # period-over-period analysis: variance, status, reason (top movers), solution
│   ├── summary.js              # key figures, expense health, break-even
│   ├── ratios.js               # ratio definitions, benchmarks, status, issue/solution text
│   ├── charts.js               # Chart.js rendering (AR/EN)
│   ├── excel-export.js         # ExcelJS workbook builder (live formulas)
│   ├── format.js               # number formatting, thousands separators
│   ├── views.js                # render each tab from models, re-render on language toggle
│   ├── lang.js                 # AR/EN switch, localStorage, dir/lang attributes
│   ├── i18n/
│   │   ├── ar.js               # Arabic UI + report + ratio text dictionary
│   │   └── en.js               # English dictionary
├── (local workbooks)                  # user inputs (stay local, NEVER committed/published)
├── devpost/                    # learning workspace (profile, scope, prd, spec)
└── README.md                   # how to run, what it is, privacy statement
```

**Git rule (privacy, critical):** the real file and the company's numbers never go to the public repo — `.gitignore` excludes `*.xlsx` except the clearly-labeled sample; the demo video and sample file use demo figures.

## External Services and Dependencies

None at runtime — that's the product's identity (scope > Explicitly Cut: no backend, no AI, no network calls after load). The only externals are:

- **SheetJS (xlsx)** — client-side library, vendored or CDN. Docs: https://docs.sheetjs.com/ (verify 0.20.x distribution link on Day 1 — their npm publish situation is nonstandard).
- **ExcelJS 4.4.x** — client-side writing, script tag. Docs: https://github.com/exceljs/exceljs. Version unverified against current release; pin whatever installs cleanly on Day 1.
- **Chart.js 4** — client-side charts. Docs: https://www.chartjs.org/docs/v4/.
- **GitHub + GitHub Pages** (optional) — public repo (required for submission), free static hosting. No keys, no cost.

## Important Failure Modes

PRD ref: `prd.md > States and Boundaries`.

- **Wrong/invalid file uploaded** → bilingual error naming the expected six columns, app stays on Home, nothing crashes. (Also handles: multiple sheets → we read sheet 1; column order variations → we match headers by name, not position.)
- **Unbalanced or mismatched trial balance** → red flag with both totals / specific account, processing continues so dad can still inspect statements — the app never hides the problem or refuses.
- **Zero divisors in ratios / zero revenue** → "n/a" cells instead of `NaN`/Infinity; break-even banner switches to the "fixed costs cannot be covered" plain-language state.
- **Excel export opens with empty-looking formula cells** (viewer-specific, formulas without cached values) → real Excel recalculates on open (that's the criterion); README notes it; if needed, cache computed values into the formula cells at export time.

## What Was Simplified and Why

- **No framework, no build step** instead of React/Vite — the learner doesn't read large code files; many small plain-JS files keep every piece debuggable in the browser and deployment is a static folder. A framework would add a toolchain that helps only at scales this POC never reaches.
- **Code-prefix mapping table in one JS file** instead of a database or a UI-driven mapping editor — the mapping is read-mostly, refined when dad's standard line-item list arrives; the exported Settings sheet already gives editability where it matters (in Excel). In-app mapping UI stays a later enhancement (PRD agrees).
- **Simplified indirect cash flow** (net profit + adjustments + 3 buckets) instead of a full IAS 7 presentation — dad's board need is the shape and totals, not disclosure compliance.
- **Sample file = real structure with fabricated figures** instead of bundled real data — required by hackathon T&Cs §16; the kernel (parsing, validation, formulas) runs identically on both.
- **Static sum-range formulas in the export** (ranges fixed at export time from the known leaf rows) instead of fully dynamic Excel named-range indirection — simpler formulas dad can actually read in Excel; the mapping-to-row structure only changes when the file structure changes, which means a re-upload anyway.

## Decisions and Open Issues

**Learner-confirmed decisions (from scope/PRD conversation):** static client-side app with no backend/AI (scope core), Arabic-default bilingual with localStorage (PRD), ratios as a table with 1-to-1 issue/solution (PRD), validation+overview as landing view (PRD), break-even indicator included (PRD), benchmarks default + user-overridable (PRD), sample file with demo figures (PRD), GitHub Pages deployment direction (scope/PRD). **Dad's mid-spec update (learner relayed):** current-vs-previous comparison with issue/reason/solution on key statement lines — added as the YoY component; scope's "multi-year comparatives deferred" is superseded for this narrower case (single extra column pair from the file's own previous-balance column — no column-model change across every statement, which is what made full multi-year out of scope).

**Derived implementation decisions** (agent, from the learner's constraints — flagged for review, change any of them): plain vanilla-JS architecture over a framework (rationale above); SheetJS for read + ExcelJS for write (only reliable browser pair for read-anything + write-formulas); Chart.js for charts; code-prefix mapping strategy; vendored-vs-CDN decided by an offline-first Day 1 check.

**Learner uncertainty discussed:** how the "live formula" export actually works — clarified in this conversation: the exported statements reference Trial Balance cells with Excel `SUM` formulas instead of pasted values, so Excel itself recalculates everything when a master figure is edited (this is also the export verification criterion in `prd.md > Excel Export`). Will be confirmed for real the first time we open an exported workbook in Excel and watch an edit cascade.

**Open items (carried, non-blocking):** dad's standard line-item list → refines `mapping.js` mappings only (PRD Open Question); exact ratio set/benchmarks → final values confirmed from standard conventions during build, editable in Settings (PRD Open Question); SheetJS/ExcelJS exact distribution URLs → verify on Day 1 of build.
