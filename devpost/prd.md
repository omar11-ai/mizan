---
doc: prd
status: draft
---

# Mizan (ميزان) — Product Requirements

One line: a bilingual (Arabic/English), fully client-side web app that turns a trial balance Excel file into a validated, board-ready reporting package — four financial statements, notes, a 1-to-1 ratio/issue/solution analysis table with break-even indicator, charts, and a formula-driven editable Excel export.

Source: `scope.md` — The Unique Kernel, The Core Loop, Board Decision Support, What "Working" Looks Like, The POC Boundary.

## The Core Journey

1. **Arrival** — Dad opens the app in his browser (Arabic, RTL by default). He sees a clean first screen: a prominent drag-and-drop upload zone, a 3-step "How it works" strip (upload → generate → export), optional **Company Name** and **Reporting Period/Date** inputs, and a "Load Sample File" button for demoing. Language toggle (AR/EN) sits in the top bar.
2. **Upload** — He drags his trial balance `.xlsx`, or clicks to browse, or loads the bundled sample. The app reads the file locally; nothing is uploaded anywhere.
3. **Validation & Executive Overview** — instantly (this is the "wow" moment), the app shows: green checkmarks for balance (debit total = credit total, recomputed from raw leaf sums) and parent/leaf hierarchy verification; an executive summary banner with expense health and the **revenue required to cover fixed costs (break-even)**; and tab navigation to everything else.
4. **Review** — He browses tabs: the four financial statements (Financial Position, Income Statement, Changes in Equity, Cash Flow), Notes to the line items, the Ratios table, and Charts. Every view is bilingual via the AR/EN toggle.
5. **Act on findings** — In the Ratios table, each row shows its own status badge (green/amber/red), its specific issue, and its recommended solution directly alongside — no hunting through separate lists.
6. **Export** — One click downloads a single formula-driven Excel workbook (statements, ratios, charts, settings as live-formula sheets). He edits master figures there and everything recalculates inside Excel.
7. **Print / Present** — Every report view and Excel sheet is print-ready with a formal header (Company Name, Reporting Period, Report Title) — he prints and hands it to the board or the bank.

Success: the owner runs a full trial balance through it, trusts the validation, and hands the printed/exported package to the bank.

## Screens and Layout

Single-page app with **one screen and tab views** after upload:

1. **Home / Upload view** (pre-upload): upload drop-zone (center, prominent), "How it works" 3-step strip, Company Name + Period inputs (optional), Load Sample File button, language toggle top-right.
2. **Validation & Executive Overview** (default after upload): validation checklist (balance check, hierarchy check), executive summary banner (expense health, break-even revenue), tabs to all views.
3. **Statements tab**: sub-tabs or sections for the four statements, each a formal financial table.
4. **Notes tab**: notes per major line item (leaf-level breakdowns, e.g. bank-by-bank).
5. **Ratios tab**: executive summary banner + the structured ratios table.
6. **Charts tab**: 3–4 charts (asset mix, revenue vs expenses, ratios vs benchmarks).
7. Persistent top bar after upload: file name, AR/EN toggle, "Download Excel" button, "New File" button (back to Home view).

Movement is linear: Home → Overview → tabs; "New File" resets to Home.

## Look and Feel

- Professional financial-report aesthetic: clean tables, bank-document tone, trustworthy and precise — not flashy. (Scope > Inspiration & Identity.)
- Arabic-first RTL layout, instant flip to English LTR; Arabic rendered in a clear professional Arabic font, numbers with thousands separators.
- Status colors only where they carry meaning: green/amber/red badges in validation and ratios.
- Print styling: page-friendly margins, no clipped charts, headers repeat on printed pages.
- Company header block on every report surface: Company Name (typed per session), Reporting Period/Date (auto-extracted from filename when possible, editable), Report Title.

## Features and Behavior

### Upload & Reading (Source: scope > The Core Loop)
- Drag-and-drop or click-to-browse `.xlsx` upload; parsed entirely in-browser.
- Column headers matched after whitespace trimming (handles `الرصيد الحالي `).
- "Load Sample File" runs the same pipeline on a bundled 100%-synthetic sample (fictional company, generic chart of accounts, perfectly balanced figures).
- **Invalid file** → clear Arabic/English error: "This doesn't look like a trial balance — expected columns: account number, name, debit, credit…" and the app stays on Home.

### Validation & Hierarchy (Source: scope > The POC Boundary)
- The المجموع row (NaN account code) is used as the balance check, never as an account.
- Aggregation uses **leaf rows only** (no account's code is a prefix of another row's code); parent rollup rows are display anchors, never summed.
- Parent/leaf verification: sum of leaves under each parent == parent's stated balance (small rounding tolerance); any mismatch listed with the exact account.
- Balance check: total debit == total credit (from المجموع row); failure is a red flag with both totals shown.
- Validation results appear as a checklist with green/red marks on the Overview view.

### Statement Generation (Source: scope > The POC Boundary)
- Financial Position: current/non-current assets, liabilities, equity — sign-correct (liabilities/revenues carry negative signs in the file and flip for display).
- **Contra-balance reclassification**: any negative bank/cash leaf (e.g. an overdrawn checking account) moves to "Bank overdrafts" under current liabilities automatically.
- Income Statement: revenues − purchases − expenses − depreciation → net profit.
- Changes in Equity: capital + retained result + current-period profit.
- Cash Flow: indirect method (net profit → adjustments → operating/investing/financing), simplified.
- Project-tied detail accounts (عهدة/… projects) fold into their parent line; details appear in Notes.
- **Unmapped accounts** (a leaf that matches no rule) are never silently dropped: they surface in a visible "unmapped items" list on Overview with their amounts, defaulting to an "Other" line, editable in the exported Settings sheet.

### Executive Summary & Break-even (Source: scope > Board Decision Support)
- Expense health call-out: whether expense levels show issues, in plain language.
- Break-even indicator: revenue required to cover fixed expenses, with the fixed-expense total and current revenue shown — so management sees the gap immediately.
- Key figures (revenue, net profit, total assets, equity) surfaced on Overview.

### Ratios Table — 1-to-1 issue/solution (Source: scope > Board Decision Support)
- Structured table, one row per ratio: `Ratio Name | Formula | Actual | Benchmark | Status | Specific Issue | Recommended Solution` — issue and solution live in the same row as their ratio.
- ~8–12 standard ratios with sensible default benchmarks (current ratio, quick ratio, debt-to-equity, gross margin, net margin, working-capital turnover, fixed-charge coverage, collection period, break-even coverage, etc.).
- Status badges: green (meets benchmark), amber (near), red (off standard).
- Benchmarks are user-editable in the exported Settings sheet (and on screen where practical).
- All text (names, formulas, issues, solutions) bilingual AR/EN.

### Charts
- 3–4 charts: asset composition, revenue vs expenses, ratios vs benchmarks. Clean and print-safe; regenerate on language toggle (labels flip).

### Excel Export (Source: scope > The POC Boundary)
- One downloadable workbook: `Trial Balance` (raw data) → `Statements` → `Ratios` → `Charts` (native Excel charts) → `Settings` (mappings + benchmarks).
- Derived figures are **live Excel formulas** chained sheet-to-sheet: editing a master figure in Trial Balance updates statements, ratios, and charts inside Excel.
- Every sheet carries the formal header block; print-ready page setup.
- Verification criterion: open in real Excel, change one trial-balance figure, statements/ratios recalculate.

### Language & Session
- Arabic (RTL) default; AR/EN toggle flips all UI and report text instantly; last language remembered (localStorage).
- Company Name and Period typed once per session, carried into every view and export.
- No persistence of financial data between sessions (nothing stored, nothing leaked); only language preference persists.

## States and Boundaries

- **First use (Home)** — upload zone, how-it-works strip, sample-file button; no clutter.
- **No file / invalid file** — stays on Home with a clear bilingual error naming the expected columns.
- **Unbalanced trial balance** — validation shows red with debit/credit totals and continues with a warning (he can still inspect statements).
- **Parent/leaf mismatch** — flagged with the specific account; processing continues with warning.
- **Unmapped leaf accounts** — listed on Overview, parked in "Other"; editable in Settings sheet.
- **All-zero revenue or expenses** — ratios that divide by them show "n/a" instead of error; break-even banner says fixed costs cannot be covered (revenue = 0).
- **Persistence** — language preference only; financial data never stored or transmitted.
- **Privacy boundary** — no network calls after page load; libraries loaded from CDN on first visit, app states this plainly ("Your data never leaves this device").

## Product Decisions

- **Table over cards for ratios** — dad specifically envisioned a table; prints better for board/bank. Status badges add scannability. (Learner decision.)
- **Validation + Executive Overview as the post-upload landing view** — instant trust via green checkmarks; the demo "wow" moment. (Learner decision.)
- **Arabic default with localStorage memory** — dad is Arabic-first; toggle is instant. (Learner decision.)
- **Company name/period typed per session; date auto-extracted from filename** — typical trial-balance exports carry no company name in cells. (Learner decision.)
- **Standard ratio benchmarks as defaults, user-overridable** — no secret bank list exists; bank uses standard ratios. (Learner decision, confirmed with dad.)
- **Break-even revenue indicator included** — explicit dad requirement for board decision-making. (Learner decision.)
- **Assumption:** sample file = a generic trial-balance structure with 100% synthetic figures for a fictional company (شركة الأفق للتجارة العامة / Horizon General Trading Co.) — required by hackathon T&Cs (no sensitive data in demos). (Agent assumption, flagged.)

## What We're Building

1. Home view with upload, how-it-works, company/period inputs, sample loader.
2. Reader + hierarchy parser + validation report (leaf-only aggregation, المجموع check, parent/leaf verification).
3. Four statements + notes, bilingual, sign-correct, overdraft reclassification, unmapped-account surfacing.
4. Executive Overview: validation checklist, key figures, expense health, break-even revenue.
5. Ratios table: 8–12 ratios, 1-to-1 issue/solution rows, status badges, editable benchmarks.
6. Charts tab (3–4 charts).
7. Formula-driven editable Excel export with formal headers and print setup.
8. AR/EN toggle with RTL/LTR, localStorage language memory.
9. Print-ready styling for screen views.
10. Deployment as a static site (per `4-spec`).

## Deferred From the POC

- **Multi-year comparatives** — implies column-model changes across every statement; later.
- **Per-bank custom templates** — one generic professional format now; bank-specific variants later.
- **PDF export** — printing from browser covers the board need now.
- **Saved sessions / user accounts** — nothing persists by design; not needed.
- **Auto-detection of other trial-balance formats** — this format family only; broader format support later.
- **Arabic numeral-format options** (١٢٣ vs 123) — one clear format now.

## Possible Later Enhancements

- Comparative statements across two periods with variance highlighting.
- Ratio trend charts once multi-period data exists.
- Editable mapping UI inside the app (beyond the exported Settings sheet).
- Per-bank benchmark profiles.

## Non-Goals

- **No runtime AI/LLM/API calls** — determinism is the product's identity (scope > Explicitly Cut).
- **No backend, database, or accounts** — single-user local tool; nothing to breach.
- **No data storage or transmission** — privacy is a hard requirement.
- **No editing of statements inside the app** — edits happen in exported Excel or in the source file; the app generates.
- **No mobile-native app** — responsive browser is enough.

## Open Questions

- **Dad's standard line-item list** (he promised to send it) — needed to finalize statement mappings. *Wanted before build Day 2; a representative trial-balance hierarchy lets us draft mappings without it and refine when it arrives.* Does not block `4-spec`.
- **Exact ratio list** — the ~8–12 default set is agreed in principle; final names/definitions confirmed from standard financial-analysis conventions during build, adjustable via Settings. Can wait.
