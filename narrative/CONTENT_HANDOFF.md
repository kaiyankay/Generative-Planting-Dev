# Content handoff · Narrative R1

What on the boards is real, what is written for the board, and what still needs a check or a deeper pass (by Opus, or by
the designer). The research argument, the page order and the page statements are the V5 storyboard's and were not changed.

Status words used below: **real** = read from project data by a script; **from V5** = the designer's own wording, carried
over; **mine** = written or drawn for this board in R1 and open to correction; **to verify** = not checked against its
source in R1.

## 1. Needs a decision from the designer

| # | Item | Where | Why it is open |
| - | --- | --- | --- |
| D1 | The final Demo film | Demo page, `media/film.json` | No film is embedded. `Film_Production_02` exists locally, but its notes say one photo is not cleared, so it was not used or published. |
| D2 | Vendor imagery for 03A | `js/tools.js` | No screen or image of Vectorworks, Land Kit or Pollinator Pathmaker is included (licence not cleared). The row "What I extracted" is my diagram of each method instead. V5 itself says "actual precedent and current tool assets remain to be inserted". |
| D3 | Which stages each tool feeds | 03A, the focus on a tool's name | Mine: Vectorworks → 02, 03, 04. Land Kit → 02, 04. Pathmaker → 03, 05. |
| D4 | The example on page 04 | `js/llm.js` | The request is from V5. The proposal (replace Persicaria 'Firetail' with Yarrow, already in the mix) and the designer's note ("Look at the Yarrow again after its first dry summer.") are mine. |
| D5 | "5 role structures" as the number for Design literature | 03B | It is the count of composition structures in `data/knowledge/src/composition_structures.json`. V5 gave no number for this row. |
| D6 | Survey respondents: 15 or 16 | 03B | The knowledge base in this repository holds 15 (`survey-r01` to `survey-r15`). A newer export is said to hold 16 anonymous responses; it is not in this repository. |
| D7 | Whether the preview may stay public | `preview/pi-narrative/` | Published because the brief asks for an accessible Preview. It contains bed outlines and plant positions of the Main Mall design and short survey observations that are already public in the product repository. |

## 2. Page by page

### 01 Landscape workflow, 02 Research position (`js/loop.js`)

- **mine** The schematic garden (18 × 11 m), its four concept areas, and the three planting propositions for the screen
  (2.0 m "Grass row", 3.4 m "Hedge and grass skirt", 4.6 m "Layered edge"). Illustrative, as V5 says of its own diagram.
- **real, by geometry** The meadow area in m², the dimension of the screen bed, the plant counts on the "Detailed design"
  sheet: all computed from what is drawn.
- **to verify** Plant heights in the section are typical values of the six plant forms, not species records. The eye level
  is 1.6 m. The statement that a layered edge "shades the meadow" is a design illustration, not a light calculation.
- **from V5** The statement, the titles, the loop verbs Explore / Review / Refine.

### 03 Tool reuse (`js/tools.js`)

- **from V5, to verify against the official documentation** every text cell of the rows Working environment, What it does,
  Inputs → outputs, Studied feature. Links are in the Sources panel (R). Worth checking in particular:
  - Vectorworks: that "Landscape Area" and "Plant Styles" are the current names in the 2026 / 2027 help.
  - Land Kit: the component names "Fill Area with Plants", "Fill Area with Pattern", and "Niche constraints".
    V5 notes that Land Kit also offers AI-assisted plant-list generation; the board does not show it.
  - Pollinator Pathmaker: "Regional Plant Palettes" and what is publicly documented about its algorithm.
- **mine** The three method diagrams. The Pathmaker diagram draws plant-visitor links and "the linked plants lead": this is
  my reading of an objective-driven selection, not a documented description of their algorithm. The layer names "light" and
  "soil" in the Land Kit diagram are examples.
- **real** The cuts in "How I use it" are from captures of the Planting Intelligence Tool on the Main Mall project
  (`tools/build_crops.py` lists each source file and crop box): a mix card in My Palette, the planted plan of B06, the Zones
  view, the 3D view of B06 / B07, the month slider.
- **to verify** "Explore Area / Pattern / Row placement" (V5 wording) against the arrangement names the Tool uses today.

### 03 Knowledge reuse (`js/knowledge.js`, `data/knowledge.json`)

- **real** The six counts: 287 plants, 5 role structures, 8 recipes, 38 plants with a Robertson visitor list, 7 Metro
  Vancouver records, 15 survey respondents. Knowledge revision `kb-7a960ebedad7`. Also on record and not shown: 772 seed
  claims, 7,010 claims with the public layers, 58 sources, 41 relations.
- **real, with a caveat** "8 documented combinations": 7 recipes have members; "Triangles (Matrix)" has none on record.
- **from V5** The cells What it provides, What I extracted, How I use it, and the chain under "Planting Knowledge Base".
- **real** The plant thread. Every line is a record copied with its claim id (kept in `data/knowledge.json`):
  - Yarrow: read and checked in R1. Library values are the Missouri Botanical Garden records (status in the knowledge base:
    *unverified*). Robertson: 50 insect taxa, status *name-match lead*. Recipes: only cultivars are in a recipe, shown as
    "related". Survey: two attributed observations (status *verified* means the attribution, not the horticulture).
  - Eastern beebalm and Salal: **to verify**. Taken as recorded; the library sentences are cut mechanically from the stored
    statement and were not re-read against their sources.
- **mine** "Emergent forb in a matrix-based mix" (Yarrow) and "Evergreen groundcover layer under a canopy" (Salal) as the
  Design literature line: they are design roles, shown in the designer's colour and labelled "design proposal". Please
  check that each is the role the knowledge base or the project really proposes.
- **to verify** Great Plant Picks values appear in the water records of page 04; their reuse terms were flagged as unclear in
  earlier phases. Metro Vancouver rules need a current check before any public use (they change by stage and by year).
- The board does not call the Knowledge Base a Notebook. The Notebook appears only on page 04.

### 04 LLM (`js/llm.js`)

- **Replay, not a model call.** The page says so under its title and in the Sources panel. No request was sent anywhere.
- **real** Bed B06 Mid Wave North: outline, 667 plants at their recorded positions, 5 species and their counts (420 / 108 /
  55 / 54 / 30). The mix "Part-shade grass matrix", its members, roles and shares (50 / 20 / 10 / 10 / 10; roles 70 / 30).
  Heights (tallest 1.2 m, without Persicaria 1.0 m). The water strips: every filled cell is one or more records, the
  shade is the number of sources that say so.
- **to verify, odd records shown as they are**
  - Yarrow has a record "dry, wet" (NC State Extension Gardener Plant Toolbox) and a "wide range" record (E-Flora BC), drawn
    as the bracket under its strip.
  - Persicaria 'Firetail' has two records only: moist (Great Plant Picks) and wet (NC State). "moist to wet only" describes
    what is on record; it does not say the plant fails in drier soil.
  - Sprengel's sedge and Oshima sedge have no drought-tolerance record.
- **real gap** Soil moisture of the bed is not recorded in the project ("Stated, not guessed").
- **mine, and simplified**
  - The Trial recolours the 30 positions of Persicaria as Yarrow. The Tool's engine would place the changed mix again; that
    run was not made, so the Trial plan is a picture of the idea, not an engine result.
  - The placed mix in B06 is an edited variant: by count the bed is about 63 / 16 / 8 / 8 / 4.5 %, not 50 / 20 / 10 / 10 / 10.
    The section and the role bar show the mix as saved in My Palette.
  - "12 water records from 9 sources", "1 regional rule", "1 open question", "my note" on the Notebook line are counted
    from the page's own data; the Notebook itself is a conceptual end state (V5 says the same) and is not a product feature
    claimed here.
- No saving of water is claimed. The Metro Vancouver line is a regional rule shown as context.

### Demo (`js/demo.js`)

- **real** The eleven bed outlines and the totals 4,773 plants, 11 beds, 25 species, 1,116.6 m².
- Placeholder until D1. Not shown and worth knowing: in the design data every plant's site fit is "unknown".

### 05 AI-assisted planting design (`js/conclusion.js`)

- **real** The bed, the plants, the schedule (counts per species, 667 plants, 162.9 m², 39.4 m long axis).
- **mine** The four marks: Review (the 30 Persicaria), Edit (one Yarrow moved 2.4 m), Verify (soil moisture not recorded),
  Refine (a length of the far edge). They show kinds of designer action; none of them was performed in the project.
- **mine** The "Technical development" sheet is my drawing of a planting plan with a schedule. It is labelled as the
  designer's downstream work. **To verify** what the Tool's own Export really produces before describing it more firmly
  (V5: "technical deliverables should be described according to confirmed functionality").

## 3. Data behind the boards

- `data/knowledge.json`: built from `data/knowledge/` of this repository at product commit `6cab752`.
- `data/mainmall.json`: built from the local folder `PI_Demo_Studio/Phase04_Live_Design/data` (the fully planted Main Mall
  design of 2026-12-09). That design was made with a later local product state (`fix/product-refinement-p04-readiness`),
  not with the commit this branch starts from. The folder is not in the repository; `build_data.py --design <folder>`
  rebuilds from another copy.

## 4. Not done in R1

- No vendor imagery, no precedent photographs, no film.
- One example plant thread was checked by hand (Yarrow); two were not.
- Desktop only: 1440 × 900 and 1280 × 720 in Chrome. No phone layout. Safari and Firefox were not opened.
- The speaker notes are V5's, unchanged. They were not re-timed against the new steps; the times in the Notes panel are
  rough guides.
