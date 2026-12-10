// Narrative R1 · 03A Tool reuse. A research matrix: three existing tools, six questions, one outcome.
// Rows 1-4 are text from the documented products. Row 5 is MY diagram of the method I took from each (not a vendor screen).
// Row 6 is the Tool itself: cuts from its own screens on the Main Mall project (img/use_*.png, tools/build_crops.py).
import { glyph, axo, dPath, r1, hash, TONE } from './draw.js';

const COLS = [
  { id: 'vw', name: 'Vectorworks Landmark', env: 'CAD / BIM', does: 'Conceptual planting, detailed plans and schedules',
    ins: 'Area geometry + plant styles + spacing / proportions', out: 'planted area and quantities', studied: 'Landscape Area · Plant Styles',
    got: 'Reusable area + plant mix', use: 'Beds + My Palette', useLine: 'Reuse a mix in different areas.', stages: ['02', '03', '04'] },
  { id: 'lk', name: 'Land Kit', env: 'Rhino / Grasshopper', does: 'Rule-based planting under environmental constraints',
    ins: 'Area + environmental layers + plant library + weights / packing', out: 'plant positions', studied: 'Niche constraints · Fill Area with Plants · Fill Area with Pattern',
    got: 'Layered constraints + parametric placement', use: 'Conditions × Beds → Zones', useLine: 'Explore Area / Pattern / Row placement.', stages: ['02', '04'] },
  { id: 'pp', name: 'Pollinator Pathmaker', env: 'Web browser', does: 'Gardens designed for pollinator diversity',
    ins: 'Site conditions + regional palette + pollinator relationships', out: 'garden artwork and planting instructions', studied: 'Regional Plant Palettes · Pollinator-oriented algorithm',
    got: 'Knowledge- and value-driven composition', use: 'Intention + seasonal views', useLine: 'Explore different priorities and compare results.', stages: ['03', '05'] },
];
const STAGES = [['', 'Start'], ['01', 'Site Setup'], ['02', 'Spatial Planning'], ['03', 'Planting Strategy'], ['04', 'Planting Layout'], ['05', 'Design Review']];

const top = (f, c, x, y, w, seed) => glyph({ f, c }, x, y, w, 0, seed, true);
const leafShape = (x, y, w, h, flip = 1) => `M${x} ${y}C${x + w * .3} ${y - h * flip} ${x + w * .8} ${y - h * .9 * flip} ${x + w} ${y - h * .2 * flip}C${x + w * .7} ${y + h * .5 * flip} ${x + w * .3} ${y + h * .55 * flip} ${x} ${y}Z`;

// one mix (a small swatch with its share bar) used in two areas of different shape
function diagramMix() {
  const members = [['Grass', TONE.Grass2, 6], ['Perennial', TONE.Pink, 2], ['Perennial', TONE.Gold, 2]], seqOf = (i) => members[[0, 0, 1, 0, 0, 2, 0, 1, 0, 0, 2, 0][i % 12]];
  let s = `<rect x="14" y="34" width="92" height="74" rx="4" class="d-card"/>`;
  for (let i = 0; i < 6; i++) { const m = seqOf(i * 2 + 1); s += top(m[0], m[1], 32 + (i % 3) * 28, 54 + Math.floor(i / 3) * 26, 22, i); }
  s += `<rect x="22" y="97" width="46" height="4" fill="${TONE.Grass2}"/><rect x="68" y="97" width="15" height="4" fill="${TONE.Pink}"/><rect x="83" y="97" width="15" height="4" fill="${TONE.Gold}"/>`;
  s += `<path class="d-flow" d="M112 62C140 50 150 40 172 38M112 80C140 92 150 108 172 112"/>`;
  const fill = (id, d, pts) => `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" class="d-area"/><g clip-path="url(#${id})">${pts.map(([x, y], i) => { const m = seqOf(i); return top(m[0], m[1], x, y, 19, i); }).join('')}</g><path d="${d}" class="d-outline"/>`;
  const A = leafShape(176, 46, 168, 34), B = `M190 94h120q26 8 22 34h-150q-12 -16 8 -34Z`;
  const grid = (x0, y0, nx, ny, dx, dy) => { const a = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) a.push([x0 + i * dx + (j % 2) * dx / 2, y0 + j * dy]); return a; };
  s += fill('tvA', A, grid(186, 22, 9, 3, 19, 15)) + fill('tvB', B, grid(184, 100, 9, 3, 19, 14));
  return `<svg viewBox="0 0 360 140" role="img" aria-label="Diagram: one plant mix used in two areas">${s}</svg>`;
}
// condition layers over one area, and positions that follow them
function diagramLayers() {
  const P = axo({ phi: 26, elev: 24, S: 15, ox: 92, oy: 100 }), W = 12, D = 5.4; let s = '';
  const sheet = (z, cls) => `<path class="${cls}" d="${dPath([[0, 0], [W, 0], [W, D], [0, D]].map(([x, y]) => P(x, y, z)))}"/>`;
  const cell = (x0, x1, y0, y1, z, fill) => `<path d="${dPath([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => P(x, y, z)))}" fill="${fill}"/>`;
  s += sheet(0, 'd-sheet');
  s += cell(0, 5, 0, D, 0, '#e3ead9') + cell(5, W, 0, 2.6, 0, '#dde4ea') + cell(5, W, 2.6, D, 0, '#f0e6cf') + sheet(0, 'd-outline');
  for (let j = 0; j < 4; j++) for (let i = 0; i < 11; i++) { const x = 0.7 + i * 1.03 + (j % 2) * .5, y = 0.7 + j * 1.3; if (x > W - .4) continue; const zone = x < 5 ? 0 : y < 2.6 ? 1 : 2, [X, Y] = P(x, y, 0);
    s += glyph({ f: zone === 0 ? 'Fern' : zone === 1 ? 'Grass' : 'Perennial', c: zone === 0 ? TONE.Fern : zone === 1 ? TONE.Grass2 : TONE.Gold }, X, Y, 13, zone === 1 ? 15 : 12, i + j); }
  s += cell(0, 5, 0, D, 3.3, '#e3ead9') + cell(5, W, 0, D, 3.3, '#f4f1e4') + sheet(3.3, 'd-layer');
  s += cell(0, W, 0, 2.6, 5.5, '#dde4ea') + cell(0, W, 2.6, D, 5.5, '#f1f3f5') + sheet(5.5, 'd-layer');
  for (const [x, y] of [[0, 0], [W, 0], [W, D], [0, D]]) { const a = P(x, y, 0), b = P(x, y, 5.5); s += `<path class="d-drop" d="M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}"/>`; }
  const lab = (t, z) => { const [X, Y] = P(W, D * .5, z); return `<text class="d-text" x="${r1(X + 10)}" y="${r1(Y + 4)}">${t}</text>`; };
  s += lab('light', 5.5) + lab('soil', 3.3) + lab('positions', 0);
  return `<svg viewBox="0 0 360 140" role="img" aria-label="Diagram: condition layers over one area decide where each plant stands">${s}</svg>`;
}
// an objective reads recorded plant-visitor links and weights the choice of plants
function diagramLinks() {
  const plants = [[52, TONE.Violet], [100, TONE.Gold], [148, TONE.Pink], [196, TONE.Cream], [244, TONE.Blue]], vis = [76, 124, 172, 220];
  const links = [[0, 0], [0, 1], [1, 0], [1, 1], [1, 2], [1, 3], [2, 2], [3, 1], [3, 2], [3, 3], [4, 3]], deg = plants.map((_, i) => links.filter((l) => l[0] === i).length);
  let s = links.map(([a, b]) => `<path class="d-link${deg[a] >= 3 ? ' on' : ''}" d="M${plants[a][0]} 38L${vis[b]} 96"/>`).join('');
  s += plants.map(([x, c], i) => `${deg[i] >= 3 ? `<circle cx="${x}" cy="26" r="17" class="d-pick"/>` : ''}${top('Perennial', c, x, 26, 24, i)}`).join('');
  s += vis.map((x) => `<circle cx="${x}" cy="100" r="4.2" class="d-node"/>`).join('');
  s += `<text class="d-text" x="270" y="30">plants</text><text class="d-text" x="270" y="104">recorded visitors</text><text class="d-text" x="52" y="130">objective: many kinds of visitor → the linked plants lead</text>`;
  return `<svg viewBox="0 0 360 140" role="img" aria-label="Diagram: recorded plant-visitor links weight which plants are chosen">${s}</svg>`;
}
const DIAGRAMS = { vw: diagramMix, lk: diagramLayers, pp: diagramLinks };
const USE = {
  vw: `<figure class="use two"><img src="img/use_palette_card.png" alt="The Tool: a mix saved in My Palette" loading="lazy"><img src="img/use_plan_b06.png" alt="The Tool: the same mix placed in a bed of the Main Mall project" loading="lazy"></figure>`,
  lk: `<figure class="use"><img src="img/use_zones_b.png" alt="The Tool: conditions cut by the beds give zones" loading="lazy"></figure>`,
  pp: `<figure class="use stack"><img src="img/use_axo.png" alt="The Tool: the planted bed in the 3D view" loading="lazy"><img src="img/use_season.png" alt="The Tool: the month slider of the planting layout" loading="lazy"></figure>`,
};

export function mountTools(root) {
  const row = (key, label, cell, cls = '', show = '') => `<div class="tm-row ${cls}"${show ? ` data-show="${show}"` : ''}><div class="tm-h">${label}</div>${COLS.map((c) => `<div class="tm-c" data-col="${c.id}">${cell(c)}</div>`).join('')}</div>`;
  root.innerHTML = `
    <div class="head"><h1>Tool reuse</h1></div>
    <div class="tm" role="table" aria-label="Three existing tools: what they do, what I extracted, how I use it">
      <div class="tm-row tm-head"><div class="tm-h"></div>${COLS.map((c) => `<button type="button" class="tm-c tm-name" data-col="${c.id}" aria-pressed="false">${c.name}</button>`).join('')}</div>
      ${row('env', 'Working environment', (c) => c.env)}
      ${row('does', 'What it does', (c) => c.does)}
      ${row('io', 'Inputs → outputs', (c) => `${c.ins} <b>→ ${c.out}</b>`)}
      ${row('studied', 'Studied feature', (c) => c.studied)}
      ${row('got', 'What I extracted<small>my diagram of the method</small>', (c) => `${DIAGRAMS[c.id]()}<strong>${c.got}</strong>`, 'tm-fig', '1-')}
      ${row('use', 'How I use it<small>the Tool, Main Mall project</small>', (c) => `${USE[c.id]}<strong>${c.use}</strong><span>${c.useLine}</span>`, 'tm-fig tm-use', '2-')}
    </div>
    <div class="tm-out" data-show="2-">
      <strong>Independent Web Tool</strong>
      <ol class="tm-stages" aria-label="The stages of the Tool">${STAGES.map(([n, t]) => `<li data-stage="${n}">${n ? `<i>${n}</i>` : ''}${t}</li>`).join('')}</ol>
    </div>`;
  // optional focus: a column name lights its column and the stages of the Tool it feeds; a second press clears it
  const names = [...root.querySelectorAll('.tm-name')];
  const focus = (id) => { root.dataset.focus = id || ''; names.forEach((b) => b.setAttribute('aria-pressed', b.dataset.col === id ? 'true' : 'false'));
    const st = id ? COLS.find((c) => c.id === id).stages : []; root.querySelectorAll('.tm-stages li').forEach((li) => li.classList.toggle('on', st.includes(li.dataset.stage))); };
  names.forEach((b) => b.addEventListener('click', () => focus(root.dataset.focus === b.dataset.col ? null : b.dataset.col)));
  return { setStep() {}, leave() { focus(null); } };
}
