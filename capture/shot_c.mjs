// SHOT C capture (Round 02B): 04 Planting Layout on the existing Composition Example (?project=example&step=compose), merged
// product 6cab752, isolated profile, 1920×1080 at 2× pixels. This is the product's sample project, not the Main Mall design.
// Real operations: pick the saved composition "Summer peak" (a brush) in the dock → move onto the empty "Open Bed" (the product's
// brush ring appears) → press and paint one stroke along Round 01's logged path, split into many small real mouse moves; after
// each move the page is screenshotted with the mouse still held down (a real state, nothing interpolated) → release → the tool
// shows the plants along the stroke and says nothing is in the design yet. The capture STOPS there: no Complete bed, no commit.
// Stroke frames are clipped to the film's focus area (FOCUS, CSS px) to keep each 2× screenshot affordable; the frames before and
// after the stroke are whole windows.
import { serveProduct, openBrowser, BASE, settle, wait, Log, clickReal, ROOT } from './lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const RAW = `${ROOT}/assets/captures/raw/shot-c`, OUT = `${ROOT}/assets/captures/shot-c`;
mkdirSync(RAW, { recursive: true }); mkdirSync(OUT, { recursive: true });
export const FOCUS = { x: 400, y: 136, w: 1280, h: 720 };          // 16:9, 1.5× push; holds the stroke banner, Open Bed and the brush ring whole, no panel or bar (checked below)
const PATH = [[1440, 330], [1432, 380], [1424, 430], [1416, 480], [1408, 530], [1404, 580], [1412, 630], [1428, 680], [1448, 720], [1470, 752], [1484, 772]];      // Round 01 capture record (shot-c.json)
const N = Number(process.env.STROKE_STEPS || 60);
const log = new Log('shot-c'); const srv = await serveProduct(); const { ctx, page } = await openBrowser({ scale: 2 });
const st = () => page.evaluate(() => { const s = GP.design.compose.state(); return { busy: s.busy, plants: s.plants, drawn: s.drawn && s.drawn.symbols, mode: s.mode, bedId: s.bedId, note: ((document.querySelector('[data-cmp-stroke]') || {}).textContent || '').trim() || null }; });
// the stroke as many equal steps along the logged polyline (the input path; plant positions come only from the product)
function resample(path, n) { const seg = []; let L = 0; for (let i = 1; i < path.length; i++) { const d = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); seg.push(d); L += d; }
  const out = []; for (let k = 0; k <= n; k++) { let s = (L * k) / n, i = 0; while (i < seg.length - 1 && s > seg[i]) { s -= seg[i]; i++; } const t = Math.min(1, s / seg[i]); out.push([path[i][0] + (path[i + 1][0] - path[i][0]) * t, path[i][1] + (path[i + 1][1] - path[i][1]) * t].map((v) => Math.round(v * 10) / 10)); } return out; }
const frames = [];
async function full(name, note) { await settle(page, 400); const t = Date.now(); await page.screenshot({ path: `${RAW}/${name}.png`, timeout: 240000 }); const s = await st(); frames.push({ name, note, clip: null, ...s, ms: Date.now() - t }); log.add('frame', { name, note }); console.log('frame', name, Date.now() - t, 'ms'); return s; }
try {
  await page.goto(BASE + '?project=example&step=compose');
  await page.waitForFunction(() => document.querySelector('#app')?.dataset.ready === '1' && window.GP, null, { timeout: 180000 }); await page.evaluate(() => document.fonts.ready);
  for (let i = 0; i < 90; i++) { await wait(3000); const s = await page.evaluate(() => { try { return { plants: GP.design.compose.project().plants().length, loading: !!(document.querySelector('[data-cmp-loading]') || {}).offsetParent, busy: GP.design.compose.state().busy }; } catch { return { plants: 0, loading: true }; } }); if (s.plants > 1000 && !s.loading && !s.busy) break; }
  await page.mouse.move(1700, 760); await settle(page, 4000);
  const before = await full('ui_example', 'Composition Example as it opens · Open Bed empty');
  // Summer peak, in the dock (aim inside the card, off its title)
  const card = await page.evaluate(() => { const e = [...document.querySelectorAll('[data-cmp-dock] *, .dock *, body *')].find((x) => x.childElementCount === 0 && x.textContent.trim() === 'Summer peak' && x.offsetParent); const c = e.closest('button, [role=button], [data-mix], li, .card') || e; const r = c.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  const cx = card[0] + card[2] * 0.62, cy = card[1] + card[3] * 0.78;
  await page.mouse.move(cx, cy, { steps: 10 }); await settle(page, 500); await full('ui_hover_summer', 'hover on the Summer peak card');
  await page.mouse.click(cx, cy); log.add('click', { label: 'Summer peak', x: Math.round(cx), y: Math.round(cy), box: card.map(Math.round) }); await settle(page, 1800);
  const brushUi = await page.evaluate(() => { const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round); }; const range = document.querySelector('input[type=range]'); return { brushPanel: r(range && range.closest('section, .panel, .pop, div[class]')), range: r(range), tools: r(document.querySelector('[data-cmp-tools], .tools')) }; });
  await full('ui_brush', 'Summer peak picked · brush 1.5 m · the cursor still on the card');
  // onto the bed: the product draws its brush ring at the pointer
  const pts = resample(PATH, N);
  await page.mouse.move(1520, 420, { steps: 10 }); await settle(page, 400); await full('ui_brush_rest', 'cursor off the dock, over the canvas');
  await page.mouse.move(...pts[0], { steps: 12 }); await settle(page, 600); await full('ui_hover_bed', 'brush ring over Open Bed, before the press');
  await page.mouse.down(); log.add('down', { x: pts[0][0], y: pts[0][1] });
  const clip = { x: FOCUS.x, y: FOCUS.y, width: FOCUS.w, height: FOCUS.h };
  for (let i = 1; i < pts.length; i++) {
    await page.mouse.move(pts[i][0], pts[i][1], { steps: 2 }); log.add('move', { x: pts[i][0], y: pts[i][1] });
    let s0 = await st(); for (let k = 0; k < 20; k++) { await settle(page, 60); const s1 = await st(); if (!s1.busy && s1.drawn === s0.drawn) break; s0 = s1; }
    const t = Date.now(); const name = `stroke_${String(i).padStart(3, '0')}`; await page.screenshot({ path: `${RAW}/${name}.png`, clip, timeout: 240000 });
    const s = await st(); frames.push({ name, note: 'mouse down, stroke so far', clip: FOCUS, mouse: pts[i], ...s, ms: Date.now() - t }); if (i % 10 === 0) console.log(name, s.drawn, s.note, Date.now() - t, 'ms');
  }
  await page.mouse.up(); log.add('up', { x: pts.at(-1)[0], y: pts.at(-1)[1] });
  for (let i = 0; i < 20; i++) { await wait(800); const s = await st(); if (!s.busy) break; }
  await settle(page, 1200);
  const after = await full('ui_stroke_done', 'released · plants along the stroke · nothing is in the design yet (cursor still on the bed)');
  await page.mouse.move(1610, 560, { steps: 10 }); await settle(page, 800);
  const rest = await full('ui_preview_rest', 'released · cursor off the bed · the preview, not committed');
  await page.screenshot({ path: `${RAW}/stroke_end_clip.png`, clip, timeout: 240000 });
  // the focus must not cut any panel: measure the dock, the top bars and the tool column against it
  const edges = await page.evaluate(() => { const out = {}; for (const e of document.querySelectorAll('body *')) { if (!e.offsetParent) continue; const st = getComputedStyle(e); if (st.position !== 'fixed' && st.position !== 'absolute') continue; const r = e.getBoundingClientRect(); if (r.width < 120 || r.height < 20) continue; out[(e.id || e.className || e.tagName).toString().slice(0, 40)] = [r.x, r.y, r.right, r.bottom].map(Math.round); } return out; });
  const ui = await page.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round); }; return { banner: r('[data-cmp-stroke]'), complete: r('[data-cmp-strokecomplete]'), dockTotals: [...document.querySelectorAll('[data-cmp-tally], [data-cmp-total], [data-cmp-plants]')].map((e) => e.textContent.trim()).slice(0, 4) }; });
  writeFileSync(`${OUT}/state.json`, JSON.stringify({ product: process.env.PI_SHA || '6cab752', project: 'Composition Example (?project=example)', viewport: [1920, 1080], dpr: 2, focus: FOCUS, path: PATH, steps: N, pts, summerPeak: { x: Math.round(cx), y: Math.round(cy), box: card.map(Math.round) }, brushUi, ui, edges, before, after, rest, committed: rest.plants !== before.plants, frames }, null, 1));
  log.save(OUT); console.log(JSON.stringify({ before, after, rest, ui }));
} finally { await ctx.close(); srv.kill(); }
