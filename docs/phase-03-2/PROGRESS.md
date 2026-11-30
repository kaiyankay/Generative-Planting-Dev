# Phase 03.2 · PROGRESS

```
Baseline: Phase 03.1 R1 · feature/phase-03-1-mix-engine @ fb20205 (code 0394b5a)
Branch / worktree: feature/phase-03-2-mix-workspace, main checkout ARCH540/Generative-Planting-Dev. LOCAL ONLY, a descendant of the
                   private R1 branch: never push. release/phase-03-1-public is untouched.
Stage: A, B, C done and covered by the acceptance run · D partly (three states, size options, provisional spacing, confirm, window sizes pass; no design review of the look yet) · E: regressions and handoff still to do
Completed (actual, tested in the real page with headless Chrome):
  A  stage 03 "Intention & Mix" is a real step of the workflow (04 "Composition" is named only) · no-bed guard with
     "Return to Spatial Design" · scope carried over from the bed selected in Beds, default all beds, switchable · region and
     site context from the engine (hypothetical beds / scenario flagged, hardiness on record) · the same command bar with the
     question, scope chip and a draft per stage; "AI not enabled", send disabled, 0 requests · camera identical across
     Spatial Design <-> stage 03 · way back returns to the mode that was open
  B  (probe, real page, ?demo=fixtures) listed test input -> Run demo input -> 3 mixes from the real engine side by side,
     labelled as offline prototype / not AI -> Explore -> five tabs render from the same mix revision -> Add to palette ->
     export: mix-palette 0.2.0, file check ok, placement reader reads it (concept), no positions. 0 model requests.
  C  (probes, real page) a proposal is changed only after "Add to palette" · share / role / replace / add / remove each as a
     previewed turn: Apply, Discard, Undo, Redo · "Replace with Hakonechloa macra": provisional name + mix change in one turn,
     other members untouched, needs listed · "Add what I know" form (value + optional source) -> cited / user-reported claim,
     mix not rewritten -> "Read again from the knowledge" -> radius, light rule, count arrive · observation saved as the user's;
     no preference recorded unless asked · duplicate / remove / undo in the palette · RELOAD: palette, revisions, shares and
     the knowledge delta come back · export + import (merge) · a 0.1.0 file is read · selection change makes nothing stale ·
     a real bed edit makes the mixes scoped to it stale, composition kept, Re-check works. 0 model requests throughout.
  Fixed on the way: a ground-share edit showed the old count instead of the old share (src/mix/edit.js); R1 engine 89/89 after it.
  ACCEPTANCE RUN (tools/phase03_2/e2e.py, real page, real engine, 127.0.0.1): 22/22 steps, 0 console errors on 2026-11-30:
     A01 A02 A03 · B01 B02 B03 B04 (two visits with a reload) · C01 C02 C03 C04 C05 C06 · D01 D02 · D03 at 1440x900, 1280x800,
     1024x768, 760x900, 390x844 · E01page (only this machine contacted, request counters 0).
     Full record and pictures: docs/phase-03-2/qa-local/ (git-ignored). Pass / fail list: docs/phase-03-2/qa/e2e_summary.json.
In progress: nothing half-done.
Files: src/mixui/{mixui.js,glyphs.js,mixui.css} (new) · hooks in src/design/{ui,panels,inspector,aibar,context,camera}.js,
       src/site/app.js, index.html · tools/phase03_2/page.py (headless page probe)
Tests run + exact result: Phase 02 design 42/42 · 02.1 23/23 · 02.2 unit 20/20 (one expectation changed: STEP_PERMISSIONS now has
                          four steps) · manual headless probes of A (scratch scripts, to become tools/phase03_2/e2e.py)
R1 engine 89/89 (2026-11-30, after the edit.js fix). Not run yet: Phase 01 suites, Phase 02.2 e2e (its steps 1.1–1.3 assert that stage 03 is "planned": to be updated),
             backend tests, everything of B–E
Start command / URL: python3 -I tools/serve.py --port 8801 -> http://127.0.0.1:8801/index.html?step=mix
                     offline demo (labelled test inputs): add &demo=fixtures · without stored data: &store=0
Data layers: public seed + two private layers under data/knowledge/private/ (git-ignored, present on this machine)
API: live flag false; vendor attempts = 0 (the stage sends nothing; session.requests.model = 0)
Old expectations changed in this phase (each because stage 03 now exists; no test was deleted):
  - tests/workspace22-tests.js X1: STEP_PERMISSIONS has four steps (site, conditions, beds, mix); mix writes nothing spatial.
  - tools/phase02_2/e2e.py 1.1 / 1.2 / 1.3: stages are site, spatial, mix, composition; 01–03 are buttons reachable by Tab,
    only 04 is plain text; 1.3 now clicks only 04. 5.2: the per-stage drafts include "mix": "".
Decisions / deviations:
  - Branch cut from the R1 working branch as the package says (first cut from the clean branch, then rebased; trees identical).
  - Mix "preview" is a schematic SECTION sample and share bars drawn from the real members, not a dot plan: a scatter of dots
    would read as a planting layout, which this stage does not compute.
  - Offline demo only with ?demo=fixtures; the default page offers the manual route and says AI is not enabled.
```
