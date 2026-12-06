# Knowledge Base Expansion — coverage before and after

Measured 2026-12-06 with the product's own reader: `KnowledgeStore.load` → `composeKnowledge` → `plantFacts()` for the Main Mall
region, in headless Chrome (`tools/kb/audit_coverage.js`, `tools/kb/coverage_report.py`). **Before** = baseline `95a4253`
(public seed + USDA characteristics layer). **After** = this branch, the same public files plus `core_plant_traits.layer.json`.
Neither run loads a private layer: these are the numbers a visitor of the GitHub Pages preview gets.

*Core set* = the plants the product leans on: recipe members, plants with a regional profile (planting-db profiled / candidate /
regional supplement) and the Lab species; 260 plants, all of them among the 287 of the baseline.

**Core-complete** (all of: reliable identity at species or cultivar rank; growth form; mature height; mature spread; light;
moisture; flowering season or evergreen/deciduous; regional evidence or a recorded origin; every one of height, spread, light and
moisture traceable to a source claim). Nothing in this definition was relaxed to reach a number.

| Attribute | Before all | After all | Before core | After core |
|---|---|---|---|---|
| Total plants | 287 | 413 | 260 | 260 |
| Scientific identity | 274 | 403 | 247 | 250 |
| Common name | 10 | 277 | 10 | 155 |
| Family | 10 | 377 | 10 | 229 |
| Growth form | 242 | 400 | 224 | 249 |
| Mature height | 70 | 237 | 67 | 134 |
| Mature height (sources agree) | 66 | 220 | 63 | 127 |
| Mature spread | 10 | 59 | 10 | 27 |
| Mature spread (sources agree) | 8 | 56 | 8 | 25 |
| Light | 10 | 205 | 10 | 108 |
| Moisture | 10 | 221 | 10 | 131 |
| Soil / Drainage | 10 | 204 | 10 | 112 |
| pH | 7 | 160 | 7 | 90 |
| Flowering period (months or seasons) | 67 | 222 | 64 | 125 |
| Flowering period (months) | 9 | 66 | 9 | 44 |
| Flower colour | 9 | 178 | 9 | 98 |
| Evergreen / Deciduous | 70 | 180 | 67 | 97 |
| Growth habit | 68 | 190 | 65 | 100 |
| Hardiness zone (USDA) | 10 | 48 | 10 | 29 |
| Regional evidence (any) | 45 | 240 | 45 | 114 |
| Regional evidence (supports) | 10 | 58 | 10 | 25 |
| Landscape use | 10 | 55 | 10 | 20 |
| Source-linked claims (plants with ≥1) | 131 | 333 | 127 | 187 |
| Pollinator records (Robertson) | 38 | 38 | 35 | 35 |
| Plant relations on record | 10 | 10 | 10 | 10 |
| Plant community records (recipe member) | 217 | 217 | 217 | 217 |
| **Core-complete plants** | 10 | 39 | 10 | 19 |

**Core-complete: 10 → 39 plants** (public layers). With the git-ignored private layers loaded on a local checkout
(Great Plant Picks / Grow Green supplement, survey notes) the same reader gives 53. Those layers are not published, so the
preview's number is 39. **The target of 100 is not met**; the reasons are in the gap table below and in `KNOWLEDGE_HANDOFF.md`.

## Where the gap is

Mature spread is what blocks most plants: 89 plants miss only the spread, and spread is in every one of the larger groups.
No openly licensed source gives width for herbaceous perennials, grasses and most shrubs. USDA PLANTS has no width field.
Wikipedia states one for about 40 plants. The NRCS guides add about 14. The Urban Tree Database covers street trees only.
The 103 cultivars cannot reach core-complete by rule: a cultivar never takes its species' height or spread (KB-I1).

| Source | Claims |
|---|---|
| usda_plants | 1455 |
| wikipedia | 1035 |
| wcvp | 271 |
| gbif | 223 |
| vascan | 84 |
| usda_nrcs | 66 |
| cov_trees | 48 |
| usda_fs_utd | 18 |
| **total** | 3200 |

| Basis (provenance) | Claims |
|---|---|
| recorded — the source states the value | 2632 |
| inference by a stated rule (KB-L1 light, KB-W1 moisture, USDA habit) | 354 |
| inherited — species to cultivar, attribute by attribute (KB-I1) | 196 |
| observation — measured planted trees (Urban Tree Database) | 18 |

| Field | Own claims | Inherited |
|---|---|---|
| seasonal_interest | 320 | 20 |
| water_drainage | 291 | 25 |
| native_range | 271 | 0 |
| mature_height | 268 | 0 |
| exposure | 234 | 34 |
| regional_occurrence | 223 | 0 |
| soil_type | 223 | 36 |
| growth_rate | 153 | 0 |
| habit | 148 | 0 |
| texture | 134 | 0 |
| origin_status | 84 | 0 |
| drought_tolerance | 74 | 15 |
| lifespan | 74 | 15 |
| nitrogen_fixation | 74 | 15 |
| active_growth_period | 73 | 15 |
| seed_spread_rate | 73 | 0 |
| ecological_value | 67 | 0 |
| mature_spread | 58 | 0 |
| vancouver_context | 48 | 0 |
| landscape_use | 48 | 0 |
| hardiness_zone | 29 | 12 |
| resistances | 21 | 9 |
| invasive_status | 10 | 0 |
| form | 6 | 0 |

| Place of the claim | Claims |
|---|---|
| place:north_america | 1469 |
| place:global | 1362 |
| place:vancouver | 223 |
| place:bc | 85 |
| place:city_of_vancouver | 48 |
| place:pnw | 13 |

- **Before** regional evidence levels: none 242, mention_only 35, description 7, inventory 3
- **Before** size states (A-S1): height single 60, agree 4, disagree 4, near 2; spread agree 4, near 2, disagree 2, single 2
- **After** regional evidence levels: none 173, sightings 111, origin_only 60, inventory 51, mention_only 11, description 7
- **After** size states (A-S1): height single 161, agree 38, near 21, disagree 17; spread single 45, agree 6, near 5, disagree 3
- **After** core-complete by growth form: tree 20, shrub 10, forb 6, grass 2, fern 1
- **After** plants by rank: species 300, cultivar 103, genus_or_unresolved 10; cultivars linked to their species: 27
- **After** plants by growth form: forb 165, shrub 78, grass 55, tree 52, bulb 32, unknown 13, fern 10, sedge 8

| Missing for core-complete (after) | Plants |
|---|---|
| height, light, moisture, regional, season, spread | 93 |
| spread | 89 |
| (complete) | 39 |
| regional, spread | 22 |
| height, light, moisture, season, spread | 17 |
| height, regional, season, spread | 17 |
| light, moisture, season, spread | 12 |
| form, height, identity, light, moisture, season, spread | 10 |
| light, regional, spread | 10 |
| moisture, spread | 9 |

**The core-complete plants (public layers only):** Acer macrophyllum, Acer palmatum, Acer platanoides, Acer rubrum, Achillea millefolium, Arctostaphylos uva-ursi, Berberis aquifolium, Carex vulpinoidea, Cercidiphyllum japonicum, Cercis canadensis, Cornus florida, Cornus nuttallii, Cornus sericea, Dicentra formosa, Echinacea purpurea, Gaillardia aristata, Gaultheria shallon, Gleditsia triacanthos, Halesia carolina, Holodiscus discolor, Liquidambar styraciflua, Liriodendron tulipifera, Liriope muscari, Magnolia stellata, Pennisetum alopecuroides, Philadelphus lewisii, Pinus contorta, Polystichum munitum, Pseudotsuga menziesii, Quercus palustris, Quercus rubra, Rhododendron viscosum, Ribes sanguineum, Rubus spectabilis, Styrax japonicus, Tilia cordata, Vaccinium ovatum, Veronicastrum virginicum, Zelkova serrata.

## What the product reads differently (engine functions, not UI)

From `tools/kb/verify_product.js`; data in `data/verify_before.json`, `data/verify_after.json`.

| | Before | After |
|---|---|---|
| Established plants (name matched + growth form) | 239 | 397 |
| Plants with an operational spread (radius from a recorded spread) | 8 | 56 |
| Plants whose spread sources are apart (A-S1 disagree) | 2 | 3 |

**Discover — role pools of the four Methods** (plants that fit the role's criteria by `roleFit` · of those with regional support · unknown for lack of a record · do not fit):

| Method · role | Before | After |
|---|---|---|
| matrix-based · matrix | 15 · 0 · 15 · 209 | 23 · 0 · 23 · 351 |
| matrix-based · emergent | 18 · 2 · 108 · 113 | 76 · 2 · 88 · 233 |
| matrix-based · groundcover | 4 · 1 · 175 · 60 | 22 · 1 · 193 · 182 |
| matrix-based · filler | 7 · 0 · 123 · 109 | 9 · 0 · 150 · 238 |
| true-meadow · cool-season | 19 · 2 · 123 · 97 | 22 · 2 · 150 · 225 |
| true-meadow · warm-season | 7 · 0 · 123 · 109 | 17 · 0 · 150 · 230 |
| true-meadow · n-fixer | 2 · 0 · 172 · 65 | 6 · 1 · 242 · 149 |
| true-meadow · filler | 7 · 0 · 123 · 109 | 9 · 0 · 150 · 238 |
| maximal-color · base-block | 18 · 3 · 123 · 98 | 65 · 4 · 122 · 210 |
| maximal-color · emergent | 164 · 2 · 0 · 75 | 218 · 2 · 0 · 179 |
| maximal-color · ephemeral | 30 · 0 · 0 · 209 | 32 · 0 · 0 · 365 |
| maximal-color · filler | 7 · 0 · 123 · 109 | 9 · 0 · 150 · 238 |
| under-trees · clumping | 1 · 1 · 148 · 90 | 22 · 1 · 136 · 239 |
| under-trees · clonal | 3 · 3 · 186 · 50 | 24 · 4 · 213 · 160 |
| under-trees · winter | 3 · 3 · 170 · 66 | 6 · 4 · 203 · 188 |
| under-trees · color | 3 · 3 · 176 · 60 | 31 · 5 · 191 · 175 |
| under-trees · ephemeral | 0 · 0 · 30 · 209 | 0 · 0 · 30 · 367 |

**Customize — recipe members** (members with a radius from recorded spread · members for which "Propose missing values" must ask · with height · light · moisture):

| Recipe | Members | Before | After |
|---|---|---|---|
| A-block | 53 | 0 · 53 · 3 · 0 · 0 | 0 · 53 · 12 · 12 · 13 |
| B-matrix | 42 | 0 · 42 · 3 · 0 · 0 | 0 · 42 · 11 · 9 · 9 |
| BIRD | 9 | 1 · 8 · 4 · 1 · 1 | 2 · 7 · 6 · 5 · 6 |
| C-grouping | 34 | 0 · 34 · 2 · 0 · 0 | 1 · 33 · 4 · 5 · 3 |
| ME | 75 | 1 · 74 · 38 · 1 · 1 | 8 · 67 · 64 · 44 · 60 |
| MW | 56 | 0 · 56 · 32 · 0 · 0 | 3 · 53 · 45 · 33 · 47 |
| RG | 29 | 0 · 29 · 12 · 0 · 0 | 3 · 26 · 18 · 20 · 21 |
| T-triangles | 0 | 0 · 0 · 0 · 0 · 0 | 0 · 0 · 0 · 0 · 0 |

Recipe members are mostly named cultivars (the A-block and B-matrix recipes are cultivar lists). They gain light and moisture
by attribute-level inheritance, but never a species size, so their radius stays a proposal. That is by rule, not a gap in the
pipeline.

## Files

- `data/audit_before.json`, `data/audit_after.json`: one row per plant: what `plantFacts` reads, with source ids.
- `data/coverage.json`: the summaries above.
- `data/verify_before.json`, `data/verify_after.json`: the engine read above (role pools carry the ids of plants with regional support).
