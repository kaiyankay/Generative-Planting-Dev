// Plant Geometry Renderer.
//
// It DRAWS a planting model; it decides nothing about it. What comes in is a list of plants, each with
//   id · plantId · form · x, y, z (metres, y up: where its foot stands) · height · spread · color (leaf) · flower (or null)
//   · state ('flower' | 'season' | 'leaf' | 'none' | 'quiet' | 'rest')
// and every plant is drawn where it stands, at its own height and spread. Position, number and size are never changed.
//
// How it draws
//   geometry    real geometry in space per plant kind (forms.js), built once per kind, size class, state, variant and level
//               of detail, and INSTANCED: one draw call each for the leaf surfaces and for the stems and ink of a kind.
//   variation   a few seeded variants per kind and a turn about its own axis per plant, both from the plant's id: the same
//               plant always looks the same, and two of a kind are not copies.
//   detail      chosen from how large a plant is on screen (three levels, with hysteresis); plants outside the view are
//               not submitted at all, so a close view of a bed of thousands costs what is seen.
//   style       'A' fine-line botanical drawing · 'B' soft illustrated landscape. One geometry, two sets of uniforms.
//   shadow      style B: the leaf surfaces and stems cast onto the ground plane of each plant, once (stencil), softly.
//   dim         a plant may come with `dim` (0..1): it is drawn that much nearer to the paper, so that a picked plant or a
//               focused bed reads against the rest. A way of drawing only; the default 0 changes nothing.
import * as THREE from 'three';
import { GENERATORS } from './forms.js';
import { habitOf } from './species.js';
import { hash } from './build.js';

export const STYLES = {
  A: { name: 'Fine-line botanical drawing', paper: '#fbfaf6', ink: '#3c4a41', wash: [0.14, 0.2, 0.55, 0.3], lit: 0.25, ao: 0.45, vary: 0.25, linePx: 1.0, inkTone: 0.22, inkAlpha: 1, inner: 0.55, shadow: 0, ground: '#f6f4ee', edge: '#aeb5a8' },
  B: { name: 'Toned landscape, plants as volumes', paper: '#fbfaf6', ink: '#3c4a41', wash: [1, 1, 1, 1], lit: 1, ao: 1, vary: 1, linePx: 0.8, inkTone: 0.92, inkAlpha: 0.55, inner: 0.5, shadow: 0.2, mass: 1, minPx: 1.6, sat: 1.16, wide: 1.9, ground: '#ebe5d6', edge: '#a9ad98' },
};
const STATE = { flower: 'full', season: 'full', none: 'full', leaf: 'leaf', quiet: 'rest', rest: 'rest' };
const STEP = 1.14, quant = (v) => Math.pow(STEP, Math.round(Math.log(Math.max(v, 0.02)) / Math.log(STEP)));
const NEUTRAL = new THREE.Color('#d9d8cc'), LOD_PX = [46, 190], VARIANTS = 3;

const COMMON = /* glsl */`
uniform vec3 uLight; uniform vec3 uPaper; uniform vec3 uInk; uniform vec4 uWash; uniform float uLit, uAO, uVary, uMass, uSat;
vec3 roleColor(float role, vec3 leaf, vec3 flower) {
  if (role > 5.5) return leaf * vec3(0.84, 0.88, 0.8);
  if (role < 0.5) return mix(leaf, leaf * vec3(1.1, 1.12, 0.98) + 0.03, uMass); if (role < 1.5) return mix(leaf, vec3(0.50, 0.53, 0.40), 0.45) * 0.9;
  if (role < 2.5) return vec3(0.62, 0.58, 0.52); if (role < 3.5) return flower;
  if (role < 4.5) return mix(flower * 0.6, vec3(0.50, 0.36, 0.26), 0.62); return vec3(0.82, 0.77, 0.62);
}
float roleWash(float role) { return role < 1.5 ? uWash.x : role < 2.5 ? uWash.y : role < 4.5 ? uWash.z : uWash.w; }
vec3 toned(float role, vec3 leaf, vec3 flower, float shade, float vary, float lit) {
  vec3 base = roleColor(role, leaf, flower) * (1.0 + vary * (role > 5.5 ? 0.085 : 0.07) * uVary);
  float lum = dot(base, vec3(0.3, 0.59, 0.11)); base = max(vec3(0.0), mix(vec3(lum), base, uSat)) * mix(1.0, 0.93, uMass);
  base *= mix(1.0, mix(mix(0.72, 0.6, uMass), 1.07, shade), uAO) * mix(1.0, lit, uLit);
  return mix(uPaper * mix(1.0, mix(0.955, 1.0, shade), uAO), base, roleWash(role));
}`;
const INSTANCE = /* glsl */`
attribute vec3 iPos; attribute vec4 iRS; attribute vec3 iLeaf; attribute vec3 iFlower;
vec3 placed(vec3 p) { p *= vec3(iRS.y, iRS.z, iRS.y); float c = cos(iRS.x), s = sin(iRS.x); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x) + iPos; }
vec3 turned(vec3 v) { float c = cos(iRS.x), s = sin(iRS.x); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }
vec3 shadowAt(vec3 p) { float h = max(p.y - iPos.y, 0.0); return vec3(p.x - uLight.x / uLight.y * h, iPos.y + 0.015, p.z - uLight.z / uLight.y * h); }`;

const FILL_V = /* glsl */`
attribute vec3 a; varying vec3 vN; varying vec3 vA; varying vec3 vLeaf; varying vec3 vFlower; varying float vDim;
${COMMON}${INSTANCE}
void main() { if (a.x > 5.5 && uMass < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } vec3 p = placed(position);
#ifdef SHADOW
  p = shadowAt(p);
#endif
  vN = turned(normal); vA = a; vLeaf = iLeaf; vFlower = iFlower; vDim = iRS.w; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`;
const FILL_F = /* glsl */`
varying vec3 vN; varying vec3 vA; varying vec3 vLeaf; varying vec3 vFlower; varying float vDim; uniform vec4 uShadow;
${COMMON}
void main() {
#ifdef SHADOW
  gl_FragColor = uShadow;
#else
  vec3 n = normalize(vN); float lit; if (vA.x > 5.5) { lit = 0.74 + 0.4 * dot(n, uLight) + 0.06 * n.y; } else { if (n.y < 0.0) n = -n; lit = 0.8 + 0.32 * dot(n, uLight); }
  gl_FragColor = vec4(mix(toned(vA.x, vLeaf, vFlower, vA.y, vA.z, lit), uPaper, vDim), 1.0);
  #include <colorspace_fragment>
#endif
}`;
const STROKE_V = /* glsl */`
attribute vec3 tangent3; attribute vec4 s; attribute vec3 a; varying vec3 vA; varying vec3 vLeaf; varying vec3 vFlower; varying vec4 vS; varying float vDim;
uniform float uUpp, uOrtho, uLinePx, uMinPx, uDpr, uWide;
${COMMON}${INSTANCE}
void main() { vec3 p = placed(position), t = turned(tangent3 * vec3(iRS.y, iRS.z, iRS.y));
#ifdef SHADOW
  vec3 q = shadowAt(p + t * 0.01); p = shadowAt(p); t = q - p;
  if (s.z > 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
#endif
  vDim = iRS.w; vec4 mv = modelViewMatrix * vec4(p, 1.0); vec2 d = (modelViewMatrix * vec4(t, 0.0)).xy; float dl = length(d); d = dl > 1e-6 ? d / dl : vec2(0.0, 1.0); vec2 perp = vec2(-d.y, d.x);
  float upp = uOrtho > 0.5 ? uUpp : uUpp * -mv.z, rail = s.x * iRS.y * (s.z < 0.5 && a.x < 1.5 ? uWide : 1.0), hw = 0.0;
  if (s.z < 0.5) { rail = sign(s.x) * max(abs(rail), uMinPx * 0.5 * upp); }
  else { hw = uLinePx * mix(0.62, 1.0, min(1.0, s.w)) * 0.5; mv.z += 0.008 + abs(rail) * 0.5; }
  mv.xy += perp * (rail + s.y * (hw + 1.0 / uDpr) * upp);
  vS = vec4(s.y * (hw + 1.0 / uDpr), s.z, s.w, hw); vA = a; vLeaf = iLeaf; vFlower = iFlower; gl_Position = projectionMatrix * mv; }`;
const STROKE_F = /* glsl */`
varying vec3 vA; varying vec3 vLeaf; varying vec3 vFlower; varying vec4 vS; varying float vDim; uniform float uInkTone, uInkAlpha, uInner, uDpr; uniform vec4 uShadow;
${COMMON}
void main() {
#ifdef SHADOW
  gl_FragColor = uShadow;
#else
  if (vS.y < 0.5) { gl_FragColor = vec4(toned(vA.x, vLeaf, vFlower, vA.y, vA.z, 1.0 - 0.16 * vS.z), 1.0); }
  else { float cov = clamp((vS.w - abs(vS.x)) * uDpr + 0.5, 0.0, 1.0); if (cov < 0.04) discard;
    // a weak line is not a faint one: it leans toward the colour of the leaf it is drawn on
    float k = uInkAlpha * mix(0.62, 1.0, min(1.0, vS.z)) * mix(uInner, 1.0, vA.y); vec3 own = roleColor(vA.x, vLeaf, vFlower);
    gl_FragColor = vec4(mix(toned(vA.x, vLeaf, vFlower, vA.y, vA.z, 1.0), mix(uInk, own * 0.56, uInkTone), k), cov); }
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uPaper, vDim);
  #include <colorspace_fragment>
#endif
}`;

export class PlantRenderer {
  constructor({ style = 'A' } = {}) {
    this.group = new THREE.Group(); this.group.name = 'plants'; this.kinds = new Map(); this.geos = new Map(); this.detail = 'auto'; this.budget = 7e6; this.stats = { plants: 0, drawn: 0, kinds: 0, calls: 0, verts: 0, lod: [0, 0, 0], trial: 0 };
    this.u = { uLight: { value: new THREE.Vector3(-0.3, 0.88, 0.36).normalize() }, uPaper: { value: new THREE.Color() }, uInk: { value: new THREE.Color() }, uWash: { value: new THREE.Vector4() }, uLit: { value: 0 }, uAO: { value: 0 }, uVary: { value: 0 },
      uUpp: { value: 0.01 }, uOrtho: { value: 1 }, uLinePx: { value: 1 }, uMinPx: { value: 1.1 }, uDpr: { value: 1 }, uInkTone: { value: 0 }, uInkAlpha: { value: 1 }, uInner: { value: 0.5 }, uMass: { value: 0 }, uSat: { value: 1 }, uWide: { value: 1 }, uShadow: { value: new THREE.Vector4(0.36, 0.38, 0.34, 0) } };
    const mat = (vs, fs, o = {}) => new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vs, fragmentShader: fs, side: THREE.DoubleSide, ...o });
    const shadow = { defines: { SHADOW: 1 }, transparent: true, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
    this.mats = { fill: mat(FILL_V, FILL_F, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), stroke: mat(STROKE_V, STROKE_F, { alphaToCoverage: true }), fillShadow: mat(FILL_V, FILL_F, shadow), strokeShadow: mat(STROKE_V, STROKE_F, shadow) };
    this._fr = new THREE.Frustum(); this._m = new THREE.Matrix4(); this._sp = new THREE.Sphere(); this.setStyle(style);
  }
  setStyle(name) { const s = STYLES[name] || STYLES.A, u = this.u; this.style = name; this.styleDef = s; u.uPaper.value.set(s.paper); u.uInk.value.set(s.ink); u.uWash.value.set(...s.wash); u.uLit.value = s.lit; u.uAO.value = s.ao; u.uVary.value = s.vary; u.uLinePx.value = s.linePx; u.uInkTone.value = s.inkTone; u.uInkAlpha.value = s.inkAlpha; u.uInner.value = s.inner; u.uMass.value = s.mass || 0; u.uSat.value = s.sat || 1; u.uWide.value = s.wide || 1; u.uMinPx.value = s.minPx || 1.1; u.uShadow.value.w = s.shadow; this._dirty = true; }
  setDetail(d) { this.detail = d; this._dirty = true; }

  // the planting model, as given. Nothing is added, moved or resized.
  set(plants) {
    this.clear(); const kinds = this.kinds; let trial = 0;
    for (const q of plants) { const hb = habitOf(q), st = STATE[q.state] || 'full', H0 = quant(q.height), S0 = quant(q.spread), v = Math.floor(hash(q.id + 'v') * VARIANTS), key = [hb.key, st, H0.toFixed(3), S0.toFixed(3), v].join('|');
      let k = kinds.get(key); if (!k) kinds.set(key, k = { key, hb, st, H0, S0, v, list: [], lods: [], lod: -1 }); k.list.push(q); if (q.trial) trial++; }
    const col = new THREE.Color();
    for (const k of kinds.values()) { const n = k.list.length; k.n = n; k.src = { pos: new Float32Array(n * 3), rs: new Float32Array(n * 4), leaf: new Float32Array(n * 3), flower: new Float32Array(n * 3) }; k.rad = Math.max(k.H0, k.S0) * 1.2;
      k.list.forEach((q, i) => { k.src.pos.set([q.x, q.y, q.z], i * 3); k.src.rs.set([hash(q.id + 'a') * 6.2832, q.spread / k.S0, q.height / k.H0, Math.max(0, Math.min(1, q.dim || 0))], i * 4);
        col.set(q.color || '#9fb38f'); k.src.leaf.set([col.r, col.g, col.b], i * 3); if (q.flower) col.set(q.flower); else col.copy(NEUTRAL); k.src.flower.set([col.r, col.g, col.b], i * 3); });
      k.attr = { iPos: new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), iRS: new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), iLeaf: new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), iFlower: new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3) };
      for (const a of Object.values(k.attr)) a.setUsage(THREE.DynamicDrawUsage); }
    this.stats.plants = plants.length; this.stats.kinds = kinds.size; this.stats.trial = trial; this._dirty = true;
  }
  clear() { for (const k of this.kinds.values()) for (const L of k.lods) if (L) for (const m of L.meshes) { this.group.remove(m); m.geometry.dispose(); } this.kinds.clear(); }
  // one plant of a kind as plain arrays (cached): the geometry every instance of that kind and level shares
  built(k, lod) { const key = k.key + '|' + lod; let g = this.geos.get(key); if (!g) { g = GENERATORS[k.hb.gen](k.H0, k.S0, Math.floor(hash(k.hb.key) * 1e6) + k.v * 7919 + 13, lod, k.st, k.hb.p).arrays(); this.geos.set(key, g); if (this.geos.size > 900) this.geos.delete(this.geos.keys().next().value); } return g; }
  _level(k, lod) {
    if (k.lods[lod]) return k.lods[lod]; const g = this.built(k, lod), meshes = [];
    const make = (src, names, mat, shadowMat, order) => { if (!src.index.length) return; const geo = new THREE.InstancedBufferGeometry(); for (const [n, size, as] of names) geo.setAttribute(as || n, new THREE.BufferAttribute(src[n], size)); geo.setIndex(new THREE.BufferAttribute(src.index, 1)); for (const [n, a] of Object.entries(k.attr)) geo.setAttribute(n, a);
      const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; const sh = new THREE.Mesh(geo, shadowMat); sh.frustumCulled = false; sh.renderOrder = 2; sh.userData.shadow = true; meshes.push(m, sh); this.group.add(m, sh); };
    make(g.fill, [['position', 3], ['normal', 3], ['a', 3]], this.mats.fill, this.mats.fillShadow, 10); make(g.stroke, [['position', 3], ['tangent', 3, 'tangent3'], ['s', 4], ['a', 3]], this.mats.stroke, this.mats.strokeShadow, 11);
    return (k.lods[lod] = { meshes, verts: g.fill.position.length / 3 + g.stroke.position.length / 3 });
  }
  // called every frame the camera or the planting changed: what is in view, at which detail
  update(camera, width, height, dpr = 1) {
    const u = this.u; u.uDpr.value = dpr; const ortho = !!camera.isOrthographicCamera; camera.updateMatrixWorld(); this._m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const sig = this._m.elements.join(',') + '|' + width + '|' + height; if (!this._dirty && sig === this._sig) return false; this._sig = sig; this._dirty = false;
    let ppm; if (ortho) { u.uUpp.value = (camera.top - camera.bottom) / camera.zoom / height; ppm = 1 / u.uUpp.value; } else { u.uUpp.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / height; ppm = 1 / (u.uUpp.value * Math.max(0.5, camera.userData.distance || 10)); }
    u.uOrtho.value = ortho ? 1 : 0; this._fr.setFromProjectionMatrix(this._m); const S = this.stats, sp = this._sp, shadows = this.styleDef.shadow > 0; S.drawn = 0; S.calls = 0; S.verts = 0; S.lod = [0, 0, 0]; S.ppm = ppm;
    const live = [];
    for (const k of this.kinds.values()) { const { pos, rs, leaf, flower } = k.src, A = k.attr; let c = 0;
      for (let i = 0; i < k.n; i++) { sp.center.set(pos[i * 3], pos[i * 3 + 1] + k.H0 * 0.5, pos[i * 3 + 2]); sp.radius = k.rad; if (!this._fr.intersectsSphere(sp)) continue;
        A.iPos.array.set(pos.subarray(i * 3, i * 3 + 3), c * 3); A.iRS.array.set(rs.subarray(i * 4, i * 4 + 4), c * 4); A.iLeaf.array.set(leaf.subarray(i * 3, i * 3 + 3), c * 3); A.iFlower.array.set(flower.subarray(i * 3, i * 3 + 3), c * 3); c++; }
      k.vis = c; for (const a of Object.values(A)) { a.clearUpdateRanges?.(); a.needsUpdate = true; }
      const px = Math.max(k.H0, k.S0) * ppm * (k.hb.lodScale || 1), h = k.lod === 2 ? 0.88 : 1, h1 = k.lod >= 1 ? 0.88 : 1; let lod = this.detail === 'auto' ? (px > LOD_PX[1] * h ? 2 : px > LOD_PX[0] * h1 ? 1 : 0) : this.detail; k.want = lod; if (c) live.push(k); }
    // a budget on what is submitted: the kinds that cost most step down first
    const cost = (k, l) => this._peek(k, l) * k.vis; let total = live.reduce((s, k) => s + cost(k, k.want), 0), guard = 0;
    while (total > this.budget && guard++ < 200) { let worst = null, wc = 0; for (const k of live) if (k.want > 0) { const c = cost(k, k.want); if (c > wc) { wc = c; worst = k; } } if (!worst) break; total -= wc; worst.want--; total += cost(worst, worst.want); }
    for (const k of this.kinds.values()) { const on = k.vis > 0; if (on) { k.lod = k.want; this._level(k, k.lod); }
      k.lods.forEach((L, l) => { if (!L) return; const show = on && l === k.lod; for (const m of L.meshes) { m.visible = show && (!m.userData.shadow || shadows); if (show) m.geometry.instanceCount = k.vis; } if (show) { S.drawn += k.vis; S.lod[l] += k.vis; S.calls += L.meshes.length * (shadows ? 1 : 0.5); S.verts += L.verts * k.vis; } }); }
    return true;
  }
  _peek(k, lod) { const L = k.lods[lod]; if (L) return L.verts; const g = this.built(k, lod); return g.fill.position.length / 3 + g.stroke.position.length / 3; }
  dispose() { this.clear(); for (const m of Object.values(this.mats)) m.dispose(); this.geos.clear(); }
}
