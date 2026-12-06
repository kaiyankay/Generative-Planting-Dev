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
