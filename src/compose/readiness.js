// Phase 04 · Composition · PLACEMENT READINESS in one place: what a mix still needs before the engine can place it, said
// by plant and in real values, and the short ways to settle it without leaving the stage.
//
// Nothing here is a second source of truth. Every value is read from the mix as Phase 03 holds it (the Mix Contract: a
// member's operational radius, height, spacing and the basis of each; the placement rules of the mix) and every change goes
// through the mix session's own interface, the one Customize uses:
//
//   planProvisionalParameters   what the engine's stated rules propose where a basis exists (spacing from the radius; an
//                               order and a grid for a line or a pattern). Read here to SHOW the proposal; applied only
//                               when the designer says so, and then recorded as proposed, not confirmed.
//   planConfirm                 everything proposed becomes the designer's choice. Never called without a click that says
//                               exactly that, with the values on the screen.
//   revalidate                  a mix checked against an earlier design is checked again against the design as it is.
//
// What no rule can propose (a radius no source records, a radius the sources disagree on) is named as missing and is filled
// in nowhere: that is completed in Intention & Mix, from knowledge. A trial shows the proposed VALUES, not field names.
//
// R3.1 · readiness is asked FOR A KIND (Area · Pattern · Row), the kind of the placement, never for "the arrangement of the
// mix". What a pattern or a row needs beyond the plants (a grid, an order) is read from the engine's own reader for that
// kind: the placement's statement, else the mix's, else DERIVED from what the mix holds and shown as derived, not stated.
import { PlaceError, ARRANGEMENT_NAME } from '../place/index.js';
import { MixError } from '../mix/util.js';
import { hasShare, memberOrderOf } from '../mix/shape.js';
import { UNCONFIRMED_KINDS } from '../mix/member.js';
import { section as mixSection } from '../mixui/forms.js';
import { esc, plural, short, FALLBACK, OPEN_STATES, KIND_WORD } from './shared.js';

const num = (v) => typeof v === 'number' && Number.isFinite(v);
const BASIS = { claim_derived: 'from the records', user_selected: 'your choice', provisional: 'proposed · not confirmed', model_proposed: 'model proposal · not confirmed', design_assumption: 'assumed · not confirmed', size_derived: 'derived from the size', derived: 'derived for this placement · not stated', unknown: '' };
const m2 = (v) => String(Math.round(v * 100) / 100);
const spacingWord = (s) => (s.gapM === null ? `${m2(s.centreM)} m centre to centre` : `${Math.abs(s.gapM) < 1e-9 ? 'plants touch' : s.gapM < 0 ? `plants overlap by ${m2(-s.gapM)} m` : `${m2(s.gapM)} m between plants`}${s.centreM !== null ? ` · ${m2(s.centreM)} m centre to centre` : ''}`);
// why an assignment is out of date, in the designer's words
const STALE_WORD = (t) => (/no longer exists/.test(t) ? 'its bed was removed' : /^bed .* changed/.test(t) ? 'its bed was changed in Spatial Design' : /site data/.test(t) ? 'the site data changed' : /conditions|condition field/.test(t) ? 'the conditions changed' : /classification rule/.test(t) ? 'the zones were classified anew' : /no longer in the palette/.test(t) ? 'its mix is no longer in My Palette' : /^mix .* changed/.test(t) ? 'its mix was edited' : /knowledge changed/.test(t) ? 'the plant knowledge changed' : /stale/.test(t) ? 'its mix was checked against an earlier design' : t);

const readiness = {
  staleWhy(reasons = []) { const w = [...new Set(reasons.map(STALE_WORD))]; return w.length ? w[0].charAt(0).toUpperCase() + w[0].slice(1) + (w.length > 1 ? `, and ${w.length - 1} more` : '') + '.' : 'Made against an earlier state of the design.'; },
  // what a placement needs of one mix: by plant, then the rules of the mix. Values as they are; proposals as the session's
  // own rule would make them; what stays missing after those proposals.
  params(mixId, kind = undefined, a = null) {
    const s = this.s, x0 = s.mix(mixId), m = this.mix(mixId); if (!x0 || !m) return null; let turn = null; try { turn = s.planProvisionalParameters(mixId); } catch (e) { if (!(e instanceof MixError)) throw e; }
    const ops = turn ? turn.edit.ops : [], pat = a ? a.pattern : kind === undefined ? (mixId === this.mixId && this.kind ? this.kind : this.kindWhen(m)) : kind, kindOf = (x, f) => ((x.parameterBasis || []).find((b) => b.field === f) || {}).kind || 'unknown', styles = this.styles(mixId), active = x0.members.filter(hasShare), rd = this.readiness(m, pat, a);
    const plants = active.map((x) => { const st = styles.get(x.id) || FALLBACK, r = num(x.radiusM) && x.radiusM > 0 ? x.radiusM : null, sp = x.spacing || null, op = ops.find((o) => o.type === 'set_parameter' && o.memberId === x.id && o.field === 'spacing');
      const gap = (v) => (v.kind === 'edge_gap_m' ? v.valueM : r !== null ? v.valueM - 2 * r : null), centre = (v) => (v.kind === 'edge_gap_m' ? (r !== null ? 2 * r + v.valueM : null) : v.valueM), pk = x.proportion ? (x.proportion.confirmed ? 'user_selected' : 'provisional') : kindOf(x, 'weight');
      return { id: x.id, name: st.common || short(st.latin || x.plantName || x.plantId), latin: st.latin || x.plantName || '', color: st.color, form: st.form, share: { v: st.share, kind: pk },
        radius: { v: r, kind: kindOf(x, 'radiusM'), choose: r === null && !!(x.sizeOptions && x.sizeOptions.radiusM) },
        spacing: pat === 'points' ? { na: true } : sp ? { gapM: gap(sp), centreM: centre(sp), kind: kindOf(x, 'spacing') } : op ? { proposed: true, gapM: gap(op.value), centreM: centre(op.value) } : { missing: true },
        height: { v: num(x.heightM) ? x.heightM : null, kind: kindOf(x, 'heightM') } }; });
    const rules = [], nameOf = (id) => (plants.find((p) => p.id === id) || {}).name || id, src = (v) => ({ kind: v.source === 'derived' ? 'derived' : v.source === 'assignment' ? 'user_selected' : v.basis || 'unknown', derived: v.source === 'derived', here: v.source === 'assignment' });
    if ((pat === 'row' || pat === 'points') && active.length > 1) { const o = rd.order, word = (v) => (v.kind === 'explicit' && v.memberIds ? 'repeating: ' + v.memberIds.map(nameOf).join(' → ') : 'each plant as often as its share, spread evenly'); rules.push({ label: 'Order of the plants', ...(o ? { text: word(o), ...src(o) } : { missing: true }) }); }
    if (pat === 'points') { const g = rd.grid, word = (v) => `${v.layout || 'square'} grid, ${m2(v.spacingM)} m between points`; rules.push({ label: 'Grid of the pattern', ...(g ? { text: word(g), ...src(g) } : { missing: true }) }); }
    // what would still block after the proposals, as the mix validation itself says it
    let left = rd.blockers.slice(); if (turn) { const pre = s.preview(turn); if (pre.ok && pre.mix) left = (pre.mix.after.validation.ruleBlockers || []).slice(); }
    const other = left.filter((t) => !/radius|spacing/i.test(t)).map((t) => { const k = /^(\S+) \((.+?)\): (.+)$/.exec(t); return k ? `${nameOf(k[1])}: ${k[3]}` : t; });
    const proposed = plants.some((p) => p.spacing.proposed), derived = rules.some((r) => r.derived), unconfirmed = derived || plants.some((p) => UNCONFIRMED_KINDS.includes(p.radius.kind) || UNCONFIRMED_KINDS.includes(p.spacing.kind) || UNCONFIRMED_KINDS.includes(p.share.kind)) || rules.some((r) => UNCONFIRMED_KINDS.includes(r.kind)) || (rd.provisional || []).length > 0;
    return { mixId, pattern: pat, plants, rules, other, proposed, derived, unconfirmed, missing: left.length > 0, state: rd.state, stale: rd.state === 'stale' };
  },
  // the same, as one short line by plant (for the inspector)
  paramLines(R) { const L = []; for (const p of R.plants) { const w = [p.radius.v === null ? (p.radius.choose ? 'radius: the sources differ, choose one' : 'radius not on record') : '', p.spacing.missing ? 'spacing not chosen' : p.spacing.proposed ? `spacing proposed (${spacingWord(p.spacing)})` : UNCONFIRMED_KINDS.includes(p.spacing.kind) ? 'spacing not confirmed' : ''].filter(Boolean); if (w.length) L.push(`<li><b>${esc(p.name)}</b> · ${esc(w.join('; '))}</li>`); }
    for (const r of R.rules) if (r.missing || r.derived || UNCONFIRMED_KINDS.includes(r.kind)) L.push(`<li><b>${esc(r.label)}</b> · ${r.missing ? 'not set' : r.derived ? 'derived for this placement, not stated' : 'not confirmed'}</li>`); for (const t of R.other) L.push(`<li>${esc(t)}</li>`); return L.length ? `<ul class="plist">${L.join('')}</ul>` : ''; },
  // the note under the mix in hand: is it ready, and if not, what by plant, and the one button that settles it
  readyCallout(m, rd) {
    if (rd.state === 'nokind') return `<div class="callout warn" data-cmp-ready="nokind"><strong>Choose how it is placed</strong><p>Area, Pattern or Row. None is assumed.</p></div>`;
    if (rd.state === 'validated_input') return `<p class="small ok" data-cmp-ready="validated_input">Ready to place as ${esc(KIND_WORD[rd.kind] || 'this kind')}.</p>`;
    if (rd.state === 'stale') return `<div class="callout warn" data-cmp-mixstale data-cmp-ready="stale"><strong>Checked against an earlier design</strong><p>The beds or the knowledge changed after this mix was checked. Checking it again changes nothing in the mix.</p><button class="btn-sm" data-act="mixRecheck" data-mix="${m.id}" data-cmp-mixrecheck>Re-check this mix</button></div>`;
    const R = this.params(m.id), lines = R ? this.paramLines(R) : '';
    if (rd.state === 'unsupported') return `<div class="callout warn" data-cmp-ready="unsupported"><strong>This cannot be placed</strong><p>${esc((rd.blockers || [])[0] || '')}</p></div>`;
    if (rd.state === 'provisional') return `<div class="callout warn" data-cmp-provisional data-cmp-ready="provisional"><strong>${(rd.derived || []).length ? 'Derived or proposed, not stated' : 'Values proposed, not confirmed'}</strong>${lines}<p>A bed you plant is saved; its plants appear as a trial, or after the values are stated or confirmed.</p><button class="btn-sm" data-act="params" data-mix="${m.id}" data-cmp-review>Review and confirm…</button></div>`;
    return `<div class="callout warn" data-cmp-needs data-cmp-ready="concept"><strong>As ${esc(KIND_WORD[rd.kind] || 'this kind')}: values to settle first</strong>${lines}<p>A bed you plant is saved without plants until these are settled.</p><button class="btn-sm" data-act="params" data-mix="${m.id}" data-cmp-review>Review parameters…</button></div>`;
  },
  paramTable(R) {
    const cell = (cls, main, sub) => `<td class="${cls}">${main}${sub ? `<small>${esc(sub)}</small>` : ''}</td>`, unc = (k) => UNCONFIRMED_KINDS.includes(k);
    const rows = R.plants.map((p) => `<tr data-cmp-prow="${esc(p.id)}"><td><span class="pname"><i class="dot" style="background:${p.color}"></i><span><b>${esc(p.name)}</b>${p.latin && short(p.latin) !== p.name ? `<small class="latin">${esc(short(p.latin))}</small>` : ''}</span></span></td>${cell(unc(p.share.kind) ? 'prop' : '', Math.round(p.share.v * 100) + ' %', unc(p.share.kind) ? 'not confirmed' : '')}${p.radius.v === null ? cell('miss', p.radius.choose ? 'Sources differ' : 'Not on record', p.radius.choose ? 'choose one recorded value in Intention & Mix' : 'add a spread in Intention & Mix') : cell(unc(p.radius.kind) ? 'prop' : '', m2(p.radius.v) + ' m', BASIS[p.radius.kind])}${p.spacing.na ? cell('na', '—', 'set by the grid') : p.spacing.missing ? cell('miss', 'Not chosen', p.radius.v === null ? 'follows from the radius' : '') : p.spacing.proposed ? cell('prop', esc(spacingWord(p.spacing)), 'proposed now · not applied yet') : cell(unc(p.spacing.kind) ? 'prop' : '', esc(spacingWord(p.spacing)), BASIS[p.spacing.kind])}${p.height.v === null ? cell('na', 'Not on record', 'footprint only in Axo') : cell('', m2(p.height.v) + ' m', BASIS[p.height.kind])}</tr>`).join('');
    const rules = R.rules.map((r) => `<tr><td colspan="2"><b>${esc(r.label)}</b></td><td colspan="3" class="${r.missing ? 'miss' : r.derived || unc(r.kind) ? 'prop' : ''}" data-cmp-rule="${r.missing ? 'missing' : r.derived ? 'derived' : r.here ? 'stated' : 'mix'}">${r.missing ? 'Not set' : esc(r.text)}<small>${r.missing ? '' : r.here ? 'stated for this placement' : esc(BASIS[r.kind] || '')}</small></td></tr>`).join('');
    return `<table class="ptable" data-cmp-ptable><thead><tr><th>Plant</th><th>Share</th><th>Radius</th><th>Spacing</th><th>Height</th></tr></thead><tbody>${rows}${rules}</tbody></table>${R.other.length ? `<div class="callout warn"><strong>Also needed</strong>${R.other.map((t) => `<p>${esc(t)}</p>`).join('')}</div>` : ''}`;
  },
  // ONE dialog for a mix: what it is, what it needs by plant, and what can be done about it here. asgId: opened for one assignment.
  paramsDialog(mixId, asgId = null, { info = false } = {}) {
    const P = this.P, a = asgId ? P.plan.get(asgId) : null, R = this.params(mixId, a ? a.pattern : undefined, a), m = this.mix(mixId); if (!R || !m) return; const st = a ? this.state(a.id) : null, mine = P.plan.list.filter((x) => x.mixId === mixId), pat = R.pattern, M = this.styles(mixId).scene, kindWord = pat ? `As ${KIND_WORD[pat]}` : 'No kind chosen yet';
    const settle = !R.missing && (R.proposed || R.unconfirmed), ready = R.state === 'validated_input';
    const lead = R.stale ? 'This mix was checked against an earlier state of the design. Re-check it first; the values below are as it holds them.' : R.missing ? 'Some sizes this mix needs are not there, and nothing on record gives a basis to propose them. They are completed in Intention &amp; Mix, from knowledge; nothing is filled in here.' : R.proposed ? 'Sizes come from the records of each plant. Where the mix has not chosen a value yet, the stated rule of the mix engine proposes one. It is shown below and applied only if you choose so.' : R.derived ? 'Every number is there. An order or a grid was derived for this kind from what the mix holds: it is not stated yet. State it for the placement, or try it.' : R.unconfirmed ? 'Every number this mix needs is there. Some were proposed and are not confirmed yet.' : 'Every number this mix needs is there and confirmed.';
    const note = this.mixNote(m), head = `${info ? `<div class="mixabout"><div class="selected-tag">${esc(kindWord)} · ${plural(R.plants.length, 'plant')}${m.name !== short(m.name) ? ` · ${esc(m.name)}` : ''}</div>${note ? `<p class="minor">${esc(note)}</p>` : ''}${M ? `<div class="mixfig">${this.swatch(m, 'big')}${mixSection(M, { cls: 'mixsec' })}</div><p class="small">Concept drawings of the mix (Intention &amp; Mix). Positions and numbers exist only where it is placed.</p>` : ''}</div>` : `<div class="selected-tag" data-cmp-pkind="${pat || ''}">${esc(kindWord)}${a ? ' · this placement' : ''}</div>`}<p class="minor" data-cmp-plead>${pat ? lead : 'How a mix is placed (Area, Pattern or Row) is chosen in Composition, for each placement. The values of the plants are below; what a kind needs beyond them is shown once it is chosen.'}</p>`;
    const foot = R.missing || ready || R.stale ? '' : `<div class="callout ${a && OPEN_STATES.includes(st.state) ? 'warn' : ''}"><strong>Confirm, or try</strong><p>Confirming makes these values your design choice for this mix. It verifies nothing about the site: the recorded fit of each plant stays as it is.${a ? ' A trial shows what the proposed values give: it is marked on the plan, listed apart in the schedule and counted in no total.' : ''}</p></div>`;
    const actions = [{ label: 'Open in Intention & Mix', act: 'stage', data: { stage: 'mix', mix: mixId } }];
    if (a && R.derived && !R.missing && !R.stale) actions.push({ label: 'State the derived values here', act: 'confirmHere', data: { id: asgId } });
    if (R.stale) actions.push({ label: 'Re-check this mix', act: 'mixRecheck', data: { mix: mixId }, primary: true });
    else if (settle) { if (a && (OPEN_STATES.includes(st.state) || st.state === 'stale')) actions.push({ label: 'Place as a trial', act: 'trialYes', data: { id: asgId } }); else if (!a && R.proposed) actions.push({ label: 'Use proposed values', act: 'paramsUse', data: { mix: mixId } });
      actions.push({ label: mine.length ? `Confirm and place (${mine.length})` : 'Confirm values', act: 'paramsConfirm', data: { mix: mixId }, primary: true }); }
    else if (info && this.mixId !== mixId) actions.push({ label: 'Pick up this mix', act: 'mix', data: { id: mixId }, primary: true });
    this.ask(info ? short(m.name) : `Placement parameters · ${short(m.name)}`, `<div data-cmp-params="${mixId}" data-state="${R.state}" data-kind="${pat || ''}">${head}${this.paramTable(R)}${foot}</div>`, actions, { cancel: 'Close', wide: true });
  },
  // apply the session's own turns to a mix: its proposals, and (only on the designer's word) their confirmation. -> turns applied, -1 on refusal
  mixTurns(mixId, { propose = true, confirm = false } = {}) {
    const s = this.s, skip = (e) => { if (!(e instanceof MixError) || e.code !== 'NO_CHANGE') throw e; }; let n = 0;
    try { if (propose) { try { s.apply(s.planProvisionalParameters(mixId)); n++; } catch (e) { skip(e); } } if (confirm) { try { s.apply(s.planConfirm(mixId)); n++; } catch (e) { skip(e); } } }
    catch (e) { if (!(e instanceof MixError)) throw e; this.toast(e.message, 'warn'); return -1; }
    if (n) { this.ui.mix.save(); this.sync(); } return n;
  },
  // every assignment of a mix that holds no current placement is pointed at the mix as it is now and placed. -> { done, failed }
  placeAll(ids, { trialId = null } = {}) {
    const P = this.P, done = [], failed = []; this.holdLayerLocks();      // a locked layer is kept through a re-check
    for (const id of ids) { const a = P.plan.get(id); if (!a) continue; try { const rv = P.revalidate(id); for (const n of (rv && rv.notes) || []) if (n.kind === 'resettled') this.toast(n.note, 'warn'); if (id === trialId && P.stateOf(id).state === 'provisional') P.setOptions(id, { trial: true }, 'place as a trial'); done.push(id); } catch (e) { if (!(e instanceof PlaceError)) throw e; failed.push({ id, mix: a.mixName, why: e.message }); } }
    this.save(); return { done, failed };
  },
  // the assignments of a mix that hold no current placement (after a change of the mix: all of them)
  notCurrent(mixId) { const P = this.P; return P.plan.list.filter((a) => a.mixId === mixId && !['placed', 'trial', 'empty'].includes(P.stateOf(a.id).state)).map((a) => a.id); },
  paramsUse(mixId) { this.closeModal(); const n = this.mixTurns(mixId, { propose: true }); if (n < 0) return; const ids = this.notCurrent(mixId); if (ids.length) this.placeAll(ids); this.toast(n ? 'Proposed values recorded for this mix · not confirmed. Its beds can be placed as a trial.' : 'Nothing was left to propose.'); this.ui.refresh(); },
  paramsConfirm(mixId) {
    this.closeModal(); const n = this.mixTurns(mixId, { propose: true, confirm: true }); if (n < 0) return; const P = this.P, ids = this.notCurrent(mixId), r = ids.length ? this.placeAll(ids) : { done: [], failed: [] }, plants = r.done.reduce((k, id) => k + (P.stateOf(id).plants || 0), 0);
    if (r.failed.length) this.toast(`Values confirmed. ${r.failed.length} could not be placed: ${r.failed[0].why}`, 'warn'); else this.toast(ids.length ? `Values confirmed · ${plural(r.done.length, 'assignment')} placed · ${plural(plants, 'plant')}` : 'Values confirmed: this mix is ready to place.'); this.ui.refresh();
  },
  trialYes(id) {
    this.closeModal(); const P = this.P, a = P.plan.get(id); if (!a) return; const n = this.mixTurns(a.mixId, { propose: true }); if (n < 0) return;
    try { if (P.stateOf(id).state !== 'provisional') P.revalidate(id); if (P.stateOf(id).state === 'provisional') P.setOptions(id, { trial: true }, 'place as a trial'); } catch (e) { if (!(e instanceof PlaceError)) throw e; this.toast(e.message, 'warn'); this.ui.refresh(); return; }
    this.save(); const st = P.stateOf(id); this.asgId = id; const imp = st.state === 'trial' ? P.trialImpact(id) : null; this.toast(st.state === 'trial' ? `Placed as a trial · ${plural(st.plants, 'plant')} · counted in no total · the committed design is unchanged${imp && imp.wouldDisplace ? ` · confirming would take ${plural(imp.wouldDisplace, 'plant')} out of ${imp.byAssignment.map((b) => short(b.mix)).join(', ')}` : ''}` : 'It could not be placed as a trial: see the inspector.', st.state === 'trial' ? 'info' : 'warn'); this.ui.refresh();
  },
  mixRecheck(mixId) { this.closeModal(); const s = this.s; try { s.revalidate(mixId); } catch (e) { if (!(e instanceof MixError)) throw e; this.toast(e.message, 'warn'); return; } this.ui.mix.save(); this.sync(); const rd = this.readiness(this.mix(mixId)); this.toast(rd && rd.ready ? 'Re-checked against the design as it is now.' : 'Re-checked. It still needs parameters before it can be placed.', rd && rd.ready ? 'info' : 'warn'); this.ui.refresh(); },

  // ---------------------------------------------------------------- out of date: one list, one step
  // the assignments that wait for the designer: out of date, or held back by a mix that has since become ready
  waiting() { const P = this.P; return P.plan.list.map((a) => ({ a, st: P.stateOf(a.id) })).filter(({ a, st }) => st.state === 'stale' || (st.state === 'blocked' && ((st.reasons || []).some((t) => /stale/.test(t)) || (this.readiness(this.mix(a.mixId), a.pattern, a) || {}).ready))); },
  recheckDialog() {
    const W = this.waiting(); if (!W.length) return; const P = this.P;
    this.ask(`Re-check ${plural(W.length, 'assignment')}`, `<p class="minor">These were made against an earlier state of the design or of a mix. Their last plants stay on the plan, faint, and are in no total until they are checked again.</p><table class="ptable" data-cmp-rechecklist><thead><tr><th>Mix</th><th>Where</th><th>Why</th><th class="num">Last result</th></tr></thead><tbody>${W.map(({ a, st }) => `<tr data-asg="${a.id}"><td><b>${esc(short(a.mixName))}</b></td><td>${esc(P.targetLabel(a))}</td><td>${esc(st.state === 'stale' ? this.staleWhy(st.reasons) : 'Its mix is ready now.')}</td><td class="num">${st.plants ? plural(st.plants, 'plant') : '—'}</td></tr>`).join('')}</tbody></table><div class="callout"><strong>What re-checking does</strong><p>Each mix is checked against the beds as they are now (nothing of the mix changes), and each assignment is placed again on the current outline. Plants you kept by hand stay where they still pass. Undo takes each step back.</p></div>`,
      [{ label: `Re-check and place again (${W.length})`, act: 'recheckYes', data: { ids: W.map((w) => w.a.id).join(',') }, primary: true }], { wide: true });
  },
  // the re-check itself: the stale mixes involved are validated again by the mix session, then each assignment is placed again
  recheck(ids) {
    this.closeModal(); const P = this.P, s = this.s, list = ids.map((id) => P.plan.get(id)).filter(Boolean); let re = 0;
    for (const id of new Set(list.map((a) => a.mixId))) { const x = s.mixes.find((k) => k.id === id); if (x && x.validation && x.validation.readiness === 'stale') { try { s.revalidate(id); re++; } catch (e) { if (!(e instanceof MixError)) throw e; } } }
    if (re) { this.ui.mix.save(); this.sync(); }
    const r = this.placeAll(list.map((a) => a.id)), open = r.done.filter((id) => OPEN_STATES.includes(P.stateOf(id).state)), plants = r.done.reduce((k, id) => k + (P.stateOf(id).plants || 0), 0);
    if (r.failed.length) this.toast(`${r.failed[0].mix} could not be re-checked: ${r.failed[0].why}`, 'warn'); else if (open.length) this.toast(`Re-checked. ${plural(open.length, 'assignment')} still ${open.length === 1 ? 'needs' : 'need'} parameters: see the inspector.`, 'warn'); else this.toast(`Re-checked on the current design · ${plural(r.done.length, 'assignment')} · ${plural(plants, 'plant')}`);
    this.ui.refresh(); return r;
  },
};
export function installReadiness(C) { for (const [k, fn] of Object.entries(readiness)) C.prototype[k] = fn; }
