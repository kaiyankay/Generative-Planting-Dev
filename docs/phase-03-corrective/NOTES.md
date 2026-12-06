# Phase 03 corrective · notes for the next round

Base: `feature/knowledge-base-expansion` @ `6f69ef7`. Only stage 03 changed; stages 04 / 05, the engine, the knowledge
base and the 03 → 04 contract are as they were. Product AI requests in this round: 0.

## What is where
- `src/community/drawing.js` — the planting drawing of stage 03. One renderer, two readings of the same solved sample:
  `community` (drifts from real adjacency, the planted ground as one cover, marks for plants too small for linework,
  a label budget) and `individual` (every plant at its position and spread). `plan.js: communitySvg` still serves 04 / 05.
- `src/mixui/recipe.js` — Intention as a landing with three equal entries; Method Library and Design Intention as their
  own pages (`this.sub`: `landing | methods | open`); My methods (record, from a saved community, adapt, edit);
  `sampleFigure`, `conceptPlan` (Individual only, concept sketch before an arrangement), `sysOf`.
- `src/mixui/mixui.js` — state kept over a refresh (`_remember` / `_restore`), Explore with Community | Individual,
  Customize head with the arrangement bar, knowledge ring with labels outside, My Palette as Ready brushes and Drafts.
- `src/mixui/phase03.css` — everything the above adds, scoped to `.mx` / `#mixboard`.

## Honest limits
- Candidates of Discover are not stored: after a refresh they are built again by rule (offline only). A candidate with
  unsaved changes is said to be gone; an unchanged one is opened again.
- A community started from one of the designer's own methods is linked to it by the method record (`used`); a duplicate
  of that community is not.
- Stage 04 lists every saved mix in its own palette panel, drafts included; that panel was not changed in this round.
- The older smoke scripts address the previous Intention page and were not updated or run.

## Targeted refinement (2026-12-06, after `c1366fa`)
Three corrections from real use; nothing else in stage 03 was redesigned. Stages 04 / 05, the knowledge base, the methods,
the placement engine and the recipe contract are as they were. Product AI requests: 0.

- **Database · Related scope** (`src/mixui/database.js`, `database.css`). Once plants are in hand the toolbar carries
  `All plants · 413 | Related · N` (`relScope`, `renderScope`). N is counted over the whole library with the existing
  `related()`. In Related the table keeps its attribute views, filter, sort and selection and gains one Connection column
  (`connOf`, `connCell`): which of the three kinds it is (recorded plant relationship, recorded planting recipe, the
  designer's own mix or record), with whom, how many records; a click opens the plant's knowledge with the lines in full.
  The search is set aside while Related is shown and comes back with All plants, as do the page and the scroll position.
  A plant selected inside Related stays listed (`relKeep`). `Related · 0` is said as a gap in the records. Not shown in
  Composition's own use of the database (`mode: 'position'`).
- **Discover card = Explore** (`mixui.js: cardArt`, `recipe.js: sampleFigure`). The card draws the same solved sample as
  Explore (same cache key in `sampleOf`, same groups by the `KEPT` map in `drawing.js`), only smaller and with fewer
  labels. Explore shows the Community Plan only; the Individual Plan stays in Customize and in the Trial comparison.
- **Community Plan · groups first** (`drawing.js: territory`). The ground is shared between the ground-layer plants by
  the nearest crown edge, up to a reach taken from their own spacing. Plants of one species whose grounds meet are one
  group when they are three or more (on a sheet of thousands: one in 150 of the plants, so only real masses are outlined);
  one or two plants enclosed by a single group stand in it. Everything else is the hatched mixed ground with each plant
  as a fine mark. No plant is moved and no group is drawn that the solved positions do not hold; the caption says how
  many plants are in groups, or that there are none.
- **Samples off the main thread** (`src/community/sample.worker.js`, `recipe.js: _sampleWorker`, `_samplePump`). A card
  needs a solved sample and the engine takes 2–14 s for one, so samples are solved in a module worker, one at a time,
  the one asked for last first; a waiting figure is replaced in place when its sample arrives. Without worker support
  the old tick path is used.

Limits of this round
- A group is now "neighbours on shared ground", not "touching crowns": counts differ from the first corrective round.
- Samples are not stored; after a reload the thumbnails are solved again and appear one by one (True Meadow and any
  community with a tree are the slow ones).
- Checked by hand at 1440 and 1024 on the local test project; the smoke scripts were not updated or run.
