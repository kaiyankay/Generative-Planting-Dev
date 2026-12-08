// SHOT C · Palette + Brush stroke on the Composition Example. Two video plates of real frames (timeline/shot-c.json): the full
// 1920×1080 UI at 2x, and the focus region at 2x. The film's one camera move is a pure zoom of the full plate about a fixed point
// P (scale interpolated in log space, so the zoom feels even), ending exactly on the focus rect; the focus plate then lies on top
// with identical framing while the stroke plays, and the zoom returns once the focus plate ends. The cursor stays still meanwhile.
import { ease, seg } from './motion.js';

export function buildC(tl, T, J, $) {
  const wrap = $('full-wrap'), R = J.focus.rect, S = 1920 / R.w;
  const P = [(R.x * S) / (S - 1), (R.y * S) / (S - 1)];
  const apply = (k) => { const s = Math.exp(Math.log(S) * k); wrap.style.transform = `translate(${(P[0] * (1 - s)).toFixed(2)}px, ${(P[1] * (1 - s)).toFixed(2)}px) scale(${s.toFixed(5)})`; };
  const [ti, di] = J.focus.in, [to, dout] = J.focus.out;
  // k as a pure function of shot time: the same picture for any seek order
  const kAt = (t) => (t < to ? ease('travel', seg(t, ti, di)) : 1 - ease('travel', seg(t, to, dout)));
  // a setter, not onUpdate: the runtime seeks with events suppressed, and a property write still happens on every render
  let v = 0; const drv = { get t() { return v; }, set t(x) { v = x; apply(kAt(x)); } };
  tl.fromTo(drv, { t: 0 }, { t: J.duration, duration: J.duration, ease: 'none', lazy: false, immediateRender: false }, T);
  apply(0);
  return null;
}
