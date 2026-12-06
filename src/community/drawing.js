// Phase 03 corrective · THE PLANTING DRAWING of a sample: one renderer, two readings of the same solved instances.
//
//   community    the plan read as groups. Neighbouring plants of one species (touching crowns: groupInstances of plan.js) are
//                one drift: an outline that follows the crowns of exactly those plants, a quiet tint, the plants themselves as
//                the texture (the product's own top-view linework), and the short name with the real count. A plant that
//                stands alone or in a pair stays a single plant: nothing is invented into a group. An even mixture therefore
//                reads as a continuous texture, a matrix as one ground with others standing in it, blocks as blocks: the
//                difference comes from where the solver put the plants, never from the name of a method.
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

// the outline of a drift: the crowns of its plants joined by a smooth union (touching crowns flow into one another, a crown
// that stands apart keeps its own round edge), traced on a fine grid. C: [{ x, y, r }] in drawing units -> an SVG path (even-odd)
export function driftPath(C, { k = 4, cell = 3, inset = 0.6 } = {}) {
  if (!C.length) return '';
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, rm = 0; for (const c of C) { x0 = Math.min(x0, c.x - c.r); y0 = Math.min(y0, c.y - c.r); x1 = Math.max(x1, c.x + c.r); y1 = Math.max(y1, c.y + c.r); rm = Math.max(rm, c.r); }
  const pad = cell * 2 + k * 2; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
  const nx = Math.ceil((x1 - x0) / cell) + 1, ny = Math.ceil((y1 - y0) / cell) + 1, F = new Float32Array(nx * ny), far = 5 * k;
  // a coarse bucket of the crowns, so a node reads only the crowns near it
  const bs = Math.max(rm * 2 + far, cell * 4), bx = Math.ceil((x1 - x0) / bs) + 1, B = new Map(); C.forEach((c, i) => { const key = Math.floor((c.x - x0) / bs) + bx * Math.floor((c.y - y0) / bs); (B.get(key) || B.set(key, []).get(key)).push(i); });
  for (let j = 0; j < ny; j++) { const y = y0 + j * cell, by = Math.floor((y - y0) / bs);
    for (let i = 0; i < nx; i++) { const x = x0 + i * cell, bxi = Math.floor((x - x0) / bs); let s = 0, dmin = Infinity;
      for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const L = B.get(bxi + u + bx * (by + v)); if (!L) continue; for (const q of L) { const c = C[q], d = Math.hypot(x - c.x, y - c.y) - c.r; if (d < dmin) dmin = d; if (d < far) s += Math.exp(-d / k); } }
      F[i + j * nx] = (s > 0 ? -k * Math.log(s) : dmin) + inset; } }
  // marching squares: one or two segments a cell, each end on a grid edge (named so that neighbouring cells meet on it)
  const P = new Map(), segs = [], at = (i, j) => F[i + j * nx];
  const pt = (key, ax, ay, a, bx2, by2, b) => { if (!P.has(key)) { const t = a / (a - b); P.set(key, [r1(x0 + (ax + (bx2 - ax) * t) * cell), r1(y0 + (ay + (by2 - ay) * t) * cell)]); } return key; };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1), id = (a < 0 ? 1 : 0) | (b < 0 ? 2 : 0) | (c < 0 ? 4 : 0) | (d < 0 ? 8 : 0); if (!id || id === 15) continue;
    const T = () => pt(`h${i},${j}`, i, j, a, i + 1, j, b), R = () => pt(`v${i + 1},${j}`, i + 1, j, b, i + 1, j + 1, c), Bm = () => pt(`h${i},${j + 1}`, i, j + 1, d, i + 1, j + 1, c), L = () => pt(`v${i},${j}`, i, j, a, i, j + 1, d), mid = (a + b + c + d) / 4 < 0;
    switch (id) { case 1: case 14: segs.push([L(), T()]); break; case 2: case 13: segs.push([T(), R()]); break; case 3: case 12: segs.push([L(), R()]); break; case 4: case 11: segs.push([R(), Bm()]); break; case 6: case 9: segs.push([T(), Bm()]); break; case 7: case 8: segs.push([L(), Bm()]); break;
      case 5: if (mid) segs.push([T(), R()], [Bm(), L()]); else segs.push([L(), T()], [R(), Bm()]); break;
      case 10: if (mid) segs.push([L(), T()], [R(), Bm()]); else segs.push([T(), R()], [Bm(), L()]); break; }
  }
  const adj = new Map(); segs.forEach((s, i) => { for (const e of s) (adj.get(e) || adj.set(e, []).get(e)).push(i); });
  const used = new Uint8Array(segs.length); let out = '';
  for (let s0 = 0; s0 < segs.length; s0++) { if (used[s0]) continue; const loop = []; let s = s0, end = segs[s0][0];
    while (s !== -1 && !used[s]) { used[s] = 1; loop.push(P.get(end)); end = segs[s][0] === end ? segs[s][1] : segs[s][0]; const nxt = (adj.get(end) || []).find((q) => !used[q]); s = nxt === undefined ? -1 : nxt; }
    if (loop.length < 5) continue;
    // through the middles of the traced edges: the grid steps are rounded away
    const n = loop.length, m = (p, q) => [r1((p[0] + q[0]) / 2), r1((p[1] + q[1]) / 2)], st = m(loop[n - 1], loop[0]); out += `M${st[0]} ${st[1]}`;
    for (let q = 0; q < n; q++) { const e = m(loop[q], loop[(q + 1) % n]); out += `Q${loop[q][0]} ${loop[q][1]} ${e[0]} ${e[1]}`; } out += 'Z'; }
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
//      labels, bar (the scale bar), attrs }
// -> { svg, legend: [{ plantId, memberId, name, plants, drifts, scattered, abbr, tint, p }], shown: { groups, drifts, labelled, plants } }
export function plantingDrawing(plants, o = {}) {
  const plot = o.plot, W = o.W || 640, ppm = W / plot.w, H = Math.round(plot.h * ppm), mode = o.mode === 'individual' ? 'individual' : 'community', uid = o.uid || 'pd', scale = o.scale || 1, bar = o.bar !== false && scale >= 0.8;
  const X = (q) => q.x * ppm, Y = (q) => H - q.y * ppm, Rp = (q) => Math.max(2, (q.radiusM || 0.05) * ppm), pOf = (q) => (o.pOf ? o.pOf(q) : null) || { id: q.memberId, f: 'Perennial', c: '#9fb38f', name: q.name || q.plantId };
  const P = plants.filter((q) => q && Number.isFinite(q.x) && Number.isFinite(q.y)).map((q) => { const p = pOf(q); return { ...q, p, layer: LAYER[p.f] || 'herb' }; });
  const G = groupInstances(P), tint = new Map(), ab = new Map(), minGroup = 3;
  for (const q of P) if (!tint.has(q.plantId)) { tint.set(q.plantId, tintOf(q.p.c)); const nm = o.nameOf ? o.nameOf(q.plantId) || {} : {}; ab.set(q.plantId, { ...abbrev(nm.latin, nm.common || q.p.name) }); }
  // two plants of one genus must not share a short name: the first letters of the species (or cultivar) are added
  { const by = new Map(); for (const [id, a] of ab) (by.get(a.a) || by.set(a.a, []).get(a.a)).push(id); for (const [, ids] of by) if (ids.length > 1) ids.forEach((id, i) => { const a = ab.get(id), t = (a.b || '').replace(/[^A-Za-z]/g, '').slice(0, 3); a.a = t ? `${a.a} ${t}` : `${a.a}${i + 1}`; }); }
  const seedOf = (q) => hash(q.id || q.plantId + q.x), full = (q, k = 1) => glyph(q.p, r1(X(q)), r1(Y(q)), Math.max(7, Rp(q) * 2 * k), 0, Math.round(seedOf(q) * 40), true);
  // a plant too small on the sheet for its linework is one quiet mark of its form and colour (a tuft, a dot, a patch): a dense
  // sample then reads as the texture it is, not as ink
  const mark = (q) => { const x = r1(X(q)), y = r1(Y(q)), r = Rp(q), t = tint.get(q.plantId), sd = seedOf(q);
    if (q.p.f === 'Grass' || q.p.f === 'Fern') { let d = ''; const n = q.p.f === 'Fern' ? 4 : 5, l = Math.max(2.2, r * 1.05); for (let j = 0; j < n; j++) { const a = sd * 6.283 + (6.283 * j) / n + 0.3 * Math.sin(j * 7 + sd * 30); d += `M${x} ${y}l${r1(Math.cos(a) * l)} ${r1(Math.sin(a) * l)}`; } return `<path d="${d}" stroke="${t.line}" stroke-width=".55" stroke-linecap="round" fill="none"/>`; }
    if (q.p.f === 'Groundcover') return `<circle cx="${x}" cy="${y}" r="${r1(Math.max(1.4, r * 0.82))}" fill="${t.fill}" stroke="${t.line}" stroke-width=".4"/>`;
    return `<circle cx="${x}" cy="${y}" r="${r1(Math.max(1.1, r * 0.46))}" fill="${t.mark}" fill-opacity=".9" stroke="${t.line}" stroke-width=".35"/>`; };
  const gl = (q, k = 1) => (Rp(q) * 2 * k < 11 && q.layer !== 'shrub' && q.layer !== 'canopy' ? mark(q) : full(q, k));
  const hit = (q) => `<circle cx="${r1(X(q))}" cy="${r1(Y(q))}" r="${r1(Rp(q))}" fill="#fff" fill-opacity="0"/>`, ring = (q) => `<circle class="ring" cx="${r1(X(q))}" cy="${r1(Y(q))}" r="${r1(Rp(q))}"/>`;
  const one = (q) => (q.layer === 'canopy' ? treeMark(X(q), Y(q), Rp(q), tint.get(q.plantId), seedOf(q)) : q.layer === 'shrub' ? `<path d="${scallop(X(q), Y(q), Rp(q), seedOf(q), 9, 1.09)}" fill="${tint.get(q.plantId).fill}" fill-opacity=".22" stroke="#6f7f68" stroke-width=".7"/>${gl(q, 0.9)}` : gl(q));
  let body = '', labels = '', drifts = 0, labelled = 0; const boxes = [], font = 10.5 / Math.min(1, scale), tall = font * 1.2;
  const place = (g, text, sub) => { const w = Math.max(text.length, sub ? sub.length * 0.8 : 0) * font * 0.56 + 4, h = sub ? tall * 1.85 : tall, cx = g.members.reduce((t, q) => t + X(q), 0) / g.count, cy = g.members.reduce((t, q) => t + Y(q), 0) / g.count;
    const cand = g.members.slice().sort((a, b) => Math.hypot(X(a) - cx, Y(a) - cy) - Math.hypot(X(b) - cx, Y(b) - cy)).slice(0, 7);
    for (const q of cand) { const x = Math.min(W - w / 2 - 2, Math.max(w / 2 + 2, X(q))), y = Math.min(H - h / 2 - 2, Math.max(h / 2 + 2, Y(q))), box = [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; if (boxes.some((b) => b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1])) continue; boxes.push(box); return [x, y]; } return null; };
  if (mode === 'individual') {
    for (const q of P.slice().sort((a, b) => ORDER[a.layer] - ORDER[b.layer] || a.radiusM - b.radiusM)) body += `<g class="pi" data-member="${esc(q.memberId)}" data-plant="${esc(q.plantId)}" data-plant-instance="${esc(q.id)}">${hit(q)}${one(q)}${ring(q)}</g>`;
  } else {
    // the planted ground: the crowns of the herb and ground layers joined into one quiet surface. It is the real cover of the
    // sample (where no plant reaches, the paper shows), and it lets an even mixture read as one texture
    { const C = P.filter((q) => q.layer === 'herb' || q.layer === 'ground').map((q) => ({ x: X(q), y: Y(q), r: Rp(q) })); if (C.length > 2) { const rm = C.reduce((t, c) => t + c.r, 0) / C.length; body += `<path class="cover" d="${driftPath(C, { k: Math.max(2.4, rm * 0.42), cell: Math.max(2.5, Math.min(5, rm * 0.4)), inset: -rm * 0.12 })}" fill="#eef1e4" fill-opacity=".78" fill-rule="evenodd" stroke="#c3cbb8" stroke-width=".5"/>`; } }
    const nDrift = G.groups.filter((g) => g.count >= minGroup && g.layer !== 'canopy').length, many = nDrift > 16, want = [];
    for (const g of G.groups) {
      const lone = g.count < minGroup && (g.layer === 'herb' || g.layer === 'ground'), t = tint.get(g.plantId), at = `class="cg ${g.layer}${lone ? ' lone' : ''}" data-plant="${esc(g.plantId)}" data-member="${esc(g.members[0].memberId)}" data-group="${g.id}" data-n="${g.count}"`, drift = g.count >= minGroup && g.layer !== 'canopy';
      if (drift) { drifts++; const C = g.members.map((q) => ({ x: X(q), y: Y(q), r: Rp(q) })), rm = C.reduce((s, c) => s + c.r, 0) / C.length, d = driftPath(C, { k: Math.max(1.6, rm * 0.2), cell: Math.max(2, Math.min(4, rm * 0.3)) });
        body += `<g ${at}><path class="drift" d="${d}" fill="${t.fill}" fill-opacity="${g.layer === 'ground' ? 0.62 : 0.5}" fill-rule="evenodd" stroke="${t.line}" stroke-width="${g.layer === 'shrub' ? 1.15 : many && g.count < 6 ? 0.4 : 0.85}"${many && g.count < 6 ? ' stroke-opacity=".7"' : ''} stroke-linejoin="round"/><g class="tex">${g.members.map((q) => gl(q, g.layer === 'shrub' ? 0.9 : 1)).join('')}</g></g>`; }
      else body += `<g ${at}>${g.members.map((q) => hit(q) + one(q)).join('')}</g>`;
      const big = scale >= 0.8 && g.members.some((q) => Rp(q) >= 38);   // a plant large enough to carry its own name
      if (o.labels === false || !(drift || g.layer === 'canopy' || (g.layer === 'shrub' && scale >= 0.8) || big)) continue;
      want.push({ g, drift, rank: (g.layer === 'canopy' ? 3e6 : g.layer === 'shrub' ? 2e6 : drift ? 1e6 : 0) + g.count });
    }
    // names: structure first, then the largest drifts. Where a sample has many small drifts, each plant names its three
    // largest (the legend carries every count); a name is never set over another
    const per = new Map();
    for (const { g, drift } of want.sort((a, b) => b.rank - a.rank)) {
      if (many && drift) { const n = per.get(g.plantId) || 0; if (n >= 3) continue; per.set(g.plantId, n + 1); }
      if (!drift && g.layer !== 'canopy') { const k = 'one|' + g.plantId, n = per.get(k) || 0; if (n >= 2) continue; per.set(k, n + 1); }
      const a = ab.get(g.plantId), text = g.count > 1 && drift ? `${a.a} ${g.count}` : a.a, xy = place(g, text, ''); if (!xy) continue; labelled++;
      labels += `<g class="cl" data-plant="${esc(g.plantId)}"><text x="${r1(xy[0])}" y="${r1(xy[1] + font * 0.36)}" text-anchor="middle" font-size="${r1(font)}" font-weight="600">${esc(a.a)}${g.count > 1 && drift ? ` <tspan font-weight="500" fill="#8a4a36">${g.count}</tspan>` : ''}</text></g>`;
    }
  }
  const lineEl = o.line ? `<path d="M${r1(o.line[0][0] * ppm)} ${r1(H - o.line[0][1] * ppm)}L${r1(o.line[1][0] * ppm)} ${r1(H - o.line[1][1] * ppm)}" stroke="#9aa592" stroke-width=".8" stroke-dasharray="6 4" fill="none"/>` : '';
  // the scale bar: a round length that reads at this size
  let sb = ''; if (bar) { const L = [0.25, 0.5, 1, 2, 5, 10, 20].find((v) => v * ppm >= 46) || 20, w = L * ppm, y = H + 14; sb = `<g class="sbar" stroke="#6f786a" stroke-width=".8" fill="none"><path d="M1 ${y}H${r1(1 + w)}M1 ${y - 3}V${y + 3}M${r1(1 + w)} ${y - 3}V${y + 3}M${r1(1 + w / 2)} ${y - 2}V${y + 2}"/></g><text x="${r1(w + 7)}" y="${y + 3.5}" font-size="10.5" fill="#6f786a">${L} m</text>`; }
  const legend = legendOf(G, { minGroup }).map((s) => { const q = P.find((k) => k.plantId === s.plantId); return { ...s, memberId: q.memberId, abbr: ab.get(s.plantId), tint: tint.get(s.plantId), p: q.p, layer: q.layer }; });
  const VH = H + (bar ? 25 : 0);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" class="pdraw ${mode}" viewBox="0 0 ${W} ${VH}" preserveAspectRatio="xMidYMid meet" font-family="-apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif"${o.attrs ? ' ' + o.attrs : ''}><defs><clipPath id="${uid}-c"><rect x="0" y="0" width="${W}" height="${H}" rx="2"/></clipPath></defs><rect class="paper" x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="2" fill="#fcfcf9" stroke="none"/><g clip-path="url(#${uid}-c)">${lineEl}${body}</g><rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="2" fill="none" stroke="#8d9687" stroke-width=".8"/><g class="cls" paint-order="stroke" stroke="#fcfcf9" stroke-width="${r1(font * 0.3)}" stroke-linejoin="round" fill="#2f352c">${labels}</g>${sb}</svg>`;
  return { svg, legend, shown: { groups: G.groups.length, drifts, labelled, plants: P.length }, basis: G.basis };
}
