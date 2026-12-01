// Phase 04 · COMPOSITION PROJECT: the assignments of one design together with the plants that were actually placed for them.
//
// The engine (index.js) solves; this file keeps what was solved. One project holds
//
//   assignments   which saved mix was applied to which real geometry (assignment.js)
//   results       per assignment, the placement result as it was computed: every plant with its coordinates
//   locks         the plants the designer said to keep where they are
//
// and changes the three TOGETHER: one step of undo takes back assignments, results and locks as one.
//
// WHAT IS SOLVED AGAIN, AND WHAT IS LEFT ALONE. A result is a record, not a view: it is not recomputed because the page
// was reloaded, a camera moved, a file was imported or another stage was visited. An assignment is solved when it is applied,
// when the designer changes it (trial, continue, re-check) or refines it, and when something solved BEFORE it in the solving
// order now stands in its way (a row laid over a fill): then only the plants in the way go, the others stay where they are,
// and the gaps are filled. A plant that is locked stands for everyone: a later row leaves a gap rather than take its place.
//
// STALE. When the bed, the conditions, the knowledge or the mix an assignment was made against has moved, the assignment is
// stale. Its last result stays on the plan, marked, and is counted in no schedule. Nothing is re-aimed in silence: the
// designer re-checks it (revalidate), and only then is it placed again on what is there now.
//
// EDITS OF ONE PLANT. Only for an area fill: there a position is the solver's choice among many, so another one that passes
// the same tests is as good. In a point pattern and a row the position IS the pattern or the order; moving one plant would
// break what the mix asks for, so it is not offered. A move is tested like any position of the solver (outline, kept
// elements, trunks, conditions, every other plant) and refused with the reason when it fails; nothing is nudged to fit.
// After every edit the independent check (verify.js) runs over the whole design, and an edit that does not pass is undone.
import { PlaceError, r4, hashText, DiscIndex, partAt, areaMP, requiredDistance } from './geometry.js';
import { makeContext, checkPosition, plantOut, checkLine, REASONS, STORE_TOL } from './solvers.js';
import { staleness, resolveTarget, fingerprintFor, SOLVE_ORDER } from './assignment.js';
import { fitChecker } from './environment.js';
import { verifyPlacement } from './verify.js';
import { createPlacementEngine, plantsOf, rulesFor, PLACEMENT_ENGINE } from './index.js';
import { intersection, difference, toMP, clean } from '../design/geomops.js';

export const COMPOSITION_DOC = { schema: 'planting-intelligence/composition', schemaVersion: '1.0.0' };
export const ARRANGEMENT_NAME = { area_fill: 'Area fill', points: 'Pattern fill', row: 'Linear planting' };
const clone = (v) => JSON.parse(JSON.stringify(v));
const MIN_M2 = 1e-4, UNDO_MAX = 40;
const keyOf = (a) => hashText(JSON.stringify([a.mixId, a.mixRevision, a.pattern, a.target || null, a.line || null, a.points || null, a.region || null, a.seed, a.options]));

export class CompositionProject {
  constructor({ out, palette, siteDoc = null, clock = null }) {
    this.E = createPlacementEngine({ out, palette, siteDoc, clock });
    this.results = new Map(); this.locks = new Set(); this.undoStack = []; this.redoStack = []; this.rev = 0;
  }
  get plan() { return this.E.plan; }
  get out() { return this.E.out; }
  get palette() { return this.E.palette; }
  now() { return this.E.now(); }
  operations() { return this.E.operations(); }
  // a newer design or palette: nothing is solved and nothing is re-aimed. -> the stale assignments
  refresh({ out = this.E.out, palette = this.E.palette, siteDoc = null } = {}) { this.E.refresh({ out, palette, siteDoc }); this.rev++; return this.stale(); }
  stale() { return this.plan.list.map((a) => ({ id: a.id, ...staleness(a, this.E) })).filter((s) => s.stale); }

  // ---- one step: assignments, results and locks move together -----------------------------------------------------------------
  _snap() { return { plan: this.plan._snap(), results: new Map(this.results), locks: [...this.locks] }; }
  _restore(s) { this.plan._restore(s.plan); this.results = new Map(s.results); this.locks = new Set(s.locks); this.rev++; }
  _do(label, fn) { const before = this._snap(); try { const r = fn(); this.plan.undoStack.length = 0; this.plan.redoStack.length = 0; this.undoStack.push({ label, state: before }); if (this.undoStack.length > UNDO_MAX) this.undoStack.shift(); this.redoStack.length = 0; this.rev++; return r; } catch (e) { this._restore(before); throw e; } }
  undo() { const u = this.undoStack.pop(); if (!u) return null; this.redoStack.push({ label: u.label, state: this._snap() }); this._restore(u.state); return { undone: u.label }; }
  redo() { const u = this.redoStack.pop(); if (!u) return null; this.undoStack.push({ label: u.label, state: this._snap() }); this._restore(u.state); return { redone: u.label }; }

  // ---- reading ----------------------------------------------------------------------------------------------------------------
  result(id) { return this.results.get(id) || null; }
  // placed · trial · empty · blocked (numbers missing) · provisional (numbers not confirmed) · stale · unsolved
  stateOf(id) {
    const a = this.plan.get(id); if (!a) return { state: 'none' }; const r = this.results.get(id), st = staleness(a, this.E), n = r && r.ok ? r.plants.length : 0;
    if (st.stale) return { state: 'stale', reasons: st.reasons, plants: n };
    if (!r) return { state: 'unsolved', plants: 0 };
    if (!r.ok) return { state: r.blocked.code === 'PROVISIONAL' ? 'provisional' : r.blocked.code === 'STALE' ? 'stale' : 'blocked', code: r.blocked.code, reasons: r.blocked.reasons, provisional: (r.reader && r.reader.provisional) || [], plants: 0 };
    return { state: !n ? 'empty' : r.trial ? 'trial' : 'placed', plants: n, trial: !!r.trial };
  }
  // every plant on the plan. Stale results are included (they are still drawn) unless current: true
  plants({ current = false } = {}) { const out = []; for (const a of this.plan.list) { const r = this.results.get(a.id); if (!r || !r.ok) continue; if (current && staleness(a, this.E).stale) continue; out.push(...r.plants); } return out; }
  find(plantId) { for (const a of this.plan.list) { const r = this.results.get(a.id); if (!r || !r.ok) continue; const q = r.plants.find((x) => x.id === plantId); if (q) return { a, r, q }; } return null; }
  // the assignments that lie in a bed (a fill by its ground, a row by its line)
  inBed(bedId) { return this.plan.list.filter((a) => a.bedIds.includes(bedId)); }
  at(x, y) { return this.plan.at(x, y); }
  targetLabel(a) {
    const bed = (id) => { const b = this.out.beds.find((x) => x.bedId === id); return b ? b.name || id : id; };
    if (a.pattern === 'row') return bed(a.line.bedId); const t = a.target;
    if (t.kind === 'bed') return bed(t.bedId); if (t.kind === 'zone') { const z = this.out.zones.find((x) => x.zoneId === t.zoneId); return `${bed(a.bedIds[0])} · ${z ? z.label : 'zone'}`; }
    if (t.kind === 'classGroup') { const z = this.out.zones.find((x) => x.classKey === t.classKey); return `${z ? z.label : 'class'} · ${a.bedIds.length} bed${a.bedIds.length === 1 ? '' : 's'}`; }
    return `${bed(t.bedId)} · drawn region`;
  }

  // ---- solving ----------------------------------------------------------------------------------------------------------------
  _solve(a, { fixed, keep = [] }) {
    const prev = this.results.get(a.id), notes = [], res = this.E.solveOne(a, { fixed, locked: keep, idStart: Math.max(a.idSeq || 0, (prev && prev.idSeq) || 0) });
    if (res.ok) { for (const q of res.plants) q.locked = this.locks.has(q.id); if (res.idSeq) a.idSeq = res.idSeq;
      for (const bad of (res.locked && res.locked.refused) || []) { const was = this.locks.delete(bad.id); notes.push({ kind: was ? 'lock_refused' : 'plant_dropped', assignmentId: a.id, plantId: bad.id, reason: bad.reason, note: REASONS[bad.reason] || bad.note || bad.reason }); } }
    else for (const id of [...this.locks]) if (id.startsWith(a.id + ':')) this.locks.delete(id);
    this.results.set(a.id, res); return notes;
  }
  // Walk the assignments in the solving order. `dirty` names those to solve: 'fresh' (only locked plants are kept) or 'keep'
  // (every plant that still stands clear is kept and the gaps are filled). Any other assignment is left exactly as it is
  // unless a plant of it now stands in the way of what is solved before it. -> notes for the designer
  _settle(dirty = new Map()) {
    const notes = [], before = [], ordered = this.plan.ordered(), lockedOf = (a) => { const r = this.results.get(a.id); return r && r.ok ? r.plants.filter((q) => this.locks.has(q.id)) : []; };
    for (let i = 0; i < ordered.length; i++) { const a = ordered[i], prev = this.results.get(a.id), how = dirty.get(a.id) || null;
      if (staleness(a, this.E).stale && !how) { if (prev && prev.ok) before.push(...prev.plants); continue; }   // kept as it is, visibly stale; its plants still stand on the plan
      const later = ordered.slice(i + 1).flatMap(lockedOf), fixed = [...before, ...later]; let need = !!how || !prev, keep = [];
      if (prev && prev.ok && prev.plants.length) { const idx = new DiscIndex(1); for (const q of fixed) idx.add(q); const clash = new Set();
        for (const q of prev.plants) idx.near(q.x, q.y, q.radiusM + idx.maxR + 3, (d, dist) => { if (dist < requiredDistance(q, d) - STORE_TOL) clash.add(q.id); });
        const gone = a.pattern === 'row' ? [] : prev.plants.filter((q) => partAt(a.region, q.x, q.y) < 0);
        if ((clash.size || gone.length) && !how) { need = true; notes.push({ kind: 'resettled', assignmentId: a.id, mix: a.mixName, removed: clash.size + gone.length, note: `${a.mixName}: ${clash.size + gone.length} plant(s) stood in the way of what is set out before it and were taken out; the others stay where they were` }); }
        if (a.pattern === 'area_fill') keep = how === 'fresh' ? prev.plants.filter((q) => this.locks.has(q.id)) : prev.plants.filter((q) => !clash.has(q.id) && partAt(a.region, q.x, q.y) >= 0); }
      if (need) notes.push(...this._solve(a, { fixed, keep }));
      const r = this.results.get(a.id); if (r && r.ok) before.push(...r.plants); }
    return notes;
  }

  // ---- assignments ------------------------------------------------------------------------------------------------------------
  // apply one saved mix to real geometry and place it. spec as Composition.add; overlap: reject | replace | keep_existing
  apply(spec, { overlap = 'reject' } = {}) {
    const name = this.plan.mix(spec.mixId).name;
    return this._do(`apply ${name}`, () => { const r = this.plan.add(spec, { overlap }), dirty = new Map([[r.assignment.id, 'fresh']]);
      for (const x of r.replaced) { if (x.removed) this._forget(x.id); else dirty.set(x.id, 'keep'); }
      const notes = this._settle(dirty); return { ...r, result: this.results.get(r.assignment.id), notes }; });
  }
  // PREVIEW of one application: what the engine would place for this spec on what stands now. Nothing of the project changes
  // (assignments, results, locks, undo and revision are put back). Only the new assignment is solved, against the plants that
  // would be solved before it and the kept plants of the others; what a real apply re-settles around it is not previewed.
  // -> { ok, assignment, result, replaced } | { ok: false, code, message, detail }
  preview(spec, { overlap = 'reject' } = {}) {
    const before = this._snap(), nu = this.undoStack.length, redo = this.redoStack.slice(), rev = this.rev, pu = this.plan.undoStack.slice(), pr = this.plan.redoStack.slice();
    try { const r = this.plan.add(spec, { overlap }), a = r.assignment, gone = new Set(r.replaced.filter((x) => x.removed).map((x) => x.id)), fixed = [];
      for (const x of this.plan.ordered()) { if (x.id === a.id || gone.has(x.id)) continue; const res = this.results.get(x.id); if (!res || !res.ok) continue; const first = SOLVE_ORDER[x.pattern] < SOLVE_ORDER[a.pattern] || (SOLVE_ORDER[x.pattern] === SOLVE_ORDER[a.pattern] && x.order < a.order); fixed.push(...(first ? res.plants : res.plants.filter((q) => this.locks.has(q.id)))); }
      const result = this.E.solveOne(a, { fixed, idStart: 0 }); return { ok: true, assignment: clone(a), result, replaced: r.replaced, clipped: r.clipped }; }
    catch (e) { if (!(e instanceof PlaceError)) throw e; return { ok: false, code: e.code, message: e.message, detail: e.detail || null }; }
    finally { this._restore(before); this.undoStack.length = nu; this.redoStack = redo; this.rev = rev; this.plan.undoStack = pu; this.plan.redoStack = pr; }
  }
  _forget(id) { this.results.delete(id); for (const k of [...this.locks]) if (k.startsWith(id + ':')) this.locks.delete(k); }
  remove(id) { const a = this.plan.get(id); if (!a) throw new PlaceError('NO_ASSIGNMENT', `no assignment ${id}`); return this._do(`clear ${a.mixName}`, () => { this.plan.list = this.plan.list.filter((x) => x.id !== id); this._forget(id); return { removed: id }; }); }
  clear() { if (!this.plan.list.length) return null; return this._do('clear the composition', () => { const n = this.plan.list.length; this.plan.list = []; this.results.clear(); this.locks.clear(); return { removed: n }; }); }
  // what the placement step may choose for one assignment, and nothing of the mix: trial, continue past an exhausted plant
  setOptions(id, patch, label = 'change an option') {
    const a = this.plan.get(id); if (!a) throw new PlaceError('NO_ASSIGNMENT', `no assignment ${id}`); if (staleness(a, this.E).stale) throw new PlaceError('STALE', 'this assignment is stale: re-check it first');
    return this._do(label, () => { a.options = { ...a.options, ...clone(patch) }; a.revision++; a.key = keyOf(a); const notes = this._settle(new Map([[id, 'trial' in patch ? 'fresh' : 'keep']])); return { result: this.results.get(id), notes }; });
  }
  // A stale assignment, re-checked by the designer: it is pointed at what is there NOW (the bed as it is, the mix as it is)
  // and placed again. Refused, with the reason, when what it needs is gone: then it is cleared and applied again by hand.
  revalidate(id) {
    const a = this.plan.get(id); if (!a) throw new PlaceError('NO_ASSIGNMENT', `no assignment ${id}`); const mix = this.plan.mix(a.mixId), pattern = mix.placementRules.pattern;
    if ((pattern === 'row') !== (a.pattern === 'row')) throw new PlaceError('ARRANGEMENT_CHANGED', `${mix.name} is now ${ARRANGEMENT_NAME[pattern] || pattern}: clear this assignment and apply the mix again`);
    return this._do(`re-check ${mix.name}`, () => {
      if (a.pattern === 'row') { const T = resolveTarget(this.out, { kind: 'bed', bedId: a.line.bedId }), chk = checkLine(T.mp, a.line.coordinates); if (!chk.ok) throw new PlaceError('BAD_LINE', 'the centreline no longer lies inside one part of the bed: ' + chk.errors.join('; ')); a.line.part = chk.part; a.line.lengthM = chk.lengthM; a.bedIds = [a.line.bedId]; }
      else { const T = resolveTarget(this.out, a.target); let region = T.mp; for (const x of this.plan.list) if (x.id !== a.id && x.pattern !== 'row') region = difference(region, x.region); if (areaMP(region) < MIN_M2) throw new PlaceError('EMPTY_TARGET', 'nothing of this target is free any more');
        a.region = region; a.areaM2 = r4(areaMP(region)); a.targetAreaM2 = T.areaM2; a.bedIds = T.bedIds; a.pattern = pattern; if (pattern === 'points' && !a.points) a.points = { source: 'generated', grid: { angleDeg: 0, origin: null, originRule: 'the centre of the target\'s bounding box' } }; if (pattern !== 'points') delete a.points; }
      a.mixRevision = mix.revision; a.mixName = mix.name; a.fingerprint = fingerprintFor(this.out, this.palette, mix, a.bedIds); a.revision++; a.key = keyOf(a);
      const notes = this._settle(new Map([[id, 'fresh']])); return { result: this.results.get(id), notes }; });
  }

  // ---- one plant --------------------------------------------------------------------------------------------------------------
  // may this plant be edited by hand: only in an area fill that is current
  editable(plantId) { const f = this.find(plantId); if (!f) return { ok: false, reason: 'no such plant' }; if (staleness(f.a, this.E).stale) return { ok: false, reason: 'stale', note: 'This assignment is stale. Re-check it before editing.' };
    if (f.a.pattern === 'points') return { ok: false, reason: 'pattern', note: 'Its position is a point of the pattern. Moving it would break the pattern the mix asks for.' }; if (f.a.pattern === 'row') return { ok: false, reason: 'row', note: 'Its position follows the order and spacing of the row. Moving it would break the row.' }; return { ok: true, ...f }; }
  setLock(plantId, on) { const e = this.editable(plantId); if (!e.ok) throw new PlaceError('NOT_EDITABLE', e.note || e.reason); const { a, r } = e; if (this.locks.has(plantId) === !!on) return { locked: !!on };
    return this._do(on ? 'keep a plant' : 'release a plant', () => { if (on) this.locks.add(plantId); else this.locks.delete(plantId); this.results.set(a.id, { ...r, plants: r.plants.map((q) => (q.id === plantId ? { ...q, locked: !!on } : q)) }); return { locked: !!on }; }); }
  _ctx(a) { const rd = this.E.read(a); if (!rd.ready) throw new PlaceError('NOT_READY', 'the mix of this assignment cannot be placed as it is now'); const plants = plantsOf(rd.input), rules = rulesFor(a, rd.input).values;
    return { plants, rules, widen: 1 / Math.sqrt(rules.packingRatio), C: makeContext({ region: a.region, physical: this.E.physicalOf(a), env: { fragAt: this.E.fragAt, fit: fitChecker() }, obstacles: this.E.obstacles(), rules, plants }) }; }
  // would this plant pass at (x, y)? The solver's own tests on one point. Nothing is changed.
  checkMove(plantId, x, y) {
    const e = this.editable(plantId); if (!e.ok) return e; const { a, q } = e, { C, plants, widen } = this._ctx(a), plant = plants.find((p) => p.memberId === q.memberId); if (!plant) return { ok: false, reason: 'member', note: 'its member is no longer in the mix' };
    x = r4(x); y = r4(y); const idx = new DiscIndex(1); for (const o of this.plants()) if (o.id !== plantId) idx.add(o);
    const chk = checkPosition(plant, x, y, C, { index: idx, req: (p, d) => requiredDistance(p, d) * (d.assignmentId === a.id ? widen : 1) });
    return chk.ok ? { ok: true, x, y, fit: chk.J.fit.state, a, q, plant, chk } : { ok: false, reason: chk.reason, detail: chk.detail, note: REASONS[chk.reason] || chk.reason };
  }
  // move one plant of an area fill. It keeps its identity and is kept (locked) where it was put.
  move(plantId, x, y) {
    const m = this.checkMove(plantId, x, y); if (!m.ok) throw new PlaceError('BAD_MOVE', m.note || m.reason, m);
    return this._do('move a plant', () => { const { a, q, plant, chk } = m, r = this.results.get(a.id), moved = { ...plantOut(a, plant, m.x, m.y, chk.P, chk.J, 0), id: q.id, locked: true, moved: { from: (q.moved && q.moved.from) || [q.x, q.y], times: ((q.moved && q.moved.times) || 0) + 1 }, ...(q.cluster ? { cluster: q.cluster } : {}) };
      this.locks.add(plantId); this.results.set(a.id, this._recount({ ...r, plants: r.plants.map((p) => (p.id === plantId ? moved : p)), edited: { moves: ((r.edited && r.edited.moves) || 0) + 1, at: this.now() } }));
      const V = this.verify(); if (!V.ok) throw new PlaceError('VERIFY_FAILED', 'the move did not pass the independent check: ' + V.checks.filter((c) => !c.ok).map((c) => c.title).join(', '), V); return { plant: moved, verification: V }; });
  }
  _recount(r) { const unknown = r.plants.filter((q) => q.fit === 'unknown').length, over = r.plants.filter((q) => q.overhangM > 1e-6), overPath = r.plants.filter((q) => q.overPathM > 1e-6), overIn = r.plants.filter((q) => q.overInternalM > 1e-6);
    return { ...r, fit: { ...r.fit, supported: r.plants.length - unknown, unknown }, edge: { ...r.edge, overhanging: over.length, maxOverhangM: r4(Math.max(0, ...over.map((q) => q.overhangM))), overPath: overPath.length, maxOverPathM: r4(Math.max(0, ...overPath.map((q) => q.overPathM))), overInternal: overIn.length, maxOverInternalM: r4(Math.max(0, ...overIn.map((q) => q.overInternalM))) }, hash: hashText(JSON.stringify(r.plants.map((q) => [q.memberId, q.x, q.y]))) }; }

  // ---- refine an area fill in one place ------------------------------------------------------------------------------------------
  // PREVIEW: nothing of the project changes. Plants outside `withinMP` stay exactly where they are; inside it, locked plants
  // stay and the rest is placed again with another seed. withinMP = null: the whole assignment.
  // -> { ok, id, rev, result, kept, removed[], added[], verification } | { ok: false, reason, ... }
  previewRefine(id, withinMP = null, { seed = null } = {}) {
    const a = this.plan.get(id), prev = this.results.get(id); if (!a || a.pattern !== 'area_fill') throw new PlaceError('BAD_OPTION', 'placing again in one place is for an area fill: a pattern and a row are set by their points and their order');
    if (staleness(a, this.E).stale) throw new PlaceError('STALE', 'this assignment is stale: re-check it first'); if (!prev || !prev.ok) throw new PlaceError('NO_RESULT', 'there is no placement to refine yet');
    const W = withinMP ? intersection(a.region, clean(withinMP)) : a.region; if (areaMP(W) < MIN_M2) throw new PlaceError('EMPTY_TARGET', 'the region drawn does not touch this assignment');
    const keep = prev.plants.filter((q) => partAt(W, q.x, q.y) < 0 || this.locks.has(q.id)), keepIds = new Set(keep.map((q) => q.id)), fixed = this.plants().filter((q) => q.assignmentId !== id), a2 = { ...a, seed: Number.isInteger(seed) ? seed : (prev.seed || a.seed) + 1 };
    const res = this.E.solveOne(a2, { fixed, locked: keep, within: W, idStart: Math.max(a.idSeq || 0, prev.idSeq || 0) }); if (!res.ok) return { ok: false, id, reason: res.blocked.code, reasons: res.blocked.reasons };
    for (const q of res.plants) q.locked = this.locks.has(q.id);
    const refused = res.locked.refused; if (refused.length) return { ok: false, id, reason: 'KEPT_PLANT_REFUSED', reasons: refused.map((b) => `${b.id}: ${REASONS[b.reason] || b.reason}`), refused, note: 'a plant that was to stay where it is no longer passes there. Nothing was changed.' };
    res.refined = { withinM2: r4(areaMP(W)), whole: !withinMP, kept: keep.length, removed: prev.plants.length - keep.length, added: res.plants.length - keep.length, seed: a2.seed };
    const V = verifyPlacement({ results: { ...this._currentResults(), [id]: res } }, { out: this.out, palette: this.palette, plan: this.plan, obstacles: this.E.obstacles() });
    return { ok: V.ok, id, rev: this.rev, result: res, within: W, kept: keep.length, removed: prev.plants.filter((q) => !keepIds.has(q.id)), added: res.plants.filter((q) => !keepIds.has(q.id)), verification: V, ...(V.ok ? {} : { reason: 'VERIFY_FAILED', reasons: V.checks.filter((c) => !c.ok).map((c) => c.title) }) };
  }
  commitRefine(P) { if (!P || !P.ok) throw new PlaceError('BAD_PREVIEW', 'this preview did not pass and cannot be applied'); if (P.rev !== this.rev) throw new PlaceError('OUTDATED_PREVIEW', 'the design changed since this preview was made: preview again');
    return this._do('refine placement', () => { const a = this.plan.get(P.id); a.idSeq = Math.max(a.idSeq || 0, P.result.idSeq || 0); this.results.set(P.id, P.result); return { result: P.result }; }); }

  // ---- checking ---------------------------------------------------------------------------------------------------------------
  _currentResults() { const o = {}; for (const a of this.plan.list) { const r = this.results.get(a.id); if (r && r.ok && !staleness(a, this.E).stale) o[a.id] = r; } return o; }
  // the independent check over every current result, and the bookkeeping of this project
  verify() {
    const V = verifyPlacement({ results: this._currentResults() }, { out: this.out, palette: this.palette, plan: this.plan, obstacles: this.E.obstacles() }), ids = new Set(), dup = [], all = [...this.results.values()].filter((r) => r.ok).flatMap((r) => r.plants);
    for (const q of all) { if (ids.has(q.id)) dup.push(q.id); ids.add(q.id); } const lost = [...this.locks].filter((id) => !ids.has(id)), flag = all.filter((q) => !!q.locked !== this.locks.has(q.id)).map((q) => q.id), orphan = [...this.results.keys()].filter((id) => !this.plan.get(id));
    const book = { ok: !dup.length && !lost.length && !flag.length && !orphan.length, duplicateIds: dup, locksWithoutPlant: lost, lockFlagDiffers: flag, resultsWithoutAssignment: orphan };
    return { ...V, ok: V.ok && book.ok, book };
  }

  // ---- schedule: counted from the plants that stand, never from a swatch --------------------------------------------------------
  schedule() {
    const rows = [], species = new Map(), trials = [], blocked = [], stale = []; let areaM2 = 0, rowM = 0, plants = 0, unknown = 0;
    for (const a of this.plan.list) { const r = this.results.get(a.id), st = this.stateOf(a.id), base = { assignmentId: a.id, target: this.targetLabel(a), bedIds: a.bedIds, mixId: a.mixId, mix: a.mixName, pattern: a.pattern, arrangement: ARRANGEMENT_NAME[a.pattern], areaM2: a.pattern === 'row' ? null : a.areaM2, lengthM: a.pattern === 'row' ? a.line.lengthM : null, state: st.state };
      if (st.state === 'stale') { stale.push({ ...base, plants: st.plants, reasons: st.reasons }); rows.push({ ...base, placed: null, unknown: null }); continue; }
      if (st.state === 'blocked' || st.state === 'provisional' || st.state === 'unsolved') { blocked.push({ ...base, code: st.code || null, reasons: st.reasons || [] }); rows.push({ ...base, placed: null, unknown: null }); continue; }
      const n = r.plants.length, u = r.plants.filter((q) => q.fit === 'unknown').length, row = { ...base, placed: n, unknown: u, trial: !!r.trial, ...(r.points ? { emptyPoints: r.points.unfilled.length, candidatePoints: r.points.candidates, emptyByReason: r.points.unfilledByReason } : {}), ...(r.row ? { remainderM: r.row.remainderM, gaps: r.row.gaps.length } : {}), ...(r.stopped ? { stopped: r.stopped.reason } : {}), ...(r.area ? { openCentresM2: r.area.unresolved.openCentresM2 } : {}) }; rows.push(row);
      if (r.trial) { trials.push({ ...row, provisional: r.provisional || [], byPlant: r.counts.byMember.map((b) => ({ plantId: b.plantId, name: b.name, count: b.count })) }); continue; }   // a trial is shown apart and counted in no total
      if (a.pattern === 'row') rowM += a.line.lengthM; else areaM2 += a.areaM2; plants += n; unknown += u;
      for (const q of r.plants) { let s = species.get(q.plantId); if (!s) species.set(q.plantId, s = { plantId: q.plantId, name: q.name, quantity: 0, unknown: 0, radii: new Set(), mixes: new Map(), assignments: new Set() }); s.quantity++; if (q.fit === 'unknown') s.unknown++; s.radii.add(q.radiusM); s.mixes.set(q.mixId, a.mixName); s.assignments.add(a.id); } }
    const sp = [...species.values()].map((s) => ({ plantId: s.plantId, name: s.name, quantity: s.quantity, unknown: s.unknown, radiiM: [...s.radii].sort((x, y) => x - y), mixes: [...s.mixes.values()], mixIds: [...s.mixes.keys()], assignments: [...s.assignments] })).sort((x, y) => y.quantity - x.quantity || String(x.name).localeCompare(String(y.name)));
    return { plants, species: sp.length, unknown, areaM2: r4(areaM2), rowLengthM: r4(rowM), bySpecies: sp, assignments: rows, trials, blocked, stale,
      note: 'Counted from the plants of the current placement results by plant id. A plant used by several mixes is one line. The assigned area is the ground the fills hold (no ground twice); a row has a length, not an area. Trials, blocked and stale assignments are listed apart and are in no total. A placement snapshot: not a confirmation of establishment or performance.' };
  }
  csv(names = null) {
    const S = this.schedule(), cell = (v) => { v = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }, L = [], nm = (id, fb) => (names && names(id)) || { common: fb, latin: '' };
    L.push(['Plant', 'Scientific name', 'Plant id', 'Mixes', 'Radius (m)', 'Quantity', 'Fit unknown'].join(','));
    for (const s of S.bySpecies) { const n = nm(s.plantId, s.name); L.push([n.common || s.name, n.latin || '', s.plantId, s.mixes.join(' / '), s.radiiM.join(' / '), s.quantity, s.unknown].map(cell).join(',')); }
    L.push(['Total', '', '', '', '', S.plants, S.unknown].join(',')); L.push('');
    L.push(['Target', 'Mix', 'Arrangement', 'Area (m2)', 'Row length (m)', 'Placed', 'Fit unknown', 'State', 'Note'].join(','));
    for (const r of S.assignments) L.push([r.target, r.mix, r.arrangement, r.areaM2 ?? '', r.lengthM ?? '', r.placed ?? '', r.unknown ?? '', r.trial ? 'trial (not in totals)' : r.state, r.emptyPoints ? `${r.emptyPoints} of ${r.candidatePoints} points empty` : r.remainderM !== undefined ? `${r.remainderM} m of the line left` : r.stopped || ''].map(cell).join(','));
    return L.join('\n') + '\n';
  }

  // ---- the Composition file: assignments, the plants as placed, locks ------------------------------------------------------------
  export() {
    return { ...COMPOSITION_DOC, savedAt: this.now(), engine: `${PLACEMENT_ENGINE.name}@${PLACEMENT_ENGINE.version}`, siteId: (this.out.site && (this.out.site.id || this.out.site.siteId)) || null,
      fingerprints: { spatial: clone(this.out.downstream.fingerprint), knowledge: this.palette.knowledgeRevision || null, mixes: Object.fromEntries((this.palette.palette || []).map((id) => [id, ((this.palette.mixes || []).find((m) => m.id === id) || {}).revision ?? null])) },
      seq: this.plan.seq, assignments: clone(this.plan.list), results: Object.fromEntries([...this.results].map(([k, v]) => [k, clone(v)])), locks: [...this.locks].sort(),
      note: 'Assignments (which saved mix on which real geometry, with seed and options), the placement result of each as it was computed (every plant with its coordinates in metres, its fit state, trial state), and the plants that are locked. Reading this file places nothing again: positions are restored as they are. What it was made against is in fingerprints; where that has moved, an assignment is shown stale until it is re-checked.' };
  }
  static check(doc) {
    const errors = []; if (!doc || doc.schema !== COMPOSITION_DOC.schema) return ['this is not a Composition file']; if (String(doc.schemaVersion).split('.')[0] !== COMPOSITION_DOC.schemaVersion.split('.')[0]) errors.push(`version ${doc.schemaVersion} cannot be read (this page reads ${COMPOSITION_DOC.schemaVersion})`);
    if (!Array.isArray(doc.assignments) || typeof doc.results !== 'object' || !doc.results || !Array.isArray(doc.locks)) { errors.push('assignments, results or locks are missing'); return errors; }
    const ids = new Set(); for (const a of doc.assignments) { if (!a || !a.id || !a.mixId || !a.pattern || !a.fingerprint || !Array.isArray(a.bedIds)) { errors.push('an assignment is incomplete'); continue; } if (ids.has(a.id)) errors.push(`assignment ${a.id} twice`); ids.add(a.id); }
    const pids = new Set(); for (const [k, r] of Object.entries(doc.results)) { if (!ids.has(k)) errors.push(`a result for ${k}, which is not an assignment`); if (!r || r.assignmentId !== k || !Array.isArray(r.plants)) { errors.push(`the result of ${k} is not a placement result`); continue; }
      for (const q of r.plants) { if (!q || ![q.x, q.y, q.radiusM].every(Number.isFinite) || !q.id) { errors.push(`a plant of ${k} has no position`); break; } if (pids.has(q.id)) { errors.push(`plant ${q.id} twice`); break; } if (q.assignmentId !== k) { errors.push(`plant ${q.id} names another assignment`); break; } pids.add(q.id); } }
    for (const id of doc.locks) if (!pids.has(id)) { errors.push(`a lock on ${id}, which is not a plant of this file`); break; }
    return errors;
  }
  // restore a file as it is: no plant is placed again. -> { assignments, plants, stale }
  import(doc, { undoable = true } = {}) {
    const errors = CompositionProject.check(doc); if (errors.length) throw new PlaceError('BAD_FILE', errors[0], { errors });
    const put = () => { this.plan.list = clone(doc.assignments); this.plan.seq = Math.max(doc.seq || 0, ...doc.assignments.map((a) => Number(String(a.id).split('.')[1]) || 0)); this.results = new Map(Object.entries(clone(doc.results))); this.locks = new Set(doc.locks); return { assignments: this.plan.list.length, plants: this.plants().length, stale: this.stale().length }; };
    if (undoable) return this._do('open a composition', put); const r = put(); this.undoStack.length = 0; this.redoStack.length = 0; this.rev++; return r;
  }
}
// the ground a whole-bed, zone or class target would take, for a preview before it is applied (nothing is recorded)
export function targetPreview(out, target) { const T = resolveTarget(out, target); return { ...T, parts: T.mp.length }; }
export { toMP as geometryToMP };
