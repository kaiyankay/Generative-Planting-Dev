// CHAPTER 01 capture (Film Production 01): E01 project entry, S01 layer sheets, S02/S03 Layers + Inspector in the exploded view,
// S04 the hand-over to Plan. Product 6cab752 (product/ = git archive), isolated throw-away profile, 1920×1080 CSS px at 2× pixels.
// Only the actions Round 02B did not record are captured here. The explode and the reassembly are Round 02B's real frames
// (assets/captures/r02b/shot-a); this script records the stills on either side of them so the seams can be checked (tools/check_seams.py).
//   E01: start page → hover the three real entries (Site photo, Reference, Drawing) → hover Main Mall → click.
//   S01: after the real assembly, the product's clean display (ui=0) at the home camera, one base layer at a time (real renders).
//   S02: hover Exploded → click → the exploded view → hover the real "Existing trees" level label → click (Layers + Inspector follow).
//   S03: Source tab → the Existing trees eye: hide, show → Terrain in Layers → Geometry tab → "whole site".
//   S04: hover 3D → click (real reassembly, not recorded here) → hover Plan → click: the product's move sampled every 12.5 ms → Plan →
//        hover "Spatial Planning →" (chapter 02 starts with that click).
import { serveProduct, openBrowser, BASE, settle, wait, Log, ROOT } from './lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const RAW = `${ROOT}/assets/captures/raw/ch01`, OUT = `${ROOT}/assets/captures/ch01`;
mkdirSync(RAW, { recursive: true }); mkdirSync(OUT, { recursive: true });
const PART = process.env.PART || 'all';      // 'all', or 's23': only S02/S03 again (E01/S01 are walked through, not re-grabbed; stops after S03)
const log = new Log(PART === 'all' ? 'ch01' : 'ch01-s23'); const srv = await serveProduct(); const { ctx, page } = await openBrowser({ scale: 2 });
const frames = {}; let mouse = [1700, 950]; let clockOn = false;
const rectOf = (sel) => page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.offsetParent || x.getClientRects().length); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10); }, sel);
const rectText = (sel, text) => page.evaluate(([s, t]) => { const e = [...document.querySelectorAll(s)].find((x) => (x.offsetParent || x.getClientRects().length) && x.textContent.trim() === t); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10); }, [sel, text]);
const info = () => page.evaluate(() => ({ cam: GP.view.camera(), obj: GP.design.siteSetup.object(), base: GP.view.state().base, insp: (document.querySelector('#siteinsp') || {}).innerText?.slice(0, 400) || null }));
async function grab(name, note, extra = {}) { if (PART === 's23' && /^(e01|s01_)/.test(name)) { console.log('skip', name); return; } if (!clockOn) await settle(page, 350); await page.screenshot({ path: `${RAW}/${name}.png`, timeout: 240000 }); frames[name] = { note, mouse: [...mouse], ...(await info().catch(() => ({}))), ...extra }; log.add('frame', { name, note }); console.log('frame', name); }
async function moveTo(x, y, steps = 12) { await page.mouse.move(x, y, { steps }); mouse = [Math.round(x * 10) / 10, Math.round(y * 10) / 10]; if (!clockOn) await wait(250); }
const aim = (r, ax = 0.5, ay = 0.5) => [r[0] + r[2] * ax, r[1] + r[3] * ay];
async function press(label, box) { await page.mouse.down(); await page.mouse.up(); log.add('click', { label, x: mouse[0], y: mouse[1], box }); console.log('click', label, mouse); }
const clean = async (on) => { await page.evaluate((v) => { document.querySelector('#app').dataset.ui = v ? '0' : '1'; GP.design.ui.set({}); window.dispatchEvent(new Event('resize')); }, on); await settle(page, 1200); };
const assembled = () => page.waitForFunction(() => GP.view.state().base.labels === true && GP.view.state().base.candidatePlantable === true && !GP.view.scene()._tween, null, { timeout: 120000 });
const clicks = {};
try {
  await page.goto(BASE); await page.waitForFunction(() => document.querySelector('#app')?.dataset.ready === '1' && window.GP, null, { timeout: 180000 });
  await page.evaluate(() => document.fonts.ready); await wait(1500);
  // ---------------------------------------------------------------- E01 · project entry
  await moveTo(1700, 950, 4); await grab('e01_start', 'Start page as it opens');
  const entry = { box: await rectOf('#introText'), photo: await rectText('label, button, span', '+ Site photo'), ref: await rectText('label, button, span', '+ Reference'), drawing: await rectText('label, button, span', '+ Drawing'), card: await rectOf('[data-start-card=demo]'), example: await rectOf('[data-start-card=example]') };
  console.log('entry', JSON.stringify(entry));
  for (const [k, n] of [['photo', 'e01_hover_photo'], ['ref', 'e01_hover_ref'], ['drawing', 'e01_hover_drawing']]) { const [x, y] = aim(entry[k], 0.62, 0.92); await moveTo(x, y + 6, 10); clicks[k] = [...mouse]; await grab(n, `pointer on ${k} (hover only, nothing is attached)`); }
  { const [x, y] = aim(entry.card, 0.55, 0.72); await moveTo(x, y, 12); clicks.card = [...mouse]; await grab('e01_hover_card', 'pointer on the Main Mall card'); await press('Main Mall', entry.card); }
  await wait(1500); await assembled(); await moveTo(1700, 950, 6); await settle(page, 2500);
  const ui = { views: await rectOf('#views'), explode: await rectOf('#views [data-explode]'), btn3d: await rectOf('#views [data-v=axo]'), plan: await rectOf('#views [data-v=plan]'), leftcol: await rectOf('#leftcol'), insp: await rectOf('#siteinsp'), next: await rectOf('[data-site-next]'), nav: await rectOf('button[data-stage=site]') };
  console.log('ui', JSON.stringify(ui));
  await grab('s02_home', 'Site Setup · Main Mall assembled · 3D · whole site');
  // ---------------------------------------------------------------- S01 · real per-layer renders at the home camera, clean display
  const HOME = await page.evaluate(() => GP.view.camera()); const BASE0 = await page.evaluate(() => ({ ...GP.view.state().base }));
  await clean(true); await grab('s01_clean_all', 'clean display (ui=0), every default layer');
  const ONLY = { contours: 'Terrain', buildings: 'Buildings', hardscape: 'Paths', softscape: 'Lawns and planting', existingTrees: 'Existing trees', fixedElements: 'Fixed elements', candidatePlantable: 'Plantable areas' };
  for (const k of (PART === 's23' ? [] : Object.keys(ONLY))) {
    await page.evaluate(([k, B]) => { const b = {}; for (const key of Object.keys(B)) b[key] = false; b[k] = true; GP.view.set({ base: b }); }, [k, BASE0]); await settle(page, 1200);
    const cam = await page.evaluate(() => GP.view.camera()); if (JSON.stringify(cam) !== JSON.stringify(HOME)) console.warn('camera moved for', k, JSON.stringify(cam));
    await grab(`s01_layer_${k}`, `clean display, only ${ONLY[k]}`);
  }
  await page.evaluate((B) => GP.view.set({ base: B }), BASE0); await settle(page, 1200); await clean(false); await settle(page, 1500);
  if (JSON.stringify(await page.evaluate(() => GP.view.camera())) !== JSON.stringify(HOME)) { await page.evaluate((c) => GP.view.setCamera(c), HOME); await settle(page, 800); console.warn('camera restored to HOME'); }
  await grab('s02_home_check', 'back to the UI after the sheets (must equal s02_home)');
  // ---------------------------------------------------------------- S02 · Exploded (Round 02B frames carry the move itself)
  { const [x, y] = aim(ui.explode, 0.82, 0.8); await moveTo(x, y, 12); clicks.explode = [...mouse]; await grab('s02_hover_exploded', 'pointer on Exploded (same aim as Round 02B)'); await press('Exploded', ui.explode); }
  await wait(1500); await page.waitForFunction(() => !GP.view.scene()._tween && GP.view.scene().exploded, null, { timeout: 60000 }); await settle(page, 1200);
  await grab('s02_exploded', 'exploded · pointer still on Exploded (seam with Round 02B ex_ / exploded.png)');
  const labs = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-explode-layer]')].map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.explodeLayer, { text: e.textContent, box: [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10) }]; })));
  const lt = { trees: await rectOf('[data-lt-select="site.existingTrees"]'), treesEye: await rectOf('[data-lt-vis="site.existingTrees"]'), terrain: await rectOf('[data-lt-select="site.contours"]') };
  console.log('labels', JSON.stringify(labs), 'lt', JSON.stringify(lt));
  { const [x, y] = aim(labs.existingTrees.box, 0.9, 0.72); await moveTo(x, y, 12); clicks.labTrees = [...mouse]; await grab('s02_hover_lab_trees', 'pointer on the real "Existing trees" level label'); await press('Existing trees (level label)', labs.existingTrees.box); }
  await settle(page, 900); await grab('s02_trees', 'Existing trees selected from the exploded label · Layers row + Inspector (Geometry: For planting · Canopy)');
  const insp = { src: await rectOf('[data-site-tab=source]'), geo: await rectOf('[data-site-tab=geometry]'), forPlanting: await page.evaluate(() => { const e = [...document.querySelectorAll('#siteinsp *')].find((x) => x.childElementCount <= 3 && /^For planting/.test(x.textContent.trim())); const b = e && (e.closest('div, p, section') || e); const r = b ? b.getBoundingClientRect() : null; return r ? [r.x, r.y, r.width, r.height].map(Math.round) : null; }), panel: await rectOf('#siteinsp') };
  console.log('insp', JSON.stringify(insp));
  await moveTo(1180, 1010, 12); await grab('s02_trees_rest', 'Existing trees selected · pointer at rest');
  // ---------------------------------------------------------------- S03 · where it comes from; which geometry; a second layer
  { const [x, y] = aim(insp.src, 0.72, 0.9); await moveTo(x, y, 12); clicks.src = [...mouse]; await grab('s03_hover_src', 'pointer on Source'); await press('Source', insp.src); }
  await settle(page, 800); await grab('s03_trees_src', 'Existing trees · Source: the records it comes from');
  const srcBox = await rectOf('#siteinsp .body, #siteinsp'); frames.s03_trees_src.srcPanel = srcBox;
  { const [x, y] = aim(lt.treesEye, 0.55, 0.85); await moveTo(x, y, 12); clicks.eye = [...mouse]; await grab('s03_hover_eye', 'pointer on the Existing trees eye'); await press('Hide Existing trees', lt.treesEye); }
  await settle(page, 1000); await grab('s03_trees_hidden', 'Existing trees hidden (display only) · the selection returns to the whole site');
  await press('Show Existing trees', lt.treesEye); await settle(page, 1000); await grab('s03_trees_shown', 'Existing trees shown again');
  { const [x, y] = aim(lt.terrain, 0.45, 0.85); await moveTo(x, y, 12); clicks.terrain = [...mouse]; await grab('s03_hover_terrain', 'pointer on Terrain in Layers'); await press('Terrain', lt.terrain); }
  await settle(page, 900); await grab('s03_terrain_src', 'Terrain selected · Source tab still open');
  const geo2 = await rectOf('[data-site-tab=geometry]');
  { const [x, y] = aim(geo2, 0.7, 0.9); await moveTo(x, y, 12); clicks.geo = [...mouse]; await grab('s03_hover_geo', 'pointer on Geometry'); await press('Geometry', geo2); }
  await settle(page, 800); await grab('s03_terrain', 'Terrain · Geometry: For planting · Slope and elevation');
  frames.s03_terrain.forPlanting = await page.evaluate(() => { const e = [...document.querySelectorAll('#siteinsp *')].find((x) => x.childElementCount <= 3 && /^For planting/.test(x.textContent.trim())); const b = e && (e.closest('div, p, section') || e); const r = b ? b.getBoundingClientRect() : null; return r ? [r.x, r.y, r.width, r.height].map(Math.round) : null; });
  const whole = await rectOf('[data-site-whole]');
  { const [x, y] = aim(whole, 0.6, 0.9); await moveTo(x, y, 12); clicks.whole = [...mouse]; await grab('s03_hover_whole', 'pointer on "whole site"'); await press('whole site', whole); }
  await settle(page, 900); await grab('s03_whole', 'back to the whole site (Assembly)');
  if (PART === 's23') { const prev = JSON.parse((await import('node:fs')).readFileSync(`${OUT}/state.json`, 'utf8')); Object.assign(prev.frames, frames); Object.assign(prev.clicks, clicks); prev.labels = labs; prev.layersTree = lt; prev.inspector = insp; prev.s23At = new Date().toISOString();
    writeFileSync(`${OUT}/state.json`, JSON.stringify(prev, null, 1)); log.save(OUT); console.log('s23 done'); await ctx.close(); srv.kill(); process.exit(0); }
  // ---------------------------------------------------------------- S04 · reassembly (Round 02B frames) and Plan
  { const [x, y] = aim(ui.btn3d, 0.78, 0.8); await moveTo(x, y, 12); clicks.btn3d = [...mouse]; await grab('s04_hover_3d', 'pointer on 3D (seam with Round 02B hover_3d / as_000)'); await press('3D', ui.btn3d); }
  await wait(1500); await page.waitForFunction(() => !GP.view.scene()._tween && !GP.view.scene().exploded, null, { timeout: 60000 }); await settle(page, 1200);
  await grab('s04_assembled', 'reassembled · pointer still on 3D (seam with Round 02B as_ / assembled.png)');
  const ASM = await page.evaluate(() => GP.view.camera());
  // the product clock goes virtual: the Plan move is sampled every 12.5 ms of product time, one screenshot each
  await page.clock.install(); await page.clock.pauseAt(Date.now() + 1000); await page.clock.runFor(200); clockOn = true;
  { const [x, y] = aim(ui.plan, 0.78, 0.8); await moveTo(x, y, 12); await page.clock.runFor(250); clicks.plan = [...mouse]; await grab('s04_hover_plan', 'pointer on Plan'); await press('Plan', ui.plan); }
  let n = 0; await grab(`plan_${String(n++).padStart(3, '0')}`, 'Plan move');
  for (let g = 0; g < 300; g++) { await page.clock.runFor(12.5); await grab(`plan_${String(n++).padStart(3, '0')}`, 'Plan move'); if (g > 4 && !(await page.evaluate(() => !!GP.view.scene()._tween))) break; }
  for (let k = 0; k < 4; k++) { await page.clock.runFor(12.5); await grab(`plan_${String(n++).padStart(3, '0')}`, 'move ended'); }
  await page.clock.runFor(800); await grab('s04_plan', 'Plan · pointer still on Plan');
  { const [x, y] = aim(ui.next, 0.7, 0.85); await moveTo(x, y, 12); await page.clock.runFor(300); clicks.next = [...mouse]; await grab('s04_hover_next', 'pointer on "Spatial Planning →" (chapter 02 opens with this click)'); }
  writeFileSync(`${OUT}/state.json`, JSON.stringify({ product: process.env.PI_SHA || '6cab752', viewport: [1920, 1080], dpr: 2, stepMs: 12.5, cameras: { home: HOME, assembled: ASM }, baseDefault: BASE0, entry, ui, labels: labs, layersTree: lt, inspector: insp, clicks, planFrames: n, frames }, null, 1));
  log.save(OUT); console.log('done', n);
} finally { await ctx.close(); srv.kill(); }
