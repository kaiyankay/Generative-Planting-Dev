# Phase 03.2 · NEXT (resume here)

Check first: `git status`, `git log --oneline -6`, then PROGRESS.md.
State: A–C work and the acceptance run passes 22/22: `.venv/bin/python tools/phase03_2/e2e.py` (GP_ONLY=1..4 for one journey).

Still to do, in this order:
1. One clean run of every earlier suite, record the numbers, then `git checkout -- docs/phase-02 docs/phase-02-1 docs/phase-02-2`:
   .venv/bin/python -m unittest discover -s tools/main_mall/tests            (23)
   GP_QA_OUT=<scratch> .venv/bin/python tools/main_mall/run_browser_tests.py   (45/45)
   GP_QA_OUT=<scratch> GP_SITE_DATA=1.0 GP_SITE_QUERY=nav=sections .venv/bin/python tools/main_mall/e2e.py   (28/28)
   .venv/bin/python -m unittest discover -s tools/phase02/tests              (13)
   .venv/bin/python tools/phase02/run_design_tests.py                        (42/42)
   .venv/bin/python tools/phase02_1/run_tests.py                             (23/23)
   .venv/bin/python tools/phase02_2/run_tests.py                             (20/20)
   .venv/bin/python tools/ai_backend/run_tests.py                            (46; E01: no key, gate closed, transport guard 0)
   .venv/bin/python tools/phase02_2/export_tool_schemas.py --check
   .venv/bin/python tools/phase02_2/e2e.py                                   (68/68 expected after the updated steps)
   .venv/bin/python tools/phase03_1/run_tests.py --no-write                  (89/89)
2. E03: git / ignore check (no private layer, no survey, no key tracked; nothing pushed).
3. Look at the pictures in docs/phase-03-2/qa-local/ for layout problems (narrow sizes especially) and fix what is plainly wrong.
4. docs/phase-03-2/HANDOFF_03_2.md (Chinese): what works, how to start, pictures (local paths), SHAs, tests, changed old
   expectations, limits, API = 0, what was not done.

Known small things: the bar's session-notes button still shows in stage 03; after a reload the Intention chips are empty;
mix cards are small at 1024 px; no live-ready backend allowlist for stage 03 tools was added (tools/ai_backend untouched).

Hard limits: zero real Claude requests, no API key read, no push / merge / deploy, no Phase 04, no model switch, no paid usage.
