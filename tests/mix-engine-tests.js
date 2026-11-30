// Phase 03.1 tests of the Mix Development Engine, run in a browser on the real Main Mall data (site data 1.1) and the migrated
// knowledge seed. OFFLINE: nothing here contacts a model or any host but this server's static files (asserted in A12).
//
// What is real and what is not:
//   real          site model, cells, sun and slope values, the knowledge seed and every claim id, all engine computations
//   hypothetical  the three sample beds of the demo design, the "vancouver-demo" soil scenario, any record a test adds
//                 (each test that adds one says so); the "observed" scenario is the site as documented: soil unknown
//   fixture       interpretations of utterances (tests/fixtures/mix-intent-fixtures.json): written by hand, NOT AI
// These tests show that deterministic code does what it says. They say nothing about what a live language model would do,
// and nothing about how any plant would perform in the ground.
//
// Gates: A1 spatial read · A2 locality · A3 intent · A4 retrieval · A5 composition · A6 coverage · A7 relationships · A8 edit ·
//        A9 knowledge · A10 contract · A11 invalidation · A12 privacy / API · D01–D10 the ten diagrams of the visual guide
import { SiteModel } from '../src/site/model.js';
import { DesignWorkspace } from '../src/design/workspace.js';
import { spatialDesignOutput, summarize, validateOutput } from '../src/design/contract.js';
import { ClaudeProvider } from '../src/design/provider.js';
import * as X from '../src/mix/index.js';

const results = [];
const run = async (gate, name, fn) => { const t0 = performance.now(); try { const ev = await fn(); results.push({ gate, name, ok: true, detail: '', evidence: ev === undefined ? null : ev, ms: Math.round(performance.now() - t0) }); } catch (e) { results.push({ gate, name, ok: false, detail: String((e && e.stack && e.stack.split('\n').slice(0, 3).join(' | ')) || e), evidence: null, ms: Math.round(performance.now() - t0) }); } };
const near = (a, b, tol, what = '') => { if (!(Math.abs(a - b) <= tol)) throw new Error(`${what} expected ${b} +/- ${tol}, got ${a}`); };
const eq = (a, b, what = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
const yes = (c, what) => { if (!c) throw new Error('not true: ' + what); };
const throws = (fn, code, what = '') => { try { fn(); } catch (e) { if (code && e.code !== code) throw new Error(`${what} expected error ${code}, got ${e.code}: ${e.message}`); return e; } throw new Error(`${what} expected an error ${code || ''}, none was thrown`); };
const rejects = async (fn, code, what = '') => { try { await fn(); } catch (e) { if (code && e.code !== code) throw new Error(`${what} expected error ${code}, got ${e.code}: ${e.message}`); return e; } throw new Error(`${what} expected an error ${code || ''}, none was thrown`); };
const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => m.delete(k), size: () => m.size }; };
const tot = (a) => a.supported + a.notSupported + a.unknown;
const CLOCK = () => '2026-11-29T12:00:00Z';

// every network call of this page is counted; A12 asserts that all of them are GETs of this server's static files
const NET = { calls: [] }, realFetch = window.fetch.bind(window);
window.fetch = (u, o) => { NET.calls.push({ url: String(u), method: (o && o.method) || 'GET' }); return realFetch(u, o); };
for (const k of ['XMLHttpRequest', 'WebSocket', 'EventSource']) { const R = window[k]; window[k] = function (...a) { NET.calls.push({ url: String(a[0] || k), method: k }); return new R(...a); }; }
const beacon = navigator.sendBeacon ? navigator.sendBeacon.bind(navigator) : null; if (beacon) navigator.sendBeacon = (u, d) => { NET.calls.push({ url: String(u), method: 'BEACON' }); return beacon(u, d); };

const M = await SiteModel.load('../data/main-mall/v1.1/');
const DEMO = await (await fetch('../docs/phase-02-1/demo/main-mall-demo-context.json')).json();
const SEED = await (await fetch('../data/knowledge/seed.json')).json();
const FIX = await (await fetch('fixtures/mix-intent-fixtures.json')).json();
const REGION = await X.loadRegion(M.id, { base: '../' });
const SEED_TEXT_MARK = X.mark(SEED);
const fresh = () => { const w = new DesignWorkspace(M, { today: '2026-11-29', clock: CLOCK, scheme: 'habitat' }); w.getClassLegend('all'); return w; };
const demo = (scenario = 'vancouver-demo') => { const w = fresh(); w.importContext(X.clone(DEMO)); if (scenario !== w.activeScenarioId) w.setScenario(scenario); w.getClassLegend('all'); return w; };
const engine = async (w, o = {}) => X.createMixEngine({ workspace: w, clock: CLOCK, store: o.store || new X.KnowledgeStore(SEED, { clock: CLOCK, storage: o.storage || null, storageKey: 'k' }), region: o.region || REGION, storage: o.storage || null, adapter: o.adapter === undefined ? X.fixtureAdapter(FIX.fixtures, 'mix-intent-fixtures') : o.adapter, provider: o.provider || null });
const fx = (id) => FIX.fixtures.find((f) => f.id === id);
const uvRing = (u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => M.xy(u, v));
const midU = (id) => { let a = 1e9, b = -1e9; for (const q of M.byId.get(id).geometry.coordinates[0]) { const u = M.uv(q[0], q[1])[0]; a = Math.min(a, u); b = Math.max(b, u); } return (a + b) / 2; };
const bedAt = (w, u0, v0, u1, v1) => { const P = w.tools.preview({ type: 'createBed', ring: uvRing(u0, v0, u1, v1) }); if (P.errors.length) throw new Error('test bed: ' + P.errors[0].message); return w.tools.commit(P.id).beds[0]; };
const EV = { kind: 'assumption', date: '2026-11-20' };
const ids = (m) => m.members.map((x) => x.plantId).sort();
const SPACE = (m, gap = 0.1) => ({ type: 'batch', ops: m.members.map((x) => ({ type: 'set_parameter', memberId: x.id, field: 'spacing', value: { kind: 'edge_gap_m', valueM: gap } })) });

// shared, read-only fixtures of the run (each test that changes something makes its own workspace)
const W = demo(), E = await engine(W), S = E.session, OUT = S.out;
const WO = demo('observed'), EO = await engine(WO), SO = EO.session;
const Z0 = OUT.zones.slice().sort((a, b) => b.areaM2 - a.areaM2)[0];

// ============================================================ A1 spatial read ============================================================
await run('A1', 'all beds: the scope is the real fragments; area closes on the beds; raw ranges, evidence and unknowns are kept', () => {
  const c = S.context({ kind: 'allBeds' }), beds = OUT.beds.reduce((a, b) => a + b.areaM2, 0);
  yes(validateOutput(OUT).ok, 'the Phase 02 output is consistent'); eq([c.ok, c.closure.closed, c.fragmentCount, c.bedIds], [true, true, OUT.fragments.length, OUT.beds.map((b) => b.bedId)]); near(c.areaM2, beds, 0.002, 'scope area');
  const sun = c.fields.sunHours; near(sun.bins.reduce((a, b) => a + b.areaM2, 0) + sun.unknownAreaM2, c.areaM2, 0.01, 'sun intervals add up to the scope'); yes(sun.min < 3 && sun.max > 6, 'the scope spans shade to full sun; a mean alone would hide it');
  eq(Object.keys(sun.evidence), ['calculated']); eq([c.fields.drainage.unknownAreaM2, c.fields.drainage.knownAreaM2], [c.areaM2, 0], 'drainage is unknown on all of it'); yes(c.unknowns.some((u) => u.field === 'drainage' && u.share === 1), 'unknowns are listed');
  eq(c.hypothetical.map((h) => h.what), ['beds', 'scenario'], 'sample beds and the assumed scenario are marked'); yes(/representative day/.test(c.sun.meaning) && !/annual|year-round/.test(c.sun.meaning), 'sun is not presented as a year of measurement');
  return { scope: c.label, areaM2: c.areaM2, fragments: c.fragmentCount, closure: c.closure, sunHours: { min: sun.min, max: sun.max, mean: sun.mean, areaByInterval: sun.bins }, unknown: c.unknowns.map((u) => `${u.label} ${u.share * 100} %`), hypothetical: c.hypothetical.map((h) => h.note) };
});
await run('A1', 'bed, selected beds, zone and class group agree with Phase 02\'s own summarize()', () => {
  const b = OUT.beds[0].bedId, ev = [];
  const pairs = [[{ kind: 'bed', bedId: b }, { kind: 'bed', bedId: b }], [{ kind: 'zone', zoneId: Z0.zoneId }, { kind: 'zone', zoneId: Z0.zoneId }], [{ kind: 'classGroup', classKey: Z0.classKey }, { kind: 'classGroup', classKey: Z0.classKey }], [{ kind: 'classGroup', classKey: Z0.classKey, bedIds: [Z0.bedId] }, { kind: 'classGroup', classKey: Z0.classKey, bedIds: [Z0.bedId] }]];
  for (const [scope, target] of pairs) { const c = S.context(scope), s = summarize(OUT, target); yes(c.ok && c.closure.closed, scope.kind + ' closes'); near(c.areaM2, s.areaM2, 0.001, scope.kind + ' area'); eq([c.fields.sunHours.min, c.fields.sunHours.max], [s.numeric.sunHours.min, s.numeric.sunHours.max], scope.kind + ' sun range'); near(c.fields.sunHours.mean, s.numeric.sunHours.mean, 0.001); ev.push({ scope: c.label, kind: scope.kind, areaM2: c.areaM2, sun: [c.fields.sunHours.min, c.fields.sunHours.max], classes: c.classes.length }); }
  const two = S.context({ kind: 'selectedBeds', bedIds: [OUT.beds[0].bedId, OUT.beds[2].bedId] }); near(two.areaM2, OUT.beds[0].areaM2 + OUT.beds[2].areaM2, 0.002); eq(two.bedIds.length, 2); ev.push({ scope: two.label, kind: 'selectedBeds', areaM2: two.areaM2 });
  const all = S.context({ kind: 'allBeds' }); near(OUT.beds.reduce((a, x) => a + S.context({ kind: 'bed', bedId: x.bedId }).areaM2, 0), all.areaM2, 0.003, 'beds add up to all beds');
  return ev;
});
await run('A1', 'reading scopes, proposing and validating changes nothing in the spatial design', async () => {
  const w = demo(), before = w._snap(true), u0 = w.undoStack.length, outMark = X.mark(spatialDesignOutput(w)), e = await engine(w), s = e.session;
  for (const o of s.scopeOptions()) s.context(o.scope); s.setScope({ kind: 'bed', bedId: w.beds[1].bedId }); await s.ask(fx('F1-grasses').text); const P = s.propose(); s.keep(P.proposals[0].id); s.views(P.proposals[0].id); s.exportPalette();
  eq(w._snap(true) === before, true, 'workspace snapshot'); eq(X.mark(spatialDesignOutput(w)), outMark, 'spatial output'); eq([w.undoStack.length, w.beds.map((b) => b.revision)], [u0, DEMO.beds.map((b) => b.revision)]);
  return { scopesRead: s.scopeOptions().length, undoStepsAddedToTheDesign: 0 };
});
await run('A1', 'no beds: an explicit empty state, a way back to Spatial Design, and nothing generated; a selected lawn is not a bed', async () => {
  const w = fresh(), e = await engine(w), s = e.session, c = s.context();
  eq([c.ok, c.empty, c.reason, c.areaM2, c.fragments.length, c.back], [false, true, 'NO_BEDS', 0, 0, { stage: '02 Spatial Design', mode: 'beds' }]); eq(s.scopeOptions(), []);
  await rejects(() => s.ask(fx('F1-grasses').text), 'NO_BEDS'); const b = s.bar(); eq([b.level, b.question, b.back, b.canSend], ['empty', 'Draw a planting bed first.', { stage: '02 Spatial Design', mode: 'beds' }, false]);
  s.scopeFromSelection({ kind: 'lawn', lawnId: w.lawns[0].lawnId }); eq(s.scope, { kind: 'allBeds' }, 'a lawn carries no scope over'); eq(s.proposals.length + s.mixes.length, 0);
  return { message: c.message };
});
await run('A1', 'the site as documented ("observed" scenario): soil is unknown everywhere and stays unknown', () => {
  const c = SO.context(); eq([c.scenario.id, c.scenario.assumption], ['observed', false]);
  for (const k of ['soilMoisture', 'soilPH', 'texture', 'drainage']) { eq([c.fields[k].knownAreaM2, c.fields[k].unknownAreaM2], [0, c.areaM2], k); eq(Object.keys(c.fields[k].evidence), ['unknown'], k + ' evidence'); }
  eq(c.fields.soilPH.mean, null, 'no number is produced for an unknown field'); eq(c.hypothetical.map((h) => h.what), ['beds'], 'only the sample beds are hypothetical here');
  const m = X.summaryForModel(c); eq([m.soil.moisture, m.soil.pH, m.soil.drainage], ['unknown', 'unknown', 'unknown']); yes(JSON.stringify(m).length < 2600, 'the model summary is small: no cells are sent');
  return { unknown: c.unknowns.map((u) => `${u.label}: ${u.share * 100} %`), summaryBytes: JSON.stringify(m).length, fullSpatialOutputBytes: JSON.stringify(SO.out).length };
});
await run('A1', 'a scope that names something missing is refused, never re-aimed', () => {
  for (const [scope, code] of [[{ kind: 'bed', bedId: 'bed.999' }, 'NO_BED'], [{ kind: 'zone', zoneId: 'bed.001/nothing@rule.x' }, 'NO_ZONE'], [{ kind: 'classGroup', classKey: 'nothing@rule.x' }, 'NO_CLASS'], [{ kind: 'selectedBeds', bedIds: [] }, 'EMPTY_SCOPE'], [{ kind: 'lawn' }, 'BAD_SCOPE']]) { const c = X.buildContext(OUT, scope, REGION); eq([c.ok, c.reason, c.areaM2], [false, code, 0], JSON.stringify(scope)); throws(() => S.setScope(scope), code); }
  eq(S.scope, { kind: 'allBeds' });
});

// ============================================================ A2 locality ============================================================
await run('A2', 'the region comes from the site preset: no address is asked, none is passed in', () => {
  const src = X.createMixEngine.toString(); yes(!/address|city|location|postal/i.test(src), 'the engine entry point takes no address'); eq([REGION.siteId, REGION.regionId], [M.id, 'region:metro-vancouver']);
  const c = S.context(); eq(c.siteRegion, { siteId: M.id, regionId: 'region:metro-vancouver', label: REGION.label, sourceRefs: REGION.sourceRefs }); eq(REGION.hardiness, null, 'no hardiness zone was recorded for the site: it is not made up');
  return { label: REGION.label, origin: REGION.origin, climateSource: REGION.climate.sourceId, hardiness: REGION.hardinessNote };
});
await run('A2', 'places are tiered for this site: Metro Vancouver direct, BC / PNW regional, UK / St. Louis / Detroit elsewhere', () => {
  const P = E.store.places, t = (p) => X.tierOf(REGION, p, P);
  eq([t('place:vancouver'), t('place:city_of_vancouver'), t('place:ubc_vancouver'), t('place:bc'), t('place:pnw'), t('place:willamette_valley'), t('place:north_america'), t('place:uk'), t('place:st_louis'), t('place:detroit'), t('place:illinois'), t(null)], ['direct', 'direct', 'direct', 'regional', 'regional', 'regional', 'broader', 'elsewhere', 'elsewhere', 'elsewhere', 'elsewhere', 'none']);
  const F = X.plantFacts(E.store, 'acer-palmatum', REGION); eq(F.used.light.tier, 'regional', 'the most local light claim of Acer palmatum is regional'); yes(F.all.light.some((x) => x.tier === 'elsewhere'), 'its UK and St. Louis claims are kept, not used');
  return { acerPalmatumLight: { used: F.used.light.claimIds, tier: F.used.light.tier, notUsed: F.all.light.filter((x) => x.tier !== 'regional').map((x) => `${x.claimId} (${x.place})`) } };
});
await run('A2', 'a Detroit recipe grass meets "grasses" and is still not offered for Vancouver; a regionally listed grass is', async () => {
  await S.ask(fx('F1-grasses').text); const R = S.retrieveNow(), out = R.outside.map((c) => c.plantId), m = R.matched.map((c) => c.plantId);
  yes(out.includes('taxon:sporobolus-heterolepis') && out.includes('taxon:deschampsia-cespitosa-goldtau'), 'Detroit grasses are found and set aside'); yes(m.includes('deschampsia-cespitosa') && !m.includes('taxon:deschampsia-cespitosa-goldtau'), 'the species listed by Grow Green Guide is offered; the Detroit cultivar is not merged with it');
  const d = R.outside.find((c) => c.plantId === 'taxon:sporobolus-heterolepis'); eq([d.regional.supports, d.regional.level], [false, 'none']);
  const P = S.propose(); for (const mix of P.proposals) for (const x of mix.members) yes(!x.plantId.startsWith('taxon:'), 'no Detroit-only taxon in a proposal');
  const rec = R.recipes.find((r) => r.id === 'system:mix.B-matrix'); yes(!rec || /another region/.test(rec.use), 'a Detroit recipe is composition evidence only');
  return { metByRequest: R.matched.length + R.outside.length, offered: R.matched.length, setAsideAsOutsideTheRegion: R.outside.length, example: { plant: d.name, reason: d.reason } };
});
await run('A2', 'a survey mention or co-listing is not suitability; an origin is not suitability; a non-native plant with regional records is allowed', () => {
  const ev = (id) => X.regionalEvidence(X.plantFacts(E.store, id, REGION));
  const fuchsia = ev('cand:fuchsia-magellanica'), camas = ev('camassia-leichtlinii'), katsura = ev('cercidiphyllum-japonicum'), rubus = ev('rubus-spectabilis');
  eq([fuchsia.level, fuchsia.supports], ['mention_only', false]); eq([rubus.supports], [false], 'a candidate with survey reasons only'); eq([camas.level, camas.supports], ['origin_only', false], 'native in BC, nothing else recorded');
  eq([E.store.plant('cercidiphyllum-japonicum').originStatus, katsura.level, katsura.supports], ['non-native', 'inventory', true]);
  const co = E.store.relationsAmong(['vaccinium-ovatum', 'gaultheria-shallon']).find((r) => r.type === 'co_listed'); yes(co && co.source.id.startsWith('survey'), 'the co-listing exists as a record');
  eq(S.preview({ knowledge: { type: 'add_preference', preference: { text: 'x', kind: 'prefer', scope: 'personal' } } }).errors[0].code, 'NEEDS_CONSENT');
  return { fuchsia: fuchsia.note, camas: camas.note, katsura: katsura.note };
});
await run('A2', 'regional records are shown with their sources; hardiness is not compared without a site zone; a listing is not a clearance', async () => {
  await S.ask(fx('F1-grasses').text); const m = S.propose().proposals[0], rows = [];
  for (const c of m.validation.checks.filter((k) => k.kind === 'region_evidence')) { eq(c.state, 'supported'); yes(c.refs.length > 0, 'refs'); for (const id of c.refs) { const cl = E.store.claim(id); yes(cl && cl.source.id, id); } rows.push({ member: m.members.find((x) => x.id === c.memberId).plantName, level: c.note.split(':')[0], sources: [...new Set(c.refs.map((id) => E.store.claim(id).source.id))], url: (E.store.claim(c.refs[0]).source.url || null) }); }
  yes(m.validation.checks.filter((k) => k.kind === 'region_hardiness').every((c) => c.state === 'unknown'), 'no site zone recorded: unknown, not pass');
  const lst = m.validation.checks.filter((k) => k.kind === 'no_listed_restriction'); yes(lst.every((c) => c.state !== 'supported' || /not a legal clearance/.test(c.note)), 'the wording never reads as clearance');
  return rows;
});
await run('A2', 'another region gives another answer from the same records (nothing about Vancouver is hard-coded)', () => {
  const uk = X.clone(REGION); uk.regionId = 'region:test-uk'; uk.places.tiers = { direct: ['place:uk'], regional: [], broader: ['place:global'] };
  const st = new X.KnowledgeStore(SEED, { clock: CLOCK }), F = X.plantFacts(st, 'acer-palmatum', uk), V = X.plantFacts(st, 'acer-palmatum', REGION);
  eq([F.used.light.tier, F.used.heightM.tier], ['direct', 'direct']); yes(F.used.light.claimIds.every((id) => st.claim(id).place === 'place:uk')); yes(JSON.stringify(F.used.light.claimIds) !== JSON.stringify(V.used.light.claimIds));
  eq(X.regionalEvidence(X.plantFacts(st, 'deschampsia-cespitosa', uk)).supports, false, 'a Metro Vancouver listing does not support a UK site');
  return { ukLight: F.light, vancouverLight: V.light };
});

// ============================================================ A3 intent ============================================================
const PATHS = {};
await run('A3', 'three hand-written interpretations on the same site and scope give three different sets of members', async () => {
  const ev = {};
  for (const id of ['F1-grasses', 'F2-pollinators', 'F4-shade', 'F3-tree-line']) { const e = await engine(W), it = await e.session.ask(fx(id).text); eq([it.status, it.method, it.originalText], ['interpreted', 'test_fixture', fx(id).text]); yes(/not AI/.test(it.label)); const P = e.session.propose(); P.s = e.session; PATHS[id] = P; yes(P.proposals.length >= 1, id + ' gives a proposal'); ev[id] = P.proposals.map((m) => `${m.name}: ${m.members.map((x) => x.plantName.split(' ').slice(0, 2).join(' ')).join(', ')}`); }
  const a = ids(PATHS['F1-grasses'].proposals[0]), b = ids(PATHS['F2-pollinators'].proposals[0]), c = ids(PATHS['F4-shade'].proposals[0]);
  yes(JSON.stringify(a) !== JSON.stringify(b) && JSON.stringify(b) !== JSON.stringify(c) && JSON.stringify(a) !== JSON.stringify(c), 'members differ'); eq(PATHS['F1-grasses'].contextKey, PATHS['F2-pollinators'].contextKey, 'same scope');
  return ev;
});
await run('A3', 'one user, one preference: no role to choose, no weighting between parties, no questionnaire', async () => {
  const schema = JSON.stringify(X.INTERPRETATION_SCHEMA); yes(!/stakeholder|client|maintenance|\bpersona\b|weight|priority|score/i.test(schema), 'the interpretation schema has no party and no weight');
  const it = await S.ask(fx('F2-pollinators').text); yes(!('role' in it) && !('weights' in it) && !('profile' in it)); eq(X.REQUEST_KINDS, ['prefer', 'require', 'exclude', 'open']);
  eq(it.requests.find((r) => r.text === 'naturalistic').kind, 'open', 'a word with no checkable reading stays open, and is shown');
});
await run('A3', 'an open idea with no interpretation stays the user\'s words: one open request, a literal word search, no invented query', async () => {
  const e = await engine(W, { adapter: null }), it = await e.session.ask('Something that feels like a west coast forest edge.');
  eq([it.status, it.method, it.requests.length, it.requests[0].kind, it.requests[0].query, it.open], ['uninterpreted', 'none', 1, 'open', null, true]); eq(it.requests[0].text, 'Something that feels like a west coast forest edge.');
  const R = e.session.retrieveNow(), step = R.trace.find((t) => t.step === 'literal words'); yes(step && /not interpreted/.test(step.detail)); yes(R.matched.every((c) => c.matched.every((h) => h.by === 'literal_words')));
  const viaFixture = await S.ask('Something that feels like a west coast forest edge.'); eq(viaFixture.status, 'uninterpreted', 'the fixture adapter does not guess at an utterance it does not hold');
  return { trace: step.detail, hits: R.matched.length };
});
await run('A3', 'no preference at all, and a first-time user: nothing is remembered, nothing is assumed, the pool is offered as it is', async () => {
  const e = await engine(W), s = e.session; eq([e.store.preferences().length, e.store.events.length, s.personal().length, s.bar().firstTime, s.bar().preferenceNote, s.bar().palette], [0, 0, 0, true, 'No preference yet', 'My mixes · empty']);
  const it = await s.ask(''); eq([it.status, it.requests.length, it.open, it.rememberedCount], ['empty', 0, true, 0]); const P = s.propose(); yes(P.proposals.length >= 1); yes(P.proposals.every((m) => m.members.every((x) => x.why.fromPool)), 'every member comes from the regional pool; none is said to meet a request');
  yes(!SEED.claims.some((c) => c.field === 'preference') && e.store.preferences().length === 0, 'survey records are not preferences of this user');
  return { proposalsFromThePool: P.proposals.map((m) => m.name) };
});
await run('A3', 'a malformed interpretation is refused whole', async () => {
  const bad = [{ requests: [{ text: 'x', kind: 'maybe' }] }, { requests: [{ text: '', kind: 'prefer' }] }, { requests: [{ text: 'x', kind: 'open', query: { forms: ['grass'] } }] }, { requests: [{ text: 'x', kind: 'prefer', weight: 3 }] }, { requests: [{ text: 'x', kind: 'prefer', query: { plants: ['salal'] } }] }, { stakeholders: [], requests: [] }];
  for (const b of bad) await rejects(() => S.ask({ text: 'x', interpretation: b }), 'BAD_INTERPRETATION', JSON.stringify(b));
  const it = await S.ask({ text: 'tall things', interpretation: { requests: [{ text: 'tall things', kind: 'prefer', query: { heightM: { min: 1 }, mood: 'calm' } }] } }); eq(it.unread, [{ requestId: 'rq1', key: 'query.mood', note: 'no reader for this key; kept, not used' }], 'an unknown key is kept and reported'); eq(it.method, 'manual');
});

// ============================================================ A4 retrieval ============================================================
await run('A4', 'every hit carries real plant and claim ids and how it was found', async () => {
  await S.ask(fx('F1-grasses').text); const R = S.retrieveNow(); let n = 0;
  for (const c of R.matched) { yes(E.store.plant(c.plantId), c.plantId); for (const h of c.matched) for (const w of h.how) for (const id of w.claimIds) { const cl = E.store.claim(id); yes(cl && cl.subjects.includes(c.plantId), `${id} belongs to ${c.plantId}`); n++; } yes(c.regional.refs.every((id) => E.store.claim(id)), 'regional refs resolve'); }
  eq([R.knowledgeRevision, R.regionId, R.intentId], [E.store.revision, 'region:metro-vancouver', S.intent.id]); yes(R.trace.length >= 5 && /no model/.test(R.method));
  const k = R.matched.find((c) => c.plantId === 'calamagrostis-x-acutiflora-karl-foerster');
  return { claimRefsChecked: n, trace: R.trace, example: { plant: k.name, how: k.matched.map((h) => `${h.text}: ${h.how.map((w) => w.detail).join('; ')}`) } };
});
await run('A4', 'two inputs retrieve different knowledge, and what was not found is said', async () => {
  await S.ask(fx('F1-grasses').text); const a = S.retrieveNow(); await S.ask(fx('F2-pollinators').text); const b = S.retrieveNow();
  const A = a.matched.map((c) => c.plantId), B = b.matched.map((c) => c.plantId); yes(A.some((x) => !B.includes(x)) && B.some((x) => !A.includes(x)), 'each finds plants the other does not');
  await S.ask(fx('F7-not-held').text); const c = S.retrieveNow(); eq(c.matched.length, 0); yes(c.outside.length > 0 && c.outside.every((x) => x.growthForm === 'bulb'), 'bulbs exist only in the Detroit plans'); yes(c.missing.some((m) => m.text === 'nitrogen fixers'), 'nitrogen fixers: nothing held');
  const P = S.propose(); eq(P.proposals.length, 0, 'no mix is invented'); yes(P.notProposed.length > 0);
  const it = await S.ask({ text: 'with hakonechloa', interpretation: { requests: [{ text: 'with hakonechloa', kind: 'require', query: { plants: [{ name: 'Hakonechloa macra' }] } }] } }); const d = S.retrieveNow(); eq(d.missing.map((m) => [m.name, m.canAdd]), [['Hakonechloa macra', true]]); void it;
  return { onlyInGrasses: A.filter((x) => !B.includes(x)).slice(0, 5), onlyInPollinators: B.filter((x) => !A.includes(x)).slice(0, 5), notHeld: c.missing.map((m) => `${m.text}: ${m.reason}`), bulbsOutsideTheRegion: c.outside.length, notProposed: P.notProposed.map((n) => `${n.name}: ${n.reason}`) };
});
await run('A4', 'require and exclude are kept: a named plant is taken along, an excluded one is left out and listed', async () => {
  await S.ask(fx('F5-names').text); const R = S.retrieveNow(); yes(R.matched.some((c) => c.plantId === 'gaultheria-shallon' && c.named && c.named.kind === 'require')); eq(R.excluded.map((x) => x.plantId), ['achillea-millefolium']);
  const P = S.propose(); yes(P.proposals.length > 0); for (const m of P.proposals) { yes(m.members.some((x) => x.plantId === 'gaultheria-shallon'), m.name + ' holds the named plant'); yes(!m.members.some((x) => x.plantId === 'achillea-millefolium'), m.name + ' leaves the excluded plant out'); }
});
await run('A4', 'the result is capped for a later model call, and a cut is listed, not hidden', async () => {
  await S.ask(fx('F1-grasses').text); const R = S.retrieveNow({ maxCandidates: 5 }); eq([R.matched.length, R.counts.cut > 0, R.cut.length], [5, true, R.counts.cut]); yes(R.cut.every((id) => E.store.plant(id)));
  const full = S.retrieveNow(); yes(full.matched.length <= 24 && full.cut.length === 0); yes(JSON.stringify({ ...full, trace: undefined }).length < 120000, 'a retrieval result stays small');
});

// ============================================================ A5 composition ============================================================
await run('A5', 'two or more distinct design paths where the data supports them: roles, members, weight basis, pattern; no ranking', () => {
  const P = PATHS['F1-grasses']; yes(P.proposals.length >= 2); const [a, b] = P.proposals; yes(a.structureRef.id !== b.structureRef.id && JSON.stringify(ids(a)) !== JSON.stringify(ids(b)), 'structure and members differ');
  for (const m of P.proposals) { eq([m.method, m.weightBasis, m.proposal.order, m.revision], ['deterministic_prototype', 'relative_count', 'not_ranked', 1]); yes(m.members.every((x) => x.role && x.roleId && X.isNum(x.weight) && x.parameterBasis.some((p) => p.field === 'weight' && p.kind === 'design_assumption')), 'every weight states that it is a design assumption'); yes(['area_fill', 'row'].includes(m.placementRules.pattern)); }
  eq([P.order, P.label], ['not_ranked', 'Deterministic prototype · not AI']); const flat = JSON.stringify(P.proposals); yes(!/"(score|rank|rating|suitability)":\s*[0-9]/.test(flat), 'no score in a proposal'); eq(P.s.card(a.id).rank, null);
  return P.proposals.map((m) => ({ name: m.name, structure: m.structureRef.id, source: m.structureRef.source.locator, pattern: m.placementRules.pattern, status: m.proposal.status, members: m.members.map((x) => `${x.role}: ${x.plantName} (w ${x.weight})`) }));
});
await run('A5', 'a role nobody can fill stays open with what is missing; a structure with no data is not proposed', () => {
  const P = PATHS['F1-grasses'], m = P.proposals.find((x) => x.structureRef.id === 'struct:matrix-based'); eq(m.proposal.status, 'partial'); const f = m.proposal.openRoles.find((r) => r.roleId === 'filler'); yes(f && /lifespan or self-seeding/.test(f.reason));
  const tm = P.notProposed.find((n) => n.structureId === 'struct:true-meadow'); yes(tm && tm.openRoles.length === 4, 'true meadow: all four roles need knowledge the base does not hold'); yes(!P.proposals.some((x) => x.structureRef.id === 'struct:true-meadow'));
  return { open: m.proposal.openRoles.map((r) => `${r.name}: ${r.reason}`), notProposed: P.notProposed.map((n) => `${n.name}: ${n.reason}`) };
});
await run('A5', 'the counter-example to a matrix machine: a row of one species, no layers forced, and not placement-ready without a line', () => {
  const P = PATHS['F3-tree-line']; yes(P.proposals.length >= 2, 'one alternative per tree that fits'); const ev = [];
  for (const m of P.proposals) { eq([m.members.length, m.placementRules.pattern, m.structureRef.id, m.proposal.status, m.validation.readiness], [1, 'row', 'struct:single-species-row', 'complete', 'draft']); eq(E.store.plant(m.members[0].plantId).growthForm, 'tree'); yes(m.validation.blockers.some((b) => /centre line/.test(b))); yes(!m.members.some((x) => /matrix|emergent/i.test(x.role))); ev.push(`${m.members[0].plantName}: ${m.validation.blockers.join('; ')}`); }
  return ev;
});
await run('A5', 'weights follow the stated assumptions A-W1 and A-W2, and fall back openly when a radius is unknown', () => {
  const m = PATHS['F1-grasses'].proposals.find((x) => x.structureRef.id === 'struct:matrix-based'), st = E.store.structure('struct:matrix-based'), roles = [...new Set(m.members.map((x) => x.roleId))];
  const e = (rid) => X.EMPHASIS_SHARE[st.roles.find((r) => r.id === rid).emphasis], T = roles.reduce((a, r) => a + e(r), 0), raw = m.members.map((x) => (e(x.roleId) / T / m.members.filter((y) => y.roleId === x.roleId).length) / (Math.PI * x.radiusM * x.radiusM)), k = 100 / raw.reduce((a, b) => a + b, 0);
  m.members.forEach((x, i) => near(x.weight, raw[i] * k, 0.011, x.plantName)); near(m.members.reduce((a, x) => a + x.weight, 0), 100, 0.05);
  const fb = PATHS['F2-pollinators'].proposals.find((x) => x.members.some((y) => y.radiusM === null)); yes(fb, 'a mix with an unknown radius exists'); yes(fb.members.every((x) => /cover shares stand in/.test(x.parameterBasis.find((p) => p.field === 'weight').note)), 'the fallback is stated on every member');
  return { matrix: m.members.map((x) => ({ plant: x.plantName, role: x.role, coverShare: x.targetCoverShare, radiusM: x.radiusM, weight: x.weight })), fallback: fb.members.map((x) => `${x.plantName}: r ${x.radiusM} -> w ${x.weight}`) };
});
await run('A5', 'the composer is open: a structure the intent proposes itself is used as given', async () => {
  await S.ask(fx('F6-own-structure').text); const P = S.propose(); eq(P.proposals.length, 1); const m = P.proposals[0]; eq([m.structureRef.proposed, m.structureRef.name, [...new Set(m.members.map((x) => x.role))]], [true, 'Carpet and accents', ['Evergreen carpet', 'Tall flowering accents']]);
  for (const x of m.members) { const F = X.plantFacts(E.store, x.plantId, REGION); if (x.roleId === 'carpet') yes(F.evergreen === true && x.heightM <= 0.7, x.plantName); else yes(F.floweringMonths && x.heightM >= 0.7, x.plantName); }
  await rejects(() => S.ask({ text: 'x', interpretation: { requests: [{ text: 'x', kind: 'prefer', compose: { structure: 'struct:nothing' } }] } }).then(() => S.propose()), 'NO_STRUCTURE');
  return m.members.map((x) => `${x.role}: ${x.plantName}`);
});
await run('A5', 'every member says why it is there, with claim ids', () => {
  for (const P of Object.values(PATHS)) for (const m of P.proposals) for (const x of m.members) { yes(x.why && x.why.role.length > 0 && x.why.regional.supports, x.plantName); for (const b of x.why.role) for (const id of b.claimIds) yes(E.store.claim(id), id); for (const id of x.claimRefs) yes(E.store.claim(id), id); }
  const x = PATHS['F1-grasses'].proposals[0].members[0]; return { member: x.plantName, role: x.role, because: x.why.role.map((b) => b.detail), requestsMet: x.why.requests.map((r) => r.text), regional: x.why.regional.note };
});

// ============================================================ A6 coverage ============================================================
await run('A6', 'coverage is computed on fragments, per member and per field, and always closes; a mean would give a different answer', () => {
  const c = S.context(), m = PATHS['F1-grasses'].proposals.find((x) => x.structureRef.id === 'struct:matrix-based'), v = PATHS['F1-grasses'].s.views(m.id).conditions, rows = [];
  for (const x of v.members) { near(tot(x.combined), c.areaM2, 0.01, x.name + ' combined'); yes(x.closes); for (const k of ['light', 'moisture']) near(tot(x.fields[k].area), c.areaM2, 0.01, `${x.name} ${k}`); rows.push({ member: x.name, light: x.fields.light.area, moisture: x.fields.moisture.area, combined: x.combined }); }
  const sun = c.fields.sunHours, full = v.members.find((x) => JSON.stringify(x.fields.light.rule.value) === JSON.stringify([{ min: 6, max: null }])); yes(full, 'a full-sun-only member is in the mix');
  near(full.fields.light.area.supported, sun.bins.find((b) => b.from === 6).areaM2, 0.01, 'supported = the area with >= 6 h'); yes(sun.mean >= 3 && sun.mean < 6, 'the mean alone says part shade'); yes(full.fields.light.area.supported > 0 && full.fields.light.area.notSupported > 0, 'neither all nor nothing');
  return { scopeM2: c.areaM2, meanSunHours: sun.mean, areaByInterval: sun.bins, fullSunMember: { name: full.name, light: full.fields.light.area, answerFromTheMeanAlone: 'not supported anywhere' }, rows };
});
await run('A6', 'unknown real soil stays unknown: on the site as documented no member is "supported", and light is still computed', async () => {
  await SO.ask(fx('F1-grasses').text); const m = SO.propose().proposals[0], c = SO.context(), v = SO.views(m.id).conditions;
  for (const x of v.members) { eq([x.fields.moisture.area.unknown, x.fields.moisture.state], [c.areaM2, 'unknown'], x.name); eq(x.combined.supported, 0, x.name + ' is nowhere "supported"'); near(tot(x.fields.light.area), c.areaM2, 0.01); yes(x.fields.light.area.unknown === 0, 'light is known'); eq(Object.keys(x.fields.moisture.unknownBecause), ['site value unknown']); }
  eq([v.mix.allMembers.area.supported, v.mix.anyMember.area.supported], [0, 0]); eq(m.validation.fit.established, false); eq(m.validation.hypothetical.map((h) => h.what), ['beds']);
  return { scenario: c.scenario.id, members: v.members.map((x) => ({ name: x.name, light: x.fields.light.area, moisture: x.fields.moisture.area, combined: x.combined })), mix: v.mix };
});
await run('A6', 'union, intersection and "every role" are three different, labelled answers; each closes', () => {
  const m = PATHS['F1-grasses'].proposals.find((x) => x.structureRef.id === 'struct:matrix-based'), f = m.validation.fit, a = S.context().areaM2;
  for (const k of ['anyMember', 'allMembers', 'everyRole']) near(tot(f[k]), a, 0.01, k); yes(f.anyMember.supported >= f.everyRole.supported && f.everyRole.supported >= f.allMembers.supported, 'union >= every role >= intersection'); yes(f.anyMember.supported > f.allMembers.supported, 'they differ on this scope');
  yes(/union/.test(f.labels.anyMember) && /intersection/.test(f.labels.allMembers) && /necessary, not sufficient/.test(f.labels.everyRole)); eq(f.established, false); yes(m.validation.checks.find((c) => c.kind === 'mix_any_member').note.includes('one suited plant does not make the mix suited'));
  return { areaM2: a, anyMember: f.anyMember, everyRole: f.everyRole, allMembers: f.allMembers };
});
await run('A6', 'one class can take several mixes, and one mix spans several classes: a class is not a prescription', async () => {
  const e = await engine(W), s = e.session, cls = { kind: 'classGroup', classKey: Z0.classKey }; s.setScope(cls); await s.ask(fx('F1-grasses').text); const P = s.propose(); yes(P.proposals.length >= 2, 'several mixes for one class');
  const k1 = s.keep(P.proposals[0].id), k2 = s.keep(P.proposals[1].id); eq([k1.scope, k2.scope], [cls, cls]); eq(s.palette.length, 2);
  const whole = PATHS['F1-grasses'].proposals[0], by = PATHS['F1-grasses'].s.views(whole.id).conditions.members[0].byClass; yes(Object.keys(by).length >= 3, 'one mix read across several classes'); near(Object.values(by).reduce((a, x) => a + tot(x), 0), S.context().areaM2, 0.02);
  return { classId: Z0.classId, mixesOnThatClass: [k1.name, k2.name], classesUnderOneMix: Object.keys(by).length };
});
await run('A6', 'a stated condition moves area from unknown to known, in the hypothetical scenario and only there (drainage record added by this test)', async () => {
  const w = demo(), e = await engine(w), s = e.session, bed = w.beds[0].bedId; s.setScope({ kind: 'bed', bedId: bed });
  const mix = s.create({ name: 'A6 pair', members: [{ plant: { id: 'polystichum-munitum' }, role: 'a', weight: 1 }, { plant: { id: 'gaultheria-shallon' }, role: 'b', weight: 1 }] }), before = s.views(mix.id).conditions;
  w.applyRecord({ values: { 'soilCharacteristics.drainage': 'well' }, evidence: EV, extentIds: ['all'], note: 'TEST: hypothetical drainage for A6' }); const rep = s.refresh(); eq(rep[0].stale, true); s.revalidate(); const after = s.views(mix.id).conditions;
  const d0 = before.members[0].fields.drainage, d1 = after.members[0].fields.drainage; eq([d0.area.unknown > 0, d1.area.unknown], [true, 0]); yes(after.members[0].combined.unknown < before.members[0].combined.unknown, 'less is unknown'); yes(after.hypothetical.some((h) => h.what === 'scenario'), 'still marked hypothetical');
  return { bed, before: before.members.map((x) => ({ name: x.name, drainage: x.fields.drainage.area, combined: x.combined })), after: after.members.map((x) => ({ name: x.name, drainage: x.fields.drainage.area, combined: x.combined })), mixAfter: after.mix.allMembers.area };
});

await run('A6', 'soil pH is compared only against a numeric range a claim states; the words "acidic" and "alkaline" alone are never turned into a pass or a fail', () => {
  const st = new X.KnowledgeStore(SEED, { clock: CLOCK }), rule = (id) => X.nicheRules(X.plantFacts(st, id, REGION)).find((r) => r.check === 'ph') || null;
  const yarrow = rule('achillea-millefolium'); eq(yarrow.value, [{ min: 6, max: 8 }], 'USDA PLANTS states pH 6.0–8.0 for yarrow'); yes(/pH 6\.0–8\.0/.test(st.claim(yarrow.claimRefs[0]).statement), 'the range is the claim\'s own');
  eq([X.testRule(yarrow, 6.5), X.testRule(yarrow, 6), X.testRule(yarrow, 8), X.testRule(yarrow, 5.9), X.testRule(yarrow, null)], ['supported', 'supported', 'supported', 'not_supported', 'unknown']);
  yes(X.plantFacts(st, 'vaccinium-ovatum', REGION).all.soil.some((x) => x.value.includes('acidic')), 'a source describes it for acid soil'); eq(rule('vaccinium-ovatum'), null, 'tagged acidic, no numbers: described, not compared');
  const c = S.context(), cov = X.coverage(X.nicheRules(X.plantFacts(st, 'vaccinium-ovatum', REGION)), c); eq(cov.fields.ph.state, 'not_applicable');
  return { yarrow: { rule: yarrow.value, claim: yarrow.claimRefs[0], at6_5: 'supported' }, huckleberry: 'soil words only: not compared' };
});

// ============================================================ A7 relationships ============================================================
await run('A7', 'recorded, derived and planned relations are kept apart; a co-listing is never called companionship', async () => {
  const e = await engine(W), s = e.session, mix = s.create({ name: 'A7 understorey', members: ['vaccinium-ovatum', 'gaultheria-shallon', 'polystichum-munitum', 'acer-palmatum'].map((id, i) => ({ plant: { id }, role: i < 3 ? 'ground' : 'canopy', weight: 1 })) }), R = s.views(mix.id).relationships;
  yes(R.edges.every((x) => ['recorded', 'derived', 'design_proposal'].includes(x.basis) && x.refs.length > 0), 'every edge has a basis and refs'); const co = R.edges.find((x) => x.kind === 'co_listed'); yes(co && /not co-planting and not compatibility/.test(co.caution) && co.sourceId.startsWith('survey'));
  const model = R.edges.filter((x) => x.unverifiedAssertion); yes(model.length >= 1 && model.every((x) => /unverified assertion/.test(x.caution)), 'records an earlier model wrote are labelled as unverified assertions'); eq(R.counts.unverifiedAssertions, model.length);
  yes(!R.edges.some((x) => /compatib|facilitat|synerg/i.test(x.kind)), 'no edge kind claims compatibility'); for (const x of R.edges.filter((k) => k.basis === 'recorded')) yes(e.store.relationList.some((r) => r.id === x.refs[0]) || e.store.recipes.some((r) => r.id === x.refs[0]), 'a recorded edge points at a record');
  yes(R.outsideCompanions.length > 0, 'companions a source names that are not entities are kept, not turned into edges');
  return { counts: R.counts, recorded: R.edges.filter((x) => x.basis === 'recorded').map((x) => ({ kind: x.kind, source: x.sourceId, status: x.evidenceStatus, caution: x.caution })), derived: R.edges.filter((x) => x.basis === 'derived').slice(0, 4).map((x) => x.statement) };
});
await run('A7', 'niche overlap and flowering sequence are computed from comparable, known fields only, with the claims used', async () => {
  const e = await engine(W), s = e.session, mix = s.create({ name: 'A7 derived', members: ['carex-testacea', 'deschampsia-cespitosa', 'camassia-leichtlinii', 'echinacea-purpurea-magnus'].map((id) => ({ plant: { id }, role: 'r', weight: 1 })) }), R = s.views(mix.id).relationships, by = (a, b, kind) => R.edges.find((x) => x.kind === kind && x.memberRefs.includes(a) && x.memberRefs.includes(b));
  const m = Object.fromEntries(mix.members.map((x) => [x.plantId, x.id])), differs = by(m['carex-testacea'], m['deschampsia-cespitosa'], 'niche_differs'); yes(differs && differs.fields.find((f) => f.check === 'light').shares === false, 'full sun only against part sun only: no shared light');
  yes(by(m['carex-testacea'], m['echinacea-purpurea-magnus'], 'shared_niche'), 'both full sun'); yes(!R.edges.some((x) => x.basis === 'derived' && x.memberRefs.includes(m['camassia-leichtlinii'])), 'a member with no comparable claim has no derived edge');
  for (const x of R.edges.filter((k) => k.basis === 'derived')) { yes(x.method && x.caution, 'method and caution'); for (const id of x.refs) yes(e.store.claim(id), id); }
  const seq = R.edges.find((x) => x.kind === 'flowering_sequence'); yes(seq && seq.union.length > Math.max(seq.a.length, seq.b.length)); yes(/not evidence of compatibility/.test(differs.caution));
  return { nicheDiffers: differs.statement, floweringSequence: seq.statement, coarse: seq.coarse };
});
await run('A7', 'nothing recorded and nothing comparable: no edge is drawn; a Detroit recipe pair is evidence from elsewhere', async () => {
  const e = await engine(W), s = e.session; e.store.apply({ type: 'add_plant', plant: { name: 'Testplant alpha' } }); e.store.apply({ type: 'add_plant', plant: { name: 'Testplant beta' } });
  const empty = s.create({ name: 'A7 nothing', members: [{ plant: { id: 'my:testplant-alpha' }, role: 'a', weight: 1 }, { plant: { id: 'my:testplant-beta' }, role: 'b', weight: 1 }] }), R0 = s.views(empty.id).relationships; eq([R0.edges.length, /nothing is drawn/.test(R0.note)], [0, true]);
  const rec = e.store.recipes.find((r) => r.id === 'system:mix.B-matrix'), two = rec.members.slice(0, 2).map((x) => x.plantId), det = s.create({ name: 'A7 Detroit pair', members: two.map((id) => ({ plant: { id }, role: 'r', weight: 1 })) }), R1 = s.views(det.id).relationships, sr = R1.edges.find((x) => x.kind === 'same_recipe');
  yes(sr && sr.tier === 'elsewhere' && /not that the two suit this site/.test(sr.caution)); yes(det.validation.checks.filter((c) => c.kind === 'region_evidence').every((c) => c.state === 'unknown'), 'membership of a Detroit recipe gives no regional support');
  return { detroitPair: two, edge: sr.statement, caution: sr.caution };
});
await run('A7', 'the season view shows recorded months per source; a month without a record is "no record"', () => {
  const m = PATHS['F1-grasses'].proposals[0], se = PATHS['F1-grasses'].s.views(m.id).season; eq(se.rows.length, m.members.length); yes(se.rows.every((r) => r.flowering === null || r.flowering.length === 12));
  for (const r of se.rows.filter((x) => x.known)) { yes(r.claimIds.every((id) => E.store.claim(id))); yes(r.bySource.length >= 1); } yes(/never "does not flower"/.test(se.note)); eq(se.perMonth.length, 12);
  near(se.monthsWithFlowering.length + se.monthsWithoutRecordedFlowering.length, 12, 0);
  return { rows: se.rows.map((r) => ({ name: r.name, months: r.floweringMonths, resolution: r.resolution, tier: r.tier, evergreen: r.evergreen })), monthsWithFlowering: se.monthsWithFlowering, unknownFor: se.floweringUnknownFor };
});

// ============================================================ A8 edit ============================================================
await run('A8', 'replace, add, remove, role and weight: each changes one thing and leaves the other members exactly as they were', async () => {
  const e = await engine(W), s = e.session; await s.ask(fx('F1-grasses').text); const k = s.keep(s.propose().proposals.find((x) => x.structureRef.id === 'struct:matrix-based').id), B = k.members[1], others = () => JSON.stringify(s.mix(k.id).members.filter((x) => x.id !== B.id).map(({ why, ...x }) => x)), o0 = others();
  const alt = s.proposalInfo && k.proposal.alternates.matrix[0]; yes(alt, 'an alternate for the matrix role exists');
  const pre = s.preview({ mixId: k.id, edit: { type: 'replace_member', memberId: B.id, plant: { id: alt } }, expectRevision: 1 }); eq([pre.ok, pre.mix.toRevision, s.mix(k.id).revision, s.mix(k.id).members[1].plantId], [true, 2, 1, B.plantId], 'a preview changes nothing');
  const r = s.apply({ mixId: k.id, edit: { type: 'replace_member', memberId: B.id, plant: { id: alt } }, expectRevision: 1 }), n = s.mix(k.id).members[1]; eq([n.id, n.plantId, n.role, n.weight, s.mix(k.id).revision], [B.id, alt, B.role, B.weight, 2]); eq(others(), o0, 'the untouched members are identical'); yes(r.recomputed.coverageReused >= k.members.length - 1, 'coverage of untouched members is reused, not recomputed');
  s.apply({ mixId: k.id, edit: { type: 'set_weight', memberId: B.id, weight: 12 } }); eq([s.mix(k.id).members[1].weight, s.mix(k.id).members[1].parameterBasis.find((p) => p.field === 'weight').kind], [12, 'user_selected']);
  s.apply({ mixId: k.id, edit: { type: 'set_role', memberId: B.id, role: 'Accent grass' } }); s.apply({ mixId: k.id, edit: { type: 'add_member', plant: { name: 'Lavandula angustifolia' }, role: 'Scent', weight: 3 } }); const added = s.mix(k.id).members.at(-1); eq([added.plantId, added.role, added.weight], ['lavandula-angustifolia', 'Scent', 3]);
  s.apply({ mixId: k.id, edit: { type: 'remove_member', memberId: added.id } }); eq([s.mix(k.id).members.length, s.mix(k.id).revision, s.mix(k.id).members.some((x) => x.id === added.id)], [k.members.length, 6, false]); eq(others(), o0, 'still identical after five edits');
  s.apply({ mixId: k.id, edit: { type: 'add_member', plant: { id: 'geranium-rozanne' }, role: 'x', weight: 1 } }); yes(s.mix(k.id).members.at(-1).id !== added.id, 'a removed member\'s id is not reused');
  return { replaced: `${B.plantName} -> ${n.plantName}`, kept: pre.mix.preserved, history: s.mix(k.id).history.map((h) => `r${h.revision}: ${h.op}`) };
});
await run('A8', 'preview, apply, undo, redo; an invalid or out-of-date edit is refused whole', async () => {
  const e = await engine(W), s = e.session; await s.ask(fx('F1-grasses').text); const k = s.keep(s.propose().proposals[0].id), snap = () => JSON.stringify(s.mix(k.id)), s0 = snap(), m1 = k.members[0].id, m2 = k.members[1].id;
  s.apply({ mixId: k.id, edit: { type: 'set_weight', memberId: m1, weight: 7 } }); const s1 = snap(); yes(s1 !== s0); eq(s.undo().undone, 'set_weight'); eq(snap(), s0, 'undo restores the mix exactly'); eq(s.redo().redone, 'set_weight'); eq(snap(), s1, 'redo restores the edit');
  const bad = [[{ type: 'set_weight', memberId: m1, weight: -1 }, 'BAD_VALUE'], [{ type: 'set_weight', memberId: m1, weight: NaN }, 'BAD_VALUE'], [{ type: 'set_weight', memberId: 'm99', weight: 1 }, 'NO_MEMBER'], [{ type: 'replace_member', memberId: m1, plant: { id: k.members[1].plantId } }, 'DUPLICATE_PLANT'], [{ type: 'replace_member', memberId: m1, plant: { name: 'Nonexistent plantus' } }, 'UNKNOWN_PLANT'], [{ type: 'set_parameter', memberId: m1, field: 'spacing', value: { kind: 'feet', valueM: 1 } }, 'BAD_VALUE'], [{ type: 'set_parameter', memberId: m1, field: 'radiusM', value: 0 }, 'BAD_VALUE'], [{ type: 'set_placement', patch: { pattern: 'spiral' } }, 'BAD_VALUE'], [{ type: 'paint' }, 'BAD_EDIT']];
  for (const [op, code] of bad) { eq(s.preview({ mixId: k.id, edit: op }).errors[0].code, code, JSON.stringify(op)); throws(() => s.apply({ mixId: k.id, edit: op }), code); eq(snap(), s1, 'nothing changed'); }
  throws(() => s.apply({ mixId: k.id, edit: { type: 'batch', ops: [{ type: 'set_weight', memberId: m1, weight: 3 }, { type: 'set_weight', memberId: m2, weight: 4 }, { type: 'set_role', memberId: 'm99', role: 'x' }] } }), 'NO_MEMBER'); eq(snap(), s1, 'a batch is all or nothing: the two valid steps were not kept');
  const e2 = throws(() => s.apply({ mixId: k.id, edit: { type: 'set_weight', memberId: m1, weight: 9 }, expectRevision: 1 }), 'STALE_REVISION'); yes(/Nothing was changed/.test(e2.message)); eq(snap(), s1); eq(s.undoStack.length, 2, 'refused edits leave no undo step');
  return { refused: bad.map(([op, code]) => `${op.type}: ${code}`).concat(['batch with one bad step: NO_MEMBER', 'edit for revision 1 of a mix at revision 2: STALE_REVISION']) };
});
await run('A8', 'replace a member with a plant the base does not hold (Hakonechloa macra): resolved or added as provisional, unknowns stay null, nothing is remembered', async () => {
  const e = await engine(W), s = e.session; eq(e.store.resolve('Hakonechloa macra').status, 'unknown', 'the plant is absent from the seed'); eq(SEED.plants.some((p) => /hakonechloa/i.test(p.name)), false);
  await s.ask(fx('F1-grasses').text); const k = s.keep(s.propose().proposals.find((x) => x.structureRef.id === 'struct:matrix-based').id), B = k.members[1], rest = JSON.stringify(k.members.filter((x) => x.id !== B.id).map(({ why, ...x }) => x));
  const turn = s.planReplace(k.id, B.id, 'Hakonechloa macra'); eq([turn.resolution.status, turn.knowledge.map((x) => x.type), turn.edit.plant.id], ['unknown', ['add_plant'], 'my:hakonechloa-macra']); yes(turn.needs.length === 3);
  const pre = s.preview(turn); eq([pre.ok, e.store.events.length, e.store.plant('my:hakonechloa-macra'), s.mix(k.id).revision], [true, 0, null, 1], 'the preview leaves knowledge and mix alone'); eq(pre.mix.unknown.map((u) => u.field), ['radiusM', 'heightM', 'nicheRules']); eq(pre.mix.readiness.to, 'draft');
  const r = s.apply(turn), H = s.mix(k.id).members[1]; eq([H.id, H.plantId, H.role, H.weight, H.radiusM, H.heightM, H.nicheRules, H.claimRefs], [B.id, 'my:hakonechloa-macra', B.role, B.weight, null, null, [], []]); eq(JSON.stringify(s.mix(k.id).members.filter((x) => x.id !== B.id).map(({ why, ...x }) => x)), rest, 'A, C and D untouched');
  const P = e.store.plant('my:hakonechloa-macra'); eq([P.status, P.origin, P.growthForm, e.store.claimsOf(P.id).length], ['provisional', 'user', null, 0], 'a name, and nothing invented about it'); eq(e.store.preferences().length, 0, 'replacing a plant does not record a preference for it'); yes(e.store.seedUntouched());
  const v = s.mix(k.id).validation; eq(v.readiness, 'draft'); yes(v.blockers.some((b) => /operational radius unknown/.test(b))); eq(v.checks.find((c) => c.kind === 'region_evidence' && c.memberId === H.id).state, 'unknown'); eq(v.checks.find((c) => c.kind === 'site_light' && c.memberId === H.id).state, 'unknown');
  s.undo(); eq([s.mix(k.id).members[1].plantId, e.store.plant('my:hakonechloa-macra'), e.store.events.length], [B.plantId, null, 0], 'one undo takes back the mix edit and the knowledge addition together'); s.redo(); eq([s.mix(k.id).members[1].plantId, !!e.store.plant('my:hakonechloa-macra')], ['my:hakonechloa-macra', true]);
  // the knowledge grows: the user gives a size and a light tolerance; the member is rebuilt from them only when the user re-applies it
  s.apply({ label: 'user-reported size and light', knowledge: [{ type: 'add_claim', claim: { subject: P.id, field: 'mature_spread', value: { kind: 'quantitative', data: { min: 0.6, max: 0.9, unit: 'm' } }, statement: 'In my projects it spreads to about 0.6–0.9 m.', place: 'place:vancouver' } }, { type: 'add_claim', claim: { subject: P.id, field: 'exposure', value: { kind: 'categorical', data: ['exposure:part_sun_part_shade', 'exposure:filtered_shade'] }, statement: 'I grow it in part shade to shade.', place: 'place:vancouver' } }] });
  eq([s.mix(k.id).members[1].radiusM, s.mix(k.id).revision], [null, 2], 'a knowledge-only turn does not rewrite the mix'); yes(s.mix(k.id).knowledgeNote, 'the mix is told that the knowledge has grown');
  const C = s.mix(k.id).members[2]; s.apply({ mixId: k.id, edit: { type: 'batch', ops: [{ type: 'replace_member', memberId: B.id, plant: { id: C.plantId === 'geranium-rozanne' ? 'nepeta-racemosa-walkers-low' : 'geranium-rozanne' } }, { type: 'replace_member', memberId: B.id, plant: { id: P.id } }] } });
  const H2 = s.mix(k.id).members[1]; eq([H2.radiusM, H2.parameterBasis.find((p) => p.field === 'radiusM').kind, H2.nicheRules.map((x) => x.check), H2.heightM], [0.375, 'claim_derived', ['light'], null], 'radius and light now come from the user-reported claims; height is still unknown'); yes(H2.claimRefs.every((id) => e.store.claim(id).origin === 'user' && e.store.claim(id).evidenceStatus === 'user_reported'));
  return { resolution: turn.resolution.note, needs: turn.needs, afterReplace: { member: H.id, plant: P.name, radiusM: null, heightM: null, readiness: 'draft' }, afterUserClaims: { radiusM: H2.radiusM, light: H2.nicheRules[0].value, heightM: H2.heightM, evidenceStatus: 'user_reported' } };
});

// ============================================================ A9 knowledge ============================================================
await run('A9', 'an observation and a remembered preference are separate from the mix and from each other; the seed is never written', async () => {
  const e = await engine(W), s = e.session; await s.ask(fx('F1-grasses').text); const k = s.keep(s.propose().proposals[0].id), grass = k.members[0], m0 = JSON.stringify(s.mix(k.id).members);
  const obs = s.planObservation('I use this grass a lot; it flops after heavy rain in my projects.', { plantId: grass.plantId, mixId: k.id, conditions: ['after heavy rain'] }), p = s.preview(obs); eq([p.ok, p.mix, /not a fact about the species/.test(p.knowledge.effect)], [true, null, true]);
  s.apply(obs); const c = e.store.observations(grass.plantId)[0]; eq([c.knowledgeKind, c.evidenceStatus, c.source.id, c.context.scope, c.origin, c.mixRef, c.original], ['observation', 'user_reported', 'me', 'personal', 'user', k.id, 'I use this grass a lot; it flops after heavy rain in my projects.']);
  eq(JSON.stringify(s.mix(k.id).members), m0, 'the mix is not rewritten'); eq(X.plantFacts(e.store, grass.plantId, REGION).light, X.plantFacts(new X.KnowledgeStore(SEED), grass.plantId, REGION).light, 'an observation does not change a plant fact'); eq(s.views(k.id).sources.observations.map((o) => o.claimId), [c.id], 'it is shown with the mix');
  eq(e.store.preferences().length, 0, 'an observation is not a preference'); throws(() => e.store.apply({ type: 'add_preference', preference: { text: 'more grasses', kind: 'prefer', scope: 'personal' } }), 'NEEDS_CONSENT');
  s.apply(s.planRemember('I like a grass matrix with long-flowering perennials', { kind: 'prefer', scope: 'personal', query: { forms: ['grass', 'sedge'] } })); eq(e.store.preferences({ scope: 'personal' }).length, 1); const it = await s.ask(''); eq([it.rememberedCount, it.requests[0].from, it.requests[0].kind], [1, 'remembered_preference', 'prefer'], 'it joins the next request, marked as remembered');
  yes(e.store.seedUntouched() && X.mark(SEED) === SEED_TEXT_MARK && Object.isFrozen(SEED.claims) && Object.isFrozen(SEED.claims[0].value)); throws(() => { SEED.claims.push({}); }, undefined, 'the seed is frozen'); eq(e.store.claimList.length, SEED.claims.length + 1);
  return { observation: { id: c.id, kind: c.knowledgeKind, scope: c.context.scope, status: c.evidenceStatus }, preference: e.store.preferences()[0], revision: e.store.revision, seed: e.store.seedRevision };
});
await run('A9', 'references are checked: a claim on a plant, source or place that does not exist is refused, and nothing is half-written', () => {
  const st = new X.KnowledgeStore(SEED, { clock: CLOCK }), n = st.events.length;
  const bad = [[{ type: 'add_observation', claim: { subjects: ['no-such-plant'], statement: 'x' } }, 'NO_PLANT'], [{ type: 'add_claim', claim: { subject: 'acer-palmatum', field: 'habit', statement: 'x', source: { id: 'no-such-source' } } }, 'NO_SOURCE'], [{ type: 'add_claim', claim: { subject: 'acer-palmatum', field: 'habit', statement: 'x', place: 'place:atlantis' } }, 'NO_PLACE'], [{ type: 'add_plant', plant: { name: 'Salal' } }, 'ALREADY_KNOWN'], [{ type: 'add_relation', relation: { type: 'competes', a: 'acer-palmatum', b: 'ghost', statement: 'x' } }, 'NO_PLANT'], [{ type: 'exclude', target: 'no:such:claim' }, 'NO_TARGET'], [{ type: 'teach' }, 'BAD_EVENT'], [{ type: 'add_recipe', recipe: { name: 'r', members: [{ plantId: 'ghost' }] } }, 'NO_PLANT'], [{ type: 'batch', events: [{ type: 'add_plant', plant: { name: 'Newplant one' } }, { type: 'add_observation', claim: { subjects: ['ghost'], statement: 'x' } }] }, 'NO_PLANT']];
  for (const [ev, code] of bad) { eq(st.preview(ev).errors[0].code, code, JSON.stringify(ev)); throws(() => st.apply(ev), code); } eq([st.events.length, st.plant('my:newplant-one'), st.revision], [n, null, st.seedRevision], 'a refused batch leaves nothing behind');
  const ok = st.apply({ type: 'batch', events: [{ type: 'add_plant', plant: { name: 'Newplant one' } }, { type: 'add_observation', claim: { subjects: ['my:newplant-one'], statement: 'seen once' } }] }); eq([ok.events.length, st.observations('my:newplant-one').length], [2, 1], 'a batch may add a plant and speak about it');
  st.apply({ type: 'exclude', target: 'acer-palmatum:exposure:rhs01', reason: 'not my experience' }); eq([st.isActive(st.claim('acer-palmatum:exposure:rhs01')), SEED.claims.find((c) => c.id === 'acer-palmatum:exposure:rhs01').active], [false, true], 'an exclusion is the user\'s view; the source record is unchanged');
});
await run('A9', 'the user\'s additions survive a reload, an export and an import, and the palette comes back with them', async () => {
  const storage = mem(), e = await engine(W, { storage }), s = e.session; await s.ask(fx('F1-grasses').text); const k = s.keep(s.propose().proposals[0].id);
  s.apply(s.planReplace(k.id, k.members[1].id, 'Hakonechloa macra')); s.apply(s.planObservation('Flops after heavy rain.', { plantId: k.members[0].plantId })); s.apply(s.planRemember('no orange flowers', { kind: 'exclude', scope: 'project', query: { colors: { anyOf: ['orange'] } } }));
  yes(s.save()); const rev = e.store.revision, file = e.store.export(), pal = s.exportPalette();
  const e2 = await engine(W, { storage }); eq(e2.store.events.length, 0); yes(e2.session.load()); eq([e2.store.revision, e2.session.palette, e2.session.mix(k.id).members[1].plantId, e2.store.observations().length, e2.store.preferences().length], [rev, [k.id], 'my:hakonechloa-macra', 1, 1], 'reload from the browser\'s storage');
  const e3 = await engine(demo()); const r = e3.store.import(file); eq([r.added, e3.store.revision, e3.store.seedUntouched()], [3, rev, true], 'import of the delta file'); throws(() => e3.store.import({ format: 'x' }), 'BAD_FILE');
  const broken = X.clone(file); broken.events[1].claim.subjects = ['ghost']; const e4 = await engine(W); throws(() => e4.store.import(broken), 'NO_PLANT'); eq(e4.store.events.length, 0, 'a broken file imports nothing');
  const e5 = await engine(demo()); const imp = e5.session.importPalette(pal); eq([imp.mixes, e5.session.mix(k.id).members[1].plantId, !!e5.store.plant('my:hakonechloa-macra'), imp.stale.every((x) => !x.stale)], [1, 'my:hakonechloa-macra', true, true], 'the palette file carries the delta it needs');
  return { revision: rev, events: file.events.map((x) => x.type), storageKeys: storage.size() };
});
await run('A9', 'a saved mix can be kept as a personal recipe; it stays the user\'s record, not a regional fact', async () => {
  const e = await engine(W), s = e.session; await s.ask(fx('F4-shade').text); const k = s.keep(s.propose().proposals[0].id), n = e.store.recipes.length; s.promote(k.id);
  const r = e.store.recipes.at(-1); eq([e.store.recipes.length, r.kind, r.origin, r.sourceIds, r.fromMix.mixId, r.members.length], [n + 1, 'personal_recipe', 'user', ['me'], k.id, k.members.length]); yes(/not that it performed/.test(r.note)); eq(SEED.recipes.length, n);
  const same = s.views(k.id).relationships.edges.filter((x) => x.kind === 'same_recipe' && x.refs[0] === r.id); yes(same.length > 0 && same.every((x) => /personal recipe/.test(x.caution)));
});

// ============================================================ A10 contract ============================================================
const READY = {};
await run('A10', 'the palette file passes the schema and the run-time reference and meaning checks; broken files are refused with the reason', async () => {
  const e = await engine(W), s = e.session; await s.ask(fx('F1-grasses').text); const P = s.propose(), k = s.keep(P.proposals.find((x) => x.structureRef.id === 'struct:matrix-based').id); await s.ask(fx('F3-tree-line').text); const row = s.keep(s.propose().proposals[0].id); READY.e = e; READY.k = k.id; READY.row = row.id;
  const doc = s.exportPalette(); eq(X.checkSchema(X.PALETTE_SCHEMA, doc), []); const chk = s.check(doc); eq([chk.ok, chk.errors], [true, []]); eq([doc.schema, doc.schemaVersion, doc.palette, doc.spatialFingerprint, doc.knowledgeRevision, doc.siteRegion.regionId], ['planting-intelligence/mix-palette', '0.1.0', [k.id, row.id], OUT.downstream.fingerprint, e.store.revision, 'region:metro-vancouver']);
  yes(doc.mixes.every((m) => m.intentRefs.every((i) => doc.intents.some((x) => x.id === i)))); yes(!JSON.stringify(doc).includes('"positions"') && !doc.mixes.some((m) => 'bedAssignment' in m || 'plants' in m), 'no plant position and no assignment in the file');
  const brk = (f) => { const d = X.clone(doc); f(d); return X.checkPalette(d, { store: e.store, out: OUT }); };
  yes(!brk((d) => { d.schemaVersion = '9'; }).ok); yes(!brk((d) => { d.mixes[0].weightBasis = 'percent'; }).ok); yes(!brk((d) => { d.mixes[0].members[0].weight = -1; }).ok); yes(!brk((d) => { delete d.mixes[0].members[0].parameterBasis; }).ok);
  yes(brk((d) => { d.mixes[0].members[0].plantId = 'ghost'; }).errors.some((x) => /not in the knowledge base/.test(x))); yes(brk((d) => { d.mixes[0].members[0].claimRefs.push('ghost:claim'); }).errors.some((x) => /does not exist/.test(x))); yes(brk((d) => { d.palette.push('mix.999'); }).errors.some((x) => /not among the mixes/.test(x)));
  yes(brk((d) => { for (const m of d.mixes[0].members) m.weight = 0; }).errors.some((x) => /positive weight/.test(x))); yes(brk((d) => { d.mixes[0].relationships.push({ kind: 'x', memberRefs: ['m99'], basis: 'derived', refs: [] }); }).errors.some((x) => /not in the mix/.test(x))); yes(brk((d) => { d.mixes[1].validation.readiness = 'parameter_ready'; d.mixes[1].validation.blockers = []; }).errors.some((x) => /without geometry/.test(x)));
  yes(brk((d) => { d.siteRegion.siteId = 'elsewhere'; }).errors.some((x) => /is for site/.test(x)));
  return { bytes: JSON.stringify(doc).length, mixes: doc.mixes.map((m) => `${m.id} ${m.name}: ${m.validation.readiness}`), sources: doc.sources };
});
await run('A10', 'round trip: export, import into a fresh session, export again gives the same file; claim revisions are pinned', async () => {
  const s = READY.e.session, a = s.exportPalette(), e2 = await engine(W), imp = e2.session.importPalette(X.clone(a)), b = e2.session.exportPalette(); eq(imp.warnings, []);
  const strip = (d) => { const x = X.clone(d); delete x.exportedAt; return x; }; eq(X.mark(strip(b)), X.mark(strip(a)), 'identical after a round trip');
  const m = a.mixes[0], pins = m.claimPins; yes(Object.keys(pins).length > 0 && m.members.every((x) => x.claimRefs.every((id) => pins[id] === READY.e.store.claimRev(id))), 'every claim a mix leans on is pinned by a content mark');
  const st = new X.KnowledgeStore(SEED, { clock: CLOCK }), target = m.members[0].claimRefs[0]; st.apply({ type: 'exclude', target, reason: 'test' }); const w = X.checkPalette(a, { store: st, out: OUT }); yes(w.ok && w.warnings.some((x) => x.includes(target) && /changed since it was pinned/.test(x)), 'a claim that changed after pinning is reported');
  return { pinned: Object.keys(pins).length, example: { claim: target, rev: pins[target], source: READY.e.store.claim(target).source.id } };
});
await run('A10', 'the placement reader gives clear blockers, then placement-ready input once the user has chosen what was missing; no position is produced', () => {
  const s = READY.e.session, k = READY.k, p0 = s.placementInput(k); eq([p0.ready, p0.input, p0.readiness], [false, null, 'draft']); yes(p0.blockers.length === s.mix(k).members.length && p0.blockers.every((b) => /no spacing selected/.test(b)), 'one blocker per member: spacing');
  s.apply({ mixId: k, edit: SPACE(s.mix(k), 0.1), label: 'choose spacing' }); eq(s.mix(k).validation.readiness, 'conditional', 'complete, but the weights are still the prototype\'s assumption'); eq(s.mix(k).validation.assumed.every((a) => a.endsWith('.weight')), true);
  s.apply({ mixId: k, edit: { type: 'confirm' }, label: 'confirm the weights' }); eq([s.mix(k).validation.readiness, s.mix(k).validation.blockers], ['parameter_ready', []]); yes(/says nothing about site fit/.test(s.mix(k).validation.meaning));
  const p = s.placementInput(k), I = p.input; eq([p.ready, p.blockers, I.pattern, I.plants.length, I.unset], [true, [], 'area_fill', s.mix(k).members.length, ['packingRatio', 'bufferM', 'seed']]); near(I.plants.reduce((a, x) => a + x.targetCountShare, 0), 1, 0.001, 'target shares add up to 1');
  for (const x of I.plants) { yes(x.radiusM > 0 && x.selfEdgeGapM === 0.1); near(x.selfCenterDistanceM, 2 * x.radiusM + 0.1, 0.0002); eq([x.basis.radiusM, x.basis.spacing, x.basis.weight], ['claim_derived', 'user_selected', 'user_selected']); yes(x.niche.every((n) => n.claimRefs.length > 0)); }
  const flat = JSON.stringify(I); yes(!/"(x|y|position|positions|count|plantCount)":/.test(flat), 'no coordinates and no counts'); eq(I.notProvided.slice(0, 2), ['plant positions', 'numbers of plants']); eq(I.fit.established, false, 'parameter-ready with site fit not established: both are said');
  yes(I.targets.length === OUT.beds.length && I.targets.every((t) => t.areaM2 > 0)); READY.input = I;
  return { before: p0.blockers, after: { ready: p.ready, plants: I.plants.map((x) => ({ name: x.name, share: x.targetCountShare, radiusM: x.radiusM, heightM: x.heightM, centreDistanceM: x.selfCenterDistanceM })), unset: I.unset, fit: I.fit.allMembers } };
});
await run('A10', 'radius, spacing and weights: the unit rules of the contract', () => {
  eq([X.radiusFromSpread(0.9), X.radiusFromSpread(3)], [0.45, 1.5]); throws(() => X.radiusFromSpread(0), 'BAD_VALUE'); throws(() => X.radiusFromSpread(null), 'BAD_VALUE');
  const A = { id: 'a', radiusM: 0.3, spacing: { kind: 'edge_gap_m', valueM: 0.2 } }, B = { id: 'b', radiusM: 0.5, spacing: { kind: 'center_to_center_m', valueM: 1.5 } }, C = { id: 'c', radiusM: 0.4, spacing: { kind: 'center_to_center_m', valueM: 0.6 } };
  eq([X.edgeGapOf(A), X.edgeGapOf(B), X.edgeGapOf(C)], [0.2, 0.5, -0.2]); eq([X.centerDistance(A), X.centerDistance(B), X.centerDistance(C)], [0.8, 1.5, 0.6], 'same member: 2 r + gap'); eq([X.centerDistance(A, B), X.centerDistance(B, A)], [1.3, 1.3], 'two members: rA + rB + the larger gap'); eq(X.centerDistance(A, C), 0.9);
  throws(() => X.centerDistance(A, { id: 'd', radiusM: null, spacing: A.spacing }), 'NOT_READY'); throws(() => X.centerDistance(A, { id: 'd', radiusM: 1, spacing: null }), 'NOT_READY');
  const w = X.normalizeWeights([{ id: 'a', weight: 3 }, { id: 'b', weight: 1 }, { id: 'c', weight: 0 }]); eq(w.map((x) => x.share), [0.75, 0.25, 0]); throws(() => X.normalizeWeights([{ id: 'a', weight: 0 }]), 'BAD_WEIGHT'); throws(() => X.normalizeWeights([{ id: 'a', weight: -1 }, { id: 'b', weight: 2 }]), 'BAD_WEIGHT'); throws(() => X.normalizeWeights([{ id: 'a', weight: null }]), 'BAD_WEIGHT');
});
await run('A10', 'a row without a centre line, an unknown pattern, a missing radius and a stale mix are not placement-ready, each with its reason', async () => {
  const s = READY.e.session, row = READY.row, p = s.placementInput(row); eq(p.ready, false); yes(p.blockers.some((b) => /without a centre line/.test(b)) && p.draftInput && p.input === null);
  s.apply({ mixId: row, edit: { type: 'batch', ops: [SPACE(s.mix(row), 4).ops[0], { type: 'confirm' }] } }); eq(s.placementInput(row).blockers, ['a row without a centre line cannot be placed'], 'spacing chosen: the line is still missing'); eq(s.mix(row).validation.readiness, 'draft');
  s.apply({ mixId: row, edit: { type: 'set_placement', patch: { geometryRef: 'line:test-centreline' } } }); const ok = s.placementInput(row); eq([ok.ready, ok.input.pattern, ok.input.geometryRef, s.mix(row).validation.readiness], [true, 'row', 'line:test-centreline', 'parameter_ready']);
  s.apply({ mixId: row, edit: { type: 'set_placement', patch: { pattern: 'custom' } } }); yes(s.placementInput(row).blockers.some((b) => /has no reader/.test(b))); eq(s.mix(row).validation.readiness, 'draft'); s.undo();
  const e = await engine(W), t = e.session; e.store.apply({ type: 'add_plant', plant: { name: 'Sizeless plant' } }); const m = t.create({ name: 'no radius', members: [{ plant: { id: 'my:sizeless-plant' }, role: 'r', weight: 1 }] }); t.apply({ mixId: m.id, edit: SPACE(m, 0) }); yes(t.placementInput(m.id).blockers.some((b) => /no operational radius/.test(b)));
  const doc = s.exportPalette(); doc.mixes[0].validation.readiness = 'stale'; yes(X.readPlacementInput(doc, doc.mixes[0].id).blockers.some((b) => /stale/.test(b))); throws(() => X.readPlacementInput(doc, 'mix.999'), 'NO_MIX');
});

// ============================================================ A11 invalidation ============================================================
await run('A11', 'a real change of the design makes stale exactly the mixes it touches; compositions are kept; nothing is re-aimed', async () => {
  const w = demo(), e = await engine(w), s = e.session, [b1, b2, b3] = w.beds.map((b) => b.bedId), o0 = s.out, z = o0.zones.filter((x) => x.bedId === b1).sort((a, b) => b.areaM2 - a.areaM2)[0];
  const mk = (name, scope) => { s.setScope(scope); return s.create({ name, members: [{ plant: { id: 'polystichum-munitum' }, role: 'a', weight: 1 }, { plant: { id: 'gaultheria-shallon' }, role: 'b', weight: 2 }] }).id; };
  const all = mk('all beds', { kind: 'allBeds' }), one = mk('bed 1', { kind: 'bed', bedId: b1 }), two = mk('bed 2', { kind: 'bed', bedId: b2 }), zone = mk('zone of bed 1', { kind: 'zone', zoneId: z.zoneId }), cls = mk('class group', { kind: 'classGroup', classKey: z.classKey }), three = mk('bed 3', { kind: 'bed', bedId: b3 });
  const comp = () => X.mark(s.mixes.map((m) => [m.id, m.revision, m.members.map((x) => [x.id, x.plantId, x.role, x.weight])])), c0 = comp(), log = [];
  const stale = () => s.refresh().filter((r) => r.stale).map((r) => r.mixId).sort(), step = (what, expect, extra = () => {}) => { const got = stale(); eq(got, expect.slice().sort(), what); extra(); log.push({ change: what, stale: got.map((id) => s.mix(id).name), reasons: got.length ? s.mix(got[0]).validation.staleReasons : [] }); const r = s.revalidate(); eq(r.revalidated.every((x) => x.compositionUnchanged), true); eq(comp(), c0, what + ': compositions unchanged'); return r; };
  eq(stale(), [], 'nothing changed yet');
  // 1 selection and working area: not properties of the design
  w.setWorkArea([w.model.candidates[0].id]); eq(stale(), [], 'the working area changes nothing'); w.setWorkArea(null); eq(s.setScope({ kind: 'bed', bedId: b2 }).ok, true); eq(stale(), [], 'the selection changes nothing');
  // 2 one bed edited (real geometry operation of Phase 02)
  let P = w.tools.preview({ type: 'buffer', bedId: b2, distanceM: -0.3 }); w.tools.commit(P.id); let r = step('bed 2 shrunk by 0.3 m', [all, two, cls]);   // a class group over every bed is a summary over all beds: any bed change touches it yes(r.untouched.includes(one) && r.untouched.includes(zone) && r.untouched.includes(three), 'the mixes of other beds were not recomputed');
  // 3 a new bed: only "all beds" (and a class group over every bed, if the new bed holds that class)
  const nb = bedAt(w, midU('cp.mm.06') - 2, -2, midU('cp.mm.06') + 2, 2); yes(nb.bedId); step('a bed added', [all, cls]);
  // 4 the rule changes: class identity changes, raw values and beds do not
  w.setScheme('light'); r = step('classification rule changed', [zone, cls], () => { yes(s.mix(zone).validation.scopeMissing.length > 0 && /zones change with the classification rule/.test(s.mix(zone).validation.scopeMissing[0]), 'the zone no longer exists under the new rule'); eq(s.mix(zone).scope.zoneId, z.zoneId, 'its scope is not re-aimed'); });
  eq([s.mix(zone).validation.scopeOk, s.mix(zone).validation.readiness, s.mix(one).validation.readiness !== 'stale'], [false, 'draft', true], 'bed scopes keep their validation; the zone mix waits for a scope'); eq(s.placementInput(zone).blockers.some((b) => /not in the current design; it is not re-aimed/.test(b)), true);
  w.setScheme('habitat'); s.refresh(); s.revalidate(zone); s.revalidate(cls); eq(stale(), [], 'the rule restored: the same zone and class exist again'); eq([s.mix(zone).validation.scopeOk, s.mix(zone).scope.zoneId], [true, z.zoneId]);
  // 5 a condition record: every cell value may differ
  w.applyRecord({ values: { soilMoisture: 'dry' }, evidence: EV, extentIds: [w.model.candidates[0].id], note: 'TEST: hypothetical record for A11' }); step('a condition record added', [all, one, two, zone, cls, three]);
  // 6 the scenario is switched
  w.setScenario('observed'); const got6 = stale(); yes([all, one, two, three].every((id) => got6.includes(id)), 'scenario switched: every bed-scoped mix is stale'); log.push({ change: 'scenario switched to "observed"', stale: got6.map((id) => s.mix(id).name), reasons: s.mix(all).validation.staleReasons }); s.revalidate(); eq(comp(), c0); eq(s.mix(all).validation.fit.allMembers.supported, 0, 'on unknown soil nothing is "supported" any more');
  // 7 a field is defined
  w.defineField({ label: 'Mix test field', type: 'category', values: ['a', 'b'] }); const got7 = stale(); yes([all, one, two, three].every((id) => got7.includes(id)), 'field defined: stale'); log.push({ change: 'a condition field defined', stale: got7.map((id) => s.mix(id).name), reasons: s.mix(all).validation.staleReasons }); s.revalidate();
  // 8 a bed is split: the larger part keeps the id (revision + 1), the other part is a new bed
  const bb = w.beds.find((b) => b.bedId === b3), ring = bb.geometry.type === 'Polygon' ? bb.geometry.coordinates[0] : bb.geometry.coordinates[0][0], xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  P = w.tools.preview({ type: 'split', bedId: b3, line: [[cx, Math.min(...ys) - 2], [cx, Math.max(...ys) + 2]] }); if (P.errors.length) throw new Error('split: ' + P.errors[0].message); w.tools.commit(P.id); const got8 = stale(); yes(got8.includes(three) && got8.includes(all) && !got8.includes(one) && !got8.includes(two), 'split: the mix of that bed and "all beds"'); log.push({ change: 'bed 3 split in two', stale: got8.map((id) => s.mix(id).name), reasons: s.mix(three).validation.staleReasons }); s.revalidate(); yes(s.mix(three).validation.scopeOk, 'the part that keeps the id is validated again; the new part is not silently added');
  // 9 a bed is deleted
  w.tools.remove(b3); const got9 = stale(); yes(got9.includes(three) && got9.includes(all)); yes(s.mix(three).validation.scopeMissing.some((m) => m.includes(b3))); s.revalidate(); eq([s.mix(three).scope, s.mix(three).validation.scopeOk, s.mix(three).members.length], [{ kind: 'bed', bedId: b3 }, false, 2], 'the mix of a deleted bed keeps its members and its scope reference; it is not moved to another bed');
  log.push({ change: 'bed 3 deleted', stale: got9.map((id) => s.mix(id).name), reasons: s.mix(three).validation.scopeMissing }); eq(comp(), c0, 'after nine changes every composition is what the user made');
  return log;
});
await run('A11', 'staleness uses the Phase 02 fingerprint unchanged: a rule change does not invalidate a whole-bed scope', () => {
  const fp = X.clone(OUT.downstream.fingerprint), moved = X.clone(OUT); moved.downstream.fingerprint.rule = 'rule.other';
  const bed = X.staleness(fp, { kind: 'bed', bedId: OUT.beds[0].bedId }, moved), all = X.staleness(fp, { kind: 'allBeds' }, moved), zone = X.staleness(fp, { kind: 'zone', zoneId: Z0.zoneId }, moved);
  eq([bed.stale, all.stale, zone.stale, bed.changed], [false, false, true, ['rule']]); yes(/raw cell values and bed geometry are unchanged/.test(bed.unaffectedBy[0]));
  const sc = X.clone(OUT); sc.downstream.fingerprint.scenario = 'observed#0'; eq(X.staleness(fp, { kind: 'bed', bedId: OUT.beds[0].bedId }, sc).stale, true); eq(Object.keys(fp).sort(), ['beds', 'fields', 'rule', 'scenario', 'siteData'], 'the fingerprint keeps its Phase 02 structure');
});

// ============================================================ D the ten diagrams ============================================================
await run('D', '01 workflow: one run from the Phase 02 output to placement input, through one knowledge store', async () => {
  const e = await engine(W), s = e.session; const c = s.context(); await s.ask(fx('F2-pollinators').text); const P = s.propose(), k = s.keep(P.proposals[0].id); s.apply({ mixId: k.id, edit: { type: 'batch', ops: [...SPACE(k, 0.05).ops, { type: 'confirm' }] } }); const doc = s.exportPalette(), pin = s.placementInput(k.id);
  eq([c.ok, P.retrieval.knowledgeRevision, doc.knowledgeRevision, pin.readiness], [true, e.store.revision, e.store.revision, s.mix(k.id).validation.readiness]); eq(X.MIX_ENGINE.live, false);
  return { chain: ['02 Spatial Design output', `scope ${c.label} ${c.areaM2} m²`, `intent ${s.intent.id}`, `${P.retrieval.counts.matched} matched / ${P.retrieval.counts.pool} pool`, `${P.proposals.length} proposal(s)`, `kept ${k.id}`, `palette ${doc.schemaVersion}`, `placement ready: ${pin.ready}`] };
});
await run('D', '02 Phase 02 · Beds: the baseline is read, not changed (selection carried over as scope)', async () => {
  const w = demo(), snap = w._snap(true), e = await engine(w), s = e.session; s.scopeFromSelection({ kind: 'bed', bedId: w.beds[1].bedId }); eq(s.bar().chips[0].label, w.beds[1].name); s.scopeFromSelection({ kind: 'zone', zoneId: s.out.zones[0].zoneId }); eq(s.scope.kind, 'zone'); s.scopeFromSelection(null); eq(s.scope, { kind: 'allBeds' }); eq(w._snap(true), snap);
});
await run('D', '03 First entry: same site, the question, a real scope chip, no preference, an empty palette, nothing sent on click', async () => {
  const e = await engine(W, { provider: new ClaudeProvider({ base: null }) }), s = e.session, b = s.bar();
  eq([b.level, b.question, b.placeholder, b.chips, b.preferenceNote, b.palette, b.firstTime, b.canSend, b.sendsOnClick, b.ai.label], ['site', 'What kind of planting would you like?', 'Describe a style, plants you like, or your experience…', [{ kind: 'scope', label: 'All planting beds', areaM2: s.context().areaM2, switchable: true }], 'No preference yet', 'My mixes · empty', true, false, false, 'AI not enabled']);
  const opts = s.scopeOptions(); yes(opts.some((o) => o.scope.kind === 'bed') && opts.some((o) => o.scope.kind === 'zone') && opts.some((o) => o.scope.kind === 'classGroup')); const n = NET.calls.length; for (const o of opts.slice(0, 6)) s.setScope(o.scope); s.setScope({ kind: 'allBeds' }); eq([NET.calls.length, e.session.requests, s.provider.requests, s.provider.probes], [n, { model: 0, network: 0 }, 0, 0], 'switching the scope sends nothing');
  return { inspector: { region: s.context().siteRegion.label, soil: 'unknown: ' + s.context().unknowns.map((u) => u.label).join(', '), scope: b.chips[0].label }, scopeOptions: opts.length };
});
await run('D', '04 Mix proposals: side-by-side cards with coverage, region evidence, light and unknown soil; keep to "My palette"; no ranking', async () => {
  const e = await engine(WO), s = e.session; await s.ask(fx('F1-grasses').text); const P = s.propose(), cards = P.proposals.map((m) => s.card(m.id)); yes(cards.length >= 2);
  for (const c of cards) { yes(c.members.length && c.coverage && c.regionEvidence.length === c.members.length && c.light.length === c.members.length && c.unknownSoil.every((u) => u.unknownM2 === s.context().areaM2)); eq([c.rank, c.label, c.inPalette], [null, 'Deterministic prototype · not AI', false]); }
  eq(s.bar().question, 'Explore, select or refine a mix.'); eq(s.bar().chips.map((c) => c.kind), ['scope', 'state']); eq(s.intent.requests.map((r) => r.text), ['naturalistic grasses', 'flowers for a long time', 'structure that still stands in winter'], 'the intent chips are the user\'s words');
  s.keep(cards[0].id); eq([s.card(cards[0].id).inPalette, s.bar().palette], [true, '1 mix(es)']); const copy = s.duplicate(cards[0].id, 'My variant'); eq([s.palette.length, copy.copiedFrom.mixId, copy.revision], [2, cards[0].id, 1]); s.apply({ mixId: copy.id, edit: { type: 'rename', name: 'Grass matrix, drier' } }); s.remove(copy.id); eq(s.palette, [cards[0].id]); s.undo(); eq(s.palette.length, 2);
  return cards.map((c) => ({ name: c.name, members: c.members.length, openRoles: c.openRoles, unknownSoilM2: c.unknownSoil[0].unknownM2 }));
});
await run('D', '05 Inspect and refine: knowledge opens around the opened mix and the selected member; back returns to the site with everything kept', async () => {
  const e = await engine(W), s = e.session; s.setScope({ kind: 'bed', bedId: W.beds[0].bedId }); await s.ask(fx('F1-grasses').text); const P = s.propose(), k = s.keep(P.proposals[0].id), v = s.open(k.id);
  eq(Object.keys(v).filter((x) => ['composition', 'relationships', 'season', 'conditions', 'sources'].includes(x)), ['composition', 'relationships', 'season', 'conditions', 'sources']); eq(s.bar().chips, [{ kind: 'mix', label: k.name, mixId: k.id }]); eq(s.bar().question, 'Replace a plant, change a ratio, add experience.');
  const B = k.members[1]; s.select(B.id); const b = s.bar(); eq([b.level, b.chips.map((c) => c.kind), b.chips[1].label], ['member', ['mix', 'member'], `${B.role} · ${B.plantName}`]); yes(b.placeholder.startsWith('Replace ' + B.plantName.split(' ')[0]));
  s.setDraft('replace this with something lower'); s.select(k.members[0].id); eq(s.draftState().onCurrentTarget, false, 'a draft stays aimed at the member it was written about'); yes(/re-aim it explicitly/.test(s.draftState().note)); s.retargetDraft(); eq(s.draftState().onCurrentTarget, true);
  s.back(); eq(s.target().level, 'mix'); s.back(); eq([s.target().level, s.scope, s.palette, s.proposals.length, s.intent.id], ['proposals', { kind: 'bed', bedId: W.beds[0].bedId }, [k.id], P.proposals.length, P.intentId], 'back to the site: scope, palette, proposals and intent are all still there');
  return { views: Object.keys(v).slice(4), composition: v.composition.members.map((m) => `${m.role}: ${m.name} ${Math.round(m.countShare * 100)} % of the count`), edges: v.relationships.counts, sources: v.sources.byTier };
});
await run('D', '06 Regional + spatial grounding: region and bed conditions are separate checks; location is the site\'s, not the user\'s', () => {
  const m = PATHS['F1-grasses'].proposals[0], groups = [...new Set(m.validation.checks.map((c) => c.group))]; eq(groups.sort(), ['parameters', 'region', 'site', 'structure']);
  const reg = m.validation.checks.filter((c) => c.group === 'region'), site = m.validation.checks.filter((c) => c.group === 'site'); yes(reg.every((c) => !c.areaM2) && site.filter((c) => c.kind !== 'scope').every((c) => c.areaM2), 'regional checks carry no area; site checks are areas'); yes(!E.store.preferences().some((p) => /vancouver|region/i.test(p.text)));
  yes(Object.keys(X.ASSUMPTIONS).length === 4 && X.ASSUMPTIONS['A-L1'].text.includes('modelled day'));
});
await run('D', '07 Engine: five backstage operations, each callable and testable on its own; fixtures are marked', async () => {
  for (const f of ['interpret', 'retrieve', 'proposeMixes', 'validateMix', 'readPlacementInput', 'applyEdit', 'deriveViews', 'buildContext']) eq(typeof X[f], 'function', f);
  const ctx = X.buildContext(OUT, { kind: 'allBeds' }, REGION), st = new X.KnowledgeStore(SEED, { clock: CLOCK }), it = await X.interpret(fx('F1-grasses').text, ctx, [], { adapter: X.fixtureAdapter(FIX.fixtures) }), R = X.retrieve(it, ctx, st), P = X.proposeMixes(it, R, ctx, st), v = X.validateMix(P.proposals[0], ctx, st);
  eq([it.method, /NOT AI/i.test(FIX.label), P.method, typeof v.readiness], ['test_fixture', true, 'deterministic_prototype', 'string']); eq(X.MIX_TOOLS.map((t) => t.kind).filter((k) => k === 'read').length, 5);
  const e = await engine(W), s = e.session; const a = await X.runMixTool(s, 'readMixContext'); yes(a.ok && JSON.stringify(a).length < 3000); await X.runMixTool(s, 'submitInterpretation', { text: fx('F1-grasses').text, interpretation: fx('F1-grasses').interpretation }); const pm = await X.runMixTool(s, 'proposeMixes'); yes(pm.proposals.length >= 2); const pl = await X.runMixTool(s, 'readPlant', { plant: 'Sword fern' }); eq(pl.plantId, 'polystichum-munitum');
  const kept = s.keep(pm.proposals[0].id), pr = await X.runMixTool(s, 'previewReplaceByName', { mixId: kept.id, memberId: kept.members[0].id, name: 'Hakonechloa macra' }); eq([pr.ok, pr.applied, s.mix(kept.id).revision, e.store.events.length], [true, false, 1, 0], 'a propose tool previews and applies nothing'); await rejects(() => X.runMixTool(s, 'deleteEverything'), 'UNKNOWN_TOOL'); await rejects(() => X.runMixTool(s, 'readMix', { mixId: kept.id, model: 'x' }), 'BAD_ARGS');
});
await run('D', '08 Composition and relationships: the four deck structures are knowledge, not a locked menu; edges open their evidence', () => {
  const st = SEED.structures; eq(st.filter((s) => s.source.id === 'course-gpas-2024').map((s) => s.name), ['Matrix based', 'True meadow', 'Maximal color', 'Under trees']); yes(st.every((s) => s.roles.every((r) => !('share' in r) && !('percent' in r) && !('ratio' in r))), 'no structure prescribes proportions'); yes(/no slide text beyond role terms/.test(SEED.structureNote));
  const m = PATHS['F1-grasses'].proposals[0], R = PATHS['F1-grasses'].s.views(m.id).relationships; yes(R.edges.every((e) => e.statement && e.refs.length && e.caution)); yes(R.counts.design_proposal > 0 && R.counts.derived > 0);
});
await run('D', '09 One edit, two distinct outcomes: the mix proposal and the knowledge proposal of one utterance are separate, and applied as one turn', async () => {
  const e = await engine(W), s = e.session; await s.ask(fx('F1-grasses').text); const k = s.keep(s.propose().proposals[0].id); s.open(k.id); s.select(k.members[1].id); const turn = s.planReplace(k.id, s.memberId, 'Hakonechloa macra'), p = s.preview(turn);
  yes(p.mix && p.knowledge && p.knowledge.seedChanged === false); eq([p.mix.changed.map((c) => c.what), p.knowledge.events.length], [['plant'], 1]); yes(/provisional name \(nothing known about it\)/.test(p.knowledge.events[0])); const r = s.apply(turn); eq([s.memberId, s.mix(k.id).members[1].plantId, e.store.revision !== e.store.seedRevision, e.store.seedUntouched(), s.mix(k.id).validation.readiness], [k.members[1].id, 'my:hakonechloa-macra', true, true, 'draft']); void r;
  eq(e.store.preferences().length, 0, 'no long-term preference unless asked'); eq(s.bar().chips[1].label.includes('Hakonechloa'), true);
});
await run('D', '10 Contract to future placement: one mix reused across several beds, different mixes on the same class; palette objects, not positions', () => {
  const I = READY.input; yes(I.targets.length >= 2, 'one mix, several beds'); eq(READY.e.session.exportPalette().palette.length, 2); yes(/not bed assignments/i.test(X.PALETTE_SCHEMA.properties.palette.description));
  eq([Object.keys(I).includes('positions'), I.pattern, I.weightBasis.startsWith('relative_count')], [false, 'area_fill', true]); yes(I.plants.every((p) => p.memberId && p.plantId && p.claimRefs.length > 0), 'stable plant refs with their claims');
});

// ============================================================ A12 privacy / API ============================================================
await run('A12', 'no request left this page except GETs of this server\'s static files; no model, no key, no vendor address', async () => {
  const here = location.origin, bad = NET.calls.filter((c) => { const u = new URL(c.url, location.href); return u.origin !== here || c.method !== 'GET' || /\/api\//.test(u.pathname); }); eq(bad, [], 'every call'); const paths = [...new Set(NET.calls.map((c) => new URL(c.url, location.href).pathname.replace(/^.*\/(data|docs|tests|src)\//, '$1/')))];
  const files = ['util', 'region', 'store', 'facts', 'context', 'niche', 'intent', 'retrieve', 'member', 'compose', 'validate', 'views', 'edit', 'schema', 'palette', 'placement', 'session', 'tools', 'index']; let bytes = 0;
  for (const f of files) { const t = await (await realFetch(`../src/mix/${f}.js`)).text(); bytes += t.length; yes(!/https?:\/\/(?!json-schema\.org)/.test(t.replace(/\/\/.*$/gm, '')), f + '.js names no remote address in code'); yes(!/anthropic\.com|api[_-]?key|x-api-key|sk-ant-|Authorization|XMLHttpRequest|WebSocket|sendBeacon|navigator\.|localStorage|document\.cookie/i.test(t), f + '.js holds no key, no vendor host, no direct browser storage or socket'); yes(!/\bfetch\(/.test(t) || ['store', 'region'].includes(f), f + '.js does not fetch'); }
  eq([S.requests, X.MIX_ENGINE.live], [{ model: 0, network: 0 }, false]); const p = new ClaudeProvider({ base: null }); eq([p.live, p.requests, p.describe().label], [false, 0, 'AI not enabled']); await rejects(() => p.send({ text: 'x' }), 'AI_DISABLED');
  return { networkCalls: NET.calls.length, allSameOriginGet: true, distinctPaths: paths, modelRequests: 0, engineFiles: files.length, engineBytes: bytes };
});
await run('A12', 'the seed and the fixtures hold no respondent id, no response date and no raw survey text of the new export; fixtures say what they are', () => {
  const t = JSON.stringify(SEED); yes(!/response_id|submitted_at|duration_seconds/.test(t), 'no raw survey column'); yes(!/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/.test(t), 'no uuid'); yes(!/@[a-z0-9-]+\.[a-z]{2,}/i.test(t.replace(/@rule\.[0-9a-f]+/g, '')), 'no e-mail address');
  const s30 = SEED.claims.filter((c) => c.layer === 'survey candidate 2026-11-30'); eq(s30.length, 54); yes(s30.every((c) => c.field === 'survey_mention' && Object.keys(c.value.data).sort().join() === 'mentions,respondentRoles' && /not the current user's preference/.test(c.statement)), 'the newer export is present as counts of names only');
  yes(/NOT AI/.test(FIX.label) && FIX.fixtures.every((f) => f.paraphraseOf && f.interpretation.requests.length > 0)); yes(!SEED.plants.some((p) => /hakonechloa/i.test(p.name)));
  eq(SEED.claims.filter((c) => c.layer === 'Phase 03.1 regional supplement').every((c) => c.evidenceStatus === 'unverified' && c.source.url && c.source.accessed === '2026-11-29'), true, 'the regional supplement is proposed, sourced and unverified');
  return { seedRevision: SEED.meta.knowledgeRevision, plants: SEED.plants.length, claims: SEED.claims.length, surveyNamesOnly: s30.length, supplementClaims: SEED.claims.filter((c) => c.layer === 'Phase 03.1 regional supplement').length };
});

// ------------------------------------------------------------------------------------------------------------------------
const ok = results.filter((r) => r.ok).length;
window.MIX_ENGINE_TESTS = { ok, total: results.length, results, network: { calls: NET.calls.length }, knowledgeRevision: SEED.meta.knowledgeRevision, site: { id: M.id, dataVersion: M.doc.site.dataVersion }, engine: X.MIX_ENGINE };
document.querySelector('#count').textContent = `${ok} / ${results.length}`;
document.querySelector('#list').innerHTML = results.map((r) => `<div class="${r.ok ? 'ok' : 'no'}">${r.ok ? 'PASS' : 'FAIL'} [${r.gate}] ${r.name.replace(/</g, '&lt;')}${r.ok ? '' : '<br>&nbsp;&nbsp;&nbsp;&nbsp;' + r.detail.replace(/</g, '&lt;')} <span style="opacity:.5">${r.ms} ms</span></div>`).join('');
const sum = document.querySelector('#summary'); sum.textContent = `${ok} of ${results.length} passed`; sum.dataset.done = '1';
