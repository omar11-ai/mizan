# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Plain HTML/CSS/JavaScript, fully client-side (SheetJS/ExcelJS for Excel in/out, Chart.js for charts). No backend, no AI API. All computation is deterministic in-browser code. Hosted on GitHub Pages so all data stays on the user's machine.

## Users

Primary user: a senior finance director (in his fifties, not tech-savvy) preparing his company's financial reporting for bank review, with zero tolerance for calculation errors. He tried general-purpose AI chat tools for this work and abandoned them because they cannot produce 100%-accurate Excel output.

Secondary future audience (explicit user goal): other companies preparing financial statements for bank review. The product is intended to scale into sellable corporate software.

## Product Purpose

A deterministic financial reporting system (not a chatbot) that turns a company's **trial balance** into a complete bank-ready reporting package:

1. User enters trial balance data into a master Excel template that ships pre-filled with standard line items and is editable.
2. The system generates the four financial statements — Statement of Financial Position, Income Statement, Statement of Changes in Equity, Cash Flow Statement — plus Notes to the line items.
3. From the generated statements it computes the financial analysis ratios the bank itself will extract, and for each ratio reports: ratio name, calculation formula, actual value, benchmark value, the issue found, and the recommended solution.
4. It presents everything on a dashboard with charts and exports professional Excel files to the local machine.

Success means: the primary user runs a full trial balance through it for a real bank submission, and every number it produces is exactly right.

## Positioning

Unlike AI chat tools (which produce unreliable numbers) and unlike generic accounting packages (which don't do bank-prep analysis), this system derives everything — statements, ratios, findings — from a single trial balance with fixed, verifiable formulas. Full privacy: nothing leaves the local machine, which no cloud AI tool can honestly claim.

## Operating Context

- Used in short working sessions by one finance professional preparing periodic bank submissions.
- The bank reviews statements against standardized benchmark ratios and flags weaknesses; the tool pre-empts exactly that review.
- All data is sensitive corporate financial data; privacy is a hard requirement, hence local execution and no cloud calls.

## Capabilities and Constraints

Confirmed:
- Master trial-balance Excel template with pre-written standard line items, editable by the user.
- Generation of the four financial statements + notes from the trial balance.
- Financial ratio engine: name, formula, actual value, benchmark, issue, solution.
- Dashboard with charts; professional Excel export, downloaded locally.
- Deterministic computation only — no AI APIs, no cloud services, no accounts.
- Runs fully local (browser); data never uploaded anywhere.

Constraints:
- 100% calculation accuracy is the product's core promise; every formula must be auditable (user can see which line items produce each figure).
- Must handle Arabic reporting conventions where the user's materials specify them.

Open decisions (awaiting the user's materials):
- Exact trial balance line items (chart of accounts) he uses.
- Exact ratio list and benchmark values his bank/reviewers apply.
- Statement layout/format preferences.
- Currency, fiscal period handling, and multi-period (trend) support vs. single snapshot.

## Brand Commitments

None established yet. Naming decision deferred.

## Evidence on Hand

- Verbal spec from the real user, transcribed early in the project — the pipeline described under Product Purpose is his own description.
- Detailed materials (trial balance line items, ratio list, benchmarks, statement formats) promised and pending.
- No fabricated data permitted: demo/sample data must be dummy figures, never the company's real financials.

## Product Principles

1. Absolute accuracy: every number is deterministic, traceable to its source line items, and verifiable by the user.
2. System, not chat: structured input and a fixed pipeline, like corporate accounting software — no conversational interface.
3. Privacy by architecture: all computation and storage local; no data leaves the machine.
4. Bank-ready output: statements, ratios and exports formatted the way a bank reviewer expects to read them.
5. Built for one real user first: his actual workflow decides scope.

## Accessibility & Inclusion

Designed for a non-tech-savvy user in his fifties: large readable text, one clear action per screen, no jargon where plain language works, keyboard and mouse friendly. Arabic/RTL support is a core requirement.

## Data Provenance

All sample data in this repository is 100% synthetic: a fictional company (شركة الأفق للتجارة العامة / Horizon General Trading Co.) with a generic chart of accounts and perfectly balanced fabricated figures. The engine was validated against large-scale trial-balance scenarios with multiple hundreds of accounts, but no proprietary data, real company names, or real figures are included in the codebase, samples, tests, or documentation.
