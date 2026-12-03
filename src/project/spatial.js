// R3.1 · 02 SPATIAL DESIGN, what the three peer states add to the existing tools.
//   Beds        the drawing tools as one floating row above the drawing, in groups (make · change · history)
//   Zones       read only: the current classification inside the beds. Rules are edited in Conditions.
// The tools themselves are the ones of Phase 02 (ui.go, ui.propose, ws.tools): nothing is re-implemented here.
import { icon } from '../design/panels.js';
import { SCHEMES } from '../design/cells.js';

const arrow = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', 'M4 2.5l8 5.2-3.6.9-1.5 3.6z'); s.append(p); return s; };
export function renderBedBar(ui) {
  const el = ui.bedbar, h = ui.h, S = ui.S, on = S.step === 'beds' && !S.zones && S.view !== 'section' && !ui.intro.open && ui.app.dataset.ui !== '0';
  el.hidden = !on; if (!on) { el.replaceChildren(); return; }
  const ws = ui.ws, sb = ui.bed(), mode = ui.mode, busy = !!ui.proposal;
  const b = (id, label, ic, { on: fn, pressed = null, disabled = false, tip = '', key = '' } = {}) => h('button', { 'data-bedtool': id, 'aria-pressed': pressed === null ? null : String(!!pressed), disabled: disabled || busy || null, title: tip + (key ? ` (${key})` : ''), onclick: fn }, ic === 'select' ? arrow() : ic ? icon(ic) : null, h('span', {}, label));
  const group = (name, ...kids) => h('div', { class: 'toolgroup', role: 'group', 'aria-label': name, 'data-toolgroup': name }, kids.filter(Boolean));
  const draw = (shape) => () => ui.go('DRAW', { shape }), need = sb ? '' : 'Select a bed first. ';
  el.replaceChildren(
    group('Select', b('select', 'Select', 'select', { on: () => { if (mode !== 'idle' && mode !== 'bed') ui.go('ESC'); else ui.refresh(); }, pressed: mode === 'idle' || mode === 'bed', tip: 'Click a bed to select it; click a lawn to focus it', key: 'Esc' })),
    h('i', { class: 'tooldivider', 'aria-hidden': 'true' }),
    group('New bed', b('whole', 'Whole bed', 'whole', { on: () => ui.useWhole(), pressed: mode === 'whole', tip: S.sel.length ? `Make ${ui.focusLabel()} one bed` : 'Click a plantable area: all of it becomes one bed', key: 'W' }),
      b('polygon', 'Polygon', 'polygon', { on: draw('polygon'), pressed: mode === 'draw' && ui.shape === 'polygon', tip: 'Click corners; Enter closes', key: 'P' }),
      b('curve', 'Curve', null, { disabled: true, tip: 'Curved outlines are not in this build. Freehand draws a smoothed outline instead.' }),
      b('freehand', 'Freehand', 'freehand', { on: draw('freehand'), pressed: mode === 'draw' && ui.shape === 'freehand', tip: 'Press, draw around the area, release', key: 'D' }),
      b('brush', 'Brush', 'brush', { on: draw('brush'), pressed: mode === 'draw' && ui.shape === 'brush', tip: 'Paint the bed with a round brush', key: 'B' })),
    h('i', { class: 'tooldivider', 'aria-hidden': 'true' }),
    group('Change the selected bed', b('edit', 'Edit', 'edit', { on: () => ui.go('EDIT'), pressed: mode === 'edit', disabled: !sb, tip: need + 'Move, add and remove corners', key: 'E' }),
      b('add', 'Add', 'add', { on: () => ui.go('ADD'), pressed: mode === 'add', disabled: !sb, tip: need + 'Join a shape to this bed', key: 'A' }),
      b('cut', 'Trim', 'cut', { on: () => ui.go('CUT'), pressed: mode === 'cut', disabled: !sb, tip: need + 'Cut a notch or a hole out of this bed', key: 'C' }),
      b('split', 'Split', 'split', { on: () => ui.go('SPLIT'), pressed: mode === 'split', disabled: !sb, tip: need + 'Cut this bed in two along a line', key: 'X' }),
      b('erase', 'Erase', 'erase', { on: () => ui.go('ERASE'), pressed: mode === 'erase', disabled: !sb, tip: need + 'Rub parts of this bed away' })),
    h('i', { class: 'tooldivider', 'aria-hidden': 'true' }),
    group('History', b('undo', 'Undo', 'undo', { on: () => ui.undo(), disabled: !ws.undoStack.length, tip: ws.undoStack.length ? `Undo: ${ws.undoStack[ws.undoStack.length - 1].label}` : 'Nothing to undo', key: '⌘Z' }),
      b('redo', 'Redo', 'redo', { on: () => ui.redo(), disabled: !ws.redoStack.length, tip: 'Redo', key: '⇧⌘Z' }),
      ws.beds.length ? b('clear', 'Clear beds', null, { on: () => clearBeds(ui), tip: 'Remove every bed. Conditions and their classification stay as they are; this can be undone.' }) : null));
}
// Clearing beds removes drawn design areas only. The analysis domain, the condition layers and the rule are not touched.
export function clearBeds(ui) { const n = ui.ws.beds.length; if (!n) return; ui.ws.tools.clear(); ui.project.note('spatial', `${n} bed${n === 1 ? '' : 's'} cleared; conditions kept`); ui.hint(`${n} bed${n === 1 ? '' : 's'} removed. Conditions and classification are unchanged; Zones are empty until a bed exists.`, 'info', { label: 'Undo', run: () => ui.undo() }); }

// the left panel in Zones: what the view is, which classification it reads, the way back to its rules
export function zonesPanel(ui, el) {
  const h = ui.h, ws = ui.ws, n = ws.beds.length;
  el.append(...[h('p', { class: 'lead', 'data-zones-lead': '' }, h('b', {}, 'Zones are derived.'), ' Each bed is read by the classes of the current classification that lie inside it: Conditions ∩ Beds. Nothing is drawn or stored here.'),
    h('h3', {}, 'Classification', h('small', {}, 'read here, edited in Conditions')),
    h('div', { class: 'chips', role: 'group', 'aria-label': 'Classification read by the zones', 'data-zones-scheme': '' }, ['habitat', 'light', 'spatial', ...(ws.scheme === 'custom' ? ['custom'] : [])].map((id) => h('button', { class: 'chipbtn2', 'aria-pressed': String(ws.scheme === id), 'data-scheme': id, title: SCHEMES[id].hint, onclick: () => { if (ws.scheme !== id) ui.setScheme(id); } }, SCHEMES[id].label))),
    h('p', { class: 'note' }, 'Choosing another classification re-reads the same beds; no bed changes.'),
    h('div', { class: 'acts wrap' }, h('button', { class: 'btn', 'data-zones-rules': '', onclick: () => ui.openTool('classify') }, 'Edit rules in Conditions'), h('button', { class: 'btn', 'data-zones-beds': '', onclick: () => ui.setSpatialMode('beds') }, n ? 'Edit beds' : 'Draw a bed')),
    n ? null : h('p', { class: 'note warn', 'data-zones-empty': '' }, 'No bed yet, so there is no zone. Conditions are complete without beds and can be read in Conditions.')].filter(Boolean));
}
// the beds that hold a class, for the Inspector: [{ bed, areaM2, share }]
export function bedsOfClass(ui, classId) { const out = []; for (const b of ui.ws.beds) { const o = ui.ws.getBedOverlay(b.bedId, { fragments: false }), z = o.byClass.find((k) => k.classId === classId); if (z) out.push({ bed: b, areaM2: z.areaM2, share: z.share }); } return out.sort((a, c) => c.areaM2 - a.areaM2); }
