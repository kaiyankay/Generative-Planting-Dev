// Phase 03.1 · one member of a mix: a plant in a role, with the design parameters a placement step needs.
//
// A member separates three things that are easy to blur:
//   plant facts        what sources say about the species (claims; never edited here)
//   design parameters  one operational radius, one operational height, a spacing, a relative weight: CHOSEN for this mix.
//                      Each records where it came from (parameterBasis): claim_derived | user_selected | design_assumption | unknown
//   niche rules        the comparable tolerances read from the claims (niche.js), with their claim ids
//
// Rules for the claim-derived parameters (a selection rule, stated; not a botanical statement):
//   heightM  the midpoint of the height range of the most local claims (facts.js); the range stays in the note
//   radiusM  half the midpoint of the spread range of the most local claims
// A value no claim gives is null with basis "unknown". Nothing is filled from a default: no spacing, cluster radius or packing
// ratio is invented, and no figure from any other software is used as if it were a plant fact.
import { plantFacts, regionalEvidence } from './facts.js';
import { nicheRules } from './niche.js';
import { r3, uniq, isNum } from './util.js';

export const BASIS_KINDS = ['claim_derived', 'user_selected', 'design_assumption', 'unknown'];
const mid = (r) => r3((r.min + r.max) / 2);

export function operational(F) {
  const out = { heightM: null, radiusM: null, basis: [] };
  if (F.heightM) { out.heightM = mid(F.heightM); out.basis.push({ field: 'heightM', kind: 'claim_derived', refs: F.used.heightM.claimIds.slice(), note: `midpoint of ${F.heightM.min}–${F.heightM.max} m (${F.used.heightM.tier} claims${F.used.heightM.cultivarOnly ? '; cultivar records only' : ''}); an operational height for this mix, not a plant fact` }); }
  else out.basis.push({ field: 'heightM', kind: 'unknown', refs: [], note: 'no height claim' });
  if (F.spreadM) { out.radiusM = r3(mid(F.spreadM) / 2); out.basis.push({ field: 'radiusM', kind: 'claim_derived', refs: F.used.spreadM.claimIds.slice(), note: `half the midpoint of the spread ${F.spreadM.min}–${F.spreadM.max} m (${F.used.spreadM.tier} claims${F.used.spreadM.cultivarOnly ? '; cultivar records only' : ''}); an operational radius for this mix, not a plant fact` }); }
  else out.basis.push({ field: 'radiusM', kind: 'unknown', refs: [], note: 'no spread claim' });
  return out;
}
// Build (or rebuild) the plant-derived part of a member. Role, weight, spacing and other choices of the user come in through `keep`.
export function buildMember(store, region, plantId, { id, role = null, roleId = null, weight = 1, keep = {} } = {}) {
  const F = plantFacts(store, plantId, region); if (!F) return null;
  const op = operational(F), rules = nicheRules(F), basis = op.basis.slice();
  const m = { id, plantId, plantName: F.plant.name, role, roleId, weight, radiusM: op.radiusM, heightM: op.heightM, spacing: null, clusterRadiusM: null,
    claimRefs: uniq([...rules.flatMap((r) => r.claimRefs), ...basis.flatMap((b) => b.refs), ...regionalEvidence(F).refs.slice(0, 6)]),
    parameterBasis: basis, nicheRules: rules.map((r) => ({ field: r.field, operator: r.operator, value: r.value, unit: r.unit, claimRefs: r.claimRefs, check: r.check, assumption: r.assumption, tier: r.tier })) };
  basis.push({ field: 'spacing', kind: 'unknown', refs: [], note: 'not selected' }, { field: 'clusterRadiusM', kind: 'unknown', refs: [], note: 'not selected' });
  // choices carried over from an earlier state of this member (a replacement keeps the role and the weight; a user's radius stays the user's)
  for (const k of ['radiusM', 'heightM', 'spacing', 'clusterRadiusM']) if (keep[k] && keep[k].kind && keep[k].kind !== 'claim_derived' && keep[k].kind !== 'unknown') setParameter(m, k, keep[k].value, keep[k].kind, keep[k].refs || [], keep[k].note || null);
  return m;
}
export function setParameter(m, field, value, kind, refs = [], note = null) {
  m[field] = value; const i = m.parameterBasis.findIndex((b) => b.field === field), b = { field, kind, refs: refs.slice(), ...(note ? { note } : {}) };
  if (i >= 0) m.parameterBasis[i] = b; else m.parameterBasis.push(b); return m;
}
export const basisOf = (m, field) => m.parameterBasis.find((b) => b.field === field) || { field, kind: 'unknown', refs: [] };
export const footprintM2 = (m) => (isNum(m.radiusM) && m.radiusM > 0 ? Math.PI * m.radiusM * m.radiusM : null);
