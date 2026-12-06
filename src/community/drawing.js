// Phase 03 corrective · THE PLANTING DRAWING of a sample: one renderer, two readings of the same solved instances.
//
//   community    the plan read as groups, the way a planting plan is drawn. The planted ground is shared out between the plants
//                that stand on it (the gap between two crowns is split in the middle: territory(), below). Plants of one
//                species that are neighbours on that ground, three or more, are ONE GROUP: its ground is one outlined, tinted
//                region, the plants in it are its texture (the product's own top-view linework, set back), and it carries the
//                short name with the real count. A plant that is not part of a group is a single plant: a centre mark and its
//                spread on the neutral mixed ground, or, when it is large, its own crown. Nothing is invented into a group and
//                no plant is moved: an even mixture reads as one mixed ground, a matrix as one ground with others standing in
//                it, blocks as blocks. The difference comes from where the solver put the plants, never from a method's name.
//   individual   every plant at its position and spread, in the same linework, without groups.
//
// Layers are drawn in order (ground, herb, shrub, canopy). A tree is a crown outline over what stands under it, with its
// branching and trunk; a shrub keeps a fine outline at its spread. Nothing is placed, moved, counted or coloured here that the
// instances do not give: same positions, same spreads, same numbers as the sample (the legend adds up to it).
// Stage 04 and 05 keep their own drawing (plan.js: communitySvg); this file is used by stage 03 only.
import { groupInstances, legendOf, abbrev, tintOf } from './plan.js';
import { glyph } from '../mixui/forms.js';

const LAYER = { Tree: 'canopy', Shrub: 'shrub', Groundcover: 'ground' }, ORDER = { ground: 0, herb: 1, shrub: 2, canopy: 3 };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const r1 = (v) => Math.round(v * 10) / 10, INK = '#52634f';
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };

// marching squares over a field (negative = inside): at(i, j) for 0 <= i < nx, 0 <= j < ny, X / Y turn a grid position into
// drawing units. -> an SVG path (closed loops, even-odd), drawn through the middles of the traced edges so the grid steps round away
function trace(at, nx, ny, X, Y) {
  const P = new Map(), segs = [];
  const pt = (key, ax, ay, a, bx, by, b) => { if (!P.has(key)) { const t = a / (a - b); P.set(key, [r1(X(ax + (bx - ax) * t)), r1(Y(ay + (by - ay) * t))]); } return key; };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1), id = (a < 0 ? 1 : 0) | (b < 0 ? 2 : 0) | (c < 0 ? 4 : 0) | (d < 0 ? 8 : 0); if (!id || id === 15) continue;
    const T = () => pt(2 * (i + j * nx), i, j, a, i + 1, j, b), R = () => pt(2 * (i + 1 + j * nx) + 1, i + 1, j, b, i + 1, j + 1, c), Bm = () => pt(2 * (i + (j + 1) * nx), i, j + 1, d, i + 1, j + 1, c), L = () => pt(2 * (i + j * nx) + 1, i, j, a, i, j + 1, d), mid = (a + b + c + d) / 4 < 0;
    switch (id) { case 1: case 14: segs.push([L(), T()]); break; case 2: case 13: segs.push([T(), R()]); break; case 3: case 12: segs.push([L(), R()]); break; case 4: case 11: segs.push([R(), Bm()]); break; case 6: case 9: segs.push([T(), Bm()]); break; case 7: case 8: segs.push([L(), Bm()]); break;
      case 5: if (mid) segs.push([T(), R()], [Bm(), L()]); else segs.push([L(), T()], [R(), Bm()]); break;
      case 10: if (mid) segs.push([L(), T()], [R(), Bm()]); else segs.push([T(), R()], [Bm(), L()]); break; }
  }
  const adj = new Map(); segs.forEach((s, i) => { for (const e of s) (adj.get(e) || adj.set(e, []).get(e)).push(i); });
  const used = new Uint8Array(segs.length); let out = '';
  for (let s0 = 0; s0 < segs.length; s0++) { if (used[s0]) continue; const loop = []; let s = s0, end = segs[s0][0];
    while (s !== -1 && !used[s]) { used[s] = 1; loop.push(P.get(end)); end = segs[s][0] === end ? segs[s][1] : segs[s][0]; const nxt = (adj.get(end) || []).find((q) => !used[q]); s = nxt === undefined ? -1 : nxt; }
    if (loop.length < 5) continue;
    const n = loop.length, m = (p, q) => [r1((p[0] + q[0]) / 2), r1((p[1] + q[1]) / 2)], st = m(loop[n - 1], loop[0]); out += `M${st[0]} ${st[1]}`;
    for (let q = 0; q < n; q++) { const e = m(loop[q], loop[(q + 1) % n]); out += `Q${loop[q][0]} ${loop[q][1]} ${e[0]} ${e[1]}`; } out += 'Z'; }
  return out;
}

// the outline of crowns joined by a smooth union (touching crowns flow into one another, a crown that stands apart keeps its
// own round edge). Used for shrubs that stand together. C: [{ x, y, r }] in drawing units -> an SVG path (even-odd)
export function driftPath(C, { k = 4, cell = 3, inset = 0.6 } = {}) {
  if (!C.length) return '';
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, rm = 0; for (const c of C) { x0 = Math.min(x0, c.x - c.r); y0 = Math.min(y0, c.y - c.r); x1 = Math.max(x1, c.x + c.r); y1 = Math.max(y1, c.y + c.r); rm = Math.max(rm, c.r); }
  const pad = cell * 2 + k * 2; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
  const nx = Math.ceil((x1 - x0) / cell) + 1, ny = Math.ceil((y1 - y0) / cell) + 1, F = new Float32Array(nx * ny), far = 5 * k;
  const bs = Math.max(rm * 2 + far, cell * 4), bx = Math.ceil((x1 - x0) / bs) + 1, B = new Map(); C.forEach((c, i) => { const key = Math.floor((c.x - x0) / bs) + bx * Math.floor((c.y - y0) / bs); (B.get(key) || B.set(key, []).get(key)).push(i); });
  for (let j = 0; j < ny; j++) { const y = y0 + j * cell, by = Math.floor((y - y0) / bs);
    for (let i = 0; i < nx; i++) { const x = x0 + i * cell, bxi = Math.floor((x - x0) / bs); let s = 0, dmin = Infinity;
      for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const L = B.get(bxi + u + bx * (by + v)); if (!L) continue; for (const q of L) { const c = C[q], d = Math.hypot(x - c.x, y - c.y) - c.r; if (d < dmin) dmin = d; if (d < far) s += Math.exp(-d / k); } }
      F[i + j * nx] = (s > 0 ? -k * Math.log(s) : dmin) + inset; } }
  return trace((i, j) => F[i + j * nx], nx, ny, (f) => x0 + f * cell, (f) => y0 + f * cell);
}

// THE GROUND OF A SAMPLE, shared out between the plants that stand on it. T: [{ x, y, r, key }] (drawing units; key = the plant).
//   whose ground   a point belongs to the plant whose crown edge is nearest (so the gap between two crowns is split in the
//                  middle), as far as `reach` beyond a crown: about the spacing of the planting. Further out the ground is bare.
//   neighbours     two plants whose grounds meet (along more than a point).
//   a group        plants of one key joined through neighbours, three or more. One or two plants that a single group encloses
//                  stand IN that group: they are not counted in it, and its ground runs on under them.
//   mixed ground   the ground of every other plant: where no species holds together.
// -> { groups: [{ key, members: [index], path, at: [x, y] }], lone: [index], mix: path, reach }. Positions are never changed.
export function territory(T, W, H, { minGroup = 3, gap = 2.2 } = {}) {
  const n = T.length, out = { groups: [], lone: [], mix: '', reach: 0 }; if (!n) return out;
  let rmax = 0; for (const p of T) rmax = Math.max(rmax, p.r);
  // the spacing of the planting: the distance from a plant to its nearest neighbour, at the upper quartile
  const nn = new Float32Array(n).fill(Infinity);
  { const bs = Math.max(8, Math.sqrt((W * H) / n) * 1.6), bx = Math.ceil(W / bs) + 3, B = new Map(), kOf = (p) => Math.floor(p.x / bs) + 1 + bx * (Math.floor(p.y / bs) + 1); T.forEach((p, i) => { const k = kOf(p); (B.get(k) || B.set(k, []).get(k)).push(i); });
    T.forEach((p, i) => { const k = kOf(p); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const L = B.get(k + u + bx * v); if (!L) continue; for (const q of L) if (q !== i) { const d = Math.hypot(p.x - T[q].x, p.y - T[q].y); if (d < nn[i]) nn[i] = d; } } if (!Number.isFinite(nn[i])) nn[i] = bs * 1.5; }); }
  const sorted = Array.from(nn).sort((a, b) => a - b), reach = n < 2 ? Math.max(12, rmax) : Math.max(4, Math.min(W / 5, 0.6 * sorted[Math.min(n - 1, Math.floor(n * 0.75))])); out.reach = reach;
  const c = Math.max(1.6, Math.min(3, Math.sqrt((W * H) / n) / 4)), x0 = -2 * c, y0 = -2 * c, nx = Math.ceil((W + 4 * c) / c) + 1, ny = Math.ceil((H + 4 * c) / c) + 1, N = nx * ny;
  const bs = reach + rmax + c, bnx = Math.ceil((W + 4 * c) / bs) + 3, B = new Map(); T.forEach((p, i) => { const k = Math.floor((p.x - x0) / bs) + 1 + bnx * (Math.floor((p.y - y0) / bs) + 1); (B.get(k) || B.set(k, []).get(k)).push(i); });
  const near = (i, j) => { const bi = Math.floor((i * c) / bs) + 1, bj = Math.floor((j * c) / bs) + 1, L = []; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const q = B.get(bi + u + bnx * (bj + v)); if (q) L.push(q); } return L; };
  // 1 · whose ground
  const own = new Int32Array(N).fill(-1), best = new Float32Array(N).fill(1e6);
  for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const x = x0 + i * c, y = y0 + j * c; let bd = 1e6, bi = -1; for (const L of near(i, j)) for (const q of L) { const p = T[q], d = Math.hypot(x - p.x, y - p.y) - p.r; if (d < bd) { bd = d; bi = q; } } const k = i + j * nx; best[k] = bd; if (bd <= reach) own[k] = bi; }
  // 2 · neighbours, and the groups of one key
  const edge = new Map(), touch = (a, b) => { if (a < 0 || b < 0 || a === b) return; const k = a < b ? a * n + b : b * n + a; edge.set(k, (edge.get(k) || 0) + 1); };
  for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = i + j * nx; touch(own[k], own[k + 1]); touch(own[k], own[k + nx]); }
  const par = new Int32Array(n).map((_, i) => i), find = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; }, nb = Array.from({ length: n }, () => []);
  for (const [k, cnt] of edge) { const a = Math.floor(k / n), b = k % n; nb[a].push(b); nb[b].push(a); if (cnt >= 2 && T[a].key === T[b].key) { const ra = find(a), rb = find(b); if (ra !== rb) par[rb] = ra; } }
  const by = new Map(); for (let i = 0; i < n; i++) { const r = find(i); (by.get(r) || by.set(r, []).get(r)).push(i); }
  const G = [...by.values()].filter((m) => m.length >= minGroup).sort((a, b) => b.length - a.length), reg = new Int32Array(n).fill(-2);   // -2 = mixed ground
  G.forEach((m, g) => { for (const i of m) reg[i] = g; });
  // one or two plants enclosed by a single group stand in it
  for (let i = 0; i < n; i++) { if (reg[i] !== -2) continue; const comp = [i], hosts = new Set(); let whole = true;
    for (let h = 0; h < comp.length && whole; h++) for (const q of nb[comp[h]]) { if (reg[q] >= 0) hosts.add(reg[q]); else if (reg[q] <= -3) hosts.add(-3 - reg[q]); else if (!comp.includes(q)) { if (comp.length >= 2) { whole = false; break; } comp.push(q); } }
    if (whole && hosts.size === 1) { const g = [...hosts][0]; for (const q of comp) reg[q] = -3 - g; } }
  const regOf = (i) => (reg[i] <= -3 ? -3 - reg[i] : reg[i]);
  // 3 · how deep a point lies in its own region (the distance it could give up before another region, or bare ground, took it)
  const lab = new Int32Array(N).fill(-1), mar = new Float32Array(N), box = new Map(), deep = new Map();
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = i + j * nx; if (own[k] < 0) { mar[k] = Math.min(reach, Math.max(0, best[k] - reach)); continue; }
    const x = x0 + i * c, y = y0 + j * c, L0 = regOf(own[k]); let bo = reach; for (const L of near(i, j)) for (const q of L) { if (regOf(q) === L0) continue; const p = T[q], d = Math.hypot(x - p.x, y - p.y) - p.r; if (d < bo) bo = d; }
    lab[k] = L0; mar[k] = Math.max(0, bo - best[k]); const b = box.get(L0); if (!b) box.set(L0, [i, j, i, j]); else { if (i < b[0]) b[0] = i; if (j < b[1]) b[1] = j; if (i > b[2]) b[2] = i; if (j > b[3]) b[3] = j; }
    if (L0 >= 0 && x > 6 && y > 6 && x < W - 6 && y < H - 6) { const d = deep.get(L0); if (!d || mar[k] > d[2]) deep.set(L0, [x, y, mar[k]]); } }
  const outline = (L) => { const b = box.get(L); if (!b) return ''; const i0 = Math.max(0, b[0] - 1), j0 = Math.max(0, b[1] - 1), w = Math.min(nx - 1, b[2] + 1) - i0 + 1, h = Math.min(ny - 1, b[3] + 1) - j0 + 1;
    return trace((i, j) => { const k = i0 + i + (j0 + j) * nx; return lab[k] === L ? gap - mar[k] : gap + mar[k]; }, w, h, (f) => x0 + (i0 + f) * c, (f) => y0 + (j0 + f) * c); };
  out.groups = G.map((m, g) => { const d = deep.get(g), cx = m.reduce((t, i) => t + T[i].x, 0) / m.length, cy = m.reduce((t, i) => t + T[i].y, 0) / m.length; return { key: T[m[0]].key, members: m, path: outline(g), at: d ? [d[0], d[1]] : [cx, cy] }; });
  for (let i = 0; i < n; i++) if (reg[i] < 0) out.lone.push(i);
  out.mix = outline(-2);
  return out;
}

// a crown edge drawn by hand: shallow lobes around the true spread (never wider than it)
function scallop(cx, cy, r, seed, lobe = 13, bulge = 1.13) {
  const n = Math.max(9, Math.min(34, Math.round((2 * Math.PI * r) / lobe))), R = r / (1 + (bulge - 1) * 0.5), a0 = seed * 6.283; let d = '';
  for (let j = 0; j <= n; j++) { const a = a0 + (2 * Math.PI * j) / n, rr = R * (0.965 + 0.035 * Math.sin((j % n) * 2.3 + seed * 9)), x = r1(cx + Math.cos(a) * rr), y = r1(cy + Math.sin(a) * rr);
    if (!j) { d += `M${x} ${y}`; continue; } const am = a - Math.PI / n; d += `Q${r1(cx + Math.cos(am) * R * bulge)} ${r1(cy + Math.sin(am) * R * bulge)} ${x} ${y}`; }
  return d + 'Z';
}
function treeMark(x, y, r, tint, seed) {
  let br = ''; const n = 6; for (let j = 0; j < n; j++) { const a = seed * 6.283 + (2 * Math.PI * j) / n + 0.25 * Math.sin(j * 5 + seed * 20), l = r * (0.62 + 0.14 * Math.sin(j * 3 + seed * 11)), ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l, mx = x + Math.cos(a) * l * 0.55, my = y + Math.sin(a) * l * 0.55, f = a + 0.55, fl = l * 0.3;
    br += `M${r1(x)} ${r1(y)}L${r1(ex)} ${r1(ey)}M${r1(mx)} ${r1(my)}L${r1(mx + Math.cos(f) * fl)} ${r1(my + Math.sin(f) * fl)}`; }
  return `<path d="${scallop(x + r * 0.035, y + r * 0.05, r, seed)}" fill="#3b3f38" fill-opacity=".05" stroke="none"/><path d="${scallop(x, y, r, seed)}" fill="${tint.fill}" fill-opacity=".2" stroke="${INK}" stroke-width="1.15" stroke-linejoin="round"/><path d="${br}" fill="none" stroke="#7c8a70" stroke-width=".6" stroke-linecap="round" opacity=".75"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(Math.max(1.8, Math.min(5, r * 0.045)))}" fill="${INK}"/>`;
}

// plants: the instances of a solved sample [{ id, plantId, memberId, x, y, radiusM }] (metres, y north)
// o: { plot: { w, h }, mode: 'community' | 'individual', W, pOf(q) -> { id, f, c, name } (the member as the drawings of the mix know it),
//      nameOf(plantId) -> { latin, common }, line: [[x, y], [x, y]] | null, uid, scale (how large it is shown: 1 = full width),
//      labels: true | false | 'few' (a thumbnail names its largest groups only), bar (the scale bar), attrs }
// -> { svg, legend: [{ plantId, memberId, name, plants, drifts, scattered, abbr, tint, p }], shown: { groups, drifts, labelled, plants, mixed } }
// The groups of a sample are worked out once and kept with it: a thumbnail and the large drawing of the same sample show the
// same groups with the same outlines; only the size, the detail of the texture and the number of names differ.
const KEPT = new WeakMap();
const hx = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(c || '')), v = m ? parseInt(m[1], 16) : 0x9fb38f; return [v >> 16, (v >> 8) & 255, v & 255]; };
const blend = (a, b, t) => '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
const PAPER = [252, 252, 249], DARK = [52, 62, 48];
export function plantingDrawing(plants, o = {}) {
  const plot = o.plot, W = o.W || 640, ppm = W / plot.w, H = Math.round(plot.h * ppm), mode = o.mode === 'individual' ? 'individual' : 'community', uid = o.uid || 'pd', scale = o.scale || 1, bar = o.bar !== false && scale >= 0.55;
  const X = (q) => q.x * ppm, Y = (q) => H - q.y * ppm, Rp = (q) => Math.max(2, (q.radiusM || 0.05) * ppm), pOf = (q) => (o.pOf ? o.pOf(q) : null) || { id: q.memberId, f: 'Perennial', c: '#9fb38f', name: q.name || q.plantId };
  const P = plants.filter((q) => q && Number.isFinite(q.x) && Number.isFinite(q.y)).map((q) => { const p = pOf(q); return { ...q, p, layer: LAYER[p.f] || 'herb' }; });
  const tint = new Map(), ab = new Map();
  for (const q of P) if (!tint.has(q.plantId)) { const c = hx(q.p.c); tint.set(q.plantId, { ...tintOf(q.p.c), region: blend(c, PAPER, 0.5), edge: blend(c, DARK, 0.58), dot: blend(c, DARK, 0.3) }); const nm = o.nameOf ? o.nameOf(q.plantId) || {} : {}; ab.set(q.plantId, { ...abbrev(nm.latin, nm.common || q.p.name) }); }
  // two plants of one genus must not share a short name: the first letters of the species (or cultivar) are added
  { const by = new Map(); for (const [id, a] of ab) (by.get(a.a) || by.set(a.a, []).get(a.a)).push(id); for (const [, ids] of by) if (ids.length > 1) ids.forEach((id, i) => { const a = ab.get(id), t = (a.b || '').replace(/[^A-Za-z]/g, '').slice(0, 3); a.a = t ? `${a.a} ${t}` : `${a.a}${i + 1}`; }); }
  // the groups: the ground layers by their shared ground (territory), shrubs and trees by touching crowns. A group is three plants
  // or more; on a sheet of thousands of plants it is one plant in 150 or more, so that what is outlined can be read at that size
  const nLow = P.filter((q) => q.layer === 'herb' || q.layer === 'ground').length, minGroup = Math.max(3, Math.ceil(nLow / 150));
  const key = [W, plot.w, plot.h, P.length, P.map((q) => q.p.f[0]).join('')].join('|'); let K = KEPT.get(plants);
  if (!K || K.key !== key) { const low = P.filter((q) => q.layer === 'herb' || q.layer === 'ground'), T = territory(low.map((q) => ({ x: X(q), y: Y(q), r: Rp(q), key: q.plantId })), W, H, { minGroup });
    K = { key, low, T, up: groupInstances(P.filter((q) => q.layer === 'shrub' || q.layer === 'canopy')) }; KEPT.set(plants, K); }
  const low = K.low, byId = new Map(P.map((q) => [q.id, q])), mine = (q) => byId.get(q.id) || q;
  const tg = K.T.groups.map((g, i) => ({ id: 't' + i, plantId: g.key, layer: mine(low[g.members[0]]).layer, count: g.members.length, members: g.members.map((k) => mine(low[k])), path: g.path, at: g.at })), lone = K.T.lone.map((k) => mine(low[k]));
  const ug = K.up.groups.map((g) => ({ ...g, members: g.members.map(mine) }));
  const seedOf = (q) => hash(q.id || q.plantId + q.x), full = (q, k = 1) => glyph(q.p, r1(X(q)), r1(Y(q)), Math.max(7, Rp(q) * 2 * k), 0, Math.round(seedOf(q) * 40), true);
  const s1 = 1 / Math.min(1, Math.max(scale, 0.45));   // a thumbnail keeps its line weights
  // a plant too small on the sheet for its linework is one quiet mark of its form and colour (a tuft, a dot, a patch): a dense
  // sample then reads as the texture it is, not as ink
  const mark = (q, k = 1) => { const x = r1(X(q)), y = r1(Y(q)), r = Rp(q), t = tint.get(q.plantId), sd = seedOf(q);
    if (q.p.f === 'Grass' || q.p.f === 'Fern') { let d = ''; const n = q.p.f === 'Fern' ? 4 : 5, l = Math.max(2.2 * k, Math.min(r * 1.05, 9 * k)); for (let j = 0; j < n; j++) { const a = sd * 6.283 + (6.283 * j) / n + 0.3 * Math.sin(j * 7 + sd * 30); d += `M${x} ${y}l${r1(Math.cos(a) * l)} ${r1(Math.sin(a) * l)}`; } return `<path d="${d}" stroke="${t.line}" stroke-width="${r1(0.55 * k)}" stroke-linecap="round" fill="none"/>`; }
    if (q.p.f === 'Groundcover') return `<circle cx="${x}" cy="${y}" r="${r1(Math.max(1.4 * k, Math.min(r * 0.82, 6 * k)))}" fill="${t.fill}" stroke="${t.line}" stroke-width="${r1(0.4 * k)}"/>`;
    return `<circle cx="${x}" cy="${y}" r="${r1(Math.max(1.1 * k, Math.min(r * 0.46, 4.5 * k)))}" fill="${t.mark}" fill-opacity=".9" stroke="${t.line}" stroke-width="${r1(0.35 * k)}"/>`; };
  // the marks of many plants at once: the tufts of one species are one path (a meadow is thousands of them)
  const marks = (L, k = 1) => { const tuft = L.filter((q) => q.p.f === 'Grass' || q.p.f === 'Fern'); if (tuft.length < 12) return L.map((q) => mark(q, k)).join('');
    let d = ''; for (const q of tuft) { const x = r1(X(q)), y = r1(Y(q)), r = Rp(q), sd = seedOf(q), n = q.p.f === 'Fern' ? 4 : 5, l = Math.max(2.2 * k, Math.min(r * 1.05, 9 * k)); for (let j = 0; j < n; j++) { const a = sd * 6.283 + (6.283 * j) / n + 0.3 * Math.sin(j * 7 + sd * 30); d += `M${x} ${y}l${r1(Math.cos(a) * l)} ${r1(Math.sin(a) * l)}`; } }
    return `<path d="${d}" stroke="${tint.get(tuft[0].plantId).line}" stroke-width="${r1(0.55 * k)}" stroke-linecap="round" fill="none"/>` + L.filter((q) => !(q.p.f === 'Grass' || q.p.f === 'Fern')).map((q) => mark(q, k)).join(''); };
  const fine = (q, k = 1) => Rp(q) * 2 * k * Math.min(1, scale) >= 11;
  const gl = (q, k = 1) => (!fine(q, k) && q.layer !== 'shrub' && q.layer !== 'canopy' ? mark(q) : full(q, k));
  const hit = (q) => `<circle cx="${r1(X(q))}" cy="${r1(Y(q))}" r="${r1(Rp(q))}" fill="#fff" fill-opacity="0"/>`, ring = (q) => `<circle class="ring" cx="${r1(X(q))}" cy="${r1(Y(q))}" r="${r1(Rp(q))}"/>`;
  const one = (q) => (q.layer === 'canopy' ? treeMark(X(q), Y(q), Rp(q), tint.get(q.plantId), seedOf(q)) : q.layer === 'shrub' ? `<path d="${scallop(X(q), Y(q), Rp(q), seedOf(q), 9, 1.09)}" fill="${tint.get(q.plantId).fill}" fill-opacity=".22" stroke="#6f7f68" stroke-width=".7"/>${gl(q, 0.9)}` : gl(q));
  let body = '', labels = '', defs = '', drifts = 0, labelled = 0; const boxes = [], font = 10.5 / Math.min(1, scale), tall = font * 1.2;
  const place = (cand, text) => { const w = text.length * font * 0.56 + 4, h = tall;
    for (const [px, py] of cand) { const x = Math.min(W - w / 2 - 2, Math.max(w / 2 + 2, px)), y = Math.min(H - h / 2 - 2, Math.max(h / 2 + 2, py)), box = [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; if (boxes.some((b) => b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1])) continue; boxes.push(box); return [x, y]; } return null; };
  const around = (g, at) => g.members.slice().sort((a, b) => Math.hypot(X(a) - at[0], Y(a) - at[1]) - Math.hypot(X(b) - at[0], Y(b) - at[1])).slice(0, 6).map((q) => [X(q), Y(q)]);
  if (mode === 'individual') {
    for (const q of P.slice().sort((a, b) => ORDER[a.layer] - ORDER[b.layer] || a.radiusM - b.radiusM)) body += `<g class="pi" data-member="${esc(q.memberId)}" data-plant="${esc(q.plantId)}" data-plant-instance="${esc(q.id)}">${hit(q)}${one(q)}${ring(q)}</g>`;
  } else {
    const w = (v) => r1(v * s1), want = [], few = o.labels === 'few';
    // 1 · the mixed ground: where no species holds together. Neutral, finely hatched; the plants on it are marks
    if (K.T.mix) { defs += `<pattern id="${uid}-h" patternUnits="userSpaceOnUse" width="${w(7)}" height="${w(7)}" patternTransform="rotate(38)"><path d="M0 ${w(3.5)}H${w(7)}" stroke="#d3d8c8" stroke-width="${w(0.7)}"/></pattern>`;
      body += `<g class="mixg" data-mixed="${lone.length}"><path d="${K.T.mix}" fill="#f3f3ea" fill-rule="evenodd" stroke="#bfc6b5" stroke-width="${w(0.7)}" stroke-linejoin="round"/><path d="${K.T.mix}" fill="url(#${uid}-h)" fill-rule="evenodd" pointer-events="none"/></g>`; }
    // 2 · the groups: one outlined region each, its plants as texture. The outline is the drawing; the plants step back
    const many = tg.length > 24;
    for (const g of tg) { const t = tint.get(g.plantId), small = many && g.count < 6; drifts++;
      body += `<g class="cg grp ${g.layer}" data-plant="${esc(g.plantId)}" data-member="${esc(g.members[0].memberId)}" data-group="${g.id}" data-n="${g.count}"><path class="drift" d="${g.path}" fill="${t.region}" fill-rule="evenodd" stroke="${t.edge}" stroke-width="${w(small ? 0.75 : g.count >= 8 ? 1.5 : 1.2)}" stroke-linejoin="round"/><g class="tex" opacity="${small ? 0.5 : 0.62}">${g.members.filter((q) => fine(q)).map((q) => full(q)).join('')}${marks(g.members.filter((q) => !fine(q)))}</g></g>`;
      want.push({ g, drift: true, at: g.at, rank: 1e6 + g.count }); }
    // 3 · single plants. A plant at least 0.6 m across that stands alone keeps its own crown and linework; a smaller one is
    //     a centre mark with its spread as a fine circle, the way a planting plan sets a single plant
    const own = (q) => (q.radiusM || 0) >= 0.3 && Rp(q) >= 14, bySp = new Map(); for (const q of lone) (bySp.get(q.plantId) || bySp.set(q.plantId, []).get(q.plantId)).push(q);
    const single = (q) => { const t = tint.get(q.plantId), x = r1(X(q)), y = r1(Y(q)), r = Rp(q);
      if (own(q)) return `<path d="${scallop(X(q), Y(q), r, seedOf(q), 10, 1.08)}" fill="${t.fill}" fill-opacity=".7" stroke="${t.edge}" stroke-width="${w(0.9)}" stroke-linejoin="round"/>${full(q, 0.92)}`;
      return r >= 7 && r * Math.min(1, scale) >= 3.2 ? `<circle cx="${x}" cy="${y}" r="${r1(r)}" fill="${t.fill}" fill-opacity=".34" stroke="${t.line}" stroke-opacity=".45" stroke-width="${w(0.45)}"/>` : ''; };
    for (const [pid, L] of [...bySp].sort((a, b) => Rp(a[1][0]) - Rp(b[1][0]))) { const big = L.filter(own), rest = L.filter((q) => !own(q));
      if (rest.length) body += `<g class="cg lone" data-plant="${esc(pid)}" data-member="${esc(L[0].memberId)}" data-n="${rest.length}">${rest.map(single).join('')}${marks(rest, s1)}</g>`;
      for (const q of big) { body += `<g class="cg one" data-plant="${esc(pid)}" data-member="${esc(q.memberId)}" data-n="1">${single(q)}</g>`; want.push({ g: { plantId: pid, count: 1, members: [q] }, drift: false, at: [X(q), Y(q)], rank: Rp(q) }); } }
    // 4 · shrubs and trees over the ground: shrubs that stand together share one outline, a tree is its crown
    for (const g of ug) { const t = tint.get(g.plantId), at = `class="cg ${g.layer}" data-plant="${esc(g.plantId)}" data-member="${esc(g.members[0].memberId)}" data-group="${g.id}" data-n="${g.count}"`, drift = g.count >= minGroup && g.layer !== 'canopy';
      if (drift) { drifts++; const C = g.members.map((q) => ({ x: X(q), y: Y(q), r: Rp(q) })), rm = C.reduce((s, c) => s + c.r, 0) / C.length;
        body += `<g ${at}><path class="drift" d="${driftPath(C, { k: Math.max(1.6, rm * 0.2), cell: Math.max(2, Math.min(4, rm * 0.3)) })}" fill="${t.fill}" fill-opacity=".55" fill-rule="evenodd" stroke="${t.edge}" stroke-width="${w(1.3)}" stroke-linejoin="round"/><g class="tex">${g.members.map((q) => gl(q, 0.9)).join('')}</g></g>`; }
      else body += `<g ${at}>${g.members.map((q) => hit(q) + (g.layer === 'shrub' ? `<path d="${scallop(X(q), Y(q), Rp(q), seedOf(q), 9, 1.09)}" fill="${t.fill}" fill-opacity=".5" stroke="${t.edge}" stroke-width="${w(1.1)}" stroke-linejoin="round"/>${full(q, 0.9)}` : one(q))).join('')}</g>`;
      const cx = g.members.reduce((s, q) => s + X(q), 0) / g.count, cy = g.members.reduce((s, q) => s + Y(q), 0) / g.count;
      want.push({ g, drift, at: [cx, cy], rank: (g.layer === 'canopy' ? 3e6 : 2e6) + g.count }); }
    // names: trees and shrubs first, then the groups by size, then the large single plants. Where a sample has many small
    // groups, each plant names its three largest (the legend carries every count); a name is never set over another
    const per = new Map(); let left = o.labels === false ? 0 : few ? 5 : 40;
    for (const { g, drift, at } of want.sort((a, b) => b.rank - a.rank)) { if (left <= 0) break;
      if (few && !drift && g.layer !== 'canopy') continue;
      if ((many || few) && drift) { const n = per.get(g.plantId) || 0; if (n >= (few ? 1 : 3)) continue; per.set(g.plantId, n + 1); }
      if (!drift) { const k = 'one|' + g.plantId, n = per.get(k) || 0; if (n >= 2) continue; per.set(k, n + 1); }
      const a = ab.get(g.plantId), text = g.count > 1 && drift ? `${a.a} ${g.count}` : a.a, xy = place([at, ...around(g, at)], text); if (!xy) continue; labelled++; left--;
      labels += `<g class="cl" data-plant="${esc(g.plantId)}"><text x="${r1(xy[0])}" y="${r1(xy[1] + font * 0.36)}" text-anchor="middle" font-size="${r1(font)}" font-weight="600">${esc(a.a)}${g.count > 1 && drift ? ` <tspan font-weight="500" fill="#8a4a36">${g.count}</tspan>` : ''}</text></g>`; }
  }
  const lineEl = o.line ? `<path d="M${r1(o.line[0][0] * ppm)} ${r1(H - o.line[0][1] * ppm)}L${r1(o.line[1][0] * ppm)} ${r1(H - o.line[1][1] * ppm)}" stroke="#9aa592" stroke-width=".8" stroke-dasharray="6 4" fill="none"/>` : '';
  // the scale bar: a round length that reads at this size
  let sb = ''; if (bar) { const L = [0.25, 0.5, 1, 2, 5, 10, 20].find((v) => v * ppm >= 46) || 20, w = L * ppm, y = r1(H + 14 * s1); sb = `<g class="sbar" stroke="#6f786a" stroke-width="${r1(0.8 * s1)}" fill="none"><path d="M1 ${y}H${r1(1 + w)}M1 ${r1(y - 3 * s1)}V${r1(y + 3 * s1)}M${r1(1 + w)} ${r1(y - 3 * s1)}V${r1(y + 3 * s1)}M${r1(1 + w / 2)} ${r1(y - 2 * s1)}V${r1(y + 2 * s1)}"/></g><text x="${r1(w + 7 * s1)}" y="${r1(y + 3.5 * s1)}" font-size="${r1(font)}" fill="#6f786a">${L} m</text>`; }
  // the legend: every plant with its number, how many of them stand in groups and in how many. It adds up to the sample
  const all = [...tg, ...ug, ...lone.map((q) => ({ plantId: q.plantId, layer: q.layer, count: 1, members: [q] }))], byPlant = new Map();
  for (const g of all) { const s = byPlant.get(g.plantId) || byPlant.set(g.plantId, { plantId: g.plantId, name: g.members[0].name || g.plantId, layer: g.layer, plants: 0, groups: 0, largest: 0 }).get(g.plantId); s.plants += g.count; s.groups++; s.largest = Math.max(s.largest, g.count); }
  const legend = legendOf({ groups: all, byPlant }, { minGroup }).map((s) => { const q = P.find((k) => k.plantId === s.plantId); return { ...s, memberId: q.memberId, abbr: ab.get(s.plantId), tint: tint.get(s.plantId), p: q.p, layer: q.layer }; });
  const VH = Math.round(H + (bar ? 25 * s1 : 0));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" class="pdraw ${mode}" viewBox="0 0 ${W} ${VH}" preserveAspectRatio="xMidYMid meet" font-family="-apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif"${o.attrs ? ' ' + o.attrs : ''}><defs><clipPath id="${uid}-c"><rect x="0" y="0" width="${W}" height="${H}" rx="2"/></clipPath>${defs}</defs><rect class="paper" x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="2" fill="#fcfcf9" stroke="none"/><g clip-path="url(#${uid}-c)">${lineEl}${body}</g><rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="2" fill="none" stroke="#8d9687" stroke-width=".8"/><g class="cls" paint-order="stroke" stroke="#fcfcf9" stroke-width="${r1(font * 0.3)}" stroke-linejoin="round" fill="#2f352c">${labels}</g>${sb}</svg>`;
  return { svg, legend, shown: { groups: all.length, drifts, labelled, plants: P.length, mixed: lone.length, inGroups: tg.reduce((t, g) => t + g.count, 0) + ug.filter((g) => g.count >= minGroup && g.layer !== 'canopy').reduce((t, g) => t + g.count, 0) }, basis: 'neighbouring plants of one species on shared ground; shrubs and trees by touching crowns' };
}
