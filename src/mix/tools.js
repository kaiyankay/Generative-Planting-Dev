// Phase 03.1 · the tools a language model will be given in "Intention & Mix", and the one place that executes them.
//
// PREPARED, NOT CONNECTED. No model is called in this phase and these definitions are not registered with the local AI server
// (tools/ai_backend keeps its Phase 02.2 allowlist untouched). They are here so that the next phase connects a model to
// operations that already exist and are already tested, instead of to a chat box:
//
//   read tools      answer from the real session: scope summary, retrieval, one plant, one mix, coverage. Small results only.
//   propose tools   hand in an interpretation, a mix structure, an edit, a knowledge addition. Each goes through the same
//                   validation as a hand edit and comes back as a PREVIEW; applying stays with the user.
//
// A model chooses tools and arguments. It never writes a number into a mix that the engine did not compute or the user did not
// choose, never adds a claim without the user confirming it, and never sets a preference.
import { summaryForModel } from './context.js';
import { INTERPRETATION_SCHEMA } from './intent.js';
import { plantFacts, regionalEvidence } from './facts.js';
import { EDIT_TYPES } from './edit.js';
import { MixError } from './util.js';

const str = { type: 'string' };
export const MIX_TOOLS = [
  { name: 'readMixContext', kind: 'read', description: 'Summary of the current scope: area, light as area per interval, soil where stated, unknown areas, what is hypothetical. Conditions, not suitability.', input_schema: { type: 'object', additionalProperties: false, properties: {} } },
  { name: 'searchKnowledge', kind: 'read', description: 'Literal word search over plant names and active claims of the knowledge base. Returns plant ids with the claim ids that matched. Discovery only.', input_schema: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string', maxLength: 200 } } } },
  { name: 'readPlant', kind: 'read', description: 'What the knowledge base holds on one plant: typed facts with claim ids and the region each came from, regional evidence, gaps, the user\'s own observations.', input_schema: { type: 'object', additionalProperties: false, required: ['plant'], properties: { plant: { type: 'string', description: 'a plant id or a name' } } } },
  { name: 'readMix', kind: 'read', description: 'One mix: members, roles, relative counts, parameters with their basis, readiness, blockers.', input_schema: { type: 'object', additionalProperties: false, required: ['mixId'], properties: { mixId: str } } },
  { name: 'readMixView', kind: 'read', description: 'One derived view of a mix: composition, relationships, season, conditions or sources.', input_schema: { type: 'object', additionalProperties: false, required: ['mixId', 'view'], properties: { mixId: str, view: { enum: ['composition', 'relationships', 'season', 'conditions', 'sources'] } } } },
  { name: 'submitInterpretation', kind: 'propose', description: 'Hand in the user\'s words as explicit requests (prefer / require / exclude / open). Keep their wording in `text`. Do not add requests they did not make.', input_schema: { type: 'object', additionalProperties: false, required: ['text', 'interpretation'], properties: { text: { type: 'string', maxLength: 2000 }, interpretation: INTERPRETATION_SCHEMA } } },
  { name: 'proposeMixes', kind: 'propose', description: 'Run retrieval and composition for the current intent and scope. Returns the proposals with their checks; nothing is kept until the user keeps it.', input_schema: { type: 'object', additionalProperties: false, properties: { perRole: { type: 'integer', minimum: 1, maximum: 6 } } } },
  { name: 'previewMixEdit', kind: 'propose', description: 'Preview one edit of a mix (replace, add or remove a member, role, weight, parameter, placement rule). Returns what would change, what is kept and what stays unknown. Does not apply.', input_schema: { type: 'object', additionalProperties: false, required: ['mixId', 'edit'], properties: { mixId: str, expectRevision: { type: 'integer' }, edit: { type: 'object', required: ['type'], properties: { type: { enum: EDIT_TYPES } } } } } },
  { name: 'previewReplaceByName', kind: 'propose', description: 'Preview replacing one member by a plant given by name. A name the base does not hold becomes a provisional plant in the same turn, with nothing known about it.', input_schema: { type: 'object', additionalProperties: false, required: ['mixId', 'memberId', 'name'], properties: { mixId: str, memberId: str, name: { type: 'string', maxLength: 120 } } } },
  { name: 'previewObservation', kind: 'propose', description: 'Preview recording something the user reports from their own practice about one plant. Stored as their observation with its scope, never as a fact about the species.', input_schema: { type: 'object', additionalProperties: false, required: ['plant', 'text'], properties: { plant: str, text: { type: 'string', maxLength: 600 }, scope: { enum: ['personal', 'project'] } } } },
  { name: 'previewRememberPreference', kind: 'propose', description: 'Only when the user explicitly asks to remember something for later. Preview keeping a preference; it is never inferred from what they looked at or chose.', input_schema: { type: 'object', additionalProperties: false, required: ['text', 'kind', 'scope'], properties: { text: { type: 'string', maxLength: 300 }, kind: { enum: ['prefer', 'require', 'exclude'] }, scope: { enum: ['personal', 'project', 'mix'] } } } },
];
export const MIX_TOOL_NAMES = MIX_TOOLS.map((t) => t.name);
const small = (o, max = 24000) => { const s = JSON.stringify(o); if (s.length > max) throw new MixError('RESULT_TOO_LARGE', 'the result is too large for one tool answer; ask for something narrower'); return o; };

// Execute one tool call against a session. Propose tools return previews and leave the session's kept data untouched.
export async function runMixTool(session, name, args = {}) {
  const t = MIX_TOOLS.find((x) => x.name === name); if (!t) throw new MixError('UNKNOWN_TOOL', `no tool ${name}`);
  for (const k of Object.keys(args)) if (!(k in (t.input_schema.properties || {}))) throw new MixError('BAD_ARGS', `${name}: unexpected argument "${k}"`);
  for (const k of t.input_schema.required || []) if (!(k in args)) throw new MixError('BAD_ARGS', `${name}: missing "${k}"`);
  const plantId = (p) => { if (session.store.plant(p)) return p; const r = session.store.resolve(p); if (r.matches.length !== 1) throw new MixError('UNKNOWN_PLANT', `"${p}": ${r.note || r.status}`); return r.matches[0]; };
  switch (name) {
    case 'readMixContext': return small(summaryForModel(session.context()));
    case 'searchKnowledge': { const s = session.store.search(args.text, { limit: 30 }); return small({ words: s.words, hits: s.hits.map((h) => ({ plantId: h.plantId, name: session.store.plant(h.plantId).name, words: h.words, claimIds: h.claimIds.slice(0, 8), where: h.where })) }); }
    case 'readPlant': { const id = plantId(args.plant), F = plantFacts(session.store, id, session.region), ev = regionalEvidence(F);
      return small({ plantId: id, name: F.plant.name, growthForm: F.plant.growthForm, status: F.plant.status, regionalEvidence: { level: ev.level, supports: ev.supports, note: ev.note, refs: ev.refs.slice(0, 8) }, facts: Object.fromEntries(Object.entries(F.used).map(([k, u]) => [k, { value: u.value, from: u.tier, claimIds: u.claimIds, disagreement: !!u.disagreement }])), gaps: F.gaps, observations: session.store.observations(id).map((c) => ({ claimId: c.id, statement: c.statement, scope: c.context.scope })) }); }
    case 'readMix': { const m = session._need(args.mixId); return small({ id: m.id, revision: m.revision, name: m.name, method: m.method, scope: m.scope, members: m.members.map((x) => ({ id: x.id, plantId: x.plantId, name: x.plantName, role: x.role, weight: x.weight, radiusM: x.radiusM, heightM: x.heightM, spacing: x.spacing, basis: Object.fromEntries(x.parameterBasis.map((b) => [b.field, b.kind])) })), placementRules: m.placementRules, readiness: m.validation.readiness, blockers: m.validation.blockers, openRoles: m.proposal ? m.proposal.openRoles.map((r) => r.name) : [] }); }
    case 'readMixView': { const v = session.views(args.mixId)[args.view]; if (args.view === 'conditions' && v.ok) return small({ ...v, site: undefined, members: v.members.map((x) => ({ id: x.id, name: x.name, combined: x.combined, fields: Object.fromEntries(Object.entries(x.fields).map(([k, f]) => [k, { state: f.state, area: f.area }])) })) }); return small(v, 60000); }
    case 'submitInterpretation': { const it = await session.ask({ text: args.text, interpretation: args.interpretation }); return small({ intentId: it.id, status: it.status, requests: it.requests.map((r) => ({ id: r.id, kind: r.kind, text: r.text })), unread: it.unread }); }
    case 'proposeMixes': { const p = session.propose(args.perRole ? { perRole: args.perRole } : {}); return small({ proposals: p.proposals.map((m) => session.card(m.id)), notProposed: p.notProposed, leftOut: p.leftOut, missing: p.retrieval ? p.retrieval.missing : [], note: p.note }); }
    case 'previewMixEdit': { const p = session.preview({ mixId: args.mixId, edit: args.edit, expectRevision: args.expectRevision ?? null }); return small({ ok: p.ok, errors: p.errors, mix: p.mix ? { ...p.mix, after: undefined } : null, applied: false }); }
    case 'previewReplaceByName': { const turn = session.planReplace(args.mixId, args.memberId, args.name), p = session.preview(turn); return small({ ok: p.ok, errors: p.errors, resolution: turn.resolution, needs: turn.needs || [], knowledge: p.knowledge, mix: p.mix ? { ...p.mix, after: undefined } : null, turn, applied: false }); }
    case 'previewObservation': { const turn = session.planObservation(args.text, { plantId: plantId(args.plant), scope: args.scope || 'personal', mixId: session.openMixId }), p = session.preview(turn); return small({ ok: p.ok, errors: p.errors, knowledge: p.knowledge, turn, applied: false }); }
    case 'previewRememberPreference': { const turn = session.planRemember(args.text, { kind: args.kind, scope: args.scope, mixId: args.scope === 'mix' ? session.openMixId : null }), p = session.preview(turn); return small({ ok: p.ok, errors: p.errors, knowledge: p.knowledge, turn, applied: false }); }
    default: throw new MixError('UNKNOWN_TOOL', `no tool ${name}`);
  }
}
