// Phase 03.1 · editing a mix. One operation changes one thing; everything else in the mix is left exactly as it was.
//
// applyEdit(mix, op, { store, region, expectRevision }) returns a NEW mix (revision + 1) and a list of what changed and what
// was kept. The mix handed in is not touched, so a preview is simply the result not yet adopted. An operation that is
// invalid, or that was made for another revision of the mix, is refused whole: nothing is half-applied.
//
//   replace_member   a new plant in the same slot: the member id, the role and the weight stay; radius, height, niche rules
//                    and claim references are rebuilt from the new plant's claims (unknown stays null); a spacing the user
//                    chose is kept and flagged for review, because it was chosen for another plant
//   add_member · remove_member · set_role · set_weight · set_parameter (radiusM, heightM, spacing, clusterRadiusM) ·
//   confirm (a design assumption becomes the user's choice) · set_placement · rename · set_scope · batch (all or nothing)
//
// Editing a mix never writes knowledge: a plant the base does not hold must be added by a separate knowledge event first
// (the session does both in one turn, see session.js), and replacing a plant never records a preference for it.
import { MixError, clone, isNum } from './util.js';
import { buildMember, setParameter, basisOf, BASIS_KINDS } from './member.js';
import { PATTERNS, SPACING_KINDS } from './validate.js';

export const EDIT_TYPES = ['replace_member', 'add_member', 'remove_member', 'set_role', 'set_weight', 'set_parameter', 'confirm', 'set_placement', 'rename', 'set_scope', 'batch'];
const PARAMS = ['radiusM', 'heightM', 'spacing', 'clusterRadiusM'];

function plantOf(op, store) {
  const p = op.plant || {};
  if (p.id) { if (!store.plant(p.id)) throw new MixError('UNKNOWN_PLANT', `no plant ${p.id} in the knowledge base`, { id: p.id }); return p.id; }
  const r = store.resolve(p.name);
  if (r.status === 'unknown') throw new MixError('UNKNOWN_PLANT', `"${p.name}" is not in the knowledge base; add it as a provisional plant first`, { name: p.name, canAdd: true, related: r.related || [] });
  if (r.status === 'ambiguous') throw new MixError('AMBIGUOUS_PLANT', `"${p.name}" stands for several entities: ${r.matches.join(', ')}`, { name: p.name, choices: r.matches });
  return r.matches[0];
}
const member = (mix, id) => { const m = mix.members.find((x) => x.id === id); if (!m) throw new MixError('NO_MEMBER', `no member ${id} in ${mix.id}`); return m; };
function checkParam(field, value) {
  if (!PARAMS.includes(field)) throw new MixError('BAD_EDIT', `no parameter ${field}`);
  if (value === null) return null;
  if (field === 'spacing') { if (!value || !SPACING_KINDS.includes(value.kind) || !isNum(value.valueM) || value.valueM < 0) throw new MixError('BAD_VALUE', `spacing is { kind: ${SPACING_KINDS.join(' | ')}, valueM >= 0 } in metres`); return { kind: value.kind, valueM: value.valueM }; }
  if (!isNum(value) || value < 0 || (field !== 'clusterRadiusM' && value === 0)) throw new MixError('BAD_VALUE', `${field} must be a number of metres${field === 'clusterRadiusM' ? ' >= 0' : ' > 0'}, or null`); return value;
}
function one(mix, op, { store, region }, log) {
  if (!op || !EDIT_TYPES.includes(op.type) || op.type === 'batch') throw new MixError('BAD_EDIT', `unknown edit ${op && op.type}`);
  if (op.type === 'replace_member') {
    const old = member(mix, op.memberId), pid = plantOf(op, store); if (pid === old.plantId) throw new MixError('NO_CHANGE', 'that plant already holds this slot');
    if (mix.members.some((m) => m.plantId === pid)) throw new MixError('DUPLICATE_PLANT', `${store.plant(pid).name} is already a member of this mix`);
    const keep = Object.fromEntries(PARAMS.map((k) => [k, { value: old[k], ...basisOf(old, k) }])); keep.radiusM = { kind: 'unknown' }; keep.heightM = { kind: 'unknown' };   // sizes belong to the plant: never carried over
    const m = buildMember(store, region, pid, { id: old.id, role: old.role, roleId: old.roleId, weight: old.weight, keep });
    const wb = basisOf(old, 'weight'); setParameter(m, 'weight', old.weight, wb.kind === 'unknown' ? 'design_assumption' : wb.kind, wb.refs || [], `kept from the member it replaces (${store.plant(old.plantId) ? store.plant(old.plantId).name : old.plantId}); it was set for that plant's size`);
    if (old.targetCoverShare !== undefined) m.targetCoverShare = old.targetCoverShare;
    if (m.spacing) { const b = basisOf(m, 'spacing'); setParameter(m, 'spacing', m.spacing, b.kind, b.refs, 'kept from the replaced member: review, it was chosen for another plant'); }
    m.replaces = { plantId: old.plantId, atRevision: mix.revision }; mix.members[mix.members.indexOf(old)] = m;
    log.changed.push({ memberId: m.id, what: 'plant', from: old.plantId, to: pid }); log.preserved.push({ memberId: m.id, kept: ['id', 'role', 'weight', ...(m.spacing ? ['spacing (flagged for review)'] : [])], rebuilt: ['radiusM', 'heightM', 'nicheRules', 'claimRefs'] });
    log.unknown.push(...['radiusM', 'heightM'].filter((k) => m[k] === null).map((k) => ({ memberId: m.id, field: k, note: 'no claim gives it; left unknown' })));
    if (!m.nicheRules.length) log.unknown.push({ memberId: m.id, field: 'nicheRules', note: 'no comparable tolerance is recorded for this plant' });
    return;
  }
  if (op.type === 'add_member') {
    const pid = plantOf(op, store); if (mix.members.some((m) => m.plantId === pid)) throw new MixError('DUPLICATE_PLANT', `${store.plant(pid).name} is already a member of this mix`);
    const role = String(op.role || '').trim(); if (!role) throw new MixError('BAD_EDIT', 'a new member needs a role'); if (!isNum(op.weight) || op.weight < 0) throw new MixError('BAD_VALUE', 'a new member needs a weight >= 0 (relative count)');
    mix.memberSeq = (mix.memberSeq || Math.max(0, ...mix.members.map((m) => Number(String(m.id).slice(1)) || 0))) + 1;
    const m = buildMember(store, region, pid, { id: 'm' + mix.memberSeq, role, roleId: op.roleId || null, weight: op.weight }); setParameter(m, 'weight', op.weight, 'user_selected', [], 'set when the member was added');
    mix.members.push(m); log.changed.push({ memberId: m.id, what: 'added', to: pid }); log.unknown.push(...['radiusM', 'heightM'].filter((k) => m[k] === null).map((k) => ({ memberId: m.id, field: k, note: 'no claim gives it; left unknown' }))); return;
  }
  if (op.type === 'remove_member') { const m = member(mix, op.memberId); if (mix.members.length === 1) throw new MixError('LAST_MEMBER', 'a mix keeps at least one member; delete the mix instead'); mix.memberSeq = mix.memberSeq || Math.max(0, ...mix.members.map((x) => Number(String(x.id).slice(1)) || 0)); mix.members.splice(mix.members.indexOf(m), 1); mix.placementRules.layerSequence = (mix.placementRules.layerSequence || []).filter((r) => mix.members.some((x) => x.role === r)); log.changed.push({ memberId: m.id, what: 'removed', from: m.plantId }); return; }
  if (op.type === 'set_role') { const m = member(mix, op.memberId), role = String(op.role || '').trim(); if (!role) throw new MixError('BAD_EDIT', 'a role needs a name'); log.changed.push({ memberId: m.id, what: 'role', from: m.role, to: role }); m.role = role; m.roleId = op.roleId || null; return; }
  if (op.type === 'set_weight') { const m = member(mix, op.memberId); if (!isNum(op.weight) || op.weight < 0) throw new MixError('BAD_VALUE', 'a weight is a finite number >= 0 (relative count)'); log.changed.push({ memberId: m.id, what: 'weight', from: m.weight, to: op.weight }); setParameter(m, 'weight', op.weight, 'user_selected', [], op.note || 'set by the user'); delete m.targetCoverShare; return; }
  if (op.type === 'set_parameter') { const m = member(mix, op.memberId), v = checkParam(op.field, op.value), kind = op.value === null ? 'unknown' : (op.basis || 'user_selected'); if (!BASIS_KINDS.includes(kind) || kind === 'claim_derived') throw new MixError('BAD_EDIT', 'a parameter set by hand is user_selected or design_assumption'); log.changed.push({ memberId: m.id, what: op.field, from: clone(m[op.field]), to: clone(v) }); setParameter(m, op.field, v, kind, op.refs || [], op.note || (v === null ? 'cleared' : kind === 'user_selected' ? 'chosen by the user' : 'design assumption')); return; }
  if (op.type === 'confirm') { const ms = op.memberId ? [member(mix, op.memberId)] : mix.members, fields = op.fields || ['weight', ...PARAMS]; let n = 0; for (const m of ms) for (const f of fields) { const b = basisOf(m, f); if (b.kind === 'design_assumption') { setParameter(m, f, m[f], 'user_selected', b.refs || [], `confirmed by the user (was a design assumption: ${b.note || ''})`); log.changed.push({ memberId: m.id, what: 'confirmed ' + f }); n++; } } if (!n) throw new MixError('NO_CHANGE', 'nothing here rests on a design assumption'); return; }
  if (op.type === 'set_placement') {
    const p = op.patch || {}, P = mix.placementRules; if (!Object.keys(p).length) throw new MixError('BAD_EDIT', 'an empty placement patch');
    for (const [k, v] of Object.entries(p)) {
      if (k === 'pattern') { if (!PATTERNS.includes(v)) throw new MixError('BAD_VALUE', `pattern is one of ${PATTERNS.join(', ')}`); }
      else if (k === 'packingRatio') { if (v !== null && (!isNum(v) || v <= 0)) throw new MixError('BAD_VALUE', 'packingRatio is a number > 0 or null'); }
      else if (k === 'bufferM') { if (v !== null && (!isNum(v) || v < 0)) throw new MixError('BAD_VALUE', 'bufferM is a number >= 0 or null'); }
      else if (k === 'seed') { if (v !== null && !Number.isInteger(v)) throw new MixError('BAD_VALUE', 'seed is a whole number or null'); }
      else if (k === 'geometryRef') { if (v !== null && typeof v !== 'string') throw new MixError('BAD_VALUE', 'geometryRef names a line or a point set, or is null'); }
      else if (k === 'layerSequence') { if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) throw new MixError('BAD_VALUE', 'layerSequence is a list of role names'); }
      else throw new MixError('BAD_EDIT', `no placement rule ${k}`);
      log.changed.push({ what: 'placement.' + k, from: clone(P[k]), to: clone(v) }); P[k] = clone(v);
    }
    P.basis = { ...(P.basis || {}), ...Object.fromEntries(Object.keys(p).map((k) => [k, op.basis || 'user_selected'])) }; return;
  }
  if (op.type === 'rename') { const n = String(op.name || '').trim().slice(0, 80); if (!n) throw new MixError('BAD_EDIT', 'a mix needs a name'); log.changed.push({ what: 'name', from: mix.name, to: n }); mix.name = n; return; }
  if (op.type === 'set_scope') { if (!op.scope || !op.scope.kind) throw new MixError('BAD_EDIT', 'a scope needs a kind'); log.changed.push({ what: 'scope', from: clone(mix.scope), to: clone(op.scope) }); mix.scope = clone(op.scope); }
}
export function applyEdit(mix, op, { store, region, expectRevision = null, at = null } = {}) {
  if (expectRevision !== null && expectRevision !== mix.revision) throw new MixError('STALE_REVISION', `this edit was made for revision ${expectRevision} of ${mix.id}; the mix is now at revision ${mix.revision}. Nothing was changed.`);
  const next = clone(mix), log = { changed: [], preserved: [], unknown: [] }, ops = op && op.type === 'batch' ? op.ops : [op];
  if (!Array.isArray(ops) || !ops.length) throw new MixError('BAD_EDIT', 'an empty edit');
  for (const o of ops) one(next, o, { store, region }, log);       // throws on the first invalid step: `mix` is untouched, `next` is dropped
  next.revision = mix.revision + 1; next.validation = null; next.relationships = [];
  next.history = [...(mix.history || []), { revision: next.revision, at, op: ops.map((o) => o.type).join(' + '), changed: log.changed }].slice(-50);
  const touched = new Set(log.changed.map((c) => c.memberId).filter(Boolean));
  return { mix: next, changed: log.changed, preserved: log.preserved, unknown: log.unknown, touchedMembers: [...touched], untouchedMembers: next.members.filter((m) => !touched.has(m.id)).map((m) => m.id) };
}
