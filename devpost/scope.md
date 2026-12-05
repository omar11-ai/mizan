---
doc: scope
status: approved
---

# ميزان — من ميزان المراجعة إلى تقرير جاهز للبنك (Mizan: Trial Balance to Bank-Ready Report)

One line: Upload the company's trial balance Excel and get the four financial statements, notes, bank-style ratio analysis (with benchmarks, issues, solutions), and charts — in Arabic and English, exported as editable Excel, with every number computed deterministically and locally.

## The Unique Kernel
Deterministic, verifiable financial generation — the exact opposite of asking ChatGPT and hoping. Every statement line and every ratio comes from a fixed formula applied to the trial balance, runs 100% in the browser (no data ever leaves the machine), and outputs bilingual (AR/EN) bank-ready Excel he can edit. His dad abandoned AI chat tools because they can't produce 100%-accurate Excel; this tool's whole identity is accuracy + Excel + privacy.

## Board Decision Support (dad's confirmed requirement)
The output is not just for the bank — it's what he presents to the **Board of Directors** to make decisions:
- Expense issues highlighted explicitly: are there expense problems or not, and what are their solutions.
- A clear break-even / fixed-cost coverage indicator: the revenue needed to cover fixed expenses.
- The key ratios management relies on for decisions, each shown with its own evaluation.

## Who It's For
His father: financial director in his fifties at a large Saudi contracting company, budgets in the millions, not tech-savvy. Every period he must prepare the company's financial reporting for bank review with zero tolerance for errors. Today: manual Excel work + failed attempts with ChatGPT/Gemini.

## The Core Loop
1. Open the web app (works offline once loaded).
2. Upload the trial balance Excel file (any standard six-column export).
3. The app parses the Arabic hierarchical accounts (code → group → detail), organizes them, and maps them to standard statement line items.
4. Click Generate → view the four statements + notes + ratio analysis table + charts in both languages, on screen.
5. Download professional, editable Excel files (statements, notes, ratio analysis, dashboard).
6. Re-run after edits; use for the real bank submission.

## Inspiration & Identity
Professional financial-reporting feel: clean tables, bank-document tone, Arabic-first UI with English toggle. Numbers formatted with thousands separators; statements look like what a bank expects to receive. Trust and precision over flash.

## Why This Matters to the Learner
His father's real daily pain and a real product with sellable ambition; also the hackathon's ideal shape — a real person, a real frustration, a working fix.

## What "Working" Looks Like
His father uploads his real trial balance and the app produces a complete, correct reporting package he would actually hand to the bank — the "oh, that's cool" beat is the instant appearance of a full bilingual statement package + ratio findings from one file drop, with every figure traceable to a formula.

## The POC Boundary
In:
- Upload + parse the trial balance **format** (Arabic hierarchical, signed balances, المجموع balance-check row, `الرصيد الحالي ` column with trailing space) — not just one file.
- Correct hierarchy handling: compute only from leaf/detail rows; validate leaf-sum == parent balance and debit == credit from المجموع row; show a visible validation report.
- Contra-balance reclassification: negative bank balances (e.g. overdrawn account −8.55M) move to current liabilities.
- Generate the four statements + notes from mapped line items.
- Ratio engine (~8-12 standard bank ratios with sensible default benchmarks, user-overridable): each ratio row shows its own issue and its matching solution **directly alongside it** (1-to-1 linked — never a detached issues list); plus a break-even / revenue-needed-to-cover-fixed-expenses indicator for board decision-making.
- Print-ready output: web view and Excel workbook both formatted for clean printing (page layout, readable labels, charts intact) — he prints reports and charts to present to the board.
- On-screen dashboard with charts (AR/EN toggle).
- Excel export: single formula-driven workbook — live Excel formulas chain trial-balance sheet → statements → ratios → charts, so editing a master figure updates everything downstream inside Excel.
- Runs fully client-side; deployable on GitHub Pages.

Out (POC scope):
- Custom statement templates per bank, multi-year comparative statements, user accounts/database, PDF export, editing statements inside the app (edits happen in exported Excel), support for arbitrary trial-balance formats beyond ours, mobile app.

## Later
- More ratios and per-bank benchmark profiles; comparative multi-year analysis; PDF output; format auto-detection for other companies' files; turning it into sellable corporate software.

## Explicitly Cut
- Backend/database: all computation is deterministic client-side JavaScript — nothing to store, nothing to breach; GitHub Pages hosting is free and stateless.
- AI APIs (runtime LLM calls): the entire value proposition is that no AI touches the numbers at runtime — the app is pure rules and formulas. Ratio benchmarks ship as sensible defaults for standard bank ratios; user can override them in a visible settings sheet.
- Accounts/login: single-user desktop tool usage pattern; unnecessary for POC.
- Multi-year comparatives, PDF export, per-bank custom templates: Later list.
