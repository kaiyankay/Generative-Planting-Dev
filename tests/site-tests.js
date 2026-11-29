// Unit tests of the site-model query module (src/site/model.js), run in a browser.
//   A. synthetic fixture: a tilted plane with one lawn, one path, one building, one tree. Known answers.
//      The fixture exists only in this file; it is not UBC data and is never written to data/.
//   B. the real Main Mall dataset: consistency of the published model with its own map.
import { SiteModel } from '../src/site/model.js';
import { areaOf, pointInGeom } from '../src/lib/geom.js';

const results = [];
const T = (name, fn) => { try { const d = fn(); results.push({ name, ok: d === true || d === undefined, detail: d === true || d === undefined ? '' : String(d) }); } catch (e) { results.push({ name, ok: false, detail: String(e.stack || e).slice(0, 400) }); } };
const near = (a, b, tol, what = '') => { if (!(Math.abs(a - b) <= tol)) throw new Error(`${what} expected ${b} +/- ${tol}, got ${a}`); };
const eq = (a, b, what = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
const yes = (c, what) => { if (!c) throw new Error('not true: ' + what); };
const rect = (x0, y0, x1, y1) => ({ type: 'Polygon', coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]] });

// ---------------------------------------------------------------- A. fixture
const GX = 0.05, GY = 0.02, Z0 = 100;                       // z = 100 + 0.05 x + 0.02 y
function fixture({ water = false } = {}) {
  const nx = 60, ny = 50, x0 = -30, y0 = -25, z = new Int16Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = Math.round((Z0 - 90 + GX * (x0 + i + 0.5) + GY * (y0 + j + 0.5)) * 1000);
  const ev = { status: 'source', sourceId: 'fixture' }, cal = { status: 'calculated' }, unk = { status: 'unknown' };
  const doc = {
    schema: 'generative-planting/site-model', site: { id: 'fixture', geometryVersion: 'fx', terrainVersion: 'fx' },
    georef: { mallAxis: { origin: [0, 0], dir: [1, 0], bearingGridDeg: 90 }, contextExtent: { uv: [-25, -20, 25, 20] }, originLonLat: [-123, 49], pointScaleFactor: 1, meridianConvergenceDeg: 0 },
    sections: [{ id: 'section.1', name: 'Section 1', geometry: rect(-12, -8, 12, 8) }],
    layers: {
      buildings: [{ id: 'bld.A', name: 'Fixture hall', geometry: rect(14, -10, 22, 10), baseZ: 100.9, heightM: { value: 12 }, parts: [{ geometry: rect(14, -10, 22, 10), heightM: 12 }] }],
      hardscape: [{ id: 'hs.1', type: 'Pedestrian', geometry: rect(-25, -3, -10, 3) }],
      softscape: [{ id: 'ss.1', type: 'Lawn', geometry: rect(-10, -8, 10, 8) }],
      existingTrees: [{ id: 'tree.1', geometry: { type: 'Point', coordinates: [0, 12] }, present: true, groundZ: 100.24, heightM: { value: 10, evidence: { status: 'measured' } }, crownRadiusM: { value: 3, evidence: { status: 'measured' } }, crownBaseM: { value: 3, evidence: { status: 'measured' } }, leafHabit: { value: 'deciduous' }, form: 'broadleaf' },
        { id: 'tree.gone', geometry: { type: 'Point', coordinates: [1, 1] }, present: false, groundZ: 100, heightM: { value: 5, evidence: { status: 'measured' } }, crownRadiusM: { value: 2, evidence: { status: 'measured' } }, crownBaseM: { value: 1, evidence: { status: 'measured' } }, leafHabit: { value: 'deciduous' }, form: 'broadleaf' }],
      fixedElements: water ? [{ id: 'fx.water.1', kind: 'waterFeature', geometry: rect(-22, 10, -18, 14) }] : [],
      lawnParcels: [{ id: 'lawn.1' }], candidatePlantable: [{ id: 'cp.1a', lawnId: 'lawn.1', sectionId: 'section.1', geometry: rect(-10, -8, 0, 8), areaM2: 160 }, { id: 'cp.1b', lawnId: 'lawn.1', sectionId: 'section.1', geometry: rect(0, -8, 10, 8), areaM2: 160 }],
    },
    terrain: { grid: { file: '', nx, ny, x0, y0, cellM: 1, zOffsetM: 90, zScale: 0.001 }, verticalDatum: 'FIXTURE', evidence: ev, statsInContext: { meanM: 100 } },
    environment: {
      slope: { aspectNullBelowPercent: 0.5, evidence: cal },
      sunExposure: { storage: { file: '', scale: 0.1, nodata: 255, planeSize: 50 * 40, lattice: { u0: -25, v0: -20, cellM: 1, nu: 50, nv: 40 } }, defaultVariant: 'seasonal', variants: { buildingsOnly: '', seasonal: '', allCanopy: '' },
        days: [{ id: 'day', date: '2026-06-21', windowHours: 10, windowLocalStandardTime: ['07:00', '17:00'], planes: { buildingsOnly: 0, seasonal: 1, allCanopy: 2 } }], evidence: cal, analysisVersion: 'fx' },
      soilMoisture: { unit: 'class', value: null, evidence: unk }, soilPH: { unit: 'pH', value: null, evidence: unk },
      soilCharacteristics: { fields: Object.fromEntries(['texture', 'effectiveDepthM', 'drainage', 'compaction', 'organicMatterPct'].map((k) => [k, { value: null, unit: '', evidence: unk }])) },
      proximity: { evidence: cal },
    },
    overrides: [],
  };
  const sunb = new Uint8Array(3 * 2000); for (let p = 0; p < 3; p++) for (let j = 0; j < 40; j++) for (let i = 0; i < 50; i++) sunb[p * 2000 + j * 50 + i] = i >= 39 && i < 47 && j >= 10 && j < 30 ? 255 : [100, 60, 40][p] - (i < 10 ? 10 : 0);
  return new SiteModel(doc, z.buffer, sunb.buffer);
}
const F = fixture();
T('fixture: elevation of a plane is exact between cell centres', () => { for (const [x, y] of [[0, 0], [3.3, -7.1], [-20.25, 11.9], [10, 10]]) near(F.sampleZ(x, y), Z0 + GX * x + GY * y, 0.0006, `z(${x},${y})`); });
T('fixture: outside the grid elevation is null, never 0', () => { eq(F.sampleZ(500, 0), null); eq(F.querySiteAt(500, 0).elevation.value, null); eq(F.querySiteAt(500, 0).elevation.evidence.status, 'unknown'); eq(F.querySiteAt(500, 0).candidatePlantable, null); });
T('fixture: slope and aspect of the plane', () => { const s = F.slopeAt(2, 3); near(s.pct, Math.hypot(GX, GY) * 100, 0.01, 'slope %'); near(s.deg, Math.atan(Math.hypot(GX, GY)) * 180 / Math.PI, 0.01, 'slope deg'); near(s.aspectDeg, (Math.atan2(-GX, -GY) * 180 / Math.PI + 360) % 360, 0.1, 'aspect'); });
T('fixture: a flat plane has slope 0 and null aspect', () => { const m = fixture(); m.tz.fill(10000); const s = m.slopeAt(0, 0); near(s.pct, 0, 1e-9); eq(s.aspectDeg, null); eq(m.querySiteAt(0, 0).aspect.value, null); });
T('fixture: distance to the path edge, inside = 0', () => { near(F.proximityAt(-5, 0).path.value, 5, 1e-3); near(F.proximityAt(-5, 6).path.value, Math.hypot(5, 3), 1e-3); eq(F.proximityAt(-15, 0).path.value, 0); eq(F.proximityAt(-5, 0).path.nearestId, 'hs.1'); });
T('fixture: distance to the building and to the tree trunk and crown', () => { const p = F.proximityAt(4, 0); near(p.building.value, 10, 1e-3); near(p.treeTrunk.value, Math.hypot(4, 12), 1e-3); near(p.treeCrown.value, Math.hypot(4, 12) - 3, 1e-3); eq(F.proximityAt(1, 11).treeCrown.value, 0); eq(p.treeTrunk.nearestId, 'tree.1'); });
T('fixture: a removed tree is not a distance target', () => { yes(F.proximityAt(1, 1).treeTrunk.value > 10, 'tree.gone ignored'); });
T('fixture: no target of a kind returns null, not 0 or Infinity', () => { const p = F.proximityAt(0, 0); eq(p.water.value, null); eq(p.water.evidence.status, 'unknown'); eq(p.fixed.value, null); const W = fixture({ water: true }); near(W.proximityAt(-20, 0).water.value, 10, 1e-3); });
T('fixture: surfaces and candidate flags', () => { const a = F.querySiteAt(-5, 0), b = F.querySiteAt(-15, 0), c = F.querySiteAt(18, 0), d = F.querySiteAt(-5, 15);
  eq([a.surface, a.candidatePlantable, a.candidateId, a.sectionId], ['softscape', true, 'cp.1a', 'section.1']); eq([b.surface, b.candidatePlantable], ['hardscape', false]); eq([c.surface, c.candidatePlantable, c.buildingId], ['building', false, 'bld.A']); eq([d.surface, d.candidatePlantable], ['unclassified', false]); });
T('fixture: under a building slope and sun are null and elevation is marked estimated', () => { const c = F.querySiteAt(18, 0); eq(c.slope.value, null); eq(c.sunExposure.value, null); eq(c.elevation.evidence.status, 'estimated'); });
T('fixture: sun value, window and bounds come from the stored planes', () => { const a = F.querySiteAt(-5, 0, { day: 'day' }).sunExposure; eq([a.value, a.windowHours, a.bounds.buildingsOnly, a.bounds.allCanopy, a.unit], [6, 10, 10, 4, 'h/day']); eq(F.querySiteAt(-20, 0, { day: 'day' }).sunExposure.value, 5); });
T('fixture: soil is unknown with null values', () => { const a = F.querySiteAt(-5, 0); eq([a.soilMoisture.value, a.soilPH.value, a.soilPH.evidence.status], [null, null, 'unknown']); for (const k of Object.keys(a.soilCharacteristics)) eq(a.soilCharacteristics[k].value, null); });
T('fixture: mall-axis frame round trip', () => { const m = fixture(); m.ax = { ox: 3, oy: -2, dx: Math.cos(1), dy: Math.sin(1) }; const [u, v] = m.uv(7.5, 4.25), [x, y] = m.xy(u, v); near(x, 7.5, 1e-9); near(y, 4.25, 1e-9); const p = m.xy(10, 0); near(Math.hypot(p[0] - 3, p[1] + 2), 10, 1e-9); });
T('fixture: design extent by piece, lawn, section and all', () => { eq(F.getDesignExtent(['cp.1b']).ids, ['cp.1b']); eq(F.getDesignExtent(['lawn.1']).ids, ['cp.1a', 'cp.1b']); eq(F.getDesignExtent(['section.1']).areaM2, 320); eq(F.getDesignExtent('all').ids.length, 2); near(areaOf(F.getDesignExtent('all').geometry), 320, 1e-6);
  let threw = false; try { F.getDesignExtent(['cp.nope']); } catch { threw = true; } yes(threw, 'unknown id rejected'); });
T('fixture: region summary is area weighted and matches the plane', () => { const s = F.summarize(['cp.1a']); near(s.elevation.mean, Z0 + GX * -5 + GY * 0, 0.01, 'mean z'); near(s.elevation.min, Z0 + GX * -10 + GY * -8, 0.03); near(s.slope.mean, Math.hypot(GX, GY) * 100, 0.03); eq(s.areaM2, 160); near(s.sampledAreaM2, 160, 0.5); eq(s.elevation.validCoverage, 1); eq(s.candidateFraction, 1);
  eq([s.soil.soilPH.knownFraction, s.soil.soilPH.unknownFraction, s.soil.soilPH.status], [0, 1, 'unknown']);
  let sum = 0, n = 0; for (let y = -7.75; y < 8; y += 0.5) for (let x = -9.75; x < 0; x += 0.5) { sum += Math.hypot(x + 10, Math.max(0, Math.abs(y) - 3)); n++; } near(s.proximity.path.mean, sum / n, 0.002, 'mean distance to the path'); eq(s.samples, n); });
T('fixture: an override adds a value with its own evidence and leaves the source unknown', () => { const m = fixture();
  const id = m.addOverride({ layer: 'soilPH', geometry: rect(-10, -8, -5, 8), value: 6.2, unit: 'pH', evidence: { status: 'user_defined', date: '2026-11-28', method: 'designer statement' } });
  const a = m.querySiteAt(-7, 0).soilPH, b = m.querySiteAt(-2, 0).soilPH; eq([a.value, a.evidence.status, a.evidence.date, a.overrideId, a.base.value, a.base.evidence.status], [6.2, 'user_defined', '2026-11-28', id, null, 'unknown']); eq([b.value, b.evidence.status], [null, 'unknown']);
  eq(m.doc.environment.soilPH.value, null); const s = m.summarize(['cp.1a']); near(s.soil.soilPH.knownFraction, 0.5, 0.01); near(s.soil.soilPH.valuesByAreaFraction['6.2'], 0.5, 0.01);
  m.addOverride({ layer: 'soilMoisture', extentIds: ['cp.1b'], value: 'moist', evidence: { status: 'measured', date: '2026-10-01', method: 'probe' } }); eq(m.querySiteAt(5, 0).soilMoisture.value, 'moist'); eq(m.querySiteAt(-7, 0).soilMoisture.value, null);
  m.addOverride({ layer: 'soilCharacteristics.texture', extentIds: ['cp.1b'], value: 'sandy loam', evidence: { status: 'user_defined', date: '2026-11-28' } }); eq(m.querySiteAt(5, 0).soilCharacteristics.texture.value, 'sandy loam'); eq(m.querySiteAt(5, 0).soilCharacteristics.drainage.value, null);
  yes(m.removeOverride(id), 'removed'); eq(m.querySiteAt(-7, 0).soilPH.value, null); });
T('fixture: a later override wins where two overlap; the earlier one stays listed', () => { const m = fixture(); m.addOverride({ layer: 'soilPH', extentIds: ['cp.1a'], value: 6, evidence: { status: 'user_defined', date: '2026-01-01' } }); m.addOverride({ layer: 'soilPH', geometry: rect(-8, -2, -6, 2), value: 7.1, evidence: { status: 'measured', date: '2026-06-01', method: 'lab' } });
  eq(m.querySiteAt(-7, 0).soilPH.value, 7.1); eq(m.querySiteAt(-3, 0).soilPH.value, 6); eq(m.listOverrides().length, 2); });
T('fixture: malformed overrides are rejected', () => { const m = fixture(); let n = 0; for (const o of [{ layer: 'sunExposure', extentIds: ['cp.1a'], value: 3, evidence: { status: 'user_defined', date: '2026-01-01' } }, { layer: 'soilPH', extentIds: ['cp.1a'], value: 6, evidence: { status: 'user_defined' } }, { layer: 'soilPH', extentIds: ['cp.1a'], value: 6, evidence: { status: 'guess', date: '2026-01-01' } }, { layer: 'soilPH', value: 6, evidence: { status: 'user_defined', date: '2026-01-01' } }, { layer: 'soilPH', extentIds: ['cp.1a'], value: null, evidence: { status: 'user_defined', date: '2026-01-01' } }]) { try { m.addOverride(o); } catch { n++; } } eq(n, 5); eq(m.listOverrides().length, 0); });
T('fixture: section profile meets ground, lawn, path, building and tree', () => { const P = F.profile(-24, 0, 24, 0, { depthM: 20 }); near(P.lengthM, 48, 1e-9); near(P.bearingDeg, 90, 1e-9); near(P.lookingDeg, 0, 1e-9);
  eq(P.runs.map((r) => r.kind), ['hardscape', 'candidate', 'candidate', 'unclassified', 'building', 'unclassified']); const b = P.runs.find((r) => r.kind === 'building'); near(b.s0, 38, 0.26); near(b.topZ, 112.9, 1e-6);
  near(P.points[40].z, Z0 + GX * (-24 + 10), 0.0006); eq(P.trees.map((t) => t.id), ['tree.1']); near(P.trees[0].offset, 12, 1e-9); eq(P.trees[0].cut, false); eq(P.subsurface.status, 'unknown'); });
T('fixture: numeric fields report no-data as NaN and export it as null', () => { const f = F.field('slope'); yes(Number.isNaN(f.values[20 * 50 + 42]), 'under building'); yes(f.validFraction < 1 && f.validFraction > 0.8, 'valid fraction'); const e = F.exportField('slope'); eq(e.values[20 * 50 + 42], null); near(e.values[0], 5.385, 0.01); });

// ---------------------------------------------------------------- B. real dataset
const M = await SiteModel.load('../data/main-mall/');
const cen = (g) => { let x = 0, y = 0, n = 0; for (const p of g.coordinates.flat(g.type === 'Polygon' ? 1 : 2)) { x += p[0]; y += p[1]; n++; } return [x / n, y / n]; };
const inside = (c) => { const g = c.geometry, b = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of g.coordinates.flat(g.type === 'Polygon' ? 1 : 2)) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); } for (let k = 1; k < 400; k++) { const x = b[0] + (b[2] - b[0]) * ((k * 0.618) % 1), y = b[1] + (b[3] - b[1]) * ((k * 0.381) % 1); if (pointInGeom(g, x, y)) return [x, y]; } return cen(g); };
const REC = {};          // query record for the docs
T('main mall: model identity and frame', () => { eq(M.id, 'ubc-main-mall-s3-5'); eq(M.doc.georef.projectedCrs, 'EPSG:26910'); eq(M.doc.terrain.verticalDatum, 'CGVD2013'); eq(M.doc.terrain.verticalExaggeration, 1); near(M.doc.georef.mallAxis.bearingGridDeg, 152, 2); eq(M.sections.map((s) => s.id), ['section.3', 'section.4', 'section.5']); });
T('main mall: query inside a lawn (candidate piece of Section 4)', () => { const c = M.byId.get('cp.mm.04'), [x, y] = inside(c), q = M.querySiteAt(x, y, { day: 'summer-solstice' }); REC.lawn = q;
  eq([q.inContext, q.surface, q.softscapeType, q.candidatePlantable, q.candidateId, q.sectionId, q.hardscapeId, q.buildingId], [true, 'softscape', 'Lawn', true, 'cp.mm.04', 'section.4', null, null]);
  yes(q.elevation.value > 89 && q.elevation.value < 92.5, 'elevation on the mall'); eq(q.elevation.evidence.status, 'source'); yes(q.slope.value >= 0 && q.slope.value < 15, 'gentle slope'); yes(q.sunExposure.value !== null && q.sunExposure.value <= q.sunExposure.windowHours, 'sun within the window');
  eq([q.soilMoisture.value, q.soilPH.value], [null, null]); yes(q.proximity.path.value > 0 && q.proximity.path.value < 8, 'a path within 8 m'); yes(q.proximity.building.value > 15, 'buildings stand back'); });
T('main mall: query on the path between two lawn panels', () => { const a = M.byId.get('cp.mm.04'), b = M.byId.get('cp.mm.05'); let best = null;
  for (const p of a.geometry.coordinates.flat(1)) for (const q of b.geometry.coordinates.flat(1)) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (!best || d < best.d) best = { d, x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2 }; }
  const q = M.querySiteAt(best.x, best.y); REC.path = q; eq([q.surface, q.candidatePlantable, q.candidateId, q.softscapeId], ['hardscape', false, null, null]); eq(q.proximity.path.value, 0); yes(q.hardscapeType === 'Pedestrian', 'pedestrian paving'); yes(best.d > 1.5 && best.d < 6, 'path width between the panels ' + best.d.toFixed(2)); });
T('main mall: query beside an oak and beside a building', () => { const t = M.byId.get('tree.2017'), c = t.geometry.coordinates, q = M.querySiteAt(c[0] + 2, c[1] + 1); REC.tree = q;
  near(q.proximity.treeTrunk.value, Math.hypot(2, 1), 1e-3); eq(q.proximity.treeTrunk.nearestId, 'tree.2017'); eq(q.proximity.treeCrown.value, 0); yes(q.underCrownOf.includes('tree.2017'), 'under its crown'); eq(q.candidatePlantable, false);
  const b = M.byId.get('bld.VBL10067'), [u0] = M.uv(...cen(b.geometry)); let p = null; for (let v = -10; v > -60; v -= 0.25) { const [x, y] = M.xy(u0, v); if (M.aBld.at(x, y)) { p = M.xy(u0, v + 1.25); break; } } const qb = M.querySiteAt(p[0], p[1]); REC.building = qb;
  near(qb.proximity.building.value, 1.1, 0.35, 'distance to the wall'); eq(qb.proximity.building.nearestId, 'bld.VBL10067'); eq(qb.buildingId, null); });
T('main mall: no path cell is ever candidate (1 m lattice over the context)', () => { let both = 0, cand = 0, n = 0; M.lattice(1, (x, y) => { n++; const q = M.querySiteAt(x, y, { proximity: false }); if (q.candidatePlantable) { cand++; if (q.surface !== 'softscape' || q.hardscapeId || q.buildingId || q.waterId) both++; } return 0; }); eq(both, 0); near(cand, M.getDesignExtent('all').areaM2, 45, 'candidate cells vs area'); yes(n === 240 * 164, 'lattice size'); });
T('main mall: every candidate piece is existing lawn inside its section', () => { for (const c of M.candidates) { const [x, y] = inside(c), q = M.querySiteAt(x, y, { proximity: false }); eq([q.softscapeType, q.sectionId, q.candidateId], ['Lawn', c.sectionId, c.id], c.id); near(areaOf(c.geometry), c.areaM2, 0.02, c.id + ' area'); } });
T('main mall: two different regions, repeatable summaries', () => { const a1 = M.summarize(['section.3']), a2 = M.summarize(['section.3']), b = M.summarize(['section.5']); REC.section3 = a1; REC.section5 = b; eq(a1, a2); yes(a1.areaM2 !== b.areaM2 && a1.elevation.mean !== b.elevation.mean, 'regions differ');
  yes(b.elevation.mean > a1.elevation.mean, 'the mall rises towards University Boulevard'); near(a1.areaM2, 647.5, 1); near(b.areaM2, 296.9, 1); eq([a1.soil.soilPH.unknownFraction, b.soil.soilMoisture.unknownFraction], [1, 1]); eq(a1.elevation.validCoverage, 1); yes(a1.sunExposure.validCoverage > 0.99, 'sun coverage'); });
T('main mall: selection never changes the site', () => { const before = JSON.stringify([M.hardscape.length, M.softscape.length, M.trees.length, M.querySiteAt(0, 0)]); M.getDesignExtent(['cp.mm.01', 'cp.mm.06']); M.summarize(['cp.mm.02']); eq(JSON.stringify([M.hardscape.length, M.softscape.length, M.trees.length, M.querySiteAt(0, 0)]), before); });
T('main mall: sun bounds are ordered at every candidate sample, all four days', () => { for (const d of M.sun.days) for (const c of M.candidates) { const [x, y] = inside(c), a = M.sunHours(x, y, d.id, 'allCanopy'), s = M.sunHours(x, y, d.id, 'seasonal'), b = M.sunHours(x, y, d.id, 'buildingsOnly'); yes(a <= s && s <= b && b <= d.windowHours + 1e-9, `${c.id} ${d.id}: ${a} ${s} ${b}`); } });
T('main mall: elevation query equals the tree ground levels stored by the pipeline (grid registration)', () => { for (const t of M.trees) near(M.sampleZ(...t.geometry.coordinates), t.groundZ, 0.011, t.id); });
T('main mall: real sections along and across the mall', () => { const P = M.sectionPresets(), L = M.profile(...P.find((p) => p.id === 'long').cut), X = M.profile(...P.find((p) => p.id === 'cross-4').cut); near(L.lengthM, 228, 0.5); near(L.bearingDeg, M.doc.georef.mallAxis.bearingGridDeg, 0.01);
  yes(L.runs.filter((r) => r.kind === 'candidate').length >= 6, 'the long cut crosses the lawn pieces'); yes(L.runs.some((r) => r.kind === 'hardscape') && L.runs.some((r) => r.kind === 'water'), 'paths and the fountain'); yes(L.points.at(-1).z - L.points[0].z > 1.5, 'rises ' + (L.points.at(-1).z - L.points[0].z).toFixed(2) + ' m');
  eq(X.runs.filter((r) => r.kind === 'candidate').length, 1); yes(X.runs.some((r) => r.kind === 'building'), 'a building is cut'); yes(X.trees.length > 3, 'trees projected'); REC.profiles = { long: { lengthM: L.lengthM, rise: L.points.at(-1).z - L.points[0].z, runs: L.runs.length }, cross4: { lengthM: X.lengthM, runs: X.runs.map((r) => r.kind) } }; });
T('main mall: unknown layers stay unknown in the status report', () => { const s = M.layerStatus(); eq([s.soilMoisture.status, s.soilPH.status, s.soilCharacteristics.status], ['unknown', 'unknown', 'unknown']); eq([s.elevation.status, s.slope.status, s.sunExposure.status, s.proximity.status], ['source', 'calculated', 'calculated', 'calculated']); });
T('main mall: no planting design data exists in this phase', () => { for (const k of ['plantingBeds', 'environmentalCells', 'bedEnvironmentOverlay', 'plantingMix', 'plantInstances']) eq(M.doc.futureLayers[k], null); yes(!('species' in M.doc) && !('placements' in M.doc), 'no plant records in the site schema'); });

const ok = results.filter((r) => r.ok).length;
document.querySelector('#count').textContent = `${ok}/${results.length}`;
document.querySelector('#list').innerHTML = results.map((r) => `<div class="${r.ok ? 'ok' : 'no'}">${r.ok ? 'PASS' : 'FAIL'} ${r.name}${r.ok ? '' : ' -> ' + r.detail.replace(/</g, '&lt;')}</div>`).join('');
const round = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
window.SITE_TESTS = { ok, total: results.length, results, queryRecord: round(REC) };
document.querySelector('#summary').dataset.done = '1';
