// SHOT A capture (Round 02B): 01 Site Setup on the merged product (6cab752 = 03748fa + accepted camera fix 4a8ea14).
// Real operations in an isolated profile at 1920×1080 (1:1 with the film frame):
//   Main Mall → wait for the real assembly to end → hover "Exploded" → click → every frame of the real lift + camera move
//   → hold → hover "3D" → click → every frame of the real reassembly → hold.
// The product animates with performance.now()/requestAnimationFrame; Playwright's virtual clock advances it in 12.5 ms steps
// and each step is a screenshot of the real page (no interpolation, nothing drawn by the film). The film plays these frames at
// 30 fps, i.e. the real 0.9 s move sampled 2.67× finer than real time (slow motion of real frames; noted in the README).
import { serveProduct, openBrowser, BASE, settle, wait, Log, ROOT } from './lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const RAW = `${ROOT}/assets/captures/raw/shot-a`, OUT = `${ROOT}/assets/captures/shot-a`;
mkdirSync(RAW, { recursive: true }); mkdirSync(OUT, { recursive: true });
const STEP = 12.5;                                  // ms of product time per captured frame
const log = new Log('shot-a'); const srv = await serveProduct(); const { ctx, page } = await openBrowser({ scale: 1 });
const frames = [];                                  // { file, kind, lift, cam, mouse }
let mouse = [1700, 950];
const rectOf = (sel) => page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.offsetParent); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10); }, sel);
const sceneState = () => page.evaluate(() => { const s = GP.view.scene(); return { lift: s.liftK || 0, exploded: !!s.exploded, tween: !!s._tween, cam: GP.view.camera() }; });
async function grab(name, kind) { const st = await sceneState(); await page.screenshot({ path: `${RAW}/${name}.png`, timeout: 180000 }); frames.push({ file: `${name}.png`, kind, lift: +st.lift.toFixed(4), cam: st.cam, mouse: [...mouse] }); return st; }
async function moveTo(x, y, steps = 12) { await page.mouse.move(x, y, { steps }); mouse = [Math.round(x), Math.round(y)]; }
async function runMove(prefix, done) {
  let i = 0, st;
  st = await grab(`${prefix}_${String(i++).padStart(3, '0')}`, prefix);
  for (let guard = 0; guard < 400; guard++) { await page.clock.runFor(STEP); st = await grab(`${prefix}_${String(i++).padStart(3, '0')}`, prefix); if (!st.tween && done(st)) break; }
  for (let k = 0; k < 4; k++) { await page.clock.runFor(STEP); st = await grab(`${prefix}_${String(i++).padStart(3, '0')}`, prefix); }      // the move has ended: a few still frames
  return i;
}
try {
  await page.goto(BASE);
  await page.waitForFunction(() => document.querySelector('#app')?.dataset.ready === '1' && window.GP, null, { timeout: 180000 });
  await page.evaluate(() => document.fonts.ready); await wait(1200);
  const fonts = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight} ${f.stretch}`));
  // Start → Main Mall (real click on the start card)
  const card = await rectOf('[data-start-card=demo]'); await moveTo(card[0] + card[2] * 0.5, card[1] + card[3] * 0.5, 10); await page.mouse.click(...mouse);
  log.add('click', { label: 'Main Mall', x: mouse[0], y: mouse[1], box: card });
  // the real assembly: layer by layer until intro.assembling is null, then the camera settles
  await wait(1500); await page.waitForFunction(() => GP.view.state().base.labels === true && GP.view.state().base.candidatePlantable === true && !GP.view.scene()._tween, null, { timeout: 120000 });
  await moveTo(1700, 950, 6); await settle(page, 2500);
  const ui = { views: await rectOf('#views'), explode: await rectOf('#views [data-explode]'), btn3d: await rectOf('#views [data-v=axo]'), plan: await rectOf('#views [data-v=plan]'), leftcol: await rectOf('#leftcol'), insp: await rectOf('#siteinsp'), top: await rectOf('#sitetop') };
  log.add('state', { label: 'assembled', status: await page.evaluate(() => document.querySelector('#assemble')?.textContent || '') });
  // from here the product's clock is virtual: nothing moves until the capture advances it
  await page.clock.install(); await page.clock.pauseAt(Date.now() + 1000); await page.clock.runFor(200);
  await grab('home', 'still');
  // hover Exploded, aimed inside the button and below its text (the film cursor never covers the word it clicks)
  const ex = ui.explode; await moveTo(ex[0] + ex[2] * 0.82, ex[1] + ex[3] * 0.8); await page.clock.runFor(250); await grab('hover_exploded', 'still');
  await page.mouse.down(); await page.mouse.up(); log.add('click', { label: 'Exploded', x: mouse[0], y: mouse[1], box: ex });
  const nEx = await runMove('ex', (s) => s.exploded && s.lift >= 0.999);
  await page.clock.runFor(600); await grab('exploded', 'still');
  const b3 = ui.btn3d; await moveTo(b3[0] + b3[2] * 0.78, b3[1] + b3[3] * 0.8); await page.clock.runFor(250); await grab('hover_3d', 'still');
  await page.mouse.down(); await page.mouse.up(); log.add('click', { label: '3D', x: mouse[0], y: mouse[1], box: b3 });
  const nAs = await runMove('as', (s) => !s.exploded && s.lift <= 0.001);
  await page.clock.runFor(600); await grab('assembled', 'still');
  await moveTo(1180, 1010, 10); await page.clock.runFor(300); await grab('assembled_rest', 'still');
  const selected = await page.evaluate(() => [...document.querySelectorAll('#views [role=tab]')].map((b) => [b.textContent.trim(), b.getAttribute('aria-selected')]));
  writeFileSync(`${OUT}/state.json`, JSON.stringify({ product: process.env.PI_SHA || '6cab752', viewport: [1920, 1080], dpr: 1, stepMs: STEP, fonts, ui, counts: { ex: nEx, as: nAs }, selectedAtEnd: selected, frames }, null, 1));
  log.save(OUT); console.log('done', nEx, nAs, JSON.stringify(selected));
} finally { await ctx.close(); srv.kill(); }
