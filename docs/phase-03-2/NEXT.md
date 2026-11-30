# Phase 03.2 · NEXT (resume here)

Check first: `git status`, `git log --oneline -6`, then PROGRESS.md. A, B and C work; their evidence so far is four probe
scripts (tools/phase03_2/probes/*.js), run with:

    .venv/bin/python tools/phase03_2/page.py "step=beds&store=0&demo=fixtures" out.png tools/phase03_2/probes/b_proposal_to_palette.js
    .venv/bin/python tools/phase03_2/page.py "step=beds&store=0&demo=fixtures" out.png tools/phase03_2/probes/c_edit_and_knowledge.js
    .venv/bin/python tools/phase03_2/two_visits.py "step=beds&demo=fixtures" tools/phase03_2/probes/c_undo_reload_stale.js

Next, in this order:
1. tools/phase03_2/e2e.py: turn the probes into the acceptance run (ACCEPTANCE_TESTS A01–E03), one result per id, pictures and
   the run record under docs/phase-03-2/qa-local/ (git-ignored), a value-free summary under docs/phase-03-2/qa/.
   Still unproven: A01 as a click path from Site Setup; B01 manual route (Compose by hand: find, add, make); B02 two fixtures
   on one scope; B03 known mismatch vs unknown soil (switch scenario in Conditions); C04 view contents; C05 stale revision,
   bad values, switching scope with a draft; D01 size options + Propose spacing + Confirm all in the UI; D02 row mix; D03
   window sizes 1440x900 / 1280x800 / 1024x768 / narrow, keyboard, focus.
2. DONE 2026-11-30: tools/phase02_2/e2e.py steps 1.1–1.3 and 5.2 updated (stage 03 is a button, 04 stays planned; drafts include
   the empty draft of stage 03); a full run gave 66/68 before the 5.2 fix and one transient load timeout in 7.5, then journeys 5
   and 7 alone 15/15. STILL TO DO: one clean full run of it (68/68 expected) together with every
   earlier suite (Phase 01: 23 + 45 + 28; 02: 13 + 42; 02.1: 23; 02.2: 20 + 46 + 68; R1: 89) and
   `git checkout -- docs/phase-02 docs/phase-02-1 docs/phase-02-2` afterwards.
3. E01: tools/ai_backend tests (no key, fake key disabled, transport guard 0); E03: git / ignore check.
4. docs/phase-03-2/HANDOFF_03_2.md (Chinese): what works, pictures, start command, SHAs, regressions, limits, API = 0.

Known small things: the bar's session-notes button still shows in stage 03; after a reload the Intention chips are empty
(the intents are in the file, the current one is not restored); mix cards are small at 1024 px.

Hard limits: zero real Claude requests, no API key read, no push / merge / deploy, no Phase 04, no model switch, no paid usage.
