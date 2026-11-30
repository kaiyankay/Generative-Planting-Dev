// Phase 03.1 · local retrieval: which records of the knowledge base bear on this intent, for this region.
//
// Deterministic, structured and lexical. No embedding service, no model, no network. What it returns is DISCOVERY, with the
// record ids that produced each hit; it is not a score of any plant and it puts nothing in an order of merit.
//
//   matched     plants that meet at least one request AND have a regional record that supports growing them here
//   pool        the other regionally supported plants: the supporting cast a composition may draw on for roles nobody asked about
//   outside     plants that meet a request but are known only from another region (a Detroit plan, a UK profile): shown, with the
//               reason, and not offered for a Vancouver mix unless the user names them
//   missing     requests nothing met, and names the base does not hold
//
// A plant named by the user is always taken along, whatever its evidence; what is not known about it stays unknown.
// The result is capped (maxCandidates) so that a later model call stays small; when the cap cuts, the cut is listed.
import { plantFacts, regionalEvidence, CORE_FACTS } from './facts.js';
import { uniq } from './util.js';

const lower = (a) => (a || []).map((x) => String(x).toLowerCase());
// One request's query against one plant. Every key must hold (AND). -> { ok, how: [{ key, detail, claimIds }], lacks: [fact] }
export function matchQuery(q, F, store) {
  const how = [], lacks = []; let ok = true; const plant = F.plant;
  const refs = (k) => (F.used[k] ? F.used[k].claimIds.slice() : []);
  if (q.forms) { if (plant.growthForm && lower(q.forms).includes(plant.growthForm)) how.push({ key: 'forms', detail: `growth form ${plant.growthForm} (${plant.growthFormBasis || 'entity'})`, claimIds: [] }); else { ok = false; if (!plant.growthForm) lacks.push('growthForm'); } }
  for (const t of q.traits || []) {
    const want = t.anyOf ? lower(t.anyOf) : null; let hit = null;
    if (t.fact === 'winterPresence') { if (F.evergreen === true) hit = { detail: 'evergreen foliage', claimIds: refs('evergreen') }; else if (F.winterInterest) hit = { detail: 'winter interest: ' + (F.winterInterest === true ? 'stated' : F.winterInterest), claimIds: refs('winterInterest') }; else if (F.evergreen === undefined && F.winterInterest === undefined) lacks.push('evergreen'); }
    else if (t.fact === 'evergreen') { if (F.evergreen === (t.equals ?? true)) hit = { detail: `evergreen: ${F.evergreen}`, claimIds: refs('evergreen') }; else if (F.evergreen === undefined || F.evergreen === null) lacks.push('evergreen'); }
    else if (t.fact === 'spreading') { if (F.spreading === (t.equals ?? true)) hit = { detail: `spreading habit: ${F.spreading}`, claimIds: F.spreadingRefs }; else if (F.spreading === null) lacks.push('habit'); }
    else if (t.fact === 'origin') { const o = uniq([...(F.ecology || []).filter((x) => x === 'native'), ...F.regional.filter((e) => e.kind === 'origin_status').map((e) => String(e.status).toLowerCase())]); if (want ? want.some((w) => o.includes(w)) : o.length) hit = { detail: 'origin: ' + o.join(', '), claimIds: uniq([...refs('ecology'), ...F.regional.filter((e) => e.kind === 'origin_status').map((e) => e.claimId)]) }; else if (!o.length) lacks.push('origin'); }
    else if (t.fact === 'maintenance') { if (F.maintenance && (!want || want.includes(F.maintenance))) hit = { detail: 'maintenance: ' + F.maintenance, claimIds: refs('maintenance') }; else if (!F.maintenance) lacks.push('maintenance'); }
    else { const v = F[t.fact]; if (Array.isArray(v)) { const got = want ? v.filter((x) => want.includes(String(x).toLowerCase())) : v; if (got.length) hit = { detail: `${t.fact}: ${got.join(', ')}`, claimIds: refs(t.fact) }; } else if (v === undefined) lacks.push(t.fact); }
    if (hit) how.push({ key: 'traits.' + t.fact, ...hit }); else ok = false;
  }
  if (q.flowering) {
    const m = F.floweringMonths;
    if (!m) { ok = false; lacks.push('floweringMonths'); }
    else if (q.flowering.minMonths !== undefined) { if (m.length >= q.flowering.minMonths) how.push({ key: 'flowering', detail: `flowering recorded over ${m.length} month(s)${F.used.floweringMonths.resolution !== 'month' ? ' (from season words: coarse)' : ''}`, claimIds: refs('floweringMonths') }); else ok = false; }
    else { const got = m.filter((x) => q.flowering.months.includes(x)); if (got.length) how.push({ key: 'flowering', detail: `flowering recorded in month(s) ${got.join(', ')}`, claimIds: refs('floweringMonths') }); else ok = false; }
  }
  if (q.colors) {
    const c = F.flowerColours;
    if (!c) { ok = false; lacks.push('flowerColours'); }
    else { const any = q.colors.anyOf ? c.filter((x) => lower(q.colors.anyOf).includes(x)) : c, bad = q.colors.avoid ? c.filter((x) => lower(q.colors.avoid).includes(x)) : []; if (any.length && !bad.length) how.push({ key: 'colors', detail: 'flower colour recorded: ' + c.join(', '), claimIds: refs('flowerColours') }); else ok = false; }
  }
  if (q.heightM) { const h = F.heightM; if (!h) { ok = false; lacks.push('heightM'); } else if ((q.heightM.min === undefined || h.max >= q.heightM.min) && (q.heightM.max === undefined || h.min <= q.heightM.max)) how.push({ key: 'heightM', detail: `height ${h.min}–${h.max} m`, claimIds: refs('heightM') }); else ok = false; }
  if (q.plantIds) { if (q.plantIds.includes(plant.id)) how.push({ key: 'plants', detail: 'named', claimIds: [] }); else ok = false; }
  const plantKeys = ['forms', 'traits', 'flowering', 'colors', 'heightM', 'plantIds'].filter((k) => q[k] !== undefined);
  return { ok: ok && plantKeys.length > 0, how, lacks: uniq(lacks), plantKeys };
}

export function retrieve(intent, ctx, store, { maxCandidates = 24 } = {}) {
  const region = ctx.region, trace = [], T = (step, detail, n) => trace.push({ step, detail, count: n });
  const all = store.plants().map((p) => plantFacts(store, p.id, region));
  T('scan', 'plant entities in the effective knowledge base', all.length);
  const named = new Map(), missing = [], hits = new Map(), excludedBy = new Map(), lacking = new Map(), structural = [];
  const hit = (pid, rq, how, kind) => { const h = hits.get(pid) || hits.set(pid, []).get(pid); h.push({ requestId: rq.id, kind: rq.kind, text: rq.text, how, by: kind }); };
  for (const rq of intent.requests) {
    if (rq.compose) structural.push({ requestId: rq.id, compose: rq.compose });
    const q = rq.query ? { ...rq.query } : null;
    if (rq.kind === 'open' || !q) {
      if (rq.compose && !q) continue;                                                     // a purely structural request: nothing to look up
      const s = store.search(rq.text); for (const h of s.hits) hit(h.plantId, rq, [{ key: 'words', detail: `the word(s) ${h.words.join(', ')} occur in ${h.where.join(' and ')}`, claimIds: h.claimIds.slice(0, 6) }], 'literal_words');
      T('literal words', `"${rq.text}": not interpreted; literal search for ${s.words.join(', ') || '(no searchable word)'}`, s.hits.length);
      if (!s.hits.length) missing.push({ requestId: rq.id, text: rq.text, reason: 'no interpretation, and none of the words occurs in a name or a claim' });
      continue;
    }
    // names first: a named plant is resolved, never guessed
    if (q.plants) { q.plantIds = (q.plantIds || []).slice(); for (const n of q.plants) { const r = store.resolve(n.name); if (r.status === 'unknown') missing.push({ requestId: rq.id, text: n.name, reason: 'this name is not in the knowledge base' + (r.related && r.related.length ? `; separate entities exist: ${r.related.join(', ')}` : ''), name: n.name, canAdd: true }); else if (r.status === 'ambiguous') missing.push({ requestId: rq.id, text: n.name, reason: `the name stands for several entities (${r.matches.join(', ')}); choose one`, name: n.name, choices: r.matches }); else { q.plantIds.push(r.matches[0]); named.set(r.matches[0], { requestId: rq.id, kind: rq.kind, status: r.status, note: r.note }); } } delete q.plants; if (!q.plantIds.length) delete q.plantIds; }
    if (q.keywords) { const s = store.search(q.keywords.join(' ')); for (const h of s.hits) hit(h.plantId, rq, [{ key: 'keywords', detail: `the word(s) ${h.words.join(', ')} occur in ${h.where.join(' and ')}`, claimIds: h.claimIds.slice(0, 6) }], 'literal_words'); T('keywords', `${rq.id}: ${q.keywords.join(', ')}`, s.hits.length); }
    let n = 0;
    for (const F of all) { const m = matchQuery(q, F, store); if (m.ok) { n++; if (rq.kind === 'exclude') excludedBy.set(F.plantId, { requestId: rq.id, text: rq.text, how: m.how }); else hit(F.plantId, rq, m.how, 'structured'); } else if (m.lacks.length && m.how.length + m.lacks.length >= m.plantKeys.length && rq.kind !== 'exclude') (lacking.get(F.plantId) || lacking.set(F.plantId, []).get(F.plantId)).push({ requestId: rq.id, lacks: m.lacks }); }
    T('structured', `${rq.id} (${rq.kind}) "${rq.text}": ${Object.keys(q).join(', ') || 'no plant-level key'}`, n);
    if (!n && Object.keys(q).length && rq.kind !== 'exclude') missing.push({ requestId: rq.id, text: rq.text, reason: 'no plant in the knowledge base has records that meet this request' });
  }
  const requireIds = intent.requests.filter((r) => r.kind === 'require' && r.query && Object.keys(r.query).some((k) => k !== 'plants' && k !== 'plantIds')).map((r) => r.id);
  const describe = (F) => { const ev = regionalEvidence(F), hs = hits.get(F.plantId) || [], nm = named.get(F.plantId) || null;
    return { plantId: F.plantId, name: F.plant.name, growthForm: F.plant.growthForm, profile: F.plant.profile, status: F.plant.status, matched: hs, matchedRequestIds: uniq(hs.map((h) => h.requestId)), named: nm,
      regional: { level: ev.level, supports: ev.supports, note: ev.note, refs: ev.refs, counts: ev.counts }, tiersSeen: F.tiersSeen, claimCount: F.claimCount, gaps: F.gaps.slice(), origin: F.origin || null, observations: F.observations.slice() }; };
  const matched = [], pool = [], outside = [], excluded = [], failedRequire = [];
  for (const F of all) {
    const hs = hits.get(F.plantId), nm = named.get(F.plantId);
    if (excludedBy.has(F.plantId) && !(nm && nm.kind === 'require')) { if (hs || nm || regionalEvidence(F).supports) excluded.push({ plantId: F.plantId, name: F.plant.name, by: excludedBy.get(F.plantId) }); continue; }
    const d = describe(F);
    if (requireIds.length && !(nm && nm.kind !== 'exclude') && !requireIds.every((id) => d.matchedRequestIds.includes(id))) { if (hs && d.regional.supports) failedRequire.push({ plantId: F.plantId, name: F.plant.name, lacksRequired: requireIds.filter((id) => !d.matchedRequestIds.includes(id)) }); continue; }
    if (nm && nm.kind !== 'exclude') matched.push({ ...d, why: 'named by the user' });
    else if (hs && d.regional.supports) matched.push(d);
    else if (hs) outside.push({ ...d, reason: d.regional.note });
    else if (d.regional.supports && !requireIds.length) pool.push(d);
  }
  T('regional gate', 'request hits with a supporting regional record / without one', matched.length); T('outside the region', 'hits known only from elsewhere: shown, not offered', outside.length); T('pool', 'other regionally supported plants available to a composition', pool.length);
  // the cap: named plants stay; then the plants meeting the most distinct requests; ties by id. A cut is reported, not hidden.
  matched.sort((a, b) => (b.named ? 1 : 0) - (a.named ? 1 : 0) || b.matchedRequestIds.length - a.matchedRequestIds.length || a.plantId.localeCompare(b.plantId));
  const cut = matched.splice(maxCandidates).map((c) => c.plantId); pool.sort((a, b) => a.plantId.localeCompare(b.plantId)); outside.sort((a, b) => a.plantId.localeCompare(b.plantId));
  const ids = [...matched, ...pool].map((c) => c.plantId);
  const structures = store.structures.map((s) => ({ id: s.id, name: s.name, pattern: s.pattern, roles: s.roles.map((r) => r.name), source: s.source, asked: structural.some((x) => x.compose.structure === s.id) }));
  // recorded recipes that hold one of the plants found, or a role the intent names: evidence of how compositions were organised, with their place
  const roleWords = intent.requests.flatMap((r) => (r.compose && r.compose.roleNames) || []).map((x) => String(x).toLowerCase());
  const recipes = store.recipes.map((r) => ({ id: r.id, name: r.name, kind: r.kind, place: r.place, members: r.members.length, roles: r.roles.map((x) => x.name), sharedPlants: uniq(r.members.map((m) => m.plantId).filter((p) => ids.includes(p))), roleHit: r.roles.map((x) => x.name).filter((n) => roleWords.includes(String(n).toLowerCase())) })).filter((r) => r.sharedPlants.length || r.roleHit.length || r.kind === 'personal_recipe')
    .map((r) => ({ ...r, use: r.place && r.place !== 'place:vancouver' && r.kind !== 'personal_recipe' ? 'composition evidence from another region: how roles were organised there; not evidence that its plants suit this site' : 'recorded composition' }));
  const observations = ids.flatMap((id) => store.observations(id).map((c) => ({ claimId: c.id, plantId: id, statement: c.statement, scope: c.context.scope, note: 'reported by the user from their own practice; not a fact about the species' })));
  return {
    intentId: intent.id, contextKey: ctx.key, regionId: region.regionId, knowledgeRevision: store.revision, method: 'deterministic structured + literal-word retrieval; no model, no embeddings',
    matched, pool, outside, excluded, failedRequire, missing, cut, structural, structures, recipes, relations: store.relationsAmong(ids).map((r) => ({ id: r.id, type: r.type, a: r.a, b: r.b, sourceId: r.source.id, evidenceStatus: r.evidenceStatus })), observations,
    couldMatchIfKnown: [...lacking].filter(([pid]) => !hits.has(pid)).map(([pid, l]) => ({ plantId: pid, name: store.plant(pid).name, lacks: uniq(l.flatMap((x) => x.lacks)), requestIds: uniq(l.map((x) => x.requestId)) })).filter((x) => regionalEvidence(plantFacts(store, x.plantId, region)).supports).slice(0, 40),
    gaps: { coreFacts: CORE_FACTS, byPlant: Object.fromEntries([...matched, ...pool].filter((c) => c.gaps.length).map((c) => [c.plantId, c.gaps])) },
    counts: { matched: matched.length, pool: pool.length, outside: outside.length, excluded: excluded.length, missing: missing.length, cut: cut.length }, trace,
    note: 'Discovery, not ranking: the order is by number of requests met and then alphabetical, only so that the result is repeatable.',
  };
}
