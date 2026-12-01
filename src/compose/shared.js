// Phase 04 · Composition · small helpers shared by the page (compose.js), painting (paint.js) and readiness (readiness.js).
export const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const f1 = (n) => Number(n).toFixed(1), f2 = (n) => Number(n).toFixed(2), pct = (v) => (Math.round(v * 1000) / 10).toString();
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const ringOf = (x, y, r, n = 28) => { const o = []; for (let i = 0; i <= n; i++) o.push([x + Math.cos((i / n) * 6.2832) * r, y + Math.sin((i / n) * 6.2832) * r]); return o; };
// the short name of a mix or a plant, as Phase 03 shortens it (the full name stays in the title and in "About this mix")
export const short = (n) => String(n || '').split(' · ')[0].replace(/ var\..*$/, '');
export const WHY = { environment: 'Known environmental mismatch', edge: 'Too close to bed edge', obstacle: 'Existing tree trunk', fixed_element: 'Kept site element', neighbour: 'Another plant already there', own: 'Too close to its own row', unknown_environment: 'Fit unknown (skipped)', outside: 'Outside the target' };
export const ANGLES = [[0, 'Mall aligned'], [30, '30°'], [45, '45°'], [90, '90°']];
export const FALLBACK = { color: '#a8b8a0', form: 'Perennial', common: null, latin: null, typical: true, h: 0.8, share: 0 };
export const STORE_KEY = (id) => `gp.composition.${id}.v1`;
export const SEED0 = 20261130;
// the states of an assignment that hold no current placement
export const OPEN_STATES = ['blocked', 'provisional', 'unsolved'];
