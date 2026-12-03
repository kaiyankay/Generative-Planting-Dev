// R3.1 · the project stages, one list for every page of the workspace. Intro, 01 Site Setup, 02 Spatial Design,
// 03 Intention & Mix, 04 Composition, 05 Overview: one project, visited in any order.
export const STAGES = [
  ['intro', '', 'Intro', 'What the project is: words, pictures, a site'],
  ['site', '01', 'Site Setup', 'The real site: layers, objects, what is known about them'],
  ['spatial', '02', 'Spatial Design', 'Conditions, beds, and the zones derived from both'],
  ['mix', '03', 'Intention & Mix', 'A preference, living knowledge, editable planting mixes'],
  ['composition', '04', 'Composition', 'Saved mixes placed on the beds: plants with positions'],
  ['overview', '05', 'Overview', 'The design through the year; plants, layers, export'],
];
// the stage a step of the workspace belongs to
export const stageOf = (ui) => (ui.intro && ui.intro.open ? 'intro' : ui.S.step === 'site' ? 'site' : ui.S.step === 'mix' ? 'mix' : ui.S.step === 'compose' ? 'composition' : ui.S.step === 'overview' ? 'overview' : 'spatial');
// The stage buttons, for the top bar of any page. Every button carries data-flow (and data-stage) so that tests and the
// keyboard find the same thing everywhere. The current stage is marked aria-current="step" and class "active".
export function flowButtons(ui, current = stageOf(ui)) {
  return STAGES.map(([id, num, label, tip]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.flow = id; b.dataset.stage = id; b.title = tip; if (id === current) { b.setAttribute('aria-current', 'step'); b.className = 'active'; }
    if (num) { const i = document.createElement('i'); i.textContent = num; b.append(i, ' '); } const s = document.createElement('span'); s.textContent = label; b.append(s); b.addEventListener('click', () => { if (id !== stageOf(ui)) ui.setStage(id); }); return b; });
}
export function flowNav(ui, current) { const n = document.createElement('nav'); n.className = 'workflow'; n.setAttribute('aria-label', 'Project stages'); n.append(...flowButtons(ui, current)); return n; }
// the same as a string, for pages that are written as HTML (their click handler calls ui.setStage(dataset.stage))
export const flowHtml = (ui, current = stageOf(ui)) => `<nav class="workflow" aria-label="Project stages">${STAGES.map(([id, num, label, tip]) => `<button type="button" data-act="stage" data-stage="${id}" data-flow="${id}" title="${tip}"${id === current ? ' class="active" aria-current="step"' : ''}>${num ? `<i>${num}</i> ` : ''}<span>${label}</span></button>`).join('')}</nav>`;

// ONE TOP BAR for every stage (R3.1 corrective): the brand (back to the Intro), the six stages, and on the right what the stage
// adds plus the state of the assistant, kept light. Stage 03 must not look like another application than 02 or 04.
export function topBar(ui, current = stageOf(ui), ...right) {
  const el = document.createElement('header'); el.className = 'pitop'; el.dataset.top = current;
  const brand = document.createElement('button'); brand.type = 'button'; brand.className = 'brand'; brand.dataset.flowHome = ''; brand.title = 'Intro'; brand.append('Planting Intelligence');
  const sm = document.createElement('small'); sm.textContent = ui.project && !ui.project.started ? 'New project' : (ui.project && ui.project.d && ui.project.d.name) || 'UBC Main Mall · Sections 3–5'; brand.append(sm); brand.addEventListener('click', () => ui.setStage('intro'));
  const side = document.createElement('div'); side.className = 'side'; let pv = null; try { pv = ui.provider.describe(); } catch { pv = null; }
  const st = document.createElement('span'); st.className = 'aistate'; st.dataset.aiState = pv && pv.live ? 'live' : 'offline'; st.textContent = pv && pv.live ? 'AI connected' : 'AI offline'; st.title = (pv && (pv.detail || pv.label)) || 'No model is connected. Nothing is sent anywhere.';
  side.append(...right.flat().filter(Boolean), st); el.append(brand, flowNav(ui, current), side); return el;
}
