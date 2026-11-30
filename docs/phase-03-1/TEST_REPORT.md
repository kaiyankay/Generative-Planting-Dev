# Test Report · Phase 03.1 Mix Development Engine

生成于 2026-11-30 01:03:59 · 分支 `feature/phase-03-1-mix-engine` · 基线 `b6caecd`（Phase 02.2）· 知识种子 `kb-bf9133b62040` · 站点数据 `1.1.0`

本文件由 `tools/phase03_1/make_test_report.py` 从记录下来的结果生成，表里的数字不是手写的。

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

**63 / 63 通过**，17.3 s，控制台错误 0。运行方式：headless Chrome over CDP, 127.0.0.1 only。结果与每项的证据在 [qa/engine_tests.json](qa/engine_tests.json)。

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

- **PASS** the region comes from the site preset: no address is asked, none is passed in
  - 证据：`{"label": "UBC Vancouver campus · Metro Vancouver · coastal Pacific Northwest", "origin": "site preset: read from this file by site id; never asked from the user and never written into a prompt by hand", "climateSource": "eccc-normals-1981-2010", "hardiness": "No plant hardiness zone was fetched from a source for this site in Phase 01. Until one is recorded here with its scale and source, a plant's hardiness range ca …`
- **PASS** places are tiered for this site: Metro Vancouver direct, BC / PNW regional, UK / St. Louis / Detroit elsewhere
  - 证据：`{"acerPalmatumLight": {"used": ["acer-palmatum:exposure:osu01"], "tier": "regional", "notUsed": ["acer-palmatum:exposure:mobot01 (place:st_louis)", "acer-palmatum:exposure:rhs01 (place:uk)"]}}`
- **PASS** a Detroit recipe grass meets "grasses" and is still not offered for Vancouver; a regionally listed grass is
  - 证据：`{"metByRequest": 64, "offered": 22, "setAsideAsOutsideTheRegion": 42, "example": {"plant": "Sporobolus heterolepis", "reason": "no regional record; what is known was stated for another region or for none"}}`
- **PASS** a survey mention or co-listing is not suitability; an origin is not suitability; a non-native plant with regional records is allowed
  - 证据：`{"fuchsia": "only named by survey respondents; a mention is not a suitability", "camas": "only an origin status is recorded; native or exotic says nothing about fit", "katsura": "recorded in the public tree inventory of the region"}`
- **PASS** regional records are shown with their sources; hardiness is not compared without a site zone; a listing is not a clearance
  - 证据：`[{"member": "Carex testacea", "level": "selection", "sources": ["growgreen"], "url": "https://growgreenguide.ca/plants/orange-new-zealand-sedge"}, {"member": "Sesleria autumnalis", "level": "selection", "sources": ["gpp"], "url": "https://www.greatplantpicks.org/plantlists/view/1476"}, {"member": "Achillea millefolium", "level": "description", "sources": ["eflora", "survey-r05", "inat", "survey-r08", "survey"], "url" …`
- **PASS** another region gives another answer from the same records (nothing about Vancouver is hard-coded)
  - 证据：`{"ukLight": ["full_sun", "part_shade"], "vancouverLight": ["full_sun", "part_shade"]}`

### A3 · Intent

- **PASS** three hand-written interpretations on the same site and scope give three different sets of members
  - 证据：`{"F1-grasses": ["Matrix based · Carex testacea + Sesleria autumnalis: Carex testacea, Sesleria autumnalis, Achillea millefolium, Rudbeckia fulgida, Mahonia nervosa, Arctostaphylos uva-ursi", "Maximal color · Mahonia nervosa + Achillea millefolium: Mahonia nervosa, Achillea millefolium, Calamagrostis ×, Deschampsia cespitosa", "Under trees · Polystichum munitum + Gaultheria shallon: Polystichum munitum, Gaultheria sha …`
- **PASS** one user, one preference: no role to choose, no weighting between parties, no questionnaire
- **PASS** an open idea with no interpretation stays the user's words: one open request, a literal word search, no invented query
  - 证据：`{"trace": "\"Something that feels like a west coast forest edge.\": not interpreted; literal search for something, feels, west, coast, forest, edge", "hits": 10}`
- **PASS** no preference at all, and a first-time user: nothing is remembered, nothing is assumed, the pool is offered as it is
  - 证据：`{"proposalsFromThePool": ["Matrix based · Sesleria autumnalis + Deschampsia cespitosa", "Maximal color · Mahonia nervosa + Achillea millefolium", "Under trees · Polystichum munitum + Gaultheria shallon"]}`
- **PASS** a malformed interpretation is refused whole

### A4 · Retrieval

- **PASS** every hit carries real plant and claim ids and how it was found
  - 证据：`{"claimRefsChecked": 30, "trace": [{"step": "scan", "detail": "plant entities in the effective knowledge base", "count": 301}, {"step": "structured", "detail": "rq1 (prefer) \"naturalistic grasses\": forms", "count": 47}, {"step": "structured", "detail": "rq2 (prefer) \"flowers for a long time\": flowering", "count": 17}, {"step": "structured", "detail": "rq3 (prefer) \"structure that still stands in winter\": traits …`
- **PASS** two inputs retrieve different knowledge, and what was not found is said
  - 证据：`{"onlyInGrasses": ["calamagrostis-x-acutiflora-karl-foerster", "carex-testacea", "achillea-millefolium", "epimedium-x-perralchicum-frohnleiten", "sesleria-autumnalis"], "onlyInPollinators": ["cornus-nuttallii"], "notHeld": ["nitrogen fixers: no plant in the knowledge base has records that meet this request"], "bulbsOutsideTheRegion": 30, "notProposed": ["Matrix based: no role of this structure can be filled from the  …`
- **PASS** require and exclude are kept: a named plant is taken along, an excluded one is left out and listed
- **PASS** the result is capped for a later model call, and a cut is listed, not hidden

### A5 · Composition

- **PASS** two or more distinct design paths where the data supports them: roles, members, weight basis, pattern; no ranking
  - 证据：`[{"name": "Matrix based · Carex testacea + Sesleria autumnalis", "structure": "struct:matrix-based", "source": "p. 34; pp. 35-36 for the order of building it", "pattern": "area_fill", "status": "partial", "members": ["Long-lived matrix: Carex testacea (w 39.41)", "Long-lived matrix: Sesleria autumnalis (w 22.45)", "Emergent forbs: Achillea millefolium (w 16.82)", "Emergent forbs: Rudbeckia fulgida var. sullivantii 'G …`
- **PASS** a role nobody can fill stays open with what is missing; a structure with no data is not proposed
  - 证据：`{"open": ["Dynamic fillers: the knowledge base holds no lifespan or self-seeding behaviour as a structured claim"], "notProposed": ["True meadow: no role of this structure can be filled from the records held"]}`
- **PASS** the counter-example to a matrix machine: a row of one species, no layers forced, and not placement-ready without a line
  - 证据：`["Cercidiphyllum japonicum: a row has no centre line yet (placementRules.geometryRef); m1 (Cercidiphyllum japonicum): spacing not selected", "Acer palmatum: a row has no centre line yet (placementRules.geometryRef); m1 (Acer palmatum): spacing not selected", "Cornus nuttallii: a row has no centre line yet (placementRules.geometryRef); m1 (Cornus nuttallii): spacing not selected"]`
- **PASS** weights follow the stated assumptions A-W1 and A-W2, and fall back openly when a radius is unknown
  - 证据：`{"matrix": [{"plant": "Carex testacea", "role": "Long-lived matrix", "coverShare": 0.214, "radiusM": 0.2, "weight": 39.41}, {"plant": "Sesleria autumnalis", "role": "Long-lived matrix", "coverShare": 0.214, "radiusM": 0.265, "weight": 22.45}, {"plant": "Achillea millefolium", "role": "Emergent forbs", "coverShare": 0.143, "radiusM": 0.25, "weight": 16.82}, {"plant": "Rudbeckia fulgida var. sullivantii 'Goldsturm'", " …`
- **PASS** the composer is open: a structure the intent proposes itself is used as given
  - 证据：`["Evergreen carpet: Mahonia nervosa", "Evergreen carpet: Arctostaphylos uva-ursi", "Tall flowering accents: Cercidiphyllum japonicum", "Tall flowering accents: Cornus sericea"]`
- **PASS** every member says why it is there, with claim ids
  - 证据：`{"member": "Carex testacea", "role": "Long-lived matrix", "because": ["growth form sedge", "operational height 0.35 m <= 1 m"], "requestsMet": ["naturalistic grasses", "flowers for a long time", "structure that still stands in winter"], "regional": "chosen by a regional programme for this region"}`

### A6 · Coverage

- **PASS** coverage is computed on fragments, per member and per field, and always closes; a mean would give a different answer
  - 证据：`{"scopeM2": 213.8816, "meanSunHours": 4.5805, "areaByInterval": [{"from": 0, "to": 3, "areaM2": 33.5889}, {"from": 3, "to": 6, "areaM2": 139.7781}, {"from": 6, "to": 9, "areaM2": 40.5145}, {"from": 9, "to": 24, "areaM2": 0}], "fullSunMember": {"name": "Carex testacea", "light": {"supported": 40.5145, "notSupported": 173.367, "unknown": 0}, "answerFromTheMeanAlone": "not supported anywhere"}, "rows": [{"member": "Care …`
- **PASS** unknown real soil stays unknown: on the site as documented no member is "supported", and light is still computed
  - 证据：`{"scenario": "observed", "members": [{"name": "Carex testacea", "light": {"supported": 40.5145, "notSupported": 173.367, "unknown": 0}, "moisture": {"supported": 0, "notSupported": 0, "unknown": 213.8816}, "combined": {"supported": 0, "notSupported": 173.367, "unknown": 40.5145}}, {"name": "Sesleria autumnalis", "light": {"supported": 180.2926, "notSupported": 33.5889, "unknown": 0}, "moisture": {"supported": 0, "not …`
- **PASS** union, intersection and "every role" are three different, labelled answers; each closes
  - 证据：`{"areaM2": 213.8816, "anyMember": {"supported": 181.1959, "notSupported": 32.6857, "unknown": 0}, "everyRole": {"supported": 149.5384, "notSupported": 64.3432, "unknown": 0}, "allMembers": {"supported": 0, "notSupported": 213.8816, "unknown": 0}}`
- **PASS** one class can take several mixes, and one mix spans several classes: a class is not a prescription
  - 证据：`{"classId": "05", "mixesOnThatClass": ["Matrix based · Deschampsia cespitosa + Sesleria autumnalis", "Maximal color · Achillea millefolium + Arctostaphylos uva-ursi"], "classesUnderOneMix": 7}`
- **PASS** a stated condition moves area from unknown to known, in the hypothetical scenario and only there (drainage record added by this test)
  - 证据：`{"bed": "bed.001", "before": [{"name": "Polystichum munitum", "drainage": {"supported": 0, "notSupported": 0, "unknown": 68.9606}, "combined": {"supported": 0, "notSupported": 0, "unknown": 68.9606}}, {"name": "Gaultheria shallon", "drainage": {"supported": 0, "notSupported": 0, "unknown": 0}, "combined": {"supported": 68.9606, "notSupported": 0, "unknown": 0}}], "after": [{"name": "Polystichum munitum", "drainage":  …`
- **PASS** soil pH is compared only against a numeric range a claim states; the words "acidic" and "alkaline" alone are never turned into a pass or a fail
  - 证据：`{"yarrow": {"rule": [{"min": 6, "max": 8}], "claim": "achillea-millefolium:soil_type:usdaplants01", "at6_5": "supported"}, "huckleberry": "soil words only: not compared"}`

### A7 · Relationships

- **PASS** recorded, derived and planned relations are kept apart; a co-listing is never called companionship
  - 证据：`{"counts": {"recorded": 5, "derived": 12, "design_proposal": 3, "unverifiedAssertions": 3}, "recorded": [{"kind": "layered_under", "source": "model", "status": "unverified", "caution": "an earlier model wrote this without a source; unverified assertion, kept visible as such"}, {"kind": "layered_under", "source": "model", "status": "unverified", "caution": "an earlier model wrote this without a source; unverified asse …`
- **PASS** niche overlap and flowering sequence are computed from comparable, known fields only, with the claims used
  - 证据：`{"nicheDiffers": "Their recorded tolerances do not overlap in light: on the records held, no single fragment supports both.", "floweringSequence": "Together their recorded flowering covers 9 month(s) (Mar Apr May Jun Jul Aug Sep Oct Nov); 3 in common.", "coarse": true}`
- **PASS** nothing recorded and nothing comparable: no edge is drawn; a Detroit recipe pair is evidence from elsewhere
  - 证据：`{"detroitPair": ["taxon:sporobolus-heterolepis", "taxon:achillea-millefolium-terra-cotta"], "edge": "Both are members of \"B beds — Matrix plan\".", "caution": "both appear in one recorded plan; evidence of how that plan was organised in its place, not that the two suit this site or each other"}`
- **PASS** the season view shows recorded months per source; a month without a record is "no record"
  - 证据：`{"rows": [{"name": "Carex testacea", "months": [3, 4, 5, 6, 7, 8], "resolution": "season", "tier": "direct", "evergreen": true}, {"name": "Sesleria autumnalis", "months": null, "resolution": null, "tier": null, "evergreen": true}, {"name": "Achillea millefolium", "months": [6, 7, 8, 9, 10, 11], "resolution": "month", "tier": "direct", "evergreen": false}, {"name": "Rudbeckia fulgida var. sullivantii 'Goldsturm'", "mo …`

### A8 · Edit

- **PASS** replace, add, remove, role and weight: each changes one thing and leaves the other members exactly as they were
  - 证据：`{"replaced": "Sesleria autumnalis -> Deschampsia cespitosa", "kept": [{"memberId": "m2", "kept": ["id", "role", "weight"], "rebuilt": ["radiusM", "heightM", "nicheRules", "claimRefs"]}], "history": ["r2: replace_member", "r3: set_weight", "r4: set_role", "r5: add_member", "r6: remove_member", "r7: add_member"]}`
- **PASS** preview, apply, undo, redo; an invalid or out-of-date edit is refused whole
  - 证据：`{"refused": ["set_weight: BAD_VALUE", "set_weight: BAD_VALUE", "set_weight: NO_MEMBER", "replace_member: DUPLICATE_PLANT", "replace_member: UNKNOWN_PLANT", "set_parameter: BAD_VALUE", "set_parameter: BAD_VALUE", "set_placement: BAD_VALUE", "paint: BAD_EDIT", "batch with one bad step: NO_MEMBER", "edit for revision 1 of a mix at revision 2: STALE_REVISION"]}`
- **PASS** replace a member with a plant the base does not hold (Hakonechloa macra): resolved or added as provisional, unknowns stay null, nothing is remembered
  - 证据：`{"resolution": "not in the knowledge base: it will be added as a provisional name with nothing known about it; the claims a placement needs are listed in `needs`", "needs": ["size (height, spread)", "light and water tolerance", "a regional record"], "afterReplace": {"member": "m2", "plant": "Hakonechloa macra", "radiusM": null, "heightM": null, "readiness": "draft"}, "afterUserClaims": {"radiusM": 0.375, "light": [{" …`

### A9 · Knowledge

- **PASS** an observation and a remembered preference are separate from the mix and from each other; the seed is never written
  - 证据：`{"observation": {"id": "my:obs:carex-testacea:observation:13a142ac", "kind": "observation", "scope": "personal", "status": "user_reported"}, "preference": {"id": "my:pref:58878ea1", "text": "I like a grass matrix with long-flowering perennials", "kind": "prefer", "scope": "personal", "projectId": null, "mixId": null, "query": {"forms": ["grass", "sedge"]}, "plantIds": [], "consent": true, "statedBy": "user", "origin" …`
- **PASS** references are checked: a claim on a plant, source or place that does not exist is refused, and nothing is half-written
- **PASS** the user's additions survive a reload, an export and an import, and the palette comes back with them
  - 证据：`{"revision": "kb-bf9133b62040+3e:038b425a", "events": ["add_plant", "add_observation", "add_preference"], "storageKeys": 2}`
- **PASS** a saved mix can be kept as a personal recipe; it stays the user's record, not a regional fact

### A10 · Contract

- **PASS** the palette file passes the schema and the run-time reference and meaning checks; broken files are refused with the reason
  - 证据：`{"bytes": 66121, "mixes": ["mix.001 Matrix based · Carex testacea + Sesleria autumnalis: draft", "mix.002 Single-species row · Cercidiphyllum japonicum: draft"], "sources": ["cov_trees", "eflora", "gpp", "growgreen", "mobot", "osu", "rhs", "survey-r05", "usda_plants"]}`
- **PASS** round trip: export, import into a fresh session, export again gives the same file; claim revisions are pinned
  - 证据：`{"pinned": 55, "example": {"claim": "carex-testacea:exposure:gg01", "rev": "ff183048", "source": "growgreen"}}`
- **PASS** the placement reader gives clear blockers, then placement-ready input once the user has chosen what was missing; no position is produced
  - 证据：`{"before": ["m1 (Carex testacea): no spacing selected", "m2 (Sesleria autumnalis): no spacing selected", "m3 (Achillea millefolium): no spacing selected", "m4 (Rudbeckia fulgida var. sullivantii 'Goldsturm'): no spacing selected", "m5 (Mahonia nervosa): no spacing selected", "m6 (Arctostaphylos uva-ursi): no spacing selected"], "after": {"ready": true, "plants": [{"name": "Carex testacea", "share": 0.3941, "radiusM": …`
- **PASS** radius, spacing and weights: the unit rules of the contract
- **PASS** a row without a centre line, an unknown pattern, a missing radius and a stale mix are not placement-ready, each with its reason

### A11 · Invalidation

- **PASS** a real change of the design makes stale exactly the mixes it touches; compositions are kept; nothing is re-aimed
  - 证据：`[{"change": "bed 2 shrunk by 0.3 m", "stale": ["all beds", "bed 2", "class group"], "reasons": ["bed bed.002 changed (revision 2 -> 3)"]}, {"change": "a bed added", "stale": ["all beds", "class group"], "reasons": ["bed bed.004 was added: the summary over all beds changed"]}, {"change": "classification rule changed", "stale": ["zone of bed 1", "class group"], "reasons": ["the classification rule changed: the class th …`
- **PASS** staleness uses the Phase 02 fingerprint unchanged: a rule change does not invalidate a whole-bed scope

### A12 · Privacy / API

- **PASS** no request left this page except GETs of this server's static files; no model, no key, no vendor address
  - 证据：`{"networkCalls": 7, "allSameOriginGet": true, "distinctPaths": ["data/main-mall/v1.1/site.json", "data/main-mall/terrain.bin", "data/main-mall/sun.bin", "docs/phase-02-1/demo/main-mall-demo-context.json", "data/knowledge/seed.json", "tests/fixtures/mix-intent-fixtures.json", "data/main-mall/region.json"], "modelRequests": 0, "engineFiles": 19, "engineBytes": 233684}`
- **PASS** the seed and the fixtures hold no respondent id, no response date and no raw survey text of the new export; fixtures say what they are
  - 证据：`{"seedRevision": "kb-bf9133b62040", "plants": 301, "claims": 988, "surveyNamesOnly": 54, "supplementClaims": 216}`

### D · 十张图解的对应检查

- **PASS** 01 workflow: one run from the Phase 02 output to placement input, through one knowledge store
  - 证据：`{"chain": ["02 Spatial Design output", "scope All planting beds 213.8816 m²", "intent intent.eab8231e", "15 matched / 11 pool", "3 proposal(s)", "kept mix.001", "palette 0.1.0", "placement ready: true"]}`
- **PASS** 02 Phase 02 · Beds: the baseline is read, not changed (selection carried over as scope)
- **PASS** 03 First entry: same site, the question, a real scope chip, no preference, an empty palette, nothing sent on click
  - 证据：`{"inspector": {"region": "UBC Vancouver campus · Metro Vancouver · coastal Pacific Northwest", "soil": "unknown: Drainage, Soil depth, Compaction, Organic matter", "scope": "All planting beds"}, "scopeOptions": 21}`
- **PASS** 04 Mix proposals: side-by-side cards with coverage, region evidence, light and unknown soil; keep to "My palette"; no ranking
  - 证据：`[{"name": "Matrix based · Carex testacea + Sesleria autumnalis", "members": 6, "openRoles": ["Dynamic fillers"], "unknownSoilM2": 213.8816}, {"name": "Maximal color · Mahonia nervosa + Achillea millefolium", "members": 4, "openRoles": ["Ephemerals", "Dynamic fillers"], "unknownSoilM2": 213.8816}, {"name": "Under trees · Polystichum munitum + Gaultheria shallon", "members": 7, "openRoles": ["Ephemerals"], "unknownSoil …`
- **PASS** 05 Inspect and refine: knowledge opens around the opened mix and the selected member; back returns to the site with everything kept
  - 证据：`{"views": ["composition", "relationships", "season", "conditions", "sources"], "composition": ["Long-lived matrix: Carex testacea 39 % of the count", "Long-lived matrix: Sesleria autumnalis 22 % of the count", "Emergent forbs: Achillea millefolium 17 % of the count", "Emergent forbs: Rudbeckia fulgida var. sullivantii 'Goldsturm' 14 % of the count", "Groundcovers: Arctostaphylos uva-ursi 5 % of the count", "Groundcov …`
- **PASS** 06 Regional + spatial grounding: region and bed conditions are separate checks; location is the site's, not the user's
- **PASS** 07 Engine: five backstage operations, each callable and testable on its own; fixtures are marked
- **PASS** 08 Composition and relationships: the four deck structures are knowledge, not a locked menu; edges open their evidence
- **PASS** 09 One edit, two distinct outcomes: the mix proposal and the knowledge proposal of one utterance are separate, and applied as one turn
- **PASS** 10 Contract to future placement: one mix reused across several beds, different mixes on the same class; palette objects, not positions

## 3. 之前各阶段的回归（A0）

在本分支完成后重跑。动工前在基线 `b6caecd` 上也跑过一次，结果相同。输出原文在 `qa/regression/`。这些脚本会改写旧阶段被跟踪的 QA 记录文件；重跑后已用 `git checkout` 还原，旧阶段的文件没有任何改动。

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

旧阶段文件相对基线的差异（`src/design`、`src/site`、`index.html`、站点数据、`tools/ai_backend`、旧测试等）：**无**。几何与场景没有回归，是因为这些文件一个字节也没有变；引擎测试 A1 第 3 项与 D02 另外断言引擎运行前后 workspace 快照与 Spatial Design output 相同。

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

`tools/phase03_1/shots.py` 在无头 Chrome 里对开发检验台做真实的点击与输入后截图（18 张，2026-11-30 01:04:30）。**不是 Claude 运行的截图，也不是产品界面**；解读来自手写 fixture，页面上有标注。每张截图时记录的页面状态在 [qa/shots/shots.json](qa/shots/shots.json)。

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
| [15-contract-placement-ready.png](qa/shots/15-contract-placement-ready.png) | After the user chose spacing and confirmed the weights: palette contract valid, placement reader ready, no positions | 0 | 0 |
| [16-tree-row.png](qa/shots/16-tree-row.png) | Fixture F3: a single-species row, no matrix roles; draft until a centre line exists | 0 | 0 |
| [17-shade-mix.png](qa/shots/17-shade-mix.png) | Fixture F4: a different intent on the same site gives different members | 0 | 0 |
| [18-uninterpreted.png](qa/shots/18-uninterpreted.png) | Free text offline: kept as the user's words, literal word search only, labelled as not interpreted | 0 | 0 |

没有录制动图：检验台是开发工具，18 张按顺序的截图已经覆盖一条完整的走查路径。

## 6. 隐私与 API（A12）

- 测试页面的全部网络调用：7 次，全部是对本机静态文件的 GET：`data/main-mall/v1.1/site.json`, `data/main-mall/terrain.bin`, `data/main-mall/sun.bin`, `docs/phase-02-1/demo/main-mall-demo-context.json`, `data/knowledge/seed.json`, `tests/fixtures/mix-intent-fixtures.json`, `data/main-mall/region.json`。
- 对语言模型的请求：**0**。没有读取或询问 API key。`AI_LIVE_ENABLED` 保持 `false`；`tools/ai_backend` 与 `.env.example` 未改动。
- 引擎的 19 个源文件里没有远程地址、key、厂商主机名，也不直接使用浏览器存储或 socket（测试逐文件断言）。
- 种子里没有回答 id、时间、UUID、邮箱；新调查只有 54 个名称的计数。
- 检验台没有链接进产品页面，没有部署；公开的 Development Preview 没有被触碰。

## 7. 已知的测试局限

1. 测试与实现出自同一个作者，是自测。预期值多数来自独立的交叉核对（例如 scope 面积对照 Phase 02 自己的 `summarize()`、权重按公式重算、面积闭合），但不是第三方验证。
2. 只在无头 Chrome 里跑过。
3. 组合器的“合理性”没有也无法由这些测试证明：测试证明它按写明的规则运行、不编造植物、缺数据时留空。
4. 本地补充的 216 条 claim 抽查了两个页面，其余没有逐条复核，状态都是 `unverified`。
5. 检验台的截图检查了有无控制台错误与页面状态，画面由作者看过其中九张（01、05、07、08、09、10、12、13、15），不是逐像素比对。

