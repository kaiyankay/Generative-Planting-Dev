# Test Report · Phase 03.1 Mix Development Engine

生成于 2026-11-30 02:39:38 · 分支 `feature/phase-03-1-mix-engine` · 基线 `b6caecd`（Phase 02.2）· 知识种子 `kb-7a960ebedad7+kl-3f9ba2cada28+kl-b9990c354064` · 站点数据 `1.1.0`

本文件由 `tools/phase03_1/make_test_report.py` 从记录下来的结果生成，表里的数字不是手写的。

**R1（2026-11-30，针对审核发现的修正）**：原有 63 项中 21 项的预期值按修正后的行为更新（旧预期断言的正是被判为缺陷的行为：3 : 2 : 1 权重、`partial`、耐寒一律未知、季节词展开成月份等）；新增 26 项 `R1-*` 测试，每项审查缺陷 A1–A6 各一项独立回归。完整 Mix Proposal 与知识扩展条目是离线 fixture（`tests/fixtures/mix-proposal-fixtures.json`），**不是真实模型输出**。完整套件需要本机的私有区域层（`data/knowledge/private/`）；只用公开种子的运行见 `run_tests.py --public`。前后对比见 [r1/R0_R1_COMPARISON.md](r1/R0_R1_COMPARISON.md)。

## 1. 这些测试证明了什么，没有证明什么

| | |
|---|---|
| 测了 | 确定性代码在**真实的** Main Mall 站点数据与迁移后的 claim 上的行为：面积、闭合、检索、组合、校验、编辑、导入导出、失效 |
| 假设的输入 | 三块示例 bed、`vancouver-demo` 土壤场景、个别测试自己加的条件记录（测试名里写明）。`observed` 场景是场地的实际记录状态：土壤未知 |
| fixture | 话语的解读是**手写**的（`tests/fixtures/mix-intent-fixtures.json`），不是 AI，也不是模型输出 |
| **没有测** | 任何真实语言模型（请求数为 0）；自然语言理解；任何植物在地里的实际表现；Phase 03.2 的正式界面；真人使用 |

## 2. 引擎测试

```
.venv/bin/python tools/phase03_1/run_tests.py
```

**89 / 89 通过**，17.8 s，控制台错误 0。运行方式：headless Chrome over CDP, 127.0.0.1 only。结果与每项的证据在 [qa/engine_tests.json](qa/engine_tests.json)。

| 验收项 | | 通过 |
|---|---|---|
| A1 | Spatial read | 6/6 |
| A2 | Locality | 6/6 |
| A3 | Intent | 5/5 |
| A4 | Retrieval | 4/4 |
| A5 | Composition | 6/6 |
| A6 | Coverage | 6/6 |
| A7 | Relationships | 4/4 |
| A8 | Edit | 3/3 |
| A9 | Knowledge | 4/4 |
| A10 | Contract | 5/5 |
| A11 | Invalidation | 2/2 |
| A12 | Privacy / API | 2/2 |
| D | 十张图解的对应检查 | 10/10 |
| R1-A | R1 · 审查缺陷 A1–A6 的回归 | 6/6 |
| R1-B | R1 · 知识解读（B1–B4、B8–B10） | 7/7 |
| R1-K | R1 · 知识扩展闭环 | 3/3 |
| R1-L | R1 · 数据层与合同版本兼容 | 1/1 |
| R1-P | R1 · 完整 Mix Proposal 接口（离线 fixture） | 6/6 |
| R1-PL | R1 · 配置参数的三种状态 | 1/1 |
| R1-V | R1 · Vancouver 语境 | 2/2 |

### A1 · Spatial read

- **PASS** all beds: the scope is the real fragments; area closes on the beds; raw ranges, evidence and unknowns are kept
  - 证据：`{"scope": "All planting beds", "areaM2": 213.8816, "fragments": 302, "closure": {"expectedM2": 213.8816, "fragmentM2": 213.8816, "differenceM2": 0, "toleranceM2": 0.0025, "closed": true}, "sunHours": {"min": 1.7, "max": 7.8, "mean": 4.5805, "areaByInterval": [{"from": 0, "to": 3, "areaM2": 33.5889}, {"from": 3, "to": 6, "areaM2": 139.7781}, {"from": 6, "to": 9, "areaM2": 40.5145}, {"from": 9, "to": 24, "areaM2": 0}]} …`
- **PASS** bed, selected beds, zone and class group agree with Phase 02's own summarize()
  - 证据：`[{"scope": "Sample bands · Lawn 03", "kind": "bed", "areaM2": 68.9606, "sun": [3.5, 7.2], "classes": 4}, {"scope": "Sample across the path · class 05", "kind": "zone", "areaM2": 43.2432, "sun": [3.8, 5.8], "classes": 1}, {"scope": "Class 05 in every bed", "kind": "classGroup", "areaM2": 71.4673, "sun": [3, 5.8], "classes": 1}, {"scope": "Class 05 in 1 bed(s)", "kind": "classGroup", "areaM2": 43.2432, "sun": [3.8, 5.8 …`
- **PASS** reading scopes, proposing and validating changes nothing in the spatial design
  - 证据：`{"scopesRead": 21, "undoStepsAddedToTheDesign": 0}`
- **PASS** no beds: an explicit empty state, a way back to Spatial Design, and nothing generated; a selected lawn is not a bed
  - 证据：`{"message": "No planting bed has been drawn yet. A mix needs a bed to refer to: draw one in Spatial Design (a selected lawn is not a bed). Nothing is generated for an empty site."}`
- **PASS** the site as documented ("observed" scenario): soil is unknown everywhere and stays unknown
  - 证据：`{"unknown": ["Soil moisture: 100 %", "Soil pH: 100 %", "Soil texture: 100 %", "Drainage: 100 %", "Soil depth: 100 %", "Compaction: 100 %", "Organic matter: 100 %"], "summaryBytes": 1336, "fullSpatialOutputBytes": 3099933}`
- **PASS** a scope that names something missing is refused, never re-aimed

### A2 · Locality

- **PASS** the region comes from the site preset: no address is asked, none is passed in; hardiness is recorded per system, with its source
  - 证据：`{"label": "UBC Vancouver campus · Metro Vancouver · coastal Pacific Northwest", "origin": "site preset: read from this file by site id; never asked from the user and never written into a prompt by hand", "climateSource": "eccc-normals-1981-2010", "usda": {"period": "1981-2010", "zone": "8b", "number": 8, "why": "the newest period with a readable value; plant records give whole USDA zones, so the whole zone number is  …`
- **PASS** places are tiered for this site: Metro Vancouver direct, BC / PNW regional, UK / St. Louis / Detroit elsewhere
  - 证据：`{"acerPalmatumLight": {"used": ["acer-palmatum:exposure:osu01"], "tier": "regional", "notUsed": ["acer-palmatum:exposure:mobot01 (place:st_louis)", "acer-palmatum:exposure:rhs01 (place:uk)"]}}`
- **PASS** a Detroit recipe grass meets "grasses" and is still not offered for Vancouver; a regionally listed grass is
  - 证据：`{"metByRequest": 57, "offered": 15, "regionalApplicabilityUnknown": 42, "example": {"plant": "Sporobolus heterolepis", "reason": "no regional record; what is known was stated for another region or for none"}}`
- **PASS** a survey mention or co-listing is not suitability; an origin is not suitability; a non-native plant with regional records is allowed
  - 证据：`{"fuchsia": "only named by survey respondents; a mention is not a suitability", "camas": "only an origin status is recorded; native or exotic says nothing about fit", "katsura": "planted and recorded in the public tree inventory of the region"}`
- **PASS** regional records are shown with their sources; hardiness is compared only within one system; a listing is not a clearance
  - 证据：`{"rows": [{"member": "Sesleria autumnalis", "level": "selection", "sources": ["gpp"], "url": "https://www.greatplantpicks.org/plantlists/view/1476"}, {"member": "Deschampsia cespitosa", "level": "selection", "sources": ["growgreen", "eflora"], "url": "https://growgreenguide.ca/plants/tufted-hair-grass"}, {"member": "Achillea millefolium", "level": "description", "sources": ["eflora", "survey-r05", "inat", "survey-r08 …`
- **PASS** another region gives another answer from the same records (nothing about Vancouver is hard-coded)
  - 证据：`{"ukLight": ["full_sun", "part_shade"], "vancouverLight": ["full_sun", "part_shade"]}`

### A3 · Intent

- **PASS** three hand-written interpretations on the same site and scope give three different sets of members
  - 证据：`{"F1-grasses": ["Matrix based · Sesleria autumnalis + Deschampsia cespitosa: Sesleria autumnalis, Deschampsia cespitosa, Achillea millefolium, Aster ×, Arctostaphylos uva-ursi, Epimedium ×", "Maximal color · Achillea millefolium + Arctostaphylos uva-ursi: Achillea millefolium, Arctostaphylos uva-ursi, Calamagrostis ×, Molinia caerulea", "Under trees · Polystichum munitum + Achillea millefolium: Polystichum munitum, A …`
- **PASS** one user, one preference: no role to choose, no weighting between parties, no questionnaire
- **PASS** an open idea with no interpretation stays the user's words: one open request, a literal word search, no invented query
  - 证据：`{"trace": "\"Something that feels like a west coast forest edge.\": not interpreted; literal search for something, feels, west, coast, forest, edge gives leads only", "hits": 0}`
- **PASS** no preference at all, and a first-time user: nothing is remembered, nothing is assumed, the pool is offered as it is
  - 证据：`{"proposalsFromThePool": ["Matrix based · Sesleria autumnalis + Deschampsia cespitosa", "Maximal color · Achillea millefolium + Arctostaphylos uva-ursi", "Under trees · Polystichum munitum + Achillea millefolium"]}`
- **PASS** a malformed interpretation is refused whole

### A4 · Retrieval

- **PASS** every hit carries real plant and claim ids and how it was found
  - 证据：`{"claimRefsChecked": 29, "trace": [{"step": "scan", "detail": "plant entities in the effective knowledge base", "count": 300}, {"step": "structured", "detail": "rq1 (prefer) \"naturalistic grasses\": forms", "count": 47}, {"step": "structured", "detail": "rq2 (prefer) \"flowers for a long time\": flowering", "count": 4}, {"step": "structured", "detail": "rq3 (prefer) \"structure that still stands in winter\": traits" …`
- **PASS** two inputs retrieve different knowledge, and what was not found is said
  - 证据：`{"onlyInGrasses": ["polystichum-munitum", "achillea-millefolium", "sesleria-autumnalis", "epimedium-x-perralchicum-frohnleiten", "struthiopteris-spicant"], "onlyInPollinators": ["symphyotrichum-subspicatum", "rudbeckia-fulgida-goldsturm", "cornus-nuttallii", "echinacea-purpurea-magnus", "hylotelephium-autumn-joy"], "notHeld": ["nitrogen fixers: no plant in the knowledge base has records that meet this request"], "bul …`
- **PASS** require and exclude are kept: a named plant is taken along, an excluded one is left out and listed
- **PASS** the result is capped for a later model call, and a cut is listed, not hidden
  - 证据：`{"fullResultBytes": 120819, "forModelBytes": 16854}`

### A5 · Composition

- **PASS** two or more distinct design paths where the data supports them: roles, members, weight basis, pattern; no ranking
  - 证据：`[{"name": "Matrix based · Sesleria autumnalis + Deschampsia cespitosa", "structure": "struct:matrix-based", "source": "p. 34; pp. 35-36 for the order of building it", "pattern": "area_fill", "status": "complete", "members": ["Long-lived matrix: Sesleria autumnalis (w 0.756)", "Long-lived matrix: Deschampsia cespitosa (w 1.048)", "Emergent forbs: Achillea millefolium (w 0.702)", "Emergent forbs: Aster × frikartii 'Mön …`
- **PASS** a role nobody can fill stays open with what is missing; completeness follows the mix's own required roles; a structure with no data is not proposed
  - 证据：`{"optionalOpen": ["Dynamic fillers: the knowledge base holds no lifespan or self-seeding behaviour as a structured claim"], "ifDeclaredRequired": "incomplete", "notProposed": ["True meadow: no role of this structure can be filled from the records held"]}`
- **PASS** the counter-example to a matrix machine: a row of one species, no layers forced, and not placement-ready without a line
  - 证据：`["Acer palmatum: a row has no centre line yet (placementRules.geometryRef); m1 (Acer palmatum): spacing not selected", "Cercidiphyllum japonicum: m1 (Cercidiphyllum japonicum): a cover share was chosen; its count cannot be derived until the member has an operational radius; a row has no centre line yet (placementRules.geometryRef); m1 (Cercidiphyllum japonicum): operational radius unknown (the sources are apart; 3 re …`
- **PASS** no formal ratio: the prototype gives an equal placeholder share of the ground; counts follow from footprints; without a radius the count is empty
  - 证据：`{"members": [{"plant": "Sesleria autumnalis", "role": "Long-lived matrix", "groundShare": 0.1667, "radiusM": 0.265, "count": 0.756}, {"plant": "Deschampsia cespitosa", "role": "Long-lived matrix", "groundShare": 0.1667, "radiusM": 0.225, "count": 1.048}, {"plant": "Achillea millefolium", "role": "Emergent forbs", "groundShare": 0.1667, "radiusM": 0.275, "count": 0.702}, {"plant": "Aster × frikartii 'Mönch'", "role":  …`
- **PASS** the composer is open: a structure the intent proposes itself is used as given
  - 证据：`["Evergreen carpet: Arctostaphylos uva-ursi", "Evergreen carpet: Mahonia nervosa", "Tall flowering accents: Achillea millefolium", "Tall flowering accents: Acer palmatum"]`
- **PASS** every member says why it is there, with claim ids
  - 证据：`{"member": "Sesleria autumnalis", "role": "Long-lived matrix", "because": ["growth form grass", "operational height 0.53 m <= 1 m"], "requestsMet": ["naturalistic grasses", "structure that still stands in winter"], "regional": "recommended by a regional programme for this region"}`

### A6 · Coverage

- **PASS** coverage is computed on fragments, per member and per field, and always closes; a mean would give a different answer
  - 证据：`{"scopeM2": 213.8816, "meanSunHours": 4.5805, "areaByInterval": [{"from": 0, "to": 3, "areaM2": 33.5889}, {"from": 3, "to": 6, "areaM2": 139.7781}, {"from": 6, "to": 9, "areaM2": 40.5145}, {"from": 9, "to": 24, "areaM2": 0}], "fullSunMember": {"name": "Aster × frikartii 'Mönch'", "light": {"supported": 40.5145, "notSupported": 173.367, "unknown": 0}, "answerFromTheMeanAlone": "not supported anywhere"}, "rows": [{"mem …`
- **PASS** unknown real soil stays unknown: on the site as documented no member is "supported", and light is still computed
  - 证据：`{"scenario": "observed", "members": [{"name": "Sesleria autumnalis", "light": {"supported": 180.2926, "notSupported": 33.5889, "unknown": 0}, "moisture": {"supported": 0, "notSupported": 0, "unknown": 213.8816}, "combined": {"supported": 0, "notSupported": 33.5889, "unknown": 180.2926}}, {"name": "Deschampsia cespitosa", "light": {"supported": 139.7781, "notSupported": 74.1035, "unknown": 0}, "moisture": {"supported" …`
- **PASS** union, intersection and "every role" are three different, labelled answers; each closes
  - 证据：`{"areaM2": 213.8816, "anyMember": {"supported": 149.5384, "notSupported": 32.6857, "unknown": 31.6575}, "everyRole": {"supported": 149.5384, "notSupported": 64.3432, "unknown": 0}, "allMembers": {"supported": 0, "notSupported": 213.8816, "unknown": 0}}`
- **PASS** one class can take several mixes, and one mix spans several classes: a class is not a prescription
  - 证据：`{"classId": "05", "mixesOnThatClass": ["Matrix based · Sesleria autumnalis + Deschampsia cespitosa", "Maximal color · Arctostaphylos uva-ursi + Achillea millefolium"], "classesUnderOneMix": 7}`
- **PASS** a stated condition moves area from unknown to known, in the hypothetical scenario and only there (drainage record added by this test)
  - 证据：`{"bed": "bed.001", "before": [{"name": "Polystichum munitum", "drainage": {"supported": 0, "notSupported": 0, "unknown": 68.9606}, "combined": {"supported": 0, "notSupported": 0, "unknown": 68.9606}}, {"name": "Gaultheria shallon", "drainage": {"supported": 0, "notSupported": 0, "unknown": 0}, "combined": {"supported": 54.7798, "notSupported": 0, "unknown": 14.1808}}], "after": [{"name": "Polystichum munitum", "drain …`
- **PASS** soil pH is compared only against a numeric range a claim states; the words "acidic" and "alkaline" alone are never turned into a pass or a fail
  - 证据：`{"yarrow": {"rule": [{"min": 6, "max": 8}], "claim": "achillea-millefolium:soil_type:usdaplants01", "at6_5": "supported"}, "huckleberry": "soil words only: not compared"}`

### A7 · Relationships

- **PASS** recorded, derived and planned relations are kept apart; a co-listing is never called companionship
  - 证据：`{"counts": {"recorded": 5, "derived": 10, "design_proposal": 3, "unverifiedAssertions": 3}, "recorded": [{"kind": "layered_under", "source": "model", "status": "unverified", "caution": "an earlier model wrote this without a source; unverified assertion, kept visible as such"}, {"kind": "layered_under", "source": "model", "status": "unverified", "caution": "an earlier model wrote this without a source; unverified asse …`
- **PASS** niche overlap and flowering sequence are computed from comparable, known fields only, with the claims used; season words make no flowering edge
  - 证据：`{"nicheDiffers": "Their recorded tolerances do not overlap in light: on the records held, no single fragment supports both.", "flowering": "Together their recorded flowering covers 7 month(s) (May Jun Jul Aug Sep Oct Nov); 2 in common.", "seasonWordsOnly": [{"id": "m1", "seasons": ["spring", "summer"]}, {"id": "m2", "seasons": ["summer", "fall"]}, {"id": "m4", "seasons": ["summer", "fall"]}]}`
- **PASS** nothing recorded and nothing comparable: no edge is drawn; a Detroit recipe pair is evidence from elsewhere
  - 证据：`{"detroitPair": ["taxon:sporobolus-heterolepis", "taxon:achillea-millefolium-terra-cotta"], "edge": "Both are members of \"B beds — Matrix plan\".", "caution": "both appear in one recorded plan; evidence of how that plan was organised in its place, not that the two suit this site or each other"}`
- **PASS** the season view shows recorded months per source; a month without a record is "no record"
  - 证据：`{"rows": [{"name": "Sesleria autumnalis", "months": null, "resolution": null, "tier": null, "evergreen": true}, {"name": "Deschampsia cespitosa", "months": null, "resolution": "season", "tier": "direct", "evergreen": false}, {"name": "Achillea millefolium", "months": [6, 7, 8, 9, 10, 11], "resolution": "month", "tier": "direct", "evergreen": false}, {"name": "Aster × frikartii 'Mönch'", "months": null, "resolution":  …`

### A8 · Edit

- **PASS** replace, add, remove, role and weight: each changes one thing and leaves the other members exactly as they were
  - 证据：`{"replaced": "Deschampsia cespitosa -> Carex testacea", "kept": [{"memberId": "m2", "kept": ["id", "role", "proportion (cover share 0.1667)"], "rebuilt": ["radiusM", "heightM", "nicheRules", "claimRefs", "weight (derived from the ground share)"], "proportion": "ground share 0.1667 kept; relative count recomputed for the new radius: 1.048 -> 1.327"}], "history": ["r2: replace_member", "r3: set_weight", "r4: set_role", …`
- **PASS** preview, apply, undo, redo; an invalid or out-of-date edit is refused whole
  - 证据：`{"refused": ["set_weight: BAD_VALUE", "set_weight: BAD_VALUE", "set_weight: NO_MEMBER", "replace_member: DUPLICATE_PLANT", "replace_member: UNKNOWN_PLANT", "set_parameter: BAD_VALUE", "set_parameter: BAD_VALUE", "set_placement: BAD_VALUE", "paint: BAD_EDIT", "batch with one bad step: NO_MEMBER", "edit for revision 1 of a mix at revision 2: STALE_REVISION"]}`
- **PASS** replace a member with a plant the base does not hold (Hakonechloa macra): resolved or added as provisional, unknowns stay null, nothing is remembered
  - 证据：`{"resolution": "not in the knowledge base: it will be added as a provisional name with nothing known about it; the claims a placement needs are listed in `needs`", "needs": ["spread (for the operational radius)", "light exposure and soil moisture tolerance (for the site comparison)", "a regional record (regional applicability is unknown until then)"], "afterReplace": {"member": "m2", "plant": "Hakonechloa macra", "ra …`

### A9 · Knowledge

- **PASS** an observation and a remembered preference are separate from the mix and from each other; the seed is never written
  - 证据：`{"observation": {"id": "my:obs:sesleria-autumnalis:observation:13a142ac", "kind": "observation", "scope": "personal", "status": "user_reported"}, "preference": {"id": "my:pref:58878ea1", "text": "I like a grass matrix with long-flowering perennials", "kind": "prefer", "scope": "personal", "projectId": null, "mixId": null, "query": {"forms": ["grass", "sedge"]}, "plantIds": [], "consent": true, "statedBy": "user", "or …`
- **PASS** references are checked: a claim on a plant, source or place that does not exist is refused, and nothing is half-written
- **PASS** the user's additions survive a reload, an export and an import, and the palette comes back with them
  - 证据：`{"revision": "kb-7a960ebedad7+kl-3f9ba2cada28+kl-b9990c354064+3e:9915d2dc", "events": ["add_plant", "add_observation", "add_preference"], "storageKeys": 2}`
- **PASS** a saved mix can be kept as a personal recipe; it stays the user's record, not a regional fact

### A10 · Contract

- **PASS** the palette file passes the schema and the run-time reference and meaning checks; broken files are refused with the reason
  - 证据：`{"bytes": 97579, "mixes": ["mix.001 Matrix based · Sesleria autumnalis + Deschampsia cespitosa: draft", "mix.002 Single-species row · Acer palmatum: draft"], "sources": ["cov_trees", "eflora", "gpp", "growgreen", "mobot", "osu", "rhs", "survey-r05", "usda_plants"]}`
- **PASS** round trip: export, import into a fresh session, export again gives the same file; claim revisions are pinned
  - 证据：`{"pinned": 69, "example": {"claim": "sesleria-autumnalis:exposure:gpp01", "rev": "184bc4fe", "source": "gpp"}}`
- **PASS** the placement reader: concept, then provisional, then validated input; each step says what is missing; no position is produced
  - 证据：`{"before": ["m1 (Sesleria autumnalis): no spacing selected", "m2 (Deschampsia cespitosa): no spacing selected", "m3 (Achillea millefolium): no spacing selected", "m4 (Aster × frikartii 'Mönch'): no spacing selected", "m5 (Arctostaphylos uva-ursi): a ground share was chosen; its count cannot be derived without a radius", "m5 (Arctostaphylos uva-ursi): no operational radius (the sources are apart: choose one of the rec …`
- **PASS** radius, spacing and weights: the unit rules of the contract
- **PASS** a row without a centre line, an unknown pattern, a missing radius and a stale mix are not placement-ready, each with its reason

### A11 · Invalidation

- **PASS** a real change of the design makes stale exactly the mixes it touches; compositions are kept; nothing is re-aimed
  - 证据：`[{"change": "bed 2 shrunk by 0.3 m", "stale": ["all beds", "bed 2", "class group"], "reasons": ["bed bed.002 changed (revision 2 -> 3)"]}, {"change": "a bed added", "stale": ["all beds", "class group"], "reasons": ["bed bed.004 was added: the summary over all beds changed"]}, {"change": "classification rule changed", "stale": ["zone of bed 1", "class group"], "reasons": ["the classification rule changed: the class th …`
- **PASS** staleness uses the Phase 02 fingerprint unchanged: a rule change does not invalidate a whole-bed scope

### A12 · Privacy / API

- **PASS** no request left this page except GETs of this server's static files; no model, no key, no vendor address
  - 证据：`{"networkCalls": 11, "allSameOriginGet": true, "distinctPaths": ["data/main-mall/v1.1/site.json", "data/main-mall/terrain.bin", "data/main-mall/sun.bin", "docs/phase-02-1/demo/main-mall-demo-context.json", "data/knowledge/seed.json", "data/knowledge/layers.json", "data/knowledge/private/regional_supplement.layer.json", "data/knowledge/private/survey_experience.layer.json", "tests/fixtures/mix-intent-fixtures.json", " …`
- **PASS** the seed and the fixtures hold no respondent id, no response date and no raw survey text of the new export; fixtures say what they are
  - 证据：`{"seedRevision": "kb-7a960ebedad7+kl-3f9ba2cada28+kl-b9990c354064", "plants": 300, "claims": 989, "surveyNamesOnly": 54, "supplementClaims": 216}`

### D · 十张图解的对应检查

- **PASS** 01 workflow: one run from the Phase 02 output to placement input, through one knowledge store
  - 证据：`{"chain": ["02 Spatial Design output", "scope All planting beds 213.8816 m²", "intent intent.eab8231e", "15 matched / 11 pool", "3 proposal(s)", "kept mix.001", "palette 0.2.0", "placement ready: false"]}`
- **PASS** 02 Phase 02 · Beds: the baseline is read, not changed (selection carried over as scope)
- **PASS** 03 First entry: same site, the question, a real scope chip, no preference, an empty palette, nothing sent on click
  - 证据：`{"inspector": {"region": "UBC Vancouver campus · Metro Vancouver · coastal Pacific Northwest", "soil": "unknown: Drainage, Soil depth, Compaction, Organic matter", "scope": "All planting beds"}, "scopeOptions": 21}`
- **PASS** 04 Mix proposals: side-by-side cards with coverage, region evidence, light and unknown soil; keep to "My palette"; no ranking
  - 证据：`[{"name": "Matrix based · Sesleria autumnalis + Deschampsia cespitosa", "members": 6, "openRoles": [], "unknownSoilM2": 213.8816}, {"name": "Maximal color · Mahonia nervosa + Arctostaphylos uva-ursi", "members": 4, "openRoles": [], "unknownSoilM2": 213.8816}, {"name": "Under trees · Polystichum munitum + Gaultheria shallon", "members": 7, "openRoles": [], "unknownSoilM2": 213.8816}]`
- **PASS** 05 Inspect and refine: knowledge opens around the opened mix and the selected member; back returns to the site with everything kept
  - 证据：`{"views": ["composition", "relationships", "season", "conditions", "sources"], "composition": ["Long-lived matrix: Sesleria autumnalis 23 % of the count", "Long-lived matrix: Deschampsia cespitosa 32 % of the count", "Emergent forbs: Achillea millefolium 22 % of the count", "Emergent forbs: Aster × frikartii 'Mönch' 23 % of the count", "Groundcovers: Arctostaphylos uva-ursi 0 % of the count", "Groundcovers: Epimedium …`
- **PASS** 06 Regional + spatial grounding: region and bed conditions are separate checks; location is the site's, not the user's
- **PASS** 07 Engine: five backstage operations, each callable and testable on its own; fixtures are marked
- **PASS** 08 Composition and relationships: the four deck structures are knowledge, not a locked menu; edges open their evidence
- **PASS** 09 One edit, two distinct outcomes: the mix proposal and the knowledge proposal of one utterance are separate, and applied as one turn
- **PASS** 10 Contract to future placement: one mix reused across several beds, different mixes on the same class; palette objects, not positions

### R1-A · R1 · 审查缺陷 A1–A6 的回归

- **PASS** A1 · a species name resolves to the species; a cultivar name to the cultivar; a real ambiguity returns its candidates
  - 证据：`{"speciesNamesChecked": 176, "bareCultivarName": "no entity is held for the species itself; these selections of it are separate entities. Choose one, or add the species as a new plant", "genus": ["geranium-rozanne", "taxon:geranium-raven"]}`
- **PASS** A2 · a plant known not to fit anywhere is not proposed, whichever condition fails; one the user asked for is kept as a personal draft
  - 证据：`{"leftOut": "known not to fit anywhere in this scope: soil moisture (recorded dry; the scope is stated as moist)", "draft": "Kept as a personal draft: Testplant aridum was asked for by the user and is known not to fit this scope on the records held. The mix is the user's to keep; it is not a fitting configuration."}`
- **PASS** A3 · "Under trees" needs trees: not proposed on open scopes, proposed with its area under crowns, flagged when asked for where there are none
  - 证据：`{"S1": "this structure is meant for places under a recorded tree crown; the scope holds none (69.5769 m² are known not to be, 0 m² unknown). A plant's shade tolerance does not make a place one", "S4": "this structure is meant for places under a recorded tree crown; the scope holds none (35.7606 m² are known not to be, 0 m² unknown). A plant's shade tolerance does not make a place one", "S2": {"supported": 42.3105, "n …`
- **PASS** A4 · a literal word hit is a lead, never a met request
  - 证据：`{"lead": {"plantId": "cornus-sericea", "name": "Cornus sericea", "requestIds": ["rq2"], "words": ["naturalistic"], "claimIds": ["cornus-sericea:behaviour_with_others:mobot01", "cornus-sericea:landscape_use:mobot01"], "regional": "description", "note": "the word occurs in a name or a claim: a lead, not a met request"}, "open": [{"requestId": "rq2", "text": "naturalistic", "leads": 1, "note": "kept in the user's words; …`
- **PASS** A5 · one entity per species: the duplicate is merged, its old id still resolves, and the build refuses a second one
  - 证据：`{"merged": {"stewartia-pseudocamellia": "taxon:stewartia-pseudocamellia"}, "withLayer": {"stewartia-pseudocamellia": "taxon:stewartia-pseudocamellia", "cand:aster-subspicata": "symphyotrichum-subspicatum"}}`
- **PASS** A6 · a row takes any recorded growth form, sedge included
  - 证据：`{"forms": ["fern", "forb", "grass", "sedge", "shrub", "tree"]}`

### R1-B · R1 · 知识解读（B1–B4、B8–B10）

- **PASS** B1 · sizes: sources are not merged into one figure; where they are apart there is no radius, only the recorded values to choose from
  - 证据：`{"epimedium": [{"claimId": "epimedium-x-perralchicum-frohnleiten:mature_spread:gg01", "claimIds": ["epimedium-x-perralchicum-frohnleiten:mature_spread:gg01"], "sourceId": "growgreen", "place": "place:vancouver", "tier": "direct", "min": 3, "max": 3, "measure": null, "radiusM": 1.5}, {"claimId": "epimedium-x-perralchicum-frohnleiten:mature_spread:gpp01", "claimIds": ["epimedium-x-perralchicum-frohnleiten:mature_spread …`
- **PASS** B2 · light: what only some sources state is unknown, not supported; filtered shade, deep shade, canopy and sun hours stay apart
  - 证据：`{"katsura": {"field": "sunHours", "check": "light", "operator": "light_class", "value": ["full_sun", "part_shade"], "undetermined": [], "disputed": ["shade_no_canopy", "shade_under_canopy"], "conditions": [], "uses": ["sunHours", "underCrownOf"], "unit": "site light condition, from h/day of potential direct sun on the modelled day and the recorded tree crowns", "claimRefs": ["cercidiphyllum-japonicum:exposure:gpp01", …`
- **PASS** B3 · season words are not months; a sedge inflorescence is not a flower display; evergreen, winter structure and winter flowering are three things
  - 证据：`{"carex": {"seasons": ["spring", "summer"], "display": "growth form sedge: wind-pollinated flower heads, not a flower display"}, "seasonView": [{"id": "m1", "seasons": ["spring", "summer"]}, {"id": "m4", "seasons": ["summer", "fall"]}]}`
- **PASS** B4 · fit comes before the number of wishes met
  - 证据：`{"order": ["Arctostaphylos uva-ursi: mismatch 0, requests 2", "Cornus sericea: mismatch 0, requests 2", "Gaultheria shallon: mismatch 0, requests 2", "Sesleria autumnalis: mismatch 0, requests 2", "Achillea millefolium: mismatch 0, requests 1", "Mahonia nervosa: mismatch 0, requests 1", "Polystichum munitum: mismatch 0, requests 1", "Vaccinium ovatum: mismatch 0, requests 1"]}`
- **PASS** B8 · an ad-hoc role is optional: adding it does not change what "every required role" means
  - 证据：`{"before": {"supported": 35.7606, "notSupported": 0, "unknown": 0}, "after": {"supported": 35.7606, "notSupported": 0, "unknown": 0}, "onceRequired": {"supported": 0, "notSupported": 35.7606, "unknown": 0}}`
- **PASS** B9 · a row is placed on a line: the area figures describe the beds and are not called a fit of the row
  - 证据：`{"note": "placed along a line: the spatial input is a centre line that Phase 04 will hold. No line exists yet; the area figures of the scope describe the beds the line would run through, they are NOT a fit of the row"}`
- **PASS** B10 · on replacement a count share stays; a ground share stays and its count is recomputed
  - 证据：`{"count": {"before": 4, "after": 4}, "cover": {"share": 0.35, "before": 2.785, "after": 0.543}}`

### R1-K · R1 · 知识扩展闭环

- **PASS** new plant -> what the mix needs -> enrichment -> refresh the member -> the mix is validated again (Hakonechloa macra)
  - 证据：`[{"step": "1 replace", "radiusM": null, "rules": 0, "state": "concept", "regional": "unknown"}, {"step": "2 model statement (no source)", "pending": "my:claim:hakonechloa-macra:exposure:58ccdfa5", "used": false}, {"step": "3 user cites sources", "claims": 8, "mixRewritten": false}, {"step": "4 refresh", "rules": ["light: full_sun, part_shade, shade_under_canopy", "moisture: moist"], "radiusM": null, "options": ["gpp  …`
- **PASS** a model statement is never a fact: pending until the user accepts it, unverified after, and never enterable as verified
  - 证据：`{"oldModelPlaceholders": 10, "stillActive": 0, "modelAssertedRelations": 4}`
- **PASS** survey notes are other people's experience: shown with the plant, never the user's observation or preference; the newer export adds none to the public base
  - 证据：`{"practiceNotesShown": ["Spreads vigorously under certain conditions so use cautiously. However, large swathes of yarrow can be beautiful.", "Missouri Botanical Garden flags weak, flopping stems (worse in rich moist soil), a tangled look by late summer unless cut back, and a need for shelter from strong wind.", "USDA PLANTS: moderate lifespan, low seedling vigour, minimum temperature -38 °F, 120 frost-free days, 8–60 …`

### R1-L · R1 · 数据层与合同版本兼容

- **PASS** data layers: the public seed runs on its own; the regional layer is local, optional and replaceable; a 0.1 palette file is still read
  - 证据：`{"publicSeed": "kb-7a960ebedad7", "withLayers": "kb-7a960ebedad7+kl-3f9ba2cada28+kl-b9990c354064", "layersPresent": ["regional-supplement-2026-11-29", "survey-experience-2026-11-30"], "layersMissing": [], "publicOnly": {"matched": 6, "proposals": 2}}`

### R1-P · R1 · 完整 Mix Proposal 接口（离线 fixture）

- **PASS** one submission, two independent mixes: roles of their own, shares that are no fixed ratio, and a labelled fixture, never a live model
  - 证据：`[{"name": "Moor-grass field with late asters", "roles": ["Evergreen grass field", "Late flowering forbs", "Winter silhouette (optional)"], "members": ["Evergreen grass field: Sesleria autumnalis · 0.55 of the ground -> count 2.493", "Late flowering forbs: Aster × frikartii 'Mönch' · 0.15 of the ground -> count 0.68", "Late flowering forbs: Echinacea purpurea 'Magnus' · 0.15 of the ground -> count 0.829", "Winter silh …`
- **PASS** a structure that is not one of the deck's four, complete by its own definition; optional roles may stay empty
  - 证据：`{"roles": [{"roleId": "plane", "role": "Evergreen plane", "members": ["m1", "m2"], "countShare": 0.7336, "groundShare": 0.6501, "required": true}, {"roleId": "drift", "role": "Drift", "members": ["m3"], "countShare": 0.1862, "groundShare": 0.25, "required": true}, {"roleId": "punctuation", "role": "Late punctuation", "members": ["m4"], "countShare": 0.0802, "groundShare": 0.1, "required": false}], "suitability": "Pro …`
- **PASS** the line between design and fact: a made-up reference, a claim about another plant, a computed field or an invented id refuses the whole submission
  - 证据：`{"refusedWith": ["UNKNOWN_REF", "REF_NOT_ABOUT_PLANT", "UNEXPECTED_KEY", "UNKNOWN_PLANT", "UNKNOWN_ROLE", "MIXED_PROPORTIONS", "DUPLICATE_PLANT"]}`
- **PASS** relationships of a proposal are design proposals; recorded and derived ones are still found by the engine; a concept says what it needs
  - 证据：`{"proposed": "salal runs between the fern clumps", "needs": ["Symphyotrichum subspicatum: spread (missing) for placement: operational radius", "Symphyotrichum subspicatum: hardiness (USDA system) (missing) for regional check: hardiness against the site's USDA-approach zone", "Symphyotrichum subspicatum: flowering months (coarse) for season view; any request about how long it flowers", "Cornus sericea: height (sources …`
- **PASS** a plant the base does not hold needs the user's yes; the tool path returns validated cards; the prompt draft exists and is sent nowhere
  - 证据：`{"promptVersion": "draft-0.1 (2026-11-30) · not tested against any model", "promptChars": 6188, "modelTools": ["readMixContext", "searchKnowledge", "readPlant", "readMix", "readMixView", "submitInterpretation", "retrieveForIntent", "readCompositionKnowledge", "readKnowledgeNeeds", "submitMixProposal", "previewMixEdit", "previewReplaceByName", "previewObservation", "previewRememberPreference", "previewKnowledge", "pre …`
- **PASS** after the site changes, a kept proposal is re-validated: the composition stays, the suitability statement follows the new conditions
  - 证据：`{"before": "Fits only part of the scope", "after": "Fits only part of the scope", "hypothetical": ["beds", "scenario"]}`

### R1-PL · R1 · 配置参数的三种状态

- **PASS** placement parameters: provisional where there is a basis, none where there is not, one confirmation for the whole mix
  - 证据：`{"provisional": ["m1.spacing (provisional)", "m1.proportion (designer_choice, by the model)", "m2.spacing (provisional)", "m2.proportion (designer_choice, by the model)", "m3.spacing (provisional)", "m3.proportion (designer_choice, by the model)", "m4.spacing (provisional)", "m4.proportion (designer_choice, by the model)"], "skipped": [{"memberId": "m5", "name": "Arctostaphylos uva-ursi", "why": "no agreed radius: th …`

### R1-V · R1 · Vancouver 语境

- **PASS** no regional record is unknown, not unsuitable: the plant stays a candidate, can be designed with, and one record settles it
  - 证据：`{"candidate": {"name": "Sporobolus heterolepis", "regional": "no regional record; what is known was stated for another region or for none", "enrich": "regional applicability unknown: a record for Metro Vancouver or the coastal Pacific Northwest (a regional recommendation, a local planting record, a regional description) would settle it; its absence is not a finding against the plant"}, "kinds": {"recommended": 0, "pl …`
- **PASS** soil nobody measured: a provisional concept, with compared / not fitting / unknown / not compared shown separately
  - 证据：`{"ledger": {"compared": [{"check": "light", "label": "Light", "areaM2": 43.2432, "rule": ["part_shade"]}], "notSupported": [{"check": "light", "label": "Light", "areaM2": 26.3337, "rule": ["part_shade"]}], "unknown": [{"check": "moisture", "label": "Soil moisture", "areaM2": 69.5769, "because": {"site value unknown": 69.5769}}], "notCompared": [{"what": "Drainage", "why": "the plant states no such need"}, {"what": "S …`

## 3. 之前各阶段的回归（A0）

在本分支完成后重跑。R0 动工前在基线 `b6caecd` 上跑过一次，R0 完成后与 R1 完成后各重跑一次，结果相同。输出原文在 `qa/regression/`。这些脚本会改写旧阶段被跟踪的 QA 记录文件；重跑后已用 `git checkout` 还原，旧阶段的文件没有任何改动。

| 套件 | 结果 | 命令 |
|---|---|---|
| Phase 01 数据管线（Python） | **23 tests OK** | `.venv/bin/python -m unittest discover -s tools/main_mall/tests` |
| Phase 01 站点模型（浏览器） | **45/45** | `GP_QA_OUT=<scratch> .venv/bin/python tools/main_mall/run_browser_tests.py` |
| Phase 01 真实输入旅程 | **28/28** | `GP_QA_OUT=<scratch> GP_SITE_DATA=1.0 GP_SITE_QUERY=nav=sections .venv/bin/python tools/main_mall/e2e.py` |
| Phase 02 站点数据 1.1（Python） | **13 tests OK** | `.venv/bin/python -m unittest discover -s tools/phase02/tests` |
| Phase 02 设计引擎 | **42/42** | `.venv/bin/python tools/phase02/run_design_tests.py` |
| Phase 02.1 工作区 | **23/23** | `.venv/bin/python tools/phase02_1/run_tests.py` |
| Phase 02.2 上下文工作区 | **20/20** | `.venv/bin/python tools/phase02_2/run_tests.py` |
| Phase 02.2 本地 AI 后端（带网络守卫） | **46 tests OK** | `.venv/bin/python tools/ai_backend/run_tests.py` |
| Phase 02.2 工具白名单与页面一致 | **matches** | `.venv/bin/python tools/phase02_2/export_tool_schemas.py --check` |
| Phase 02.2 真实输入旅程 | **68/68** | `.venv/bin/python tools/phase02_2/e2e.py` |

旧阶段文件相对基线的差异（`src/design`、`src/site`、`index.html`、站点数据、`tools/ai_backend`、旧测试等）：**.gitignore | 3 +++
 1 file changed, 3 insertions(+)**。几何与场景没有回归，是因为这些文件一个字节也没有变；引擎测试 A1 第 3 项与 D02 另外断言引擎运行前后 workspace 快照与 Spatial Design output 相同。

## 4. 图解对应检查

十张图解各有一项测试（上面的 D 组），检查图中出现的交互在后台有对应的、可运行的操作。图解是交互方向，不是像素；03.2 的界面没有做。

| 图 | 后台对应 |
|---|---|
| 01 工作流 | 一次运行从 Phase 02 输出走到配置输入，经过同一个知识库 |
| 02 Beds | 读取基线不改动；Spatial Design 的选择带入为 scope |
| 03 First entry | `bar()`：问题、真实的 scope chip、无偏好、空 palette；切换 scope 不发任何请求 |
| 04 Mix proposals | `card()`：并列卡片（覆盖、本地记录、光照、未知土壤），无排名；keep / duplicate / rename / remove |
| 05 Inspect & refine | `open()` 给五个视图；`select()` 把 bar 切到 mix / member；草稿不随目标移动；`back()` 不丢 scope 与 palette |
| 06 地域与空间 | 区域检查与场地检查是两组；地域属于站点 |
| 07 Engine | interpret / retrieve / proposeMixes / validateMix / readPlacementInput 各自可单独调用；工具只返回预览 |
| 08 组合与关系 | 四个讲义结构是知识不是菜单，无比例；每条边带依据与提醒 |
| 09 一次编辑两个结果 | 一个 turn 里 mix 提案与知识提案分开预览、一起应用、一步撤销 |
| 10 交付接口 | 一个 mix 面对多个 bed；同一 class 上多个 mix；没有位置 |

## 5. 运行截图

`tools/phase03_1/shots.py` 在无头 Chrome 里对开发检验台做真实的点击与输入后截图（21 张，2026-11-30 02:41:13）。**不是 Claude 运行的截图，也不是产品界面**；解读来自手写 fixture，页面上有标注。每张截图时记录的页面状态在 [qa/shots/shots.json](qa/shots/shots.json)。

| 文件 | 内容 | 模型请求 | 控制台错误 |
|---|---|---|---|
| [01-no-beds.png](qa/shots/01-no-beds.png) | An empty design: explicit empty state, way back to Spatial Design, nothing generated | 0 | 0 |
| [02-first-entry-context.png](qa/shots/02-first-entry-context.png) | First entry on the real site with the sample beds; soil as documented (unknown); region from the site preset | 0 | 0 |
| [03-proposals-observed-soil.png](qa/shots/03-proposals-observed-soil.png) | Fixture F1: mix proposals side by side on unknown real soil (nothing reads as supported) | 0 | 0 |
| [04-retrieval-trace.png](qa/shots/04-retrieval-trace.png) | Retrieval trace: matched with regional records, pool, hits known only from elsewhere, missing | 0 | 0 |
| [05-proposals-hypothetical-soil.png](qa/shots/05-proposals-hypothetical-soil.png) | Same fixture with the hypothetical demo soil scenario (marked) | 0 | 0 |
| [06-mix-composition.png](qa/shots/06-mix-composition.png) | A kept mix opened: composition with weights, shares, parameters and their basis | 0 | 0 |
| [07-member-selected-plan.png](qa/shots/07-member-selected-plan.png) | A member selected: the plan shows where it is supported / not / unknown on the real fragments | 0 | 0 |
| [08-relationships.png](qa/shots/08-relationships.png) | Relationships: recorded, derived and planned edges with their evidence | 0 | 0 |
| [09-season.png](qa/shots/09-season.png) | Season: recorded flowering months per member and per source | 0 | 0 |
| [10-conditions-coverage.png](qa/shots/10-conditions-coverage.png) | Conditions: area per member and field; union, intersection and every-role for the mix | 0 | 0 |
| [11-sources.png](qa/shots/11-sources.png) | Sources: the claims behind the mix with place, source and status | 0 | 0 |
| [12-replace-preview.png](qa/shots/12-replace-preview.png) | Replace a member with a plant the base does not hold: preview of the mix change and the knowledge addition | 0 | 0 |
| [13-replace-applied.png](qa/shots/13-replace-applied.png) | Applied: provisional plant, unknown parameters stay unknown, mix is a draft | 0 | 0 |
| [14-observation-saved.png](qa/shots/14-observation-saved.png) | A user-reported observation saved to the knowledge delta, shown with the mix; the seed is untouched | 0 | 0 |
| [15-contract-concept.png](qa/shots/15-contract-concept.png) | After spacing and confirmation: the palette contract is valid, and the reader says the mix is still a concept, because two members have no agreed radius (their recorded spreads are apart). Nothing is filled in; no positions | 0 | 0 |
| [16-tree-row.png](qa/shots/16-tree-row.png) | Fixture F3: a single-species row, no matrix roles; draft until a centre line exists | 0 | 0 |
| [17-shade-mix.png](qa/shots/17-shade-mix.png) | Fixture F4: a different intent on the same site gives different members | 0 | 0 |
| [19-proposal-fixture.png](qa/shots/19-proposal-fixture.png) | R1 design path: a complete mix proposal (test fixture, not a live model) validated by the engine: its own roles, concept state, suitability statement | 0 | 0 |
| [20-provisional-preview.png](qa/shots/20-provisional-preview.png) | Preview of provisional spacing (rule P-S1) for every member that has a radius | 0 | 0 |
| [21-validated-input.png](qa/shots/21-validated-input.png) | After one confirmation for the whole mix: validated placement input; suitability is reported beside it and is not part of it; no positions | 0 | 0 |
| [18-uninterpreted.png](qa/shots/18-uninterpreted.png) | Free text offline: kept as the user's words, literal word search only, labelled as not interpreted | 0 | 0 |

没有录制动图：检验台是开发工具，按顺序的截图已经覆盖一条完整的走查路径。

## 6. 隐私与 API（A12）

- 测试页面的全部网络调用：11 次，全部是对本机静态文件的 GET：`data/main-mall/v1.1/site.json`, `data/main-mall/terrain.bin`, `data/main-mall/sun.bin`, `docs/phase-02-1/demo/main-mall-demo-context.json`, `data/knowledge/seed.json`, `data/knowledge/layers.json`, `data/knowledge/private/regional_supplement.layer.json`, `data/knowledge/private/survey_experience.layer.json`, `tests/fixtures/mix-intent-fixtures.json`, `data/main-mall/region.json`, `tests/fixtures/mix-proposal-fixtures.json`。
- 对语言模型的请求：**0**。没有读取或询问 API key。`AI_LIVE_ENABLED` 保持 `false`；`tools/ai_backend` 与 `.env.example` 未改动。
- 引擎的 19 个源文件里没有远程地址、key、厂商主机名，也不直接使用浏览器存储或 socket（测试逐文件断言）。
- 种子里没有回答 id、时间、UUID、邮箱；新调查只有 54 个名称的计数。
- 检验台没有链接进产品页面，没有部署；公开的 Development Preview 没有被触碰。

## 7. 已知的测试局限

1. 测试与实现出自同一个作者，是自测。预期值多数来自独立的交叉核对（例如 scope 面积对照 Phase 02 自己的 `summarize()`、权重按公式重算、面积闭合），但不是第三方验证。
2. 只在无头 Chrome 里跑过。
3. 组合器现在只是离线原型和测试工具；它的“合理性”没有也无法由这些测试证明：测试证明它按写明的规则运行、不编造植物、缺数据时留空。
4. 本地补充的 216 条 claim 抽查了两个页面，其余没有逐条复核，状态都是 `unverified`。
5. 检验台的截图检查了有无控制台错误与页面状态，画面由作者看过其中九张（01、05、07、08、09、10、12、13、15），不是逐像素比对。

