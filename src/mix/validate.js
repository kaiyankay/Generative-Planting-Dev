// Phase 03.1 · validation of a mix: what is in order, what is not, and what is simply not known.
//
// Every check ends in one of: supported · not_supported · unknown · not_applicable (and, for checks that are areas, `mixed`,
// with the three areas given). Unknown is never rounded to pass or to fail. Four groups, kept apart on purpose:
//
//   structure   ids, references, weights, units: can the object be read at all
//   parameters  operational radius, spacing, pattern: what a placement step needs
//   region      does a regional record support growing the plant here; hardiness against the site's zone (if one is recorded);
//               listing as invasive in the source consulted. Regional, not per bed.
//   site        the member's comparable tolerances against the real fragments of the scope, as areas (niche.js)
//
// READINESS speaks about parameters only (the contract's meaning): draft = something a placement step needs is missing;
// conditional = all present, but some rest on a design assumption nobody confirmed; parameter_ready = all present and each is
// claim-derived or chosen by the user; stale = computed for a design or knowledge state that has since changed.
// Site fit is reported beside it and never folded into it: parameter_ready does not mean the mix suits the bed.
import { plantFacts, regionalEvidence } from './facts.js';
import { coverageOf, combine, NICHE_FIELDS, FIELD_LABEL, REQUIRED_FIELDS } from './niche.js';
import { basisOf } from './member.js';
import { isNum, areaState, uniq, r4 } from './util.js';

export const READINESS = ['draft', 'conditional', 'parameter_ready', 'stale'];
export const CHECK_STATES = ['supported', 'not_supported', 'unknown', 'not_applicable', 'mixed'];
export const PATTERNS = ['area_fill', 'points', 'row', 'custom', 'unknown'];
export const SPACING_KINDS = ['center_to_center_m', 'edge_gap_m'];

export function validateMix(mix, ctx, store, { cache = null } = {}) {
  const checks = [], blockers = [], warnings = [], C = (kind, group, state, extra = {}) => { checks.push({ kind, group, state, refs: [], ...extra }); return state; };
  const region = ctx.region, ids = new Set();
  // ---- structure -------------------------------------------------------------------------------------------------------
  if (!mix.name || !String(mix.name).trim()) blockers.push('the mix has no name');
  if (mix.weightBasis !== 'relative_count') blockers.push('weightBasis must be relative_count');
  if (!Array.isArray(mix.members) || !mix.members.length) blockers.push('the mix has no member');
  const positive = (mix.members || []).filter((m) => isNum(m.weight) && m.weight > 0);
  C('weights', 'structure', (mix.members || []).every((m) => isNum(m.weight) && m.weight >= 0) && positive.length ? 'supported' : 'not_supported', { note: positive.length ? `relative counts; ${positive.length} member(s) with a positive weight` : 'every weight must be a finite number >= 0 and at least one must be positive' });
  if (!positive.length || (mix.members || []).some((m) => !isNum(m.weight) || m.weight < 0)) blockers.push('weights: finite, not negative, at least one positive');
  const P = mix.placementRules || {}, pattern = P.pattern;
  if (!PATTERNS.includes(pattern)) blockers.push(`unknown placement pattern "${pattern}"`);
  else if (pattern === 'custom' || pattern === 'unknown') { C('pattern', 'parameters', 'not_supported', { note: `pattern "${pattern}" has no reader: the mix stays a draft` }); blockers.push(`placement pattern "${pattern}" is not supported by the placement adapter`); }
  else if ((pattern === 'row' || pattern === 'points') && !P.geometryRef) { C('pattern', 'parameters', 'unknown', { note: pattern === 'row' ? 'a row needs a centre line; none is referenced' : 'a point pattern needs its points; none is referenced' }); blockers.push(pattern === 'row' ? 'a row has no centre line yet (placementRules.geometryRef)' : 'a point pattern has no points yet (placementRules.geometryRef)'); }
  else C('pattern', 'parameters', 'supported', { note: pattern });
  for (const k of ['packingRatio', 'bufferM']) if (P[k] !== null && P[k] !== undefined && (!isNum(P[k]) || P[k] < 0 || (k === 'packingRatio' && P[k] === 0))) blockers.push(`${k} must be a positive number or null`);
  const cov = [], assumed = [];
  for (const m of mix.members || []) {
    const ref = { memberId: m.id }; if (ids.has(m.id)) blockers.push(`member id ${m.id} twice`); ids.add(m.id);
    const plant = store.plant(m.plantId);
    if (!plant) { C('plant_resolved', 'structure', 'not_supported', { ...ref, note: `no plant ${m.plantId} in the knowledge base` }); blockers.push(`${m.id}: plant ${m.plantId} is not in the knowledge base`); continue; }
    C('plant_resolved', 'structure', plant.status === 'established' ? 'supported' : 'unknown', { ...ref, note: plant.status === 'established' ? plant.name : `${plant.name}: ${plant.status} entity; identity not reviewed` });
    if (!m.role || !String(m.role).trim()) blockers.push(`${m.id}: no role`);
    const gone = (m.claimRefs || []).filter((id) => !store.claim(id)), inactive = (m.claimRefs || []).filter((id) => store.claim(id) && !store.isActive(store.claim(id)));
    const moved = Object.entries((mix.claimPins || {})).filter(([id, rev]) => (m.claimRefs || []).includes(id) && store.claim(id) && store.claimRev(id) !== rev).map(([id]) => id);
    C('claim_refs', 'structure', gone.length ? 'not_supported' : inactive.length || moved.length ? 'unknown' : 'supported', { ...ref, refs: [...gone, ...inactive, ...moved], note: gone.length ? 'references a claim that does not exist' : inactive.length ? 'references a claim that is retired or excluded now' : moved.length ? 'a pinned claim has changed since the mix was saved' : `${(m.claimRefs || []).length} claim(s) resolve` });
    if (gone.length) blockers.push(`${m.id}: claim reference(s) do not resolve: ${gone.join(', ')}`);
    // ---- parameters ----------------------------------------------------------------------------------------------------
    const weighted = isNum(m.weight) && m.weight > 0;
    for (const f of ['radiusM', 'heightM']) { const ok = isNum(m[f]) && m[f] > 0, b = basisOf(m, f); C(f === 'radiusM' ? 'radius' : 'height', 'parameters', ok ? 'supported' : 'unknown', { ...ref, refs: b.refs || [], note: ok ? `${m[f]} m · ${b.kind}` : `${f} unknown (${b.note || b.kind})` }); if (!ok && f === 'radiusM' && weighted) blockers.push(`${m.id} (${plant.name}): operational radius unknown`); if (!ok && f === 'heightM') warnings.push(`${m.id} (${plant.name}): operational height unknown; layering cannot use it`); if (ok && b.kind === 'design_assumption') assumed.push(`${m.id}.${f}`); }
    const s = m.spacing, sOk = s && SPACING_KINDS.includes(s.kind) && isNum(s.valueM) && s.valueM >= 0, sb = basisOf(m, 'spacing');
    const overlap = sOk && s.kind === 'center_to_center_m' && isNum(m.radiusM) && s.valueM < 2 * m.radiusM;
    C('spacing', 'parameters', sOk ? 'supported' : 'unknown', { ...ref, note: sOk ? `${s.kind} ${s.valueM} m · ${sb.kind}${overlap ? ' · closer than two radii: plants of this member overlap by design' : ''}` : 'not selected' });
    if (!sOk && weighted) blockers.push(`${m.id} (${plant.name}): spacing not selected`); if (sOk && sb.kind === 'design_assumption') assumed.push(`${m.id}.spacing`); if (overlap) warnings.push(`${m.id} (${plant.name}): centre spacing ${s.valueM} m is less than two radii (${r4(2 * m.radiusM)} m)`);
    if (m.clusterRadiusM !== null && m.clusterRadiusM !== undefined && (!isNum(m.clusterRadiusM) || m.clusterRadiusM < 0)) blockers.push(`${m.id}: clusterRadiusM must be a number >= 0 or null`);
    if (basisOf(m, 'weight').kind === 'design_assumption') assumed.push(`${m.id}.weight`);
    // ---- region --------------------------------------------------------------------------------------------------------
    const F = plantFacts(store, m.plantId, region), ev = regionalEvidence(F);
    C('region_evidence', 'region', ev.supports ? 'supported' : 'unknown', { ...ref, refs: ev.refs, note: `${ev.level}: ${ev.note}` });
    if (!region.hardiness) C('region_hardiness', 'region', 'unknown', { ...ref, refs: F.used.usda ? F.used.usda.claimIds : [], note: F.usda ? `plant: USDA ${F.usda.min ?? '?'}–${F.usda.max ?? '?'}; no zone is recorded for the site, so nothing is compared` : 'no comparable hardiness claim, and no zone recorded for the site' });
    else if (!F.usda || region.hardiness.scale !== 'USDA') C('region_hardiness', 'region', 'unknown', { ...ref, note: 'the plant\'s hardiness is not recorded on the scale of the site\'s zone; scales are not converted' });
    else { const z = region.hardiness.zone, ok = (F.usda.min === null || z >= F.usda.min) && (F.usda.max === null || z <= F.usda.max); C('region_hardiness', 'region', ok ? 'supported' : 'not_supported', { ...ref, refs: [...F.used.usda.claimIds], note: `plant USDA ${F.usda.min ?? '?'}–${F.usda.max ?? '?'} against site zone ${z} (${region.hardiness.sourceId})` }); }
    C('no_listed_restriction', 'region', !F.invasive ? 'unknown' : F.invasive === 'not_listed' ? 'supported' : 'not_supported', { ...ref, refs: F.used.invasive ? F.used.invasive.claimIds : [], note: !F.invasive ? 'no list was consulted for this plant; that is not a clearance' : F.invasive === 'not_listed' ? 'not listed in the source consulted on its date; not a legal clearance, and whether that list applies to the campus is not established' : `listed as ${F.invasive} in the source consulted` });
    // ---- site ----------------------------------------------------------------------------------------------------------
    if (ctx.ok) {
      const c = coverageOf(m, ctx, cache); cov.push({ id: m.id, role: m.roleId || m.role, per: c.per });
      for (const k of NICHE_FIELDS) { const f = c.fields[k]; C('site_' + k, 'site', f.state, { ...ref, refs: ((m.nicheRules || []).find((r) => r.check === k) || { claimRefs: [] }).claimRefs, areaM2: f.area, note: !f.applies ? `${FIELD_LABEL[k]}: the plant states no such need; not compared` : f.plantStates ? `${FIELD_LABEL[k]} against the fragments of the scope` : `${FIELD_LABEL[k]}: the plant states nothing comparable (required check: unknown)`, required: REQUIRED_FIELDS.includes(k), unknownBecause: f.unknownBecause }); }
      C('site_combined', 'site', c.state, { ...ref, areaM2: c.combined, note: 'all comparable checks together: not supported if any known check fails, unknown if any required or applicable check is unknown' });
    }
  }
  let fit = null;
  if (ctx.ok && cov.length) {
    fit = combine(ctx, cov);
    C('mix_any_member', 'site', areaState(fit.anyMember), { areaM2: fit.anyMember, note: fit.labels.anyMember + ' — one suited plant does not make the mix suited' });
    C('mix_all_members', 'site', areaState(fit.allMembers), { areaM2: fit.allMembers, note: fit.labels.allMembers });
    C('mix_every_role', 'site', areaState(fit.everyRole), { areaM2: fit.everyRole, note: fit.labels.everyRole });
  } else if (!ctx.ok) C('scope', 'site', 'unknown', { note: ctx.message || 'the scope of this mix cannot be read in the current design' });
  if (!ctx.ok && ctx.reason !== 'NO_BEDS') warnings.push('scope: ' + ctx.message);
  const readiness = blockers.length ? 'draft' : assumed.length ? 'conditional' : 'parameter_ready';
  return { readiness, checks, blockers: uniq(blockers), warnings: uniq(warnings), assumed,
    fit: fit ? { ...fit, established: fit.allMembers.supported >= ctx.areaM2 - 1e-6, note: 'site fit is reported beside readiness and is not part of it; quantities, layers and long-term behaviour are not assessed' } : null,
    contextKey: ctx.key || null, scopeOk: !!ctx.ok, fingerprint: ctx.fingerprint ? JSON.parse(JSON.stringify(ctx.fingerprint)) : null, scenario: ctx.scenario || null, hypothetical: ctx.hypothetical || [], knowledgeRevision: store.revision,
    meaning: { draft: 'a placement step is missing something', conditional: 'parameters complete; some rest on unconfirmed design assumptions', parameter_ready: 'adapter inputs present; says nothing about site fit, placement feasibility or ecology', stale: 'computed for an earlier state of the design or the knowledge' }[readiness] };
}
// The claims a mix leans on, with the content mark of each at this moment (the contract's pinned revisions).
export function pinClaims(mix, store) { const pins = {}; for (const m of mix.members) for (const id of m.claimRefs || []) { const rev = store.claimRev(id); if (rev) pins[id] = rev; } return pins; }
