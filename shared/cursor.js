// The film's one cursor: an arrow that moves like a hand (shallow arc, timed by distance, Stageshow "travel" curve), arrives
// before it presses (hover dwell), rests on empty surface, and presses visibly. Its targets are the real points the capture
// scripts clicked (CSS px of the 1920×1080 tool window = film px). cursorAt(t) is a pure function of film time.
import { ease, lerp, clamp01 } from './motion.js';

const ARROW = '<svg viewBox="0 0 30 30"><path d="M5 3.5 L5 23.5 L10 18.8 L13.4 26.4 L16.9 24.9 L13.6 17.5 L20.4 17.5 Z" fill="#20251f" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"/></svg>';

export function makeCursor(parent) {
  const el = document.createElement('div'); el.className = 'cursor'; el.innerHTML = ARROW;
  const ring = document.createElement('div'); ring.className = 'press';
  parent.append(ring, el); return { el, ring };
}

// travel time from distance (px): ~0.5 s for a short reach, ~1.1 s across the frame
export const travel = (a, b) => Math.min(1.1, Math.max(0.5, 0.42 + Math.hypot(b[0] - a[0], b[1] - a[1]) / 2000));

// points: [{ t, x, y, dur? }] — the cursor ARRIVES at (x, y) at t, having left (t - dur); presses are separate times.
// fades: optional [{ t, to, d }] opacity changes (e.g. the hand-off to the product's own brush ring). Offset t0 shifts all times.
export function cursorTrack({ points, presses = [], show, hide, fades = [] }, t0 = 0) {
  const P = points.map((p) => ({ ...p, t: p.t + t0 })), moves = [];
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], d = b.dur ?? travel([a.x, a.y], [b.x, b.y]); moves.push({ a, b, t0: b.t - d, t1: b.t }); }
  return { points: P, moves, presses: presses.map((p) => p + t0), show: show + t0, hide: hide + t0, fades: fades.map((f) => ({ ...f, t: f.t + t0 })) };
}

export function cursorAt(track, t, { el, ring }, map = null) {
  if (!track) { el.style.opacity = '0'; ring.style.opacity = '0'; return; }
  const { points, moves, presses, show, hide, fades } = track;
  let x = points[0].x, y = points[0].y;
  for (const m of moves) {
    if (t >= m.t1) { x = m.b.x; y = m.b.y; continue; }
    if (t > m.t0) {
      const k = ease('travel', (t - m.t0) / (m.t1 - m.t0)), dx = m.b.x - m.a.x, dy = m.b.y - m.a.y, len = Math.hypot(dx, dy) || 1;
      const bow = Math.min(50, len * 0.07) * Math.sin(Math.PI * k);      // a shallow arc, bowing to the right of travel
      x = lerp(m.a.x, m.b.x, k) + (dy / len) * bow; y = lerp(m.a.y, m.b.y, k) - (dx / len) * bow;
    }
    break;
  }
  if (map) [x, y] = map(x, y, t);      // through the shot's camera (a push in moves the pointer with the picture)
  let s = 1, ra = 0, rs = 0.6;
  for (const p of presses) {
    const d = t - p; if (d >= -0.03 && d < 0.15) s = 1 - 0.1 * Math.sin(Math.PI * clamp01((d + 0.03) / 0.18));
    if (d >= 0 && d < 0.5) { const k = d / 0.5; ra = 0.5 * (1 - ease('power2.out', k)); rs = 0.55 + 0.6 * ease('expo.out', k); }
  }
  let vis = t >= show && t < hide ? clamp01(Math.min((t - show) / 0.25, (hide - t) / 0.25)) : 0;
  for (const f of fades) if (t >= f.t) vis *= f.to + (1 - f.to) * (1 - clamp01((t - f.t) / f.d));
  el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${s.toFixed(3)})`; el.style.opacity = vis.toFixed(3);
  const lp = presses.filter((p) => t >= p).pop();
  if (lp !== undefined && t - lp < 0.5) { ring.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${rs.toFixed(3)})`; ring.style.opacity = (ra * vis).toFixed(3); } else ring.style.opacity = '0';
}
