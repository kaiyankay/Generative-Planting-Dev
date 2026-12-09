// Planting Intelligence · Film Production 01 — the timeline of a composition (one chapter, or both in sequence).
// One paused GSAP timeline, registered as window.__timelines.root (HyperFrames master timeline). Every moving value is a pure
// function of film time written by a property setter (driver), never onUpdate: the runtime seeks with events suppressed.
// Per shot (timeline/<id>.json):
//   zoom   — the film's camera over the real frames: rects [x, y, w] (16:9, CSS px of the 1920×1080 tool window); between two rects
//            the scale runs in log space about their common fixed point, so a push in reads evenly. Rings, veils, outlines and the
//            pointer live in tool coordinates and ride the same camera.
//   rings  — a quiet outline around one real control or block while it matters (one at a time).
//   veils  — a white veil over UI that is not part of the action (it steps back; nothing is hidden or cropped).
//   texts  — film words outside the tool: a "Diagram" tag, a short note, a file name. Never a fake UI element.
//   svg    — outlines / masks drawn from the real bed geometry (capture/ch02_spatial.mjs → outlines*.json).
//   tiles  — S01's layer sheets (real per-layer renders) laid out as a diagram and brought onto one frame.
import { makeCursor, cursorTrack, cursorAt } from './cursor.js';
import { ease, seg, clamp01, lerp } from './motion.js';

const PLAN = JSON.parse(document.getElementById('film-plan').textContent);
export const driver = (fn) => { let v = 0; return { get t() { return v; }, set t(x) { v = x; fn(x); } }; };

// ---------------------------------------------------------------- the film camera
const FULL = [0, 0, 1920];
const toT = (r) => { const s = 1920 / r[2]; return { s, tx: -r[0] * s, ty: -r[1] * s }; };
function interp(a, b, k) {
  const A = toT(a), B = toT(b);
  if (Math.abs(A.s - B.s) < 1e-6) return { s: A.s, tx: lerp(A.tx, B.tx, k), ty: lerp(A.ty, B.ty, k) };
  const Px = (B.tx - A.tx) / (A.s - B.s), Py = (B.ty - A.ty) / (A.s - B.s), Qx = A.tx + A.s * Px, Qy = A.ty + A.s * Py;
  const s = Math.exp(lerp(Math.log(A.s), Math.log(B.s), k)); return { s, tx: Qx - s * Px, ty: Qy - s * Py };
}
function zoomTrack(Z = [], from = FULL) {
  const moves = []; let cur = from;
  for (const m of Z) { moves.push({ a: cur, b: m.to, t0: m.at, t1: m.at + m.dur }); cur = m.to; }
  return (t) => { let r = from; for (const m of moves) { if (t >= m.t1) { r = m.b; continue; } if (t > m.t0) return interp(m.a, m.b, ease('cam', (t - m.t0) / (m.t1 - m.t0))); break; } return toT(r); };
}

// ---------------------------------------------------------------- one shot
function buildShot(tl, s, J) {
  const T = s.start, D = J.duration, $ = (q) => document.getElementById(`${s.id}-${q}`);
  const edge = $('edge');
  tl.set(edge, { opacity: J.edges && J.edges.in ? 1 : 0 }, 0);
  if (J.edges && J.edges.in) tl.to(edge, { opacity: 0, duration: J.edges.in, ease: 'power1.out' }, T);
  if (J.edges && J.edges.out) tl.to(edge, { opacity: 1, duration: J.edges.out, ease: 'power1.in' }, T + D - J.edges.out);
  // veils and rings: fade in at `at`, out at `out`
  (J.veils || []).forEach((v, k) => { const el = $(`veil${k}`); tl.set(el, { opacity: 0 }, 0); tl.to(el, { opacity: v.op ?? 0.62, duration: v.fin ?? 0.5, ease: 'power1.inOut' }, T + v.at); tl.to(el, { opacity: 0, duration: v.fout ?? 0.5, ease: 'power1.inOut' }, T + v.out); });
  (J.rings || []).forEach((r, k) => { const el = $(`ring${k}`); tl.set(el, { opacity: 0 }, 0); tl.fromTo(el, { opacity: 0, scale: 1.04 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'arrive' }, T + r.at); tl.to(el, { opacity: 0, duration: 0.3, ease: 'power1.in' }, T + r.out); });
  (J.texts || []).forEach((x, k) => { const el = $(`text${k}`); tl.set(el, { opacity: 0 }, 0); tl.fromTo(el, { opacity: 0, y: x.dy ?? 8 }, { opacity: 1, y: 0, duration: x.fin ?? 0.55, ease: 'arrive' }, T + x.at); if (x.out != null) tl.to(el, { opacity: 0, duration: x.fout ?? 0.32, ease: 'power1.in' }, T + x.out); });
  (J.stills || []).forEach((st) => { const el = $(st.id); tl.set(el, { opacity: 0 }, 0); for (const sh of st.show || []) { tl.to(el, { opacity: sh.op ?? 1, duration: sh.fin ?? 0.5, ease: 'power1.inOut' }, T + sh.at); if (sh.out != null) tl.to(el, { opacity: 0, duration: sh.fout ?? 0.5, ease: 'power1.inOut' }, T + sh.out); } });
  // svg overlays from real geometry: an outline drawn on (stroke dash), or a mask veil with holes where the beds are
  (J.svg || []).forEach((g, k) => { const el = $(`svg${k}`); tl.set(el, { opacity: 0 }, 0);
    if (g.kind === 'outline') { const paths = [...el.querySelectorAll('path')]; for (const p of paths) { const L = p.getTotalLength ? p.getTotalLength() : 4000; p.style.strokeDasharray = `${L} ${L}`; tl.set(p, { strokeDashoffset: g.draw ? L : 0 }, 0); if (g.draw) tl.to(p, { strokeDashoffset: 0, duration: g.draw, ease: 'power1.inOut' }, T + g.at); } tl.set(el, { opacity: 1 }, T + g.at); }
    else tl.to(el, { opacity: 1, duration: g.fin ?? 0.8, ease: 'power1.inOut' }, T + g.at);
    if (g.out != null) tl.to(el, { opacity: 0, duration: g.fout ?? 0.5, ease: 'power1.inOut' }, T + g.out); });
  // S01: real layer sheets as a labelled grid, then brought onto one frame (each tile's grid transform runs back to identity)
  if (J.tiles) { const G = J.tiles; G.items.forEach((it, i) => { const el = $(`tile${i}`), lab = $(`tlab${i}`);
      const c = G.crop || [0, 0, 1920, 1080];
      tl.set(el, { opacity: 0, x: it.gx - c[0] * G.scale, y: it.gy - c[1] * G.scale, scale: G.scale, transformOrigin: '0 0' }, 0);
      tl.to(el, { opacity: 1, duration: 0.6, ease: 'arrive' }, T + G.at + i * G.step);
      tl.set(lab, { opacity: 0 }, 0); tl.fromTo(lab, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.5, ease: 'arrive' }, T + G.at + i * G.step + 0.15);
      tl.to(lab, { opacity: 0, duration: 0.35, ease: 'power1.in' }, T + G.merge[0] - 0.2);
      tl.to(el, { x: 0, y: 0, scale: 1, duration: G.merge[1], ease: 'cam' }, T + G.merge[0] + i * 0.06);
      tl.to(el, { opacity: 0, duration: 0.6, ease: 'power1.inOut' }, T + G.out); }); }
  // the camera
  const zt = zoomTrack(J.zoom, J.zoomFrom || FULL), stage = $('stage');
  const apply = (t) => { const z = zt(t - T); stage.style.transform = `translate(${z.tx.toFixed(2)}px, ${z.ty.toFixed(2)}px) scale(${z.s.toFixed(5)})`; };
  tl.fromTo(driver(apply), { t: T }, { t: T + D, duration: D, ease: 'none', lazy: false, immediateRender: false }, T); apply(T);
  const map = (x, y, t) => { const z = zt(t - T); return [z.tx + z.s * x, z.ty + z.s * y]; };
  return J.cursor ? { ...cursorTrack(J.cursor, T), map } : null;
}

async function build() {
  await document.fonts.load('550 32px "Instrument Sans"'); await document.fonts.load('400 18px "Instrument Sans"'); await document.fonts.ready;
  window.__fontCheck = { instrumentSans: document.fonts.check('550 32px "Instrument Sans"') };
  const shots = await Promise.all(PLAN.shots.map(async (s) => ({ ...s, J: await (await fetch(`${PLAN.base}timeline/${s.id}.json`)).json() })));
  await Promise.all([...document.querySelectorAll('img')].map((im) => (im.decode ? im.decode().catch(() => {}) : null)));
  const tl = gsap.timeline({ paused: true }), tracks = [];
  for (const s of shots) { const tr = buildShot(tl, s, s.J); if (tr) tracks.push(tr); }
  const cur = makeCursor(document.getElementById('cursor-layer'));
  const frame = (t) => { const tr = tracks.find((k) => t >= k.show - 0.3 && t < k.hide + 0.3); cursorAt(tr, t, cur, tr && tr.map); };
  tl.fromTo(driver(frame), { t: 0 }, { t: PLAN.duration, duration: PLAN.duration, ease: 'none', lazy: false, immediateRender: false }, 0);
  frame(0);
  window.__timelines = window.__timelines || {}; window.__timelines.root = tl;
  window.__film = { tl, frame, plan: PLAN };
  window.__filmReady && window.__filmReady();
}
build().catch((e) => { console.error(e); document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;left:20px;top:20px;color:#b00;z-index:99">${String(e.stack || e)}</pre>`); window.__filmReady && window.__filmReady(); });
