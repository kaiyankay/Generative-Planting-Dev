# Film Production 01 · capture plan

Rule for this round: reuse every real frame that already shows the right state, and capture only the missing actions. Each capture runs against `product/` (6cab752) in a fresh Chrome profile, so the formal project is never touched. Frames are 3840×2160 (1920×1080 at device scale 2). Round 02B frames are 1920×1080 and are scaled to the plate size; every seam between the two was compared on identical states (`tools/check_seams.py`: mean difference under 1 grey level).

| Shot | Reused | Captured this round (script › frames) | Why it was needed |
|---|---|---|---|
| E01 | — | `ch01_site.mjs` › `e01_start`, hovers on photo / reference / drawing, hover and click on Main Mall | The entry was never filmed. |
| S01 | — | `ch01_site.mjs` › `s01_clean_all`, `s01_layer_<layer>` (clean display, home camera, one layer at a time) | A diagram of real layers by role. |
| S02 | Round 02B Shot A explode `ex_000–070` | `s02_home`, `s02_hover_exploded`, `s02_exploded`, `s02_hover_lab_trees`, `s02_trees`, `s02_trees_rest` | Readable controls before the click, and the Existing trees label linked to Layers (review P1). |
| S03 | — | `s03_*` (Source, eye hide / show, Terrain, Geometry, whole site) | Inspector reading for two layers. |
| S04 | Round 02B Shot A reassembly `as_000–071` | `s04_hover_3d`, `s04_assembled`, `s04_hover_plan`, `plan_000–054` (virtual clock), `s04_plan`, `s04_hover_next` | Move to Plan and hand over to 02. |
| Z01 | — | `ch02_spatial.mjs` › `z00_*`, `z01_cond`, hover and field frames for sun, canopy, slope, soil moisture | Conditions before drawing. Soil stays unknown. |
| Z02 | — | `z02_hover_beds`, `z02_beds_empty`, `z02_hover_import` (file chooser), `z02_preview`, `z02_hover_add`, `z02_added`, `z02_added_rest`, `outlines.json` | The real import of the 11 beds. |
| Z03 | Round 02B Shot B `sheet_conditions`, `sheet_zones` | `z03_hover_zones`, `z03_zones`, `z03_hover_b05`, `b05fly_000–045`, `z03_b05` | The single diagram plus a real look at B05's Habitat classes. |
| Z04 | — | `z04_*` for All beds, B03 + Light, B04 (`b04fly_000–046`) + Spatial, `outlines_b.json`, `outlines_b04.json`, then the remaining overrides by real clicks (not recorded) and `z04_framework` | B04 reworked per the review: identify the object, show the control, hold the change. |

Recorded states, cameras, click points, UI rectangles and counts are in `assets/captures/ch01/state.json` and `assets/captures/ch02/state.json`.

Checked results (Z04 framework): 11 beds, 31 zones; priorities B01 Habitat, B02 Spatial, B03 Light, B04 Spatial, B05 Habitat, B06 Habitat, B07 Habitat, B08 Spatial, B09 Spatial, B10 Light, B11 Light; B04 Habitat 98.4 / 87.6 m² → Spatial 32.5 / 153.5 m². These match the design report and the offline rehearsal.
