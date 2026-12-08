# PI Final Implementation · candidate handoff

Branch `feature/pi-final-implementation`, from `6f2da52` (feature/fable-final-refinement). Offline only: live AI off, no paid request, ledger not touched (51 requests, US$ 1.273931, checked before and after Gate B).

Start: `python3 -I tools/serve.py --port 8815` → http://127.0.0.1:8815/
Preview (independent, not the official site): https://kaiyankay.github.io/Generative-Planting-Dev/preview/pi-final-implementation/

## Gate B targeted refinement (commits 96aa17e … Gate B handoff)

F02 Export: **OUT OF SCOPE** for Gate B, unchanged.

| ID | Result | Test evidence | Unresolved / unverified |
|---|---|---|---|
| F01 constraints | Resolved. Trial, Apply and the check use one standard: `previewReplace` settles later placements exactly as Apply does, and the trial lists the placements it moves. A refused trial or move names the conflicting placement and distance ("Row B: 0.42 m where 0.60 m is needed"). Layer rule L-1 is unchanged: groundcover under the outer half of a shrub, lower plants under a tree crown and clear of the trunk. Same-layer discs are never allowed to overlap. | placement 53/53 (new: Row→Area, Area→Row, Row from scratch, row spacing edit, named conflicts, legal move commit + undo). Browser: Example trial Apply 4908→4817 + Undo; Row drawn by clicks on empty Bed B (1804→1813, verify ok); legal Move by clicks (Moved, kept there, lock 1, verify ok, Undo/Redo restore) | none known |
| F03 Designer Bias | Resolved. One source (`src/mix/prefs.js`, rules DB-1) feeds the rule path and the AI context. Favourite = preference, Must include = reported if missing, Exclude = an AI proposal that contains it is refused (`EXCLUDED_PLANT`), Manual = kept. The live note says which choices were met. | designer-bias 8/8 (mock provider, fetch guard: 0 network) | live model not exercised (by rule) |
| F04 Database | Resolved. Caption = count only; 02 origin as tooltip; ground in the Site column header; scope-back line only after a temporary change; footer hint removed. | browser | — |
| F05 Open exploration / Under Trees | Resolved. Open exploration uses the Start composer (+ Reference, send). The Under Trees sample is drawn under one crown, with the Form crown, and the recorded crown area per bed (e.g. Bed C 99.8 of 532.1 m²). | browser: Discover 22 candidates, Evergreen floor detail | Form crown is a diagram, not measured |
| F06 05 Fit / 3D / site↔bed | Resolved. Whole-site Fit frames the planted beds: 5.2→6.7 px/m, planted extent 22 %→36 % of the frame. Bed labels are clickable. Whole site / bed / Close-up switch. | browser at 1440 | building colours not changed (shared renderer); improvement is framing only |
| F07 Realistic View | Resolved. One header row (Plant references · progress · Confirm all); Render line + site photo in the footer. | browser | Render stays disabled (no render API) |
| F08 trial / Inspector | Resolved. A failing trial shows the conflict list with Show (discards the trial, selects the placement); canvas bar says why in one line; Apply/Discard only in the panel. | browser with an injected failing preview (1804 plants unchanged) | the Example has no real failing trial left, so the failure UI was driven by injection |
| F09 consistency / AI state | Resolved. AI state is in the header only when live; "AI offline" sits beside the Start send button; 04 view group centred like 03/05. | browser 1440 | 05 keeps its outputs as left stage tabs |
| F10 Import panel | Resolved. Terrain is the main path, other drawings/references folded (open when they hold files), one footer line; Assemble note shortened. | browser: dialog fits without scrolling | Assemble not clicked in this round |
| F11 647.50 vs 651.01 m² | Explained, test fixed against data, not loosened. Data 1.1 keeps 43.755 m² of lawn that 1.0 dropped outside the section limits; the build report gives section 3 = 651.01 (1.1) vs 647.529 (1.0). The site test now reads the build report of the data it loads (±0.05); the 1.0 literal stays. | site 1.0 45/45, site 1.1 45/45 | — |

## Tests on the Gate B head

| Suite | Result |
|---|---|
| tests/placement-tests.html | 53/53 |
| tests/designer-bias-tests.html | 8/8 (new) |
| tests/site-tests.html | 45/45 |
| tests/site-tests-data-1.1.html | 45/45 |
| tests/design-tests.html | 42/42 |
| tests/names-tests.html | 15/15 |
| tests/workspace21-tests.html | 23/23 |
| tests/workspace22-tests.html | 20/20 |
| tools/ai_backend/run_tests.py | 85/85 (fake transport, 0 vendor requests) |

Network during the browser checks: localhost only, plus the existing plant photo from upload.wikimedia.org; 0 AI provider requests. `tools/r3_1/smoke.py` is outdated and was not run.

## Stage A issues (kept, not re-audited)

| ID | State | Where |
|---|---|---|
| U01, N01 | Resolved | Start: brief first with + Site photo / + Reference / + Drawing and send; three equal cards; Continue saved project and Composition example as links; Import on a saved project asks add-or-new |
| U02, N02 | Resolved | 01/02 tools in the shared tool row; Inspector concise, value and unit joined (NBSP), classing notes folded |
| U03, N03 | Resolved | 03 Database tab; + Add plant with AI assisted / Manual; AI path is the existing session preview (offline says so); existing taxon is opened, not duplicated |
| U04 | Resolved | Back names its origin ("← Back to My Palette" etc.) and keeps the selection; Discard drops it |
| U05 | Resolved | Intention landing top-aligned on white, no map behind |
| U06, N04 | Resolved | My Palette without scope, one primary action per state; pages start under the 106 px header + tool row |
| U07 | Resolved (hierarchy) | 04: Plan / 3D, Community / Individual under Plan, one 3D entry. Font sampling was NOT REPRODUCED in the audit |
| U08 | Resolved | Picking an Area brush opens Plan · Individual once |
| U09 | Resolved | 05 bar has no standing counts |
| U10, N06, X07 | Resolved | One "Review N" entry only when needed: bed · recipe · count per row, Open in Planting Layout (bed focused, placement selected), Re-check; out-of-date beds named on the canvas ("Bed C · out of date"); height estimate row is in the same list |
| U11, N08 | Resolved | Export: four equal cards, six formats. .svg = current plan drawing (Community or Individual), .csv = schedule, .pdf = existing printable page (tooltip says it is not the full report), .dxf / .obj / .ifc aria-disabled as planned |
| U12 | Resolved | Exact nav labels, single-baseline v2 header, tool row below; 1024 holds |
| N05 | Resolved | Left panel gives parameters only; the instruction is said once over the canvas; during a stroke only the stroke bar speaks |
| N07, X05 | Resolved | Realistic summary counts the reference in use (system photo / yours / drawn form only); Remove photo / Restore photo |
| X01 | Resolved | 04 toast sits above the dock inside the workspace |
| X02 | Resolved, code-checked | Keep partial = placement + decision merged into one history step. No fixture produces a held partial, so it was not driven in the browser |
| X03 | Resolved | Export focuses the dialog, Tab / Shift+Tab wrap inside, Escape closes, focus returns to Export (checked with real keys) |
| X04 | Resolved | Realistic Done returns to the drawing it was opened from, with its camera and month |
| X06 | Resolved | tools/deploy_preview.sh writes a public layers.json without the two private layers (dry-run on the real manifest: 6 → 4) |

## Limits to know

- The .svg keeps every committed plant even when a layer is hidden, so its legend still adds up to the schedule.
- No integrated PDF and no render: .pdf opens the printable page; Render stays disabled, no example image is shown.
- Local XY / model / mix specification JSON, bloom calendar CSV, current view PNG and the Design Tour moved from Export to the Project menu at 05.
- The AI-assisted Add plant path was only exercised offline.
