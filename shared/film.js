// Planting Intelligence · Round 02B — the timeline of a composition (one shot, or the three tests in sequence).
// One paused GSAP timeline, registered as window.__timelines.root. DOM motion is GSAP tweens; the cursor is a pure function of
// film time driven by one timeline tween, so every seek is deterministic. Shot specifics live in shared/shot-*.js.
import { makeCursor, cursorTrack, cursorAt } from './cursor.js';
import { buildA } from './shot-a.js';
import { buildB } from './shot-b.js';
import { buildC } from './shot-c.js';

const PLAN = JSON.parse(document.getElementById('film-plan').textContent);
export const driver = (fn) => { let v = 0; return { get t() { return v; }, set t(x) { v = x; fn(x); } }; };
const BUILD = { a: buildA, b: buildB, c: buildC };

async function build() {
  await document.fonts.load('550 32px "Instrument Sans"'); await document.fonts.load('400 18px "Instrument Sans"'); await document.fonts.ready;
  window.__fontCheck = { instrumentSans: document.fonts.check('550 32px "Instrument Sans"'), faces: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family) };
  const shots = await Promise.all(PLAN.shots.map(async (s) => ({ ...s, J: await (await fetch(`${PLAN.base}timeline/shot-${s.id}.json`)).json() })));
  // stills must be decoded before the first frame is taken
  await Promise.all([...document.querySelectorAll('img.still')].map((im) => (im.decode ? im.decode().catch(() => {}) : null)));
  const tl = gsap.timeline({ paused: true });
  const tracks = [];
  for (const s of shots) {
    const T = s.start, J = s.J, D = J.duration, $ = (q) => document.getElementById(`${s.id}-${q}`);
    // white edges: each test comes out of white and goes back to it (no cross-site camera flight between independent tests)
    const edge = $('edge');
    tl.set(edge, { opacity: 1 }, 0);
    tl.to(edge, { opacity: 0, duration: J.edges.in, ease: 'power1.out' }, T);
    tl.to(edge, { opacity: 1, duration: J.edges.out, ease: 'power1.in' }, T + D - J.edges.out);
    // veils over panels that are not part of the action
    if (J.veil) for (let k = 0; k < J.veil.rects.length; k++) {
      const v = $(`veil${k}`); tl.set(v, { opacity: 0 }, 0);
      tl.to(v, { opacity: J.veil.opacity, duration: J.veil.in[1], ease: 'power1.inOut' }, T + J.veil.in[0]);
      tl.to(v, { opacity: 0, duration: J.veil.out[1], ease: 'power1.inOut' }, T + J.veil.out[0]);
    }
    const extra = BUILD[s.id] ? BUILD[s.id](tl, T, J, $) : null;
    if (J.cursor) tracks.push({ ...cursorTrack(J.cursor, T), map: extra && extra.cursorMap });
  }
  const cur = makeCursor(document.getElementById('cursor-layer'));
  const frame = (t) => { const tr = tracks.find((k) => t >= k.show - 0.3 && t < k.hide + 0.3); cursorAt(tr, t, cur); };
  // a setter, not onUpdate: the runtime seeks with events suppressed, and a property write still happens on every render
  tl.fromTo(driver(frame), { t: 0 }, { t: PLAN.duration, duration: PLAN.duration, ease: 'none', lazy: false, immediateRender: false }, 0);
  frame(0);
  window.__timelines = window.__timelines || {}; window.__timelines.root = tl;
  window.__film = { tl, frame, plan: PLAN };
  window.__filmReady && window.__filmReady();
}
build().catch((e) => { console.error(e); document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;left:20px;top:20px;color:#b00;z-index:99">${String(e.stack || e)}</pre>`); window.__filmReady && window.__filmReady(); });
