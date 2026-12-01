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
// R1 gates (2026-11-30): R1-A findings A1–A6 · R1-B knowledge reading · R1-P complete mix proposals · R1-K knowledge loop ·
//        R1-V Vancouver context · R1-PL placement states · R1-L data layers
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
// R1: the public seed plus whatever optional layers are present (data/knowledge/layers.json). The private regional layer is not
// tracked; without it this page still runs, and the tests that need regional plants say so instead of failing silently.
const PUBLIC_SEED = await (await fetch('../data/knowledge/seed.json')).json();
const LAYERS = new URLSearchParams(location.search).has('public') ? { layers: [], missing: [], listed: [] } : await X.loadLayers('../data/knowledge/layers.json');
const SEED = X.composeKnowledge(PUBLIC_SEED, LAYERS.layers);
const HAS_REGIONAL = LAYERS.layers.some((l) => l.id === 'regional-supplement-2026-11-29');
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
await run('A2', 'the region comes from the site preset: no address is asked, none is passed in; hardiness is recorded per system, with its source', () => {
  const src = X.createMixEngine.toString(); yes(!/address|city|location|postal/i.test(src), 'the engine entry point takes no address'); eq([REGION.siteId, REGION.regionId], [M.id, 'region:metro-vancouver']);
  const c = S.context(); eq(c.siteRegion, { siteId: M.id, regionId: 'region:metro-vancouver', label: REGION.label, sourceRefs: REGION.sourceRefs });
  // R1: two hardiness systems, each with its own record, period, method and URL; neither is derived from the other
  const H = REGION.hardiness; eq([H.usda.compared.zone, H.usda.compared.period, H.canadian.compared.zone, H.canadian.compared.period, H.sourceId], ['8b', '1981-2010', '9a', '1991-2020', 'nrcan-plant-hardiness']); yes(/never converted/.test(H.note) && H.usda.system !== H.canadian.system);
  yes([...H.usda.records, ...H.canadian.records].every((r) => /^https:\/\/planthardiness\.gc\.ca\//.test(r.url) && r.how), 'every record says where and how it was read'); eq(H.usda.records.find((r) => r.period === '1991-2020').zone, null, 'a reading that could not be trusted is recorded as not read, not guessed'); yes(E.store.source('nrcan-plant-hardiness'));
  return { label: REGION.label, origin: REGION.origin, climateSource: REGION.climate.sourceId, usda: H.usda.compared, canadian: H.canadian.compared, notFound: H.notFound };
});
await run('A2', 'places are tiered for this site: Metro Vancouver direct, BC / PNW regional, UK / St. Louis / Detroit elsewhere', () => {
  const P = E.store.places, t = (p) => X.tierOf(REGION, p, P);
  eq([t('place:vancouver'), t('place:city_of_vancouver'), t('place:ubc_vancouver'), t('place:bc'), t('place:pnw'), t('place:willamette_valley'), t('place:north_america'), t('place:uk'), t('place:st_louis'), t('place:detroit'), t('place:illinois'), t(null)], ['direct', 'direct', 'direct', 'regional', 'regional', 'regional', 'broader', 'elsewhere', 'elsewhere', 'elsewhere', 'elsewhere', 'none']);
  const F = X.plantFacts(E.store, 'acer-palmatum', REGION); eq(F.used.light.tier, 'regional', 'the most local light claim of Acer palmatum is regional'); yes(F.all.light.some((x) => x.tier === 'elsewhere'), 'its UK and St. Louis claims are kept, not used');
  return { acerPalmatumLight: { used: F.used.light.claimIds, tier: F.used.light.tier, notUsed: F.all.light.filter((x) => x.tier !== 'regional').map((x) => `${x.claimId} (${x.place})`) } };
});
await run('A2', 'a Detroit recipe grass meets "grasses" and is still not offered for Vancouver; a regionally listed grass is', async () => {
  await S.ask(fx('F1-grasses').text); const R = S.retrieveNow(), out = R.regionUnknown.map((c) => c.plantId), m = R.matched.map((c) => c.plantId);
  yes(out.includes('taxon:sporobolus-heterolepis') && out.includes('taxon:deschampsia-cespitosa-goldtau'), 'Detroit grasses are found and set aside'); yes(m.includes('deschampsia-cespitosa') && !m.includes('taxon:deschampsia-cespitosa-goldtau'), 'the species listed by Grow Green Guide is offered; the Detroit cultivar is not merged with it');
  const d = R.regionUnknown.find((c) => c.plantId === 'taxon:sporobolus-heterolepis'); eq([d.regional.supports, d.regional.level, d.regional.state], [false, 'none', 'unknown']); yes(/absence is not a finding against the plant/.test(d.regional.enrich) && d.needs.length === 1, 'no regional record is unknown and asks for knowledge; it is not a verdict');
  const P = S.propose(); for (const mix of P.proposals) for (const x of mix.members) yes(!x.plantId.startsWith('taxon:'), 'no Detroit-only taxon in a proposal');
  const rec = R.recipes.find((r) => r.id === 'system:mix.B-matrix'); yes(!rec || /another region/.test(rec.use), 'a Detroit recipe is composition evidence only');
  return { metByRequest: R.matched.length + R.regionUnknown.length, offered: R.matched.length, regionalApplicabilityUnknown: R.regionUnknown.length, example: { plant: d.name, reason: d.reason } };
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
await run('A2', 'regional records are shown with their sources; hardiness is compared only within one system; a listing is not a clearance', async () => {
  await S.ask(fx('F1-grasses').text); const m = S.propose().proposals[0], rows = [];
  for (const c of m.validation.checks.filter((k) => k.kind === 'region_evidence')) { eq(c.state, 'supported'); yes(c.refs.length > 0, 'refs'); for (const id of c.refs) { const cl = E.store.claim(id); yes(cl && cl.source.id, id); } rows.push({ member: m.members.find((x) => x.id === c.memberId).plantName, level: c.note.split(':')[0], sources: [...new Set(c.refs.map((id) => E.store.claim(id).source.id))], url: (E.store.claim(c.refs[0]).source.url || null) }); }
  const hu = m.validation.checks.filter((k) => k.kind === 'region_hardiness'), hc = m.validation.checks.filter((k) => k.kind === 'region_hardiness_canadian'); eq([hu.length, hc.length], [m.members.length, m.members.length]);
  yes(hu.some((c) => c.state === 'supported' && /site zone 8b \(1981-2010\)/.test(c.note)), 'a plant with a USDA range is compared with the site\'s USDA-approach zone'); yes(hu.filter((c) => c.state === 'unknown').every((c) => /no claim gives|sources differ/.test(c.note)));
  yes(hc.every((c) => c.state === 'unknown' && /scales are not converted/.test(c.note)), 'no plant record is on the Canadian scale: the Canadian zone is on record and nothing is compared with it');
  // the same mix on a site whose USDA zone is 3: known outside hardiness, and the mix says so
  const cold = X.clone(REGION); cold.hardiness.usda.compared = { ...cold.hardiness.usda.compared, zone: '3a', number: 3 }; const v = X.validateMix(m, X.buildContext(OUT, m.scope, cold), E.store); yes(v.checks.some((c) => c.kind === 'region_hardiness' && c.state === 'not_supported')); eq(v.suitability.state, 'known_mismatch');
  const lst = m.validation.checks.filter((k) => k.kind === 'no_listed_restriction'); yes(lst.every((c) => c.state !== 'supported' || /not a legal clearance/.test(c.note)), 'the wording never reads as clearance');
  return { rows, usda: hu.map((c) => `${c.state}: ${c.note}`).slice(0, 3), canadian: hc[0].note };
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
  const all = (id) => PATHS[id].proposals.map((m) => [m.structureRef.id, ids(m)]), a = all('F1-grasses'), b = all('F2-pollinators'), c = all('F4-shade');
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
  await S.ask(fx('F7-not-held').text); const c = S.retrieveNow(); eq(c.matched.length, 0); yes(c.regionUnknown.length > 0 && c.regionUnknown.every((x) => x.growthForm === 'bulb'), 'bulbs exist only in the Detroit plans: their regional applicability is unknown'); yes(c.missing.some((m) => m.text === 'nitrogen fixers'), 'nitrogen fixers: nothing held');
  const P = S.propose(); eq(P.proposals.length, 0, 'no mix is invented'); yes(P.notProposed.length > 0);
  const it = await S.ask({ text: 'with hakonechloa', interpretation: { requests: [{ text: 'with hakonechloa', kind: 'require', query: { plants: [{ name: 'Hakonechloa macra' }] } }] } }); const d = S.retrieveNow(); eq(d.missing.map((m) => [m.name, m.canAdd]), [['Hakonechloa macra', true]]); void it;
  return { onlyInGrasses: A.filter((x) => !B.includes(x)).slice(0, 5), onlyInPollinators: B.filter((x) => !A.includes(x)).slice(0, 5), notHeld: c.missing.map((m) => `${m.text}: ${m.reason}`), bulbsWithUnknownRegionalApplicability: c.regionUnknown.length, notProposed: P.notProposed.map((n) => `${n.name}: ${n.reason}`) };
});
await run('A4', 'require and exclude are kept: a named plant is taken along, an excluded one is left out and listed', async () => {
  await S.ask(fx('F5-names').text); const R = S.retrieveNow(); yes(R.matched.some((c) => c.plantId === 'gaultheria-shallon' && c.named && c.named.kind === 'require')); eq(R.excluded.map((x) => x.plantId), ['achillea-millefolium']);
  const P = S.propose(); yes(P.proposals.length > 0); for (const m of P.proposals) { yes(m.members.some((x) => x.plantId === 'gaultheria-shallon'), m.name + ' holds the named plant'); yes(!m.members.some((x) => x.plantId === 'achillea-millefolium'), m.name + ' leaves the excluded plant out'); }
});
await run('A4', 'the result is capped for a later model call, and a cut is listed, not hidden', async () => {
  await S.ask(fx('F1-grasses').text); const R = S.retrieveNow({ maxCandidates: 5 }); eq([R.matched.length, R.counts.cut > 0, R.cut.length], [5, true, R.counts.cut]); yes(R.cut.every((id) => E.store.plant(id)));
  const full = S.retrieveNow(); yes(full.matched.length <= 24 && full.cut.length === 0); const forModel = await X.runMixTool(S, 'retrieveForIntent', {}); yes(JSON.stringify(forModel).length < 40000, 'what a model would be handed stays small'); yes(forModel.matched.every((r) => r.plantId && r.site && typeof r.site.mismatchShare === 'number'), 'each candidate carries its id and how it stands on the scope');
  return { fullResultBytes: JSON.stringify({ ...full, trace: undefined }).length, forModelBytes: JSON.stringify(forModel).length };
});

// ============================================================ A5 composition ============================================================
await run('A5', 'two or more distinct design paths where the data supports them: roles, members, weight basis, pattern; no ranking', () => {
  const P = PATHS['F1-grasses']; yes(P.proposals.length >= 2); const [a, b] = P.proposals; yes(a.structureRef.id !== b.structureRef.id && JSON.stringify(ids(a)) !== JSON.stringify(ids(b)), 'structure and members differ');
  for (const m of P.proposals) { eq([m.method, m.weightBasis, m.proposal.order, m.revision], ['deterministic_prototype', 'relative_count', 'not_ranked', 1]); yes(m.members.every((x) => x.role && x.roleId && x.proportion && x.proportion.intent === 'cover' && x.proportion.basis === 'placeholder' && x.proportion.confirmed === false && (x.weight === null ? x.radiusM === null : x.parameterBasis.some((p) => p.field === 'weight' && p.kind === 'size_derived'))), 'every share is the prototype\'s placeholder, and every count follows from it'); yes(['area_fill', 'row'].includes(m.placementRules.pattern)); }
  eq([P.order, P.label], ['not_ranked', X.PROTOTYPE_LABEL]); yes(/test tool/.test(P.label) && /design path is a Mix Proposal/.test(P.role), 'the composer says what it is'); const flat = JSON.stringify(P.proposals); yes(!/"(score|rank|rating|suitability)":\s*[0-9]/.test(flat), 'no score in a proposal'); eq(P.s.card(a.id).rank, null);
  return P.proposals.map((m) => ({ name: m.name, structure: m.structureRef.id, source: m.structureRef.source.locator, pattern: m.placementRules.pattern, status: m.proposal.status, members: m.members.map((x) => `${x.role}: ${x.plantName} (w ${x.weight})`) }));
});
await run('A5', 'a role nobody can fill stays open with what is missing; completeness follows the mix\'s own required roles; a structure with no data is not proposed', () => {
  const P = PATHS['F1-grasses'], s = P.s, m = P.proposals.find((x) => x.structureRef.id === 'struct:matrix-based'); eq([m.proposal.status, m.proposal.openRoles], ['complete', []], 'the role it requires (the matrix) has members');
  const f = m.proposal.optionalOpen.find((r) => r.roleId === 'filler'); yes(f && /lifespan or self-seeding/.test(f.reason), 'the open role is named with what is missing, as an optional role');
  // the same mix, once it declares that role required: incomplete by ITS definition, not by a template
  const pre = s.preview({ mixId: m.id, edit: { type: 'set_roles', roles: m.roles.map((r) => ({ id: r.id, name: r.name, required: r.id === 'filler' ? true : r.required })) } }); eq([pre.ok, pre.mix.after.validation.completeness.status, pre.mix.after.validation.completeness.requiredOpen.map((r) => r.roleId)], [true, 'incomplete', ['filler']]);
  const tm = P.notProposed.find((n) => n.structureId === 'struct:true-meadow'); yes(tm && tm.openRoles.length === 4, 'true meadow: all four roles need knowledge the base does not hold'); yes(!P.proposals.some((x) => x.structureRef.id === 'struct:true-meadow'));
  return { optionalOpen: m.proposal.optionalOpen.map((r) => `${r.name}: ${r.reason}`), ifDeclaredRequired: pre.mix.after.validation.completeness.status, notProposed: P.notProposed.map((n) => `${n.name}: ${n.reason}`) };
});
await run('A5', 'the counter-example to a matrix machine: a row of one species, no layers forced, and not placement-ready without a line', () => {
  const P = PATHS['F3-tree-line']; yes(P.proposals.length >= 2, 'one alternative per tree that fits'); const ev = [];
  for (const m of P.proposals) { eq([m.members.length, m.placementRules.pattern, m.structureRef.id, m.proposal.status, m.validation.readiness], [1, 'row', 'struct:single-species-row', 'complete', 'draft']); eq(E.store.plant(m.members[0].plantId).growthForm, 'tree'); yes(m.validation.blockers.some((b) => /centre line/.test(b))); yes(!m.members.some((x) => /matrix|emergent/i.test(x.role))); ev.push(`${m.members[0].plantName}: ${m.validation.blockers.join('; ')}`); }
  return ev;
});
await run('A5', 'no formal ratio: the prototype gives an equal placeholder share of the ground; counts follow from footprints; without a radius the count is empty', () => {
  const m = PATHS['F1-grasses'].proposals.find((x) => x.structureRef.id === 'struct:matrix-based'); eq(X.EMPHASIS_SHARE, undefined, 'the 3 : 2 : 1 table of R0 is gone'); yes(!JSON.stringify(m).includes('A-W1'));
  for (const x of m.members) { near(x.proportion.value, 1 / m.members.length, 0.0001, 'equal share'); if (x.radiusM !== null) near(x.weight, x.proportion.value / (Math.PI * x.radiusM * x.radiusM), 0.001, x.plantName); else eq(x.weight, null, x.plantName + ': no radius, no count'); }
  const none = m.members.find((x) => x.radiusM === null); yes(none && none.sizeOptions && none.sizeOptions.radiusM.length >= 2, 'a member whose recorded spreads are apart has no agreed radius and lists the recorded values'); yes(m.validation.blockers.some((b) => b.includes(none.id) && /count cannot be derived/.test(b)) && m.validation.blockers.some((b) => b.includes(none.id) && /sources are apart/.test(b)));
  eq(m.proposal.assumptions, ['P-0', 'P-1']); yes(/placeholder/.test(X.PROPORTION_NOTES['P-0']));
  return { members: m.members.map((x) => ({ plant: x.plantName, role: x.role, groundShare: x.proportion.value, radiusM: x.radiusM, count: x.weight })), apart: { plant: none.plantName, recorded: none.sizeOptions.radiusM.map((o) => `${o.sourceId}: ${o.min}–${o.max} m`) } };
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
  const sun = c.fields.sunHours, full = v.members.find((x) => JSON.stringify(x.fields.light.rule.value) === JSON.stringify(['full_sun']) && !x.fields.light.rule.disputed.length); yes(full, 'a full-sun-only member is in the mix');
  near(full.fields.light.area.supported, sun.bins.find((b) => b.from === 6).areaM2, 0.01, 'supported = the area with >= 6 h'); yes(sun.mean >= 3 && sun.mean < 6, 'the mean alone says part shade'); yes(full.fields.light.area.supported > 0 && full.fields.light.area.notSupported > 0, 'neither all nor nothing');
  return { scopeM2: c.areaM2, meanSunHours: sun.mean, areaByInterval: sun.bins, fullSunMember: { name: full.name, light: full.fields.light.area, answerFromTheMeanAlone: 'not supported anywhere' }, rows };
});
await run('A6', 'unknown real soil stays unknown: on the site as documented no member is "supported", and light is still computed', async () => {
  await SO.ask(fx('F1-grasses').text); const m = SO.propose().proposals[0], c = SO.context(), v = SO.views(m.id).conditions;
  for (const x of v.members) { eq([x.fields.moisture.area.unknown, x.fields.moisture.state], [c.areaM2, 'unknown'], x.name); eq(x.combined.supported, 0, x.name + ' is nowhere "supported"'); near(tot(x.fields.light.area), c.areaM2, 0.01); yes(Object.keys(x.fields.light.unknownBecause).every((b) => b !== 'site value unknown'), 'the site\'s light is known; where a light reading is unknown it is because the plant\'s sources differ, and that is said'); eq(Object.keys(x.fields.moisture.unknownBecause), ['site value unknown']); }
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
  eq([6.5, 6, 8, 5.9, null].map((v) => X.testRule(yarrow, { soilPH: v }).state), ['supported', 'supported', 'supported', 'not_supported', 'unknown']);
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
await run('A7', 'niche overlap and flowering sequence are computed from comparable, known fields only, with the claims used; season words make no flowering edge', async () => {
  const e = await engine(W), s = e.session, mix = s.create({ name: 'A7 derived', members: ['carex-testacea', 'deschampsia-cespitosa', 'camassia-leichtlinii', 'echinacea-purpurea-magnus', 'achillea-millefolium', 'gaultheria-shallon'].map((id) => ({ plant: { id }, role: 'r', weight: 1 })) }), R = s.views(mix.id).relationships, by = (a, b, kind) => R.edges.find((x) => x.kind === kind && x.memberRefs.includes(a) && x.memberRefs.includes(b));
  const m = Object.fromEntries(mix.members.map((x) => [x.plantId, x.id])), differs = by(m['carex-testacea'], m['deschampsia-cespitosa'], 'niche_differs'); yes(differs && differs.fields.find((f) => f.check === 'light').shares === false, 'full sun only against part sun only: no shared light');
  yes(by(m['carex-testacea'], m['echinacea-purpurea-magnus'], 'shared_niche'), 'both full sun'); yes(!R.edges.some((x) => x.basis === 'derived' && x.memberRefs.includes(m['camassia-leichtlinii'])), 'a member with no comparable claim has no derived edge');
  for (const x of R.edges.filter((k) => k.basis === 'derived')) { yes(x.method && x.caution, 'method and caution'); for (const id of x.refs) yes(e.store.claim(id), id); }
  const seq = by(m['achillea-millefolium'], m['gaultheria-shallon'], 'flowering_sequence') || by(m['achillea-millefolium'], m['gaultheria-shallon'], 'flowering_together'); yes(seq && seq.coarse === false, 'two members with months recorded get a flowering edge'); yes(/not evidence of compatibility/.test(differs.caution));
  // R1 (B3): Carex and Deschampsia have season words only. No month is proven, so no flowering edge is drawn for them.
  yes(!R.edges.some((x) => /^flowering_/.test(x.kind) && (x.memberRefs.includes(m['carex-testacea']) || x.memberRefs.includes(m['deschampsia-cespitosa']))), 'season words make no flowering edge');
  return { nicheDiffers: differs.statement, flowering: seq.statement, seasonWordsOnly: s.views(mix.id).season.seasonWordsOnly };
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
  const r = s.apply({ mixId: k.id, edit: { type: 'replace_member', memberId: B.id, plant: { id: alt } }, expectRevision: 1 }), n = s.mix(k.id).members[1]; eq([n.id, n.plantId, n.role, n.proportion, s.mix(k.id).revision], [B.id, alt, B.role, B.proportion, 2], 'the slot, the role and the chosen ground share stay'); near(n.weight, B.proportion.value / (Math.PI * n.radiusM * n.radiusM), 0.001, 'the count is recomputed for the new plant\'s radius (R1, B10)'); yes(n.weight !== B.weight); eq(others(), o0, 'the untouched members are identical'); yes(r.recomputed.coverageReused >= k.members.length - 1, 'coverage of untouched members is reused, not recomputed');
  s.apply({ mixId: k.id, edit: { type: 'set_weight', memberId: B.id, weight: 12 } }); eq([s.mix(k.id).members[1].weight, s.mix(k.id).members[1].parameterBasis.find((p) => p.field === 'weight').kind, s.mix(k.id).members[1].proportion.intent], [12, 'user_selected', 'count']);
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
  const pre = s.preview(turn); eq([pre.ok, e.store.events.length, e.store.plant('my:hakonechloa-macra'), s.mix(k.id).revision], [true, 0, null, 1], 'the preview leaves knowledge and mix alone'); eq(pre.mix.unknown.map((u) => u.field), ['radiusM', 'heightM', 'nicheRules']); yes(pre.mix.changed.some((c) => c.what === 'weight' && c.to === null), 'the chosen ground share stays; its count is empty until there is a radius'); eq(pre.mix.readiness.to, 'draft');
  const r = s.apply(turn), H = s.mix(k.id).members[1]; eq([H.id, H.plantId, H.role, H.proportion.value, H.weight, H.radiusM, H.heightM, H.nicheRules, H.claimRefs], [B.id, 'my:hakonechloa-macra', B.role, B.proportion.value, null, null, null, [], []]); eq(JSON.stringify(s.mix(k.id).members.filter((x) => x.id !== B.id).map(({ why, ...x }) => x)), rest, 'A, C and D untouched');
  const P = e.store.plant('my:hakonechloa-macra'); eq([P.status, P.origin, P.growthForm, e.store.claimsOf(P.id).length], ['provisional', 'user', null, 0], 'a name, and nothing invented about it'); eq(e.store.preferences().length, 0, 'replacing a plant does not record a preference for it'); yes(e.store.seedUntouched());
  const v = s.mix(k.id).validation; eq(v.readiness, 'draft'); yes(v.blockers.some((b) => /operational radius unknown/.test(b))); eq(v.checks.find((c) => c.kind === 'region_evidence' && c.memberId === H.id).state, 'unknown'); eq(v.checks.find((c) => c.kind === 'site_light' && c.memberId === H.id).state, 'unknown');
  s.undo(); eq([s.mix(k.id).members[1].plantId, e.store.plant('my:hakonechloa-macra'), e.store.events.length], [B.plantId, null, 0], 'one undo takes back the mix edit and the knowledge addition together'); s.redo(); eq([s.mix(k.id).members[1].plantId, !!e.store.plant('my:hakonechloa-macra')], ['my:hakonechloa-macra', true]);
  // the knowledge grows: the user gives a size and a light tolerance; the member is rebuilt from them only when the user re-applies it
  s.apply({ label: 'user-reported size and light', knowledge: [{ type: 'add_claim', claim: { subject: P.id, field: 'mature_spread', value: { kind: 'quantitative', data: { min: 0.6, max: 0.9, unit: 'm' } }, statement: 'In my projects it spreads to about 0.6–0.9 m.', place: 'place:vancouver' } }, { type: 'add_claim', claim: { subject: P.id, field: 'exposure', value: { kind: 'categorical', data: ['exposure:part_sun_part_shade', 'exposure:filtered_shade'] }, statement: 'I grow it in part shade to shade.', place: 'place:vancouver' } }] });
  eq([s.mix(k.id).members[1].radiusM, s.mix(k.id).revision], [null, 2], 'a knowledge-only turn does not rewrite the mix'); yes(s.mix(k.id).knowledgeNote, 'the mix is told that the knowledge has grown');
  // R1: the member is read again from the knowledge by a direct refresh (R0 had to replace it away and back)
  const rf = s.planRefresh(k.id, B.id), pv = s.preview(rf); eq([pv.ok, pv.mix.changed.filter((c) => c.memberId === B.id).map((c) => c.what).sort()], [true, ['claimRefs', 'nicheRules', 'radiusM', 'weight']]); s.apply(rf);
  const H2 = s.mix(k.id).members[1]; eq([H2.radiusM, H2.parameterBasis.find((p) => p.field === 'radiusM').kind, H2.nicheRules.map((x) => x.check), H2.heightM, H2.plantId, H2.role], [0.375, 'claim_derived', ['light'], null, P.id, B.role], 'radius and light now come from the user-reported claims; height is still unknown'); near(H2.weight, B.proportion.value / (Math.PI * 0.375 * 0.375), 0.001, 'the count follows the ground share and the new radius'); yes(H2.claimRefs.every((id) => e.store.claim(id).origin === 'user' && e.store.claim(id).evidenceStatus === 'user_reported'));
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
  const doc = s.exportPalette(); eq(X.checkSchema(X.PALETTE_SCHEMA, doc), []); const chk = s.check(doc); eq([chk.ok, chk.errors], [true, []]); eq([doc.schema, doc.schemaVersion, doc.palette, doc.spatialFingerprint, doc.knowledgeRevision, doc.siteRegion.regionId], ['planting-intelligence/mix-palette', '0.3.0', [k.id, row.id], OUT.downstream.fingerprint, e.store.revision, 'region:metro-vancouver']);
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
await run('A10', 'the placement reader: concept, then provisional, then validated input; each step says what is missing; no position is produced', () => {
  const s = READY.e.session, k = READY.k, p0 = s.placementInput(k), apart = s.mix(k).members.filter((x) => x.radiusM === null); eq([p0.ready, p0.state, p0.stateLabel, p0.input, p0.readiness], [false, 'concept', 'Concept mix available', null, 'draft']);
  yes(s.mix(k).members.every((x) => p0.blockers.some((b) => b.startsWith(x.id) && /no spacing selected/.test(b))), 'one spacing blocker per member'); yes(apart.length > 0 && apart.every((x) => p0.blockers.some((b) => b.startsWith(x.id) && /sources are apart/.test(b))), 'a member whose recorded sizes are apart has no radius: said, not filled in');
  // the user chooses one of the recorded values for that member (a design choice that refers to the claim), then spacing
  for (const x of apart) { const o = x.sizeOptions.radiusM[0]; s.apply({ mixId: k, edit: { type: 'set_parameter', memberId: x.id, field: 'radiusM', value: o.radiusM, refs: [o.claimId], note: `the value recorded by ${o.sourceId}` } }); }
  s.apply({ mixId: k, edit: SPACE(s.mix(k), 0.1), label: 'choose spacing' }); eq([s.mix(k).validation.readiness, s.mix(k).validation.placementState], ['conditional', 'provisional'], 'complete, but the shares are still the prototype\'s placeholder'); eq(s.mix(k).validation.assumed.every((a) => a.endsWith('.proportion')), true); eq(s.placementInput(k).state, 'provisional');
  s.apply({ mixId: k, edit: { type: 'confirm' }, label: 'confirm the mix' }); eq([s.mix(k).validation.readiness, s.mix(k).validation.placementState, s.mix(k).validation.blockers], ['parameter_ready', 'validated_input', []]); yes(/says nothing about site fit/.test(s.mix(k).validation.meaning));
  const p = s.placementInput(k), I = p.input; eq([p.ready, p.validated, p.state, p.blockers, p.provisional, I.pattern, I.spatialInput, I.plants.length, I.unset], [true, true, 'validated_input', [], [], 'area_fill', 'area', s.mix(k).members.length, ['packingRatio', 'bufferM', 'seed']]); near(I.plants.reduce((a, x) => a + x.targetCountShare, 0), 1, 0.001, 'target shares add up to 1');
  for (const x of I.plants) { yes(x.radiusM > 0 && x.selfEdgeGapM === 0.1); near(x.selfCenterDistanceM, 2 * x.radiusM + 0.1, 0.0002); eq([x.basis.spacing, x.basis.weight, x.proportion.confirmed], ['user_selected', 'size_derived', true]); yes(['claim_derived', 'user_selected'].includes(x.basis.radiusM)); yes(x.niche.every((n) => n.claimRefs.length > 0)); }
  const flat = JSON.stringify(I); yes(!/"(x|y|position|positions|count|plantCount)":/.test(flat), 'no coordinates and no counts'); eq(I.notProvided.slice(0, 2), ['plant positions', 'numbers of plants']); eq(I.fit.established, false, 'validated input with site fit not established: both are said'); yes(I.suitability && I.suitability.state !== 'no_known_mismatch');
  yes(I.targets.length === OUT.beds.length && I.targets.every((t) => t.areaM2 > 0)); READY.input = I;
  return { before: p0.blockers, after: { state: p.state, plants: I.plants.map((x) => ({ name: x.name, share: x.targetCountShare, radiusM: x.radiusM, heightM: x.heightM, centreDistanceM: x.selfCenterDistanceM })), unset: I.unset, fit: I.fit.allMembers, suitability: I.suitability } };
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
  for (const c of cards) { yes(c.members.length && c.coverage && c.regionEvidence.length === c.members.length && c.light.length === c.members.length && c.unknownSoil.every((u) => u.unknownM2 === s.context().areaM2)); eq([c.rank, c.label, c.inPalette, c.placementState], [null, X.PROTOTYPE_LABEL, false, 'concept']); yes(['provisional_concept', 'partial_mismatch', 'known_mismatch'].includes(c.suitability.state) && c.suitability.maySayFits === false, 'soil unknown: no card says it fits'); }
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
  const reg = m.validation.checks.filter((c) => c.group === 'region'), site = m.validation.checks.filter((c) => c.group === 'site'); yes(reg.every((c) => !c.areaM2) && site.filter((c) => c.kind !== 'scope' && c.kind !== 'placement_geometry').every((c) => c.areaM2), 'regional checks carry no area; site checks are areas'); yes(!E.store.preferences().some((p) => /vancouver|region/i.test(p.text)));
  yes(Object.keys(X.ASSUMPTIONS).length === 7 && X.ASSUMPTIONS['A-L1'].text.includes('modelled day') && /open shade and deep shade/.test(X.ASSUMPTIONS['A-L2'].text));
});
await run('D', '07 Engine: five backstage operations, each callable and testable on its own; fixtures are marked', async () => {
  for (const f of ['interpret', 'retrieve', 'proposeMixes', 'validateMix', 'readPlacementInput', 'applyEdit', 'deriveViews', 'buildContext']) eq(typeof X[f], 'function', f);
  const ctx = X.buildContext(OUT, { kind: 'allBeds' }, REGION), st = new X.KnowledgeStore(SEED, { clock: CLOCK }), it = await X.interpret(fx('F1-grasses').text, ctx, [], { adapter: X.fixtureAdapter(FIX.fixtures) }), R = X.retrieve(it, ctx, st), P = X.proposeMixes(it, R, ctx, st), v = X.validateMix(P.proposals[0], ctx, st);
  eq([it.method, /NOT AI/i.test(FIX.label), P.method, typeof v.readiness], ['test_fixture', true, 'deterministic_prototype', 'string']); eq(X.MIX_TOOLS.map((t) => t.kind).filter((k) => k === 'read').length, 10);   /* Final AI Integration: + resolvePlant, readDesignerNotes */ eq(X.MIX_TOOLS.filter((t) => t.kind === 'prototype').map((t) => t.name), ['proposeMixes']); yes(!X.MODEL_TOOLS.some((t) => t.name === 'proposeMixes') && X.MODEL_TOOLS.some((t) => t.name === 'submitMixProposal'), 'a model is given the proposal tool, not the offline prototype');
  const e = await engine(W), s = e.session; const a = await X.runMixTool(s, 'readMixContext'); yes(a.ok && JSON.stringify(a).length < 3000); await X.runMixTool(s, 'submitInterpretation', { text: fx('F1-grasses').text, interpretation: fx('F1-grasses').interpretation }); const pm = await X.runMixTool(s, 'proposeMixes'); yes(pm.proposals.length >= 2); const pl = await X.runMixTool(s, 'readPlant', { plant: 'Sword fern' }); eq(pl.plantId, 'polystichum-munitum');
  const kept = s.keep(pm.proposals[0].id), pr = await X.runMixTool(s, 'previewReplaceByName', { mixId: kept.id, memberId: kept.members[0].id, name: 'Hakonechloa macra' }); eq([pr.ok, pr.applied, s.mix(kept.id).revision, e.store.events.length], [true, false, 1, 0], 'a propose tool previews and applies nothing'); await rejects(() => X.runMixTool(s, 'deleteEverything'), 'UNKNOWN_TOOL'); await rejects(() => X.runMixTool(s, 'readMix', { mixId: kept.id, model: 'x' }), 'BAD_ARGS');
});
await run('D', '08 Composition and relationships: the four deck structures are knowledge, not a locked menu; edges open their evidence', () => {
  const st = SEED.structures; eq(st.filter((s) => s.source.id === 'course-gpas-2024').map((s) => s.name), ['Matrix based', 'True meadow', 'Maximal color', 'Under trees']); yes(st.every((s) => s.roles.every((r) => !('share' in r) && !('percent' in r) && !('ratio' in r))), 'no structure prescribes proportions'); yes(/no slide text beyond role terms/.test(SEED.structureNote));
  const m = PATHS['F1-grasses'].proposals[0], R = PATHS['F1-grasses'].s.views(m.id).relationships; yes(R.edges.every((e) => e.statement && e.refs.length && e.caution)); yes(R.counts.design_proposal > 0 && R.counts.derived > 0);
});
await run('D', '09 One edit, two distinct outcomes: the mix proposal and the knowledge proposal of one utterance are separate, and applied as one turn', async () => {
  const e = await engine(W), s = e.session; await s.ask(fx('F1-grasses').text); const k = s.keep(s.propose().proposals[0].id); s.open(k.id); s.select(k.members[1].id); const turn = s.planReplace(k.id, s.memberId, 'Hakonechloa macra'), p = s.preview(turn);
  yes(p.mix && p.knowledge && p.knowledge.seedChanged === false); eq([p.mix.changed.map((c) => c.what), p.knowledge.events.length], [['plant', 'weight'], 1]); yes(/provisional name \(nothing known about it\)/.test(p.knowledge.events[0])); const r = s.apply(turn); eq([s.memberId, s.mix(k.id).members[1].plantId, e.store.revision !== e.store.seedRevision, e.store.seedUntouched(), s.mix(k.id).validation.readiness], [k.members[1].id, 'my:hakonechloa-macra', true, true, 'draft']); void r;
  eq(e.store.preferences().length, 0, 'no long-term preference unless asked'); eq(s.bar().chips[1].label.includes('Hakonechloa'), true);
});
await run('D', '10 Contract to future placement: one mix reused across several beds, different mixes on the same class; palette objects, not positions', () => {
  const I = READY.input; yes(I.targets.length >= 2, 'one mix, several beds'); eq(READY.e.session.exportPalette().palette.length, 2); yes(/not bed assignments/i.test(X.PALETTE_SCHEMA.properties.palette.description));
  eq([Object.keys(I).includes('positions'), I.pattern, I.weightBasis.startsWith('relative_count')], [false, 'area_fill', true]); yes(I.plants.every((p) => p.memberId && p.plantId && p.claimRefs.length > 0), 'stable plant refs with their claims');
});

// ============================================================ A12 privacy / API ============================================================
// ============================================================ R1 · targeted refinement ============================================================
// One regression test per review finding (A1–A6), the knowledge-reading corrections (B), the complete Mix Proposal interface
// (P), the Living Knowledge loop (K), the Vancouver context (V), the placement states (PL) and the data layers (L).
// Proposals are hand-written fixtures (tests/fixtures/mix-proposal-fixtures.json): not a live model response.
const PFIX = await (await fetch('fixtures/mix-proposal-fixtures.json')).json(), pf = (id) => X.clone(PFIX.fixtures.find((f) => f.id === id).submission);
const SCEN = { S1: ['observed', { kind: 'bed', bedId: 'bed.003' }, 'F1-grasses'], S2: ['observed', { kind: 'bed', bedId: 'bed.001' }, 'F4-shade'], S3: ['vancouver-demo', { kind: 'bed', bedId: 'bed.002' }, 'F2-pollinators'], S4: ['vancouver-demo', 'cg', 'F1-grasses'], S5: ['observed', { kind: 'allBeds' }, 'F3-tree-line'] };
const CG = (s) => ({ kind: 'classGroup', classKey: s.out.zones.find((k) => /sunExposure:b2\|underCrown:open/.test(k.classKey)).classKey });
const scen = async (id, o = {}) => { const [sc, sp, f] = SCEN[id], e = await engine(sc === 'observed' ? WO : W, o), s = e.session; s.setScope(sp === 'cg' ? CG(s) : sp); await s.ask(fx(f).text); return { e, s }; };
const F = (st, id) => X.plantFacts(st, id, REGION), lightOf = (st, id) => X.nicheRules(F(st, id)).find((r) => r.check === 'light');
const refuses = (fn, code) => { try { fn(); } catch (e) { if (e.code !== code) throw new Error(`expected ${code}, got ${e.code}: ${e.message}`); return e; } throw new Error(`expected ${code}, nothing was refused`); };

await run('R1-A', 'A1 · a species name resolves to the species; a cultivar name to the cultivar; a real ambiguity returns its candidates', async () => {
  const st = E.store, sp = st.plants().filter((p) => p.taxonRank === 'species'); eq(sp.filter((p) => { const r = st.resolve(p.name); return r.matches.length !== 1 || r.matches[0] !== p.id; }).map((p) => p.name), [], 'every species-rank entity resolves by its own name to itself');
  const named = ['Acer palmatum', 'Achillea millefolium', 'Arctostaphylos uva-ursi', 'Cercidiphyllum japonicum', 'Cornus nuttallii', 'Cornus sericea', 'Deschampsia cespitosa']; eq(named.map((n) => [st.resolve(n).status, st.resolve(n).how]), named.map(() => ['known', 'own_name']));
  const d = st.resolve('Deschampsia cespitosa'); eq([d.matches, d.related.includes('taxon:deschampsia-cespitosa-goldtau')], [['deschampsia-cespitosa'], true], 'the cultivar is listed beside it, not mixed into it');
  eq(st.resolve("Calamagrostis × acutiflora 'Karl Foerster'").matches, ['calamagrostis-x-acutiflora-karl-foerster']); const bare = st.resolve('Calamagrostis × acutiflora'); eq([bare.status, bare.reason, bare.canAdd, bare.matches], ['ambiguous', 'species_not_held', true, ['calamagrostis-x-acutiflora-karl-foerster']], 'a bare name that only a cultivar carries is not silently the cultivar');
  const g = st.resolve('Geranium'); eq([g.status, g.matches.length >= 2], ['ambiguous', true]); eq(st.resolve('Yarrow').matches, ['achillea-millefolium']);
  // the operations that failed in R0: replace by species name, name in a request, name in a proposal
  const { s } = await scen('S4'), k = s.keep(s.propose().proposals[0].id), m = k.members.find((x) => x.plantId !== 'deschampsia-cespitosa'), turn = s.planReplace(k.id, m.id, 'Deschampsia cespitosa'); eq([turn.resolution.status, turn.edit.plant.id, s.preview(turn).ok], ['known', 'deschampsia-cespitosa', true]);
  await s.ask({ text: 'no cornus sericea', interpretation: { requests: [{ text: 'no cornus sericea', kind: 'exclude', query: { plants: [{ name: 'Cornus sericea' }] } }] } }); const R = s.retrieveNow(); eq([R.missing, R.excluded.map((x) => x.plantId)], [[], ['cornus-sericea']]);
  return { speciesNamesChecked: sp.length, bareCultivarName: bare.note, genus: g.matches };
});
await run('R1-A', 'A2 · a plant known not to fit anywhere is not proposed, whichever condition fails; one the user asked for is kept as a personal draft', async () => {
  for (const id of ['S1', 'S2', 'S3', 'S4']) { const { s } = await scen(id), P = s.propose(); for (const m of P.proposals) for (const x of m.members) yes(m.validation.members[x.id].site.mismatchShare < 1 - 1e-6, `${id}: ${x.plantName} is known not to fit anywhere and is a member`); if (id === 'S3') yes(P.leftOut.some((l) => l.failing.includes('moisture')) && P.leftOut.every((l) => l.claimIds.length > 0), 'left out with the failing checks and their claims'); }
  // moisture alone: a plant recorded for dry soil only, on a scope stated as moist (this test adds the plant; it is not a real record)
  const { e, s } = await scen('S4'); s.apply({ label: 'test plant', knowledge: [{ type: 'add_plant', plant: { name: 'Testplant aridum', growthForm: 'forb' } }] });
  s.apply({ knowledge: X.enrichmentEvents(e.store, 'my:testplant-aridum', [{ field: 'exposure', value: { kind: 'categorical', data: ['exposure:full_sun'] }, statement: 'test: full sun', place: 'place:vancouver' }, { field: 'water_drainage', value: { kind: 'categorical', data: ['water:dry'] }, statement: 'test: dry soil only', place: 'place:vancouver' }, { field: 'mature_spread', value: { kind: 'quantitative', data: { min: 0.4, max: 0.4, unit: 'm' } }, statement: 'test: 0.4 m', place: 'place:vancouver' }]) });
  await s.ask(fx('F1-grasses').text); const P = s.propose(), out = P.leftOut.find((l) => l.plantId === 'my:testplant-aridum'); eq([!!out, out && out.failing], [true, ['moisture']], 'light fits; soil moisture is known not to: left out (R0 looked at light only)'); yes(!P.proposals.some((m) => m.members.some((x) => x.plantId === 'my:testplant-aridum')));
  // the same plant, required by name: kept, marked, and the mix is a personal draft that is never said to fit
  await s.ask({ text: 'use Testplant aridum', interpretation: { requests: [{ text: 'use Testplant aridum', kind: 'require', query: { plants: [{ name: 'Testplant aridum' }] } }] } }); const Q = s.propose(), mix = Q.proposals.find((m) => m.members.some((x) => x.plantId === 'my:testplant-aridum')); yes(mix, 'a required plant stays');
  const mem = mix.members.find((x) => x.plantId === 'my:testplant-aridum'), v = mix.validation.suitability; eq([mem.requested.by, mem.requested.keptDespiteKnownMismatch, v.state, v.personalDraft, v.maySayFits, v.members.keptOnRequest], ['user', true, 'known_mismatch', true, false, [mem.id]]); yes(/personal draft/.test(v.note) && /not a fitting configuration/.test(v.note)); eq(s.card(mix.id).suitability.label, X.SUITABILITY_LABEL.known_mismatch);
  return { leftOut: out.reason, draft: v.note };
});
await run('R1-A', 'A3 · "Under trees" needs trees: not proposed on open scopes, proposed with its area under crowns, flagged when asked for where there are none', async () => {
  const ev = {};
  for (const id of ['S1', 'S4']) { const { s } = await scen(id), P = s.propose(); eq(s.context().fields.underCrown.values.under, 0); yes(!P.proposals.some((m) => m.structureRef.id === 'struct:under-trees'), id + ': no Under trees mix on an open scope'); const n = P.notProposed.find((x) => x.structureId === 'struct:under-trees'); yes(n && /holds none/.test(n.reason) && n.premise.areaM2.supported === 0); ev[id] = n.reason; }
  const { s } = await scen('S2'), m = s.propose().proposals.find((x) => x.structureRef.id === 'struct:under-trees'), c = s.context(); yes(m, 'S2 has area under crowns'); near(m.validation.premise.areaM2.supported, c.fields.underCrown.values.under, 0.01); eq(m.validation.premise.met, 'partly'); yes(m.validation.checks.some((k) => k.kind === 'mix_premise'));
  // asked for explicitly on an open scope: the user's request is kept, and the mix says its place does not occur
  const { s: s4 } = await scen('S4'); await s4.ask(fx('F4-shade').text); const asked = s4.propose().proposals.find((x) => x.structureRef.id === 'struct:under-trees'); yes(asked, 'kept because it was asked for'); eq([asked.validation.premise.met, asked.validation.checks.find((k) => k.kind === 'mix_premise').state], ['nowhere', 'not_supported']); yes(asked.validation.warnings.some((w) => /does not occur in its scope/.test(w)));
  ev.S2 = m.validation.premise.areaM2; return ev;
});
await run('R1-A', 'A4 · a literal word hit is a lead, never a met request', async () => {
  const { s } = await scen('S3'), P = s.propose(), R = P.retrieval, rq = s.intent.requests.find((r) => r.kind === 'open'); eq(rq.text, 'naturalistic');
  yes(R.leads.some((l) => l.plantId === 'cornus-sericea' && l.requestIds.includes(rq.id)), 'the word is found in a claim of Cornus sericea'); eq(R.open.map((o) => [o.requestId, o.leads > 0]), [[rq.id, true]]);
  for (const c of [...R.matched, ...R.pool, ...R.regionUnknown]) yes(!c.matchedRequestIds.includes(rq.id), c.name + ' is not recorded as meeting an uninterpreted request'); for (const m of P.proposals) for (const x of m.members) yes(!x.why.requests.some((r) => r.requestId === rq.id));
  const cs = R.matched.find((c) => c.plantId === 'cornus-sericea'); yes(cs && cs.leads.length === 1 && cs.matched.every((h) => h.by === 'structured'));
  const { s: s2 } = await scen('S1'); await s2.ask('something wild and naturalistic'); const R2 = s2.retrieveNow(); eq([R2.matched.length, R2.counts.leads > 0, s2.intent.status], [0, true, 'uninterpreted'], 'words nobody interpreted match nothing; they only give leads');
  return { lead: R.leads.find((l) => l.plantId === 'cornus-sericea'), open: R.open };
});
await run('R1-A', 'A5 · one entity per species: the duplicate is merged, its old id still resolves, and the build refuses a second one', () => {
  const st = E.store, hits = st.plants().filter((p) => p.name === 'Stewartia pseudocamellia'); eq(hits.map((p) => p.id), ['taxon:stewartia-pseudocamellia']); eq([st.plant('stewartia-pseudocamellia').id, st.plantId('stewartia-pseudocamellia'), hits[0].mergedIds], ['taxon:stewartia-pseudocamellia', 'taxon:stewartia-pseudocamellia', ['stewartia-pseudocamellia']]);
  yes(st.claimsOf('taxon:stewartia-pseudocamellia').some((c) => c.legacySubject === 'stewartia-pseudocamellia'), 'the survey records of the dropped entity now point at the kept one');
  const names = new Map(); for (const p of st.plants()) { const k = X.norm(p.name); yes(!names.has(k), `two entities named ${p.name}`); names.set(k, p.id); }
  eq(st.plantId('cand:aster-subspicata'), HAS_REGIONAL ? 'symphyotrichum-subspicatum' : 'cand:aster-subspicata', 'a candidate name that a layer plant carries as an alias is merged when the layer is loaded');
  return { merged: PUBLIC_SEED.idAliases, withLayer: st.idAliases };
});
await run('R1-A', 'A6 · a row takes any recorded growth form, sedge included', async () => {
  const st = E.store, row = st.structure('struct:single-species-row'), forms = [...new Set(st.plants().filter((p) => X.regionalEvidence(F(st, p.id)).supports && p.growthForm).map((p) => p.growthForm))].sort();
  eq(forms.filter((f) => !row.roles[0].fill.anyForm.includes(f)), [], 'every growth form held with regional records can stand in a row'); eq(X.roleFit(row.roles[0].fill, F(st, 'carex-testacea')).fit, 'yes');
  const { s } = await scen('S4'); await s.ask({ text: 'a row of sedge', interpretation: { requests: [{ text: 'a row of sedge', kind: 'require', query: { forms: ['sedge'] }, compose: { pattern: 'row' } }] } }); const P = s.propose(); eq(P.proposals.map((m) => [m.structureRef.id, m.members[0].plantId, m.placementRules.spatialInput]), [['struct:single-species-row', 'carex-testacea', 'line']]);
  return { forms };
});
await run('R1-B', 'B1 · sizes: sources are not merged into one figure; where they are apart there is no radius, only the recorded values to choose from', () => {
  const st = E.store, ep = X.buildMember(st, REGION, 'epimedium-x-perralchicum-frohnleiten', { id: 'x' }), u = F(st, 'epimedium-x-perralchicum-frohnleiten').used.spreadM;
  eq([ep.radiusM, u.state, u.agreed, ep.sizeOptions.radiusM.map((o) => [o.sourceId, o.min, o.radiusM])], [null, 'disagree', null, [['growgreen', 3, 1.5], ['gpp', 1.52, 0.76]]], 'Grow Green 3 m and Great Plant Picks 1.52 m: the nearer source does not win (R0 took 1.5 m)'); yes(/sources are apart/.test(ep.parameterBasis.find((b) => b.field === 'radiusM').note));
  const ar = X.buildMember(st, REGION, 'arctostaphylos-uva-ursi', { id: 'x' }); eq(ar.radiusM, null, 'no midpoint of a 0.1–1.83 m envelope');
  const ac = X.buildMember(st, REGION, 'acer-palmatum', { id: 'x' }), ua = F(st, 'acer-palmatum').used.spreadM; eq([ua.state, ua.agreed, ac.radiusM, ua.group], ['agree', { min: 4, max: 7.6 }, 2.9, 'all'], 'where ranges overlap, the range every source includes is used'); yes(ua.perSource.length >= 2);
  eq(X.agreeRanges([{ min: 0.3, max: 0.6 }, { min: 0.61, max: 0.61 }]).state, 'near'); eq(X.agreeRanges([{ min: 1, max: 2 }, { min: 3, max: 3 }]).state, 'disagree'); eq(X.agreeRanges([{ min: 1, max: 2 }]).state, 'single');
  return { epimedium: ep.sizeOptions.radiusM, rule: X.ASSUMPTIONS['A-S1'].text };
});
await run('R1-B', 'B2 · light: what only some sources state is unknown, not supported; filtered shade, deep shade, canopy and sun hours stay apart', async () => {
  const st = E.store, k = lightOf(st, 'cercidiphyllum-japonicum'); eq([k.value, k.disputed.sort()], [['full_sun', 'part_shade'], ['shade_no_canopy', 'shade_under_canopy']], 'katsura: every source says sun to part shade; shade is said by some only (R0 read it as any light)');
  const c = (h, under, extra = {}) => ({ sunHours: h, underCrownOf: under ? ['t1'] : [], ...extra }), t = (r, cond) => { const x = X.testRule(r, cond); return x.state + (x.why ? ':' + x.why : ''); };
  eq([t(k, c(7)), t(k, c(4)), t(k, c(1, true)), t(k, c(1, false)), t(k, c(null))], ['supported', 'supported', 'unknown:sources_differ', 'unknown:sources_differ', 'unknown:site_unknown']);
  eq([X.siteLight(c(7)), X.siteLight(c(3)), X.siteLight(c(2.9, true)), X.siteLight(c(2.9, false))], ['full_sun', 'part_shade', 'shade_under_canopy', 'shade_no_canopy']);
  const pm = lightOf(st, 'polystichum-munitum'); yes(pm.value.includes('shade_under_canopy') && pm.undetermined.includes('shade_no_canopy')); eq([t(pm, c(1, true)), t(pm, c(1, false))], ['supported', 'unknown:not_distinguishable'], 'filtered shade is read under a recorded crown; without a canopy the model cannot tell open from deep shade');
  const lone = lightOf(st, 'carex-testacea'); eq([lone.value, t(lone, c(4)), t(lone, c(1, true))], [['full_sun'], 'not_supported', 'not_supported'], 'a known mismatch stays a mismatch');
  // one source = one voice; the bare "shade" of a three-step scale covers both shade conditions
  eq(X.LIGHT_COVERS.shade.covers, ['shade_under_canopy', 'shade_no_canopy']); eq(X.LIGHT_COVERS.filtered_shade.cannotTell, ['shade_no_canopy']); yes(F(st, 'polystichum-munitum').used.light.perSource.length < F(st, 'polystichum-munitum').used.light.perClaim.length, 'two claims of one source are one voice');
  // "full sun only where the soil stays moist" (this test adds the plant)
  const st2 = new X.KnowledgeStore(SEED, { clock: CLOCK }); st2.apply({ type: 'add_plant', plant: { name: 'Testplant humidum' } }); st2.apply({ type: 'add_claim', claim: { subject: 'my:testplant-humidum', field: 'exposure', value: { kind: 'categorical', data: ['exposure:full_sun_only_if_soil_kept_moist', 'exposure:part_sun_part_shade'] }, statement: 'test', place: 'place:vancouver' } });
  const cond = lightOf(st2, 'my:testplant-humidum'); eq([t(cond, c(7, false, { soilMoisture: 'moist' })), t(cond, c(7, false, { soilMoisture: 'dry' })), t(cond, c(7, false, { soilMoisture: null })), t(cond, c(4, false, { soilMoisture: 'dry' }))], ['supported', 'not_supported', 'unknown:condition_unknown', 'supported']);
  const { s } = await scen('S5'), m = s.propose().proposals.find((x) => x.members[0].plantId === 'cercidiphyllum-japonicum'), li = m.validation.checks.find((x) => x.kind === 'site_light'); yes(li.areaM2.unknown > 30 && li.areaM2.supported < s.context().areaM2, 'S5: katsura is no longer "light supported" on the low-light area'); return { katsura: k, S5light: li.areaM2, because: li.unknownBecause };
});
await run('R1-B', 'B3 · season words are not months; a sedge inflorescence is not a flower display; evergreen, winter structure and winter flowering are three things', async () => {
  const st = E.store, cx = F(st, 'carex-testacea'); eq([cx.floweringMonths, cx.floweringSeasons, cx.floweringResolution, cx.floralDisplay, cx.coarse], [undefined, ['spring', 'summer'], 'season', 'inflorescence', ['floweringMonths']]);
  const q = (id, query) => X.matchQuery(query, F(st, id), st); const long = q('carex-testacea', { flowering: { minMonths: 3 } }); eq([long.ok, /only season words are recorded/.test(long.lacks[0])], [false, true], 'six "months" of sedge flowering no longer exist'); eq(q('carex-testacea', { flowering: { seasons: ['summer'], display: 'flower' } }).ok, false, 'and it is not a flower display');
  eq([q('achillea-millefolium', { flowering: { minMonths: 3, display: 'flower' } }).ok, q('carex-testacea', { flowering: { seasons: ['summer'] } }).ok], [true, true], 'months where a source gives months; a season can be asked for as a season');
  const wp = (id) => q(id, { traits: [{ fact: 'winterPresence' }] }); eq([wp('achillea-millefolium').ok, F(st, 'achillea-millefolium').winterFloweringRecord.length, wp('cornus-sericea').ok, wp('sesleria-autumnalis').how[0].detail, wp('calamagrostis-x-acutiflora-karl-foerster').how[0].detail.startsWith('winter structure: persistent inflorescence')], [false, 1, true, 'evergreen foliage', true], 'yarrow seen flowering in December is a flowering record, not winter structure');
  eq(F(st, 'cornus-sericea').winterStructure.every((w) => w.kind === 'stem_or_bark_colour'), true);
  for (const id of ['S1', 'S4']) { const { s } = await scen(id), P = s.propose(), cand = [...P.retrieval.matched, ...P.retrieval.pool].find((c) => c.plantId === 'carex-testacea'), rq2 = s.intent.requests[1].id; yes(cand && !cand.matchedRequestIds.includes(rq2), id + ': Carex testacea does not meet "flowers for a long time"'); yes(P.retrieval.couldMatchIfKnown.some((c) => /only season words/.test(c.lacks.join())), 'what months would settle is listed'); }
  const { s } = await scen('S4'), m = s.propose().proposals[0], se = s.views(m.id).season; yes(se.seasonWordsOnly.length > 0 && se.rows.filter((r) => !r.known).every((r) => r.flowering === null), 'no month is drawn from a season word'); yes(/Five different things/.test(se.note));
  return { carex: { seasons: cx.floweringSeasons, display: cx.floralDisplayBasis }, seasonView: se.seasonWordsOnly };
});
await run('R1-B', 'B4 · fit comes before the number of wishes met', async () => {
  const { s } = await scen('S1'), P = s.propose(), M = P.retrieval.matched, mis = M.map((c) => Math.round(c.site.mismatchShare * 10)); eq(mis, mis.slice().sort((a, b) => a - b), 'candidates are ordered by known mismatch first');
  const cx = M.find((c) => c.plantId === 'carex-testacea'), se = M.find((c) => c.plantId === 'sesleria-autumnalis'); yes(cx.site.mismatchShare > 0.5 && M.indexOf(se) < M.indexOf(cx)); const mx = P.proposals.find((m) => m.structureRef.id === 'struct:matrix-based'); yes(mx.members[0].plantId !== 'carex-testacea', 'the full-sun sedge no longer leads a bed that is mostly below 6 h');
  return { order: M.map((c) => `${c.name}: mismatch ${c.site.mismatchShare}, requests ${c.matchedRequestIds.length}`).slice(0, 8) };
});
await run('R1-B', 'B8 · an ad-hoc role is optional: adding it does not change what "every required role" means', async () => {
  const { s } = await scen('S4'), k = s.keep(s.propose().proposals.find((m) => m.structureRef.id === 'struct:matrix-based').id), before = X.clone(k.validation.fit.everyRole);
  s.apply({ mixId: k.id, edit: { type: 'add_member', plant: { id: 'struthiopteris-spicant' }, role: 'Fern accent', weight: 1 } }); const a = s.mix(k.id); eq([a.roles.find((r) => r.name === 'Fern accent').required, a.validation.fit.everyRole, a.validation.completeness.status], [false, before, 'complete'], 'a shade fern in a sunny scope, in a role of its own: the required-role reading is untouched');
  yes(a.validation.fit.allMembers.notSupported > 0, 'the intersection does say that this member does not fit'); s.apply({ mixId: k.id, edit: { type: 'set_roles', roles: a.roles.map((r) => ({ id: r.id, name: r.name, required: r.name === 'Fern accent' ? true : r.required })) } }); yes(s.mix(k.id).validation.fit.everyRole.notSupported > 0, 'declared required, it counts');
  return { before, after: a.validation.fit.everyRole, onceRequired: s.mix(k.id).validation.fit.everyRole };
});
await run('R1-B', 'B9 · a row is placed on a line: the area figures describe the beds and are not called a fit of the row', async () => {
  const { s } = await scen('S5'), m = s.keep(s.propose().proposals[0].id), v = m.validation; eq([m.placementRules.pattern, m.placementRules.spatialInput, v.fit.kind, v.fit.established, v.suitability.spatialInput], ['row', 'line', 'context_only', null, 'line']); yes(/NOT a fit of the row/.test(v.fit.note) && v.checks.some((c) => c.kind === 'placement_geometry' && c.state === 'unknown'));
  const p = s.placementInput(m.id); eq([p.state, p.draftInput.spatialInput, p.draftInput.fit.kind, p.draftInput.fit.established], ['concept', 'line', 'context_only', null]); yes(p.blockers.some((b) => /centre line/.test(b)) && /not a fit of the row/.test(p.draftInput.fit.note));
  eq(X.SPATIAL_INPUTS, { area_fill: 'area', row: 'line', points: 'points', custom: 'unknown', unknown: 'unknown' }); return { note: v.fit.note };
});
await run('R1-B', 'B10 · on replacement a count share stays; a ground share stays and its count is recomputed', async () => {
  const { s } = await scen('S2'); s.submitProposals(pf('P-S2')); const k = s.keep(s.proposals[0].id), f = k.members.find((x) => x.ref === 'F'); eq([f.proportion.intent, f.weight], ['count', 4]);
  const r = s.apply({ mixId: k.id, edit: { type: 'replace_member', memberId: f.id, plant: { name: 'Struthiopteris spicant' } } }), n = r.mix.members.find((x) => x.id === f.id); eq([n.plantId, n.weight, n.proportion.value, n.radiusM !== f.radiusM], ['struthiopteris-spicant', 4, 4, true], 'chosen as a share of the number of plants: the number stays'); yes(/count share 4 kept/.test(r.mix.history.at(-1) && s.preview({ mixId: k.id, edit: { type: 'replace_member', memberId: f.id, plant: { id: 'polystichum-munitum' } } }).mix.preserved[0].proportion));
  const { s: s4 } = await scen('S4'); s4.submitProposals(pf('P-S4')); const c = s4.keep(s4.proposals[0].id), a = c.members.find((x) => x.ref === 'A'); eq(a.proportion.intent, 'cover'); const r2 = s4.apply({ mixId: c.id, edit: { type: 'replace_member', memberId: a.id, plant: { id: 'molinia-caerulea-variegata' } } }), n2 = r2.mix.members.find((x) => x.id === a.id);
  eq(n2.proportion.value, 0.35); near(n2.weight, 0.35 / (Math.PI * n2.radiusM * n2.radiusM), 0.001); yes(n2.weight !== a.weight && /recomputed for the new radius/.test(r2.changed.find((x) => x.what === 'weight').why)); eq(JSON.stringify(r2.mix.members.filter((x) => x.id !== a.id).map((x) => [x.id, x.weight])), JSON.stringify(c.members.filter((x) => x.id !== a.id).map((x) => [x.id, x.weight])), 'no other member\'s number moves');
  return { count: { before: f.weight, after: n.weight }, cover: { share: 0.35, before: a.weight, after: n2.weight } };
});

await run('R1-P', 'one submission, two independent mixes: roles of their own, shares that are no fixed ratio, and a labelled fixture, never a live model', async () => {
  const { e, s } = await scen('S1'), r = s.submitProposals(pf('P-S1'), { source: 'mix-proposal-fixtures#P-S1' }), [a, b] = r.proposals; eq([r.proposals.length, r.method, r.label, r.order], [2, 'test_fixture', X.PROPOSAL_METHODS.test_fixture, 'not_ranked']); yes(/not a live model response/.test(r.label)); eq(s.requests, { model: 0, network: 0 });
  eq([a.method, a.structureRef, a.roles.map((x) => [x.id, x.required]), a.proposal.status, a.proposal.optionalOpen], ['test_fixture', null, [['field', true], ['late-forbs', true], ['winter-line', false]], 'complete', []]); eq(a.members.map((x) => [x.roleId, x.proportion.intent, x.proportion.value, x.proportion.by, x.proportion.confirmed]), [['field', 'cover', 0.55, 'model', false], ['late-forbs', 'cover', 0.15, 'model', false], ['late-forbs', 'cover', 0.15, 'model', false], ['winter-line', 'cover', 0.15, 'model', false]]);
  for (const x of a.members) { near(x.weight, x.proportion.value / (Math.PI * x.radiusM * x.radiusM), 0.001); eq(x.parameterBasis.find((p) => p.field === 'radiusM').kind, 'claim_derived', 'sizes are computed by the engine, not taken from the proposer'); }
  eq(a.rationale.checked, false); yes(/has not checked it/.test(a.rationale.note)); eq(a.members[3].parameterBasis.find((p) => p.field === 'clusterRadiusM').kind, 'model_proposed');
  // where the recorded spreads are apart the proposer chose one, with the claim: recorded as its choice, never as claim-derived
  const ep = b.members.find((x) => x.plantId === 'epimedium-x-perralchicum-frohnleiten'), rb = ep.parameterBasis.find((p) => p.field === 'radiusM'); eq([ep.radiusM, rb.kind, rb.refs], [0.76, 'model_proposed', ['epimedium-x-perralchicum-frohnleiten:mature_spread:gpp01']]); yes(/Not a plant fact/.test(rb.note)); near(ep.weight, 0.3 / (Math.PI * 0.76 * 0.76), 0.001);
  eq([a.validation.premise.met, b.validation.premise.met], ['partly', 'partly']); near(a.validation.premise.areaM2.supported + b.validation.premise.areaM2.supported, s.context().areaM2, 0.01, 'the two mixes are meant for the two light conditions of the bed');
  eq([a.validation.suitability.state, a.validation.placementState], ['partial_mismatch', 'concept'], 'soil unknown, and a sun mix does not fit the shadier part: said, not smoothed over');
  refuses(() => s.submitProposals(pf('P-S1'), { method: 'live_model' }), 'NOT_LIVE'); eq(e.store.events.length, 0, 'a proposal writes no knowledge');
  return r.proposals.map((m) => ({ name: m.name, roles: m.roles.map((x) => `${x.name}${x.required ? '' : ' (optional)'}`), members: m.members.map((x) => `${x.role}: ${x.plantName} · ${x.proportion.value} of the ground -> count ${x.weight}`), premise: m.validation.premise.areaM2, suitability: m.validation.suitability.label, placement: m.validation.placementStateLabel }));
});
await run('R1-P', 'a structure that is not one of the deck\'s four, complete by its own definition; optional roles may stay empty', async () => {
  const { s } = await scen('S4'); s.submitProposals(pf('P-S4')); const m = s.proposals[0], v = m.validation; eq([m.structureRef, m.recipeRefs, v.completeness.status, v.completeness.basis, v.completeness.required], [null, [], 'complete', 'the roles this mix declares', ['plane', 'drift']]); eq(E.store.structures.some((st) => st.roles.some((r) => r.name === 'Evergreen plane')), false, 'the role is the proposal\'s own');
  near(m.members.reduce((a, x) => a + x.proportion.value, 0), 1, 1e-9); eq(m.members.map((x) => x.proportion.value), [0.35, 0.3, 0.25, 0.1]); const comp = s.views(m.id).composition; eq(comp.roles.map((r) => [r.role, r.required, Math.round(r.groundShare * 100)]), [['Evergreen plane', true, 65], ['Drift', true, 25], ['Late punctuation', false, 10]], 'ground shares come back as designed');
  eq(v.suitability.state, 'provisional_concept'); yes(v.suitability.provisional && /not counted as passed and not as failed/.test(v.suitability.provisional.note)); eq(v.suitability.maySayFits, false);
  const P2 = pf('P-S2'); const { s: s2 } = await scen('S2'); s2.submitProposals(P2); const u = s2.proposals[0]; eq([u.proposal.status, u.proposal.optionalOpen.map((r) => r.roleId), u.roles.find((r) => r.id === 'runner').knowledgeRefs], ['complete', ['spring-note'], ['struct:under-trees#clonal', 'struct:under-trees#winter']], 'roles recombined from recorded composition knowledge; an optional role left open on purpose');
  const drop = X.clone(P2); drop.proposals[0].members = drop.proposals[0].members.filter((x) => x.ref !== 'S'); drop.proposals[0].relationships = []; const pv = s2.previewProposals(drop); eq([pv.ok, pv.cards[0].status, pv.cards[0].openRoles, pv.warnings.some((w) => w.code === 'REQUIRED_ROLE_OPEN')], [true, 'incomplete', ['Running evergreen'], true], 'a required role without a member: incomplete by the mix\'s own definition');
  return { roles: comp.roles, suitability: v.suitability.label, why: v.suitability.provisional.why };
});
await run('R1-P', 'the line between design and fact: a made-up reference, a claim about another plant, a computed field or an invented id refuses the whole submission', async () => {
  const { e, s } = await scen('S4'); s.propose(); const had = s.proposals.map((m) => m.id), bad = (f) => { const d = pf('P-S4'); f(d.proposals[0]); const x = refuses(() => s.submitProposals(d), 'BAD_PROPOSAL'); return x.detail.errors.map((k) => k.code); };
  eq(bad((p) => { p.members[0].knowledgeRefs = ['carex-testacea:mature_spread:made-up']; }), ['UNKNOWN_REF']); eq(bad((p) => { p.members[0].knowledgeRefs = ['sesleria-autumnalis:seasonal_interest:gpp01']; }), ['REF_NOT_ABOUT_PLANT'], 'a real claim about another plant supports nothing here');
  for (const [k, v] of [['fit', { supported: 35 }], ['validation', { readiness: 'parameter_ready' }], ['suitability', 'suitable'], ['verified', true]]) eq(bad((p) => { p[k] = v; }), ['UNEXPECTED_KEY'], k);
  eq(bad((p) => { p.members[0].radiusM = 0.2; }), ['UNEXPECTED_KEY'], 'a size cannot be slipped in as a member fact'); eq(bad((p) => { p.members[0].heightM = 9; p.members[1].evergreen = true; }), ['UNEXPECTED_KEY', 'UNEXPECTED_KEY']); eq(bad((p) => { p.relationships[0].basis = 'recorded'; }), ['UNEXPECTED_KEY'], 'a proposer cannot hand in a recorded relation');
  eq(bad((p) => { p.members[0].plantId = 'carex-imaginaria'; }), ['UNKNOWN_PLANT']); eq(bad((p) => { p.members[0].role = 'matrix'; }), ['UNKNOWN_ROLE']); eq(bad((p) => { p.members[0].proportion.of = 'count'; }), ['MIXED_PROPORTIONS']); eq(bad((p) => { p.members[1].plantId = 'carex-testacea'; }), ['DUPLICATE_PLANT']);
  const d2 = pf('P-S1'); d2.proposals[1].members[0].knowledgeRefs = ['nope']; refuses(() => s.submitProposals(d2), 'BAD_PROPOSAL'); eq([s.proposals.map((m) => m.id), e.store.events.length], [had, 0], 'refused whole: the good mix of the same submission is not taken either, and nothing changed');
  refuses(() => s.apply({ mixId: had[0], edit: { type: 'set_parameter', memberId: 'm1', field: 'radiusM', value: 0.5, basis: 'claim_derived' } }), 'BAD_EDIT'); refuses(() => e.store.apply({ type: 'add_claim', claim: { subject: 'carex-testacea', field: 'mature_spread', statement: 'x', evidenceStatus: 'verified' } }), 'BAD_EVENT');
  yes(Object.keys(X.MIX_PROPOSAL_SCHEMA.properties.proposals.items.properties).every((k) => !/fit|valid|ready|area|verif/i.test(k)), 'the schema has no field for a computed result');
  return { refusedWith: ['UNKNOWN_REF', 'REF_NOT_ABOUT_PLANT', 'UNEXPECTED_KEY', 'UNKNOWN_PLANT', 'UNKNOWN_ROLE', 'MIXED_PROPORTIONS', 'DUPLICATE_PLANT'] };
});
await run('R1-P', 'relationships of a proposal are design proposals; recorded and derived ones are still found by the engine; a concept says what it needs', async () => {
  const { s } = await scen('S2'); s.submitProposals(pf('P-S2')); const m = s.proposals[0], R = s.views(m.id).relationships, mine = R.edges.find((x) => x.kind === 'runs_between'); eq([mine.basis, mine.proposedBy, /not recorded by any source/.test(mine.caution)], ['design_proposal', 'model', true]); yes(R.counts.derived > 0 && R.edges.filter((x) => x.basis !== 'design_proposal').every((x) => x.kind !== 'runs_between'));
  eq(m.members.find((x) => x.ref === 'F').parameterBasis.find((p) => p.field === 'spacing').kind, 'model_proposed'); eq(m.validation.premise.met, 'partly');
  const { s: s3 } = await scen('S3'); s3.submitProposals(pf('P-S3')); const c = s3.proposals[0], needs = s3.knowledgeNeeds(c.id); eq([c.validation.placementState, c.members[0].weight, c.members[0].radiusM], ['concept', 9, null]); yes(needs.some((n) => n.plantId === 'symphyotrichum-subspicatum' && n.key === 'spreadM' && n.state === 'missing' && n.required && n.shape), 'the mix says exactly what it lacks'); eq(c.proposal.submission.knowledgeNeeds.length, 1);
  const { s: s5 } = await scen('S5'); s5.submitProposals(pf('P-S5')); const row = s5.proposals[0]; eq([row.placementRules.pattern, row.placementRules.spatialInput, row.members[0].radiusM, row.members[0].parameterBasis.find((p) => p.field === 'radiusM').kind, row.validation.fit.kind], ['row', 'line', 4, 'model_proposed', 'context_only']); yes(row.validation.blockers.some((b) => /centre line/.test(b)));
  return { proposed: mine.statement, needs: needs.map((n) => `${n.plantName}: ${n.label} (${n.state}) for ${n.neededFor}`), row: row.validation.blockers };
});
await run('R1-P', 'a plant the base does not hold needs the user\'s yes; the tool path returns validated cards; the system prompt of the stage keeps its principles and names no place', async () => {
  const { e, s } = await scen('S4'), d = pf('P-S4'); d.proposals[0].members.push({ ref: 'H', plantName: 'Hakonechloa macra', role: 'punctuation', proportion: { share: 0.05, of: 'cover' } });
  const pv = s.previewProposals(d); eq([pv.ok, pv.newPlants, pv.needsKnowledge.map((k) => k.type), pv.cards.length], [true, ['Hakonechloa macra'], ['add_plant'], 0]); const x = refuses(() => s.submitProposals(d), 'NEEDS_KNOWLEDGE'); eq([x.detail.newPlants, e.store.events.length], [['Hakonechloa macra'], 0]);
  const r = s.submitProposals(d, { addPlants: true }), h = r.proposals[0].members.at(-1); eq([r.knowledgeAdded, e.store.plant('my:hakonechloa-macra').status, h.radiusM, h.weight, r.proposals[0].validation.placementState], [['Hakonechloa macra'], 'provisional', null, null, 'concept']); s.undo(); eq(e.store.plant('my:hakonechloa-macra'), null, 'the knowledge addition is its own, undoable step');
  const { s: t } = await scen('S4'), out = await X.runMixTool(t, 'submitMixProposal', pf('P-S4')); eq([out.taken, out.kept, out.proposals.length, out.proposals[0].placementState, t.palette.length], [true, false, 1, 'concept', 0]); yes(/TEST FIXTURE/.test(out.label));
  const ck = await X.runMixTool(t, 'readCompositionKnowledge', { text: 'matrix' }); yes(ck.roles.some((r) => r.id === 'struct:matrix-based#matrix' && r.proportions === null && /design proposal/.test(r.note))); const nd = await X.runMixTool(t, 'readKnowledgeNeeds', { mixId: out.proposals[0].id }); yes(Array.isArray(nd.needs));
  const pr = X.MIX_SYSTEM_PROMPT; yes(/^1\.\d+\.\d+ /.test(X.MIX_SYSTEM_PROMPT_VERSION)); for (const re of [/One designer, one preference/, /never from memory/, /A mix is complete when its own required roles have members/, /There is no standard ratio/, /Unknown is unknown/, /personal draft/, /never convert one into the other/, /Never invent a citation/, /Never say that something was saved, added, changed or accepted/, /not a fact about the species/]) yes(re.test(pr), String(re)); yes(!/vancouver|main mall|ubc/i.test(pr), 'the place is not written into the prompt: it comes from the site preset');
  return { promptVersion: X.MIX_SYSTEM_PROMPT_VERSION, promptChars: pr.length, modelTools: X.MODEL_TOOLS.map((k) => k.name) };
});
await run('R1-P', 'after the site changes, a kept proposal is re-validated: the composition stays, the suitability statement follows the new conditions', async () => {
  const w = demo('observed'), e = await engine(w), s = e.session; s.setScope({ kind: 'bed', bedId: 'bed.003' }); await s.ask(fx('F1-grasses').text); s.submitProposals(pf('P-S1')); const k = s.keep(s.proposals[0].id), before = X.clone(k.validation), comp = JSON.stringify(k.members.map((x) => [x.id, x.plantId, x.role, x.proportion, x.weight]));
  eq(before.members[k.members[0].id].ledger.unknown.map((u) => u.check), ['moisture']); w.setScenario('vancouver-demo'); const st = s.refresh(); eq([st[0].stale, s.mix(k.id).validation.readiness], [true, 'stale']); yes(st[0].reasons.some((r) => /scenario/.test(r)));
  const rv = s.revalidate(k.id), after = s.mix(k.id).validation; eq([rv.revalidated[0].compositionUnchanged, JSON.stringify(s.mix(k.id).members.map((x) => [x.id, x.plantId, x.role, x.proportion, x.weight]))], [true, comp]); eq(after.members[k.members[0].id].ledger.unknown.map((u) => u.check), [], 'the stated soil is now compared'); yes(after.members[k.members[0].id].ledger.compared.some((c) => c.check === 'moisture')); yes(after.hypothetical.some((h) => h.what === 'scenario'));
  return { before: before.suitability.label, after: after.suitability.label, hypothetical: after.hypothetical.map((h) => h.what) };
});

await run('R1-K', 'new plant -> what the mix needs -> enrichment -> refresh the member -> the mix is validated again (Hakonechloa macra)', async () => {
  const { e, s } = await scen('S2'); s.submitProposals(pf('P-S2')); const k = s.keep(s.proposals[0].id), slot = k.members.find((x) => x.ref === 'M'), EN = PFIX.enrichment, log = [];
  eq(e.store.resolve(EN.plantName).status, 'unknown'); s.apply(s.planReplace(k.id, slot.id, EN.plantName)); const pid = 'my:hakonechloa-macra', mem = () => s.mix(k.id).members.find((x) => x.id === slot.id), V = () => s.mix(k.id).validation; log.push({ step: '1 replace', radiusM: mem().radiusM, rules: mem().nicheRules.length, state: V().placementState, regional: V().members[slot.id].regional });
  const n1 = s.knowledgeNeeds(k.id, slot.id); eq(n1.filter((n) => n.required).map((n) => n.key).sort(), ['light', 'spreadM', 'water']); yes(n1.some((n) => n.key === 'regional') && n1.every((n) => n.neededFor), 'only what this mix uses is asked for, each with what it is needed for');
  // a model statement without a source: kept, pending, and nothing is computed from it
  const t1 = s.planEnrichment(pid, EN.modelUnsourced, { by: 'model', mixId: k.id }); yes(/pending/.test(s.preview(t1).knowledge.events[0])); const a1 = s.apply(t1); eq(a1.affects, [{ mixId: k.id, memberIds: [slot.id] }]); const pend = e.store.pendingClaims(pid); eq([pend.length, pend[0].evidenceStatus, pend[0].proposedBy, F(e.store, pid).light], [1, 'model_unsourced', 'model', undefined]);
  refuses(() => s.apply(s.planRefresh(k.id, slot.id)), 'NO_CHANGE'); yes(s.knowledgeNeeds(k.id, slot.id).some((n) => n.state === 'pending_model_statement') && s.knowledgeNeeds(k.id, slot.id).some((n) => n.key === 'light' && n.state === 'missing'), 'still missing: a model saying so is not knowledge yet'); log.push({ step: '2 model statement (no source)', pending: pend[0].id, used: false });
  // the user cites three pages: unverified, and used at once because the user stands behind them
  const t2 = s.planEnrichment(pid, EN.userCited, { by: 'user', mixId: k.id }), p2 = s.preview(t2); eq([p2.ok, p2.knowledge.events.length, e.store.claimsOf(pid).length], [true, EN.userCited.length, 0], 'previewed first; nothing is written by a preview'); s.apply(t2);
  eq([...new Set(e.store.claimsOf(pid).map((c) => c.evidenceStatus))], ['user_cited_unverified']); yes(e.store.claimsOf(pid).every((c) => c.source.url && c.source.accessed === '2026-11-30' && c.neededFor !== null)); eq([mem().radiusM, s.mix(k.id).knowledgeNote.pinnedClaimsChanged], [null, []], 'knowledge grew; the mix was not rewritten'); log.push({ step: '3 user cites sources', claims: e.store.claimsOf(pid).length, mixRewritten: false });
  // refresh: the member is read again. Light, moisture, regional record and hardiness arrive; the spreads are apart, so no radius is made up
  const rf = s.planRefresh(k.id, slot.id), pr = s.preview(rf); eq([pr.ok, pr.mix.preserved[0].kept.slice(0, 3)], [true, ['id', 'plant', 'role']]); s.apply(rf); const m2 = mem(), v2 = V();
  eq([m2.plantId, m2.role, m2.weight, m2.radiusM, m2.nicheRules.map((r) => r.check), m2.sizeOptions.radiusM.map((o) => [o.sourceId, o.radiusM])], [pid, slot.role, 2, null, ['light', 'moisture'], [['gpp', 0.915], ['mobot', 0.228], ['rhs', 0.15]]], 'three sources, 0.1 m to 1.83 m: apart. The regional figure does not win.');
  eq([v2.members[slot.id].regional, v2.members[slot.id].regionalLevel, v2.members[slot.id].hardiness.usda, v2.placementState], ['supported', 'selection', 'supported', 'concept']); yes(v2.blockers.some((b) => /sources are apart/.test(b))); log.push({ step: '4 refresh', rules: m2.nicheRules.map((r) => `${r.check}: ${r.value.join(', ')}`), radiusM: null, options: m2.sizeOptions.radiusM.map((o) => `${o.sourceId} ${o.radiusM} m`), regional: 'supported (selection)', hardinessUSDA: 'supported' });
  // the user chooses one recorded value; provisional spacing; one confirmation for the whole mix
  const o = m2.sizeOptions.radiusM.find((x) => x.sourceId === 'mobot'); s.apply({ mixId: k.id, edit: { type: 'set_parameter', memberId: slot.id, field: 'radiusM', value: o.radiusM, refs: [o.claimId], note: 'the Missouri Botanical Garden figure' } }); const pp = s.planProvisionalParameters(k.id); eq(pp.skipped, []); s.apply(pp); eq(V().placementState, 'provisional'); s.apply(s.planConfirm(k.id)); eq([V().placementState, V().blockers, s.placementInput(k.id).validated], ['validated_input', [], true]);
  log.push({ step: '5 choose a radius, provisional spacing, confirm', radiusM: mem().radiusM, state: V().placementState, suitability: V().suitability.label });
  // every step is undoable on its own, and the seed was never written
  const rev = e.store.revision; for (let i = 0; i < 4; i++) s.undo(); eq([mem().radiusM, mem().nicheRules.length, e.store.revision], [null, 0, rev], 'the three mix edits and the refresh are undone; the knowledge they did not write is untouched'); s.undo(); eq(e.store.claimsOf(pid).length, 0, 'then the cited claims'); yes(e.store.seedUntouched()); eq(s.requests.model, 0);
  return log;
});
await run('R1-K', 'a model statement is never a fact: pending until the user accepts it, unverified after, and never enterable as verified', async () => {
  const st = new X.KnowledgeStore(SEED, { clock: CLOCK }); st.apply({ type: 'add_plant', plant: { name: 'Hakonechloa macra' } }); const pid = 'my:hakonechloa-macra';
  const ev = X.enrichmentEvents(st, pid, [{ field: 'mature_spread', value: { kind: 'quantitative', data: { min: 0.5, max: 0.5, unit: 'm' } }, statement: 'about half a metre wide' }, { field: 'exposure', value: { kind: 'categorical', data: ['exposure:part_sun_part_shade'] }, statement: 'part shade', source: { title: 'A page the model names', url: 'https://example.invalid/page' } }], { by: 'model' }); st.apply({ type: 'batch', events: ev });
  const cl = st.claimList.filter((c) => c.subject === pid); eq(cl.map((c) => [c.field, c.evidenceStatus, st.isPending(c), st.isUsable(c)]), [['mature_spread', 'model_unsourced', true, false], ['exposure', 'model_cited_unverified', true, false]], 'with or without a source the model names: pending'); eq([F(st, pid).spreadM, F(st, pid).pending.length, X.buildMember(st, REGION, pid, { id: 'x' }).radiusM], [undefined, 2, null]);
  st.apply({ type: 'accept_claim', target: cl[0].id }); eq([st.statusOf(st.claim(cl[0].id)), st.isUsable(st.claim(cl[0].id)), X.buildMember(st, REGION, pid, { id: 'x' }).radiusM], ['user_accepted_unverified', true, 0.25], 'accepted by the user: used, and still not verified'); st.undo(); eq(F(st, pid).spreadM, undefined);
  throws(() => X.enrichmentEvents(st, pid, [{ field: 'exposure', statement: 'x', evidenceStatus: 'verified' }], { by: 'model' }), 'BAD_EVENT'); throws(() => st.apply({ type: 'add_observation', claim: { subject: pid, statement: 'it flops', proposedBy: 'model' } }), 'BAD_EVENT'); throws(() => st.apply({ type: 'accept_claim', target: 'achillea-millefolium:exposure:eflora01' }), 'NO_TARGET');
  // the placeholders an earlier model left in the old base (source "model") are held to the same rule
  const old = SEED.claims.filter((c) => c.source && c.source.id === 'model'); yes(old.length > 0 && old.every((c) => !st.isUsable(c) && !st.claimsOf(c.subject).includes(c)), 'unsourced model placeholders of the old base are not computed with'); const rel = SEED.relations.filter((r) => r.source.id === 'model'); yes(rel.length > 0, 'the relations an earlier model asserted are kept, and shown as unverified assertions (gate A7)'); yes(F(st, 'acer-palmatum').used.usda.claimIds.every((id) => st.claim(id).source.id !== 'model'));
  return { oldModelPlaceholders: old.length, stillActive: old.filter((c) => c.active !== false).length, modelAssertedRelations: rel.length };
});
await run('R1-K', 'survey notes are other people\'s experience: shown with the plant, never the user\'s observation or preference; the newer export adds none to the public base', async () => {
  const { s } = await scen('S4'); s.submitProposals(pf('P-S4')); const src = s.views(s.proposals[0].id).sources, y = src.practice.filter((p) => p.plantId === 'achillea-millefolium'); yes(y.some((p) => p.claimId === 'achillea-millefolium:behaviour_with_others:sv02') && y.every((p) => /someone else's experience/.test(p.note)));
  eq([src.observations.length, E.store.preferences().length], [0, 0]); const pl = await X.runMixTool(s, 'readPlant', { plant: 'achillea-millefolium' }); yes(pl.practice.length > 0);
  const s30 = PUBLIC_SEED.claims.filter((c) => c.layer === 'survey candidate 2026-11-30'); yes(s30.every((c) => c.field === 'survey_mention'), 'the public seed holds names and counts of the 2026-11-30 export, no sentence of any respondent');
  const L = LAYERS.layers.find((l) => l.id === 'survey-experience-2026-11-30'); if (L) { yes(L.visibility === 'private' && L.claims.every((c) => c.field === 'practitioner_experience' && c.evidenceStatus === 'respondent_reported' && !/[0-9a-f]{8}-[0-9a-f]{4}/.test(JSON.stringify(c)) && !c.context.time.length), 'the private layer holds paraphrases with no id and no date'); }
  return { practiceNotesShown: y.map((p) => p.statement), privateExperienceLayer: L ? { claims: L.claims.length, plants: [...new Set(L.claims.map((c) => c.subject))] } : 'not present on this machine' };
});

await run('R1-V', 'no regional record is unknown, not unsuitable: the plant stays a candidate, can be designed with, and one record settles it', async () => {
  const { e, s } = await scen('S4'), R = s.retrieveNow(), c = R.regionUnknown.find((x) => x.plantId === 'taxon:sporobolus-heterolepis'); yes(c && c.regional.state === 'unknown' && c.site, 'a Detroit grass that meets the request: listed with its site reading and what would settle it');
  const d = pf('P-S4'); d.proposals[0].members[1] = { ref: 'B', plantId: 'taxon:sporobolus-heterolepis', role: 'plane', proportion: { share: 0.3, of: 'cover' } }; s.submitProposals(d); const k = s.keep(s.proposals[0].id), m = k.members.find((x) => x.plantId === 'taxon:sporobolus-heterolepis'), v = k.validation;
  eq([v.members[m.id].regional, v.checks.find((x) => x.kind === 'region_evidence' && x.memberId === m.id).state, v.suitability.members.regionUnknown, v.suitability.maySayFits], ['unknown', 'unknown', [m.id], false]); yes(/not an unsuitable plant/.test(v.checks.find((x) => x.kind === 'region_evidence' && x.memberId === m.id).note)); yes(s.knowledgeNeeds(k.id, m.id).some((n) => n.key === 'regional'));
  // the four kinds of regional record mean different things and are kept apart
  const ev = (id) => X.regionalEvidence(F(e.store, id)); eq([ev('cercidiphyllum-japonicum').level, ev('sesleria-autumnalis').level, ev('taxon:sporobolus-heterolepis').level], ['inventory', 'selection', 'none']); const kn = ev('cercidiphyllum-japonicum').kinds, ks = ev('sesleria-autumnalis').kinds; yes(kn.planted.length > 0 && kn.recommended.length === 0 && ks.recommended.length > 0 && ks.planted.length === 0, 'standing in the public tree inventory and being recommended by a regional programme are different records: katsura has the first, autumn moor grass the second');
  const camas = ev('camassia-leichtlinii'); eq([camas.supports, camas.level, camas.state], [false, 'origin_only', 'unknown'], 'native status alone is not a suitability; it is not a finding against the plant either');
  // one user record for the region settles it (this test adds it; it is not a real record)
  s.apply(s.planEnrichment('taxon:sporobolus-heterolepis', [{ field: 'regional_selection', value: { kind: 'categorical', data: { programme: 'test', list: 'test record' } }, statement: 'test: recorded for the region', place: 'place:vancouver' }])); s.apply(s.planRefresh(k.id, m.id)); eq(s.mix(k.id).validation.members[m.id].regional, 'supported');
  return { candidate: { name: c.name, regional: c.regional.note, enrich: c.regional.enrich }, kinds: Object.fromEntries(Object.entries(kn).map(([a, b]) => [a, b.length])) };
});
await run('R1-V', 'soil nobody measured: a provisional concept, with compared / not fitting / unknown / not compared shown separately', async () => {
  const { s } = await scen('S1'); s.submitProposals(pf('P-S1')); const m = s.proposals[1], v = m.validation, L = v.members[m.members[0].id].ledger;
  eq([L.compared.map((c) => c.check), L.notSupported.map((c) => c.check), L.unknown.map((u) => [u.check, Object.keys(u.because)])], [['light'], ['light'], [['moisture', ['site value unknown']]]]); yes(L.notCompared.some((n) => n.what === 'Slope') && L.notCompared.some((n) => n.what === 'Drainage' && /states no such need/.test(n.why)), 'what was not compared at all is listed too');
  near(L.compared[0].areaM2 + L.notSupported[0].areaM2, s.context().areaM2, 0.01); yes(v.suitability.unknownBecause.includes('Soil moisture: site value unknown'));
  const { s: s2 } = await scen('S2'); s2.submitProposals(pf('P-S2')); const u = s2.proposals[0].validation; eq([u.suitability.state, u.suitability.maySayFits, u.fit.allMembers.supported], ['provisional_concept', false, 0], 'nothing is known not to fit, nothing is known to fit: a provisional concept, said as such'); yes(u.suitability.provisional.why.includes('site conditions a comparison needs are unknown'));
  const c = s2.views(s2.proposals[0].id).conditions; yes(c.members.every((x) => x.ledger) && c.suitability.state === 'provisional_concept');
  return { ledger: L, S2: u.suitability.label };
});

await run('R1-PL', 'placement parameters: provisional where there is a basis, none where there is not, one confirmation for the whole mix', async () => {
  const { s } = await scen('S4'); s.submitProposals(pf('P-S4')); const k = s.keep(s.proposals[0].id); eq([k.validation.placementState, k.validation.placementStateLabel], ['concept', 'Concept mix available']);
  const pp = s.planProvisionalParameters(k.id), pv = s.preview(pp); eq([pp.rule, pp.skipped, pv.ok, s.mix(k.id).members.every((x) => x.spacing === null)], ['P-S1', [], true, true], 'a preview first'); s.apply(pp);
  const a = s.mix(k.id); eq([a.validation.placementState, a.validation.readiness, a.members.map((x) => [x.spacing.kind, x.spacing.valueM, x.parameterBasis.find((p) => p.field === 'spacing').kind])], ['provisional', 'conditional', a.members.map(() => ['edge_gap_m', 0, 'provisional'])]); yes(a.members.every((x) => /not a plant fact/.test(x.parameterBasis.find((p) => p.field === 'spacing').note) && x.clusterRadiusM === null), 'marked provisional; no cluster radius is made up');
  const p1 = s.placementInput(k.id); eq([p1.ready, p1.validated, p1.state, p1.provisional.length], [true, false, 'provisional', 8], 'four spacings and four shares wait for the user');
  s.apply(s.planConfirm(k.id)); const p2 = s.placementInput(k.id); eq([s.mix(k.id).validation.placementState, p2.validated, p2.provisional, p2.input.plants.map((x) => x.basis.spacing)], ['validated_input', true, [], ['user_selected', 'user_selected', 'user_selected', 'user_selected']]); eq(s.mix(k.id).validation.suitability.state, 'provisional_concept', 'validated input says nothing about fit: both are reported');
  // a member without an agreed radius gets no provisional spacing and keeps the mix a concept
  const { s: t } = await scen('S4'), q = t.keep(t.propose().proposals.find((m) => m.members.some((x) => x.radiusM === null)).id), none = q.members.filter((x) => x.radiusM === null), tp = t.planProvisionalParameters(q.id); eq(tp.skipped.map((x) => x.memberId), none.map((x) => x.id)); t.apply(tp); eq([t.mix(q.id).validation.placementState, t.mix(q.id).members.find((x) => x.id === none[0].id).spacing], ['concept', null]);
  return { provisional: p1.provisional, skipped: tp.skipped };
});

await run('R1-L', 'data layers: the public seed runs on its own; the regional layer is local, optional and replaceable; a 0.1 palette file is still read', async () => {
  eq(PUBLIC_SEED.claims.filter((c) => c.origin === 'layer' || c.layer === 'Phase 03.1 regional supplement').length, 0, 'the tracked seed holds no record of the regional supplement'); yes(!JSON.stringify(PUBLIC_SEED.meta).includes('private')); eq(PUBLIC_SEED.plants.some((p) => /hakonechloa/i.test(p.name)), false);
  const pub = new X.KnowledgeStore(PUBLIC_SEED, { clock: CLOCK }), e = await engine(W, { store: pub }), s = e.session; eq([pub.layers, pub.revision, pub.revision === PUBLIC_SEED.meta.knowledgeRevision], [[], PUBLIC_SEED.meta.knowledgeRevision, true]);
  await s.ask(fx('F1-grasses').text); const P = s.propose(); yes(P.retrieval.matched.length > 0 && P.retrieval.matched.length < PATHS['F1-grasses'].retrieval.matched.length, 'fewer candidates without the regional layer, and no failure'); for (const m of P.proposals) yes(m.validation && m.members.every((x) => pub.plant(x.plantId)));
  const bad = refuses(() => s.submitProposals(pf('P-S4')), 'BAD_PROPOSAL'); yes(bad.detail.errors.every((x) => x.code === 'UNKNOWN_PLANT' || x.code === 'UNKNOWN_REF'), 'a proposal that leans on the missing layer is refused for exactly that reason');
  if (HAS_REGIONAL) { const L = LAYERS.layers.find((l) => l.id === 'regional-supplement-2026-11-29'); eq([L.format, L.visibility, /NOT SETTLED/.test(L.licence), E.store.layers[0].id, E.store.revision.startsWith(PUBLIC_SEED.meta.knowledgeRevision + '+kl-')], [X.LAYER_FORMAT, 'private', true, L.id, true]); yes(L.claims.every((c) => c.evidenceStatus === 'unverified' && c.source.url && c.origin === 'layer')); yes(!L.claims.some((c) => c.value && c.value.data && c.value.data.resolution === 'season' && c.value.data.flowering_months), 'season words are stored as season words'); }
  // any other body of regional knowledge in the same format can stand in (this layer is made up by the test)
  const other = X.composeKnowledge(PUBLIC_SEED, [{ format: X.LAYER_FORMAT, id: 'test-layer', revision: 'kl-test', visibility: 'public', sources: [{ id: 'test-src', title: 'test' }], plants: [{ id: 'test-plant', name: 'Testplant regionale', taxonRank: 'species', growthForm: 'grass' }], claims: [{ id: 'test-plant:regional_selection:t1', subject: 'test-plant', subjects: ['test-plant'], objects: [], field: 'regional_selection', value: { kind: 'categorical', data: { programme: 'test' } }, statement: 'test', place: 'place:vancouver', context: { time: [], conditions: [], scope: 'source' }, source: { id: 'test-src' }, evidenceStatus: 'unverified', active: true, origin: 'layer' }] }]); const st = new X.KnowledgeStore(other, { clock: CLOCK }); eq([st.revision, X.regionalEvidence(F(st, 'test-plant')).supports, X.mark(PUBLIC_SEED) === X.mark(JSON.parse(JSON.stringify(PUBLIC_SEED)))], [PUBLIC_SEED.meta.knowledgeRevision + '+kl-test', true, true]);
  // contract 0.1: a file written before R1 is read, and the reader says what it cannot know from it
  const doc = READY.e.session.exportPalette(); eq(doc.schemaVersion, '0.3.0'); const old = X.clone(doc); old.schemaVersion = '0.1.0'; for (const m of old.mixes) { delete m.roles; delete m.rationale; delete m.premise; delete m.validation.placementState; delete m.validation.suitability; delete m.placementRules.spatialInput; for (const x of m.members) { delete x.proportion; delete x.requested; } }
  eq(X.checkSchema(X.PALETTE_SCHEMA, old), []); const rd = X.readPalette(old, { store: READY.e.store, out: OUT }); eq([rd.fromVersion, rd.mixes.length, rd.warnings.some((w) => /written as mix palette 0\.1\.0/.test(w))], ['0.1.0', 2, true]); const pi = X.readPlacementInput(old, READY.k); eq([pi.state, pi.input.spatialInput, pi.contractVersion], ['validated_input', 'area', '0.1.0']);
  return { publicSeed: PUBLIC_SEED.meta.knowledgeRevision, withLayers: E.store.revision, layersPresent: LAYERS.layers.map((l) => l.id), layersMissing: LAYERS.missing.map((l) => l.id), publicOnly: { matched: P.retrieval.matched.length, proposals: P.proposals.length } };
});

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


// ======================================================================================================== R2 · ARRANGEMENT
// Area fill, Pattern fill (points) and Linear planting (row) as a property of the MIX: changed through the same previewed
// edits, kept through export and import, with the rules of the mix kept apart from the geometry Composition supplies.
// Plants of the PUBLIC seed only (kinnikinnick, yarrow, blanketflower, sword fern): these run on a public checkout as well.
// Radii and spacings set here are TEST VALUES chosen by the test, entered as user_selected; they are not plant facts.
const ARR = async (members = ['arctostaphylos-uva-ursi', 'achillea-millefolium'], weights = [3, 1]) => { const e = await engine(W), s = e.session; s.setScope({ kind: 'bed', bedId: 'bed.002' });
  const m = s.create({ name: 'R2 test mix', members: members.map((id, i) => ({ plant: { id }, role: i ? 'Accent' : 'Base', weight: weights[i] ?? 1 })) });
  s.apply({ mixId: m.id, edit: { type: 'batch', ops: m.members.flatMap((x) => [{ type: 'set_parameter', memberId: x.id, field: 'radiusM', value: 0.3 }, { type: 'set_parameter', memberId: x.id, field: 'spacing', value: { kind: 'edge_gap_m', valueM: 0.1 } }]) } }); return { e, s, id: m.id }; };
const core = (m) => m.members.map((x) => [x.id, x.plantId, x.weight, x.proportion ? x.proportion.value : null, (x.parameterBasis || []).map((b) => b.field + ':' + b.kind).sort().join(',')]);

await run('R2-ARR', 'the arrangement is changed by a previewed edit: member ids, proportions and their basis are kept; undo and redo are one step', async () => {
  const { s, id } = await ARR(), m0 = s.mix(id), before = core(m0); eq([m0.placementRules.pattern, m0.placementRules.spatialInput, X.arrangementLabel(m0.placementRules.pattern)], ['area_fill', 'area', 'Area fill']);
  const turn = { label: 'arrange as Linear planting', mixId: id, expectRevision: m0.revision, edit: { type: 'set_placement', patch: { pattern: 'row' } } }, pre = s.preview(turn);
  eq([pre.ok, pre.mix.changed.map((c) => c.what), s.mix(id).placementRules.pattern, s.mix(id).revision], [true, ['placement.pattern'], 'area_fill', m0.revision], 'a preview changes nothing');
  s.apply(turn); const m1 = s.mix(id); eq([m1.placementRules.pattern, m1.placementRules.spatialInput, m1.revision, core(m1)], ['row', 'line', m0.revision + 1, before]);
  s.undo(); eq([s.mix(id).placementRules.pattern, s.mix(id).revision, core(s.mix(id))], ['area_fill', m0.revision, before]); s.redo(); eq(s.mix(id).placementRules.pattern, 'row');
  s.apply({ mixId: id, edit: { type: 'set_placement', patch: { pattern: 'points' } } }); eq([s.mix(id).placementRules.pattern, s.mix(id).placementRules.spatialInput, core(s.mix(id))], ['points', 'points', before]);
  throws(() => s.apply({ mixId: id, edit: { type: 'set_placement', patch: { pattern: 'hedge' } } }), 'BAD_VALUE'); eq(s.mix(id).placementRules.pattern, 'points', 'a refused edit leaves the mix as it was');
  eq([X.ARRANGEMENTS, X.ARRANGEMENT_LABEL], [['area_fill', 'points', 'row'], { area_fill: 'Area fill', points: 'Pattern fill', row: 'Linear planting' }]); return { members: before.length, revisions: [m0.revision, s.mix(id).revision] };
});
await run('R2-ARR', 'rules and geometry are two things: a line of one plant is complete in its rules and can be saved before any line exists; the reader takes the line of one application and leaves the mix alone', async () => {
  const { s, id } = await ARR(['polystichum-munitum'], [1]); s.apply({ mixId: id, edit: { type: 'set_placement', patch: { pattern: 'row' } } }); const v = s.mix(id).validation;
  eq([v.ruleState, v.ruleBlockers, v.placementState, v.readiness, v.geometry.input, v.geometry.state], ['validated_input', [], 'concept', 'draft', 'line', 'at_assignment'], 'rules complete; the placement state of contract 0.2 still counts the missing line');
  yes(v.parameterBlockers.length === 1 && /centre line/.test(v.parameterBlockers[0]) && /never written into the mix/.test(v.geometry.note));
  const doc = s.exportPalette({ includeDelta: false }), text = JSON.stringify(doc), chk = s.check(doc); eq([chk.ok, X.checkSchema(X.PALETTE_SCHEMA, doc)], [true, []], 'a row without a line is a valid palette file');
  const bare = X.readPlacementInput(doc, id, { spatialOutput: s.out }); eq([bare.ready, bare.blockers, bare.rules.state, bare.rules.blockers, bare.geometry.required, bare.geometry.supplied], [false, ['a row without a centre line cannot be placed'], 'validated_input', [], 'line', null]);
  const got = X.readPlacementInput(doc, id, { spatialOutput: s.out, geometry: { kind: 'line', ref: 'asg.test.1' } }); eq([got.ready, got.state, got.input.geometryRef, got.input.geometry.supplied, got.input.arrangement.pattern, got.input.arrangement.memberOrder], [true, 'validated_input', null, { kind: 'line', ref: 'asg.test.1', source: 'assignment' }, 'row', null]);
  eq(JSON.stringify(doc), text, 'the palette document is not changed by reading it with a geometry'); eq(s.mix(id).placementRules.geometryRef, null);
  const wrong = X.readPlacementInput(doc, id, { spatialOutput: s.out, geometry: { kind: 'points', ref: 'asg.test.2' } }); eq(wrong.ready, false); yes(wrong.geometry.blockers.some((b) => /needs a line/.test(b)));
  eq(got.input.fit.kind, 'context_only'); yes(/not a fit of the row/.test(got.input.fit.note), 'the areas of the scope are never called a fit of the line'); return { ruleState: v.ruleState, placementState: v.placementState, needs: v.geometry.needs };
});
await run('R2-ARR', 'several plants on a line need their order: none is invented; a provisional order is proposed, recorded as provisional, and becomes final only by the user', async () => {
  const { s, id } = await ARR(); s.apply({ mixId: id, edit: { type: 'set_placement', patch: { pattern: 'row' } } }); let v = s.mix(id).validation;
  eq([v.ruleState, s.mix(id).placementRules.memberOrder ?? null], ['concept', null]); yes(v.ruleBlockers.length === 1 && /order along the line/.test(v.ruleBlockers[0]));
  const rd = s.placementInput(id, { geometry: { kind: 'line', ref: 'asg.x' } }); eq(rd.ready, false, 'a line alone does not make it placeable'); yes(rd.rules.blockers.some((b) => /order along the line/.test(b)) && !rd.geometry.blockers.length);
  const turn = s.planProvisionalParameters(id); eq(turn.rules, ['P-O1']); s.apply(turn); v = s.mix(id).validation; const P = s.mix(id).placementRules;
  eq([P.memberOrder, P.basis.memberOrder, v.ruleState, v.assumed.includes('placement.memberOrder')], [{ kind: 'proportional_sequence' }, 'provisional', 'provisional', true]);
  const prov = s.placementInput(id, { geometry: { kind: 'line', ref: 'asg.x' } }); eq([prov.ready, prov.state, prov.input.arrangement.memberOrder], [true, 'provisional', { kind: 'proportional_sequence', basis: 'provisional' }]); yes(prov.provisional.some((p) => /placement\.memberOrder \(provisional\)/.test(p)));
  s.apply(s.planConfirm(id)); eq([s.mix(id).placementRules.basis.memberOrder, s.mix(id).validation.ruleState], ['user_selected', 'validated_input']);
  const [a, b] = s.mix(id).members.map((x) => x.id); throws(() => s.apply({ mixId: id, edit: { type: 'set_placement', patch: { memberOrder: { kind: 'explicit', memberIds: [a, a] } } } }), 'BAD_VALUE', 'an explicit order names every member with a share'); throws(() => s.apply({ mixId: id, edit: { type: 'set_placement', patch: { memberOrder: { kind: 'explicit', memberIds: [a, 'm99'] } } } }), 'BAD_VALUE');
  s.apply({ mixId: id, edit: { type: 'set_placement', patch: { memberOrder: { kind: 'explicit', memberIds: [a, a, b] } } } }); eq(X.memberOrderOf(s.mix(id)), { kind: 'explicit', memberIds: [a, a, b], dropped: [] });
  s.apply({ mixId: id, edit: { type: 'remove_member', memberId: b } }); eq([s.mix(id).placementRules.memberOrder.memberIds, s.mix(id).validation.ruleState], [[a, a], 'validated_input'], 'a removed member leaves the order'); return { order: s.mix(id).placementRules.memberOrder };
});
await run('R2-ARR', 'a point pattern is its own thing: order and grid are rules of the mix, the grid is proposed from recorded-or-chosen radii as provisional, single-plant spacing is reported as without effect', async () => {
  const { s, id } = await ARR(['achillea-millefolium', 'gaillardia-aristata'], [1, 1]); s.apply({ mixId: id, edit: { type: 'set_placement', patch: { pattern: 'points' } } }); let m = s.mix(id), v = m.validation;
  eq([v.ruleState, v.geometry.input, v.geometry.state, m.placementRules.pointPattern ?? null], ['concept', 'points', 'at_assignment', null]); yes(v.ruleBlockers.some((b) => /order over the points/.test(b)) && v.geometry.notes.some((n) => /must be supplied in Composition/.test(n)));
  const turn = s.planProvisionalParameters(id); eq(turn.rules, ['P-O1', 'P-G1']); s.apply(turn); m = s.mix(id); eq([m.placementRules.pointPattern, m.placementRules.basis.pointPattern, m.validation.ruleState], [{ layout: 'square', spacingM: 0.7 }, 'provisional', 'provisional'], 'P-G1: 2 r + edge gap of the test values (2 × 0.3 + 0.1)');
  throws(() => s.apply({ mixId: id, edit: { type: 'set_placement', patch: { pointPattern: { layout: 'hex', spacingM: 1 } } } }), 'BAD_VALUE'); throws(() => s.apply({ mixId: id, edit: { type: 'set_placement', patch: { pointPattern: { layout: 'square', spacingM: 0 } } } }), 'BAD_VALUE');
  s.apply({ mixId: id, edit: { type: 'set_placement', patch: { pointPattern: { layout: 'triangular', spacingM: 0.9 } } } }); const rd = s.placementInput(id, { geometry: { kind: 'points', ref: 'asg.p' } });
  eq([rd.ready, rd.input.arrangement.pointPattern, rd.input.spatialInput], [true, { layout: 'triangular', spacingM: 0.9, basis: 'user_selected' }, 'points']); yes(rd.warnings.some((w) => /self spacing has no effect on a point pattern/.test(w)));
  eq(s.placementInput(id).blockers, ['a point pattern without points cannot be placed'], 'without the points of an application the reader answers as contract 0.2 did'); return { grid: m.placementRules.pointPattern, notes: s.mix(id).validation.geometry.notes };
});
await run('R2-ARR', 'custom and unknown arrangements are kept and reported as unsupported: nothing turns them into an area fill, in the session or through a file', async () => {
  const { s, id } = await ARR(); for (const pat of ['custom', 'unknown']) { s.apply({ mixId: id, edit: { type: 'set_placement', patch: { pattern: pat } } }); const m = s.mix(id), v = m.validation;
    eq([m.placementRules.pattern, m.placementRules.spatialInput, v.ruleState, v.geometry.state, X.arrangementNeeds(m).supported], [pat, 'unknown', 'concept', 'unsupported', false]); yes(v.parameterBlockers.some((b) => /not supported/.test(b)));
    const doc = s.exportPalette(), e2 = await engine(W), r = e2.session.importPalette(X.clone(doc), { mode: 'replace' }); void r; eq(e2.session.mix(id).placementRules.pattern, pat, 'kept through export and import'); yes(s.placementInput(id).blockers.some((b) => /has no reader/.test(b))); }
  yes(/no reader/.test(X.arrangementLabel('custom')) && X.arrangementLabel('unknown') === 'Arrangement not set'); return { kept: ['custom', 'unknown'] };
});
await run('R2-ARR', 'contract 0.3.0: all three arrangements go through export → import → export unchanged; a 0.2.0 file is still read and a legacy line of several plants then asks for its order', async () => {
  const { s, id } = await ARR(); const pt = s.duplicate(id, 'R2 pattern').id, row = s.duplicate(id, 'R2 line').id;
  s.apply({ mixId: pt, edit: { type: 'set_placement', patch: { pattern: 'points', pointPattern: { layout: 'square', spacingM: 0.8 }, memberOrder: { kind: 'proportional_sequence' } } } }); s.apply({ mixId: row, edit: { type: 'set_placement', patch: { pattern: 'row', memberOrder: { kind: 'explicit', memberIds: ['m1', 'm2'] } } } });
  const doc = s.exportPalette(); eq([doc.schemaVersion, doc.mixes.map((m) => m.placementRules.pattern), X.checkSchema(X.PALETTE_SCHEMA, doc), s.check(doc).ok], ['0.3.0', ['area_fill', 'points', 'row'], [], true]);
  const e2 = await engine(W); e2.session.importPalette(X.clone(doc), { mode: 'replace' }); const again = e2.session.exportPalette(), strip = (d) => JSON.stringify({ ...d, exportedAt: null });
  eq(strip(again) === strip(doc), true, 'export → import → export is the same file but for its time'); eq(e2.session.mix(row).placementRules.memberOrder, { kind: 'explicit', memberIds: ['m1', 'm2'] });
  // a file of contract 0.2.0: no memberOrder, no pointPattern, no ruleState; its row carries the line reference 0.2 allowed
  const old = X.clone(doc); old.schemaVersion = '0.2.0'; for (const m of old.mixes) { delete m.placementRules.memberOrder; delete m.placementRules.pointPattern; if (m.placementRules.basis) { delete m.placementRules.basis.memberOrder; delete m.placementRules.basis.pointPattern; } delete m.validation.ruleState; delete m.validation.ruleBlockers; delete m.validation.geometry; }
  old.mixes.find((m) => m.id === row).placementRules.geometryRef = 'line:legacy';
  eq(X.checkSchema(X.PALETTE_SCHEMA, old), []); const rd = X.readPalette(old, { store: e2.store, out: s.out }); eq([rd.fromVersion, rd.mixes.length], ['0.2.0', 3]); yes(rd.warnings.some((w) => /written as mix palette 0\.2\.0/.test(w)));
  const e3 = await engine(W); e3.session.importPalette(old, { mode: 'replace' }); e3.session.revalidate(row); const lv = e3.session.mix(row).validation, lr = e3.session.placementInput(row);
  eq([e3.session.mix(row).placementRules.pattern, e3.session.mix(row).members.length, lv.geometry.state, lv.ruleState, lr.ready], ['row', 2, 'referenced', 'concept', false]); yes(lr.rules.blockers.some((b) => /order along the line/.test(b)) && !lr.geometry.blockers.length, 'the legacy line reference is honoured; only the order is asked for');
  eq(e3.session.placementInput(id).ready, true, 'the legacy area fill reads as before'); return { versionsRead: X.PALETTE_VERSIONS_READ, legacyRule: lr.rules.blockers };
});
await run('R2-ARR', 'the scope stays a place to check the mix on, never an assignment: moving a line to another scope keeps its arrangement and order, and its areas stay context only', async () => {
  const { s, id } = await ARR(); s.apply({ mixId: id, edit: { type: 'set_placement', patch: { pattern: 'row', memberOrder: { kind: 'proportional_sequence' } } } }); const P0 = X.clone(s.mix(id).placementRules), c0 = core(s.mix(id));
  s.apply({ mixId: id, edit: { type: 'set_scope', scope: { kind: 'bed', bedId: 'bed.003' } } }); const m = s.mix(id); eq([m.scope, m.placementRules, core(m)], [{ kind: 'bed', bedId: 'bed.003' }, P0, c0]);
  eq([m.validation.fit.kind, m.validation.fit.established, m.validation.suitability.spatialInput], ['context_only', null, 'line']); const doc = s.exportPalette(); yes(!JSON.stringify(doc.mixes).includes('"assignment"') && !doc.mixes.some((x) => 'bedAssignment' in x || 'line' in x.placementRules || 'points' in x.placementRules), 'no geometry and no assignment in the palette');
  const auto = s.undoStack.length; s.placementInput(id, { geometry: { kind: 'line', ref: 'a' } }); s.views(id); X.arrangementNeeds(m); eq(s.undoStack.length, auto, 'reading changes nothing and saves nothing'); return { scope: m.scope, fit: m.validation.fit.kind };
});
await run('R2-ARR', 'a proposal may state the order and the grid of its arrangement; they are recorded as proposed, by member id; an unknown member in the order is refused', async () => {
  const e = await engine(W), s = e.session; s.setScope({ kind: 'bed', bedId: 'bed.002' }); await s.ask({ text: 'a regular rhythm of two perennials', interpretation: { requests: [{ text: 'a regular rhythm of two perennials', kind: 'open' }] } });
  const prop = (pl) => ({ proposals: [{ name: 'Rhythm test', rationale: 'Test input written by hand; not AI.', roles: [{ id: 'beat', name: 'Beat', required: true }], members: [{ ref: 'A', plantId: 'achillea-millefolium', role: 'beat', proportion: { share: 0.5, of: 'count' } }, { ref: 'B', plantId: 'gaillardia-aristata', role: 'beat', proportion: { share: 0.5, of: 'count' } }], placement: pl }] });
  const refused = (() => { try { s.submitProposals(prop({ pattern: 'points', memberOrder: { kind: 'explicit', refs: ['A', 'Z'] } }), { source: 'r2-test' }); return null; } catch (err) { return err; } })(); yes(refused && JSON.stringify(refused.detail || refused.message).includes('UNKNOWN_MEMBER'), 'an order naming an unknown member is refused');
  s.submitProposals(prop({ pattern: 'points', memberOrder: { kind: 'explicit', refs: ['A', 'B', 'B'] }, pointPattern: { layout: 'triangular', spacingM: 0.6 } }), { source: 'r2-test' }); const m = s.proposals[0], P = m.placementRules, ids = m.members.map((x) => x.id);
  eq([P.pattern, P.spatialInput, P.memberOrder, P.pointPattern, P.geometryRef], ['points', 'points', { kind: 'explicit', memberIds: [ids[0], ids[1], ids[1]] }, { layout: 'triangular', spacingM: 0.6 }, null]); yes(X.UNCONFIRMED_KINDS.includes(P.basis.memberOrder) && P.basis.memberOrder === P.basis.pointPattern, 'recorded as proposed, not as the user\'s choice');
  s.submitProposals(prop({ pattern: 'area_fill' }), { source: 'r2-test' }); eq(s.proposals.map((x) => x.placementRules.pattern), ['area_fill'], 'one arrangement for a whole answer is a valid answer'); return { basis: P.basis };
});
await run('R2-ARR', 'proportionalSequence is deterministic: counts by largest remainder, each member spread evenly, the same input gives the same order', () => {
  const sq = (sh, n) => X.proportionalSequence(sh, n), a = sq([{ key: 'a', share: 0.5 }, { key: 'b', share: 0.25 }, { key: 'c', share: 0.25 }], 12), cnt = (l, k) => l.filter((x) => x === k).length;
  eq([cnt(a, 'a'), cnt(a, 'b'), cnt(a, 'c'), a.join('')], [6, 3, 3, sq([{ key: 'a', share: 2 }, { key: 'b', share: 1 }, { key: 'c', share: 1 }], 12).join('')]); for (let i = 0; i + 4 <= a.length; i += 4) eq(cnt(a.slice(i, i + 4), 'a'), 2, 'half of every four positions');
  eq([sq([{ key: 'a', share: 1 }], 3), sq([{ key: 'a', share: 1 }, { key: 'b', share: 0 }], 2), sq([], 5), sq([{ key: 'a', share: 1 }], 0)], [['a', 'a', 'a'], ['a', 'a'], [], []]); const seven = sq([{ key: 'a', share: 0.7 }, { key: 'b', share: 0.3 }], 7); eq([cnt(seven, 'a'), cnt(seven, 'b')], [5, 2]); return { twelve: a.join(''), seven: seven.join('') };
});

// ------------------------------------------------------------------------------------------------------------------------
const ok = results.filter((r) => r.ok).length;
window.MIX_ENGINE_TESTS = { ok, total: results.length, results, network: { calls: NET.calls.length }, knowledgeRevision: SEED.meta.knowledgeRevision, site: { id: M.id, dataVersion: M.doc.site.dataVersion }, engine: X.MIX_ENGINE };
document.querySelector('#count').textContent = `${ok} / ${results.length}`;
document.querySelector('#list').innerHTML = results.map((r) => `<div class="${r.ok ? 'ok' : 'no'}">${r.ok ? 'PASS' : 'FAIL'} [${r.gate}] ${r.name.replace(/</g, '&lt;')}${r.ok ? '' : '<br>&nbsp;&nbsp;&nbsp;&nbsp;' + r.detail.replace(/</g, '&lt;')} <span style="opacity:.5">${r.ms} ms</span></div>`).join('');
const sum = document.querySelector('#summary'); sum.textContent = `${ok} of ${results.length} passed`; sum.dataset.done = '1';
