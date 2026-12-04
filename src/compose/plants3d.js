// Phase 04 · the placed plants in the site scene. One layer, read by Plan and Axo alike (the Section reads the same list).
//
// Every plant is drawn at its own position and at its own radius, in metres, in the scene of the site model. The drawing of a
// plant is Phase 03's: the six plant forms of src/mixui/forms.js (Tree · Shrub · Grass · Groundcover · Perennial · Fern) in
// the identifying colour the mix gives each member. Nothing is redrawn here; the same glyph function draws both stages.
//
//   plan      the TOP VIEW of the plant's form, lying on the ground, scaled to its operational radius, with a thin circle
//             at exactly that radius. Seen from above it is the plan.
//   axo       where the mix records a HEIGHT: the SIDE VIEW of the form standing at that height and that width, over a
//             plain footprint circle. A plant without a recorded height gets no standing form: its top view on the ground is
//             all that is known, and the view says so. No height is assumed.
//   diag      only when the diagnostic layer asks for it (styleOf -> flag): a plant whose fit to the conditions is unknown
//             is drawn paler, with a dashed circle. The design view draws every placed plant alike.
// Nothing here decides a position: the list is the placement result, drawn.
import * as THREE from 'three';
import { glyph } from '../mixui/forms.js';

const GW = 30, GR = 14.6;      // Phase 03 draws a top view at w = 30 (its swatch size); the drawing reaches about 14.6 from its centre
const NS = 'http://www.w3.org/2000/svg';
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
const n3 = (v) => Math.round(v * 1000) / 1000;

// one plant in plan, as an SVG fragment: the circle of its real radius r and Phase 03's top view of its form inside it.
// flagged: the diagnostic drawing of a plant whose fit is unknown (paler, dashed). Used by the tray, the inspector, the
// schedule, the exported plan drawing and (through a texture) the scene.
export function symbolSvg(color, form, x, y, r, known = true, seed = 1) {
  const k = r / GR, sw = Math.max(0.012, r * 0.035);
  return `<g transform="translate(${n3(x)} ${n3(y)})"><circle r="${n3(r)}" fill="${color}" fill-opacity="${known ? 0.24 : 0.07}" stroke="${known ? '#6f8467' : '#a3ad9d'}" stroke-width="${n3(sw)}"${known ? '' : ` stroke-dasharray="${n3(r * 0.16)} ${n3(r * 0.1)}"`}/><g transform="scale(${n3(k)})"${known ? '' : ' opacity=".5"'}>${glyph({ f: form, c: color }, 0, 0, GW, 0, seed, true)}</g></g>`;
}
// a plain footprint: the circle of the real radius alone (under a standing form in Axo)
const footSvg = (color, known) => `<circle r="1" fill="${color}" fill-opacity="${known ? 0.2 : 0.07}" stroke="${known ? '#7f9177' : '#a3ad9d'}" stroke-width=".04"${known ? '' : ' stroke-dasharray=".16 .1"'}/>`;
// Phase 03's side view of a form, standing wM wide and hM high. -> { svg, wM, hM, baseM }: the picture and the size of its frame in metres
function sideSvg(color, form, wM, hM, known) {
  const U = 78 / Math.max(wM, hM, 0.05), w = Math.max(6, wM * U), h = Math.max(4, hM * U), padX = 11, padTop = 12 + h * 0.15, padBot = 3, W = w + 2 * padX, H = h + padTop + padBot;
  return { svg: `<svg xmlns="${NS}" viewBox="${n3(-W / 2)} ${n3(-(h + padTop))} ${n3(W)} ${n3(H)}"><g${known ? '' : ' opacity=".5"'}>${glyph({ f: form, c: color }, 0, 0, w, h, 1)}</g></svg>`, wM: W / U, hM: H / U, baseM: padBot / U, px: [Math.round(Math.min(512, Math.max(96, W * 3.2))), Math.round(Math.min(512, Math.max(96, H * 3.2)))] };
}

export class PlantLayer {
  constructor(scene) {
    this.sc = scene; this.group = new THREE.Group(); this.group.name = 'planting'; scene.scene.add(this.group); this.tex = new Map(); this.key = null; this.count = 0; this.volumes = 0; this.flat = 0; this.pending = 0; this.upright = []; this._az = null;
    this.quad = new THREE.PlaneGeometry(2, 2); this.quad.rotateX(-Math.PI / 2);
    this.card = new THREE.PlaneGeometry(1, 1); this.card.translate(0, 0.5, 0);      // a standing card: its foot on the ground line, one unit wide and high
  }
  // a picture drawn by Phase 03's code, as a texture. It is filled in when the browser has drawn it (a moment later).
  _svgTexture(key, svg, w, h) {
    let t = this.tex.get(key); if (t) return t; const c = document.createElement('canvas'); c.width = w; c.height = h; t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.sc.renderer.capabilities.getMaxAnisotropy(); this.tex.set(key, t);
    const img = new Image(); this.pending++; img.onload = () => { c.getContext('2d').drawImage(img, 0, 0, w, h); t.needsUpdate = true; this.pending--; this.sc.requestRender(); }; img.onerror = () => { this.pending--; };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); return t;
  }
  _top(color, form, known, v) { return this._svgTexture(['top', color, form, known, v].join('|'), `<svg xmlns="${NS}" viewBox="-1.04 -1.04 2.08 2.08">${symbolSvg(color, form, 0, 0, 1, known, v + 1)}</svg>`, 192, 192); }
  _foot(color, known) { return this._svgTexture(['foot', color, known].join('|'), `<svg xmlns="${NS}" viewBox="-1.04 -1.04 2.08 2.08">${footSvg(color, known)}</svg>`, 128, 128); }
  clear() { for (const o of [...this.group.children]) { this.group.remove(o); if (o.material) o.material.dispose(); if (o.dispose) o.dispose(); } this.count = this.volumes = this.flat = 0; this.upright = []; }
  // plants: [{ id, x, y, radiusM, heightM, fit }], styleOf(q) -> { color, form, opacity?, flag? }. key: anything that changes when the list does
  set(plants, styleOf, { key = null, volumes = false } = {}) {
    const k = key + '|' + volumes; if (key !== null && k === this.key) return; this.key = k; this.clear(); const sc = this.sc, by = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), N = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(), T = new THREE.Vector3();
    for (const q of plants) { const st = styleOf(q), known = !st.flag, tall = volumes && typeof q.heightM === 'number' && q.heightM > 0, v = tall ? 0 : Math.floor(hash(q.id + 'v') * 2), op = st.opacity ?? 1, kk = [st.color, st.form, known, tall ? 'f' : 't' + v, op].join('|'); let e = by.get(kk); if (!e) by.set(kk, e = { st, known, tall, v, op, list: [] }); e.list.push(q); }
    for (const e of by.values()) {
      const mat = new THREE.MeshBasicMaterial({ map: e.tall ? this._foot(e.st.color, e.known) : this._top(e.st.color, e.st.form, e.known, e.v), transparent: true, opacity: e.op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide });
      const mesh = new THREE.InstancedMesh(this.quad, mat, e.list.length); mesh.renderOrder = 19.2; mesh.frustumCulled = false;      // before the crowns of the existing trees (their depth pass is 20): planting under a crown is seen through its veil, like the bed itself
      // each symbol lies ON the ground where it stands: tilted to the slope under it (four heights at its rim), a little above it
      e.list.forEach((q, i) => { const r = q.radiusM, z0 = sc.zAt(q.x, q.y), zE = sc.zAt(q.x + r, q.y), zW = sc.zAt(q.x - r, q.y), zN = sc.zAt(q.x, q.y + r), zS = sc.zAt(q.x, q.y - r), w = sc.W(q.x, q.y, Math.max(z0, (zE + zW + zN + zS) / 4) + 0.08 + r * 0.03);
        N.set(-(zE - zW) / (2 * r), 1, (zN - zS) / (2 * r)).normalize(); Q.setFromUnitVectors(up, N); Q2.setFromAxisAngle(up, hash(q.id) * 6.2832); Q.multiply(Q2); S.set(r * 1.04, 1, r * 1.04); M.compose(T.copy(w), Q, S); mesh.setMatrixAt(i, M); }); mesh.instanceMatrix.needsUpdate = true; this.group.add(mesh); this.count += e.list.length;
      if (volumes && !e.tall) this.flat += e.list.length;
      if (e.tall) {
        // the standing forms: one picture per radius and height of a member (plants of one member share both)
        // R3.2 · the ink of a standing form writes depth: a plant in front covers the one behind it, whatever the drawing order
        const sizes = new Map(); for (const q of e.list) { const sk = q.radiusM + '|' + q.heightM; (sizes.get(sk) || sizes.set(sk, []).get(sk)).push(q); }
        for (const [sk, list] of sizes) { const q0 = list[0], G = sideSvg(e.st.color, e.st.form, q0.radiusM * 2, q0.heightM, e.known), tex = this._svgTexture(['side', e.st.color, e.st.form, e.known, sk].join('|'), G.svg, G.px[0], G.px[1]);
          const body = new THREE.InstancedMesh(this.card, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: e.op, depthWrite: true, alphaTest: 0.08, side: THREE.DoubleSide }), list.length); body.renderOrder = 19.6; body.frustumCulled = false; body.userData = { list, G }; this.group.add(body); this.upright.push(body); this.volumes += list.length; }
      }
    }
    this._az = null; this.face(); sc.requestRender();
  }
  // the standing forms turn about their own foot to face the viewer (they are drawings of a side view, not solids)
  face() {
    if (!this.upright.length) return; const cam = this.sc.camera, tg = this.sc.controls.target, az = Math.atan2(cam.position.x - tg.x, cam.position.z - tg.z); if (this._az !== null && Math.abs(az - this._az) < 0.004) return; this._az = az;
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), az), S = new THREE.Vector3(), sc = this.sc;
    for (const body of this.upright) { const { list, G } = body.userData; S.set(G.wM, G.hM, 1); list.forEach((q, i) => { const w = sc.W(q.x, q.y, sc.zAt(q.x, q.y) + 0.03 - G.baseM); M.compose(w, Q, S); body.setMatrixAt(i, M); }); body.instanceMatrix.needsUpdate = true; }
    sc.requestRender();
  }
  show(on) { if (this.group.visible !== !!on) { this.group.visible = !!on; this.sc.requestRender(); } }
}
