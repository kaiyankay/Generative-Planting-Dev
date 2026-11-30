// Phase 03 refinement · SIX REUSABLE PLANT FORMS and the drawing of a whole mix. SVG strings only; no DOM, no library.
//
//   tree · shrub · grass · groundcover · perennial · fern
//
// Where this comes from: the form recipes of the earlier planting-db workspace (design/js/plantforms.js, botanical.js).
// Taken over from there: the seeded generator (hashId, seeded), the rule "growth form picks the builder, the plant's own
// height and spread set the envelope, nothing is written per species by name", and the builders' anatomy (a tree is a trunk
// that forks into leaf masses inside a crown envelope; a shrub is stems under a mound; a grass is blades fanning from one
// base; a perennial is a basal clump with flower stalks; a fern is fronds arching from one crown; a ground cover is a low
// mat). There they were 3D meshes; here they are thin-line elevations in the manner of an architectural planting section:
// white ground, one ink, a pale wash.
//
// What a drawing may say, and what it may not:
//   from the mix       which form (growth form), how tall and how wide where the knowledge has a size, how much of the mix
//                      (the proportion the mix records), a flower colour where one is recorded, evergreen or not
//   drawing only       the silhouette, the number of blades, lobes and stems, where a plant stands in the sketch
//   size not on record the plant is drawn at a typical size for its form, in a lighter line (class "nk")
// The sketch of a mix is a composition sample: layers and proportions at a glance. It is not a planting plan, not a number
// of plants and not to scale (heights are compressed so that a tree and a ground cover fit one drawing).

export function hashId(id) { let h = 2166136261; for (const ch of String(id)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function seeded(id) { let t = hashId(id); return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }

export const FORMS = ['tree', 'shrub', 'grass', 'groundcover', 'perennial', 'fern'];
export const FORM_LABEL = { tree: 'Tree', shrub: 'Shrub', grass: 'Grass', groundcover: 'Groundcover', perennial: 'Perennial', fern: 'Fern' };
// a typical size per form (m), used ONLY to draw a plant whose size is not on record
const TYPICAL = { tree: [8, 2.6], shrub: [1.5, 0.7], grass: [0.9, 0.35], groundcover: [0.15, 0.45], perennial: [0.75, 0.25], fern: [0.8, 0.5] };
const INK = '#3F443C', INK_BACK = '#8B9087', INK_NK = '#8D9289';
const WASH = { tree: '#CBD6C3', shrub: '#C3D0BA', grass: '#DEDCB8', groundcover: '#C9D4BB', perennial: '#D3DCC6', fern: '#BBCFB4' };
const WASH_EVERGREEN = { tree: '#BCCBB9', shrub: '#B4C5B1', groundcover: '#BBCAB2', fern: '#AFC6AC' };
// recorded flower colour words -> a muted accent; green and unknown words draw no accent
export const ACCENT = { white: '#F6F3EA', cream: '#EFE7C9', pink: '#E2BBC4', red: '#CF958A', purple: '#BBA8CC', violet: '#BBA8CC', blue: '#A9BBD3', yellow: '#E6D38F', orange: '#E2B98E', bronze: '#C9A985' };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f1 = (v) => (Math.round(v * 10) / 10).toString();
const P = (x, y) => `${f1(x)},${f1(y)}`;

// which of the six forms a member of a mix is drawn as
export function formOf(m) {
  const gf = String(m.growthForm || '').toLowerCase(), h = typeof m.heightM === 'number' ? m.heightM : null;
  if (gf === 'tree') return 'tree';
  if (gf === 'shrub') return h !== null && h <= 0.3 ? 'groundcover' : 'shrub';
  if (gf === 'grass' || gf === 'sedge') return 'grass';
  if (gf === 'fern') return 'fern';
  if (gf === 'forb' || gf === 'bulb') return h !== null && h <= 0.12 ? 'groundcover' : 'perennial';
  return 'perennial';
}
export const accentOf = (m) => { for (const c of m.flowerColours || []) if (ACCENT[String(c).toLowerCase()]) return ACCENT[String(c).toLowerCase()]; return null; };

// ------------------------------------------------------------------------------------------------ the six forms
// Every builder draws in a local frame: the plant stands on (0, 0), y grows downward, w is the full spread and h the
// height in pixels. It returns { mask, wash, line }: the silhouette (filled white, so a plant in front hides the one
// behind it), the pale wash, and the ink.
function blob(cx, cy, rx, ry, rand, lobes) {
  // a closed outline of outward bumps around an ellipse: the "cloud" of a crown or a mound
  const pts = []; for (let i = 0; i < lobes; i++) { const a = (i / lobes) * Math.PI * 2 + (rand() - 0.5) * 0.25, k = 0.9 + rand() * 0.16; pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); }
  let d = `M${P(...pts[0])}`; const segs = [];
  for (let i = 0; i < lobes; i++) { const a = pts[i], b = pts[(i + 1) % lobes], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, ox = mx - cx, oy = my - cy, L = Math.hypot(ox, oy) || 1, len = Math.hypot(b[0] - a[0], b[1] - a[1]), push = len * (0.34 + rand() * 0.14), c = [mx + (ox / L) * push, my + (oy / L) * push];
    d += ` Q${P(...c)} ${P(...b)}`; segs.push(`M${P(...a)} Q${P(...c)} ${P(...b)}`); }
  return { closed: d + 'Z', segs, pts };
}
function tree(w, h, rand) {
  const trunkH = h * (0.3 + rand() * 0.06), tw = Math.max(1.1, Math.min(w * 0.035, h * 0.02)), crownH = h - trunkH * 0.82, rx = w / 2, ry = crownH / 2, cy = -(h - ry), lean = (rand() - 0.5) * w * 0.05;
  const B = blob(lean, cy, rx * 0.96, ry * 0.96, rand, Math.max(7, Math.min(11, Math.round(5 + w / 14))));
  // the hand leaves a bump or two open; the trunk forks into the crown
  const skip = Math.floor(rand() * B.segs.length), outline = B.segs.filter((_, i) => i !== skip).join(' ');
  let inner = ''; const n = w > 36 ? 3 : 2;
  for (let i = 0; i < n; i++) { const a = -Math.PI * (0.2 + 0.6 * (i + rand() * 0.6) / n), px = lean + Math.cos(a) * rx * 0.42, py = cy + Math.sin(a) * ry * 0.38 + ry * 0.1, r = rx * (0.2 + rand() * 0.08); inner += ` M${P(px - r, py)} Q${P(px - r * 0.2, py - r * 1.1)} ${P(px + r, py - r * 0.1)}`; }
  const top = -trunkH, fork = `M${P(-tw, 0)} L${P(-tw * 0.7 + lean * 0.5, top)} L${P(lean - rx * 0.36, cy + ry * 0.25)} M${P(tw, 0)} L${P(tw * 0.7 + lean * 0.5, top)} L${P(lean + rx * 0.34, cy + ry * 0.18)} M${P(lean * 0.5, top - 1)} L${P(lean + rx * 0.02, cy - ry * 0.05)}`;
  return { mask: B.closed, wash: B.closed, line: outline + inner, stem: fork };
}
function shrub(w, h, rand) {
  const rx = w / 2, ry = h * 0.4, cy = -(h - ry), B = blob(0, cy, rx * 0.97, ry * 0.97, rand, Math.max(6, Math.min(9, Math.round(4 + w / 9))));
  const skip = Math.floor(rand() * B.segs.length), outline = B.segs.filter((_, i) => i !== skip).join(' ');
  let stems = ''; const n = 3 + Math.floor(rand() * 2);
  for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * 2 - 1; stems += ` M${P(t * w * 0.05, 0)} Q${P(t * w * 0.12, -h * 0.22)} ${P(t * rx * 0.5, cy + ry * 0.3)}`; }
  const r = rx * 0.3, inner = ` M${P(-r * 1.3, cy)} Q${P(-r * 0.4, cy - r)} ${P(r * 0.5, cy - r * 0.2)}`;
  // the skirt of the mound, so the silhouette closes to the ground
  const skirt = `M${P(-rx * 0.5, cy + ry * 0.5)} L${P(-w * 0.07, 0)} L${P(w * 0.07, 0)} L${P(rx * 0.5, cy + ry * 0.5)} Z`;
  return { mask: B.closed + ' ' + skirt, wash: B.closed, line: outline + inner, stem: stems };
}
function grass(w, h, rand, { sedge = false, upright = false } = {}) {
  if (upright) w *= 0.72;
  const n = Math.max(7, Math.min(15, Math.round(6 + w / 3.2))); let d = '';
  for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * 2 - 1, tt = t + (rand() - 0.5) * 0.12, reach = w * 0.5 * tt, droop = Math.abs(tt), top = -h * (sedge ? 0.72 : 0.86) * (1 - droop * droop * 0.42) * (0.88 + rand() * 0.14);
    const cx = reach * 0.28, cyy = top * (1.05 + droop * 0.25), ex = reach, ey = top * (1 - droop * (sedge ? 0.55 : 0.34));
    d += ` M${P(t * w * 0.035, 0)} Q${P(cx, cyy)} ${P(ex, ey)}`; }
  let culm = '';
  if (!sedge) { const k = 2 + Math.floor(rand() * 3); for (let i = 0; i < k; i++) { const t = (rand() - 0.5) * 0.7, x = t * w * 0.5, y = -h * (0.92 + rand() * 0.08); culm += ` M${P(t * w * 0.05, 0)} Q${P(x * 0.5, y * 0.6)} ${P(x, y)}`; for (let j = 0; j < 3; j++) culm += ` M${P(x - 1.4, y + 2.2 + j * 2.6)} l1.4,-2.4 l1.4,2.4`; } }
  const hh = h * (sedge ? 0.6 : 0.72), hull = `M${P(-w * 0.2, 0)} Q${P(-w * 0.56, -hh * 0.5)} ${P(-w * 0.3, -hh * 0.86)} Q${P(0, -hh * 1.16)} ${P(w * 0.3, -hh * 0.86)} Q${P(w * 0.56, -hh * 0.5)} ${P(w * 0.2, 0)} Z`;
  return { mask: hull, wash: hull, line: d, stem: culm, washOpacity: 0.5 };
}
function groundcover(w, h, rand) {
  const hh = Math.max(4, h), n = Math.max(4, Math.round(w / 7)); let d = `M${P(-w / 2, 0)}`, top = [];
  for (let i = 0; i < n; i++) { const x0 = -w / 2 + (i / n) * w, x1 = -w / 2 + ((i + 1) / n) * w, edgeK = Math.sin(((i + 0.5) / n) * Math.PI), y = -hh * (0.45 + 0.55 * edgeK) * (0.8 + rand() * 0.3); d += ` Q${P((x0 + x1) / 2, y * 1.5)} ${P(x1, i === n - 1 ? 0 : y * 0.3)}`; top.push([(x0 + x1) / 2, y]); }
  let ticks = ''; for (const [x, y] of top) if (rand() > 0.35) ticks += ` M${P(x - 1.6, y * 0.55)} l1.6,-1.8 l1.6,1.8`;
  return { mask: d + 'Z', wash: d + 'Z', line: d, stem: ticks, dots: top.filter(() => rand() > 0.45).map(([x, y]) => [x + (rand() - 0.5) * 3, y * 1.05 - 1.2, 1.1]) };
}
function perennial(w, h, rand, { head = 'daisy' } = {}) {
  const n = Math.max(3, Math.min(7, Math.round(2 + w / 5))), heads = []; let stems = '', leaves = '';
  for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : (i / (n - 1)) * 2 - 1, tt = t + (rand() - 0.5) * 0.2, x = tt * w * 0.44, y = -h * (0.78 + rand() * 0.22) * (1 - Math.abs(tt) * 0.16); stems += ` M${P(t * w * 0.06, 0)} Q${P(x * 0.35, y * 0.55)} ${P(x, y)}`; heads.push([x, y]); }
  const k = 5 + Math.floor(rand() * 3); for (let i = 0; i < k; i++) { const t = (i / (k - 1)) * 2 - 1, ex = t * w * 0.42, ey = -h * (0.16 + rand() * 0.14); leaves += ` M${P(t * w * 0.04, 0)} Q${P(ex * 0.5, ey * 1.5)} ${P(ex, ey)}`; }
  const r = Math.max(1.6, Math.min(3.4, h * 0.05 + 1)); let headLine = '', dots = [];
  for (const [x, y] of heads) {
    if (head === 'spike') { const L = Math.max(6, h * 0.22); dots.push([x, y + L * 0.42, Math.max(1.2, r * 0.46), L * 0.46]); }
    else if (head === 'umbel') { for (let j = -1; j <= 1; j++) { headLine += ` M${P(x, y + r * 1.6)} L${P(x + j * r * 1.2, y)}`; dots.push([x + j * r * 1.2, y - 0.5, r * 0.62]); } }
    else if (head === 'globe') { dots.push([x, y, r * 1.25]); }
    else dots.push([x, y, r]);
  }
  const hull = `M${P(-w * 0.44, -h * 0.2)} L${P(-w * 0.3, -h * 0.5)} L${P(0, -h * 0.62)} L${P(w * 0.3, -h * 0.5)} L${P(w * 0.44, -h * 0.2)} L0,0 Z`;
  return { mask: hull, wash: null, line: leaves, stem: stems + headLine, dots, washOpacity: 0 };
}
function fern(w, h, rand) {
  const n = Math.max(5, Math.min(9, Math.round(4 + w / 8))); let ribs = '', pinnae = '';
  for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * 2 - 1, tt = t + (rand() - 0.5) * 0.14, ex = tt * w * 0.5, droop = Math.abs(tt), ey = -h * (0.92 - droop * 0.62) * (0.9 + rand() * 0.14), cx = ex * 0.34, cy = -h * (1.12 - droop * 0.2);
    ribs += ` M0,0 Q${P(cx, cy)} ${P(ex, ey)}`;
    const steps = Math.max(4, Math.round(Math.hypot(ex, ey) / 6.5));
    for (let j = 2; j < steps; j++) { const u = j / steps, a = 1 - u, bx = a * a * 0 + 2 * a * u * cx + u * u * ex, by = 2 * a * u * cy + u * u * ey, dx = 2 * a * cx + 2 * u * (ex - cx), dy = 2 * a * cy + 2 * u * (ey - cy), L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, len = (1 - u) * Math.min(4.2, w * 0.08) + 0.8; pinnae += ` M${P(bx + nx * len, by + ny * len)} L${P(bx, by)} L${P(bx - nx * len, by - ny * len)}`; } }
  const hull = `M${P(-w * 0.1, 0)} Q${P(-w * 0.5, -h * 0.2)} ${P(-w * 0.4, -h * 0.5)} Q${P(0, -h * 0.98)} ${P(w * 0.4, -h * 0.5)} Q${P(w * 0.5, -h * 0.2)} ${P(w * 0.1, 0)} Z`;
  return { mask: hull, wash: hull, line: ribs, stem: pinnae, washOpacity: 0.34, thinStem: true };
}
const BUILD = { tree, shrub, grass, groundcover, perennial, fern };
const HEADS = ['daisy', 'spike', 'umbel'];

// one plant as SVG, standing on (x, base)
function plant(form, x, base, w, h, { seed, wash, accent, back = false, nk = false, variant = {} }) {
  const rand = seeded(seed), g = BUILD[form](w, h, rand, variant), ink = nk ? INK_NK : back ? INK_BACK : INK, sw = back ? 0.75 : 0.95;
  const wo = g.washOpacity === undefined ? 0.62 : g.washOpacity;
  let s = `<g transform="translate(${f1(x)},${f1(base)})">`;
  s += `<path d="${g.mask}" fill="#fff" stroke="none"/>`;
  if (g.wash && wo) s += `<path d="${g.wash}" fill="${wash}" fill-opacity="${nk ? wo * 0.6 : wo}" stroke="none"/>`;
  if (g.stem) s += `<path d="${g.stem}" fill="none" stroke="${g.thinStem && !nk ? INK_BACK : ink}" stroke-width="${g.thinStem ? sw * 0.5 : sw * 0.8}" stroke-linecap="round" stroke-linejoin="round"/>`;
  s += `<path d="${g.line}" fill="none" stroke="${ink}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
  for (const d of g.dots || []) s += d.length === 4 ? `<ellipse cx="${f1(d[0])}" cy="${f1(d[1])}" rx="${f1(d[2])}" ry="${f1(d[3])}" fill="${accent || '#fff'}" stroke="${ink}" stroke-width="${sw * 0.8}"/>` : `<circle cx="${f1(d[0])}" cy="${f1(d[1])}" r="${f1(d[2])}" fill="${accent || '#fff'}" stroke="${ink}" stroke-width="${sw * 0.8}"/>`;
  return s + '</g>';
}
const variantOf = (m, form) => (form === 'grass' ? { sedge: String(m.growthForm).toLowerCase() === 'sedge' || /^(carex|juncus|scirpus|eleocharis)\b/i.test(m.name || ''), upright: hashId(m.plantId || m.name || m.id) % 2 === 1 } : form === 'perennial' ? { head: String(m.growthForm).toLowerCase() === 'bulb' ? 'globe' : HEADS[hashId(m.plantId || m.name || m.id) % HEADS.length] } : {});

// a single form as a small sign (legend, plant list, palette)
export function formIcon(m, { size: px = 34, title = true } = {}) {
  const size = Math.max(px, 40);                                   // drawn at 40 or more and scaled down, so a small sign keeps a fine line
  const form = m.form || formOf(m), nk = typeof m.heightM !== 'number' || typeof m.radiusM !== 'number', [th, tr] = TYPICAL[form];
  const aspect = Math.max(0.35, Math.min(2.4, (2 * (typeof m.radiusM === 'number' ? m.radiusM : tr)) / (typeof m.heightM === 'number' ? m.heightM : th)));
  const room = size - 5, h = form === 'groundcover' ? room * 0.3 : aspect > 1 ? room / Math.sqrt(aspect) : room, w = Math.min(room, form === 'groundcover' ? room : h * aspect);
  const wash = (m.evergreen === true && WASH_EVERGREEN[form]) || WASH[form];
  return `<svg class="formicon" viewBox="0 0 ${size} ${size}" width="${px}" height="${px}" role="img" aria-label="${FORM_LABEL[form]}">${title ? `<title>${FORM_LABEL[form]}${m.name ? ' · ' + esc(m.name) : ''}</title>` : ''}<line x1="2" y1="${size - 2.5}" x2="${size - 2}" y2="${size - 2.5}" stroke="#D5D8D0" stroke-width="1"/>${plant(form, size / 2, size - 2.5, Math.max(8, w), Math.max(5, h), { seed: 'icon|' + (m.plantId || m.name || form), wash, accent: accentOf(m), nk: m.name ? nk : false, variant: variantOf(m, form) })}</svg>`;
}

// ------------------------------------------------------------------------------------------------ the whole mix
// members: [{ id, name, plantId, growthForm, heightM, radiusM, share (0..1 or null), evergreen, flowerColours }]
// The sketch sets the members into one planting: tall ones behind, low ones in front, each as many times as its share of
// the mix suggests, in loose drifts. Deterministic for a mix (seed), so a mix always looks like itself.
export function mixScene(members, { w = 320, h = 150, seed = 'mix', selected = null, pad = 10, caption = true } = {}) {
  if (!members.length) return `<svg class="mixscene" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"></svg>`;
  const base = h - 14, room = base - 8, sc = (v) => Math.pow(Math.max(0.03, v), 0.6);
  const M = members.map((m) => { const form = formOf(m), [th, tr] = TYPICAL[form], hk = typeof m.heightM === 'number', rk = typeof m.radiusM === 'number'; return { m, form, H: hk ? m.heightM : th, R: rk ? m.radiusM : tr, nk: !hk || !rk }; });
  const unit = Math.min(room / (sc(Math.max(...M.map((x) => x.H))) * 1.14), h * 0.56), known = M.filter((x) => typeof x.m.share === 'number' && x.m.share > 0), tot = known.reduce((a, x) => a + x.m.share, 0);
  const span = w - pad * 2, budget = span * 2.3, rank = M.slice().sort((a, b) => b.H - a.H);
  const inst = [];
  for (const x of M) {
    x.hp = Math.max(form0(x.form), unit * sc(x.H)); x.wp = Math.max(9, Math.min(span * 0.62, unit * sc(2 * x.R) * (x.form === 'tree' || x.form === 'shrub' ? 1 : 0.74))); if (x.form === 'groundcover') { x.wp = Math.max(x.wp, 22); x.hp = Math.max(4, Math.min(x.hp, 9)); }
    const share = typeof x.m.share === 'number' && tot > 0 ? x.m.share / tot : 1 / M.length, cap = x.form === 'tree' ? (span > 500 ? 3 : 2) : x.form === 'shrub' ? (span > 500 ? 9 : 5) : span > 500 ? 26 : 14;
    x.n = Math.max(1, Math.min(cap, Math.round((share * budget) / (x.wp * (x.form === 'tree' ? 1.5 : 0.9)))));
    // depth: the tallest third stands behind, the lowest in front
    const r = rank.indexOf(x) / Math.max(1, M.length - 1); x.depth = M.length === 1 ? 1 : r < 0.34 ? 0 : r < 0.7 ? 1 : 2; if (x.form === 'tree') x.depth = 0; if (x.form === 'groundcover') x.depth = 2;
    const rand = seeded(seed + '|' + x.m.id), drifts = Math.max(1, Math.min(3, Math.round(x.n / 3))), centres = []; for (let i = 0; i < drifts; i++) centres.push(pad + x.wp * 0.4 + ((i + 0.15 + rand() * 0.7) / drifts) * (span - x.wp * 0.8));
    // a member that carries the mix (a third of it or more) runs through the whole drawing; the others stand in drifts
    const field = share >= 0.3 || x.form === 'tree';
    for (let i = 0; i < x.n; i++) { const c = centres[i % drifts], k = Math.floor(i / drifts), side = k % 2 ? 1 : -1, off = Math.ceil(k / 2) * x.wp * (0.62 + rand() * 0.3) * side;
      const px = field ? pad + x.wp * 0.3 + ((i + 0.5 + (rand() - 0.5) * 0.7) / x.n) * (span - x.wp * 0.6) : c + off;
      inst.push({ x, px: Math.max(pad + x.wp * 0.3, Math.min(w - pad - x.wp * 0.3, px)), s: 0.86 + rand() * 0.26, i }); }
  }
  // back to front; inside a row from the edges inward so the drawing has a middle
  inst.sort((a, b) => a.x.depth - b.x.depth || b.x.hp * b.s - a.x.hp * a.s);
  let s = `<line x1="${pad - 4}" y1="${base}" x2="${w - pad + 4}" y2="${base}" stroke="#BFC3BA" stroke-width="1"/>`;
  for (const it of inst) { const x = it.x, m = x.m, dim = selected && selected !== m.id, yb = base - (2 - x.depth) * 2.2, wash = (m.evergreen === true && WASH_EVERGREEN[x.form]) || WASH[x.form];
    s += `<g class="pl${selected === m.id ? ' sel' : ''}${x.nk ? ' nk' : ''}" data-member="${esc(m.id)}"${dim ? ' opacity=".28"' : ''}>${it.i === 0 ? `<title>${esc(m.name)} · ${FORM_LABEL[x.form].toLowerCase()}${x.nk ? ' · size not on record, drawn at a typical size' : ''}</title>` : ''}${plant(x.form, it.px, yb, x.wp * it.s, x.hp * it.s, { seed: seed + '|' + m.id + '|' + it.i, wash, accent: accentOf(m), back: x.depth === 0 && M.length > 2 && x.form !== 'tree', nk: x.nk, variant: variantOf(m, x.form) })}</g>`; }
  // a few strokes of ground in front, and the line the section is cut on
  const rg = seeded(seed + '|ground'); let g = ''; for (let i = 0; i < Math.round(span / 46); i++) { const gx = pad + rg() * span; g += ` M${f1(gx)},${base + 3.5} l${f1(5 + rg() * 9)},0`; }
  s += `<path d="${g}" stroke="#C9CCC4" stroke-width="1" fill="none" stroke-linecap="round"/>`;
  return `<svg class="mixscene" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Sketch of the mix: its layers and proportions. Not a planting plan, not to scale.">${s}</svg>`;
}
const form0 = (form) => (form === 'groundcover' ? 4 : form === 'tree' ? 34 : 12);

// the year of a mix in twelve cells: a month is tinted where a source gives flowering for it. rows: [{ flowering: [bool x12] | null, flowerColours }]
export function seasonStrip(rows, { w = 180, h = 7 } = {}) {
  const cw = w / 12; let s = '', any = false;
  for (let i = 0; i < 12; i++) { const on = rows.filter((r) => r.flowering && r.flowering[i]), col = on.map((r) => accentOf(r)).find(Boolean) || (on.length ? '#D9CDB4' : null); if (on.length) any = true;
    s += `<rect x="${f1(i * cw + 0.75)}" y="0.5" width="${f1(cw - 1.5)}" height="${h - 1}" rx="1.5" fill="${col && col !== '#F6F3EA' ? col : on.length ? '#E9E4D2' : '#F2F3EF'}"${on.length ? ` stroke="#B9B4A2" stroke-width=".5"` : ''}><title>${'JFMAMJJASOND'[i]}: ${on.length ? on.length + ' in flower on record' : 'no flowering on record'}</title></rect>`; }
  return `<svg class="seasonstrip" data-any="${any}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Recorded flowering through the year, January to December">${s}</svg>`;
}
