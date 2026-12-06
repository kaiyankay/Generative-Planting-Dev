# Knowledge Base Expansion — sources, licences and how each was used

Checked 2026-12-06. "Used" means values from the source are in the public layer `data/knowledge/core_plant_traits.layer.json`.
A source that was not used in bulk can still be cited by hand, as the seed already does.

| Source | What it offers | Licence / terms found | Used? |
|---|---|---|---|
| **KPU Plant Database** (plantdatabase.kpu.ca) | height, spread, exposure, soil, habit, form, texture, flowering, colour, landscape use, hardiness for many cultivars | `/Copyright`: "Users are not permitted to mine or download our web pages, images, data or text in order to mount them on their own servers for public use … or to incorporate into other software or databases." | **No.** Not fetched beyond the home and copyright pages. The seed's vocabulary for exposure (full sun · part sun/part shade · filtered shade · deep shade) already follows KPU's categories, and the seed's source entry `kpu` stays as a reference for designers to look plants up by hand. A bulk use needs written permission from KPU School of Horticulture. |
| **KPU open textbook** (kpu.pressbooks.pub/plant-identification) | plant ID text | Pressbooks open textbook (CC BY licence on the book itself); its licence does **not** extend to the Plant Database | Not used: it gives identification text, not structured design attributes for these plants. |
| **USDA PLANTS** | growth habit, duration, height, shade / drought / anaerobic tolerance, pH, soil texture, bloom period, leaf retention, flower colour, growth rate, foliage texture, N-fixation, lifespan | US public domain (credit requested) | **Yes** — read through the PLANTS web service for every resolved species; cultivar rows ignored. |
| **USDA NRCS Plant Guides / Plant Fact Sheets** | species descriptions with stated height and width | works of the US Government, public domain (credit "USDA, NRCS. Plant Guide", authors named in each PDF) | **Yes** — the PDF linked from each species' PLANTS profile (184 PDFs, 115 plants), read for **size only** by the same sentence rules as Wikipedia (`tools/kb/fetch_nrcs_docs.py`, `extract_nrcs.py`). |
| **Urban Tree Database** (USDA Forest Service, McPherson, van Doorn & Peper 2016, updated 2020, doi:10.2737/RDS-2016-0005) | measured street and park trees: DBH, height, crown diameter, in 17 US climate regions; Pacific Northwest reference city Longview | metadata use constraint: "can be used without additional permissions or fees"; citation requested | **Yes** — crown diameters of the measured trees (`tools/kb/read_utd.py`), the Pacific Northwest sample where one exists, as an **observation** of planted trees, never as a mature size. 1.08 MB archive checked against its published checksum. |
| **GBIF Backbone + occurrence index** | accepted names, synonyms, families; occurrence counts | Backbone CC BY 4.0; occurrence records carry their own licences, only counts are kept | **Yes** — identity (taxonomy matching) and Metro Vancouver occurrence counts. |
| **VASCAN** (Canadensys) | accepted name in Canada, provincial status (BC native / introduced), English names | CC0 | **Yes** — BC origin status and common names. |
| **WCVP** (via GBIF distributions) | native range by TDWG area | CC BY 4.0 | **Yes** — native range. |
| **POWO** (Kew) | taxonomy, native range | site answered automated requests with a bot challenge | **No** — not bypassed; WCVP (the same distribution data) read through GBIF instead. |
| **World Flora Online** | taxonomy | CC BY 4.0 | Not needed: GBIF + VASCAN settled every name that could be settled. |
| **City of Vancouver public trees** | planted trees per species | Open Government Licence – Vancouver | **Yes** — inventory counts (regional evidence "planted"). |
| **Wikipedia (English)** | prose: size, light, moisture, soil, flowering, colour, habit, uses | CC BY-SA 4.0 | **Yes** — values read by stated patterns from the cited revision; each claim keeps the revision id and a short attributed locator. Tertiary, so confidence 0.55 and "unverified". |
| **NC State Extension Gardener Plant Toolbox** | structured height / width / light / soil for many horticultural plants | no licence stated for text or data (images individually CC BY); no terms page found | **No** — licence unclear; not copied. A good candidate if NC State grants reuse. |
| **Missouri Botanical Garden Plant Finder** | horticultural attributes | Conditions of use: no re-publication, no downloading pages to mount on own servers | **No** (existing seed claims from planting-db stay as they were). |
| **Great Plant Picks** | PNW selections | © Great Plant Picks / Elisabeth C. Miller Garden; no reuse licence | **No** — stays in the private layer as before. |
| **Grow Green Guide** (Metro Vancouver) | regional plant list with sizes | copyright notice not resolved; the site did not answer on 2026-12-06 | **No** — stays private. |
| **E-Flora BC** | BC flora | "All content … covered by Canadian Copyright Law" | **No** — VASCAN used for BC status instead. |
| **Plants For A Future** | height, width, soil, shade, moisture | © PFAF, no open licence | **No.** |
| **USACE National Wetland Plant List** | wetland indicator (moisture) | US public domain | Not used: the list site returned 404 for the static data on 2026-12-06. A candidate for the next round. |

Wikipedia share-alike: because claims carry short quotations of CC BY-SA text, the layer as a whole is offered under CC BY-SA 4.0
with attribution to the Wikipedia contributors and to the other sources above. Facts themselves (a height, a month) are not
copyrightable; the quotations are kept short and exist only so a value can be checked against its revision.
