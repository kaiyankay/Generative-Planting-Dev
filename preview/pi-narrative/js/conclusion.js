// Narrative R1 · 05 AI-assisted planting design. The drawing of page 01 again, now with a real output instead of a
// schematic garden: bed B06 Mid Wave North of the Main Mall design, every plant where the design has it (data/mainmall.json).
//   ground sheet   the AI-assisted proposition (the Tool's output)
//   lifted sheet   what the designer does with it, in the designer's colour: Review, Edit, Verify, Refine, each tied to a
//                  real thing in this bed (a group, one plant, a missing record, an edge)
//   right sheet    technical development: a planting plan with its schedule, the real counts of this bed. Drawn here as the
//                  designer's downstream work; the Tool is not claimed to produce this sheet.
import { el, axo, dPath, r1, glyph, hash } from './draw.js';

const FORBS = { 'iris-tenax': 0.46, 'achillea-millefolium': 1.0, 'taxon:persicaria-amplexicaulis-firetail': 1.22 };
const OUT = 'taxon:persicaria-amplexicaulis-firetail', YARROW = 'achillea-millefolium';

export async function mountConclusion(root) {
  const M = await fetch('data/mainmall.json').then((r) => r.json()), F = M.focus, bed = M.beds.find((b) => b.id === F.bed);
  // the bed in its own frame: long axis along x, metres from its corner
  const ring = bed.ring, n = ring.length, mx = ring.reduce((a, p) => a + p[0], 0) / n, my = ring.reduce((a, p) => a + p[1], 0) / n;
  let sxx = 0, syy = 0, sxy = 0; for (const [x, y] of ring) { sxx += (x - mx) ** 2; syy += (y - my) ** 2; sxy += (x - mx) * (y - my); }
  const ang = -0.5 * Math.atan2(2 * sxy, sxx - syy), ca = Math.cos(ang), sa = Math.sin(ang), rot = ([x, y]) => [(x - mx) * ca - (y - my) * sa, (x - mx) * sa + (y - my) * ca];
  const R0 = ring.map(rot), minx = Math.min(...R0.map((p) => p[0])), miny = Math.min(...R0.map((p) => p[1])), N = (p) => { const q = rot(p); return [q[0] - minx, q[1] - miny]; };
  const R = ring.map(N), len = Math.max(...R.map((p) => p[0])), wid = Math.max(...R.map((p) => p[1]));
  const plants = F.plants.map((p, i) => { const [x, y] = N(p); return { x, y, sp: F.species[p[2]], i }; });

  root.innerHTML = `<div class="head"><h1>AI-assisted planting design</h1><p class="sub">${bed.name}, Main Mall design</p></div><div class="fig"></div>
    <p class="statement" data-show="3-">Advance planting design. Keep the designer in control.</p>`;
  const svg = el('svg', { viewBox: '0 44 1440 646', preserveAspectRatio: 'xMidYMid meet', role: 'img', 'aria-label': `Bed ${bed.name}: the AI-assisted proposition, the designer's judgement above it, and the technical development that follows` }, root.querySelector('.fig'));
  const P = axo({ phi: 13, elev: 27, S: 21.6, ox: 96, oy: 292 }), ZL = 7.2, m = 1.5;
  const sheet = (z) => dPath([[-m, -m], [len + m, -m], [len + m, wid + m], [-m, wid + m]].map(([x, y]) => P(x, y, z)));

  // ---------------------------------------------------------------- ground: the proposition
  const g0 = el('g', { class: 'cn-ground' }, svg);
  el('path', { class: 'lp-sheet', d: sheet(0) }, g0); el('path', { class: 'cn-bed', d: dPath(R.map(([x, y]) => P(x, y, 0))) }, g0);
  const order = plants.slice().sort((a, b) => P.depth(a.x, a.y) - P.depth(b.x, b.y)); let s = '';
  for (const p of order) { const [X, Y] = P(p.x, p.y, 0), hM = FORBS[p.sp.id];
    if (hM) s += glyph({ f: 'Perennial', c: p.sp.colour, h: hM }, X, Y, 9 + hM * 6, hM * 22.5, p.i);
    else { const h = 11 + hash(p.i) * 5, w = 4 + hash(p.i + 9) * 1.8; s += `<path d="M${r1(X)} ${r1(Y)}q${r1(-w * .5)} ${r1(-h * .6)} ${r1(-w)} ${r1(-h * .9)}M${r1(X)} ${r1(Y)}q0 ${r1(-h * .7)} ${r1(w * .15)} ${r1(-h)}M${r1(X)} ${r1(Y)}q${r1(w * .5)} ${r1(-h * .6)} ${r1(w * 1.05)} ${r1(-h * .82)}" stroke="${p.sp.colour === '#bdc49b' ? '#9aa87a' : '#72875a'}"/>`; } }
  el('g', { class: 'cn-plants' }, g0, s);

  // ---------------------------------------------------------------- lifted: the designer's judgement
  const g1 = el('g', { class: 'cn-judge', 'data-show': '1-' }, svg);
  for (const [x, y] of [[-m, -m], [len + m, -m], [len + m, wid + m], [-m, wid + m]]) { const a = P(x, y, 0), b = P(x, y, ZL); el('path', { class: 'lp-drop', d: `M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}` }, g1); }
  el('path', { class: 'cn-warmsheet', d: sheet(ZL) }, g1); el('path', { class: 'cn-warmbed', d: dPath(R.map(([x, y]) => P(x, y, ZL))) }, g1);
  // a mark: the thing on the lifted sheet, a dotted tie down to what it is about, and its name set along the far edge
  const mark = (i, verb, sub, at, body, echo = '') => { const g = el('g', { class: 'cn-mark', style: `--i:${i}` }, g1), a = P(at[0], at[1], ZL), b = P(at[0], at[1], 0), t = P(at[0], -m, ZL), ty = Math.min(t[1], a[1] - 30) - 12;
    g.innerHTML = `${echo}<path class="cn-tie" d="M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}"/><path class="cn-lead" d="M${r1(a[0])} ${r1(a[1] - 12)}V${r1(ty + 8)}"/>${body}<text class="cn-verb" x="${r1(a[0])}" y="${r1(ty - 18)}" text-anchor="middle">${verb}</text><text class="cn-sub" x="${r1(a[0])}" y="${r1(ty - 1)}" text-anchor="middle">${sub}</text>`; };
  const ell = (cx, cy, ax, ay, z) => dPath(Array.from({ length: 40 }, (_, k) => P(cx + Math.cos(k / 40 * 2 * Math.PI) * ax, cy + Math.sin(k / 40 * 2 * Math.PI) * ay, z)));
  // Review: the group of Persicaria 'Firetail'
  const grp = plants.filter((p) => p.sp.id === OUT), gx = grp.reduce((a, p) => a + p.x, 0) / grp.length, gy = grp.reduce((a, p) => a + p.y, 0) / grp.length;
  const sdx = Math.sqrt(grp.reduce((a, p) => a + (p.x - gx) ** 2, 0) / grp.length), sdy = Math.sqrt(grp.reduce((a, p) => a + (p.y - gy) ** 2, 0) / grp.length), ax = Math.min(7, sdx * 2.1), ay = Math.min(wid / 2, sdy * 2.1);
  mark(0, 'Review', `${grp.length} ${grp[0].sp.common.replace('amplexicaulis ', '')}`, [gx, gy], `<path class="cn-ring" d="${ell(gx, gy, ax, ay, ZL)}"/>`, `<path class="cn-echo" d="${ell(gx, gy, ax, ay, 0)}"/>`);
  // Edit: one Yarrow moved
  const yar = plants.filter((p) => p.sp.id === YARROW).sort((a, b) => Math.abs(a.x - len * .88) - Math.abs(b.x - len * .88))[0], to = [yar.x + 2.4, yar.y + .15], e0 = P(yar.x, yar.y, ZL), e1 = P(to[0], to[1], ZL);
  mark(1, 'Edit', 'one Yarrow moved', [(yar.x + to[0]) / 2, yar.y], `<circle class="cn-dot ghost" cx="${r1(e0[0])}" cy="${r1(e0[1])}" r="4.5"/><path class="cn-arrow" d="M${r1(e0[0] + 7)} ${r1(e0[1])}L${r1(e1[0] - 9)} ${r1(e1[1])}m-6 -4.5l6 4.5l-6 3.5"/><circle class="cn-dot" cx="${r1(e1[0])}" cy="${r1(e1[1])}" r="4.5"/>`);
  // Verify: what the record does not hold
  const west = plants.filter((p) => p.x > len * .1 && p.x < len * .17), vx = west.reduce((a, p) => a + p.x, 0) / west.length, vy = west.reduce((a, p) => a + p.y, 0) / west.length, v = P(vx, vy, ZL);
  mark(2, 'Verify', 'soil moisture not recorded', [vx, vy], `<circle class="cn-ask" cx="${r1(v[0])}" cy="${r1(v[1])}" r="9"/><text class="cn-q" x="${r1(v[0])}" y="${r1(v[1] + 4.5)}" text-anchor="middle">?</text>`);
  // Refine: a length of the far edge, drawn again
  const far = R.filter(([x, y]) => x > len * .6 && x < len * .78 && y < wid * .5).sort((a, b) => a[0] - b[0]), mid = far[Math.floor(far.length / 2)] || [len * .6, 1];
  if (far.length > 1) mark(3, 'Refine', 'this edge, drawn again', [mid[0], mid[1] + .7], `<path class="cn-edge" d="${dPath(far.map(([x, y]) => P(x, y + .7, ZL)), false)}"/>`);

  // ---------------------------------------------------------------- right: technical development
  const g2 = el('g', { class: 'cn-detail', 'data-show': '2-' }, svg), DX = 1066, DY = 138, DW = 336, ps = (DW - 36) / len, dp = (x, y) => [DX + 18 + x * ps, DY + 30 + y * ps], bedH = wid * ps;
  const a0 = P(len + m, wid * .5, 0); el('path', { class: 'lp-next', d: `M${r1(a0[0] + 16)} ${r1(a0[1])}L${DX - 20} ${r1(a0[1])}m-7 -5l7 5l-7 5` }, g2);
  el('rect', { class: 'lp-dframe', x: DX, y: DY, width: DW, height: 262 }, g2);
  el('path', { class: 'lp-dline', d: dPath(R.map(([x, y]) => dp(x, y))) }, g2);
  let c = ''; for (const p of plants) { const [x, y] = dp(p.x, p.y); c += FORBS[p.sp.id] ? `M${r1(x - 2.2)} ${r1(y)}h4.4M${r1(x)} ${r1(y - 2.2)}v4.4` : `M${r1(x - .5)} ${r1(y)}h1`; }
  el('path', { class: 'lp-dmark', d: c }, g2);
  const dimY = DY + 30 + bedH + 18; el('path', { class: 'lp-dline', d: `M${DX + 18} ${dimY}h${r1(len * ps)}m0 -5v10M${DX + 18} ${dimY - 5}v10` }, g2);
  el('text', { class: 'lp-dtext', x: DX + DW / 2, y: dimY + 16, 'text-anchor': 'middle' }, g2, `${len.toFixed(1)} m`);
  const sched = F.species.slice().sort((a, b) => b.count - a.count), sy0 = dimY + 48;
  sched.forEach((sp, i) => { const y = sy0 + i * 19; el('text', { class: 'lp-dtext', x: DX + 52, y, 'text-anchor': 'end' }, g2, sp.count); el('text', { class: 'lp-dtext cn-latin', x: DX + 64, y }, g2, sp.latin); el('path', { class: 'lp-dline', d: `M${DX + 18} ${y + 6}h${DW - 36}` }, g2); });
  const ty = sy0 + sched.length * 19; el('text', { class: 'lp-dtext cn-total', x: DX + 52, y: ty, 'text-anchor': 'end' }, g2, plants.length); el('text', { class: 'lp-dtext cn-total', x: DX + 64, y: ty }, g2, `plants · ${bed.areaM2.toFixed(1)} m²`);

  // ---------------------------------------------------------------- the three names, in order
  const capY = 552, caps = el('g', {}, svg), b0 = P(-m, wid + m, 0);
  caps.innerHTML = `<g><text class="cn-cap" x="${r1(b0[0])}" y="${capY}">AI-assisted proposition</text><text class="cn-capsub" x="${r1(b0[0])}" y="${capY + 22}">${plants.length} plants, ${F.species.length} species, where the Tool placed them</text></g>
    <g data-show="1-"><path class="lp-next" d="M446 ${capY - 6}h60m-7 -5l7 5l-7 5"/><text class="cn-cap warm" x="528" y="${capY}">Human judgement</text><text class="cn-capsub" x="528" y="${capY + 22}">Review · Edit · Verify · Refine</text></g>
    <g data-show="2-"><path class="lp-next" d="M${DX - 100} ${capY - 6}h60m-7 -5l7 5l-7 5"/><text class="cn-cap" x="${DX}" y="${capY}">Technical development</text><text class="cn-capsub" x="${DX}" y="${capY + 22}">Detailed planting plan, by the designer</text></g>`;
  return { setStep() {} };
}
