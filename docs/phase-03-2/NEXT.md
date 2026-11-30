# Phase 03.2 · NEXT (resume here)

State: branch `feature/phase-03-2-mix-workspace` exists; no Phase 03.2 code yet. Check with `git status`, `git log --oneline -3`.

1. Read the task package `ARCH540/Phase03_2_Mix_Workspace_Agent_Package/` in full: README, PROMPT, WORKSPACE_BRIEF, INTEGRATION,
   ACCEPTANCE_TESTS, RESUME_TEMPLATE, the eight diagrams, VISUAL_GUIDE_STANDALONE.html. Only CHECKPOINT_PROTOCOL.md was read.
2. Read how Phase 02.2 builds its workspace (index.html, src/design: workspace, provider, aibar / inspector, tool registry) and
   `docs/phase-03-1/r1/HANDOFF_R1.md`; the engine surface to wire in is `src/mix/session.js` (bar, card, views, submitProposals,
   knowledgeNeeds, planEnrichment, planRefresh, planProvisionalParameters, planConfirm, exportPalette, placementInput).
3. Stage A (Shell): activate stage 03 in the workflow, carry the real scope over, the no-bed guard, the bar context, navigation
   and camera kept. Then B (one proposal -> inspect -> palette -> export), then C. Checkpoint after every testable piece.

Tests to keep green: `.venv/bin/python tools/phase03_1/run_tests.py` (89/89 with the private layers),
`.venv/bin/python tools/phase02_2/run_tests.py`, `.venv/bin/python tools/phase02_2/e2e.py`
(afterwards: `git checkout -- docs/phase-02 docs/phase-02-1 docs/phase-02-2`).

Hard limits: zero real Claude requests, no API key read, no push / merge / deploy, no Phase 04, no model switch, no paid usage.
