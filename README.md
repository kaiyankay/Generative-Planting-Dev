# Generative Planting Dev

Current milestone: **Phase 01 — UBC Main Mall Sections 3–5 / Environmental Site Model** (branch `feature/main-mall-phase01`, stable version tagged `phase-01-stable-r2`).

A true-scale, rotatable, layered and queryable model of the existing site: real geometry from UBC open data
and NRCan LiDAR, seven environmental layers with units, sources and explicit "unknown", and three views
(Axo, Plan, Section) drawn from one model in an architectural linework style.

```
python3 -I tools/serve.py --port 8801      # then open http://127.0.0.1:8801/
```

**Development preview** (GitHub Pages, branch `gh-pages`): https://kaiyankay.github.io/Generative-Planting-Dev/
It shows one commit of the development branch; `preview.json` at that address names the branch and commit.
It is not a release and `main` is not involved. To update it after a push:

```
tools/deploy_preview.sh                    # publishes HEAD of the current branch (must already be pushed)
```

| Read | For |
|---|---|
| [docs/main-mall/HANDOFF.md](docs/main-mall/HANDOFF.md) | what was delivered, how to run it, coverage, gaps, Phase 02 interface |
| [docs/main-mall/LAYER_SPEC.md](docs/main-mall/LAYER_SPEC.md) | layers, units, evidence, the query contract |
| [docs/main-mall/SOURCE_MANIFEST.md](docs/main-mall/SOURCE_MANIFEST.md) | data sources, licences, CRS, processing, missing data |
| [docs/main-mall/SLIDES_TO_MODEL.md](docs/main-mall/SLIDES_TO_MODEL.md) | how the course slides map to this model |
| [docs/main-mall/HAIRLINE_ADAPTATION.md](docs/main-mall/HAIRLINE_ADAPTATION.md) | which Hairline rules were adopted, adapted or left out |
| [docs/main-mall/VISUAL_QA.md](docs/main-mall/VISUAL_QA.md) | A/B rendering trial, before / after, screenshot index |
| [docs/main-mall/TEST_REPORT.md](docs/main-mall/TEST_REPORT.md) | what the tests check and their results |
| [docs/phase-01/PHASE_01_AGENT_BRIEF.md](docs/phase-01/PHASE_01_AGENT_BRIEF.md) | the brief this phase executed |

![Default axonometric view](docs/main-mall/qa/axo-default.png)

## Roadmap

1. Environmental Site Model (this phase)
2. Environmental Classification / Planting Bed Overlay
3. Design Intention / Living Knowledge / LLM
4. Adaptive Planting Mix / Arrangement / Evaluation

Not in this phase: cell classification, planting beds, plant database, LLM, planting mix.

## Notes

- `legacy/generative-planting/` is a read-only snapshot of the earlier prototype (Detroit / Oudolf model, Knowledge workspace), see [legacy/README.md](legacy/README.md). The old repository https://github.com/kaiyankay/Generative-Planting is untouched.
- Private course slides, the user's reference screenshots and raw downloads stay local (`private-inputs/`, gitignored). Only assets whose licence allows it are committed: UBC geospatial open data (ODC PDDL 1.0), City of Vancouver LiDAR 2022 as derived rasters and heights, not the point cloud (Open Government Licence – Vancouver), NRCan HRDEM and ECCC climate normals (Open Government Licence – Canada), three.js (MIT).
- Licence: the earlier work in `legacy/generative-planting/` is MIT (its `LICENSE` is included). No licence file has been added for the new Phase 01 code yet; that is the owner's decision.
