# Phase 03.2 · NEXT (resume here)

Check first: `git status`, `git log --oneline -8`, then PROGRESS.md and HANDOFF_03_2.md.

State: **stopped at the local review checkpoint.** Stages A–C work and are covered by the acceptance run; D is done as far as
function goes (no separate design review of the look); E (regressions, backend allowlist, safety check, handoff) is done.
Nothing is half-finished and nothing is uncommitted except what `git status` shows.

Waiting for Kay (HANDOFF_03_2.md section 9): server limits and system text before any live call, the allowlist of the mix
step, edit-after-keep rule, section sample instead of a dot plan, where the offline demo appears, a public branch for 03.2.

To run again:
    python3 -I tools/serve.py --port 8801          -> http://127.0.0.1:8801/index.html?step=mix   (&demo=fixtures, &store=0, &layers=public)
    .venv/bin/python tools/phase03_2/e2e.py        acceptance on the real page (GP_ONLY=1..6 for one journey; GP_LAYERS=public for the public seed alone)
    bash tools/phase03_2/regression.sh             every earlier suite + the acceptance run, results in docs/phase-03-2/qa/regression/
    git checkout -- docs/phase-02 docs/phase-02-1 docs/phase-02-2      afterwards: the Phase 02 runners rewrite their own QA records

Not started, on purpose: Phase 04 (placement), any real model call, a public branch of 03.2, a design review with a separate tool.

Hard limits, unchanged: zero real Claude requests, no API key read, no push / merge / deploy, no Phase 04, no model switch,
no paid usage. This branch and its parent `feature/phase-03-1-mix-engine` are never pushed (their history holds data whose
licence is unclear); `release/phase-03-1-public` stays as it is.
