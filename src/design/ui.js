// Phase 02.1 workspace on the site canvas: the workflow strip (Site / Conditions / Beds / Overlay), selection of
// physical lawns, the drawing states, live geometric feedback, and the display of cells, classes, beds and overlay.
// It draws and edits; every number comes from DesignWorkspace (workspace.js), every site value from the site model,
// every mode change from the table in state.js, every automatic camera move from camera.js.
import { DesignWorkspace, DESIGN_API_VERSION, DESIGN_EXTENSION } from './workspace.js';
import { classColor, SCHEMES } from './cells.js';
import { toMP, fromMP, areaMP, union, intersection, difference, capsule, disc, freehandRing, closeRing, labelPoint, polyArea, vertexCount, ringSelfIntersections, hash8, bboxMP, bboxHit } from './geomops.js';
import { TOOL_SCHEMAS, proposalJSON } from './beds.js';
import { renderPanel, renderFlow, renderProposal, renderHint, renderSelectionBar, legendBox, inspectRows, layerRows } from './panels.js';
import { DesignCamera } from './camera.js';
import { nextBedMode, nextArea, decide, DRAWING_MODES, TARGET_MODES, SHAPES, BED_TABLE, STEP_CAMERA, COMMIT_POLICY } from './state.js';
import { AssistantTools, providerFromPage, assistantContext } from './assistant.js';

export const STEPS = [['site', 'Site'], ['conditions', 'Conditions'], ['beds', 'Beds'], ['overlay', 'Overlay']];
export const SHAPE_TOOLS = [['polygon', 'Polygon', 'P', 'Click corners; click the first corner or press Enter to close'], ['freehand', 'Freehand', 'D', 'Press, draw around the area, release'], ['brush', 'Brush', 'B', 'Paint with a round brush; [ and ] change its width']];
const PRESET = { site: { classes: false, grid: false, beds: true, overlay: false }, conditions: { classes: true, grid: true, beds: true, overlay: false }, beds: { classes: false, grid: false, beds: true, overlay: false }, overlay: { classes: false, grid: true, beds: true, overlay: true } };
const GRID_ZOOM = 9, ID_ZOOM = 34, LABEL_ZOOM = 2.2;      // px per metre: cell edges, cell ids, class numbers
const BED = { fill: '#A9C196', line: '#3F5A35', sel: '#D4573B' };
const todayLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function initDesign(ctx) { return new DesignUI(ctx); }

class DesignUI {
  constructor(ctx) {
    Object.assign(this, ctx);                              // model, scene, S, app, h, fmt, applyAll, setView, homeCamera, planAz, writeUrl, Q
    let storage = null; try { storage = this.Q.get('store') === '0' ? null : window.localStorage; } catch { storage = null; }
    this.ws = new DesignWorkspace(this.model, { storage, today: todayLocal(), scheme: 'habitat' });
    this.loadInfo = this.ws.load();
    this.mode = 'idle'; this.shape = 'freehand'; this.brushR = 1; this.tolM = 0.15; this.snap = true; this.selBed = null; this.session = null;
    this.draft = null; this.proposal = null; this.cursor = null; this.msg = null; this.area = 'off'; this.vdrag = null; this.drag = null;
    this.cond = { open: 'understand', entry: null, adv: false };
    this.form = { where: 'focus', geometry: null, values: {}, kind: 'observation', date: this.ws.today, method: '', period: '', preview: null };
    this.fieldForm = { label: '', type: 'category', unit: '', values: '', min: '', max: '', description: '', temporalContext: '', error: null };
    this.say2 = { conditions: '', beds: '' };              // what the user typed in the two Describe boxes (kept, never sent while no model is connected)
    this.more = false; this.ovAll = false; this.ovFiles = false; this.legendScope = 'focus';
    this.imp = null; this.overlayBed = null; this.labels = []; this.labelKey = ''; this.paintKey = '';
    this._dom(); this._bind();
    this.cam = new DesignCamera(this); this.provider = providerFromPage(); this.assistant = new AssistantTools(this.ws, { ui: () => this.assistantUi() });
    this.ws.setSun(this.S.day, this.S.variant);
    this.ws.on((type, d) => this._changed(type, d));
    this.api = this._api();
    const dv = this.model.doc.site.dataVersion || '1.0.0', foot = document.querySelector('#foot');
    if (foot) foot.append(' · ', this.h('a', { href: 'docs/phase-02/PLANTABLE_AUDIT.md', title: 'Site data version. 1.1 holds every central lawn panel whole, up to its paving edge; 1.0 is the Phase 01 record (?data=1.0).', 'data-site-data': dv }, 'Site data ' + dv.split('.').slice(0, 2).join('.')));
    if (this.loadInfo && this.loadInfo.migratedFrom) this.hint(`Your saved design was drawn on site data ${this.loadInfo.migratedFrom}. The plantable area now also holds the lawn beside the diagonal path and at the cairn; your beds are unchanged and the overlay was recomputed.`);
    else if (this.ws.upgradedScheme) this.hint('Classes now combine light and tree crowns (Habitat). Your beds are unchanged; the earlier one-limit sun rule is under Classification › Advanced.');
  }

  // ---------------------------------------------------------------- what is shown, what is in focus
  vis() { const p = PRESET[this.S.step] || PRESET.site, o = this.S.dl || {}, v = {}; for (const k of Object.keys(p)) v[k] = k in o ? !!o[k] : p[k]; if (this.S.view === 'section') return { classes: false, grid: false, beds: false, overlay: false }; return v; }
  theme() { const v = this.vis(); return v.classes || v.overlay ? 'analysis' : this.S.step === 'beds' ? 'design' : null; }
  allIds() { return this.model.candidates.map((c) => c.id); }
  // The selection is the focus: what the user is looking at. It scopes the figures of the legend and the panel; it never limits drawing.
  focusIds() { return this.S.sel.slice(); }
  scopeIds() { return this.S.sel.length && this.legendScope !== 'site' ? this.S.sel.slice() : this.allIds(); }
  scopeLabel() { return this.S.sel.length && this.legendScope !== 'site' ? this.ws.describeIds(this.S.sel) : 'Whole site'; }
  focusLabel() { return this.ws.describeIds(this.S.sel); }
  get areaDraw() { return this.area === 'drawing'; }
  // an operation is in progress: the camera does not move by itself and a step change first ends it
  busy() { return !!(this.drag || this.vdrag || (this.draft && ((this.draft.pts && this.draft.pts.length) || this.draft.mp)) || this.proposal); }
  drawing() { return this.S.view !== 'section' && ((this.S.step === 'beds' && DRAWING_MODES.includes(this.mode)) || (this.S.step === 'conditions' && this.areaDraw)); }
  activeTool() { const s = this.S.step, m = this.mode; if (s === 'conditions') return this.areaDraw ? 'area' : 'select'; if (s !== 'beds') return 'select'; return m === 'draw' || m === 'add' || m === 'cut' ? this.shape : m === 'split' || m === 'erase' || m === 'edit' || m === 'whole' ? m : 'select'; }
  bed(id = this.selBed) { return id ? this.ws.beds.find((b) => b.bedId === id) || null : null; }
  // the bed a shape drawn now would change, or null when it would make a new one
  targetBed() { const m = this.mode; if (TARGET_MODES.includes(m)) return this.bed(); if (m === 'draw' && this.shape === 'brush' && this.session) return this.bed(this.session.bedId); return null; }
  assistantUi() { return { step: this.S.step, focusIds: this.S.sel.slice(), activeBedId: this.selBed, mode: this.S.step === 'beds' ? this.mode : this.S.step === 'conditions' ? this.cond.open : null }; }

  // ---------------------------------------------------------------- steps and the camera that goes with them (state.js: STEP_CAMERA)
  setStep(step) {
    if (!STEPS.some((s) => s[0] === step) || step === this.S.step) return; const S = this.S, from = S.step, sc = this.scene;
    this.cancelDraft(); if (this.proposal) { this.ws.tools.cancel(this.proposal.id); this.proposal = null; } this.area = nextArea(this.area, 'LEAVE'); this.mode = nextBedMode(this.mode, 'LEAVE', { hasBed: !!this.bed() }); this.session = null; this.cam.pending = null;
    if (from === 'site') this.cam.stepCams.site = { cam: sc.getCamera(), view: S.view, moved: !!sc._userMoved };
    S.step = step; S.dl = {}; this.msg = null;
    if (step !== 'site') { S.inspect = null; if (S.layersOpen && innerWidth < 1200) S.layersOpen = false; }
    if (step === 'overlay') this.overlayBed = this.selBed || (this.overlayBed && this.bed(this.overlayBed) ? this.overlayBed : (this.ws.beds[0] && this.ws.beds[0].bedId) || null);
    if (step === 'site') { const k = this.cam.stepCams.site, view = (k && k.view) || 'axo'; S.view = view; S.viewUser = false; this.cam.target = null; this.applyAll(); if (k && k.moved) { sc.flyTo(k.cam); const t = setInterval(() => { if (!sc._tween) { clearInterval(t); sc._userMoved = true; } }, 60); } else sc.flyTo(this.homeCamera(view)); return; }
    if (from === 'site') { S.view = 'plan'; S.viewUser = false; this.applyAll(); this.cam.fit(S.sel.length ? { kind: 'ids', ids: S.sel.slice() } : { kind: 'site' }, { az: this.planAz(), el: 90 }); return; }
    this.applyAll();                                        // between Conditions, Beds and Overlay the view, the position and the scale stay as they are
  }
  // a drawing tool needs the plan: same place, same scale
  toPlan() { if (this.S.view === 'plan') return; const c = this.cam.sameSpot('plan', this.planAz()); this.S.view = 'plan'; this.cam.target = null; this.applyAll(); this.scene.flyTo(c, 380); }
  focus() { const t = this.S.sel.length ? { kind: 'ids', ids: this.S.sel.slice() } : { kind: 'site' }; if (this.S.step === 'site' && !this.S.sel.length) { this.cam.target = null; this.scene.flyTo(this.homeCamera()); return 'done'; } return this.cam.fit(t); }
  focusBed(id = this.selBed) { return id ? this.cam.fit({ kind: 'bed', bedId: id }) : 'none'; }
  backToSite() { if (this.S.step === 'site') { this.cam.target = null; this.scene.flyTo(this.homeCamera()); return; } this.cam.fit({ kind: 'site' }); }
  relayout() { return this.S.step !== 'site' || this.cam.target ? this.cam.relayout() : false; }

  // ---------------------------------------------------------------- selection of physical lawns (focus), and the working area (an explicit limit)
  pickLawn(candidateId, add) {
    const S = this.S, ids = this.ws.lawnIds([candidateId]), cur = new Set(S.sel), has = ids.every((i) => cur.has(i));
    if (add) { for (const i of ids) if (has) cur.delete(i); else cur.add(i); S.sel = this.allIds().filter((i) => cur.has(i)); } else if (!(has && cur.size === ids.length)) S.sel = ids;
    return S.sel;
  }
  selectAll() { this.S.sel = this.allIds(); this.S.inspect = null; this.applyAll(); }
  clearSelection() { this.S.sel = []; this.S.inspect = null; this.applyAll(); }
  limitToSelection() { if (!this.S.sel.length) return; const w = this.ws.setWorkArea(this.ws.workArea ? [...this.ws.workArea.ids, ...this.S.sel] : this.S.sel); this.hint(w ? `New shapes are now limited to ${this.ws.describeIds(w.ids)}. Lift the limit in the bar below at any time.` : 'The selection is the whole site: there is nothing to limit.'); this.applyAll(); }
  liftLimit() { this.ws.setWorkArea(null); this.hint('The limit is lifted: the whole plantable area can be designed.'); this.applyAll(); }

  // ---------------------------------------------------------------- modes of the Beds step (state.js: BED_TABLE)
  go(event, o = {}) {
    if (this.proposal) { if (event === 'ESC') this.cancelProposal(); return this.mode; }           // only resolve or cancel while a decision is open
    const prev = this.mode, next = nextBedMode(prev, event, { hasBed: !!this.bed(), continuous: o.continuous });
    if (next !== prev || event === 'DRAW' || o.shape) this.cancelDraft();
    if (o.shape && SHAPES.includes(o.shape)) this.shape = o.shape;
    if (next !== 'draw' || event === 'DRAW') this.session = null;
    this.mode = next;
    if (next !== prev && this.msg && this.msg.kind !== 'warn') this.msg = null;
    if (DRAWING_MODES.includes(next) && this.S.view !== 'plan' && this.S.view !== 'section') this.toPlan(); else this.refresh();
    if (!this.busy()) this.cam.flush();
    return next;
  }
  setShape(s) { if (!SHAPES.includes(s)) return; this.cancelDraft(); this.shape = s; if (s !== 'brush') this.session = null; this.refresh(); }
  hint(text, kind = 'info', action = null) { clearTimeout(this._ht); this.msg = text ? { text, kind, action } : null; if (text && kind === 'info') this._ht = setTimeout(() => { if (this.msg && this.msg.text === text) { this.msg = null; renderHint(this); } }, 6500); renderHint(this); }
  say(text, kind) { this.hint(text, kind); }
  refresh() { this.paint(); renderPanel(this); renderProposal(this); renderFlow(this); renderHint(this); renderSelectionBar(this); this._cursorStyle(); this.drawEdit(); }
  _cursorStyle() { this.app.dataset.draw = this.drawing() ? this.activeTool() : this.mode === 'whole' && this.S.step === 'beds' ? 'whole' : 'select'; this.app.dataset.step = this.S.step; this.app.dataset.mode = this.S.step === 'beds' ? this.mode : ''; this.app.dataset.panel = this.S.step !== 'site' && !this.panelHidden && this.S.view !== 'section' ? '1' : '0'; this.app.dataset.locked = this.ws.workArea ? '1' : '0'; }

  // called by the app after every state change
  apply() { if (this.S.step !== 'beds' && this.mode !== 'idle' && this.mode !== 'bed') this.mode = this.bed() ? 'bed' : 'idle'; if (this.S.day !== this.ws.day || this.S.variant !== this.ws.variant) this.ws.setSun(this.S.day, this.S.variant); this.refresh(); }
  _changed(type) {
    if (this.selBed && !this.bed()) { this.selBed = null; this.mode = nextBedMode(this.mode, 'BED_GONE', { hasBed: false }); } if (this.session && !this.bed(this.session.bedId)) this.session = null;
    if (this.overlayBed && !this.bed(this.overlayBed)) this.overlayBed = (this.ws.beds[0] && this.ws.beds[0].bedId) || null;
    if (type === 'restore') { this.form.preview = null; this.proposal = null; this.draft = null; this.session = null; }
    if (this._quiet) return; this.applyAll();
  }

  // ---------------------------------------------------------------- draped drawing: class fills, beds, overlay; linework; labels
  paint() {
    const V = this.vis(), ws = this.ws, sc = this.scene, step = this.S.step, all = this.allIds(), sel = this.S.sel, beds = ws.beds, lock = ws.workAreaIds();
    const need = V.classes || V.overlay || (V.grid && (step === 'conditions' || step === 'overlay'));
    if (need) ws._ensure();
    const key = [step, this.mode, JSON.stringify(V), sel.join(','), (lock || []).join(','), ws.changeSeq, ws.condSeq, ws.ruleVersion, ws.activeScenarioId, this.selBed, this.overlayBed, beds.map((b) => b.bedId + ':' + b.revision).join(',')].join('|');
    if (key === this.paintKey) return; this.paintKey = key;
    const g0 = ws.grid, xyOf = (c) => c._xy || (c._xy = g0.xyMP(c.mpUV)), labels = [], m = this.model;
    const hatch = (g, col = 'rgba(70,74,66,.55)') => { const p = document.createElement('canvas'); p.width = p.height = 9; const pg = p.getContext('2d'); pg.strokeStyle = col; pg.lineWidth = 1; pg.beginPath(); pg.moveTo(-2, 11); pg.lineTo(11, -2); pg.moveTo(-6.5, 6.5); pg.lineTo(6.5, -6.5); pg.moveTo(2.5, 15.5); pg.lineTo(15.5, 2.5); pg.stroke(); return g.createPattern(p, 'repeat'); };
    const selSet = new Set(sel), dim = sel.length && sel.length < all.length ? all.filter((i) => !selSet.has(i)) : [];
    sc.designPaint((g, P) => {
      let any = false;
      const add = (path, mp) => { for (const poly of mp) for (const r of poly) { for (let i = 0; i < r.length; i++) { const q = P(r[i][0], r[i][1]); if (i) path.lineTo(q[0], q[1]); else path.moveTo(q[0], q[1]); } path.closePath(); } };
      const pieces = (ids) => { const p = new Path2D(); for (const id of ids) add(p, toMP(m.byId.get(id).geometry)); return p; };
      if (V.classes) {
        // the classes of the whole framework are always drawn; the focus is brought forward by stepping the rest back, never by hiding it
        const by = new Map(); for (const c of ws._cells(all)) { let e = by.get(c.cls.id); if (!e) by.set(c.cls.id, e = { path: new Path2D(), cls: c.cls }); add(e.path, xyOf(c)); }
        g.globalAlpha = V.overlay ? 0.38 : 0.96; for (const e of by.values()) { g.fillStyle = classColor(e.cls.n); g.fill(e.path, 'nonzero'); if (e.cls.hasUnknown) { g.fillStyle = hatch(g, 'rgba(70,74,66,.38)'); g.fill(e.path, 'nonzero'); } } g.globalAlpha = 1; any = any || by.size > 0;
        if (dim.length) { g.globalAlpha = 0.5; g.fillStyle = '#FFFFFF'; g.fill(pieces(dim), 'nonzero'); g.globalAlpha = 1; }
      }
      if (lock && step !== 'site') { const out = all.filter((i) => !lock.includes(i)); if (out.length) { g.fillStyle = hatch(g, 'rgba(96,102,92,.34)'); g.fill(pieces(out), 'nonzero'); any = true; } }      // outside the working area: hatched, still visible
      for (const b of beds) {
        const mp = toMP(b.geometry), path = new Path2D(); add(path, mp);
        if (V.overlay) {
          g.fillStyle = '#FFFFFF'; g.fill(path, 'evenodd');
          for (const [cid, reg] of ws.bedRegions(b)) { const n = +cid, rp = new Path2D(), xy = g0.xyMP(reg.mpUV); add(rp, xy); g.fillStyle = classColor(n); g.fill(rp, 'evenodd'); const cls = ws._fragments(b).fragments.find((f) => f.cell.cls.id === cid).cell.cls; if (cls.hasUnknown) { g.fillStyle = hatch(g); g.fill(rp, 'evenodd'); }
            for (const part of reg.parts) if (part.areaM2 >= 1.2 && part.clearance >= 0.42) { const q = m.xy(part.label[0], part.label[1]); labels.push({ cls: 'cnum', text: cid, x: q[0], y: q[1], w: part.areaM2, r: part.clearance }); } }
          any = true;
        } else if (V.beds) { g.globalAlpha = step === 'beds' ? (b.bedId === this.selBed ? 0.92 : 0.78) : step === 'conditions' ? 0.22 : 0.5; g.fillStyle = BED.fill; g.fill(path, 'evenodd'); g.globalAlpha = 1; any = true; }
      }
      return any;
    });
    // linework
    const ringsOf = (mp) => mp.flatMap((p) => p), set = (k, spec) => sc.designLines(k, spec), geomRings = (ids) => ids.flatMap((id) => ringsOf(toMP(m.byId.get(id).geometry)));
    const bedRings = V.beds || V.overlay ? beds.filter((b) => b.bedId !== this.selBed || step === 'site' || step === 'conditions').flatMap((b) => ringsOf(toMP(b.geometry))) : [];
    set('beds', bedRings.length ? { rings: bedRings, color: BED.line, width: V.overlay ? 1.9 : step === 'beds' ? 1.5 : 1.25, order: 16, lift: 0.14 } : null);
    const sb = (V.beds || V.overlay) && (step === 'beds' || step === 'overlay') ? this.bed() : null;
    set('bedSel', sb ? { rings: ringsOf(toMP(sb.geometry)), color: BED.sel, width: 2.1, order: 17, lift: 0.15 } : null);
    // focus: a quiet dashed outline around the selected lawns. Working area: a firm outline, because it is a limit.
    set('extent', step !== 'site' && sel.length && sel.length < all.length ? { rings: geomRings(sel), color: '#5E6B57', width: 1.2, dashed: true, dash: 1.1, gap: 0.8, order: 12, lift: 0.11 } : null);
    set('lock', lock && step !== 'site' ? { rings: geomRings(lock), color: '#33372F', width: 1.7, order: 12, lift: 0.115 } : null);
    if (V.overlay) { const rr = []; for (const b of beds) for (const [, reg] of ws.bedRegions(b)) rr.push(...ringsOf(g0.xyMP(reg.mpUV))); set('ovEdges', rr.length ? { rings: rr, color: '#FFFFFF', width: 1.3, order: 15, lift: 0.12 } : null); } else set('ovEdges', null);
    const zoomOk = sc.camera.zoom >= GRID_ZOOM;
    if (V.grid && V.classes && !V.overlay) set('grid', { rings: ws._cells(all).flatMap((c) => ringsOf(xyOf(c))), color: '#FFFFFF', width: 0.9, order: 13, lift: 0.1, rev: 'c' + all.join(','), visible: zoomOk }); else set('grid', null);
    if (V.grid && V.overlay) set('ovGrid', { rings: beds.flatMap((b) => ws._fragments(b).fragments.flatMap((f) => ringsOf(g0.xyMP(f.mpUV)))), color: '#FFFFFF', width: 0.8, order: 13, lift: 0.1, rev: 'o' + beds.map((b) => b.bedId + ':' + b.revision).join(','), visible: zoomOk }); else set('ovGrid', null);
    // class boundaries: at a distance the eye reads regions, not cells
    if (V.classes && !V.overlay) { const rr = []; for (const [, full] of g0.regions(ws._cells(all), (c) => c.cls.id)) rr.push(...ringsOf(g0.xyMP(full))); set('clsEdges', { rings: rr, color: '#FFFFFF', width: 1.25, order: 14, lift: 0.105, rev: 'k' + ws.ruleVersion + ws.condSeq + ws.activeScenarioId }); } else set('clsEdges', null);
    const recs = step === 'conditions' ? ws.scenario.records.filter((r) => r.level === 'user') : [];
    set('records', recs.length ? { rings: recs.flatMap((r) => ringsOf(toMP(r.geometry))), color: '#9A4330', width: 1.15, dashed: true, order: 15, lift: 0.13 } : null);
    // labels: class numbers of the larger class regions (all lawns); bed names
    if (V.classes && !V.overlay) { const cells = ws._cells(all), fw = union(...all.map((id) => g0.frameworkUV.get(id))); for (const [cid, full] of g0.regions(cells, (c) => c.cls.id)) for (const poly of intersection(full, fw)) { const a = polyArea(poly); if (a < 9) continue; const l = labelPoint(poly); if (l[2] < 0.9) continue; const q = m.xy(l[0], l[1]); labels.push({ cls: 'cnum', text: cid, x: q[0], y: q[1], w: a, r: l[2] }); } }
    if (V.beds && step !== 'conditions') for (const b of beds) { let big = null; for (const p of toMP(b.geometry)) if (!big || polyArea(p) > polyArea(big)) big = p; const l = labelPoint(big); labels.push({ cls: 'bname' + (step === 'overlay' ? ' ov' : ''), text: step === 'beds' ? `${b.name} · ${this.fmt(b.areaM2, b.areaM2 < 10 ? 1 : 0)} m²` : b.name, x: l[0], y: l[1], w: step === 'overlay' ? b.areaM2 * 0.05 : 1e6 + b.areaM2 }); }
    labels.sort((a, b) => b.w - a.w);
    for (const l of this.labels) l.e.remove();
    this.labels = labels.map((l) => { const e = this.h('div', { class: 'lab dz ' + l.cls }, l.text); this.labelHost.append(e); return { e, pos: [l.x, l.y, sc.zAt(l.x, l.y) + 0.3], text: l.text, cls: l.cls, r: l.r || 0 }; });
    this.idLabels = null; sc.requestRender();
  }

  // every frame: grid by zoom, label positions, the editing canvas
  afterRender() {
    const sc = this.scene, z = sc.camera.zoom, V = this.vis();
    for (const k of ['grid', 'ovGrid']) { const o = sc.dLines.get(k); if (o && o.o.visible !== (z >= GRID_ZOOM)) { o.o.visible = z >= GRID_ZOOM; sc.requestRender(); } }
    const placed = [], ui = this.app.dataset.ui !== '0'; this.app.dataset.zoom = z >= GRID_ZOOM ? 'near' : z >= 4.2 ? 'mid' : 'far';
    for (const l of this.labels) { const p = sc.project(...l.pos), num = l.cls === 'cnum', w = l.text.length * (num ? 7.4 : 6.2) + 10, r = [p[0] - w / 2, p[1] - 8, p[0] + w / 2, p[1] + 8];
      // semantic zoom: a class number is shown only where its region is large enough on screen to carry it
      const big = !num || (z >= LABEL_ZOOM && l.r * z >= 9);
      const ok = ui && big && p[0] > 4 && p[1] > 4 && p[0] < sc.w - 4 && p[1] < sc.h - 4 && !placed.some((q) => !(r[2] < q[0] || r[0] > q[2] || r[3] < q[1] || r[1] > q[3]));
      l.e.style.display = ok ? '' : 'none'; if (ok) { placed.push(r); l.e.style.left = p[0] + 'px'; l.e.style.top = p[1] + 'px'; } }
    const wantIds = ui && V.grid && (V.classes || V.overlay) && z >= ID_ZOOM, host = this.idHost; host.style.display = wantIds ? '' : 'none';
    if (wantIds) { const g = this.ws.grid, a = sc.groundAt(0, 0), b = sc.groundAt(sc.w, sc.h), c = sc.groundAt(sc.w, 0), d = sc.groundAt(0, sc.h), out = [];
      if (a && b && c && d) { const xs = [a.x, b.x, c.x, d.x], ys = [a.y, b.y, c.y, d.y], x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); for (const cell of g.list) { const s = cell.centre; if (s[0] < x0 || s[0] > x1 || s[1] < y0 || s[1] > y1 || cell.areaM2 < 0.5) continue; out.push(cell); if (out.length > 260) break; } }
      host.replaceChildren(...(out.length <= 260 ? out.map((cell) => { const p = sc.project(cell.centre[0], cell.centre[1], sc.zAt(cell.centre[0], cell.centre[1])); return this.h('div', { class: 'lab dz cid', style: `left:${p[0]}px;top:${p[1] + 13}px` }, cell.id.slice(2)); }) : [])); }
    this.drawEdit();
  }

  // ---------------------------------------------------------------- the editing canvas (screen space, above the model)
  S2(x, y) { const p = this.scene.project(x, y, this.scene.zAt(x, y) + 0.1); return [p[0], p[1]]; }
  _path(g, mp) { g.beginPath(); for (const poly of mp) for (const r of poly) { r.forEach((q, i) => { const p = this.S2(q[0], q[1]); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); } }
  _hatch(g, col) { const k = '_h' + col; if (!this[k]) { const p = document.createElement('canvas'); p.width = p.height = 8; const pg = p.getContext('2d'); pg.strokeStyle = col; pg.lineWidth = 1.1; pg.beginPath(); pg.moveTo(-2, 10); pg.lineTo(10, -2); pg.moveTo(-6, 6); pg.lineTo(6, -6); pg.moveTo(2, 14); pg.lineTo(14, 2); pg.stroke(); this[k] = g.createPattern(p, 'repeat'); } return this[k]; }
  drawEdit() {
    const cv = this.editCanvas, sc = this.scene, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(sc.w * dpr) || cv.height !== Math.round(sc.h * dpr)) { cv.width = Math.round(sc.w * dpr); cv.height = Math.round(sc.h * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, sc.w, sc.h); if (this.S.view === 'section' || this.app.dataset.ui === '0') { this._tag(null); return; }
    const tool = this.activeTool(), D = this.draft, P = this.proposal, step = this.S.step, mode = this.mode;
    const GREY = 'rgba(120,124,116,.75)', RED = 'rgba(212,87,59,.9)';
    const lost = (mp) => { this._path(g, mp); g.fillStyle = this._hatch(g, GREY); g.fill('evenodd'); g.setLineDash([4, 3]); g.strokeStyle = '#8A8E86'; g.lineWidth = 1; g.stroke(); g.setLineDash([]); };
    const clash = (mp) => { this._path(g, mp); g.fillStyle = 'rgba(212,87,59,.22)'; g.fill('evenodd'); g.fillStyle = this._hatch(g, RED); g.fill('evenodd'); g.strokeStyle = '#D4573B'; g.lineWidth = 1.4; g.stroke(); };
    // a proposal waiting for a decision: what is kept, what the lawn edge cuts off, where it meets another bed
    if (P && step === 'beds') {
      if (P.clipped) lost(P.clipped.geometry);
      const shown = P.results && P.op !== 'erase' ? P.results.map((r) => r.geometry) : [P.geometry];
      for (const mp of shown) { this._path(g, mp); g.fillStyle = 'rgba(150,180,128,.42)'; g.fill('evenodd'); g.strokeStyle = BED.line; g.lineWidth = 1.8; g.stroke(); }
      for (const c of P.conflicts) clash(c.geometry);
    }
    // condition area: drawn outline and the cells a preview would change
    if (step === 'conditions') {
      const f = this.form, pv = f.preview;
      if (pv && pv.ok && pv.draft.geometry) { this._path(g, toMP(pv.draft.geometry)); g.fillStyle = 'rgba(212,87,59,.10)'; g.fill('evenodd'); g.fillStyle = this._hatch(g, 'rgba(154,67,48,.55)'); g.fill('evenodd'); g.strokeStyle = '#9A4330'; g.lineWidth = 1.5; g.stroke(); }
      else if (f.where === 'draw' && f.geometry) { this._path(g, toMP(f.geometry)); g.setLineDash([5, 3]); g.strokeStyle = '#9A4330'; g.lineWidth = 1.4; g.stroke(); g.setLineDash([]); }
      for (const p of this.ws.scenario.points) { const q = this.S2(p.x, p.y); g.beginPath(); g.moveTo(q[0], q[1] - 6); g.lineTo(q[0] + 5, q[1]); g.lineTo(q[0], q[1] + 6); g.lineTo(q[0] - 5, q[1]); g.closePath(); g.fillStyle = p.appliedAs ? '#9A4330' : '#fff'; g.fill(); g.strokeStyle = '#9A4330'; g.lineWidth = 1.4; g.stroke(); }
    }
    // corners of the active bed: only while its boundary is being edited
    if (step === 'beds' && mode === 'edit' && !P) { const H = this.handles(); if (H) { if (this.vdrag) { this._path(g, this.vdrag.mp); g.strokeStyle = this.vdrag.bad ? '#D4573B' : BED.line; g.lineWidth = 1.6; g.setLineDash(this.vdrag.bad ? [4, 3] : []); g.stroke(); g.setLineDash([]); }
      for (const q of H.mids) { g.beginPath(); g.arc(q.s[0], q.s[1], 2.6, 0, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#8DA381'; g.lineWidth = 1; g.stroke(); }
      for (const v of H.verts) { g.beginPath(); g.rect(v.s[0] - 3.5, v.s[1] - 3.5, 7, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = BED.sel; g.lineWidth = 1.4; g.stroke(); } } }
    if (!this.drawing()) { this._tag(null); return; }
    const cur = this.cursor, cutting = mode === 'cut' || tool === 'erase', col = cutting ? '#B8442B' : tool === 'area' ? '#9A4330' : BED.line, soft = cutting ? 'rgba(212,87,59,.22)' : tool === 'area' ? 'rgba(212,87,59,.12)' : 'rgba(150,180,128,.42)';
    const L = D && D.live;
    // live geometry of the shape so far: the valid part filled, the part that would be cut off hatched, a meeting with another bed in red
    if (L) { if (L.out && L.out.length) lost(L.out); if (L.keep && L.keep.length) { this._path(g, L.keep); g.fillStyle = soft; g.fill('evenodd'); } for (const c of L.conf || []) clash(c.geometry); }
    if ((tool === 'polygon' || tool === 'area') && D && D.pts.length) {
      const s = D.pts.map((q) => this.S2(q[0], q[1])), c = cur ? this.S2(cur[0], cur[1]) : null;
      g.beginPath(); s.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (c) g.lineTo(c[0], c[1]); if (s.length > 1 && !L) { g.fillStyle = soft; g.fill(); } g.strokeStyle = D.bad ? '#D4573B' : col; g.lineWidth = 1.6; g.stroke();
      if (c && s.length > 1) { g.setLineDash([3, 3]); g.beginPath(); g.moveTo(c[0], c[1]); g.lineTo(s[0][0], s[0][1]); g.strokeStyle = col; g.lineWidth = 1; g.stroke(); g.setLineDash([]); }
      s.forEach((p, i) => { g.beginPath(); if (i === 0) g.arc(p[0], p[1], D.closeable ? 6.5 : 4.5, 0, 7); else g.rect(p[0] - 3, p[1] - 3, 6, 6); g.fillStyle = i === 0 && D.closeable ? col : '#fff'; g.fill(); g.strokeStyle = col; g.lineWidth = 1.4; g.stroke(); });
    }
    if (tool === 'freehand' && D && D.pts.length > 1) { g.beginPath(); D.pts.forEach((q, i) => { const p = this.S2(q[0], q[1]); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); if (!L) { g.fillStyle = soft; g.fill(); } g.strokeStyle = col; g.lineWidth = 1.6; g.stroke(); const a = this.S2(...D.pts[0]), b = this.S2(...D.pts[D.pts.length - 1]); g.setLineDash([3, 3]); g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(a[0], a[1]); g.lineWidth = 1; g.stroke(); g.setLineDash([]); }
    if ((tool === 'brush' || tool === 'erase') && D && D.mp && D.mp.length) { if (D.out && D.out.length) { this._path(g, D.out); g.fillStyle = this._hatch(g, 'rgba(120,124,116,.6)'); g.fill('evenodd'); } this._path(g, D.keep || D.mp); g.fillStyle = soft; g.fill('evenodd'); g.strokeStyle = col; g.lineWidth = 1.2; g.stroke(); }
    if (tool === 'split' && D && D.pts.length === 2) { const a = this.S2(...D.pts[0]), b = this.S2(...D.pts[1]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.strokeStyle = '#D4573B'; g.lineWidth = 1.6; g.setLineDash([6, 3]); g.stroke(); g.setLineDash([]); }
    if (cur && (tool === 'brush' || tool === 'erase')) { g.beginPath(); for (let i = 0; i <= 40; i++) { const t = (i / 40) * 2 * Math.PI, p = this.S2(cur[0] + Math.cos(t) * this.brushR, cur[1] + Math.sin(t) * this.brushR); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } g.strokeStyle = col; g.lineWidth = 1.2; g.stroke(); }
    if (cur && this.snapHit) { const p = this.S2(cur[0], cur[1]); g.beginPath(); g.arc(p[0], p[1], 7, 0, 7); g.strokeStyle = '#D4573B'; g.lineWidth = 1.2; g.stroke(); }
    this._tag(cur ? this._tagText(tool, D) : null, cur);
  }
  // the figure that travels with the pointer: area so far, what falls off, what it meets
  _tagText(tool, D) {
    const f = (v) => this.fmt(v, v < 10 ? 1 : 0);
    if (!D) return tool === 'brush' || tool === 'erase' ? null : null;
    if (tool === 'split' && D.pts.length === 2) { const l = Math.hypot(D.pts[1][0] - D.pts[0][0], D.pts[1][1] - D.pts[0][1]); return l > 0.2 ? { text: `${this.fmt(l, 1)} m` } : null; }
    if (tool === 'brush' || tool === 'erase') { if (!D.keep && !D.mp) return null; const a = areaMP(D.keep || D.mp), o = D.out ? areaMP(D.out) : 0; return tool === 'erase' ? null : { text: a < 0.05 && o > 0.05 ? 'off the lawn' : `${f(a)} m²`, sub: a >= 0.05 && o > 0.3 ? `${f(o)} m² off the lawn` : null, bad: a < 0.05 && o > 0.05 }; }
    const L = D.live; if (!L) { if ((tool === 'polygon' || tool === 'area') && D.pts.length && this.cursor) { const l = D.pts[D.pts.length - 1], d = Math.hypot(this.cursor[0] - l[0], this.cursor[1] - l[1]); return d > 0.2 ? { text: `${this.fmt(d, 1)} m` } : null; } return null; }
    if (this.mode === 'cut') return { text: L.areaM2 > 0.05 ? `− ${f(L.areaM2)} m²` : 'outside the bed', bad: L.areaM2 <= 0.05 };
    const conf = (L.conf || []).length ? `meets ${L.conf.map((c) => c.name).join(', ')}` : null;
    if (L.areaM2 < 0.05) return { text: L.lockedM2 > 0.05 ? 'outside the working area' : L.outM2 > 0.05 ? 'off the lawn' : null, bad: true };
    return { text: `${tool === 'area' ? '' : this.mode === 'add' ? '+ ' : ''}${f(L.areaM2)} m²`, sub: [L.outM2 > 0.3 ? `${f(L.outM2)} m² off the lawn` : null, conf].filter(Boolean).join(' · ') || null, bad: false };
  }
  _tag(t, cur) { const e = this.tagEl; if (!t || !t.text || !cur) { e.hidden = true; return; } const p = this.S2(cur[0], cur[1]); e.hidden = false; e.className = t.bad ? 'bad' : ''; e.replaceChildren(this.h('b', {}, t.text), t.sub ? this.h('span', {}, t.sub) : ''); e.dataset.text = t.text + (t.sub ? ' · ' + t.sub : ''); const x = Math.min(this.scene.w - 150, p[0] + 16), y = Math.max(8, p[1] - 30); e.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; }
  // valid part, lost part and meetings of the shape drawn so far (throttled; the same clipping as the commit will use)
  _live(force) {
    const D = this.draft, tool = this.activeTool(); if (!D || !D.pts || !(tool === 'freehand' || tool === 'polygon' || tool === 'area')) return;
    const now = performance.now(); if (!force && D.lt && now - D.lt < 70) return; D.lt = now;
    const pts = tool === 'freehand' ? D.pts : this.cursor && !D.closeable ? [...D.pts, this.cursor] : D.pts; if (pts.length < 3) { D.live = null; return; }
    try {
      const ws = this.ws, raw = union([[closeRing(pts)]]), tgt = this.targetBed();
      if (this.mode === 'cut' && tgt) { const k = intersection(raw, toMP(tgt.geometry)); D.live = { keep: k, out: null, conf: [], areaM2: areaMP(k), outM2: 0 }; return; }
      const lock = tool === 'area' ? null : ws.workAreaIds(), fw = ws.tools.frameworkMP(lock || 'all'), keep = intersection(raw, fw), out = difference(raw, fw), bb = bboxMP(keep), conf = [];
      if (tool !== 'area' && keep.length) for (const b of ws.beds) { if (tgt && b.bedId === tgt.bedId) continue; const bm = toMP(b.geometry); if (!bboxHit(bb, bboxMP(bm))) continue; const x = intersection(keep, bm); if (areaMP(x) > 1e-4) conf.push({ bedId: b.bedId, name: b.name, geometry: x }); }
      D.live = { keep, out, conf, areaM2: areaMP(keep), outM2: areaMP(out), lockedM2: lock ? areaMP(intersection(out, ws.tools.frameworkMP('all'))) : 0 };
    } catch { D.live = null; }
  }

  // ---------------------------------------------------------------- pointer: tools take the left button; right drag and wheel stay with the camera
  _dom() {
    const h = this.h, app = this.app, stage = app.querySelector('#stage');
    this.stage = stage; this.canvas = app.querySelector('#c3d');
    this.editCanvas = h('canvas', { id: 'draw', 'aria-hidden': 'true' }); this.tagEl = h('div', { id: 'ctag', hidden: true, 'aria-hidden': 'true' }); stage.append(this.editCanvas, this.tagEl);
    this.labelHost = app.querySelector('#labels'); this.idHost = h('div', { id: 'cellIds' }); this.labelHost.append(this.idHost);
    this.flow = h('nav', { id: 'flow', 'aria-label': 'Workflow' }); this.panel = h('aside', { id: 'work', 'aria-label': 'Design step', hidden: true }); this.propbar = h('div', { id: 'propbar', role: 'alertdialog', 'aria-label': 'Decision needed', hidden: true }); this.hintEl = h('div', { id: 'hint', role: 'status', hidden: true });
    app.append(this.flow, this.panel, this.propbar, this.hintEl);
  }
  _bind() {
    const st = this.stage, on = (t, f) => st.addEventListener(t, f, true);
    on('pointerdown', (e) => this._down(e)); on('pointermove', (e) => this._move(e)); on('pointerup', (e) => this._up(e)); on('pointercancel', (e) => { if (this.drag) { try { this.canvas.releasePointerCapture(e.pointerId); } catch { /* not captured */ } this.cancelDraft(); this.refresh(); this.cam.flush(); } });
    on('dblclick', (e) => { if (e.target !== this.canvas) return; const t = this.activeTool(); if (this.drawing() && (t === 'polygon' || t === 'area')) { e.stopPropagation(); e.preventDefault(); this.closePolygon(); } });
    this.canvas.addEventListener('pointerleave', () => { if (!this.drag) { this.cursor = null; this.drawEdit(); } });
    this.canvas.addEventListener('contextmenu', (e) => { if (this.S.step === 'beds' && this.mode === 'edit') { const H = this.handles(), p = this._px(e), v = H && this._nearest(H.verts, p, 8)[0]; if (v) { e.preventDefault(); e.stopPropagation(); this.deleteVertex(v); } } }, true);
  }
  _px(e) { const r = this.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  _nearest(list, p, r) { let best = null, bd = r; for (const q of list) { const d = Math.hypot(q.s[0] - p[0], q.s[1] - p[1]); if (d <= bd) { bd = d; best = q; } } return [best, bd]; }
  _world(e) { const p = this._px(e), g = this.scene.groundAt(p[0], p[1]); return g ? [g.x, g.y] : null; }
  _capture(e) { e.stopPropagation(); e.preventDefault(); try { this.canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } }
  _down(e) {
    if (e.button !== 0 || e.target !== this.canvas || this.S.view === 'section') return;
    if (this.proposal) { e.stopPropagation(); e.preventDefault(); this.hint('Decide about the shape in the bar first, or press Esc to cancel it.', 'warn'); return; }      // the canvas does not take new shapes while a decision is open
    const tool = this.activeTool(), p = this._px(e);
    if (tool === 'edit') {                       // corners of the active bed take the press; everything else goes to the camera and the app
      const H = this.handles(); if (!H) return;
      const [v0, dv] = this._nearest(H.verts, p, 8), [m0, dm] = this._nearest(H.mids, p, 7), mid = m0 && (!v0 || dm < dv) ? m0 : null, v = mid ? null : v0; if (!v && !mid) return;
      this._capture(e); const mp = toMP(this.bed().geometry); let at = v; if (mid) { mp[mid.pi][mid.ri].splice(mid.i + 1, 0, [mid.x, mid.y]); at = { pi: mid.pi, ri: mid.ri, i: mid.i + 1 }; }
      this.vdrag = { mp, ...at, moved: !!mid, bad: false }; this.drag = { kind: 'vertex' }; this.drawEdit(); return;
    }
    if (!this.drawing()) return;
    this._capture(e); const w = this._world(e); this.drag = { kind: tool, x: p[0], y: p[1], moved: false }; if (!w) return;
    if (this.msg) { this.msg = null; renderHint(this); }
    if (tool === 'freehand') this.draft = { pts: [w] };
    else if (tool === 'brush' || tool === 'erase') { this.draft = { mp: [[disc(w, this.brushR)]], last: w, n: 1 }; this._brushClip(); }
    else if (tool === 'split') this.draft = { pts: [w, w] };
    this.cursor = w; this.drawEdit();
  }
  _move(e) {
    if (e.target !== this.canvas && !this.drag) return; const tool = this.activeTool();
    if (!this.drag && !this.drawing()) return;
    const p = this._px(e); let w = this._world(e); if (!w) return;
    if (this.drag) { e.stopPropagation(); if (Math.hypot(p[0] - (this.drag.x ?? p[0]), p[1] - (this.drag.y ?? p[1])) > 4) this.drag.moved = true; }
    if (this.drag && this.drag.kind === 'vertex') { const d = this.vdrag, ring = d.mp[d.pi][d.ri], q = this.snap ? this._snap(w, p, d) : w; ring[d.i] = q; if (d.i === 0) ring[ring.length - 1] = [q[0], q[1]]; d.moved = true; d.bad = ringSelfIntersections(ring).length > 0; this.cursor = q; this._raf(); return; }
    if (tool === 'polygon' || tool === 'area') { w = this.snap ? this._snap(w, p) : w; const D = this.draft; if (D && D.pts.length) { const f = this.S2(...D.pts[0]); D.closeable = D.pts.length >= 3 && Math.hypot(f[0] - p[0], f[1] - p[1]) <= 10; if (D.closeable) w = D.pts[0]; D.bad = D.pts.length >= 3 && ringSelfIntersections(closeRing([...D.pts, w])).length > 0 && !D.closeable; } }
    else this.snapHit = false;
    this.cursor = w;
    if (this.drag && this.draft) {
      const D = this.draft;
      if (tool === 'freehand') { const l = D.pts[D.pts.length - 1]; if (Math.hypot(w[0] - l[0], w[1] - l[1]) > 0.03) D.pts.push(w); }
      else if (tool === 'brush' || tool === 'erase') { if (Math.hypot(w[0] - D.last[0], w[1] - D.last[1]) >= Math.max(0.04, this.brushR / 6)) { try { D.mp = union(D.mp, [[capsule(D.last, w, this.brushR)]]); } catch { /* a failed union of one dab is skipped; the next dab covers it */ } D.last = w; D.n++; this._brushClip(); } }
      else if (tool === 'split') D.pts[1] = w;
    }
    this._live(); this._raf();
  }
  _raf() { if (this._rq) return; this._rq = requestAnimationFrame(() => { this._rq = 0; this.drawEdit(); }); }
  // while painting: the part of the stroke on the lawn (kept) and the part off it (hatched, not painted)
  _brushClip(force) { const D = this.draft; if (this.activeTool() !== 'brush' || this.mode === 'cut') { D.keep = null; D.out = null; return; } const now = performance.now(); if (!force && D.t && now - D.t < 70) return; D.t = now; try { const fw = this.ws.tools.frameworkMP(this.ws.workAreaIds() || 'all'); D.keep = intersection(D.mp, fw); D.out = difference(D.mp, fw); } catch { D.keep = null; D.out = null; } }
  _up(e) {
    const d = this.drag; if (!d) return; this.drag = null; e.stopPropagation(); try { this.canvas.releasePointerCapture(e.pointerId); } catch { /* not captured */ }
    const tool = d.kind, w = this._world(e), p = this._px(e);
    if (tool === 'vertex') { const v = this.vdrag; this.vdrag = null; if (v.moved && !v.bad) this.propose({ type: 'editBed', bedId: this.selBed, geometry: fromMP(v.mp), extentIds: 'all', method: 'edit corners' }); else if (v.bad) { this.hint('That would make the outline cross itself. The corner was put back.', 'warn'); this.refresh(); } else this.drawEdit(); this.cam.flush(); return; }
    if (tool === 'polygon' || tool === 'area') { if (d.moved || !w) return; const D = this.draft || (this.draft = { pts: [] }); if (D.closeable) { this.closePolygon(); return; } const q = this.snap ? this._snap(w, p) : w, l = D.pts[D.pts.length - 1]; if (l) { const a = this.S2(...l); if (Math.hypot(a[0] - p[0], a[1] - p[1]) < 4) return; } if (D.bad) { this.hint('That corner would make the outline cross itself.', 'warn'); return; } D.pts.push(q); this._live(true); this.drawEdit(); if (D.pts.length === 1) renderPanel(this); return; }
    const D = this.draft; this.draft = null; if (!D) { this.cam.flush(); return; }
    if (tool === 'freehand') { const ring = d.moved ? freehandRing(D.pts, { toleranceM: this.tolM, smooth: 4 }) : null; if (!ring) { this.hint('Press and draw around the area; release to close the outline.'); this.refresh(); this.cam.flush(); return; } this.shapeDone({ ring: ring.slice(0, -1), resolveSelfIntersections: true, method: 'freehand' }, { raw: D.pts }); return; }
    if (tool === 'brush') { this.shapeDone({ geometry: fromMP(D.mp), method: 'brush' }, { brush: true }); return; }
    if (tool === 'erase') { const b = this.bed(); if (!b) { this.refresh(); return; } this.propose({ type: 'erase', geometry: fromMP(D.mp), bedIds: [b.bedId], method: 'erase' }); return; }      // the eraser only ever touches the active bed
    if (tool === 'split') { if (!this.bed()) { this.refresh(); return; } if (!d.moved) { this.drawEdit(); return; } this.propose({ type: 'split', bedId: this.selBed, line: D.pts }); }
  }
  closePolygon() {
    const D = this.draft, tool = this.activeTool(); if (!D || D.pts.length < 3) { this.hint('An outline needs at least three corners.', 'warn'); return; }
    if (ringSelfIntersections(closeRing(D.pts)).length) { this.hint('The outline crosses itself. Remove the last corner (Backspace) or cancel (Esc).', 'warn'); return; }
    const pts = D.pts.slice(); this.draft = null;
    if (tool === 'area') { this.area = nextArea(this.area, 'CLOSED'); this.form.geometry = { type: 'Polygon', coordinates: [closeRing(pts)] }; this.form.where = 'draw'; this.previewCondition(); this.cam.flush(); return; }
    this.shapeDone({ ring: pts, method: 'polygon' });
  }
  cancelDraft() { this.draft = null; this.drag = null; this.vdrag = null; this.snapHit = false; if (this.tagEl) this.tagEl.hidden = true; }
  // share of what a self-crossing outline encloses that the even-odd rule leaves out (an estimate on a 160 px raster, used only to decide whether to ask)
  _crossLoss(pts) {
    if (!pts || pts.length < 4 || !ringSelfIntersections(closeRing(pts)).length) return 0; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const q of pts) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
    const n = 160, k = (n - 4) / Math.max(x1 - x0, y1 - y0, 1e-6), count = (rule) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.beginPath(); pts.forEach((q, i) => { const x = 2 + (q[0] - x0) * k, y = 2 + (q[1] - y0) * k; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); g.fill(rule); const d = g.getImageData(0, 0, n, n).data; let s = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 127) s++; return s; };
    const nz = count('nonzero'), eo = count('evenodd'); return nz ? Math.max(0, 1 - eo / nz) : 0;
  }
  // A finished shape. Ordinary drawing makes a new bed. It changes an existing bed only in the modes that name that bed: add, cut,
  // and a brush stroke that continues the bed this same brush session began.
  shapeDone(o, { brush = false, raw = null } = {}) {
    const mode = this.mode, tgt = this.targetBed();
    if (mode === 'cut' && tgt) return this.propose({ ...o, type: 'difference', bedId: tgt.bedId }, { brush });
    if ((mode === 'add' || (mode === 'draw' && brush && this.session)) && tgt) return this.propose({ ...o, type: 'union', bedId: tgt.bedId }, { brush });
    return this.propose({ ...o, type: 'createBed' }, { brush, crossLoss: raw ? this._crossLoss(raw) : 0 });
  }
  // preview, then by the commit policy (state.js): write at once, ask, or write nothing and say why
  propose(op, { brush = false, crossLoss = 0 } = {}) {
    if (this.proposal) { this.hint('Decide about the shape in the bar first, or press Esc to cancel it.', 'warn'); return null; }      // one decision at a time: nothing else changes the design meanwhile
    let P; try { P = this.ws.tools.preview(op); } catch (e) { this.hint(e.message, 'warn'); this.refresh(); this.cam.flush(); return null; }
    const d = decide(P, { selfCrossLoss: crossLoss, brush }); P.decision = d; P.crossLoss = crossLoss; this.lastDecision = { op: P.op, ...d, areaM2: P.areaM2, lossShare: P.lossShare || 0 };
    if (d.action === 'reject') { this.ws.tools.cancel(P.id); this.hint(this._why(P), 'warn', P.lockedOut ? { label: 'Lift the limit', run: () => this.liftLimit() } : null); this.refresh(); this.cam.flush(); return P; }
    if (d.action === 'confirm') { this.proposal = P; this.msg = null; this.refresh(); return P; }
    this.commit(P, 'reject'); return P;
  }
  _why(P) {
    const e = P.errors[0], draw = this.mode === 'draw';
    if (e.code === 'SELF_INTERSECTION') return 'That would make the outline cross itself. Nothing was changed.';
    if (e.code === 'OUTSIDE_FRAMEWORK') return P.inputAreaM2 >= 0.01 ? 'Nothing to plant there: the shape lies on paving or outside the lawns. Nothing was changed. Draw on a lawn.' : 'The shape has no area. Nothing was changed.';
    if (e.code === 'OUTSIDE_WORK_AREA') return `That lawn is outside the working area (${this.ws.describeIds(this.ws.workAreaIds())}). Nothing was ${draw ? 'drawn' : 'changed'}.`;
    return e.message + (e.code === 'NOTHING_ERASED' ? '' : '');
  }
  commit(P, conflict = 'reject') {
    let r = null; const before = this.mode, wasNew = !P.target;
    try { this._quiet = true; r = this.ws.tools.commit(P.id, { conflict }); } catch (e) { this._quiet = false; this.proposal = null; this.hint(e.message, 'warn'); this.applyAll(); this.cam.flush(); return null; }
    this._quiet = false; this.proposal = null;
    const id = r.changed.length ? (r.changed.includes(P.target) ? P.target : r.changed[r.changed.length - 1]) : null; if (id) { this.selBed = id; this.overlayBed = id; } if (this.selBed && !this.bed()) this.selBed = null;
    const b = this.bed(), brush = this.shape === 'brush' && (before === 'draw' || before === 'add' || before === 'cut');
    if (before === 'draw' && brush && b) this.session = { bedId: b.bedId, strokes: ((this.session && this.session.strokes) || 0) + 1 };
    this.mode = nextBedMode(before, b ? 'COMMITTED' : 'BED_GONE', { hasBed: !!b, continuous: brush || before === 'erase' || before === 'edit' });
    // one line: what exists now, and what was trimmed
    const m2 = (v) => this.fmt(v, v < 10 ? 1 : 0), cut = P.clipped && P.clipped.areaM2 > 0.05 ? `${m2(P.clipped.areaM2)} m² off the lawn was left out` : null, cross = (P.warnings || []).some((w) => w.code === 'SELF_INTERSECTION_RESOLVED') ? 'the outline crossed itself: doubly enclosed parts were left open' : null;
    const what = !b ? (r.removed.length ? 'The bed was removed.' : 'Done.') : wasNew && P.op !== 'split' ? `${b.name} · ${m2(b.areaM2)} m² drawn` : P.op === 'union' ? `${b.name} · now ${m2(b.areaM2)} m² (+${m2(Math.max(0, P.deltaM2 || 0))})` : P.op === 'difference' || P.op === 'erase' ? `${b.name} · now ${m2(b.areaM2)} m²` : P.op === 'split' ? `Split in ${r.changed.length}: ${r.beds.map((k) => `${k.name} ${m2(k.areaM2)} m²`).join(', ')}` : `${b.name} · ${m2(b.areaM2)} m²`;
    this.hint([what, cut, cross].filter(Boolean).join(' · '), cut || cross ? 'note' : 'info', { label: 'Undo', run: () => this.undo() });
    this.applyAll(); this.cam.flush(); return r;
  }
  cancelProposal(redraw) { if (this.proposal) this.ws.tools.cancel(this.proposal.id); this.proposal = null; this.msg = null; this.refresh(); this.cam.flush(); if (redraw) this.hint('Cancelled. Draw the shape again.'); }
  selectBed(id) { if (this.proposal) return; this.cancelDraft(); this.selBed = id && this.bed(id) ? id : null; if (this.selBed) this.overlayBed = this.selBed; this.session = null; this.mode = this.selBed ? 'bed' : 'idle'; this.vdrag = null; this.refresh(); }
  undo() { const l = this.ws.undo(); this.hint(l ? `Undone: ${l}.` : 'Nothing to undo.', 'info', l ? { label: 'Redo', run: () => this.redo() } : null); if (!l) this.refresh(); }
  redo() { const l = this.ws.redo(); this.hint(l ? `Redone: ${l}.` : 'Nothing to redo.'); if (!l) this.refresh(); }
  removeBed(id = this.selBed) { const b = this.bed(id); if (!b) return; this.ws.tools.remove(b.bedId); this.hint(`${b.name} deleted.`, 'info', { label: 'Undo', run: () => this.undo() }); }
  // "Use whole area": the selected lawns as one bed, or the next lawn that is clicked
  useWhole() { if (this.S.sel.length) { this.mode = 'idle'; this.propose({ type: 'wholePiece', extentIds: this.S.sel.slice(), method: 'whole lawn', name: null }); return; } this.go('WHOLE'); }

  // corners of the active bed in screen space (only when they can be told apart)
  handles() {
    const b = this.bed(); if (!b) return null; const mp = this.vdrag ? this.vdrag.mp : toMP(b.geometry), n = vertexCount(mp); if (n > 260) return { verts: [], mids: [], tooMany: n };
    const verts = [], mids = []; let hidden = 0;
    mp.forEach((poly, pi) => poly.forEach((r, ri) => { let last = null; for (let i = 0; i < r.length - 1; i++) { const s = this.S2(r[i][0], r[i][1]); if (!this.vdrag && last && Math.hypot(s[0] - last[0], s[1] - last[1]) < 11) { hidden++; continue; } last = s; verts.push({ pi, ri, i, x: r[i][0], y: r[i][1], s }); const b2 = r[i + 1], t = this.S2(b2[0], b2[1]); if (Math.hypot(t[0] - s[0], t[1] - s[1]) > 34) mids.push({ pi, ri, i, x: (r[i][0] + b2[0]) / 2, y: (r[i][1] + b2[1]) / 2, s: [(s[0] + t[0]) / 2, (s[1] + t[1]) / 2] }); } }));
    return { verts, mids, hidden };      // corners closer than 11 px to the one before are not offered: zoom in to reach them
  }
  deleteVertex(v) { const mp = toMP(this.bed().geometry), r = mp[v.pi][v.ri]; if (r.length - 1 <= 3) { this.hint('An outline needs at least three corners.', 'warn'); return; } r.splice(v.i, 1); if (v.i === 0) r[r.length - 1] = [r[0][0], r[0][1]]; this.propose({ type: 'editBed', bedId: this.selBed, geometry: fromMP(mp), extentIds: 'all', method: 'remove corner' }); }
  // snap a world point to a nearby corner or edge of the lawns and of the beds (within 9 px)
  _snap(w, p, skip) {
    const cand = [], edges = [], take = (mp) => mp.forEach((poly) => poly.forEach((r) => { for (let i = 0; i < r.length - 1; i++) { cand.push(r[i]); edges.push([r[i], r[i + 1]]); } }));
    for (const id of this.allIds()) take(toMP(this.model.byId.get(id).geometry)); for (const b of this.ws.beds) if (!(skip && b.bedId === this.selBed)) take(toMP(b.geometry));
    let best = null, bd = 9;
    for (const q of cand) { const s = this.S2(q[0], q[1]), d = Math.hypot(s[0] - p[0], s[1] - p[1]); if (d < bd) { bd = d; best = [q[0], q[1]]; } }
    if (!best) { bd = 7; for (const [a, b] of edges) { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; if (!l) continue; const t = Math.max(0, Math.min(1, ((w[0] - a[0]) * dx + (w[1] - a[1]) * dy) / l)), q = [a[0] + t * dx, a[1] + t * dy], s = this.S2(q[0], q[1]), d = Math.hypot(s[0] - p[0], s[1] - p[1]); if (d < bd) { bd = d; best = q; } } }
    this.snapHit = !!best; return best || w;
  }

  // a click that the camera did not use (called by the app before its own selection logic). true = handled here
  click(hit) {
    const step = this.S.step; if (step === 'site' || !hit || hit.kind !== 'ground') return false;
    if (this.proposal) return true;
    const b = this.ws.bedAt(hit.x, hit.y);
    if (step === 'beds') {
      if (this.mode === 'whole') { const c = this.model.aCand.at(hit.x, hit.y); if (!c) { this.hint('Click a lawn of the plantable area.', 'warn'); return true; } this.propose({ type: 'wholePiece', extentIds: this.ws.lawnIds([c.id]), method: 'whole lawn' }); return true; }
      if (b) { if (b.bedId !== this.selBed || this.mode === 'idle') this.selectBed(b.bedId); return true; }
      if (this.selBed && this.mode !== 'edit') { this.selectBed(null); return !this.model.aCand.at(hit.x, hit.y); }      // a click beside the bed lets it go; on a lawn it also picks that lawn as the focus
      return false;
    }
    if (step === 'overlay' && b) { this.overlayBed = b.bedId; this.selBed = b.bedId; this.refresh(); return true; }
    return false;
  }
  // double-click: a bed opens for editing, a lawn becomes the focus and is brought into view
  dblclick(hit) {
    if (!hit || this.drawing() || this.proposal) return false; const g = hit.kind === 'ground' ? hit : hit.ground; if (!g) return false;
    if (this.S.step === 'beds') { const b = this.ws.bedAt(g.x, g.y); if (b) { this.selectBed(b.bedId); this.go('EDIT'); return true; } }
    const c = this.model.aCand.at(g.x, g.y); if (!c) return false;
    const ids = this.ws.lawnIds([c.id]); if (!ids.every((i) => this.S.sel.includes(i))) this.S.sel = ids; this.S.inspect = null; this.applyAll(); this.cam.fit({ kind: 'ids', ids: this.S.sel.slice() }); return true;
  }
  key(e) {
    const t = e.target, typing = t && t.matches && t.matches('input, select, textarea, [contenteditable]');
    if ((e.metaKey || e.ctrlKey) && (e.key === 'z' || e.key === 'Z') && !typing) { e.preventDefault(); if (this.busy() && !this.proposal) { this.cancelDraft(); this.refresh(); return true; } if (e.shiftKey) this.redo(); else this.undo(); return true; }
    if ((e.metaKey || e.ctrlKey) && (e.key === 'y' || e.key === 'Y') && !typing) { e.preventDefault(); this.redo(); return true; }
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    const step = this.S.step, tool = this.activeTool();
    if (e.key === 'Escape') {
      if (typing) { t.blur(); return true; }
      if (this.proposal) { this.cancelProposal(); return true; }
      if (this.draft || this.drag) { this.cancelDraft(); this.hint('Cancelled.'); this.refresh(); this.cam.flush(); return true; }
      if (this.areaDraw) { this.area = nextArea(this.area, 'ESC'); this.form.where = 'focus'; this.refresh(); return true; }
      if (step === 'beds' && this.mode !== 'idle') { this.go('ESC'); if (this.mode === 'idle') this.selBed = null, this.refresh(); return true; }
      return false;
    }
    if (typing) return false;
    if (e.key === 'Enter') { if ((tool === 'polygon' || tool === 'area') && this.draft) { this.closePolygon(); return true; } if (this.proposal && !this.proposal.conflicts.length) { this.commit(this.proposal); return true; } if (step === 'beds' && ['edit', 'add', 'cut', 'erase', 'split'].includes(this.mode)) { this.go('DONE'); return true; } if (step === 'beds' && this.mode === 'draw' && this.session) { this.go('DONE'); return true; } return false; }
    if (e.key === 'Backspace' || e.key === 'Delete') { if ((tool === 'polygon' || tool === 'area') && this.draft && this.draft.pts.length) { this.draft.pts.pop(); this.draft.closeable = false; this.draft.bad = false; this._live(true); this.drawEdit(); return true; } if (step === 'beds' && (this.mode === 'bed' || this.mode === 'edit') && this.selBed && !this.proposal) { this.removeBed(); return true; } return false; }
    if (step === 'beds' && !this.proposal) {
      const k = e.key.toUpperCase(), hit = SHAPE_TOOLS.find((x) => x[2] === k);
      if (hit) { if (this.mode === 'add' || this.mode === 'cut') this.setShape(hit[0]); else this.go('DRAW', { shape: hit[0] }); return true; }
      if (k === 'W') { this.useWhole(); return true; } if (k === 'V') { this.go('ESC'); return true; }
      if (this.bed()) { const ev = { E: 'EDIT', A: 'ADD', C: 'CUT', X: 'SPLIT' }[k]; if (ev) { this.go(ev); return true; } }
      if (e.key === '[' || e.key === ']') { this.brushR = Math.max(0.25, Math.min(4, Math.round((this.brushR + (e.key === ']' ? 0.25 : -0.25)) * 4) / 4)); this.refresh(); return true; }
    }
    return false;
  }

  // ---------------------------------------------------------------- conditions: form -> preview -> apply; scenario; fields
  whereIds() { const w = this.form.where; return w === 'site' || !this.S.sel.length ? this.allIds() : this.S.sel.slice(); }
  conditionDraft() { const f = this.form, d = { values: { ...f.values }, evidence: { kind: f.kind, date: f.date, method: f.method, observedPeriod: f.period } }; if (f.where === 'draw') d.geometry = f.geometry; else d.extentIds = this.whereIds(); return d; }
  previewCondition() { const f = this.form; if (f.where === 'draw' && !f.geometry) { f.preview = { ok: false, errors: [{ message: 'Draw the area first.' }] }; } else f.preview = this.ws.previewRecord(this.conditionDraft()); this.cond.open = 'add'; this.cond.entry = this.cond.entry === 'import' ? 'import' : 'fill'; this.refresh(); return f.preview; }
  applyCondition(ack = false) {
    const f = this.form, before = this.ws.getClassLegend('all'), n0 = before.classCount;
    try { const rec = this.ws.applyRecord(f.preview, { acknowledgeConflicts: ack }); f.preview = null; f.values = {}; f.geometry = null; if (f.where === 'draw') f.where = 'focus'; const after = this.ws.getClassLegend('all'); this.hint(`${rec.id} applied to ${rec.cells} cells · ${n0} → ${after.classCount} classes on the site`, 'info', { label: 'Undo', run: () => this.undo() }); } catch (e) { this.hint(e.message, 'warn'); }
    this.applyAll();
  }
  startAreaDraw() { this.cond.open = 'add'; this.cond.entry = 'fill'; this.form.where = 'draw'; this.form.geometry = null; this.form.preview = null; this.area = nextArea(this.area, 'START'); this.draft = null; if (this.S.view !== 'plan') this.toPlan(); else this.refresh(); }
  setScenario(id) { this.form.preview = null; this.ws.setScenario(id); this.hint(id === 'vancouver-demo' ? 'Demo scenario on: assumed regional values, not a measurement of these lawns. They are uniform, so they add no difference between places.' : 'Back to observed data: soil is unknown again.', id === 'vancouver-demo' ? 'note' : 'info'); }
  setScheme(id) { try { this.ws.setScheme(id); } catch (e) { this.hint(e.message, 'warn'); this.refresh(); } }
  defineField() {
    const F = this.fieldForm; try { const f = this.ws.defineField({ label: F.label, type: F.type, unit: F.unit, values: F.values, min: F.min, max: F.max, description: F.description, temporalContext: F.temporalContext }); this.fieldForm = { label: '', type: 'category', unit: '', values: '', min: '', max: '', description: '', temporalContext: '', error: null }; this.cond.entry = 'fill'; this.refresh(); this.hint(`Field “${f.label}” defined. It holds no value yet: state one for an area under Fill in.`, 'info', { label: 'Undo', run: () => this.undo() }); }
    catch (e) { F.error = e.message; this.refresh(); }
  }

  // ---------------------------------------------------------------- examples and files
  // A deterministic example made by the same bed engine as a hand drawing: planting bands about 2 m wide along both long edges of one
  // lawn, the middle left as lawn. It is a sample to edit, not a design by anyone, and no language model is involved.
  exampleLawn() { const sel = this.S.sel.find((i) => i.startsWith('cp.')); if (sel) return sel; const sc = this.scene, g = sc.groundAt(sc.w / 2, sc.h / 2), c = g && this.model.aCand.at(g.x, g.y); return c ? c.id : 'cp.mm.04'; }
  loadExample() {
    const id = this.exampleLawn(), lawn = this.ws.lawnOf(id), P = this.ws.tools.preview({ type: 'edgeBand', frameworkId: id, sides: 'both', widthM: 2, waveAmplitudeM: 0.5, waveLengthM: 16, name: `Sample bands · ${lawn ? lawn.name : id}`, demo: true, method: 'sample: edge bands (deterministic)' });
    if (this.proposal) this.cancelProposal(); this.mode = this.bed() ? 'bed' : 'idle';
    if (P.errors.length) { this.hint(P.errors[0].message, 'warn'); this.refresh(); return null; }
    if (P.conflicts.length) { this.proposal = P; P.decision = { action: 'confirm', why: 'overlap' }; this.refresh(); return P; }
    const r = this.commit(P, 'reject'); if (r) this.hint(`Sample loaded on ${lawn ? lawn.name : id}: two bands about 2 m wide, the middle left as lawn. Made by the geometry tools, not by AI. Edit it like any bed.`, 'note', { label: 'Undo', run: () => this.undo() }); return P;
  }
  loadSample() { return this.loadExample(); }
  async loadDemo() { try { const r = await fetch('docs/phase-02-1/demo/main-mall-demo-context.json'); if (!r.ok) throw new Error('the demo file is not on this server (' + r.status + ')'); this.importContextText(await r.text(), 'Demo design loaded: a hypothetical layout with assumed soil values, to show the whole path. Nothing in it is a UBC design or a measurement.'); } catch (e) { this.hint('The demo design could not be loaded: ' + e.message, 'warn'); this.refresh(); } }
  download(name, text, type = 'application/json') { const a = this.h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  exportContext() { const ctx = this.ws.getDesignContext(); const text = JSON.stringify(ctx); this.lastExport = { bytes: text.length, beds: ctx.beds.length }; this.download(`main-mall-design-context-${ctx.exportedAt.slice(0, 10)}.json`, text); this.hint(`Design context written: ${ctx.beds.length} bed${ctx.beds.length === 1 ? '' : 's'}, ${ctx.cells.length} cells, ${(text.length / 1e6).toFixed(1)} MB.`); this.refresh(); return ctx; }
  importContextText(text, okText) { try { const r = this.ws.importContext(JSON.parse(text)); this.selBed = null; this.mode = 'idle'; this.hint(okText && !r.warnings.length ? okText : `Design loaded: ${r.beds} bed${r.beds === 1 ? '' : 's'}, ${r.records} condition record${r.records === 1 ? '' : 's'}${r.fields ? `, ${r.fields} field${r.fields === 1 ? '' : 's'}` : ''}.${r.warnings.length ? ' ' + r.warnings.join(' ') : ''}${r.overlayMatchesFile ? '' : ' The overlay was recomputed and differs from the one written in the file.'}`, r.warnings.length ? 'note' : 'info', { label: 'Undo', run: () => this.undo() }); } catch (e) { this.hint('The file was not loaded: ' + (e.message || e), 'warn'); } this.applyAll(); }

  _api() {
    const ui = this, ws = this.ws;
    return {
      apiVersion: DESIGN_API_VERSION, extension: DESIGN_EXTENSION, workspace: ws,
      getCells: (extent, o) => ws.getCells(extent, o), getClassLegend: (extent) => ws.getClassLegend(extent), getBeds: () => ws.getBeds(), getBedOverlay: (id, o) => ws.getBedOverlay(id, o), getOverlaySummary: () => ws.getOverlaySummary(),
      getDesignContext: (o) => ws.getDesignContext(o), queryAt: (x, y) => ws.queryAt(x, y), coverage: (extent) => ws.coverage(extent),
      lawns: () => JSON.parse(JSON.stringify(ws.lawns)), fields: () => ws.listFields(), schemes: SCHEMES, scopeStats: (ids) => ws.scopeStats(ids), previewRule: (spec, extent) => ws.previewRule(spec, extent),
      tools: { schemas: TOOL_SCHEMAS, run: (name, args) => ws.tools.run(name, args) },
      // the reserved model connection: real state, real tools, nothing simulated
      assistant: { status: () => ui.provider.describe(), context: () => assistantContext(ws, ui.assistantUi()), tools: (step) => ui.assistant.list(step || ui.S.step), run: (name, args, o) => ui.assistant.run(name, args, o), apply: (id, o) => { const r = ui.assistant.apply(id, o); return r; }, discard: (id) => ui.assistant.discard(id), runCalls: (calls, o) => ui.assistant.runCalls(calls, o) },
      llm: { connected: false, status: 'API pending', note: 'LLM live integration: NOT IMPLEMENTED (API pending). GP.design.assistant holds the provider state, the context and the tools a model will call.' },
      camera: { report: (t) => ui.cam.report(t), safeRect: (a) => ui.cam.safeRect(a), obstacles: () => ui.cam.obstacles(), fit: (t, o) => ui.cam.fit(t, o), focus: () => ui.focus(), backToSite: () => ui.backToSite(), target: () => ui.cam.target, pending: () => ui.cam.pending },
      machine: { table: BED_TABLE, stepCamera: STEP_CAMERA, commitPolicy: COMMIT_POLICY },
      ui: { state: () => ({ step: ui.S.step, view: ui.S.view, mode: ui.mode, shape: ui.shape, tool: ui.activeTool(), drawing: ui.drawing(), busy: ui.busy(), brushR: ui.brushR, selBed: ui.selBed, targetBed: ui.targetBed() ? ui.targetBed().bedId : null, session: ui.session, overlayBed: ui.overlayBed, proposal: ui.proposal ? { ...proposalJSON(ui.proposal), decision: ui.proposal.decision } : null, lastDecision: ui.lastDecision || null, draftPoints: ui.draft && ui.draft.pts ? ui.draft.pts.length : 0, live: ui.draft && ui.draft.live ? { areaM2: ui.draft.live.areaM2, outM2: ui.draft.live.outM2, conflicts: (ui.draft.live.conf || []).map((c) => c.bedId) } : null, tag: ui.tagEl.hidden ? null : ui.tagEl.dataset.text, message: ui.msg ? { text: ui.msg.text, kind: ui.msg.kind, action: ui.msg.action ? ui.msg.action.label : null } : null, vis: ui.vis(), selection: ui.S.sel.slice(), focusLabel: ui.focusLabel(), workArea: ws.workAreaIds(), scheme: ws.scheme, scenario: ws.activeScenarioId, cond: { ...ui.cond }, area: ui.area, loaded: ui.loadInfo, labels: ui.labels.filter((l) => l.e.style.display !== 'none').map((l) => l.text), preview: ui.form.preview ? { ok: ui.form.preview.ok, cells: ui.form.preview.cells, conflicts: (ui.form.preview.conflicts || []).length } : null, assistant: ui.provider.describe().state }),
        setStep: (s) => ui.setStep(s), go: (ev, o) => ui.go(ev, o), selectBed: (id) => ui.selectBed(id), set: (o) => { Object.assign(ui, o); ui.refresh(); }, handles: () => ui.handles(), instance: () => ui, hash: () => hash8(JSON.stringify(ws.getBeds())), bbox: (id) => bboxMP(toMP(ui.bed(id).geometry)), area: (mp) => areaMP(mp) },
    };
  }
}
