# Planting Intelligence · Interactive Narrative (Creative Production R1)

A scrolling presentation for a spoken preface of about three minutes, the Demo film, and a conclusion. Seven pages, in the
order and with the argument of `Planting_Intelligence_Narrative_V5.html` (the storyboard). Static files, no build step, no
framework, no network call other than its own files, no AI call.

## Open it

```bash
python3 -I narrative/tools/serve.py --port 8890
```

Then open http://localhost:8890/ in a desktop browser (made for 1440 × 900 and 1280 × 720).

A page can be opened directly: `?scene=llm&step=3`. `&auto=0` stops the steps from playing by themselves.

## Keys

| Key | Does |
| --- | --- |
| scroll, `↓` `PageDown`, `↑` `PageUp` | next / previous page (native scroll, pages snap) |
| `→` or `Space` | next step of the page, then the next page |
| `←` | previous step, then the previous page |
| `1` to `7` | a page |
| `Home`, `End` | first, last page |
| `.` | replay the page |
| `N`, `R` | speaker notes, sources |
| `Esc` | close the panel, give the keys back to the pages |

Entering a page plays its steps once and stops on the last one. Any key or dot takes over by hand. While a control has the
focus (the handle on page 02, a button, the film) the keys belong to that control.

## Pages

| Page | File | What moves, what can be touched |
| --- | --- | --- |
| 01 Landscape workflow | `js/loop.js` | One schematic garden in two sheets, concept above planting. The loop runs three rounds: the screen is revised, the edge extended, then the step to detailed design. |
| 02 Research position | `js/loop.js` | The same drawing holds while the page turns. Drag the edge of the screen bed (or 2.0 / 3.4 / 4.6 m): the planting proposition, the section against eye level and the meadow area change together. |
| 03 Tool reuse | `js/tools.js` | Research matrix of three tools. Press a tool's name to follow its column into the stages of the Web Tool. |
| 03 Knowledge reuse | `js/knowledge.js` | Six kinds of source, then one plant followed through all six from the real knowledge base. Three plants can be chosen. |
| 04 LLM | `js/llm.js` | One request replayed on bed B06 of the Main Mall design: water records per plant, the bed in plan, Original / Trial, Apply / Discard, what a Notebook would keep. |
| Demo | `js/demo.js` | 16:9 stage for the film. Name the file in `media/film.json`, or choose / drop a local file. |
| 05 AI-assisted planting design | `js/conclusion.js` | Bed B06 as the Tool placed it, the designer's sheet above it, the technical development beside it. |

## Structure

```
narrative/
  index.html            the seven pages (01 and 02 share one sticky drawing)
  css/system.css        tokens (the Tool's), type scale, bar, steps, notes panel
  css/scenes.css        the figures, page by page
  js/deck.js            pages, steps, keys, notes: the whole state machine
  js/draw.js            SVG helpers, axonometric, eased values, one ticker per figure
  js/main.js            the pages in order, their step counts and dwell times
  js/notes.js           speaker notes (V5 text), hints, sources
  js/<page>.js          one module per page
  tool/forms.js         copy of the Tool's plant drawing (see tool/PROVENANCE.md)
  data/*.json           built by tools/build_data.py from the knowledge base and the Main Mall design
  img/use_*.png         cuts from real Tool screens, built by tools/build_crops.py
  media/film.json       where the film is named
  tools/                serve.py, build_data.py, build_crops.py, check.mjs, sync_tool.sh
```

To change the pace of a page, edit its `dwell` list in `js/main.js` (milliseconds per step). To change a text on a board,
edit the page module. To change a colour or a size, edit the tokens at the top of `css/system.css`.

## The film

Put the file in `media/` and name it:

```json
{ "src": "media/main-mall.mp4", "poster": "media/main-mall.jpg", "title": "UBC Main Mall" }
```

Video files in `media/` are ignored by git on purpose (size, and the clearance of what the film shows is the designer's
decision). A file chosen or dropped in the browser is played from memory in that tab only.

## Rebuild the data and the cuts

```bash
python3 -I narrative/tools/build_data.py
```

```bash
python3 -I narrative/tools/build_crops.py
```

Both read only. `build_data.py` reads `data/knowledge/` of this repository and the local Main Mall design folder
(`../PI_Demo_Studio/Phase04_Live_Design/data`, or `--design <folder>`). `build_crops.py` needs Pillow and the local captures.

## Check

```bash
PW_FROM=/path/that/has/node_modules FILM=/path/to/any.mp4 node narrative/tools/check.mjs check-out
```

Needs `playwright-core` and Chrome. Walks every page and step at both sizes, saves a picture of each, and reports errors,
anything that leaves the window, keys, wheel, replay, reduced motion and the film stage.

## Boundaries kept

- Nothing outside `narrative/` is changed: no product source, data, algorithm, backend, budget, ledger or deployment file.
- No live AI call, no key, no image generation. Page 04 is a replay written for the board and says so.
- No measured saving, speed or ecological outcome is claimed anywhere.
- What still needs the designer or a content pass is listed in `CONTENT_HANDOFF.md`.

## Design system, skills and sources used

- **The Tool's own design language** (read first, from this repository): tokens of `src/site/app.css` and
  `src/site/studio.css`, Instrument Sans (`assets/fonts/instrument-sans/`, OFL, copied to `fonts/` with its licence), the
  six plant forms of `src/mixui/forms.js`, the Tool's words (Original, Trial, Apply, Discard, My Palette, Zones, the stage
  names). One meaning was added, not a palette: the Tool's warm tone marks what the designer does.
- **Project skill** `.claude/skills/planting-intelligence/SKILL.md` (linework language, knowledge scales, honest wording).
- **Anatomy** (github.com/wheresryan22/anatomy, MIT, revision `1482e8469b0a9e0d8cc18ea2740a01423d29ae80`): README and skill
  text read only; nothing installed, nothing executed, none of its code or look used. Taken as method: one model drives the
  drawing and its read-outs, values ease to their targets, a figure's loop runs only while it moves and is on screen, the
  object itself is the explanation.
- **Impeccable** (local copy v4.8.0, Apache 2.0): `SKILL.md`, `reference/craft-floor.md`, `reference/animate.md` read as
  a checklist for hierarchy, contrast, focus states and motion (transform and opacity, one easing family, reduced motion).
- **frontend-design** skill: process only (plan, review against the brief, build, critique from screenshots).
- No motion library. Motion is CSS transitions and one `requestAnimationFrame` ticker per figure, so every animation can be
  edited as plain text in `css/scenes.css` and the page modules.
- Research sources are listed per page in the Sources panel (`js/notes.js`).
