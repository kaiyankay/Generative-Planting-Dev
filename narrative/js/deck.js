// Narrative R1 · the deck: pages, steps, keys, notes.
//
// A page is a real scroll position (native scroll and snap; the wheel is never taken over). A page may have STEPS: short
// local states of its figure. Entering a page plays its steps once, at the page's own pace, and stops on the last one, so a
// plain scroll-through shows the whole argument. Any key or dot takes the steps over by hand; nothing ever turns the page.
//
//   scroll / ArrowDown / PageDown   next page          ArrowUp / PageUp   previous page
//   ArrowRight / Space              next step, then next page          ArrowLeft   previous step, then previous page
//   1-7 a page   Home / End   .  replay the page   N notes   R sources   Esc close
//
// A scene object: { id, n, label, title, anchor (the snap element), root (where data-step is written), steps, dwell: [ms],
//                   setStep(i, { instant, from }), enter(), leave(), notes, refs }
// Parts of a scene can name the steps they are present on: data-show="2-" | "1-3" | "0,4" (the deck sets data-on).

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const q = new URLSearchParams(location.search);

function shows(spec, i) {
  return String(spec).split(',').some((part) => { const m = part.trim().match(/^(\d+)?(-)?(\d+)?$/); if (!m) return false;
    const a = m[1] === undefined ? 0 : +m[1], b = m[2] ? (m[3] === undefined ? Infinity : +m[3]) : a; return i >= a && i <= b; });
}

export function createDeck(scenes) {
  const nav = document.querySelector('.bar nav'), stepsEl = document.querySelector('.steps'), dots = stepsEl.querySelector('.dots'), pageno = document.querySelector('.pageno');
  const panel = document.querySelector('.notes'), panelBody = panel.querySelector('.body');
  let cur = -1, step = 0, timer = 0, manual = false, arriveAtEnd = false, mode = 'notes';
  const autoOff = q.get('auto') === '0';

  scenes.forEach((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `${s.n ? `<i>${s.n}</i>` : ''}<span>${s.label}</span>`; b.setAttribute('aria-label', s.title); b.addEventListener('click', () => go(i)); nav.append(b); s.navBtn = b; });

  function paintStep(s, i) {
    const root = s.root; root.dataset.step = i;
    root.querySelectorAll('[data-show]').forEach((el) => { if (el.closest('[data-scene]') !== root) return; el.toggleAttribute('data-on', shows(el.dataset.show, i)); });
  }
  function setStep(i, { instant = false, byHand = false } = {}) {
    const s = scenes[cur]; if (!s) return; i = Math.max(0, Math.min(s.steps - 1, i)); const from = step; step = i;
    if (byHand) { manual = true; clearTimeout(timer); }
    paintStep(s, i); s.setStep?.(i, { instant: instant || reduced(), from });
    [...dots.children].forEach((d, j) => { d.setAttribute('aria-current', j === i ? 'true' : 'false'); d.classList.toggle('done', j < i); });
    if (!manual && !autoOff && !reduced() && i < s.steps - 1) { clearTimeout(timer); timer = setTimeout(() => setStep(i + 1), (s.dwell && s.dwell[i]) || 2600); }
  }
  function enter(i) {
    if (i === cur) return; const prev = scenes[cur]; clearTimeout(timer); prev?.leave?.(); cur = i; const s = scenes[i]; manual = false;
    scenes.forEach((x, j) => x.navBtn.setAttribute('aria-current', j === i ? 'step' : 'false'));
    pageno.textContent = `${String(i + 1).padStart(2, '0')} / ${String(scenes.length).padStart(2, '0')}`;
    stepsEl.hidden = s.steps < 2; dots.innerHTML = '';
    for (let j = 0; j < s.steps; j++) { const d = document.createElement('button'); d.type = 'button'; d.setAttribute('aria-label', `Step ${j + 1} of ${s.steps}`); d.addEventListener('click', () => setStep(j, { byHand: true })); dots.append(d); }
    s.enter?.();
    const atEnd = arriveAtEnd || reduced() || (q.get('scene') === s.id && q.has('step') && !enter.used); arriveAtEnd = false;
    if (q.get('scene') === s.id && q.has('step') && !enter.used) { enter.used = true; manual = true; setStep(+q.get('step'), { instant: true }); }
    else if (atEnd) { manual = true; setStep(s.steps - 1, { instant: true }); }
    else { setStep(0, { instant: true }); }
    if (history.replaceState) history.replaceState(null, '', `${location.pathname}${location.search}#${s.id}`);
    if (panel.classList.contains('open')) paintNotes();
  }
  function go(i, { atEnd = false } = {}) {
    i = Math.max(0, Math.min(scenes.length - 1, i)); if (i === cur) return; arriveAtEnd = atEnd;
    const y = scenes[i].anchor.getBoundingClientRect().top + scrollY; scrollTo({ top: y, behavior: reduced() ? 'auto' : 'smooth' });
  }
  const next = () => { const s = scenes[cur]; if (s && step < s.steps - 1) setStep(step + 1, { byHand: true }); else go(cur + 1); };
  const prev = () => { if (step > 0) setStep(step - 1, { byHand: true }); else go(cur - 1, { atEnd: true }); };
  // a hand on a control of the page: the steps stop playing by themselves, and the page keeps the state the hand gave it
  const hold = () => { manual = true; clearTimeout(timer); };
  addEventListener('pointerdown', (e) => { if (e.target.closest?.('[data-scene] button, [data-scene] [role="slider"], [data-scene] [role="button"], [data-scene] video')) hold(); }, true);
  const replay = () => { manual = false; setStep(0, { instant: true }); scenes[cur]?.replay?.(); };

  // which page is in the frame: the anchor whose top is nearest to the top of the window
  let raf = 0;
  function locate() { raf = 0; let best = 0, bd = Infinity; scenes.forEach((s, i) => { const d = Math.abs(s.anchor.getBoundingClientRect().top); if (d < bd) { bd = d; best = i; } }); enter(best); }
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(locate); }, { passive: true });
  addEventListener('resize', () => { if (!raf) raf = requestAnimationFrame(locate); });

  function paintNotes() {
    const s = scenes[cur]; if (!s) return; panel.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode ? 'true' : 'false'));
    panelBody.innerHTML = `<h2>${s.n ? s.n + ' · ' : ''}${s.label}</h2><h3>${s.title}</h3>` + (mode === 'notes'
      ? `<p>${s.notes || ''}</p><p class="time">${s.time || ''}</p>${s.keys ? `<section><h2>On this page</h2><p>${s.keys}</p></section>` : ''}`
      : `${s.refs || '<p>No external source on this page.</p>'}`);
  }
  function toggleNotes(m) { if (panel.classList.contains('open') && mode === m) { panel.classList.remove('open'); return; } mode = m; panel.classList.add('open'); paintNotes(); }
  panel.querySelector('.close').addEventListener('click', () => panel.classList.remove('open'));
  panel.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => { mode = b.dataset.mode; paintNotes(); }));
  document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => toggleNotes(b.dataset.open)));
  stepsEl.querySelector('.replay').addEventListener('click', replay);

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return; const k = e.key;
    if (k === 'Escape') { panel.classList.remove('open'); document.activeElement?.blur?.(); return; }
    // a focused control keeps its own keys: no page ever turns while a slider, a button or the film has the focus
    if (e.target.closest && e.target.closest('input, select, textarea, video, button, a, [role="slider"], [contenteditable]')) return;
    if (k === 'ArrowRight' || k === ' ') { e.preventDefault(); next(); }
    else if (k === 'ArrowLeft') { e.preventDefault(); prev(); }
    else if (k === 'ArrowDown' || k === 'PageDown') { e.preventDefault(); go(cur + 1); }
    else if (k === 'ArrowUp' || k === 'PageUp') { e.preventDefault(); go(cur - 1); }
    else if (k === 'Home') { e.preventDefault(); go(0); }
    else if (k === 'End') { e.preventDefault(); go(scenes.length - 1); }
    else if (k === '.') replay();
    else if (k === 'n' || k === 'N') toggleNotes('notes');
    else if (k === 'r' || k === 'R') toggleNotes('refs');
    else if (/^[1-9]$/.test(k) && +k <= scenes.length) go(+k - 1);
  });

  // start: a named page in the address, else the page in the frame
  const want = q.get('scene') || location.hash.slice(1), at = scenes.findIndex((s) => s.id === want);
  if (at > 0) { const y = scenes[at].anchor.getBoundingClientRect().top + scrollY; document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, y); }
  requestAnimationFrame(locate);
  return { go, next, prev, hold, setStep: (i) => setStep(i, { byHand: true }), replay, get scene() { return scenes[cur]; }, get step() { return step; }, scenes };
}

// a cancellable list of timed actions inside one step: run([[0, fn], [600, fn]]); instant runs all of them at once
export function sequence() {
  let ids = [];
  return { run(list, instant = false) { this.stop(); for (const [t, fn] of list) { if (instant || reduced()) fn(true); else ids.push(setTimeout(() => fn(false), t)); } }, stop() { ids.forEach(clearTimeout); ids = []; } };
}
