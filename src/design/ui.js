// Phase 02 workspace on the site canvas: the workflow strip (Site / Conditions / Beds / Overlay), the drawing
// tools, and the display of cells, classes, beds and overlay. It draws and edits; every number comes from
// DesignWorkspace (src/design/workspace.js), every site value from the site model.
import { DesignWorkspace, DESIGN_API_VERSION } from './workspace.js';
import { classColor } from './cells.js';
import { toMP, fromMP, areaMP, union, intersection, difference, capsule, disc, freehandRing, closeRing, labelPoint, polyArea, vertexCount, ringSelfIntersections, hash8, bboxMP } from './geomops.js';
import { TOOL_SCHEMAS, proposalJSON } from './beds.js';
import { renderPanel, renderFlow, renderProposal, legendBox, inspectRows, layerRows } from './panels.js';

export const STEPS = [['site', 'Site'], ['conditions', 'Conditions'], ['beds', 'Beds'], ['overlay', 'Overlay']];
export const TOOLS = [['select', 'Select', 'V', 'Pick a bed; drag its corners'], ['whole', 'Whole lawn', 'W', 'Click a lawn piece to take all of it'], ['polygon', 'Polygon', 'P', 'Click corners; click the first corner or press Enter to close'],
  ['freehand', 'Freehand', 'D', 'Press and draw a closed outline'], ['brush', 'Brush', 'B', 'Paint the bed with a round brush'], ['erase', 'Erase', 'E', 'Rub parts of beds away'], ['split', 'Split', 'X', 'Drag a line across the selected bed']];
const PRESET = { site: { classes: false, grid: false, beds: true, overlay: false }, conditions: { classes: true, grid: true, beds: true, overlay: false }, beds: { classes: false, grid: false, beds: true, overlay: false }, overlay: { classes: false, grid: true, beds: true, overlay: true } };
const GRID_ZOOM = 9, ID_ZOOM = 34;                      // px per metre at which cell edges and cell ids appear
const BED = { fill: '#A9C196', line: '#3F5A35', sel: '#D4573B' };
const todayLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function initDesign(ctx) { return new DesignUI(ctx); }

class DesignUI {
  constructor(ctx) {
    Object.assign(this, ctx);                              // model, scene, S, app, h, fmt, applyAll, setView, fit, homeCamera, writeUrl, Q
    let storage = null; try { storage = this.Q.get('store') === '0' ? null : window.localStorage; } catch { storage = null; }
    this.ws = new DesignWorkspace(this.model, { storage, today: todayLocal() });
    this.loadInfo = this.ws.load();
    this.tool = 'select'; this.mode = 'new'; this.brushR = 1; this.tolM = 0.15; this.snap = true; this.selBed = null;
    this.draft = null; this.proposal = null; this.cursor = null; this.msg = null; this.areaDraw = false; this.vdrag = null;
    this.form = { open: false, where: 'selection', geometry: null, values: {}, kind: 'observation', date: this.ws.today, method: '', period: '', preview: null };
    this.imp = null; this.overlayBed = null; this.labels = []; this.labelKey = ''; this.paintKey = '';
    this._dom(); this._bind();
    this.ws.setSun(this.S.day, this.S.variant);
    this.ws.on((type, d) => this._changed(type, d));
    this.api = this._api();
    const dv = this.model.doc.site.dataVersion || '1.0.0', foot = document.querySelector('#foot');
    if (foot) foot.append(' · ', this.h('a', { href: 'docs/phase-02/PLANTABLE_AUDIT.md', title: 'Site data version. 1.1 holds every central lawn panel whole, up to its paving edge; 1.0 is the Phase 01 record (?data=1.0).', 'data-site-data': dv }, 'Site data ' + dv.split('.').slice(0, 2).join('.')));
    if (this.loadInfo && this.loadInfo.migratedFrom) this.say(`Your saved design was drawn on site data ${this.loadInfo.migratedFrom}. The plantable area now also holds the lawn beside the diagonal path and at the cairn; your beds are unchanged and the overlay was recomputed.`);
  }

  // ---------------------------------------------------------------- what is shown
  vis() { const p = PRESET[this.S.step] || PRESET.site, o = this.S.dl || {}, v = {}; for (const k of Object.keys(p)) v[k] = k in o ? !!o[k] : p[k]; if (this.S.view === 'section') return { classes: false, grid: false, beds: false, overlay: false }; return v; }
  theme() { const v = this.vis(); return v.classes || v.overlay ? 'analysis' : this.S.step === 'beds' ? 'design' : null; }
  scopeIds() { return this.S.sel.length ? this.S.sel.slice() : this.model.candidates.map((c) => c.id); }
  scopeLabel() { const S = this.S, m = this.model; if (!S.sel.length) return 'All plantable areas'; const secs = [...new Set(S.sel.map((id) => m.byId.get(id).sectionId))]; const whole = secs.every((s) => m.resolveCandidateIds([s]).every((i) => S.sel.includes(i))) && S.sel.length === secs.reduce((n, s) => n + m.resolveCandidateIds([s]).length, 0); return whole ? secs.map((s) => 'S' + s.slice(-1)).join(' + ') : S.sel.length === 1 ? S.sel[0] : `${S.sel.length} lawn pieces`; }
  leftInset() { return this.S.step !== 'site' && !this.panelHidden && innerWidth >= 900 ? 304 : 40; }
  drawing() { return this.S.view !== 'section' && ((this.S.step === 'beds' && this.tool !== 'select') || (this.S.step === 'conditions' && this.areaDraw)); }
  activeTool() { return this.S.step === 'conditions' && this.areaDraw ? 'area' : this.S.step === 'beds' ? this.tool : 'select'; }
  bed(id = this.selBed) { return id ? this.ws.beds.find((b) => b.bedId === id) || null : null; }

  setStep(step) {
    if (!STEPS.some((s) => s[0] === step) || step === this.S.step) return; const S = this.S, from = S.step;
    this.cancelDraft(); this.proposal = null; this.areaDraw = false; S.step = step; S.dl = {}; this.msg = null;
    if (step !== 'site') { S.inspect = null; if (S.layersOpen && innerWidth < 1200) S.layersOpen = false; }
    if (step === 'overlay' && !this.overlayBed) this.overlayBed = this.selBed || (this.ws.beds[0] && this.ws.beds[0].bedId) || null;
    if ((step === 'conditions' || step === 'beds') && S.view !== 'plan') this.setView('plan'); else this.applyAll();
    if (from === 'site' || step === 'site' || !this.scene._userMoved) { if (S.sel.length && step !== 'site') this.fit(); else if (!this.scene._userMoved || step === 'site') this.scene.flyTo(this.homeCamera()); }
  }
  setTool(t) { if (!TOOLS.some((k) => k[0] === t)) return; this.cancelDraft(); this.proposal = null; this.tool = t; this.msg = null; if ((t === 'split') && !this.bed()) this.say('Select a bed first, then drag a line across it.', 'warn'); this.refresh(); }
  say(text, kind = 'info') { this.msg = text ? { text, kind } : null; }
  refresh() { this.paint(); renderPanel(this); renderProposal(this); renderFlow(this); this._cursorStyle(); this.drawEdit(); }
  _cursorStyle() { this.app.dataset.draw = this.drawing() ? this.activeTool() : 'select'; this.app.dataset.step = this.S.step; this.app.dataset.panel = this.S.step !== 'site' && !this.panelHidden ? '1' : '0'; }

  // called by the app after every state change
  apply() { if (this.S.step !== 'beds' && this.tool !== 'select') this.tool = 'select'; if (this.S.day !== this.ws.day || this.S.variant !== this.ws.variant) this.ws.setSun(this.S.day, this.S.variant); this.refresh(); }
  _changed(type, d) {
    if (this.selBed && !this.bed()) this.selBed = null; if (this.overlayBed && !this.bed(this.overlayBed)) this.overlayBed = (this.ws.beds[0] && this.ws.beds[0].bedId) || null;
    if (type === 'restore') { this.form.preview = null; this.proposal = null; this.draft = null; }
    if (this._quiet) return; this.applyAll();
  }

  // ---------------------------------------------------------------- draped drawing: class fills, beds, overlay; linework; labels
  paint() {
    const V = this.vis(), ws = this.ws, sc = this.scene, step = this.S.step, ids = this.scopeIds(), beds = ws.beds;
    const need = V.classes || V.overlay || (V.grid && (step === 'conditions' || step === 'overlay'));
    if (need) ws._ensure();
    const key = [step, JSON.stringify(V), ids.join(','), ws.changeSeq, ws.condSeq, ws.ruleVersion, ws.activeScenarioId, this.selBed, this.overlayBed, beds.map((b) => b.bedId + ':' + b.revision).join(',')].join('|');
    if (key === this.paintKey) return; this.paintKey = key;
    const g0 = ws.grid, xyOf = (c) => c._xy || (c._xy = g0.xyMP(c.mpUV)), labels = [];
    const hatch = (g, col = 'rgba(70,74,66,.55)') => { const p = document.createElement('canvas'); p.width = p.height = 9; const pg = p.getContext('2d'); pg.strokeStyle = col; pg.lineWidth = 1; pg.beginPath(); pg.moveTo(-2, 11); pg.lineTo(11, -2); pg.moveTo(-6.5, 6.5); pg.lineTo(6.5, -6.5); pg.moveTo(2.5, 15.5); pg.lineTo(15.5, 2.5); pg.stroke(); return g.createPattern(p, 'repeat'); };
    sc.designPaint((g, P) => {
      let any = false;
      const add = (path, mp) => { for (const poly of mp) for (const r of poly) { for (let i = 0; i < r.length; i++) { const q = P(r[i][0], r[i][1]); if (i) path.lineTo(q[0], q[1]); else path.moveTo(q[0], q[1]); } path.closePath(); } };
      if (V.classes) {
        const by = new Map(); for (const c of ws._cells(ids)) { let e = by.get(c.cls.id); if (!e) by.set(c.cls.id, e = { path: new Path2D(), cls: c.cls }); add(e.path, xyOf(c)); }
        g.globalAlpha = V.overlay ? 0.38 : 0.96; for (const e of by.values()) { g.fillStyle = classColor(e.cls.n); g.fill(e.path, 'nonzero'); if (e.cls.hasUnknown) { g.fillStyle = hatch(g, 'rgba(70,74,66,.38)'); g.fill(e.path, 'nonzero'); } } g.globalAlpha = 1; any = any || by.size > 0;
      }
      for (const b of beds) {
        const mp = toMP(b.geometry), path = new Path2D(); add(path, mp);
        if (V.overlay) {
          g.fillStyle = '#FFFFFF'; g.fill(path, 'evenodd');
          for (const [cid, reg] of ws.bedRegions(b)) { const n = +cid, rp = new Path2D(), xy = g0.xyMP(reg.mpUV); add(rp, xy); g.fillStyle = classColor(n); g.fill(rp, 'evenodd'); const cls = ws._fragments(b).fragments.find((f) => f.cell.cls.id === cid).cell.cls; if (cls.hasUnknown) { g.fillStyle = hatch(g); g.fill(rp, 'evenodd'); }
            for (const part of reg.parts) if (part.areaM2 >= 1.2 && part.clearance >= 0.42) { const q = this.model.xy(part.label[0], part.label[1]); labels.push({ cls: 'cnum', text: cid, x: q[0], y: q[1], w: part.areaM2 }); } }
          any = true;
        } else if (V.beds && (step === 'beds' || step === 'site')) { g.globalAlpha = step === 'beds' ? (b.bedId === this.selBed ? 0.92 : 0.78) : 0.5; g.fillStyle = BED.fill; g.fill(path, 'evenodd'); g.globalAlpha = 1; any = true; }
      }
      return any;
    });
    // linework
    const ringsOf = (mp) => mp.flatMap((p) => p);
    const set = (k, spec) => sc.designLines(k, spec);
    const bedRings = V.beds || V.overlay ? beds.filter((b) => b.bedId !== this.selBed || step === 'site').flatMap((b) => ringsOf(toMP(b.geometry))) : [];
    set('beds', bedRings.length ? { rings: bedRings, color: BED.line, width: V.overlay ? 1.9 : step === 'beds' ? 1.5 : 1.25, order: 16, lift: 0.14 } : null);
    const sb = (V.beds || V.overlay) && step !== 'site' ? this.bed() : null;
    set('bedSel', sb ? { rings: ringsOf(toMP(sb.geometry)), color: BED.sel, width: 2.1, order: 17, lift: 0.15 } : null);
    set('extent', step === 'beds' && this.S.sel.length ? { rings: this.S.sel.flatMap((id) => ringsOf(toMP(this.model.byId.get(id).geometry))), color: '#5E6B57', width: 1.2, dashed: true, dash: 1.1, gap: 0.8, order: 12, lift: 0.11 } : null);
    if (V.overlay) { const rr = []; for (const b of beds) for (const [, reg] of ws.bedRegions(b)) rr.push(...ringsOf(g0.xyMP(reg.mpUV))); set('ovEdges', rr.length ? { rings: rr, color: '#FFFFFF', width: 1.3, order: 15, lift: 0.12 } : null); } else set('ovEdges', null);
    const zoomOk = sc.camera.zoom >= GRID_ZOOM;
    if (V.grid && V.classes && !V.overlay) set('grid', { rings: ws._cells(ids).flatMap((c) => ringsOf(xyOf(c))), color: '#FFFFFF', width: 0.9, order: 13, lift: 0.1, rev: 'c' + ids.join(','), visible: zoomOk }); else set('grid', null);
    if (V.grid && V.overlay) set('ovGrid', { rings: beds.flatMap((b) => ws._fragments(b).fragments.flatMap((f) => ringsOf(g0.xyMP(f.mpUV)))), color: '#FFFFFF', width: 0.8, order: 13, lift: 0.1, rev: 'o' + beds.map((b) => b.bedId + ':' + b.revision).join(','), visible: zoomOk }); else set('ovGrid', null);
    const recs = step === 'conditions' ? ws.scenario.records.filter((r) => r.level === 'user') : [];
    set('records', recs.length ? { rings: recs.flatMap((r) => ringsOf(toMP(r.geometry))), color: '#9A4330', width: 1.15, dashed: true, order: 15, lift: 0.13 } : null);
    // labels: class numbers of the larger class regions; bed names while drawing beds
    if (V.classes && !V.overlay) { const cells = ws._cells(ids), fw = union(...ids.map((id) => g0.frameworkUV.get(id))); for (const [cid, full] of g0.regions(cells, (c) => c.cls.id)) for (const poly of intersection(full, fw)) { const a = polyArea(poly); if (a < 9) continue; const l = labelPoint(poly); if (l[2] < 0.9) continue; const q = this.model.xy(l[0], l[1]); labels.push({ cls: 'cnum', text: cid, x: q[0], y: q[1], w: a }); } }
    if ((step === 'beds' || step === 'site') && V.beds) for (const b of beds) { let big = null; for (const p of toMP(b.geometry)) if (!big || polyArea(p) > polyArea(big)) big = p; const l = labelPoint(big); labels.push({ cls: 'bname', text: step === 'beds' ? `${b.name} · ${this.fmt(b.areaM2, b.areaM2 < 10 ? 1 : 0)} m²` : b.name, x: l[0], y: l[1], w: 1e6 + b.areaM2 }); }
    labels.sort((a, b) => b.w - a.w);
    for (const l of this.labels) l.e.remove();
    this.labels = labels.map((l) => { const e = this.h('div', { class: 'lab dz ' + l.cls }, l.text); this.labelHost.append(e); return { e, pos: [l.x, l.y, sc.zAt(l.x, l.y) + 0.3], text: l.text, cls: l.cls }; });
    this.idLabels = null; sc.requestRender();
  }

  // every frame: grid by zoom, label positions, the editing canvas
  afterRender() {
    const sc = this.scene, z = sc.camera.zoom, V = this.vis();
    for (const k of ['grid', 'ovGrid']) { const o = sc.dLines.get(k); if (o && o.o.visible !== (z >= GRID_ZOOM)) { o.o.visible = z >= GRID_ZOOM; sc.requestRender(); } }
    const placed = [], ui = this.app.dataset.ui !== '0';
    for (const l of this.labels) { const p = sc.project(...l.pos), w = l.text.length * (l.cls === 'cnum' ? 7.4 : 6.2) + 10, r = [p[0] - w / 2, p[1] - 8, p[0] + w / 2, p[1] + 8];
      const ok = ui && p[0] > 4 && p[1] > 4 && p[0] < sc.w - 4 && p[1] < sc.h - 4 && !placed.some((q) => !(r[2] < q[0] || r[0] > q[2] || r[3] < q[1] || r[1] > q[3]));
      l.e.style.display = ok ? '' : 'none'; if (ok) { placed.push(r); l.e.style.left = p[0] + 'px'; l.e.style.top = p[1] + 'px'; } }
    // cell ids, only when a cell is large on screen
    const wantIds = ui && V.grid && (V.classes || V.overlay) && z >= ID_ZOOM, host = this.idHost; host.style.display = wantIds ? '' : 'none';
    if (wantIds) { const g = this.ws.grid, a = sc.groundAt(0, 0), b = sc.groundAt(sc.w, sc.h), c = sc.groundAt(sc.w, 0), d = sc.groundAt(0, sc.h), out = [];
      if (a && b && c && d) { const xs = [a.x, b.x, c.x, d.x], ys = [a.y, b.y, c.y, d.y], x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); for (const cell of g.list) { const s = cell.centre; if (s[0] < x0 || s[0] > x1 || s[1] < y0 || s[1] > y1 || cell.areaM2 < 0.5) continue; out.push(cell); if (out.length > 260) break; } }
      host.replaceChildren(...(out.length <= 260 ? out.map((cell) => { const p = sc.project(cell.centre[0], cell.centre[1], sc.zAt(cell.centre[0], cell.centre[1])); const e = this.h('div', { class: 'lab dz cid', style: `left:${p[0]}px;top:${p[1] + 13}px` }, cell.id.slice(2)); return e; }) : [])); }
    this.drawEdit();
  }

  // ---------------------------------------------------------------- the editing canvas (screen space, above the model)
  S2(x, y) { const p = this.scene.project(x, y, this.scene.zAt(x, y) + 0.1); return [p[0], p[1]]; }
  _path(g, mp) { g.beginPath(); for (const poly of mp) for (const r of poly) { r.forEach((q, i) => { const p = this.S2(q[0], q[1]); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); } }
  drawEdit() {
    const cv = this.editCanvas, sc = this.scene, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(sc.w * dpr) || cv.height !== Math.round(sc.h * dpr)) { cv.width = Math.round(sc.w * dpr); cv.height = Math.round(sc.h * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, sc.w, sc.h); if (this.S.view === 'section' || this.app.dataset.ui === '0') return;
    const hatch = (col) => { const p = document.createElement('canvas'); p.width = p.height = 8; const pg = p.getContext('2d'); pg.strokeStyle = col; pg.lineWidth = 1.1; pg.beginPath(); pg.moveTo(-2, 10); pg.lineTo(10, -2); pg.moveTo(-6, 6); pg.lineTo(6, -6); pg.moveTo(2, 14); pg.lineTo(14, 2); pg.stroke(); return g.createPattern(p, 'repeat'); };
    const tool = this.activeTool(), D = this.draft, P = this.proposal, step = this.S.step;
    // a proposal waiting for a decision: what is kept, what the lawn edge cuts off, where it meets another bed
    if (P && step === 'beds') {
      if (P.clipped) { this._path(g, P.clipped.geometry); g.fillStyle = hatch('rgba(120,124,116,.75)'); g.fill('evenodd'); g.setLineDash([4, 3]); g.strokeStyle = '#8A8E86'; g.lineWidth = 1; g.stroke(); g.setLineDash([]); }
      const shown = P.results && P.op !== 'erase' ? P.results.map((r) => r.geometry) : [P.geometry];
      for (const mp of shown) { this._path(g, mp); g.fillStyle = 'rgba(150,180,128,.42)'; g.fill('evenodd'); g.strokeStyle = BED.line; g.lineWidth = 1.8; g.stroke(); }
      for (const c of P.conflicts) { this._path(g, c.geometry); g.fillStyle = 'rgba(212,87,59,.22)'; g.fill('evenodd'); g.fillStyle = hatch('rgba(212,87,59,.9)'); g.fill('evenodd'); g.strokeStyle = '#D4573B'; g.lineWidth = 1.4; g.stroke(); }
    }
    // condition area: drawn outline and the cells a preview would change
    if (step === 'conditions') {
      const f = this.form, pv = f.preview;
      if (pv && pv.ok && pv.draft.geometry) { this._path(g, toMP(pv.draft.geometry)); g.fillStyle = 'rgba(212,87,59,.10)'; g.fill('evenodd'); g.fillStyle = hatch('rgba(154,67,48,.55)'); g.fill('evenodd'); g.strokeStyle = '#9A4330'; g.lineWidth = 1.5; g.stroke(); }
      else if (f.where === 'draw' && f.geometry) { this._path(g, toMP(f.geometry)); g.setLineDash([5, 3]); g.strokeStyle = '#9A4330'; g.lineWidth = 1.4; g.stroke(); g.setLineDash([]); }
      for (const p of this.ws.scenario.points) { const q = this.S2(p.x, p.y); g.beginPath(); g.moveTo(q[0], q[1] - 6); g.lineTo(q[0] + 5, q[1]); g.lineTo(q[0], q[1] + 6); g.lineTo(q[0] - 5, q[1]); g.closePath(); g.fillStyle = p.appliedAs ? '#9A4330' : '#fff'; g.fill(); g.strokeStyle = '#9A4330'; g.lineWidth = 1.4; g.stroke(); }
    }
    // corners of the selected bed
    if (step === 'beds' && tool === 'select' && !P) { const H = this.handles(); if (H) { if (this.vdrag) { this._path(g, this.vdrag.mp); g.strokeStyle = this.vdrag.bad ? '#D4573B' : BED.line; g.lineWidth = 1.6; g.setLineDash(this.vdrag.bad ? [4, 3] : []); g.stroke(); g.setLineDash([]); }
      for (const m of H.mids) { g.beginPath(); g.arc(m.s[0], m.s[1], 2.6, 0, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#8DA381'; g.lineWidth = 1; g.stroke(); }
      for (const v of H.verts) { g.beginPath(); g.rect(v.s[0] - 3.5, v.s[1] - 3.5, 7, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = BED.sel; g.lineWidth = 1.4; g.stroke(); } } }
    if (!this.drawing()) return;
    const cur = this.cursor, col = this.mode === 'cut' || tool === 'erase' ? '#B8442B' : tool === 'area' ? '#9A4330' : BED.line, soft = this.mode === 'cut' || tool === 'erase' ? 'rgba(212,87,59,.22)' : tool === 'area' ? 'rgba(212,87,59,.12)' : 'rgba(150,180,128,.42)';
    if ((tool === 'polygon' || tool === 'area') && D && D.pts.length) {
      const s = D.pts.map((q) => this.S2(q[0], q[1])), c = cur ? this.S2(cur[0], cur[1]) : null;
      g.beginPath(); s.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (c) g.lineTo(c[0], c[1]); if (s.length > 1) { g.fillStyle = soft; g.fill(); } g.strokeStyle = D.bad ? '#D4573B' : col; g.lineWidth = 1.6; g.stroke();
      if (c && s.length > 1) { g.setLineDash([3, 3]); g.beginPath(); g.moveTo(c[0], c[1]); g.lineTo(s[0][0], s[0][1]); g.strokeStyle = col; g.lineWidth = 1; g.stroke(); g.setLineDash([]); }
      s.forEach((p, i) => { g.beginPath(); if (i === 0) g.arc(p[0], p[1], D.closeable ? 6.5 : 4.5, 0, 7); else g.rect(p[0] - 3, p[1] - 3, 6, 6); g.fillStyle = i === 0 && D.closeable ? col : '#fff'; g.fill(); g.strokeStyle = col; g.lineWidth = 1.4; g.stroke(); });
    }
    if (tool === 'freehand' && D && D.pts.length > 1) { g.beginPath(); D.pts.forEach((q, i) => { const p = this.S2(q[0], q[1]); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.fillStyle = soft; g.fill(); g.strokeStyle = col; g.lineWidth = 1.6; g.stroke(); }
    if ((tool === 'brush' || tool === 'erase') && D && D.mp && D.mp.length) { if (D.out && D.out.length) { this._path(g, D.out); g.fillStyle = hatch('rgba(120,124,116,.6)'); g.fill('evenodd'); } this._path(g, D.keep || D.mp); g.fillStyle = soft; g.fill('evenodd'); g.strokeStyle = col; g.lineWidth = 1.2; g.stroke(); }
    if (tool === 'split' && D && D.pts.length === 2) { const a = this.S2(...D.pts[0]), b = this.S2(...D.pts[1]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.strokeStyle = '#D4573B'; g.lineWidth = 1.6; g.setLineDash([6, 3]); g.stroke(); g.setLineDash([]); }
    if (cur && (tool === 'brush' || tool === 'erase')) { g.beginPath(); for (let i = 0; i <= 40; i++) { const t = (i / 40) * 2 * Math.PI, p = this.S2(cur[0] + Math.cos(t) * this.brushR, cur[1] + Math.sin(t) * this.brushR); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } g.strokeStyle = col; g.lineWidth = 1.2; g.stroke(); }
    if (cur && this.snapHit) { const p = this.S2(cur[0], cur[1]); g.beginPath(); g.arc(p[0], p[1], 7, 0, 7); g.strokeStyle = '#D4573B'; g.lineWidth = 1.2; g.stroke(); }
  }

  // ---------------------------------------------------------------- pointer: tools take the left button; right drag and wheel stay with the camera
  _dom() {
    const h = this.h, app = this.app, stage = app.querySelector('#stage');
    this.stage = stage; this.canvas = app.querySelector('#c3d');
    this.editCanvas = h('canvas', { id: 'draw', 'aria-hidden': 'true' }); stage.append(this.editCanvas);
    this.labelHost = app.querySelector('#labels'); this.idHost = h('div', { id: 'cellIds' }); this.labelHost.append(this.idHost);
    this.flow = h('nav', { id: 'flow', 'aria-label': 'Workflow' }); this.panel = h('aside', { id: 'work', 'aria-label': 'Design step', hidden: true }); this.propbar = h('div', { id: 'propbar', role: 'status', hidden: true });
    app.append(this.flow, this.panel, this.propbar);
  }
  _bind() {
    const st = this.stage, on = (t, f) => st.addEventListener(t, f, true);
    on('pointerdown', (e) => this._down(e)); on('pointermove', (e) => this._move(e)); on('pointerup', (e) => this._up(e)); on('pointercancel', () => { if (this.drag) { this.drag = null; this.cancelDraft(); this.refresh(); } });
    on('dblclick', (e) => { if (this.drawing() && (this.activeTool() === 'polygon' || this.activeTool() === 'area') && e.target === this.canvas) { e.stopPropagation(); e.preventDefault(); this.closePolygon(); } });
    this.canvas.addEventListener('pointerleave', () => { if (!this.drag) { this.cursor = null; this.drawEdit(); } });
    this.canvas.addEventListener('contextmenu', (e) => { if (this.S.step === 'beds' && this.tool === 'select') { const H = this.handles(), p = this._px(e), v = H && this._nearest(H.verts, p, 8)[0]; if (v) { e.preventDefault(); e.stopPropagation(); this.deleteVertex(v); } } }, true);
  }
  _px(e) { const r = this.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  _nearest(list, p, r) { let best = null, bd = r; for (const q of list) { const d = Math.hypot(q.s[0] - p[0], q.s[1] - p[1]); if (d <= bd) { bd = d; best = q; } } return [best, bd]; }
  _world(e) { const p = this._px(e), g = this.scene.groundAt(p[0], p[1]); return g ? [g.x, g.y] : null; }
  _down(e) {
    if (e.button !== 0 || e.target !== this.canvas || this.S.view === 'section') return;
    const tool = this.activeTool(), p = this._px(e);
    if (tool === 'select') {                     // corners of the selected bed take the press; everything else goes to the camera and the app
      if (this.S.step !== 'beds' || this.proposal) return; const H = this.handles(); if (!H) return;
      const [v0, dv] = this._nearest(H.verts, p, 8), [m0, dm] = this._nearest(H.mids, p, 7), m = m0 && (!v0 || dm < dv) ? m0 : null, v = m ? null : v0; if (!v && !m) return;      // the handle under the pointer, corner or midpoint, whichever is nearer
      e.stopPropagation(); e.preventDefault(); this.canvas.setPointerCapture(e.pointerId);
      const mp = toMP(this.bed().geometry); let at = v; if (m) { mp[m.pi][m.ri].splice(m.i + 1, 0, [m.x, m.y]); at = { pi: m.pi, ri: m.ri, i: m.i + 1 }; }
      this.vdrag = { mp, ...at, moved: !!m, bad: false }; this.drag = { kind: 'vertex' }; this.drawEdit(); return;
    }
    e.stopPropagation(); e.preventDefault(); this.canvas.setPointerCapture(e.pointerId);
    const w = this._world(e); this.drag = { kind: tool, x: p[0], y: p[1], moved: false }; if (!w) return;
    if (tool === 'freehand') this.draft = { pts: [w] };
    else if (tool === 'brush' || tool === 'erase') { this.draft = { pts: [w], mp: [[disc(w, this.brushR)]], last: w }; this._brushClip(); }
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
      else if (tool === 'brush' || tool === 'erase') { if (Math.hypot(w[0] - D.last[0], w[1] - D.last[1]) >= Math.max(0.04, this.brushR / 6)) { try { D.mp = union(D.mp, [[capsule(D.last, w, this.brushR)]]); } catch { /* a failed union of one dab is skipped; the next dab covers it */ } D.pts.push(w); D.last = w; this._brushClip(); } }
      else if (tool === 'split') D.pts[1] = w;
    }
    this._raf();
  }
  _raf() { if (this._rq) return; this._rq = requestAnimationFrame(() => { this._rq = 0; this.drawEdit(); }); }
  // while painting: the part of the stroke on the working lawn (kept) and the part off it (shown hatched, not painted)
  _brushClip() { const D = this.draft; if (this.activeTool() !== 'brush') { D.keep = null; D.out = null; return; } const now = performance.now(); if (D.t && now - D.t < 70) return; D.t = now; try { const fw = this.ws.tools.frameworkMP(this.S.sel.length ? this.S.sel : 'all'); D.keep = intersection(D.mp, fw); D.out = difference(D.mp, fw); } catch { D.keep = null; D.out = null; } }
  _up(e) {
    const d = this.drag; if (!d) return; this.drag = null; e.stopPropagation(); try { this.canvas.releasePointerCapture(e.pointerId); } catch { /* not captured */ }
    const tool = d.kind, w = this._world(e), p = this._px(e);
    if (tool === 'vertex') { const v = this.vdrag; this.vdrag = null; if (v.moved && !v.bad) this.propose({ type: 'editBed', bedId: this.selBed, geometry: fromMP(v.mp), extentIds: 'all', method: 'edit corners' }, { confirmClip: true }); else if (v.bad) { this.say('That would make the outline cross itself. The corner was put back.', 'warn'); this.refresh(); } else this.drawEdit(); return; }
    if (tool === 'polygon' || tool === 'area') { if (d.moved || !w) return; const D = this.draft || (this.draft = { pts: [] }); if (D.closeable) { this.closePolygon(); return; } const q = this.snap ? this._snap(w, p) : w, l = D.pts[D.pts.length - 1]; if (l) { const a = this.S2(...l); if (Math.hypot(a[0] - p[0], a[1] - p[1]) < 4) return; } if (D.bad) { this.say('That corner would make the outline cross itself.', 'warn'); renderPanel(this); return; } D.pts.push(q); if (this.msg) { this.msg = null; renderPanel(this); } this.drawEdit(); return; }
    if (tool === 'whole') { if (d.moved || !w) return; const c = this.model.aCand.at(w[0], w[1]); if (!c) { this.say('Click a lawn piece of the plantable area.', 'warn'); this.refresh(); return; } this.propose({ type: 'wholePiece', extentIds: [c.id], method: 'whole lawn' }); return; }
    const D = this.draft; this.draft = null; if (!D) return;
    if (tool === 'freehand') { const ring = d.moved ? freehandRing(D.pts, { toleranceM: this.tolM, smooth: 4 }) : null; if (!ring) { this.say('Press and draw around the area; release to close the outline.', 'info'); this.refresh(); return; } this.shape({ ring: ring.slice(0, -1), resolveSelfIntersections: true, method: 'freehand' }); return; }
    if (tool === 'brush') { this.shape({ geometry: fromMP(D.mp), method: 'brush' }, { brush: true }); return; }
    if (tool === 'erase') { this.propose({ type: 'erase', geometry: fromMP(D.mp), ...(this.selBed ? { bedIds: [this.selBed] } : {}), method: 'erase' }); return; }
    if (tool === 'split') { if (!this.bed()) { this.say('Select a bed first, then drag a line across it.', 'warn'); this.refresh(); return; } if (!d.moved) { this.drawEdit(); return; } this.propose({ type: 'split', bedId: this.selBed, line: D.pts }); }
  }
  closePolygon() {
    const D = this.draft, tool = this.activeTool(); if (!D || D.pts.length < 3) { this.say('An outline needs at least three corners.', 'warn'); renderPanel(this); return; }
    if (ringSelfIntersections(closeRing(D.pts)).length) { this.say('The outline crosses itself. Remove the last corner (Backspace) or cancel (Esc).', 'warn'); renderPanel(this); return; }
    const pts = D.pts.slice(); this.draft = null;
    if (tool === 'area') { this.areaDraw = false; this.form.geometry = { type: 'Polygon', coordinates: [closeRing(pts)] }; this.form.where = 'draw'; this.previewCondition(); return; }
    this.shape({ ring: pts, method: 'polygon' });
  }
  cancelDraft() { this.draft = null; this.drag = null; this.vdrag = null; this.snapHit = false; }
  // a drawn shape becomes a new bed, an addition to the selected bed, or a cut from it, by the current mode
  shape(o, { brush = false } = {}) {
    const sel = this.bed(), mode = sel ? (brush && this.mode === 'new' ? 'add' : this.mode) : 'new', ext = this.S.sel.length ? this.S.sel.slice() : 'all';
    if (mode === 'cut') this.propose({ ...o, type: 'difference', bedId: sel.bedId });
    else if (mode === 'add') this.propose({ ...o, type: 'union', bedId: sel.bedId, extentIds: ext }, { confirmClip: !brush });
    else this.propose({ ...o, type: 'createBed', extentIds: ext }, { confirmClip: !brush });
  }
  // preview -> commit at once when nothing needs a decision; otherwise the proposal waits in the bar
  propose(op, { confirmClip = false } = {}) {
    let P; try { P = this.ws.tools.preview(op); } catch (e) { this.say(e.message, 'warn'); this.refresh(); return null; }
    if (P.errors.length) { this.say(P.errors[0].code === 'SELF_INTERSECTION' ? 'That would make the outline cross itself. Nothing was changed.' : P.errors[0].message, 'warn'); this.refresh(); return P; }
    const w = P.warnings.map((x) => x.message).join(' ');
    if (P.conflicts.length || (confirmClip && P.clipped && P.clipped.areaM2 > 0.01)) { this.proposal = P; this.say(w || null, 'warn'); this.refresh(); return P; }
    this.commit(P, 'reject', w + (P.clipped && P.clipped.areaM2 > 0.01 ? ` ${this.fmt(P.clipped.areaM2, 2)} m² outside the plantable area was not painted.` : ''));
    return P;
  }
  commit(P, conflict = 'reject', note = '') {
    try {
      this._quiet = true; const r = this.ws.tools.commit(P.id, { conflict }); this._quiet = false; this.proposal = null;
      if (r.changed.length) this.selBed = r.changed.includes(P.target) ? P.target : r.changed[r.changed.length - 1]; if (this.selBed && !this.bed()) this.selBed = null;
      const b = this.bed(); this.say((note || '').trim() || (r.removed.length && !r.changed.length ? 'The bed was removed. Undo brings it back.' : b ? null : null), note ? 'warn' : 'info');
      if (this.mode !== 'new' && !this.bed()) this.mode = 'new';
    } catch (e) { this._quiet = false; this.say(e.message, 'warn'); }
    this.applyAll();
  }
  cancelProposal() { if (this.proposal) this.ws.tools.cancel(this.proposal.id); this.proposal = null; this.say(null); this.refresh(); }
  selectBed(id) { this.selBed = id; if (id) this.overlayBed = id; if (!id && this.mode !== 'new') this.mode = 'new'; this.vdrag = null; this.refresh(); }
  undo() { const l = this.ws.undo(); this.say(l ? `Undone: ${l}.` : 'Nothing to undo.'); if (!l) this.refresh(); }
  redo() { const l = this.ws.redo(); this.say(l ? `Redone: ${l}.` : 'Nothing to redo.'); if (!l) this.refresh(); }

  // corners of the selected bed in screen space (only when they can be told apart)
  handles() {
    const b = this.bed(); if (!b) return null; const mp = this.vdrag ? this.vdrag.mp : toMP(b.geometry), n = vertexCount(mp); if (n > 260) return { verts: [], mids: [], tooMany: n };
    const verts = [], mids = []; let hidden = 0;
    mp.forEach((poly, pi) => poly.forEach((r, ri) => { let last = null; for (let i = 0; i < r.length - 1; i++) { const s = this.S2(r[i][0], r[i][1]); if (!this.vdrag && last && Math.hypot(s[0] - last[0], s[1] - last[1]) < 11) { hidden++; continue; } last = s; verts.push({ pi, ri, i, x: r[i][0], y: r[i][1], s }); const b2 = r[i + 1], t = this.S2(b2[0], b2[1]); if (Math.hypot(t[0] - s[0], t[1] - s[1]) > 34) mids.push({ pi, ri, i, x: (r[i][0] + b2[0]) / 2, y: (r[i][1] + b2[1]) / 2, s: [(s[0] + t[0]) / 2, (s[1] + t[1]) / 2] }); } }));
    return { verts, mids, hidden };      // corners closer than 11 px to the one before are not offered: zoom in to reach them
  }
  deleteVertex(v) { const mp = toMP(this.bed().geometry), r = mp[v.pi][v.ri]; if (r.length - 1 <= 3) { this.say('An outline needs at least three corners.', 'warn'); this.refresh(); return; } r.splice(v.i, 1); if (v.i === 0) r[r.length - 1] = [r[0][0], r[0][1]]; this.propose({ type: 'editBed', bedId: this.selBed, geometry: fromMP(mp), extentIds: 'all', method: 'remove corner' }, { confirmClip: true }); }
  // snap a world point to a nearby corner or edge of the framework and of the beds (within 9 px)
  _snap(w, p, skip) {
    const cand = [], edges = [], take = (mp) => mp.forEach((poly) => poly.forEach((r) => { for (let i = 0; i < r.length - 1; i++) { cand.push(r[i]); edges.push([r[i], r[i + 1]]); } }));
    for (const id of this.scopeIds()) take(toMP(this.model.byId.get(id).geometry)); for (const b of this.ws.beds) if (!(skip && b.bedId === this.selBed)) take(toMP(b.geometry));
    let best = null, bd = 9;
    for (const q of cand) { const s = this.S2(q[0], q[1]), d = Math.hypot(s[0] - p[0], s[1] - p[1]); if (d < bd) { bd = d; best = [q[0], q[1]]; } }
    if (!best) { bd = 7; for (const [a, b] of edges) { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; if (!l) continue; const t = Math.max(0, Math.min(1, ((w[0] - a[0]) * dx + (w[1] - a[1]) * dy) / l)), q = [a[0] + t * dx, a[1] + t * dy], s = this.S2(q[0], q[1]), d = Math.hypot(s[0] - p[0], s[1] - p[1]); if (d < bd) { bd = d; best = q; } } }
    this.snapHit = !!best; return best || w;
  }

  // a click that the camera did not use (called by the app before its own selection logic)
  click(hit) {
    const step = this.S.step; if (step === 'site' || !hit || hit.kind !== 'ground') return false;
    const b = this.ws.bedAt(hit.x, hit.y);
    if (step === 'beds') { if (this.proposal) return true; if (b) { this.selectBed(b.bedId); return true; } if (this.selBed) { this.selectBed(null); return true; } return false; }
    if (step === 'overlay' && b) { this.overlayBed = b.bedId; this.selBed = b.bedId; }
    return false;
  }
  key(e) {
    const t = e.target, typing = t && t.matches && t.matches('input, select, textarea, [contenteditable]');
    if ((e.metaKey || e.ctrlKey) && (e.key === 'z' || e.key === 'Z') && !typing) { e.preventDefault(); if (e.shiftKey) this.redo(); else this.undo(); return true; }
    if ((e.metaKey || e.ctrlKey) && (e.key === 'y' || e.key === 'Y') && !typing) { e.preventDefault(); this.redo(); return true; }
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    if (e.key === 'Escape') { if (typing) { t.blur(); return true; } if (this.draft || this.drag) { this.cancelDraft(); this.say('Cancelled.'); this.refresh(); return true; } if (this.proposal) { this.cancelProposal(); return true; } if (this.areaDraw) { this.areaDraw = false; this.refresh(); return true; } if (this.S.step === 'beds' && this.tool !== 'select') { this.setTool('select'); return true; } if (this.S.step === 'beds' && this.selBed) { this.selectBed(null); return true; } return false; }
    if (typing) return false;
    const tool = this.activeTool();
    if (e.key === 'Enter') { if ((tool === 'polygon' || tool === 'area') && this.draft) { this.closePolygon(); return true; } if (this.proposal && !this.proposal.conflicts.length) { this.commit(this.proposal); return true; } return false; }
    if (e.key === 'Backspace' || e.key === 'Delete') { if ((tool === 'polygon' || tool === 'area') && this.draft && this.draft.pts.length) { this.draft.pts.pop(); this.draft.closeable = false; this.draft.bad = false; this.drawEdit(); return true; } if (this.S.step === 'beds' && tool === 'select' && this.selBed && !this.proposal) { const b = this.bed(); this.ws.tools.remove(b.bedId); this.say(`${b.name} deleted. Undo brings it back.`); this.refresh(); return true; } return false; }
    if (this.S.step === 'beds') { const k = e.key.toUpperCase(), hit = TOOLS.find((x) => x[2] === k); if (hit) { this.setTool(hit[0]); return true; } if (e.key === '[' || e.key === ']') { this.brushR = Math.max(0.25, Math.min(4, Math.round((this.brushR + (e.key === ']' ? 0.25 : -0.25)) * 4) / 4)); this.refresh(); return true; } }
    return false;
  }

  // ---------------------------------------------------------------- conditions: form -> preview -> apply
  conditionDraft() { const f = this.form, d = { values: { ...f.values }, evidence: { kind: f.kind, date: f.date, method: f.method, observedPeriod: f.period } }; if (f.where === 'draw') d.geometry = f.geometry; else d.extentIds = this.scopeIds(); return d; }
  previewCondition() { const f = this.form; if (f.where === 'draw' && !f.geometry) { f.preview = { ok: false, errors: [{ message: 'Draw the area first.' }] }; } else f.preview = this.ws.previewRecord(this.conditionDraft()); this.refresh(); return f.preview; }
  applyCondition(ack = false) { const f = this.form; try { const rec = this.ws.applyRecord(f.preview, { acknowledgeConflicts: ack }); f.preview = null; f.values = {}; f.geometry = null; f.where = 'selection'; this.say(`${rec.id} applied to ${rec.cells} cells. It can be removed below or undone.`); } catch (e) { this.say(e.message, 'warn'); } this.applyAll(); }
  startAreaDraw() { this.form.open = true; this.form.where = 'draw'; this.form.geometry = null; this.form.preview = null; this.areaDraw = true; this.draft = null; if (this.S.view !== 'plan') this.setView('plan'); else this.refresh(); }

  // ---------------------------------------------------------------- sample, files
  // An editable sample: flowing bands along both long edges of one lawn piece, the middle left as lawn. A hypothetical layout, not an existing design.
  loadSample() {
    const m = this.model, id = this.S.sel.find((i) => i.startsWith('cp.')) || 'cp.mm.04', P = this.ws.tools.preview({ type: 'edgeBand', frameworkId: id, sides: 'both', widthM: 2.2, waveAmplitudeM: 0.7, waveLengthM: 15, name: `Sample bands · ${m.byId.get(id).sectionId.replace('section.', 'S')}`, demo: true, method: 'sample: edge bands' });
    if (P.errors.length) { this.say(P.errors[0].message, 'warn'); this.refresh(); return; }
    if (P.conflicts.length) { this.proposal = P; this.say('The sample meets beds that are already here.', 'warn'); this.refresh(); return; }
    this.commit(P, 'reject'); this.say('Sample loaded: a hypothetical layout to try the tools on. It is not an existing UBC design and holds no plants. Edit it, or undo.');
    this.refresh();
  }
  async loadDemo() { try { const r = await fetch('docs/phase-02/demo/main-mall-demo-context.json'); if (!r.ok) throw new Error('the demo file is not on this server (' + r.status + ')'); this.importContextText(await r.text()); if (this.msg && this.msg.kind !== 'warn') this.say('Demo design loaded: a hypothetical layout with assumed soil values, to show the whole path. Nothing in it is a UBC design or a measurement. Undo returns to your design.'); this.refresh(); } catch (e) { this.say('The demo design could not be loaded: ' + e.message, 'warn'); this.refresh(); } }
  download(name, text, type = 'application/json') { const a = this.h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  exportContext() { const ctx = this.ws.getDesignContext(); this.lastExport = { bytes: 0, beds: ctx.beds.length }; const text = JSON.stringify(ctx); this.lastExport.bytes = text.length; this.download(`main-mall-design-context-${ctx.exportedAt.slice(0, 10)}.json`, text); this.say(`Design context written: ${ctx.beds.length} bed${ctx.beds.length === 1 ? '' : 's'}, ${ctx.cells.length} cells, ${(text.length / 1e6).toFixed(1)} MB.`); this.refresh(); return ctx; }
  importContextText(text) { try { const r = this.ws.importContext(JSON.parse(text)); this.say(`Design loaded: ${r.beds} bed${r.beds === 1 ? '' : 's'}, ${r.records} condition record${r.records === 1 ? '' : 's'}.${r.warnings.length ? ' ' + r.warnings.join(' ') : ''}${r.overlayMatchesFile ? '' : ' The overlay was recomputed and differs from the one written in the file.'} Undo returns to the design before.`, r.warnings.length ? 'warn' : 'info'); } catch (e) { this.say('The file was not loaded: ' + (e.message || e), 'warn'); } this.applyAll(); }

  _api() {
    const ui = this, ws = this.ws;
    return {
      apiVersion: DESIGN_API_VERSION, workspace: ws,
      getCells: (extent, o) => ws.getCells(extent, o), getClassLegend: (extent) => ws.getClassLegend(extent), getBeds: () => ws.getBeds(), getBedOverlay: (id, o) => ws.getBedOverlay(id, o), getOverlaySummary: () => ws.getOverlaySummary(),
      getDesignContext: (o) => ws.getDesignContext(o), queryAt: (x, y) => ws.queryAt(x, y), coverage: (extent) => ws.coverage(extent),
      tools: { schemas: TOOL_SCHEMAS, run: (name, args) => ws.tools.run(name, args) }, llm: { connected: false, note: 'no language model is connected in Phase 02; the tools above are the contract a model would call' },
      ui: { state: () => ({ step: ui.S.step, tool: ui.tool, mode: ui.mode, brushR: ui.brushR, selBed: ui.selBed, overlayBed: ui.overlayBed, proposal: ui.proposal ? proposalJSON(ui.proposal) : null, draftPoints: ui.draft && ui.draft.pts ? ui.draft.pts.length : 0, message: ui.msg, vis: ui.vis(), scope: ui.scopeIds(), areaDraw: ui.areaDraw, loaded: ui.loadInfo, labels: ui.labels.filter((l) => l.e.style.display !== 'none').map((l) => l.text), preview: ui.form.preview ? { ok: ui.form.preview.ok, cells: ui.form.preview.cells, conflicts: (ui.form.preview.conflicts || []).length } : null }),
        setStep: (s) => ui.setStep(s), setTool: (t) => ui.setTool(t), selectBed: (id) => ui.selectBed(id), set: (o) => { Object.assign(ui, o); ui.refresh(); }, handles: () => ui.handles(), instance: () => ui, hash: () => hash8(JSON.stringify(ws.getBeds())), bbox: (id) => bboxMP(toMP(ui.bed(id).geometry)), area: (mp) => areaMP(mp) },
    };
  }
}
