/* Planting Intelligence · Demo Film · Visual Direction 02 — storyboard scenes.
   Each scene is a 1920 x 1080 frame with one seekable GSAP timeline (the form the film's HyperFrames compositions use).
   Pictures are real renders and screenshots of product 6cab752; geometry (beds, zones, level corners) is the product's own,
   projected to the screen by the product at capture time (data.js). What is drawn here is said in each scene's tag. */
(() => {
  const D = window.SB_DATA, A = 'assets/img/', NS = 'http://www.w3.org/2000/svg';
  const UNIT = new Set(['opacity', 'zIndex', 'scale', 'flex', 'fontWeight', 'lineHeight']);
  const css = (o) => { const r = {}; for (const k in o) r[k] = typeof o[k] === 'number' && !UNIT.has(k) ? o[k] + 'px' : o[k]; return r; };
  const el = (tag, cls, parent, style, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (style) Object.assign(e.style, css(style)); if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
  const box = (cls, parent, x, y, w, h, style, html) => el('div', cls, parent, { left: x, top: y, ...(w != null ? { width: w } : {}), ...(h != null ? { height: h } : {}), ...style }, html);
  const pic = (src, parent, style, cls) => { const i = el('img', cls || '', parent, style); i.decoding = 'async'; i.src = A + src; return i; };
  const full = (src, parent, cls) => pic(src, parent, null, 'full ' + (cls || ''));
  const svgEl = (parent, style) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('width', 1920); s.setAttribute('height', 1080); s.setAttribute('viewBox', '0 0 1920 1080'); if (style) Object.assign(s.style, css(style)); parent.appendChild(s); return s; };
  const sv = (parent, tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; };
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v) => Math.max(0, Math.min(1, v));
  const ease = (name) => gsap.parseEase(name);
  const shift = (d, dx, dy, k = 1) => d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x, y) => `${Math.round((+x * k + dx) * 10) / 10},${Math.round((+y * k + dy) * 10) / 10}`);
  const bed = (id) => D.beds.find((b) => b.id === id);
  const nice = (l) => l.replace('Sun 3 – < 6 h', 'sun 3–6 h').replace('Sun ≥ 6 h', 'sun 6 h and more').replace('Sun < 3 h', 'sun under 3 h').replace(' · ', ', ').replace('Open sky', 'open sky').replace('Under crown', 'under crown');
  const m2 = (v) => (v >= 100 ? Math.round(v) : v.toFixed(1)) + ' m²';

  /* ---------- shared pieces ---------- */
  // the tool's own header, cut from a real screenshot: the film keeps it wherever the picture is inside the tool
  const header = (S, src, h = 58, o = 1) => { const d = box('', S.stage, 0, 0, 1920, h, { overflow: 'hidden', background: '#fff', zIndex: 20, opacity: o, borderBottom: h < 100 ? '1px solid #e0e4dc' : '0' }); full(src, d); return d; };
  // one horizontal slice of a clean sheet at the sheet camera: CSS y 400..680, the lawn strip itself at 467..612
  const CLIP = 'inset(60px 110px 62px 110px)', TIGHT = 'inset(66px 148px 66px 148px)';
  const band = (S, name, stripTop, style) => { const d = box('', S.stage, 0, stripTop - 67, 1920, 280, { overflow: 'hidden', clipPath: CLIP, ...style }); pic(`strip/${name}.webp`, d, { left: 0, top: 0, width: 1920, height: 280 }); return d; };
  const bedPaths = (parent, attrs, dy = 0, list = D.beds) => list.map((b) => sv(parent, 'path', { d: dy ? shift(b.d, 0, dy) : b.d, fill: 'none', stroke: '#354a32', 'stroke-width': 2.4, 'stroke-linejoin': 'round', ...attrs }));
  const drawOn = (S, p, t, dur = 1, e = 'power1.inOut') => { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; S.tl.to(p, { strokeDashoffset: 0, duration: dur, ease: e }, t); };
  const legend = (items) => items.map(([c, t]) => `<span style="margin-left:26px;white-space:nowrap"><span class="chip" style="background:${c}"></span>${t}</span>`).join('');
  const col = (k, i) => (D.colors && D.colors[k] && D.colors[k][i]) || '#ccc';

  /* ---------- scene engine ---------- */
  const SCENES = {};
  class Scene {
    constructor(sec) { this.sec = sec; this.id = sec.dataset.scene; this.dur = +sec.dataset.dur; this.wrap = sec.querySelector('.stage-wrap'); this.drivers = []; this.subs = []; this.tags = []; this.beats = []; this.built = false; this.ended = false; }
    build() {
      if (this.built) return; this.built = true;
      this.stage = el('div', 'stage', this.wrap);
      this.tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut', duration: .6 }, onUpdate: () => this.render(), onComplete: () => { this.ended = true; this.ui(); if (Scene.chain) { const n = all[all.indexOf(this) + 1]; if (!n) { Scene.chain = false; chainUi(); return; } setTimeout(() => { if (!Scene.chain) return; n.sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); n.build(); n.userPaused = false; n.ended = false; n.tl.time(0, false); setTimeout(() => Scene.chain && n.tl.play(), 700); }, 350); } } });
      SCENES[this.id](this);
      this.tl.to({}, { duration: .01 }, this.dur - .01);
      this.tagEl = el('div', 'f-tag', this.stage, { zIndex: 40 }); this.subEl = el('div', 'f-sub', this.stage, { zIndex: 41 });
      this.controls(); this.fit(); new ResizeObserver(() => this.fit()).observe(this.wrap); document.addEventListener('fullscreenchange', () => this.fit());
      this.tl.time(0, false); this.render();
    }
    fit() { const fs = document.fullscreenElement === this.wrap, w = this.wrap.clientWidth, h = this.wrap.clientHeight, s = fs ? Math.min(w / 1920, h / 1080) : w / 1920; this.stage.style.transform = `translate(${fs ? (w - 1920 * s) / 2 : 0}px, ${fs ? (h - 1080 * s) / 2 : 0}px) scale(${s})`; }
    render() {
      const t = this.tl.time(); for (const d of this.drivers) d(t);
      const s = this.subs.find((x) => t >= x.t && t < x.t + x.d); const txt = s ? s.text : '';
      if (txt !== this._sub) { this._sub = txt; this.subEl.innerHTML = txt && this.showSubs !== false ? `<span>${txt}</span>` : ''; }
      let g = null; for (const x of this.tags) if (t >= x.t) g = x; const key = g ? g.kind + g.text : '';
      if (key !== this._tag) { this._tag = key; this.tagEl.className = 'f-tag ' + (g ? g.kind : ''); this.tagEl.textContent = g ? g.text : ''; this.tagEl.style.opacity = g ? 1 : 0; }
      this.ui();
    }
    drive(t0, t1, fn, e) { const f = e ? ease(e) : (x) => x; this.drivers.push((t) => fn(f(clamp((t - t0) / (t1 - t0))), t)); }
    on(target, t, dur = .6, to = 1) { this.tl.to(target, { opacity: to, duration: dur, ease: 'power1.inOut' }, t); return this; }
    off(target, t, dur = .5) { return this.on(target, t, dur, 0); }
    sub(t, text, d) { this.subs.push({ t, text, d: d || Math.max(2.4, text.split(' ').length * .42 + .8) }); }
    tag(t, kind, text) { this.tags.push({ t, kind, text }); }
    beat(t, label) { this.beats.push({ t, label }); }
    cursor(x, y) { this.cur = el('div', 'cursor hid', this.stage, null, '<svg width="30" height="30" viewBox="0 0 30 30"><path d="M6 3 L6 23 L11.2 18.6 L14.6 26.4 L18 24.9 L14.6 17.2 L21.4 17.2 Z" fill="#26362d" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>'); this.ringEl = el('div', 'ring', this.stage); gsap.set(this.cur, { x: x - 6, y: y - 3 }); gsap.set(this.ringEl, { x, y }); return this; }
    move(t, x, y, dur = 1.1) { this.tl.to(this.cur, { x: x - 6, y: y - 3, duration: dur, ease: 'power2.inOut' }, t); this.tl.set(this.ringEl, { x, y }, t + dur); return this; }
    click(t) { this.tl.fromTo(this.ringEl, { scale: .3, opacity: .95 }, { scale: 1.25, opacity: 0, duration: .55, ease: 'power2.out', immediateRender: false }, t); this.tl.to(this.cur, { scale: .86, duration: .08, yoyo: true, repeat: 1, ease: 'none', transformOrigin: '6px 3px' }, t - .04); return this; }
    // real frames of a product move, drawn in order on one canvas
    seq(prefix, n, t0, t1, style) { const c = el('canvas', 'full', this.stage, style); c.width = 1600; c.height = 900; const g = c.getContext('2d'), fr = []; let last = -1;
      for (let i = 0; i < n; i++) { const im = new Image(); im.src = `${A}seq/${prefix}_${String(i).padStart(2, '0')}.webp`; im.onload = () => { if (last === -1 || last === i) { last = -1; paint(this.tl.time()); } }; fr.push(im); }
      const paint = (t) => { const i = Math.round(clamp((t - t0) / (t1 - t0)) * (n - 1)); if (i === last) return; const im = fr[i]; if (im.complete && im.naturalWidth) { g.drawImage(im, 0, 0, 1600, 900); last = i; } };
      this.drivers.push(paint); return c; }
    controls() {
      const c = this.sec.querySelector('.ctrl'), b = this.sec.querySelector('.beats'), fmt = (t) => `${String(Math.floor(t / 60))}:${String(Math.floor(t % 60)).padStart(2, '0')}.${Math.floor((t % 1) * 10)}`;
      c.innerHTML = '<button class="pp">Play</button><span class="t"></span><div class="scrub"><div class="fill"></div><div class="knob"></div></div><button class="rs" title="Narration lines on the frame">Subtitles on</button><button class="fs">Full screen</button>';
      const pp = c.querySelector('.pp'), tt = c.querySelector('.t'), sc = c.querySelector('.scrub'), fill = c.querySelector('.fill'), knob = c.querySelector('.knob');
      for (const x of this.beats) { const k = el('i', 'tick', sc, { left: (x.t / this.dur) * 100 + '%' }); k.style.position = 'absolute'; }
      this.beats.forEach((x, i) => { const k = el('button', '', b, null, `<i>${String(i + 1).padStart(2, '0')}</i>${x.label}`); k.onclick = () => { this.pause(); this.ended = false; this.tl.time(Math.min(this.dur - .02, x.t + (x.hold || .05)), false); }; x.btn = k; });
      pp.onclick = () => (this.tl.paused() || this.ended ? this.play(true) : this.pause());
      c.querySelector('.fs').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : this.wrap.requestFullscreen && this.wrap.requestFullscreen());
      c.querySelector('.rs').onclick = (e) => { this.showSubs = this.showSubs === false; e.target.textContent = this.showSubs === false ? 'Subtitles off' : 'Subtitles on'; this._sub = null; this.render(); };
      const seek = (e) => { const r = sc.getBoundingClientRect(); this.ended = false; this.tl.time(clamp((e.clientX - r.left) / r.width) * (this.dur - .02), false); };
      sc.onpointerdown = (e) => { this.pause(); sc.setPointerCapture(e.pointerId); seek(e); sc.onpointermove = seek; }; sc.onpointerup = () => { sc.onpointermove = null; };
      this.wrap.onclick = () => (this.tl.paused() || this.ended ? this.play(true) : this.pause());
      const vo = this.sec.querySelector('.vo'); if (vo) vo.innerHTML = this.subs.map((x) => `<li><i>${fmt(x.t).slice(0, 4)}</i><span>${x.text}</span></li>`).join('');
      this.ui = () => { const t = this.tl.time(), p = t / this.dur; fill.style.width = knob.style.left = p * 100 + '%'; tt.textContent = `${fmt(t)} / ${fmt(this.dur)}`; pp.textContent = this.ended ? 'Replay' : this.tl.paused() ? 'Play' : 'Pause';
        let cur = null; for (const x of this.beats) if (t >= x.t - .01) cur = x; for (const x of this.beats) x.btn.classList.toggle('on', x === cur); };
    }
    ui() {}
    play(user) { if (!this.built) this.build(); if (this.ended || this.tl.time() >= this.dur - .05) { this.ended = false; this.tl.time(0, false); } this.tl.play(); if (user) this.userPaused = false; this.ui(); }
    pause(user = true) { if (!this.built) return; this.tl.pause(); if (user) this.userPaused = true; this.ui(); }
  }

  /* ================================================================ 00 · the tool opens */
  SCENES.open = (S) => {
    const st = S.stage; full('ui/start.webp', st); const hov = full('ui/start_hover.webp', st, 'hid');
    const veil = box('hid', st, 0, 0, 1920, 1080, { background: '#fff' }), hd = header(S, 'ui/site_exploded.webp', 58, 0);
    const R = D.planRect, s = .9, w = (R[2] - R[0]) * s, h = (R[3] - R[1]) * s, x = 1080 - w / 2, y = 590 - h / 2, g = svgEl(st);
    const rect = sv(g, 'rect', { x, y, width: w, height: h, fill: 'none', stroke: '#b4b9b0', 'stroke-width': 1.2 });
    const ticks = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([cx, cy]) => sv(g, 'path', { d: `M${cx - 14},${cy}H${cx + 14}M${cx},${cy - 14}V${cy + 14}`, stroke: '#354a32', 'stroke-width': 1.4, opacity: 0 }));
    const cap = box('f-cap hid', st, 70, 236, null, null, null, 'Main Mall<br><small>UBC Vancouver · Sections 3–5</small>'), lab = box('f-lab hid', st, x, 196, null, null, null, 'An empty site frame · <b>240 × 164 m</b>');
    S.cursor(1320, 860).on(S.cur, .5, .3).move(.8, 685, 415, 1.2); S.on(hov, 1.75, .25); S.click(2.5);
    S.on(veil, 2.75, .6).on(hd, 3.0, .5).off(S.cur, 2.8, .3).on(cap, 3.4, .6).on(lab, 3.9, .5); drawOn(S, rect, 3.7, 1.4); S.tl.to(ticks, { opacity: 1, duration: .3, stagger: .08 }, 4.7);
    S.tag(0, 'tool', 'Tool · real capture'); S.tag(3.2, 'draw', 'Drawing · the real site frame');
    S.sub(.4, 'A project begins with a site.', 2.3); S.sub(3.1, 'Here, the site is Main Mall.', 2.6);
    S.beat(0, 'The tool opens'); S.beat(2.5, 'Choose Main Mall'); S.beat(4.9, 'An empty site frame');
  };

  /* ================================================================ 01 · layer-based site assembly */
  const LAYERS = [['contours', 'Terrain', 'LiDAR 2022, 0.5 m · contours DXF'], ['hardscape', 'Paths', 'ubcv_landscape_hard'], ['softscape', 'Lawns and planting', 'ubcv_landscape_soft'], ['candidatePlantable', 'Plantable areas', 'derived from the lawns'],
    ['fixedElements', 'Fixed elements', 'ubcv_waterfeatures · bollards'], ['buildings', 'Buildings', 'ubcv_buildings'], ['existingTrees', 'Existing trees', 'ubcv_campus_trees']];
  const LEVEL = { contours: 'contours', hardscape: 'hardscape', softscape: 'hardscape', candidatePlantable: 'candidatePlantable', fixedElements: 'candidatePlantable', buildings: 'buildings', existingTrees: 'existingTrees' };
  SCENES.assembly = (S) => {
    const st = S.stage, R = D.planRect, W = R[2] - R[0], H = R[3] - R[1], TH = (129.9 * Math.PI) / 180;
    const ctr = (k) => { const c = D.levels[k].corners; return [(c[0][0] + c[1][0] + c[2][0] + c[3][0]) / 4, (c[0][1] + c[1][1] + c[2][1] + c[3][1]) / 4]; }, c0 = ctr('contours');
    header(S, 'ui/site_exploded.webp', 58);
    // the real exploded view, one layer per picture (what each layer adds to the empty view), then the same view complete
    const ex = box('hid', st, 0, 0, 1920, 1080); full('site/ex_frame.webp', ex); for (const [k] of LAYERS) full(`site/ex_${k}.webp`, ex, 'mul');
    const exAll = full('site/ex_all.webp', st, 'hid');
    // the plans of the same layers: real Plan renders, cut to the site frame
    const sheets = box('', st, 0, 0, 1920, 1080), frame = box('', sheets, 0, 0, W, H, { border: '1.2px solid #b4b9b0', transformOrigin: '0 0' });
    const sh = LAYERS.map(([k]) => { const d = box('mul hid', sheets, 0, 0, W, H, { overflow: 'hidden', transformOrigin: '0 0' }); pic(`site/plan_${k}.webp`, d, { left: -1.44, top: -1.19, width: 1154.5, height: 789.5 }); return d; });
    const mat = (p, lift, key) => { const s = lerp(.9, .7536, p), th = TH * p, k = lerp(1, .5, p), cl = ctr(key), cx = lerp(1080, c0[0], p) + (cl[0] - c0[0]) * lift, cy = lerp(590, c0[1], p) + (cl[1] - c0[1]) * lift;
      const a = s * Math.cos(th), b = k * s * Math.sin(th), c = -s * Math.sin(th), d = k * s * Math.cos(th); return `matrix(${a},${b},${c},${d},${cx - (a * W / 2 + c * H / 2)},${cy - (b * W / 2 + d * H / 2)})`; };
    const eP = ease('power2.inOut'), eL = ease('power2.inOut');
    S.drivers.push((t) => { const p = eP(clamp((t - 10.6) / 3.2)), l = eL(clamp((t - 12.0) / 2.3)); frame.style.transform = mat(p, 0, 'contours'); sh.forEach((d, i) => { d.style.transform = mat(p, l, LEVEL[LAYERS[i][0]]); }); });
    // the files
    const fl = box('f-lab hid', st, 70, 196, null, null, null, 'Site information · <b>one file per layer</b>'), cl = box('f-lab hid', st, 561.6, 196, null, null, null, 'One coordinate frame · <b>EPSG:26910 · metres</b>');
    const slips = LAYERS.map(([, n, f], i) => box('slip hid', st, 70, 236 + i * 46, 350, 36, null, `<b>${n}</b><span>${f}</span>`)), leads = LAYERS.map((_, i) => box('', st, 420, 236 + i * 46 + 35, 141, 1, { background: '#ad8464', transformOrigin: '0 50%', transform: 'scaleX(0)' }));
    S.on(fl, .2, .5).on(cl, .5, .5); S.tl.to(slips, { opacity: 1, duration: .4, stagger: .09 }, .5);
    LAYERS.forEach((_, i) => { const t = 1.9 + i * 1.08; S.tl.to(slips[i], { color: '#677062', duration: .3 }, t).to(slips[i].querySelector('b'), { color: '#26362d', duration: .3 }, t).to(leads[i], { scaleX: 1, duration: .35, ease: 'power2.out' }, t).to(leads[i], { opacity: 0, duration: .5 }, t + .9);
      S.tl.set(sh[i], { opacity: 1 }, t + .2).fromTo(sh[i], { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.0, ease: 'power2.out', immediateRender: true }, t + .2); });
    const cap1 = box('f-cap hid', st, 70, 610, null, null, null, 'Seven layers.<br><small>Every one in the same frame.</small>'); S.on(cap1, 9.2, .5).off(cap1, 10.5, .4);
    S.off([fl, cl, ...slips], 10.5, .6);
    // plan → exploded axonometric, then the real view takes over
    S.on(ex, 14.0, .9).off(sheets, 14.2, .8);
    const g = svgEl(st), L = D.levels, top = L.existingTrees.corners, bot = L.contours.corners;
    const vs = [1, 2, 3].map((i) => sv(g, 'path', { d: `M${top[i][0]},${top[i][1]}V${bot[i][1]}`, stroke: '#ad8464', 'stroke-width': 1.3, 'stroke-dasharray': '2 7', opacity: 0 }));
    const cap2 = box('f-lab hid', st, 70, 196, null, null, null, 'Exploded axonometric · <b>each layer in its true position</b>');
    S.tl.to(vs, { opacity: 1, duration: .5, stagger: .15 }, 15.2); S.on(cap2, 15.2, .5); S.off([cap2], 16.9, .4); S.tl.to(vs, { opacity: 0, duration: .4 }, 16.9);
    // the tool around it: real frames
    S.on(exAll, 16.9, .6);
    const uEx = full('ui/site_exploded.webp', st, 'hid'), uTr = full('ui/site_trees.webp', st, 'hid'); S.on(uEx, 17.4, .8);
    const hl1 = box('hl', st, 26, 270, 240, 28), hl2 = box('hl', st, 1620, 180, 276, 250);
    S.cursor(1540, 760).on(S.cur, 17.9, .3).move(18.1, 1441, 364, 1.2).click(19.5); S.on(uTr, 19.55, .25).on(hl1, 19.9, .3).on(hl2, 20.2, .3).off([hl1, hl2], 22.2, .3);
    const sq = S.seq('as', 38, 23.6, 26.5, { opacity: 0 }); S.on(sq, 22.5, .35); S.move(22.3, 955.8, 90.1, 1.0).click(23.5);
    const uAs = full('ui/site_assembled.webp', st, 'hid'); S.on(uAs, 26.5, .3).off(S.cur, 26.8, .4);
    const hl3 = box('hl', st, 1620, 438, 276, 258); S.on(hl3, 27.3, .4).off(hl3, 29.4, .4);
    S.tag(0, 'draw', 'Drawing · real site layers'); S.tag(17.4, 'tool', 'Tool · real capture');
    S.sub(1.6, 'Site information arrives as separate files. Each one becomes a layer.', 5); S.sub(7.2, 'Because they share one coordinate frame, the layers register with each other.', 3.4);
    S.sub(10.9, 'Lifted apart, they show what the site model is built from.', 4.6); S.sub(17.8, 'In the tool, every layer can be selected, hidden and traced to its source.', 4.6); S.sub(23.8, 'Together they form the site model that everything after this is computed on.', 5);
    S.beat(0, 'Files'); S.beat(1.9, 'Each file, a layer'); S.beat(9.3, 'Seven layers, one frame'); S.beat(10.6, 'Plan to axonometric'); S.beat(15.4, 'True positions'); S.beat(17.6, 'In the tool'); S.beat(19.6, 'Select a layer'); S.beat(23.6, 'Assemble'); S.beat(27, 'Site model');
  };

  /* ================================================================ 02 · conditions */
  const COND = [['cond_sunExposure', 'Sun exposure', 'hours of direct sun', [['sun', 2, 'under 3 h · 9 %'], ['sun', 0, '3–6 h · 57 %'], ['sun', 1, '6 h and more · 35 %']]],
    ['cond_underCrown', 'Canopy coverage', 'existing tree crowns', [['canopy', 0, 'open sky · 88 %'], ['canopy', 1, 'under crown · 12 %']]],
    ['cond_proximity_path', 'Path proximity', 'distance to paving', [['path', 2, 'under 1 m · 23 %'], ['path', 0, '1–3 m · 41 %'], ['path', 1, '3 m and more · 36 %']]],
    ['cond_slope', 'Slope', 'from the terrain', [['slope', 1, 'under 2 % · 34 %'], ['slope', 0, '2–5 % · 59 %'], ['slope', 2, '5–10 % · 7 %']]],
    ['cond_soilMoisture', 'Soil moisture', 'no survey', [['soil', 0, 'unknown · 100 %']]]];
  const SLOT = [150, 298, 446, 594, 742], BS = .8;
  SCENES.conditions = (S) => {
    const st = S.stage;
    S.seq('plan', 28, .5, 2.9);
    const uPlan = full('ui/site_plan.webp', st, 'hid'); S.on(uPlan, 2.85, .2);
    S.cursor(1500, 420).on(S.cur, 2.0, .3).move(2.5, 1850.8, 91.7, 1.1).click(3.8);
    const mover = box('hid', st, 0, 0, 1920, 1080, { transformOrigin: '0 0', background: '#fff' }); full('sheet/plan_all.webp', mover);
    S.on(mover, 3.9, .35).off(S.cur, 3.9, .3); S.tl.to(mover, { scale: 2.176, x: -1131.7, y: -714.9, duration: 1.7, ease: 'power2.inOut' }, 4.2);
    const sheet = full('sheet/cond_class_habitat.webp', st, 'hid'); S.on(sheet, 5.5, .6);
    const hd = header(S, 'ui/cond_habitat.webp', 105, 0); S.on(hd, 4.4, .6);
    const uC = full('ui/cond_habitat.webp', st, 'hid'), uS = full('ui/cond_sun.webp', st, 'hid'); S.on(uC, 6.2, .7);
    S.on(S.cur, 6.6, .3).move(6.8, 110.2, 362.2, 1.0).click(7.9); S.on(uS, 7.95, .25);
    const hl = box('hl', st, 60, 320, 212, 116); S.on(hl, 8.2, .3).off(hl, 9.3, .3).off(S.cur, 9.0, .3);
    // five readings of the same lawn, in register
    const veil = box('hid', st, 0, 105, 1920, 975, { background: '#fff' }), hd2 = header(S, 'ui/cond_sun.webp', 105, 0); S.on(veil, 9.4, .5).on(hd2, 9.4, .3);
    const bands = COND.map(([n]) => { const b = band(S, n, 467, { opacity: 0, clipPath: CLIP, transformOrigin: '960px 67px' }); b.classList.add('mul'); return b; });
    const labs = COND.map(([, n, note, lg], i) => [box('hid', st, 60, SLOT[i] + 8, 240, 80, null, `<div class="f-lab" style="position:static"><b>${n}</b></div><div class="f-note" style="position:static;font-size:16px;margin-top:5px">${note}</div>`),
      box('f-note hid', st, 1640, SLOT[i] + 6, 260, 100, { fontSize: 16, lineHeight: 1.75 }, lg.map(([k, j, t]) => `<span class="chip" style="background:${col(k, j)}"></span>${t}`).join('<br>'))]);
    S.on(bands[0], 9.4, .5);
    COND.forEach((_, i) => { const t = 10.0 + i * .34; if (i) S.on(bands[i], t, .35); S.tl.to(bands[i], { y: SLOT[i] - 467, scale: BS, duration: 1.25, ease: 'power3.inOut' }, t); S.on(labs[i], t + 1.0, .45); });
    const unk = box('f-note hid', st, 312, SLOT[4] + 132, null, null, null, 'Soil stays <b>unknown</b>. It is never read as a favourable value.'); S.on(unk, 13.4, .5);
    // sun × canopy → the habitat classes
    S.off([...labs[2], ...labs[3], ...labs[4], bands[2], bands[3], bands[4], unk], 15.6, .6).off([...labs[0], ...labs[1]], 15.9, .4);
    S.tl.to([bands[0], bands[1]], { y: 0, scale: 1, duration: 1.3, ease: 'power3.inOut' }, 15.9);
    const cls = band(S, 'cond_class_habitat', 467, { opacity: 0, clipPath: CLIP }); S.on(cls, 17.0, .7).off([bands[0], bands[1]], 17.3, .5);
    const cl = box('f-lab hid', st, 150, 436, 1620, 22, null, '<b>Habitat classes</b> · sun exposure × canopy coverage'), H6 = [['01', 'Sun < 3 h · open sky', 6], ['02', 'Sun 3–6 h · open sky', 48], ['03', 'Sun ≥ 6 h · open sky', 34], ['04', 'Sun < 3 h · under crown', 2], ['05', 'Sun 3–6 h · under crown', 9], ['06', 'Sun ≥ 6 h · under crown', 1]];
    const lg = box('f-note hid', st, 150, 650, 1620, 30, { fontSize: 17 }, H6.map(([n, t, p]) => `<span style="margin-right:30px;white-space:nowrap"><span class="chip" style="background:${D.classColors[+n - 1]}"></span><b>${n}</b> ${t} · ${p} %</span>`).join(''));
    S.on(cl, 17.2, .5).on(lg, 17.6, .5);
    S.tag(0, 'tool', 'Tool · real capture'); S.tag(4.0, 'draw', 'Drawing · the real plan'); S.tag(6.2, 'tool', 'Tool · real capture'); S.tag(9.4, 'draw', 'Drawing · real condition maps');
    S.sub(.4, 'With the site in place, the design begins by reading the ground.', 3.6); S.sub(6.4, 'Each condition of the site can be looked at on its own.', 3.2);
    S.sub(10.2, 'The same lawn, read five ways: sun, canopy, distance to paths, slope,', 3.2); S.sub(13.4, 'and soil, which has no survey, so it stays unknown.', 2.4); S.sub(16.0, 'Sun and canopy together give the habitat classes the planting will answer to.', 3.8);
    S.beat(0, '3D to plan (real move)'); S.beat(4.2, 'To the lawn'); S.beat(6.3, 'Conditions in the tool'); S.beat(8, 'Pick a condition'); S.beat(11.9, 'Five readings, one lawn'); S.beat(15.9, 'Sun × canopy'); S.beat(18, 'Habitat classes');
  };

  /* ================================================================ 03 · reference and planting idea */
  const K = .3482, SKX = 150 - 542 * K, SKY = 467.3 - 594 * K, LOW = 262;      // the concept drawing at the scale of the sheet camera: its lawn on the real lawn
  const sketch = (S, lowered) => { const c = box('mul', S.stage, 0, 330 + lowered, 1920, 395, { overflow: 'hidden' }); pic('ref/concept.webp', c, { left: SKX, top: SKY - 330, width: 6400 * K, height: 1600 * K }); return c; };
  const lens = (ax, ay, bx, by, w) => { const mx = (ax + bx) / 2, my = (ay + by) / 2, dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), nx = (-dy / L) * w, ny = (dx / L) * w; return `M${ax},${ay}Q${mx + nx},${my + ny} ${bx},${by}Q${mx - nx},${my - ny} ${ax},${ay}Z`; };
  // a reading of the photograph, in its own 960 x 540 pixels: flower drifts, the lawn between them, the outer form and the two paths through it
  const DRIFT = [[100, 140, 146, 200], [190, 150, 255, 186], [275, 168, 335, 200], [308, 172, 378, 205], [415, 155, 482, 190], [488, 142, 545, 164], [245, 232, 300, 284], [330, 225, 385, 255], [372, 226, 432, 266], [468, 210, 502, 229], [520, 226, 600, 262], [305, 278, 385, 306], [520, 316, 600, 340]];
  const SEAM = DRIFT.filter((_, i) => i % 2 === 0).map(([ax, ay, bx, by]) => { const L = Math.hypot(bx - ax, by - ay), nx = (-(by - ay) / L) * 13, ny = ((bx - ax) / L) * 13; return `M${ax - nx},${ay - ny}Q${(ax + bx) / 2 - nx * 1.5},${(ay + by) / 2 - ny * 1.5} ${bx - nx},${by - ny}`; });
  const FORM = 'M92,108 C160,100 250,116 400,122 C480,124 560,120 610,117 C650,160 672,225 676,272 C640,330 560,366 430,368 C320,364 200,338 112,304 C84,290 78,240 82,180 C83,150 86,125 92,108Z';
  const PATHS = ['M172,185 C240,192 320,214 400,215 C470,215 550,185 612,118', 'M190,196 C250,218 330,268 400,288 C470,300 590,296 668,286'];
  const reference = (S, st) => {
    const PW = 840, PH = 472.5, ph = box('', st, 150, 92, PW, PH, { overflow: 'hidden' }); pic('ref/satoyama.webp', ph, { left: 0, top: 0, width: PW, height: PH });
    const g = document.createElementNS(NS, 'svg'); g.setAttribute('viewBox', '0 0 960 540'); g.setAttribute('width', PW); g.setAttribute('height', PH); ph.appendChild(g); g.style.filter = 'drop-shadow(0 0 2px rgba(20,30,20,.7))';
    const dr = DRIFT.map((q) => sv(g, 'path', { d: lens(...q, 8), fill: 'rgba(255,255,255,0)', stroke: '#fff', 'stroke-width': 2.2, 'stroke-linejoin': 'round' }));
    const se = SEAM.map((d) => sv(g, 'path', { d, fill: 'none', stroke: '#fff', 'stroke-width': 2.2, 'stroke-dasharray': '1 6', 'stroke-linecap': 'round', opacity: 0 }));
    const fo = sv(g, 'path', { d: FORM, fill: 'none', stroke: '#fff', 'stroke-width': 2.6, 'stroke-linejoin': 'round' }), pa = PATHS.map((d) => sv(g, 'path', { d, fill: 'none', stroke: '#ad8464', 'stroke-width': 4, 'stroke-linecap': 'round' }));
    const credit = box('f-note', st, 150, 574, null, null, { fontSize: 14.5 }, 'Floral Satoyama Garden, Yokohama · Yoshiki Toda Landscape &amp; Architecture'), lab = box('f-lab', st, 150, 58, null, null, null, 'Reference');
    const nl = box('f-lab hid', st, 1070, 112, null, null, null, 'What the designer takes from it');
    const notes = ['Drifts that echo one another', 'Lawn left open, as flowing seams', 'One form, cut through by the path'].map((t, i) => box('f-cap hid', st, 1070, 158 + i * 62, null, null, { fontSize: 28 }, `<span style="color:#ad8464;font-size:17px;margin-right:16px;font-variant-numeric:tabular-nums">0${i + 1}</span>${t}`));
    return { ph, dr, se, fo, pa, credit, lab, nl, notes };
  };
  SCENES.reference = (S) => {
    const st = S.stage, r = reference(S, st);
    gsap.set([r.ph, r.credit, r.lab], { opacity: 0 }); S.on([r.ph, r.lab], .2, .9).on(r.credit, .9, .5).on(r.nl, 1.6, .5);
    r.dr.forEach((p, i) => { drawOn(S, p, 1.9 + i * .1, .8, 'power1.out'); S.tl.to(p, { fill: 'rgba(255,255,255,.26)', duration: .5 }, 2.6 + i * .1); }); S.on(r.notes[0], 2.1, .5);
    S.tl.to(r.se, { opacity: 1, duration: .4, stagger: .1 }, 4.0); S.on(r.notes[1], 4.0, .5);
    drawOn(S, r.fo, 5.3, 1.3); r.pa.forEach((p, i) => drawOn(S, p, 6.1 + i * .3, .9)); S.on(r.notes[2], 5.4, .5);
    // the concept drawing, drawn in below the photograph at the scale of the site
    const sk = sketch(S, LOW); S.tl.fromTo(sk, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 3.2, ease: 'power1.inOut' }, 7.3);
    // the same three ideas, found again in the drawing: on the real outlines of the beds and of the lawn they sit in
    const g = svgEl(st), mk = (d, t, dash) => { const p = sv(g, 'path', { d: shift(d, 0, LOW), fill: 'none', stroke: '#ad8464', 'stroke-width': 2.8, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }); if (dash) { p.setAttribute('stroke-dasharray', '1 7'); p.setAttribute('opacity', 0); S.tl.to(p, { opacity: 1, duration: .5 }, t); } else drawOn(S, p, t, 1.0); };
    const pulse = (i, t) => S.tl.to(r.notes[i], { color: '#ad8464', duration: .3 }, t).to(r.notes[i], { color: '#26362d', duration: .5 }, t + 1.0);
    const c6 = bed('bed.006').box, cx = (c6[0] + c6[2]) / 2, cy = (c6[1] + c6[3]) / 2, lawn = D.lawns.find((l) => { const n = l.d.match(/-?[\d.]+/g).map(Number), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2); return cx > Math.min(...xs) && cx < Math.max(...xs) && cy > Math.min(...ys) && cy < Math.max(...ys); });
    ['bed.006', 'bed.007'].forEach((id) => mk(bed(id).d, 10.5)); pulse(0, 10.5);
    if (lawn) mk(lawn.d, 11.4, true); pulse(1, 11.4);
    ['bed.003', 'bed.004', 'bed.005'].forEach((id) => mk(bed(id).d, 12.2)); pulse(2, 12.2);
    S.tag(0, 'dia', "Designer's material");
    S.sub(.6, 'The planting idea begins with a reference: the Floral Satoyama Garden,', 3.1); S.sub(3.7, 'where drifts of flowers and open lawn flow as one composition.', 3.3); S.sub(7.5, 'For Main Mall, the designer turns that reading into a concept: eleven drifting beds along the lawn.', 5.6);
    S.beat(0, 'The reference'); S.beat(1.9, 'Reading it'); S.beat(7.3, 'The concept drawing'); S.beat(10.5, 'The same three ideas'); S.beat(13.3, 'A planting idea');
    S.beats[1].hold = 5.4; S.beats[2].hold = 3; S.beats[3].hold = 2.6;
  };

  /* ================================================================ 04 · concept to beds */
  SCENES.beds = (S) => {
    const st = S.stage, r = reference(S, st); r.dr.forEach((p) => p.setAttribute('fill', 'rgba(255,255,255,.26)')); r.se.forEach((p) => p.setAttribute('opacity', 1)); gsap.set([r.nl, ...r.notes], { opacity: 1 });
    const ref = [r.ph, r.credit, r.lab, r.nl, ...r.notes]; S.off(ref, .3, .7);
    const lawn = full('sheet/lawn.webp', st, 'hid'); S.on(lawn, .8, .9);
    const hd = header(S, 'ui/beds_empty.webp', 105, 0); S.on(hd, .8, .6);
    const sk = sketch(S, LOW); S.tl.to(sk, { y: -LOW, duration: 2.0, ease: 'power3.inOut' }, 1.3);
    const g = svgEl(st), tk = [[150, 467.3, 1, 1], [1770, 467.3, -1, 1], [150, 611.7, 1, -1], [1770, 611.7, -1, -1]].map(([x, y, a, b]) => sv(g, 'path', { d: `M${x - 16 * a},${y}H${x + 26 * a}M${x},${y - 16 * b}V${y + 26 * b}`, stroke: '#ad8464', 'stroke-width': 1.8, opacity: 0 }));
    S.tl.to(tk, { opacity: 1, duration: .3, stagger: .06 }, 3.35).to(tk, { opacity: 0, duration: .5 }, 9.0);
    const n1 = box('f-note hid', st, 150, 742, null, null, null, 'Sketch and site, <b>at the same scale</b>.'); S.on(n1, 3.5, .4).off(n1, 4.6, .4);
    // the boundaries form over the pencil: the real bed geometry
    const fills = D.beds.map((b) => sv(g, 'path', { d: b.d, fill: '#b4cba6', stroke: 'none', opacity: 0, 'fill-rule': 'evenodd' })), lines = bedPaths(g);
    D.beds.forEach((b, i) => { const t = 4.7 + i * .34; drawOn(S, lines[i], t, 1.15); S.tl.to(fills[i], { opacity: .62, duration: .7 }, t + .7); });
    S.off(sk, 7.4, 1.6);
    const n2 = box('f-note hid', st, 150, 742, null, null, null, 'The picture stays a reference. <b>The boundaries become geometry</b>: drawn in the tool, or imported as a shape file.'); S.on(n2, 6.2, .5).off(n2, 9.6, .4);
    // the real tool: Import shape → the preview → Add 11 beds → one bed selected
    const uP = full('ui/beds_preview.webp', st, 'hid'), uA = full('ui/beds_added.webp', st, 'hid'), uS = full('ui/bed_selected.webp', st, 'hid');
    S.on(uP, 9.8, .8).off(hd, 10.6, .3); S.tl.to(g, { opacity: 0, duration: .6 }, 10.2);
    S.cursor(1300, 700).on(S.cur, 10.6, .3).move(10.9, 1064.1, 451.9, 1.1).click(12.2); S.on(uA, 12.25, .3).off(S.cur, 13.2, .3); S.on(uS, 13.9, .4);
    S.tag(0, 'dia', "Designer's material"); S.tag(1.3, 'dia', 'Diagram · concept over the real lawn'); S.tag(4.7, 'dia', 'Diagram · real bed geometry'); S.tag(9.8, 'tool', 'Tool · real capture');
    S.sub(1.2, 'Laid over the site, the concept shows where planting should go.', 3.3); S.sub(4.8, 'Its boundaries become geometry, drawn in the tool or imported as a shape file.', 4.6);
    S.sub(10.0, 'Here they are imported, checked, and added as eleven planting beds.', 3.6); S.sub(14.0, 'Each bed remains editable.', 2.6);
    S.beat(0, 'From the idea'); S.beat(1.3, 'Sketch onto the site'); S.beat(3.4, 'Registered'); S.beat(4.7, 'Boundaries form'); S.beat(9.2, 'Geometry'); S.beat(10.6, 'Import shape (real)'); S.beat(12.6, 'Eleven beds'); S.beat(14.3, 'Editable');
  };

  /* ================================================================ 05 · conditions × beds → zones */
  SCENES.zones = (S) => {
    const st = S.stage, Z = D.zones.habitat, GAP = 230; header(S, 'ui/zones.webp', 105);
    const g0 = svgEl(st); D.lawns.forEach((l) => sv(g0, 'path', { d: l.d, fill: 'none', stroke: '#c3c9be', 'stroke-width': 1.2 }));      // the ground both will land on
    const cond = band(S, 'cond_class_habitat', 467), bedsB = band(S, 'beds', 467, { clipPath: TIGHT }); bedsB.classList.add('mul'); gsap.set(cond, { y: -GAP }); gsap.set(bedsB, { y: GAP });
    const g1 = svgEl(st); bedPaths(g1); gsap.set(g1, { y: GAP });
    const l1 = box('f-lab', st, 150, 467 - GAP - 31, null, null, null, '<b>Conditions</b> · what the site gives'), l2 = box('f-lab', st, 150, 467 + GAP - 31, null, null, null, '<b>Beds</b> · what the designer draws'), l0 = box('f-lab', st, 150, 436, null, null, null, 'The lawn');
    // onto the same ground
    S.off([l1, l2, l0], 2.9, .4);
    S.tl.to(cond, { y: 0, duration: 2.0, ease: 'power3.inOut' }, 3.1).to([bedsB, g1], { y: 0, duration: 2.0, ease: 'power3.inOut' }, 3.1).to(bedsB, { opacity: 0, duration: .8 }, 4.5);
    const l3 = box('f-lab hid', st, 150, 436, null, null, null, '<b>Conditions × Beds</b> · the same ground'); S.on(l3, 4.9, .5);
    // the cut: inside the beds the conditions stay, outside they let go
    const zb = band(S, 'zones_habitat_in', 467, { clipPath: 'inset(60px 1920px 62px 0)' }), line = box('', st, 150, 440, 2, 200, { background: '#ad8464', opacity: 0 }), g2 = svgEl(st), lines2 = bedPaths(g2, { 'stroke-width': 2.6 }); gsap.set(g2, { opacity: 0 });
    const cnt = box('f-cap hid', st, 1370, 424, 400, 40, { textAlign: 'right', fontSize: 26 }), order = D.beds.map((b) => ({ x: b.box[2], n: Z.filter((z) => z.bed === b.id).length })).sort((a, b) => a.x - b.x);
    S.on(line, 5.5, .3).on(cnt, 5.6, .3).on(g2, 5.6, .1); S.tl.to(g1, { opacity: 0, duration: .1 }, 5.7);
    S.drive(5.8, 9.6, (p) => { const xx = 150 + 1620 * p; zb.style.clipPath = `inset(60px ${1920 - xx}px 62px 0)`; line.style.left = xx + 'px'; let beds = 0, zn = 0; for (const o of order) if (o.x <= xx + 1) { beds++; zn += o.n; } cnt.innerHTML = `<small>${beds} ${beds === 1 ? 'bed' : 'beds'} →</small> <span class="f-num">${zn}</span> zones`; }, 'power1.inOut');
    S.off(line, 9.6, .3).off([cond, g0], 9.7, .2).off(l3, 9.7, .3);
    // the outline holds, the interior divides
    const g3 = svgEl(st), zl = Z.filter((z) => z.d).map((z) => sv(g3, 'path', { d: z.d, fill: 'none', stroke: '#26362d', 'stroke-width': 1.1, 'stroke-linejoin': 'round', opacity: .75 }));
    zl.forEach((p, i) => drawOn(S, p, 9.9 + i * .03, 1.0)); S.tl.to(lines2, { strokeWidth: 4.6, duration: .45, ease: 'power2.out' }, 10.9).to(lines2, { strokeWidth: 2.6, duration: .6 }, 11.4);
    const l4 = box('f-lab hid', st, 150, 436, null, null, null, '<b>Zones</b> · the outline holds, the interior divides'); S.on(l4, 10.2, .5);
    // one bed, drawn three times larger directly below itself
    const b5 = bed('bed.005'), z5 = Z.filter((z) => z.bed === 'bed.005').sort((a, b) => b.area - a.area), k = 3, X0 = b5.box[0] - 8, Y0 = b5.box[1] - 8, PW = (b5.box[2] - b5.box[0] + 16) * k, PH = (b5.box[3] - b5.box[1] + 16) * k, cx = (b5.box[0] + b5.box[2]) / 2, PX = cx - PW / 2, PY = 716;
    const det = box('hid', st, PX, PY, PW, PH), inner = box('', det, 0, 0, PW, PH, { clipPath: `path('${shift(b5.d, -X0 * k, -Y0 * k, k)}')` }); pic('strip/zones_habitat_in.webp', inner, { left: -X0 * k, top: -(Y0 - 400) * k, width: 1920 * k, height: 280 * k });
    const dg = document.createElementNS(NS, 'svg'); dg.setAttribute('width', PW); dg.setAttribute('height', PH); det.appendChild(dg); sv(dg, 'path', { d: shift(b5.d, -X0 * k, -Y0 * k, k), fill: 'none', stroke: '#354a32', 'stroke-width': 3.2, 'stroke-linejoin': 'round' });
    const g4 = svgEl(st), ld = sv(g4, 'path', { d: `M${cx},624V${PY - 8}`, stroke: '#ad8464', 'stroke-width': 1.4, fill: 'none' }), hb = sv(g4, 'path', { d: b5.d, fill: 'none', stroke: '#ad8464', 'stroke-width': 3.6, opacity: 0 });
    S.tl.to(hb, { opacity: 1, duration: .4 }, 12.0); drawOn(S, ld, 12.2, .6); S.on(det, 12.5, .7);
    const c1 = box('f-cap hid', st, 150, PY + 6, null, null, null, 'One bed,<br>four zones.<br><small>B05 Cairn Tail · 66.8 m²</small>'); S.on(c1, 12.9, .5);
    const rows = z5.map((z, i) => box('f-note hid', st, PX + PW + 50, PY + 8 + i * 46, 430, 30, null, `<span class="chip" style="background:${D.classColors[+z.c - 1] || '#ccc'};width:18px;height:18px"></span><b>${z.c}</b> ${nice(z.label)} <span class="f-num" style="float:right">${m2(z.area)}</span>`));
    S.tl.to(rows, { opacity: 1, duration: .4, stagger: .14 }, 13.2);
    // the tool: the same result, computed
    const uZ = full('ui/zones.webp', st, 'hid'); S.on(uZ, 17.2, .9); const hl = box('hl', st, 1620, 280, 276, 250); S.on(hl, 18.4, .4).off(hl, 21, .4);
    S.tag(0, 'dia', 'Diagram · real map, real beds'); S.tag(17.2, 'tool', 'Tool · real capture');
    S.sub(.5, 'Conditions belong to the site. Beds belong to the designer.', 2.6); S.sub(3.3, 'Brought onto the same ground, each bed is read by the conditions inside it.', 5.6);
    S.sub(9.9, 'The outline of a bed does not change. Its interior divides into zones.', 2.6); S.sub(12.6, 'One bed beside the tree row holds four different conditions.', 4.2); S.sub(17.5, 'Eleven beds become thirty-one zones.', 3.4);
    S.beat(0, 'Two kinds of information'); S.beat(3.1, 'Onto the same ground'); S.beat(5.2, 'Superimposed'); S.beat(5.8, 'The cut'); S.beat(9.9, 'Interior divides'); S.beat(12.2, 'One bed, four zones'); S.beat(17.3, 'Zones in the tool');
    S.beats[1].hold = 1.1; S.beats[3].hold = 2; S.beats[4].hold = 1.6; S.beats[5].hold = 2.5; S.beats[6].hold = 1.5;
  };

  /* ================================================================ 06 · designer priority */
  const PRI = { habitat: ['bed.001', 'bed.005', 'bed.006', 'bed.007'], light: ['bed.003', 'bed.010', 'bed.011'], spatial: ['bed.002', 'bed.004', 'bed.008', 'bed.009'] };
  SCENES.priority = (S) => {
    const st = S.stage; header(S, 'ui/zones.webp', 105);
    const zb = band(S, 'zones_habitat_in', 467), g = svgEl(st), thin = bedPaths(g, { 'stroke-width': 1.6 }), b4 = bed('bed.004');
    const sp4 = band(S, 'zones_spatial_in', 467, { opacity: 0, clipPath: `path('${shift(b4.d, 0, -400)}')` }); st.appendChild(g);
    const sel = sv(g, 'path', { d: b4.d, fill: 'none', stroke: '#9A4330', 'stroke-width': 3 }), nm = box('f-lab hid', st, b4.box[0], 433, null, null, null, '<b>B04 Cairn Embrace</b> · 186 m² · around the cairn');
    drawOn(S, sel, .7, 1.0); S.on(nm, 1.1, .5);
    // the bed, drawn larger; its outline does not change
    const q = D.bedsB04.find((b) => b.id === 'bed.004'), k = .6, DX = 150 - q.box[0] * k, DY = 706 - q.box[1] * k, dw = (q.box[2] - q.box[0]) * k, dh = (q.box[3] - q.box[1]) * k;
    const det = box('hid', st, 0, 0, 1920, 1080, { transformOrigin: '0 0', transform: `translate(${DX}px, ${DY}px) scale(${k})`, clipPath: `path('${q.d}')` }); full('strip/b04_habitat.webp', det); const dsp = full('strip/b04_spatial.webp', det); dsp.style.clipPath = 'inset(0 100% 0 0)';
    const g2 = svgEl(st), ol = sv(g2, 'path', { d: shift(q.d, DX, DY, k), fill: 'none', stroke: '#9A4330', 'stroke-width': 2.6, opacity: 0 });
    S.on(det, 2.3, .7); S.tl.to(ol, { opacity: 1, duration: .5 }, 2.5);
    // the real control, cut from the real screenshot and shown larger beside the bed
    const PK = 1.62, CX = 1614, CY = 281, CW = 288, CH = 193, PX = 1300, PY = 670, pull = box('pull hid', st, PX, PY, CW * PK, CH * PK);
    const pa = pic('ui/b04_habitat.webp', pull, { left: -CX * PK, top: -CY * PK, width: 1920 * PK, height: 1080 * PK }), pb = pic('ui/b04_spatial.webp', pull, { left: -CX * PK, top: -CY * PK, width: 1920 * PK, height: 1080 * PK }, 'hid');
    const pl = box('f-lab hid', st, PX, PY - 32, null, null, null, 'The real control · <b>priority for this bed</b>'); S.on(pull, 2.9, .6).on(pl, 3.1, .5);
    const rd = (a) => box('f-note hid', st, 150, 706 + dh + 22, null, null, null, a), r1 = rd('Read by <b>sun exposure</b> · 3–6 h 98.4 m² · 6 h and more 87.6 m²'), r2 = rd('Read by <b>distance to the path</b> · under 1 m 32.5 m² · 1 m and more 153.5 m²'); S.on(r1, 3.4, .5);
    const tx = PX + (1816 - CX) * PK, ty = PY + (318 - CY) * PK; S.cursor(1180, 960).on(S.cur, 4.6, .3).move(4.9, tx, ty, 1.2).click(6.3); S.on(pb, 6.35, .25);
    S.tl.to(dsp, { clipPath: 'inset(0 0% 0 0)', duration: 1.5, ease: 'power2.inOut' }, 6.6).to(sp4, { opacity: 1, duration: .8 }, 6.9); S.off(r1, 6.7, .3).on(r2, 7.1, .5).off(S.cur, 7.6, .4);
    const c1 = box('f-cap hid', st, 150, 644, null, null, { fontSize: 26 }, 'Same boundary. A different reading.'); S.on(c1, 8.3, .5);
    // three readings of every bed; the designer chooses, bed by bed
    S.off([det, g2, pull, pl, r2, c1, nm, zb, sp4, g], 11.6, .7);
    const SRC = { habitat: 160, light: 345, spatial: 530 }, RES = 790, names = { habitat: ['Habitat', 'sun × canopy'], light: ['Light', 'sun'], spatial: ['Spatial', 'distance to path × canopy'] };
    const src = Object.keys(SRC).map((n) => { const b = band(S, `zones_${n}_in`, SRC[n], { opacity: 0 }), l = box('f-lab hid', st, 150, SRC[n] - 30, 1620, 22, null, `<b>${names[n][0]}</b> · ${names[n][1]}<span style="float:right" data-n="${n}"></span>`); return [b, l]; });
    S.tl.to(src.flat(), { opacity: 1, duration: .6, stagger: .12 }, 12.3);
    const res = box('hid', st, 0, 0, 1920, 1080), lw = band(S, 'lawn', RES, { opacity: .6, clipPath: TIGHT }); res.appendChild(lw); S.on(res, 12.9, .6);
    const pieces = [], seqd = [...PRI.habitat.map((b) => [b, 'habitat']), ...PRI.light.map((b) => [b, 'light']), ...PRI.spatial.map((b) => [b, 'spatial'])];
    seqd.forEach(([id, n], i) => { const p = box('hid', res, 0, RES - 67, 1920, 280, { clipPath: `path('${shift(bed(id).d, 0, -400)}')` }); pic(`strip/zones_${n}_in.webp`, p, { left: 0, top: 0, width: 1920, height: 280 }); gsap.set(p, { y: SRC[n] - RES });
      const t = 14.0 + i * .5; S.tl.to(p, { opacity: 1, duration: .15 }, t).to(p, { y: 0, duration: 1.0, ease: 'power3.inOut' }, t + .1); pieces.push(p); });
    const g3 = svgEl(res), ro = bedPaths(g3, { 'stroke-width': 2.2 }, RES - 467);
    const rl = box('f-lab hid', st, 150, RES - 31, null, null, null, "<b>The designer's choice</b> · bed by bed"); S.on(rl, 13.1, .5);
    const tally = [['habitat', 4, 14.0 + 4 * .5], ['light', 3, 14.0 + 7 * .5], ['spatial', 4, 14.0 + 11 * .5]].map(([n, c, t]) => { const e = st.querySelector(`[data-n="${n}"]`); e.textContent = `${c} beds`; e.style.opacity = 0; e.style.color = '#26362d'; S.on(e, t + .4, .4); return e; });
    // the framework
    S.off([...src.flat(), rl], 20.4, .6); S.tl.to(res, { y: 467 - RES, duration: 1.4, ease: 'power3.inOut' }, 20.6);
    const fc = box('f-cap hid', st, 150, 650, null, null, null, '11 beds · 31 zones<br><small>Habitat 4 · Light 3 · Spatial 4</small>'), fl = box('f-lab hid', st, 150, 433, null, null, null, '<b>The planting framework</b> · mixed priorities'); S.on(fc, 21.6, .5).on(fl, 21.6, .5);
    const uF = full('ui/framework.webp', st, 'hid'); S.on(uF, 23.2, .9);
    S.tag(0, 'dia', 'Diagram · real zones'); S.tag(2.3, 'dia', 'Diagram · real zones, real control'); S.tag(11.9, 'dia', 'Diagram · real zones'); S.tag(23.2, 'tool', 'Tool · real capture');
    S.sub(.4, 'Not every bed is designed for the same reason.', 2.3); S.sub(2.9, 'So the designer decides what matters, bed by bed.', 3.2);
    S.sub(6.6, 'Around the cairn, the edge of the path matters more than light.', 2.6); S.sub(9.3, 'The boundary stays. The reading changes.', 2.3); S.sub(12.6, 'Each bed takes the reading its design calls for: habitat, light, or spatial.', 6.6);
    S.sub(21.0, 'Together they form the planting framework: eleven beds, thirty-one zones.', 4.6);
    S.beat(0, 'Select a bed'); S.beat(2.3, 'The bed and its control'); S.beat(6.3, 'Choose Spatial'); S.beat(8.4, 'Same boundary, new reading'); S.beat(12.6, 'Three readings'); S.beat(14, 'Bed by bed'); S.beat(21.8, 'The framework'); S.beat(23.6, 'In the tool');
    S.beats[5].hold = 3.2;
  };

  /* ================================================================ 07 · into planting strategy */
  SCENES.handoff = (S) => {
    const st = S.stage; full('ui/framework.webp', st);
    const veil = box('hid', st, 0, 105, 1920, 975, { background: '#fff' }), zb = band(S, 'zones_mixed_in', 467, { opacity: 0 }), g = svgEl(st, { opacity: 0 }); bedPaths(g, { 'stroke-width': 2 });
    S.on(veil, .9, .6).on(zb, .9, .6).on(g, .9, .6);
    const hd = header(S, 'ui/framework.webp', 105);
    const cols = [['Where', '11 beds', '1,117 m² of the lawn'], ['Under what conditions', '31 zones', 'sun · canopy · path · soil unknown'], ['What matters', 'Priority, bed by bed', 'Habitat 4 · Light 3 · Spatial 4']].map(([a, b, c], i) => box('hid', st, 150 + i * 540, 690, 520, 120, null, `<div class="f-lab" style="position:static">${a}</div><div class="f-cap" style="position:static;margin-top:10px">${b}</div><div class="f-note" style="position:static;margin-top:4px">${c}</div>`));
    S.tl.to(cols, { opacity: 1, duration: .5, stagger: .65 }, 1.6);
    const q = box('hid', st, 150, 860, 1620, 60, null, '<div class="f-lab" style="position:static;color:#ad8464">Next</div><div class="f-cap" style="position:static;margin-top:10px;font-size:40px">What to plant.</div>'); S.on(q, 4.5, .6);
    const h3 = header(S, 'ui/stage03.webp', 58, 0), u3 = full('ui/stage03.webp', st, 'hid'); S.on(h3, 5.2, .6).on(u3, 6.4, .9).off(hd, 7.3, .2);
    S.tag(0, 'tool', 'Tool · real capture'); S.tag(.9, 'draw', 'Drawing · the real framework'); S.tag(6.4, 'tool', 'Tool · real capture');
    S.sub(.7, 'We now know where to plant, what each place offers, and what matters there.', 3.9); S.sub(4.7, 'The next question is what to plant.', 3);
    S.beat(0, 'The framework'); S.beat(1.6, 'What is known'); S.beat(4.6, 'What comes next'); S.beat(6.6, '03 Planting Strategy');
  };

  /* ---------- page ---------- */
  const all = [...document.querySelectorAll('.seq')].map((s) => new Scene(s)); window.SB = all;
  const pa = document.querySelector('[data-play-all]'), chainUi = () => { if (pa) pa.textContent = Scene.chain ? 'Stop' : 'Play all in order'; };
  if (pa) pa.onclick = () => { Scene.chain = !Scene.chain; chainUi(); if (!Scene.chain) { all.forEach((s) => s.pause()); return; } const f = all[0]; f.sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); f.build(); f.userPaused = false; f.ended = false; f.tl.time(0, false); setTimeout(() => f.tl.play(), 700); };
  const near = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) all.find((s) => s.sec === e.target).build(); }, { rootMargin: '1600px 0px' });
  const vis = new IntersectionObserver((es) => { for (const e of es) { const s = all.find((x) => x.wrap === e.target); if (!s) continue;
    if (e.intersectionRatio >= .6) { s.build(); if (!s.userPaused && !s.ended && !matchMedia('(prefers-reduced-motion: reduce)').matches) s.play(); document.querySelectorAll('.run-bar a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + s.sec.id)); }
    else if (e.intersectionRatio < .25 && s.built) s.pause(false); } }, { threshold: [0, .25, .6, 1] });
  for (const s of all) { near.observe(s.sec); vis.observe(s.wrap); }
})();
