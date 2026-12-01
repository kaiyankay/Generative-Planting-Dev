// Phase 04 · the placed plants in the site scene. One layer, read by Plan and Axo alike (the Section reads the same list).
//
// Every plant is drawn at its own position and at its own radius, in metres, in the scene of the site model:
//   symbol   a flat plan symbol of the plant's radius lying on the ground (the prototype's symbol: a disc, petals, a centre).
//            Seen from above it is the plan; in Axo it is the footprint.
//   volume   only in Axo, and only where the mix records a HEIGHT: a low dome of that radius and that height.
//            A plant without a recorded height gets no volume: its footprint is all that is known, and the view says so.
// The paler symbol marks a plant whose fit to the conditions is unknown. Nothing here decides a position: the list is the
// placement result, drawn.
import * as THREE from 'three';

const PETALS = { Shrub: 8, Tree: 8, Groundcover: 7, Grass: 11, Fern: 6, Perennial: 5 };
const hex = (c) => new THREE.Color(c);
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };

// the prototype's plant symbol, on a canvas (the same drawing as symbolSvg below)
function symbolCanvas(color, form, known, size = 160) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), R = size / 2, r = R * 0.94, n = PETALS[form] || 5;
  g.translate(R, R); g.beginPath(); g.arc(0, 0, r, 0, 6.2832); g.fillStyle = color; g.globalAlpha = known ? 0.6 : 0.34; g.fill(); g.globalAlpha = 1; g.lineWidth = Math.max(1.2, r * 0.055); g.strokeStyle = known ? '#637d5b' : '#8b9c84'; if (!known) g.setLineDash([r * 0.16, r * 0.1]); g.stroke(); g.setLineDash([]);
  for (let k = 0; k < n; k++) { g.save(); g.rotate((k * 6.2832) / n); g.beginPath(); g.ellipse(0, -r * 0.46, r * 0.25, r * 0.44, 0, 0, 6.2832); g.fillStyle = color; g.globalAlpha = known ? 0.3 : 0.16; g.fill(); g.globalAlpha = known ? 1 : 0.6; g.lineWidth = Math.max(0.8, r * 0.035); g.strokeStyle = '#72846a'; g.stroke(); g.restore(); }
  g.globalAlpha = known ? 1 : 0.55; g.beginPath(); g.arc(0, 0, Math.max(2, r * 0.12), 0, 6.2832); g.fillStyle = '#53664d'; g.fill();
  return c;
}
// the same symbol as an SVG fragment, for the tray, the inspector and the schedule
export function symbolSvg(color, form, x, y, r, known = true) {
  const n = PETALS[form] || 5; let s = `<circle r="${r}" fill="${color}" fill-opacity="${known ? 0.6 : 0.34}" stroke="${known ? '#637d5b' : '#8b9c84'}" stroke-width="${Math.max(0.22, r * 0.055)}"${known ? '' : ` stroke-dasharray="${r * 0.16} ${r * 0.1}"`}/>`;
  for (let k = 0; k < n; k++) s += `<ellipse cy="${-r * 0.46}" rx="${r * 0.25}" ry="${r * 0.44}" transform="rotate(${(k * 360) / n})" fill="${color}" fill-opacity="${known ? 0.3 : 0.16}" stroke="#72846a" stroke-width="${Math.max(0.13, r * 0.035)}"/>`;
  return `<g transform="translate(${x} ${y})">${s}<circle r="${Math.max(0.27, r * 0.12)}" fill="#53664d"/></g>`;
}

export class PlantLayer {
  constructor(scene) {
    this.sc = scene; this.group = new THREE.Group(); this.group.name = 'planting'; scene.scene.add(this.group); this.tex = new Map(); this.key = null; this.count = 0; this.volumes = 0; this.flat = 0;
    this.quad = new THREE.PlaneGeometry(2, 2); this.quad.rotateX(-Math.PI / 2);
    // a low dome, radius 1 and height 1, shaded by height so that it reads as a volume without any light
    const d = new THREE.SphereGeometry(1, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2), pos = d.attributes.position, col = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) { const k = 0.8 + 0.2 * pos.getY(i); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k; } d.setAttribute('color', new THREE.BufferAttribute(col, 3)); this.dome = d;
  }
  _texture(color, form, known) { const k = color + form + known; let t = this.tex.get(k); if (!t) { t = new THREE.CanvasTexture(symbolCanvas(color, form, known)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.sc.renderer.capabilities.getMaxAnisotropy(); this.tex.set(k, t); } return t; }
  clear() { for (const o of [...this.group.children]) { this.group.remove(o); if (o.material && !o.userData.sharedMat) o.material.dispose(); if (o.dispose) o.dispose(); } this.count = this.volumes = this.flat = 0; }
  // plants: [{ id, x, y, radiusM, heightM, fit }], styleOf(q) -> { color, form, dim }. key: anything that changes when the list does
  set(plants, styleOf, { key = null, volumes = false } = {}) {
    const k = key + '|' + volumes; if (key !== null && k === this.key) return; this.key = k; this.clear(); const sc = this.sc, by = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), N = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(), T = new THREE.Vector3();
    for (const q of plants) { const st = styleOf(q), kk = st.color + '|' + st.form + '|' + (q.fit !== 'unknown') + '|' + (st.dim ? 1 : 0); let e = by.get(kk); if (!e) by.set(kk, e = { st, known: q.fit !== 'unknown', list: [] }); e.list.push(q); }
    for (const e of by.values()) {
      const mat = new THREE.MeshBasicMaterial({ map: this._texture(e.st.color, e.st.form, e.known), transparent: true, opacity: e.st.dim ? 0.3 : 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide });
      const mesh = new THREE.InstancedMesh(this.quad, mat, e.list.length); mesh.renderOrder = 19.2; mesh.frustumCulled = false;      // before the crowns of the existing trees (their depth pass is 20): planting under a crown is seen through its veil, like the bed itself
      // each symbol lies ON the ground where it stands: tilted to the slope under it (four heights at its rim), a little above it
      e.list.forEach((q, i) => { const r = q.radiusM, z0 = sc.zAt(q.x, q.y), zE = sc.zAt(q.x + r, q.y), zW = sc.zAt(q.x - r, q.y), zN = sc.zAt(q.x, q.y + r), zS = sc.zAt(q.x, q.y - r), w = sc.W(q.x, q.y, Math.max(z0, (zE + zW + zN + zS) / 4) + 0.08 + r * 0.03);
        N.set(-(zE - zW) / (2 * r), 1, (zN - zS) / (2 * r)).normalize(); Q.setFromUnitVectors(up, N); Q2.setFromAxisAngle(up, hash(q.id) * 6.2832); Q.multiply(Q2); S.set(r, 1, r); M.compose(T.copy(w), Q, S); mesh.setMatrixAt(i, M); }); mesh.instanceMatrix.needsUpdate = true; this.group.add(mesh); this.count += e.list.length;
      const tall = volumes ? e.list.filter((q) => typeof q.heightM === 'number' && q.heightM > 0) : []; if (volumes) this.flat += e.list.length - tall.length;
      if (tall.length) { const c = hex(e.st.color).lerp(new THREE.Color('#ffffff'), e.known ? 0.22 : 0.55), body = new THREE.InstancedMesh(this.dome, new THREE.MeshBasicMaterial({ color: c, vertexColors: true, transparent: !!e.st.dim, opacity: e.st.dim ? 0.3 : 1 }), tall.length), rim = new THREE.InstancedMesh(this.dome, new THREE.MeshBasicMaterial({ color: e.st.dim ? '#c3cdbd' : e.known ? '#5f7558' : '#8d9f85', side: THREE.BackSide }), tall.length);
        body.renderOrder = 19.6; rim.renderOrder = 19.4; body.frustumCulled = rim.frustumCulled = false; Q.identity();
        tall.forEach((q, i) => { const z = sc.zAt(q.x, q.y) + 0.02, w = sc.W(q.x, q.y, z), ed = Math.max(0.012, Math.min(0.04, q.radiusM * 0.05)); S.set(q.radiusM, q.heightM, q.radiusM); M.compose(T.copy(w), Q, S); body.setMatrixAt(i, M); S.set(q.radiusM + ed, q.heightM + ed, q.radiusM + ed); M.compose(T.copy(w), Q, S); rim.setMatrixAt(i, M); });
        body.instanceMatrix.needsUpdate = rim.instanceMatrix.needsUpdate = true; this.group.add(rim, body); this.volumes += tall.length; }
    }
    sc.requestRender();
  }
  show(on) { if (this.group.visible !== !!on) { this.group.visible = !!on; this.sc.requestRender(); } }
}
