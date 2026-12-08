# Planting Intelligence · Animation Round 02B (three action tests)

Three independent action tests on the merged product, about 40 s in all. This is not the 7-minute film and not continuous chapters.
Each test is its own HyperFrames composition and can be previewed alone. `index.html` plays all three with 0.5 s of white between them.
Review page: `preview.html` (player controls stay outside the frame).

- Product: `6cab752` (merge of the accepted Site Setup camera refinement 4a8ea14 into `feature/pi-final-implementation`, tag `lock/round02b-product`). `product/` is a `git archive` copy of that commit (not in git).
- Format: 1920×1080, 30 fps, white ground, the product's Instrument Sans (`document.fonts.ready` before the timeline is built), no voice, two or three quiet sounds per test.

| Test | Length | What is real | What the film adds |
|---|---|---|---|
| A · Site assembly | 13.0 s | 01 Site Setup on the Main Mall model, product renderer and camera. A real click on **Exploded** (the product's 0.9 s fly) and a real click on **3D** (the reassembly). Frames from `capture/shot_a.mjs`. | The cursor on the recorded button positions, and a light veil over the two side panels while the layers move. |
| B · Conditions × Beds → Zones | 12.0 s | Three clean sheets (the product's own `ui=0` mode) at one camera: the conditions before any bed exists, the 11 imported beds (real file chooser, `MainMall_Drift_Beds.geojson` unchanged), and the zones. The real UI follows at the same camera (registration checked: 0 px shift). A real click on B04 on the plan, the product's own camera move onto it, then the real **Design priority** control for that bed: Habitat → Spatial. The zones change from 2 sun classes to 2 path-distance classes (both 31 zones in total). Frames from `capture/shot_b.mjs`. | One line of words over the sheets (Conditions × Beds → Zones, with a short note each, no numbers). Dissolves of 0.4 s between sheets, and 0.15 s between the real before and after frames of the priority change (the product changes it at once). |
| C · Palette + Brush stroke | 13.6 s | The tool's **Composition Example** (`?project=example`, not the Main Mall design). A real pick of the Summer peak brush, then one real press and 60 real mouse moves along Round 01's logged path on Open Bed. It ends on the real uncommitted preview: "243 of 522 plants shown · nothing is in the design yet", and the design total stays 4,908. The Complete bed / Keep partial dialog is not shown. Frames from `capture/shot_c.mjs`. | One 1.5× push in and out about a fixed point while the cursor is still. During the stroke a 2× frame of the same region is shown, framed identically, so the hand-over is seamless. The film's arrow hands over to the product's own brush ring when it reaches the bed. |

Every picture is a screenshot of the real tool. No frame is drawn, painted, generated or moved to fake a camera.
Motion inside the tool (A's explode and assemble, B's camera move onto B04) uses Playwright's virtual clock. Each 12.5 ms of product time gives one screenshot, and each screenshot is shown for one film frame. These moves are therefore real frames in slow motion: 2.67× for A and B.
In C, each real mouse move is held for about 1.8 film frames. No live AI API is called, and nothing is sent anywhere.

## How it is built
1. `capture/shot_{a,b,c}.mjs` drive the real tool in a throw-away Chrome profile (SwiftShader) against `product/`, served by `capture/lib.mjs` on port 8823. They write PNG frames to `assets/captures/raw/shot-x/` (not in git) and a `state.json` with cameras, click points, counts and notes.
2. `tools/build_plates.py` reads `timeline/shot-x.json`, lays real frames on film time, and encodes video plates into `assets/plates/` (H.264 bt709, crf 14). The frame-by-frame source table is in `timeline/shot-x.frames.json`.
3. `tools/gen_html.mjs` writes `compositions/shot-{a,b,c}.html` and `index.html`. All clip timing is static HTML; all motion is one paused GSAP timeline (`window.__timelines.root`), built by `shared/film.js` together with `shared/shot-{a,b,c}.js`, `shared/cursor.js` and `shared/motion.js`.

Changing timing: edit `timeline/shot-x.json`, then rebuild.
```bash
cd /Users/kay/Desktop/ARCH540/PI_Demo_Studio/Animation_Round02B
source tools/env.sh
python3 -I tools/build_plates.py b      # one or more of a b c
node tools/gen_html.mjs
npx hyperframes lint . && npx hyperframes check .
```
Re-capturing (about 15–20 min): `tools/sync_product.sh` (product copy), then `tools/capture_all.sh`.
Local preview: `python3 -I tools/serve.py --port 8822`, then open http://127.0.0.1:8822/Animation_Round02B/preview.html.
An optional MP4 can be made with `tools/render.sh [a|b|c|all]`. It is not required this round.

## Skills used
- **Stageshow v1.1.1:** travel ease `0.45,0,0.1,1` and arrive ease `0.25,0.8,0.25,1`; cause → action → consequence → reading time; one main action per beat; results held at least 2 s; camera and cursor never move together; one push in and out (C only); the cursor aims off text; few, light sounds.
- **HyperFrames 0.10.23:** static clips, one seekable timeline, `lint` (0 errors), `check` (passed), `snapshot` for seek and seam checks, and the `<hyperframes-player>` for the review page.
- **GSAP:** all film motion. The cursor and the zoom are driven by property setters, not `onUpdate`, because the runtime seeks with events suppressed. Every seek gives the same picture (checked: two seeks to one time are pixel-identical).
- **Playwright:** real paths, real clicks, isolated profiles, virtual clock.
- **three.js:** only the product's own renderer, at its merged camera framing. No second engine was built.
- **Impeccable:** the installed engine 0.1.18 has no `doctor` command. Its local `detect` ran once on the review page and film CSS, with telemetry forced off (`IMPECCABLE_NO_TELEMETRY=1`). It made 2 findings: low footer contrast, now fixed; and "overused font" for Instrument Sans, which is kept on purpose because it is the product's font.

## Checks done
- Watched A, B, C and the combined film at full speed in the browser pane. The video plates stayed within one frame of the timeline throughout (sampled every 2.5 s: at most 18 ms apart).
- Console: only the player's own sandbox warning. Every asset loads with 200 or 206.
- C's plate hand-overs at 5.3 s and 10.3 s show the same framing. The 10.3 s hand-over differs slightly in pixels because the product redraws the plants after mouse-up; this is not visible at speed.

## Limits and open items
- `hyperframes lint`/`check` still give advisory warnings: each shot's overlay should be its own sub-composition mounted with `data-composition-src`, and the notes text is 22 px, below the 28 px phone floor. The overlays stay in one file this round.
- In B, the side panels of the real UI cover the two ends of the planting strip at the sheet camera, as the product draws them. B04 itself is clear. After the click, the framing of B04 is the product's own panel-aware camera.
- In C, the push in keeps Open Bed and the paint banner together. Neighbouring beds run off the frame edge, as they already do in the full UI.
- `scout/` holds the scouting scripts for A. `review/round01.html` (local only) plays the Round 01 MP4 for comparison.
- Not in git: `product/`, `node_modules/`, raw captures (~280 MB), Round 01 reference captures, and the bed GeoJSON (`assets/data/`, from `../Demo_Bed_Design`).
