// R3.3 · Phase 04 · A PLACED ASSIGNMENT STAYS EDITABLE.
//
// The designer opens the placement in hand and changes what it was placed with: the spread a plant is given, the spacing
// between plants, the density of the fill, the ground shares, the grid of a pattern. Nothing of this sends them back to
// Intention & Mix, and nothing of it touches the mix in My Palette or any other placement.
//
//   values of a plant (spread, spacing, share)   a LOCAL VERSION of the mix is made through the mix session (the same edit
//                                                 operations Customize uses) and named "<mix> (edited · <bed>)"
//   density, grid spacing                        options of this assignment alone
//
// The engine then places the assignment again beside the design (project.previewReplace): Original / Trial on the plan, the
// counts before and after by plant, Apply or Discard, and Undo after Apply. Other assignments are not read and not written.
// An ESTIMATE (src/place/estimate.js) is shown while the values are typed, so that a spread that would give two hundred
// plants per square metre is seen before anything is placed.
import { PlaceError, estimatePlacement, layerOf, LAYER_WORD, DENSE_PER_M2 } from '../place/index.js';
import { MixError } from '../mix/util.js';
import { hasShare } from '../mix/shape.js';
import { esc, f1, f2, plural, short, KIND_WORD, LOCAL_RE } from './shared.js';

const num = (v) => { const t = String(v ?? '').trim().replace(',', '.'); if (!t) return null; const n = Number(t); return Number.isFinite(n) ? n : null; };
const r3 = (v) => Math.round(v * 1000) / 1000, pc = (v) => Math.round(v * 100) + ' %';
export const DENSITIES = [[1, 'As the spacing says'], [0.75, 'Three quarters'], [0.5, 'Half as dense'], [0.25, 'A quarter']];
const centreOf = (x) => (x.spacing && typeof x.radiusM === 'number' ? (x.spacing.kind === 'edge_gap_m' ? 2 * x.radiusM + x.spacing.valueM : x.spacing.valueM) : null);
const explicitSpacing = (x) => { const c = centreOf(x); return c !== null && Math.abs(c - 2 * x.radiusM) > 1e-6 ? c : null; };

const edit = {
  isLocal(mixId) { const m = this.s.mix(mixId); return !!(m && m.copiedFrom && LOCAL_RE.test(m.name)); },
  // the values of a placement, as text fields: what stands now
  editStart(asgId) {
    const P = this.P, a = P.plan.get(asgId), src = a ? this.s.mix(a.mixId) : null, r = a ? P.result(a.id) : null; if (!a || !src) return; if (this.refine) { this.toast('Apply or discard the trial first.', 'warn'); return; }
    const m = {}; for (const x of src.members.filter(hasShare)) m[x.id] = { spread: typeof x.radiusM === 'number' && x.radiusM > 0 ? String(r3(x.radiusM * 2)) : '', spacing: explicitSpacing(x) !== null ? String(r3(explicitSpacing(x))) : '', share: x.proportion && x.proportion.intent === 'cover' ? String(Math.round(x.proportion.value * 1000) / 10) : '' };
    const g = r && r.geometry && r.geometry.grid ? r.geometry.grid : null;
    this.edit = { asgId, m, density: String((a.options && a.options.packingRatio) || 1), grid: a.pattern === 'points' && g ? String(r3(g.spacingM)) : '' };
    this.swap = null; this.plantId = null; this.issue = null; this.asgId = asgId; this.bedId = a.bedIds[0]; this.ui.refresh();
  },
  // the members of the placement's mix with the values typed, for the estimate and the table
  editRows(E = this.edit) {
    const a = this.P.plan.get(E.asgId), src = this.s.mix(a.mixId), st = this.styles(a.mixId);
    return src.members.filter(hasShare).map((x) => { const v = E.m[x.id] || {}, sp = num(v.spread), sc = num(v.spacing), sh = num(v.share), plant = this.s.store.plant(x.plantId) || {}, cover = !!(x.proportion && x.proportion.intent === 'cover'), s = st.get(x.id) || {};
      return { id: x.id, x, name: s.common || short(s.latin || x.plantName || x.plantId), color: s.color || '#9aa893', spreadM: sp > 0 ? sp : null, spacingM: sc > 0 ? sc : null, cover, share: cover ? (sh !== null && sh >= 0 ? sh / 100 : x.proportion.value) : x.weight,
        layer: layerOf({ growthForm: plant.growthForm, heightM: x.heightM }), was: { spreadM: typeof x.radiusM === 'number' ? x.radiusM * 2 : null, spacingM: explicitSpacing(x), share: cover ? x.proportion.value : null } }; });
  },
  editEstimate(E = this.edit) {
    const a = this.P.plan.get(E.asgId), r = this.P.result(a.id), g = r && r.geometry && r.geometry.grid ? r.geometry.grid : null;
    return estimatePlacement({ kind: a.pattern, areaM2: a.pattern === 'row' ? null : a.areaM2, lengthM: a.pattern === 'row' ? a.line.lengthM : null, members: this.editRows(E), packingRatio: num(E.density) || 1, gridM: num(E.grid), layout: (g && g.layout) || 'square' });
  },
  // one line that says what a placement would come to; shared with the values review before a first placement
  estimateHtml(est, { now = null, open = 0, ground = null } = {}) {
    const head = `<div class="eyebrow">ESTIMATE · BEFORE PLACING${ground ? ' · ' + esc(ground) : ''}</div>`;
    if (!est.ok) return `<div class="estimate" data-cmp-estimate="open">${head}<p class="small" data-cmp-estopen>${open || est.missing.length ? `${plural(open || est.missing.length, 'spread')} still open: a count, a density and a cover follow as soon as ${(open || est.missing.length) === 1 ? 'it is' : 'they are'} decided.` : 'Not enough is stated to estimate a count.'}</p></div>`;
    const dens = est.perM2 !== null ? [est.perM2 >= 10 ? String(Math.round(est.perM2)) : f1(est.perM2), 'per m²'] : est.perM !== undefined ? [f1(est.perM), 'per metre'] : ['', ''], sp = est.byMember.map((b) => b.spacingM).filter((v) => v > 0), lo = sp.length ? Math.min(...sp) : null, hi = sp.length ? Math.max(...sp) : null;
    const lay = est.layers.filter((L) => L.layer !== 'all').map((L) => `${LAYER_WORD[L.layer] || 'one plane'} ${pc(L.coverShare)}`).join(' · ') || (est.layers[0] && !est.overlap ? `crowns ${pc(est.layers[0].coverShare)} of the ground` : '');
    return `<div class="estimate${est.dense ? ' dense' : ''}" data-cmp-estimate="${est.count}">${head}<div class="estrow"><div><b data-cmp-estcount>${est.count.toLocaleString('en')}</b><span class="small">plants, about</span></div><div><b data-cmp-estdensity>${esc(dens[0])}</b><span class="small">${esc(dens[1])}</span></div>${lo !== null ? `<div><b data-cmp-estspacing>${lo === hi ? f2(lo) : f2(lo) + '–' + f2(hi)}</b><span class="small">m centre to centre</span></div>` : ''}${now !== null ? `<div><b>${now.toLocaleString('en')}</b><span class="small">placed now</span></div>` : ''}</div>${lay ? `<p class="small" data-cmp-estcover>Cover: ${esc(lay)}.</p>` : ''}${est.overlap ? '<p class="small warn">A spread is wider than the grid: neighbouring crowns overlap.</p>' : ''}${est.dense ? `<p class="small warn" data-cmp-dense>More than ${DENSE_PER_M2} plants per m², about ${f2(Math.sqrt(1 / est.perM2))} m apart. The count follows 1 ÷ spread²: a wider spread, a wider spacing or a lower density brings it down.</p>` : ''}<p class="minor">${open ? `${plural(open, 'spread')} still open. ` : ''}${esc(est.note)}</p></div>`;
  },
  editPanel() {
    const E = this.edit, P = this.P, a = E ? P.plan.get(E.asgId) : null, r = a ? P.result(a.id) : null; if (!a || !r) { this.edit = null; return this.inspPlanting(); }
    const rows = this.editRows(E), est = this.editEstimate(E), area = a.pattern === 'area_fill', pts = a.pattern === 'points', cover = rows.some((x) => x.cover), tot = rows.filter((x) => x.cover).reduce((s, x) => s + x.share, 0), byId = new Map(est.byMember.map((b) => [b.id, b]));
    const inp = (id, field, val, ph, label) => `<input type="text" inputmode="decimal" class="edin" value="${esc(val)}" placeholder="${esc(ph)}" data-change="editSet" data-member="${esc(id)}" data-field="${field}" aria-label="${esc(label)}">`;
    const body = rows.map((x) => { const v = E.m[x.id], b = byId.get(x.id); return `<tr data-cmp-editrow="${esc(x.id)}"><td><i class="dot" style="background:${x.color}"></i>${esc(x.name)}${x.layer ? `<span class="lay">${esc(LAYER_WORD[x.layer])}</span>` : ''}</td><td>${inp(x.id, 'spread', v.spread, '–', `Spread of ${x.name}, metres`)}</td>${pts ? '' : `<td>${inp(x.id, 'spacing', v.spacing, x.spreadM ? f2(x.spreadM) : '–', `Spacing of ${x.name}, centre to centre, metres`)}</td>`}${cover ? `<td>${x.cover ? inp(x.id, 'share', v.share, '', `Ground share of ${x.name}, per cent`) : ''}</td>` : ''}<td class="n">${b ? b.count.toLocaleString('en') : '–'}</td></tr>`; }).join('');
    const dens = area ? `<label class="edline"><span>Density</span><select data-change="editSet" data-field="density" data-cmp-editdensity>${DENSITIES.map(([v, t]) => `<option value="${v}" ${Math.abs(v - (num(E.density) || 1)) < 1e-6 ? 'selected' : ''}>${Math.round(v * 100)} % · ${t}</option>`).join('')}</select></label>` : '';
    const grid = pts ? `<label class="edline"><span>Grid spacing</span><span class="numfield"><input type="text" inputmode="decimal" class="edin" value="${esc(E.grid)}" data-change="editSet" data-field="grid" data-cmp-editgrid aria-label="Grid spacing, metres"><i>m</i></span></label>` : '';
    return `<div class="section edit" data-cmp-edit="${esc(a.id)}"><button class="link" data-act="editBack">← Back</button><div class="eyebrow" style="margin-top:12px">EDIT · THIS PLACEMENT ONLY</div><h2>${esc(short(a.mixName))}</h2><p class="minor">${esc(P.targetLabel(a))} · ${a.pattern === 'row' ? f1(a.line.lengthM) + ' m line' : f1(a.areaM2) + ' m²'} · ${esc(KIND_WORD[a.pattern] || a.pattern)}. My Palette keeps the mix as it is.</p>
<table class="ptable edt"><thead><tr><th>Plant</th><th title="The full width of one plant">Spread m</th>${pts ? '' : '<th title="Centre to centre. Empty: the plants touch (spacing = spread)">Spacing m</th>'}${cover ? '<th title="Share of the ground">Share %</th>' : ''}<th class="n" title="Estimated count">≈</th></tr></thead><tbody>${body}</tbody></table>
${cover && Math.abs(tot - 1) > 0.005 ? `<p class="small" data-cmp-editshares>The shares add up to ${pc(tot)}; the ones you did not change are scaled so that they make 100 %.</p>` : ''}${dens}${grid}
${this.estimateHtml(est, { now: r.plants.length })}
<div class="inline"><button class="primary" data-act="editTry" data-cmp-edittry>Try these values</button><button data-act="editBack">Cancel</button></div><p class="minor">Shown beside the design first. Other placements and locked plants are not changed.</p></div>`;
  },
  // the edit as a trial beside the design
  editTry() {
    const E = this.edit, P = this.P, s = this.s, a = E ? P.plan.get(E.asgId) : null, src = a ? s.mix(a.mixId) : null; if (!a || !src) return;
    const rows = this.editRows(E), where = P.targetLabel(a), ops = [], changed = new Set(); let sharesChanged = false;
    for (const x of rows) { const v = E.m[x.id];
      if (x.spreadM !== null && (x.was.spreadM === null || Math.abs(x.spreadM - x.was.spreadM) > 1e-6)) { ops.push({ type: 'set_parameter', memberId: x.id, field: 'radiusM', value: r3(x.spreadM / 2), note: `half of a spread of ${x.spreadM} m stated for ${where} in Composition; a design choice for this placement, not a plant fact` }); changed.add(x.id); }
      if (String(v.spacing).trim() === '' ? x.was.spacingM !== null : x.spacingM !== null && (x.was.spacingM === null || Math.abs(x.spacingM - x.was.spacingM) > 1e-6)) { const sp = x.spreadM || x.was.spreadM; ops.push({ type: 'set_parameter', memberId: x.id, field: 'spacing', value: x.spacingM !== null ? { kind: 'center_to_center_m', valueM: r3(x.spacingM) } : { kind: 'edge_gap_m', valueM: 0 }, note: x.spacingM !== null ? `${x.spacingM} m centre to centre, stated for ${where} in Composition` : `plants touch (spacing = spread${sp ? ' ' + sp + ' m' : ''}), stated for ${where} in Composition` }); changed.add(x.id); }
      if (x.cover && Math.abs(x.share - x.was.share) > 0.0005) sharesChanged = true; }
    if (sharesChanged) { const fixed = rows.filter((x) => x.cover && Math.abs(x.share - x.was.share) > 0.0005), free = rows.filter((x) => x.cover && !fixed.includes(x)), f = fixed.reduce((t, x) => t + x.share, 0), o = free.reduce((t, x) => t + x.share, 0), all = rows.filter((x) => x.cover).reduce((t, x) => t + x.share, 0);
      const k = free.length && f < 1 && o > 0 ? (1 - f) / o : null; for (const x of rows.filter((q) => q.cover)) { const nv = Math.round((k !== null ? (fixed.includes(x) ? x.share : x.share * k) : x.share / all) * 10000) / 10000; if (Math.abs(nv - x.was.share) > 0.00005) ops.push({ type: 'set_cover_share', memberId: x.id, coverShare: nv, note: `ground share stated for ${where} in Composition` }); } }
    const dNow = (a.options && a.options.packingRatio) || 1, d = num(E.density) || 1, options = Math.abs(d - dNow) > 1e-6 ? { packingRatio: d } : null, r = P.result(a.id), gNow = r && r.geometry && r.geometry.grid ? r.geometry.grid.spacingM : null, g = num(E.grid), gridSpacingM = a.pattern === 'points' && g > 0 && (gNow === null || Math.abs(g - gNow) > 1e-6) ? r3(g) : null;
    if (!ops.length && !options && gridSpacingM === null) { this.toast('No value was changed.', 'warn'); return; }
    let variantId = null, name = null;
    if (ops.length) { const base = `${short(src.name.replace(LOCAL_RE, ''))} (edited in ${short(where)})`, taken = new Set(s.mixes.map((x) => x.name)); name = base; let k = 2; while (taken.has(name)) name = `${base} ${k++}`; let v = null;
      try { v = s.duplicate(src.id, name); s.apply({ label: `values for ${where}`, mixId: v.id, expectRevision: v.revision, edit: ops.length > 1 ? { type: 'batch', ops } : ops[0] }); if (this.mixTurns(v.id, { propose: true, confirm: true }) < 0) throw new MixError('NOT_READY', 'the values could not be recorded'); this.ui.mix.save(); this.sync(); variantId = v.id; }
      catch (e) { if (!(e instanceof MixError)) throw e; if (v) { try { s.remove(v.id); this.ui.mix.save(); this.sync(); } catch { /* nothing to take back */ } } this.toast('These values cannot be used: ' + e.message, 'warn'); return; } }
    const ids = [...changed], resolveAll = sharesChanged || !!options || gridSpacingM !== null, what = [changed.size ? `${plural(changed.size, 'plant')} resized or respaced` : '', sharesChanged ? 'shares' : '', options ? `density ${Math.round(d * 100)} %` : '', gridSpacingM !== null ? `grid ${f2(gridSpacingM)} m` : ''].filter(Boolean).join(', ');
    this.holdLayerLocks(); this.trialView = 'trial'; let pv = null;
    try { pv = P.previewReplace(a.id, variantId || a.mixId, ids, { label: `change values in ${where} (${what})`, options, gridSpacingM, resolveAll }); } catch (e) { if (!(e instanceof PlaceError)) throw e; pv = { ok: false, id: a.id, note: e.message, reasons: [e.message] }; }
    this.refine = { id: a.id, drawing: false, pts: [], within: null, preview: pv, swap: { asgId: a.id, edit: true, variantId, oldName: short(a.mixName), newName: what, values: E } }; this.edit = null;
    if (!pv.ok) this.toast('This cannot be applied: ' + (pv.note || (pv.reasons || []).join('; ')), 'warn'); this.ui.refresh();
  },
  editApply() {
    const R = this.refine, pv = R && R.preview, W = R && R.swap; if (!pv || !pv.ok || !W) return; this.refine = null; this.trialView = 'trial';
    const r = this.act(() => this.P.commitRefine(pv), `Values changed: ${W.newName} · Undo available`); if (r) { this._styles.clear(); this.swapSweep(); if (this.syncLayerState) this.syncLayerState(); this.ui.project.note('composition', `values changed in ${this.P.targetLabel(this.P.plan.get(pv.id))}: ${W.newName}`); this.ui.refresh(); }
  },
  // back from the trial to the fields, with what was typed
  editAgain() { const W = this.refine && this.refine.swap; if (!W || !W.edit) return; this.refine = null; this.swapDrop(W.variantId); this.trialView = 'trial'; if (W.values) { this.edit = W.values; this.ui.refresh(); } else this.editStart(W.asgId); },
  editRun(act, d) {
    switch (act) {
      case 'editAsg': this.editStart(d.id || this.asgId); return true;
      case 'editBack': this.edit = null; this.ui.refresh(); return true;
      case 'editSet': { const E = this.edit; if (!E) return true; if (d.member) { E.m[d.member] = E.m[d.member] || {}; E.m[d.member][d.field] = String(d.value ?? '').trim(); } else E[d.field] = String(d.value ?? '').trim(); this.ui.refresh(); return true; }
      case 'editTry': this.editTry(); return true;
      default: return false;
    }
  },
};

export function installEdit(C) { Object.assign(C.prototype, edit); }
