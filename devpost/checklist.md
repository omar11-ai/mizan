---
doc: checklist
status: approved
---

# Build Checklist

Build mode: fast (learner-chosen; checkpoints after slice 2, slice 8 Excel verification, and final review)

## Slices

- [x] **1. Trial balance parser + hierarchy validator, proven on synthetic sample data**
  Becomes usable: A tiny test page where dropping the synthetic sample workbook parses it and prints the validation report: account rows counted, leaves / parents split, balance check green on both sides, all parents pass leaf-sum verification, المجموع excluded from accounts, negative-bank leaves flagged for overdraft reclassification.
  Why now: This is the unique kernel — every statement, ratio, YoY row, and export cell flows from the validated TB object. Risk-first: if the parse of a large trial balance is wrong, everything downstream is wrong.
  PRD ref: `prd.md > Upload & Reading`, `prd.md > Validation & Hierarchy`
  Spec ref: `spec.md > Components` (Upload & File Reading, Trial Balance Parser), `spec.md > Parsing & Validation Rules`, `spec.md > Data Model`, `spec.md > File Structure`
  Build: Project scaffold (index.html + styles.css + src/ layout, vendored SheetJS via local libs/ folder, .gitignore for real xlsx + devpost/learner-profile.md), `src/tb-parse.js` (header validation, row extraction, leaf/parent classification, children map, hierarchy + balance checks, sign/overdraft flags, bilingual ParseError), `src/format.js`, and a minimal `test-parse.html` harness that reads a dropped/selected file and renders the check results.
  Verify (mechanical): Node script (`tools/verify-suite.mjs`, dev-only) runs `parseTrialBalance` on the synthetic samples via SheetJS in Node and asserts structural properties: row/leaf/parent counts, 0 hierarchy mismatches (tol 0.01), honest totals row, المجموع not an account, overdraft detection on a 111* leaf, unmapped-leaf mechanism returns a list. Also negative tests: sheets with missing columns / totals throw the bilingual error.
  Learner check: Open the app in the browser, drop the sample file, and read the report: does it show the balance green and all hierarchy checks passing?
  Commit: `Add trial balance parser and hierarchy validator with synthetic-sample verification`

- [x] **2. Home view + sample file + AR/EN foundation**
  Becomes usable: The real app opens on the Arabic RTL home screen: drop zone, 3-step strip, Company Name/Period inputs, Load Sample File button, AR/EN toggle with localStorage memory; uploading the real file (or sample) runs the parser and switches to the (initially stub) Overview.
  Why now: The visible product shell lands now so every later slice has a real place to appear; language flip is cheap early and expensive late.
  PRD ref: `prd.md > Screens and Layout`, `prd.md > Language & Session`, `prd.md > Upload & Reading`
  Spec ref: `spec.md > Components` (Views & Navigation, Language, home.js), `spec.md > Look and Feel`, `spec.md > File Structure`
  Build: `index.html` app shell, `styles.css` (RTL/LTR, report tables, badges, print), `src/app.js`, `src/home.js`, `src/upload.js`, `src/lang.js`, `src/i18n/ar.js` + `en.js`, demo sample workbook `sample/نموذج-ميزان-المراجعة.xlsx` (100% synthetic figures), top bar with New File reset.
  Verify (mechanical): Serve locally, script-driven browser check: home renders in Arabic/RTL; toggle flips to EN/LTR and persists across reload; invalid file (a .txt renamed .xlsx) shows the bilingual error and stays on Home; sample file loads and reaches the Overview stub; a large local workbook loads the same way.
  Learner check: Open the app, flip AR/EN, try the sample file, then drop a local workbook — does the flow feel right and does the error message make sense when you give it a wrong file?
  Commit: `Add home view, language toggle, and upload pipeline`

- [x] **3. Four statements + notes with mapping and reclassification**
  Becomes usable: The four statement tabs render from the validated TB: Financial Position (current/non-current, overdraft reclassified), Income Statement, Changes in Equity, Notes with leaf breakdowns; every line carries current + previous; unmapped leaves surface in "Other".
  Why now: Statements are the product's core output; everything analytical (summary, ratios, YoY, export) computes from them.
  PRD ref: `prd.md > Statement Generation`, `prd.md > States and Boundaries`
  Spec ref: `spec.md > Components` (Statement Engine, mapping.js), `spec.md > Statement & Ratio Formulas`, `spec.md > Parsing & Validation Rules` (rules 6-8)
  Build: `src/mapping.js` (code-prefix → line mapping, bilingual line names), `src/statements.js` (leaf aggregation, sign flips, overdraft reclassification, prior balance per line, notes structures, assets = liabilities + equity identity check), `src/views.js` statement rendering with formal header block.
  Verify (mechanical): Node verification script recomputes on the synthetic samples and asserts structural anchors: the overdrawn bank leaf reclassifies under current liabilities, position identity holds (assets = liabilities + equity), P&L accounts with zero previous are marked `new` (data carries previous: 0), unmapped leaves are listed (not dropped) and included in "Other".
  Learner check: Upload the sample file, open Financial Position: does the overdraft sit under current liabilities, do the totals balance, and does any "Other" line look wrongly classified?
  Commit: `Add statement engine, mapping, and notes rendering`

- [x] **4. Validation & Executive Overview landing view**
  Becomes usable: Post-upload landing shows the checklist (balance, hierarchy, unmapped, position identity), key figures, expense health call-out, and the break-even revenue banner — the wow moment.
  Why now: This is the trust surface; it needs statements done to have something to summarize.
  PRD ref: `prd.md > Validation & Hierarchy`, `prd.md > Executive Summary & Break-even`
  Spec ref: `spec.md > Components` (Executive Summary & Break-even, summary.js), `spec.md > Statement & Ratio Formulas` (break-even)
  Build: `src/summary.js` (key figures, expense health verdict, break-even revenue + gap), Overview view in `views.js` with checklist, banner, and key-figure cards, "n/a" states for zero divisors.
  Verify (mechanical): Script check on the synthetic sample: checklist all green; key figures match independently recomputed totals; break-even banner computes required revenue from admin expenses + depreciation and shows the gap vs current revenue; zero-revenue sample variant produces the "cannot be covered" state.
  Learner check: Drop the sample file and look at the landing view for 30 seconds: do the green checks and the break-even banner tell dad the story instantly? Anything confusing?
  Commit: `Add validation overview and executive summary with break-even`

- [x] **5. Ratios table with 1-to-1 issue/solution**
  Becomes usable: The Ratios tab renders ~10 rows: name, formula, actual, benchmark (editable on screen), status badge, specific issue, recommended solution — each in its own row.
  Why now: Ratios depend on statements; benchmarks/settings plumbing built here is reused by YoY and the export.
  PRD ref: `prd.md > Ratios Table — 1-to-1 issue/solution`
  Spec ref: `spec.md > Components` (Ratio Engine), `spec.md > Statement & Ratio Formulas` (ratio table + status bands)
  Build: `src/ratios.js` (definitions, default benchmarks, status bands, bilingual issue/solution phrase tables, n/a handling), `src/settings.js` (defaults + session overrides), ratio table rendering with badges and editable benchmark cells.
  Verify (mechanical): Node check on the synthetic sample: current ratio = current assets / current liabilities matches recomputed value; status matches bands; zero-divisor case returns n/a; every ratio row has non-empty issue/solution text in both languages.
  Learner check: Open Ratios on the sample file: are the amber/red rows exactly the ones you'd flag for dad, and does the issue/solution text read like something a bank would accept?
  Commit: `Add ratio engine with benchmarks, status, and issue/solution rows`

- [x] **6. Current vs. previous (YoY) analysis — dad's update**
  Becomes usable: Key statement lines get current/previous/variance columns on the statements, plus a YoY analysis section on Overview: status (ok/watch/issue/new), reason naming top-mover leaves, paired solution — thresholds editable in settings.
  Why now: Built on statements + the shared settings/threshold plumbing from slice 5; the reason decomposition needs the parser's leaf data which exists from slice 1.
  PRD ref: `prd.md > Statement Generation` + dad's update (spec Decisions), `prd.md > Ratios Table — 1-to-1 issue/solution` (shared philosophy)
  Spec ref: `spec.md > Components` (Period-over-Period Comparison, yoy.js), `spec.md > Statement & Ratio Formulas` (Period-over-Period YoY Analysis Rules)
  Build: `src/yoy.js` (variance, thresholds, materiality floor, P&L new-status, top-mover decomposition, bilingual reason/solution phrase tables), YoY columns on statements + analysis block on Overview, thresholds in `settings.js`.
  Verify (mechanical): Node check on the synthetic samples: an isolated +30% line flags `issue` with a reason naming the top-mover leaf; an isolated +10% line stays at `watch`; small variances stay `ok` under the threshold; P&L lines show `new` (previous = 0); variance below the materiality floor never flags; previous = 0 with variance % rendered as "—".
  Learner check: Look at the YoY section with the sample file: do the flagged lines match what you'd want dad to see before a board meeting, and does the "reason" text name the right accounts?
  Commit: `Add period-over-period analysis with reasons and solutions`

- [x] **7. Charts tab**
  Becomes usable: Charts tab shows asset composition, revenue vs expenses, and ratios vs benchmarks — labels flip with the language toggle, print-safe sizes.
  Why now: Charts consume finished statement/ratio models; last analytical piece before export.
  PRD ref: `prd.md > Charts`
  Spec ref: `spec.md > Components` (Charts, charts.js), `spec.md > Look and Feel` (print)
  Build: `src/charts.js` with vendored Chart.js, three charts bound to computed models, re-render on language toggle, print CSS for chart fitting.
  Verify (mechanical): Script check: three canvases render with the correct totals in their data (asset chart sums to total assets); toggling language destroys and recreates with translated labels; print stylesheet hides controls.
  Learner check: Open Charts, toggle AR/EN: do the labels flip correctly and do the charts look print-clean to you?
  Commit: `Add charts tab with bilingual print-safe charts`

- [x] **8. Formula-driven Excel export with Comparison sheet**
  Becomes usable: "Download Excel" produces one workbook — Trial Balance (leaf+parent rows, balance = `=C+D-E`), Settings (benchmarks, YoY thresholds, company/period, unmapped mapping), Statements (SUM formulas over leaf ranges, current + previous), Comparison (variance `=C−D`, status IF-chains vs Settings), Ratios (formula actuals vs Settings benchmarks), native Excel charts — with formal headers and print page setup on every sheet.
  Why now: The export is the deliverable dad hands to the bank; it needs every upstream model finished.
  PRD ref: `prd.md > Excel Export`
  Spec ref: `spec.md > Components` (Excel Export, excel-export.js), `spec.md > ExcelJS Export Formula Strategy` (incl. 3b Comparison, balance formula `=C2+D2-E2`)
  Build: `src/excel-export.js` with vendored ExcelJS; range-builder from mapping leaf sets; MIN(0, cash) live overdraft formula; IF status cells; native charts; header blocks and page setup; Arabic sheet names with English fallback.
  Verify (mechanical): Export from the synthetic sample, reopen the workbook programmatically, assert: balance cells contain formulas (`=C2+D2-E2`), statement lines reference Trial Balance ranges, comparison status cells are IF formulas referencing Settings, then recalc-equivalent check: mutate one debit in the Trial Balance sheet data and re-derive expected statement totals from the same formulas. Manual Excel open test at the learner check.
  Learner check: Download the workbook, open it in real Excel, change one debit figure on the Trial Balance sheet, and watch the statements, comparison, and ratios recalculate — the spec's verification criterion.
  Commit: `Add formula-driven Excel export with comparison sheet`

## Hands-on Checkpoints

- [ ] Early usable behavior explored — after slice 2 (home + upload + language): the app shell, AR/EN flip, real-file upload, and the bilingual error path.
- [ ] Final kick-the-tires exploration and feedback completed

## Final Review

- [ ] Final review complete — feedback resolved and learner confirms ready to ship

## Code Tour and App Map

- [ ] Learning activity complete — guided route, focused alternative, prior practice connected, or brief recap
- [ ] Optional edit and transfer reflection addressed — offered/declined/already covered/not applicable as appropriate
- [ ] `devpost/app-map.html` generated from finished code, checked, and shown, including a project-grounded practice to reuse

Activity and evidence: [what actually happened; real document/test/code references; unfinished work if interrupted]
Route and stops: [actual paths and symbols; guided stops completed, or reference-only route]
Edit outcome: [tried/kept/reverted/declined/not applicable; verification if changed]
Reflection: [offered/answered/declined/already covered — personal answer belongs only in the ignored profile]
Activity mode: [live app and editor, explicit static fallback, focused alternative, prior practice connected, or recap]

## Revisions
