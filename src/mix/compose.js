// Phase 03.1 · composition proposals: from an intent, what was retrieved and the scope, to editable mixes.
//
// THE OFFLINE COMPOSER IS A DETERMINISTIC PROTOTYPE, labelled as such on every mix it makes (method: deterministic_prototype).
// It does not understand language and it has no taste. It does one checkable thing: it takes ROLE STRUCTURES from the
// knowledge base (paraphrased from the course deck: matrix based, true meadow, maximal colour, under trees; plus a
// single-species row, plus any structure the intent itself proposes) and tests, role by role, whether the retrieved plants have
// the records a role asks for. Later a language model may propose structures and members through the same door; its proposal
// will be validated by the same code and will be labelled live_model.
//
// What follows from that design:
//   - there is no fixed menu of mixes and no fixed number of proposals: a structure appears when the data can fill it;
//   - a role nobody can fill stays OPEN and is reported with what is missing (never filled with an invented plant);
//   - a mix with open roles is "partial"; a structure with no base at all is not proposed and the reason is given;
//   - proposals are alternatives side by side, in the order of the knowledge base. Nothing is scored or ranked;
//   - different intents give different members because retrieval differs, not because a label was swapped.
//
// Weights are RELATIVE COUNTS (the contract's weightBasis). The prototype derives them from two stated things:
//   A-W1  a cover share per role from its emphasis in the structure (base 3 : companion 2 : accent 1), split evenly inside a
//         role. A design assumption of this prototype: no source gives proportions. Edit freely.
//   A-W2  count share = cover share / footprint (pi r^2 of the operational radius), so that a small plant needs more plants
//         for the same ground. Where a radius is unknown the cover share itself is used and the member says so.
import { plantFacts } from './facts.js';
import { coverage } from './niche.js';
import { buildMember, footprintM2, setParameter } from './member.js';
import { MixError, clone, r2, r3, uniq, sum, isNum, slug } from './util.js';

export const EMPHASIS_SHARE = { base: 3, companion: 2, accent: 1 };
export const WEIGHT_ASSUMPTIONS = { 'A-W1': 'Cover share per role from its emphasis (base 3 : companion 2 : accent 1), split evenly among the plants of a role. A design assumption of the prototype; no source gives proportions.', 'A-W2': 'Relative count = cover share / (pi × operational radius²). Where a radius is unknown, the cover share itself is used.' };

// Does a plant have the records a role asks for? -> { fit: yes | no | unknown, because: [...], lacks: [...] }
export function roleFit(fill, F) {
  const because = [], lacks = []; let no = false, unknown = false;
  const refs = (k) => (F.used[k] ? F.used[k].claimIds.slice() : []), opH = F.heightM ? (F.heightM.min + F.heightM.max) / 2 : null;
  const yes = (criterion, detail, claimIds = []) => because.push({ criterion, detail, claimIds });
  if (fill.needs) { unknown = true; lacks.push(fill.needs); }
  if (fill.anyOf) { const subs = fill.anyOf.map((f) => roleFit(f, F)), hit = subs.find((s) => s.fit === 'yes'); if (hit) because.push(...hit.because); else if (subs.some((s) => s.fit === 'unknown')) { unknown = true; lacks.push(...subs.flatMap((s) => s.lacks)); } else no = true; }
  if (fill.anyForm) { if (!F.plant.growthForm) { unknown = true; lacks.push('growth form'); } else if (fill.anyForm.includes(F.plant.growthForm)) yes('form', `growth form ${F.plant.growthForm}`); else no = true; }
  if (fill.evergreen !== undefined) { if (F.evergreen === undefined || F.evergreen === null) { unknown = true; lacks.push('evergreen or deciduous'); } else if (F.evergreen === fill.evergreen) yes('evergreen', `evergreen: ${F.evergreen}`, refs('evergreen')); else no = true; }
  if (fill.flowering) { if (F.floweringMonths) yes('flowering', `flowering months recorded (${F.floweringMonths.join(', ')})`, refs('floweringMonths')); else { unknown = true; lacks.push('flowering months'); } }
  if (fill.spreading !== undefined) { if (F.spreading === null) { unknown = true; lacks.push('habit (spreading or not)'); } else if (F.spreading === fill.spreading) yes('spreading', 'a spreading habit is recorded', F.spreadingRefs); else no = true; }
  if (fill.notSpreading) { if (F.spreading === null) { unknown = true; lacks.push('habit (spreading or not)'); } else if (F.spreading === false) yes('notSpreading', 'habit recorded, not spreading', F.spreadingRefs); else no = true; }
  if (fill.maxHeightM !== undefined) { if (opH === null) { unknown = true; lacks.push('height'); } else if (opH <= fill.maxHeightM) yes('maxHeightM', `operational height ${r2(opH)} m <= ${fill.maxHeightM} m`, refs('heightM')); else no = true; }
  if (fill.minHeightM !== undefined) { if (opH === null) { unknown = true; lacks.push('height'); } else if (opH >= fill.minHeightM) yes('minHeightM', `operational height ${r2(opH)} m >= ${fill.minHeightM} m`, refs('heightM')); else no = true; }
  if (fill.lightAny) { if (!F.light) { unknown = true; lacks.push('light tolerance'); } else if (F.light.some((x) => fill.lightAny.includes(x))) yes('lightAny', `light tolerance recorded: ${F.light.join(', ')}`, refs('light')); else no = true; }
  if (fill.use) { if (!F.uses) { unknown = true; lacks.push('landscape use'); } else if (F.uses.includes(fill.use)) yes('use', `landscape use ${fill.use}`, refs('uses')); else no = true; }
  return { fit: no ? 'no' : unknown ? 'unknown' : 'yes', because, lacks: uniq(lacks) };
}
function checkStructure(s) {
  if (!s || !s.name || !Array.isArray(s.roles) || !s.roles.length) throw new MixError('BAD_STRUCTURE', 'a proposed structure needs a name and roles');
  return { id: s.id || 'struct:proposed:' + slug(s.name), name: String(s.name), pattern: s.pattern || 'area_fill', source: { id: 'intent', locator: 'structure proposed with this intent' }, proposed: true,
    roles: s.roles.map((r, i) => { if (!r.name) throw new MixError('BAD_STRUCTURE', `role ${i + 1} has no name`); if (r.emphasis && !EMPHASIS_SHARE[r.emphasis]) throw new MixError('BAD_STRUCTURE', `role ${r.name}: emphasis is base, companion or accent`); return { id: r.id || slug(r.name), name: String(r.name), emphasis: r.emphasis || 'companion', fill: r.fill || {}, single: !!r.single, basis: 'proposed with this intent' }; }) };
}
// relative counts from cover shares and footprints (A-W1, A-W2). Scaled to add up to 100 so that they read as shares of the count.
export function deriveWeights(members, structure) {
  const byRole = new Map(); for (const m of members) (byRole.get(m.roleId) || byRole.set(m.roleId, []).get(m.roleId)).push(m);
  const roleShare = new Map(); let tot = 0; for (const [rid, ms] of byRole) { const role = structure.roles.find((r) => r.id === rid), e = EMPHASIS_SHARE[(role && role.emphasis) || 'companion']; roleShare.set(rid, e); tot += e; void ms; }
  const allRadii = members.every((m) => footprintM2(m) !== null), raw = [];
  for (const m of members) { const cover = roleShare.get(m.roleId) / tot / byRole.get(m.roleId).length; m.targetCoverShare = r3(cover); raw.push(allRadii ? cover / footprintM2(m) : cover); }
  const k = 100 / sum(raw);
  members.forEach((m, i) => setParameter(m, 'weight', r2(raw[i] * k), 'design_assumption', [structure.id], allRadii ? `A-W1 cover share ${Math.round(m.targetCoverShare * 100)} % of the ground, A-W2 divided by the footprint of r = ${m.radiusM} m; relative count, scaled to 100` : `A-W1 cover share ${Math.round(m.targetCoverShare * 100)} %; a radius is unknown in this mix, so cover shares stand in for counts`));
  return members;
}

export function proposeMixes(intent, retrieval, ctx, store, { perRole = 2, idStart = 1, method = 'deterministic_prototype' } = {}) {
  if (!ctx.ok) return { proposals: [], notProposed: [], leftOut: [], method, order: 'not_ranked', blocked: { reason: ctx.reason, message: ctx.message } };
  const region = ctx.region, leftOut = [], cand = [];
  for (const c of [...retrieval.matched, ...retrieval.pool]) {
    const F = plantFacts(store, c.plantId, region), probe = buildMember(store, region, c.plantId, { id: 'probe' }), cov = coverage(probe.nicheRules, ctx, { byBed: false, byClass: false });
    const light = cov.fields.light.area, named = !!c.named;
    if (!named && light.notSupported >= ctx.areaM2 - 1e-6) { leftOut.push({ plantId: c.plantId, name: c.name, reason: `its recorded light tolerance (${(F.light || []).join(', ')}) is outside the direct sun of every fragment of this scope (${ctx.fields.sunHours.min}–${ctx.fields.sunHours.max} h on the modelled day)`, claimIds: F.used.light ? F.used.light.claimIds : [] }); continue; }
    cand.push({ ...c, F, cov, isMatched: retrieval.matched.includes(c), named });
  }
  const asked = [], n = (v) => (isNum(v) && v > 0 ? Math.min(6, Math.floor(v)) : null); let per = perRole;
  for (const rq of intent.requests) { const c = rq.compose; if (!c) continue; if (n(c.perRole)) per = n(c.perRole);
    if (c.structure) { const s = typeof c.structure === 'string' ? store.structure(c.structure) : checkStructure(c.structure); if (!s) throw new MixError('NO_STRUCTURE', `no role structure ${c.structure} in the knowledge base`); asked.push({ s, requestId: rq.id }); }
    else if (c.pattern === 'row') asked.push({ s: store.structure('struct:single-species-row'), requestId: rq.id }); }
  const tryList = asked.length ? asked : store.structures.filter((s) => s.pattern === 'area_fill').map((s) => ({ s, requestId: null }));
  const proposals = [], notProposed = []; let seq = idStart;
  // does the intent say anything about plants at all? A request that only proposes a structure does not: the pool then fills it.
  const asksForPlants = intent.requests.some((r) => r.kind !== 'open' && r.kind !== 'exclude' && r.query && Object.keys(r.query).length > 0) || retrieval.matched.length > 0;
  // The order in which plants are tried for a role. NOT a ranking of plants: named by the user first, then plants that meet a request,
  // then more requests met, then the larger area of the scope where the plant's light tolerance is not known to fail (in steps of 10 %),
  // then the id, so that the same inputs always give the same mix. Everything else that fits is listed under `alternates`.
  const lightOk = (c) => Math.round(((ctx.areaM2 - c.cov.fields.light.area.notSupported) / ctx.areaM2) * 10);
  const order = (list) => list.slice().sort((a, b) => (b.named ? 1 : 0) - (a.named ? 1 : 0) || (b.isMatched ? 1 : 0) - (a.isMatched ? 1 : 0) || b.matchedRequestIds.length - a.matchedRequestIds.length || lightOk(b) - lightOk(a) || a.plantId.localeCompare(b.plantId));
  const mk = (structure, picks, open, alternates, requestId) => {
    const members = picks.map((p, i) => { const m = buildMember(store, region, p.c.plantId, { id: 'm' + (i + 1), role: p.role.name, roleId: p.role.id }); m.why = { role: p.fit.because, requests: p.c.matched.map((h) => ({ requestId: h.requestId, text: h.text, how: h.how })), regional: p.c.regional, named: p.c.named ? 'named by the user' : null, fromPool: !p.c.isMatched }; return m; });
    deriveWeights(members, structure);
    const lead = members.filter((m) => { const r = structure.roles.find((x) => x.id === m.roleId); return r && r.emphasis === 'base'; }).slice(0, 2).map((m) => m.plantName.split(' ').slice(0, 2).join(' ').replace(/[,']/g, ''));
    const mix = { id: 'mix.' + String(seq++).padStart(3, '0'), revision: 1, name: `${structure.name} · ${lead.join(' + ') || members[0].plantName}`, method, intentRefs: [intent.id], scope: clone(ctx.scope), weightBasis: 'relative_count', members,
      recipeRefs: uniq([structure.id, ...retrieval.recipes.filter((r) => r.roleHit.length).map((r) => r.id)]), relationships: [],
      placementRules: { pattern: structure.pattern, packingRatio: null, seed: null, bufferM: null, layerSequence: uniq(members.slice().sort((a, b) => (b.heightM ?? -1) - (a.heightM ?? -1)).map((m) => m.role)), geometryRef: null },
      validation: null, structureRef: { id: structure.id, name: structure.name, source: structure.source, proposed: !!structure.proposed },
      proposal: { status: open.length ? 'partial' : 'complete', structureId: structure.id, requestId, openRoles: open, alternates, order: 'not_ranked', assumptions: ['A-W1', 'A-W2'],
        why: `Roles of "${structure.name}" (${structure.source.id === 'course-gpas-2024' ? 'course deck, ' + structure.source.locator : structure.source.locator}) tested against ${cand.length} regionally supported plant(s); ${members.filter((m) => !m.why.fromPool).length} member(s) meet a request of the intent, ${members.filter((m) => m.why.fromPool).length} come from the regional pool to fill a role nobody asked about.` } };
    return mix;
  };
  for (const { s, requestId } of tryList) {
    if (s.roles.length === 1 && s.roles[0].single) {                                     // one species, repeated: one alternative per plant that fits
      const role = s.roles[0], fits = order(cand.filter((c) => c.isMatched || !asksForPlants)).map((c) => ({ c, fit: roleFit({ ...(s.allRoles || {}), ...role.fill }, c.F) })).filter((x) => x.fit.fit === 'yes');
      if (!fits.length) { notProposed.push({ structureId: s.id, name: s.name, reason: 'no plant that meets the intent has the records for a row of one species', openRoles: [{ roleId: role.id, name: role.name }] }); continue; }
      for (const x of fits) proposals.push(mk(s, [{ c: x.c, role, fit: x.fit }], [], { [role.id]: fits.filter((y) => y !== x).map((y) => y.c.plantId) }, requestId));
      continue;
    }
    const used = new Set(), picks = [], open = [], alternates = {};
    for (const role of s.roles) {
      const tallerThan = role.fill.tallerThanRole, ref = tallerThan ? picks.filter((p) => p.role.id === tallerThan) : [], refH = ref.length ? Math.max(...ref.map((p) => (p.c.F.heightM ? (p.c.F.heightM.min + p.c.F.heightM.max) / 2 : -Infinity))) : null;
      const { tallerThanRole, ...fill } = { ...(s.allRoles || {}), ...role.fill }; void tallerThanRole;
      const tested = order(cand.filter((c) => !used.has(c.plantId))).map((c) => { const fit = roleFit(fill, c.F);
        if (fit.fit !== 'no' && tallerThan && refH !== null && refH > -Infinity) { const h = c.F.heightM ? (c.F.heightM.min + c.F.heightM.max) / 2 : null; if (h === null) { fit.fit = 'unknown'; fit.lacks.push('height'); } else if (h > refH) fit.because.push({ criterion: 'tallerThanRole', detail: `operational height ${r2(h)} m above the ${tallerThan} role (${r2(refH)} m)`, claimIds: c.F.used.heightM.claimIds }); else fit.fit = 'no'; }
        return { c, fit }; });
      const yes = tested.filter((t) => t.fit.fit === 'yes'), take = yes.slice(0, per);
      for (const t of take) { used.add(t.c.plantId); picks.push({ c: t.c, role, fit: t.fit }); }
      alternates[role.id] = yes.slice(per).map((t) => t.c.plantId);
      if (!take.length) open.push({ roleId: role.id, name: role.name, emphasis: role.emphasis, reason: role.fill.needs ? `the knowledge base holds no ${role.fill.needs}` : 'no regionally supported plant has the records this role asks for', lacks: role.fill.needs ? [role.fill.needs] : uniq(tested.filter((t) => t.fit.fit === 'unknown').flatMap((t) => t.fit.lacks)), couldFillIfKnown: tested.filter((t) => t.fit.fit === 'unknown' && !role.fill.needs).slice(0, 6).map((t) => ({ plantId: t.c.plantId, lacks: t.fit.lacks })) });
    }
    // a plant the user named and no role took: it joins as a member whose role is still to be chosen
    for (const c of cand.filter((x) => x.named && x.named.kind === 'require' && !used.has(x.plantId))) { picks.push({ c, role: { id: 'unassigned', name: 'Role to be chosen', emphasis: 'companion' }, fit: { fit: 'unknown', because: [{ criterion: 'named', detail: 'required by the user; fits no role of this structure on the records held', claimIds: [] }], lacks: [] } }); used.add(c.plantId); }
    const baseFilled = picks.some((p) => p.role.emphasis === 'base');
    if (!picks.length || !baseFilled) { notProposed.push({ structureId: s.id, name: s.name, reason: !picks.length ? 'no role of this structure can be filled from the records held' : 'no plant for its base role(s); the other roles alone do not make this structure', openRoles: open }); continue; }
    if (asksForPlants && !picks.some((p) => p.c.isMatched)) { notProposed.push({ structureId: s.id, name: s.name, reason: 'it could be filled from the regional pool, but with no plant that meets a request of this intent', openRoles: open }); continue; }
    proposals.push(mk({ ...s, roles: [...s.roles, ...(picks.some((p) => p.role.id === 'unassigned') ? [{ id: 'unassigned', name: 'Role to be chosen', emphasis: 'companion', fill: {} }] : [])] }, picks, open, alternates, requestId));
  }
  return { proposals, notProposed, leftOut, method, order: 'not_ranked', assumptions: WEIGHT_ASSUMPTIONS, structuresTried: tryList.map((t) => t.s.id), perRole: per,
    label: method === 'deterministic_prototype' ? 'Deterministic prototype · not AI' : method, note: proposals.length ? 'Alternatives side by side, in knowledge-base order. Not ranked, not scored. Each is a starting point to edit.' : 'No mix could be composed from the records held. See notProposed and the retrieval gaps for what is missing.' };
}
