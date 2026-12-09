// CHAPTER 02 capture (Film Production 01): Z01 Conditions, Z02 Import shape, Z03 Zones + B05, Z04 B03 Light and B04 Spatial, then the
// mixed-priority framework. Product 6cab752, isolated throw-away profile (nothing outside this folder is read or written), 1920×1080 CSS px
// at 2× pixels. The camera of 02 is Round 02B's sheet camera (the product's own plan azimuth and elevation, centred on the planting strip),
// so every UI frame registers with Round 02B's three clean sheets (assets/captures/r02b/shot-b) used in Z03.
//   Z00: Main Mall → Plan → hover and click "Spatial Planning →" (the end of chapter 01).
//   Z01: Conditions: Sun exposure → Canopy coverage → Slope → Soil moisture (unknown), each a real click in Layers.
//   Z02: Beds → Import shape (real file chooser: MainMall_Drift_Beds.geojson, unchanged) → the import preview → Add 11 beds.
//   Z03: Zones (Global Habitat) → B05 on the plan (the product's camera move, sampled every 12.5 ms) → its Habitat zones.
//   Z04: All beds → B03 on the plan → Light → All beds → B04 on the plan → Spatial. Then the remaining overrides of the design report
//        (B02, B08, B09 Spatial; B10, B11 Light) by the same real controls without recording, and the whole framework: 31 zones.
import { serveProduct, openBrowser, BASE, settle, wait, Log, ROOT } from './lib.mjs';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
const RAW = `${ROOT}/assets/captures/raw/ch02`, OUT = `${ROOT}/assets/captures/ch02`, GEO = `${ROOT}/assets/data/MainMall_Drift_Beds.geojson`;
mkdirSync(RAW, { recursive: true }); mkdirSync(OUT, { recursive: true });
const SHEET = JSON.parse(readFileSync(`${ROOT}/../Animation_Round02B/assets/captures/shot-b/state.json`, 'utf8')).cameras.sheet;
const log = new Log('ch02'); const srv = await serveProduct(); const { ctx, page } = await openBrowser({ scale: 2 });
const frames = {}; let mouse = [1700, 950]; let clockOn = false; const clicks = {};
const tick = async (ms) => { if (clockOn) await page.clock.runFor(ms); else await settle(page, ms); };
const rectOf = (sel) => page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.offsetParent || x.getClientRects().length); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10); }, sel);
const info = () => page.evaluate(() => { const u = GP.design.ui.state(); return { cam: GP.view.camera(), step: u.step, selBed: u.selBed, zones: GP.design.contract.get().zones.length, insp: (document.querySelector('#dinspect') || {}).innerText?.slice(0, 500) || null }; });
async function grab(name, note, extra = {}) { if (!clockOn) await settle(page, 350); await page.screenshot({ path: `${RAW}/${name}.png`, timeout: 240000 }); frames[name] = { note, mouse: [...mouse], ...(await info().catch(() => ({}))), ...extra }; log.add('frame', { name, note }); console.log('frame', name); }
async function moveTo(x, y, steps = 12) { await page.mouse.move(x, y, { steps }); mouse = [Math.round(x * 10) / 10, Math.round(y * 10) / 10]; await tick(250); }
const aim = (r, ax = 0.5, ay = 0.5) => [r[0] + r[2] * ax, r[1] + r[3] * ay];
async function press(label, box) { await page.mouse.down(); await page.mouse.up(); log.add('click', { label, x: mouse[0], y: mouse[1], box }); console.log('click', label, mouse); }
async function hoverClick(key, sel, label, name, note, ax = 0.7, ay = 0.85) { const r = await rectOf(sel); if (!r) throw new Error('no ' + sel); const [x, y] = aim(r, ax, ay); await moveTo(x, y, 12); clicks[key] = { at: [...mouse], box: r }; await grab(name, note); await press(label, r); return r; }
const setCam = async (c) => { await page.evaluate((c) => GP.view.setCamera(c), c); await tick(900); };
// a point well inside a bed's largest part (as Round 02B did for B04), in screen px at the current camera
const insideOf = (id) => page.evaluate((id) => { const b = GP.design.getBeds().find((x) => x.bedId === id); const polys = b.geometry.type === 'MultiPolygon' ? b.geometry.coordinates : [b.geometry.coordinates];
  const inRing = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  const area = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
  const P = polys.slice().sort((a, b2) => area(b2[0]) - area(a[0]))[0], r = P[0]; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; let best = null;
  for (let i = 0; i <= 60; i++) for (let j = 0; j <= 60; j++) { const x = x0 + ((x1 - x0) * i) / 60, y = y0 + ((y1 - y0) * j) / 60; if (!inRing(r, x, y) || P.slice(1).some((h) => inRing(h, x, y))) continue; let dmin = Infinity; for (let k = 0; k < r.length - 1; k++) { const a = r[k], c = r[k + 1], dx = c[0] - a[0], dy = c[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); dmin = Math.min(dmin, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)); } const score = dmin - 0.05 * Math.hypot(x - cx, y - cy); if (!best || score > best.s) best = { s: score, x, y }; }
  return { local: [best.x, best.y], screen: GP.view.screenOf(best.x, best.y) }; }, id);
// every bed outline (and the plantable lawns) in screen px at the current camera: the film's mask and outline diagram use these
const outlines = () => page.evaluate(() => { const S = (x, y) => GP.view.screenOf(x, y).map((v) => Math.round(v * 100) / 100);
  const beds = GP.design.getBeds().map((b) => ({ id: b.bedId, name: b.name, areaM2: b.areaM2, polys: (b.geometry.type === 'MultiPolygon' ? b.geometry.coordinates : [b.geometry.coordinates]).map((P) => P.map((r) => r.map((q) => S(q[0], q[1])))) }));
  let lawns = null; try { const c = GP.site.candidates || []; lawns = c.map((k) => ({ id: k.id, polys: (k.geometry.type === 'MultiPolygon' ? k.geometry.coordinates : [k.geometry.coordinates]).map((P) => P.map((r) => r.map((q) => S(q[0], q[1])))) })); } catch (e) { lawns = String(e); }
  const c = document.querySelector('#c3d').getBoundingClientRect(); return { canvas: [c.x, c.y, c.width, c.height], cam: GP.view.camera(), beds, lawns }; });
const zoneTable = () => page.evaluate(() => { const o = GP.design.contract.get(); const by = {}; for (const z of o.zones) (by[z.bedId] = by[z.bedId] || []).push({ priority: z.priority, label: z.label || z.classLabel || null, areaM2: Math.round(z.areaM2 * 10) / 10 }); return { total: o.zones.length, beds: by }; });
async function fly(prefix, note) { let n = 0; await grab(`${prefix}_${String(n++).padStart(3, '0')}`, note);
  for (let g = 0; g < 200; g++) { await page.clock.runFor(12.5); await grab(`${prefix}_${String(n++).padStart(3, '0')}`, 'product camera move'); if (g > 4 && !(await page.evaluate(() => !!GP.view.scene()._tween))) break; }
  for (let k = 0; k < 4; k++) { await page.clock.runFor(12.5); await grab(`${prefix}_${String(n++).padStart(3, '0')}`, 'move ended'); } return n; }
const counts = {};
try {
  await page.goto(BASE); await page.waitForFunction(() => document.querySelector('#app')?.dataset.ready === '1' && window.GP, null, { timeout: 180000 });
  await page.evaluate(() => document.fonts.ready); await wait(1500);
  await page.click('[data-start-card=demo]'); await wait(1500);
  await page.waitForFunction(() => GP.view.state().base.labels === true && GP.view.state().base.candidatePlantable === true && !GP.view.scene()._tween, null, { timeout: 120000 }); await settle(page, 1500);
  await page.click('#views [data-v=plan]'); await wait(1200); await page.waitForFunction(() => !GP.view.scene()._tween, null, { timeout: 60000 }); await settle(page, 1200);
  // ---------------------------------------------------------------- Z00 · into 02
  await moveTo(1700, 950, 4); await grab('z00_plan', 'Site Setup · Plan (the end of chapter 01)');
  await hoverClick('next', '[data-site-next]', 'Spatial Planning →', 'z00_hover_next', 'pointer on "Spatial Planning →"');
  await wait(3500); await settle(page, 1000); await grab('z00_cond_default', 'Conditions at the camera 02 opens with (reference only)');
  await setCam(SHEET); await moveTo(1180, 1010, 10); await grab('z01_cond', 'Conditions · Habitat classification · sheet camera');
  // ---------------------------------------------------------------- Z01 · reading the conditions
  for (const [k, f, label] of [['sun', 'sunExposure', 'Sun exposure'], ['canopy', 'underCrown', 'Canopy coverage'], ['slope', 'slope', 'Slope'], ['moisture', 'soilMoisture', 'Soil moisture']]) {
    await hoverClick(k, `[data-lt-field="${f}"]`, label, `z01_hover_${k}`, `pointer on ${label}`, 0.4, 0.8); await settle(page, 1200);
    await grab(`z01_${k}`, `Conditions · ${label} (the real field)`, { legend: await rectOf('#dinspect') });
  }
  await moveTo(1180, 1010, 10); await grab('z01_moisture_rest', 'Soil moisture · pointer at rest');
  // ---------------------------------------------------------------- Z02 · from the concept to beds: Import shape
  await hoverClick('beds', 'button[data-step=beds]', 'Beds', 'z02_hover_beds', 'pointer on Beds', 0.6, 0.85); await settle(page, 1500); await setCam(SHEET);
  await grab('z02_beds_empty', 'Beds · none yet');
  const imp = await rectOf('[data-bedtool=import]'); { const [x, y] = aim(imp, 0.7, 0.85); await moveTo(x, y, 12); clicks.import = { at: [...mouse], box: imp }; await grab('z02_hover_import', 'pointer on Import shape');
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.mouse.click(...mouse)]); await fc.setFiles(GEO); log.add('click', { label: 'Import shape → MainMall_Drift_Beds.geojson', x: mouse[0], y: mouse[1], box: imp }); }
  await settle(page, 3500); await grab('z02_preview', 'the import preview: 11 outlines from MainMall_Drift_Beds.geojson, nothing added yet', { preview: await rectOf('[data-shape-add]') });
  await hoverClick('add', '[data-shape-add]', 'Add 11 beds', 'z02_hover_add', 'pointer on "Add 11 beds"', 0.6, 0.85); await settle(page, 3000);
  await grab('z02_added', '11 beds added from MainMall_Drift_Beds.geojson');
  await moveTo(1180, 1010, 10); await grab('z02_added_rest', '11 beds · pointer at rest');
  const O = await outlines(); writeFileSync(`${OUT}/outlines.json`, JSON.stringify(O)); counts.beds = O.beds.length;
  // ---------------------------------------------------------------- Z03 · Zones, then B05 (from here the product clock is virtual)
  await hoverClick('zones', 'button[data-step=zones]', 'Zones', 'z03_hover_zones', 'pointer on Zones', 0.6, 0.85); await settle(page, 2500); await setCam(SHEET);
  await moveTo(1180, 1010, 10); await grab('z03_zones', 'Zones · Global Habitat · all beds');
  counts.habitat = await zoneTable();
  await page.clock.install(); await page.clock.pauseAt(Date.now() + 1000); await page.clock.runFor(200); clockOn = true;
  const bedClick = async (key, id, label, name) => { const p = await insideOf(id); await moveTo(p.screen[0], p.screen[1], 12); clicks[key] = { at: [...mouse], local: p.local }; await grab(name, `pointer on ${label} on the plan`); await press(`${label} (on the plan)`, null); };
  await bedClick('b05', 'bed.005', 'B05 Cairn Tail', 'z03_hover_b05'); counts.flyB05 = await fly('b05fly', 'B05 selected · product camera move');
  await page.clock.runFor(1200); await grab('z03_b05', 'B05 · Read by Habitat · 4 classes (under crown included)');
  await moveTo(1180, 1010, 10); await grab('z03_b05_rest', 'B05 · pointer at rest');
  // ---------------------------------------------------------------- Z04 · B03 Light
  await hoverClick('all1', '[data-scope-bed=""]', 'All beds', 'z04_hover_all1', 'pointer on All beds', 0.6, 0.85); await page.clock.runFor(800); await setCam(SHEET);
  await moveTo(1180, 1010, 10); await grab('z04_overview_a', 'All beds · sheet camera');
  await bedClick('b03', 'bed.003', 'B03 Cairn Crossing Wave', 'z04_hover_b03'); counts.flyB03 = await fly('b03fly', 'B03 selected · product camera move');
  await page.clock.runFor(1200); await moveTo(1180, 1010, 10); await grab('z04_b03_habitat', 'B03 · follows Global Habitat');
  await hoverClick('b03light', '[data-bed-scheme=light]', 'Light (B03 priority)', 'z04_hover_b03_light', 'pointer on Light', 0.75, 0.8); await page.clock.runFor(1200);
  await grab('z04_b03_light', 'B03 · its own priority: Light'); await moveTo(1180, 1010, 10); await grab('z04_b03_light_rest', 'B03 · Light · pointer at rest');
  // ---------------------------------------------------------------- Z04 · B04 Spatial
  await hoverClick('all2', '[data-scope-bed=""]', 'All beds', 'z04_hover_all2', 'pointer on All beds', 0.6, 0.85); await page.clock.runFor(800); await setCam(SHEET);
  await moveTo(1180, 1010, 10); await grab('z04_overview_b', 'All beds · B03 Light · sheet camera');
  const O2 = await outlines(); writeFileSync(`${OUT}/outlines_b.json`, JSON.stringify(O2));
  await bedClick('b04', 'bed.004', 'B04 Cairn Embrace', 'z04_hover_b04'); counts.flyB04 = await fly('b04fly', 'B04 selected · product camera move');
  await page.clock.runFor(1200); await grab('z04_b04_habitat_cursor', 'B04 · follows Global Habitat · pointer still on the bed');
  await moveTo(1180, 1010, 10); await grab('z04_b04_habitat', 'B04 · follows Global Habitat');
  const O3 = await outlines(); writeFileSync(`${OUT}/outlines_b04.json`, JSON.stringify(O3));
  const b04Ui = { scope: await rectOf('[data-scope-bed="bed.004"]'), schemes: { global: await rectOf('[data-bed-scheme=global]'), light: await rectOf('[data-bed-scheme=light]'), spatial: await rectOf('[data-bed-scheme=spatial]') }, insp: await rectOf('#dinspect'), work: await rectOf('#work') };
  counts.b04before = (await zoneTable()).beds['bed.004'];
  await hoverClick('b04spatial', '[data-bed-scheme=spatial]', 'Spatial (B04 priority)', 'z04_hover_b04_spatial', 'pointer on Spatial', 0.75, 0.8);
  for (let i = 0; i < 4; i++) { await page.clock.runFor(16); await page.screenshot({ path: `${RAW}/b04spatial_${String(i).padStart(3, '0')}.png`, timeout: 240000 }); }
  await page.clock.runFor(1200); await grab('z04_b04_spatial', 'B04 · its own priority: Spatial (pointer still on the chip)');
  await moveTo(1180, 1010, 10); await grab('z04_b04_spatial_rest', 'B04 · Spatial · pointer at rest');
  counts.b04after = (await zoneTable()).beds['bed.004'];
  // ---------------------------------------------------------------- the other overrides of the design report, by the same real controls (not shown)
  for (const [id, sch] of [['bed.002', 'spatial'], ['bed.008', 'spatial'], ['bed.009', 'spatial'], ['bed.010', 'light'], ['bed.011', 'light']]) {
    await page.locator(`[data-scope-bed="${id}"]`).first().click(); await page.clock.runFor(900);
    await page.locator(`[data-bed-scheme=${sch}]`).first().click(); await page.clock.runFor(900);
    const got = await page.evaluate((id) => GP.design.ui.state().selBed === id && [...document.querySelectorAll('[data-bed-scheme]')].filter((e) => e.offsetParent && e.getAttribute('aria-pressed') === 'true').map((e) => e.dataset.bedScheme), id); console.log('override', id, sch, JSON.stringify(got));
  }
  await hoverClick('all3', '[data-scope-bed=""]', 'All beds', 'z04_hover_all3', 'pointer on All beds', 0.6, 0.85); await page.clock.runFor(800); await setCam(SHEET);
  await moveTo(1180, 1010, 10); await grab('z04_framework', 'All beds · mixed priorities (Habitat 4, Light 3, Spatial 4) · 31 zones');
  counts.final = await zoneTable();
  counts.priorities = await page.evaluate(() => { const o = GP.design.contract.get(); const by = {}; for (const z of o.zones) by[z.bedId] = z.priority; return by; });
  await page.evaluate(() => { document.querySelector('#app').dataset.ui = '0'; GP.design.ui.set({}); window.dispatchEvent(new Event('resize')); }); await page.clock.runFor(1500); await setCam(SHEET);
  await grab('z04_framework_sheet', 'clean display (ui=0) · the mixed-priority zones at the sheet camera');
  writeFileSync(`${OUT}/state.json`, JSON.stringify({ product: process.env.PI_SHA || '6cab752', viewport: [1920, 1080], dpr: 2, sheetCamera: SHEET, clicks, b04Ui, counts, frames }, null, 1));
  log.save(OUT); console.log('done', JSON.stringify({ total: counts.final.total, pri: counts.priorities, b04before: counts.b04before, b04after: counts.b04after }));
} finally { await ctx.close(); srv.kill(); }
