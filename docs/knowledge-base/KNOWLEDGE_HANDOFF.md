# Knowledge Base Expansion — handoff

Branch `feature/knowledge-base-expansion`, cut from `feature/phase-345-final-integration` @ `95a4253`. The commit that adds
this file is the base for the next agent (Phase 03 corrective work). No UI, Method, Recipe or Placement logic was changed.
No paid AI API was called: **0 requests**. Every value was read by a program from a named source; no plant profile was written
by a language model.

## 1 · What is where

| Path | What | Tracked / public |
|---|---|---|
| `data/knowledge/core_plant_traits.layer.json` | **the new layer**: 367 plant entries (126 additions, the rest identity patches), 3 200 claims, 8 sources | tracked, public |
| `data/knowledge/layers.json` | lists the layer second, `optional: true`, `visibility: public` | tracked |
| `data/knowledge/src/kb_additions.json` | the 126 plant names added (Metro Vancouver / PNW natives, common planted trees and shrubs, regional invasives); the selection is the project's | tracked |
| `data/knowledge/src/kb_taxa.json` | name matching of all 413 entities against GBIF Backbone + VASCAN (accepted name, rank, family, BC status) | tracked |
| `src/mix/facts.js` | the one engine change, two lines: `regional_occurrence` (GBIF counts) is read as regional evidence of level `sightings`; `regional_occurrence` and `native_range` are skipped as facts | tracked |
| `tools/kb/*.py`, `tools/kb/*.js` | acquisition, cleaning, building, audit, verification (section 4) | tracked |
| `tools/kb/out/qc.json` | sizes the build refused, with the sentence, for review | tracked |
| `docs/knowledge-base/SOURCES.md` | every source looked at, its licence/terms, whether used | tracked |
| `docs/knowledge-base/COVERAGE.md` + `data/` | before/after coverage, engine read, per-plant rows | tracked |
| `tools/.cache/kb/` | raw responses, Wikipedia texts, 184 NRCS PDFs, the Urban Tree Database zip (≈69 MB in all) | **git-ignored**; a rebuild reads it without the network |
| `data/knowledge/private/` | the two private layers of earlier rounds | **git-ignored, never pushed**; not read by any KB script |

The layer loads on GitHub Pages with no private file: the private layers answer 404 there, exactly as before, and the
engine says which layers are missing.

## 2 · Sources and licences (detail in SOURCES.md)

Used (all openly licensed or public domain): USDA PLANTS (1 455 claims), Wikipedia EN (1 035; CC BY-SA 4.0, revision id and
a short quoted locator in each claim; confidence 0.55, `unverified`), WCVP via GBIF (271), GBIF occurrence counts + Backbone
(223), VASCAN (84, CC0), USDA NRCS Plant Guides / Fact Sheets (66, size only), City of Vancouver public trees (48, OGL –
Vancouver), USDA Forest Service Urban Tree Database (18, measured crowns).

**KPU Plant Database: not used.** Its copyright page forbids mining or downloading the data "to incorporate into other
software or databases". Only its home and copyright pages were opened. The KPU open textbook (Pressbooks, CC BY) is a
different work whose licence does not cover the database, and it gives ID text, not design attributes. A bulk use needs
written permission from the KPU School of Horticulture. The seed's existing `kpu` source entry stays as a hand reference.

Not used: NC State Plant Toolbox (no licence for the data), MOBOT Plant Finder (no re-publication), Great Plant Picks, Grow
Green, E-Flora BC (copyright; GPP / Grow Green stay in the private layer), PFAF (copyright), POWO (bot challenge, not
bypassed; WCVP read through GBIF instead), USACE National Wetland Plant List (data URL 404 on 2026-12-06).

## 3 · Rules (also written into the claims they produce)

- **P-1** a patch only fills an empty value of the seed (common names, family, growth form, origin, cultivarOf); it never overwrites.
- **P-2** a growth form only from a source: USDA growth habit, or the plant's own article lead plus the family for graminoids and ferns.
- **P-3** `established` only for an exact GBIF Backbone match with a growth form. Genus-only and unresolved names are not matched (10 entities).
- **KB-L1** USDA shade tolerance → light: Low → full sun; Medium → full sun, part shade; High → part shade, shade. Basis `reading` (an inference by stated rule), not a recorded light need.
- **KB-W1** USDA drought + anaerobic tolerance → moisture classes (union). Basis `reading`.
- **KB-I1** a cultivar inherits from its species, attribute by attribute, only light, moisture, soil/pH, hardiness, leaf retention, growth season, N-fixation, lifespan, drought tolerance. It inherits only from openly licensed claims, never a wild-habitat description, and only where the cultivar has no claim of its own for that attribute. Each inherited claim has `knowledgeKind: inherited_attribute`, `basis: inherited`, `inheritedFrom: <claim id>`. **Height, spread, flowering time, colour, habit and form are never inherited.** 196 inherited claims.
- **KB-S1** one document gives at most one height and one spread. Cultivation figures win over wild ones. A figure outside the growth form's band, under 3 cm (height) / 5 cm (spread), 12× apart within one document, or a tree "width" under a tenth of its height is refused and listed in `qc.json`.
- **KB-S2** a new size (Wikipedia, NRCS, Urban Tree Database) is written only where the seed and the earlier public layers hold no size of that kind; the same holds for a Wikipedia habit or form where the seed has one. Reason: the engine reads "up to 30 cm" as 0.3–0.3 m (`range()` in facts.js). A tertiary "up to" figure broke the five-source height agreement of *Arctostaphylos uva-ursi* and took it out of four role pools. With KB-S2 no plant of the baseline loses a fact or changes a size state.
- **Sentence rules for Wikipedia and NRCS text** (`extract_wikipedia.py`; NRCS reuses them):
  - a measurement must name its dimension;
  - organ sizes, record or champion trees, sizes at an age, management sentences (grazing, mowing, trays, spacing), "exceptionally / rarely / sometimes" values and lower bounds ("over 4 ft") are skipped;
  - a cultivar reading only comes from a sentence that opens with that cultivar's name;
  - a sentence about the wild habitat is scope `habitat`;
  - common names are cleaned of list words, brackets, family and scientific names, and names built on a slur.
- **Regional evidence**:
  - VASCAN BC status → `origin_status` at `place:bc`;
  - City of Vancouver tree counts → level `inventory`;
  - GBIF occurrence counts in a box around Metro Vancouver → level `sightings`, which never counts as support (presence of wild or naturalised plants, not suitability);
  - WCVP native range → `place:global`;
  - Urban Tree Database → `place:pnw` (Longview sample, 11 species) or `place:north_america` (pooled US, 7).
- **Unknown stays unknown**:
  - nothing is filled to complete a row, and `F.gaps` still lists what is missing;
  - flower colour is not read for grasses, sedges and ferns (not applicable);
  - for season, evergreen/deciduous counts where no flowering time applies.
- **Conflicts are kept**: all sources stay as claims, and A-S1 reports `agree / near / disagree` (heights disagree for 17 plants, spreads for 3).
- **No relations, roles or methods** were added. The four Methods are unchanged. Relations on record stay at 10.

## 4 · How to rebuild

All with `/Users/kay/miniconda3/bin/python3 -I` (needs `pypdf` only for the NRCS step); the JS audits through the repo's headless runner.

```
tools/kb/taxa.py                 # names -> GBIF/VASCAN -> data/knowledge/src/kb_taxa.json
tools/kb/fetch_usda.py           # USDA PLANTS profiles + characteristics -> cache
tools/kb/fetch_wikipedia.py      # article texts (revision ids) -> cache
tools/kb/fetch_regional.py       # CoV trees, GBIF counts, WCVP distributions -> cache
tools/kb/fetch_nrcs_docs.py      # NRCS Plant Guide / Fact Sheet PDFs -> cache
tools/kb/read_utd.py             # Urban Tree Database (checksum-checked) -> cache
tools/kb/extract_wikipedia.py    # stated values from the article texts
tools/kb/extract_nrcs.py         # stated sizes from the PDFs
tools/kb/build_layer.py          # -> data/knowledge/core_plant_traits.layer.json + layers.json entry + tools/kb/out/qc.json
../Generative-Planting-Dev/.venv/bin/python tools/phase03_1/jsrun.py tools/kb/audit_coverage.js <out.json>
python3 -I tools/kb/coverage_report.py <before.json> <after.json> --md <md> --json <json>
../Generative-Planting-Dev/.venv/bin/python tools/phase03_1/jsrun.py tools/kb/verify_product.js <out.json>
```

Every fetcher caches by URL (`kbcommon.get`), identifies itself with a non-commercial research User-Agent, waits between
requests, and stores a 404 as "none". With the cache present, `extract_*` and `build_layer.py` run offline and give the same
layer (the revision string is a hash of the layer's content).

## 5 · Numbers (detail in COVERAGE.md)

| | Before (287 plants) | After (413 plants) |
|---|---|---|
| Core-complete, public layers | 10 | **39** |
| Core-complete, with the local private layers | — | 53 (not published) |
| Mature height / spread | 70 / 10 | 237 / 59 |
| Light / moisture | 10 / 10 | 205 / 221 |
| Flowering period / evergreen | 67 / 70 | 222 / 180 |
| Regional evidence (any) | 45 | 240 |
| Established (usable by Discover) | 239 | 397 |

**The target of 100 core-complete plants is not met.** Spread is the bottleneck (section 6).

## 6 · Gaps and limits

1. **Spread.** 89 plants miss only the spread. No open source states width for most perennials, grasses and shrubs. Options for the next round:
   - written permission from KPU (best regional fit);
   - a licence from NC State;
   - designer-entered values through the existing "Propose missing values" path, recorded as user claims.

   None of these were done here.
2. **Cultivars** (103) are never core-complete by rule: no species size is inherited. Their light, moisture, soil and hardiness are inherited where the species has an open record (27 cultivars are linked to a species).
3. **Wikipedia is tertiary.** Its claims are `unverified`, confidence 0.55. Size, light and habit readings were reviewed by hand in passes; seasons, colours and uses were spot-checked only. Wrong readings are possible; each claim's locator lets a reviewer check it in seconds.
4. **NRCS documents** describe the US range; **Urban Tree Database** values are planted urban trees of the ages sampled (an observation, not a mature size; the pooled-US Japanese maple crown of 12–14.5 m is wide for the species and sits beside the other sources as recorded).
5. **GBIF counts** say a plant is seen around Vancouver (often wild or naturalised), never that it suits a site. The engine keeps them at level `sightings` without support.
6. **Seed findings, left unchanged:**
   - some Carex are labelled `grass` and Mertensia `bulb` in the seed (P-1 forbids overwriting);
   - the Urban Tree Database's regional table lists Longview under Oregon; the claims say Longview, Washington, and note it.
7. **Tests outside this task** (identical on baseline `95a4253`):
   - `tools/phase03_1/run_tests.py` (engine page) does not finish within 300 s;
   - placement tests are 49/50 (A: "no fill plant inside a row plant");
   - Phase 02.2 unit tests are 19/20 (X10, mix tool schemas), while the committed record says 20/20.

   Phase 02.1 is 23/23.
8. Discover candidates are rule-built from the knowledge, so a Method's example plants can change now that more plants pass a role. For example, Matrix Based "Low matrix" draws spikerush, Pyrenean eryngo, prairie dropseed, white wild indigo, yarrow and Virginia wildrye, where it drew Carex scoparia, Iris virginica and kinnikinnick before. The Method and Recipe logic is unchanged.

## 7 · For the next agent

- Start from this branch's head. The layer is optional: removing its entry from `layers.json` restores the baseline knowledge exactly.
- Read facts only through `plantFacts()`; claims of this layer carry `layer: "Core plant traits (open sources)"`, `source.id` and `basis`. Inherited claims are recognisable by `knowledgeKind: inherited_attribute`.
- Do not push `data/knowledge/private/` or anything from `tools/.cache/`.
- If a source licence changes (KPU, NC State), add a fetcher that writes to the cache and a section in `build_layer.py`; keep KB-S2 for any new size source.
