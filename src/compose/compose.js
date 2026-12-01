// Phase 04 · COMPOSITION inside the same workspace: the fourth project stage, on the same site, beds and camera.
//
// The page is the confirmed prototype (Phase04_Composition_Prototype.html): three states — ASSIGN (choose a saved mix and
// real ground), PLANTING (the plants that were placed, in Plan, Axo and Section) and SCHEDULE (what was placed, counted).
// Its layout, wording and symbol are the prototype's. Everything on it is real:
//
//   beds, zones, conditions   the Spatial Design output of this workspace (Phase 02). No bed is made or changed here.
//   mixes                     the SAVED palette of Phase 03, read through the Mix Contract. A mix decides its own arrangement
//                             (Area fill · Pattern fill · Linear planting); nothing here adds an arrangement, a density or a
//                             clustering control. Only the operations the saved palette uses are offered.
//   plants                    computed on this page by the placement engine (src/place) for the inputs that are there now,
//                             kept by the Composition project (src/place/project.js) and drawn in the site scene.
//
// Nothing is replayed and no model is called. Every change is one step of the project: applied whole or not at all, undone
// as one, saved to this browser and written to a Composition file on request.
import { CompositionProject, ARRANGEMENT_NAME, PlaceError, checkLine, areaMP, r4, REASONS, targetPreview } from '../place/index.js';
import { toMP } from '../design/geomops.js';
import { glyph } from '../mixui/forms.js';
import { PlantLayer, symbolSvg } from './plants3d.js';
import { loadDemo } from './demo.js';

const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f1 = (n) => Number(n).toFixed(1), f2 = (n) => Number(n).toFixed(2), pct = (v) => (Math.round(v * 1000) / 10).toString();
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const ringOf = (x, y, r, n = 28) => { const o = []; for (let i = 0; i <= n; i++) o.push([x + Math.cos((i / n) * 6.2832) * r, y + Math.sin((i / n) * 6.2832) * r]); return o; };
const short = (n) => String(n || '').split(' · ')[0].replace(/ var\..*$/, '');
const WHY = { environment: 'Known environmental mismatch', edge: 'Too close to bed edge', obstacle: 'Existing tree trunk', fixed_element: 'Kept site element', neighbour: 'Another plant already there', own: 'Too close to its own row', unknown_environment: 'Fit unknown (skipped)', outside: 'Outside the target' };
const ANGLES = [[0, 'Mall aligned'], [30, '30°'], [45, '45°'], [90, '90°']];
const FALLBACK = { color: '#a8b8a0', form: 'Perennial', common: null, latin: null, typical: true, h: 0.8 };
const STORE_KEY = (id) => `gp.composition.${id}.v1`;
const SEED0 = 20261130;

export function initComposeUI(ui) { return new ComposeUI(ui); }

class ComposeUI {
  constructor(ui) {
    this.ui = ui; this.P = null; this.tab = 'assign'; this.mixId = null; this.bedId = null; this.asgId = null; this.plantId = null;
    this.scope = 'bed'; this.zoneId = null; this.draft = { line: [], region: [], closed: false, angle: 0, origin: null, pickOrigin: false };
    this.show = { issues: true, display: 'plants' }; this.focusOn = false; this.moving = false; this.refine = null; this.modal = null; this.note = null; this.busy = false; this.loadError = null; this.restored = null; this._styles = new Map(); this._fit = 0;
    let storage = null; try { storage = ui.Q.get('store') === '0' ? null : window.localStorage; } catch { storage = null; } this.storage = storage;
    this._dom(); this.layer = null;
  }
  get s() { return this.ui.mix.s; }
  get ready() { return !!(this.ui.mix.ready && this.P); }
  get on() { return this.ui.S.step === 'compose'; }

  // ---------------------------------------------------------------- the page elements (built once; filled by render)
  _dom() {
    const ui = this.ui, mk = (tag, id, cls, extra = {}) => { const e = document.createElement(tag); e.id = id; e.className = cls; e.hidden = true; for (const [k, v] of Object.entries(extra)) e.setAttribute(k, v); ui.app.append(e); return e; };
    this.chrome = mk('div', 'cmpchrome', 'cx'); this.work = mk('main', 'cmpwork', 'cx work'); this.sched = mk('section', 'cmpsched', 'cx', { 'aria-label': 'Planting schedule' }); this.modalEl = mk('div', 'cmpmodal', 'cx'); this.toastEl = mk('div', 'cmptoast', 'cx toast', { role: 'status' });
    this.work.innerHTML = `<div class="workspace"><section class="maparea"><div class="maphead" id="cmphead"></div><div class="mapframe" id="cmpframe"><div class="maptools" id="cmptools"></div><div class="view-note" id="cmpnote" hidden></div><div class="mapempty" id="cmpempty" hidden></div></div><div class="mapfoot" id="cmpfoot"></div></section><aside class="inspector" id="cmpinsp" aria-label="Inspector"></aside></div><div class="tray" id="cmptray"></div>`;
    this.$ = (sel) => this.work.querySelector(sel); this.frame = this.$('#cmpframe');
    for (const root of [this.chrome, this.work, this.sched, this.modalEl]) {
      root.addEventListener('click', (e) => { const t = e.target.closest('[data-act]'); if (!t || t.disabled) { if (root === this.modalEl && e.target.classList.contains('modal-back')) this.closeModal(); return; } e.preventDefault(); this.run(t.dataset.act, t.dataset, t); });
      root.addEventListener('change', (e) => { const t = e.target.closest('[data-change]'); if (t) this.run(t.dataset.change, { ...t.dataset, value: t.type === 'checkbox' ? t.checked : t.value }, t); });
    }
    this.file = document.createElement('input'); this.file.type = 'file'; this.file.accept = '.json,application/json'; this.file.hidden = true; this.file.id = 'cmpfile'; ui.app.append(this.file);
    this.file.addEventListener('change', async () => { const f = this.file.files[0]; this.file.value = ''; if (f) this.importText(await f.text()); });
    this.work.addEventListener('toggle', (e) => { if (e.target.matches && e.target.matches('[data-cmp-details]')) this._detOpen = e.target.open; }, true);
    new ResizeObserver(() => this.place()).observe(this.frame); window.addEventListener('resize', () => this.place());
    ui.canvas.addEventListener('pointermove', (e) => { if (!this.on || !this.P || e.buttons) return; if (!(this.moving || this.draft.line.length === 1 || (this.draft.region.length && !this.draft.closed) || (this.refine && this.refine.drawing))) return; const r = ui.canvas.getBoundingClientRect(), g = ui.scene.groundAt(e.clientX - r.left, e.clientY - r.top); this.cursor = g ? [g.x, g.y] : null; this.syncLines(); });
    window.addEventListener('keydown', (e) => { if (!this.on) return; if (e.key === 'Escape') { if (this.modal) this.closeModal(); else if (this.moving) { this.moving = false; this.ui.refresh(); } else if (this.refine) this.run('refineDiscard'); else if (this.draft.line.length || this.draft.region.length || this.draft.pickOrigin) { this.resetDraft(); this.ui.refresh(); } } if (e.key === 'Enter' && this.draft.region.length >= 3 && !this.draft.closed && !/INPUT|SELECT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)) this.run('closeRegion'); });
  }
  // the scene canvas stands exactly in the map frame of the page
  place() {
    if (!this.on || this.tab === 'schedule') return; const r = this.frame.getBoundingClientRect(), a = this.ui.app, sec = this.ui.S.view === 'section', top = Math.round(r.top + 6), h = Math.max(120, Math.round(r.height - 12)), hs = sec ? Math.round(h * 0.4) : h;
    const v = { '--cx-l': Math.round(r.left + 10) + 'px', '--cx-t': top + 'px', '--cx-w': Math.max(160, Math.round(r.width - 20)) + 'px', '--cx-h': hs + 'px', '--cx-st': top + hs + 'px', '--cx-sh': h - hs + 'px' };
    const key = JSON.stringify(v); if (key === this._placeKey) return; this._placeKey = key; for (const [k, val] of Object.entries(v)) a.style.setProperty(k, val);
  }

  // ---------------------------------------------------------------- the project: read what the other stages hold now
  sync() {
    const s = this.s, ui = this.ui; if (!s) return false; s.refresh(); const out = s.out, palette = s.exportPalette();
    if (!this.P) { this.P = new CompositionProject({ out, palette, siteDoc: ui.model.doc }); this.restore(); } else this.P.refresh({ out, palette });
    this._styles.clear(); const P = this.P, mixes = this.mixes(), beds = out.beds;
    if (!mixes.some((m) => m.id === this.mixId)) this.mixId = mixes.length ? mixes[0].id : null;
    if (!beds.some((b) => b.bedId === this.bedId)) { const free = beds.find((b) => !P.inBed(b.bedId).length); this.bedId = (free || beds[0] || {}).bedId || null; this.zoneId = null; }
    if (this.asgId && !P.plan.get(this.asgId)) this.asgId = null; if (this.plantId && !P.find(this.plantId)) this.plantId = null;
    return true;
  }
  save() { if (!this.storage || !this.P) return; try { this.storage.setItem(STORE_KEY(this.ui.model.id), JSON.stringify(this.P.export())); this.saveFailed = false; } catch { this.saveFailed = true; this.toast('Could not save to this browser (storage full or blocked). Export the composition file to keep your work.', 'warn'); } }
  restore() { if (!this.storage) return; let raw = null; try { raw = this.storage.getItem(STORE_KEY(this.ui.model.id)); } catch { return; } if (!raw) return;
    try { this.restored = this.P.import(JSON.parse(raw), { undoable: false }); } catch (e) { this.restored = { error: e.message }; this.note = { kind: 'warn', text: 'The composition saved in this browser could not be read and was left alone: ' + e.message }; } }

  // ---------------------------------------------------------------- entering and leaving the stage
  enter() { const ui = this.ui; if (!this.camBefore) this.camBefore = { cam: ui.scene.getCamera(), view: ui.S.view === 'section' ? 'plan' : ui.S.view }; ui.S.view = 'plan'; ui.S.viewUser = false; this.moving = false; this.refine = null; this.resetDraft(); if (ui.mix.ready) this.sync(); this._fit++; if (this.tab !== 'schedule') this.tab = this.P && this.P.plan.list.length ? this.tab : 'assign'; }
  leave() {
    const ui = this.ui; for (const e of [this.chrome, this.work, this.sched, this.modalEl, this.toastEl]) e.hidden = true; if (this._bl) { for (const e of this._bl.values()) e.remove(); this._bl.clear(); } this.modal = null; this.moving = false; this.refine = null; if (this.layer) this.layer.show(false); this.clearLines();
    for (const k of ['--cx-l', '--cx-t', '--cx-w', '--cx-h', '--cx-st', '--cx-sh']) ui.app.style.removeProperty(k); this._placeKey = null; ui.app.dataset.cmptab = '';
    // the view and the camera of the stage one came from are put back (a camera names a place and a scale, not a window size)
    if (ui.S.view === 'section') ui.S.view = 'plan'; if (this.camBefore) { ui.cam.target = null; ui.S.view = this.camBefore.view; ui.scene.setCamera(this.camBefore.cam); if (ui.scene._after) ui.scene._after(); this.camBefore = null; }
  }
  afterApply() { /* the app finished a full pass (view, theme, section): nothing more to do here */ }
  // the map frame changed size: an automatic fit is fitted again; a view the designer set by hand is left alone
  resized() { const ui = this.ui; if (ui.S.view === 'section') { if (!ui.scene._userMoved) this.fit(false); return; } ui.cam.relayout(); }
  // every frame: the name of each bed, set below its outline so that it never lies on the plants (as on the prototype)
  afterRender() {
    const ui = this.ui, sc = ui.scene, beds = this.P ? this.P.out.beds : [], host = ui.labelHost; this._bl = this._bl || new Map();
    for (const [id, e] of this._bl) if (!beds.some((b) => b.bedId === id)) { e.remove(); this._bl.delete(id); }
    const show = this.tab !== 'schedule' && ui.S.view !== 'section';
    for (const b of beds) { let e = this._bl.get(b.bedId); if (!e) { e = document.createElement('div'); e.className = 'lab dz cmpbed'; host.append(e); this._bl.set(b.bedId, e); } const name = short(b.name || b.bedId); if (e.textContent !== name) e.textContent = name;
      if (!show || (this.focusOn && b.bedId !== this.bedId)) { e.style.display = 'none'; continue; } let x0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of this._pts(b)) { const s = sc.project(p[0], p[1], p[2]); if (s[0] < x0) x0 = s[0]; if (s[0] > x1) x1 = s[0]; if (s[1] > y1) y1 = s[1]; }
      const x = (x0 + x1) / 2, y = y1 + 13, ok = x > 30 && x < sc.w - 30 && y > 10 && y < sc.h - 6; e.style.display = ok ? '' : 'none'; if (ok) { e.style.left = x + 'px'; e.style.top = y + 'px'; e.dataset.sel = b.bedId === this.bedId ? '1' : '0'; } }
  }
  _pts(b) { this._bp = this._bp || new Map(); const k = b.bedId + ':' + b.revision; let v = this._bp.get(k); if (!v) { v = this.ui.scene.extentPoints(b.geometry); this._bp.set(k, v); } return v; }

  // ---------------------------------------------------------------- small readers
  mixes() { const p = this.P ? this.P.palette : null; return p ? (p.palette || []).map((id) => (p.mixes || []).find((m) => m.id === id)).filter(Boolean) : []; }
  mix(id = this.mixId) { return this.mixes().find((m) => m.id === id) || null; }
  bed(id = this.bedId) { return this.P ? this.P.out.beds.find((b) => b.bedId === id) || null : null; }
  bedName(id) { const b = this.bed(id); return b ? b.name || id : id; }
  // colour, form and names of one member, as Phase 03 draws it
  styles(mixId) {
    let M = this._styles.get(mixId); if (M) return M; M = new Map(); this._styles.set(mixId, M); const m = this.s && this.s.mix(mixId); if (!m) return M;
    try { const { M: scene, ms } = this.ui.mix.model(m); scene.ps.forEach((p, i) => M.set(p.id, { color: p.c, form: p.f, h: p.h, typical: p.typical, share: p.share, common: ms[i].name, latin: ms[i].latin, scene })); M.scene = scene; } catch { /* a mix the session cannot draw keeps the fallback */ }
    return M;
  }
  styleOf(q) { return this.styles(q.mixId).get(q.memberId) || FALLBACK; }
  nameOf(q) { const st = this.styleOf(q); return st.common || short(st.latin || q.name); }
  mixColor(mixId) { const M = this.styles(mixId); let best = null; for (const st of M.values()) if (!best || st.share > best.share) best = st; return best ? best.color : '#a9c196'; }
  // The swatch of a mix, in the prototype's drawing: its own plants as plan symbols, each as often as its share, set out the
  // way the mix is arranged (a line for a row, an even grid for a pattern, a loose scatter for a fill). A sign for the mix,
  // not a placement: no count and no position is read from it.
  swatch(m, cls = '') {
    const M = this.styles(m.id), ps = [...M.values()].filter((p) => p.share > 0), pat = m.placementRules.pattern, box = '<rect x="1" y="1" width="148" height="41" rx="3" fill="#f6f8f3" stroke="#d9e1d4"/>'; if (!ps.length) return `<svg class="swatch ${cls}" viewBox="0 0 150 43" aria-hidden="true">${box}</svg>`;
    const n = pat === 'row' ? 8 : 36, tot = ps.reduce((a, p) => a + p.share, 0), cnt = ps.map((p) => Math.max(1, Math.round((p.share / tot) * n))), used = ps.map(() => 0), seq = []; for (let k = 0; k < n; k++) { let best = 0, bv = Infinity; for (let i = 0; i < ps.length; i++) { const d = (used[i] + 0.5) / cnt[i]; if (d < bv) { bv = d; best = i; } } seq.push(ps[best]); used[best]++; }
    let g = box; if (pat === 'row') { g += '<path d="M9 21H142" fill="none" stroke="#94aa8c" stroke-width=".6" stroke-dasharray="3 2"/>'; seq.forEach((p, i) => { g += symbolSvg(p.color, p.form, 10 + i * 18.5, 21, 7); }); }
    else seq.forEach((p, i) => { const fill = pat !== 'points', x = 9 + (i % 12) * 12 + (fill ? ((i % 3) - 1) * 1.6 : 0), y = 8 + Math.floor(i / 12) * 13 + (fill ? (i % 2) * 2 : 0); g += symbolSvg(p.color, p.form, x, y, fill ? 3.2 + 2.6 * Math.min(1, (p.h || 0.5) > 0 ? Math.sqrt(Math.max(0.2, this._r(m, p)) / this._rmax(m)) : 1) : 4.5); });
    return `<svg class="swatch ${cls}" viewBox="0 0 150 43" aria-hidden="true">${g}</svg>`;
  }
  _r(m, p) { const x = m.members.find((k) => this.styles(m.id).get(k.id) === p); return x && typeof x.radiusM === 'number' ? x.radiusM : 0.4; }
  _rmax(m) { return Math.max(0.4, ...m.members.map((x) => (typeof x.radiusM === 'number' ? x.radiusM : 0.4))); }
  mixNote(m) { const r = m.rationale, t = typeof r === 'string' ? r : r && typeof r === 'object' ? r.text || r.summary || r.statement || '' : ''; return t || (typeof m.description === 'string' ? m.description : '') || (m.intentText ? `Made for: “${m.intentText}”` : ''); }
  readiness(m) { if (!m || !this.P) return null; const pattern = m.placementRules.pattern; if (!ARRANGEMENT_NAME[pattern]) return { state: 'unsupported', ready: false, blockers: [`its arrangement "${pattern}" cannot be placed`] }; try { const rd = this.P.E.read({ mixId: m.id, pattern, id: 'preview' }), stale = !!(m.validation && m.validation.readiness === 'stale'); return { state: stale ? 'stale' : rd.state, ready: rd.ready, stale, blockers: rd.blockers || [], provisional: rd.provisional || [] }; } catch (e) { return { state: 'concept', ready: false, blockers: [e.message] }; } }
  baseAngle() { const ax = this.P.out.frame.mallAxis.dir; return (Math.atan2(ax[1], ax[0]) * 180) / Math.PI; }
  zonesOf(bedId) { return this.P.out.zones.filter((z) => z.bedId === bedId && z.geometry).sort((a, b) => b.areaM2 - a.areaM2); }
  // the target the selection names now, in the engine's terms (null: not complete yet)
  target() {
    const b = this.bed(); if (!b) return null; if (this.scope === 'bed') return { kind: 'bed', bedId: b.bedId };
    if (this.scope === 'zone' || this.scope === 'class') { const zs = this.zonesOf(b.bedId), z = zs.find((x) => x.zoneId === this.zoneId) || zs[0]; if (!z) return null; return this.scope === 'zone' ? { kind: 'zone', zoneId: z.zoneId } : { kind: 'classGroup', classKey: z.classKey }; }
    if (this.scope === 'region') return this.draft.closed && this.draft.region.length >= 3 ? { kind: 'region', bedId: b.bedId, geometry: { type: 'Polygon', coordinates: [[...this.draft.region, this.draft.region[0]]] } } : null;
    return null;
  }
  targetInfo() { const t = this.target(); if (!t) return null; try { const T = targetPreview(this.P.out, t); return { target: t, ...T }; } catch (e) { return { target: t, error: e.message }; } }
  resetDraft() { this.draft = { line: [], region: [], closed: false, angle: this.draft ? this.draft.angle : 0, origin: null, pickOrigin: false }; this.cursor = null; }
  state(id) { return this.P.stateOf(id); }
  toast(text, kind = 'info') { this.note = { text, kind }; const t = this.toastEl; t.textContent = text; t.dataset.kind = kind; t.hidden = !this.on; clearTimeout(this._tt); this._tt = setTimeout(() => { t.hidden = true; this.note = null; }, kind === 'warn' ? 6500 : 3600); }

  // one change of the project: whole or not at all, saved, then everything is drawn again
  act(fn, ok = null) {
    try { const r = fn(); this.save(); if (ok) this.toast(typeof ok === 'function' ? ok(r) : ok); const notes = (r && r.notes) || []; for (const n of notes) if (n.kind === 'lock_refused' || n.kind === 'resettled') this.toast(n.kind === 'resettled' ? n.note : `A kept plant could not stay (${n.note}) and was released.`, 'warn'); this.ui.refresh(); return r; }
    catch (e) { if (!(e instanceof PlaceError)) throw e; this.toast(e.message, 'warn'); this.ui.refresh(); return null; }
  }

  // ---------------------------------------------------------------- actions (buttons carry data-act; selects carry data-change)
  run(act, d = {}) {
    const P = this.P, ui = this.ui;
    switch (act) {
      case 'stage': this.closeModal(); ui.setStage(d.stage); if (d.mix && ui.mix.ready && ui.mix.s.mix(d.mix)) ui.mix.open(d.mix, 'palette'); else if (d.palette) ui.mix.go('palette'); return;
      case 'tab': return this.setTab(d.tab);
      case 'view': return this.setView(d.view);
      case 'undo': return this.act(() => { const u = P.undo(); if (!u) throw new PlaceError('NO_CHANGE', 'Nothing to undo.'); this.afterHistory(); return u; }, (u) => 'Undone: ' + u.undone);
      case 'redo': return this.act(() => { const u = P.redo(); if (!u) throw new PlaceError('NO_CHANGE', 'Nothing to redo.'); this.afterHistory(); return u; }, (u) => 'Redone: ' + u.redone);
      case 'clear': if (!P.plan.list.length) return; return this.ask('Clear the composition?', `<p class="minor">${plural(P.plan.list.length, 'assignment')} and ${plural(P.plants().length, 'placed plant')} are removed. Beds and saved mixes stay as they are. Undo restores everything.</p>`, [{ label: 'Clear composition', act: 'clearYes', primary: true }]);
      case 'clearYes': this.closeModal(); this.asgId = null; this.plantId = null; this.tab = 'assign'; return this.act(() => P.clear(), 'Composition cleared · Undo available');
      case 'mix': this.mixId = d.id; this.resetDraft(); this.plantId = null; this.moving = false; this.refine = null; if (this.tab !== 'assign') return this.setTab('assign'); return ui.refresh();
      case 'apply': return this.apply();
      case 'applyAs': this.closeModal(); return this.apply(d.overlap);
      case 'scope': this.scope = d.value; this.resetDraft(); if ((this.scope === 'zone' || this.scope === 'class') && !this.zoneId) { const z = this.zonesOf(this.bedId)[0]; this.zoneId = z ? z.zoneId : null; } if (this.scope === 'region') ui.toPlan(); return ui.refresh();
      case 'zone': this.zoneId = d.value; return ui.refresh();
      case 'angle': this.draft.angle = Number(d.value); return ui.refresh();
      case 'origin': this.draft.pickOrigin = !!d.value; if (!d.value) this.draft.origin = null; return ui.refresh();
      case 'clearLine': this.draft.line = []; this.cursor = null; return ui.refresh();
      case 'closeRegion': if (this.draft.region.length >= 3) { this.draft.closed = true; this.cursor = null; } return ui.refresh();
      case 'clearRegion': this.draft.region = []; this.draft.closed = false; return ui.refresh();
      case 'fit': this.focusOn = false; this.fit(); return this.renderTools();
      case 'focus': if (!this.bedId) return; this.focusOn = true; this.fit(); return this.renderTools();
      case 'zoom': { const c = ui.scene.getCamera(); ui.cam.target = null; ui.scene.flyTo({ ...c, zoom: Math.max(0.6, Math.min(60, c.zoom * Number(d.k))) }, 180); return; }
      case 'display': this.show.display = this.show.display === 'plants' ? 'mixes' : 'plants'; return ui.refresh();
      case 'issues': this.show.issues = !!d.value; return ui.refresh();
      case 'asg': this.asgId = d.id; this.plantId = null; { const a = P.plan.get(d.id); if (a) this.bedId = a.bedIds[0]; } return ui.refresh();
      case 'remove': { const a = P.plan.get(d.id); if (!a) return; if (this.asgId === d.id) this.asgId = null; this.plantId = null; this.refine = null; return this.act(() => P.remove(d.id), 'Assignment removed · Undo available'); }
      case 'change': { const a = P.plan.get(d.id); if (!a) return; this.mixId = a.mixId; this.bedId = a.bedIds[0]; this.scope = 'bed'; this.resetDraft(); return this.setTab('assign'); }
      case 'params': return this.paramsDialog(d.mix);
      case 'trialAsk': return this.trialDialog(d.id);
      case 'trialYes': this.closeModal(); return this.act(() => P.setOptions(d.id, { trial: true }, 'place as a trial'), 'Placed as a trial · not counted in the schedule totals');
      case 'continueAsk': return this.continueDialog(d.id);
      case 'continueYes': this.closeModal(); return this.act(() => P.setOptions(d.id, { onExhausted: 'continue' }, 'continue past the plant that ran out'), 'The other plants went on · the shares moved');
      case 'recheck': return this.act(() => P.revalidate(d.id), 'Re-checked and placed again on the current design');
      case 'issuesDialog': return this.issuesDialog(d.id);
      case 'viewIssues': this.closeModal(); this.show.issues = true; this.show.display = 'plants'; this.focusOn = true; if (ui.S.view !== 'plan') this.setView('plan'); this.fit(); return ui.refresh();
      case 'plantBack': this.plantId = null; this.moving = false; return ui.refresh();
      case 'lock': return this.act(() => P.setLock(d.id, d.on === '1'), d.on === '1' ? 'This plant stays where it is when the bed is placed again' : 'Released');
      case 'move': this.moving = !this.moving; if (this.moving && ui.S.view !== 'plan') this.setView('plan'); return ui.refresh();
      case 'refine': return this.refineStart(d.id);
      case 'refineWhole': return this.refinePreview(null);
      case 'refineDraw': this.refine = { ...this.refine, drawing: true, pts: [], preview: null }; ui.toPlan(); return ui.refresh();
      case 'refineClose': if (this.refine && this.refine.pts.length >= 3) return this.refinePreview([[[...this.refine.pts, this.refine.pts[0]]]]); return;
      case 'refineAgain': return this.refinePreview(this.refine.within, (this.refine.preview.result.seed || 0) + 1);
      case 'refineApply': { const pv = this.refine && this.refine.preview; if (!pv || !pv.ok) return; this.refine = null; return this.act(() => P.commitRefine(pv), 'Placement refined · Undo available'); }
      case 'refineDiscard': this.refine = null; this.cursor = null; this.toast('Discarded. Nothing was changed.'); return ui.refresh();
      case 'csv': return this.download(`Main_Mall_planting_schedule.csv`, P.csv((id) => this.speciesName(id)), 'text/csv');
      case 'menu': return this.fileDialog();
      case 'export': this.closeModal(); return this.download('Main_Mall_composition.json', JSON.stringify(P.export(), null, 1), 'application/json');
      case 'import': this.closeModal(); return this.file.click();
      case 'planSvg': { this.closeModal(); const svg = this.planSvg(); if (svg) this.download('Main_Mall_planting_plan.svg', svg, 'image/svg+xml'); return; }
      case 'demoAsk': return this.demoDialog();
      case 'demoYes': this.closeModal(); return this.demo();
      case 'paletteInfo': return this.paletteDialog();
      case 'close': return this.closeModal();
      default: return undefined;
    }
  }
  afterHistory() { if (this.asgId && !this.P.plan.get(this.asgId)) this.asgId = null; if (this.plantId && !this.P.find(this.plantId)) this.plantId = null; this.refine = null; this.moving = false; }
  setTab(tab) { if (!['assign', 'planting', 'schedule'].includes(tab)) return; const was = this.tab; this.tab = tab; this.plantId = tab === 'planting' ? this.plantId : null; this.moving = false; this.refine = null; if (tab !== 'assign') this.resetDraft(); if (tab !== 'planting' && this.ui.S.view !== 'plan') { this.ui.S.view = 'plan'; this.ui.applyAll(); this._fit++; return; } if ((was === 'schedule') !== (tab === 'schedule')) this._fit++; this.ui.refresh(); }
  setView(v) { const ui = this.ui; if (v === ui.S.view || (this.tab !== 'planting' && v !== 'plan')) return; this.moving = false; if (v === 'section') { const cut = this.cutFor(); if (!cut) { this.toast('Select a bed first: the section is cut through it.', 'warn'); return; } ui.S.cut = cut; } this._placeKey = null; ui.setView(v, true); this.place(); if (v === 'section' || ui.S.view === 'section') ui.scene._cancelTween(); requestAnimationFrame(() => { ui.scene.resize(); if (v === 'section') { ui.scene._cancelTween(); this.fit(false); } ui.applyAll(); }); }
  // a cut along the long side of the selected bed (or of the selected assignment), a little beyond both ends
  cutFor() { const a = this.asgId ? this.P.plan.get(this.asgId) : null, b = this.bed(a ? a.bedIds[0] : this.bedId) || this.P.out.beds[0]; if (!b) return null; const m = this.ui.model, pts = toMP(b.geometry).flatMap((p) => p[0]).map((q) => m.uv(q[0], q[1])), u0 = Math.min(...pts.map((p) => p[0])), u1 = Math.max(...pts.map((p) => p[0])), v0 = Math.min(...pts.map((p) => p[1])), v1 = Math.max(...pts.map((p) => p[1]));
    const alongU = u1 - u0 >= v1 - v0, A = alongU ? m.xy(u0 - 2, (v0 + v1) / 2) : m.xy((u0 + u1) / 2, v0 - 2), B = alongU ? m.xy(u1 + 2, (v0 + v1) / 2) : m.xy((u0 + u1) / 2, v1 + 2); return [A[0], A[1], B[0], B[1]]; }
  fit(animate = true) { const ui = this.ui, P = this.P; if (!this.on || !P || this.tab === 'schedule') return; const sec = ui.S.view === 'section', beds = P.out.beds, one = (this.focusOn || sec) && this.bed() ? [this.bed()] : beds, dir = ui.S.view === 'axo' ? { az: 292, el: 38 } : { az: ui.planAz(), el: 90 }; ui.scene._cancelTween(); ui.scene._userMoved = false;      // the direction of view is the view's own: the plan is always the mall-aligned plan
    if (!one.length) { ui.cam.fit({ kind: 'site' }, { animate, ...dir }); return; } ui.cam.fit({ kind: 'points', points: one.flatMap((b) => ui.scene.extentPoints(b.geometry)) }, { animate, ...dir }); }

  // ---------------------------------------------------------------- applying a mix
  nextSeed() { return SEED0 + this.P.plan.seq; }
  apply(overlap = 'reject') {
    const P = this.P, m = this.mix(), b = this.bed(); if (!m || !b) return; const pattern = m.placementRules.pattern, spec = { mixId: m.id, seed: this.nextSeed(), createdBy: 'designer' };
    if (pattern === 'row') { if (this.draft.line.length !== 2) { this.toast('Draw a centreline within the selected bed first: click its start and its end.', 'warn'); return; } spec.line = { bedId: b.bedId, coordinates: this.draft.line.map((q) => [r4(q[0]), r4(q[1])]) }; }
    else { const t = this.target(); if (!t) { this.toast(this.scope === 'region' ? 'Draw the region first: click its corners, then close it.' : 'Choose a target first.', 'warn'); return; } spec.target = t; if (pattern === 'points') spec.grid = { angleDeg: r4(this.baseAngle() + this.draft.angle), ...(this.draft.origin ? { origin: this.draft.origin.map(r4) } : {}) }; }
    let res = null; try { res = P.apply(spec, { overlap }); }
    catch (e) { if (!(e instanceof PlaceError)) throw e; if (e.code === 'OVERLAP') { const w = e.detail.with.map((x) => P.plan.get(x.id)).filter(Boolean); return this.ask('Replace this assignment?', `<p class="minor">${esc(w.map((a) => a.mixName).join(', '))} ${w.length === 1 ? 'is' : 'are'} already assigned to this ground (${f1(e.detail.with.reduce((s, x) => s + x.sharedM2, 0))} m² shared). Replace it there, or keep it and give ${esc(m.name)} only the free ground. The bed boundary and the saved mixes stay unchanged.</p>`, [{ label: 'Keep existing', act: 'applyAs', data: { overlap: 'keep_existing' } }, { label: 'Replace assignment', act: 'applyAs', data: { overlap: 'replace' }, primary: true }]); } this.toast(e.message, 'warn'); this.ui.refresh(); return; }
    this.save(); const id = res.assignment.id, st = P.stateOf(id); this.asgId = id; this.plantId = null; this.resetDraft(); this.scope = pattern === 'row' ? this.scope : 'bed';
    for (const n of res.notes || []) if (n.kind === 'resettled') this.toast(n.note, 'warn');
    if (st.state === 'placed' || st.state === 'trial') { this.tab = 'planting'; this.toast(`${m.name} placed · ${plural(st.plants, 'plant')}`); }
    else if (st.state === 'blocked') this.toast('Assignment saved. Placement parameters are missing: no plant was placed.', 'warn');
    else if (st.state === 'provisional') this.toast('Assignment saved. Its numbers are proposed, not confirmed: place it as a trial or confirm them in Intention & Mix.', 'warn');
    else if (st.state === 'empty') { this.tab = 'planting'; this.toast('Assigned, and no plant could be placed here. The reasons are in the inspector.', 'warn'); }
    this.ui.refresh();
  }

  // ---------------------------------------------------------------- a click on the site canvas
  pick(hit) {
    if (!this.P || !hit || hit.kind !== 'ground' || this.tab === 'schedule') return true; const P = this.P, ui = this.ui, x = hit.x, y = hit.y, b = ui.ws.bedAt(x, y);
    if (this.moving && this.plantId) { const c = P.checkMove(this.plantId, x, y); if (!c.ok) { this.toast(`It cannot stand there: ${c.note || c.reason}.`, 'warn'); return true; } this.moving = false; this.act(() => P.move(this.plantId, x, y), 'Moved, and kept there'); return true; }
    if (this.refine && this.refine.drawing) { this.refine.pts.push([r4(x), r4(y)]); ui.refresh(); return true; }
    if (this.tab === 'assign') { const m = this.mix(), pattern = m ? m.placementRules.pattern : null;
      if (this.draft.pickOrigin && pattern === 'points') { if (!b || b.bedId !== this.bedId) { this.toast('Click the origin inside the selected bed.', 'warn'); return true; } this.draft.origin = [r4(x), r4(y)]; this.draft.pickOrigin = false; ui.refresh(); return true; }
      if (pattern === 'row') { if (ui.S.view !== 'plan') { this.toast('Draw a centreline in Plan view.', 'warn'); return true; } if (!b) return true;
        if (this.draft.line.length !== 1 || this.bedId !== b.bedId) { this.bedId = b.bedId; this.zoneId = null; this.draft.line = [[r4(x), r4(y)]]; }
        else { const line = [this.draft.line[0], [r4(x), r4(y)]], chk = checkLine(toMP(b.geometry), line); if (!chk.ok) { this.toast('The centreline must remain in one connected bed part.', 'warn'); return true; } this.draft.line = line; this.cursor = null; }
        ui.refresh(); return true; }
      if (this.scope === 'region' && this.bedId && !this.draft.closed && (this.draft.region.length || !b || b.bedId === this.bedId)) { const r = this.draft.region; if (r.length >= 3 && Math.hypot(r[0][0] - x, r[0][1] - y) * ui.scene.camera.zoom < 10) { this.draft.closed = true; this.cursor = null; } else r.push([r4(x), r4(y)]); ui.refresh(); return true; }
      if (b) { if (b.bedId !== this.bedId) { this.bedId = b.bedId; this.zoneId = null; this.resetDraft(); } if (this.scope === 'zone' || this.scope === 'class') { const f = P.E.fragAt(x, y); if (f && f.bedId === b.bedId) this.zoneId = `${b.bedId}/${f.classKey}`; } ui.refresh(); }
      return true; }
    // PLANTING: a plant under the pointer, else the assignment and the bed there
    if (this.show.display === 'plants') { let best = null, bd = Infinity; for (const q of P.plants()) { const d = Math.hypot(q.x - x, q.y - y); if (d <= q.radiusM && d < bd) { bd = d; best = q; } } if (best) { this.plantId = best.id; this.asgId = best.assignmentId; this.bedId = P.plan.get(best.assignmentId).bedIds[0]; ui.refresh(); return true; } }
    if (b) { const fills = P.at(x, y), inBed = P.inBed(b.bedId), prevBed = this.bedId; this.bedId = b.bedId; this.plantId = null; this.asgId = fills[0] || (inBed.find((a) => a.id === this.asgId) || inBed[0] || {}).id || null; if (!this.focusOn || prevBed !== b.bedId) { this.focusOn = true; this.fit(); } if (ui.S.view === 'section') { ui.S.cut = this.cutFor(); ui.applyAll(); return true; } ui.refresh(); }
    return true;
  }

  // ---------------------------------------------------------------- refining an area fill: preview, then Apply or Discard
  refineStart(id) { const a = this.P.plan.get(id); if (!a || a.pattern !== 'area_fill') return; this.refine = { id, drawing: false, pts: [], within: null, preview: null }; this.asgId = id; this.plantId = null; this.moving = false; this.ui.refresh(); }
  refinePreview(within, seed = null) { const R = this.refine; if (!R) return; try { const pv = this.P.previewRefine(R.id, within, seed === null ? {} : { seed }); this.refine = { ...R, drawing: false, within, preview: pv }; if (!pv.ok) this.toast('This cannot be applied: ' + (pv.note || (pv.reasons || []).join('; ')), 'warn'); } catch (e) { if (!(e instanceof PlaceError)) throw e; this.toast(e.message, 'warn'); this.refine = { ...R, drawing: false, pts: [], preview: null }; } this.cursor = null; this.ui.refresh(); }

  // ---------------------------------------------------------------- files, the demo design
  download(name, text, type) { const url = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a'); a.href = url; a.download = name; this.lastDownload = { name, type, bytes: text.length, text }; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 500); }
  importText(text) { let doc; try { doc = JSON.parse(text); } catch { this.toast('This file is not a Composition file (it is not JSON).', 'warn'); return null; } const r = this.act(() => this.P.import(doc), (x) => `Composition opened · ${plural(x.assignments, 'assignment')}, ${plural(x.plants, 'plant')} as saved${x.stale ? ` · ${x.stale} to re-check` : ''}`); if (r) { this.asgId = null; this.plantId = null; this.tab = 'planting'; this.ui.refresh(); } return r; }
  async demo() { if (this.busy) return; this.busy = true; this.toast('Placing the demo design…'); this.ui.refresh();
    try { const r = await loadDemo(this); this.save(); this.tab = 'planting'; this.bedId = 'bed.003'; this.asgId = (this.P.inBed('bed.003')[0] || {}).id || null; this.plantId = null; this.focusOn = false; this.scope = 'bed'; this.resetDraft(); this.mixId = (this.P.plan.get(this.asgId) || {}).mixId || this.mixId; this._fit++; this.toast(`Demo design placed by the engine · ${plural(r.plants, 'plant')}`); }
    catch (e) { this.toast('The demo design could not be loaded: ' + (e.message || e), 'warn'); }
    this.busy = false; this.ui.paintKey = ''; this.ui.applyAll(); }
  // The plan as a drawing (SVG, 1 unit = 1 m, mall aligned): the beds as they are, every placed plant at its position and
  // radius with the page's own symbol, centrelines, empty points. Written from the project; nothing is redrawn by hand.
  planSvg() {
    const P = this.P, m = this.ui.model, beds = P.out.beds, U = (x, y) => { const [u, v] = m.uv(x, y); return [u, -v]; }, pts = beds.flatMap((b) => toMP(b.geometry).flatMap((p) => p[0])).map((q) => U(q[0], q[1])); if (!pts.length) return null;
    const x0 = Math.min(...pts.map((p) => p[0])) - 4, x1 = Math.max(...pts.map((p) => p[0])) + 4, y0 = Math.min(...pts.map((p) => p[1])) - 4, y1 = Math.max(...pts.map((p) => p[1])) + 7, n = (v) => Math.round(v * 1000) / 1000, path = (mp) => mp.map((poly) => poly.map((r) => 'M' + r.map((q) => U(q[0], q[1]).map(n).join(',')).join('L') + 'Z').join('')).join(''), stale = new Set(P.stale().map((x) => x.id));
    let g = `<rect x="${n(x0)}" y="${n(y0)}" width="${n(x1 - x0)}" height="${n(y1 - y0)}" fill="#fff"/>`;
    for (const b of beds) { const mp = toMP(b.geometry), c = mp.flatMap((p) => p[0]).map((q) => U(q[0], q[1])); g += `<path d="${path(mp)}" fill="#f4f7f0" fill-rule="evenodd" stroke="#3f5a35" stroke-width=".08"/><text x="${n((Math.min(...c.map((p) => p[0])) + Math.max(...c.map((p) => p[0]))) / 2)}" y="${n(Math.max(...c.map((p) => p[1])) + 1.5)}" font-size=".9" text-anchor="middle" fill="#5e7358" font-family="Helvetica Neue, Arial, sans-serif">${esc(short(b.name || b.bedId))}</text>`; }
    for (const a of P.plan.list) { if (a.pattern === 'row') { g += `<path d="M${a.line.coordinates.map((q) => U(q[0], q[1]).map(n).join(',')).join('L')}" fill="none" stroke="#51774b" stroke-width=".06" stroke-dasharray=".3 .2"/>`; continue; } if (a.target.kind !== 'bed') g += `<path d="${path(a.region)}" fill="none" stroke="#7d9474" stroke-width=".05" stroke-dasharray=".35 .2"/>`; }
    for (const q of P.plants()) { const st = this.styleOf(q), [x, y] = U(q.x, q.y); g += `<g data-plant="${esc(q.id)}" ${stale.has(q.assignmentId) ? 'opacity=".3"' : ''}>${symbolSvg(st.color, st.form, n(x), n(y), q.radiusM, q.fit !== 'unknown')}</g>`; }
    for (const a of P.plan.list) { const r = P.result(a.id); if (!r || !r.ok) continue; for (const u of r.points ? r.points.unfilled : r.row ? r.row.gaps : []) { const [x, y] = U(u.x, u.y); g += u.reason === 'edge' ? `<circle cx="${n(x)}" cy="${n(y)}" r=".1" fill="none" stroke="#8d9d87" stroke-width=".04"/>` : `<path d="M${n(x - 0.11)} ${n(y - 0.11)}l.22 .22m0 -.22l-.22 .22" fill="none" stroke="#b66a53" stroke-width=".05"/>`; } }
    const S = P.schedule(); g += `<g transform="translate(${n(x1 - 12)} ${n(y1 - 1.6)})"><path d="M0 0H10M0 -.4V.4M10 -.4V.4" fill="none" stroke="#71836c" stroke-width=".07"/><text x="5" y="-.6" text-anchor="middle" font-size=".8" fill="#71836c" font-family="Helvetica Neue, Arial, sans-serif">10 m</text></g><text x="${n(x0 + 1)}" y="${n(y1 - 1.2)}" font-size=".8" fill="#71836c" font-family="Helvetica Neue, Arial, sans-serif">UBC Main Mall · planting plan · ${S.plants} plants of ${S.species} species · mall aligned · 1 unit = 1 m</text>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(x0)} ${n(y0)} ${n(x1 - x0)} ${n(y1 - y0)}" width="${Math.round((x1 - x0) * 12)}" height="${Math.round((y1 - y0) * 12)}" role="img" aria-label="Planting plan">${g}</svg>`;
  }
  speciesName(plantId) { for (const m of this.mixes()) { const x = m.members.find((k) => k.plantId === plantId); if (x) { const st = this.styles(m.id).get(x.id); if (st) return { common: st.common || short(st.latin), latin: st.latin || '', color: st.color, form: st.form }; } } const p = this.ui.mix.store && this.ui.mix.store.plant ? this.ui.mix.store.plant(plantId) : null; return { common: p ? (p.commonNames && p.commonNames[0]) || p.name : plantId, latin: p ? p.name : '', color: FALLBACK.color, form: FALLBACK.form }; }

  // ---------------------------------------------------------------- dialogs
  ask(title, body, actions = [], { cancel = 'Cancel', wide = false } = {}) { this.modal = { title, body, actions, cancel, wide }; this.renderModal(); }
  closeModal() { this.modal = null; this.renderModal(); }
  renderModal() { const M = this.modal, el = this.modalEl; el.hidden = !M || !this.on; if (!M) { el.innerHTML = ''; return; }
    el.innerHTML = `<div class="modal-back"><div class="modal${M.wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(M.title)}"><div class="eyebrow">COMPOSITION</div><h2>${esc(M.title)}</h2>${M.body}<div class="actions">${M.cancel ? `<button data-act="close">${esc(M.cancel)}</button>` : ''}${M.actions.map((a) => `<button class="${a.primary ? 'primary' : ''}" data-act="${a.act}" ${Object.entries(a.data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${esc(a.label)}</button>`).join('')}</div></div></div>`; }
  paramsDialog(mixId) { const m = this.mix(mixId), rd = this.readiness(m); if (!m) return; const prov = rd.state === 'provisional' && !rd.blockers.length;
    this.ask(`Before placing ${m.name}`, `<p class="minor">${prov ? 'Every number this mix needs is there, and some of them were proposed and not confirmed. Confirm them in Intention &amp; Mix, or place the mix here as an explicit trial.' : 'A mix can be assigned before it is ready to place. Complete the missing operational sizes and spacing in Intention &amp; Mix. The size a plant is drawn at is never used as an input.'}</p><table>${(prov ? rd.provisional : rd.blockers).map((t) => `<tr><td>${esc(t)}</td></tr>`).join('') || '<tr><td>Nothing is listed.</td></tr>'}</table><div class="callout">${prov ? 'Confirming a number is a design decision. It verifies nothing about the site: the fit of each plant stays as recorded.' : 'No plant count exists for this mix until these are complete. Nothing is filled in for it here.'}</div>`,
      [{ label: 'Open in Intention & Mix', act: 'stage', data: { stage: 'mix', mix: m.id }, primary: true }], { cancel: 'Keep assignment' }); }
  trialDialog(id) { const a = this.P.plan.get(id), st = this.state(id); if (!a) return; this.ask(`Place ${a.mixName} as a trial?`, `<p class="minor">These numbers of the mix were proposed and not confirmed:</p><table>${(st.provisional || []).map((t) => `<tr><td>${esc(t)}</td></tr>`).join('')}</table><div class="callout warn">A trial shows what those numbers would give. It is marked as a trial on the plan, listed apart in the schedule and counted in no total. Accepting it confirms nothing about the mix and verifies nothing about the site.</div>`, [{ label: 'Open in Intention & Mix', act: 'stage', data: { stage: 'mix', mix: a.mixId } }, { label: 'Place as a trial', act: 'trialYes', data: { id }, primary: true }]); }
  continueDialog(id) { const a = this.P.plan.get(id), r = this.P.result(id); if (!a || !r || !r.stopped) return; this.ask('Continue with the other plants?', `<p class="minor">${esc(a.mixName)} stopped because ${esc(this.memberName(a.mixId, r.stopped.memberId) || 'one plant')} has no position left. Going on places more of the other plants on the ground that is still open.</p><div class="callout warn">The proportions of the mix will no longer be met: the shares move away from what the mix asks for, and the result reports by how much. The plants that stand stay where they are. Undo takes it back.</div>`, [{ label: 'Continue, accept the deviation', act: 'continueYes', data: { id }, primary: true }]); }
  issuesDialog(id) { const r = this.P.result(id), a = this.P.plan.get(id); if (!r || !r.points) return; const p = r.points, by = Object.entries(p.unfilledByReason).sort((x, y) => y[1] - x[1]), sh = r.counts.byMember;
    this.ask('Review empty pattern points', `<p class="minor">${p.filled} of ${p.candidates} candidate points were filled. The intended ${sh.map((b) => pct(b.targetCountShare)).join(' / ')} count share becomes ${sh.map((b) => (b.achievedCountShare === null ? '–' : pct(b.achievedCountShare))).join(' / ')} because some planned plants cannot be placed.</p>${by.map(([k, n]) => `<div class="key"><span>${k === 'environment' ? '<span class="cross">×</span> ' : '<i class="dot edge"></i>'}${esc(WHY[k] || k)}</span><strong>${n}</strong></div>`).join('')}${p.overlappingPairs ? `<div class="key"><span>Crowns that overlap (pairs)</span><strong>${p.overlappingPairs}</strong></div>` : ''}<div class="callout warn">Keep the empty points, choose a different compatible mix, or return to Intention &amp; Mix. No species is substituted and the changed proportions are not hidden.</div>`, [{ label: 'Open in Intention & Mix', act: 'stage', data: { stage: 'mix', mix: a.mixId } }, { label: 'View on plan', act: 'viewIssues', primary: true }]); }
  paletteDialog() { const ms = this.mixes(), ops = this.P.operations(); this.ask('My Palette', `<p class="minor">Composition reads the mixes saved in Intention &amp; Mix. It never changes species, proportions or arrangement.</p>${ms.map((m) => `<div class="key"><span>${esc(m.name)}</span><span class="minor">${esc(ARRANGEMENT_NAME[m.placementRules.pattern] || m.placementRules.pattern)}</span></div>`).join('') || '<p class="minor">No saved mix yet.</p>'}<p class="minor" style="margin-top:12px">${ops.operations.length ? 'Used here: ' + ops.operations.map((k) => ARRANGEMENT_NAME[k]).join(' · ') + '.' : ''} Mixes are edited in Intention &amp; Mix.</p>`, [{ label: 'Open My Palette', act: 'stage', data: { stage: 'mix', palette: '1' }, primary: true }], { cancel: 'Back to Composition' }); }
  fileDialog() { const P = this.P, V = P.plan.list.length ? P.verify() : null; this.ask('Composition file', `<p class="minor">The composition is saved in this browser as you work${this.saveFailed ? ' — <b>the last save failed</b>' : ''}. A Composition file holds the assignments, every placed plant with its coordinates, trial and lock states. Opening one restores the plants as saved: nothing is placed again.</p><div class="key"><span>Assignments</span><strong>${P.plan.list.length}</strong></div><div class="key"><span>Placed plants</span><strong>${P.plants().length}</strong></div><div class="key"><span>Kept (locked) plants</span><strong>${P.locks.size}</strong></div>${V ? `<div class="key"><span>Independent check of the current results</span><strong>${V.ok ? `${V.checks.length} of ${V.checks.length} pass` : V.checks.filter((c) => !c.ok).length + ' fail'}</strong></div>` : ''}`, [{ label: 'Open a file…', act: 'import' }, ...(P.plants().length ? [{ label: 'Save plan drawing (SVG)', act: 'planSvg' }] : []), { label: 'Save composition file', act: 'export', primary: true }], { cancel: 'Close', wide: true }); }
  demoDialog() { const ws = this.ui.ws, n = ws.beds.length, k = this.P ? this.P.plan.list.length : 0; this.ask('Load the demo design?', `<p class="minor">A worked example, placed by the engine on this page: the three sample beds of Spatial Design, three hand-written example mixes (not AI, not a recommendation) and one mix left as a concept.</p><div class="callout warn"><strong>This replaces working data.</strong><p>${n ? `The ${plural(n, 'bed')} of the current design are replaced by the three sample beds` : 'Three sample beds become the design'} and the conditions switch to the demo scenario (assumed soil values)${k ? `; the current composition (${plural(k, 'assignment')}) is cleared` : ''}. Example mixes are added to your palette; your own mixes stay.</p></div>`, [{ label: 'Load demo design', act: 'demoYes', primary: true }]); }
  memberName(mixId, memberId) { const st = this.styles(mixId).get(memberId); return st ? st.common || short(st.latin) : null; }

  // ================================================================ drawing the page
  render() {
    const ui = this.ui, on = this.on; ui.app.dataset.cmptab = on ? this.tab : '';
    if (!on) { if (!this.chrome.hidden) { for (const e of [this.chrome, this.work, this.sched, this.modalEl, this.toastEl]) e.hidden = true; } if (this.layer) this.layer.show(false); return; }
    if (ui.mix.ready && !this.P && !this._syncing) { this._syncing = true; try { this.sync(); } catch (e) { this.loadError = e.message || String(e); } this._syncing = false; }
    if (this.P && this.tab === 'planting') { const inBed = this.bedId ? this.P.inBed(this.bedId) : []; if (!this.asgId || !this.P.plan.get(this.asgId) || (this.bedId && !inBed.some((a) => a.id === this.asgId))) this.asgId = (inBed[0] || {}).id || null; }
    this.chrome.hidden = false; const sched = this.tab === 'schedule'; this.work.hidden = sched; this.sched.hidden = !sched; this.renderChrome();
    if (!this.P) { this.work.hidden = true; this.sched.hidden = false; this.sched.innerHTML = `<div class="schedule"><p class="minor" data-cmp-loading>${ui.mix.error || this.loadError ? 'The design could not be read: ' + esc(ui.mix.error || this.loadError) : 'Reading the design and the saved mixes…'}</p></div>`; return; }
    if (sched) { this.renderSchedule(); if (this.layer) this.layer.show(false); this.clearLines(); }
    else { this.syncScene(); this.renderHead(); this.renderTools(); this.renderFoot(); this.renderInspector(); this.renderTray(); this.place(); const k = this._fit; if (k !== this._fitDone) { this._fitDone = k; setTimeout(() => { this.place(); ui.scene.resize(); this.fit(false); }, 60); } }
    this.renderModal(); ui.app.dataset.cmpmove = this.moving ? '1' : '0';
  }
  renderChrome() {
    const P = this.P, t = this.tab, can = P && P.undoStack.length > 0, canRe = P && P.redoStack.length > 0, stale = P ? P.stale().length : 0;
    this.chrome.innerHTML = `<header class="top"><div class="brand">PLANTING INTELLIGENCE<small>UBC MAIN MALL · WORKING DESIGN</small></div><nav class="workflow" aria-label="Project stages"><button data-act="stage" data-stage="site" data-flow="site">01 Site Setup</button><button data-act="stage" data-stage="spatial" data-flow="spatial">02 Spatial Design</button><button data-act="stage" data-stage="mix" data-flow="mix">03 Intention &amp; Mix</button><span class="active" aria-current="step">04 Composition</span></nav><div class="topnote">DEVELOPMENT PREVIEW · OFFLINE</div></header>
<div class="sub"><div class="tabs" role="tablist" aria-label="Composition">${[['assign', 'Assign'], ['planting', 'Planting'], ['schedule', 'Schedule']].map(([k, n], i) => `<button role="tab" aria-selected="${t === k}" class="${t === k ? 'active' : ''}" data-act="tab" data-tab="${k}" data-cmp-tab="${k}"><b>0${i + 1}</b>${n}</button>`).join('')}</div>
<div class="sub-right">${stale ? `<span class="tag warn" data-cmp-stale title="Made against an earlier state of the design or of a mix. Select it on the plan to re-check it.">${stale} to re-check</span>` : ''}<button class="link" data-act="undo" data-cmp-undo ${can ? `title="Undo: ${esc(P.undoStack[P.undoStack.length - 1].label)}"` : 'disabled'}>Undo</button>${canRe ? '<button class="link" data-act="redo" data-cmp-redo>Redo</button>' : ''}<button class="link" data-act="clear" data-cmp-clear ${P && P.plan.list.length ? '' : 'disabled'}>Clear</button><button data-act="demoAsk" data-cmp-demo ${this.busy || !P ? 'disabled' : ''} title="A worked example: sample beds and example mixes, placed by the engine. Asks before it replaces anything.">Load demo design</button><button data-act="menu" data-cmp-menu aria-label="Composition file" ${P ? '' : 'disabled'}>⋯</button></div></div>`;
  }
  renderHead() {
    const assign = this.tab === 'assign', v = this.ui.S.view, ops = this.P.operations().operations, P = this.P;
    const help = assign ? (this.mix() && this.mix().placementRules.pattern === 'row' ? 'Choose a mix, then click the start and the end of its centreline inside one bed.' : ops.includes('row') ? 'Choose a mix, then select an existing planting bed, or draw a centreline for a linear mix.' : 'Choose a mix, then select an existing planting bed.') : this.moving ? 'Click a free position inside the bed for this plant. Esc cancels.' : this.refine && this.refine.drawing ? 'Click the corners of the region to place again, then close it.' : v === 'section' ? 'Cut A–A′ through the selected bed: drag A or A′ on the plan. Faint, dashed plants have no recorded height and stand at a typical height.' : 'Select a bed or individual plant to inspect its result.';
    this.$('#cmphead').innerHTML = `<div><div class="eyebrow">${assign ? 'APPLY YOUR MIXES' : 'REVIEW THE PLANTING'}</div><h1>${assign ? 'Compose the planting' : 'Your planting design'}</h1><div class="map-help" data-cmp-help>${help}</div></div><div class="seg" role="group" aria-label="Drawing view">${[['plan', 'Plan'], ['axo', 'Axo'], ['section', 'Section']].map(([k, n]) => `<button class="${v === k ? 'on' : ''}" aria-pressed="${v === k}" data-act="view" data-view="${k}" data-cmp-view="${k}" ${assign && k !== 'plan' ? 'disabled title="Plan only while assigning"' : !P.plan.list.length && k !== 'plan' ? 'disabled' : ''}>${n}</button>`).join('')}</div>`;
    const empty = this.$('#cmpempty'), noBeds = !P.out.beds.length; empty.hidden = !noBeds; this.ui.app.dataset.cmpempty = noBeds ? '1' : '0';
    if (noBeds) empty.innerHTML = `<h2 data-cmp-nobeds>Draw a planting bed first</h2><p class="minor">Mixes are applied to planting beds. Beds are drawn in Spatial Design; none is made here.</p><div class="actions"><button class="primary" data-act="stage" data-stage="spatial">Go to Spatial Design</button><button data-act="demoAsk">Load demo design</button></div>`;
    const note = this.$('#cmpnote'), L = this.layer, txt = this.tab !== 'planting' ? '' : v === 'axo' ? (L && L.flat ? `Volumes stand at the recorded height. ${plural(L.flat, 'plant')} ${L.flat === 1 ? 'has' : 'have'} no recorded height: footprint only.` : 'Each volume stands at the radius and the height its mix records.') : '';
    note.hidden = !txt; note.textContent = txt;
  }
  renderTools() {
    const assign = this.tab === 'assign', sec = this.ui.S.view === 'section';
    this.$('#cmptools').innerHTML = sec ? '' : `<button data-act="fit" class="${!this.focusOn ? 'on' : ''}" data-cmp-fit>Fit all</button><button data-act="focus" class="${this.focusOn ? 'on' : ''}" data-cmp-focus ${this.bedId ? '' : 'disabled'}>Focus bed</button><button aria-label="Zoom in" data-act="zoom" data-k="1.35">+</button><button aria-label="Zoom out" data-act="zoom" data-k="0.7407">−</button>${!assign ? `<button data-act="display" data-cmp-display="${this.show.display}">${this.show.display === 'plants' ? 'Mix areas' : 'Plant symbols'}</button>` : ''}`;
  }
  renderFoot() {
    const assign = this.tab === 'assign', out = this.P.out, tot = out.beds.reduce((s, b) => s + b.areaM2, 0), n = this.P.plants().length;
    this.$('#cmpfoot').innerHTML = `<div class="legend">${assign ? '<span><i class="dot" style="background:#e8eee3"></i>Existing beds</span><span><i class="dot" style="background:#9fb98d"></i>Assigned mix</span><span><i class="dot hatch"></i>Assigned · not placed</span>' : '<span><i class="dot"></i>Recorded fit</span><span><i class="dot unknown"></i>Fit unknown</span><span><span class="cross">×</span> Environment</span><span><i class="dot edge"></i>Edge</span>' + (this.P.locks.size ? '<span><i class="dot lock"></i>Kept</span>' : '')}</div>${assign ? `<span data-cmp-beds>${plural(out.beds.length, 'bed')} · ${f1(tot)} m²</span>` : `<span class="inline"><span class="small" data-cmp-total>${plural(n, 'plant')}</span><label class="switchline" style="margin:0"><input type="checkbox" data-change="issues" ${this.show.issues ? 'checked' : ''}> Show empty points</label></span>`}`;
  }

  // ---------------------------------------------------------------- the palette tray
  renderTray() {
    const ms = this.mixes(), assign = this.tab === 'assign', m = this.mix(), el = this.$('#cmptray'), sx = el.querySelector('.tray-cards') ? el.querySelector('.tray-cards').scrollLeft : 0;
    const can = assign && m && this.bedId && (m.placementRules.pattern === 'row' ? this.draft.line.length === 2 : !!this.target());
    el.innerHTML = `<div class="tray-title"><div class="eyebrow">MY PALETTE</div><strong>Choose a mix</strong><div class="small" data-cmp-saved>${plural(ms.length, 'saved mix', 'saved mixes')}</div></div>
<div class="tray-cards" data-cmp-cards data-cmp-operations="${this.P.operations().operations.join(' ')}">${ms.map((x) => { const rd = this.readiness(x), pat = x.placementRules.pattern; return `<button class="mixcard ${x.id === this.mixId ? 'on' : ''}" data-act="mix" data-id="${x.id}" data-cmp-mix="${x.id}" data-pattern="${pat}" data-ready="${rd.state}" ${rd.state === 'stale' ? 'title="The design changed after this mix was checked: re-check it in Intention &amp; Mix"' : ''} aria-pressed="${x.id === this.mixId}" aria-label="Choose ${esc(x.name)}">${this.swatch(x)}<strong>${esc(x.name)}</strong><small>${esc(ARRANGEMENT_NAME[pat] || 'Arrangement not supported')}${rd.state === 'stale' ? ' · re-check' : rd.state === 'concept' || rd.state === 'unsupported' ? ' · needs parameters' : rd.state === 'provisional' ? ' · not confirmed' : ''}</small></button>`; }).join('') || `<div class="tray-empty" data-cmp-nomix><strong>No saved mix yet</strong><span class="minor">Mixes are made and saved in Intention &amp; Mix. Composition places the ones you keep.</span></div>`}</div>
<div class="tray-tail">${ms.length ? `<button class="primary" data-act="${assign ? 'apply' : 'tab'}" data-tab="assign" data-cmp-apply ${assign && !can ? 'disabled' : ''}>${assign ? 'Apply mix' : 'Assign another mix'}</button><button class="link" data-act="paletteInfo">Manage palette ↗</button>` : `<button class="primary" data-act="stage" data-stage="mix">Go to Intention &amp; Mix</button>`}</div>`;
    const cards = el.querySelector('.tray-cards'); if (cards) cards.scrollLeft = sx;
  }

  // ---------------------------------------------------------------- the inspector
  renderInspector() { const el = this.$('#cmpinsp'), top = el.scrollTop, key = this.tab + '|' + this.plantId + '|' + this.asgId + '|' + this.mixId + '|' + this.bedId; el.innerHTML = this.tab === 'assign' ? this.inspAssign() : this.plantId ? this.inspPlant() : this.inspPlanting(); el.scrollTop = key === this._inspKey ? top : 0; this._inspKey = key; }
  asgCard(a, { actions = true } = {}) {
    const st = this.state(a.id), r = this.P.result(a.id), word = { placed: plural(st.plants, 'plant') + ' placed', trial: `Trial · ${plural(st.plants, 'plant')}`, empty: 'No plant could be placed', blocked: 'Assigned · parameters needed', provisional: 'Assigned · numbers not confirmed', stale: 'Out of date · re-check needed', unsolved: 'Assigned · not placed yet' }[st.state];
    const rdy = st.state === 'blocked' && (this.readiness(this.mix(a.mixId)) || {}).ready, btn = rdy ? `<button class="btn-sm" data-act="recheck" data-id="${a.id}" data-cmp-placenow>Place now</button>` : st.state === 'blocked' ? `<button class="btn-sm" data-act="params" data-mix="${a.mixId}">Review requirements</button>` : st.state === 'provisional' ? `<button class="btn-sm" data-act="trialAsk" data-id="${a.id}">Place as a trial…</button>` : st.state === 'stale' ? `<button class="btn-sm" data-act="recheck" data-id="${a.id}">Re-check and place again</button>` : '';
    return `<div class="callout ${['blocked', 'provisional', 'stale', 'empty'].includes(st.state) ? 'warn' : ''}" data-cmp-asg="${a.id}" data-state="${st.state}"><strong>${esc(a.mixName)}</strong><p>${esc(this.P.targetLabel(a))} · ${word}</p>${st.state === 'stale' ? `<p>${esc(st.reasons[0])}</p>` : ''}${actions ? `<div class="inline" style="margin-top:8px">${btn}<button class="link danger" data-act="remove" data-id="${a.id}">Clear assignment</button></div>` : ''}${r && r.ok && r.trial ? '<span class="tag warn">TRIAL</span>' : ''}</div>`;
  }
  inspAssign() {
    const P = this.P, m = this.mix(), b = this.bed(), out = P.out, beds = out.beds; let s = '';
    if (!m) s += `<div class="section"><div class="eyebrow">SELECTED MIX</div><h2>No saved mix</h2><p class="minor">Save a mix in Intention &amp; Mix to place it here.</p><button class="primary wide" data-act="stage" data-stage="mix">Go to Intention &amp; Mix</button></div>`;
    else { const pat = m.placementRules.pattern, rd = this.readiness(m), d = this.draft; let extra = '';
      if (pat === 'row') extra = `<div class="callout" data-cmp-linehint>${d.line.length === 1 ? 'Choose the end point inside the same connected bed part.' : d.line.length === 2 ? `Centreline ready · ${f1(Math.hypot(d.line[1][0] - d.line[0][0], d.line[1][1] - d.line[0][1]))} m. Apply to place the row.` : 'Click the start and the end of the centreline inside one bed part. It may not cross a path or a hole.'}</div>${d.line.length ? '<button class="btn-sm" data-act="clearLine">Clear line</button>' : ''}`;
      else if (pat === 'points') extra = `<div class="metric"><span>Grid direction</span><select aria-label="Grid direction" data-change="angle">${ANGLES.map(([v, n]) => `<option value="${v}" ${d.angle === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div><label class="switchline"><input type="checkbox" data-change="origin" ${d.pickOrigin || d.origin ? 'checked' : ''}> Custom origin${d.pickOrigin ? ' · click a point in the bed' : d.origin ? ' · set' : ''}</label><p class="small">The grid and the order of the plants are the mix’s. Direction and origin belong to this placement.</p>`;
      const warn = rd.state === 'stale' ? `<div class="callout warn" data-cmp-mixstale><strong>To re-check in Intention &amp; Mix</strong><p>The design or the knowledge changed after this mix was checked. It can be assigned, and is placed only after it is re-checked there.</p></div><button class="wide" data-act="stage" data-stage="mix" data-mix="${m.id}">Open in Intention &amp; Mix</button>` : rd.state === 'concept' || rd.state === 'unsupported' ? `<div class="callout warn" data-cmp-needs><strong>Needs placement parameters</strong><p>Some members have no confirmed radius or spacing. You can assign the mix, but no plant count is available.</p></div><button class="wide" data-act="params" data-mix="${m.id}">Review missing parameters</button>` : rd.state === 'provisional' ? `<div class="callout warn" data-cmp-provisional><strong>Numbers proposed, not confirmed</strong><p>It can be assigned, and placed only as an explicit trial.</p></div><button class="wide" data-act="params" data-mix="${m.id}">Review proposed numbers</button>` : '';
      s += `<div class="section"><div class="eyebrow">SELECTED MIX</div><h2 data-cmp-mixname>${esc(m.name)}</h2><div class="selected-tag" data-cmp-arr="${pat}">${esc(ARRANGEMENT_NAME[pat] || pat)}</div><div class="swatchbox">${this.swatch(m, 'big')}</div><p class="minor" data-cmp-mixnote>${esc(this.mixNote(m))}</p>${extra}${warn}</div>`; }
    if (!b) s += `<div class="section"><div class="eyebrow">TARGET</div><h2>No bed selected</h2><p class="minor">${beds.length ? 'Click a planting bed on the plan.' : 'This design has no planting bed yet.'}</p></div>`;
    else { const parts = toMP(b.geometry).length, row = m && m.placementRules.pattern === 'row', zs = this.zonesOf(b.bedId), T = row ? null : this.targetInfo(), here = P.inBed(b.bedId); let sel = '';
      if (!row) { sel = `<div class="metric"><span>Selection</span><select aria-label="Selection scope" data-change="scope" data-cmp-scope><option value="bed" ${this.scope === 'bed' ? 'selected' : ''}>Entire bed</option><option value="zone" ${this.scope === 'zone' ? 'selected' : ''} ${zs.length ? '' : 'disabled'}>Environment zone</option><option value="class" ${this.scope === 'class' ? 'selected' : ''} ${zs.length ? '' : 'disabled'}>Same class</option><option value="region" ${this.scope === 'region' ? 'selected' : ''}>Draw region</option></select></div>`;
        if (this.scope === 'zone' || this.scope === 'class') { const z = zs.find((x) => x.zoneId === this.zoneId) || zs[0]; sel += `<div class="metric"><span>${this.scope === 'zone' ? 'Zone' : 'Class'}</span><select aria-label="Zone" data-change="zone" data-cmp-zone>${zs.map((x) => `<option value="${esc(x.zoneId)}" ${z && x.zoneId === z.zoneId ? 'selected' : ''}>${esc(x.label)} · ${f1(x.areaM2)} m²</option>`).join('')}</select></div><p class="small">${this.scope === 'zone' ? 'Or click a zone of this bed on the plan.' : 'Every zone of this class, in all beds.'} The line of a zone is not a physical edge: a plant’s centre stays inside it, its crown may reach over.</p>`; }
        if (this.scope === 'region') sel += `<div class="callout" data-cmp-regionhint>${this.draft.closed ? 'Region drawn. It is cut to the bed when applied.' : this.draft.region.length ? `${plural(this.draft.region.length, 'corner')} · click the first corner again, or close it.` : 'Click the corners of the region on the plan, inside the bed.'}</div><div class="inline">${this.draft.region.length >= 3 && !this.draft.closed ? '<button class="btn-sm" data-act="closeRegion">Close region</button>' : ''}${this.draft.region.length ? '<button class="btn-sm" data-act="clearRegion">Clear region</button>' : ''}</div>`;
        if (T && !T.error && this.scope !== 'bed') sel += `<p class="minor" data-cmp-target-area>${f1(T.areaM2)} m² · ${plural(T.parts, 'part')}${T.clipped ? ' · cut to the bed' : ''}${T.bedIds.length > 1 ? ` · ${T.bedIds.length} beds` : ''}</p>`; if (T && T.error) sel += `<p class="minor warn">${esc(T.error)}</p>`; }
      s += `<div class="section"><div class="eyebrow">TARGET</div><h2 data-cmp-bed="${b.bedId}">${esc(b.name || b.bedId)}</h2><p class="minor">${f1(b.areaM2)} m² · ${plural(parts, 'connected part')}</p>${sel}${here.length ? here.map((a) => this.asgCard(a)).join('') : '<p class="minor" data-cmp-unassigned>Not assigned yet.</p>'}</div>`; }
    const done = beds.filter((x) => P.inBed(x.bedId).length).length, placed = P.plan.list.filter((a) => ['placed', 'trial'].includes(this.state(a.id).state)).length;
    s += `<div class="section"><div class="metric"><span>Assigned beds</span><strong data-cmp-assigned>${done} / ${beds.length}</strong></div><div class="bar"><span style="width:${beds.length ? (done / beds.length) * 100 : 0}%;background:#a4bc96"></span></div><p class="small">${plural(placed, 'placed result')} · ${plural(P.plants({ current: true }).length, 'placed plant')}</p></div>`;
    return s;
  }
  inspPlanting() {
    const P = this.P, b = this.bed(), inBed = b ? P.inBed(b.bedId) : [], a = (this.asgId && P.plan.get(this.asgId)) || inBed[0] || null, total = P.plants({ current: true }).length;
    const totals = `<div class="section"><div class="eyebrow">DESIGN TOTAL</div><div class="big" data-cmp-design-total>${total}</div><p class="minor">Placed plants across ${plural(P.plan.list.filter((x) => this.state(x.id).state === 'placed').length, 'placed assignment')}</p><button class="wide" data-act="tab" data-tab="schedule">Open the schedule</button></div>`;
    if (!b) return `<div class="section"><div class="eyebrow">SELECTED BED</div><h2>No bed selected</h2><p class="minor">Click a planting bed on the plan.</p></div>${totals}`;
    if (!a) return `<div class="section"><div class="eyebrow">SELECTED BED</div><h2>${esc(b.name || b.bedId)}</h2><p class="minor">${f1(b.areaM2)} m² · Not assigned</p><button class="primary wide" data-act="tab" data-tab="assign">Choose a mix</button></div>${totals}`;
    const st = this.state(a.id), r = P.result(a.id), where = `${esc(P.targetLabel(a))} · ${a.pattern === 'row' ? f1(a.line.lengthM) + ' m line' : f1(a.areaM2) + ' m²'}`, others = inBed.filter((x) => x.id !== a.id), also = others.length ? `<div class="section"><div class="eyebrow">ALSO IN THIS BED</div>${others.map((x) => `<button class="wide left" data-act="asg" data-id="${x.id}">${esc(x.mixName)} <span class="minor">· ${esc(ARRANGEMENT_NAME[x.pattern])}</span></button>`).join('')}</div>` : '';
    const head = `<div class="eyebrow">SELECTED BED</div><h2 data-cmp-asgname>${esc(a.mixName)}</h2><div class="selected-tag">${esc(ARRANGEMENT_NAME[a.pattern])}${st.state === 'trial' ? ' · <span class="tag warn">TRIAL</span>' : ''}</div><p class="minor">${where}</p>`;
    if (st.state === 'stale' && (!r || !r.ok)) return `<div class="section" data-cmp-state="stale">${head}<div class="callout warn" data-cmp-stalecard><strong>Out of date</strong><p>${esc(st.reasons.join('. '))}.</p></div><button class="wide" data-act="recheck" data-id="${a.id}">Re-check and place again</button><button class="link danger" style="margin-top:10px" data-act="remove" data-id="${a.id}">Clear assignment</button></div>${also}`;
    if (st.state === 'blocked' || st.state === 'provisional' || st.state === 'unsolved') return `<div class="section" data-cmp-state="${st.state}">${head}<div class="callout warn"><strong>${st.state === 'blocked' ? ((this.readiness(this.mix(a.mixId)) || {}).ready ? 'Ready to place' : (st.reasons || []).some((t) => /stale/.test(t)) ? 'Mix to re-check in Intention &amp; Mix' : 'Parameters needed') : st.state === 'provisional' ? 'Numbers not confirmed' : 'Not placed yet'}</strong><p>${st.state === 'blocked' ? esc((st.reasons || []).slice(0, 2).join(' · ') || 'This mix has no complete set of sizes and spacing.') + ' No plant position and no quantity exists for this assignment.' : 'The mix can be placed here only as an explicit trial, or after its numbers are confirmed in Intention &amp; Mix.'}</p></div>${st.state === 'blocked' && (this.readiness(this.mix(a.mixId)) || {}).ready ? `<button class="wide primary" data-act="recheck" data-id="${a.id}" data-cmp-placenow>Place now</button>` : st.state === 'blocked' ? `<button class="wide" data-act="params" data-mix="${a.mixId}">Review requirements</button>` : `<button class="wide" data-act="trialAsk" data-id="${a.id}">Place as a trial…</button><button class="wide" data-act="stage" data-stage="mix" data-mix="${a.mixId}">Open in Intention &amp; Mix</button>`}<button class="link danger" style="margin-top:10px" data-act="remove" data-id="${a.id}">Clear assignment</button></div>${also}`;
    const ps = r.plants, unknown = ps.filter((q) => q.fit === 'unknown').length, sup = ps.length - unknown, by = r.counts.byMember; let call = '', details = [], more = '', inDetails = '';
    if (st.state === 'stale') call += `<div class="callout warn" data-cmp-stalecard><strong>Out of date</strong><p>${esc(st.reasons.join('. '))}. These plants are the last result; they are in no total.</p></div><button class="wide" data-act="recheck" data-id="${a.id}">Re-check and place again</button>`;
    if (st.state === 'trial') call += `<div class="callout warn"><strong>Trial placement</strong><p>Placed with numbers that were proposed and not confirmed. Listed apart in the schedule and counted in no total.</p></div>`;
    if (st.state === 'empty') call += `<div class="callout warn"><strong>No plant could be placed</strong><p>${esc(r.stopped ? r.stopped.reason : 'No position passes for any plant of this mix here.')} This is the answer for this ground, not a failure of the placement.</p></div>`;
    if (a.pattern === 'points') { const p = r.points, R = p.unfilledByReason, parts = Object.entries(R).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${n} ${k === 'environment' ? 'environment conflict' + (n === 1 ? '' : 's') : k === 'edge' ? 'edge restriction' + (n === 1 ? '' : 's') : (WHY[k] || k).toLowerCase()}`);
      if (p.unfilled.length) { call += `<div class="callout warn" data-cmp-empty="${p.unfilled.length}"><strong>${plural(p.unfilled.length, 'point')} remain${p.unfilled.length === 1 ? 's' : ''} empty</strong><p>${parts.join(' · ')}. The mix is not silently substituted.</p></div>`; more += `<button class="wide" data-act="issuesDialog" data-id="${a.id}">Review empty points</button>`; } else call += `<div class="callout"><strong>Every point is filled</strong><p>${p.filled} of ${p.candidates} candidate points.</p></div>`;
      details.push(`${p.filled} / ${p.candidates} candidate points filled. Target count share ${by.map((x) => pct(x.targetCountShare)).join(' / ')}; actual ${by.map((x) => (x.achievedCountShare === null ? '–' : pct(x.achievedCountShare))).join(' / ')}.`, p.overlappingPairs ? `${plural(p.overlappingPairs, 'pair')} of crowns overlap: the points are closer than the plants are wide.` : 'No crowns overlap.', `Grid ${r.geometry.grid ? f2(r.geometry.grid.spacingM) + ' m ' + r.geometry.grid.layout : 'supplied points'}; a point where its plant cannot stand stays empty.`); }
    else if (a.pattern === 'row') { const w = r.row, pit = [...new Set(w.pitchesM)], e = r.edge;
      call += `<div class="callout" data-cmp-row><strong>${f1(w.lengthM)} m centreline</strong><p>${pit.length === 1 ? f2(pit[0]) + ' m spacing' : pit.length ? `${f2(Math.min(...pit))}–${f2(Math.max(...pit))} m spacing` : 'one plant'} · ${f2(w.remainderM)} m remaining.${e.overhanging ? ` ${plural(e.overhanging, 'crown')} reach${e.overhanging === 1 ? 'es' : ''} over the bed edge by up to ${f2(e.maxOverhangM)} m${e.overPath ? `, ${e.overPath} of them over paving (up to ${f2(e.maxOverPathM)} m)` : ''}.` : ' No crown reaches over the bed edge.'}</p></div>`;
      if (w.gaps.length) call += `<div class="callout warn"><strong>${plural(w.gaps.length, 'position')} left empty</strong><p>${Object.entries(w.gapsByReason).map(([k, n]) => `${n} · ${(WHY[k] || k).toLowerCase()}`).join(' · ')}. The order of the row goes on after a gap.</p></div>`;
      details.push('First plant at the start of the line; the spacing is the mix’s. Centres stay inside the bed; a crown may reach over its edge, never onto a trunk or a kept element.'); }
    else { const cover = by.every((x) => typeof x.targetCoverShare === 'number'), tg = by.map((x) => pct(cover ? x.targetCoverShare : x.targetCountShare)), got = by.map((x) => { const v = cover ? x.achievedCoverShare : x.achievedCountShare; return v === null ? '–' : pct(v); }), dev = Math.max(0, ...by.map((x) => Math.abs((cover ? x.coverDeviation : x.deviation) || 0)));
      if (ps.length) call += `<div class="callout ${dev > 0.05 ? 'warn' : ''}" data-cmp-share><strong>${dev > 0.05 ? 'Shares moved from the target' : cover ? 'Ground-share target retained' : 'Count-share target retained'}</strong><p>${tg.join(' / ')} target · ${got.join(' / ')} achieved (${cover ? 'nominal crown area' : 'plant count'}).</p></div>`;
      if (r.stopped) { const nm = r.stopped.memberId ? this.memberName(a.mixId, r.stopped.memberId) : null, open = r.area.unresolved; details.push(r.stopped.policy === 'stop' && nm ? `Stopped when the next required plant (${nm}) could not fit: placing more of the others would change the mix.` : 'Every plant of the mix has run out of positions.', `${f1(open.openCentresM2)} m² remaining candidate-centre area, not uncovered ground.${open.noPlantFitsM2 > 0.05 ? ` On ${f1(open.noPlantFitsM2)} m² no plant of this mix is known to fit.` : ''}`);
        if (r.stopped.policy === 'stop' && st.state !== 'stale' && open.openCentresByMember.some((o) => o.m2 > 0.02 && o.memberId !== r.stopped.memberId)) inDetails = `<button class="btn-sm" data-act="continueAsk" data-id="${a.id}" data-cmp-continue>Continue with the other plants…</button>`; }
      if (r.edge.overInternal) details.push(`${plural(r.edge.overInternal, 'crown')} reach${r.edge.overInternal === 1 ? 'es' : ''} over the line of this ${a.target.kind === 'region' ? 'region' : 'zone'} (centres stay inside it; the bed edge is kept by the whole plant).`);
      if (r.refined) details.push(`Refined: ${r.refined.added} placed again${r.refined.whole ? '' : ` on ${f1(r.refined.withinM2)} m²`}, ${r.refined.kept} kept.`); if (r.edited) details.push(`${plural(r.edited.moves, 'move')} by hand.`); }
    const locked = ps.filter((q) => q.locked).length; if (locked) details.push(`${plural(locked, 'plant')} kept where ${locked === 1 ? 'it is' : 'they are'}.`);
    const refine = this.refine && this.refine.id === a.id ? this.refinePanel(a) : '';
    if (refine) return `<div class="section" data-cmp-state="${st.state}">${head}<p class="small">${ps.length} placed plants${locked ? ` · ${locked} kept` : ''}</p></div>${refine}`;
    return `<div class="section" data-cmp-state="${st.state}">${head}<div class="row-stats"><div><b data-cmp-placed>${ps.length}</b><span class="small">Placed plants</span></div><div><b data-cmp-unknown>${unknown}</b><span class="small">Fit unknown</span></div></div><div class="bar"><span style="width:${(sup / Math.max(1, ps.length)) * 100}%;background:#87a87a"></span><span style="width:${(unknown / Math.max(1, ps.length)) * 100}%;background:#d9e1d2"></span></div><p class="small">${sup} supported by recorded conditions · ${unknown} unverified</p>${call}${more}</div>
<div class="section"><div class="eyebrow">PLANTS IN THIS MIX</div>${by.map((x) => { const stl = this.styles(a.mixId).get(x.memberId) || FALLBACK; return `<div class="count-row" data-cmp-count="${esc(x.plantId)}"><span><i class="dot" style="background:${stl.color}"></i>${esc(stl.common || short(stl.latin || x.name))}</span><b>${x.count}</b></div>`; }).join('')}</div>
<details ${this._detOpen ? 'open' : ''} data-cmp-details><summary>Placement details</summary><div class="minor">${details.map((t) => `<p>${esc(t)}</p>`).join('')}<p>Seed ${r.seed}. Positions are real coordinates in metres inside the bed; they are not snapped to the 1 m cells.</p>${inDetails}</div></details>
${refine || `<button class="wide" data-act="change" data-id="${a.id}">Change assignment</button>${a.pattern === 'area_fill' && st.state !== 'stale' && ps.length ? `<button class="wide" data-act="refine" data-id="${a.id}" data-cmp-refine>Refine placement</button>` : ''}<button class="link danger" style="margin-top:10px" data-act="remove" data-id="${a.id}">Clear assignment</button>`}${also}`;
  }
  refinePanel(a) {
    const R = this.refine, pv = R.preview, locks = this.P.result(a.id).plants.filter((q) => q.locked).length;
    if (!pv && !R.drawing) return `<div class="section refine" data-cmp-refinepanel="choose"><div class="eyebrow">REFINE PLACEMENT</div><p class="minor">Place this fill again, wholly or in one region. Plants you keep (${locks} now) stay where they are, and so does everything outside the region. You see the result before anything changes.</p><button class="wide" data-act="refineDraw">Draw a region…</button><button class="wide" data-act="refineWhole">Place the whole fill again</button><button class="link" data-act="refineDiscard">Cancel</button></div>`;
    if (R.drawing) return `<div class="section refine" data-cmp-refinepanel="draw"><div class="eyebrow">REFINE PLACEMENT</div><div class="callout">${R.pts.length ? `${plural(R.pts.length, 'corner')} · add more, then close the region.` : 'Click the corners of the region on the plan.'}</div><button class="wide primary" data-act="refineClose" ${R.pts.length >= 3 ? '' : 'disabled'}>Close region and preview</button><button class="link" data-act="refineDiscard">Cancel</button></div>`;
    return `<div class="section refine" data-cmp-refinepanel="preview" data-ok="${pv.ok ? 1 : 0}"><div class="eyebrow">PREVIEW · NOT APPLIED</div>${pv.ok ? `<div class="row-stats"><div><b>${pv.removed.length}</b><span class="small">Taken out</span></div><div><b>${pv.added.length}</b><span class="small">Placed anew</span></div></div><p class="small">${pv.kept} plants stay exactly where they are${locks ? ` (${locks} kept by you)` : ''}. The independent check of the whole design passes.</p>` : `<div class="callout warn"><strong>This cannot be applied</strong><p>${esc(pv.note || (pv.reasons || []).join('; '))}</p></div>`}<div class="inline"><button class="primary" data-act="refineApply" ${pv.ok ? '' : 'disabled'}>Apply</button><button data-act="refineAgain">Try another</button><button data-act="refineDiscard">Discard</button></div></div>`;
  }
  inspPlant() {
    const P = this.P, f = P.find(this.plantId); if (!f) return this.inspPlanting(); const { a, q, r } = f, st = this.styleOf(q), ed = P.editable(q.id), n = r.plants.indexOf(q) + 1, why = q.fitUnknownBecause ? Object.keys(q.fitUnknownBecause) : [];
    return `<div class="section" data-cmp-plant="${esc(q.id)}"><button class="link" data-act="plantBack">← Back to bed</button><div class="eyebrow" style="margin-top:15px">SELECTED PLANT</div><svg viewBox="0 0 110 88" class="plantfig">${symbolSvg(st.color, st.form, 55, 44, 30, q.fit !== 'unknown')}</svg><h2>${esc(st.common || short(st.latin || q.name))}</h2><div class="latin">${esc(st.latin || q.name)}</div>
<div class="metric"><span>Operational radius</span><strong>${q.radiusM} m</strong></div><div class="metric"><span>Height</span><strong>${typeof q.heightM === 'number' ? q.heightM + ' m' : 'Not on record'}</strong></div><div class="metric"><span>Recorded fit</span><strong data-cmp-fit="${q.fit}">${q.fit === 'supported' ? 'Supported' : 'Unknown'}</strong></div>${why.length ? `<p class="small">Unknown because no record for: ${esc(why.join(', '))}.</p>` : ''}
<p class="minor">${esc(P.targetLabel(a))} · ${esc(a.mixName)} · instance ${n}${q.moved ? ' · moved by hand' : ''}</p>${q.overhangM > 0 ? `<p class="small">Its crown reaches ${f2(q.overhangM)} m over the bed edge${q.overPathM ? `, ${f2(q.overPathM)} m of it over paving` : ''}.</p>` : ''}
${ed.ok ? `<button class="wide ${q.locked ? 'on' : ''}" data-act="lock" data-id="${esc(q.id)}" data-on="${q.locked ? 0 : 1}" data-cmp-lock>${q.locked ? 'Unlock location' : 'Keep this location'}</button><button class="wide ${this.moving ? 'on' : ''}" data-act="move" data-cmp-move>${this.moving ? 'Cancel move' : 'Move plant'}</button><p class="small foot">${this.moving ? 'Click a free position on the plan. A position that fails the edge, spacing or condition tests is refused; nothing is nudged.' : 'A kept plant stays where it is when this fill is refined or placed again. A move is tested like any position of the placement.'}</p>` : `<p class="small foot" data-cmp-noedit>${esc(ed.note || 'This plant cannot be edited.')}</p>`}</div>`;
  }

  // ---------------------------------------------------------------- the schedule
  renderSchedule() {
    const P = this.P, S = P.schedule(), sp = S.bySpecies.map((x) => ({ ...x, n: this.speciesName(x.plantId) })), el = this.sched, top = el.firstChild ? el.firstChild.scrollTop : 0;
    const result = (r) => (r.state === 'stale' ? 'Out of date · not counted' : r.state === 'blocked' ? 'Parameters needed' : r.state === 'provisional' ? 'Numbers not confirmed' : r.state === 'unsolved' ? 'Not placed' : r.trial ? 'Trial · not counted' : r.state === 'empty' ? 'No plant could be placed' : r.emptyPoints ? `${r.emptyPoints} empty points` : r.gaps ? `${r.gaps} positions empty` : r.pattern === 'row' ? `${f2(r.remainderM)} m of the line left` : r.stopped ? 'Placed · stopped to keep the mix' : 'Placed');
    el.innerHTML = `<div class="schedule"><div class="schead"><div><div class="eyebrow">PLANTING SCHEDULE</div><h1>Planting quantities</h1><p class="minor">Counts derived from the actual placement results, not from conceptual swatches.</p></div><div class="actions"><button data-act="tab" data-tab="planting">View plan</button><button class="primary" data-act="csv" data-cmp-csv ${S.plants || S.trials.length ? '' : 'disabled'}>Export CSV</button></div></div>
<div class="stats"><div class="stat"><div class="eyebrow">PLANTS</div><b data-cmp-s-plants>${S.plants}</b><span class="small">Actual placed instances</span></div><div class="stat"><div class="eyebrow">SPECIES</div><b data-cmp-s-species>${S.species}</b><span class="small">Distinct plant species</span></div><div class="stat"><div class="eyebrow">AREA ASSIGNED</div><b data-cmp-s-area>${f1(S.areaM2)} m²</b><span class="small">Area / pattern only</span></div><div class="stat"><div class="eyebrow">ROW LENGTH</div><b data-cmp-s-row>${f1(S.rowLengthM)} m</b><span class="small">Linear assignment</span></div></div>
<h3>Plants by species</h3><table data-cmp-species><thead><tr><th>Plant</th><th>Mix</th><th class="num">Radius</th><th class="num">Quantity</th><th class="num">Fit unknown</th></tr></thead><tbody>${sp.map((x) => `<tr data-plant="${esc(x.plantId)}"><td><div class="plant-name"><svg viewBox="0 0 40 40">${symbolSvg(x.n.color, x.n.form, 20, 20, 14)}</svg><div><strong>${esc(x.n.common)}</strong><div class="latin">${esc(x.n.latin)}</div></div></div></td><td>${esc(x.mixes.join(' · '))}</td><td class="num">${x.radiiM.join(' / ')} m</td><td class="num"><strong>${x.quantity}</strong></td><td class="num">${x.unknown}</td></tr>`).join('') || '<tr><td colspan="5" class="minor">No placed plants. Apply a mix in Assign.</td></tr>'}</tbody><tfoot><tr><td colspan="3"><strong>Total</strong></td><td class="num"><strong>${S.plants}</strong></td><td class="num">${S.unknown}</td></tr></tfoot></table>
<h3>Assignments</h3><table data-cmp-assignments><thead><tr><th>Bed</th><th>Mix</th><th>Arrangement</th><th class="num">Area / length</th><th class="num">Placed</th><th>Result</th></tr></thead><tbody>${S.assignments.map((r) => `<tr data-asg="${r.assignmentId}" data-state="${r.trial ? 'trial' : r.state}"><td>${esc(r.target)}</td><td>${esc(r.mix)}</td><td>${esc(r.arrangement)}</td><td class="num">${r.pattern === 'row' ? f1(r.lengthM) + ' m' : f1(r.areaM2) + ' m²'}</td><td class="num">${r.placed === null ? '—' : r.placed}</td><td>${esc(result(r))}</td></tr>`).join('') || '<tr><td colspan="6" class="minor">No assignments.</td></tr>'}</tbody></table>
${S.trials.length ? `<h3>Trial placements · not in the totals</h3><table data-cmp-trials><thead><tr><th>Bed</th><th>Mix</th><th>Plants of the trial</th><th class="num">Placed</th></tr></thead><tbody>${S.trials.map((t) => `<tr><td>${esc(t.target)}</td><td>${esc(t.mix)}</td><td>${esc(t.byPlant.map((b) => `${this.speciesName(b.plantId).common} ${b.count}`).join(' · '))}</td><td class="num">${t.placed}</td></tr>`).join('')}</tbody></table>` : ''}
${S.blocked.length || S.stale.length ? `<div class="callout warn" data-cmp-s-open><strong>${[S.blocked.length ? plural(S.blocked.length, 'assignment') + ' without a placement' : '', S.stale.length ? plural(S.stale.length, 'assignment') + ' out of date' : ''].filter(Boolean).join(' · ')}</strong><p>They are listed above and are in no total. Complete or re-check them on the plan.</p></div>` : ''}
${S.unknown ? `<div class="callout"><strong>${plural(S.unknown, 'plant')} ${S.unknown === 1 ? 'has' : 'have'} unverified environmental fit.</strong><p>These counts are a placement snapshot, not confirmation of establishment or long-term performance.${this.ui.ws.activeScenarioId !== 'observed' ? ' Soil values of the demo scenario are assumed.' : ''}</p></div>` : ''}
<p class="small">Assigned area is the ground the fills hold (no ground twice); a row has a length, not an area. A plant used by several mixes is one line.</p></div><div class="bottom-note">Design scope · Main Mall · ${plural(P.out.beds.length, 'bed')}. Existing trees are excluded from quantities.</div>`;
    el.firstChild.scrollTop = top;
  }

  // ================================================================ the site scene: fills, lines, plants
  paintKey() { const P = this.P; return P ? [P.rev, this.tab, this.show.display, this.bedId, this.asgId, this.mixId, this.scope, this.zoneId].join('~') : 'x'; }
  // the fill of one bed on the ground: pale where nothing is assigned, the mix's colour where a fill holds it, hatched where
  // an assignment has no placement (blocked, not confirmed, out of date)
  paintBed(g, Pp, b, path, add) {
    const P = this.P; g.globalAlpha = 1; g.fillStyle = this.tab === 'assign' ? '#eef3e8' : '#f4f7f0'; g.fill(path, 'evenodd'); if (!P) return;
    const fills = P.plan.list.filter((a) => a.pattern !== 'row' && a.bedIds.includes(b.bedId)), showMix = this.tab === 'assign' || this.show.display === 'mixes';
    for (const a of fills) { const p = new Path2D(); add(p, a.region); const st = this.state(a.id).state, open = ['blocked', 'provisional', 'stale', 'unsolved'].includes(st);
      if (showMix) { g.globalAlpha = this.tab === 'assign' ? 0.8 : 0.62; g.fillStyle = this.mixColor(a.mixId); g.fill(p, 'evenodd'); g.globalAlpha = 1; }
      if (open) { g.fillStyle = this._hatch(g); g.fill(p, 'evenodd'); } }
  }
  _hatch(g) { if (!this._hp) { const p = document.createElement('canvas'); p.width = p.height = 8; const pg = p.getContext('2d'); pg.strokeStyle = 'rgba(120,138,112,.75)'; pg.lineWidth = 1; pg.beginPath(); pg.moveTo(-2, 10); pg.lineTo(10, -2); pg.moveTo(-6, 6); pg.lineTo(6, -6); pg.moveTo(2, 14); pg.lineTo(14, 2); pg.stroke(); this._hp = p; } return g.createPattern(this._hp, 'repeat'); }
  clearLines() { const sc = this.ui.scene; for (const k of sc.designLineKeys()) if (k.startsWith('cmp')) sc.designLines(k, null); this._lineKey = null; }
  syncScene() {
    const P = this.P, ui = this.ui, sc = ui.scene; if (!this.layer) this.layer = new PlantLayer(sc);
    const planting = this.tab === 'planting', showPlants = planting && this.show.display === 'plants', pv = this.refine && this.refine.preview && this.refine.preview.ok ? this.refine.preview : null;
    let plants = showPlants ? P.plants() : []; const gone = pv ? new Set(pv.removed.map((q) => q.id)) : null, stale = new Set(P.stale().map((s) => s.id));
    if (pv) plants = plants.filter((q) => !gone.has(q.id)).concat(pv.added);
    this.layer.set(plants, (q) => { const st = this.styleOf(q); return { color: st.color, form: st.form, dim: stale.has(q.assignmentId) }; }, { key: [P.rev, showPlants, pv ? pv.result.hash : '', [...stale].join(',')].join('|'), volumes: ui.S.view === 'axo' });
    this.layer.show(showPlants); this._plantsShown = plants; this.syncLines();
  }
  // everything drawn as lines on the ground: the selection, centrelines, what is being drawn, empty points, kept and selected plants
  // (every line here is drawn before the crowns of the existing trees, order < 20, so that it is not cut away under a crown)
  syncLines() {
    if (!this.on || !this.P || this.tab === 'schedule') return; const P = this.P, sc = this.ui.scene, set = (k, spec) => sc.designLines('cmp' + k, spec), planting = this.tab === 'planting', ringsOf = (mp) => mp.flatMap((p) => p), b = this.bed(), a = planting && this.asgId ? P.plan.get(this.asgId) : null, d = this.draft;
    // the selected ground: the target while assigning, the assignment while reviewing
    let sel = []; if (planting) sel = a ? (a.pattern === 'row' ? (b ? ringsOf(toMP(b.geometry)) : []) : ringsOf(a.region)) : b ? ringsOf(toMP(b.geometry)) : [];
    else if (b) { const T = this.mix() && this.mix().placementRules.pattern === 'row' ? null : this.targetInfo(); sel = T && !T.error && this.scope !== 'region' ? ringsOf(T.mp) : ringsOf(toMP(b.geometry)); }
    set('Sel', sel.length ? { rings: sel, color: '#4b7045', width: 2.3, order: 19, lift: 0.16 } : null);
    // zones of the bed, while a zone or a class is being chosen
    const zr = !planting && b && (this.scope === 'zone' || this.scope === 'class') ? this.zonesOf(b.bedId).flatMap((z) => ringsOf(toMP(z.geometry))) : []; set('Zones', zr.length ? { rings: zr, color: '#8ea387', width: 0.9, dashed: true, dash: 0.5, gap: 0.35, order: 17, lift: 0.13 } : null);
    // the internal lines of assignments that hold only part of a bed
    const ir = P.plan.list.filter((x) => x.pattern !== 'row' && x.target.kind !== 'bed').flatMap((x) => ringsOf(x.region)); set('Asg', ir.length ? { rings: ir, color: '#7d9474', width: 1, dashed: true, dash: 0.7, gap: 0.4, order: 17, lift: 0.135 } : null);
    const rows = P.plan.list.filter((x) => x.pattern === 'row').map((x) => x.line.coordinates); set('Rows', rows.length ? { rings: rows, color: '#51774b', width: 1.3, dashed: true, dash: 0.55, gap: 0.4, order: 18, lift: 0.15 } : null);
    // being drawn: a centreline, a region, a grid origin
    const dr = []; if (!planting) { if (d.line.length === 2) dr.push(d.line); else if (d.line.length === 1 && this.cursor) dr.push([d.line[0], this.cursor]); for (const p of d.line) dr.push(ringOf(p[0], p[1], 0.22, 14)); if (d.region.length) { dr.push(d.closed ? [...d.region, d.region[0]] : this.cursor ? [...d.region, this.cursor] : d.region.slice()); for (const p of d.region) dr.push(ringOf(p[0], p[1], 0.16, 10)); } if (d.origin) { const o = d.origin; dr.push([[o[0] - 0.5, o[1]], [o[0] + 0.5, o[1]]], [[o[0], o[1] - 0.5], [o[0], o[1] + 0.5]], ringOf(o[0], o[1], 0.28, 14)); } }
    const R = this.refine; if (R && planting) { if (R.drawing && R.pts.length) { dr.push(this.cursor ? [...R.pts, this.cursor] : R.pts.slice()); for (const p of R.pts) dr.push(ringOf(p[0], p[1], 0.16, 10)); } if (R.preview && R.preview.within && R.within) dr.push(...ringsOf(R.preview.within)); if (R.preview && R.preview.ok) for (const q of R.preview.added) dr.push(ringOf(q.x, q.y, q.radiusM + 0.04, 18)); }
    set('Draft', dr.length ? { rings: dr.filter((r) => r.length > 1), color: '#2f5931', width: 1.6, order: 19.85, lift: 0.2 } : null);
    // empty points of patterns and gaps of rows
    const cross = [], edge = []; if (planting && this.show.issues && this.show.display === 'plants') for (const x of P.plan.list) { const r = P.result(x.id); if (!r || !r.ok) continue; const list = r.points ? r.points.unfilled : r.row ? r.row.gaps : []; for (const u of list) { if (u.reason === 'edge') edge.push(ringOf(u.x, u.y, 0.11, 10)); else { const k = 0.12; cross.push([[u.x - k, u.y - k], [u.x + k, u.y + k]], [[u.x - k, u.y + k], [u.x + k, u.y - k]]); } } }
    set('Cross', cross.length ? { rings: cross, color: '#b66a53', width: 1.5, order: 19.7, lift: 0.17, rev: 'c' + P.rev + cross.length } : null); set('Edge', edge.length ? { rings: edge, color: '#8d9d87', width: 1.1, order: 19.7, lift: 0.17, rev: 'e' + P.rev + edge.length } : null);
    // kept plants and the selected plant
    const kept = planting && this.show.display === 'plants' ? P.plants().filter((q) => q.locked && q.id !== this.plantId).map((q) => ringOf(q.x, q.y, q.radiusM + 0.05, 20)) : []; set('Kept', kept.length ? { rings: kept, color: '#7b8c63', width: 1.2, dashed: true, dash: 0.16, gap: 0.1, order: 19.8, lift: 0.19 } : null);
    const f = planting && this.plantId ? P.find(this.plantId) : null, pr = []; if (f) { pr.push(ringOf(f.q.x, f.q.y, f.q.radiusM + 0.07, 28)); if (this.moving && this.cursor) { const c = P.checkMove(f.q.id, this.cursor[0], this.cursor[1]); this._moveOk = c.ok; pr.push(ringOf(this.cursor[0], this.cursor[1], f.q.radiusM, 24)); } }
    set('Plant', pr.length ? { rings: pr, color: this.moving && this.cursor && !this._moveOk ? '#b66a53' : '#2f5931', width: 2, dashed: !!(f && f.q.locked) && !this.moving, dash: 0.2, gap: 0.12, order: 19.9, lift: 0.21 } : null);
  }
  // what the Section draws of the planting (src/site/sectionview.js): the same plants, on the real ground profile
  sectionOptions() {
    const P = this.P; if (!P) return {}; const plants = P.plants(), ui = this.ui, tall = Math.max(0, ...plants.map((q) => (typeof q.heightM === 'number' ? q.heightM : this.styleOf(q).h || 0)));
    const cut = ui.S.cut, runs = []; if (cut) { const L = Math.hypot(cut[2] - cut[0], cut[3] - cut[1]); let cur = null; for (let s = 0; s <= L; s += 0.25) { const x = cut[0] + ((cut[2] - cut[0]) * s) / L, y = cut[1] + ((cut[3] - cut[1]) * s) / L, b = ui.ws.bedAt(x, y); if (b && cur && cur.id === b.bedId) cur.s1 = s; else { cur = b ? { id: b.bedId, s0: s, s1: s, label: b.name || b.bedId } : null; if (cur) runs.push(cur); } } }
    return { plants, depthM: 6, zCapM: Math.max(3, tall + 1.6), bedRuns: runs, plantGlyph: (q, cx, baseY, wPx, kv, cutThrough) => { const st = this.styleOf(q), known = typeof q.heightM === 'number', h = (known ? q.heightM : st.h || 0.5) * kv, seed = Math.round(q.x * 31 + q.y * 17) % 97;
      const body = glyph({ f: st.form, c: st.color }, cx, baseY, Math.max(4, wPx), Math.max(3, h), seed), foot = `<line x1="${cx - wPx / 2}" x2="${cx + wPx / 2}" y1="${baseY + 1.5}" y2="${baseY + 1.5}" stroke="${st.color}" stroke-width="2.4" stroke-linecap="round"/>`;
      return known ? body + foot : `<g opacity=".38" stroke-dasharray="2.5 2" data-height="unknown">${body}</g>${foot}${cutThrough ? `<text x="${cx}" y="${baseY - h - 3}" font-size="8" text-anchor="middle" fill="#8b9c84">?</text>` : ''}`; } };
  }

  // ---------------------------------------------------------------- for the acceptance run and the console
  api() { const self = this; return { ready: () => self.ready, project: () => self.P, state: () => ({ tab: self.tab, busy: self.busy, view: self.ui.S.view, mixId: self.mixId, bedId: self.bedId, asgId: self.asgId, plantId: self.plantId, scope: self.scope, zoneId: self.zoneId, draft: self.draft, moving: self.moving, refine: self.refine ? { drawing: self.refine.drawing, preview: self.refine.preview ? { ok: self.refine.preview.ok, added: self.refine.preview.added.length, removed: self.refine.preview.removed.length } : null } : null, focus: self.focusOn, show: self.show, plants: self.P ? self.P.plants().length : 0, drawn: self.layer ? { symbols: self.layer.count, volumes: self.layer.volumes, flat: self.layer.flat, visible: self.layer.group.visible } : null, operations: self.P ? self.P.operations().operations : [], restored: self.restored, lastDownload: self.lastDownload ? { name: self.lastDownload.name, bytes: self.lastDownload.bytes } : null }), run: (act, d) => self.run(act, d), pick: (x, y) => self.pick({ kind: 'ground', x, y }), screenOf: (x, y) => { const sc = self.ui.scene, p = sc.project(x, y, sc.zAt(x, y)), r = self.ui.canvas.getBoundingClientRect(); return [r.left + p[0], r.top + p[1]]; }, importText: (t) => self.importText(t), planSvg: () => self.planSvg(), lastDownload: () => self.lastDownload, sync: () => { self.sync(); self.ui.refresh(); }, demo: () => self.demo(), storeKey: STORE_KEY(self.ui.model.id) }; }
}
