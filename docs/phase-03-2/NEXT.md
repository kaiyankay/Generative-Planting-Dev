# Phase 03.2 · NEXT (resume here)

Check first: `git status`, `git log --oneline -5`, then this file and PROGRESS.md.

1. Test stage B in the real page (tools/phase03_2/page.py "step=beds&store=0&demo=fixtures" out.png snippet.js): load the demo
   design (GP.design.ui.instance().loadDemo()), open stage 03, run a demo input, board cards, Explore, tabs, Add to palette,
   export / import / reload. Fix what breaks in src/mixui/mixui.js. Commit.
2. Test stage C: member edits with preview / apply / discard / undo, replace by Hakonechloa macra, knowledge form, refresh,
   observation, remember; stale after a bed change. Commit.
3. Write tools/phase03_2/e2e.py (acceptance A01–C06 as real clicks, screenshots to docs/phase-03-2/qa/, git-ignored if they show
   private-layer values), update tools/phase02_2/e2e.py steps 1.1–1.3 (stage 03 is now a link), then D (three placement
   states in the UI, responsive) and E (all regressions, HANDOFF_03_2.md).

Keep green: `.venv/bin/python tools/phase03_1/run_tests.py` (89/89), `tools/phase02_2/run_tests.py` (20/20),
`tools/phase02_1/run_tests.py` (23/23), `tools/phase02/run_design_tests.py` (42/42);
afterwards `git checkout -- docs/phase-02 docs/phase-02-1 docs/phase-02-2`.

Hard limits: zero real Claude requests, no API key read, no push / merge / deploy, no Phase 04, no model switch, no paid usage.
