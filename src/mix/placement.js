// Phase 03.1 · the reader a placement step (Phase 04) will use: from a saved mix to placement-ready input, or to a list of
// what is missing. A minimal consumer that proves the contract can be read without a model and without guessing.
//
// R1: the reader answers with one of three states (concept · provisional · validated_input) and names the SPATIAL INPUT a
// pattern needs: an area fill reads the bed × cell fragments of the scope; a row reads a line and a point pattern reads
// points, and neither exists before Phase 04. For those two the area figures that travel along describe the beds, never the
// row. It still reads palette files of contract 0.1.
//
// It places NOTHING. No plant position, no count, no cover figure comes out of here: those need real geometry, real
// constraints and a placement algorithm (Phase 04). What comes out is the palette object in the terms a placement step works
// with, in metres, with every choice traceable to a claim, a user choice or a stated design assumption.
//
// Reference for the vocabulary: the public documentation of Land Kit's planting components (a plant has a radius, a height,
// a self spacing measured between boundaries, a cluster radius and a relative weight in a recipe; an area fill takes a
// packing ratio; a row takes a curve; a point pattern ignores self spacing). This reader is an independent web adapter: it
// uses no code of that product, makes no claim about how it works inside, and takes no default value from it.
//
// Spacing, as defined by THIS contract (v0.1):
//   center_to_center_m   distance between the centres of two plants of the same member
//   edge_gap_m           distance between their boundaries (operational radius circles)
//   same member          centre distance = 2 r + edge gap                edge gap = centre distance - 2 r
//   two different members   centre distance = rA + rB + max(edge gap of A, edge gap of B)        (a design decision of v0.1)
//   A negative edge gap means the member's own plants overlap by design: allowed, and reported.
import { MixError, isNum, r4, sum } from './util.js';
import { hasShare, spatialInputOf, SPATIAL_INPUT_NOTE, arrangementNeeds, memberOrderOf, ARRANGEMENT_LABEL } from './shape.js';
import { UNCONFIRMED_KINDS } from './member.js';

export const radiusFromSpread = (spreadM) => { if (!isNum(spreadM) || spreadM <= 0) throw new MixError('BAD_VALUE', 'a spread is a number of metres > 0'); return r4(spreadM / 2); };
export function edgeGapOf(m) {
  if (!m.spacing) return null; if (!isNum(m.radiusM)) return m.spacing.kind === 'edge_gap_m' ? m.spacing.valueM : null;
  return m.spacing.kind === 'edge_gap_m' ? m.spacing.valueM : r4(m.spacing.valueM - 2 * m.radiusM);
}
export function centerDistance(a, b = a) {
  if (!isNum(a.radiusM) || !isNum(b.radiusM)) throw new MixError('NOT_READY', 'centre distance needs the operational radius of both members');
  const ga = edgeGapOf(a), gb = edgeGapOf(b); if (ga === null || gb === null) throw new MixError('NOT_READY', 'centre distance needs the spacing of both members');
  return a === b || a.id === b.id ? r4(2 * a.radiusM + ga) : r4(a.radiusM + b.radiusM + Math.max(ga, gb));
}
// relative counts -> target shares of the count that add up to 1. Zero weights stay zero; nothing is invented for a missing one.
export function normalizeWeights(members) {
  for (const m of members) if (!isNum(m.weight) || m.weight < 0) throw new MixError('BAD_WEIGHT', m.weight === null ? `member ${m.id}: its count cannot be derived yet (a ground share without a radius)` : `member ${m.id}: a weight is a finite number >= 0`);
  const t = sum(members, (m) => m.weight); if (!(t > 0)) throw new MixError('BAD_WEIGHT', 'at least one weight must be positive');
  return members.map((m) => ({ memberId: m.id, weight: m.weight, share: m.weight / t }));
}

// readPlacementInput(paletteDoc, mixId, { spatialOutput, geometry }) -> { ready, blockers, warnings, input, rules, geometry }
// `ready` repeats the contract's rule for parameters; site fit travels along as information and blocks nothing here.
//
// R2 (contract 0.3.0), backward compatible: a row needs a centreline and a point pattern needs points, and neither belongs to
// the reusable mix. The placement step passes the geometry of ONE application of the mix:
//     geometry: { kind: 'line' | 'points' | 'area', ref: '<assignment id>' }
// With a matching kind the reader no longer blocks on the missing reference; the palette itself is not changed, and
// placementRules.geometryRef stays null. Without the option the reader answers exactly as it did in 0.2. The answer names
// its two halves: `rules` (what the mix itself still lacks) and `geometry` (what the application supplies).
export function readPlacementInput(palette, mixId, { spatialOutput = null, geometry = null } = {}) {
  const mix = (palette.mixes || []).find((m) => m.id === mixId); if (!mix) throw new MixError('NO_MIX', `no mix ${mixId} in this palette`);
  const blockers = [], warnings = [], P = mix.placementRules, active = mix.members.filter(hasShare), spatialInput = P.spatialInput || spatialInputOf(P.pattern);
  if (mix.validation && mix.validation.readiness === 'stale') blockers.push('the mix is stale: the design or the knowledge changed after it was validated; re-check it first');
  if (mix.weightBasis !== 'relative_count') blockers.push('unknown weight basis ' + mix.weightBasis);
  if (!active.length) blockers.push('no member with a positive weight');
  if (P.pattern === 'custom' || P.pattern === 'unknown' || !['area_fill', 'row', 'points'].includes(P.pattern)) blockers.push(`pattern "${P.pattern}" has no reader`);
  const geomBlockers = [], supplied = !!(geometry && geometry.kind === spatialInput && geometry.ref);
  if (geometry && !supplied) geomBlockers.push(`the geometry supplied is ${geometry.kind ? 'a ' + geometry.kind : 'unnamed'}; this arrangement needs ${spatialInput === 'line' ? 'a line' : spatialInput === 'points' ? 'points' : 'an ' + spatialInput}`);
  if ((P.pattern === 'row' || P.pattern === 'points') && !P.geometryRef && !supplied) geomBlockers.push(P.pattern === 'row' ? 'a row without a centre line cannot be placed' : 'a point pattern without points cannot be placed');
  blockers.push(...geomBlockers);
  const need = arrangementNeeds(mix), order = memberOrderOf(mix); if (need.supported) for (const b of need.ruleBlockers) blockers.push(b);
  for (const m of active) {
    if (m.weight === null) blockers.push(`${m.id} (${m.plantName || m.plantId}): a ground share was chosen; its count cannot be derived without a radius`);
    if (!isNum(m.radiusM) || m.radiusM <= 0) blockers.push(`${m.id} (${m.plantName || m.plantId}): no operational radius${m.sizeOptions && m.sizeOptions.radiusM ? ' (the sources are apart: choose one of the recorded values)' : ''}`);
    if (P.pattern !== 'points' && !m.spacing) blockers.push(`${m.id} (${m.plantName || m.plantId}): no spacing selected`);
    if (!isNum(m.heightM)) warnings.push(`${m.id} (${m.plantName || m.plantId}): no operational height`);
    if (m.spacing && isNum(m.radiusM) && edgeGapOf(m) < 0) warnings.push(`${m.id}: plants of this member overlap by ${r4(-edgeGapOf(m))} m by design`);
    if (P.pattern === 'points' && m.spacing) warnings.push(`${m.id}: self spacing has no effect on a point pattern`);
  }
  if (order && order.dropped && order.dropped.length) warnings.push(`the order names member(s) that are no longer in the mix: ${order.dropped.join(', ')}`);
  // the scope must still exist in the design the placement step is looking at
  let targets = null;
  if (spatialOutput) { const s = mix.scope, bed = (id) => spatialOutput.beds.find((b) => b.bedId === id), zs = spatialOutput.zones;
    const list = s.kind === 'allBeds' ? spatialOutput.beds.map((b) => ({ kind: 'bed', bedId: b.bedId, areaM2: b.areaM2 })) : s.kind === 'selectedBeds' ? s.bedIds.map((id) => (bed(id) ? { kind: 'bed', bedId: id, areaM2: bed(id).areaM2 } : { kind: 'bed', bedId: id, missing: true })) : s.kind === 'bed' ? [bed(s.bedId) ? { kind: 'bed', bedId: s.bedId, areaM2: bed(s.bedId).areaM2 } : { kind: 'bed', bedId: s.bedId, missing: true }]
      : s.kind === 'zone' ? [zs.find((z) => z.zoneId === s.zoneId) ? { kind: 'zone', zoneId: s.zoneId, areaM2: zs.find((z) => z.zoneId === s.zoneId).areaM2 } : { kind: 'zone', zoneId: s.zoneId, missing: true }] : zs.filter((z) => z.classKey === s.classKey && (!s.bedIds || s.bedIds.includes(z.bedId))).map((z) => ({ kind: 'zone', zoneId: z.zoneId, areaM2: z.areaM2 }));
    for (const t of list.filter((x) => x.missing)) blockers.push(`the scope names ${t.bedId || t.zoneId}, which is not in the current design; it is not re-aimed at anything else`);
    if (!list.length) blockers.push('the scope of this mix is empty in the current design'); targets = list; }
  // what is present but not confirmed: provisional values, a model's proposals, the prototype's placeholders
  const provisional = [...mix.members.flatMap((m) => [...(m.parameterBasis || []).filter((b) => b.field !== 'weight' && UNCONFIRMED_KINDS.includes(b.kind) && m[b.field] !== null && m[b.field] !== undefined).map((b) => `${m.id}.${b.field} (${b.kind})`), ...(m.proportion ? (m.proportion.confirmed ? [] : [`${m.id}.proportion (${m.proportion.basis}, by the ${m.proportion.by})`]) : (m.parameterBasis || []).filter((b) => b.field === 'weight' && UNCONFIRMED_KINDS.includes(b.kind)).map((b) => `${m.id}.weight (${b.kind})`))]), ...Object.entries(P.basis || {}).filter(([k, kind]) => UNCONFIRMED_KINDS.includes(kind) && P[k] !== null && P[k] !== undefined).map(([k, kind]) => `placement.${k} (${kind})`)];
  const ready = !blockers.length, state = blockers.length ? 'concept' : provisional.length ? 'provisional' : 'validated_input';
  const ruleBlockers = blockers.filter((b) => !geomBlockers.includes(b)), rules = { state: ruleBlockers.length ? 'concept' : provisional.length ? 'provisional' : 'validated_input', blockers: ruleBlockers, note: 'what the mix itself says: arrangement, sizes, spacing, order. Complete rules can be saved before any geometry exists.' };
  const geom = { required: spatialInput, supplied: supplied ? { kind: geometry.kind, ref: geometry.ref, source: 'assignment' } : P.geometryRef ? { kind: spatialInput, ref: P.geometryRef, source: 'mix (contract 0.2)' } : null, blockers: geomBlockers, needs: need.atAssignment, note: 'geometry belongs to one application of the mix; the reusable mix is not changed by it' };
  let shares = null; try { shares = normalizeWeights(mix.members); } catch { /* reported above */ }
  const share = (id) => (shares ? shares.find((s) => s.memberId === id).share : null);
  const input = { mixId: mix.id, revision: mix.revision, name: mix.name, method: mix.method, state, pattern: P.pattern, spatialInput, spatialInputNote: SPATIAL_INPUT_NOTE[spatialInput], provisional,
    arrangement: { pattern: P.pattern, label: ARRANGEMENT_LABEL[P.pattern] || null, memberOrder: order ? { kind: order.kind, ...(order.memberIds ? { memberIds: order.memberIds } : {}), basis: (P.basis || {}).memberOrder || null } : null, pointPattern: P.pattern === 'points' && P.pointPattern ? { layout: P.pointPattern.layout, spacingM: P.pointPattern.spacingM, basis: (P.basis || {}).pointPattern || null } : null, notes: need.notes || [] }, geometry: geom,
    roles: mix.roles || null, suitability: mix.validation && mix.validation.suitability ? { state: mix.validation.suitability.state, personalDraft: !!mix.validation.suitability.personalDraft } : null, geometryRef: P.geometryRef ?? null, packingRatio: P.packingRatio ?? null, bufferM: P.bufferM ?? null, seed: P.seed ?? null, layerSequence: (P.layerSequence || []).slice(),
    unset: ['packingRatio', 'bufferM', 'seed'].filter((k) => P[k] === null || P[k] === undefined), unsetNote: 'unset rules are for the placement step to choose and to record; no default is supplied here',
    plants: mix.members.map((m) => ({ memberId: m.id, plantId: m.plantId, name: m.plantName || m.plantId, role: m.role, roleId: m.roleId || null, proportion: m.proportion ? { of: m.proportion.intent, share: m.proportion.value, confirmed: !!m.proportion.confirmed } : null, targetCountShare: share(m.id) === null ? null : r4(share(m.id)), radiusM: m.radiusM, heightM: m.heightM, selfEdgeGapM: edgeGapOf(m), selfCenterDistanceM: isNum(m.radiusM) && m.spacing ? centerDistance(m) : null, clusterRadiusM: m.clusterRadiusM ?? null,
      niche: (m.nicheRules || []).map((r) => ({ field: r.field, check: r.check || null, operator: r.operator, value: r.value, disputed: r.disputed || [], ...(r.undetermined ? { undetermined: r.undetermined } : {}), ...(r.conditions ? { conditions: r.conditions } : {}), unit: r.unit ?? null, claimRefs: r.claimRefs })), basis: Object.fromEntries((m.parameterBasis || []).map((b) => [b.field, b.kind])), claimRefs: m.claimRefs })),
    scope: mix.scope, targets, weightBasis: 'relative_count: target shares of the number of plants; real counts and cover result from placement',
    spacingRule: 'same member: centre = 2 r + edge gap; different members: centre = rA + rB + max(edge gaps)', fit: mix.validation && mix.validation.fit ? { kind: mix.validation.fit.kind || (spatialInput === 'area' ? 'area' : 'context_only'), allMembers: mix.validation.fit.allMembers, anyMember: mix.validation.fit.anyMember, everyRole: mix.validation.fit.everyRole, established: spatialInput === 'area' ? mix.validation.fit.established : null, note: spatialInput === 'area' ? null : 'these areas describe the beds of the scope; they are not a fit of the ' + (spatialInput === 'line' ? 'row' : 'points') } : null,
    notProvided: ['plant positions', 'numbers of plants', 'cover or density achieved', 'bed assignment', 'ecological performance'] };
  return { ready, validated: state === 'validated_input', state, rules, geometry: geom, stateLabel: { concept: 'Concept mix available', provisional: 'Provisional placement parameters', validated_input: 'Validated placement input' }[state], blockers, provisional, warnings, input: ready ? input : null, draftInput: ready ? null : input, readiness: mix.validation ? mix.validation.readiness : null, contractVersion: palette.schemaVersion || null,
    note: state === 'validated_input' ? 'parameters complete and confirmed for a placement step; nothing has been placed' : state === 'provisional' ? 'parameters complete, some provisional: a placement step can run a trial with them; confirm them to make the input validated. Nothing has been placed.' : 'a concept mix: see blockers. The partial input is given for inspection only.' };
}
