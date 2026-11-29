// Phase 02 interface panels: the workflow strip, the one panel of the current step, the proposal bar, the class
// legend, the cell rows of the inspector and the design rows of the Layers panel. DOM only; no calculation.
import { STEPS, TOOLS } from './ui.js';
import { SOIL_INPUTS, EVIDENCE_KINDS } from './workspace.js';
import { AXES, classColor } from './cells.js';
import { readConditionsCsv, readConditionsGeoJson, readBedsGeoJson, CRS_OPTIONS } from './importers.js';
import { vertexCount, toMP } from './geomops.js';
import { SUN_DAYS, SUN_VARIANTS } from '../site/style.js';

const pct = (v) => (v >= 0.995 ? '100' : v > 0 && v < 0.005 ? '<1' : String(Math.round(v * 100)));
const m2 = (ui, v) => ui.fmt(v, v < 10 ? 2 : v < 100 ? 1 : 0);
const secOf = (ui, ids) => [...new Set(ids.map((id) => 'S' + ui.model.byId.get(id).sectionId.slice(-1)))].join(' + ');
const valText = (layer, v) => (layer === 'soilPH' ? 'pH ' + v : layer.endsWith('effectiveDepthM') ? v + ' m deep' : layer.endsWith('organicMatterPct') ? v + ' % organic matter' : String(v));
const readFile = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsText(file); });

// ---------------------------------------------------------------- workflow strip
export function renderFlow(ui) {
  const h = ui.h, S = ui.S, n = ui.ws.beds.length, recs = ui.ws.scenario.records.filter((r) => r.level === 'user').length;
  ui.flow.replaceChildren(...STEPS.map(([id, label], i) => h('button', { 'data-step': id, 'aria-current': S.step === id ? 'step' : null, title: ['The existing site as it is', 'Environmental cells and classes; add what you know about the soil', 'Draw your planting beds on the lawn', 'Beds cut by environmental class: numbers, areas, export'][i], onclick: () => ui.setStep(id) },
    h('i', {}, '0' + (i + 1)), label, id === 'beds' && n ? h('b', {}, String(n)) : null, id === 'conditions' && (recs || ui.ws.activeScenarioId !== 'observed') ? h('b', { class: ui.ws.activeScenarioId !== 'observed' ? 'demo' : '' }, ui.ws.activeScenarioId !== 'observed' ? 'demo' : String(recs)) : null)));
}

// ---------------------------------------------------------------- the step panel
export function renderPanel(ui) {
  const el = ui.panel, step = ui.S.step, h = ui.h; const keep = el.scrollTop;
  if (step === 'site' || ui.S.view === 'section') { el.hidden = true; el.replaceChildren(); return; }
  el.hidden = false; el.dataset.step = step; el.classList.toggle('min', !!ui.panelHidden);
  const title = STEPS.find((s) => s[0] === step)[1], head = h('header', {}, h('h2', {}, title), h('span', { class: 'scope', title: 'The working extent. Pick it in the bar at the bottom or by clicking a lawn.' }, ui.scopeLabel()), h('button', { class: 'x', 'aria-label': ui.panelHidden ? 'Open panel' : 'Minimise panel', 'data-panel-toggle': '', onclick: () => { ui.panelHidden = !ui.panelHidden; ui.refresh(); } }, ui.panelHidden ? '+' : '–'));
  const body = h('div', { class: 'body' });
  if (!ui.panelHidden) { if (step === 'conditions') conditions(ui, body); else if (step === 'beds') beds(ui, body); else overlay(ui, body); }
  el.replaceChildren(...[head, ui.msg && !ui.panelHidden ? h('p', { class: 'msg ' + ui.msg.kind, role: 'status', 'data-msg': '' }, ui.msg.text) : null, body].filter(Boolean));
  el.scrollTop = keep;
}
const seg = (ui, items, cur, on, attr) => ui.h('div', { class: 'seg', role: 'group' }, items.map(([id, label, tip]) => ui.h('button', { 'aria-pressed': String(cur === id), [attr]: id, title: tip || null, onclick: () => on(id) }, label)));

function conditions(ui, el) {
  const h = ui.h, ws = ui.ws, ids = ui.scopeIds(), sc = ws.scenario, f = ui.form, cov = ws.coverage(ids), lg = ws.getClassLegend(ids);
  // scenario
  el.append(h('h3', {}, 'Scenario'), seg(ui, Object.values(ws.scenarios).map((s) => [s.id, s.kind === 'demo' ? 'Vancouver demo' : 'Observed data', s.description]), ws.activeScenarioId, (id) => { f.preview = null; ws.setScenario(id); }, 'data-scenario'),
    h('p', { class: 'note' + (sc.assumption ? ' warn' : '') }, sc.assumption ? 'An experiment you switched on. Texture is the regional description of the upland soil group; pH 6.5 and “moist” are trial values. Not a measurement of these lawns.' : 'Only what is documented for this site. Soil stays unknown until someone records it.'));
  // what is known
  const known = h('ul', { class: 'known', 'data-coverage': '' });
  for (const s of SOIL_INPUTS.slice(0, 5)) { const L = cov.layers[s.layer], k = Object.keys(L.byEvidenceM2); known.append(h('li', { 'data-layer': s.layer, title: k.length ? k.map((x) => `${x} ${m2(ui, L.byEvidenceM2[x])} m²`).join(', ') : 'no value' }, h('span', {}, s.label), h('i', {}, h('u', { style: `width:${L.knownFraction * 100}%`, class: sc.assumption && k.every((x) => x !== 'measurement' && x !== 'observation') ? 'assumed' : '' })), h('b', { class: L.knownFraction ? '' : 'null' }, L.knownFraction ? pct(L.knownFraction) + ' %' : 'unknown'))); }
  el.append(h('h3', {}, 'Soil known', h('small', {}, `${m2(ui, cov.areaM2)} m² · ${cov.cellCount} cells`)), known);
  // rule
  const rule = ws.rule, box = h('div', { class: 'rule' }), setAxes = (axes) => { try { ws.setRule({ axes }); ui.say(null); } catch (e) { ui.say(e.message, 'warn'); ui.refresh(); } };
  for (const [field, def] of Object.entries(AXES)) {
    const a = rule.axes.find((x) => x.field === field), others = rule.axes.filter((x) => x.field !== field);
    const row = h('div', { class: 'axis' }, h('label', { class: 'chk' }, h('input', { type: 'checkbox', 'data-axis': field, checked: !!a, disabled: !!a && rule.axes.length === 1, onchange: (e) => setAxes(e.target.checked ? [...rule.axes, { field }] : others) }), def.label));
    if (a && def.type === 'number') row.append(h('span', { class: 'lim' }, 'split at ', h('input', { type: 'text', inputmode: 'decimal', 'data-breaks': field, value: a.breaks.join(', '), 'aria-label': def.label + ' limits', title: 'One or more limits, separated by commas. A value equal to a limit belongs to the upper group.', onchange: (e) => setAxes(rule.axes.map((x) => (x.field === field ? { field, breaks: e.target.value.split(/[,;\s]+/).filter(Boolean).map(Number) } : x))) }), def.unit ? ' ' + def.unit : ''));
    box.append(row);
    if (a && field === 'sunExposure') box.append(h('div', { class: 'axis sub' }, sel(ui, SUN_DAYS, ui.S.day, (v) => { ui.S.day = v; ui.applyAll(); }, 'cday'), sel(ui, SUN_VARIANTS, ui.S.variant, (v) => { ui.S.variant = v; ui.applyAll(); }, 'cvariant')));
  }
  el.append(h('h3', {}, 'Classify by', h('small', { 'data-class-count': '' }, `${lg.classCount} class${lg.classCount === 1 ? '' : 'es'}`)), box, h('p', { class: 'note' }, 'Working limits for sorting cells, not plant thresholds. A missing value is its own group.'));
  // add a condition
  const add = h('div', { class: 'cond' }), rowIn = (label, node) => h('label', { class: 'fld' }, h('span', {}, label), node), put = (k, v) => { if (v === '' || v == null) delete f.values[k]; else f.values[k] = v; f.preview = null; };
  add.append(h('div', { class: 'where' }, h('label', { class: 'chk' }, h('input', { type: 'radio', name: 'where', 'data-where': 'selection', checked: f.where !== 'draw', onchange: () => { f.where = 'selection'; f.preview = null; ui.areaDraw = false; ui.refresh(); } }), ui.scopeLabel()),
    h('label', { class: 'chk' }, h('input', { type: 'radio', name: 'where', 'data-where': 'draw', checked: f.where === 'draw', onchange: () => ui.startAreaDraw() }), f.geometry ? 'Drawn area' : 'Draw an area'), f.where === 'draw' ? h('button', { class: 'link', 'data-redraw': '', onclick: () => ui.startAreaDraw() }, f.geometry ? 'redraw' : ui.areaDraw ? 'click corners on the plan…' : 'draw') : null));
  const grid = h('div', { class: 'fields' });
  for (const s of SOIL_INPUTS.slice(0, 5)) {
    const cur = f.values[s.layer] ?? '';
    grid.append(rowIn(s.label + (s.unit === 'm' ? ' (m)' : ''), s.type === 'category' ? sel(ui, [['', '—'], ...s.values.map((v) => [v, v])], cur, (v) => { put(s.layer, v); ui.refresh(); }, 'f-' + s.key)
      : s.type === 'number' ? h('input', { type: 'text', inputmode: 'decimal', 'data-f': s.key, value: cur, placeholder: '—', oninput: (e) => put(s.layer, e.target.value.trim()) })
        : h('input', { type: 'text', 'data-f': s.key, value: cur, placeholder: '—', list: 'dl-' + s.key, oninput: (e) => put(s.layer, e.target.value.trim()) })));
    if (s.suggestions) grid.append(h('datalist', { id: 'dl-' + s.key }, s.suggestions.map((v) => h('option', { value: v }))));
  }
  add.append(grid, h('div', { class: 'fields ev' }, rowIn('Evidence', sel(ui, ['observation', 'measurement', 'assumption'].map((k) => [k, EVIDENCE_KINDS[k].label]), f.kind, (v) => { f.kind = v; f.preview = null; ui.refresh(); }, 'f-kind')), rowIn('Date', h('input', { type: 'date', 'data-f': 'date', value: f.date, max: ws.today, oninput: (e) => { f.date = e.target.value; f.preview = null; } })),
    rowIn(f.kind === 'measurement' ? 'Method (required)' : 'Method / source', h('input', { type: 'text', 'data-f': 'method', value: f.method, placeholder: f.kind === 'measurement' ? 'instrument, lab, depth' : 'how you know', oninput: (e) => { f.method = e.target.value; f.preview = null; } })), rowIn('Observed when', h('input', { type: 'text', 'data-f': 'period', value: f.period, placeholder: 'e.g. after rain, August', oninput: (e) => { f.period = e.target.value; } }))));
  const pv = f.preview;
  if (pv && !pv.ok) add.append(h('p', { class: 'msg warn', 'data-preview-error': '' }, pv.errors.map((e) => e.message).join(' ')));
  if (pv && pv.ok) {
    const lines = Object.entries(pv.changes).map(([layer, c]) => h('li', {}, h('b', {}, c.label), ' ', Object.entries(c.from).map(([k, a]) => `${k} ${m2(ui, a)} m²`).join(', '), ' → ', h('b', {}, String(c.to)), c.changedM2 ? '' : ' (no change)'));
    add.append(h('div', { class: 'pv', 'data-preview': '' }, h('div', {}, h('b', {}, `${pv.cells} cells · ${m2(ui, pv.cellAreaM2)} m²`), pv.draft.drawn ? h('small', {}, ` drawn ${m2(ui, pv.areaM2)} m²${pv.clippedM2 > 0.01 ? `, ${m2(ui, pv.clippedM2)} m² off the lawn left out` : ''}; a cell changes when its sample point is inside`) : null), h('ul', {}, lines),
      h('small', {}, Object.entries(pv.coverageAfter).map(([l, c]) => `${SOIL_INPUTS.find((s) => s.layer === l).label} known on ${pct(c.before)} → ${pct(c.after)} % of the plantable area`).join(' · ')),
      pv.conflicts.length ? h('p', { class: 'msg warn', 'data-conflict': '' }, `Differs from ${pv.conflicts.map((c) => `${c.recordId} (${c.label} ${c.theirValue}) on ${m2(ui, c.areaM2)} m²`).join(', ')}. If you apply, the new value takes precedence there and the earlier record is kept.`) : null,
      h('div', { class: 'acts' }, h('button', { class: 'btn pri', 'data-apply': '', onclick: () => ui.applyCondition(pv.conflicts.length > 0) }, pv.conflicts.length ? 'Apply over the earlier record' : 'Apply'), h('button', { class: 'btn', 'data-cancel-preview': '', onclick: () => { f.preview = null; ui.refresh(); } }, 'Cancel'))));
  } else add.append(h('div', { class: 'acts' }, h('button', { class: 'btn', 'data-preview-btn': '', onclick: () => ui.previewCondition() }, 'Preview')));
  el.append(h('h3', {}, 'Add what you know', h('button', { class: 'link', 'data-form-toggle': '', 'aria-expanded': String(!!f.open), onclick: () => { f.open = !f.open; if (!f.open) { f.preview = null; ui.areaDraw = false; } ui.refresh(); } }, f.open ? 'close' : 'open')), f.open || pv ? add : h('p', { class: 'note' }, 'Moisture, pH, texture, drainage or soil depth for the working extent or an area you draw. You see what changes before it is applied.'));
  // records
  const recs = sc.records, list = h('ul', { class: 'recs', 'data-records': '' });
  for (const r of recs) list.append(h('li', { 'data-record': r.id, class: r.level }, h('div', {}, h('b', {}, Object.entries(r.values).map(([l, v]) => valText(l, v)).join(' · ')), h('span', { class: 'st ' + r.evidence.status }, r.evidence.kind)),
    h('small', {}, r.level === 'base' ? 'scenario value · all plantable areas' : `${r.id} · ${r.cells} cells · ${m2(ui, r.cellAreaM2)} m² · ${r.extent ? secOf(ui, r.extent.ids) : 'drawn area'} · ${r.evidence.date}${r.evidence.method ? ' · ' + r.evidence.method : ''}${r.overrides && r.overrides.length ? ' · over ' + r.overrides.map((o) => o.recordId).join(', ') : ''}`),
    r.level === 'user' ? h('button', { class: 'link', 'data-remove-record': r.id, onclick: () => { ws.removeRecord(r.id); } }, 'remove') : null));
  for (const p of sc.points) list.append(h('li', { 'data-point': p.id, class: 'point' }, h('div', {}, h('b', {}, Object.entries(p.values).map(([l, v]) => valText(l, v)).join(' · ')), h('span', { class: 'st ' + (EVIDENCE_KINDS[p.evidence.kind] || {}).status }, 'point')),
    h('small', {}, `${p.id} · x ${ui.fmt(p.x)} y ${ui.fmt(p.y)} · ${p.frameworkId || 'not on a plantable lawn'} · ${p.appliedAs ? 'applied as ' + p.appliedAs : 'changes no cell yet'}`),
    !p.appliedAs && p.cellId ? h('span', { class: 'row' }, h('button', { class: 'link', 'data-point-cell': p.id, onclick: () => { try { f.preview = ws.previewRecord(ws.pointDraft(p.id, 'cell')); } catch (e) { ui.say(e.message, 'warn'); } ui.refresh(); } }, 'use for its cell'), h('button', { class: 'link', 'data-point-piece': p.id, onclick: () => { try { f.preview = ws.previewRecord(ws.pointDraft(p.id, 'piece')); } catch (e) { ui.say(e.message, 'warn'); } ui.refresh(); } }, 'for its lawn piece'), h('button', { class: 'link', onclick: () => ws.removePoint(p.id) }, 'remove')) : h('button', { class: 'link', onclick: () => ws.removePoint(p.id) }, 'remove')));
  if (recs.length || sc.points.length) el.append(h('h3', {}, 'Records', recs.some((r) => r.level === 'user') || sc.points.length ? h('button', { class: 'link', 'data-reset-conditions': '', onclick: () => ws.resetScenario() }, 'remove all mine') : null), list);
  // import
  const imp = ui.imp, pick = (kind) => h('label', { class: 'btn file' }, kind === 'csv' ? 'CSV…' : 'GeoJSON…', h('input', { type: 'file', accept: kind === 'csv' ? '.csv,text/csv' : '.json,.geojson,application/geo+json', 'data-import': kind, onchange: async (e) => { const file = e.target.files[0]; if (!file) return; const text = await readFile(file); importText(ui, kind, text, file.name); } }));
  el.append(h('h3', {}, 'Import', h('small', {}, h('a', { href: 'docs/phase-02/templates/conditions-template.csv', download: '' }, 'CSV template'), ' · ', h('a', { href: 'docs/phase-02/templates/conditions-template.geojson', download: '' }, 'GeoJSON'))), h('div', { class: 'acts' }, pick('csv'), pick('geojson')));
  if (imp) {
    const b = h('div', { class: 'pv imp', 'data-import-result': imp.ok ? 'ok' : 'error' }, h('div', {}, h('b', {}, imp.name), ' ', imp.ok ? `${imp.areas.length} area${imp.areas.length === 1 ? '' : 's'}, ${imp.points.length} point${imp.points.length === 1 ? '' : 's'}${imp.crs ? ' · ' + imp.crs : ''}` : 'not imported'));
    if (imp.needsCrs) b.append(h('label', { class: 'fld' }, h('span', {}, 'Coordinates are in'), sel(ui, [['', '— choose —'], ...CRS_OPTIONS], '', (v) => v && importText(ui, imp.kind, imp.text, imp.name, v), 'import-crs')));
    if (!imp.ok) b.append(h('ul', { class: 'errs' }, imp.errors.slice(0, 8).map((e) => h('li', {}, e.line ? h('b', {}, (typeof e.line === 'number' ? 'line ' : '') + e.line + ': ') : null, e.message)), imp.errors.length > 8 ? h('li', {}, `and ${imp.errors.length - 8} more`) : null));
    else { for (const w of imp.warnings) b.append(h('small', {}, w));
      b.append(h('ul', {}, imp.previews.map((p, i) => h('li', { class: p.ok ? '' : 'bad' }, p.ok ? `${Object.entries(p.draft.values).map(([l, v]) => valText(l, v)).join(' · ')} → ${p.cells} cells, ${m2(ui, p.cellAreaM2)} m²${p.conflicts.length ? ' · differs from ' + p.conflicts.map((c) => c.recordId).join(', ') : ''}` : `${imp.areas[i].line}: ${p.errors.map((e) => e.message).join(' ')}`))));
      const bad = imp.previews.some((p) => !p.ok);
      b.append(h('div', { class: 'acts' }, h('button', { class: 'btn pri', 'data-import-apply': '', disabled: bad, title: bad ? 'Correct the file: one of its records cannot be applied' : null, onclick: () => { ui._quiet = true; try { for (const p of imp.previews) ws.applyRecord(p, { acknowledgeConflicts: true }); if (imp.points.length) ws.addPoints(imp.points); ui.say(`${imp.name}: ${imp.previews.length} record(s) applied${imp.points.length ? `, ${imp.points.length} point(s) kept as points` : ''}.`); } catch (x) { ui.say(x.message, 'warn'); } ui._quiet = false; ui.imp = null; ui.applyAll(); } }, imp.previews.length ? `Apply ${imp.previews.length} record${imp.previews.length === 1 ? '' : 's'}${imp.points.length ? ' + points' : ''}` : 'Keep the points'), h('button', { class: 'btn', onclick: () => { ui.imp = null; ui.refresh(); } }, 'Cancel'))); }
    if (!imp.ok && !imp.needsCrs) b.append(h('div', { class: 'acts' }, h('button', { class: 'btn', onclick: () => { ui.imp = null; ui.refresh(); } }, 'Close')));
    el.append(b);
  }
}
export function importText(ui, kind, text, name, crs) {
  const r = kind === 'csv' ? readConditionsCsv(text, ui.model, { crs }) : readConditionsGeoJson(text, ui.model, { crs });
  ui.imp = { ...r, kind, text, name, previews: r.ok ? r.areas.map((a) => ui.ws.previewRecord(a)) : [] }; ui.refresh(); return ui.imp;
}
function sel(ui, options, value, on, name) { const s = ui.h('select', { 'data-sel': name, onchange: (e) => on(e.target.value) }); for (const [v, label] of options) s.append(ui.h('option', { value: v, selected: v === value }, label)); return s; }

function beds(ui, el) {
  const h = ui.h, ws = ui.ws, t = ui.tool, sb = ui.bed();
  const tools = h('div', { class: 'tools', role: 'toolbar', 'aria-label': 'Bed tools' }, TOOLS.map(([id, label, key, tip]) => h('button', { 'data-tool': id, 'aria-pressed': String(t === id), title: `${tip} (${key})`, onclick: () => ui.setTool(id) }, label)));
  el.append(tools);
  const opt = h('div', { class: 'opts' });
  if (t === 'polygon' || t === 'freehand' || t === 'brush') {
    const modes = [['new', 'New bed', 'The shape becomes a bed of its own'], ['add', 'Add to bed', 'The shape is joined to the selected bed'], ...(t === 'brush' ? [] : [['cut', 'Cut from bed', 'The shape is cut out of the selected bed: a notch or a hole']])];
    const cur = sb ? (t === 'brush' && ui.mode === 'cut' ? 'add' : ui.mode) : 'new';
    opt.append(h('div', { class: 'optline' }, seg(ui, sb ? modes : modes.slice(0, 1), cur, (id) => { ui.mode = id; ui.refresh(); }, 'data-mode'), sb ? h('small', {}, `→ ${sb.name}`) : h('small', {}, 'select a bed to add to or cut from it')));
  }
  if (t === 'brush' || t === 'erase') opt.append(h('label', { class: 'fld range' }, h('span', {}, `Radius ${ui.fmt(ui.brushR, 2)} m`), h('input', { type: 'range', min: 0.25, max: 4, step: 0.25, value: ui.brushR, 'data-brush-r': '', 'aria-label': 'Brush radius in metres', oninput: (e) => { ui.brushR = +e.target.value; e.target.previousSibling.textContent = `Radius ${ui.fmt(ui.brushR, 2)} m`; ui.drawEdit(); } })));
  if (t === 'freehand') opt.append(h('label', { class: 'fld range' }, h('span', {}, `Simplify ${ui.fmt(ui.tolM, 2)} m`), h('input', { type: 'range', min: 0.05, max: 0.6, step: 0.05, value: ui.tolM, 'data-tol': '', 'aria-label': 'Simplification tolerance in metres', oninput: (e) => { ui.tolM = +e.target.value; e.target.previousSibling.textContent = `Simplify ${ui.fmt(ui.tolM, 2)} m`; } })));
  if (t === 'polygon' || t === 'select') opt.append(h('label', { class: 'chk' }, h('input', { type: 'checkbox', 'data-snap': '', checked: ui.snap, onchange: (e) => { ui.snap = e.target.checked; } }), 'Snap to lawn edges and bed corners'));
  const hint = { select: sb ? 'Drag a corner to move it, a midpoint to add one; right-click a corner to remove it. Delete removes the bed.' : 'Click a bed to select it. Drag to move the plan.', whole: 'Click a lawn piece: all of it becomes one bed.', polygon: 'Click corners. Click the first corner, double-click or press Enter to close. Backspace removes a corner, Esc cancels.',
    freehand: 'Press and draw around the area, release to close. The outline is simplified into corners you can edit.', brush: `Paint in metres. Paint stops at the lawn edge; what falls on paths is not painted. [ and ] change the radius.`, erase: sb ? `Rub parts of ${sb.name} away.` : 'Rub parts of any bed away. Select a bed to erase only from it.', split: 'Drag a line across the selected bed. The larger part keeps its name.' }[t];
  opt.append(h('p', { class: 'note', 'data-hint': '' }, hint + (ui.S.view === 'axo' && t !== 'select' ? ' Drawing works in the plan; press 2.' : '')));
  el.append(opt, h('div', { class: 'acts' }, h('button', { class: 'btn', 'data-undo': '', disabled: !ws.undoStack.length, title: 'Undo (⌘Z)', onclick: () => ui.undo() }, 'Undo'), h('button', { class: 'btn', 'data-redo': '', disabled: !ws.redoStack.length, title: 'Redo (⇧⌘Z)', onclick: () => ui.redo() }, 'Redo')));
  // list
  const list = h('ul', { class: 'beds', 'data-beds': '' }), total = ws.beds.reduce((a, b) => a + b.areaM2, 0), fw = ui.model.getDesignExtent('all').areaM2;
  for (const b of ws.beds) {
    const on = b.bedId === ui.selBed, parts = b.geometry.coordinates.length, holes = b.geometry.coordinates.reduce((a, p) => a + p.length - 1, 0);
    const li = h('li', { 'data-bed': b.bedId, class: on ? 'on' : '', onclick: (e) => { if (!e.target.closest('input, button')) ui.selectBed(on ? null : b.bedId); } },
      h('i', { class: 'sw' }), on ? h('input', { type: 'text', value: b.name, 'data-bed-name': b.bedId, 'aria-label': 'Bed name', onchange: (e) => { try { ws.tools.rename(b.bedId, e.target.value); } catch (x) { ui.say(x.message, 'warn'); ui.refresh(); } }, onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); } }) : h('b', {}, b.name),
      h('span', { class: 'num' }, `${m2(ui, b.areaM2)} m²`), h('small', {}, `${secOf(ui, b.frameworkIds)}${parts > 1 ? ` · ${parts} parts` : ''}${holes ? ` · ${holes} hole${holes > 1 ? 's' : ''}` : ''}${b.source.demo ? ' · sample' : ''}`),
      h('button', { class: 'x', 'aria-label': `Delete ${b.name}`, 'data-delete-bed': b.bedId, onclick: () => { ws.tools.remove(b.bedId); ui.say(`${b.name} deleted. Undo brings it back.`); ui.refresh(); } }, '×'));
    list.append(li);
    if (on) { const n = vertexCount(toMP(b.geometry));
      list.append(h('li', { class: 'sub' }, h('span', { class: 'cap2' }, 'Offset'), ...[-0.5, -0.25, 0.25, 0.5].map((d) => h('button', { class: 'link', 'data-offset': String(d), title: `${d > 0 ? 'Grow' : 'Shrink'} the outline by ${Math.abs(d)} m`, onclick: () => ui.propose({ type: 'buffer', bedId: b.bedId, distanceM: d }, { confirmClip: false }) }, (d > 0 ? '+' : '−') + Math.abs(d))), h('span', { class: 'cap2' }, 'm'),
        h('button', { class: 'link', 'data-simplify': '', title: 'Fewer corners, within 10 cm', onclick: () => ui.propose({ type: 'simplify', bedId: b.bedId, toleranceM: 0.1 }) }, `simplify (${n} corners)`), n > 260 ? h('small', {}, 'too many corners to drag: simplify first') : null)); }
  }
  el.append(h('h3', {}, 'Beds', h('small', { 'data-beds-total': '' }, ws.beds.length ? `${ws.beds.length} · ${m2(ui, total)} m² of ${ui.fmt(fw, 0)} m²` : 'none yet')), ws.beds.length ? list : h('p', { class: 'note', 'data-empty': '' }, 'Nothing is designed yet. Lawn without a bed stays lawn; nothing is planted automatically.'));
  el.append(h('div', { class: 'acts wrap' }, h('button', { class: 'btn', 'data-sample': '', title: 'Flowing bands along both long edges of the selected lawn piece (or of the largest lawn in Section 4), the middle left as lawn. A hypothetical layout to try the tools on.', onclick: () => ui.loadSample() }, 'Load editable sample'),
    h('label', { class: 'btn file', title: 'Polygon or MultiPolygon outlines; the file must state its coordinate system' }, 'Import outline…', h('input', { type: 'file', accept: '.json,.geojson', 'data-import-beds': '', onchange: async (e) => { const file = e.target.files[0]; if (!file) return; importBeds(ui, await readFile(file), file.name); } })),
    ws.beds.length ? h('button', { class: 'btn', 'data-clear-beds': '', onclick: () => { ws.tools.clear(); ui.say('All beds removed. Undo brings them back.'); ui.refresh(); } }, 'Clear beds') : null));
  if (ui.bedImp) el.append(h('div', { class: 'pv imp' }, h('b', {}, ui.bedImp.name), ' needs its coordinate system: ', sel(ui, [['', '— choose —'], ...CRS_OPTIONS], '', (v) => v && importBeds(ui, ui.bedImp.text, ui.bedImp.name, v), 'bed-import-crs')));
  el.append(h('p', { class: 'note' }, 'The sample is a hypothetical layout, not an existing UBC design. Beds hold no plants in this phase.'));
}
export function importBeds(ui, text, name, crs) {
  const r = readBedsGeoJson(text, ui.model, { crs }); ui.bedImp = null;
  if (r.needsCrs) { ui.bedImp = { text, name }; ui.refresh(); return r; }
  if (!r.ok) { ui.say(`${name} was not imported: ${r.errors.slice(0, 3).map((e) => (e.line ? e.line + ': ' : '') + e.message).join('; ')}`, 'warn'); ui.refresh(); return r; }
  let n = 0, skipped = 0; ui._quiet = true;
  for (const s of r.shapes) { const P = ui.ws.tools.preview({ type: 'createBed', geometry: s.geometry, name: s.name, method: 'import: ' + name }); if (P.errors.length || P.conflicts.length) { skipped++; continue; } ui.ws.tools.commit(P.id); n++; }
  ui._quiet = false; ui.say(`${name}: ${n} outline${n === 1 ? '' : 's'} imported${skipped ? `, ${skipped} left out (outside the plantable area or overlapping a bed)` : ''}.`, skipped ? 'warn' : 'info'); ui.applyAll(); return r;
}

function overlay(ui, el) {
  const h = ui.h, ws = ui.ws, S = ws.getOverlaySummary();
  if (!ws.beds.length) { el.append(h('p', { class: 'note', 'data-empty': '' }, 'No bed yet. Draw one in Beds; its area is then divided here by environmental class.'), h('div', { class: 'acts' }, h('button', { class: 'btn pri', onclick: () => ui.setStep('beds') }, 'Go to Beds'))); files(ui, el); return; }
  const id = ui.overlayBed && ws.beds.some((b) => b.bedId === ui.overlayBed) ? ui.overlayBed : ws.beds[0].bedId; ui.overlayBed = id;
  el.append(h('div', { class: 'chips', 'data-overlay-beds': '' }, ws.beds.map((b) => h('button', { 'aria-pressed': String(b.bedId === id), 'data-overlay-bed': b.bedId, onclick: () => { ui.overlayBed = b.bedId; ui.selBed = b.bedId; ui.refresh(); } }, b.name))));
  const o = ws.getBedOverlay(id, { fragments: false }), n = (f, d = 1) => (o.stats.numeric[f].mean == null ? '—' : `${ui.fmt(o.stats.numeric[f].mean, d)} (${ui.fmt(o.stats.numeric[f].min, d)}–${ui.fmt(o.stats.numeric[f].max, d)})`);
  el.append(h('h3', { 'data-overlay-title': '' }, o.name, h('small', {}, `${m2(ui, o.areaM2)} m² · ${o.classCount} class${o.classCount === 1 ? '' : 'es'}`)),
    h('div', { class: 'stack', 'data-stack': '' }, o.byClass.map((c) => h('i', { style: `flex:${c.areaM2};background:${c.color}`, title: `${c.classId} ${c.label}: ${m2(ui, c.areaM2)} m²` }, c.share > 0.09 ? c.classId : ''))),
    h('table', { class: 'cls', 'data-overlay-classes': '' }, o.byClass.map((c) => h('tr', { 'data-class': c.classId }, h('td', {}, h('i', { class: 'sw' + (c.hasUnknown ? ' unk' : ''), style: `background-color:${c.color}` }), h('b', {}, c.classId)), h('td', {}, c.label, c.contiguousParts > 1 ? h('small', {}, ` · ${c.contiguousParts} separate parts`) : null), h('td', { class: 'num' }, `${m2(ui, c.areaM2)} m²`), h('td', { class: 'num' }, pct(c.share) + ' %')))),
    h('p', { class: 'note ' + (o.closure.closed ? 'ok' : 'warn'), 'data-closure': o.closure.closed ? 'closed' : 'open' }, `${o.fragmentCount} cell fragments add up to ${ui.fmt(o.closure.fragmentAreaM2, 3)} m²; the bed is ${ui.fmt(o.closure.bedAreaM2, 3)} m². ${o.closure.closed ? 'They close.' : 'Not closed: difference ' + o.closure.differenceM2 + ' m².'} Cut cells count with their real part.`));
  const soil = SOIL_INPUTS.slice(0, 5).map((s) => { const st = s.type === 'number' ? o.stats.numeric[s.layer] : o.stats.category[s.layer]; return [s.label, st]; });
  el.append(h('table', { class: 'kv' }, h('tr', {}, h('td', {}, 'Sun'), h('td', {}, n('sunExposure') + ' h', h('small', {}, `${SUN_DAYS.find((d) => d[0] === ws.day)[1]}, ${SUN_VARIANTS.find((v) => v[0] === ws.variant)[1].toLowerCase()}; mean (min–max) by area`))), h('tr', {}, h('td', {}, 'Slope'), h('td', {}, n('slope') + ' %')), h('tr', {}, h('td', {}, 'Elevation'), h('td', {}, n('elevation', 2) + ' m')),
    h('tr', {}, h('td', {}, 'Under crowns'), h('td', {}, `${m2(ui, o.stats.underCrownAreaM2)} m²`)),
    h('tr', {}, h('td', {}, 'Soil'), h('td', { 'data-overlay-soil': '' }, soil.map(([label, st]) => h('div', { class: st.knownFraction ? '' : 'null' }, `${label}: `, st.knownFraction ? (st.valuesByAreaM2 ? Object.entries(st.valuesByAreaM2).map(([k, a]) => `${k} ${m2(ui, a)} m²`).join(', ') : `${ui.fmt(st.mean, 1)} (${ui.fmt(st.min, 1)}–${ui.fmt(st.max, 1)})`) : 'unknown', st.knownFraction > 0 && st.knownFraction < 1 ? ` · unknown ${m2(ui, st.unknownAreaM2)} m²` : ''))))));
  if (ws.beds.length > 1) el.append(h('h3', {}, 'All beds', h('small', {}, `${S.bedCount} · ${m2(ui, S.bedsAreaM2)} m²`)), h('table', { class: 'cls', 'data-overlay-all': '' }, S.byClass.map((c) => h('tr', {}, h('td', {}, h('i', { class: 'sw', style: `background-color:${c.color}` }), h('b', {}, c.classId)), h('td', {}, c.label), h('td', { class: 'num' }, `${m2(ui, c.areaM2)} m²`), h('td', { class: 'num' }, pct(c.share) + ' %')))));
  el.append(h('p', { class: 'note' }, `${m2(ui, S.undesignedAreaM2)} m² of the plantable area has no bed and stays lawn. Classes are not a suitability rating.`));
  files(ui, el);
}
function files(ui, el) {
  const h = ui.h, ws = ui.ws;
  el.append(h('h3', {}, 'Design context'), h('div', { class: 'acts wrap' }, h('button', { class: 'btn pri', 'data-export': '', title: 'One JSON file: frame, grid, scenario, rule, cells, beds, overlay. For the next phases and for saving your work.', onclick: () => ui.exportContext() }, 'Export JSON'),
    h('label', { class: 'btn file' }, 'Import…', h('input', { type: 'file', accept: '.json,application/json', 'data-import-context': '', onchange: async (e) => { const file = e.target.files[0]; if (file) ui.importContextText(await readFile(file)); } })),
    h('button', { class: 'btn', 'data-load-demo': '', title: 'A complete hypothetical example on the real site: the Vancouver demo scenario, one assumed wet patch, three sample beds and their overlay. It replaces the current design; undo brings yours back.', onclick: () => ui.loadDemo() }, 'Load demo design'),
    h('button', { class: 'btn', 'data-reset-design': '', title: 'Remove all beds and your condition records, back to the existing site. Can be undone until you reload.', onclick: () => { ws.resetAll(); ui.selBed = null; ui.say('Design reset to the existing site. Undo brings it back.'); ui.refresh(); } }, 'Reset design')),
    h('p', { class: 'note', 'data-saved': '' }, ws.storage ? 'Saved in this browser as you work (beds, your condition records, scenario, rule). Not uploaded anywhere. The site model is never changed.' : 'This window does not store the design: export it to keep it.'));
}

// ---------------------------------------------------------------- proposal bar
export function renderProposal(ui) {
  const el = ui.propbar, P = ui.proposal, h = ui.h; if (!P || ui.S.step !== 'beds') { el.hidden = true; el.replaceChildren(); return; }
  el.hidden = false; const cut = P.clipped && P.clipped.areaM2 > 0.01, conf = P.conflicts, sum = conf.reduce((a, c) => a + c.areaM2, 0), who = conf.map((c) => c.name).join(', '), tgt = P.target ? ui.bed(P.target) : null;
  const what = P.op === 'createBed' || P.op === 'wholePiece' || P.op === 'edgeBand' ? 'New bed' : tgt ? tgt.name : 'Bed';
  const text = h('div', { class: 'txt', 'data-proposal': P.op }, h('b', {}, `${what} · ${m2(ui, P.areaM2)} m²`), cut ? h('span', { 'data-cut': '' }, ` · ${m2(ui, P.clipped.areaM2)} m² lies off the plantable area and is cut off (hatched)`) : null, conf.length ? h('span', { class: 'warn', 'data-overlap': '' }, ` · overlaps ${who} by ${m2(ui, sum)} m²`) : null);
  const acts = h('div', { class: 'acts' });
  if (conf.length) acts.append(h('button', { class: 'btn pri', 'data-resolve': 'trim-new', title: `Keep ${who} as it is; this shape gives way`, onclick: () => ui.commit(P, 'trim-new') }, 'Trim this shape'), h('button', { class: 'btn', 'data-resolve': 'trim-existing', title: `This shape stays whole; ${who} gives way`, onclick: () => ui.commit(P, 'trim-existing') }, `Trim ${conf.length === 1 ? conf[0].name : 'the others'}`), h('button', { class: 'btn', 'data-resolve': 'merge', title: 'Join them into one bed', onclick: () => ui.commit(P, 'merge') }, 'Merge'));
  else acts.append(h('button', { class: 'btn pri', 'data-resolve': 'keep', onclick: () => ui.commit(P) }, `Keep ${m2(ui, P.areaM2)} m²`));
  acts.append(h('button', { class: 'btn', 'data-resolve': 'cancel', onclick: () => ui.cancelProposal() }, 'Cancel'));
  el.replaceChildren(text, acts);
}

// ---------------------------------------------------------------- legend, inspector, layers
export function legendBox(ui) {
  const V = ui.vis(); if (!(V.classes || V.overlay)) return null;
  const h = ui.h, ws = ui.ws, ids = ui.scopeIds(), lg = ws.getClassLegend(ids), box = h('div', { class: 'lg cls', 'data-legend': 'classes', 'data-partial': String(lg.partial) });
  const inBeds = V.overlay && !V.classes ? new Map(ws.getOverlaySummary().byClass.map((c) => [c.classId, c])) : null, total = inBeds ? ws.getOverlaySummary().bedsAreaM2 : lg.scope.areaM2;
  box.append(h('div', {}, h('b', {}, 'Environmental classes'), ' ', ws.scenario.assumption ? h('span', { class: 'st user_defined', title: ws.scenario.description }, 'demo scenario') : null, lg.partial ? h('span', { class: 'st unknown', title: 'Some conditions are unknown here, so this sorts the cells only by what is known' }, 'partial') : null),
    h('div', { class: 'ends' }, h('span', {}, inBeds ? 'inside the beds' : ui.scopeLabel()), h('span', {}, `${m2(ui, total)} m²`)));
  const ul = h('ul', { class: 'cl' });
  for (const c of lg.classes) { const a = inBeds ? (inBeds.get(c.classId) || { areaM2: 0 }).areaM2 : c.areaM2; ul.append(h('li', { 'data-class': c.classId, class: a > 0 ? '' : 'absent', title: c.conditions.map((k) => k.label).join(' · ') }, h('i', { class: 'sw' + (c.hasUnknown ? ' unk' : ''), style: `background-color:${classColor(c.number)}` }), h('b', {}, c.classId), h('span', {}, c.label), h('span', { class: 'num' }, a > 0 ? `${m2(ui, a)} m²` : '—'), h('span', { class: 'num' }, a > 0 && total ? pct(a / total) + ' %' : ''))); }
  box.append(ul);
  const d = SUN_DAYS.find((q) => q[0] === ws.day)[1], vv = SUN_VARIANTS.find((q) => q[0] === ws.variant)[1], soil = Object.values(lg.soilNotInRule).filter((s) => s.knownFraction < 1).map((s) => s.label.toLowerCase());
  const note = `${ws.rule.day ? `Sun: potential direct sun on ${d}, ${vv.toLowerCase()}. ` : ''}Classes group 1 m cells with like conditions; they are not a suitability rating and the limits are working limits.${lg.classes.some((c) => c.hasUnknown) ? ' Hatched: a condition of the rule is unknown.' : ''}${soil.length ? ` Not in the rule and unknown here: ${soil.join(', ')}.` : ''}`;
  box.append(h('small', {}, note)); box.title = note; return box;
}
export function inspectRows(ui, q, t, row) {
  if (ui.S.step === 'site' && !ui.vis().classes) return;
  const ws = ui.ws, r = ws.queryAt(q.x, q.y), c = r.cell;
  if (c) { t.append(row('Cell', `${c.cellId.slice(2).replace('.', ' · ')}`, { status: 'calculated' }, `column · row of the 1 m grid; ${ui.fmt(c.areaM2, 2)} m² of it is plantable (${pct(c.coverage)} %). Sampled at ${c.sampleMethod === 'cell centre' ? 'its centre' : 'a point inside its plantable part'}. Values above are exact for the clicked point.`),
    row('Class', `${c.classId} · ${c.classLabel}`, { status: 'calculated' }, `rule ${ws.ruleVersion.slice(5)} · scenario ${ws.scenario.kind === 'demo' ? 'Vancouver demo (assumed values)' : 'observed data'}. Not a suitability rating.`)); }
  else t.append(row('Cell', '—', { status: 'calculated' }, 'not on the plantable area: no cell here'));
  if (r.bed) { const o = ws.getBedOverlay(r.bed.bedId, { fragments: false }); t.append(row('Bed', r.bed.name, { status: 'user_defined' }, `${ui.fmt(o.areaM2, 1)} m² · ${o.byClass.map((k) => `${k.classId} ${ui.fmt(k.areaM2, 1)} m²`).join(' · ')}`)); }
}
export function layerRows(ui, el) {
  const h = ui.h, V = ui.vis(), S = ui.S;
  el.append(h('h2', {}, 'Design', Object.keys(S.dl || {}).length ? h('button', { class: 'link', onclick: () => { S.dl = {}; ui.applyAll(); } }, 'as the step') : null));
  const g = h('div', { class: 'grid' });
  for (const [id, label, tip] of [['classes', 'Classes', 'Environmental classes of the 1 m cells'], ['grid', 'Cell grid', 'Cell edges; they appear when you zoom in'], ['beds', 'Beds', 'Planting beds'], ['overlay', 'Overlay', 'Beds divided by environmental class']]) g.append(h('label', { class: 'chk', title: tip }, h('input', { type: 'checkbox', 'data-design-layer': id, checked: V[id], onchange: (e) => { S.dl = { ...(S.dl || {}), [id]: e.target.checked }; ui.applyAll(); } }), label));
  el.append(g);
}
