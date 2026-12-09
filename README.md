# Planting Intelligence · Film Production 01: Intro, Site Setup, Spatial Planning

This is the first formal production round of the 7-minute product demo film. It covers Director Script V1 Chapter 01 (E01, S01–S04) and Chapter 02 (Z01–Z04). The round stops at the end of Chapter 02 and waits for designer review. Phases 03–05 are not started.

- **Product:** `6cab752` (`feature/pi-final-implementation`, tag `lock/round02b-product`). `product/` is a copy of that commit and is not in git. No product code, site geometry, Beds, Zones or engine was changed. The formal Main Mall planting project was not touched: every capture runs in a throw-away Chrome profile against a local copy, and nothing is saved. No live AI API is called, and the API ledger is unchanged.
- **Animation base:** Round 02B (`film/animation-round02b`, `fff579b`). This branch, `film/production-01`, reuses its capture helpers, plate builder, cursor, motion and HyperFrames setup. Round 02B's real explode and reassembly frames and its two clean sheets are reused unchanged. Round 01 and Round 02B are left as they are.
- **Format:** 1920×1080, 30 fps, white ground, the product's own type. English narration from Director Script V1, voiced by a local guide voice for timing only.

| Preview | Length | File |
|---|---|---|
| Chapters 01 + 02, continuous | 2:19.3 | `index.html` (`compositions/film-nv.html` without voice) |
| Chapter 01 · Intro and Site Setup | 1:14.0 | `compositions/ch01.html` (`ch01-nv.html`) |
| Chapter 02 · Spatial Planning | 1:05.3 | `compositions/ch02.html` (`ch02-nv.html`) |
| One shot | — | `compositions/shots/<id>.html` |

The review page is `preview.html`. It has a chapter picker, a Guide voice switch, the current narration line and buttons to jump to each shot. The render of the whole film is `renders/film01_ch01-02.mp4` (not in git; deployed with the preview).

## What is real and what is film

Every picture of the tool is a screenshot of the real tool. No result is drawn, painted, generated or edited. Motion inside the tool uses Playwright's virtual clock: each 12.5 ms of product time gives one screenshot, shown for one film frame, so these moves are real frames in 2.67× slow motion. What the film adds: a cursor on the recorded click points, rings and veils that direct the eye, camera framing (zooms on the real frame), short dissolves between real frames, and on-screen words. Every diagram is labelled "Diagram" on screen.

| Shot | Film time | What is real | What the film adds |
|---|---|---|---|
| E01 · Project entry | 0:00–0:09 | The real start page. The pointer hovers the description field and the photo, reference and drawing chips. Nothing is attached or typed. A real click on the **Main Mall** card. | A ring on the chips, and the line "Pictures and drawings are kept as references. Nothing is recognised in a picture." |
| S01 · Site information layers | 0:09–0:24 | Six tiles, each a real render of the Main Mall model by the product with only that layer shown (clean display, home camera). The words under each tile are the product's own (Inspector › What the model is made of). | **Diagram.** The tiles are laid in a grid, then merge into the real assembled model, which the real UI follows. |
| S02 · Exploded site model | 0:24–0:41 | A real click on **Exploded**. The explode is Round 02B's real move, joined to this round's stills on identical states (`tools/check_seams.py`). A real click on the **Existing trees** level label, which selects that layer in Layers and in the Inspector ("For planting · Canopy"). | A zoom on Plan / 3D / Exploded before the click, so the controls can be read. A ring on the selected Layers row and on the Inspector's planting note. |
| S03 · Inspect site information | 0:41–1:01 | The Existing trees **Source** tab with its two records (UBC Vancouver campus trees, City of Vancouver LiDAR 2022). Its eye in Layers (hide, then show again; display only). **Terrain** in Layers, its Source, then its Geometry ("For planting · Slope and elevation"). Back to the whole site. | Zooms on the Inspector, and rings on the records and the planting notes. Each is held about 4–5 s so it can be read. |
| S04 · Reassembly and transition | 1:01–1:14 | A real click on **3D** (Round 02B's real reassembly), a real click on **Plan** (this round's move, sampled the same way), then a hover on **Spatial Planning**. | A ring on Spatial Planning. |
| Z01 · Reading site conditions | 1:14–1:28.5 | The real click on Spatial Planning. Four real fields in Layers: sun exposure, canopy (under crown), slope, soil moisture. Soil moisture shows the product's own **unknown** state; it is never shown as data. | A short dissolve from the click to Round 02B's sheet camera, and a ring on the unknown note. |
| Z02 · Concept to beds | 1:28.5–1:43.5 | **Beds** → **Import shape** → the real file chooser with `MainMall_Drift_Beds.geojson` (unchanged) → the product's import preview → **Add 11 beds**. | The concept sketch `MainMall_Drift_Concept.jpg`, captioned "A drawing by the designer, not the imported file". It is registered to the lawn strip by its outline and shown again over the imported beds "for comparison only". It is never imported. A chip names the chosen file, because a headless browser does not draw the file dialog. |
| Z03 · Conditions × Beds → Zones | 1:43.5–1:57.3 | Round 02B's clean sheets: the conditions before any bed exists, then the zones the tool computed. Then the real UI: B05 on the plan, the product's camera move, and its Habitat composition. | **Diagram:** one sequence that draws the real bed outlines (from the imported geometry) and a mask that keeps the conditions only inside the beds. It is labelled as a diagram, and the computed sheet is labelled "Computed by the tool". |
| Z04 · Designer priorities | 1:57.3–2:19.3 | All beds → **B03** on the plan → Priority for this bed **Light** → All beds → **B04** on the plan. B04's own selected outline and name are held about 1 s at the overview before the product's camera move. Then Priority for this bed **Spatial**: B04's zones change from two sun classes (98.4 / 87.6 m²) to two path-distance classes (32.5 / 153.5 m²), and its boundary stays the same. The last frame is the real state: 11 beds, 31 zones. | B04's outline before the click, a veil over the Global priority panel, rings on "Priority for this bed" and on the result (held about 2.8 s). The closing line says the remaining beds were set with the same control. |

**Compression in Z04:** B02, B08 and B09 (Spatial) and B10 and B11 (Light) were set with the same real controls without recording. The final frame is that real state. Its priorities and per-bed areas match `MainMall_Bed_Priorities.md` (0 differences across 11 beds) and the offline rehearsal: Habitat 4, Light 3, Spatial 4, 31 zones.

## Narration

- `narration/narration.json` is the source of truth: 16 English lines from Director Script V1, each with a start time in its shot and the guide-voice duration. The wording is lightly shortened, and the order and argument are unchanged.
- `narration/script.md` gives every line with its film time. `narration.srt` and `narration.vtt` are subtitle tracks on the continuous film's time.
- `assets/audio/voice/*.wav` is the guide voice: macOS `say -v Samantha -r 150`, local and free, for timing only. `tools/make_voice.py` regenerates them. For the final read, replace the WAVs with the same names, put each length in `dur`, and re-run `tools/gen_html.mjs`. Voice, clicks and picture are separate layers: the voice clips have class `voice`, and the `-nv` compositions leave them out.

## Capture plan and rebuild

See `CAPTURE_PLAN.md` for which frames were captured, which were reused, and why.

```bash
cd /Users/kay/Desktop/ARCH540/PI_Demo_Studio/Film_Production_01
source tools/env.sh
node capture/ch01_site.mjs            # E01–S04 frames → assets/captures/raw/ch01 (PART=s23 redoes S02/S03 only)
node capture/ch02_spatial.mjs         # Z01–Z04 frames → assets/captures/raw/ch02
python3 -I tools/build_plates.py      # every timeline/<shot>.json → assets/plates/<shot>.mp4 (or name shots)
node tools/gen_html.mjs               # compositions, index.html, manifest, narration srt/vtt/script.md
npx hyperframes lint . && npx hyperframes check .
npx hyperframes render . -o renders/film01_ch01-02.mp4 --video-frame-format png
```

To change timing, edit `timeline/<shot>.json`, then rebuild that plate and the compositions. Each shot JSON holds the plate segments (real frames on film time), zoom keys, rings, veils, texts, SVG and the cursor track. `timeline/<shot>.frames.json` records the source of every film frame. Preview locally with `.claude/launch.json` › `pi-film-01`, then open http://localhost:8824/Film_Production_01/preview.html.

## Limits and open items

- **Length:** 2:19.3 against about 2:10 in Director Script V1. Chapter 01 is 1:14 (script about 1:15). Chapter 02 is 1:05 (script about 0:55). Most of the extra time is reading holds the review asked for: B04's identification and its 2 s result hold, and the closing line. It can be tightened once the final voice is in.
- The guide voice is a placeholder. A human read will be slower, and some holds may need to grow.
- Chapter 02 is framed at Round 02B's sheet camera so that the UI lines up with the clean sheets. At that framing the side panels cover the two ends of the strip, as the product draws them.
- The in-app browser pane plays the HyperFrames player slowly and pauses at shot changes while it seeks the plates. A normal browser, or the rendered MP4, plays at 1×.
- `hyperframes lint` and `check` still list advisory warnings (overlays not split into sub-compositions; 22 px labels under the 28 px phone floor). Following the brief, they were not refactored.
- Not in git: `product/`, `node_modules/`, raw captures, the Round 02B frames (`assets/captures/r02b` links to them), `assets/data/` and `renders/`.
