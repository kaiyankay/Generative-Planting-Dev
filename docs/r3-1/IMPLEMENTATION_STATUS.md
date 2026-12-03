# R3.1 workflow integration · implementation status

Written 2026-12-03, second pass the same day (the 03 and 04 flows driven and fixed). Contract: `PI_R3_1_Agent_Handoff/IMPLEMENTATION_CONTRACT.md` (frozen 2026-12-02), reference
`planting_intelligence_review_R3_1.html` (used for workflow and interaction only; it is not deployed).

| | |
|---|---|
| Base | `8bc10bb` = tag `final-ai-integration-stable` = head of `release/phase-04-engine-public` (untouched) |
| Branch | `feature/r3-1-workflow-integration` (pushed; not merged into `main`) |
| Live | https://kaiyankay.github.io/Generative-Planting-Dev/ · commit in `preview.json` |
| Model calls | 0. The usage ledger still reads 47 requests, last written 2026-12-01; it was not reset or touched |

## Reused, adapted, added

- **Reused as they are**: site model and scene (`src/site/model.js`, `scene.js`, `data/main-mall/v1.1`), design workspace
  and its tools (`src/design/workspace.js`, `beds.js`, `cells.js`), knowledge and mix engine, six plant forms
  (`src/mixui/forms.js`), placement solver, the AI provider, tool review, budget ledger and gates (all offline).
- **Adapted**: `src/design/ui.js`, `panels.js`, `inspector.js`, `aibar.js`, `camera.js`, `src/site/app.js` (stages, modes,
  Layers tree, raw condition layers); `src/mix/*` and `src/place/*` (placement kind on the assignment, palette 0.4.0,
  Composition file 1.1.0, both read the older versions); `src/mixui/mixui.js`; `src/compose/compose.js`, `paint.js`,
  `readiness.js`.
- **Added**: `src/project/` (`project.js` one project store, `flow.js` six stages, `layers.js` the Layers tree,
  `conditions.js`, `spatial.js`, `sitesetup.js`, `project.css`), `src/intro/`, `src/overview/`, `src/compose/workbench.js`,
  `src/mixui/r31.js`, `assets/demo/` (photograph, CC BY-SA 4.0, see `CREDITS.md`), `tools/r3_1/smoke.py`.

## Done / partial / not done

| Stage | State | What |
|---|---|---|
| Shell | done | Six stages in every top bar; one project (entry, words, attachments, site statements, layer state, Overview state, asset confirmations) saved in the browser; reload returns to the stage |
| Intro | done | Words + Site photo / Reference image / Drawing file; Main Mall Demo, Import a site, Create a site; offline Interpret saves the context and says nothing was interpreted; demo photo local, only on the Demo card until the demo is chosen |
| Intro | partial | Import a site stages files (named, kept as references) and opens the demo model, and says so. Create a site is marked not available |
| 01 | done | Layers tree left, model centre, Plan / Axo (no Section mode), Import / input as one sheet, object Inspector with Geometry / Properties / Source, short assembly of the demo model |
| 01 | partial | Properties are statements per layer plus design status per tree. Geometry is not editable. A statement that outdates an analysis marks it as outdated in 01 and 02; nothing is recomputed |
| 02 | done | Conditions / Beds / Zones as three peer modes on one canvas; Individual conditions and Derived classifications as two groups; raw layers with unit, areas, source, unknown hatched; bed tools as one grouped floating row; Zones read only with related beds; Clear beds keeps Conditions and can be undone; a picked bed is fitted into the free canvas |
| 02 | partial | Curve tool and recognition from a photo are marked not available. Raw layers are drawn on the 1 m cells of the plantable areas |
| 03 | done | Four optional planting systems on the existing Rainer roles, scope as buttons, Discover and Customize with Plan + Form, relations labelled source record / inference / design intent, My Palette grouped by planting system with Compare, no Group-by dropdown, no forced Area / Pattern / Row |
| 03 | done (2nd pass) | Driven end to end: Add / Remove / Replace in the member list, the open required role said before applying ("Apply anyway"), one review with Apply / Save both / Discard / Undo / Redo / History, a planting system composed by hand when the rules find no draft, a mix saved with no placement kind. Fixed: the review named the member id instead of the plant; a hand-made mix now records its system instead of guessing it from role names |
| 03 | partial | The plant search finds names only (no search by trait). A hand-made mix gets its roles per plant in the hand form; a role left open is said, not blocked |
| 04 | done | One workbench: Layers tree + My Palette left, grouped floating tools, contextual inspector, offline command bar. Kind chosen in hand, per-mix readiness from the engine (`P.can`), spacing from the lattice, row from the line; functional layers from mix roles with hide (display only) and lock; trial apart from the committed result |
| 04 | done (2nd pass) | Driven end to end: Erase, Trim and Move (each one step, one Undo), History, issue counts on the beds from far and the bed's own summary when zoomed in, the Original / Trial strip for a re-set area and for a trial placement, "State the derived values here" committing a trial without changing the mix, a local variant (new mix beside its source, edited in 03, placed on the local area only). Fixed: the variant read under its source's name in Composition; a committed placement kept its trial flag |
| 04 | partial | "Local area…" (re-set a drawn part of a fill) was driven only as far as drawing; its Finish and preview were not checked. Move finds no free position in a dense fill and says why. `tools/phase04/e2e.py` (the earlier journey) was not updated or run |
| 05 | done | Opens on the last bed with committed plants, Whole site and other beds, Plan / Axo / Realistic (morphology preview, said not to be photoreal), plant panel, read-only Layers, January to December with the same instances, asset confirmation, one Export in three classes from committed results only |
| 05 | partial | GLB and DXF are shown as not available. Realistic is a web preview with the six forms; model matching by a language model is shown as not enabled. Photo attach / remove is checked (only the name is kept). Fullscreen and the print window need a real click and were not exercised |
| Out of scope | not done | Reading CAD / Rhino / Vectorworks into a site model, photo registration, real model calls, 3D asset libraries, format conversion (contract section 7.4) |

## Verification run (no pictures)

- `python3 -I tools/r3_1/smoke.py`: 42 / 42 locally (Intro 6, 01 4, 02 6, 03 6, 04 11, 05 5, project 3, api 1).
  The same script runs against the published page with `GP_URL=<url>`.
- `tools/phase04/run_tests.py --no-write`: 50 / 50 at the engine commit (the second pass changed no engine file), with gate K (kind on the assignment, a mix without a
  pattern, `NO_KIND`, older palettes and Composition files still read).
- Earlier suites on this branch: site 45 / 45, design 42 / 42, Phase 02.1 23 / 23, Phase 02.2 20 / 20.
- Not run: `tools/phase02*/e2e.py`, `tools/phase03_2/e2e.py`, `tools/phase04/e2e.py`, `tools/final_ai/*` (their page
  selectors predate R3.1), the offline backend suite, any live path.
- Public copy: `tools/phase03_2/public_release.py scan` finds no private record, sentence or value in the 48 changed
  text files; it flags `assets/demo/ubc-main-mall.jpg` because it cannot read pictures (the file is the credited
  CC BY-SA 4.0 photograph). No key and no `.env` is tracked; `tools/deploy_preview.sh` checks again.

## Blockers and next step

- Blocker met in the first pass: the organisation's monthly usage limit ended the 03 and 04 workers early. The second
  pass drove both stages in one browser session and fixed what broke (four small defects, listed above).
- Next: Kay's design review on the live page; then "Local area…" Finish / preview, and the earlier e2e drivers
  updated to the R3.1 page before any merge.
