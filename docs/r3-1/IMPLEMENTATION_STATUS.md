# R3.1 workflow integration · implementation status

Written 2026-12-03. Contract: `PI_R3_1_Agent_Handoff/IMPLEMENTATION_CONTRACT.md` (frozen 2026-12-02), reference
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
| 03 | partial | The worker on this stage was cut off by a usage limit before its own checks. Not driven end to end: Add / Remove / Replace with the required-role check, the single review (Apply / Save both / Discard / Undo / History), the hand route for a system whose rule draft is empty |
| 04 | done | One workbench: Layers tree + My Palette left, grouped floating tools, contextual inspector, offline command bar. Kind chosen in hand, per-mix readiness from the engine (`P.can`), spacing from the lattice, row from the line; functional layers from mix roles with hide (display only) and lock; trial apart from the committed result |
| 04 | partial | Also cut off before its own checks. Not driven end to end: Move / Trim / Erase, Local area producing a Mix variant, zoom-dependent issue marks, the Original / Trial strip. `tools/phase04/e2e.py` (the earlier journey) was not updated to the new page |
| 05 | done | Opens on the last bed with committed plants, Whole site and other beds, Plan / Axo / Realistic (morphology preview, said not to be photoreal), plant panel, read-only Layers, January to December with the same instances, asset confirmation, one Export in three classes from committed results only |
| 05 | partial | GLB and DXF are shown as not available. Realistic is a web preview with the six forms; model matching by a language model is shown as not enabled. Fullscreen, print window and photo upload were not exercised |
| Out of scope | not done | Reading CAD / Rhino / Vectorworks into a site model, photo registration, real model calls, 3D asset libraries, format conversion (contract section 7.4) |

## Verification run (no pictures)

- `python3 -I tools/r3_1/smoke.py`: 33 / 33 locally (Intro 6, 01 4, 02 6, 03 4, 04 5, 05 4, project 3, api 1).
  The same script runs against the published page with `GP_URL=<url>`.
- `tools/phase04/run_tests.py --no-write`: 50 / 50, with the new gate K (kind on the assignment, a mix without a
  pattern, `NO_KIND`, older palettes and Composition files still read).
- Earlier suites on this branch: site 45 / 45, design 42 / 42, Phase 02.1 23 / 23, Phase 02.2 20 / 20.
- Not run: `tools/phase02*/e2e.py`, `tools/phase03_2/e2e.py`, `tools/phase04/e2e.py`, `tools/final_ai/*` (their page
  selectors predate R3.1), the offline backend suite, any live path.
- Public copy: `tools/phase03_2/public_release.py scan` finds no private record, sentence or value in the 48 changed
  text files; it flags `assets/demo/ubc-main-mall.jpg` because it cannot read pictures (the file is the credited
  CC BY-SA 4.0 photograph). No key and no `.env` is tracked; `tools/deploy_preview.sh` checks again.

## Blockers and next step

- Blocker met: the organisation's monthly usage limit ended the 03 and 04 workers early. Their code is in place and
  loads; their own acceptance was not finished (see "partial").
- Next: drive 03 Customize and the 04 edit tools by hand on the live page, list what breaks, then update the earlier
  e2e drivers to the R3.1 page before any merge.
