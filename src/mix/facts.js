// Phase 03.1 · from claims to the few typed facts the engine can compute with.
//
// A claim keeps the value its source gave, in the source's own shape. Only where an algorithm needs a number or a category is
// that value read into a typed form here (normalize). A plant has many claims on one field, from different regions; which of
// them is used is a stated RULE, not a judgement of quality:
//
//   1. active claims only (retired and user-excluded ones are left out);
//   2. claims on the species before claims on one cultivar (a cultivar's size is not the species' size);
//   3. the most local tier that has any claim: Metro Vancouver > BC / coastal PNW > North America or no region > elsewhere;
//   4. within that tier every claim counts: categories are joined, ranges become their envelope, and a difference between
//      sources is reported as a disagreement instead of being averaged away.
//
// Each fact carries the ids of the claims behind it and the tier it came from, so that "light: part shade (UK source only)"
// is visible as such. A field with no usable claim is absent and listed in `gaps`: unknown stays unknown.
import { tierOf, TIERS } from './region.js';
import { isNum, uniq } from './util.js';

const tail = (id) => String(id).split(':').slice(1).join(':');
const arr = (v) => (v === null || v === undefined ? [] : Array.isArray(v) ? v : [v]);
const LIGHT = { 'exposure:full_sun': 'full_sun', 'exposure:full_sun_only_if_soil_kept_moist': 'full_sun', 'exposure:part_sun_part_shade': 'part_shade', 'exposure:filtered_shade': 'shade', 'exposure:deep_shade': 'shade' };
const M_PER = { m: 1, cm: 0.01, mm: 0.001 };

function range(d, single) {
  if (!d || typeof d !== 'object') return null; const k = M_PER[d.unit] ?? (String(d.unit || '').startsWith('m') ? 1 : null); if (k === null) return null;
  let min = isNum(d.min) ? d.min : null, max = isNum(d.max) ? d.max : null;
  for (const key of single) if (isNum(d[key])) { min = min ?? d[key]; max = max ?? d[key]; }
  if (min === null && max === null) return null; if (min === null) min = max; if (max === null) max = min; if (min > max) [min, max] = [max, min];
  return { min: min * k, max: max * k, open: !isNum(d.min) && isNum(d.max) && !single.some((s) => isNum(d[s])) ? 'min' : !isNum(d.max) && isNum(d.min) ? 'max' : null };
}
// claim -> typed reading, or null when the value is not one the engine computes with. The claim itself is never changed.
export function normalize(c) {
  const v = c.value || {}, d = v.data;
  switch (c.field) {
    case 'exposure': { const light = uniq(arr(d).map((x) => LIGHT[x]).filter(Boolean)); return light.length ? { light, conditional: arr(d).includes('exposure:full_sun_only_if_soil_kept_moist') ? 'full sun only where the soil stays moist' : null } : null; }
    case 'water_drainage': { const water = uniq(arr(d).map(tail).filter((x) => ['dry', 'average', 'moist', 'wet', 'wide_range'].includes(x))); return water.length ? { water } : null; }
    case 'soil_type': {
      // "acidic" / "alkaline" are coarse tags (a source giving pH 6.0–8.0 was tagged alkaline): they are kept as description and
      // never compared. A pH RANGE is read only where the claim's own statement gives two numbers after "pH".
      const soil = uniq(arr(d).map(tail)), m = /\bpH\s*(\d+(?:\.\d+)?)\s*[–-]\s*(\d+(?:\.\d+)?)/.exec(c.statement || ''), o = {}; if (soil.length) o.soil = soil;
      if (m && Number(m[1]) < Number(m[2]) && Number(m[2]) <= 14) o.phRange = { min: Number(m[1]), max: Number(m[2]) };
      return Object.keys(o).length ? o : null;
    }
    case 'resistances': { const tolerates = uniq(arr(d).map(tail)); return tolerates.length ? { tolerates } : null; }
    case 'mature_height': { const r = range(d, ['height_m', 'typical_max_m']); return r ? { heightM: r } : null; }
    case 'mature_spread': { const r = range(d, ['spread_m']); return r ? { spreadM: r } : null; }
    case 'hardiness_zone': {
      if (!d || typeof d !== 'object') return null;
      if (d.unit === 'USDA') { const min = isNum(d.min) ? d.min : isNum(d.usda_min) ? d.usda_min : null, max = isNum(d.max) ? d.max : null; return min === null && max === null ? null : { usda: { min, max } }; }
      return d.rating ? { otherScale: { scale: d.unit, rating: d.rating } } : null;
    }
    case 'seasonal_interest': {
      if (!d || typeof d !== 'object' || Array.isArray(d)) return null; const o = {};
      if (Array.isArray(d.flowering_months) && d.flowering_months.every((m) => Number.isInteger(m) && m >= 1 && m <= 12)) { o.floweringMonths = uniq(d.flowering_months).sort((a, b) => a - b); o.floweringResolution = d.resolution === 'season' ? 'season' : 'month'; }
      if (typeof d.evergreen === 'boolean') o.evergreen = d.evergreen; else if (typeof d.evergreen === 'string') o.evergreenNote = d.evergreen;
      if (d.winter_interest) o.winterInterest = d.winter_interest === true ? true : String(d.winter_interest);
      if (d.fall_colour) o.fallColour = d.fall_colour === true ? true : String(d.fall_colour);
      if (Array.isArray(d.flower_colour)) o.flowerColours = d.flower_colour.map((x) => String(x).toLowerCase());
      if (Array.isArray(d.foliage_colour)) o.foliageColours = d.foliage_colour.map((x) => String(x).toLowerCase());
      if (d.fruit) o.fruit = String(d.fruit);
      if (Array.isArray(d.interest_months)) o.interestMonths = d.interest_months;
      return Object.keys(o).length ? o : null;
    }
    case 'habit': { const habit = uniq(arr(d).map(tail)); return habit.length ? { habit } : null; }
    case 'form': { const form = uniq(arr(d).map(tail)); return form.length ? { form } : null; }
    case 'landscape_use': { const uses = uniq(arr(d).map(tail)); return uses.length ? { uses } : null; }
    case 'ecological_value': { const ecology = uniq(arr(d).map(tail)); return ecology.length ? { ecology } : null; }
    case 'invasive_status': { const s = arr(d).map(tail)[0]; return s ? { invasive: s } : null; }
    case 'maintenance_level': { const s = arr(d).map(tail)[0]; return s ? { maintenance: s } : null; }
    case 'growth_rate': { const s = arr(d).map(tail)[0]; return s ? { growthRate: s } : null; }
    case 'behaviour_with_others': return d && typeof d === 'object' && (d.spread || d.spreads) ? { spreads: String(d.spread || d.spreads) } : null;
    case 'in_vancouver_street_tree_list': return { localPresence: { kind: 'street_tree_list' } };
    case 'vancouver_context': {
      if (!d || typeof d !== 'object') return null;
      if (isNum(d.public_trees_count)) return { localPresence: { kind: 'public_inventory', n: d.public_trees_count } };
      if (isNum(d.licensed_verifiable_observations)) return { localPresence: { kind: 'sightings', n: d.licensed_verifiable_observations } };
      return null;
    }
    case 'regional_selection': return d && d.programme ? { regionalSelection: { programme: d.programme, list: d.list || null } } : null;
    case 'origin_status': return d && d.status ? { originStatus: String(d.status), originPlace: c.place } : null;
    default: return null;
  }
}

const FACT_KEYS = ['light', 'water', 'soil', 'phRange', 'tolerates', 'heightM', 'spreadM', 'usda', 'floweringMonths', 'evergreen', 'winterInterest', 'fallColour', 'flowerColours', 'habit', 'form', 'uses', 'ecology', 'invasive', 'maintenance', 'growthRate', 'spreads'];
const SET_KEYS = new Set(['light', 'water', 'soil', 'tolerates', 'flowerColours', 'habit', 'form', 'uses', 'ecology']);
const FIELD_OF = { light: 'exposure', water: 'water_drainage', soil: 'soil_type', phRange: 'soil_type', tolerates: 'resistances', heightM: 'mature_height', spreadM: 'mature_spread', usda: 'hardiness_zone', floweringMonths: 'seasonal_interest', evergreen: 'seasonal_interest', habit: 'habit', form: 'form', uses: 'landscape_use', ecology: 'ecological_value', invasive: 'invasive_status' };
// the facts an engine operation may need; a plant without one of them shows it as a gap
export const CORE_FACTS = ['light', 'water', 'heightM', 'spreadM', 'floweringMonths', 'evergreen', 'usda'];

// All typed facts of one plant for one region, with their claim ids. Cached per store revision.
export function plantFacts(store, plantId, region) {
  const key = plantId + '|' + region.regionId; if (store._facts.has(key)) return store._facts.get(key);
  const plant = store.plant(plantId); if (!plant) return null;
  const claims = store.claimsOf(plantId), read = [];
  for (const c of claims) { const n = normalize(c); if (n) read.push({ c, n, tier: tierOf(region, c.place, store.places), cultivar: !!(c.context && c.context.cultivar) }); }
  const F = { plantId, plant, gaps: [], used: {}, all: {}, regional: [], claimCount: claims.length, tiersSeen: uniq(claims.map((c) => tierOf(region, c.place, store.places))) };
  for (const k of FACT_KEYS) {
    const have = read.filter((x) => x.n[k] !== undefined && x.n[k] !== null); if (!have.length) { if (CORE_FACTS.includes(k)) F.gaps.push(k); continue; }
    const species = have.filter((x) => !x.cultivar), pool = species.length ? species : have, tier = TIERS.find((t) => pool.some((x) => x.tier === t)), use = pool.filter((x) => x.tier === tier);
    F.all[k] = have.map((x) => ({ claimId: x.c.id, tier: x.tier, place: x.c.place, sourceId: x.c.source && x.c.source.id, cultivar: x.c.context ? x.c.context.cultivar : null, value: x.n[k] }));
    const u = { tier, claimIds: use.map((x) => x.c.id), cultivarOnly: !species.length, otherTiers: uniq(pool.filter((x) => x.tier !== tier).map((x) => x.tier)) };
    if (SET_KEYS.has(k)) { u.value = uniq(use.flatMap((x) => x.n[k])); u.disagreement = use.some((x) => x.n[k].length !== u.value.length); }
    else if (k === 'heightM' || k === 'spreadM' || k === 'phRange') { u.value = { min: Math.min(...use.map((x) => x.n[k].min)), max: Math.max(...use.map((x) => x.n[k].max)) }; u.disagreement = use.some((x) => x.n[k].min !== u.value.min || x.n[k].max !== u.value.max); }
    else if (k === 'usda') { const mins = use.map((x) => x.n[k].min).filter(isNum), maxs = use.map((x) => x.n[k].max).filter(isNum); u.value = { min: mins.length ? Math.min(...mins) : null, max: maxs.length ? Math.max(...maxs) : null }; u.disagreement = uniq(mins).length > 1 || uniq(maxs).length > 1; }
    else if (k === 'floweringMonths') { u.value = uniq(use.flatMap((x) => x.n[k])).sort((a, b) => a - b); u.disagreement = use.some((x) => x.n[k].length !== u.value.length); u.perClaim = use.map((x) => ({ claimId: x.c.id, place: x.c.place, months: x.n[k], resolution: x.n.floweringResolution || 'month' })); u.resolution = use.every((x) => x.n.floweringResolution === 'season') ? 'season' : use.some((x) => x.n.floweringResolution === 'season') ? 'mixed' : 'month'; }
    else if (k === 'evergreen') { const vals = uniq(use.map((x) => x.n[k])); u.value = vals.length === 1 ? vals[0] : null; u.disagreement = vals.length > 1; if (u.disagreement) u.note = 'sources of the same tier disagree; treated as unknown'; }
    else { u.value = use[0].n[k]; u.disagreement = uniq(use.map((x) => JSON.stringify(x.n[k]))).length > 1; }
    F.used[k] = u; F[k] = u.value;
  }
  // regional evidence: records that tie this plant to the region. Each kind says what it is, and what it is not.
  for (const x of read) {
    if (x.n.localPresence && x.tier === 'direct') F.regional.push({ kind: x.n.localPresence.kind, claimId: x.c.id, place: x.c.place, n: x.n.localPresence.n ?? null, sourceId: x.c.source.id });
    if (x.n.regionalSelection && (x.tier === 'direct' || x.tier === 'regional')) F.regional.push({ kind: 'regional_selection', claimId: x.c.id, place: x.c.place, programme: x.n.regionalSelection.programme, sourceId: x.c.source.id });
    if (x.n.originStatus) F.regional.push({ kind: 'origin_status', claimId: x.c.id, place: x.c.place, status: x.n.originStatus, sourceId: x.c.source.id });
  }
  for (const c of claims) {
    const t = tierOf(region, c.place, store.places), src = String((c.source && c.source.id) || ''); if (c.origin === 'user') continue;
    if (['survey_mention', 'selection_reason', 'practitioner_note'].includes(c.field)) { F.regional.push({ kind: 'practitioner_mention', claimId: c.id, place: c.place, field: c.field, sourceId: src }); continue; }
    if (t !== 'direct' && t !== 'regional') continue;
    if (['vancouver_context', 'in_vancouver_street_tree_list', 'regional_selection', 'origin_status', 'survey_mention', 'selection_reason', 'practitioner_note', 'invasive_status'].includes(c.field)) continue;
    const n = normalize(c), nativeOnly = c.field === 'ecological_value' && n && n.ecology.every((x) => x === 'native');
    if (nativeOnly) F.regional.push({ kind: 'origin_status', claimId: c.id, place: c.place, status: 'native', sourceId: src });
    else if (src.startsWith('survey')) F.regional.push({ kind: 'practitioner_mention', claimId: c.id, place: c.place, field: c.field, sourceId: src });   // a designer named or described it for a hypothetical list: not a suitability
    else if (src === 'inat') F.regional.push({ kind: 'sightings', claimId: c.id, place: c.place, field: c.field, sourceId: src });                         // timing of local sightings: presence, not suitability
    else F.regional.push({ kind: 'regional_description', claimId: c.id, place: c.place, field: c.field, sourceId: src });
  }
  if (plant.originStatus) F.origin = { status: plant.originStatus, basis: plant.originStatusBasis };
  F.spreading = (F.habit || []).includes('spreading') || (F.form || []).includes('creeping_mat_like') || !!F.spreads ? true : (F.habit || F.form) ? false : null;
  F.spreadingRefs = uniq([...(F.used.habit ? F.used.habit.claimIds : []), ...(F.used.form ? F.used.form.claimIds : []), ...(F.used.spreads ? F.used.spreads.claimIds : [])]);
  F.observations = store.observations(plantId).map((c) => c.id);
  store._facts.set(key, F); return F;
}
export const factField = (k) => FIELD_OF[k] || k;

// What ties a plant to the region, in one word and with its records. Regional evidence is not a judgement about any one bed.
//   selection     a regional programme chose it for this region (Great Plant Picks, Grow Green Guide)
//   inventory     it stands in the region's public tree inventory (planted and recorded there)
//   description   a regional source describes it (growing conditions, size, flowering) for BC or the coastal Pacific Northwest
//   origin_only   only its origin (native / exotic in BC) is recorded: an origin is not a suitability
//   sightings     only casual sightings are recorded: someone saw it, nothing more
//   none          nothing regional: whatever is known comes from elsewhere or names no place
export function regionalEvidence(F) {
  const by = (k) => F.regional.filter((e) => e.kind === k);
  const sel = by('regional_selection'), inv = [...by('public_inventory'), ...by('street_tree_list')], desc = by('regional_description'), ori = by('origin_status'), see = by('sightings');
  const men = by('practitioner_mention');
  const level = sel.length ? 'selection' : inv.length ? 'inventory' : desc.length ? 'description' : ori.length || F.origin ? 'origin_only' : see.length ? 'sightings' : men.length ? 'mention_only' : 'none';
  const refs = uniq([...sel, ...inv, ...desc.slice(0, 12), ...ori, ...see.slice(0, 4), ...men.slice(0, 4)].map((e) => e.claimId));
  return { level, supports: ['selection', 'inventory', 'description'].includes(level), refs, counts: { selection: sel.length, inventory: inv.length, description: desc.length, origin: ori.length + (F.origin ? 1 : 0), sightings: see.length, mentions: men.length },
    note: { selection: 'chosen by a regional programme for this region', inventory: 'recorded in the public tree inventory of the region', description: 'described by a source for BC or the coastal Pacific Northwest', origin_only: 'only an origin status is recorded; native or exotic says nothing about fit', sightings: 'only sightings are recorded; a sighting is not a suitability', mention_only: 'only named by survey respondents; a mention is not a suitability', none: 'no regional record; what is known was stated for another region or for none' }[level] };
}
