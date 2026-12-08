// GATE B · F03 — Designer Bias, one source and one meaning for the rule path and the AI-assisted path.
// The designer's plant choices are read from the same two places the candidate builder reads (Database, Project use of this
// project: Must include / Exclude; the personal favourites kept in this browser), and carry the same three meanings wherever
// they go: the candidates built by rule (candidates.js), the context of an AI request (session.designerNotes) and the check of
// what a model hands in (tools.js). Pure functions: nothing here reads a network or changes a choice of the designer.

export const FAVOURITES_KEY = 'planting-intelligence.db.prefs.v1';

// the meanings, said once, the same for a person and for a model
export const PLANT_CHOICE_RULES = {
  id: 'DB-1',
  favorite: 'Favorite: a soft preference. Prefer it where a role takes it and the site and the records allow; leaving it out needs no reason.',
  mustInclude: 'Must include: a requirement of this project, placed in at least one mix. It does not stand above site fit or ecological constraints: where the records say it does not fit this ground, leave it out and say why.',
  exclude: 'Exclude: never part of a mix. A mix that names an excluded plant is refused.',
  manual: 'The designer\'s own choices are never changed by the tool: a conflict is said, not resolved for them.',
};

// the choices as the candidate builder reads them -> { excluded, required, favorite } (plant ids)
export function readPlantChoices(plantUse = {}, storage = null) {
  const use = plantUse || {}; let fav = [];
  try { const raw = storage && storage.getItem ? storage.getItem(FAVOURITES_KEY) : null; fav = ((raw ? JSON.parse(raw) : {}) || {}).fav || []; } catch { fav = []; }
  return { excluded: Object.keys(use).filter((k) => use[k] === 'excluded'), required: Object.keys(use).filter((k) => use[k] === 'required'), favorite: [...new Set(fav.filter((x) => typeof x === 'string'))] };
}

// the choices for the context of a request: ids, names and the meanings. Null when the designer chose nothing.
export function plantChoicesForModel(choices, nameOf = (id) => id) {
  const C = choices || {}, list = (ids) => (ids || []).map((id) => ({ plantId: id, name: nameOf(id) || id }));
  const out = { favorite: list(C.favorite), mustInclude: list(C.required), exclude: list(C.excluded) };
  if (!out.favorite.length && !out.mustInclude.length && !out.exclude.length) return null;
  return { ...out, rules: PLANT_CHOICE_RULES, source: 'Database and Project use of this project (Must include, Exclude); favourites kept by the designer' };
}

// what a mix (its member plant ids) does with the choices -> the shape candidates.js records for a rule-built candidate
export function checkPlantChoices(plantIds, choices) {
  const C = choices || {}, has = new Set((plantIds || []).filter(Boolean));
  return { excluded: (C.excluded || []).filter((id) => has.has(id)), required: (C.required || []).filter((id) => has.has(id)), missing: (C.required || []).filter((id) => !has.has(id)).map((plantId) => ({ plantId, reason: 'the proposal does not include it' })), favorite: (C.favorite || []).filter((id) => has.has(id)) };
}

// the member plant ids of a submission (submitMixProposal arguments)
export const proposalPlantIds = (p) => ((p && p.members) || []).map((m) => m.plantId || (m.plant && m.plant.id) || null).filter(Boolean);
