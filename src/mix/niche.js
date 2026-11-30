// Phase 03.1 · where a plant's stated tolerance can be compared with a site value, and what that comparison gives.
//
// Only four comparisons are made, each with its assumption written out. Everything else a plant or a site says is shown, and
// not compared. A comparison has exactly three outcomes per fragment, and the areas always add up to the scope:
//
//   supported      the site value is known, the plant's tolerance is known, and the value lies inside it
//   not_supported  both are known and the value lies outside
//   unknown        the site value is missing, or the plant states nothing comparable (never turned into pass or fail)
//
//   field      site value (Phase 02)                          plant claim              assumption
//   LIGHT      sunHours: potential direct sun on the         exposure                 A-L1  full sun >= 6 h, part shade 3 to < 6 h,
//              modelled day (clear sky, +/- 0.3 h)                                          shade < 3 h; the Phase 02 limits (3 h, 6 h)
//   MOISTURE   soilMoisture: dry / moist / wet,              water_drainage           A-M1  dry->dry, average->moist, moist->moist,
//              stated by the user per area                   (+ resistances)                wet->wet, wide range->all; drought
//                                                                                           tolerance adds dry; wet-soil tolerance adds wet
//   DRAINAGE   drainage: poor ... rapid, stated              soil_type "well drained"  A-D1  needs moderate, well or rapid; a stated
//                                                            (+ resistances)                tolerance of wet or clay soil lifts the need
//   PH         soilPH, stated                                soil_type acidic/alkaline A-P1  acidic: pH < 7.0; alkaline: pH > 7.0
//
// LIGHT and MOISTURE are REQUIRED for every plant: a plant with no light claim is unknown everywhere, not fine everywhere.
// DRAINAGE and PH are checked only for a plant that states such a need; a plant that states none is "not_applicable" there
// and its knowledge gap is listed. Combined, per fragment: not_supported if any known check fails; else unknown if any required
// or applicable check is unknown; else supported. Slope, canopy, root zones, irrigation and hardiness are not compared here
// (hardiness is a REGIONAL check, see validate.js). None of this is a prediction of how a plant will perform.
import { emptyArea, roundArea, areaState, r4, uniq, mark } from './util.js';

export const ASSUMPTIONS = {
  'A-L1': { field: 'light', text: 'Exposure words are read against potential direct sun on the modelled day: full sun >= 6 h, part shade 3 to < 6 h, shade < 3 h. A horticultural convention and the limits Phase 02 already uses; the sun model is clear-sky geometry with about +/- 0.3 h granularity and one representative day.' },
  'A-M1': { field: 'moisture', text: 'Water-need words are read against the three stated soil-moisture classes: dry->dry, average->moist, moist->moist, wet->wet, wide range->all three. A stated drought tolerance adds dry; a stated tolerance of wet soil or winter wet adds wet. Soil moisture exists only where the user stated it.' },
  'A-D1': { field: 'drainage', text: 'A plant described as needing well-drained soil is compared with stated drainage: moderate, well and rapid pass; imperfect and poor fail, unless the plant is also described as tolerating wet or clay soil.' },
  'A-P1': { field: 'ph', text: 'A plant described for acidic soil is compared with stated pH < 7.0, one described for alkaline soil with pH > 7.0. Plants without such a description are not compared.' },
};
export const NICHE_FIELDS = ['light', 'moisture', 'drainage', 'ph'];
export const REQUIRED_FIELDS = ['light', 'moisture'];
export const FIELD_LABEL = { light: 'Light', moisture: 'Soil moisture', drainage: 'Drainage', ph: 'Soil pH' };
const LIGHT_RANGE = { full_sun: [6, null], part_shade: [3, 6], shade: [0, 3] };
const WATER_SITE = { dry: ['dry'], average: ['moist'], moist: ['moist'], wet: ['wet'], wide_range: ['dry', 'moist', 'wet'] };

function mergeRanges(list) {
  const s = list.map((r) => [r[0], r[1] === null ? Infinity : r[1]]).sort((a, b) => a[0] - b[0]), out = [];
  for (const r of s) { const last = out[out.length - 1]; if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]); else out.push(r.slice()); }
  return out.map((r) => ({ min: r[0], max: r[1] === Infinity ? null : r[1] }));
}
// The comparable rules of one plant, each with the claims it was read from. A missing rule means: nothing comparable is stated.
export function nicheRules(F) {
  const rules = [];
  if (F.light && F.light.length) rules.push({ field: 'sunHours', check: 'light', operator: 'range', value: mergeRanges(F.light.map((k) => LIGHT_RANGE[k])), unit: 'h/day of potential direct sun on the modelled day', claimRefs: F.used.light.claimIds.slice(), tier: F.used.light.tier, assumption: 'A-L1', from: F.light.slice() });
  if (F.water && F.water.length) {
    const tol = F.tolerates || [], set = new Set(F.water.flatMap((w) => WATER_SITE[w] || [])), refs = F.used.water.claimIds.slice();
    if (tol.includes('drought')) { set.add('dry'); refs.push(...F.used.tolerates.claimIds); } if (tol.includes('wet_soil') || tol.includes('winter_wet')) { set.add('wet'); refs.push(...F.used.tolerates.claimIds); }
    rules.push({ field: 'soilMoisture', check: 'moisture', operator: 'in', value: ['dry', 'moist', 'wet'].filter((k) => set.has(k)), unit: null, claimRefs: uniq(refs), tier: F.used.water.tier, assumption: 'A-M1', from: F.water.slice() });
  }
  if (F.soil && F.soil.includes('well_drained')) { const tol = F.tolerates || [], lifted = tol.includes('wet_soil') || tol.includes('clay_soil') || tol.includes('winter_wet'); rules.push({ field: 'drainage', check: 'drainage', operator: 'in', value: lifted ? ['poor', 'imperfect', 'moderate', 'well', 'rapid'] : ['moderate', 'well', 'rapid'], unit: null, claimRefs: uniq([...F.used.soil.claimIds, ...(lifted ? F.used.tolerates.claimIds : [])]), tier: F.used.soil.tier, assumption: 'A-D1', from: ['well_drained', ...(lifted ? ['tolerates wet or clay soil'] : [])] }); }
  if (F.soil && (F.soil.includes('acidic') || F.soil.includes('alkaline'))) { const both = F.soil.includes('acidic') && F.soil.includes('alkaline'); rules.push({ field: 'soilPH', check: 'ph', operator: 'range', value: both ? [{ min: 0, max: 14 }] : F.soil.includes('acidic') ? [{ min: 0, max: 7 }] : [{ min: 7, max: 14 }], openAt: both ? null : 7, unit: 'pH', claimRefs: F.used.soil.claimIds.slice(), tier: F.used.soil.tier, assumption: 'A-P1', from: F.soil.filter((x) => x === 'acidic' || x === 'alkaline') }); }
  return rules;
}
const isNull = (v) => v === null || v === undefined || v === '';
// one rule against one site value -> supported | not_supported | unknown
export function testRule(rule, v) {
  if (isNull(v)) return 'unknown';
  if (rule.operator === 'in') return rule.value.includes(v) ? 'supported' : 'not_supported';
  if (rule.operator === 'range') { for (const r of rule.value) { const lo = v >= r.min, hi = r.max === null ? true : rule.check === 'ph' ? (rule.openAt === 7 && r.max === 7 ? v < 7 : rule.openAt === 7 && r.min === 7 ? v > 7 : v <= r.max) : v < r.max; if ((rule.check === 'ph' && rule.openAt === 7 && r.min === 7 ? v > 7 : lo) && hi) return 'supported'; } return 'not_supported'; }
  return 'unknown';
}
// one plant against one fragment -> { light, moisture, drainage, ph, combined }
export function evalFragment(rules, cond) {
  const out = {}; let fail = false, unknown = false;
  for (const check of NICHE_FIELDS) {
    const rule = rules.find((r) => r.check === check);
    if (!rule) { out[check] = REQUIRED_FIELDS.includes(check) ? 'unknown' : 'not_applicable'; if (REQUIRED_FIELDS.includes(check)) unknown = true; continue; }
    const s = testRule(rule, cond[rule.field]); out[check] = s; if (s === 'not_supported') fail = true; else if (s === 'unknown') unknown = true;
  }
  out.combined = fail ? 'not_supported' : unknown ? 'unknown' : 'supported'; return out;
}
const AREA_KEY = { supported: 'supported', not_supported: 'notSupported', unknown: 'unknown' };
// Area of a scope where one plant is supported / not supported / unknown, per check and combined, with the reasons for unknown.
// `per` (fragmentId -> combined state) feeds the mix-level union and intersection.
export function coverage(rules, ctx, { byBed = true, byClass = true } = {}) {
  const fields = {}, combined = emptyArea(), per = new Map(), beds = {}, classes = {}, why = {};
  for (const k of NICHE_FIELDS) fields[k] = { applies: REQUIRED_FIELDS.includes(k) || rules.some((r) => r.check === k), plantStates: rules.some((r) => r.check === k), area: emptyArea() };
  for (const f of ctx.fragments) {
    const e = evalFragment(rules, f.conditions); per.set(f.fragmentId, e.combined); combined[AREA_KEY[e.combined]] += f.areaM2;
    for (const k of NICHE_FIELDS) if (e[k] !== 'not_applicable') { fields[k].area[AREA_KEY[e[k]]] += f.areaM2; if (e[k] === 'unknown') { const r = fields[k].plantStates ? 'site value unknown' : 'plant states nothing comparable'; (why[k] || (why[k] = {}))[r] = ((why[k] || {})[r] || 0) + f.areaM2; } }
    if (byBed) (beds[f.bedId] || (beds[f.bedId] = emptyArea()))[AREA_KEY[e.combined]] += f.areaM2;
    if (byClass) (classes[f.classKey] || (classes[f.classKey] = emptyArea()))[AREA_KEY[e.combined]] += f.areaM2;
  }
  for (const k of NICHE_FIELDS) { fields[k].area = roundArea(fields[k].area); fields[k].state = fields[k].applies ? areaState(fields[k].area) : 'not_applicable'; fields[k].unknownBecause = why[k] ? Object.fromEntries(Object.entries(why[k]).map(([r, a]) => [r, r4(a)])) : {}; }
  return { areaM2: ctx.areaM2, fields, combined: roundArea(combined), state: areaState(combined), per, byBed: Object.fromEntries(Object.entries(beds).map(([k, a]) => [k, roundArea(a)])), byClass: Object.fromEntries(Object.entries(classes).map(([k, a]) => [k, roundArea(a)])),
    closes: Math.abs(combined.supported + combined.notSupported + combined.unknown - ctx.areaM2) < 1e-3 };
}
// Mix-level readings of member coverages. They are different questions and are never merged into one number:
//   anyMember    at least one member is supported there (union). One suited plant does not make the mix suited.
//   allMembers   every member is supported there (intersection).
//   everyRole    every role of the mix has at least one supported member there: a necessary condition for the composition to
//                be built as designed on that fragment, not a sufficient one (quantities and layers are Phase 04).
export function combine(ctx, members) {
  const any = emptyArea(), all = emptyArea(), roles = emptyArea(), roleIds = uniq(members.map((m) => m.role));
  const st = (list, frag, mode) => { let sup = 0, fail = 0, unk = 0; for (const m of list) { const s = m.per.get(frag); if (s === 'supported') sup++; else if (s === 'not_supported') fail++; else unk++; } if (mode === 'any') return sup ? 'supported' : unk ? 'unknown' : 'not_supported'; return fail ? 'not_supported' : unk ? 'unknown' : 'supported'; };
  for (const f of ctx.fragments) {
    any[AREA_KEY[st(members, f.fragmentId, 'any')]] += f.areaM2; all[AREA_KEY[st(members, f.fragmentId, 'all')]] += f.areaM2;
    const perRole = roleIds.map((r) => st(members.filter((m) => m.role === r), f.fragmentId, 'any')); roles[AREA_KEY[perRole.includes('not_supported') ? 'not_supported' : perRole.includes('unknown') ? 'unknown' : 'supported']] += f.areaM2;
  }
  return { anyMember: roundArea(any), allMembers: roundArea(all), everyRole: roundArea(roles), areaM2: ctx.areaM2,
    labels: { anyMember: 'at least one member supported (union)', allMembers: 'every member supported (intersection)', everyRole: 'every role has a supported member (necessary, not sufficient)' } };
}
// Coverage of one member, remembered per (context, rules): an edit that leaves a member's rules alone does not recompute it.
export function coverageOf(member, ctx, cache = null) {
  if (!cache) return coverage(member.nicheRules || [], ctx);
  const key = ctx.key + '|' + mark(member.nicheRules || []); let c = cache.get(key);
  if (c) { cache.hits = (cache.hits || 0) + 1; return c; }
  c = coverage(member.nicheRules || [], ctx); cache.set(key, c); cache.misses = (cache.misses || 0) + 1; return c;
}
