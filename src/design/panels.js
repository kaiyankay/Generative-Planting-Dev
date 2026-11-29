// Phase 02.1 interface panels. One floating panel per step, rendered from what the user is doing right now
// (step + selection + mode + active bed + pending proposal): few controls at a time, the rest one click away.
// Also the workflow strip, the selection bar, the hint line, the decision bar, the class legend, the cell rows of the
// inspector and the design rows of the Layers panel. DOM only; no calculation.
import { STEPS, SHAPE_TOOLS } from './ui.js';
import { SOIL_INPUTS, EVIDENCE_KINDS } from './workspace.js';
import { AXES, classColor, SCHEMES, axisDef } from './cells.js';
import { FIELD_TYPES, TEMPORAL } from './fields.js';
import { readConditionsCsv, readConditionsGeoJson, readBedsGeoJson, CRS_OPTIONS } from './importers.js';
import { vertexCount, toMP } from './geomops.js';
import { SUN_DAYS, SUN_VARIANTS } from '../site/style.js';

const pct = (v) => (v >= 0.995 ? '100' : v > 0 && v < 0.005 ? '<1' : String(Math.round(v * 100)));
const m2 = (ui, v) => ui.fmt(v, v < 10 ? 2 : v < 100 ? 1 : 0);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
// append that skips what is not there (Element.append would write the word "null")
const put = (el, ...kids) => { for (const k of kids.flat()) if (k != null && k !== false) el.append(k); return el; };
const valText = (ui, layer, v) => (layer === 'soilPH' ? 'pH ' + v : layer.endsWith('effectiveDepthM') ? v + ' m deep' : layer.endsWith('organicMatterPct') ? v + ' % organic matter' : layer.startsWith('custom.') ? `${(ui.ws.fields.find((f) => 'custom.' + f.fieldId === layer) || { label: layer }).label}: ${v}${(ui.ws.fields.find((f) => 'custom.' + f.fieldId === layer) || {}).unit && typeof v === 'number' ? ' ' + ui.ws.fields.find((f) => 'custom.' + f.fieldId === layer).unit : ''}` : String(v));
const readFile = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsText(file); });
const lawnsOf = (ui, ids) => { const ls = ui.ws.lawns.filter((l) => l.ids.some((i) => ids.includes(i))); return ls.length > 2 ? `${ls.length} lawns` : ls.map((l) => l.name).join(' + '); };
// small line icons, so that a state or a tool is never told by colour alone
const ICONS = { draw: 'M3 13l1-3 7-7 2 2-7 7-3 1z', polygon: 'M3 6l5-3 5 4-2 6H5z', freehand: 'M2 10c2-6 5-6 6-2s4 3 6-2', brush: 'M10 2l4 4-6 6H5v-3zM3 14h4', whole: 'M3 4h10v8H3z', describe: 'M3 4h10M3 8h10M3 12h6', edit: 'M4 4h8v8H4zM4 4h0M12 4h0M12 12h0M4 12h0', add: 'M8 3v10M3 8h10', cut: 'M3 8h10', split: 'M3 13L13 3', erase: 'M3 11l6-7 4 3-6 7H4z', lock: 'M5 7V5a3 3 0 016 0v2M4 7h8v6H4z', focus: 'M3 6V3h3M10 3h3v3M13 10v3h-3M6 13H3v-3', site: 'M2 12l6-8 6 8z', overlay: 'M3 5h10v6H3zM8 5v6', undo: 'M6 4L3 7l3 3M3 7h6a4 4 0 010 8', redo: 'M10 4l3 3-3 3M13 7H7a4 4 0 000 8', ok: 'M3 8l3 3 7-7', warn: 'M8 2l6 11H2zM8 6v4M8 12h0' };
const icon = (name) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICONS[name] || ''); s.append(p); return s; };

// ---------------------------------------------------------------- workflow strip
export function renderFlow(ui) {
  const h = ui.h, S = ui.S, n = ui.ws.beds.length, recs = ui.ws.scenario.records.filter((r) => r.level === 'user').length, demo = ui.ws.activeScenarioId !== 'observed';
  ui.flow.replaceChildren(...STEPS.map(([id, label], i) => h('button', { 'data-step': id, 'aria-current': S.step === id ? 'step' : null, title: ['The site as it is: pick any lawn, several, or none', 'What is known about the ground, what you can add, and how it is classed', 'Draw planting beds anywhere on the lawns', 'Your beds read against the environmental classes'][i], onclick: () => ui.setStep(id) },
    h('i', {}, '0' + (i + 1)), label, id === 'beds' && n ? h('b', {}, String(n)) : null, id === 'conditions' && (recs || demo) ? h('b', { class: demo ? 'demo' : '' }, demo ? 'demo' : String(recs)) : null)));
}

// ---------------------------------------------------------------- selection bar (bottom): the focus, and the working-area limit when there is one
export function renderSelectionBar(ui) {
  const el = ui.app.querySelector('#extent'); if (!el || ui.legacyNav) return; const h = ui.h, S = ui.S, ws = ui.ws, all = ui.allIds(), sel = S.sel, lock = ws.workAreaIds(), step = S.step;
  const btn = (attr, label, on, o = {}) => h('button', { [attr]: o.v ?? '', class: o.cls || null, title: o.tip || null, 'aria-pressed': o.pressed ?? null, onclick: on }, o.icon ? icon(o.icon) : null, label);
  const out = [];
  if (lock) { const st = ws.scopeStats(lock); out.push(h('span', { class: 'lockchip', 'data-workarea': lock.join(','), title: 'A limit you set: new shapes are clipped to these lawns. Existing beds are not changed by it.' }, icon('lock'), h('b', {}, 'Working area'), ` ${ws.describeIds(lock)} · ${ui.fmt(st.areaM2, 0)} m²`), btn('data-lift-limit', 'Lift limit', () => ui.liftLimit(), { cls: 'link' })); if (sel.some((i) => !lock.includes(i))) out.push(btn('data-extend-limit', 'Add selection', () => ui.limitToSelection(), { cls: 'link', tip: 'Widen the working area by the selected lawns' })); out.push(h('span', { class: 'sep' })); }
  const st = ws.scopeStats(sel.length ? sel : null), whole = !sel.length || sel.length === all.length;
  out.push(h('span', { class: 'cap', title: 'The selection is what you are looking at. It never limits where you can draw.' }, sel.length ? 'Selection' : 'Plantable area'),
    h('span', { class: 'sum', 'data-extent-sum': '', 'data-selection': sel.join(',') }, sel.length ? `${ws.describeIds(sel)} · ${ui.fmt(st.areaM2, 0)} m²` : `${plural(ws.lawns.length, 'lawn')} · ${ui.fmt(st.areaM2, 0)} m²`));
  if (!sel.length) out.push(h('span', { class: 'tip', 'data-select-tip': '' }, step === 'site' ? 'click a lawn · Shift adds · or use the whole site' : 'click a lawn to focus on it'));
  if (sel.length) out.push(btn('data-focus', 'Focus', () => ui.focus(), { icon: 'focus', tip: 'Bring the selection into view (F, or double-click a lawn)' }));
  out.push(btn('data-extent', 'All', () => (whole && sel.length ? ui.clearSelection() : ui.selectAll()), { v: 'all', pressed: String(sel.length === all.length), tip: 'Select every lawn' }));
  if (sel.length) out.push(btn('data-clear-selection', 'Clear', () => ui.clearSelection(), { tip: 'Nothing selected: the whole site again (Esc)' }));
  if (step !== 'site') out.push(btn('data-back-site', 'Back to site', () => ui.backToSite(), { icon: 'site', tip: 'Show all lawns' }));
  if (step !== 'site' && sel.length && !whole && !(lock && sel.every((i) => lock.includes(i)) && lock.length === sel.length)) out.push(btn('data-limit', lock ? 'Limit to selection' : 'Limit work to selection', () => { if (lock) ws.setWorkArea(sel); else ui.limitToSelection(); if (lock) { ui.hint(`New shapes are now limited to ${ws.describeIds(sel)}.`); ui.applyAll(); } }, { cls: 'link', icon: 'lock', tip: 'Optional: clip new shapes to the selected lawns until you lift the limit' }));
  if (step === 'site') out.push(btn('data-continue', sel.length ? 'Continue' : 'Continue with the whole site', () => ui.setStep('conditions'), { cls: 'pri', tip: 'Go on to Conditions' }));
  el.replaceChildren(...out); el.dataset.locked = lock ? '1' : '0';
}

// ---------------------------------------------------------------- hint line: short, in place, goes away
export function renderHint(ui) {
  const el = ui.hintEl, m = ui.msg, h = ui.h; if (!m || ui.proposal || ui.S.view === 'section') { el.hidden = true; el.replaceChildren(); return; }
  el.hidden = false; el.className = m.kind; el.dataset.kind = m.kind;
  el.replaceChildren(icon(m.kind === 'warn' ? 'warn' : 'ok'), h('span', { 'data-msg': '' }, m.text), m.action ? h('button', { class: 'link', 'data-hint-action': m.action.label, onclick: () => { const a = m.action; ui.msg = null; a.run(); if (!ui.msg) renderHint(ui); } }, m.action.label) : null, h('button', { class: 'x', 'aria-label': 'Dismiss', 'data-hint-close': '', onclick: () => { ui.msg = null; renderHint(ui); } }, '×'));
}

// ---------------------------------------------------------------- the step panel
export function renderPanel(ui) {
  const el = ui.panel, step = ui.S.step, h = ui.h, keep = el.scrollTop, was = el.dataset.key;
  if (step === 'site' || ui.S.view === 'section') { el.hidden = true; el.replaceChildren(); return; }
  el.hidden = false; el.dataset.step = step; el.dataset.mode = step === 'beds' ? ui.mode : step === 'conditions' ? ui.cond.open : ''; el.classList.toggle('min', !!ui.panelHidden);
  const title = STEPS.find((s) => s[0] === step)[1], ws = ui.ws;
  const head = h('header', {}, h('h2', {}, title), h('span', { class: 'scope', title: 'What the figures here refer to: the selected lawns, or the whole site when nothing is selected.' }, step === 'beds' ? (ws.workArea ? 'limited · ' + ws.describeIds(ws.workAreaIds()) : 'whole site') : ui.focusLabel()),
    step !== 'overlay' ? h('button', { class: 'ib', 'data-undo': '', disabled: !ws.undoStack.length, title: 'Undo (⌘Z)', 'aria-label': 'Undo', onclick: () => ui.undo() }, icon('undo')) : null, step !== 'overlay' ? h('button', { class: 'ib', 'data-redo': '', disabled: !ws.redoStack.length, title: 'Redo (⇧⌘Z)', 'aria-label': 'Redo', onclick: () => ui.redo() }, icon('redo')) : null,
    h('button', { class: 'x', 'aria-label': ui.panelHidden ? 'Open panel' : 'Minimise panel', 'data-panel-toggle': '', onclick: () => { ui.panelHidden = !ui.panelHidden; ui.refresh(); requestAnimationFrame(() => ui.relayout()); } }, ui.panelHidden ? '+' : '–'));
  const body = h('div', { class: 'body' });
  if (!ui.panelHidden) { if (step === 'conditions') conditions(ui, body); else if (step === 'beds') beds(ui, body); else overlay(ui, body); }
  el.replaceChildren(head, body); el.dataset.key = step + '|' + el.dataset.mode; el.scrollTop = was === el.dataset.key ? keep : 0;
}
const seg = (ui, items, cur, on, attr) => ui.h('div', { class: 'seg', role: 'group' }, items.map(([id, label, tip]) => ui.h('button', { 'aria-pressed': String(cur === id), [attr]: id, title: tip || null, onclick: () => on(id) }, label)));
function sel(ui, options, value, on, name) { const s = ui.h('select', { 'data-sel': name, onchange: (e) => on(e.target.value) }); for (const [v, label] of options) s.append(ui.h('option', { value: v, selected: v === value }, label)); return s; }
// one collapsible section of a panel: a heading that says what is inside while it is closed
function fold(ui, id, open, title, summary, on, build) {
  const h = ui.h, s = h('section', { class: 'fold' + (open ? ' open' : ''), 'data-fold': id });
  s.append(h('button', { class: 'fh', 'aria-expanded': String(open), 'data-fold-toggle': id, onclick: on }, h('span', { class: 'ft' }, title), summary ? h('small', {}, summary) : null, h('i', { class: 'chev' }, open ? '–' : '+')));
  if (open) { const b = h('div', { class: 'fb' }); build(b); s.append(b); }
  return s;
}
// the reserved natural-language entry, in its true state
function describeBox(ui, kind, el) {
  const h = ui.h, st = ui.provider.describe(), ctx = ui.api.assistant.context(), tools = ui.api.assistant.tools(kind);
  const ex = kind === 'conditions' ? ['“This lawn floods in winter.”', '“The north half was compacted by the event stage last August.”', '“pH 6.2 from a lab test in March, sample depth 15 cm.”'] : ['“Two planting strips about 2 m wide along the long edges, open lawn in the middle.”', '“Widen Bed A by half a metre and keep it off the path.”', '“One bed under the trees at the east end, about 40 m².”'];
  put(el, h('div', { class: 'ai', 'data-ai': kind, 'data-ai-state': st.state },
    h('div', { class: 'aist' }, h('span', { class: 'st ' + (st.connected ? 'measured' : 'unknown'), 'data-ai-status': '' }, st.label), h('small', {}, st.detail || '')),
    h('label', { class: 'fld' }, h('span', {}, kind === 'conditions' ? 'Describe what you know about this ground' : 'Describe the bed you have in mind'), h('textarea', { rows: 3, 'data-ai-input': kind, placeholder: ex[0].replace(/[“”]/g, ''), oninput: (e) => { ui.say2[kind] = e.target.value; } }, ui.say2[kind])),
    h('div', { class: 'acts' }, h('button', { class: 'btn pri', disabled: !st.connected, 'data-ai-send': kind, title: st.connected ? null : 'Not available: no language model is connected (API pending). Nothing is sent and nothing is generated.' }, kind === 'conditions' ? 'Interpret' : 'Generate proposal'), h('small', {}, st.connected ? '' : 'disabled until the API is connected')),
    h('details', { class: 'more' }, h('summary', {}, 'What this will do once connected'), h('ul', { class: 'plain' }, ex.map((t) => h('li', {}, t))),
      h('p', { class: 'note' }, kind === 'conditions' ? 'A model would propose a field, a scope and its evidence. You would see the affected cells and the change of classes first, then Apply or Cancel.' : 'A model would call the same geometry tools as your hand. You would see the outline, its area and any conflict first, then Apply, Discard or Undo.'),
      h('p', { class: 'note', 'data-ai-context': '' }, `It would receive: step ${ctx.step}, focus ${ctx.focus.label}, working area ${ctx.workingArea.locked ? 'limited' : 'whole site'}, ${ctx.activeBed ? 'active bed ' + ctx.activeBed.name : 'no active bed'}, ${ctx.beds.length} bed summaries, soil coverage, class list, revisions; and ${tools.length} tools (${tools.filter((t) => t.writes).length} that propose a change). No cell list, no file, no key.`))));
}

// ================================================================ CONDITIONS
function conditions(ui, el) {
  const h = ui.h, ws = ui.ws, C = ui.cond, ids = ui.scopeIds(), sc = ws.scenario, cov = ws.coverage(ids), lg = ws.getClassLegend(ids), recs = sc.records.filter((r) => r.level === 'user');
  const open = (id) => () => { C.open = C.open === id ? null : id; if (C.open !== 'add' && ui.areaDraw) { ui.area = 'off'; ui.cancelDraft(); } ui.refresh(); };
  const soilKnown = SOIL_INPUTS.slice(0, 5).filter((s) => cov.layers[s.layer].knownFraction > 0).length;
  // 1. understand
  put(el, fold(ui, 'understand', C.open === 'understand', 'Understand', soilKnown ? `${soilKnown} of 5 soil conditions` : 'soil unknown', open('understand'), (b) => {
    put(b, h('p', { class: 'lead' }, h('b', {}, ui.scopeLabel()), ` · ${m2(ui, cov.areaM2)} m² · ${cov.cellCount} cells of 1 m`, sc.assumption ? h('span', { class: 'st user_defined', title: sc.description }, 'demo scenario') : null));
    put(b, h('h3', {}, 'From the site model'), h('ul', { class: 'have' }, [['Sun exposure', 'calculated', 'Potential direct sun per day, from buildings and tree crowns. Clear sky; not field-checked.'], ['Slope, elevation', 'source', 'From the 2022 terrain survey.'], ['Tree crowns, paths', 'source', 'Recorded crown radii and paving edges. A distance is not a setback or a root zone.']].map(([t, s, tip]) => h('li', { title: tip }, icon('ok'), t, h('span', { class: 'st ' + s }, s)))));
    const known = h('ul', { class: 'known', 'data-coverage': '' }), rowK = (id, label, L, assumed) => h('li', { 'data-layer': id }, h('span', {}, label), h('i', {}, h('u', { style: `width:${L.knownFraction * 100}%`, class: assumed ? 'assumed' : '' })), h('b', { class: L.knownFraction ? '' : 'null' }, L.knownFraction ? pct(L.knownFraction) + ' %' : 'unknown'));
    for (const s of SOIL_INPUTS.slice(0, 5)) { const L = cov.layers[s.layer], k = Object.keys(L.byEvidenceM2); put(known, rowK(s.layer, s.label, L, sc.assumption && k.every((x) => x !== 'measurement' && x !== 'observation'))); }
    for (const f of ws.fields) put(known, rowK('custom.' + f.fieldId, f.label, cov.custom[f.fieldId], false));
    put(b, h('h3', {}, 'Soil and what you add'), known, h('p', { class: 'note' }, soilKnown || ws.fields.length ? 'Share of this area with a stated value. The rest stays unknown; nothing is filled in.' : 'No soil test or observation exists for these lawns. Unknown stays unknown; you can still class the site by light and draw beds.'),
      h('div', { class: 'acts' }, h('button', { class: 'btn', 'data-goto-add': '', onclick: () => { C.open = 'add'; ui.refresh(); } }, 'Add what you know'), h('button', { class: 'btn', 'data-goto-classify': '', onclick: () => { C.open = 'classify'; ui.refresh(); } }, 'See the classes')));
  }));
  // 2. add what you know
  put(el, fold(ui, 'add', C.open === 'add', 'Add what you know', recs.length || sc.assumption ? [recs.length ? plural(recs.length, 'record') : null, sc.assumption ? 'demo on' : null].filter(Boolean).join(' · ') : 'optional', open('add'), (b) => {
    const entries = [['fill', 'Fill in', 'State a value for the site, the selection or an area you draw'], ['import', 'Import', 'Read areas and point samples from a CSV or GeoJSON file'], ['demo', 'Demo', 'Switch on assumed regional values, to try the workflow'], ['describe', 'Describe', 'In your own words (needs the Claude API: not connected yet)']];
    put(b, h('div', { class: 'entries', role: 'tablist' }, entries.map(([id, label, tip]) => h('button', { role: 'tab', 'aria-selected': String(C.entry === id), 'data-entry': id, title: tip, onclick: () => { C.entry = C.entry === id ? null : id; if (id !== 'fill' && ui.areaDraw) { ui.area = 'off'; ui.cancelDraft(); } ui.refresh(); } }, label, id === 'describe' ? h('i', { class: 'dot', title: 'not connected' }) : null))));
    if (!C.entry) put(b, h('p', { class: 'note' }, 'You can skip this. The classes then rest on what the site model knows, and say so.'));
    if (C.entry === 'fill') fillForm(ui, b);
    if (C.entry === 'field') fieldForm(ui, b);
    if (C.entry === 'import') importForm(ui, b);
    if (C.entry === 'demo') put(b, h('div', { class: 'cond' }, h('p', { class: 'note' + (sc.assumption ? ' warn' : '') }, 'The Vancouver demo scenario fills texture with the regional description of the upland soil group, and pH 6.5 and “moist” as trial values. None of it is a measurement of these lawns. The values are the same everywhere, so they add no difference between places.'),
      h('div', { class: 'acts' }, h('button', { class: 'btn' + (sc.assumption ? '' : ' pri'), 'data-scenario': sc.assumption ? 'observed' : 'vancouver-demo', onclick: () => ui.setScenario(sc.assumption ? 'observed' : 'vancouver-demo') }, sc.assumption ? 'Switch the demo off' : 'Switch the demo on'), h('small', {}, sc.assumption ? 'on: marked as demo everywhere' : 'off: observed data only'))));
    if (C.entry === 'describe') describeBox(ui, 'conditions', b);
    records(ui, b);
  }));
  // 3. classification
  put(el, fold(ui, 'classify', C.open === 'classify', 'Classification', `${SCHEMES[ws.scheme].label} · ${plural(lg.classCount, 'class').replace('classs', 'classes')}`, open('classify'), (b) => classification(ui, b, lg)));
}
function fillForm(ui, b) {
  const h = ui.h, ws = ui.ws, f = ui.form, rowIn = (label, node, tip) => h('label', { class: 'fld', title: tip || null }, h('span', {}, label), node), setVal = (k, v) => { if (v === '' || v == null) delete f.values[k]; else f.values[k] = v; f.preview = null; };
  const add = h('div', { class: 'cond' }), hasSel = ui.S.sel.length > 0, where = f.where === 'focus' && !hasSel ? 'site' : f.where;
  put(add, h('div', { class: 'where', role: 'radiogroup', 'aria-label': 'Where it applies' }, [['site', 'Whole site'], ...(hasSel ? [['focus', ui.focusLabel()]] : []), ['draw', f.geometry ? 'Drawn area' : 'Draw an area']].map(([id, label]) => h('label', { class: 'chk' }, h('input', { type: 'radio', name: 'where', 'data-where': id === 'focus' ? 'selection' : id, checked: where === id, onchange: () => { if (id === 'draw') ui.startAreaDraw(); else { f.where = id; f.preview = null; ui.area = 'off'; ui.cancelDraft(); ui.refresh(); } } }), label)),
    where === 'draw' ? h('button', { class: 'link', 'data-redraw': '', onclick: () => ui.startAreaDraw() }, f.geometry ? 'redraw' : ui.areaDraw ? 'click corners on the plan…' : 'draw') : null));
  const grid = h('div', { class: 'fields' });
  for (const s of SOIL_INPUTS.slice(0, 5)) {
    const cur = f.values[s.layer] ?? '';
    put(grid, rowIn(s.label + (s.unit === 'm' ? ' (m)' : ''), s.type === 'category' ? sel(ui, [['', '—'], ...s.values.map((v) => [v, v])], cur, (v) => { setVal(s.layer, v); ui.refresh(); }, 'f-' + s.key)
      : s.type === 'number' ? h('input', { type: 'text', inputmode: 'decimal', 'data-f': s.key, value: cur, placeholder: '—', oninput: (e) => setVal(s.layer, e.target.value.trim()) })
        : h('input', { type: 'text', 'data-f': s.key, value: cur, placeholder: '—', list: 'dl-' + s.key, oninput: (e) => setVal(s.layer, e.target.value.trim()) })));
    if (s.suggestions) put(grid, h('datalist', { id: 'dl-' + s.key }, s.suggestions.map((v) => h('option', { value: v }))));
  }
  // the user's own fields sit beside the built-in ones
  for (const fd of ws.fields) { const k = 'custom.' + fd.fieldId, cur = f.values[k] ?? '', tip = [fd.description, fd.temporalContext ? 'when: ' + fd.temporalContext : null].filter(Boolean).join(' · ');
    put(grid, rowIn(fd.label + (fd.unit && fd.type === 'number' ? ` (${fd.unit})` : ''), fd.type === 'category' || fd.type === 'boolean' ? sel(ui, [['', '—'], ...fd.values.map((v) => [v, v])], cur, (v) => { setVal(k, v); ui.refresh(); }, 'f-' + fd.fieldId)
      : h('input', { type: 'text', inputmode: fd.type === 'number' ? 'decimal' : null, 'data-f': fd.fieldId, value: cur, placeholder: '—', oninput: (e) => setVal(k, e.target.value.trim()) }), tip)); }
  put(add, grid, h('button', { class: 'link', 'data-new-field': '', onclick: () => { ui.cond.entry = 'field'; ui.refresh(); } }, '+ a condition of your own (waterlogging, compaction, wind…)'),
    h('div', { class: 'fields ev' }, rowIn('Evidence', sel(ui, ['observation', 'measurement', 'assumption'].map((k) => [k, EVIDENCE_KINDS[k].label]), f.kind, (v) => { f.kind = v; f.preview = null; ui.refresh(); }, 'f-kind')), rowIn('Date', h('input', { type: 'date', 'data-f': 'date', value: f.date, max: ws.today, oninput: (e) => { f.date = e.target.value; f.preview = null; } })),
      rowIn(f.kind === 'measurement' ? 'Method (required)' : 'Method / source', h('input', { type: 'text', 'data-f': 'method', value: f.method, placeholder: f.kind === 'measurement' ? 'instrument, lab, depth' : 'how you know', oninput: (e) => { f.method = e.target.value; f.preview = null; } })), rowIn('Observed when', h('input', { type: 'text', 'data-f': 'period', value: f.period, placeholder: 'e.g. after rain, August', oninput: (e) => { f.period = e.target.value; } }))));
  const pv = f.preview;
  if (pv && !pv.ok) put(add, h('p', { class: 'msg warn', 'data-preview-error': '' }, pv.errors.map((e) => e.message).join(' ')));
  if (pv && pv.ok) {
    const lines = Object.entries(pv.changes).map(([, c]) => h('li', {}, h('b', {}, c.label), ' ', Object.entries(c.from).map(([k, a]) => `${k} ${m2(ui, a)} m²`).join(', '), ' → ', h('b', {}, String(c.to)), c.changedM2 ? '' : ' (no change)'));
    put(add, h('div', { class: 'pv', 'data-preview': '' }, h('div', {}, h('b', {}, `${pv.cells} cells · ${m2(ui, pv.cellAreaM2)} m²`), pv.draft.drawn ? h('small', {}, ` drawn ${m2(ui, pv.areaM2)} m²${pv.clippedM2 > 0.01 ? `, ${m2(ui, pv.clippedM2)} m² off the lawn left out` : ''}; a cell changes when its sample point is inside`) : null), h('ul', {}, lines),
      h('small', {}, Object.values(pv.coverageAfter).map((c) => `${c.label} known on ${pct(c.before)} → ${pct(c.after)} % of the site`).join(' · ')),
      pv.conflicts.length ? h('p', { class: 'msg warn', 'data-conflict': '' }, `Differs from ${pv.conflicts.map((c) => `${c.recordId} (${c.label} ${c.theirValue}) on ${m2(ui, c.areaM2)} m²`).join(', ')}. If you apply, the new value takes precedence there and the earlier record is kept.`) : null,
      h('div', { class: 'acts' }, h('button', { class: 'btn pri', 'data-apply': '', onclick: () => ui.applyCondition(pv.conflicts.length > 0) }, pv.conflicts.length ? 'Apply over the earlier record' : 'Apply'), h('button', { class: 'btn', 'data-cancel-preview': '', onclick: () => { f.preview = null; ui.refresh(); } }, 'Cancel'))));
  } else put(add, h('div', { class: 'acts' }, h('button', { class: 'btn pri', 'data-preview-btn': '', onclick: () => ui.previewCondition() }, 'Preview'), h('small', {}, 'you see what changes before it is applied')));
  put(b, add);
}
function fieldForm(ui, b) {
  const h = ui.h, F = ui.fieldForm, rowIn = (label, node) => h('label', { class: 'fld' }, h('span', {}, label), node), set = (k) => (e) => { F[k] = e.target.value; F.error = null; };
  const box = h('div', { class: 'cond', 'data-field-form': '' }, h('p', { class: 'note' }, 'A condition of your own. It holds no value until you state one for an area, with its evidence. It does not change the classes unless you choose it under Classification.'));
  const g = h('div', { class: 'fields' }, rowIn('Name', h('input', { type: 'text', 'data-ff': 'label', value: F.label, placeholder: 'Winter waterlogging', oninput: set('label') })), rowIn('Kind of value', sel(ui, [['category', 'Category (ordered)'], ['boolean', 'Yes / no'], ['number', 'Number'], ['text', 'Free text']], F.type, (v) => { F.type = v; F.error = null; ui.refresh(); }, 'ff-type')));
  if (F.type === 'category') put(g, h('label', { class: 'fld wide' }, h('span', {}, 'Values, in order, separated by commas'), h('input', { type: 'text', 'data-ff': 'values', value: F.values, placeholder: 'none, occasional, frequent', oninput: set('values') })));
  if (F.type === 'number') put(g, rowIn('Unit', h('input', { type: 'text', 'data-ff': 'unit', value: F.unit, placeholder: 'days per year', oninput: set('unit') })), rowIn('Allowed range', h('span', { class: 'pair' }, h('input', { type: 'text', inputmode: 'decimal', 'data-ff': 'min', value: F.min, placeholder: 'min', oninput: set('min') }), h('input', { type: 'text', inputmode: 'decimal', 'data-ff': 'max', value: F.max, placeholder: 'max', oninput: set('max') }))));
  put(g, rowIn('When it applies', h('input', { type: 'text', 'data-ff': 'temporalContext', value: F.temporalContext, placeholder: 'winter', list: 'dl-temporal', oninput: set('temporalContext') })), rowIn('What it means', h('input', { type: 'text', 'data-ff': 'description', value: F.description, placeholder: 'standing water after rain', oninput: set('description') })), h('datalist', { id: 'dl-temporal' }, TEMPORAL.map((v) => h('option', { value: v }))));
  if (F.type === 'text') put(g, h('p', { class: 'note wide' }, 'Free text is kept with its scope and evidence for later reading. It cannot sort cells.'));
  put(box, g); if (F.error) put(box, h('p', { class: 'msg warn', 'data-field-error': '' }, F.error));
  put(box, h('div', { class: 'acts' }, h('button', { class: 'btn pri', 'data-define-field': '', onclick: () => ui.defineField() }, 'Define field'), h('button', { class: 'btn', onclick: () => { ui.cond.entry = 'fill'; ui.refresh(); } }, 'Cancel')));
  if (ui.ws.fields.length) put(box, h('ul', { class: 'recs', 'data-fields': '' }, ui.ws.fields.map((f) => h('li', { 'data-field': f.fieldId }, h('div', {}, h('b', {}, f.label), h('span', { class: 'st user_defined' }, f.type === 'boolean' ? 'yes / no' : f.type)), h('small', {}, [f.type === 'category' ? f.values.join(' · ') : f.type === 'number' ? `${f.unit}${f.min != null || f.max != null ? `, ${f.min ?? '…'} to ${f.max ?? '…'}` : ''}` : null, f.temporalContext, f.description].filter(Boolean).join(' · ') || 'no description'),
    h('button', { class: 'link', 'data-remove-field': f.fieldId, onclick: () => { try { ui.ws.removeField(f.fieldId); ui.hint(`Field “${f.label}” removed.`, 'info', { label: 'Undo', run: () => ui.undo() }); } catch (e) { ui.hint(e.message, 'warn', e.records ? { label: 'Remove with its values', run: () => { ui.ws.removeField(f.fieldId, { withRecords: true }); ui.hint(`Field “${f.label}” and its values removed.`, 'info', { label: 'Undo', run: () => ui.undo() }); } } : null); } } }, 'remove')))));
  put(b, box);
}
function importForm(ui, b) {
  const h = ui.h, ws = ui.ws, imp = ui.imp, pick = (kind) => h('label', { class: 'btn file' }, kind === 'csv' ? 'CSV…' : 'GeoJSON…', h('input', { type: 'file', accept: kind === 'csv' ? '.csv,text/csv' : '.json,.geojson,application/geo+json', 'data-import': kind, onchange: async (e) => { const file = e.target.files[0]; if (!file) return; const text = await readFile(file); importText(ui, kind, text, file.name); } }));
  put(b, h('div', { class: 'cond' }, h('div', { class: 'acts' }, pick('csv'), pick('geojson'), h('small', {}, h('a', { href: 'docs/phase-02/templates/conditions-template.csv', download: '' }, 'CSV template'), ' · ', h('a', { href: 'docs/phase-02/templates/conditions-template.geojson', download: '' }, 'GeoJSON'))), h('p', { class: 'note' }, 'Areas become records after a preview. A point sample stays a point until you give it an area: nothing is spread by itself.')));
  if (imp) {
    const box = h('div', { class: 'pv imp', 'data-import-result': imp.ok ? 'ok' : 'error' }, h('div', {}, h('b', {}, imp.name), ' ', imp.ok ? `${plural(imp.areas.length, 'area')}, ${plural(imp.points.length, 'point')}${imp.crs ? ' · ' + imp.crs : ''}` : 'not imported'));
    if (imp.needsCrs) put(box, h('label', { class: 'fld' }, h('span', {}, 'Coordinates are in'), sel(ui, [['', '— choose —'], ...CRS_OPTIONS], '', (v) => v && importText(ui, imp.kind, imp.text, imp.name, v), 'import-crs')));
    if (!imp.ok) put(box, h('ul', { class: 'errs' }, imp.errors.slice(0, 8).map((e) => h('li', {}, e.line ? h('b', {}, (typeof e.line === 'number' ? 'line ' : '') + e.line + ': ') : null, e.message)), imp.errors.length > 8 ? h('li', {}, `and ${imp.errors.length - 8} more`) : null));
    else { for (const w of imp.warnings) put(box, h('small', {}, w));
      put(box, h('ul', {}, imp.previews.map((p, i) => h('li', { class: p.ok ? '' : 'bad' }, p.ok ? `${Object.entries(p.draft.values).map(([l, v]) => valText(ui, l, v)).join(' · ')} → ${p.cells} cells, ${m2(ui, p.cellAreaM2)} m²${p.conflicts.length ? ' · differs from ' + p.conflicts.map((c) => c.recordId).join(', ') : ''}` : `${imp.areas[i].line}: ${p.errors.map((e) => e.message).join(' ')}`))));
      const bad = imp.previews.some((p) => !p.ok);
      put(box, h('div', { class: 'acts' }, h('button', { class: 'btn pri', 'data-import-apply': '', disabled: bad, title: bad ? 'Correct the file: one of its records cannot be applied' : null, onclick: () => { ui._quiet = true; try { for (const p of imp.previews) ws.applyRecord(p, { acknowledgeConflicts: true }); if (imp.points.length) ws.addPoints(imp.points); ui.hint(`${imp.name}: ${plural(imp.previews.length, 'record')} applied${imp.points.length ? `, ${plural(imp.points.length, 'point')} kept as points` : ''}.`); } catch (x) { ui.hint(x.message, 'warn'); } ui._quiet = false; ui.imp = null; ui.applyAll(); } }, imp.previews.length ? `Apply ${plural(imp.previews.length, 'record')}${imp.points.length ? ' + points' : ''}` : 'Keep the points'), h('button', { class: 'btn', onclick: () => { ui.imp = null; ui.refresh(); } }, 'Cancel'))); }
    if (!imp.ok && !imp.needsCrs) put(box, h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => { ui.imp = null; ui.refresh(); } }, 'Close')));
    put(b, box);
  }
}
function records(ui, b) {
  const h = ui.h, ws = ui.ws, sc = ws.scenario, f = ui.form, recs = sc.records, list = h('ul', { class: 'recs', 'data-records': '' });
  for (const r of recs) put(list, h('li', { 'data-record': r.id, class: r.level }, h('div', {}, h('b', {}, Object.entries(r.values).map(([l, v]) => valText(ui, l, v)).join(' · ')), h('span', { class: 'st ' + r.evidence.status }, r.evidence.kind)),
    h('small', {}, r.level === 'base' ? 'scenario value · whole site' : `${r.id} · ${r.cells} cells · ${m2(ui, r.cellAreaM2)} m² · ${r.extent ? lawnsOf(ui, r.extent.ids) : 'drawn area'} · ${r.evidence.date}${r.evidence.method ? ' · ' + r.evidence.method : ''}${r.overrides && r.overrides.length ? ' · over ' + r.overrides.map((o) => o.recordId).join(', ') : ''}`),
    r.level === 'user' ? h('button', { class: 'link', 'data-remove-record': r.id, onclick: () => { ws.removeRecord(r.id); ui.hint(`${r.id} removed.`, 'info', { label: 'Undo', run: () => ui.undo() }); } }, 'remove') : null));
  for (const p of sc.points) put(list, h('li', { 'data-point': p.id, class: 'point' }, h('div', {}, h('b', {}, Object.entries(p.values).map(([l, v]) => valText(ui, l, v)).join(' · ')), h('span', { class: 'st ' + (EVIDENCE_KINDS[p.evidence.kind] || {}).status }, 'point')),
    h('small', {}, `${p.id} · x ${ui.fmt(p.x)} y ${ui.fmt(p.y)} · ${p.frameworkId ? (ws.lawnOf(p.frameworkId) || { name: p.frameworkId }).name : 'not on a plantable lawn'} · ${p.appliedAs ? 'applied as ' + p.appliedAs : 'changes no cell yet'}`),
    !p.appliedAs && p.cellId ? h('span', { class: 'row' }, h('button', { class: 'link', 'data-point-cell': p.id, onclick: () => { try { f.preview = ws.previewRecord(ws.pointDraft(p.id, 'cell')); ui.cond.entry = 'fill'; } catch (e) { ui.hint(e.message, 'warn'); } ui.refresh(); } }, 'use for its cell'), h('button', { class: 'link', 'data-point-piece': p.id, onclick: () => { try { f.preview = ws.previewRecord(ws.pointDraft(p.id, 'piece')); ui.cond.entry = 'fill'; } catch (e) { ui.hint(e.message, 'warn'); } ui.refresh(); } }, 'for its lawn piece'), h('button', { class: 'link', onclick: () => ws.removePoint(p.id) }, 'remove')) : h('button', { class: 'link', onclick: () => ws.removePoint(p.id) }, 'remove')));
  if (recs.length || sc.points.length) put(b, h('h3', {}, 'Records', recs.some((r) => r.level === 'user') || sc.points.length ? h('button', { class: 'link', 'data-reset-conditions': '', onclick: () => { ws.resetScenario(); ui.hint('Your records were removed.', 'info', { label: 'Undo', run: () => ui.undo() }); } }, 'remove all mine') : null), list);
}
function classification(ui, b, lg) {
  const h = ui.h, ws = ui.ws, rule = ws.rule, X = ws._axisExtra(), C = ui.cond;
  const schemes = ['light', 'habitat', 'spatial', ...(ws.scheme === 'custom' ? ['custom'] : []), ...(ws.scheme === 'phase02' ? ['phase02'] : [])].map((k) => [k, SCHEMES[k].label, SCHEMES[k].hint]);
  put(b, seg(ui, schemes, ws.scheme, (id) => ui.setScheme(id), 'data-scheme'), h('p', { class: 'lead', 'data-class-basis': '' }, h('b', { 'data-class-count': '' }, plural(lg.classCount, 'class').replace('classs', 'classes')), ' sorted by ', lg.axes.map((a) => a.label + (a.limits ? ` (${a.limits.join(', ')}${a.unit ? ' ' + a.unit : ''})` : '')).join(' × '), lg.partial ? h('span', { class: 'st unknown', title: 'Some conditions are unknown here, so this sorts the cells only by what is known' }, 'partial') : null));
  if (rule.day) put(b, h('p', { class: 'note' }, `Sun: potential direct sun on ${SUN_DAYS.find((d) => d[0] === ws.day)[1]}, ${SUN_VARIANTS.find((v) => v[0] === ws.variant)[1].toLowerCase()}. One day of clear sky, not a year and not a suitability.`));
  if (ws.scheme === 'habitat') { const unk = ['soilMoisture', 'soilPH', 'soilCharacteristics.drainage'].filter((f) => !rule.axes.some((a) => a.field === f)).map((f) => AXES[f].label); put(b, h('p', { class: 'note', 'data-not-known': '' }, unk.length ? `Not known anywhere, so not used: ${unk.join(', ')}. They join the classes as soon as you state them.` : 'Every soil condition of this scheme is known somewhere.')); }
  if (ws.scheme === 'spatial') put(b, h('p', { class: 'note' }, 'Layout constraints, kept apart from growing conditions. A distance to a path or a crown is not a setback, a clearance or a root zone.'));
  put(b, h('p', { class: 'note' }, 'Numbers 01, 02 … are names, not ranks. The colours and areas are in the legend on the drawing.'));
  // advanced
  put(b, h('button', { class: 'link', 'data-advanced': '', 'aria-expanded': String(!!C.adv), onclick: () => { C.adv = !C.adv; ui.refresh(); } }, C.adv ? 'hide advanced' : 'advanced: conditions and limits'));
  if (!C.adv) return;
  const box = h('div', { class: 'rule' }), setAxes = (axes) => { try { ws.setRule({ axes }); } catch (e) { ui.hint(e.message, 'warn'); ui.refresh(); } };
  const defs = [...Object.keys(AXES), ...Object.keys(X)];
  for (const field of defs) {
    const def = axisDef(field, X), a = rule.axes.find((x) => x.field === field), others = rule.axes.filter((x) => x.field !== field), fd = field.startsWith('custom.') ? ws.fields.find((f) => 'custom.' + f.fieldId === field) : null;
    const add = () => (def.type === 'number' ? { field, breaks: (ui.pendingBreaks && ui.pendingBreaks[field]) || (def.defaultBreaks && def.defaultBreaks.length ? def.defaultBreaks : null) } : { field });
    const row = h('div', { class: 'axis' }, h('label', { class: 'chk' }, h('input', { type: 'checkbox', 'data-axis': field, checked: !!a, disabled: !!a && rule.axes.length === 1, onchange: (e) => { const n = add(); if (e.target.checked && def.type === 'number' && !n.breaks) { ui.hint(`Give ${def.label} at least one limit first.`, 'warn'); e.target.checked = false; const inp = row.querySelector('input[type=text]'); if (inp) inp.focus(); return; } if (fd && ws.scheme === 'habitat') { try { ws.updateField(fd.fieldId, { classify: e.target.checked }); } catch (x) { ui.hint(x.message, 'warn'); ui.refresh(); } return; } setAxes(e.target.checked ? [...rule.axes, n] : others); } }), def.label, fd ? h('span', { class: 'st user_defined' }, 'yours') : null));
    if (def.type === 'number') put(row, h('span', { class: 'lim' }, 'split at ', h('input', { type: 'text', inputmode: 'decimal', 'data-breaks': field, value: a ? a.breaks.join(', ') : (def.defaultBreaks || []).join(', '), 'aria-label': def.label + ' limits', title: 'One or more limits, separated by commas. A value equal to a limit belongs to the upper group.', onchange: (e) => { const br = e.target.value.split(/[,;\s]+/).filter(Boolean).map(Number); if (fd) { try { ws.updateField(fd.fieldId, { breaks: br, ...(a && ws.scheme === 'habitat' ? { classify: true } : {}) }); if (a && ws.scheme !== 'habitat') setAxes(rule.axes.map((x) => (x.field === field ? { field, breaks: br } : x))); } catch (x) { ui.hint(x.message, 'warn'); ui.refresh(); } return; } if (a) setAxes(rule.axes.map((x) => (x.field === field ? { field, breaks: br } : x))); else (ui.pendingBreaks || (ui.pendingBreaks = {}))[field] = br; } }), def.unit ? ' ' + def.unit : ''));
    put(box, row);
    if (a && field === 'sunExposure') put(box, h('div', { class: 'axis sub' }, sel(ui, SUN_DAYS, ui.S.day, (v) => { ui.S.day = v; ui.applyAll(); }, 'cday'), sel(ui, SUN_VARIANTS, ui.S.variant, (v) => { ui.S.variant = v; ui.applyAll(); }, 'cvariant')));
  }
  put(b, box, h('p', { class: 'note' }, 'Working limits for sorting cells, not plant thresholds. A missing value is its own group. Changing a tick here makes the scheme “Custom”.'),
    h('p', { class: 'note' }, 'Rules were compared with k-means clustering on the real cells: ', h('a', { href: 'docs/phase-02-1/CLASSIFICATION_STUDY.md' }, 'classification study'), '. Rules are used because every class can be stated in words.'),
    ws.scheme !== 'phase02' ? h('button', { class: 'link', 'data-scheme-phase02': '', onclick: () => ui.setScheme('phase02') }, 'use the Phase 02 rule (sun, one limit at 6 h)') : null);
}
export function importText(ui, kind, text, name, crs) {
  const r = kind === 'csv' ? readConditionsCsv(text, ui.model, { crs }) : readConditionsGeoJson(text, ui.model, { crs });
  ui.imp = { ...r, kind, text, name, previews: r.ok ? r.areas.map((a) => ui.ws.previewRecord(a)) : [] }; ui.cond.open = 'add'; ui.cond.entry = 'import'; ui.refresh(); return ui.imp;
}

// ================================================================ BEDS
const TARGET_TITLE = { edit: ['Editing', 'Drag a corner to move it, a midpoint to add one; right-click a corner to remove it.'], add: ['Adding to', 'Draw a shape: it is joined to this bed.'], cut: ['Cutting from', 'Draw a shape: it is cut out of this bed, as a notch or a hole.'], split: ['Splitting', 'Drag a straight line across the bed. The larger part keeps its name.'], erase: ['Erasing from', 'Rub parts of this bed away. Other beds are not touched.'] };
function beds(ui, el) {
  const h = ui.h, ws = ui.ws, mode = ui.mode, sb = ui.bed(), lock = ws.workAreaIds();
  const shapeSeg = () => h('div', { class: 'tools3', role: 'toolbar', 'aria-label': 'Shape' }, SHAPE_TOOLS.map(([id, label, key, tip]) => h('button', { 'data-shape': id, 'aria-pressed': String(ui.shape === id), title: `${tip} (${key})`, onclick: () => ui.setShape(id) }, icon(id), label)));
  const width = (label) => h('label', { class: 'fld range' }, h('span', {}, `${label} ${ui.fmt(ui.brushR * 2, 1)} m`), h('input', { type: 'range', min: 0.25, max: 4, step: 0.25, value: ui.brushR, 'data-brush-r': '', 'aria-label': label + ' in metres', oninput: (e) => { ui.brushR = +e.target.value; e.target.previousSibling.textContent = `${label} ${ui.fmt(ui.brushR * 2, 1)} m`; ui.drawEdit(); } }));
  const shapeHint = { polygon: 'Click corners. Click the first corner, double-click or press Enter to close; Backspace takes one back.', freehand: 'Press, draw around the area, release.', brush: 'Paint. The stroke stops at the lawn edge; [ and ] change the width.' };

  if (mode === 'draw') {
    const ses = ui.session && ui.bed(ui.session.bedId);
    put(el, h('div', { class: 'banner new', 'data-banner': 'draw' }, icon('draw'), h('div', {}, h('b', {}, ses ? `Painting ${ses.name}` : 'New bed'), h('small', {}, ses ? `${m2(ui, ses.areaM2)} m² so far · strokes join this bed until you finish` : sb ? `${sb.name} stays as it is` : 'anywhere on the lawns')), h('button', { class: 'btn' + (ses ? ' pri' : ''), 'data-done': '', title: ses ? 'Finish this bed (Enter)' : 'Stop drawing (Esc)', onclick: () => ui.go(ses ? 'DONE' : 'ESC') }, ses ? 'Done' : 'Cancel')),
      shapeSeg(), h('p', { class: 'note', 'data-hint': '' }, shapeHint[ui.shape]), ui.shape === 'brush' ? width('Brush width') : null,
      lock ? h('p', { class: 'note warn', 'data-lock-note': '' }, icon('lock'), ` Limited to ${ws.describeIds(lock)}. `, h('button', { class: 'link', onclick: () => ui.liftLimit() }, 'lift')) : null);
    return bedList(ui, el, true);
  }
  if (mode === 'whole') { put(el, h('div', { class: 'banner new', 'data-banner': 'whole' }, icon('whole'), h('div', {}, h('b', {}, 'Use a whole lawn'), h('small', {}, 'click a lawn: all of it becomes one bed')), h('button', { class: 'btn', 'data-done': '', onclick: () => ui.go('ESC') }, 'Cancel'))); return bedList(ui, el, true); }
  if (TARGET_TITLE[mode] && sb) {
    const [verb, tip] = TARGET_TITLE[mode];
    put(el, h('div', { class: 'banner target', 'data-banner': mode, 'data-target': sb.bedId }, icon(mode), h('div', {}, h('b', {}, `${verb} ${sb.name}`), h('small', {}, `${m2(ui, sb.areaM2)} m² · only this bed changes`)), h('button', { class: 'btn pri', 'data-done': '', title: 'Leave this mode (Enter or Esc)', onclick: () => ui.go('DONE') }, 'Done')),
      mode === 'add' || mode === 'cut' ? shapeSeg() : null, h('p', { class: 'note', 'data-hint': '' }, mode === 'add' || mode === 'cut' ? `${tip} ${shapeHint[ui.shape]}` : tip),
      (mode === 'erase' || ((mode === 'add' || mode === 'cut') && ui.shape === 'brush')) ? width(mode === 'erase' ? 'Eraser width' : 'Brush width') : null,
      mode === 'edit' ? h('label', { class: 'chk' }, h('input', { type: 'checkbox', 'data-snap': '', checked: ui.snap, onchange: (e) => { ui.snap = e.target.checked; } }), 'Snap to lawn edges and bed corners') : null);
    if (mode === 'edit') { const n = vertexCount(toMP(sb.geometry)); if (n > 260) put(el, h('p', { class: 'note warn' }, `${n} corners are too many to drag. `, h('button', { class: 'link', 'data-simplify': '', onclick: () => ui.propose({ type: 'simplify', bedId: sb.bedId, toleranceM: 0.1 }) }, 'simplify first'))); }
    return;
  }
  if (mode === 'describe') {
    put(el, h('div', { class: 'banner', 'data-banner': 'describe' }, icon('describe'), h('div', {}, h('b', {}, 'Describe a bed'), h('small', {}, 'in your own words')), h('button', { class: 'btn', 'data-done': '', onclick: () => ui.go('DONE') }, 'Close')));
    describeBox(ui, 'beds', el);
    put(el, h('h3', {}, 'Without AI'), h('div', { class: 'acts wrap' }, h('button', { class: 'btn', 'data-sample': '', title: 'Two bands about 2 m wide along the long edges of the lawn in view, the middle left as lawn. Made by the geometry tools; you can edit it like any bed.', onclick: () => ui.loadExample() }, 'Load editable example'), h('span', { class: 'st estimated' }, 'sample · deterministic')), h('p', { class: 'note' }, 'The example runs the real bed tools with fixed numbers. It is not generated and involves no language model.'));
    return;
  }
  // a bed is the active object
  if (mode === 'bed' && sb) {
    const parts = sb.geometry.coordinates.length, holes = sb.geometry.coordinates.reduce((a, p) => a + p.length - 1, 0), n = vertexCount(toMP(sb.geometry)), act = (attr, label, ev, ic, tip) => h('button', { [attr]: '', title: tip, onclick: () => ui.go(ev) }, icon(ic), label);
    put(el, h('div', { class: 'card', 'data-bed-card': sb.bedId }, h('div', { class: 'cardh' }, h('i', { class: 'sw' }), h('input', { type: 'text', value: sb.name, 'data-bed-name': sb.bedId, 'aria-label': 'Bed name', onchange: (e) => { try { ws.tools.rename(sb.bedId, e.target.value); } catch (x) { ui.hint(x.message, 'warn'); ui.refresh(); } }, onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } }), h('b', { class: 'num', 'data-bed-area': '' }, `${m2(ui, sb.areaM2)} m²`)),
      h('small', {}, `${lawnsOf(ui, sb.frameworkIds)}${parts > 1 ? ` · ${parts} parts` : ''}${holes ? ` · ${plural(holes, 'hole')}` : ''}${sb.source.demo ? ' · sample' : ''}`),
      h('div', { class: 'acts' }, h('button', { class: 'btn pri', 'data-edit': '', title: 'Move, add and remove corners (E, or double-click the bed)', onclick: () => ui.go('EDIT') }, 'Edit boundary'), h('button', { class: 'btn', 'data-draw-another': '', title: 'Draw a new bed; this one stays as it is', onclick: () => ui.go('DRAW') }, 'Draw another'), h('button', { class: 'btn', 'data-view-overlay': '', onclick: () => ui.setStep('overlay') }, 'View overlay')),
      h('div', { class: 'ops', role: 'toolbar', 'aria-label': 'Change this bed' }, act('data-add', 'Add', 'ADD', 'add', 'Join a shape to this bed (A)'), act('data-cut', 'Cut', 'CUT', 'cut', 'Cut a notch or a hole out of this bed (C)'), act('data-split', 'Split', 'SPLIT', 'split', 'Cut this bed in two along a line (X)'), act('data-erase', 'Erase', 'ERASE', 'erase', 'Rub parts of this bed away')),
      h('div', { class: 'offs' }, h('span', { class: 'cap2' }, 'Offset'), ...[-0.5, -0.25, 0.25, 0.5].map((d) => h('button', { class: 'link', 'data-offset': String(d), title: `${d > 0 ? 'Grow' : 'Shrink'} the outline by ${Math.abs(d)} m`, onclick: () => ui.propose({ type: 'buffer', bedId: sb.bedId, distanceM: d }) }, (d > 0 ? '+' : '−') + Math.abs(d))), h('span', { class: 'cap2' }, 'm'),
        h('button', { class: 'link', 'data-simplify': '', title: 'Fewer corners, within 10 cm', onclick: () => ui.propose({ type: 'simplify', bedId: sb.bedId, toleranceM: 0.1 }) }, `simplify (${n})`), h('button', { class: 'link', 'data-focus-bed': '', onclick: () => ui.focusBed() }, 'focus'), h('button', { class: 'link del', 'data-delete-bed': sb.bedId, onclick: () => ui.removeBed(sb.bedId) }, 'delete'))));
    return bedList(ui, el, false);
  }
  // idle: the entries
  put(el, h('div', { class: 'entry3', 'data-entries': '' }, h('button', { class: 'pri', 'data-draw-new': '', title: 'Draw a new bed (D freehand, P polygon, B brush)', onclick: () => ui.go('DRAW') }, icon('draw'), 'Draw'), h('button', { 'data-whole': '', title: ui.S.sel.length ? `Make ${ui.focusLabel()} one bed (W)` : 'Click a lawn: all of it becomes one bed (W)', onclick: () => ui.useWhole() }, icon('whole'), ui.S.sel.length ? 'Use selection' : 'Use whole area'), h('button', { 'data-describe': '', title: 'In your own words (needs the Claude API: not connected yet)', onclick: () => ui.go('DESCRIBE') }, icon('describe'), 'Describe', h('i', { class: 'dot' }))),
    h('p', { class: 'note', 'data-hint': '' }, ws.beds.length ? 'Click a bed to change it. Lawn without a bed stays lawn.' : 'Draw on any lawn. Nothing is planted by itself: lawn without a bed stays lawn.'),
    lock ? h('p', { class: 'note warn', 'data-lock-note': '' }, icon('lock'), ` New shapes are limited to ${ws.describeIds(lock)}. `, h('button', { class: 'link', onclick: () => ui.liftLimit() }, 'lift the limit')) : null);
  bedList(ui, el, false);
}
function bedList(ui, el, quiet) {
  const h = ui.h, ws = ui.ws, total = ws.beds.reduce((a, b) => a + b.areaM2, 0), fw = ui.model.getDesignExtent('all').areaM2, list = h('ul', { class: 'beds', 'data-beds': '' });
  for (const b of ws.beds) { const on = b.bedId === ui.selBed, parts = b.geometry.coordinates.length;
    put(list, h('li', { 'data-bed': b.bedId, class: on ? 'on' : '', onclick: () => { if (ui.proposal || ui.drawing()) return; ui.selectBed(on && ui.mode === 'bed' ? null : b.bedId); } }, h('i', { class: 'sw' }), h('b', {}, b.name), h('span', { class: 'num' }, `${m2(ui, b.areaM2)} m²`), h('small', {}, `${lawnsOf(ui, b.frameworkIds)}${parts > 1 ? ` · ${parts} parts` : ''}${b.source.demo ? ' · sample' : ''}`))); }
  if (ws.beds.length) put(el, h('h3', {}, ws.beds.length > 1 || ui.mode !== 'bed' ? 'Beds' : 'All beds', h('small', { 'data-beds-total': '' }, `${ws.beds.length} · ${m2(ui, total)} m² of ${ui.fmt(fw, 0)} m²`)), ws.beds.length > 1 || ui.mode !== 'bed' ? list : null);
  if (quiet) return;
  put(el, h('button', { class: 'link more', 'data-more': '', 'aria-expanded': String(!!ui.more), onclick: () => { ui.more = !ui.more; ui.refresh(); } }, ui.more ? 'less' : 'more: example, import, settings'));
  if (!ui.more) return;
  put(el, h('div', { class: 'acts wrap' }, h('button', { class: 'btn', 'data-sample': '', title: 'Two bands about 2 m wide along the long edges of the lawn in view (or the selected one), the middle left as lawn. Made by the geometry tools; a sample to edit, not a design.', onclick: () => ui.loadExample() }, 'Load editable example'),
    h('label', { class: 'btn file', title: 'Polygon or MultiPolygon outlines; the file must state its coordinate system' }, 'Import outline…', h('input', { type: 'file', accept: '.json,.geojson', 'data-import-beds': '', onchange: async (e) => { const file = e.target.files[0]; if (!file) return; importBeds(ui, await readFile(file), file.name); } })),
    ws.beds.length ? h('button', { class: 'btn', 'data-clear-beds': '', onclick: () => { ws.tools.clear(); ui.hint('All beds removed.', 'info', { label: 'Undo', run: () => ui.undo() }); } }, 'Clear beds') : null),
    h('label', { class: 'fld range' }, h('span', {}, `Freehand smoothing ${ui.fmt(ui.tolM, 2)} m`), h('input', { type: 'range', min: 0.05, max: 0.6, step: 0.05, value: ui.tolM, 'data-tol': '', 'aria-label': 'Freehand simplification tolerance in metres', oninput: (e) => { ui.tolM = +e.target.value; e.target.previousSibling.textContent = `Freehand smoothing ${ui.fmt(ui.tolM, 2)} m`; } })),
    h('label', { class: 'chk' }, h('input', { type: 'checkbox', 'data-snap': '', checked: ui.snap, onchange: (e) => { ui.snap = e.target.checked; } }), 'Snap corners to lawn edges and bed corners'),
    h('p', { class: 'note' }, `Keys: D freehand · P polygon · B brush · W whole lawn · E edit · A add · C cut · X split · Esc back. A shape that loses more than a quarter and 2 m² off the lawn asks first; an overlap with another bed always asks.`));
  if (ui.bedImp) put(el, h('div', { class: 'pv imp' }, h('b', {}, ui.bedImp.name), ' needs its coordinate system: ', sel(ui, [['', '— choose —'], ...CRS_OPTIONS], '', (v) => v && importBeds(ui, ui.bedImp.text, ui.bedImp.name, v), 'bed-import-crs')));
  if (ws.undoStack.length) put(el, h('h3', {}, 'History', h('small', {}, 'most recent first')), h('ol', { class: 'hist', 'data-history': '' }, ws.undoStack.slice(-6).reverse().map((u) => h('li', {}, u.label))));
}
export function importBeds(ui, text, name, crs) {
  const r = readBedsGeoJson(text, ui.model, { crs }); ui.bedImp = null;
  if (r.needsCrs) { ui.bedImp = { text, name }; ui.more = true; ui.refresh(); return r; }
  if (!r.ok) { ui.hint(`${name} was not imported: ${r.errors.slice(0, 3).map((e) => (e.line ? e.line + ': ' : '') + e.message).join('; ')}`, 'warn'); ui.refresh(); return r; }
  let n = 0, skipped = 0; ui._quiet = true;
  for (const s of r.shapes) { const P = ui.ws.tools.preview({ type: 'createBed', geometry: s.geometry, name: s.name, method: 'import: ' + name, extentIds: 'all' }); if (P.errors.length || P.conflicts.length) { skipped++; continue; } ui.ws.tools.commit(P.id); n++; }
  ui._quiet = false; ui.hint(`${name}: ${plural(n, 'outline')} imported${skipped ? `, ${skipped} left out (outside the plantable area or overlapping a bed)` : ''}.`, skipped ? 'warn' : 'info'); ui.applyAll(); return r;
}

// ================================================================ OVERLAY
function overlay(ui, el) {
  const h = ui.h, ws = ui.ws, S = ws.getOverlaySummary();
  if (!ws.beds.length) { put(el, h('p', { class: 'note', 'data-empty': '' }, 'No bed yet. Draw one in Beds; its area is then read here against the environmental classes.'), h('div', { class: 'acts' }, h('button', { class: 'btn pri', onclick: () => ui.setStep('beds') }, 'Go to Beds'))); files(ui, el); return; }
  const id = ui.overlayBed && ws.beds.some((b) => b.bedId === ui.overlayBed) ? ui.overlayBed : ws.beds[0].bedId; ui.overlayBed = id;
  if (ws.beds.length > 1) put(el, h('div', { class: 'chips', 'data-overlay-beds': '' }, ws.beds.map((b) => h('button', { 'aria-pressed': String(b.bedId === id), 'data-overlay-bed': b.bedId, onclick: () => { ui.overlayBed = b.bedId; ui.selBed = b.bedId; ui.refresh(); } }, b.name))));
  const o = ws.getBedOverlay(id, { fragments: false }), n = (f, d = 1) => (o.stats.numeric[f].mean == null ? '—' : `${ui.fmt(o.stats.numeric[f].mean, d)} (${ui.fmt(o.stats.numeric[f].min, d)}–${ui.fmt(o.stats.numeric[f].max, d)})`);
  put(el, h('div', { class: 'ttl', 'data-overlay-title': '' }, h('b', {}, o.name), h('span', { class: 'num' }, `${m2(ui, o.areaM2)} m² · ${plural(o.classCount, 'class').replace('classs', 'classes')}`)),
    h('div', { class: 'stack', 'data-stack': '' }, o.byClass.map((c) => h('i', { style: `flex:${c.areaM2};background:${c.color}`, title: `${c.classId} ${c.label}: ${m2(ui, c.areaM2)} m²` }, c.share > 0.09 ? c.classId : ''))),
    h('table', { class: 'cls', 'data-overlay-classes': '' }, o.byClass.map((c) => h('tr', { 'data-class': c.classId }, h('td', {}, h('i', { class: 'sw' + (c.hasUnknown ? ' unk' : ''), style: `background-color:${c.color}` }), h('b', {}, c.classId)), h('td', {}, c.label, c.contiguousParts > 1 ? h('small', { title: 'parts of this class inside the bed that do not touch each other' }, ` · ${c.contiguousParts} parts`) : null), h('td', { class: 'num' }, `${m2(ui, c.areaM2)} m²`), h('td', { class: 'num' }, pct(c.share) + ' %')))));
  // the three things a figure can refer to, named
  const sel = ui.S.sel, lock = ws.workAreaIds(), site = ws.scopeStats(null), rows = [['This bed', `${m2(ui, o.areaM2)} m²`, o.closure.closed ? 'fragments close on the bed' : 'not closed']];
  if (lock) { const st = ws.scopeStats(lock); rows.push([`Working area · ${ws.describeIds(lock)}`, `${plural(st.bedCount, 'bed')} · ${m2(ui, st.bedsAreaM2)} of ${ui.fmt(st.areaM2, 0)} m²`, null]); }
  if (sel.length && sel.length < ui.allIds().length) { const st = ws.scopeStats(sel); rows.push([`Selection · ${ws.describeIds(sel)}`, `${plural(st.bedCount, 'bed')} · ${m2(ui, st.bedsAreaM2)} of ${ui.fmt(st.areaM2, 0)} m²`, null]); }
  rows.push(['Whole site', `${plural(S.bedCount, 'bed')} · ${m2(ui, S.bedsAreaM2)} of ${ui.fmt(site.areaM2, 0)} m²`, `${m2(ui, S.undesignedAreaM2)} m² without a bed stays lawn`]);
  put(el, h('table', { class: 'kv scopes', 'data-scopes': '' }, rows.map(([k, v, note]) => h('tr', {}, h('td', {}, k), h('td', {}, v, note ? h('small', {}, note) : null)))),
    h('div', { class: 'acts' }, h('button', { class: 'btn', 'data-edit-bed': '', onclick: () => { ui.selBed = id; ui.setStep('beds'); ui.selectBed(id); } }, 'Change this bed'), h('button', { class: 'btn', 'data-goto-conditions': '', onclick: () => ui.setStep('conditions') }, 'Conditions')));
  put(el, h('button', { class: 'link more', 'data-overlay-all': '', 'aria-expanded': String(!!ui.ovAll), onclick: () => { ui.ovAll = !ui.ovAll; ui.refresh(); } }, ui.ovAll ? 'fewer figures' : 'all figures: closure, sun, slope, soil, every bed'));
  if (ui.ovAll) {
    const soil = SOIL_INPUTS.slice(0, 5).map((s) => { const st = s.type === 'number' ? o.stats.numeric[s.layer] : o.stats.category[s.layer]; return [s.label, st]; });
    put(el, h('p', { class: 'note ' + (o.closure.closed ? 'ok' : 'warn'), 'data-closure': o.closure.closed ? 'closed' : 'open' }, `${o.fragmentCount} cell fragments add up to ${ui.fmt(o.closure.fragmentAreaM2, 3)} m²; the bed is ${ui.fmt(o.closure.bedAreaM2, 3)} m². ${o.closure.closed ? 'They close.' : 'Not closed: difference ' + o.closure.differenceM2 + ' m².'} Cut cells count with their real part.`),
      h('table', { class: 'kv' }, h('tr', {}, h('td', {}, 'Sun'), h('td', {}, n('sunExposure') + ' h', h('small', {}, `${SUN_DAYS.find((d) => d[0] === ws.day)[1]}, ${SUN_VARIANTS.find((v) => v[0] === ws.variant)[1].toLowerCase()}; mean (min–max) by area`))), h('tr', {}, h('td', {}, 'Slope'), h('td', {}, n('slope') + ' %')), h('tr', {}, h('td', {}, 'Elevation'), h('td', {}, n('elevation', 2) + ' m')),
        h('tr', {}, h('td', {}, 'Under crowns'), h('td', {}, `${m2(ui, o.stats.underCrownAreaM2)} m²`)),
        h('tr', {}, h('td', {}, 'Soil'), h('td', { 'data-overlay-soil': '' }, soil.map(([label, st]) => h('div', { class: st.knownFraction ? '' : 'null' }, `${label}: `, st.knownFraction ? (st.valuesByAreaM2 ? Object.entries(st.valuesByAreaM2).map(([k, a]) => `${k} ${m2(ui, a)} m²`).join(', ') : `${ui.fmt(st.mean, 1)} (${ui.fmt(st.min, 1)}–${ui.fmt(st.max, 1)})`) : 'unknown', st.knownFraction > 0 && st.knownFraction < 1 ? ` · unknown ${m2(ui, st.unknownAreaM2)} m²` : ''))))),
      h('p', { class: 'note' }, `Rule ${ws.ruleVersion.slice(5)} (${SCHEMES[ws.scheme].label}) · scenario ${ws.scenario.kind === 'demo' ? 'Vancouver demo, assumed values' : 'observed data'} · site data ${ws.modelVersions.data}. Classes are not a suitability rating.`));
    if (ws.beds.length > 1) put(el, h('h3', {}, 'All beds', h('small', {}, `${S.bedCount} · ${m2(ui, S.bedsAreaM2)} m²`)), h('table', { class: 'cls', 'data-overlay-allbeds': '' }, S.byClass.map((c) => h('tr', {}, h('td', {}, h('i', { class: 'sw', style: `background-color:${c.color}` }), h('b', {}, c.classId)), h('td', {}, c.label), h('td', { class: 'num' }, `${m2(ui, c.areaM2)} m²`), h('td', { class: 'num' }, pct(c.share) + ' %')))));
  }
  files(ui, el);
}
function files(ui, el) {
  const h = ui.h, ws = ui.ws;
  put(el, h('button', { class: 'link more', 'data-files': '', 'aria-expanded': String(!!ui.ovFiles), onclick: () => { ui.ovFiles = !ui.ovFiles; ui.refresh(); } }, ui.ovFiles ? 'hide files' : 'files: export, import, demo, reset'));
  if (!ui.ovFiles) return;
  put(el, h('div', { class: 'acts wrap' }, h('button', { class: 'btn pri', 'data-export': '', title: 'One JSON file: frame, grid, scenario, rule, fields, cells, beds, overlay. For the next phases and for saving your work.', onclick: () => ui.exportContext() }, 'Export JSON'),
    h('label', { class: 'btn file' }, 'Import…', h('input', { type: 'file', accept: '.json,application/json', 'data-import-context': '', onchange: async (e) => { const file = e.target.files[0]; if (file) ui.importContextText(await readFile(file)); } })),
    h('button', { class: 'btn', 'data-load-demo': '', title: 'A complete hypothetical example on the real site: assumed soil values, a field of your own, sample beds and their overlay. It replaces the current design; undo brings yours back.', onclick: () => ui.loadDemo() }, 'Load demo design'),
    h('button', { class: 'btn', 'data-reset-design': '', title: 'Remove all beds, your condition records and fields, back to the existing site. Can be undone until you reload.', onclick: () => { ws.resetAll(); ui.selBed = null; ui.mode = 'idle'; ui.hint('Design reset to the existing site.', 'info', { label: 'Undo', run: () => ui.undo() }); ui.refresh(); } }, 'Reset design')),
    h('p', { class: 'note', 'data-saved': '' }, ws.storage ? 'Saved in this browser as you work. Not uploaded anywhere. The site model is never changed.' : 'This window does not store the design: export it to keep it.'));
}

// ---------------------------------------------------------------- decision bar: only when the user must choose
export function renderProposal(ui) {
  const el = ui.propbar, P = ui.proposal, h = ui.h; if (!P || ui.S.step !== 'beds') { el.hidden = true; el.replaceChildren(); return; }
  el.hidden = false; const cut = P.clipped && P.clipped.areaM2 > 0.01, conf = P.conflicts, sum = conf.reduce((a, c) => a + c.areaM2, 0), who = conf.map((c) => c.name).join(', '), tgt = P.target ? ui.bed(P.target) : null, why = (P.decision && P.decision.why) || (conf.length ? 'overlap' : 'loss');
  const what = !tgt ? 'New bed' : P.op === 'union' ? `Add to ${tgt.name}` : P.op === 'difference' ? `Cut from ${tgt.name}` : tgt.name; el.dataset.why = why;
  const text = h('div', { class: 'txt', 'data-proposal': P.op }, icon('warn'), h('b', {}, `${what} · ${m2(ui, P.areaM2)} m²`),
    why === 'overlap' ? h('span', { class: 'warn', 'data-overlap': '' }, ` overlaps ${who} by ${m2(ui, sum)} m² (red). Which one gives way?`) : null,
    why === 'loss' ? h('span', { 'data-cut': '' }, ` · ${pct(P.lossShare)} % of what you drew (${m2(ui, P.clipped.areaM2)} m²) lies off the lawn and would be left out (hatched)`) : null,
    why === 'self-crossing' ? h('span', { 'data-cross': '' }, ` · the outline crosses itself: about ${pct(P.crossLoss)} % of what it encloses would stay open`) : null,
    why !== 'loss' && cut ? h('span', {}, ` · ${m2(ui, P.clipped.areaM2)} m² off the lawn left out`) : null);
  const acts = h('div', { class: 'acts' });
  if (conf.length) put(acts, h('button', { class: 'btn pri', 'data-resolve': 'trim-new', title: `Keep ${who} as it is; this shape gives way`, onclick: () => ui.commit(P, 'trim-new') }, 'Trim this shape'), h('button', { class: 'btn', 'data-resolve': 'trim-existing', title: `This shape stays whole; ${who} gives way`, onclick: () => ui.commit(P, 'trim-existing') }, `Trim ${conf.length === 1 ? conf[0].name : 'the others'}`), h('button', { class: 'btn', 'data-resolve': 'merge', title: 'Join them into one bed', onclick: () => ui.commit(P, 'merge') }, 'Merge'));
  else put(acts, h('button', { class: 'btn pri', 'data-resolve': 'keep', onclick: () => ui.commit(P) }, `Keep ${m2(ui, P.areaM2)} m²`), h('button', { class: 'btn', 'data-resolve': 'redraw', onclick: () => ui.cancelProposal(true) }, 'Redraw'));
  put(acts, h('button', { class: 'btn', 'data-resolve': 'cancel', title: 'Esc', onclick: () => ui.cancelProposal() }, 'Cancel'));
  el.replaceChildren(text, acts);
}

// ---------------------------------------------------------------- legend, inspector, layers
export function legendBox(ui) {
  const V = ui.vis(); if (!(V.classes || V.overlay)) return null;
  const h = ui.h, ws = ui.ws, ids = ui.scopeIds(), lg = ws.getClassLegend(ids), box = h('div', { class: 'lg cls', 'data-legend': 'classes', 'data-partial': String(lg.partial), 'data-scheme': ws.scheme });
  const inBeds = V.overlay && !V.classes ? new Map(ws.getOverlaySummary().byClass.map((c) => [c.classId, c])) : null, total = inBeds ? ws.getOverlaySummary().bedsAreaM2 : lg.scope.areaM2, hasSel = ui.S.sel.length > 0 && ui.S.sel.length < ui.allIds().length;
  put(box, h('div', {}, h('b', {}, 'Environmental classes'), ' ', h('span', { class: 'st calculated', title: SCHEMES[ws.scheme].hint }, SCHEMES[ws.scheme].label), ws.scenario.assumption ? h('span', { class: 'st user_defined', title: ws.scenario.description }, 'demo scenario') : null, lg.partial ? h('span', { class: 'st unknown', title: 'Some conditions are unknown here, so this sorts the cells only by what is known' }, 'partial') : null),
    h('div', { class: 'ends' }, h('span', { 'data-legend-scope': '' }, inBeds ? 'inside the beds' : ui.scopeLabel(), !inBeds && hasSel ? h('button', { class: 'link', 'data-legend-toggle': '', title: 'Areas for the selection or for the whole site. The drawing shows the classes of every lawn either way.', onclick: () => { ui.legendScope = ui.legendScope === 'site' ? 'focus' : 'site'; ui.applyAll(); } }, ui.legendScope === 'site' ? 'selection' : 'whole site') : null), h('span', {}, `${m2(ui, total)} m²`)));
  const ul = h('ul', { class: 'cl' });
  for (const c of lg.classes) { const a = inBeds ? (inBeds.get(c.classId) || { areaM2: 0 }).areaM2 : c.areaM2; if (!(a > 0) && lg.classes.length > 6) continue; put(ul, h('li', { 'data-class': c.classId, class: a > 0 ? '' : 'absent', title: c.conditions.map((k) => k.label).join(' · ') }, h('i', { class: 'sw' + (c.hasUnknown ? ' unk' : ''), style: `background-color:${classColor(c.number)}` }), h('b', {}, c.classId), h('span', {}, c.label), h('span', { class: 'num' }, a > 0 ? `${m2(ui, a)} m²` : '—'), h('span', { class: 'num' }, a > 0 && total ? pct(a / total) + ' %' : ''))); }
  put(box, ul);
  const d = SUN_DAYS.find((q) => q[0] === ws.day)[1], vv = SUN_VARIANTS.find((q) => q[0] === ws.variant)[1], soil = Object.values(lg.soilNotInRule).filter((s) => s.knownFraction < 1).map((s) => s.label.toLowerCase());
  const note = `${ws.rule.day ? `Sun: potential direct sun on ${d}, ${vv.toLowerCase()}. ` : ''}Classes group 1 m cells with like conditions; they are not a suitability rating and the limits are working limits.${lg.classes.some((c) => c.hasUnknown) ? ' Hatched: a condition of the rule is unknown.' : ''}${soil.length ? ` Unknown here: ${soil.join(', ')}.` : ''}`;
  put(box, h('small', {}, note)); box.title = note; return box;
}
export function inspectRows(ui, q, t, row) {
  if (ui.S.step === 'site' && !ui.vis().classes) return;
  const ws = ui.ws, r = ws.queryAt(q.x, q.y), c = r.cell;
  if (c) { t.append(row('Cell', `${c.cellId.slice(2).replace('.', ' · ')}`, { status: 'calculated' }, `column · row of the 1 m grid; ${ui.fmt(c.areaM2, 2)} m² of it is plantable (${pct(c.coverage)} %). Sampled at ${c.sampleMethod === 'cell centre' ? 'its centre' : 'a point inside its plantable part'}. Values above are exact for the clicked point.`),
    row('Class', `${c.classId} · ${c.classLabel}`, { status: 'calculated' }, `${SCHEMES[ws.scheme].label} · rule ${ws.ruleVersion.slice(5)} · scenario ${ws.scenario.kind === 'demo' ? 'Vancouver demo (assumed values)' : 'observed data'}. Not a suitability rating.`));
    for (const f of ws.fields) { const v = c.custom ? c.custom[f.fieldId] : null; t.append(row(f.label, v === null || v === undefined ? '—' : `${v}${f.type === 'number' && f.unit ? ' ' + f.unit : ''}`, { status: v === null || v === undefined ? 'unknown' : 'user_defined' }, v === null || v === undefined ? 'your field: no value stated here' : `your field · ${c.customEvidence[f.fieldId].split(':')[1]}`)); } }
  else t.append(row('Cell', '—', { status: 'calculated' }, 'not on the plantable area: no cell here'));
  if (r.bed) { const o = ws.getBedOverlay(r.bed.bedId, { fragments: false }); t.append(row('Bed', r.bed.name, { status: 'user_defined' }, `${ui.fmt(o.areaM2, 1)} m² · ${o.byClass.map((k) => `${k.classId} ${ui.fmt(k.areaM2, 1)} m²`).join(' · ')}`)); }
}
export function layerRows(ui, el) {
  const h = ui.h, V = ui.vis(), S = ui.S;
  put(el, h('h2', {}, 'Design', Object.keys(S.dl || {}).length ? h('button', { class: 'link', onclick: () => { S.dl = {}; ui.applyAll(); } }, 'as the step') : null));
  const g = h('div', { class: 'grid' });
  for (const [id, label, tip] of [['classes', 'Classes', 'Environmental classes of the 1 m cells'], ['grid', 'Cell grid', 'Cell edges; they appear when you zoom in'], ['beds', 'Beds', 'Planting beds'], ['overlay', 'Overlay', 'Beds divided by environmental class']]) put(g, h('label', { class: 'chk', title: tip }, h('input', { type: 'checkbox', 'data-design-layer': id, checked: V[id], onchange: (e) => { S.dl = { ...(S.dl || {}), [id]: e.target.checked }; ui.applyAll(); } }), label));
  put(el, g);
}
export { FIELD_TYPES };
