// Motion tokens and pure helpers shared by every shot (time in seconds, no clock, no randomness).
// Curves follow Stageshow (travel = cubic-bezier(0.45,0,0.1,1); arrival-from-nowhere = cubic-bezier(0.25,0.8,0.25,1))
// and HyperFrames' motion reference (long-tailed arrivals, exits ~40 % shorter, camera power2.inOut).
const G = window.gsap;
if (window.CustomEase) { G.registerPlugin(window.CustomEase); window.CustomEase.create('travel', '0.45,0,0.1,1'); window.CustomEase.create('arrive', '0.25,0.8,0.25,1'); window.CustomEase.create('cam', '0.42,0,0.18,1'); }
const cache = new Map();
export const ease = (name, p) => { let f = cache.get(name); if (!f) cache.set(name, (f = G.parseEase(name))); return f(Math.max(0, Math.min(1, p))); };
export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const seg = (t, start, dur) => clamp01((t - start) / dur);
export const lerp = (a, b, k) => a + (b - a) * k;
export const mix = (h1, h2, k) => { const a = parseInt(h1.slice(1), 16), b = parseInt(h2.slice(1), 16); const c = [16, 8, 0].map((s) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, k))); return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join(''); };
// camera blend: azimuth the short way round, zoom in log space (a dolly reads evenly), elevation and target linear
export function lerpCam(a, b, k) {
  if (k <= 0) return { ...a }; if (k >= 1) return { ...b };
  const daz = ((b.az - a.az + 540) % 360) - 180;
  return { az: a.az + daz * k, el: lerp(a.el, b.el, k), zoom: Math.exp(lerp(Math.log(a.zoom), Math.log(b.zoom), k)), x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z ?? 0, b.z ?? 0, k) };
}
export const CAM = {};
// durations (s): one vocabulary for the whole film
export const DUR = { press: 0.09, highlight: 0.15, swap: 0.25, labelIn: 0.6, labelOut: 0.3, caption: 0.55, captionOut: 0.32, crossfade: 0.5 };
