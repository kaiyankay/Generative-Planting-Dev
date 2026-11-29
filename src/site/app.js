// Main Mall site model: application shell. One state object, three views of one model.
import { SiteModel, SOIL_FIELDS, SITE_API_VERSION } from './model.js';
import { SiteScene, VIEW_PRESETS } from './scene.js';
import { renderSection, wind } from './sectionview.js';
import { RAMPS, cssRgb, ENV_LAYERS, BASE_LAYERS, SUN_DAYS, SUN_VARIANTS, PROX_TARGETS } from './style.js';

const $ = (s, r = document) => r.querySelector(s);
const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v); } for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k)); return e; };
const fmt = (v, d = 1) => (v === null || v === undefined || Number.isNaN(v) ? '—' : Number(v).toFixed(d));
const Q = new URLSearchParams(location.search);
const BASE_DEFAULT = { buildings: true, hardscape: true, softscape: true, existingTrees: true, fixedElements: true, candidatePlantable: true, contours: true, sections: false, labels: true };
const INSET = () => (innerWidth < 760 ? { l: 14, r: 14, t: 96, b: 70 } : { l: 40, r: 40, t: 74, b: 78 });

const app = $('#app');
const S = {                       // the whole view state; data never lives here
  view: 'axo', base: { ...BASE_DEFAULT }, env: {}, solo: null, day: 'summer-solstice', variant: 'seasonal', target: 'path',
  trees: 'veil', sel: [], inspect: null, cut: null, cutPreset: 'cross-4', ve: 1, layersOpen: false, planNorth: true,
};
let model, scene, sectionApi = null, cams = {};

// ---------------------------------------------------------------- start
async function main() {
  model = await SiteModel.load(Q.get('data') || 'data/main-mall/');
  if (Q.get('ui') === '0') app.dataset.ui = '0';
  scene = new SiteScene($('#c3d'), model, { noMotion: Q.get('motion') === '0', preserve: Q.has('preserve') });
  S.cut = model.sectionPresets().find((p) => p.id === S.cutPreset).cut;
  buildChrome(); readUrl();
  scene.onRender = afterRender;
  new ResizeObserver(() => { scene.resize(); if (!scene._userMoved && !Q.has('zoom')) scene.setCamera(homeCamera()); drawSection(); }).observe($('#stage'));
  bindPointer(); bindKeys();
  applyAll(true);
  window.GP = { apiVersion: SITE_API_VERSION, site: model, view: viewApi() };
  scene.renderNow(); app.dataset.ready = '1';
}

// plan azimuth that lays the mall horizontally, Agricultural Road on the left (as on the official site map)
const mallAz = () => (model.doc.georef.mallAxis.bearingGridDeg - 90 + 360) % 360;
function homeCamera(view = S.view) {
  if (view === 'axo') return scene.frame(scene.sitePoints(), VIEW_PRESETS.axo.az, VIEW_PRESETS.axo.el, INSET());
  const ground = scene.sitePoints().filter((q) => q[2] < scene.z0 + 6);
  if (view === 'section') return scene.frame(ground, mallAz(), 90, innerWidth < 760 ? { l: 10, r: 10, t: 92, b: 8 } : { l: 30, r: 30, t: 62, b: 14 });
  return scene.frame(ground, S.planNorth ? 0 : mallAz(), 90, INSET());
}

// ---------------------------------------------------------------- state -> everything
function applyAll(first) {
  app.dataset.view = S.view; app.dataset.layers = S.layersOpen ? '1' : '0';
  $('#sectionPane').hidden = S.view !== 'section';
  for (const b of $('#views').children) b.setAttribute('aria-selected', String(b.dataset.v === S.view));
  scene.setView(S.view === 'axo' ? 'axo' : 'plan');
  for (const k of Object.keys(scene.vis)) if (k in S.base) scene.vis[k] = S.base[k];
  scene.vis.baseFills = !S.solo; scene.applyVisibility();
  scene.setTreeMode(S.solo ? 'outline' : S.trees);
  scene.resize();
  if (first) { const c = camFromUrl(); scene.setCamera(c || homeCamera()); if (c) scene._userMoved = true; }
  applyOverlay(); applySelection(); scene.setCut(S.view === 'section' ? S.cut : null);
  renderLayers(); renderExtent(); renderInspector(); renderLegend(); drawSection(); writeUrl();
}
function setView(v) {
  if (v === S.view) return;
  cams[S.view] = scene.getCamera(); const moved = scene._userMoved;
  S.view = v; applyAll();
  scene.flyTo(cams[v] && cams[v].moved ? cams[v] : homeCamera(v)); if (cams[S.view]) cams[S.view].moved = false;
  cams[Object.keys(cams).find((k) => k !== v) || v].moved = moved;
}
function resetAll() { S.base = { ...BASE_DEFAULT }; S.env = {}; S.solo = null; S.trees = 'veil'; S.sel = []; S.inspect = null; S.day = 'summer-solstice'; S.variant = 'seasonal'; S.target = 'path'; S.ve = 1; cams = {}; applyAll(); scene.flyTo(homeCamera()); }
function fit() { const ext = S.sel.length ? model.getDesignExtent(S.sel) : null; const c = scene.getCamera(); scene.flyTo(ext ? scene.frame(scene.extentPoints(ext.geometry), c.az, c.el, { l: 120, r: 120, t: 130, b: 130 }) : homeCamera()); }

// ---------------------------------------------------------------- analysis overlay (display only: values come from the model)
function envDomain(id) {
  const def = ENV_LAYERS.find((l) => l.id === id);
  if (id === 'sunExposure') return [0, model.sunDays.get(S.day).windowHours];
  if (def.domain) return def.domain;
  const f = model.field(id, {}); return [f.min, f.max];
}
function envField(id) { return id === 'sunExposure' ? model.field(id, { day: S.day, variant: S.variant }) : id === 'proximity' ? model.field(id, { target: S.target }) : model.field(id, {}); }
function applyOverlay() {
  const specs = [];
  for (const def of ENV_LAYERS) {
    const on = S.env[def.id]; if (!on) continue;
    if (def.kind === 'field') specs.push({ type: 'field', lattice: envField(def.id), ramp: RAMPS[def.id], domain: envDomain(def.id), opacity: on.opacity });
    else {
      specs.push({ type: 'hatch', geometries: model.softscape.map((s) => s.geometry), opacity: on.opacity });
      const key = def.id; const ov = model.listOverrides().filter((o) => o.layer === key || o.layer.startsWith(key + '.'));
      if (ov.length) specs.push({ type: 'fill', geometries: ov.map((o) => o.geometry), color: 'rgba(212,87,59,0.22)', opacity: 1 });
    }
  }
  if (S.sel.length) specs.push({ type: 'fill', geometries: S.sel.map((id) => model.byId.get(id).geometry), color: 'rgba(212,87,59,0.11)', opacity: 1 });
  scene.setOverlay(specs);
}
function applySelection() { scene.setHighlight({ candidateIds: S.sel, objectId: S.inspect && S.inspect.id ? S.inspect.id : null }); scene.setMarker(S.inspect && S.inspect.point ? S.inspect.point : null); }

// ---------------------------------------------------------------- chrome
function buildChrome() {
  const v = $('#views'); for (const [id, label] of [['axo', 'Axo'], ['plan', 'Plan'], ['section', 'Section']]) v.append(h('button', { role: 'tab', 'data-v': id, onclick: () => setView(id) }, label));
  $('#btnLayers').addEventListener('click', () => { S.layersOpen = !S.layersOpen; $('#btnLayers').setAttribute('aria-expanded', String(S.layersOpen)); $('#layers').hidden = !S.layersOpen; app.dataset.layers = S.layersOpen ? '1' : '0'; writeUrl(); });
  $('#btnFit').addEventListener('click', fit); $('#btnReset').addEventListener('click', resetAll);
  $('#north').addEventListener('click', () => { if (S.view !== 'plan') return; S.planNorth = !S.planNorth; scene.flyTo(homeCamera()); writeUrl(); });
  const lab = $('#labels'); labels = [];
  const add = (cls, text, pos, layer) => { const e = h('div', { class: 'lab ' + cls }, text); lab.append(e); labels.push({ e, pos, layer }); };
  for (const b of model.buildings) { const t = scene.bldTop.get(b.id); if (t) add('', (b.shortName || b.name).replace(/ Building.*| - .*/, ''), [t.x, t.y, t.z + 1], 'buildings'); }
  for (const s of model.sections) { const c = model.candidates.filter((k) => k.sectionId === s.id).flatMap((k) => k.geometry.coordinates.flat(2)); let x = 0, y = 0; for (const q of c) { x += q[0]; y += q[1]; } x /= c.length; y /= c.length; add('sec', '0' + s.name.slice(-1), [x, y, scene.zAt(x, y) + 0.3], 'sections*'); }
  for (const f of model.fixed) if (f.kind === 'waterFeature') { const c = f.geometry.coordinates.flat(1); let x = 0, y = 0; for (const q of c) { x += q[0]; y += q[1]; } x /= c.length; y /= c.length; add('', f.name.replace(' Fountain', ' fountain'), [x, y, scene.zAt(x, y) + 0.3], 'fixedElements'); }
  add('scale', '0', scene.scaleBar.a, null); add('scale', '20 m', scene.scaleBar.b, null);
  const hd = $('#handles'); for (const k of [0, 1]) { const e = h('div', { class: 'handle', tabindex: 0, role: 'slider', 'aria-label': k ? 'Section end A′' : 'Section end A' }, k ? 'A′' : 'A'); hd.append(e); bindHandle(e, k); }
}
let labels = [];
function afterRender() {
  const c = scene.getCamera(), showNames = S.base.labels && app.dataset.ui !== '0' && innerWidth >= 760;
  for (const l of labels) {
    const vis = l.layer === null ? true : l.layer === 'sections*' ? showNames : showNames && S.base[l.layer];
    if (!vis) { l.e.style.display = 'none'; continue; }
    const p = scene.project(...l.pos); const ok = p[0] > -40 && p[1] > -20 && p[0] < scene.w + 40 && p[1] < scene.h + 20;
    l.e.style.display = ok ? '' : 'none'; if (ok) { l.e.style.left = p[0] + 'px'; l.e.style.top = p[1] + 'px'; }
  }
  $('#northNeedle').setAttribute('transform', `rotate(${-c.az})`); app.dataset.names = S.view === 'section' ? '0' : '1';
  const hs = $('#handles').children;
  if (S.view === 'section' && S.cut) for (const k of [0, 1]) { const x = S.cut[k * 2], y = S.cut[k * 2 + 1], p = scene.project(x, y, scene.zAt(x, y) + 0.3); hs[k].style.display = ''; hs[k].style.left = p[0] + 'px'; hs[k].style.top = p[1] + 'px'; } else for (const e of hs) e.style.display = 'none';
  clearTimeout(afterRender.t); afterRender.t = setTimeout(writeUrl, 250);
}

function renderLayers() {
  const el = $('#layers'); el.hidden = !S.layersOpen; $('#btnLayers').setAttribute('aria-expanded', String(S.layersOpen)); el.replaceChildren();
  const st = model.layerStatus();
  el.append(h('h2', {}, 'Base', h('button', { class: 'link', onclick: resetAll }, 'Existing site')));
  const g = h('div', { class: 'grid' });
  for (const L of BASE_LAYERS) g.append(h('label', { class: 'chk' }, h('input', { type: 'checkbox', 'data-base': L.id, checked: S.base[L.id], onchange: (e) => { S.base[L.id] = e.target.checked; applyAll(); } }), L.label));
  el.append(g);
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Tree crowns' });
  for (const [id, label] of [['veil', 'Veil'], ['solid', 'Solid'], ['outline', 'Outline']]) seg.append(h('button', { 'aria-pressed': String(S.trees === id), 'data-trees': id, onclick: () => { S.trees = id; applyAll(); } }, label));
  el.append(h('div', { style: 'margin:-6px 0 14px;color:var(--muted);font-size:11.5px' }, 'Crowns ', seg));
  el.append(h('h2', {}, 'Environment'));
  for (const L of ENV_LAYERS) {
    const on = S.env[L.id], status = st[L.id].status.split(' ')[0];
    const row = h('div', { class: 'row' }, h('label', { class: 'chk' }, h('input', { type: 'checkbox', 'data-env': L.id, checked: !!on, onchange: (e) => { if (e.target.checked) S.env[L.id] = { opacity: L.kind === 'field' ? 0.85 : 1 }; else { delete S.env[L.id]; if (S.solo === L.id) S.solo = null; } applyAll(); } }), L.label), h('span', { class: 'st ' + status }, status.replace('_', ' ')));
    const box = h('div', { class: 'env' }, row);
    if (on) {
      const more = h('div', { class: 'more' });
      if (L.id === 'sunExposure') { more.append(sel(SUN_DAYS, S.day, (v) => { S.day = v; applyAll(); }, 'day'), sel(SUN_VARIANTS, S.variant, (v) => { S.variant = v; applyAll(); }, 'variant')); }
      if (L.id === 'proximity') more.append(sel(PROX_TARGETS, S.target, (v) => { S.target = v; applyAll(); }, 'target'));
      more.append(h('input', { type: 'range', min: 0.15, max: 1, step: 0.05, value: on.opacity, 'aria-label': L.label + ' opacity', 'data-opacity': L.id, oninput: (e) => { on.opacity = +e.target.value; applyOverlay(); writeUrl(); } }));
      more.append(h('button', { class: 'link', 'data-solo': L.id, onclick: () => { if (S.solo === L.id) S.solo = null; else { S.solo = L.id; S.env = { [L.id]: on }; } applyAll(); } }, S.solo === L.id ? 'show with site' : 'show alone'));
      box.append(more);
    }
    el.append(box);
  }
}
function sel(options, value, on, name) { const s = h('select', { 'data-sel': name, onchange: (e) => on(e.target.value) }); for (const [v, label] of options) s.append(h('option', { value: v, selected: v === value }, label)); return s; }

function renderLegend() {
  const el = $('#legend'); el.replaceChildren();
  for (const L of ENV_LAYERS) {
    if (!S.env[L.id]) continue;
    const box = h('div', { class: 'lg', 'data-legend': L.id });
    if (L.kind === 'field') {
      const [a, b] = envDomain(L.id), stops = [0, 0.25, 0.5, 0.75, 1].map((t) => `${cssRgb(RAMPS[L.id](t))} ${t * 100}%`).join(',');
      const E = model.doc.environment, d = model.sunDays.get(S.day);
      const title = L.id === 'sunExposure' ? `Sun exposure · ${SUN_DAYS.find((q) => q[0] === S.day)[1]}` : L.id === 'proximity' ? `Distance to ${PROX_TARGETS.find((q) => q[0] === S.target)[1].toLowerCase()}` : L.label;
      const note = L.id === 'sunExposure' ? `Potential direct sun, clear sky. ${model.sun.variants[S.variant].split(':')[0]}. Window ${d.windowLocalStandardTime.join('–')} PST (${d.windowHours} h). 1 m lattice, 10 min steps. Grey = under a building.`
        : L.id === 'elevation' ? `${model.doc.terrain.verticalDatum}. Bare earth, ${model.doc.terrain.survey.label}. Under buildings interpolated.`
        : L.id === 'slope' ? `Horn gradient over a ${3 * (model.doc.environment.slope.stepM ?? model.tg.cellM)} m window. Scale capped at 12 %. Grey = under a building.`
        : `Exact horizontal distance, shown on a 2 m lattice. Scale capped at ${b} m. A distance is not a clearance rule.`;
      box.append(h('div', {}, h('b', {}, title), ' ', h('span', { class: 'st ' + (L.id === 'elevation' ? 'source' : 'calculated') }, L.id === 'elevation' ? 'source' : 'calculated')), h('div', { class: 'bar', style: `background:linear-gradient(90deg,${stops})` }),
        h('div', { class: 'ends' }, h('span', {}, `${fmt(a, L.id === 'elevation' ? 1 : 0)} ${L.unit}`), h('span', {}, `${fmt(b, L.id === 'elevation' ? 1 : 0)}${L.id === 'slope' || L.id === 'proximity' ? '+' : ''} ${L.unit}`)), h('small', {}, note));
      void E;
    } else {
      const n = model.listOverrides().filter((o) => o.layer === L.id || o.layer.startsWith(L.id + '.')).length;
      box.append(h('div', {}, h('b', {}, L.label), ' ', h('span', { class: 'st unknown' }, 'unknown')), h('div', { class: 'hatch' }),
        h('small', {}, `No measurement or observation for this site. Hatch = soft landscape with no value; nothing is interpolated. ${n ? n + ' user-defined area(s) shown in red tint.' : 'Coverage 0 %.'}`));
    }
    el.append(box);
  }
}

// ---------------------------------------------------------------- extent
function renderExtent() {
  const el = $('#extent'); el.replaceChildren(h('span', { class: 'cap' }, 'Extent'));
  const set = new Set(S.sel);
  for (const s of model.sections) {
    const ids = model.resolveCandidateIds([s.id]), n = ids.filter((i) => set.has(i)).length;
    el.append(h('button', { 'data-extent': s.id, 'aria-pressed': n === ids.length ? 'true' : n ? 'mixed' : 'false', title: `${s.name}: ${ids.length} lawn piece(s). Shift-click to add.`, onclick: (e) => toggleExtent(ids, e.shiftKey) }, 'S' + s.name.slice(-1)));
  }
  const all = model.resolveCandidateIds('all');
  el.append(h('button', { 'data-extent': 'all', 'aria-pressed': String(S.sel.length === all.length), onclick: () => { S.sel = S.sel.length === all.length ? [] : all; S.inspect = null; applyAll(); } }, 'All'));
  const ext = S.sel.length ? model.getDesignExtent(S.sel) : null;
  el.append(h('span', { class: 'sum', 'data-extent-sum': '' }, ext ? `${ext.ids.length} piece${ext.ids.length > 1 ? 's' : ''} · ${fmt(ext.areaM2, 0)} m²` : 'click a lawn'));
  if (ext) el.append(h('button', { class: 'link', onclick: () => { S.sel = []; applyAll(); } }, 'clear'));
}
function toggleExtent(ids, add) {
  const cur = new Set(S.sel), allIn = ids.every((i) => cur.has(i));
  if (!add) S.sel = allIn && cur.size === ids.length ? [] : ids;
  else { for (const i of ids) if (allIn) cur.delete(i); else cur.add(i); S.sel = model.candidates.map((c) => c.id).filter((i) => cur.has(i)); }
  S.inspect = null; applyAll();
}

// ---------------------------------------------------------------- inspector (only when something is selected)
const HEIGHT_CHECK = { agrees: 'agrees with the field record', recordAboveLidar: 'nothing inside the crown reaches the field record', lidarAboveRecord: 'higher than the field record: growth, or a taller neighbour overhanging', noVegetationReturn: 'no vegetation return here at the survey date', noRecord: 'no field height on record' };
const chip = (ev) => h('span', { class: 'st ' + (ev?.status || 'unknown') }, (ev?.status || 'unknown').replace('_', ' '));
function row(label, value, ev, note) { return h('tr', {}, h('td', {}, label), h('td', {}, h('div', { class: 'v' }, h('span', { class: value === '—' ? 'null' : '' }, value), ev ? chip(ev) : null), note ? h('small', {}, note) : null)); }
function renderInspector() {
  const el = $('#inspector'), I = S.inspect;
  if (!I && !S.sel.length) { el.hidden = true; el.replaceChildren(); return; }
  el.hidden = false; el.replaceChildren();
  const close = h('button', { class: 'x', 'aria-label': 'Close', onclick: () => { S.inspect = null; if (!I) S.sel = []; applyAll(); } }, '×');
  const t = h('table', { class: 'kv' });
  if (I && I.id && I.id.startsWith('tree.')) {
    const o = model.byId.get(I.id);
    el.append(h('header', {}, h('div', {}, h('h3', {}, o.taxon || 'Tree, taxon not recorded'), h('div', { class: 'sub' }, `${o.commonName || 'Existing tree'} · ${o.id}`)), close));
    t.append(row('Height', fmt(o.heightM.value) + ' m', o.heightM.evidence, o.heightM.evidence.replaces ? `field record ${fmt(o.heightM.evidence.replaces.value)} m not used: no LiDAR return inside the crown reaches it` : o.heightM.evidence.method), row('Crown radius', fmt(o.crownRadiusM.value) + ' m', o.crownRadiusM.evidence, o.crownRadiusM.evidence.method),
      row('Crown base', fmt(o.crownBaseM.value) + ' m', o.crownBaseM.evidence), row('Stem diameter', o.dbhCm == null ? '—' : fmt(o.dbhCm, 0) + ' cm', o.dbhCm == null ? { status: 'unknown' } : { status: 'measured' }),
      row('Leaf habit', o.leafHabit.value || '—', o.leafHabit.evidence, 'used by the seasonal sun variant'), row(`${model.doc.terrain.survey.short} top`, o.lidarHeightM == null ? '—' : fmt(o.lidarHeightM) + ' m', { status: o.lidarHeightM == null ? 'unknown' : 'calculated' }, HEIGHT_CHECK[o.heightCheck?.result] || 'check value only; may read a neighbour'),
      row('Position', `${fmt(o.geometry.coordinates[0])}, ${fmt(o.geometry.coordinates[1])}`, o.evidence, o.evidence.uncertainty), row('Root zone', '—', o.rootZone.evidence, 'no root survey; no protection radius assumed'), row('Status', o.alive === false ? 'recorded dead' : 'retain (existing)', { status: 'source' }));
  } else if (I && I.id && I.id.startsWith('bld.')) {
    const o = model.byId.get(I.id);
    el.append(h('header', {}, h('div', {}, h('h3', {}, o.name), h('div', { class: 'sub' }, `Building · ${o.id}`)), close));
    t.append(row('Model height', fmt(o.heightM.value) + ' m', o.heightM.evidence, `${o.parts.length} roof zone(s): ${o.parts.map((p) => fmt(p.heightM, 0)).join(', ')} m`), row('UBC record', o.ubcHeightM == null ? '—' : fmt(o.ubcHeightM) + ' m', { status: 'source' }, 'grade to highest point of roof'),
      row(model.doc.terrain.survey.short, o.lidarHeightM ? `median ${fmt(o.lidarHeightM.p50)} · p90 ${fmt(o.lidarHeightM.p90)} m` : '—', { status: 'calculated' }), row('Base elevation', fmt(o.baseZ, 2) + ' m', { status: 'calculated' }, 'median ground along the footprint'),
      row('Footprint', fmt(o.footprintAreaM2, 0) + ' m²', o.evidence), row('Role', 'shade and context', null, 'opaque in the sun analysis whether or not it is displayed'));
  } else if (I && I.point) {
    const q = I.q || (I.q = model.querySiteAt(I.point[0], I.point[1], { day: S.day, variant: S.variant })), ll = model.toLonLatApprox(q.x, q.y);
    const surf = q.surface === 'softscape' ? `${q.softscapeType === 'Lawn' ? 'Lawn' : 'Planting bed'} (${q.softscapeId})` : q.surface === 'hardscape' ? `${q.hardscapeType} paving (${q.hardscapeId})` : q.surface === 'building' ? model.byId.get(q.buildingId).name : q.surface || 'outside the model';
    el.append(h('header', {}, h('div', {}, h('h3', {}, surf), h('div', { class: 'sub' }, `x ${fmt(q.x)} · y ${fmt(q.y)} m · ${ll[1].toFixed(5)}°, ${ll[0].toFixed(5)}°`)), close));
    const sec = q.sectionId ? 'Section ' + q.sectionId.slice(-1) + (q.inOfficialPerimeter ? '' : ' (lawn edge just outside the official event outline)') : 'outside Sections 3–5';
    t.append(row('Candidate', q.candidatePlantable ? `yes · ${q.candidateId}` : 'no', { status: 'calculated' }, `${sec}. Candidate = existing lawn minus known obstacles; not a planting bed.`));
    t.append(row('Elevation', q.elevation.value == null ? '—' : fmt(q.elevation.value, 2) + ' m', q.elevation.evidence, model.doc.terrain.verticalDatum + ' · ' + model.doc.terrain.survey.label));
    t.append(row('Slope', q.slope.value == null ? '—' : `${fmt(q.slope.value)} % (${fmt(q.slope.degrees)}°)`, q.slope.evidence, q.aspect.value == null ? 'aspect: flat or not available' : `falls towards ${wind(q.aspect.value)} (${fmt(q.aspect.value, 0)}°)`));
    const se = q.sunExposure;
    t.append(row('Sun exposure', se.value == null ? '—' : `${fmt(se.value)} h of ${fmt(se.windowHours)} h`, se.evidence, se.value == null ? se.evidence.uncertainty : `${SUN_DAYS.find((d) => d[0] === se.day)[1]}, ${se.variant}. Range ${fmt(se.bounds.allCanopy)}–${fmt(se.bounds.buildingsOnly)} h (all crowns opaque – buildings only). Clear sky.`));
    t.append(row('Soil moisture', q.soilMoisture.value ?? '—', q.soilMoisture.evidence, q.soilMoisture.value == null ? 'no observation; not inferred from terrain' : q.soilMoisture.evidence.method));
    t.append(row('Soil pH', q.soilPH.value ?? '—', q.soilPH.evidence, q.soilPH.value == null ? 'no soil test' : q.soilPH.evidence.method));
    const sc = SOIL_FIELDS.map((f) => `${f.replace(/([A-Z])/g, ' $1').replace(' M', ' (m)').replace(' Pct', ' (%)').toLowerCase()} ${q.soilCharacteristics[f].value ?? '—'}`).join(' · ');
    t.append(row('Soil', SOIL_FIELDS.some((f) => q.soilCharacteristics[f].value != null) ? 'partly known' : '—', { status: SOIL_FIELDS.some((f) => q.soilCharacteristics[f].value != null) ? 'user_defined' : 'unknown' }, sc));
    const P = q.proximity, d = (k) => (P[k].value == null ? '—' : fmt(P[k].value) + ' m');
    t.append(row('Distances', `path ${d('path')} · building ${d('building')}`, P.path.evidence, `tree trunk ${d('treeTrunk')} · crown edge ${d('treeCrown')}${q.underCrownOf.length ? ' (under ' + q.underCrownOf.length + ' crown' + (q.underCrownOf.length > 1 ? 's' : '') + ')' : ''} · fixed element ${d('fixed')}${P.fixed.positionUncertaintyM ? ' (±' + P.fixed.positionUncertaintyM + ')' : ''}`));
  } else {
    const ext = model.getDesignExtent(S.sel), sm = model.summarize(S.sel, { day: S.day, variant: S.variant, stepM: ext.areaM2 > 900 ? 1 : 0.5 });
    el.append(h('header', {}, h('div', {}, h('h3', {}, `Design extent · ${fmt(ext.areaM2, 0)} m²`), h('div', { class: 'sub' }, `${ext.ids.join(', ')}`)), close));
    const r = (o, d = 1) => (o.mean == null ? '—' : `${fmt(o.mean, d)} (${fmt(o.min, d)}–${fmt(o.max, d)})`);
    t.append(row('Sections', ext.sectionIds.map((s) => s.slice(-1)).join(', '), { status: 'source' }, 'existing lawn pieces; paths and site stay as they are'), row('Elevation', r(sm.elevation, 2) + ' m', { status: 'source' }), row('Slope', r(sm.slope) + ' %', { status: 'calculated' }),
      row('Sun exposure', r(sm.sunExposure) + ' h', { status: 'calculated' }, `${SUN_DAYS.find((d) => d[0] === S.day)[1]}, ${S.variant}; window ${sm.sunExposure.windowHours} h`), row('Under crowns', fmt(sm.underCrownFraction * 100, 0) + ' % of area', { status: 'calculated' }),
      row('To a path', r(sm.proximity.path) + ' m', { status: 'calculated' }), row('To a building', r(sm.proximity.building) + ' m', { status: 'calculated' }),
      row('Soil moisture', sm.soil.soilMoisture.knownFraction ? fmt(sm.soil.soilMoisture.knownFraction * 100, 0) + ' % known' : '—', { status: sm.soil.soilMoisture.knownFraction ? 'user_defined' : 'unknown' }, `unknown for ${fmt(sm.soil.soilMoisture.unknownFraction * 100, 0)} % of the area`),
      row('Soil pH', sm.soil.soilPH.knownFraction ? fmt(sm.soil.soilPH.knownFraction * 100, 0) + ' % known' : '—', { status: sm.soil.soilPH.knownFraction ? 'user_defined' : 'unknown' }, `unknown for ${fmt(sm.soil.soilPH.unknownFraction * 100, 0)} % of the area`));
    t.append(h('tr', {}, h('td', { colspan: 2 }, h('small', {}, `Area-weighted over ${sm.samples} samples at ${sm.stepM} m. Mean (min–max).`))));
  }
  el.append(t);
}

// ---------------------------------------------------------------- section
function drawSection() {
  if (S.view !== 'section' || !S.cut) { sectionApi = null; return; }
  const bar = $('#sectionBar'); bar.replaceChildren(h('span', { class: 'cap' }, 'Cut'));
  for (const p of model.sectionPresets()) bar.append(h('button', { class: 'btn', 'data-cut': p.id, 'aria-pressed': String(S.cutPreset === p.id), onclick: () => { S.cutPreset = p.id; S.cut = p.cut; scene.setCut(S.cut); drawSection(); writeUrl(); } }, p.label));
  bar.append(h('button', { class: 'btn', 'data-ve': '', 'aria-pressed': String(S.ve !== 1), title: 'Vertical exaggeration for reading relief; display only', onclick: () => { S.ve = S.ve === 1 ? 5 : 1; drawSection(); writeUrl(); } }, S.ve === 1 ? 'Vertical 1 : 1' : 'Vertical 5×'));
  const ro = h('span', { class: 'ro', id: 'sectionRead' }, 'drag A or A′ in the plan'); bar.append(ro);
  const svg = $('#sectionSvg'); const r = svg.getBoundingClientRect();
  sectionApi = renderSection(svg, model, S.cut, { ve: S.ve, width: Math.max(320, r.width), height: Math.max(160, r.height), selectedIds: S.sel });
  svg.onpointermove = (e) => { const a = sectionApi && sectionApi.at(e.clientX); ro.textContent = a ? `${fmt(a.s)} m from A · ${fmt(a.z, 2)} m · ${a.label}${a.id ? ' · ' + a.id : ''}` : 'drag A or A′ in the plan'; scene.setMarker(a ? [a.x, a.y] : null); };
  svg.onpointerleave = () => { sectionApi && sectionApi.leave(); ro.textContent = 'drag A or A′ in the plan'; };
}
function bindHandle(e, k) {
  let drag = false;
  e.addEventListener('pointerdown', (ev) => { drag = true; e.setPointerCapture(ev.pointerId); ev.preventDefault(); });
  e.addEventListener('pointermove', (ev) => {
    if (!drag) return; const r = $('#c3d').getBoundingClientRect(), g = scene.groundAt(ev.clientX - r.left, ev.clientY - r.top); if (!g) return;
    const c = S.cut.slice(); c[k * 2] = g.x; c[k * 2 + 1] = g.y; if (Math.hypot(c[2] - c[0], c[3] - c[1]) < 4) return;
    S.cut = c; S.cutPreset = null; scene.setCut(c); cancelAnimationFrame(bindHandle.raf); bindHandle.raf = requestAnimationFrame(drawSection);
  });
  const end = () => { if (drag) { drag = false; writeUrl(); } }; e.addEventListener('pointerup', end); e.addEventListener('pointercancel', end);
  e.addEventListener('keydown', (ev) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key]; if (!d) return; ev.preventDefault(); const c = S.cut.slice(); c[k * 2] += d[0]; c[k * 2 + 1] += d[1]; S.cut = c; S.cutPreset = null; scene.setCut(c); drawSection(); writeUrl(); });
}

// ---------------------------------------------------------------- pointer: clicks pick world geometry; drags belong to the camera
function bindPointer() {
  const c = $('#c3d'); let down = null;
  c.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now(), b: e.button }; });
  c.addEventListener('pointerup', (e) => {
    if (!down || down.b !== 0) { down = null; return; } const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null; if (moved > 4) return;
    const r = c.getBoundingClientRect(); click(e.clientX - r.left, e.clientY - r.top, e.shiftKey);
  });
  c.addEventListener('pointermove', (e) => {
    if (e.buttons) return; cancelAnimationFrame(bindPointer.raf);
    bindPointer.raf = requestAnimationFrame(() => { const r = c.getBoundingClientRect(), g = scene.groundAt(e.clientX - r.left, e.clientY - r.top); const ro = $('#readout');
      if (!g || !model.inContext(g.x, g.y)) { ro.textContent = 'rest'; return; }
      const cand = model.aCand.at(g.x, g.y), hard = !cand && model.aHard.at(g.x, g.y), soft = !cand && !hard && model.aSoft.at(g.x, g.y);
      ro.textContent = `${fmt(g.x)}, ${fmt(g.y)} · ${fmt(g.z, 2)} m · ${cand ? cand.id : hard ? 'paved' : soft ? (soft.type === 'Lawn' ? 'lawn' : 'bed') : 'ground'}`; });
  });
  c.addEventListener('pointerleave', () => { $('#readout').textContent = 'rest'; });
  c.addEventListener('contextmenu', (e) => e.preventDefault());
}
function click(px, py, shift) {
  const hit = scene.pick(px, py); if (!hit) { S.inspect = null; applyAll(); return; }
  if (hit.kind === 'ground') {
    const cand = model.aCand.at(hit.x, hit.y);
    if (cand && (shift || !S.sel.includes(cand.id) || S.sel.length > 1)) { // click = this piece; shift-click = add or remove
      if (shift) { const cur = new Set(S.sel); cur.has(cand.id) ? cur.delete(cand.id) : cur.add(cand.id); S.sel = model.candidates.map((k) => k.id).filter((i) => cur.has(i)); } else S.sel = [cand.id];
    }
    S.inspect = { point: [hit.x, hit.y] };
  } else S.inspect = { id: hit.id };
  applyAll();
}
function bindKeys() {
  addEventListener('keydown', (e) => {
    if (e.target.matches('input, select, textarea, .handle') || e.metaKey || e.ctrlKey) return;
    if (e.key === 'Escape') { if (S.inspect) S.inspect = null; else if (S.layersOpen) S.layersOpen = false; else S.sel = []; applyAll(); }
    else if (e.key === '1') setView('axo'); else if (e.key === '2') setView('plan'); else if (e.key === '3') setView('section');
    else if (e.key === 'f' || e.key === 'F') fit(); else if (e.key === 'r' || e.key === 'R') resetAll(); else if (e.key === 'l' || e.key === 'L') $('#btnLayers').click();
  });
}

// ---------------------------------------------------------------- URL <-> state (every picture of the model has an address)
function camFromUrl() { if (!Q.has('zoom')) return null; return { az: +Q.get('az'), el: +Q.get('el'), zoom: +Q.get('zoom'), x: +Q.get('cx'), y: +Q.get('cy'), z: Q.has('cz') ? +Q.get('cz') : undefined }; }
function readUrl() {
  if (Q.get('view')) S.view = Q.get('view');
  if (Q.has('base')) { const on = new Set(Q.get('base').split(',').filter(Boolean)); for (const k of Object.keys(S.base)) S.base[k] = on.has(k); }
  if (Q.get('env')) for (const p of Q.get('env').split(',')) { const [id, o] = p.split(':'); if (ENV_LAYERS.some((l) => l.id === id)) S.env[id] = { opacity: o ? +o : 0.85 }; }
  for (const k of ['day', 'variant', 'target', 'trees', 'solo']) if (Q.get(k)) S[k] = Q.get(k);
  if (Q.get('north') === 'mall') S.planNorth = false;
  if (Q.get('sel')) S.sel = model.resolveCandidateIds(Q.get('sel').split(','));
  if (Q.get('at')) { const [x, y] = Q.get('at').split(',').map(Number); S.inspect = { point: [x, y] }; }
  if (Q.get('obj')) S.inspect = { id: Q.get('obj') };
  if (Q.get('cut')) { const c = Q.get('cut').split(','); if (c.length === 4) { S.cut = c.map(Number); S.cutPreset = null; } else { const p = model.sectionPresets().find((q) => q.id === c[0]); if (p) { S.cut = p.cut; S.cutPreset = p.id; } } }
  if (Q.get('ve')) S.ve = +Q.get('ve'); if (Q.get('layers') === '1') S.layersOpen = true;
}
function writeUrl() {
  if (!scene) return; const p = new URLSearchParams(), c = scene.getCamera();
  if (S.view !== 'axo') p.set('view', S.view);
  if (JSON.stringify(S.base) !== JSON.stringify(BASE_DEFAULT)) p.set('base', Object.keys(S.base).filter((k) => S.base[k]).join(','));
  const env = Object.entries(S.env).map(([k, v]) => `${k}:${v.opacity}`).join(','); if (env) p.set('env', env);
  if (S.env.sunExposure) { p.set('day', S.day); p.set('variant', S.variant); } if (S.env.proximity) p.set('target', S.target);
  if (S.trees !== 'veil') p.set('trees', S.trees); if (S.solo) p.set('solo', S.solo); if (S.sel.length) p.set('sel', S.sel.join(','));
  if (S.inspect?.point) p.set('at', S.inspect.point.map((v) => v.toFixed(2)).join(',')); if (S.inspect?.id) p.set('obj', S.inspect.id);
  if (S.view === 'section') { p.set('cut', S.cutPreset || S.cut.map((v) => v.toFixed(2)).join(',')); if (S.ve !== 1) p.set('ve', S.ve); }
  if (S.layersOpen) p.set('layers', '1'); if (!S.planNorth) p.set('north', 'mall');
  if (scene._userMoved) { p.set('az', c.az.toFixed(1)); p.set('el', c.el.toFixed(1)); p.set('zoom', c.zoom.toFixed(3)); p.set('cx', c.x.toFixed(1)); p.set('cy', c.y.toFixed(1)); p.set('cz', c.z.toFixed(1)); }
  for (const k of ['ui', 'motion', 'data', 'preserve']) if (Q.has(k)) p.set(k, Q.get(k));
  const s = p.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
}

// ---------------------------------------------------------------- programmatic view API (tests, screenshots, later phases)
function viewApi() {
  return {
    state: () => JSON.parse(JSON.stringify({ ...S, inspect: S.inspect ? { id: S.inspect.id || null, point: S.inspect.point || null } : null })),
    set(patch) { for (const [k, v] of Object.entries(patch)) { if (k === 'view') S.view = v; else if (k === 'base') Object.assign(S.base, v); else if (k === 'env') S.env = v; else if (k === 'sel') S.sel = model.resolveCandidateIds(v); else if (k === 'inspect') S.inspect = v; else if (k in S) S[k] = v; } applyAll(); scene.renderNow(); return this.state(); },
    setView, fit, reset: resetAll, camera: () => scene.getCamera(), setCamera: (c) => { scene.setCamera(c); scene._userMoved = true; scene.renderNow(); }, home: () => { scene.setCamera(homeCamera()); scene._userMoved = false; scene.renderNow(); },
    screenOf: (x, y, z) => scene.project(x, y, z ?? scene.zAt(x, y)).slice(0, 2), pickAt: (px, py) => scene.pick(px, py), groundAt: (px, py) => scene.groundAt(px, py),
    stats: () => scene.stats(), section: () => sectionApi && { lengthM: sectionApi.profile.lengthM, bearingDeg: sectionApi.profile.bearingDeg, runs: sectionApi.profile.runs, trees: sectionApi.profile.trees.length, pxPerM: sectionApi.pxPerM, ve: sectionApi.ve },
    scene: () => scene,
  };
}
main().catch((e) => { console.error(e); app.dataset.ready = 'error'; document.body.append(h('pre', { style: 'position:fixed;left:20px;bottom:20px;color:#b00;white-space:pre-wrap;max-width:80%' }, String(e.stack || e))); });
