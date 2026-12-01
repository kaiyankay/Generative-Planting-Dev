// Phase 04 · Placement Engine · geometry the solvers need. Metres, in the frame of the Spatial Design output (x east, y north).
//
// "MP" = the coordinates of a GeoJSON MultiPolygon: [ polygon, ... ], polygon = [ outer ring, hole, ... ], ring closed.
// One polygon of an MP is one CONNECTED PART of a bed: a bed drawn across a path has two. A line never bridges two parts,
// a hole is never planted, and nothing here snaps to the 1 m cells: a point is tested against the real outline.
//
// Booleans (clipped targets, overlapping assignments) are the workspace's own (src/design/geomops.js, vendored
// polygon-clipping). The point and distance tests below are written here on purpose: the independent check of a result
// (verify.js) uses the workspace's functions instead, so that a mistake in one is not repeated by the other.

export class PlaceError extends Error { constructor(code, message, detail = null) { super(message); this.name = 'PlaceError'; this.code = code; this.detail = detail; } }
export const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
export const r4 = (v) => Math.round(v * 1e4) / 1e4;
export const r3 = (v) => Math.round(v * 1e3) / 1e3;

// deterministic pseudo-random numbers from a whole-number seed (mulberry32): the same seed gives the same sequence everywhere
export function rng(seed) { let a = (seed >>> 0) || 0x9e3779b9; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function hashText(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); }

// ---- point tests ------------------------------------------------------------------------------------------------------------
export function inRing(ring, x, y) { let hit = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit; } return hit; }
export function inPoly(poly, x, y) { if (!inRing(poly[0], x, y)) return false; for (let k = 1; k < poly.length; k++) if (inRing(poly[k], x, y)) return false; return true; }
// the index of the connected part that holds the point, or -1
export function partAt(mp, x, y) { for (let i = 0; i < mp.length; i++) if (inPoly(mp[i], x, y)) return i; return -1; }
export const inMP = (mp, x, y) => partAt(mp, x, y) >= 0;
export function distSeg(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy; let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(px - ax - t * dx, py - ay - t * dy); }
// distance from a point to the outline of one part: its outer ring and every hole
export function distToPoly(poly, x, y) { let d = Infinity; for (const ring of poly) for (let i = 0; i < ring.length - 1; i++) { const v = distSeg(x, y, ring[i][0], ring[i][1], ring[i + 1][0], ring[i + 1][1]); if (v < d) d = v; } return d; }
export function distToMP(mp, x, y) { let d = Infinity; for (const p of mp) { const v = distToPoly(p, x, y); if (v < d) d = v; } return d; }
export function bboxOfMP(mp) { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of mp) for (const q of p[0]) { if (q[0] < b[0]) b[0] = q[0]; if (q[1] < b[1]) b[1] = q[1]; if (q[0] > b[2]) b[2] = q[0]; if (q[1] > b[3]) b[3] = q[1]; } return b; }
export function ringArea(r) { let s = 0; for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return s / 2; }
export const polyArea = (p) => p.reduce((a, r, k) => a + (k ? -1 : 1) * Math.abs(ringArea(r)), 0);
export const areaMP = (mp) => mp.reduce((a, p) => a + polyArea(p), 0);
// a fast distance to the outline for many points: the edges of an MP in buckets of `cell` metres
export function edgeIndex(mp, cell = 1) {
  const B = new Map(), key = (i, j) => i * 73856093 ^ j * 19349663, edges = [];
  for (const p of mp) for (const ring of p) for (let i = 0; i < ring.length - 1; i++) { const e = [ring[i][0], ring[i][1], ring[i + 1][0], ring[i + 1][1]]; edges.push(e);
    const i0 = Math.floor(Math.min(e[0], e[2]) / cell), i1 = Math.floor(Math.max(e[0], e[2]) / cell), j0 = Math.floor(Math.min(e[1], e[3]) / cell), j1 = Math.floor(Math.max(e[1], e[3]) / cell);
    for (let a = i0; a <= i1; a++) for (let b = j0; b <= j1; b++) { const k = key(a, b); (B.get(k) || B.set(k, []).get(k)).push(e); } }
  // the distance to the outline when it is below `reach`, else Infinity (far from every edge: enough for every test made with it)
  return { edges: edges.length, dist(x, y, reach) { const n = Math.ceil(reach / cell), ci = Math.floor(x / cell), cj = Math.floor(y / cell); let d = Infinity;
    for (let a = ci - n; a <= ci + n; a++) for (let b = cj - n; b <= cj + n; b++) { const L = B.get(key(a, b)); if (!L) continue; for (const e of L) { const v = distSeg(x, y, e[0], e[1], e[2], e[3]); if (v < d) d = v; } }
    return d <= reach ? d : Infinity; } };
}

// ---- lines ------------------------------------------------------------------------------------------------------------------
const cross = (ax, ay, bx, by) => ax * by - ay * bx;
// do the open segments a-b and c-d cross each other (touching at an end does not count)
export function segsCross(a, b, c, d) { const d1 = cross(b[0] - a[0], b[1] - a[1], c[0] - a[0], c[1] - a[1]), d2 = cross(b[0] - a[0], b[1] - a[1], d[0] - a[0], d[1] - a[1]), d3 = cross(d[0] - c[0], d[1] - c[1], a[0] - c[0], a[1] - c[1]), d4 = cross(d[0] - c[0], d[1] - c[1], b[0] - c[0], b[1] - c[1]); return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0)); }
// is the whole segment inside one part: both ends inside it, no crossing of its outline or of a hole, and samples along it inside
export function segInPoly(poly, a, b) {
  if (!inPoly(poly, a[0], a[1]) || !inPoly(poly, b[0], b[1])) return false;
  for (const ring of poly) for (let i = 0; i < ring.length - 1; i++) if (segsCross(a, b, ring[i], ring[i + 1])) return false;
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1)); for (let k = 1; k < n; k++) { const t = k / n; if (!inPoly(poly, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false; }
  return true;
}
export function lineLength(pts) { let s = 0; for (let i = 0; i < pts.length - 1; i++) s += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); return s; }
// the point at arc length s along a polyline (clamped to its ends)
export function pointAtArc(pts, s) { let left = s; for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); if (left <= l || i === pts.length - 2) { const t = l ? Math.min(1, Math.max(0, left / l)) : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]; } left -= l; } return pts[pts.length - 1].slice(); }
export function distToLine(pts, x, y) { let d = Infinity; for (let i = 0; i < pts.length - 1; i++) { const v = distSeg(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]); if (v < d) d = v; } return d; }

// ---- discs in buckets: who is near a point ------------------------------------------------------------------------------------
export class DiscIndex {
  constructor(cell = 1) { this.cell = cell; this.B = new Map(); this.n = 0; this.maxR = 0; }
  _k(i, j) { return i * 73856093 ^ j * 19349663; }
  add(d) { const k = this._k(Math.floor(d.x / this.cell), Math.floor(d.y / this.cell)); (this.B.get(k) || this.B.set(k, []).get(k)).push(d); this.n++; if (d.radiusM > this.maxR) this.maxR = d.radiusM; return d; }
  // every disc whose centre is within `reach` of the point
  near(x, y, reach, fn) { const n = Math.ceil(reach / this.cell), ci = Math.floor(x / this.cell), cj = Math.floor(y / this.cell), r2 = reach * reach;
    for (let a = ci - n; a <= ci + n; a++) for (let b = cj - n; b <= cj + n; b++) { const L = this.B.get(this._k(a, b)); if (!L) continue; for (const d of L) { const dx = d.x - x, dy = d.y - y; if (dx * dx + dy * dy <= r2) fn(d, Math.sqrt(dx * dx + dy * dy)); } } }
}

// ---- spacing, as the Mix Contract defines it (docs/phase-03-1/MIX_CONTRACT.md §4) -------------------------------------------
//   same plant            centre distance = 2 r + edge gap
//   two different plants  centre distance = rA + rB + max(edge gap of A, edge gap of B)
// Both lines are one formula (for one plant the two radii and the two gaps are the same), so one function serves every pair,
// inside a mix, between two mixes and against a plant that was there before.
// A plant without a spacing of its own (a point pattern ignores it) contributes an edge gap of 0 to a pair.
export const gapOf = (p) => (isNum(p.gapM) ? p.gapM : 0);
export const requiredDistance = (a, b) => a.radiusM + b.radiusM + Math.max(gapOf(a), gapOf(b));
