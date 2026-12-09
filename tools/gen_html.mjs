// Writes the HyperFrames compositions from the shot timing files (timeline/<shot>.json) and narration/narration.json:
//   compositions/ch01.html  Chapter 01 · Intro and Site Setup        (E01 S01 S02 S03 S04)
//   compositions/ch02.html  Chapter 02 · Spatial Planning            (Z01 Z02 Z03 Z04)
//   index.html              Chapters 01 + 02 in one continuous timeline
//   compositions/shots/<id>.html   each shot alone (review, lint)
// Each composition also has a "-nv" twin without the guide voice (the review page switches between them).
// Clip timing (video plates, stills, audio) is static HTML as HyperFrames expects; all motion is built by shared/film.js on one paused
// GSAP timeline from the same timing files. Shots inside a chapter join on identical real frames (hard cuts, no white between them).
// Usage: node tools/gen_html.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const J = (id) => JSON.parse(readFileSync(join(ROOT, 'timeline', `${id}.json`), 'utf8'));
const NAR = JSON.parse(readFileSync(join(ROOT, 'narration', 'narration.json'), 'utf8'));
export const CHAPTERS = [
  { id: 'ch01', title: 'Chapter 01 · Intro and Site Setup', shots: ['e01', 's01', 's02', 's03', 's04'] },
  { id: 'ch02', title: 'Chapter 02 · Spatial Planning', shots: ['z01', 'z02', 'z03', 'z04'] },
];
const r3 = (v) => Math.round(v * 1000) / 1000;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const px = (r, pad = 0) => `left:${r3(r[0] - pad)}px;top:${r3(r[1] - pad)}px;width:${r3(r[2] + 2 * pad)}px;height:${r3(r[3] + 2 * pad)}px`;

function svgMarkup(id, g, k) {
  const O = JSON.parse(readFileSync(join(ROOT, g.src), 'utf8')), cx = O.canvas[0], cy = O.canvas[1];
  const beds = O.beds.filter((b) => !g.beds || g.beds.includes(b.id));
  const ring = (r) => 'M' + r.map((p) => `${r3(p[0] + cx)} ${r3(p[1] + cy)}`).join('L') + 'Z';
  if (g.kind === 'mask') { const d = 'M0 0H1920V1080H0Z' + beds.flatMap((b) => b.polys.flatMap((P) => P.map(ring))).join('');
    return `<svg class="ovl" id="${id}-svg${k}" viewBox="0 0 1920 1080" width="1920" height="1080" aria-hidden="true"><path d="${d}" fill="#ffffff" fill-opacity="${g.op ?? 0.82}" fill-rule="evenodd"/></svg>`; }
  const paths = beds.flatMap((b) => b.polys.map((P) => `<path class="${g.cls || 'bedline'}" d="${P.map(ring).join('')}"/>`));
  return `<svg class="ovl" id="${id}-svg${k}" viewBox="0 0 1920 1080" width="1920" height="1080" aria-hidden="true">${paths.join('')}</svg>`;
}

function shotMarkup(id, T, base, track, voice) {
  const s = J(id), D = s.duration, out = [];
  out.push(`  <!-- ${esc(s.title)}: ${r3(T)}–${r3(T + D)} s -->`);
  // the stage: real frames (video plates) and everything drawn in tool coordinates, moved together by the film camera
  const st = [];
  (s.plates || []).forEach((p) => { const a = p.start || 0, dur = (p.end ?? D) - a; st.push(`<video id="${id}-${p.id}" class="plate" data-start="${r3(T + a)}" data-duration="${r3(dur)}" data-track-index="${track()}" src="${base}${p.out}" muted playsinline preload="auto"></video>`); });
  const ann = [];
  for (const im of s.stills || []) ann.push(`<img class="still" id="${id}-${im.id}" src="${base}${im.src}" alt="" style="${im.rect ? px(im.rect) : ''}${im.blend ? `;mix-blend-mode:${im.blend}` : ''}">`);
  (s.svg || []).forEach((g, k) => ann.push(svgMarkup(id, g, k)));
  (s.veils || []).forEach((v, k) => ann.push(`<div class="veil" id="${id}-veil${k}" style="${px(v.rect)}"></div>`));
  (s.rings || []).forEach((r, k) => ann.push(`<div class="ring" id="${id}-ring${k}" style="${px(r.rect, r.pad ?? 6)}"></div>`));
  st.push(`<div class="clip layer" id="${id}-ann" data-start="${r3(T)}" data-duration="${r3(D)}" data-track-index="${track()}">${ann.length ? '\n      ' + ann.join('\n      ') + '\n    ' : ''}</div>`);
  out.push(`  <div class="stage" id="${id}-stage">\n    ${st.join('\n    ')}\n  </div>`);
  // the shot's own layer in screen space: words, S01's tiles, the white edge
  const ov = [];
  if (s.tiles) { const c = s.tiles.crop || [0, 0, 1920, 1080], clip = `clip-path:inset(${c[1]}px ${1920 - c[2]}px ${1080 - c[3]}px ${c[0]}px)`;
    s.tiles.items.forEach((it, i) => { ov.push(`<img class="tile" id="${id}-tile${i}" src="${base}${it.src}" alt="" style="${clip}">`); ov.push(`<div class="tlab" id="${id}-tlab${i}" style="left:${it.gx}px;top:${r3(it.gy + (c[3] - c[1]) * s.tiles.scale + 12)}px"><b>${esc(it.label)}</b><span>${esc(it.role)}</span></div>`); }); }
  (s.texts || []).forEach((x, k) => ov.push(`<div class="${x.cls || 'note'}" id="${id}-text${k}" style="${x.style || ''}">${x.html}</div>`));
  ov.push(`<div class="edge" id="${id}-edge"></div>`);
  out.push(`  <div class="clip layer" id="${id}-ov" data-start="${r3(T)}" data-duration="${r3(D)}" data-track-index="${track()}" style="z-index:20">\n    ${ov.join('\n    ')}\n  </div>`);
  (s.sfx || []).forEach((a, k) => out.push(`  <audio class="clip" id="${id}-sfx${k}" data-start="${r3(T + a.at)}" data-duration="${a.dur}" data-track-index="${track()}" data-volume="${a.vol}" src="${base}assets/audio/${a.src}"></audio>`));
  if (voice) NAR.lines.filter((l) => l.shot === id).forEach((l, k) => out.push(`  <audio class="clip voice" id="${id}-vo${k}" data-start="${r3(T + l.at)}" data-duration="${l.dur}" data-track-index="${track()}" data-volume="${l.vol ?? 0.9}" src="${base}assets/audio/${l.src}"></audio>`));
  return { html: out.join('\n'), D };
}

function page({ title, ids, base, file, voice }) {
  let n = 0; const track = () => ++n; let T = 0; const parts = [], plan = [];
  for (const id of ids) { const m = shotMarkup(id, T, base, track, voice); parts.push(m.html); plan.push({ id, start: r3(T) }); T += m.D; }
  const FILM = r3(T);
  const narr = NAR.lines.filter((l) => ids.includes(l.shot)).map((l) => ({ t: r3(plan.find((p) => p.id === l.shot).start + l.at), dur: l.dur, text: l.text, shot: l.shot }));
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<!-- Generated by tools/gen_html.mjs from timeline/<shot>.json and narration/narration.json — edit those, then re-run.
     HyperFrames composition, ${FILM} s, 1920×1080, 30 fps. Real tool frames (capture/*.mjs, and Round 02B's frames where reused) as
     video plates; the film adds the cursor on recorded points, its camera, rings, veils, short words, S01's diagram of real layer
     renders, outlines and a mask from the real bed geometry, click sounds${voice ? ' and the guide voice' : ''}. -->
<link rel="stylesheet" href="${base}shared/film.css">
<script src="${base}assets/vendor/gsap.min.js"></script>
<script src="${base}assets/vendor/CustomEase.min.js"></script>
<script>window.__hf = window.__hf || {}; window.__hf.buildReady = window.__hf.buildReady || {}; window.__hf.buildReady.film = new Promise((r) => { window.__filmReady = r; });</script>
<script type="application/json" id="film-plan">${JSON.stringify({ base, duration: FILM, shots: plan, narration: narr })}</script>
</head>
<body>
<div id="root" data-composition-id="root" data-start="0" data-duration="${FILM}" data-width="1920" data-height="1080" data-fps="30">
${parts.join('\n')}
  <div class="clip layer" id="ov" data-start="0" data-duration="${FILM}" data-track-index="${track()}" style="z-index:40"><div class="layer" id="cursor-layer"></div></div>
</div>
<script type="module" src="${base}shared/film.js"></script>
</body>
</html>
`;
  mkdirSync(dirname(join(ROOT, file)), { recursive: true }); writeFileSync(join(ROOT, file), html); console.log(file, FILM + ' s');
  return { file, duration: FILM, plan, narr };
}

const have = (id) => existsSync(join(ROOT, 'timeline', `${id}.json`));
const manifest = { chapters: [], shots: [] };
for (const c of CHAPTERS) { const ids = c.shots.filter(have); if (!ids.length) continue;
  for (const v of [true, false]) { const r = page({ title: `Planting Intelligence · Film 01 · ${c.title}`, ids, base: '../', file: `compositions/${c.id}${v ? '' : '-nv'}.html`, voice: v }); if (v) manifest.chapters.push({ id: c.id, title: c.title, ...r }); } }
const all = CHAPTERS.flatMap((c) => c.shots).filter(have);
for (const v of [true, false]) { const r = page({ title: 'Planting Intelligence · Film 01 · Chapters 01 + 02', ids: all, base: v ? '' : '../', file: v ? 'index.html' : 'compositions/film-nv.html', voice: v }); if (v) manifest.film = r; }
for (const id of all) { const r = page({ title: `Planting Intelligence · Film 01 · ${J(id).title}`, ids: [id], base: '../../', file: `compositions/shots/${id}.html`, voice: true }); manifest.shots.push({ id, title: J(id).title, duration: r.duration }); }
writeFileSync(join(ROOT, 'timeline', 'manifest.json'), JSON.stringify(manifest, null, 1));

// narration exports with the film's own clock: narration/narration.srt (chapters 01 + 02 in one timeline), narration/narration.vtt,
// and narration/script.md (per shot: time range in the film, picture, line). Chapter-relative times are in timeline/manifest.json.
{
  const tc = (t, sep) => { const ms = Math.round(t * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${sep}${String(ms % 1000).padStart(3, '0')}`; };
  const L = manifest.film.narr;
  writeFileSync(join(ROOT, 'narration', 'narration.srt'), L.map((l, i) => `${i + 1}\n${tc(l.t, ',')} --> ${tc(l.t + l.dur, ',')}\n${l.text}\n`).join('\n'));
  writeFileSync(join(ROOT, 'narration', 'narration.vtt'), 'WEBVTT\n\n' + L.map((l) => `${tc(l.t, '.')} --> ${tc(l.t + l.dur, '.')}\n${l.text}\n`).join('\n'));
  const mmss = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
  const rows = manifest.film.plan.map((p) => { const s = J(p.id), lines = L.filter((l) => l.shot === p.id); return `| ${s.title} | ${mmss(p.start)}–${mmss(p.start + s.duration)} | ${lines.map((l) => `${mmss(l.t)} · ${l.text}`).join('<br>') || '—'} |`; });
  writeFileSync(join(ROOT, 'narration', 'script.md'), `# Film Production 01 · English narration with timing\n\nGenerated by tools/gen_html.mjs from narration/narration.json and the shot timing files. Times are film time in Chapters 01 + 02 played continuously (Chapter 02 alone starts at ${mmss(manifest.chapters.find((c) => c.id === 'ch02')?.plan ? manifest.film.plan.find((p) => p.id === 'z01').start : 0)}). The guide voice in the preview is the local macOS voice Samantha at ${NAR.voice.rate} words a minute, for timing only; each line leaves room for a slower human read.\n\n| Shot | Film time | Narration (start · line) |\n|---|---|---|\n${rows.join('\n')}\n\nTotal: ${mmss(manifest.film.duration)} · ${L.length} lines · ${L.reduce((a, l) => a + l.text.split(/\s+/).length, 0)} words.\n`);
}
