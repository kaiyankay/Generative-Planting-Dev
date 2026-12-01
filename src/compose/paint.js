// Phase 04 · Composition · PAINT BY MIX. The interaction of the stage, and what it draws on the site.
//
//   pick up a mix (click its card)  ->  click a bed, and another, and another: each click places the real plants at once
//   or drag a mix from My Palette onto a bed: the real ground it would take is shown under the pointer, the drop places it
//
// There is no Apply step, no change of page and no camera move: the mix stays in hand, the view stays where it is.
// Three kinds of action are kept apart, so that none of them changes the design by accident:
//
//   PAINT     only on the Assign tab and only with a mix in hand: a CLICK on a bed (or a zone, or a drawn region, or the two
//             ends of a centreline). Without a mix in hand a click selects and nothing else.
//   INSPECT   the Planting tab: a click selects a bed or a plant. It never places anything.
//   NAVIGATE  a DRAG on the map moves the view, the wheel zooms. A drag is never a click (src/site/app.js), so it never paints.
//
// What needed a decision before still asks: ground another mix holds (Replace · Keep existing · Cancel), a trial with
// unconfirmed numbers, continuing past a plant that ran out. Every placement is the engine's (src/place): this file calls
// project.apply for the real thing and project.preview for what a centreline would give while it is drawn.
//
// ONE RESULT, TWO READINGS. Assign and Planting draw the same placement results. The DESIGN view is the default: the plants,
// in Phase 03's forms, at their real position and radius. Mix areas and Diagnostics are layers on request. The design view
// never fills a position the engine left empty; what is wrong is always named in a short summary on the map and in the
// inspector, and the Diagnostics layer shows where.
import { ARRANGEMENT_NAME, PlaceError, checkLine, areaMP, r4, targetPreview, fillReportOf } from '../place/index.js';
import { toMP, difference } from '../design/geomops.js';
import { plan as mixPlan } from '../mixui/forms.js';
import { PlantLayer } from './plants3d.js';
import { esc, f1, plural, ringOf, short, ANGLES, SEED0, OPEN_STATES } from './shared.js';

const ringsOf = (mp) => mp.flatMap((p) => p);
const READY_WORD = { stale: 're-check', concept: 'concept', unsupported: 'cannot be placed', provisional: 'not confirmed' };

const paint = {
  // ---------------------------------------------------------------- the mix in hand
  // The swatch of a mix is Phase 03's own plan swatch (src/mixui/forms.js): the same members, forms, colours and the same way
  // of setting them out (a carrying plant with others scattered in it, interleaved grasses, groups; an even grid; a line).
  // A sign for the mix, not a placement: no count and no position is read from it.
  swatch(m, cls = '') { const M = this.styles(m.id).scene; return (M ? mixPlan(M, { cls: 'swatch ' + cls }) : `<svg class="swatch ${cls}" viewBox="0 0 500 180"><rect x="10" y="7" width="480" height="166" rx="3" fill="#fafbf8" stroke="#dce2d7" stroke-width=".7"/></svg>`).replace('<svg ', '<svg preserveAspectRatio="xMidYMid slice" '); },
  nextSeed() { return SEED0 + this.P.plan.seq; },
  pickUp(id) { if (!this.mix(id)) return; this.mixId = id; this.resetDraft(); this.plantId = null; this.moving = false; this.refine = null; this.cand = null; this._clip = null; this._hoverKey = ''; this.hover = null; if (this.tab !== 'assign') return this.setTab('assign'); this.ui.refresh(); },
  putDown() { this.mixId = null; this.resetDraft(); this.cand = null; this._clip = null; this._hoverKey = ''; this.hover = null; this.ui.refresh(); },

  // ---------------------------------------------------------------- real ground under the pointer
  // the ground a click or a drop at (x, y) names for the paint target that is set: the bed there, its zone, or the class of that zone
  targetAt(x, y, scope = this.scope) {
    const P = this.P, b = this.ui.ws.bedAt(x, y); if (!b) return null; let target = { kind: 'bed', bedId: b.bedId };
    if (scope === 'zone' || scope === 'class') { const f = P.E.fragAt(x, y), z = f && f.bedId === b.bedId ? P.out.zones.find((q) => q.zoneId === `${b.bedId}/${f.classKey}` && q.geometry) : null; if (z) target = scope === 'zone' ? { kind: 'zone', zoneId: z.zoneId } : { kind: 'classGroup', classKey: z.classKey }; }
    return this.targetOf(target);
  },
  // the geometry of a target, read from the Spatial Design output (never drawn by hand). byBed: its ground in each bed
  targetOf(target) {
    const key = JSON.stringify(target), ck = key + '|' + this.P.rev; this._tc = this._tc || new Map(); if (this._tc.has(ck)) return this._tc.get(ck); let v = null;
    try { const T = targetPreview(this.P.out, target), byBed = new Map(); if (target.kind === 'classGroup') { for (const z of this.P.out.zones) if (z.classKey === target.classKey && z.geometry) byBed.set(z.bedId, [...(byBed.get(z.bedId) || []), ...toMP(z.geometry)]); } else byBed.set(T.bedIds[0], T.mp);
      v = { target, key, mp: T.mp, areaM2: T.areaM2, bedIds: T.bedIds, byBed, parts: T.parts }; } catch (e) { if (!(e instanceof PlaceError)) throw e; }
    if (this._tc.size > 60) this._tc.clear(); this._tc.set(ck, v); return v;
  },
  setHover(h) { const k = h ? h.key + (h.soft ? '~' : '') : ''; if (k === (this._hoverKey || '')) return; this._hoverKey = k; this.hover = h; this.ui.paint(); this.syncLines(); this.cursorState(); },
  cursorState() { const m = this.tab === 'assign' ? this.mix() : null; this.ui.app.dataset.cmpcur = this.moving ? 'move' : (this.refine && this.refine.drawing) || (m && (m.placementRules.pattern === 'row' || this.scope === 'region')) ? 'draw' : m && this.hover && !this.hover.soft ? 'paint' : ''; this.ui.app.dataset.cmpbrush = m ? '1' : '0'; },
  // the pointer moves over the map with no button down (a pressed move is the camera's)
  onMove(e) {
    if (!this.on || !this.P || this.tab === 'schedule' || this.dragging || e.buttons) return;
    const ui = this.ui, r = ui.canvas.getBoundingClientRect(), g = ui.scene.groundAt(e.clientX - r.left, e.clientY - r.top), d = this.draft, m = this.tab === 'assign' ? this.mix() : null, pat = m ? m.placementRules.pattern : null;
    const drawing = this.moving || (this.refine && this.refine.drawing) || (m && (d.line.length === 1 || d.region.length > 0));
    if (drawing) { this.cursor = g ? [g.x, g.y] : null; if (pat === 'row' && d.line.length === 1) this.candidate(); this.syncLines(); this.noteNow(); }
    if (!m || this.modal) { this.setHover(null); return; }
    if (pat === 'row' || this.scope === 'region') { const b = g && !drawing ? ui.ws.bedAt(g.x, g.y) : null, T = b ? this.targetOf({ kind: 'bed', bedId: b.bedId }) : null; this.setHover(T ? { ...T, soft: true } : null); return; }
    this.setHover(g ? this.targetAt(g.x, g.y) : null);
  },
  // LINEAR · while the centreline is drawn: the plants the engine would set on it, at their positions (a preview; nothing is kept)
  candidate() {
    const d = this.draft, c = this.cursor, b = this.bed(), m = this.mix(); this.cand = null; if (!c || !b || !m || d.line.length !== 1) return; const line = [d.line[0], [r4(c[0]), r4(c[1])]]; if (Math.hypot(line[1][0] - line[0][0], line[1][1] - line[0][1]) < 0.05) return;
    const chk = checkLine(toMP(b.geometry), line); if (!chk.ok) { this.cand = { ok: false, note: 'The centreline must stay inside one connected part of the bed.' }; return; }
    const pv = this.P.preview({ mixId: m.id, seed: this.nextSeed(), line: { bedId: b.bedId, coordinates: line } });
    this.cand = pv.ok && pv.result.ok ? { ok: true, plants: pv.result.plants, gaps: pv.result.row ? pv.result.row.gaps : [], lengthM: chk.lengthM } : { ok: pv.ok, blocked: pv.ok, lengthM: chk.lengthM, note: pv.ok ? `${f1(chk.lengthM)} m line · this mix cannot be placed yet: its parameters are incomplete or not confirmed.` : pv.message };
  },
  // DRAWN REGION · what of the drawing lies inside a bed (the bed it covers most): this, and nothing else, would be planted
  regionClip() {
    const d = this.draft, pts = d.region.concat(this.cursor ? [this.cursor] : []); if (pts.length < 3) return null; const geometry = { type: 'Polygon', coordinates: [[...pts, pts[0]].map((q) => [r4(q[0]), r4(q[1])])] }; let best = null;
    for (const b of this.P.out.beds) { try { const T = targetPreview(this.P.out, { kind: 'region', bedId: b.bedId, geometry }); if (!best || T.areaM2 > best.areaM2) best = { ...T, bedId: b.bedId, target: { kind: 'region', bedId: b.bedId, geometry } }; } catch (e) { if (!(e instanceof PlaceError)) throw e; } }
    return best;
  },
  closeRegion() { this.cursor = null; const C = this.regionClip(); if (!C) { this.toast(this.draft.region.length < 3 ? 'A region needs at least three corners.' : 'This region touches no bed: nothing is planted outside a bed.', 'warn'); return; } this.paint({ target: C.target }); },

  // ---------------------------------------------------------------- a click on the map while assigning
  pickAssign(x, y, b) {
    const P = this.P, ui = this.ui, m = this.mix(), d = this.draft;
    if (!m) { if (b) { this.bedId = b.bedId; this.asgId = P.at(x, y)[0] || (P.inBed(b.bedId)[0] || {}).id || null; ui.refresh(); } return true; }      // no mix in hand: a click only selects
    const pattern = m.placementRules.pattern;
    if (pattern === 'row') { if (ui.S.view !== 'plan') { this.toast('Draw a centreline in Plan view.', 'warn'); return true; }
      if (d.line.length !== 1) { if (!b) return true; this.bedId = b.bedId; this.asgId = null; d.line = [[r4(x), r4(y)]]; this.cand = null; this._hoverKey = ''; this.hover = null; ui.refresh(); return true; }
      const line = [d.line[0], [r4(x), r4(y)]], bed = this.bed(), chk = bed ? checkLine(toMP(bed.geometry), line) : { ok: false }; if (!chk.ok) { this.toast('The centreline must stay inside one connected part of the bed. Click its end inside that part, or press Esc.', 'warn'); return true; }
      this.paint({ line: { bedId: bed.bedId, coordinates: line } }); return true; }
    if (this.scope === 'region') { if (ui.S.view !== 'plan') { this.toast('Draw a region in Plan view.', 'warn'); return true; } const r = d.region; if (r.length >= 3 && Math.hypot(r[0][0] - x, r[0][1] - y) * ui.scene.camera.zoom < 10) { this.closeRegion(); return true; } r.push([r4(x), r4(y)]); this._hoverKey = ''; this.hover = null; ui.refresh(); return true; }
    const T = this.targetAt(x, y); if (!T) return true;      // not on a bed: nothing is planted outside a bed, and nothing changes
    this.paint({ target: T.target, ...(pattern === 'points' && d.pickOrigin ? { origin: [x, y] } : {}) }); return true;
  },
  // PLACE the mix in hand on real ground, now. req: { target } | { line }, optionally { mixId, origin }.
  paint(req, overlap = 'reject') {
    const P = this.P, m = this.mix(req.mixId || this.mixId); if (!m) return null; const pattern = m.placementRules.pattern, nm = short(m.name), spec = { mixId: m.id, seed: this.nextSeed(), createdBy: 'designer' };
    if (pattern === 'row') { if (!req.line) { this.toast(`${nm} is a linear mix: click the start and the end of its centreline inside a bed.`); return null; } spec.line = { bedId: req.line.bedId, coordinates: req.line.coordinates.map((q) => [r4(q[0]), r4(q[1])]) }; }
    else { if (!req.target) return null; spec.target = req.target; if (pattern === 'points') spec.grid = { angleDeg: r4(this.baseAngle() + this.draft.angle), ...(req.origin ? { origin: req.origin.map(r4) } : {}) };
      // the same mix already holds all of this ground: nothing is placed twice, and a mix is not replaced by itself
      if (overlap === 'reject') { const T = this.targetOf(req.target), mine = P.plan.list.filter((a) => a.pattern !== 'row' && a.mixId === m.id); if (T && mine.length) { let rest = T.mp; for (const a of mine) rest = difference(rest, a.region);
        if (areaMP(rest) < 1e-3) { const a = mine.find((x) => x.bedIds.some((id) => T.bedIds.includes(id))) || mine[0]; this.asgId = a.id; this.bedId = a.bedIds[0]; this.toast(`${nm} already holds this ground. To set it out again, use Refine placement in Planting.`); this.ui.refresh(); return null; } } } }
    let res = null; try { res = P.apply(spec, { overlap }); }
    catch (e) { if (!(e instanceof PlaceError)) throw e;
      if (e.code === 'OVERLAP') { const w = e.detail.with.map((x) => P.plan.get(x.id)).filter(Boolean); this.pending = { ...req, mixId: m.id }; this._hoverKey = ''; this.hover = null;
        return this.ask('Replace this assignment?', `<p class="minor">${esc(w.map((a) => a.mixName).join(', '))} ${w.length === 1 ? 'is' : 'are'} already assigned to this ground (${f1(e.detail.with.reduce((s, x) => s + x.sharedM2, 0))} m² shared). Replace it there, or keep it and give ${esc(m.name)} only the free ground. The bed boundary and the saved mixes stay unchanged.</p>`, [{ label: 'Keep existing', act: 'applyAs', data: { overlap: 'keep_existing' } }, { label: 'Replace assignment', act: 'applyAs', data: { overlap: 'replace' }, primary: true }]); }
      this.toast(e.message, 'warn'); this.ui.refresh(); return null; }
    this.save(); this.pending = null; const id = res.assignment.id, st = P.stateOf(id), r = res.result; this.asgId = id; this.bedId = res.assignment.bedIds[0]; this.plantId = null; this.cand = null; this._clip = null; this.cursor = null; this._hoverKey = ''; this.hover = null;
    this.resetDraft(); this.painted = (this.painted || 0) + 1;      // the mix stays in hand, the paint target and the view stay as they are
    for (const n of res.notes || []) if (n.kind === 'resettled') this.toast(n.note, 'warn');
    if (st.state === 'placed' || st.state === 'trial') { const empty = r && r.ok ? (r.points ? r.points.unfilled.length : r.row ? r.row.gaps.length : 0) : 0; this.toast(`${nm} placed · ${plural(st.plants, 'plant')}${empty ? ` · ${plural(empty, pattern === 'row' ? 'position' : 'point')} left empty` : ''}`, empty ? 'warn' : 'info'); }
    else if (st.state === 'blocked') this.toast(`${nm} is assigned here, and no plant was placed: placement parameters are missing. Review them in the inspector.`, 'warn');
    else if (st.state === 'provisional') this.toast(`${nm} is assigned here, and no plant was placed: its numbers are proposed, not confirmed. Review them in the inspector.`, 'warn');
    else if (st.state === 'empty') this.toast(`${nm} is assigned here, and no plant could be placed. The reasons are in the inspector.`, 'warn');
    this.ui.refresh(); return res;
  },

  // ---------------------------------------------------------------- dragging a mix from My Palette onto the map
  dragDown(e) { const card = e.target.closest && e.target.closest('[data-cmp-mix]'); if (!card || e.button !== 0 || e.target.closest('[data-act="mixInfo"]') || !this.on) return; this._drag = { id: card.dataset.cmpMix, x0: e.clientX, y0: e.clientY, on: false, ghost: null }; },
  dragMove(e) {
    const D = this._drag; if (!D) return;
    if (!D.on) { if (Math.hypot(e.clientX - D.x0, e.clientY - D.y0) < 6) return; const m = this.mix(D.id); if (!m || this.modal) { this._drag = null; return; } D.on = true; this.dragging = true; D.ghost = document.createElement('div'); D.ghost.className = 'cx dragghost'; D.ghost.innerHTML = `${this.swatch(m)}<strong>${esc(short(m.name))}</strong><small></small>`; document.body.append(D.ghost); this.ui.app.dataset.cmpdrag = '1'; const sel = window.getSelection && window.getSelection(); if (sel && sel.removeAllRanges) sel.removeAllRanges(); }
    e.preventDefault(); D.ghost.style.left = e.clientX + 'px'; D.ghost.style.top = e.clientY + 'px';
    const T = this.dropTarget(e, D.id); D.ghost.dataset.ok = T ? '1' : '0'; D.ghost.lastChild.textContent = T ? (T.row ? 'Drop, then draw its line' : `${this.dropWord(T)} · ${f1(T.areaM2)} m²`) : 'Drop on a planting bed'; this.setHover(T ? (T.row ? { ...T, soft: true } : T) : null);
  },
  dropWord(T) { return T.target.kind === 'bed' ? short(this.bedName(T.bedIds[0])) : T.target.kind === 'zone' ? 'Zone of ' + short(this.bedName(T.bedIds[0])) : `Class in ${plural(T.bedIds.length, 'bed')}`; },
  // the real ground under a dragged mix: a bed (or the zone / class the paint target is set to); a linear mix names its bed
  dropTarget(e, id) {
    const ui = this.ui, r = ui.canvas.getBoundingClientRect(), m = this.mix(id); if (!m || this.tab === 'schedule' || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return null;
    const el = document.elementFromPoint(e.clientX, e.clientY); if (el && el !== ui.canvas && el.closest && el.closest('.cx')) return null;      // over a button or a note of the page, not over the map
    const g = ui.scene.groundAt(e.clientX - r.left, e.clientY - r.top); if (!g) return null; const row = m.placementRules.pattern === 'row', T = this.targetAt(g.x, g.y, row || this.scope === 'region' ? 'bed' : this.scope); return T ? { ...T, row, x: g.x, y: g.y } : null;
  },
  dragUp(e) {
    const D = this._drag; this._drag = null; if (!D || !D.on) return; this.dragging = false; D.ghost.remove(); this.ui.app.dataset.cmpdrag = '0'; this._dragEnd = performance.now(); const T = e.type === 'pointercancel' ? null : this.dropTarget(e, D.id); this._hoverKey = ''; this.hover = null;
    if (!T) { this.ui.paint(); this.syncLines(); return; }
    const m = this.mix(D.id); this.mixId = D.id; this.plantId = null; this.moving = false; this.refine = null; this.resetDraft(); if (this.tab !== 'assign') { if (this.ui.S.view === 'section') this.setTab('assign'); else this.tab = 'assign'; }      // the dropped mix is the mix in hand; the map and the camera stay as they are
    if (T.row) { this.bedId = T.bedIds[0]; this.toast(`${short(m.name)} is a linear mix: click the start and the end of its centreline in the bed.`); this.ui.refresh(); return; }
    this.paint({ target: T.target, mixId: D.id });
  },

  // ---------------------------------------------------------------- counts by state, and what is wrong (always said, never hidden)
  // current: placed and counted · trial: placed with unconfirmed numbers, in no total · stale: the last result of an assignment
  // that is out of date, in no total · open: assigned, nothing placed
  tally() {
    const P = this.P, t = { current: 0, trial: 0, stale: 0, asg: { current: 0, trial: 0, stale: 0, open: 0 }, empty: 0, emptyBy: {}, unknown: 0, stopped: 0, under: 0, off: 0 };
    for (const a of P.plan.list) { const st = P.stateOf(a.id), r = P.result(a.id), k = st.state === 'placed' ? 'current' : st.state === 'trial' ? 'trial' : st.state === 'stale' ? 'stale' : 'open'; t.asg[k]++; if (k !== 'open') t[k] += st.plants || 0;
      if (r && r.ok && k !== 'stale') { const list = r.points ? r.points.unfilled : r.row ? r.row.gaps : []; t.empty += list.length; for (const u of list) t.emptyBy[u.reason] = (t.emptyBy[u.reason] || 0) + 1; t.unknown += r.plants.filter((q) => q.fit === 'unknown').length; const hb = this.heldBack(r); if (hb) { if (hb.endedEarly) t.stopped++; if (hb.underfilled) t.under++; if (hb.shares.off) t.off++; } } }
    return t;
  },
  // An area fill always ends when the plant that is due finds no room: that is its normal end and no fault. It is reported
  // only where the ENVIRONMENT kept that plant out (the engine's own count of refused positions), or where ground is left on
  // which no plant of the mix is known to fit.
  // how an area fill ended, as the project reports it (src/place/project.js · fillReportOf). null when there is nothing to say
  heldBack(r) { const F = fillReportOf(r); return F && !F.normal ? F : null; },
  // the report's sentences with the plant named as the page names it
  fillLines(a, F) { const nm = F.stoppedAt && F.stoppedAt.memberId ? this.memberName(a.mixId, F.stoppedAt.memberId) : null, sw = (t) => (nm && F.stoppedAt.name ? t.split(F.stoppedAt.name).join(nm) : t); return F.lines.map((t) => { for (const b of F.shares.byMember) { const k = this.memberName(a.mixId, b.memberId); if (k && b.name) t = t.split(b.name).join(k); } return sw(t); }); },
  tallyHtml(t = this.tally()) { return [`<span data-cmp-current="${t.current}"><b>${t.current}</b> current</span>`, t.trial || t.asg.trial ? `<span class="trialc" data-cmp-trialn="${t.trial}"><b>${t.trial}</b> trial</span>` : '', t.stale || t.asg.stale ? `<span class="stalec" data-cmp-stalen="${t.stale}"><b>${t.stale}</b> out of date</span>` : '', t.asg.open ? `<span class="openc" data-cmp-openn="${t.asg.open}"><b>${t.asg.open}</b> not placed</span>` : ''].filter(Boolean).join('<i>·</i>'); },
  // the short summary of what is not as the mixes ask, for the map (the Diagnostics layer shows where)
  issueParts(t = this.tally()) { const env = t.emptyBy.environment || 0, edge = t.emptyBy.edge || 0, rest = t.empty - env - edge; return [env ? `${env} environment conflict${env === 1 ? '' : 's'}` : '', edge ? `${edge} edge restriction${edge === 1 ? '' : 's'}` : '', rest ? `${plural(rest, 'empty position')}` : '', t.asg.open ? `${plural(t.asg.open, 'assignment')} not placed` : '', t.asg.stale ? `${t.asg.stale} out of date` : '', t.stopped ? `${plural(t.stopped, 'fill')} ended early: conditions` : '', t.under ? `${plural(t.under, 'fill')} clearly underfilled` : '', t.off ? `${plural(t.off, 'fill')} off the mix proportions` : '', t.unknown ? `${t.unknown} fit unknown` : ''].filter(Boolean); },
  // one assignment's own short summary
  asgIssues(a) { const r = this.P.result(a.id); if (!r || !r.ok) return ''; const list = r.points ? r.points.unfilled : r.row ? r.row.gaps : [], u = r.plants.filter((q) => q.fit === 'unknown').length; return [list.length ? `${plural(list.length, a.pattern === 'row' ? 'position' : 'point')} left empty` : '', (() => { const hb = this.heldBack(r); return hb ? this.fillLines(a, hb).join(' ') : ''; })(), u ? `${u} fit unknown` : ''].filter(Boolean).join(' · '); },

  // ================================================================ drawing the page: head, tools, foot, tray, inspector
  renderHead() {
    const assign = this.tab === 'assign', v = this.ui.S.view, P = this.P, m = assign ? this.mix() : null, pat = m ? m.placementRules.pattern : null, nm = m ? `<b data-cmp-inhand-name>${esc(short(m.name))}</b>` : '';
    const help = assign ? (!this.mixes().length ? 'Save a mix in Intention &amp; Mix to plant these beds.' : !m ? 'Pick up a mix in My Palette, then click beds to plant them. Or drag a mix onto a bed. With no mix in hand, a click only selects.' : pat === 'row' ? `In hand: ${nm}. Click the start and the end of its centreline inside one bed. Dragging moves the map; Esc puts the mix down.` : this.scope === 'region' ? `In hand: ${nm}. Click the corners of a region: what lies inside a bed is shown as you draw. The first corner or Enter closes it and plants it.` : `In hand: ${nm}. Click ${this.scope === 'zone' ? 'a zone of a bed' : this.scope === 'class' ? 'a zone: every zone of its class is planted' : 'a bed'} to plant it, then the next. Dragging moves the map; Esc puts the mix down.`)
      : this.moving ? 'Click a free position inside the bed for this plant. Esc cancels.' : this.refine && this.refine.drawing ? 'Click the corners of the region to place again, then close it.' : v === 'section' ? 'Cut A–A′ through the selected bed: drag A or A′ on the plan. Faint, dashed plants have no recorded height and stand at a typical height.' : 'Select a bed or individual plant to inspect its result. Nothing is placed by a click here.';
    this.$('#cmphead').innerHTML = `<div><div class="eyebrow">${assign ? 'APPLY YOUR MIXES' : 'REVIEW THE PLANTING'}</div><h1>${assign ? 'Compose the planting' : 'Your planting design'}</h1><div class="map-help" data-cmp-help data-cmp-mode="${assign ? (m ? 'paint' : 'select') : 'inspect'}">${help}</div></div><div class="seg" role="group" aria-label="Drawing view">${[['plan', 'Plan'], ['axo', 'Axo'], ['section', 'Section']].map(([k, n]) => `<button class="${v === k ? 'on' : ''}" aria-pressed="${v === k}" data-act="view" data-view="${k}" data-cmp-view="${k}" ${assign && k === 'section' ? 'disabled title="The section is on the Planting tab"' : !P.plan.list.length && k !== 'plan' ? 'disabled' : ''}>${n}</button>`).join('')}</div>`;
    const empty = this.$('#cmpempty'), noBeds = !P.out.beds.length; empty.hidden = !noBeds; this.ui.app.dataset.cmpempty = noBeds ? '1' : '0';
    if (noBeds) empty.innerHTML = `<h2 data-cmp-nobeds>Draw a planting bed first</h2><p class="minor">Mixes are applied to planting beds. Beds are drawn in Spatial Design; none is made here.</p><div class="actions"><button class="primary" data-act="stage" data-stage="spatial">Go to Spatial Design</button><button data-act="demoAsk">Load demo design</button></div>`;
    this.noteNow(); this.renderSum();
  },
  // the small note at the foot of the map: what a line or a region being drawn would give; in Axo, what stands and what does not
  noteNow() {
    const el = this.$('#cmpnote'); if (!el) return; const v = this.ui.S.view, L = this.layer, d = this.draft, c = this.cand, C = this._clip, assign = this.tab === 'assign' && !!this.mix(); let t = '', kind = '';
    if (assign && d.line.length === 1) { t = !c ? 'Move to the end of the line.' : c.ok && c.plants ? `${plural(c.plants.length, 'plant')} on ${f1(c.lengthM)} m${c.gaps.length ? ` · ${plural(c.gaps.length, 'position')} left empty` : ''} · click to place` : c.note || ''; kind = c && (!c.ok || c.blocked) ? 'warn' : 'live'; }
    else if (assign && this.scope === 'region' && d.region.length) { t = C ? `${f1(C.areaM2)} m² inside ${short(this.bedName(C.bedId))} would be planted${C.clipped ? ` · ${f1(Math.max(0, C.drawnM2 - C.areaM2))} m² outside it is cut off` : ''}` : d.region.length + (this.cursor ? 1 : 0) >= 3 ? 'This region touches no bed.' : 'Click the next corner.'; kind = C ? 'live' : d.region.length >= 3 ? 'warn' : 'live'; }
    else if (v === 'axo' && L && this.tab !== 'schedule') t = L.flat ? `Standing forms are at the recorded height. ${plural(L.flat, 'plant')} ${L.flat === 1 ? 'has' : 'have'} no recorded height: footprint only.` : L.volumes ? 'Each plant stands at the radius and the height its mix records.' : '';
    el.hidden = !t; el.textContent = t; el.dataset.kind = kind;
  },
  // the summary of what is wrong, on the map: always there when something is, in either view; it opens the Diagnostics layer
  renderSum() {
    const el = this.$('#cmpsum'); if (!el) return; const parts = this.issueParts(), on = this.show.diag; el.hidden = (!parts.length && !on) || this.ui.S.view === 'section';
    el.innerHTML = `<button data-act="layer" data-layer="diag" data-cmp-sum aria-pressed="${on}" title="${on ? 'Back to the design view' : 'Show where: empty positions, edge restrictions, plants whose fit is unknown, internal lines'}"><span class="sumtext">${parts.length ? esc(parts.slice(0, 4).join(' · ')) : 'Nothing to report'}</span><span class="sumact">${on ? 'Hide diagnostics' : 'Show diagnostics'}</span></button>`;
  },
  renderTools() {
    const sec = this.ui.S.view === 'section';
    this.$('#cmptools').innerHTML = sec ? '' : `<button data-act="fit" class="${!this.focusOn ? 'on' : ''}" data-cmp-fit>Fit all</button><button data-act="focus" class="${this.focusOn ? 'on' : ''}" data-cmp-focus ${this.bedId ? '' : 'disabled'}>Focus bed</button><button aria-label="Zoom in" data-act="zoom" data-k="1.35">+</button><button aria-label="Zoom out" data-act="zoom" data-k="0.7407">−</button><span class="toolsep" aria-hidden="true"></span><button data-act="layer" data-layer="areas" class="${this.show.areas ? 'on' : ''}" aria-pressed="${this.show.areas}" data-cmp-layer="areas" title="Which mix holds which ground">Mix areas</button><button data-act="layer" data-layer="diag" class="${this.show.diag ? 'on' : ''}" aria-pressed="${this.show.diag}" data-cmp-layer="diag" title="Empty positions, edge restrictions, unknown fit">Diagnostics</button>`;
  },
  renderFoot() {
    const P = this.P, out = P.out, tot = out.beds.reduce((s, b) => s + b.areaM2, 0), t = this.tally(), diag = this.show.diag;
    const legend = (diag ? '<span><i class="dot"></i>Recorded fit</span><span><i class="dot unknown"></i>Fit unknown</span><span><span class="cross">×</span> Could not be placed</span><span><i class="dot edge"></i>Edge</span>' : '<span><i class="dot plant"></i>Plant, at its radius</span>') + (t.asg.open || t.asg.stale ? '<span><i class="dot hatch"></i>Assigned · no current placement</span>' : '') + (this.show.areas ? '<span><i class="dot" style="background:#9fb98d"></i>Mix area</span>' : '') + (P.locks.size ? '<span><i class="dot lock"></i>Kept</span>' : '');
    this.$('#cmpfoot').innerHTML = `<div class="legend" data-cmp-legend="${diag ? 'diagnostic' : 'design'}">${legend}</div><span class="inline"><span class="tallies" data-cmp-total>${this.tallyHtml(t)}</span><span class="small" data-cmp-beds>${plural(out.beds.length, 'bed')} · ${f1(tot)} m²</span></span>`;
  },
  // ---------------------------------------------------------------- the palette tray: the mixes to paint with
  renderTray() {
    const ms = this.mixes(), assign = this.tab === 'assign', m = assign ? this.mix() : null, el = this.$('#cmptray'), sx = el.querySelector('.tray-cards') ? el.querySelector('.tray-cards').scrollLeft : 0;
    el.innerHTML = `<div class="tray-title"><div class="eyebrow">MY PALETTE</div><strong>Choose a mix</strong><div class="small" data-cmp-saved>${plural(ms.length, 'saved mix', 'saved mixes')}</div></div>
<div class="tray-cards" data-cmp-cards data-cmp-operations="${this.P.operations().operations.join(' ')}">${ms.map((x) => { const rd = this.readiness(x), pat = x.placementRules.pattern, on = m && x.id === m.id, w = READY_WORD[rd.state] || ''; return `<div class="mixcard ${on ? 'on' : ''}" role="button" tabindex="0" data-act="mix" data-id="${x.id}" data-cmp-mix="${x.id}" data-pattern="${pat}" data-ready="${rd.state}" aria-pressed="${!!on}" aria-label="${on ? 'In hand' : 'Pick up'}: ${esc(x.name)}" title="${esc(x.name)} · click to pick it up, or drag it onto a bed">${this.swatch(x)}<strong>${esc(short(x.name))}</strong><small>${esc(ARRANGEMENT_NAME[pat] || 'Arrangement not supported')}${w ? ` · <span class="rw">${w}</span>` : ''}</small><button class="info" data-act="mixInfo" data-id="${x.id}" aria-label="About ${esc(x.name)}" title="About this mix">i</button></div>`; }).join('') || `<div class="tray-empty" data-cmp-nomix><strong>No saved mix yet</strong><span class="minor">Mixes are made and saved in Intention &amp; Mix. Composition places the ones you keep.</span></div>`}</div>
<div class="tray-tail">${!ms.length ? `<button class="primary" data-act="stage" data-stage="mix">Go to Intention &amp; Mix</button>` : !assign ? `<button class="primary" data-act="tab" data-tab="assign" data-cmp-toassign>Assign another mix</button><button class="link" data-act="paletteInfo">Manage palette ↗</button>` : m ? `<div class="inhand" data-cmp-inhand="${m.id}"><span class="eyebrow">IN HAND</span><strong>${esc(short(m.name))}</strong></div><button data-act="brushDown" data-cmp-putdown title="Esc">Put down</button><button class="link" data-act="paletteInfo">Manage palette ↗</button>` : `<div class="inhand none" data-cmp-inhand=""><span class="eyebrow">IN HAND</span><span class="small">No mix · click or drag one</span></div><button class="link" data-act="paletteInfo">Manage palette ↗</button>`}</div>`;
    const cards = el.querySelector('.tray-cards'); if (cards) cards.scrollLeft = sx;
  },

  // ---------------------------------------------------------------- the inspector
  renderInspector() { const el = this.$('#cmpinsp'), top = el.scrollTop, key = this.tab + '|' + this.plantId + '|' + this.asgId + '|' + this.mixId + '|' + this.bedId; el.innerHTML = this.tab === 'assign' ? this.inspAssign() : this.plantId ? this.inspPlant() : this.inspPlanting(); el.scrollTop = key === this._inspKey ? top : 0; this._inspKey = key; },
  asgCard(a, { actions = true } = {}) {
    const st = this.state(a.id), r = this.P.result(a.id), word = { placed: plural(st.plants, 'plant') + ' placed', trial: `Trial · ${plural(st.plants, 'plant')}`, empty: 'No plant could be placed', blocked: 'Assigned · parameters needed', provisional: 'Assigned · numbers not confirmed', stale: `Out of date${st.plants ? ` · ${plural(st.plants, 'plant')} of the last result` : ''}`, unsolved: 'Assigned · not placed yet' }[st.state];
    const rdy = st.state === 'blocked' && (this.readiness(this.mix(a.mixId)) || {}).ready, btn = rdy ? `<button class="btn-sm" data-act="recheck" data-id="${a.id}" data-cmp-placenow>Place now</button>` : st.state === 'blocked' ? `<button class="btn-sm" data-act="params" data-mix="${a.mixId}" data-id="${a.id}" data-cmp-review>Review parameters</button>` : st.state === 'provisional' ? `<button class="btn-sm" data-act="params" data-mix="${a.mixId}" data-id="${a.id}" data-cmp-review>Review · place as a trial…</button>` : st.state === 'stale' ? `<button class="btn-sm" data-act="recheck" data-id="${a.id}" data-cmp-recheck>Re-check and place again</button>` : '';
    const issues = ['placed', 'trial'].includes(st.state) ? this.asgIssues(a) : '';
    return `<div class="callout ${['blocked', 'provisional', 'stale', 'empty'].includes(st.state) ? 'warn' : ''}" data-cmp-asg="${a.id}" data-state="${st.state}"><strong>${esc(short(a.mixName))}</strong><p>${esc(this.P.targetLabel(a))} · ${word}</p>${issues ? `<p class="small" data-cmp-asgissues>${esc(issues)}</p>` : ''}${st.state === 'stale' ? `<p>${esc(this.staleWhy(st.reasons))}</p>` : ''}${actions ? `<div class="inline" style="margin-top:8px">${btn}<button class="link danger" data-act="remove" data-id="${a.id}">Clear assignment</button></div>` : ''}${r && r.ok && r.trial ? '<span class="tag warn">TRIAL</span>' : ''}</div>`;
  },
  // ASSIGN · two things side by side and never mixed up: the mix in hand (what a click plants) and what is being looked at
  inspAssign() {
    const P = this.P, m = this.mix(), b = this.bed(), beds = P.out.beds, d = this.draft; let s = '';
    if (!this.mixes().length) s += `<div class="section" data-cmp-brush=""><div class="eyebrow">MIX IN HAND</div><h2>No saved mix</h2><p class="minor">Save a mix in Intention &amp; Mix to place it here.</p><button class="primary wide" data-act="stage" data-stage="mix">Go to Intention &amp; Mix</button></div>`;
    else if (!m) s += `<div class="section" data-cmp-brush=""><div class="eyebrow">MIX IN HAND</div><h2>None</h2><p class="minor">Click a mix in My Palette to pick it up, then click beds to plant them one after another. Or drag a mix straight onto a bed.</p><p class="small">With no mix in hand, a click on the plan only selects a bed.</p></div>`;
    else { const pat = m.placementRules.pattern, rd = this.readiness(m); let set = '';
      if (pat === 'row') set = `<div class="callout" data-cmp-linehint>${d.line.length === 1 ? 'Now click the end of the line, inside the same connected part of the bed. The plants it would carry are shown as you move.' : 'Click the start and the end of the centreline inside one bed part. It may not cross a path or a hole.'}</div>${d.line.length ? '<button class="btn-sm" data-act="clearLine">Clear line</button>' : ''}`;
      else { set = `<div class="metric"><span>A click plants</span><select aria-label="What a click plants" data-change="scope" data-cmp-scope><option value="bed" ${this.scope === 'bed' ? 'selected' : ''}>The whole bed</option><option value="zone" ${this.scope === 'zone' ? 'selected' : ''} ${P.out.zones.length ? '' : 'disabled'}>One environment zone</option><option value="class" ${this.scope === 'class' ? 'selected' : ''} ${P.out.zones.length ? '' : 'disabled'}>Every zone of one class</option><option value="region" ${this.scope === 'region' ? 'selected' : ''}>A region I draw</option></select></div>`;
        if (this.scope === 'zone' || this.scope === 'class') set += `<p class="small">${this.scope === 'zone' ? 'The zone under the pointer is outlined before you click.' : 'Every zone of the class under the pointer, in all beds, is outlined before you click.'} The line of a zone is not a physical edge: a plant’s centre stays inside it, its crown may reach over.</p>`;
        if (this.scope === 'region') set += `<div class="callout" data-cmp-regionhint>${d.region.length ? `${plural(d.region.length, 'corner')} · the outlined part inside the bed is what gets planted. Click the first corner again, or close it.` : 'Click the corners of the region on the plan. It is cut to the bed, and you see the cut before it is planted.'}</div><div class="inline">${d.region.length >= 3 ? '<button class="btn-sm primary" data-act="closeRegion" data-cmp-closeregion>Close and plant</button>' : ''}${d.region.length ? '<button class="btn-sm" data-act="clearRegion">Clear region</button>' : ''}</div>`;
        if (pat === 'points') set += `<div class="metric"><span>Grid direction</span><select aria-label="Grid direction" data-change="angle" data-cmp-angle>${ANGLES.map(([v, n]) => `<option value="${v}" ${d.angle === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div><label class="switchline"><input type="checkbox" data-change="origin" data-cmp-origin ${d.pickOrigin ? 'checked' : ''}> Start the grid at the point I click</label><p class="small">The grid and the order of the plants are the mix’s. Direction and origin belong to each placement.</p>`; }
      s += `<div class="section brush" data-cmp-brush="${m.id}"><div class="eyebrow">MIX IN HAND</div><h2 data-cmp-mixname title="${esc(m.name)}">${esc(short(m.name))}</h2><div class="selected-tag" data-cmp-arr="${pat}">${esc(ARRANGEMENT_NAME[pat] || pat)}</div><div class="swatchbox">${this.swatch(m, 'big')}</div>${set}${this.readyCallout(m, rd)}<div class="inline links"><button class="link" data-act="mixInfo" data-id="${m.id}">About this mix</button><button class="link" data-act="brushDown">Put down</button></div></div>`; }
    if (!b) s += `<div class="section" data-cmp-inspect=""><div class="eyebrow">LOOKING AT</div><p class="minor">${beds.length ? (m ? 'The bed you plant is shown here.' : 'Click a planting bed on the plan.') : 'This design has no planting bed yet.'}</p></div>`;
    else { const parts = toMP(b.geometry).length, here = P.inBed(b.bedId), any = here.some((a) => (P.result(a.id) || {}).ok);
      s += `<div class="section" data-cmp-inspect="${b.bedId}"><div class="eyebrow">LOOKING AT</div><h2 data-cmp-bed="${b.bedId}">${esc(b.name || b.bedId)}</h2><p class="minor">${f1(b.areaM2)} m² · ${plural(parts, 'connected part')}</p>${here.length ? here.map((a) => this.asgCard(a)).join('') : '<p class="minor" data-cmp-unassigned>Not planted yet.</p>'}${any ? '<button class="wide" data-act="tab" data-tab="planting">Inspect in Planting</button>' : ''}</div>`; }
    const done = beds.filter((x) => P.inBed(x.bedId).length).length;
    s += `<div class="section"><div class="metric"><span>Assigned beds</span><strong data-cmp-assigned>${done} / ${beds.length}</strong></div><div class="bar"><span style="width:${beds.length ? (done / beds.length) * 100 : 0}%;background:#a4bc96"></span></div><div class="tallies tcol" data-cmp-tally>${this.tallyHtml()}</div></div>`;
    return s;
  },

  // ================================================================ the site scene: ground, plants, lines
  paintKey() { const P = this.P; return P ? [P.rev, this.show.areas, this._hoverKey || ''].join('~') : 'x'; },
  // the ground of one bed: pale; the colour of a mix where the Mix areas layer is on; hatched where an assignment has no
  // current placement (always: that is not a diagnostic detail); a tint where the mix in hand would be planted
  paintBed(g, Pp, b, path, add) {
    const P = this.P; g.globalAlpha = 1; g.fillStyle = '#f4f7f0'; g.fill(path, 'evenodd'); if (!P) return; g.save(); g.clip(path, 'evenodd');
    for (const a of P.plan.list) { if (a.pattern === 'row' || !a.bedIds.includes(b.bedId)) continue; const p = new Path2D(); add(p, a.region); const st = this.state(a.id).state;
      if (this.show.areas) { g.globalAlpha = 0.5; g.fillStyle = this.mixColor(a.mixId); g.fill(p, 'evenodd'); g.globalAlpha = 1; }
      if (OPEN_STATES.includes(st) || st === 'stale') { g.fillStyle = this._hatch(g); g.fill(p, 'evenodd'); } }
    const h = this.hover, mp = h && h.byBed ? h.byBed.get(b.bedId) : null; if (mp) { const p = new Path2D(); add(p, mp); g.globalAlpha = h.soft ? 0.09 : 0.3; g.fillStyle = '#496c40'; g.fill(p, 'evenodd'); g.globalAlpha = 1; }
    g.restore();
  },
  syncScene() {
    const P = this.P, ui = this.ui, sc = ui.scene; if (!this.layer) this.layer = new PlantLayer(sc);
    const pv = this.refine && this.refine.preview && this.refine.preview.ok ? this.refine.preview : null, diag = this.show.diag, stale = new Set(P.stale().map((s) => s.id)), gone = pv ? new Set(pv.removed.map((q) => q.id)) : null, fresh = pv ? new Set(pv.added.map((q) => q.id)) : null;
    let plants = P.plants(); if (pv) plants = plants.filter((q) => !gone.has(q.id)).concat(pv.added);
    // DESIGN: every placed plant alike. DIAGNOSTICS: a plant whose fit is unknown is flagged. A stale result is always faint;
    // in a refine preview the plants that stay are faint so that what is new and what goes can be read
    this.layer.set(plants, (q) => { const st = this.styleOf(q); return { color: st.color, form: st.form, opacity: stale.has(q.assignmentId) ? 0.3 : pv && q.assignmentId === pv.id && !fresh.has(q.id) ? 0.34 : 1, flag: diag && q.fit === 'unknown' }; }, { key: [P.rev, diag, pv ? pv.result.hash : '', [...stale].join(',')].join('|'), volumes: ui.S.view === 'axo' });
    this.layer.show(true); this._plantsShown = plants; this.syncLines();
  },
  // everything drawn as lines on the ground (each before the crowns of the existing trees, order < 20)
  syncLines() {
    if (!this.on || !this.P || this.tab === 'schedule') return; const P = this.P, sc = this.ui.scene, set = (k, spec) => sc.designLines('cmp' + k, spec), planting = this.tab === 'planting', b = this.bed(), a = this.asgId ? P.plan.get(this.asgId) : null, d = this.draft, m = !planting ? this.mix() : null, pat = m ? m.placementRules.pattern : null, diag = this.show.diag, h = this.hover;
    // what is looked at (thin): the assignment, else the bed. What the mix in hand would take (strong): the real target under the pointer
    const sel = a && a.pattern !== 'row' ? ringsOf(a.region) : b ? ringsOf(toMP(b.geometry)) : [];
    set('Sel', sel.length ? { rings: sel, color: '#4b7045', width: planting ? 2.3 : 1.4, order: 19, lift: 0.16 } : null);
    set('Hover', h ? { rings: ringsOf(h.mp), color: h.soft ? '#86a07c' : '#2f5931', width: h.soft ? 1.5 : 3.4, order: 19.86, lift: 0.2 } : null);
    const zb = m && pat !== 'row' && (this.scope === 'zone' || this.scope === 'class') ? (h ? h.bedIds : b ? [b.bedId] : []) : [], zr = zb.flatMap((id) => this.zonesOf(id).flatMap((z) => ringsOf(toMP(z.geometry)))); set('Zones', zr.length ? { rings: zr, color: '#8ea387', width: 0.9, dashed: true, dash: 0.5, gap: 0.35, order: 17, lift: 0.13 } : null);
    // the internal lines of assignments that hold only part of a bed: with the mix areas or the diagnostics
    const ir = this.show.areas || diag ? P.plan.list.filter((x) => x.pattern !== 'row' && x.target.kind !== 'bed').flatMap((x) => ringsOf(x.region)) : []; set('Asg', ir.length ? { rings: ir, color: '#7d9474', width: 1, dashed: true, dash: 0.7, gap: 0.4, order: 17, lift: 0.135 } : null);
    const rows = P.plan.list.filter((x) => x.pattern === 'row').map((x) => x.line.coordinates); set('Rows', rows.length ? { rings: rows, color: '#51774b', width: 1.1, dashed: true, dash: 0.55, gap: 0.4, order: 18, lift: 0.15 } : null);
    // being drawn: a centreline with the plants it would carry; a region as drawn (thin) and as cut to the bed (strong)
    const dr = [], bad = [], clip = [], cand = [], candGap = []; this._clip = null;
    if (m) { if (d.line.length === 1) { if (this.cursor) (this.cand && !this.cand.ok ? bad : dr).push([d.line[0], this.cursor]); dr.push(ringOf(d.line[0][0], d.line[0][1], 0.22, 14)); if (this.cand && this.cand.plants) { for (const q of this.cand.plants) cand.push(ringOf(q.x, q.y, q.radiusM, 22), ringOf(q.x, q.y, 0.05, 6)); for (const u of this.cand.gaps) { const k = 0.12; candGap.push([[u.x - k, u.y - k], [u.x + k, u.y + k]], [[u.x - k, u.y + k], [u.x + k, u.y - k]]); } } }
      if (this.scope === 'region' && d.region.length) { const pts = d.region.concat(this.cursor ? [this.cursor] : []); dr.push(pts.length >= 3 ? [...pts, pts[0]] : pts.slice()); for (const p of d.region) dr.push(ringOf(p[0], p[1], 0.16, 10)); const C = this.regionClip(); this._clip = C; if (C) clip.push(...ringsOf(C.mp)); } }
    const R = this.refine, add = [], rem = []; if (R && planting) { if (R.drawing && R.pts.length) { dr.push(this.cursor ? [...R.pts, this.cursor] : R.pts.slice()); for (const p of R.pts) dr.push(ringOf(p[0], p[1], 0.16, 10)); } if (R.preview && R.preview.within && R.within) dr.push(...ringsOf(R.preview.within)); if (R.preview && R.preview.ok) { for (const q of R.preview.added) add.push(ringOf(q.x, q.y, q.radiusM + 0.03, 20)); for (const q of R.preview.removed) { const k = q.radiusM * 0.55; rem.push(ringOf(q.x, q.y, q.radiusM, 20), [[q.x - k, q.y - k], [q.x + k, q.y + k]], [[q.x - k, q.y + k], [q.x + k, q.y - k]]); } } }
    set('Draft', dr.length ? { rings: dr.filter((r) => r.length > 1), color: '#2f5931', width: 1.4, dashed: this.scope === 'region' && !planting, dash: 0.3, gap: 0.2, order: 19.85, lift: 0.2 } : null);
    set('Bad', bad.length ? { rings: bad, color: '#b66a53', width: 1.6, dashed: true, dash: 0.3, gap: 0.2, order: 19.85, lift: 0.2 } : null);
    set('Clip', clip.length ? { rings: clip, color: '#2f5931', width: 3.4, order: 19.87, lift: 0.21 } : null);
    set('Cand', cand.length ? { rings: cand, color: '#2f5931', width: 1.5, order: 19.88, lift: 0.21 } : null); set('CandGap', candGap.length ? { rings: candGap, color: '#b66a53', width: 1.5, order: 19.88, lift: 0.21 } : null);
    // REFINE PREVIEW: placed anew (solid green ring) · taken out (red, dashed, crossed) · the rest stays, faint
    set('RefAdd', add.length ? { rings: add, color: '#2f7a3a', width: 2.1, order: 19.88, lift: 0.21 } : null); set('RefGone', rem.length ? { rings: rem, color: '#b5553c', width: 1.3, dashed: true, dash: 0.14, gap: 0.09, order: 19.88, lift: 0.21 } : null);
    // DIAGNOSTICS: positions the engine left empty, by reason (a cross: the plant cannot stand there; a ring: the edge)
    const cross = [], edge = []; if (diag) for (const x of P.plan.list) { const r = P.result(x.id); if (!r || !r.ok) continue; const list = r.points ? r.points.unfilled : r.row ? r.row.gaps : []; for (const u of list) { if (u.reason === 'edge') edge.push(ringOf(u.x, u.y, 0.11, 10)); else { const k = 0.12; cross.push([[u.x - k, u.y - k], [u.x + k, u.y + k]], [[u.x - k, u.y + k], [u.x + k, u.y - k]]); } } }
    set('Cross', cross.length ? { rings: cross, color: '#b66a53', width: 1.5, order: 19.7, lift: 0.17, rev: 'c' + P.rev + cross.length } : null); set('Edge', edge.length ? { rings: edge, color: '#8d9d87', width: 1.1, order: 19.7, lift: 0.17, rev: 'e' + P.rev + edge.length } : null);
    // kept plants and the selected plant (Planting)
    const kept = planting ? P.plants().filter((q) => q.locked && q.id !== this.plantId).map((q) => ringOf(q.x, q.y, q.radiusM + 0.05, 20)) : []; set('Kept', kept.length ? { rings: kept, color: '#7b8c63', width: 1.2, dashed: true, dash: 0.16, gap: 0.1, order: 19.8, lift: 0.19 } : null);
    const f = planting && this.plantId ? P.find(this.plantId) : null, pr = []; if (f) { pr.push(ringOf(f.q.x, f.q.y, f.q.radiusM + 0.07, 28)); if (this.moving && this.cursor) { const c = P.checkMove(f.q.id, this.cursor[0], this.cursor[1]); this._moveOk = c.ok; pr.push(ringOf(this.cursor[0], this.cursor[1], f.q.radiusM, 24)); } }
    set('Plant', pr.length ? { rings: pr, color: this.moving && this.cursor && !this._moveOk ? '#b66a53' : '#2f5931', width: 2, dashed: !!(f && f.q.locked) && !this.moving, dash: 0.2, gap: 0.12, order: 19.9, lift: 0.21 } : null);
  },
};
export function installPaint(C) { for (const [k, fn] of Object.entries(paint)) C.prototype[k] = fn; }
