# PI Final Implementation · candidate handoff

Branch `feature/pi-final-implementation`, from `6f2da52` (feature/fable-final-refinement). Stage A only: offline, live AI off, no paid request, ledger not touched (51 requests, US$ 1.27, as before), not deployed.

Start: `python3 -I tools/serve.py --port 8815` → http://127.0.0.1:8815/

## Tests run on the final commit

| Suite | Result | Note |
|---|---|---|
| tests/site-tests.html | 45/45 | |
| tests/site-tests-data-1.1.html | 44/45 | inherited: "two different regions" 647.5 vs 651.01, same as baseline |
| tests/design-tests.html | 42/42 | |
| tests/placement-tests.html | 49/50 | inherited: [A] obstacles and neighbours, same as baseline |
| tests/names-tests.html | 15/15 | |
| tests/workspace21-tests.html | 23/23 | |
| tests/workspace22-tests.html | 20/20 | |
| tools/ai_backend/run_tests.py | 85/85 | fake transport; 0 network attempts, 0 vendor requests |

Browser smoke at 1440, 1280 and 1024: every stage, no overlapping or clipped control in the header or tool row. Provider requests during the journey: 0 (only localhost; `/api/ai/health` 404 = AI offline).

## Issues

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
- 05 Fit was left as it was (whole site in the free part of the window).
- The AI-assisted Add plant path was only exercised offline.
