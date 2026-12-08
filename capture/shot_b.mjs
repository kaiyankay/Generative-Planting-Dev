// SHOT B capture (Round 02B): Conditions × Beds → Zones, then one Design Priority change on B04, in the merged product (6cab752).
// Two isolated profiles, nothing outside this folder changes:
//  1. a scout profile imports the beds only to measure them, and returns the "sheet camera": the product's own plan camera
//     (same azimuth and elevation as its Zones view) fitted so the planting strip is centred in the 1920×1080 frame;
//  2. the capture profile: Main Mall → 02 Spatial Planning → the conditions sheet BEFORE any bed exists → Beds → Import shape
//     (the real file chooser, MainMall_Drift_Beds.geojson, unchanged) → Add 11 beds → beds sheet → Zones → zones sheet,
//     all three at the sheet camera in the product's own clean display mode (ui=0); then the real UI: B04 selected on the plan
//     (the product frames it), a clean sheet at that camera, hover and click "Spatial" (virtual clock, every 16 ms), after.
// Registration is measured, not assumed: canvas rect, camera and the screen position of two bed reference points per frame.
import { serveProduct, openBrowser, BASE, settle, wait, Log, clickReal, ROOT } from './lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const RAW = `${ROOT}/assets/captures/raw/shot-b`, OUT = `${ROOT}/assets/captures/shot-b`;
mkdirSync(RAW, { recursive: true }); mkdirSync(OUT, { recursive: true });
const GEO = `${ROOT}/assets/data/MainMall_Drift_Beds.geojson`;
const srv = await serveProduct();

async function open() {
  const b = await openBrowser({ scale: 2 }); const page = b.page;
  await page.goto(BASE); await page.waitForFunction(() => document.querySelector('#app')?.dataset.ready === '1' && window.GP, null, { timeout: 180000 });
  await page.evaluate(() => document.fonts.ready); await wait(1200); return b;
}
const assembled = (page) => page.waitForFunction(() => GP.view.state().base.labels === true && GP.view.state().base.candidatePlantable === true && !GP.view.scene()._tween, null, { timeout: 120000 });
async function toSpatial(page, log) {
  await clickReal(page, log, '[data-start-card=demo]', 'Main Mall', { settleMs: 1500 }); await assembled(page); await settle(page, 1200);
  await clickReal(page, log, 'button[data-stage=spatial]:visible', '02 Spatial Planning', { settleMs: 3000 });
}
async function importBeds(page, log) {
  await clickReal(page, log, 'button[data-step=beds]', 'Beds', { settleMs: 1500 });
  await clickReal(page, log, '[data-bedtool=import]', 'Import shape', { chooser: GEO, settleMs: 3500 });
  await clickReal(page, log, '[data-shape-add]', 'Add 11 beds', { settleMs: 3000 });
}
const clean = async (page, on) => { await page.evaluate((v) => { document.querySelector('#app').dataset.ui = v ? '0' : '1'; GP.design.ui.set({}); window.dispatchEvent(new Event('resize')); }, on); await settle(page, 900); };
// reference points: the outline-box corners of B01 and B11 (the two ends of the strip) and B04's own box
const REFS = () => { const bb = (id) => GP.design.ui.bbox(id); const a = bb('bed.001'), z = bb('bed.011'), f = bb('bed.004'); return { strip: [[a[0], a[1]], [z[2], z[3]]], b04: [[f[0], f[1]], [f[2], f[3]]] }; };
const reg = (page) => page.evaluate((refsSrc) => { const R = eval(refsSrc)(); const c = document.querySelector('#c3d').getBoundingClientRect(); const pr = (pts) => pts.map((p) => GP.view.screenOf(p[0], p[1]).map((v) => Math.round(v * 100) / 100));
  return { canvas: [c.x, c.y, c.width, c.height], cam: GP.view.camera(), strip: pr(R.strip), b04: pr(R.b04), local: R }; }, `(${REFS})`);

// ---------------------------------------------------------------- 1. scout: the sheet camera
let SHEET;
{
  const log = new Log('shot-b-scout'); const { ctx, page } = await open();
  try {
    await toSpatial(page, log); await importBeds(page, log); await clickReal(page, log, 'button[data-step=zones]', 'Zones', { settleMs: 2500 });
    const CZ = await page.evaluate(() => GP.view.camera());
    await clean(page, true);
    SHEET = await page.evaluate((CZ) => { const s = GP.view.scene(), pts = []; for (const b of GP.design.getBeds()) { const polys = b.geometry.type === 'MultiPolygon' ? b.geometry.coordinates : [b.geometry.coordinates]; for (const P of polys) for (const q of P[0]) pts.push([q[0], q[1], s.zAt(q[0], q[1])]); }
      return s.frame(pts, CZ.az, CZ.el, { l: 150, r: 150, t: 300, b: 300 }); }, CZ);
    log.add('state', { zonesCamera: CZ, sheetCamera: SHEET }); log.save(OUT); console.log('sheet camera', JSON.stringify(SHEET), 'zones camera', JSON.stringify(CZ));
  } finally { await ctx.close(); }
}

// ---------------------------------------------------------------- 2. capture
const log = new Log('shot-b'); const { ctx, page } = await open();
const frames = {};
async function grab(name, note) { await settle(page, 300); await page.screenshot({ path: `${RAW}/${name}.png`, timeout: 180000 }); frames[name] = { note, ...(await reg(page).catch(() => ({}))) }; log.add('frame', { name, note }); console.log('frame', name); }
const setCam = async (c) => { await page.evaluate((c) => GP.view.setCamera(c), c); await settle(page, 900); };
try {
  await toSpatial(page, log);
  // the conditions alone, before any bed exists (refs are measured later, once the beds exist, at the same camera)
  await clean(page, true); await setCam(SHEET);
  await page.screenshot({ path: `${RAW}/sheet_conditions.png`, timeout: 180000 }); frames.sheet_conditions = { note: 'clean, ui=0, before the beds', canvas: await page.evaluate(() => { const c = document.querySelector('#c3d').getBoundingClientRect(); return [c.x, c.y, c.width, c.height]; }), cam: await page.evaluate(() => GP.view.camera()) };
  await clean(page, false); await settle(page, 800);
  await importBeds(page, log);
  await clean(page, true); await setCam(SHEET); await grab('sheet_beds', 'clean, ui=0, the 11 imported beds');
  await clean(page, false); await clickReal(page, log, 'button[data-step=zones]', 'Zones', { settleMs: 2500 });
  const CZ = await page.evaluate(() => GP.view.camera());
  await clean(page, true); await setCam(SHEET); await grab('sheet_zones', 'clean, ui=0, Zones · Global Habitat');
  await page.evaluate(() => { GP.design.zones.set(false); GP.design.ui.setStep('conditions'); }); await settle(page, 1500); await setCam(SHEET); await grab('sheet_conditions_check', 'clean, conditions step after import (registration check only)');
  await page.evaluate(() => GP.design.zones.set(true)); await settle(page, 1500);
  // back to the real UI, at the camera the Zones view chose
  await clean(page, false); await setCam(SHEET); await grab('ui_zones', 'Zones · UI · Global Habitat, at the sheet camera');
  const zonesOf = () => page.evaluate(() => { const o = GP.design.contract.get(); return o.zones.filter((z) => z.bedId === 'bed.004').map((z) => ({ id: z.zoneId, priority: z.priority, label: z.label || z.classLabel || null, areaM2: Math.round(z.areaM2 * 10) / 10 })); });
  const before = await zonesOf(), totalBefore = await page.evaluate(() => GP.design.contract.get().zones.length);
  // select B04 on the plan, at a point well inside its outline (the largest part, nearest its middle)
  const pt = await page.evaluate(() => { const b = GP.design.getBeds().find((x) => x.bedId === 'bed.004'); const polys = b.geometry.type === 'MultiPolygon' ? b.geometry.coordinates : [b.geometry.coordinates];
    const inRing = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
    const area = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
    const P = polys.slice().sort((a, b2) => area(b2[0]) - area(a[0]))[0], r = P[0]; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; let best = null;
    for (let i = 0; i <= 60; i++) for (let j = 0; j <= 60; j++) { const x = x0 + ((x1 - x0) * i) / 60, y = y0 + ((y1 - y0) * j) / 60; if (!inRing(r, x, y) || P.slice(1).some((h) => inRing(h, x, y))) continue; let dmin = Infinity; for (let k = 0; k < r.length - 1; k++) { const a = r[k], c = r[k + 1], dx = c[0] - a[0], dy = c[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); dmin = Math.min(dmin, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)); } const score = dmin - 0.05 * Math.hypot(x - cx, y - cy); if (!best || score > best.s) best = { s: score, x, y }; }
    return { local: [best.x, best.y], screen: GP.view.screenOf(best.x, best.y) }; });
  // from here the product clock is virtual: the selection's camera move (the product's own flyTo) is sampled every 12.5 ms
  await page.mouse.move(1560, 980, { steps: 4 }); await settle(page, 600); await grab('ui_zones_rest', 'Zones · UI · cursor at rest');
  await page.clock.install(); await page.clock.pauseAt(Date.now() + 1000); await page.clock.runFor(100);
  const grabC = async (name, note) => { await page.screenshot({ path: `${RAW}/${name}.png`, timeout: 180000 }); frames[name] = { note, ...(await reg(page).catch(() => ({}))) }; log.add('frame', { name, note }); };
  await page.mouse.move(pt.screen[0], pt.screen[1], { steps: 10 }); await page.clock.runFor(250); await grabC('ui_zones_hover_b04', 'pointer on B04, before the press');
  await page.mouse.down(); await page.mouse.up(); log.add('click', { label: 'B04 Cairn Embrace (on the plan)', x: Math.round(pt.screen[0]), y: Math.round(pt.screen[1]), local: pt.local });
  let nf = 0; await grabC(`fly_${String(nf++).padStart(3, '0')}`, 'B04 selected · product camera move');
  for (let g = 0; g < 200; g++) { await page.clock.runFor(12.5); await grabC(`fly_${String(nf++).padStart(3, '0')}`, 'product camera move'); if (!(await page.evaluate(() => !!GP.view.scene()._tween)) && g > 4) break; }
  for (let k = 0; k < 4; k++) { await page.clock.runFor(12.5); await grabC(`fly_${String(nf++).padStart(3, '0')}`, 'move ended'); }
  await page.clock.runFor(1500);
  if (!(await page.evaluate(() => GP.design.ui.state().selBed === 'bed.004'))) throw new Error('plan click did not select B04');
  const CB = await page.evaluate(() => GP.view.camera());
  await grabC('ui_b04_habitat_cursor', 'B04 selected · follows Global Habitat (pointer still on the bed)');
  await page.mouse.move(1560, 980, { steps: 8 }); await page.clock.runFor(300); await grabC('ui_b04_habitat', 'B04 selected · follows Global Habitat');
  // the priority control: hover, then click (the product changes it at once; a few frames confirm nothing animates)
  const chip = await page.evaluate(() => { const e = [...document.querySelectorAll('[data-bed-scheme=spatial]')].find((x) => x.offsetParent); const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  const hx = chip[0] + chip[2] * 0.8, hy = chip[1] + chip[3] * 0.78;
  await page.mouse.move(hx, hy, { steps: 12 }); await page.clock.runFor(300); await grabC('ui_b04_hover_spatial', 'hover on Spatial');
  await page.mouse.down(); await page.mouse.up(); log.add('click', { label: 'Spatial (B04 priority)', x: Math.round(hx), y: Math.round(hy), box: chip.map(Math.round) });
  for (let i = 0; i < 6; i++) { await page.clock.runFor(16); await page.screenshot({ path: `${RAW}/spatial_${String(i).padStart(3, '0')}.png`, timeout: 180000 }); }
  await page.clock.runFor(1500); await grabC('ui_b04_spatial', 'B04 · its own priority: Spatial (cursor still on the chip)');
  await page.mouse.move(1560, 980, { steps: 8 }); await page.clock.runFor(400); await grabC('ui_b04_spatial_rest', 'B04 · Spatial, cursor at rest');
  const after = await zonesOf(), totalAfter = await page.evaluate(() => GP.design.contract.get().zones.length);
  writeFileSync(`${OUT}/state.json`, JSON.stringify({ product: process.env.PI_SHA || '6cab752', viewport: [1920, 1080], dpr: 2, cameras: { sheet: SHEET, zonesUi: CZ, b04: CB }, b04Click: pt, chip, flyFrames: nf, zones: { before, after, totalBefore, totalAfter }, frames }, null, 1));
  log.save(OUT); console.log('B04 before', JSON.stringify(before), 'after', JSON.stringify(after), totalBefore, totalAfter);
} finally { await ctx.close(); srv.kill(); }
