// Phase 04 · Placement Engine · ASSIGNMENTS: one application of one mix to real geometry of the site.
//
// The Mix Palette (Phase 03) holds reusable mixes and no geometry. The Spatial Design output (Phase 02) holds beds, zones and
// fragments and no plants. An assignment joins the two, and it is the only place where they are joined:
//
//   { id, revision, mixId, mixRevision, pattern,            which mix, at which revision, set out how
//     target | line | points,                               the geometry of THIS application, in metres
//     region,                                               the area it holds after overlaps were resolved (area fill, pattern)
//     seed, options,                                        what the placement step chose, written down
//     fingerprint: { spatial, knowledge, mix } }            what it was made against: when one of these moves, it is stale
//
//   area_fill   target = a whole bed (all its parts) · a zone · a class group · a clipped region inside one bed
//   points      the same kinds of target, plus the grid alignment of this application (angle, origin) or supplied points
//   row         a line wholly inside one connected part of one bed
//
// The mix is never changed by an assignment: no geometry reference is written into it, one mix may be applied to many beds,
// and a bed may hold several assignments. No bed is created here: a target that is not in the Spatial Design output is refused,
// and to change an outline one goes back to Spatial Design.
//
// OVERLAP. Two assignments that fill ground (area fill, pattern) may not hold the same ground. Adding one over another is
// refused unless the caller says what should happen: "replace" (the new one takes the shared ground, the old one keeps the
// rest, or goes if nothing is left) or "keep_existing" (the new one takes only what is free). Either way it is one step that
// undo takes back. A row lies ON the ground of a fill: it is solved first and the fill keeps its distance from the row's plants.
import { PlaceError, isNum, r4, partAt, areaMP, hashText } from './geometry.js';
import { intersection, difference, toMP, clean } from '../design/geomops.js';
import { checkLine } from './solvers.js';

export const PLACEMENT_PATTERNS = ['area_fill', 'points', 'row'];
export const TARGET_KINDS = ['bed', 'zone', 'classGroup', 'region'];
export const OVERLAP_POLICIES = ['reject', 'replace', 'keep_existing'];
export const SOLVE_ORDER = { row: 0, points: 1, area_fill: 2 };
const clone = (v) => JSON.parse(JSON.stringify(v));
const MIN_OVERLAP_M2 = 1e-4;

// What Composition has to offer for a palette: the arrangements its SAVED mixes use, and nothing else. A palette of area
// fills activates area filling only; the three solvers existing does not put three tools on the screen.
export function operationsFor(palette) {
  const kept = (palette.palette || []).map((id) => (palette.mixes || []).find((m) => m.id === id)).filter(Boolean), by = {}; for (const m of kept) (by[m.placementRules.pattern] = by[m.placementRules.pattern] || []).push(m.id);
  return { operations: PLACEMENT_PATTERNS.filter((p) => by[p]), mixesByOperation: Object.fromEntries(PLACEMENT_PATTERNS.filter((p) => by[p]).map((p) => [p, by[p]])), unsupported: Object.entries(by).filter(([p]) => !PLACEMENT_PATTERNS.includes(p)).flatMap(([p, ids]) => ids.map((id) => ({ mixId: id, pattern: p }))), mixes: kept.length };
}

// the real geometry a target names, read from the Spatial Design output -> { bedIds, mp, areaM2 }
export function resolveTarget(out, target) {
  if (!target || !TARGET_KINDS.includes(target.kind)) throw new PlaceError('BAD_TARGET', `a target is one of ${TARGET_KINDS.join(', ')}`);
  const bed = (id) => { const b = out.beds.find((x) => x.bedId === id); if (!b) throw new PlaceError('NO_BED', `${id} is not a bed of the current design. Beds are drawn in Spatial Design; none is made here.`); return b; };
  if (target.kind === 'bed') { const b = bed(target.bedId), mp = toMP(b.geometry); return { bedIds: [b.bedId], mp, areaM2: r4(areaMP(mp)) }; }
  if (target.kind === 'zone') { const z = out.zones.find((x) => x.zoneId === target.zoneId); if (!z || !z.geometry) throw new PlaceError('NO_ZONE', `${target.zoneId} is not a zone of the current design`); const mp = toMP(z.geometry); return { bedIds: [z.bedId], mp, areaM2: r4(areaMP(mp)) }; }
  if (target.kind === 'classGroup') { const zs = out.zones.filter((z) => z.classKey === target.classKey && (!target.bedIds || target.bedIds.includes(z.bedId)) && z.geometry); if (!zs.length) throw new PlaceError('NO_ZONE', 'no zone of this class in the current design');
    const mp = zs.flatMap((z) => toMP(z.geometry)); return { bedIds: [...new Set(zs.map((z) => z.bedId))], mp, areaM2: r4(areaMP(mp)) }; }
  // a clipped region: whatever was drawn, cut to the bed it was drawn in. What lies outside the bed is not planted.
  const b = bed(target.bedId), drawn = clean(toMP(target.geometry)); if (!drawn.length) throw new PlaceError('BAD_TARGET', 'a region needs a polygon');
  const mp = intersection(toMP(b.geometry), drawn); if (areaMP(mp) < MIN_OVERLAP_M2) throw new PlaceError('EMPTY_TARGET', 'the region drawn does not touch the bed: nothing is planted outside a bed');
  return { bedIds: [b.bedId], mp, areaM2: r4(areaMP(mp)), drawnM2: r4(areaMP(drawn)), clipped: areaMP(drawn) - areaMP(mp) > 1e-6 };
}
// the part of the fingerprints an assignment depends on
export function fingerprintFor(out, palette, mix, bedIds) {
  const fp = out.downstream.fingerprint; return { spatial: { siteData: fp.siteData, rule: fp.rule, scenario: fp.scenario, fields: fp.fields, beds: Object.fromEntries(bedIds.map((id) => [id, fp.beds[id]])) }, knowledge: palette.knowledgeRevision || null, mix: { id: mix.id, revision: mix.revision } };
}
// Has what an assignment was made against moved? -> { stale, reasons[] }. A stale assignment keeps its geometry and its
// last result; neither is trusted until it is solved again.
export function staleness(a, { out, palette }) {
  const reasons = [], now = out.downstream.fingerprint, was = a.fingerprint.spatial;
  for (const [id, rev] of Object.entries(was.beds)) { if (now.beds[id] === undefined) reasons.push(`bed ${id} no longer exists`); else if (now.beds[id] !== rev) reasons.push(`bed ${id} changed (revision ${rev} -> ${now.beds[id]}): its outline or its fragments are not what this was placed on`); }
  for (const k of ['siteData', 'scenario', 'fields']) if (was[k] !== now[k]) reasons.push(`${k === 'siteData' ? 'the site data' : k === 'scenario' ? 'the conditions (scenario or a condition record)' : 'a condition field'} changed: the environment each plant was checked against is not current`);
  if (was.rule !== now.rule && a.target && (a.target.kind === 'zone' || a.target.kind === 'classGroup')) reasons.push('the classification rule changed: the zone this was placed on has a new identity');
  const mix = (palette.mixes || []).find((m) => m.id === a.mixId);
  if (!mix || !(palette.palette || []).includes(a.mixId)) reasons.push(`mix ${a.mixId} is no longer in the palette`); else if (mix.revision !== a.fingerprint.mix.revision) reasons.push(`mix ${a.mixId} changed (revision ${a.fingerprint.mix.revision} -> ${mix.revision})`);
  if ((palette.knowledgeRevision || null) !== a.fingerprint.knowledge) reasons.push('the knowledge changed: sizes and conditions of the plants may have been read differently');
  return { stale: reasons.length > 0, reasons };
}

// The assignments of one design, with undo. Holds geometry and references only; results are computed from it (index.js).
export class Composition {
  constructor({ out, palette }) { this.out = out; this.palette = palette; this.list = []; this.seq = 0; this.undoStack = []; this.redoStack = []; }
  _snap() { return JSON.stringify({ list: this.list, seq: this.seq }); }
  _restore(s) { const v = JSON.parse(s); this.list = v.list; this.seq = v.seq; }
  _checkpoint(label) { this.undoStack.push({ label, state: this._snap() }); this.redoStack.length = 0; }
  undo() { const u = this.undoStack.pop(); if (!u) return null; this.redoStack.push({ label: u.label, state: this._snap() }); this._restore(u.state); return { undone: u.label }; }
  redo() { const u = this.redoStack.pop(); if (!u) return null; this.undoStack.push({ label: u.label, state: this._snap() }); this._restore(u.state); return { redone: u.label }; }
  get(id) { return this.list.find((a) => a.id === id) || null; }
  mix(id) { const m = (this.palette.mixes || []).find((x) => x.id === id); if (!m || !(this.palette.palette || []).includes(id)) throw new PlaceError('NO_MIX', `${id} is not a saved mix of the palette`); return m; }
  // use a newer design or palette: nothing is recomputed and nothing is re-aimed; see stale()
  refresh({ out = this.out, palette = this.palette } = {}) { this.out = out; this.palette = palette; return this.stale(); }
  stale() { return this.list.map((a) => ({ id: a.id, ...staleness(a, this) })); }
  ordered() { return this.list.slice().sort((a, b) => SOLVE_ORDER[a.pattern] - SOLVE_ORDER[b.pattern] || a.order - b.order); }
  // what ground do the filling assignments hold, without counting any of it twice
  ledger() { const fills = this.list.filter((a) => a.pattern !== 'row'), per = fills.map((a) => ({ id: a.id, mixId: a.mixId, pattern: a.pattern, areaM2: r4(areaMP(a.region)) })); let shared = 0;
    for (let i = 0; i < fills.length; i++) for (let j = i + 1; j < fills.length; j++) shared += areaMP(intersection(fills[i].region, fills[j].region));
    return { assignments: per, totalM2: r4(per.reduce((s, x) => s + x.areaM2, 0)), sharedM2: r4(shared), rows: this.list.filter((a) => a.pattern === 'row').map((a) => ({ id: a.id, mixId: a.mixId, lengthM: a.line.lengthM, bedId: a.line.bedId })) }; }

  // add({ mixId, target | line, points?, grid?, seed, options }, { overlap }) -> { assignment, replaced, clipped }
  add(spec, { overlap = 'reject' } = {}) {
    if (!OVERLAP_POLICIES.includes(overlap)) throw new PlaceError('BAD_OPTION', `overlap is one of ${OVERLAP_POLICIES.join(', ')}`);
    const mix = this.mix(spec.mixId), pattern = mix.placementRules.pattern; if (!PLACEMENT_PATTERNS.includes(pattern)) throw new PlaceError('NO_READER', `the arrangement "${pattern}" of ${mix.id} cannot be placed: it has no reader`);
    if (!Number.isInteger(spec.seed)) throw new PlaceError('NO_SEED', 'an assignment records its seed (a whole number): the placement step chooses it, it is not left to chance');
    const base = { id: null, revision: 1, order: 0, mixId: mix.id, mixRevision: mix.revision, mixName: mix.name, pattern, seed: spec.seed, options: clone(spec.options || {}), createdBy: spec.createdBy || 'placement step' };
    let a, replaced = [], clipped = null;
    if (pattern === 'row') {
      if (!spec.line || !spec.line.bedId) throw new PlaceError('NO_LINE', 'a row needs a line: { bedId, coordinates } in metres');
      const T = resolveTarget(this.out, { kind: 'bed', bedId: spec.line.bedId }), chk = checkLine(T.mp, spec.line.coordinates); if (!chk.ok) throw new PlaceError('BAD_LINE', chk.errors.join('; '), chk);
      a = { ...base, line: { bedId: spec.line.bedId, part: chk.part, coordinates: spec.line.coordinates.map((q) => [q[0], q[1]]), lengthM: chk.lengthM }, bedIds: [spec.line.bedId], fingerprint: fingerprintFor(this.out, this.palette, mix, [spec.line.bedId]) };
    } else {
      if (!spec.target) throw new PlaceError('NO_TARGET', `${pattern === 'points' ? 'a pattern' : 'an area fill'} needs a target: a bed, a zone, a class group, or a region drawn inside one bed`);
      const T = resolveTarget(this.out, spec.target); let region = T.mp; const taken = this.list.filter((x) => x.pattern !== 'row').map((x) => ({ x, shared: areaMP(intersection(x.region, region)) })).filter((e) => e.shared > MIN_OVERLAP_M2);
      if (taken.length && overlap === 'reject') throw new PlaceError('OVERLAP', `this target shares ${taken.map((e) => `${r4(e.shared)} m² with ${e.x.id} (${e.x.mixName})`).join(', ')}. Say what should happen: replace it there, or keep it and take only the free ground.`, { with: taken.map((e) => ({ id: e.x.id, mixId: e.x.mixId, sharedM2: r4(e.shared) })) });
      a = { ...base, target: clone(spec.target), targetAreaM2: T.areaM2, ...(T.clipped ? { clippedToBed: true, drawnM2: T.drawnM2 } : {}), bedIds: T.bedIds, region: null, fingerprint: fingerprintFor(this.out, this.palette, mix, T.bedIds) };
      if (pattern === 'points') { if (spec.points) { if (!Array.isArray(spec.points) || spec.points.some((q) => !Array.isArray(q) || !isNum(q[0]) || !isNum(q[1]))) throw new PlaceError('BAD_POINTS', 'supplied points are [x, y] pairs in metres'); a.points = { source: 'supplied', coordinates: spec.points.map((q) => [q[0], q[1]]) }; }
        else { const g = spec.grid || {}; if (g.angleDeg !== undefined && !isNum(g.angleDeg)) throw new PlaceError('BAD_GRID', 'the angle of a grid is a number of degrees'); if (g.origin && (!isNum(g.origin[0]) || !isNum(g.origin[1]))) throw new PlaceError('BAD_GRID', 'the origin of a grid is [x, y] in metres'); a.points = { source: 'generated', grid: { angleDeg: g.angleDeg ?? 0, origin: g.origin ? [g.origin[0], g.origin[1]] : null, originRule: g.origin ? 'given' : 'the centre of the target\'s bounding box' } }; } }
      this._checkpoint(`apply ${mix.name}`);
      if (taken.length && overlap === 'replace') { for (const { x, shared } of taken) { const rest = difference(x.region, region); if (areaMP(rest) < MIN_OVERLAP_M2) { this.list = this.list.filter((y) => y.id !== x.id); replaced.push({ id: x.id, mixId: x.mixId, removed: true, takenM2: r4(shared) }); } else { x.region = rest; x.revision++; x.clippedBy = [...(x.clippedBy || []), null]; replaced.push({ id: x.id, mixId: x.mixId, removed: false, takenM2: r4(shared), leftM2: r4(areaMP(rest)) }); } } }
      if (taken.length && overlap === 'keep_existing') { for (const { x } of taken) region = difference(region, x.region); clipped = { byExisting: taken.map((e) => e.x.id), leftM2: r4(areaMP(region)) }; if (areaMP(region) < MIN_OVERLAP_M2) { this.undoStack.pop(); throw new PlaceError('EMPTY_TARGET', 'nothing of this target is free: the assignments that are there hold all of it'); } }
      a.region = region; a.areaM2 = r4(areaMP(region));
    }
    if (pattern === 'row') this._checkpoint(`apply ${mix.name}`);
    a.id = 'asg.' + String(++this.seq).padStart(3, '0'); a.order = this.seq; for (const r of replaced) { const x = this.get(r.id); if (x) x.clippedBy[x.clippedBy.length - 1] = a.id; }
    a.key = hashText(JSON.stringify([a.mixId, a.mixRevision, a.pattern, a.target || null, a.line || null, a.points || null, a.region || null, a.seed, a.options]));
    this.list.push(a); return { assignment: a, replaced, clipped };
  }
  remove(id) { const a = this.get(id); if (!a) throw new PlaceError('NO_ASSIGNMENT', `no assignment ${id}`); this._checkpoint(`clear ${a.mixName}`); this.list = this.list.filter((x) => x.id !== id); return { removed: id, note: 'ground it had taken from another assignment is not given back: apply that mix again where it is wanted' }; }
  // which assignment holds this position (a fill), for a click on the plan
  at(x, y) { return this.list.filter((a) => a.pattern !== 'row' && partAt(a.region, x, y) >= 0).map((a) => a.id); }
  export() { return { schema: 'planting-intelligence/composition-assignments', schemaVersion: '0.1.0', spatialFingerprint: clone(this.out.downstream.fingerprint), knowledgeRevision: this.palette.knowledgeRevision || null, assignments: clone(this.list), note: 'geometry and references of each application of a mix. No plant is in this file: positions are computed from it by the placement engine and can be computed again.' }; }
}
