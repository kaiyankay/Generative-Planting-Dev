// Narrative R1 · speaker notes (the designer's V5 text, unchanged), what can be done on each page, and sources.
// Shown off the board: N opens the notes, R the sources.
export const NOTES = {
  "workflow": {
    "notes": "Spatial concepts and planting design inform each other. Designers repeatedly explore a planting proposition, review the spatial effect and revise their concept. Only after these iterations do they move towards detailed planting documentation.",
    "time": "about 20 s",
    "keys": "The page plays once: concept, planting, two revisions, then the step to detailed design. <kbd>→</kbd> next step, <kbd>.</kbd> replay.",
    "refs": "<a href=\"https://ask.ifas.ufl.edu/publication/ep456\" target=\"_blank\" rel=\"noopener\">Gail Hansen · Landscape Design: Drawing a Planting Plan</a><a href=\"https://app-help.vectorworks.net/2027/eng/VW2027_Guide/Plants1/Workflow_Planting_design.htm\" target=\"_blank\" rel=\"noopener\">Vectorworks · Planting design workflow</a><p>Original illustrative diagram of a schematic garden, not a construction drawing. The numbers on it are computed from the drawn geometry.</p>"
  },
  "position": {
    "notes": "I isolate this iterative process because plants are living materials. A spatial intention can be realised through different planting systems. Site suitability, spatial performance, growth, season and care can change the proposition and even the original concept. I want to bring this information into design while it is still open to revision, without replacing grading or technical design.",
    "time": "about 25 s",
    "keys": "Same drawing. Drag the round handle on the edge of the screen bed, or press 2.0 / 3.4 / 4.6 m. With the handle in focus, the arrow keys move it. <kbd>Esc</kbd> gives the keys back to the pages.",
    "refs": "<p>Conceptual research position. No measured speed or performance comparison is claimed. The three planting propositions are illustrative; plant heights are typical values for the drawn forms.</p>"
  },
  "tools": {
    "notes": "I study existing tools at the level of capabilities, inputs, outputs and design methods. Vectorworks shows how geometry and reusable plant mixes become professional planting representations. Land Kit shows how environmental layers and explicit constraints drive placement. Pollinator Pathmaker shows how an ecological objective can drive plant selection and arrangement. I adapt these methods into an independent browser tool, rather than importing their proprietary code.",
    "time": "about 30 s",
    "keys": "Press the name of a tool to follow its column into the stages of the Web Tool. Press it again to clear.",
    "refs": "<a href=\"https://app-help.vectorworks.net/2026/eng/VW2026_Guide/Plants2/Creating_landscape_areas.htm\" target=\"_blank\" rel=\"noopener\">Vectorworks · Creating landscape areas</a><a href=\"https://app-help.vectorworks.net/2025/eng/VW2025_Guide/Plants2/Landscape_area_preferences.htm\" target=\"_blank\" rel=\"noopener\">Vectorworks · Landscape area preferences</a><a href=\"https://www.landkit.design/landkit-components/fill-area-with-pattern-constrained-7djcd-cmc9h\" target=\"_blank\" rel=\"noopener\">Land Kit · Fill Area with Plants</a><a href=\"https://www.landkit.design/landkit-components/fill-area-with-pattern-constrained-7djcd\" target=\"_blank\" rel=\"noopener\">Land Kit · Fill Area with Pattern</a><a href=\"https://www.landkit.design/workflow-packages/planting\" target=\"_blank\" rel=\"noopener\">Land Kit · Planting Workflow (includes AI plant-list generation)</a><a href=\"https://pollinator.art/about/how-it-works\" target=\"_blank\" rel=\"noopener\">Pollinator Pathmaker · How it works</a><p>Row “What I extracted”: my own diagrams of the documented methods, not screens of those products. Row “How I use it”: cuts from the Planting Intelligence Tool on the Main Mall project. No source-code reuse is claimed.</p>"
  },
  "knowledge": {
    "notes": "Just as I reuse existing software methods, I reuse existing planting knowledge. Plant databases provide traits and growing requirements. Design literature provides functional and spatial principles. Detroit recipes provide documented combinations. Robertson records flower visitors, Metro Vancouver contributes local rules, and the designer survey contributes experience. I extract and link these different types of knowledge, retaining their sources, so a design question can retrieve relevant traits, roles, relationships and constraints together. The result is a design-oriented knowledge base, not simply another plant catalogue. The linked knowledge can support plant selection and planting strategies before detailed design.",
    "time": "about 35 s",
    "keys": "Step 3 follows one plant through all six kinds of source. Yarrow, Eastern beebalm and Salal can be chosen; each shows what is on record and what is not.",
    "refs": "<p>Counts and the plant thread are read from the knowledge base of this repository (data/knowledge, revision kb-7a960ebedad7) by tools/build_data.py; every sentence in the last column is a record with its claim id kept in data/knowledge.json.</p><p>Recorded flower visitors (Robertson 1929, Carlinville, Illinois) are not proof of pollination effectiveness or of local relevance. Local rules require current verification. Survey answers are attributed observations, not verified facts. A role in a mix is a design proposal.</p><a href=\"https://metrovancouver.org/current-conditions/water-restrictions\" target=\"_blank\" rel=\"noopener\">Metro Vancouver · Lawn watering restrictions</a>"
  },
  "llm": {
    "notes": "These two research streams provide the web tool and the planting knowledge base. The LLM extends both. Different stakeholders can describe intentions in their own words. The model helps retrieve and explain relevant knowledge and propose editable design actions. It can identify knowledge gaps and structure new sourced information or personal observations for review. With designer confirmation and provenance retained, these additions can become a personal planting notebook. Spatial placement is still computed by explicit algorithms. This water example is illustrative, not evidence of measured savings.",
    "time": "about 45 s",
    "keys": "Six steps: the request, what the Knowledge Base holds, what the Tool holds, the Trial, the decision and note, the statement. Original / Trial, Apply and Discard can be pressed after step 4.",
    "refs": "<p>Illustrative replay on bed B06 of the Main Mall design; no model was called for this page. Plants, positions, counts, shares, heights and water records are data of the project. The proposal (replace one member with another already in the mix) and the note are written for this board.</p><p>New facts need source, context and review. Personal observations are not universal facts. No verified water saving, automatic editing or learning outcome is claimed. Spatial placement is computed by explicit algorithms, not by the model.</p><a href=\"https://metrovancouver.org/current-conditions/water-restrictions\" target=\"_blank\" rel=\"noopener\">Metro Vancouver · Lawn watering restrictions</a>"
  },
  "demo": {
    "notes": "The demonstration shows the workflow in UBC Main Mall. Select the final film here.",
    "time": "film",
    "keys": "Choose the film or drop a video file on the stage. To place the final film for good, name it in <code>media/film.json</code>. While the film has the focus, its own keys work; <kbd>Esc</kbd> gives the keys back to the pages.",
    "refs": "<a href=\"https://kaiyankay.github.io/Generative-Planting-Dev/preview/pi-final-implementation/\" target=\"_blank\" rel=\"noopener\">Open the current Tool</a><p>The final film is not embedded yet. The outlines are the eleven beds of the Main Mall design.</p>"
  },
  "conclusion": {
    "notes": "Planting Intelligence remains an AI-assisted design tool. It advances planting design by providing editable, knowledge-informed propositions and information for downstream human work. The designer reviews suitability and spatial performance, edits the proposal, verifies site and plant information, and develops detailed planting plans and technical documents. The outcome is support for professional judgement, not a replacement for it.",
    "time": "about 25 s",
    "keys": "Four steps: the proposition, the designer above it, the technical development, the statement.",
    "refs": "<p>Bed B06 Mid Wave North of the Main Mall design: 667 plants of 5 species where the Tool placed them. The lifted sheet and the planting plan on the right show the designer’s downstream work; the Tool is not claimed to produce technical documents.</p>"
  }
};
