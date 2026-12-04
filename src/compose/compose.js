// Phase 04 · COMPOSITION inside the same workspace: the fourth project stage, on the same site, beds and camera.
//
// The page is the confirmed prototype (Phase04_Composition_Prototype.html): ASSIGN (paint the real ground with the saved
// mixes), PLANTING (look at what was placed, in Plan, Axo and Section) and SCHEDULE (what was placed, counted). Its layout,
// wording and palette are the prototype's. Everything on it is real:
//
//   beds, zones, conditions   the Spatial Design output of this workspace (Phase 02). No bed is made or changed here.
//   mixes                     the SAVED palette of Phase 03, read through the Mix Contract. A mix decides its own arrangement
//                             (Area fill · Pattern fill · Linear planting); nothing here adds an arrangement, a density or a
//                             clustering control. Only the operations the saved palette uses are offered.
//   plants                    computed on this page by the placement engine (src/place) for the inputs that are there now,
//                             kept by the Composition project (src/place/project.js) and drawn in the site scene with
//                             Phase 03's plant forms (plants3d.js).
//
// This file holds the page, its state, the actions and the Planting side. Two parts are in files of their own and are
// installed on the same class at the end of this one:
//   paint.js       PAINT BY MIX: the mix in hand, click and drag-and-drop onto real ground, the previews, the layers
//   readiness.js   what a mix needs before it can be placed, by plant; trial; the one-step re-check of what is out of date
//
// Nothing is replayed and no model is called. Every change is one step of the project: applied whole or not at all, undone
// as one, saved to this browser and written to a Composition file on request.
//
// R3.1 · ONE WORKBENCH. The three tabs are gone: Layers and My Palette on the left, one row of tools over the plan
// (Area · Pattern · Row to place, Select · Move · Trim · Erase to edit), a contextual inspector on the right, the offline
// command bar below. The placement KIND is the tool the designer holds, not a property of the mix (workbench.js). The
// schedule is a page of its own on request; playing the year belongs to 05 Overview.
import { CompositionProject, ARRANGEMENT_NAME, PlaceError, r4 } from '../place/index.js';
import { toMP } from '../design/geomops.js';
import { glyph } from '../mixui/forms.js';
import { symbolSvg } from './plants3d.js';
import { loadDemo } from './demo.js';
import { installPaint } from './paint.js';
import { installReadiness } from './readiness.js';
import { installWorkbench } from './workbench.js';
import { installAssist } from './assist.js';
import { installEdit } from './edit.js';
import { topBar } from '../project/flow.js';
import { esc, f1, f2, pct, plural, short, WHY, FALLBACK, STORE_KEY, OPEN_STATES, KINDS, KIND_WORD, levelOf } from './shared.js';

export function initComposeUI(ui) { return new ComposeUI(ui); }

class ComposeUI {
  constructor(ui) {
    this.ui = ui; this.P = null; this.tool = 'select'; this.schedOpen = false; this.kind = null; this.kindUser = false; this.app = { spacing: '', layout: null, order: false }; this.trialView = 'trial'; this.trim = null; this.isolate = null; this.menu = null; this.level = 'site'; this.cmd = { reply: null }; this.pendingVariant = null; this.treeMin = false; this._roleMap = new Map(); this.mixId = null; this.bedId = null; this.asgId = null; this.plantId = null;
    this.scope = 'bed'; this.draft = { line: [], region: [], angle: 0, pickOrigin: false };
    this.show = { areas: false, diag: false }; this.hover = null; this.cand = null; this.dragging = false; this.pending = null; this.painted = 0; this.focusOn = false; this.moving = false; this.refine = null; this.modal = null; this.note = null; this.busy = false; this.loadError = null; this.restored = null; this._styles = new Map(); this._fit = 0;
    let storage = null; try { storage = ui.Q.get('store') === '0' ? null : window.localStorage; } catch { storage = null; } this.storage = storage;
    this._dom(); this.layer = null;
  }
  get s() { return this.ui.mix.s; }
  get ready() { return !!(this.ui.mix.ready && this.P); }
  get on() { return this.ui.S.step === 'compose'; }
  // R3.1 · what a click on the plan does follows from the TOOL that is held, not from a tab:
  //   place    a mix is in hand and a kind is chosen (Area · Pattern · Row): a click or a drop places it
  //   select   a click selects a bed, a placement or a plant; Move, Lock and Refine act on what is selected
  //   trim     a region is drawn and cut out of the selected placement      erase   a click clears the placement there
  // `tab` stays as the word older code and the acceptance runs read: assign = placing, planting = everything else.
  get tab() { return this.schedOpen ? 'schedule' : this.tool === 'place' ? 'assign' : 'planting'; }
  set tab(v) { if (v === 'schedule') { this.schedOpen = true; return; } this.schedOpen = false; if (v === 'assign') this.tool = 'place'; else if (this.tool === 'place') this.tool = 'select'; }

  // ---------------------------------------------------------------- the page elements (built once; filled by render)
  _dom() {
    const ui = this.ui, mk = (tag, id, cls, extra = {}) => { const e = document.createElement(tag); e.id = id; e.className = cls; e.hidden = true; for (const [k, v] of Object.entries(extra)) e.setAttribute(k, v); ui.app.append(e); return e; };
    this.chrome = mk('div', 'cmpchrome', 'cx'); this.work = mk('main', 'cmpwork', 'cw'); this.sched = mk('section', 'cmpsched', 'cx', { 'aria-label': 'Planting schedule' }); this.modalEl = mk('div', 'cmpmodal', 'cx'); this.toastEl = mk('div', 'cmptoast', 'cx toast', { role: 'status' });
    // floating panels over the plan (the scene keeps the whole area under the top bar; the camera fits what no panel covers).
    // The Layers tree is the project's own component and keeps its own look: it stands outside the .cx styles of this page.
    this.work.innerHTML = `<aside id="cmpleft" aria-label="Layers and My Palette"><div id="cmptree"></div><div class="cx palbox"><div id="cmppal"></div></div></aside><div class="cx cwrap"><div id="cmpbar" role="toolbar" aria-label="Placement tools"></div><div id="cmptrial" hidden></div><div class="mapempty" id="cmpempty" hidden></div><div class="maptools" id="cmptools"></div><aside id="cmpright" aria-label="Inspector"><div class="inspector" id="cmpinsp"></div><div class="mapfoot" id="cmpfoot"></div></aside><div id="cmpnote"><div class="diagsum" id="cmpsum" hidden></div><div class="view-note" id="cmplive" hidden aria-live="polite"></div><div class="cmdbar" id="cmpcmd"><form class="cmd" data-cmp-cmdform autocomplete="off"><input type="text" id="cmpcmdin" data-cmp-cmdinput placeholder="Describe a local design change…" aria-label="Describe a design change. Offline: it is kept with the project, no model reads it."><button type="submit" class="primary" data-cmp-cmdsend>Keep</button></form><div class="cmdmeta"><span class="ctx" data-cmp-cmdctx></span><span class="offline" data-cmp-offline title="No model is connected in this build. Nothing typed here is sent anywhere.">OFFLINE · no model is called</span></div><div class="cmdreply" data-cmp-cmdreply hidden></div></div></div><div id="cmpmenu" role="menu" hidden></div></div>`;
    this.$ = (sel) => this.work.querySelector(sel); this.frame = this.work;
    this.work.addEventListener('submit', (e) => { if (e.target.matches && e.target.matches('[data-cmp-cmdform]')) { e.preventDefault(); this.cmdSend(); } });
    for (const root of [this.chrome, this.work, this.sched, this.modalEl]) {
      root.addEventListener('click', (e) => { const t = e.target.closest('[data-act]'); if (!t || t.disabled) { if (root === this.modalEl && e.target.classList.contains('modal-back')) this.closeModal(); return; } if (t.dataset.act === 'mix' && performance.now() - (this._dragEnd || 0) < 300) return; e.preventDefault(); this.run(t.dataset.act, t.dataset, t); });
      root.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role=button][data-act]')) { e.preventDefault(); e.stopPropagation(); this.run(e.target.dataset.act, e.target.dataset, e.target); } });
      root.addEventListener('change', (e) => { const t = e.target.closest('[data-change]'); if (t) this.run(t.dataset.change, { ...t.dataset, value: t.type === 'checkbox' ? t.checked : t.value }, t); });
    }
    this.file = document.createElement('input'); this.file.type = 'file'; this.file.accept = '.json,application/json'; this.file.hidden = true; this.file.id = 'cmpfile'; ui.app.append(this.file);
    this.file.addEventListener('change', async () => { const f = this.file.files[0]; this.file.value = ''; if (f) this.importText(await f.text()); });
    this.work.addEventListener('toggle', (e) => { if (e.target.matches && e.target.matches('[data-cmp-details]')) this._detOpen = e.target.open; }, true);
    new ResizeObserver(() => this.place()).observe(this.frame); window.addEventListener('resize', () => this.place());
    // the pointer over the map: what the mix in hand would take, a line or a region being drawn (a pressed move is the camera's)
    ui.canvas.addEventListener('pointermove', (e) => { cancelAnimationFrame(this._mv); this._mv = requestAnimationFrame(() => this.onMove(e)); });
    ui.canvas.addEventListener('pointerleave', () => { cancelAnimationFrame(this._mv); if (this.on && !this.dragging) this.setHover(null); });
    // a mix dragged from My Palette onto the map
    this.work.addEventListener('pointerdown', (e) => this.dragDown(e)); this.work.addEventListener('dragstart', (e) => e.preventDefault());
    window.addEventListener('pointermove', (e) => this.dragMove(e)); window.addEventListener('pointerup', (e) => this.dragUp(e)); window.addEventListener('pointercancel', (e) => this.dragUp(e));
    window.addEventListener('keydown', (e) => { if (!this.on) return; const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
      if (e.key === 'Escape') { if (this.menu) this.closeMenu(); else if (this.modal) this.closeModal(); else if (this.schedOpen) this.run('tab', { tab: 'planting' }); else if (this.moving) { this.moving = false; this.ui.refresh(); } else if (this.trim && this.trim.pts.length) { this.trim.pts = []; this.cursor = null; this.ui.refresh(); } else if (this.refine) this.run('refineDiscard'); else if (this._drag && this._drag.on) this.dragUp({ type: 'pointercancel' }); else if (this.draft.line.length || this.draft.region.length) { this.resetDraft(); this.cand = null; this.ui.refresh(); } else if (this.tool !== 'select' && !typing) this.setTool('select'); }
      if (e.key === 'Enter' && !this.modal && !/INPUT|SELECT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)) { if (this.tool === 'trim' && this.trim && this.trim.pts.length >= 3) this.trimClose(); else if (this.tab === 'assign' && this.scope === 'region' && this.draft.region.length >= 3) this.closeRegion(); } });
  }
  // the scene canvas stands exactly in the map frame of the page
  place() {
    if (!this.on || this.schedOpen) return; const r = this.frame.getBoundingClientRect(), a = this.ui.app, sec = this.ui.S.view === 'section', top = Math.round(r.top), h = Math.max(120, Math.round(r.height)), hs = sec ? Math.round(h * 0.4) : h;
    const v = { '--cx-l': Math.round(r.left) + 'px', '--cx-t': top + 'px', '--cx-w': Math.max(160, Math.round(r.width)) + 'px', '--cx-h': hs + 'px', '--cx-st': top + hs + 'px', '--cx-sh': h - hs + 'px' };
    const key = JSON.stringify(v); if (key === this._placeKey) return; this._placeKey = key; for (const [k, val] of Object.entries(v)) a.style.setProperty(k, val);
  }

  // ---------------------------------------------------------------- the project: read what the other stages hold now
  sync() {
    const s = this.s, ui = this.ui; if (!s) return false; s.refresh(); const out = s.out, palette = s.exportPalette();
    if (!this.P) { this.P = new CompositionProject({ out, palette, siteDoc: ui.model.doc }); this.restore(); } else this.P.refresh({ out, palette });
    this._styles.clear(); this._roleMap.clear(); const P = this.P, mixes = this.mixes(), beds = out.beds;
    if (!mixes.some((m) => m.id === this.mixId)) this.mixId = null;      // the mix in hand is picked up by the designer, never chosen for them
    if (!beds.some((b) => b.bedId === this.bedId)) this.bedId = null;
    if (this.asgId && !P.plan.get(this.asgId)) this.asgId = null; if (this.plantId && !P.find(this.plantId)) this.plantId = null;
    return true;
  }
  save() { if (!this.storage || !this.P) return; try { this.storage.setItem(STORE_KEY(this.ui.model.id), JSON.stringify(this.P.export())); this.saveFailed = false; } catch { this.saveFailed = true; this.toast('Could not save to this browser (storage full or blocked). Export the composition file to keep your work.', 'warn'); } }
  restore() { if (!this.storage) return; let raw = null; try { raw = this.storage.getItem(STORE_KEY(this.ui.model.id)); } catch { return; } if (!raw) return;
    try { this.restored = this.P.import(JSON.parse(raw), { undoable: false }); } catch (e) { this.restored = { error: e.message }; this.note = { kind: 'warn', text: 'The composition saved in this browser could not be read and was left alone: ' + e.message }; } }

  // ---------------------------------------------------------------- entering and leaving the stage
  enter() { const ui = this.ui; if (!this.camBefore) this.camBefore = { cam: ui.scene.getCamera(), view: ui.S.view === 'section' ? 'plan' : ui.S.view }; ui.S.view = 'plan'; ui.S.viewUser = false; this.moving = false; this.refine = null; this.trim = null; this.schedOpen = false; this.resetDraft(); this.hover = null; this._hoverKey = ''; this.cand = null; this.swap = null; if (ui.mix.ready) { this.sync(); if (this.P) this.swapSweep(); } this._fit++;
    // a variant made for a local replacement comes back in hand, as the kind of the placement it was made for
    const V = this.pendingVariant; if (V && this.P && this.mix(V.mixId)) { this.pendingVariant = null; this.mixId = V.mixId; this.kind = KINDS.includes(V.kind) ? V.kind : null; this.kindUser = !!this.kind; this.app = { spacing: '', layout: null, order: false }; this.tool = 'place'; this.bedId = V.bedId || this.bedId; if (this.kind !== 'row' && !V.plain) this.scope = 'region'; setTimeout(() => this.toast(V.plain ? `${short(this.mix(V.mixId).name)} is in hand: choose Area, Pattern or Row, then click a bed or draw on it. Nothing is placed until you place it.` : `${short(this.mix(V.mixId).name)} is in hand${this.kind ? ' as ' + KIND_WORD[this.kind] : ': choose Area, Pattern or Row'}. ${this.kind === 'row' ? 'Draw its line' : 'Draw the local area'}: it replaces the other mix only there.`), 80); }
    else if (this.tool !== 'select' && this.tool !== 'place') this.tool = 'select'; }
  leave() {
    const ui = this.ui; for (const e of [this.chrome, this.work, this.sched, this.modalEl, this.toastEl]) e.hidden = true; if (this._bl) { for (const e of this._bl.values()) e.remove(); this._bl.clear(); } this.modal = null; this.closeMenu(); this.moving = false; this.refine = null; this.trim = null; this.schedOpen = false; this.hover = null; this._hoverKey = ''; if (this._drag && this._drag.on) this.dragUp({ type: 'pointercancel' }); if (this.layer) this.layer.show(false); this.clearLines(); ui.app.dataset.cmpcur = ''; ui.app.dataset.cmpbrush = '0'; ui.app.dataset.cmptool = ''; ui.app.dataset.cmplevel = '';
    for (const k of ['--cx-l', '--cx-t', '--cx-w', '--cx-h', '--cx-st', '--cx-sh']) ui.app.style.removeProperty(k); this._placeKey = null; ui.app.dataset.cmptab = '';
    // the view and the camera of the stage one came from are put back (a camera names a place and a scale, not a window size)
    if (ui.S.view === 'section') ui.S.view = 'plan'; if (this.camBefore) { ui.cam.target = null; ui.S.view = this.camBefore.view; ui.scene.setCamera(this.camBefore.cam); if (ui.scene._after) ui.scene._after(); this.camBefore = null; }
  }
  afterApply() { /* the app finished a full pass (view, theme, section): nothing more to do here */ }
  // the map frame changed size: an automatic fit is fitted again; a view the designer set by hand is left alone
  resized() { const ui = this.ui; if (ui.S.view === 'section') { if (!ui.scene._userMoved) this.fit(false); return; } ui.cam.relayout(); }
  // every frame: the name of each bed, set below its outline so that it never lies on the plants (as on the prototype)
  afterRender() {
    const ui = this.ui, sc = ui.scene, beds = this.P ? this.P.out.beds : [], host = ui.labelHost; this._bl = this._bl || new Map(); if (this.layer) this.layer.face();
    // HOW CLOSE the plan is looked at decides what is said on it: the whole site (a short summary under each bed), one bed
    // (what is open in that bed, marked where it is), single plants (every position the engine left empty, where it is)
    const lv = levelOf(sc.camera.zoom); if (lv !== this.level) { this.level = lv; ui.app.dataset.cmplevel = lv; if (this.P && !this.schedOpen) { this.syncLines(); this.renderSum(); } }
    for (const [id, e] of this._bl) if (!beds.some((b) => b.bedId === id)) { e.remove(); this._bl.delete(id); }
    const show = !this.schedOpen && ui.S.view !== 'section', sum = show && this.P && lv === 'site' ? this.bedIssues() : null;
    for (const b of beds) { let e = this._bl.get(b.bedId); if (!e) { e = document.createElement('div'); e.className = 'lab dz cmpbed'; host.append(e); this._bl.set(b.bedId, e); } const n = sum && sum.get(b.bedId) ? sum.get(b.bedId).n : 0, name = short(b.name || b.bedId) + (n ? ` · ${n} to review` : ''); if (e.textContent !== name) { e.textContent = name; e.dataset.issues = String(n); }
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
  mixNote(m) { const r = m.rationale, t = typeof r === 'string' ? r : r && typeof r === 'object' ? r.text || r.summary || r.statement || '' : ''; return t || (typeof m.description === 'string' ? m.description : '') || (m.intentText ? `Made for: “${m.intentText}”` : ''); }
  // Can this saved mix be placed AS THIS KIND, with what the placement in hand states (workbench.js · application)? Asked of
  // the engine's own reader; nothing is placed. Without a kind there is nothing to ask: the designer is asked to choose one.
  // -> { state: validated_input | provisional | concept | stale | nokind, kind, ready, blockers, provisional, derived, order, grid }
  readiness(m, kind = undefined, a = null) {
    if (!m || !this.P) return null; if (a) kind = a.pattern; else if (kind === undefined) kind = m.id === this.mixId && this.kind ? this.kind : this.kindWhen(m);
    if (!kind) return { state: 'nokind', kind: null, ready: false, stale: false, blockers: ['Choose how it is placed: Area, Pattern or Row. None is assumed.'], provisional: [], derived: [], order: null, grid: null };
    try { const rd = this.P.E.read(a || this.pseudo(m, kind)), stale = !!(m.validation && m.validation.readiness === 'stale'), arr = (rd.input || rd.draftInput || {}).arrangement || {}; return { state: stale ? 'stale' : rd.state, kind, ready: rd.ready, stale, blockers: rd.blockers || [], provisional: rd.provisional || [], derived: rd.derived || [], order: arr.memberOrder || null, grid: arr.pointPattern || null }; }
    catch (e) { return { state: 'concept', kind, ready: false, stale: false, blockers: [e.message], provisional: [], derived: [], order: null, grid: null }; }
  }
  baseAngle() { const ax = this.P.out.frame.mallAxis.dir; return (Math.atan2(ax[1], ax[0]) * 180) / Math.PI; }
  zonesOf(bedId) { return this.P.out.zones.filter((z) => z.bedId === bedId && z.geometry).sort((a, b) => b.areaM2 - a.areaM2); }
  resetDraft() { this.draft = { line: [], region: [], angle: this.draft ? this.draft.angle : 0, pickOrigin: !!(this.draft && this.draft.pickOrigin) }; this.cursor = null; }
  state(id) { return this.P.stateOf(id); }
  toast(text, kind = 'info') { this.note = { text, kind }; const t = this.toastEl; t.textContent = text; t.dataset.kind = kind; t.hidden = !this.on; clearTimeout(this._tt); this._tt = setTimeout(() => { t.hidden = true; this.note = null; }, kind === 'warn' ? 6500 : 3600); }

  // one change of the project: whole or not at all, saved, then everything is drawn again
  act(fn, ok = null) {
    try { const r = fn(); this.save(); if (ok) this.toast(typeof ok === 'function' ? ok(r) : ok); const notes = (r && r.notes) || []; for (const n of notes) if (n.kind === 'lock_refused' || n.kind === 'resettled') this.toast(n.kind === 'resettled' ? n.note : `A kept plant could not stay (${n.note}) and was released.`, 'warn'); this.ui.refresh(); return r; }
    catch (e) { if (!(e instanceof PlaceError)) throw e; this.toast(e.message, 'warn'); this.ui.refresh(); return null; }
  }

  // ---------------------------------------------------------------- actions (buttons carry data-act; selects carry data-change)
  run(act, d = {}, el = null) {
    const P = this.P, ui = this.ui; if (act !== 'layerDo') this.closeMenu();
    if (this.assistRun(act, d, el)) return;
    if (this.editRun(act, d, el)) return;
    switch (act) {
      case 'stage': this.closeModal(); ui.setStage(d.stage); if (d.mix && ui.mix.ready && ui.mix.s.mix(d.mix)) ui.mix.open(d.mix, 'palette'); else if (d.palette) ui.mix.go('palette'); return;
      case 'tab': return this.setTab(d.tab);
      case 'schedule': return this.setTab(this.schedOpen ? 'planting' : 'schedule');
      case 'overview': this.closeModal(); return ui.setStage('overview');
      case 'tool': return this.setTool(d.tool);
      case 'kind': return this.setKind(d.kind);
      case 'gridSpacing': this.app.spacing = String(d.value ?? '').trim(); return ui.refresh();
      case 'gridUse': this.app.spacing = String(d.v); if (d.layout) this.app.layout = d.layout; return ui.refresh();
      case 'gridLayout': this.app.layout = this.app.layout === d.value ? null : d.value; return ui.refresh();
      case 'orderHere': this.app.order = !this.app.order; return ui.refresh();
      case 'confirmHere': this.closeModal(); return this.confirmHere(d.id);
      case 'history': return this.historyDialog();
      case 'historyTo': { this.closeModal(); const n = Math.max(1, Number(d.n) || 1); return this.act(() => { let u = null; for (let i = 0; i < n; i++) u = P.undo() || u; if (!u) throw new PlaceError('NO_CHANGE', 'Nothing to undo.'); this.afterHistory(); return u; }, `Went back ${plural(n, 'step')} · Redo brings ${n === 1 ? 'it' : 'them'} back`); }
      case 'historyRedo': this.closeModal(); return this.run('redo');
      case 'trialView': this.trialView = d.value === 'original' ? 'original' : 'trial'; return ui.refresh();
      case 'trialCancel': this.trialView = 'trial'; return this.act(() => P.cancelTrial(d.id), 'Trial discarded · the committed design is as it was');
      case 'layerDo': return this.layerDo(d.do, d.key);
      case 'clearMixYes': return this.clearMixYes(d.mix);
      case 'trimAsg': { const a = P.plan.get(d.id); if (a) { this.asgId = a.id; this.bedId = a.bedIds[0]; ui.layerSel = null; } return this.setTool('trim'); }
      case 'trimClose': return this.trimClose();
      case 'trimClear': if (this.trim) this.trim.pts = []; this.cursor = null; return ui.refresh();
      case 'redistribute': this.refineStart(d.id); return this.refine ? this.refinePreview(null) : null;
      case 'refineLocal': this.refineStart(d.id); return this.refine ? this.run('refineDraw') : null;
      case 'variant': return this.variantDialog(d.id);
      case 'variantYes': return this.variantMake(d.id);
      case 'variantMix': return this.variantMake(null, d.mix);
      case 'variantAsk': return this.variantDialog(null, d.mix);
      case 'cmdClear': this.cmd.reply = null; return this.renderDock();
      case 'view': return this.setView(d.view);
      case 'undo': return this.act(() => { const u = P.undo(); if (!u) throw new PlaceError('NO_CHANGE', 'Nothing to undo.'); this.afterHistory(); return u; }, (u) => 'Undone: ' + u.undone);
      case 'redo': return this.act(() => { const u = P.redo(); if (!u) throw new PlaceError('NO_CHANGE', 'Nothing to redo.'); this.afterHistory(); return u; }, (u) => 'Redone: ' + u.redone);
      case 'clear': if (!P.plan.list.length) return; return this.ask('Clear the composition?', `<p class="minor">${plural(P.plan.list.length, 'assignment')} and ${plural(P.plants().length, 'placed plant')} are removed. Beds and saved mixes stay as they are. Undo restores everything.</p>`, [{ label: 'Clear composition', act: 'clearYes', primary: true }]);
      case 'clearYes': this.closeModal(); this.asgId = null; this.plantId = null; this.refine = null; ui.layerSel = null; return this.act(() => P.clear(), 'Composition cleared · Undo available');
      case 'mix': this.closeModal(); return this.pickUp(d.id);
      case 'brushDown': return this.putDown();
      case 'applyAs': { const req = this.pending; this.closeModal(); return req ? this.paint(req, d.overlap) : null; }
      case 'scope': this.scope = this.scope === d.value && d.toggle ? 'bed' : d.value; this.resetDraft(); this.cand = null; this._clip = null; this._hoverKey = ''; this.hover = null; if (this.scope === 'region' && ui.S.view !== 'plan') return this.setView('plan'); return ui.refresh();
      case 'angle': this.draft.angle = Number(d.value); return ui.refresh();
      case 'origin': this.draft.pickOrigin = !!d.value; return ui.refresh();
      case 'clearLine': this.draft.line = []; this.cursor = null; this.cand = null; return ui.refresh();
      case 'closeRegion': return this.closeRegion();
      case 'clearRegion': this.draft.region = []; this.cursor = null; this._clip = null; return ui.refresh();
      case 'fit': this.focusOn = false; this.fit(); return this.renderTools();
      case 'focus': if (d.id && this.bed(d.id)) { this.bedId = d.id; this.asgId = (P.inBed(d.id)[0] || {}).id || null; this.plantId = null; ui.layerSel = null; } if (!this.bedId) return; this.focusOn = true; this.fit(); return d.id ? ui.refresh() : this.renderTools();
      case 'zoom': { const c = ui.scene.getCamera(); ui.cam.target = null; ui.scene.flyTo({ ...c, zoom: Math.max(0.6, Math.min(60, c.zoom * Number(d.k))) }, 180); return; }
      case 'layer': if (d.layer === 'areas' || d.layer === 'diag') this.show[d.layer] = !this.show[d.layer]; return ui.refresh();      // layers over the same placement results: nothing is computed again
      case 'asg': this.swap = null; this.edit = null; this.issue = null; this.asgId = d.id; this.plantId = null; ui.layerSel = null; if (this.tool === 'place') this.tool = 'select'; { const a = P.plan.get(d.id); if (a) this.bedId = a.bedIds[0]; } return ui.refresh();
      case 'remove': { const a = P.plan.get(d.id); if (!a) return; if (this.asgLocked(a)) { this.toast(`${short(a.mixName)} has a locked layer: its placement is not cleared. Unlock it in Layers first.`, 'warn'); return; } if (this.asgId === d.id) this.asgId = null; this.plantId = null; this.refine = null; return this.act(() => P.remove(d.id), 'Assignment removed · Undo available'); }
      case 'change': { const a = P.plan.get(d.id); if (!a) return; this.bedId = a.bedIds[0]; this.scope = 'bed'; this.kind = a.pattern; this.kindUser = true; if (this.mix(a.mixId)) return this.pickUp(a.mixId); return this.setTool('place'); }
      case 'bed': this.bedId = d.id; this.asgId = (P.inBed(d.id)[0] || {}).id || null; this.plantId = null; return ui.refresh();
      case 'params': return this.paramsDialog(d.mix, d.id || null);
      case 'mixInfo': return this.paramsDialog(d.id, null, { info: true });
      case 'settleYes': return this.settleYes();
      case 'settleTrial': return this.settleTrial();
      case 'paramsUse': return this.paramsUse(d.mix);
      case 'paramsConfirm': return this.paramsConfirm(d.mix);
      case 'mixRecheck': return this.mixRecheck(d.mix);
      case 'trialAsk': { const a = P.plan.get(d.id); return a ? this.paramsDialog(a.mixId, d.id) : null; }
      case 'trialYes': return this.trialYes(d.id);
      case 'continueAsk': return this.continueDialog(d.id);
      case 'continueYes': this.closeModal(); return this.act(() => P.setOptions(d.id, { onExhausted: 'continue' }, 'continue past the plant that ran out'), 'The other plants went on · the shares moved');
      case 'recheck': return this.recheck([d.id]);
      case 'recheckAsk': return this.recheckDialog();
      case 'recheckYes': return this.recheck(String(d.ids || '').split(',').filter(Boolean));
      case 'issuesDialog': return this.issuesDialog(d.id);
      case 'issue': return this.issueShow(d.id, Number(d.i) || 0);
      case 'issueStep': { const I = this.issueNow(); if (!I) return; return this.issueShow(I.a.id, (I.i + (Number(d.step) || 1) + I.list.length) % I.list.length); }
      case 'issueBack': this.issue = null; return ui.refresh();
      case 'issueAgain': { const I = this.issueNow(); this.issue = null; if (!I) return ui.refresh(); return this.run('change', { id: I.a.id }); }
      case 'viewIssues': this.closeModal(); this.schedOpen = false; this.show.diag = true; this.focusOn = true; if (ui.S.view !== 'plan') this.setView('plan'); this.fit(); return ui.refresh();
      case 'plantBack': this.plantId = null; this.moving = false; return ui.refresh();
      case 'unselect': this.swap = null; this.edit = null; this.issue = null; this.plantId = null; this.asgId = null; this.bedId = null; ui.layerSel = null; this.moving = false; this.refine = null; this.focusOn = false; this.fit(); return ui.refresh();
      case 'lock': return this.act(() => P.setLock(d.id, d.on === '1'), d.on === '1' ? 'This plant stays where it is when the bed is placed again' : 'Released');
      case 'move': if (!this.plantId) { this.toast('Select one plant first (zoom in to a bed and click it), then Move.', 'warn'); return; } { const ed = P.editable(this.plantId); if (!ed.ok) { this.toast(ed.note || 'This plant cannot be moved.', 'warn'); return; } } this.tool = 'select'; this.moving = !this.moving; if (this.moving && ui.S.view !== 'plan') this.setView('plan'); return ui.refresh();
      case 'context': ui.setContext(!ui.S.context); return ui.refresh();
      case 'refine': return this.refineStart(d.id);
      case 'refineWhole': return this.refinePreview(null);
      case 'refineDraw': this.refine = { ...this.refine, drawing: true, pts: [], preview: null }; if (ui.S.view !== 'plan') return this.setView('plan'); return ui.refresh();
      case 'refineClose': if (this.refine && this.refine.pts.length >= 3) return this.refinePreview([[[...this.refine.pts, this.refine.pts[0]]]]); return;
      case 'refineAgain': if (this.refine && this.refine.swap && this.refine.swap.edit) return this.editAgain(); if (this.refine && this.refine.swap) { const W = this.refine.swap; this.swapDrop(W.variantId); this.refine = null; this.trialView = 'trial'; this.swap = { asgId: W.asgId, memberId: W.memberId, from: W.from, at: W.at, more: W.more, fromPlant: W.fromPlant, fromIssue: W.fromIssue }; return ui.refresh(); } return this.refinePreview(this.refine.within, (this.refine.preview.result.seed || 0) + 1);
      case 'refineApply': { const pv = this.refine && this.refine.preview; if (!pv || !pv.ok) return; if (this.refine.swap && this.refine.swap.edit) return this.editApply(); if (this.refine.swap) return this.swapApply(); this.refine = null; this.trialView = 'trial'; return this.act(() => P.commitRefine(pv), 'Trial applied · Undo available'); }
      case 'refineDiscard': if (this.refine && this.refine.swap) { const id = this.refine.swap.variantId; this.refine = null; this.swapDrop(id); } this.refine = null; this.cursor = null; this.trialView = 'trial'; this.toast('Discarded. Nothing was changed.'); return ui.refresh();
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
  afterHistory() { if (this.asgId && !this.P.plan.get(this.asgId)) this.asgId = null; if (this.plantId && !this.P.find(this.plantId)) this.plantId = null; this.refine = null; this.swap = null; this.moving = false; this.trialView = 'trial'; if (this.trim) this.trim.pts = []; this.syncLayerState(); }
  setTab(tab) { if (!['assign', 'planting', 'schedule'].includes(tab)) return; const was = this.tab; this.tab = tab; this.plantId = tab === 'planting' ? this.plantId : null; this.moving = false; this.refine = null; this.cand = null; this._hoverKey = ''; this.hover = null; if (tab !== 'assign') this.resetDraft(); if (this.ui.S.view === 'section') { this.ui.S.view = 'plan'; this.ui.applyAll(); this._fit++; return; } if ((was === 'schedule') !== (tab === 'schedule')) this._fit++; this.ui.refresh(); }
  // Plan and Axo. (The section is no view of this stage any more; its drawing stays in the code for the pages that use it.)
  setView(v) { const ui = this.ui; if (v === ui.S.view || v === 'section' || this.schedOpen) return; this.moving = false; if (v === 'section') { const cut = this.cutFor(); if (!cut) { this.toast('Select a bed first: the section is cut through it.', 'warn'); return; } ui.S.cut = cut; } this._placeKey = null; ui.setView(v, true); this.place(); if (v === 'section' || ui.S.view === 'section') ui.scene._cancelTween(); requestAnimationFrame(() => { ui.scene.resize(); if (v === 'section') { ui.scene._cancelTween(); this.fit(false); } ui.applyAll(); }); }
  // a cut along the long side of the selected bed (or of the selected assignment), a little beyond both ends
  cutFor() { const a = this.asgId ? this.P.plan.get(this.asgId) : null, b = this.bed(a ? a.bedIds[0] : this.bedId) || this.P.out.beds[0]; if (!b) return null; const m = this.ui.model, pts = toMP(b.geometry).flatMap((p) => p[0]).map((q) => m.uv(q[0], q[1])), u0 = Math.min(...pts.map((p) => p[0])), u1 = Math.max(...pts.map((p) => p[0])), v0 = Math.min(...pts.map((p) => p[1])), v1 = Math.max(...pts.map((p) => p[1]));
    const alongU = u1 - u0 >= v1 - v0, A = alongU ? m.xy(u0 - 2, (v0 + v1) / 2) : m.xy((u0 + u1) / 2, v0 - 2), B = alongU ? m.xy(u1 + 2, (v0 + v1) / 2) : m.xy((u0 + u1) / 2, v1 + 2); return [A[0], A[1], B[0], B[1]]; }
  fit(animate = true) { const ui = this.ui, P = this.P; if (!this.on || !P || this.tab === 'schedule') return; const sec = ui.S.view === 'section', beds = P.out.beds, one = (this.focusOn || sec) && this.bed() ? [this.bed()] : beds, dir = ui.S.view === 'axo' ? { az: 292, el: 38 } : { az: ui.planAz(), el: 90 }; ui.scene._cancelTween(); ui.scene._userMoved = false;      // the direction of view is the view's own: the plan is always the mall-aligned plan
    if (!one.length) { ui.cam.fit({ kind: 'site' }, { animate, ...dir }); return; } ui.cam.fit({ kind: 'points', points: one.flatMap((b) => ui.scene.extentPoints(b.geometry)) }, { animate, ...dir }); }


  // ---------------------------------------------------------------- a click on the site canvas (a drag never arrives here: it moves the map)
  //   ASSIGN    with a mix in hand the click plants (paint.js); with none it selects
  //   PLANTING  the click selects a plant, else the assignment and the bed there. It never places anything.
  pick(hit) {
    if (!this.P || !hit || hit.kind !== 'ground' || this.schedOpen || this.dragging) return true; this.closeMenu(); const P = this.P, ui = this.ui, x = hit.x, y = hit.y, b = ui.ws.bedAt(x, y);
    if (this.moving && this.plantId) { const c = P.checkMove(this.plantId, x, y); if (!c.ok) { this.toast(`It cannot stand there: ${c.note || c.reason}.`, 'warn'); return true; } this.moving = false; this.act(() => P.move(this.plantId, x, y), 'Moved, and kept there'); return true; }
    if (this.refine && this.refine.drawing) { this.refine.pts.push([r4(x), r4(y)]); ui.refresh(); return true; }
    if (this.tool === 'trim') return this.trimPick(x, y);
    if (this.tool === 'erase') return this.eraseAt(x, y);
    if (this.tab === 'assign') return this.pickAssign(x, y, b);
    // SELECT. Seen from far (the whole site) a click names the bed and the placement there, and the bed is fitted; from a bed on,
    // a click on a plant selects that plant. A hidden layer is not picked.
    if (this.refine && this.refine.preview) return true;      // a trial is on the plan: it is applied or discarded first, a click selects nothing
    this.swap = null; { const hitI = this.issueAt(x, y); if (hitI) return this.issueShow(hitI.id, hitI.i), true; } if (this.issue) this.issue = null;
    let best = null, bd = Infinity; if (this.level !== 'site') for (const q of P.plants()) { const d = Math.hypot(q.x - x, q.y - y); if (d <= q.radiusM && d < bd && !this.hiddenPlant(q)) { bd = d; best = q; } } if (best) { this.plantId = best.id; this.asgId = best.assignmentId; this.bedId = P.plan.get(best.assignmentId).bedIds[0]; ui.layerSel = null; ui.refresh(); return true; }
    if (b) { const fills = P.at(x, y), inBed = P.inBed(b.bedId), prevBed = this.bedId; this.bedId = b.bedId; this.plantId = null; ui.layerSel = null; this.asgId = fills[0] || (inBed.find((a) => a.id === this.asgId) || inBed[0] || {}).id || null; if (!this.focusOn || prevBed !== b.bedId) { this.focusOn = true; this.fit(); } if (ui.S.view === 'section') { ui.S.cut = this.cutFor(); ui.applyAll(); return true; } ui.refresh(); }
    return true;
  }

  // ---------------------------------------------------------------- refining an area fill: preview, then Apply or Discard
  refineStart(id) { const a = this.P.plan.get(id); if (!a || a.pattern !== 'area_fill') { this.toast('Placing again in one place is for an area fill: a pattern and a row are set by their lattice and their line.', 'warn'); return; } this.tool = 'select'; this.trim = null; this.refine = { id, drawing: false, pts: [], within: null, preview: null }; this.asgId = id; this.bedId = a.bedIds[0]; this.plantId = null; this.moving = false; this.ui.refresh(); }
  // the TRIAL of a refinement: computed by the engine beside the design (nothing of the project changes), shown as Original | Trial
  refinePreview(within, seed = null) { const R = this.refine; if (!R) return; this.holdLayerLocks(); this.trialView = 'trial'; try { const pv = this.P.previewRefine(R.id, within, seed === null ? {} : { seed }); this.refine = { ...R, drawing: false, within, preview: pv }; if (!pv.ok) this.toast('This cannot be applied: ' + (pv.note || (pv.reasons || []).join('; ')), 'warn'); } catch (e) { if (!(e instanceof PlaceError)) throw e; this.toast(e.message, 'warn'); this.refine = { ...R, drawing: false, pts: [], preview: null }; } this.cursor = null; this.ui.refresh(); }

  // ---------------------------------------------------------------- files, the demo design
  download(name, text, type) { const url = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a'); a.href = url; a.download = name; this.lastDownload = { name, type, bytes: text.length, text }; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 500); }
  importText(text) { let doc; try { doc = JSON.parse(text); } catch { this.toast('This file is not a Composition file (it is not JSON).', 'warn'); return null; } const r = this.act(() => this.P.import(doc), (x) => `Composition opened · ${plural(x.assignments, 'assignment')}, ${plural(x.plants, 'plant')} as saved${x.stale ? ` · ${x.stale} to re-check` : ''}`); if (r) { this.asgId = null; this.plantId = null; this.tab = 'planting'; this.syncLayerState(); this.ui.refresh(); } return r; }
  async demo() { if (this.busy) return; this.busy = true; this.toast('Placing the demo design…'); this.ui.refresh();
    try { const r = await loadDemo(this); this.save(); this.tab = 'planting'; this.bedId = 'bed.003'; this.asgId = (this.P.inBed('bed.003')[0] || {}).id || null; this.plantId = null; this.focusOn = false; this.scope = 'bed'; this.resetDraft(); this.mixId = null; this._fit++; this.toast(`Demo design placed by the engine · ${plural(r.plants, 'plant')}`); }
    catch (e) { this.toast('The demo design could not be loaded: ' + (e.message || e), 'warn'); }
    this.busy = false; this.ui.paintKey = ''; this.ui.applyAll(); }
  // The plan as a drawing (SVG, 1 unit = 1 m, mall aligned): the beds as they are, every placed plant at its position and
  // radius with the page's own symbol, centrelines, empty points. Written from the project; nothing is redrawn by hand.
  planSvg() {
    const P = this.P, m = this.ui.model, beds = P.out.beds, U = (x, y) => { const [u, v] = m.uv(x, y); return [u, -v]; }, pts = beds.flatMap((b) => toMP(b.geometry).flatMap((p) => p[0])).map((q) => U(q[0], q[1])); if (!pts.length) return null;
    const x0 = Math.min(...pts.map((p) => p[0])) - 4, x1 = Math.max(...pts.map((p) => p[0])) + 4, y0 = Math.min(...pts.map((p) => p[1])) - 4, y1 = Math.max(...pts.map((p) => p[1])) + 7, n = (v) => Math.round(v * 1000) / 1000, path = (mp) => mp.map((poly) => poly.map((r) => 'M' + r.map((q) => U(q[0], q[1]).map(n).join(',')).join('L') + 'Z').join('')).join(''), stale = new Set(P.stale().map((x) => x.id)), diag = this.show.diag;
    let g = `<rect x="${n(x0)}" y="${n(y0)}" width="${n(x1 - x0)}" height="${n(y1 - y0)}" fill="#fff"/>`;
    for (const b of beds) { const mp = toMP(b.geometry), c = mp.flatMap((p) => p[0]).map((q) => U(q[0], q[1])); g += `<path d="${path(mp)}" fill="#f4f7f0" fill-rule="evenodd" stroke="#3f5a35" stroke-width=".08"/><text x="${n((Math.min(...c.map((p) => p[0])) + Math.max(...c.map((p) => p[0]))) / 2)}" y="${n(Math.max(...c.map((p) => p[1])) + 1.5)}" font-size=".9" text-anchor="middle" fill="#5e7358" font-family="Helvetica Neue, Arial, sans-serif">${esc(short(b.name || b.bedId))}</text>`; }
    for (const a of P.plan.list) { if (a.pattern === 'row') { g += `<path d="M${a.line.coordinates.map((q) => U(q[0], q[1]).map(n).join(',')).join('L')}" fill="none" stroke="#51774b" stroke-width=".06" stroke-dasharray=".3 .2"/>`; continue; } if (a.target.kind !== 'bed') g += `<path d="${path(a.region)}" fill="none" stroke="#7d9474" stroke-width=".05" stroke-dasharray=".35 .2"/>`; }
    for (const q of P.plants()) { const st = this.styleOf(q), [x, y] = U(q.x, q.y); g += `<g data-plant="${esc(q.id)}" ${stale.has(q.assignmentId) ? 'opacity=".3"' : ''}>${symbolSvg(st.color, st.form, n(x), n(y), q.radiusM, !diag || q.fit !== 'unknown', 1 + (q.id.charCodeAt(q.id.length - 1) % 2))}</g>`; }
    if (diag) for (const a of P.plan.list) { const r = P.result(a.id); if (!r || !r.ok) continue; for (const u of r.points ? r.points.unfilled : r.row ? r.row.gaps : []) { const [x, y] = U(u.x, u.y); g += u.reason === 'edge' ? `<circle cx="${n(x)}" cy="${n(y)}" r=".1" fill="none" stroke="#8d9d87" stroke-width=".04"/>` : `<path d="M${n(x - 0.11)} ${n(y - 0.11)}l.22 .22m0 -.22l-.22 .22" fill="none" stroke="#b66a53" stroke-width=".05"/>`; } }
    const S = P.schedule(); g += `<g transform="translate(${n(x1 - 12)} ${n(y1 - 1.6)})"><path d="M0 0H10M0 -.4V.4M10 -.4V.4" fill="none" stroke="#71836c" stroke-width=".07"/><text x="5" y="-.6" text-anchor="middle" font-size=".8" fill="#71836c" font-family="Helvetica Neue, Arial, sans-serif">10 m</text></g><text x="${n(x0 + 1)}" y="${n(y1 - 1.2)}" font-size=".8" fill="#71836c" font-family="Helvetica Neue, Arial, sans-serif">UBC Main Mall · planting plan${diag ? ' with diagnostics' : ''} · ${S.plants} plants of ${S.species} species · mall aligned · 1 unit = 1 m</text>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(x0)} ${n(y0)} ${n(x1 - x0)} ${n(y1 - y0)}" width="${Math.round((x1 - x0) * 12)}" height="${Math.round((y1 - y0) * 12)}" role="img" aria-label="Planting plan">${g}</svg>`;
  }
  speciesName(plantId) { for (const m of this.mixes()) { const x = m.members.find((k) => k.plantId === plantId); if (x) { const st = this.styles(m.id).get(x.id); if (st) return { common: st.common || short(st.latin), latin: st.latin || '', color: st.color, form: st.form }; } } const p = this.ui.mix.store && this.ui.mix.store.plant ? this.ui.mix.store.plant(plantId) : null; return { common: p ? (p.commonNames && p.commonNames[0]) || p.name : plantId, latin: p ? p.name : '', color: FALLBACK.color, form: FALLBACK.form }; }

  // ---------------------------------------------------------------- dialogs
  ask(title, body, actions = [], { cancel = 'Cancel', wide = false } = {}) { this.modal = { title, body, actions, cancel, wide }; this.renderModal(); }
  closeModal() { this.modal = null; this.renderModal(); }
  renderModal() { const M = this.modal, el = this.modalEl; el.hidden = !M || !this.on; if (!M) { el.innerHTML = ''; return; }
    el.innerHTML = `<div class="modal-back"><div class="modal${M.wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(M.title)}"><div class="eyebrow">COMPOSITION</div><h2>${esc(M.title)}</h2>${M.body}<div class="actions">${M.cancel ? `<button data-act="close">${esc(M.cancel)}</button>` : ''}${M.actions.map((a) => `<button class="${a.primary ? 'primary' : ''}" data-act="${a.act}" ${Object.entries(a.data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${esc(a.label)}</button>`).join('')}</div></div></div>`; }
  continueDialog(id) { const a = this.P.plan.get(id), r = this.P.result(id); if (!a || !r || !r.stopped) return; this.ask('Continue with the other plants?', `<p class="minor">${esc(a.mixName)} stopped because ${esc(this.memberName(a.mixId, r.stopped.memberId) || 'one plant')} has no position left. Going on places more of the other plants on the ground that is still open.</p><div class="callout warn">The proportions of the mix will no longer be met: the shares move away from what the mix asks for, and the result reports by how much. The plants that stand stay where they are. Undo takes it back.</div>`, [{ label: 'Continue, accept the deviation', act: 'continueYes', data: { id }, primary: true }]); }
  issuesDialog(id) { const r = this.P.result(id), a = this.P.plan.get(id); if (!r || !r.points) return; const p = r.points, by = Object.entries(p.unfilledByReason).sort((x, y) => y[1] - x[1]), sh = r.counts.byMember;
    this.ask('Review empty pattern points', `<p class="minor">${p.filled} of ${p.candidates} candidate points were filled. The intended ${sh.map((b) => pct(b.targetCountShare)).join(' / ')} count share becomes ${sh.map((b) => (b.achievedCountShare === null ? '–' : pct(b.achievedCountShare))).join(' / ')} because some planned plants cannot be placed.</p>${by.map(([k, n]) => `<div class="key"><span>${k === 'environment' ? '<span class="cross">×</span> ' : '<i class="dot edge"></i>'}${esc(WHY[k] || k)}</span><strong>${n}</strong></div>`).join('')}${p.overlappingPairs ? `<div class="key"><span>Crowns that overlap (pairs)</span><strong>${p.overlappingPairs}</strong></div>` : ''}<div class="callout warn">Keep the empty points, choose a different compatible mix, or return to Intention &amp; Mix. No species is substituted and the changed proportions are not hidden.</div>`, [{ label: 'Open in Intention & Mix', act: 'stage', data: { stage: 'mix', mix: a.mixId } }, { label: 'Show on plan', act: 'viewIssues', primary: true }]); }
  // every saved mix, and how it stands for each of the three kinds (the engine's answer; nothing is placed)
  paletteDialog() { const ms = this.mixes(), word = { validated_input: 'ready', provisional: 'as a trial', concept: 'needs values', stale: 're-check', nokind: '—' }; this.ask('My Palette', `<p class="minor">Composition reads the mixes saved in Intention &amp; Mix. It never changes species or proportions. How a mix is set out (Area · Pattern · Row) is chosen here, for each placement.</p><table class="ptable" data-cmp-palettetable><thead><tr><th>Mix</th>${KINDS.map((k) => `<th>${KIND_WORD[k]}</th>`).join('')}</tr></thead><tbody>${ms.map((m) => `<tr data-mix="${m.id}"><td><b>${esc(short(m.name))}</b></td>${KINDS.map((k) => { const rd = this.readiness(m, k); return `<td class="${rd.state === 'validated_input' ? '' : rd.state === 'provisional' ? 'prop' : 'miss'}" data-kind="${k}" data-ready="${rd.state}">${word[rd.state] || rd.state}</td>`; }).join('')}</tr>`).join('') || '<tr><td colspan="4" class="minor">No saved mix yet.</td></tr>'}</tbody></table><p class="minor" style="margin-top:12px">Mixes are edited in Intention &amp; Mix.</p>`, [{ label: 'Open My Palette', act: 'stage', data: { stage: 'mix', palette: '1' }, primary: true }], { cancel: 'Back to Composition', wide: true }); }
  fileDialog() { const P = this.P, V = P.plan.list.length ? P.verify() : null; this.ask('Composition file', `<p class="minor">The composition is saved in this browser as you work${this.saveFailed ? ' — <b>the last save failed</b>' : ''}. A Composition file holds the assignments, every placed plant with its coordinates, trial and lock states. Opening one restores the plants as saved: nothing is placed again.</p><div class="key"><span>Assignments</span><strong>${P.plan.list.length}</strong></div><div class="key"><span>Placed plants</span><strong>${P.plants().length}</strong></div><div class="key"><span>Kept (locked) plants</span><strong>${P.locks.size}</strong></div>${V ? `<div class="key"><span>Independent check of the current results</span><strong>${V.ok ? `${V.checks.length} of ${V.checks.length} pass` : V.checks.filter((c) => !c.ok).length + ' fail'}</strong></div>` : ''}`, [...(P.plan.list.length ? [{ label: 'Clear composition…', act: 'clear' }] : []), { label: 'Load the worked example…', act: 'demoAsk' }, { label: 'Open a file…', act: 'import' }, ...(P.plants().length ? [{ label: 'Save plan drawing (SVG)', act: 'planSvg' }] : []), { label: 'Save composition file', act: 'export', primary: true }], { cancel: 'Close', wide: true }); }
  demoDialog() { const ws = this.ui.ws, n = ws.beds.length, k = this.P ? this.P.plan.list.length : 0; this.ask('Load the demo design?', `<p class="minor">A worked example, placed by the engine on this page: the three sample beds of Spatial Design, three hand-written example mixes (not AI, not a recommendation) and one mix left as a concept.</p><div class="callout warn"><strong>This replaces working data.</strong><p>${n ? `The ${plural(n, 'bed')} of the current design are replaced by the three sample beds` : 'Three sample beds become the design'} and the conditions switch to the demo scenario (assumed soil values)${k ? `; the current composition (${plural(k, 'assignment')}) is cleared` : ''}. Example mixes are added to your palette; your own mixes stay.</p></div>`, [{ label: 'Load demo design', act: 'demoYes', primary: true }]); }
  memberName(mixId, memberId) { const st = this.styles(mixId).get(memberId); return st ? st.common || short(st.latin) : null; }

  // ================================================================ drawing the page
  render() {
    const ui = this.ui, on = this.on; ui.app.dataset.cmptab = on ? this.tab : ''; ui.app.dataset.cmptool = on ? this.tool : '';
    if (!on) { if (!this.chrome.hidden) { for (const e of [this.chrome, this.work, this.sched, this.modalEl, this.toastEl]) e.hidden = true; } if (this.layer) this.layer.show(false); return; }
    if (ui.mix.ready && !this.P && !this._syncing) { this._syncing = true; try { this.sync(); } catch (e) { this.loadError = e.message || String(e); } this._syncing = false; }
    if (this.P && this.tab === 'planting') { const inBed = this.bedId ? this.P.inBed(this.bedId) : []; if (!this.asgId || !this.P.plan.get(this.asgId) || (this.bedId && !inBed.some((a) => a.id === this.asgId))) this.asgId = (inBed[0] || {}).id || null; }
    this.chrome.hidden = false; const sched = this.tab === 'schedule'; this.work.hidden = sched; this.sched.hidden = !sched; this.renderChrome();
    if (!this.P) { this.work.hidden = true; this.sched.hidden = false; this.sched.innerHTML = `<div class="schedule"><p class="minor" data-cmp-loading>${ui.mix.error || this.loadError ? 'The design could not be read: ' + esc(ui.mix.error || this.loadError) : 'Reading the design and the saved mixes…'}</p></div>`; return; }
    if (sched) { this.renderSchedule(); if (this.layer) this.layer.show(false); this.clearLines(); }
    else { this.syncScene(); this.renderLeft(); this.renderBar(); this.renderTrial(); this.renderEmpty(); this.renderTools(); this.renderFoot(); this.renderInspector(); this.renderDock(); this.cursorState(); this.place(); const k = this._fit; if (k !== this._fitDone) { this._fitDone = k; setTimeout(() => { this.place(); ui.scene.resize(); this.fit(false); }, 60); } }
    this.renderModal(); ui.app.dataset.cmpmove = this.moving ? '1' : '0';
  }
  renderChrome() {
    // one bar: the six stages of the project (the same on every page), and what belongs to the whole composition
    const P = this.P, can = P && P.undoStack.length > 0, canRe = P && P.redoStack.length > 0, stale = P ? this.waiting().length : 0;
    const acts = document.createElement('div'); acts.className = 'topacts'; acts.innerHTML = `<button class="link" data-act="undo" data-cmp-undo ${can ? `title="Undo: ${esc(P.undoStack[P.undoStack.length - 1].label)}"` : 'disabled'}>Undo</button>${canRe ? '<button class="link" data-act="redo" data-cmp-redo>Redo</button>' : ''}<button class="link" data-act="history" data-cmp-history ${can || canRe ? '' : 'disabled'} title="Every step of this composition">History</button><button class="${this.schedOpen ? 'on' : ''}" aria-pressed="${this.schedOpen}" data-act="schedule" data-cmp-tab="schedule" data-cmp-schedule ${P ? '' : 'disabled'} title="Quantities, counted from the committed placement">Schedule</button><button data-act="menu" data-cmp-menu aria-label="Composition file: open, save, clear, worked example" title="Composition file" ${P ? '' : 'disabled'}>⋯</button>`;
    this.chrome.replaceChildren(topBar(this.ui, 'composition', acts));
  }

  inspPlanting() {
    const P = this.P, b = this.bed(), inBed = b ? P.inBed(b.bedId) : [], a = (this.asgId && P.plan.get(this.asgId)) || inBed[0] || null, total = P.plants({ current: true }).length;
    const totals = `<div class="section"><div class="eyebrow">DESIGN TOTAL</div><div class="big" data-cmp-design-total>${total}</div><p class="minor">Current plants across ${plural(P.plan.list.filter((x) => this.state(x.id).state === 'placed').length, 'placed assignment')}</p><div class="tallies tcol" data-cmp-tally>${this.tallyHtml()}</div><button class="wide" data-act="tab" data-tab="schedule">Open the schedule</button><button class="wide primary" data-act="overview" data-cmp-overview title="05 Overview: the committed design through the year">Overview →</button></div>`, back = '<button class="link" data-act="unselect" data-cmp-tosite>← Whole site</button>';
    if (!b) return this.inspSite() + totals;
    if (!a) return `<div class="section" data-cmp-inspect="${b.bedId}">${back}<div class="eyebrow" style="margin-top:12px">LOOKING AT · BED</div><h2>${esc(b.name || b.bedId)}</h2><p class="minor">${f1(b.areaM2)} m² · Not planted yet</p><p class="minor">Pick a mix in My Palette, choose Area, Pattern or Row, then click this bed. Or drag a mix onto it.</p></div>${totals}`;
    const st = this.state(a.id), r = P.result(a.id), where = `${esc(P.targetLabel(a))} · ${a.pattern === 'row' ? f1(a.line.lengthM) + ' m line' : f1(a.areaM2) + ' m²'}`, others = inBed.filter((x) => x.id !== a.id), also = others.length ? `<div class="section"><div class="eyebrow">ALSO IN THIS BED</div>${others.map((x) => `<button class="wide left" data-act="asg" data-id="${x.id}">${esc(x.mixName)} <span class="minor">· ${esc(ARRANGEMENT_NAME[x.pattern])}</span></button>`).join('')}</div>` : '';
    const head = `${back}<div class="eyebrow" style="margin-top:12px">LOOKING AT · ${esc(short(b.name || b.bedId)).toUpperCase()}</div><h2 data-cmp-asgname title="${esc(a.mixName)}">${esc(short(a.mixName))}</h2><div class="selected-tag">${esc(ARRANGEMENT_NAME[a.pattern])}${st.state === 'trial' ? ' · <span class="tag warn">TRIAL</span>' : ''}</div><p class="minor">${where}</p>${this.localNote(a)}`;
    if (st.state === 'stale' && (!r || !r.ok)) return `<div class="section" data-cmp-state="stale">${head}<div class="callout warn" data-cmp-stalecard><strong>Out of date</strong><p>${esc(this.staleWhy(st.reasons))}</p></div><button class="wide primary" data-act="recheck" data-id="${a.id}" data-cmp-recheck>Re-check and place again</button><button class="link danger" style="margin-top:10px" data-act="remove" data-id="${a.id}">Clear assignment</button></div>${also}`;
    if (OPEN_STATES.includes(st.state)) { const mx = this.mix(a.mixId), rd = mx ? this.readiness(mx, a.pattern, a) : null, rdy = st.state === 'blocked' && rd && rd.ready, R = mx && !rdy ? this.params(a.mixId, a.pattern, a) : null, staleMix = rd && rd.state === 'stale', here = st.state === 'provisional' && rd && rd.derived.length ? `<div class="callout" data-cmp-derived><strong>Derived for this placement, not stated</strong>${this.derivedLines(rd)}<button class="btn-sm" data-act="confirmHere" data-id="${a.id}" data-cmp-confirmhere>State these values for this placement</button></div>` : '';
      return `<div class="section" data-cmp-state="${st.state}">${head}<div class="callout warn"><strong>${rdy ? 'Ready to place' : staleMix ? 'Its mix was checked against an earlier design' : st.state === 'blocked' ? 'Parameters needed' : st.state === 'provisional' ? 'Values proposed, not confirmed' : 'Not placed yet'}</strong>${R && !staleMix ? this.paramLines(R) : ''}<p>No plant position and no quantity exists for this assignment${st.state === 'provisional' ? ': it can be placed as a trial, or after you confirm the values' : ''}.</p></div>${rdy ? `<button class="wide primary" data-act="recheck" data-id="${a.id}" data-cmp-placenow>Place now</button>` : staleMix ? `<button class="wide primary" data-act="recheck" data-id="${a.id}" data-cmp-recheck>Re-check and place</button>` : `<button class="wide primary" data-act="params" data-mix="${a.mixId}" data-id="${a.id}" data-cmp-review>${st.state === 'provisional' ? 'Review · confirm or place as a trial…' : 'Review parameters…'}</button>`}${here}<button class="link danger" style="margin-top:10px" data-act="remove" data-id="${a.id}">Clear assignment</button></div>${also}`; }
    const ps = r.plants, unknown = ps.filter((q) => q.fit === 'unknown').length, sup = ps.length - unknown, by = r.counts.byMember; let call = '', details = [], more = '', inDetails = '';
    if (st.state === 'stale') call += `<div class="callout warn" data-cmp-stalecard><strong>Out of date</strong><p>${esc(this.staleWhy(st.reasons))} These ${ps.length} plants are the last result, shown faint; they are in no total.</p></div><button class="wide primary" data-act="recheck" data-id="${a.id}" data-cmp-recheck>Re-check and place again</button>`;
    if (st.state === 'trial') call += `<div class="callout warn" data-cmp-trialcard><strong>Trial placement</strong><p>Placed with values that were proposed and not confirmed. Listed apart in the schedule and counted in no total. The committed design is unchanged. ${esc((P.trialImpact(a.id) || {}).note || '')}</p><button class="btn-sm" data-act="params" data-mix="${a.mixId}" data-id="${a.id}" data-cmp-review>Review the values · confirm…</button></div>`;
    if (st.state === 'empty') call += `<div class="callout warn"><strong>No plant could be placed</strong><p>${esc(r.stopped ? r.stopped.reason : 'No position passes for any plant of this mix here.')} This is the answer for this ground, not a failure of the placement.</p></div>`;
    if (a.pattern === 'points') { const p = r.points, R = p.unfilledByReason, parts = Object.entries(R).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${n} ${k === 'environment' ? 'environment conflict' + (n === 1 ? '' : 's') : k === 'edge' ? 'edge restriction' + (n === 1 ? '' : 's') : (WHY[k] || k).toLowerCase()}`);
      if (p.unfilled.length) { call += `<div class="callout warn" data-cmp-empty="${p.unfilled.length}"><strong>${plural(p.unfilled.length, 'point')} remain${p.unfilled.length === 1 ? 's' : ''} empty</strong><p>${parts.join(' · ')}. The mix is not silently substituted.</p></div>`; more += this.issueRows(a) + `<button class="link" data-act="issuesDialog" data-id="${a.id}">What this does to the shares…</button>`; } else call += `<div class="callout"><strong>Every point is filled</strong><p>${p.filled} of ${p.candidates} candidate points.</p></div>`;
      details.push(`${p.filled} / ${p.candidates} candidate points filled. Target count share ${by.map((x) => pct(x.targetCountShare)).join(' / ')}; actual ${by.map((x) => (x.achievedCountShare === null ? '–' : pct(x.achievedCountShare))).join(' / ')}.`, p.overlappingPairs ? `${plural(p.overlappingPairs, 'pair')} of crowns overlap: the points are closer than the plants are wide.` : 'No crowns overlap.', `Grid ${r.geometry.grid ? f2(r.geometry.grid.spacingM) + ' m ' + r.geometry.grid.layout : 'supplied points'}; a point where its plant cannot stand stays empty.`); }
    else if (a.pattern === 'row') { const w = r.row, pit = [...new Set(w.pitchesM)], e = r.edge;
      call += `<div class="callout" data-cmp-row><strong>${f1(w.lengthM)} m centreline</strong><p>${pit.length === 1 ? f2(pit[0]) + ' m spacing' : pit.length ? `${f2(Math.min(...pit))}–${f2(Math.max(...pit))} m spacing` : 'one plant'} · ${f2(w.remainderM)} m remaining.${e.overhanging ? ` ${plural(e.overhanging, 'crown')} reach${e.overhanging === 1 ? 'es' : ''} over the bed edge by up to ${f2(e.maxOverhangM)} m${e.overPath ? `, ${e.overPath} of them over paving (up to ${f2(e.maxOverPathM)} m)` : ''}.` : ' No crown reaches over the bed edge.'}</p></div>`;
      if (w.gaps.length) { call += `<div class="callout warn"><strong>${plural(w.gaps.length, 'position')} left empty</strong><p>The order of the row goes on after a gap.</p></div>`; more += this.issueRows(a); }
      details.push('First plant at the start of the line; the spacing is the mix’s. Centres stay inside the bed; a crown may reach over its edge, never onto a trunk or a kept element.'); }
    else { const cover = by.every((x) => typeof x.targetCoverShare === 'number'), tg = by.map((x) => pct(cover ? x.targetCoverShare : x.targetCountShare)), got = by.map((x) => { const v = cover ? x.achievedCoverShare : x.achievedCountShare; return v === null ? '–' : pct(v); }), dev = Math.max(0, ...by.map((x) => Math.abs((cover ? x.coverDeviation : x.deviation) || 0)));
      if (ps.length) call += `<div class="callout ${dev > 0.05 ? 'warn' : ''}" data-cmp-share><strong>${dev > 0.05 ? 'Shares moved from the target' : cover ? 'Ground-share target retained' : 'Count-share target retained'}</strong><p>${tg.join(' / ')} target · ${got.join(' / ')} achieved (${cover ? 'nominal crown area' : 'plant count'}).</p></div>`;
      { const H = st.state !== 'stale' ? this.heldBack(r) : null; if (H) { const L = this.fillLines(a, H), early = r.stopped && r.stopped.policy === 'stop', can = early && r.area.unresolved.openCentresByMember.some((o) => o.m2 > 0.02 && o.memberId !== r.stopped.memberId);
        call += `<div class="callout warn" data-cmp-held="${esc(H.flags.join(' '))}"><strong>${esc(H.summary.charAt(0).toUpperCase() + H.summary.slice(1))}</strong><p>${esc(L[0] || '')}</p><div class="inline">${can ? `<button class="btn-sm" data-act="continueAsk" data-id="${a.id}" data-cmp-continue title="Place more of the other plants; the shares move and the result says by how much">Continue with the others…</button>` : ''}${early ? `<button class="btn-sm" data-act="swapFill" data-id="${a.id}" data-member="${esc(r.stopped.memberId || '')}" data-cmp-fixvariant title="Plants that can take its role on this ground; tried beside the design first">Replace it here…</button>` : `<button class="btn-sm" data-act="refineLocal" data-id="${a.id}">Local area…</button>`}<button class="btn-sm" data-act="fillAccept" data-id="${a.id}" data-cmp-fillaccept title="The fill stays as it ended. Recorded as your decision; it is no longer listed as to review.">Accept as it is</button></div></div>`; }
        else if (st.state !== 'stale' && this.heldBack(r, true)) call += `<div class="callout" data-cmp-fillaccepted><strong>Accepted as it ended</strong><p>${esc(this.heldBack(r, true).summary)}. Your decision, recorded with this placement.</p><button class="btn-sm" data-act="fillReopen" data-id="${a.id}">Reopen</button></div>`; }
      if (r.stopped) { const nm = r.stopped.memberId ? this.memberName(a.mixId, r.stopped.memberId) : null, open = r.area.unresolved; const F = P.fillReport(a.id); details.push(...(F ? this.fillLines(a, F) : [r.stopped.policy === 'stop' && nm ? `Stopped when the next required plant (${nm}) could not fit: placing more of the others would change the mix.` : 'Every plant of the mix has run out of positions.']), `${f1(open.openCentresM2)} m² remaining candidate-centre area, not uncovered ground.${open.noPlantFitsM2 > 0.05 ? ` On ${f1(open.noPlantFitsM2)} m² no plant of this mix is known to fit.` : ''}`);
        if (r.stopped.policy === 'stop' && st.state !== 'stale' && open.openCentresByMember.some((o) => o.m2 > 0.02 && o.memberId !== r.stopped.memberId)) inDetails = `<button class="btn-sm" data-act="continueAsk" data-id="${a.id}" data-cmp-continue>Continue with the other plants…</button>`; }
      if (r.edge.overInternal) details.push(`${plural(r.edge.overInternal, 'crown')} reach${r.edge.overInternal === 1 ? 'es' : ''} over the line of this ${a.target.kind === 'region' ? 'region' : 'zone'} (centres stay inside it; the bed edge is kept by the whole plant).`);
      if (r.refined) details.push(`Refined: ${r.refined.added} placed again${r.refined.whole ? '' : ` on ${f1(r.refined.withinM2)} m²`}, ${r.refined.kept} kept.`); if (r.edited && r.edited.erased) details.push(`${plural(r.edited.erased, 'plant')} taken out by hand; the openings are recorded as your decision.`); if (r.edited && r.edited.moves) details.push(`${plural(r.edited.moves, 'move')} by hand.`); }
    // R3.3 · what Trim left: ground of the bed kept free of this mix. A planting exclusion, never a change of the bed.
    const EX = typeof P.exclusions === 'function' ? P.exclusions(a.id) : []; if (EX.length) call += `<p class="small" data-cmp-trimmed="${EX.length}">Trimmed · ${f1(EX.reduce((s, d) => s + (d.areaM2 || 0), 0))} m² of the bed kept free of this mix (${plural(EX.length, 'region')}). The bed outline is unchanged; another mix can be placed there.</p>`;
    const locked = ps.filter((q) => q.locked).length; if (locked) details.push(`${plural(locked, 'plant')} kept where ${locked === 1 ? 'it is' : 'they are'}.`);
    const refine = this.refine && this.refine.id === a.id ? this.refinePanel(a) : '';
    if (refine) return `<div class="section" data-cmp-state="${st.state}">${head}<p class="small">${ps.length} placed plants${locked ? ` · ${locked} kept` : ''}</p></div>${refine}`;
    return `<div class="section" data-cmp-state="${st.state}">${head}<div class="row-stats"><div><b data-cmp-placed>${ps.length}</b><span class="small">Placed plants</span></div><div><b data-cmp-unknown>${unknown}</b><span class="small">Fit unknown</span></div></div><div class="bar"><span style="width:${(sup / Math.max(1, ps.length)) * 100}%;background:#87a87a"></span><span style="width:${(unknown / Math.max(1, ps.length)) * 100}%;background:#d9e1d2"></span></div><p class="small">${sup} supported by recorded conditions · ${unknown} unverified</p>${call}${more}</div>
<div class="section"><div class="eyebrow">PLANTS IN THIS MIX</div>${by.map((x) => { const stl = this.styles(a.mixId).get(x.memberId) || FALLBACK; return `<div class="count-row" data-cmp-count="${esc(x.plantId)}"><span><i class="dot" style="background:${stl.color}"></i>${esc(stl.common || short(stl.latin || x.name))}</span><span class="cr-end"><b>${x.count}</b>${st.state === 'placed' ? `<button class="btn-xs" data-act="swapMember" data-id="${a.id}" data-member="${esc(x.memberId)}" data-cmp-swapmember aria-label="Replace ${esc(stl.common || short(stl.latin || x.name))} in this placement" title="Replace it in this placement">Replace…</button>` : ''}</span></div>`; }).join('')}${this.densityLine(a, r)}</div>
<details ${this._detOpen ? 'open' : ''} data-cmp-details><summary>Placement details</summary><div class="minor">${details.map((t) => `<p>${esc(t)}</p>`).join('')}<p>Seed ${r.seed}. Positions are real coordinates in metres inside the bed; they are not snapped to the 1 m cells.</p>${inDetails}</div></details>
${refine || `<div class="section" data-cmp-asgactions><div class="eyebrow">CHANGE THIS PLACEMENT</div><div class="btnset">${st.state === 'placed' && ps.length ? `<button class="primary" data-act="editAsg" data-id="${a.id}" data-cmp-editasg title="Spread, spacing, density and shares of this placement. Shown as a trial first; My Palette keeps the mix as it is.">Edit values…</button>` : ''}${a.pattern === 'area_fill' && st.state !== 'stale' && ps.length ? `<button data-act="redistribute" data-id="${a.id}" data-cmp-redistribute title="Place this fill again with another seed. Kept and locked plants stay. Shown as a trial first: nothing changes until you apply it.">Redistribute</button><button data-act="refineLocal" data-id="${a.id}" data-cmp-refine title="Draw a local area: only the plants inside it are placed again. Shown as a trial first.">Local area…</button>` : ''}${a.pattern !== 'row' ? `<button data-act="trimAsg" data-id="${a.id}" data-cmp-trim title="Draw a region and cut it out of this placement">Trim…</button>` : ''}<button data-act="change" data-id="${a.id}" title="Takes this mix in hand, as ${esc(KIND_WORD[a.pattern])}">Place more…</button></div><button class="link danger" style="margin-top:10px" data-act="remove" data-id="${a.id}">Clear assignment</button></div>`}${also}`;
  }
  // a placement changed in Composition stands on a LOCAL VERSION of its mix; the mix in My Palette is another thing
  localNote(a) { const m = this.s.mix(a.mixId), o = m && m.copiedFrom ? this.s.mix(m.copiedFrom) : null, dn = (a.options && a.options.packingRatio) || 1, local = this.isLocal(a.mixId); if (!local && dn === 1) return ''; return `<p class="localnote" data-cmp-localnote>${local ? `Local version, changed here${o ? `; My Palette keeps <b>${esc(short(o.name))}</b> as it is` : ''}.` : ''}${dn !== 1 ? ` Density ${Math.round(dn * 100)} % for this placement.` : ''}</p>`; }
  refinePanel(a) {
    const R = this.refine, pv = R.preview, locks = this.P.result(a.id).plants.filter((q) => q.locked).length;
    if (!pv && !R.drawing) return `<div class="section refine" data-cmp-refinepanel="choose"><div class="eyebrow">REFINE PLACEMENT</div><p class="minor">Place this fill again, wholly or in one region. Plants you keep (${locks} now) stay where they are, and so does everything outside the region. You see the result before anything changes.</p><button class="wide" data-act="refineDraw">Draw a region…</button><button class="wide" data-act="refineWhole">Place the whole fill again</button><button class="link" data-act="refineDiscard">Cancel</button></div>`;
    if (R.drawing) return `<div class="section refine" data-cmp-refinepanel="draw"><div class="eyebrow">REFINE PLACEMENT</div><div class="callout">${R.pts.length ? `${plural(R.pts.length, 'corner')} · add more, then close the region.` : 'Click the corners of the region on the plan.'}</div><button class="wide primary" data-act="refineClose" ${R.pts.length >= 3 ? '' : 'disabled'}>Close region and preview</button><button class="link" data-act="refineDiscard">Cancel</button></div>`;
    if (R.swap && R.swap.edit) return `<div class="section refine" data-cmp-refinepanel="edit" data-ok="${pv.ok ? 1 : 0}"><div class="eyebrow">TRIAL · NOT APPLIED</div><h3>${esc(R.swap.newName.charAt(0).toUpperCase() + R.swap.newName.slice(1))}</h3>${pv.ok ? this.swapDelta(pv, true) + (a.pattern !== 'area_fill' && this.P.keptGaps(a.id).length ? `<p class="small warn" data-cmp-keptlost>${plural(this.P.keptGaps(a.id).length, 'gap')} kept by decision ${this.P.keptGaps(a.id).length === 1 ? 'belongs' : 'belong'} to the positions as they are now. With new positions ${this.P.keptGaps(a.id).length === 1 ? 'it is' : 'they are'} not carried over; an empty position is shown again for you to decide.</p>` : '') : `<div class="callout warn"><strong>This cannot be applied</strong><p>${esc(pv.note || (pv.reasons || []).join('; '))}</p></div>`}<div class="inline"><button class="primary" data-act="refineApply" data-cmp-editapply ${pv.ok ? '' : 'disabled'}>Apply</button><button data-act="refineAgain" data-cmp-editagain>Change values</button><button data-act="refineDiscard">Discard</button></div></div>`;
    if (R.swap) return `<div class="section refine" data-cmp-refinepanel="replace" data-ok="${pv.ok ? 1 : 0}"><div class="eyebrow">TRIAL · NOT APPLIED</div><h3>${esc(R.swap.oldName)} → ${esc(R.swap.newName)}</h3>${pv.ok ? this.swapDelta(pv) : `<div class="callout warn"><strong>This cannot be applied</strong><p>${esc(pv.note || (pv.reasons || []).join('; '))}</p></div>`}<div class="inline"><button class="primary" data-act="refineApply" data-cmp-swapapply ${pv.ok ? '' : 'disabled'}>Apply</button><button data-act="refineAgain">Another plant</button><button data-act="refineDiscard">Discard</button></div></div>`;
    return `<div class="section refine" data-cmp-refinepanel="preview" data-ok="${pv.ok ? 1 : 0}"><div class="eyebrow">PREVIEW · NOT APPLIED</div>${pv.ok ? `<div class="refkey"><div data-cmp-ref="added"><i class="rk add"></i><b>${pv.added.length}</b><span class="small">Placed anew</span></div><div data-cmp-ref="removed"><i class="rk gone"></i><b>${pv.removed.length}</b><span class="small">Taken out</span></div><div data-cmp-ref="kept"><i class="rk kept"></i><b>${pv.kept}</b><span class="small">Stay</span></div></div><p class="small">On the plan: a green ring is placed anew, a red dashed cross is taken out, faint plants stay exactly where they are${locks ? ` (${locks} kept by you)` : ''}. The independent check of the whole design passes.</p>` : `<div class="callout warn"><strong>This cannot be applied</strong><p>${esc(pv.note || (pv.reasons || []).join('; '))}</p></div>`}<div class="inline"><button class="primary" data-act="refineApply" ${pv.ok ? '' : 'disabled'}>Apply</button><button data-act="refineAgain">Try another</button><button data-act="refineDiscard">Discard</button></div></div>`;
  }
  inspPlant() {
    const P = this.P, f = P.find(this.plantId); if (!f) return this.inspPlanting(); const { a, q, r } = f, st = this.styleOf(q), ed = P.editable(q.id), n = r.plants.indexOf(q) + 1, why = q.fitUnknownBecause ? Object.keys(q.fitUnknownBecause) : [];
    return `<div class="section" data-cmp-plant="${esc(q.id)}"><button class="link" data-act="plantBack">← Back to bed</button><div class="eyebrow" style="margin-top:15px">LOOKING AT · PLANT</div><svg viewBox="0 0 110 88" class="plantfig">${symbolSvg(st.color, st.form, 55, 44, 30)}</svg><h2>${esc(st.common || short(st.latin || q.name))}</h2><div class="latin">${esc(st.latin || q.name)}</div>
<div class="metric"><span>Operational radius</span><strong>${q.radiusM} m</strong></div><div class="metric"><span>Height</span><strong>${typeof q.heightM === 'number' ? q.heightM + ' m' : 'Not on record'}</strong></div><div class="metric"><span>Recorded fit</span><strong data-cmp-fit="${q.fit}">${q.fit === 'supported' ? 'Supported' : 'Unknown'}</strong></div>${why.length ? `<p class="small">Unknown because no record for: ${esc(why.join(', '))}.</p>` : ''}
<p class="minor">${esc(P.targetLabel(a))} · ${esc(a.mixName)} · instance ${n}${q.moved ? ' · moved by hand' : ''}</p>${q.overhangM > 0 ? `<p class="small">Its crown reaches ${f2(q.overhangM)} m over the bed edge${q.overPathM ? `, ${f2(q.overPathM)} m of it over paving` : ''}.</p>` : ''}
${ed.ok ? `<button class="wide ${q.locked ? 'on' : ''}" data-act="lock" data-id="${esc(q.id)}" data-on="${q.locked ? 0 : 1}" data-cmp-lock>${q.locked ? 'Unlock location' : 'Keep this location'}</button><button class="wide ${this.moving ? 'on' : ''}" data-act="move" data-cmp-move>${this.moving ? 'Cancel move' : 'Move plant'}</button><p class="small foot">${this.moving ? 'Click a free position on the plan. A position that fails the edge, spacing or condition tests is refused; nothing is nudged.' : 'A kept plant stays where it is when this fill is refined or placed again. A move is tested like any position of the placement.'}</p>` : `<p class="small foot" data-cmp-noedit>${esc(ed.note || 'This plant cannot be edited.')}</p>`}<p class="small" data-cmp-plantlayer>Layer: ${esc(short(a.mixName))} · ${esc(this.roleOf(q.mixId, q.memberId).label)}</p><button class="wide" data-act="swap" data-id="${esc(q.id)}" data-cmp-swapopen title="Plants that can take its role on this ground, from the records. Tried beside the design first; only this placement changes.">Replace this plant here…</button></div>`;
  }

  // ---------------------------------------------------------------- the schedule
  renderSchedule() {
    const P = this.P, S = P.schedule(), sp = S.bySpecies.map((x) => ({ ...x, n: this.speciesName(x.plantId) })), el = this.sched, top = el.firstChild ? el.firstChild.scrollTop : 0;
    const result = (r) => (r.state === 'stale' ? 'Out of date · not counted' : r.state === 'blocked' ? 'Parameters needed' : r.state === 'provisional' ? 'Numbers not confirmed' : r.state === 'unsolved' ? 'Not placed' : r.trial ? 'Trial · not counted' : r.state === 'empty' ? 'No plant could be placed' : r.emptyPoints ? `${r.emptyPoints} empty points${r.keptGaps ? ` · ${r.keptGaps} kept by decision` : ''}` : r.gaps ? `${r.gaps} positions empty${r.keptGaps ? ` · ${r.keptGaps} kept by decision` : ''}` : r.pattern === 'row' ? `${f2(r.remainderM)} m of the line left` : r.fill && r.fill.summary ? `Placed · ${r.fill.summary}` : 'Placed');
    el.innerHTML = `<div class="schedule"><div class="schead"><div><div class="eyebrow">PLANTING SCHEDULE</div><h1>Planting quantities</h1><p class="minor">Counts derived from the actual placement results, not from conceptual swatches.</p></div><div class="actions"><button data-act="tab" data-tab="planting" data-cmp-toplan>← Back to the plan</button><button class="primary" data-act="csv" data-cmp-csv ${S.plants || S.trials.length ? '' : 'disabled'}>Export CSV</button></div></div>
<div class="stats"><div class="stat"><div class="eyebrow">PLANTS</div><b data-cmp-s-plants>${S.plants}</b><span class="small">Actual placed instances</span></div><div class="stat"><div class="eyebrow">SPECIES</div><b data-cmp-s-species>${S.species}</b><span class="small">Distinct plant species</span></div><div class="stat"><div class="eyebrow">AREA ASSIGNED</div><b data-cmp-s-area>${f1(S.areaM2)} m²</b><span class="small">Area / pattern only</span></div><div class="stat"><div class="eyebrow">ROW LENGTH</div><b data-cmp-s-row>${f1(S.rowLengthM)} m</b><span class="small">Linear assignment</span></div></div>
<p class="tallies" data-cmp-s-tally>${this.tallyHtml()}<i>·</i><span class="small">Only current plants are in the totals below.</span></p>
<h3>Plants by species</h3><table data-cmp-species><thead><tr><th>Plant</th><th>Mix</th><th class="num">Radius</th><th class="num">Quantity</th><th class="num">Fit unknown</th></tr></thead><tbody>${sp.map((x) => `<tr data-plant="${esc(x.plantId)}"><td><div class="plant-name"><svg viewBox="0 0 40 40">${symbolSvg(x.n.color, x.n.form, 20, 20, 14)}</svg><div><strong>${esc(x.n.common)}</strong><div class="latin">${esc(x.n.latin)}</div></div></div></td><td>${esc(x.mixes.join(' · '))}</td><td class="num">${x.radiiM.join(' / ')} m</td><td class="num"><strong>${x.quantity}</strong></td><td class="num">${x.unknown}</td></tr>`).join('') || '<tr><td colspan="5" class="minor">No placed plants. Apply a mix in Assign.</td></tr>'}</tbody><tfoot><tr><td colspan="3"><strong>Total</strong></td><td class="num"><strong>${S.plants}</strong></td><td class="num">${S.unknown}</td></tr></tfoot></table>
<h3>Assignments</h3><table data-cmp-assignments><thead><tr><th>Bed</th><th>Mix</th><th>Arrangement</th><th class="num">Area / length</th><th class="num">Placed</th><th>Result</th></tr></thead><tbody>${S.assignments.map((r) => `<tr data-asg="${r.assignmentId}" data-state="${r.trial ? 'trial' : r.state}"><td>${esc(r.target)}</td><td>${esc(r.mix)}</td><td>${esc(r.arrangement)}</td><td class="num">${r.pattern === 'row' ? f1(r.lengthM) + ' m' : f1(r.areaM2) + ' m²'}</td><td class="num">${r.placed === null ? '—' : r.placed}</td><td>${esc(result(r))}</td></tr>`).join('') || '<tr><td colspan="6" class="minor">No assignments.</td></tr>'}</tbody></table>
${S.trials.length ? `<h3>Trial placements · not in the totals</h3><table data-cmp-trials><thead><tr><th>Bed</th><th>Mix</th><th>Plants of the trial</th><th class="num">Placed</th></tr></thead><tbody>${S.trials.map((t) => `<tr><td>${esc(t.target)}</td><td>${esc(t.mix)}</td><td>${esc(t.byPlant.map((b) => `${this.speciesName(b.plantId).common} ${b.count}`).join(' · '))}</td><td class="num">${t.placed}</td></tr>`).join('')}</tbody></table>` : ''}
${S.blocked.length || S.stale.length ? `<div class="callout warn" data-cmp-s-open><strong>${[S.blocked.length ? plural(S.blocked.length, 'assignment') + ' without a placement' : '', S.stale.length ? plural(S.stale.length, 'assignment') + ' out of date' : ''].filter(Boolean).join(' · ')}</strong><p>They are listed above and are in no total. Complete or re-check them on the plan.</p></div>` : ''}
${S.unknown ? `<div class="callout"><strong>${plural(S.unknown, 'plant')} ${S.unknown === 1 ? 'has' : 'have'} unverified environmental fit.</strong><p>These counts are a placement snapshot, not confirmation of establishment or long-term performance.${this.ui.ws.activeScenarioId !== 'observed' ? ' Soil values of the demo scenario are assumed.' : ''}</p></div>` : ''}
<p class="small">Assigned area is the ground the fills hold (no ground twice); a row has a length, not an area. A plant used by several mixes is one line.</p></div><div class="bottom-note">Design scope · Main Mall · ${plural(P.out.beds.length, 'bed')}. Existing trees are excluded from quantities.</div>`;
    el.firstChild.scrollTop = top;
  }

  // ================================================================ the site scene: fills, lines, plants
  _hatch(g) { if (!this._hp) { const p = document.createElement('canvas'); p.width = p.height = 8; const pg = p.getContext('2d'); pg.strokeStyle = 'rgba(120,138,112,.75)'; pg.lineWidth = 1; pg.beginPath(); pg.moveTo(-2, 10); pg.lineTo(10, -2); pg.moveTo(-6, 6); pg.lineTo(6, -6); pg.moveTo(2, 14); pg.lineTo(14, 2); pg.stroke(); this._hp = p; } return g.createPattern(this._hp, 'repeat'); }
  clearLines() { const sc = this.ui.scene; for (const k of sc.designLineKeys()) if (k.startsWith('cmp')) sc.designLines(k, null); this._lineKey = null; }
  // what the Section draws of the planting (src/site/sectionview.js): the same plants, on the real ground profile
  sectionOptions() {
    const P = this.P; if (!P) return {}; const plants = P.plants(), ui = this.ui, tall = Math.max(0, ...plants.map((q) => (typeof q.heightM === 'number' ? q.heightM : this.styleOf(q).h || 0)));
    const cut = ui.S.cut, runs = []; if (cut) { const L = Math.hypot(cut[2] - cut[0], cut[3] - cut[1]); let cur = null; for (let s = 0; s <= L; s += 0.25) { const x = cut[0] + ((cut[2] - cut[0]) * s) / L, y = cut[1] + ((cut[3] - cut[1]) * s) / L, b = ui.ws.bedAt(x, y); if (b && cur && cur.id === b.bedId) cur.s1 = s; else { cur = b ? { id: b.bedId, s0: s, s1: s, label: b.name || b.bedId } : null; if (cur) runs.push(cur); } } }
    return { plants, depthM: 6, zCapM: Math.max(3, tall + 1.6), bedRuns: runs, plantGlyph: (q, cx, baseY, wPx, kv, cutThrough) => { const st = this.styleOf(q), known = typeof q.heightM === 'number', h = (known ? q.heightM : st.h || 0.5) * kv, seed = Math.round(q.x * 31 + q.y * 17) % 97;
      const body = glyph({ f: st.form, c: st.color }, cx, baseY, Math.max(4, wPx), Math.max(3, h), seed), foot = `<line x1="${cx - wPx / 2}" x2="${cx + wPx / 2}" y1="${baseY + 1.5}" y2="${baseY + 1.5}" stroke="${st.color}" stroke-width="2.4" stroke-linecap="round"/>`;
      return known ? body + foot : `<g opacity=".38" stroke-dasharray="2.5 2" data-height="unknown">${body}</g>${foot}${cutThrough ? `<text x="${cx}" y="${baseY - h - 3}" font-size="8" text-anchor="middle" fill="#8b9c84">?</text>` : ''}`; } };
  }

  // ---------------------------------------------------------------- for the acceptance run and the console
  api() { const self = this; return { ready: () => self.ready, project: () => self.P, state: () => ({ tab: self.tab, busy: self.busy, view: self.ui.S.view, mixId: self.mixId, bedId: self.bedId, asgId: self.asgId, plantId: self.plantId, scope: self.scope, draft: self.draft, moving: self.moving, dragging: self.dragging, painted: self.painted, mode: self.tab === 'assign' ? (self.mixId ? 'paint' : 'select') : self.tab === 'planting' ? 'inspect' : 'schedule', tool: self.tool, kind: self.kind, kindUser: self.kindUser, level: self.level, zoom: self.ui.scene.camera.zoom, trialView: self.trialView, layerSel: self.ui.layerSel || null, isolate: self.isolate, application: self.app, trim: self.trim ? self.trim.pts.length : null, undo: self.P ? self.P.undoStack.map((u) => u.label) : [], redo: self.P ? self.P.redoStack.length : 0, locks: self.P ? self.P.locks.size : 0, shown: self._plantsShown ? self._plantsShown.length : 0, cmdNotes: self.ui.project ? self.ui.project.d.log.filter((n) => n.stage === 'composition').length : 0, hover: self.hover ? { key: self.hover.key, soft: !!self.hover.soft, areaM2: self.hover.areaM2, bedIds: self.hover.bedIds } : null, candidate: self.cand ? { ok: self.cand.ok, plants: self.cand.plants ? self.cand.plants.length : null, lengthM: self.cand.lengthM ?? null, note: self.cand.note || null } : null, clip: self._clip ? { bedId: self._clip.bedId, areaM2: self._clip.areaM2, drawnM2: self._clip.drawnM2, clipped: !!self._clip.clipped } : null, tally: self.P ? self.tally() : null, issues: self.P ? self.issueParts() : [], waiting: self.P ? self.waiting().map((w) => w.a.id) : [], refine: self.refine ? { drawing: self.refine.drawing, preview: self.refine.preview ? { ok: self.refine.preview.ok, added: self.refine.preview.added.length, removed: self.refine.preview.removed.length } : null } : null, focus: self.focusOn, show: self.show, plants: self.P ? self.P.plants().length : 0, drawn: self.layer ? { symbols: self.layer.count, volumes: self.layer.volumes, flat: self.layer.flat, visible: self.layer.group.visible, pending: self.layer.pending } : null, operations: self.P ? self.P.operations().operations : [], restored: self.restored, lastDownload: self.lastDownload ? { name: self.lastDownload.name, bytes: self.lastDownload.bytes } : null }), run: (act, d) => self.run(act, d), pick: (x, y) => self.pick({ kind: 'ground', x, y }), pickUp: (id) => self.pickUp(id), setKind: (k) => self.setKind(k), setTool: (t) => self.setTool(t), paint: (req, overlap) => self.paint(req, overlap), can: (mixId, kind) => self.readiness(self.mix(mixId), kind), layerNodes: () => self.layerNodes(), layerAction: (a, k) => self.layerAction(a, k, null), layerDo: (w, k) => self.layerDo(w, k), bedIssues: () => Object.fromEntries(self.bedIssues()), trimWith: (pts) => self.trimDo(pts), eraseAt: (x, y) => self.eraseAt(x, y), screenOf: (x, y) => { const sc = self.ui.scene, p = sc.project(x, y, sc.zAt(x, y)), r = self.ui.canvas.getBoundingClientRect(); return [r.left + p[0], r.top + p[1]]; }, importText: (t) => self.importText(t), planSvg: () => self.planSvg(), lastDownload: () => self.lastDownload, sync: () => { self.sync(); self.ui.refresh(); }, demo: () => self.demo(), params: (mixId) => self.params(mixId), camera: () => self.ui.scene.getCamera(), storeKey: STORE_KEY(self.ui.model.id) }; }
}
installPaint(ComposeUI); installReadiness(ComposeUI); installAssist(ComposeUI); installEdit(ComposeUI); installWorkbench(ComposeUI);
