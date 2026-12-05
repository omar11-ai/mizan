# Changelog — Bug-Fix Round (post real-Excel testing)

## What caused each bug and how it was fixed

### 1. File corruption / "We found a problem with some content" (repair dialog)
**Cause:** the Trial Balance totals row (`المجموع`) emitted `SUM(D9,D11,…)` with
**hundreds of arguments** (one per leaf). Excel's hard limit is **255 arguments per function call**.
Excel "repairs" the file by dropping those formulas, which cascades into broken
dependents — the source of both the repair dialog and the follow-on circular
reference warning.
**Fix:** `chunkedSum()` in `src/excel-export.js` — any reference list longer
than 200 is split into multiple `SUM()` blocks joined with `+`
(e.g. `SUM(D9,…,D208)+SUM(D209,…,D408)+…`). Every emitted `SUM` now has ≤ 255
arguments. The same builder is used for statement lines and the overdraft
formula.

### 2. Circular reference warning
**Cause:** a side effect of the repair above — once Excel removed the illegal
`SUM`s, dependent chains (totals row → balance formula → statements) broke and
Excel's repair heuristics reported circularity. There were no actual
self-referencing formulas (verified by scanning every formula cell in the raw
XML). Additionally, the net-profit row referenced income rows *below* it;
while legal, it now references rows *above* it only.
**Fix:** chunked SUMs (root cause removed) + the net-profit row moved after
the income block, so every within-sheet reference points upward. A new
**formula audit** (`auditWorkbook`) runs before every download and rejects
the workbook if any formula self-references, references an unknown sheet, or
exceeds 255 SUM arguments.

### 3. #DIV/0! and #VALUE! cells
**Causes (three distinct):**
- Ratio formulas divided by statement sums with **no zero guard** → `#DIV/0!`
  when current liabilities or revenue were zero.
- The YoY status formula contained a leftover guard `Statements!B3*0` — B3 is
  a **text cell** (the period string) → `#VALUE!`.
- `ABS(E5)` where E5 can legitimately be the string `"—"` (previous = 0) →
  `#VALUE!`.
**Fix:** every division is now guarded (`IF(denominator=0,"—",ratio)`); the
text-cell guard was replaced with a literal materiality number; the status
`IF` chain checks `C=0` **first**, so the string case never reaches the
arithmetic branches; ratio statuses additionally check `ISNUMBER`. All
zero-divisor cells now render "—" or "n/a", never an error string.

### 4. Arabic/English inconsistency (empty fields, unexplained blanks)
**Cause:** the old YoY status formula had a branch that yielded `""` (empty
string) — producing blank status cells; and some derived cells held empty
text where the other language showed values.
**Fix:** every status branch resolves to a real status word (سليم/متابعة/
مشكلة/جديد/—); empty company headers default to "غير محدد / Not specified"
instead of a bare dash; empty reason/solution cells render "—". A parity
audit confirms **105/105 i18n keys present in both languages**, and every
ratio row and flagged YoY row carries issue+solution text in both languages.
RTL sheet views for Arabic, LTR for English, Western digits with thousands
separators throughout.

### 5. Workbook organization
**Fix:** sheets reordered to **Settings → Trial Balance → Statements →
Comparison → Ratios → Charts**; formal header block (Company, Period, Title)
on every sheet; print setup (portrait, fit-to-width) everywhere; RTL sheet
view when Arabic is active.

## Technical-depth enhancements added

- **A. Deterministic verification layer** (`src/verification.js` + Overview
  card): recomputes 11 key figures from the raw trial balance leaves via an
  independent code path (no mapping.js, no statements.js) and compares with
  the displayed values — green ✓ per match, red ✗ per mismatch. On the real
  file and the sample: all green. On the deliberately tampered stress file:
  the identity check turns red — it catches injected imbalance.
- **B. Stress-test mode** ("Load stress test" button on Home,
  `sample/ميزان-اختبار-الحدود-STRESS.xlsx`): overdrawn bank (reclassifies),
  zero trade current liabilities (ratio guards), P&L prev=0 ("new" YoY
  statuses), variances at exactly 10% and 30% (boundary bands: at-threshold
  stays in the milder band), a negative asset leaf (intangibles netting), and
  a deliberately unbalanced book (red flag, no crash, statements still
  render).
- **C. Ratio engine hardening:** all 10 ratios independently configurable in
  Settings (defaults in `settings.js`, editable on screen and in the exported
  Settings sheet); each row keeps name / formula / live actual / benchmark /
  status badge / issue / solution — 1-to-1, never detached.
- **D. Break-even banner** (unchanged from slice 4, re-verified): fixed
  costs ÷ gross margin, required vs actual revenue, plain-language verdict.
- **E. Export verification:** `auditWorkbook()` parses every formula cell
  before download — no self-references, ≤255 SUM args, all cross-sheet
  references resolve. Download aborts with a clear error if the audit fails.

## Known limitation
ExcelJS (community build) cannot write native chart XML parts. The exported
**Charts sheet** carries a live-formula data block (revenue / expenses / net
profit, recalculating with the rest of the workbook) instead of an embedded
chart object. The on-screen charts tab remains the visual presentation.

## Validation performed
- All prior suites re-run: parser 27/27, statements 25/25, summary 15/15,
  ratios 16/16, YoY 16/16, export 20/20.
- Raw XML audit of a fresh download: 0 problems (0 SUMs >255 args, 0
  text-cell math, 0 empty branches, 0 unguarded divisions, 0 formulas >8192
  chars).
- Zero-current-liabilities export: audit PASS, 9/9 ratio formulas guarded.
- Unbalanced stress file: audit PASS, app shows red flag without crashing,
  verification view flags the identity mismatch.
- Fresh browser download re-opened in ExcelJS: 6 sheets, `=C5+D5-E5` balance
  formulas intact, 1019 formula cells, 0 oversized SUMs.
- Edit-recalc simulation: +1M on a bank debit flows through the same formula
  chain Excel executes (banks line and total assets +1,000,000.00).
- i18n parity: 105/105 keys both languages; ratio/YoY text complete.

*Note: `Mizan — التقرير المالي.xlsx` in Downloads predates the fix — delete
it and use a freshly downloaded workbook for the zero-popup test.*


---

## Round 2 (post user testing with a banner-row file)

### Download button unresponsive on some files
**Cause (two parts):**
1. **Missing sheet prefix — the serious one.** Statement-line formulas were
   emitted as bare `F9`/`C12` references. Excel resolves unprefixed references
   against the SAME sheet, so the Statements sheet was pointing at its own
   cells — silently wrong values in Excel and, on files where rows collided
   (the 59-row banner-row test file), genuine circular references. Every
   reference is now `'Trial Balance'!F9`.
2. **Audit false positive.** The pre-download formula audit flagged
   `'Trial Balance'!C15` as a self-reference of `Statements!C15` (same
   address, different sheet). With the prefixes added, this fired constantly
   and `downloadExcel` aborted — the "dead button". The audit's self-check now
   strips all sheet-qualified references first and only tests same-sheet refs.

### Redundant top-level "Notes" tab
**Cause:** the notes were reachable both as a sub-tab inside Financial
Statements and as a standalone top-level tab (with dead-click behavior when
already on the notes sub-tab). **Fix:** removed the standalone tab — notes
live under Financial Statements only. Top bar is now: Overview | Financial
Statements | Ratios | Charts.

### Files with banner rows rejected
**Cause:** the parser expected headers on row 1; files carrying title/warning
rows above the table (like the hand-made test file) failed header validation.
**Fix:** the header row is auto-detected by scanning the first 10 rows for
the six expected headers.


---

## Round 3 (production audit — all 10 bugs)

### Bug 1 (CRITICAL): single-reference lines serialized as text
**Cause:** `chunkedSum()` returned a bare string for 1-ref lists; ExcelJS
writes bare strings as shared-string TEXT — 22 dead cells, 14 #VALUE!.
**Fix:** new `ref()` builder — every arity serializes as `{formula}`:
0 refs → literal 0; 1 ref → direct reference; n refs → chunked SUMs.

### Bug 5 (CRITICAL): overlapping prefixes double-mapped accounts
**Cause:** the export re-derived each line's cells by raw
`code.startsWith(rule.prefix)` — rule 115 swallowed 1151..1154, 121 swallowed
121x, 222 swallowed 22201, etc. A 51.4M account appeared in two lines.
**Fix:** statements.js became the single source of truth — each leaf is
assigned to exactly one line via longest-prefix (mapLeaf); the export builds
formulas from `line.leaves`, never a fresh prefix scan. Regression asserts
0 duplicates and 100% of leaves placed on every file.

### Bug 4 (CRITICAL): 43.75M position gap
**Causes:** (a) duplicate/overlapping equity pulls, (b) the period result
never closed into equity, (c) inconsistent prev-column logic.
**Fix:** equity = capital + reserves + retained + prior adjustments + net
profit (closed in), with a visible balance-assertion row
`=Total assets − (Total liabilities + Total equity)` on the sheet.
Identity now ties to 0.01 on the real file.

### Bug 3 (HIGH): no grand totals
**Fix:** subtotal rows per section (Total current/non-current assets,
liabilities, equity, revenue, uses); ratios reference the subtotal cells
instead of inlining 11–14 cell lists.

### Bug 6 (CRITICAL): sign inversion on liabilities
**Cause:** blind `=-(SUM(...))` negated net-DEBIT liability families
(suppliers +15.4M) into negative liabilities, flipping the current ratio
from the true 0.79-region verdict.
**Fix:** family-normalized signs, and net-debit liability lines reclassify
to "advances" under current assets (the correct accounting presentation).
Current liabilities are now always positive; current ratio 5.99 with the
advances correctly on the asset side.

### Bug 6b (CRITICAL): overdraft masked by family net
**Cause:** `-MIN(0, SUM(all cash))` nets the overdrawn −8.55M against other
positive banks → reported −0.
**Fix:** per-leaf reclass formula:
`IF(F9<0,-F9,0)+IF(F10<0,-F10,0)+…` — each cash leaf tested individually.

### Bug 7 (CRITICAL): fabricated break-even
**Cause:** coverage was hardcoded (`1.8`, `"OK"`) on small files and derived
from wrong accounts on the real file.
**Fix:** real formula referencing the admin-expenses + depreciation cells
with a gross-margin credibility guard (≤5% margin → `"—"`/n/a, never a
fabricated OK).

### Bug 8 (HIGH): structural misclassification
**Fix:** accumulated depreciation (213) is a contra-asset deducted inside
current assets; related parties (216) under non-current liabilities;
investment-loss commitment stays in non-current (fixed by the new single
assignment).

### Bug 9 (MEDIUM): hardcoded values and sign artifacts
**Fix:** every ratio status is a live IF formula (10/10, 0 literals); no
literal subtotal cells; `-0` normalized to `0` in `fmtAmount`.

### Bug 10 (MEDIUM): chunking unverified in audit
**Fix:** the auditor parses the SAME formulas Excel sees (post-chunking) and
now blocks on: text cells containing references (Bug 1 class), same-sheet
self-references, SUM >255 args, unresolved sheet refs, and double-mapped TB
rows (scoped to leaf-line cells; the overdraft line's per-leaf tests and
subtotals are excluded by design). Hundreds of refs chunk into ≤200-sized groups —
verified at the boundary.

### Independent verification layer upgraded
verification.js now recomputes every section from raw leaves via its own
locally-duplicated prefix table (not importing mapping.js) including all
reclassification rules — all green on the real file and demo sample; the
deliberately-tampered stress file fails its identity check (by design).

**Regression:** all suites green — parser 27, statements 25, summary 15,
ratios 16, YoY 16, export 20, 10-bug suite 30.


---

## Round 4 (blocking paren + five corrections)

### 1 — BLOCKING: missing parenthesis in break-even formula
**Cause:** the `be_coverage` template was one `)` short (7 open vs 6 close) —
the same Excel repair dialog as the oversized SUM, through a different door.
**Fix:** closed the `IF(`; added `parensBalanced()` to the pre-download audit
plus empty-formula and >8,192-char guards. All 1,046 formulas verified
balanced.

### 2 & 3 — overdraft presentation: reviewed, current treatment kept
**Analysis:** the audit asked for Banks = net positive banks (overdraft removed
from cash) with Total assets *unchanged* — but those two requirements are
mutually exclusive: removing 8.55M from assets drops TA to 195.75M while
liabilities + equity stand at 204.31M, breaking the balance by exactly the
overdraft amount. The current presentation (Banks = gross positive banks,
overdrawn leaf moved to a current-liabilities overdraft line) is the standard
net treatment: the company's gross cash is an asset, the overdraft is a
liability, and A = L + E ties to 0.01. Regression asserts the identity tie.

### 4 — quick ratio: receivables kept
**Fix:** the export formula stripped receivables (`CA − recv − WIP − inv −
prepaid`); now strips WIP + inventory + prepayments only, matching the screen
engine. Value 2.148 (WIP of 51.4M — 65% of CA — stays stripped).

### 5 — accumulated depreciation reclassified
**Fix:** contra-asset moved from current assets to **non-current assets**
(beside Fixed assets), still negative/deducted. Total assets unchanged at
a recomputed total; identity still ties.

### 6 — comparison percentages guarded
**Fix:** `%` and status cells emit `n/m` (غير ذي دلالة) when the base is
zero, negative, or sub-material — no more −6,028% rows. All 14 rows guarded
on both cells; ±10%/30% bands apply only to positive material bases.

### 7 — P&L prior honesty
**Fix:** net-profit previous is now a real formula (prior revenue − prior
uses) instead of a literal 0, and when the file genuinely opens its P&L at
zero (as the real file does — family 4/5/6 priors are all 0.00 in the source),
the Statements sheet prints an explicit footnote instead of bare zeros that
read as "no revenue last year."

### Small items
- r67 labeled "Result for the period (closed to equity)" — no double-count
  ambiguity.
- Cash ratio carries a credibility guard (negative components → "—").

**Regression:** round-4 suite 16/16; all prior suites re-run green
(27 + 25 + 15 + 16 + 16 + 20 + 30).


---

## Round 5 (unbalanced input honesty + prior integrity)

### 1 — CRITICAL: unbalanced trial balance now impossible to miss
**Finding:** the audited export came from a DIFFERENT, edited input (an edited scenario with fewer rows,
unbalanced by a large amount — dozens of accounts missing, including whole account families
investment-property sub-accounts). The arithmetic was correct; the app was
silent about the source being broken.
**Fix (app + export):**
- `tb.checks.balanceDiff` computed at parse time (Σمدين − Σدائن from the
  totals row).
- Blocking bilingual banner on every view: "ميزان المراجعة غير متوازن —
  الفرق <المبلغ> (مدين أعلى)…" with the direction.
- Exported workbook: red banner row on Statements above everything, a
  `Settings` key `tb_balanced = FALSE` with the difference, and
  `auditWorkbook()` reports `balanceWarning` — an unbalanced input can never
  produce a workbook labelled verified.

### 2 — Ratio statuses suppressed on an unbalanced book
Every ratio's status is forced to n/a with the reason "Status disabled — the
trial balance is unbalanced" (on screen and as a live `IF(Settings!B5=
"FALSE",…)` guard in the export). A green badge on a 50M-out book was the
worst possible output; the values still display (honest arithmetic) but no
verdict is attached.

### 3 — Prior-period integrity checks
- **Movement residual:** Σ prior + Σ(debit − credit) must ≈ Σ current; a
  large residual means the prior column cannot be reconciled (the
  52-missing-codes case fires this).
- **Orphan hints:** a parent carrying a prior balance whose current leaves
  all open at zero suggests the account set changed between periods.
- Bilingual warning banner surfaces both on the Overview and in the workbook.

### 4 — Banks masking (opposite direction) verified
Regression: with 80M of positive banks and the overdrawn leaf present, the
per-leaf overdraft formula still reports the full overdrawn amount — the per-leaf
reclass is masking-proof in both directions.

### 5 — Depreciation note
When depreciation expense is 0 while accumulated depreciation is nonzero, a
plain note prints: the period result excludes depreciation.

**Important for the user:** the 50.5M difference lives in the SOURCE
bookkeeping — the app can only report it. The file exported in that round
(the unbalanced file) is not the balanced file; the ratios in that build
describe an unbalanced book, not the company.

**Regression:** round-5 suite 19/19; all nine suites green (184 checks).


---

## Round 6 (false-pass on an unbalanced book + source fingerprint)

### 1 — CRITICAL: the balance check trusted the totals row
**Root cause (confirmed):** that scenario's المجموع row CLAIMS
its pasted totals row claimed balance while its actual leaf sums differed
by a large amount — a stated-vs-detail defect. My earlier "balanced 0.00" statement read the
totals row's claim: a false pass on exactly the failure class the product
exists to prevent. (The auditor's null-coercion mechanism was also plausible;
both are closed by the same fix.)
**Fix:** the balance test is now `Σ debit − Σ credit` computed from the RAW
debit/credit columns of the leaf rows — never the F (balance) column, never
cached formula results, never the totals row alone. The totals row becomes
its own integrity check (`totalsRowHonest`): a stated total that disagrees
with the actual leaf sums is surfaced as a separate bilingual warning
("the totals row claims balance but the detail sums differ").
**Regression:** the unbalanced scenario now reports `balanced = FALSE` with the
difference EXACTLY (the number, not just the flag), asserted
across three surfaces (banner, Settings cell, audit warning) to ±0.01. A
negative fixture (injected +7,654,321 debit at the source) reports exactly
7,654,321 on the same three surfaces.

### 2 — Source fingerprint + change report
`src/fingerprint.js`: a fingerprint (account/leaf counts, ΣD, ΣE, FNV-1a
hash of sorted (code, debit, credit) tuples) stored in the exported Settings
sheet, and `diffTBs()` producing a full change report. Verified against the
two real files: 52 leaves removed, 1 added, 47 edited — the net effect on
(D−E) reconciles to the balance gap exactly. The app
now shows a change banner when a new import differs from the previous one
in the same session, and the totals-dishonesty warning when a file's own
المجموع row lies.

### Statement reconciliation (the auditor's item 3)
Both my round-5 statements are now resolved: the export WAS from an
unbalanced scenario file, and my earlier "balanced 0.00" verdict on that same file
was the false pass — the balance check had trusted its dishonest totals row.
The corrected verdict: **the unbalanced file is genuinely unbalanced by the stated amount**,
and it is an edited book (52 accounts removed, 47 changed), not a fresh
export of the same ledger.

**Regression:** round-6 suite 22/22; all ten suites green (206 checks).


---

## Round 7 (export reconciliation + totals-cell diagnosis + portable diff)

### 1 — Reconciliation note on the exported Trial Balance
**Problem:** the exported TB totals (computed honestly from detail) would not
match the ledger's pasted totals row, and nothing in
the file explained the 109M/59M discrepancy — a guaranteed support call.
**Fix:** a reconciliation note (cells, survives print/PDF, both languages)
immediately below the TB totals row stating the source's claimed totals, the
detail sums, the difference, and that the detail-derived figures are
authoritative. Seven new Settings keys: `src_total_debit/credit`,
`detail_total_debit/credit`, `totals_row_honest`, `totals_cell_kind`.

### 2 — `totals_row_honest` on all four surfaces, distinct from `tb_balanced`
On-screen banner (round 6), Statements banner (now carries BOTH lines —
unbalanced and totals-dishonesty, as separate sentences), the Settings keys,
and the audit (balanceWarning fires on either condition). A balanced-but-
lying-totals file and an honestly-unbalanced file are reported as the
different failures they are.

### 3 — Totals-cell diagnosis (verified on the unbalanced scenario file)
**Answer to the auditor's item 5:** the totals cells are **pasted literal
values** (t:'n', no formula) — in both the unbalanced and the balanced scenario files.
Not a truncated SUM range. The parser now detects this per file
(`totalsCellKind`), and the warning text says which it is: "the totals cell
is a pasted literal value, not a formula — the export is inconsistent with
its detail" — the escalate-to-your-accountant advice, not fix-your-spreadsheet.

### 4 — Diff summary travels with the export
`diff_removed/added/changed` + `diff_net_effect` written into Settings —
aggregate counts only, no account names, no
per-account figures, keeping the privacy boundary intact. The session-only
fingerprint comparison (round 6) feeds it.

### Demo guidance (auditor's item 6, noted for `6-ship`)
The unbalanced scenario is the guard demo (10 seconds, after the balanced
flow), never the hero demo.

**Regression:** round-7 suite 24/24; all eleven suites green (230 checks).


---

## Round 8 (tolerance boundaries, text-typed totals, honest diff status)

### 1 — Tolerance contract locked (the hero-demo path)
**Finding:** the check already used a 1.00-per-side tolerance and the
detail-difference as the primary metric — the balanced scenario was already
green (1-cent credit residual stays honest). The auditor's fear (zero
tolerance) did not materialize, but the contract is now explicit and locked:
  - `TOL = 1.0` documented at the check: per-side comparison of each stated
    total against its own detail sum; primary balance metric is the detail
    difference (ΣD − ΣE); never stated-vs-stated.
  - Boundary semantics: residual of exactly 1.00 passes (pasted totals land
    on whole cents), 1.01 flags — verified with fixtures at ±1.00 and ±1.01.
  - **Locked regression:** the balanced sample asserts `tb_balanced = TRUE`,
    `totals_row_honest = TRUE`, `tb_diff = 0.01`, no banner, no note,
    identity 0.01 — the green demo path cannot regress silently.

### 2 — Text-typed totals cells (F825 '-0.00')
The source's balance-total cell is a STRING. Now detected per file:
`totals_cell_kind = 'literal-text'` with the offending values captured,
reported in Settings, in the Statements banner, and in the TB reconciliation
note ("pasted literal value in a text-typed cell"). Never coerced; the
totals row is excluded from all leaf sums by construction (leaf rows only; the
string cell never enters any sum).

### 3 — Honest diff status + optional comparison
  - Always-on keys: `accounts_total` / `leaves_total` / `parents_total` /
    `ΣD` / `ΣE` — a reviewer can compare two reports by hand.
  - `diff_status` key: "compared with previous source (same session)" or
    "no prior import to compare" — never an unexplained absent key.
  - New "Compare with a previous trial balance" button on the Overview:
    opens a second file picker, parses the previous file in memory, computes
    `diffTBs()`, writes the aggregate counts, discards
    both. Client-side, nothing persists, privacy guarantee intact.

**Regression:** round-8 suite 27/27; all twelve suites green (257 checks).


---

## Round 9 (mapping claims investigated; hardening added)

### 1 — The four `سليم` badges: claims evaluated against the actual export
**Every §1 claim was tested directly** — the export's formulas were resolved
to their referenced rows and evaluated against the workbook's own written
cells, then compared to raw-leaf sums:
- `inv_funds = 0.00` current / a large prior amount is **genuine scenario data**: the fund
  the divested leaf was liquidated this period — the YoY issue we have verified since
  round 1. Not a mapping gap.
- unearned revenue in the current build — matches the raw leaf
  exactly. (The audited export appears to predate a fix or mix inputs.)
- purchases = exactly Σ51* leaf sum. The claimed "purchases" figure
  matches **no scenario we hold**: it is neither scenario's data nor
  5-11-file data (Σ51* = 55.9M).
- The referenced rows hold the right account codes.
**Hardening added regardless** (the failure class the audit feared is real):
`statements.completeness` — every top-level family (1–6) with a non-zero
leaf total must be fully assigned to statement lines, or the model reports
an explicit `unmappedFamilies` defect instead of a silent 0.00.

### 2 — Cost-completeness guard
A contractor whose WIP exceeds 50% of current assets AND whose gross margin
reads above 40% gets `n/m` on gross margin, net margin, ROE, and break-even
coverage, with bilingual text: "cost base may be incomplete — no reliable
profitability verdict until cost lines are reviewed." On the real file
(WIP = 64% of CA, margin 52%) all four now flag. Liquidity ratios are
unaffected.

### 3 — Banks gross/net on Comparison
The banks line is relabeled "البنوك (إجمالي قبل المكشوف)" and a computed
net line (gross − overdraft) sits directly after the
overdraft row, so no reader can add 9.6M and 8.55M into 18M.

### 4 — −0.00 normalization
All Comparison rows normalize sub-cent values to plain 0 (including the
prior column) — no mixed `0.00` / `-0.00`.

### Independent recompute guards (the audit’s verify list)
`verification.js` now recomputes from raw leaves: P&L revenue, total uses,
net result, and purchases — each must match the statement values to the
cent, so a coincidental identity tie can never mask a two-sided mapping
error. All green on the scenario and demo files.

**Regression:** round-9 suite 18/18; all thirteen suites green (275 checks).


---

## Round 10 (cost-coverage replaces the heuristic; label-first helpers)

### 0 — Retraction acknowledged
The auditor retracted the Round 9 §1 claims after verifying against the
source: the leaf-sum purchases figure was correct, the identity was a genuine tie,
and the wrong figure came from reading statements by numeric offset
instead of by label. The label-first verification method (resolve formulas →
referenced rows → evaluate → compare to raw leaves) is now a shared helper.

### 1 — The cost-completeness guard was wrong; replaced
**The Round 9 heuristic (WIP > 50% of CA AND margin > 40%) fired on correct,
complete data** — suppressing the product's core profitability output on the
good book. Replaced with a real cost-coverage test:
- `n/m` fires ONLY when the raw 5x/6x leaf sum does not reconcile with
  Total uses (±0.01) — a genuine defect signal.
- The unusual-shape case (high margin, heavy WIP, complete data) downgraded
  to a visible NOTE on the gross-margin row: "unusually high gross margin —
  review project cost classification." The number stays, the reader is
  prompted, nothing is hidden.
- On the scenario file: gross margin **visible, سليم, with the note**;
  net margin, ROE, break-even all visible. A genuine-incompleteness fixture
  (a dropped 5x family) asserts n/m with the reconcile-failure text.

### 2 — Stale slice-5 assertions reverted
The two tests that were edited to expect `n/m` now expect `ok` again —
"a test suite that was edited to match a bug will not catch that bug again."

### 3 — Label-first test helpers
`tools/helpers.mjs`: `resolveStatementRow(label)` and
`resolveFormulaRef(label)` — resolve labels to rows, evaluate the formula's
referenced Trial Balance row, and return the value with the account code.
Used by the round-10 suite; available to every future suite so a layout
shift can never silently mis-attribute a figure.

**Regression:** round-10 suite 13/13; all fourteen suites green
(288 checks). Round-9 suite updated to the corrected guard semantics.


---

## Round 11 (line-by-line export audit: five fixes)

### 1 — Previous-year banks/overdraft split (the vanished prior break)
**Root cause:** the overdraft reclassification removed the overdrawn leaf
the overdrawn leaf from banks for BOTH columns — but its PREVIOUS balance was positive
(a positive prior), so the prior-year bank balance vanished and the previous-year
balance sheet went out by exactly that amount.
**Fix:** the split is now COLUMN-AWARE, per leaf: banks = Σ IF(cell>0, cell, 0)
and overdrafts = Σ IF(cell<0, −cell, 0), computed independently for the
current and previous columns (live IF formulas in the export). Banks previous
(including the leaf's positive prior); overdraft previous = 0.00;
the previous-year balance sheet now ties to 0.01.

### 2 — Suppliers/other-payables per-leaf debit/credit split
**Root cause:** netting mixed-sign liability lines hid real liabilities —
94 supplier leaves netted into one 15.4M advances number.
**Fix:** per-leaf split: debit-balance leaves → an advances line under assets
(large prepayment leaves); credit-balance leaves stay as liabilities
(payable-side leaves). Live IF formulas; advances follow the source
section (current-liability debits → current assets; related-party debits →
non-current assets). Identity ties to 0.01; total assets recompute correctly
(the honest gross presentation of both sides).

### 3 — Ratio guard cell reference + Arabic name
The status guard referenced `Settings!B5` (the fp_counts row) instead of the
tb_balanced row — a latent bug that happened to be harmless until the row
order shifted. Now captured from the actual setCell (B18 today, resolved by
key in tests). Ratio #10 renamed to تغطية نقطة التعادل.

### 4 — Comparison: live net-banks + variance-based materiality
Net banks row now carries live formulas (`=Statements!B8−Statements!B44` per
column) instead of hardcoded values. Materiality lives in Settings
(`yoy_material_abs`, editable) and evaluates on the VARIANCE `ABS(B−C)` —
the 8.5M overdraft movement is significant, never 'غير ذي دلالة'.

### 5 — Cached results, new sheets, formatting
- 64 statement formulas carry `{ formula, result }` cached values so
  mobile/WhatsApp previews show numbers without recalculation.
- Three new sheets: **Changes in Equity** (live refs to Statements),
  **Cash Flow** (indirect, simplified: net profit + depreciation + working
  capital deltas from the previous column), and **Notes** (leaf detail per
  group). Nine sheets total.
- TB numeric columns widened to 19; Ratios col 7 at 45; wrapText on the long
  text columns; Comparison and Ratios print landscape; soft conditional
  fills on status cells (green/amber/red); row 1 on every sheet links live
  to the Settings company cell (edit once, follows everywhere).

**Regression:** round-11 suite 25/25; all fifteen suites green
(313 checks). verification.js updated to per-leaf split parity (still an
independent classifier).

**Note on the changed totals:** the per-leaf split (Bugs 1–2) moved several
anchors — total assets 204.3M → 227.9M, current ratio 6.03 → 5.43, D/E
3.23 → 3.72 — all recomputed and verified against raw-leaf sums; the
identity and prior-year check tie at 0.01 on both sides. These are the
correct gross-presentation figures.


---

## Round 11 completion — chart PNGs embedded

`charts.js` was refactored so the on-screen charts and the export share one
`buildChartConfigs()` source (single source of truth, same as the statements
model). At download time, `chartSnapshots(state)` renders each chart onto an
offscreen canvas at print resolution (900×500–600, `animation: false`) and
returns PNG data URLs; `downloadExcel` captures them and the Charts sheet
embeds each via `workbook.addImage` with bilingual titles, below the
live-formula data block.

**Verified end-to-end:** a fresh browser download contains 3 embedded media
(62KB / 21KB / 28KB — real chart renders, not placeholders) alongside the
nine sheets. Node-side embedding also verified (synthetic PNGs → 3 media on
reopen). When no charts are mounted (Node path), the sheet degrades to the
live-formula data block as before.


---

## Round 12 (six export fixes on the unbalanced-file build)

### 1 — Company header row
**Root cause:** `setCell` started at the same row (5) as the fixed company
cell, so `fp_counts` clobbered it and every A1 header link showed
the wrong leaf count. Settings data rows now start at row 6; the company cell is
protected; the duplicate company setCell removed.

### 2 — Cash Flow parentheses + cached zeros
`-A-B` is not `-(A-B)`: the receivables and WIP deltas were missing
parentheses, changing −4.22M → −1.20M and −16.36M → −86.30M. Fixed, and the
net-cash-change row now caches the actual delta (75.87M on the 5-11 file)
instead of 0.

### 3 — Comparison column E materiality reference
Column E referenced the RATIO row (0.005) while column F referenced the
absolute row — E now uses `yoy_material_abs` (B37) in both columns.

### 4 — Cached Total Equity + suppliers prior sign
Total Equity's cached value excluded the period result (the
`net_profit_eq` line was written outside `emitModelLine` so never entered
`lineResults`). Now cached with the recomputed value, matching the
Changes in Equity sheet. Suppliers prior: the per-leaf split's previous
column now follows the same sign rule as the current column (positive prior
→ advance then; negative prior → liability then) — the liability line's
prior sums only negative leaf priors, displayed positive, over the FULL
family (formulas reference the family, not the current-column subset).

### 5 — Customer advances direction + BE formula text
`adv_customers` (219) is a LIABILITY whose key merely starts with `adv_` —
the export's split branch chose the sign direction by key prefix, emitting
`IF(>0)` for a liability. Direction is now chosen by SECTION. Ratio #10's
formula text updated to الإيرادات ÷ إيراد نقطة التعادل.

### 6 — Overview balance-check row
The check printed the totals ROW's claimed values (identical 487M ≠ 487M on
the lying file). It now displays the DETAIL sums
(ΣD ≠ ΣE by the computed gap) so the failure is visible at a glance.

**Audit update:** the double-map check now excludes split liability lines
(the advances and liability formulas test the same family rows with
disjoint sign-conditions, like the overdraft — by design, not a defect).

**Regression:** round-12 suite 19/19; all sixteen suites green
(332 checks).


---

## Round 13 (executive Excel redesign)

### 1 — Executive-first sheet order
New **لوحة القيادة / Executive Dashboard** as Tab #1, followed by
Statements → Comparison → Ratios → Changes in Equity → Cash Flow → Notes →
Charts → Trial Balance → Settings (data/config last). ExcelJS orders sheets
by each worksheet's `orderNo` (which persists through write) — assigning
the target sequence directly; verified by write→read round-trip.

### 2 — Chart rendering rebuilt
- **Solid white background + subtle border** painted before every draw
  (WHITE_BG plugin) — no more transparent PNGs on white sheets.
- **High-contrast ink (#0F172A)** bold 13–16px text for titles, axes,
  legends; **value labels** (bold dark numbers) on the revenue/expenses
  bars so each chart is self-explanatory.
- Executive palette: navy #1E293B, teal #0F766E, coral #DC2626, slate
  #64748B; status-colored ratio bars (green/amber/red).
- Bilingual chart titles with unit ("تركيبة الأصول (بالريال)").

### 3 — The Dashboard (Tab #1)
- Gridlines hidden; Col A = 2.5-wide spacer margin; content from Col B.
- **Header banner:** full-width navy bar (rows 2–4) with white bold company
  name (live ref), report title + period (row 5), and a live balance-status
  pill (row 6: green "✓ ميزان متوازن" / red "✗ غير متوازن", formula-driven).
- **4 live KPI cards** (Total assets, Revenue, Net profit, Current ratio):
  soft-tinted #F8FAFC cards with #CBD5E1 borders, muted 10pt labels, bold
  18pt live-formula values, number formats.
- **Charts grid:** the two square charts side-by-side (cols B and H), the
  wide ratios chart below — 3 embedded PNGs (6 media total with the Charts
  sheet), aspect-preserving placement.
- **Note box under every chart:** #F1F5F9 callout, wrapText, 34pt rows,
  1–2 lines explaining what the chart shows and the takeaway.

### 4 — Presentation polish on all report sheets
- Gridlines hidden everywhere; header rows 30–32pt; data rows 24pt.
- Zebra striping (#F8FAFC) with thin #E2E8F0 dividers on Statements,
  Comparison, Ratios; totals close with thin-top/double-bottom navy
  borders; status pills (soft green/amber/red) preserved.
- **Explanatory 2-line footer** on every presentation sheet (Statements,
  Comparison, Ratios, Equity, Cash Flow, Notes): what the table shows and
  the key takeaway, including a balance-aware Statements footer.
- Column widths ≥19 on all number columns (no `###`).

**Regression:** round-13 suite 28/28; all seventeen suites green
(360 checks). Formulas, caches, audits, and all prior-round guards
untouched (two round-3 checks updated to exclude the new footer-note
rows — merged text, by design).


---

## Round 14 (native charts + text fixes on the audited export)

### 1 — Dashboard KPI formulas
The KPI cells referenced `B23`/`B63` etc. WITHOUT the `Statements!` prefix —
local refs pointing at empty Dashboard cells (0.00 and #DIV/0!). All four
KPIs now carry full `Statements!` refs; B2 (company) is a live
`IF(Settings!B5="","غير محدد",Settings!B5)`.

### 2 — REAL native OOXML charts (PNGs replaced)
`src/native-charts.js`: a JSZip post-processor (JSZip vendored for the
browser at `libs/jszip.min.js`) that injects genuine
`xl/charts/chart{1,2,3}.xml` + `xl/drawings/drawingCharts1.xml` into the
written buffer, wired through `[Content_Types].xml` and the Dashboard
sheet's rels:
- chart1: doughnut, asset composition, bound to the Dashboard's live data
  block (labels + `Statements!`-referenced values)
- chart2: clustered column, revenue/expenses/net-profit, bound to the live
  Statements total rows (union refs)
- chart3: clustered horizontal bar, ratios actual vs benchmark, bound to
  `Ratios!A5:D14`
Charts are interactive (tooltips, recalculate on data edits), carry bold
#0F172A titles/labels, and anchor via twoCellAnchor at exact aspect
preserving positions. Verified: the zip contains all three chart parts +
content-type overrides + 3 anchors, and the workbook reopens cleanly.

### 3 — Charts sheet removed
The redundant PNG tab is gone — nine sheets: Dashboard → Statements →
Comparison → Ratios → Changes in Equity → Cash Flow → Notes → Trial
Balance → Settings. The asset data block lives off to the right of the
Dashboard (cols N/O) where chart1 binds to it.

### 4 — Text clipping and alignment actually fixed
- `wrapText: true` with vertical-middle and RTL-aware horizontal on EVERY
  data cell in Comparison and Ratios (was null before).
- Dynamic row heights from the longest cell text: 56pt / 48pt / 42pt /
  26pt tiers — 13 tall rows on Comparison, 48pt rows on Ratios.
- Comparison E (%) and F (التقييم) headers centered.
- Ratios col G (الحل المقترح) width 45.
- Pastel status fills (#DCFCE7 / #FEF3C7 / #FEE2E2) on both sheets, derived
  from the model's statuses (formula cells can't be read pre-calculation).
- `polishTable` now preserves dynamic heights (only raises to 24, never
  flattens) and skips status columns so zebra striping doesn't overwrite
  the pills.

**Regression:** round-14 suite 23/23; all eighteen suites green
(383 checks). Round-13 expectations updated for the round-14 changes
(9 sheets, no PNG media, live B2 link).


---

## Round 14b (browser crash: Buffer is not defined)

**Root cause:** the round-14 download path used Node's `Buffer`
(`Buffer.from(await wb.xlsx.writeBuffer())` and JSZip's `nodebuffer` output)
— `Buffer` doesn't exist in the browser, so clicking Download Excel threw
`ReferenceError: Buffer is not defined` and no file downloaded.

**Fix (browser-safe types throughout):**
- `excel-export.js`: `new Uint8Array(await result.wb.xlsx.writeBuffer())` —
  an opaque view that works in both environments; `Blob([buf])` accepts it.
- `native-charts.js`: `zip.generateAsync({ type: 'uint8array' })` instead of
  `nodebuffer`.

**Verified end-to-end in a real browser:** sample loaded → Download Excel
clicked → file downloaded (87KB). The fresh file reopens cleanly with the
9-sheet executive order, contains the three native chart parts
(`xl/charts/chart1-3.xml`), all four Dashboard KPIs carry `Statements!`
prefixed formulas, B2 links live to Settings, and Comparison wrapText is
56/56. All eighteen suites green (383 checks) with the updated types.
