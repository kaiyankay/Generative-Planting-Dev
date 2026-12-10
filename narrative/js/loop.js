// Narrative R1 · pages 01 Workflow and 02 Position share ONE drawing.
//
// A small garden as an exploded axonometric: the spatial concept floats over the planting it asks for. One model holds the
// garden (two numbers a designer would change: how deep the screen bed is, how far the low edge runs along the path) and
// everything on the page is drawn from it: the bubbles, the beds, which plants stand, the section, the areas.
//   01  the two layers answer each other three times, then a technical sheet follows downstream (a different drawing)
//   02  the same garden, one handle: change the depth of the screen and the planting proposition changes in kind
// The garden is a schematic one (not Main Mall): its plants are the Tool's six forms, its numbers are its own geometry.
import { el, axo, Eased, ticker, glyph, dPath, area, smooth, hash, local, r1, TONE } from './draw.js';
import { sequence, reduced } from './deck.js';

const W = 18, D = 11, M = 0.6, GAP = 0.5, HW = 0.8, PG = 0.45;           // site, margin, gap between beds, half path, path shoulder
const cx = (y) => 9.3 + 1.1 * Math.sin((y - 5.5) / 5.5 * 1.2);
const west = (y) => cx(y) - HW - PG, east = (y) => cx(y) + HW + PG;
const edgeW = (y) => 1.1 + 1.9 * smooth(7.2, 10.4, y);
const W_STOPS = [2.0, 3.4, 4.6], E_SHORT = 6.6, E_LONG = 1.4;
const propOf = (w) => (w < 2.6 ? 0 : w < 4.0 ? 1 : 2);
const PROPS = [
  { name: 'Grass row', line: 'One row. It stays below eye level.' },
  { name: 'Hedge and grass skirt', line: 'Two layers. The hedge closes the view.' },
  { name: 'Layered edge', line: 'Four layers. The canopy shades the meadow.' },
];
const samp = (a, b, n, f) => Array.from({ length: n + 1 }, (_, i) => f(a + (b - a) * i / n));
const screenPoly = (w) => [[M, M], ...samp(M, M + w, 8, (y) => [west(y), y]), [M, M + w]];
const meadowTop = (w) => M + w + GAP;
const meadowPoly = (w) => [[M, meadowTop(w)], ...samp(meadowTop(w), D - M, 12, (y) => [west(y), y]), [M, D - M]];
const edgePoly = (e) => [...samp(e, D - M, 12, (y) => [east(y), y]), ...samp(D - M, e, 12, (y) => [east(y) + edgeW(y), y])];
const ellipse = (cxx, cyy, rx, ry, n = 44) => Array.from({ length: n }, (_, i) => [cxx + Math.cos(i / n * 2 * Math.PI) * rx, cyy + Math.sin(i / n * 2 * Math.PI) * ry]);

export function mountLoop(host) {
  const VB = [1440, 760], S = 37, X0 = 232, TOP = 30;
  const P0 = axo({ S }); const sheetH = P0.depth(W, D) * Math.sin(27 * Math.PI / 180) * S, LIFT = (sheetH + 130) / (P0.cz * S);
  const P = axo({ S, ox: X0 + D * Math.sin(22 * Math.PI / 180) * S, oy: TOP + LIFT * P0.cz * S });
  const proj = (poly, z = 0) => poly.map(([x, y]) => P(x, y, z));
  const svg = el('svg', { viewBox: `0 0 ${VB[0]} ${VB[1]}`, role: 'img', 'aria-label': 'A garden drawn as two layers: the spatial concept above, the planting design below' }, host);

  // ------------------------------------------------------------------ the two sheets
  const gPlant = el('g', { class: 'lp-planting' }, svg), gMid = el('g', { class: 'lp-mid' }, svg), gConcept = el('g', { class: 'lp-concept' }, svg);
  const corners = [[0, 0], [W, 0], [W, D], [0, D]];
  const pathPoly = [...samp(0, D, 16, (y) => [cx(y) - HW, y]), ...samp(D, 0, 16, (y) => [cx(y) + HW, y])];
  for (const [g, z, cls] of [[gPlant, 0, 'ground'], [gConcept, LIFT, 'sheet']]) {
    el('path', { class: `lp-${cls}`, d: dPath(proj(corners, z)) }, g); el('path', { class: 'lp-path', d: dPath(proj(pathPoly, z)) }, g);
  }
  corners.forEach(([x, y]) => { const a = P(x, y, 0), b = P(x, y, LIFT); el('path', { class: 'lp-drop', d: `M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}` }, gMid); });
  const beds = { screen: el('path', { class: 'lp-bed' }, gPlant), meadow: el('path', { class: 'lp-bed' }, gPlant), edge: el('path', { class: 'lp-bed' }, gPlant) };
  const shade = el('path', { class: 'lp-shade' }, gPlant);
  const review = el('ellipse', { class: 'lp-review', rx: 10, ry: 6 }, gPlant);
  const bub = {}; for (const k of ['screen', 'meadow', 'open', 'edge']) bub[k] = el('path', { class: 'lp-bubble' }, gConcept);
  const lab = {}; for (const [k, t] of [['screen', 'Screen'], ['meadow', 'Meadow'], ['open', 'Open'], ['edge', 'Edge']]) lab[k] = el('text', { class: 'lp-word', 'text-anchor': 'middle' }, gConcept, t);
  const meadowArea = el('text', { class: 'lp-num', 'text-anchor': 'middle' }, gConcept);
  const tie = [el('path', { class: 'lp-tie' }, gMid), el('path', { class: 'lp-tie' }, gMid)];

  // ------------------------------------------------------------------ every plant that can ever stand, drawn once
  const plants = []; const px = (m) => m * S, ph = (m) => m * S * P.cz;
  const add = (o) => plants.push(o);
  const row = (y, from, step, form, c, wM, hM, extra) => { for (let x = from, i = 0; x < west(y) - 0.3; x += step, i++) add({ x: x + (hash(x * 7 + y) - .5) * .12, y, f: form, c: Array.isArray(c) ? c[i % c.length] : c, w: wM, h: hM * (0.92 + hash(x + y * 3) * .16), ...extra }); };
  row(M + 0.85, 1.0, 0.82, 'Grass', TONE.Grass, 0.95, 1.38, { bed: 'screen', prop: 0 });
  row(M + 0.95, 1.5, 1.55, 'Shrub', TONE.Shrub, 1.75, 2.25, { bed: 'screen', prop: 1 }); row(M + 2.45, 1.0, 0.8, 'Grass', [TONE.Grass2, TONE.Grass], 0.9, 0.95, { bed: 'screen', prop: 1 });
  row(M + 1.15, 2.0, 3.3, 'Tree', TONE.Tree, 3.3, 4.6, { bed: 'screen', prop: 2 }); row(M + 1.9, 3.65, 3.3, 'Shrub', TONE.Shrub, 1.6, 1.7, { bed: 'screen', prop: 2 });
  row(M + 3.1, 1.0, 0.78, 'Perennial', [TONE.Violet, TONE.Pink, TONE.Violet, TONE.Cream], 0.7, 0.85, { bed: 'screen', prop: 2 }); row(M + 4.0, 0.95, 0.62, 'Groundcover', TONE.Groundcover, 0.62, 0.28, { bed: 'screen', prop: 2 });
  const SHADE = 1.7;                                                       // how far the canopy of the layered edge shades the meadow (drawn, schematic)
  for (let j = 0, y = meadowTop(W_STOPS[0]) + 0.35; y < D - M - 0.2; y += 0.84, j++) for (let x = 1.05 + (j % 2) * 0.48; x < west(y) - 0.3; x += 0.96) {
    const n = Math.sin(x * 0.9 + y * 0.55) + Math.sin(y * 1.3 - x * 0.4) * 0.6, jx = x + (hash(x * 3 + j) - .5) * .3, jy = y + (hash(x + j * 5) - .5) * .26;
    const o = n > 0.75 ? { f: 'Perennial', c: TONE.Gold, w: 0.72, h: 0.9 } : n > 0.1 ? { f: 'Grass', c: TONE.Grass2, w: 0.85, h: 0.8 } : n > -0.6 ? { f: 'Perennial', c: TONE.Pink, w: 0.7, h: 0.75 } : { f: 'Perennial', c: TONE.Violet, w: 0.7, h: 1.0 };
    add({ x: jx, y: jy, bed: 'meadow', alt: false, ...o });
    if (jy < meadowTop(W_STOPS[2]) + SHADE + 0.2) add({ x: jx, y: jy, bed: 'meadow', alt: true, f: 'Fern', c: TONE.Fern, w: 0.95, h: 0.62 });
  }
  for (let y = E_LONG + 0.25, j = 0; y < D - M - 0.15; y += 0.56, j++) for (let t = 0.3 + (j % 2) * 0.2; t < edgeW(y) - 0.15; t += 0.56) {
    const tall = hash(j * 13 + t * 5) > 0.78; add({ x: east(y) + t, y, bed: 'edge', f: tall ? 'Grass' : 'Groundcover', c: tall ? TONE.Grass2 : TONE.Groundcover, w: tall ? 0.6 : 0.6, h: tall ? 0.5 : 0.26 });
  }
  plants.sort((a, b) => P.depth(a.x, a.y) - P.depth(b.x, b.y));
  const gPlants = el('g', { class: 'lp-plants' }, gPlant);
  plants.forEach((p, i) => { const [X, Y] = P(p.x, p.y, 0); p.el = el('g', { class: 'pl', style: `transform-origin:${r1(X)}px ${r1(Y)}px;transition-delay:${Math.round(hash(i) * 260 + P.depth(p.x, p.y) * 14)}ms` }, gPlants, glyph({ f: p.f, c: p.c }, X, Y, px(p.w), ph(p.h), i)); p.on = false; });

  // ------------------------------------------------------------------ the loop between the two layers
  const gLoop = el('g', { class: 'lp-loop' }, svg), LX = 136, LT = 222, LB = 548, LR = 24;
  el('rect', { class: 'lp-band', x: LX - 94, y: LT - 62, width: 202, height: LB - LT + 164, rx: 14 }, gLoop);
  el('text', { class: 'lp-layer', x: LX, y: LT - 28, 'text-anchor': 'middle' }, gLoop, 'Spatial concept');
  el('text', { class: 'lp-layer', x: LX, y: LB + 44, 'text-anchor': 'middle' }, gLoop, 'Planting design');
  const ring = el('path', { class: 'lp-ring', d: `M${LX} ${LT}h0a${LR} ${LR} 0 0 1 ${LR} ${LR}V${LB - LR}a${LR} ${LR} 0 0 1 -${LR * 2} 0V${LT + LR}a${LR} ${LR} 0 0 1 ${LR} -${LR}Z` }, gLoop);
  el('path', { class: 'lp-head', d: `M${LX + LR - 5} ${(LT + LB) / 2 - 6}l5 7l5 -7` }, gLoop); el('path', { class: 'lp-head', d: `M${LX - LR - 5} ${(LT + LB) / 2 + 6}l5 -7l5 7` }, gLoop);
  const words = { explore: el('text', { class: 'lp-verb', x: LX + LR + 12, y: (LT + LB) / 2 - 46 }, gLoop, 'Explore'), review: el('text', { class: 'lp-verb', x: LX + LR + 12, y: (LT + LB) / 2 + 58 }, gLoop, 'Review'), refine: el('text', { class: 'lp-verb', x: LX - LR - 12, y: (LT + LB) / 2 + 4, 'text-anchor': 'end' }, gLoop, 'Refine') };
  const rounds = [0, 1, 2].map((i) => el('circle', { class: 'lp-round', cx: LX, cy: (LT + LB) / 2 - 16 + i * 16, r: 3.6 }, gLoop));
  const marker = el('circle', { class: 'lp-marker', r: 5 }, gLoop), ringLen = ring.getTotalLength();
  el('text', { class: 'lp-claim', x: LX, y: LB + 84, 'text-anchor': 'middle' }, gLoop, 'Planting Intelligence');

  // ------------------------------------------------------------------ 01 · downstream: a technical sheet (another kind of drawing)
  const gDetail = el('g', { class: 'lp-detail' }, svg), DS = 18, DX = 1080, DY = 412, dp = (x, y) => [DX + x * DS, DY + y * DS];
  const a0 = P(W, 0, 0); el('path', { class: 'lp-next', d: `M${r1(a0[0] + 14)} ${r1(a0[1])}L${DX - 22} ${r1(a0[1])}m-7 -5l7 5l-7 5` }, gDetail);
  el('path', { class: 'lp-dframe', d: dPath([dp(0, 0), dp(W, 0), dp(W, D), dp(0, D)]) }, gDetail); el('path', { class: 'lp-dline', d: dPath(pathPoly.map(([x, y]) => dp(x, y))) }, gDetail);
  const dBeds = el('g', {}, gDetail), dMarks = el('g', {}, gDetail);
  el('path', { class: 'lp-dline', d: `M${DX} ${DY + D * DS + 16}h${W * DS}m0 -5v10M${DX} ${DY + D * DS + 11}v10` }, gDetail);
  el('text', { class: 'lp-dtext', x: DX + W * DS / 2, y: DY + D * DS + 32, 'text-anchor': 'middle' }, gDetail, `${W.toFixed(1)} m`);
  const dSched = el('g', {}, gDetail);
  el('text', { class: 'lp-layer', x: DX + W * DS / 2, y: DY + D * DS + 132, 'text-anchor': 'middle' }, gDetail, 'Detailed design');
  function drawDetail(w, e) {
    dBeds.innerHTML = ''; dMarks.innerHTML = ''; dSched.innerHTML = '';
    for (const poly of [screenPoly(w), meadowPoly(w), edgePoly(e)]) el('path', { class: 'lp-dline', d: dPath(poly.map(([x, y]) => dp(x, y))) }, dBeds);
    const n = { screen: 0, meadow: 0, edge: 0 }, tagAt = {}; plants.forEach((p) => { if (!stands(p, w, e, true)) return; n[p.bed]++; const [x, y] = dp(p.x, p.y), s = p.f === 'Tree' ? 5 : 2.4; if (!tagAt[p.bed] || p.x > tagAt[p.bed].x) tagAt[p.bed] = p;
      el('path', { class: 'lp-dmark', d: `M${r1(x - s)} ${r1(y)}h${s * 2}M${r1(x)} ${r1(y - s)}v${s * 2}` }, dMarks); if (p.f === 'Tree' || p.f === 'Shrub') el('circle', { class: 'lp-dmark', cx: r1(x), cy: r1(y), r: r1(p.w * DS / 2) }, dMarks); });
    [['screen', 'A'], ['meadow', 'B'], ['edge', 'C']].forEach(([k, code], i) => { const p = tagAt[k]; if (!p) return; const [x, y] = dp(p.x, p.y), tx = x + 26, ty = y - 16;
      el('path', { class: 'lp-dline', d: `M${r1(x)} ${r1(y)}L${r1(tx - 4)} ${r1(ty + 3)}h30` }, dMarks); el('text', { class: 'lp-dtext', x: r1(tx - 2), y: r1(ty) }, dMarks, `${n[k]} ${code}`);
      const sy = DY + D * DS + 56 + i * 16; el('text', { class: 'lp-dtext', x: DX, y: sy }, dSched, code); el('path', { class: 'lp-dline', d: `M${DX + 18} ${sy - 4}h${170 - i * 26}M${DX + W * DS - 46} ${sy - 4}h20` }, dSched); el('text', { class: 'lp-dtext', x: DX + W * DS, y: sy, 'text-anchor': 'end' }, dSched, String(n[k])); });
  }

  // ------------------------------------------------------------------ 02 · the section through the screen, and its handle
  const gSec = el('g', { class: 'lp-section' }, svg), SS = 54, SX = 1066, SG = 470, sy = (m) => SG - m * SS, sx = (m) => SX + (m - M) * SS;
  const secBody = el('g', {}, gSec);
  const secName = el('text', { class: 'lp-pname', x: SX - 6, y: SG + 78 }, gSec), secLine = el('text', { class: 'lp-pline', x: SX - 6, y: SG + 102 }, gSec);
  const chips = PROPS.map((p, i) => { const g = el('g', { class: 'lp-chip', tabindex: 0, role: 'button', 'aria-label': `${p.name}: screen bed ${W_STOPS[i]} m deep`, transform: `translate(${SX - 6 + i * 124} ${SG + 128})` }, gSec);
    el('rect', { width: 116, height: 30, rx: 15 }, g); el('text', { x: 58, y: 20, 'text-anchor': 'middle' }, g, `${W_STOPS[i].toFixed(1)} m`); const pick = () => { state.w.set(W_STOPS[i]); api.onHand?.(); loop.kick(); };
    g.addEventListener('click', pick); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }); return g; });
  function drawSection(w) {
    const prop = propOf(w); let s = '';
    s += `<path class="lp-eye" d="M${SX - 22} ${sy(1.6)}H${SX + 352}"/><text class="lp-dtext" x="${SX + 352}" y="${sy(1.6) - 6}" text-anchor="end">eye level 1.6 m</text>`;
    s += `<path class="lp-sedge" d="M${sx(M)} ${SG}V${sy(2.0)}"/>`;
    s += `<path class="lp-soil" d="M${sx(M)} ${SG}H${r1(sx(M + w))}v7H${sx(M)}Z"/><path class="lp-sground" d="M${SX - 22} ${SG}H${SX + 352}"/>`;
    const one = (f, c, yM, wM, hM, seed) => glyph({ f, c }, sx(M + yM), SG, wM * SS, hM * SS, seed);
    if (prop === 0) s += one('Grass', TONE.Grass, 0.85, 0.95, 1.38, 3);
    if (prop === 1) s += one('Shrub', TONE.Shrub, 0.95, 1.75, 2.25, 2) + one('Grass', TONE.Grass2, 2.45, 0.9, 0.95, 5);
    if (prop === 2) { s += one('Tree', TONE.Tree, 1.15, 3.3, 4.6, 1) + one('Shrub', TONE.Shrub, 1.9, 1.6, 1.7, 4) + one('Perennial', TONE.Violet, 3.1, 0.7, 0.85, 6) + one('Groundcover', TONE.Groundcover, 4.0, 0.62, 0.28, 7);
      s += `<path class="lp-sshade" d="M${r1(sx(M + w + GAP))} ${SG + 4}h${r1(SHADE * SS)}"/><text class="lp-dtext" x="${r1(sx(M + w + GAP))}" y="${SG + 20}">shade</text>`; }
    const mt = M + w + GAP - M; for (let k = 0; k < 3; k++) { const yM = mt + 0.45 + k * 0.85; if (sx(M + yM) > SX + 340) break; const shaded = prop === 2 && k * 0.85 < SHADE - 0.4;
      s += shaded ? one('Fern', TONE.Fern, yM, 0.95, 0.62, 8 + k) : one(k % 2 ? 'Grass' : 'Perennial', k % 2 ? TONE.Grass2 : TONE.Gold, yM, 0.75, 0.85, 8 + k); }
    s += `<path class="lp-dim" d="M${sx(M)} ${SG + 26}H${r1(sx(M + w))}M${sx(M)} ${SG + 20}v12M${r1(sx(M + w))} ${SG + 20}v12"/><text class="lp-dimtext" x="${r1(sx(M + w / 2))}" y="${SG + 46}" text-anchor="middle">${w.toFixed(1)} m</text>`;
    secBody.innerHTML = s; secName.textContent = PROPS[prop].name; secLine.textContent = PROPS[prop].line;
    chips.forEach((c, i) => c.setAttribute('aria-pressed', i === prop ? 'true' : 'false'));
  }
  const handle = el('g', { class: 'lp-handle', tabindex: 0, role: 'slider', 'aria-label': 'Depth of the screen bed', 'aria-valuemin': 1.6, 'aria-valuemax': 4.8 }, svg);
  el('circle', { r: 20, class: 'hit' }, handle); el('circle', { r: 10.5 }, handle); el('path', { d: 'M-3.6 -2.2L0 -5.6L3.6 -2.2M-3.6 2.2L0 5.6L3.6 2.2' }, handle);
  const clampW = (v) => Math.max(1.6, Math.min(4.8, v));
  let drag = null;
  handle.addEventListener('pointerdown', (e) => { e.preventDefault(); handle.setPointerCapture(e.pointerId); drag = { p: local(svg, e), w: state.w.t }; handle.classList.add('drag'); api.onHand?.(); });
  handle.addEventListener('pointermove', (e) => { if (!drag) return; const p = local(svg, e), [ax, ay] = P.axisY, d = ((p[0] - drag.p[0]) * ax + (p[1] - drag.p[1]) * ay) / (ax * ax + ay * ay); state.w.set(clampW(drag.w + d)); loop.kick(); });
  const drop = () => { if (!drag) return; drag = null; handle.classList.remove('drag'); };
  handle.addEventListener('pointerup', drop); handle.addEventListener('pointercancel', drop);
  handle.addEventListener('keydown', (e) => { const d = { ArrowDown: .2, ArrowRight: .2, ArrowUp: -.2, ArrowLeft: -.2 }[e.key]; if (!d) return; e.preventDefault(); state.w.set(clampW(state.w.t + d)); api.onHand?.(); loop.kick(); });

  // ------------------------------------------------------------------ the model, and one loop that draws from it
  const state = { w: new Eased(W_STOPS[0], 0.3), e: new Eased(E_SHORT, 0.34), m: new Eased(0, 0.42), planted: false };
  function stands(p, w, e, planted) {
    if (!planted) return false; const prop = propOf(w);
    if (p.bed === 'screen') return p.prop === prop;
    if (p.bed === 'meadow') { if (p.y < meadowTop(w) + 0.28) return false; const shaded = prop === 2 && p.y < meadowTop(w) + SHADE; return p.alt === shaded; }
    return p.y >= e;
  }
  let lastKey = '';
  function draw() {
    const w = state.w.v, e = state.e.v, prop = propOf(w);
    beds.screen.setAttribute('d', dPath(proj(screenPoly(w)))); beds.meadow.setAttribute('d', dPath(proj(meadowPoly(w)))); beds.edge.setAttribute('d', dPath(proj(edgePoly(e))));
    const sT = meadowTop(w); shade.setAttribute('d', dPath(proj([[M, sT], [west(sT), sT], [west(sT + SHADE), sT + SHADE], [M, sT + SHADE]])));
    const sc = [(M + west(M + w / 2)) / 2, M + w / 2], mc = [(M + west((sT + D - M) / 2)) / 2, (sT + D - M) / 2], ec = [east((e + D - M) / 2) + 1.0, (e + D - M) / 2], oc = [14.4, 3.7 - smooth(E_SHORT, E_LONG, e) * 0];
    const B = { screen: ellipse(sc[0], sc[1], (west(M + w / 2) - M) / 2 * 0.97, w / 2 + 0.05), meadow: ellipse(mc[0], mc[1], (west(mc[1]) - M) / 2 * 0.97, (D - M - sT) / 2 * 0.95),
      open: ellipse(oc[0] + smooth(E_SHORT, E_LONG, e) * 0.75, oc[1], 2.55 - smooth(E_SHORT, E_LONG, e) * 0.55, 2.5 - smooth(E_SHORT, E_LONG, e) * 0.3), edge: ellipse(ec[0], ec[1], 1.15 + smooth(E_LONG, E_SHORT, e) * 0.35, (D - M - e) / 2 * 0.99) };
    for (const k in B) bub[k].setAttribute('d', dPath(proj(B[k], LIFT)));
    for (const [k, c] of [['screen', sc], ['meadow', mc], ['open', [oc[0] + smooth(E_SHORT, E_LONG, e) * 0.75, oc[1]]], ['edge', ec]]) { const [X, Y] = P(c[0], c[1], LIFT); lab[k].setAttribute('x', r1(X)); lab[k].setAttribute('y', r1(Y + 5)); }
    const [mx, my] = P(mc[0], mc[1], LIFT); meadowArea.setAttribute('x', r1(mx)); meadowArea.setAttribute('y', r1(my + 25)); meadowArea.textContent = `${Math.round(area(meadowPoly(w)))} m²`;
    // the edge of the concept that is being moved, tied to the bed below it
    const tA = [[M, M + w], [west(M + w), M + w]]; tie.forEach((t, i) => { const a = P(tA[i][0], tA[i][1], LIFT), b = P(tA[i][0], tA[i][1], 0); t.setAttribute('d', `M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}`); });
    const [hx, hy] = P(sc[0], M + w + 0.05, LIFT); handle.setAttribute('transform', `translate(${r1(hx)} ${r1(hy)})`); handle.setAttribute('aria-valuenow', w.toFixed(1)); handle.setAttribute('aria-valuetext', `${w.toFixed(1)} metres: ${PROPS[prop].name}`);
    plants.forEach((p) => { const on = stands(p, w, e, state.planted); if (on !== p.on) { p.on = on; p.el.classList.toggle('on', on); } });
    const mm = ((state.m.v % 1) + 1) % 1, pt = ring.getPointAtLength(mm * ringLen); marker.setAttribute('cx', r1(pt.x)); marker.setAttribute('cy', r1(pt.y));
    const key = `${w.toFixed(2)}|${prop}`; if (key !== lastKey) { lastKey = key; drawSection(w); }
    svg.dataset.prop = prop; svg.dataset.planted = state.planted ? 1 : 0;
  }
  const loop = ticker(host, (dt) => { const a = state.w.step(dt), b = state.e.step(dt), c = state.m.step(dt); draw(); return a || b || c; });
  const seq = sequence();
  const verb = (k) => { for (const n in words) words[n].classList.toggle('on', n === k); };
  const round = (n) => rounds.forEach((r, i) => r.classList.toggle('on', i < n));
  const warm = (k) => { for (const n in bub) bub[n].classList.toggle('warm', n === k); tie.forEach((t) => t.classList.toggle('on', k === 'screen')); };
  function reviewAt(x, y, rx, ry, on) { const [X, Y] = P(x, y, 0); review.setAttribute('cx', r1(X)); review.setAttribute('cy', r1(Y - ry * 0.4)); review.setAttribute('rx', rx); review.setAttribute('ry', ry); review.classList.toggle('on', on); }
  const set = (o, instant) => { if ('w' in o) state.w.set(o.w, instant); if ('e' in o) state.e.set(o.e, instant); if ('m' in o) state.m.set(o.m, instant); if ('planted' in o) state.planted = o.planted; loop.kick(); if (instant) draw(); };

  const api = {
    svg, onHand: null,
    // 01 · Landscape workflow: concept, planting, two revisions, then the downstream sheet
    workflow(i, { instant = false } = {}) {
      svg.dataset.mode = 'workflow'; svg.dataset.step = i; seq.stop(); reviewAt(0, 0, 1, 1, false);
      const base = [{ w: W_STOPS[0], e: E_SHORT, m: 0, planted: false }, { w: W_STOPS[0], e: E_SHORT, m: 0.5, planted: true }, { w: W_STOPS[1], e: E_SHORT, m: 1.5, planted: true }, { w: W_STOPS[1], e: E_LONG, m: 2.5, planted: true }, { w: W_STOPS[1], e: E_LONG, m: 2.5, planted: true }][i];
      if (instant) { set(base, true); warm(null); verb(i === 0 ? null : i === 4 ? null : 'review'); round(Math.min(i, 3)); if (i === 4) drawDetail(base.w, base.e); return; }
      if (i === 0) { set(base, true); warm(null); verb(null); round(0); }
      if (i === 1) seq.run([[0, () => { verb('explore'); set({ m: 0.5 }); }], [420, () => set({ planted: true })], [1500, () => { verb('review'); round(1); }]]);
      if (i === 2) seq.run([[0, () => { set({ planted: true, e: E_SHORT }); verb('review'); reviewAt(4.2, M + 0.85, 150, 26, true); }], [900, () => { verb('refine'); set({ m: 1 }); }], [1500, () => { warm('screen'); set({ w: W_STOPS[1] }); reviewAt(0, 0, 1, 1, false); }], [2300, () => { verb('explore'); set({ m: 1.5 }); }], [3300, () => { warm(null); verb('review'); round(2); }]]);
      if (i === 3) seq.run([[0, () => { set({ planted: true, w: W_STOPS[1] }); verb('review'); reviewAt(cx(4) + 1.9, 4.2, 44, 70, true); }], [900, () => { verb('refine'); set({ m: 2 }); }], [1500, () => { warm('edge'); set({ e: E_LONG }); reviewAt(0, 0, 1, 1, false); }], [2300, () => { verb('explore'); set({ m: 2.5 }); }], [3300, () => { warm(null); verb('review'); round(3); }]]);
      if (i === 4) { set(base); warm(null); verb(null); round(3); drawDetail(base.w, base.e); }
    },
    // 02 · Research position: the same garden, one handle
    position(i, { instant = false } = {}) {
      svg.dataset.mode = 'position'; svg.dataset.step = i; seq.stop(); warm(null); verb(null); round(3); reviewAt(0, 0, 1, 1, false);
      const w = [W_STOPS[1], W_STOPS[0], W_STOPS[2], W_STOPS[2]][i]; set({ w, e: E_LONG, planted: true, m: 2.5 }, instant);
      if (!instant && (i === 1 || i === 2)) seq.run([[0, () => warm('screen')], [1400, () => warm(null)]]);
    },
    stop() { seq.stop(); },
  };
  draw(); drawDetail(W_STOPS[1], E_LONG);
  return api;
}
