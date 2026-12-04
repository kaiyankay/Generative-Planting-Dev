// R3.1 · INTRO. Where a project begins: words, pictures, a site. Three ways in:
//   Main Mall        the verified site model of this repository (data/main-mall). Its photograph stays in assets/demo with
//                    its credit; it is not shown here and not attached to a new project.
//   Import a site    drawings, a model, terrain, references: kept with the project. This build reads none of the CAD
//                    formats into a site model; such files are STAGED (named, kept as references) and said to be so.
//   Create a site    not in this build; said so, not simulated.
// "Interpret" does not call a model. With the assistant offline it saves the words and files as the project context
// and says that nothing was interpreted. The manual way on is always there.
import { topBar } from '../project/flow.js';

// the photograph of the demo site: kept with its credit (assets/demo/CREDITS.md) for the demo story, not shown and not attached here
export const DEMO_PHOTO = { id: 'demo-photo', name: 'UBC-Main-Mall.jpg', kind: 'demo-photo', mime: 'image/jpeg', url: 'assets/demo/ubc-main-mall.jpg', staged: false, credit: 'Photo: Xicotencatl, CC BY-SA 4.0, Wikimedia Commons', creditUrl: 'https://commons.wikimedia.org/wiki/File:UBC-Main-Mall.jpg' };
const KINDS = { 'site-photo': 'Site photo', reference: 'Reference image', drawing: 'Drawing file', 'demo-photo': 'Demo photograph' };
const ASSEMBLY = [['contours', 'Terrain'], ['hardscape', 'Paths'], ['softscape', 'Lawns and planting'], ['buildings', 'Buildings'], ['existingTrees', 'Existing trees'], ['fixedElements', 'Fixed elements'], ['candidatePlantable', 'Plantable areas'], ['labels', 'Names']];
// the slots of Import / input: [id, title, what it takes, accept, what this build does with it]
const SLOTS = [
  ['model', 'Drawings or model', 'Plan, survey or 3D model of the site', '.dwg,.dxf,.3dm,.vwx,.skp,.ifc,.pdf,.geojson,.json', 'Staged. DWG, DXF, Rhino (3DM), Vectorworks, SketchUp and IFC are not read into the site model by this build.'],
  ['terrain', 'Terrain', 'Contours, spot heights or a surface mesh', '.dxf,.xyz,.csv,.tif,.tiff,.obj,.las,.laz', 'Staged. The terrain of the workspace stays the surveyed surface of the demo site.'],
  ['reference', 'Reference', 'Photographs of the site, precedents, sketches', 'image/*', 'Kept with the project in this browser and shown as references. Nothing is recognised in a picture.'],
];

export function initIntro(ui) { return new Intro(ui); }
class Intro {
  constructor(ui) {
    this.ui = ui; const Q = ui.Q, P = ui.project;
    // a first visit starts here; an address that names anything, and a project already started, do not
    this.open = Q.get('intro') === '1' || (!P.started && [...Q.keys()].length === 0);      // the bare address of a new visitor; any address that names a state (tests, shared links) opens that state
    this.msg = null; this.dialog = false; this.grading = 'existing'; this.assembling = null; this._key = null; this.confirmNew = null;
    // a new project chosen on the page before this one: it starts as soon as the workspace is there
    try { this._auto = sessionStorage.getItem('gp.intro.start'); sessionStorage.removeItem('gp.intro.start'); } catch { this._auto = null; } if (this._auto && !P.started) this.open = true;
    this.el = ui.h('section', { id: 'intro', 'aria-label': 'Intro', hidden: true }); this.dlg = ui.h('div', { id: 'siteinput', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Import / input', hidden: true }); this.chip = ui.h('div', { id: 'assemble', role: 'status', hidden: true });
    ui.app.append(this.el, this.dlg, this.chip);
  }
  get P() { return this.ui.project; }
  show() { if (this.open) return; this.open = true; this.ui.applyAll(); }
  hide() { if (!this.open) return; this.open = false; this.ui.applyAll(); }
  api() { return { isOpen: () => this.open, show: () => this.show(), hide: () => this.hide(), start: (entry) => this.start(entry), interpret: () => this.interpret(), siteInput: () => this.siteInput(), state: () => ({ open: this.open, entry: this.P.d.entry, text: this.P.d.intro.text, kept: this.P.d.intro.kept, attachments: this.P.d.attachments.map((a) => ({ name: a.name, kind: a.kind, staged: !!a.staged })) }) }; }

  // ---- what the buttons do
  interpret() {
    const P = this.P, text = (P.d.intro.text || '').trim(), n = P.d.attachments.length;
    if (!text && !n) { this.msg = { kind: 'warn', text: 'Write a sentence or attach a file first.' }; this.render(true); return; }
    P.d.intro.kept = text || null; P.note('intro', text ? `Goal: ${text.slice(0, 140)}` : `${n} file${n === 1 ? '' : 's'} attached`);
    this.msg = { kind: 'ok', text: `Saved as the project context${n ? `, with ${n} file${n === 1 ? '' : 's'}` : ''}. No model is connected, so nothing was interpreted and nothing was sent. Choose a site below: this context travels with the project.` }; this.render(true);
  }
  start(entry) {
    const P = this.P, ui = this.ui;
    if (entry === 'create') { this.confirmNew = null; this.msg = { kind: 'warn', text: 'Creating a site from dimensions is not available in this build: the analysis needs a surveyed site model, and none is made up. Main Mall opens a real one; Import keeps your own drawings with the project.' }; this.render(true); return; }
    if (entry === 'import') { this.confirmNew = null; this.siteInput(); return; }
    // a project is already saved here: opening the demo again would be a second project, so that is asked, never done silently
    if (P.started) { this.confirmNew = entry; this.msg = null; this.render(true); return; }
    if ((P.d.intro.text || '').trim() && !P.d.intro.kept) P.d.intro.kept = P.d.intro.text.trim();
    P.start('demo'); this.open = false; this.msg = null; ui.siteObj = null; if (ui.S.step !== 'site') ui.setStep('site'); this.assemble();
  }
  continueProject() { this.confirmNew = null; this.msg = null; this.open = false; this.ui.applyAll(); }
  // the saved project is removed and the page starts again on the chosen way in; the words on the page go with the new project
  startNew(entry) { const P = this.P, text = (P.d.intro.text || '').trim(); P.startNew(); try { sessionStorage.setItem('gp.intro.start', entry); if (text) sessionStorage.setItem('gp.intro.text', text); } catch { /* without session storage the fresh Intro opens and the way in is chosen again */ } location.replace(location.pathname); }
  // imported inputs: the files are kept, the workspace opens on the demo model, and both facts are said
  startImport() { const P = this.P; if ((P.d.intro.text || '').trim() && !P.d.intro.kept) P.d.intro.kept = P.d.intro.text.trim(); P.start('import'); this.dialog = false; this.open = false; this.msg = null; if (this.ui.S.step !== 'site') this.ui.setStep('site'); else this.ui.applyAll(); this.ui.hint('Your files are staged as references. This build cannot build a site model from them, so the workspace shows the Main Mall demo model.', 'info'); }
  // the model comes together once, layer by layer: a short moment, not a sequence of steps to click through
  assemble() {
    const ui = this.ui, S = ui.S, still = ui.Q.get('motion') === '0' || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (still) { ui.applyAll(); return; }
    const want = { ...S.base }; for (const [k] of ASSEMBLY) S.base[k] = false; let i = 0; clearInterval(this._t);
    const step = () => { if (i >= ASSEMBLY.length) { clearInterval(this._t); this.assembling = null; S.base = { ...S.base, ...want }; ui.applyAll(); return; } const [k, label] = ASSEMBLY[i++]; S.base[k] = want[k]; this.assembling = label; ui.applyAll(); };
    step(); this._t = setInterval(step, 260);
  }
  siteInput() { this.dialog = true; this.render(true); const b = this.dlg.querySelector('button, input'); if (b) b.focus(); }
  closeInput() { this.dialog = false; this.render(true); }
  attach(files, kind, slot) { for (const f of files) { const a = this.P.attach(f, kind); if (slot) a.slot = slot; if (slot === 'terrain') a.grading = this.grading; if (a.staged) a.note = 'staged: kept as a reference, not read by this build'; } this.P.save(); this.msg = null; this.render(true); }

  // ---- drawing
  thumb(a) {
    const h = this.ui.h, url = this.P.urlOf(a.id) || a.url || null, image = /^image\//.test(a.mime || '');
    return h('figure', { class: 'att' + (url ? '' : ' nofile'), 'data-attachment': a.kind, title: a.name },
      url ? h('img', { src: url, alt: a.name, loading: 'lazy', onerror: (e) => { const f = e.target.closest('figure'); e.target.remove(); f.classList.add('nofile'); f.prepend(h('span', { class: 'ph' }, 'image not available')); } }) : h('span', { class: 'ph' }, image ? 'This picture was not kept by the browser. Attach it again.' : (a.name.split('.').pop() || 'file').toUpperCase()),
      h('figcaption', {}, h('b', {}, a.name), h('small', {}, KINDS[a.kind] + (a.staged ? ' · staged' : '') + (a.grading ? ` · ${a.grading} grading` : '') + (image && a.kept === false && url ? ' · this session only' : '')), a.credit ? h('small', {}, h('a', { href: a.creditUrl, target: '_blank', rel: 'noopener' }, a.credit)) : null),
      h('button', { class: 'x', 'aria-label': 'Remove ' + a.name, 'data-detach': a.id, onclick: () => { this.P.detach(a.id); this.render(true); } }, '×'));
  }
  pick(label, kind, accept, slot = null, attr = 'data-attach') { const h = this.ui.h; return h('label', { class: 'btn file', [attr]: slot || kind }, label, h('input', { type: 'file', accept, multiple: true, onchange: (e) => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) this.attach(fs, kind, slot); } })); }
  render(force = false) {
    const ui = this.ui, h = ui.h, P = this.P, d = P.d;
    if (this._auto) { const e = this._auto; this._auto = null; try { const t = sessionStorage.getItem('gp.intro.text'); sessionStorage.removeItem('gp.intro.text'); if (t) d.intro.text = t; } catch { /* nothing carried */ } if (!P.started && e === 'demo') { setTimeout(() => this.start('demo'), 0); return; } }
    this.chip.hidden = !this.assembling; if (this.assembling) this.chip.textContent = `Assembling the site model · ${this.assembling}`;
    this.renderDialog();
    const key = JSON.stringify([this.open, d.entry, d.intro.kept, d.attachments, this.msg, P.urls.size, this.confirmNew]); if (!force && key === this._key) return; this._key = key;
    this.el.hidden = !this.open; ui.app.dataset.intro = this.open ? '1' : '0'; if (!this.open) { this.el.replaceChildren(); return; }
    // THE CONFIRMED PAGE: one centred column. A title, the composer with its three attachments and Interpret, then the three
    // ways in as rows. Nothing else stands here by default; what a way in cannot do is said when it is chosen.
    const started = P.started;
    const ta = h('textarea', { id: 'introText', rows: 3, 'aria-label': 'Describe the landscape you want to design', placeholder: 'Describe the landscape you want to design…', oninput: (e) => { d.intro.text = e.target.value; P.save(); } }, d.intro.text || '');
    const atts = d.attachments.filter((a) => a.kind !== 'demo-photo');
    const composer = h('div', { class: 'composer' }, ta,
      h('div', { class: 'row' }, this.pick('＋ Site photo', 'site-photo', 'image/*'), this.pick('＋ Reference image', 'reference', 'image/*'), this.pick('＋ Drawing / file', 'drawing', '.dwg,.dxf,.3dm,.vwx,.skp,.ifc,.pdf,.geojson,.json'), h('span', { class: 'sp' }), h('button', { class: 'btn pri', 'data-interpret': '', title: 'No model is connected: your words and files are saved as the project context.', onclick: () => this.interpret() }, 'Interpret →')),
      atts.length ? h('div', { class: 'atts', 'data-attachments': '' }, atts.map((a) => this.thumb(a))) : null);
    const note = this.msg ? h('p', { class: 'msg ' + this.msg.kind, 'data-intro-msg': this.msg.kind, role: 'status' }, this.msg.text) : d.intro.kept ? h('p', { class: 'msg context', 'data-intro-context': '' }, 'Project context: ' + d.intro.kept, ' ', h('button', { class: 'link', onclick: () => { d.intro.kept = null; P.touch('intro'); this.render(true); } }, 'Edit')) : null;
    const entry = (id, icon, title, text) => h('button', { class: 'way', type: 'button', 'data-start': id, 'data-start-card': id, onclick: () => this.start(id) }, icon, h('div', { class: 'et' }, h('h2', {}, title), h('p', {}, text)), h('span', { class: 'sp' }), h('span', { class: 'go', 'aria-hidden': 'true' }, '→'));
    const stack = h('div', { class: 'ways', 'data-intro-entries': '' },
      entry('demo', h('span', { class: 'icon', 'aria-hidden': 'true' }, '◎'), 'Main Mall', started ? 'Start a new project on UBC Sections 3–5' : 'Explore an existing site · UBC Sections 3–5'),
      entry('import', h('span', { class: 'icon', 'aria-hidden': 'true' }, '↥'), 'Import a site', started ? 'Add drawings, contours or a model to the saved project' : 'Drawings, contours or model'),
      entry('create', h('span', { class: 'icon', 'aria-hidden': 'true' }, '＋'), 'Create a site', 'Start with dimensions and boundaries'));
    // a saved project: going on with it is the first thing offered; a new one is its own choice and is confirmed
    const again = started ? h('div', { class: 'resume', 'data-intro-resume': '' }, h('div', { class: 'et' }, h('h2', {}, 'Saved project'), h('p', {}, [d.name || 'UBC Main Mall · Sections 3–5', P.contextLine()].filter(Boolean).join(' · '))), h('span', { class: 'sp' }),
      h('button', { class: 'link', 'data-intro-clear': '', title: 'Removes the words and the files attached on this page; the design stays', onclick: () => { for (const a of d.attachments.filter((x) => x.kind !== 'demo-photo')) P.detach(a.id); d.intro.text = ''; d.intro.kept = null; this.msg = null; P.touch('intro'); this.render(true); } }, 'Clear words and attachments'),
      h('button', { class: 'btn pri', 'data-intro-continue': '', onclick: () => this.continueProject() }, 'Continue →')) : null;
    const ask = this.confirmNew ? h('div', { class: 'msg warn confirm', 'data-intro-confirm': this.confirmNew, role: 'alertdialog', 'aria-label': 'Start a new project' }, h('p', {}, 'A project is saved in this browser. A new project removes its beds, condition records, mixes and placements here. Your own plant knowledge is kept. Save the design to a file first (02 Spatial Design, Files) if you need it again.'),
      h('div', { class: 'row' }, h('button', { class: 'btn', 'data-intro-confirm-continue': '', onclick: () => this.continueProject() }, 'Continue the saved project'), h('button', { class: 'btn', 'data-intro-confirm-new': '', onclick: () => this.startNew(this.confirmNew) }, 'Start a new project'), h('button', { class: 'link', 'data-intro-confirm-cancel': '', onclick: () => { this.confirmNew = null; this.render(true); } }, 'Cancel'))) : null;
    const credit = null;
    this.el.replaceChildren(topBar(ui, 'intro'), h('main', {}, h('div', { class: 'introbox' }, h('h1', {}, 'What are you working on?'), h('p', { class: 'lead' }, 'Start with a site, a drawing, a photograph, or an idea.'), composer, note, again, ask, stack, credit)));
  }
  renderDialog() {
    const ui = this.ui, h = ui.h, P = this.P, el = this.dlg; el.hidden = !this.dialog; if (!this.dialog) { el.replaceChildren(); return; }
    const of = (slot) => P.d.attachments.filter((a) => a.slot === slot);
    const box = h('div', { class: 'sheet' }, h('header', {}, h('h2', {}, 'Import / input'), h('button', { class: 'x', 'aria-label': 'Close', 'data-input-close': '', onclick: () => this.closeInput() }, '×')),
      h('p', { class: 'lead' }, 'One place for everything that describes the site. What this build can read is read; everything else is staged: named, kept with the project as a reference, and never passed off as part of the model.'),
      h('div', { class: 'slots' }, SLOTS.map(([id, title, what, accept, does]) => h('section', { class: 'slot', 'data-slot': id }, h('h3', {}, title, h('small', {}, what)),
        id === 'terrain' ? h('div', { class: 'prow' }, h('span', { class: 'pl' }, 'This terrain is'), h('div', { class: 'seg', role: 'group', 'aria-label': 'Grading the terrain file describes' }, [['existing', 'Existing grading'], ['proposed', 'Proposed grading']].map(([v, l]) => h('button', { 'aria-pressed': String(this.grading === v), 'data-grading': v, onclick: () => { this.grading = v; this.render(true); } }, l)))) : null,
        h('div', { class: 'row' }, this.pick('Choose files', id === 'reference' ? 'reference' : 'drawing', accept, id, 'data-input-slot'), h('small', { class: 'does' }, does)),
        of(id).length ? h('ul', { class: 'files' }, of(id).map((a) => h('li', {}, h('b', {}, a.name), h('span', { class: 'st ' + (a.staged ? 'estimated' : 'source') }, a.staged ? 'staged' : 'reference'), a.grading ? h('span', { class: 'st' }, a.grading) : null, h('button', { class: 'x', 'aria-label': 'Remove ' + a.name, onclick: () => { P.detach(a.id); this.render(true); } }, '×')))) : null))),
      h('section', { class: 'slot can' }, h('h3', {}, 'Read by this build', h('small', {}, 'in the stage where it is used')), h('ul', {}, h('li', {}, h('b', {}, 'Condition data'), ' as CSV or GeoJSON (soil moisture, pH, your own fields): 02 Spatial Design, Conditions, Import data.'), h('li', {}, h('b', {}, 'Bed outlines'), ' as GeoJSON polygons with a stated coordinate system: 02 Spatial Design, Beds, Import boundary.'), h('li', {}, h('b', {}, 'A saved design'), ' of this tool (JSON): 02 Spatial Design, Files.'))),
      h('footer', {}, h('small', {}, 'Files stay in this browser. Pictures are kept with the project; other files are kept by name.'), h('span', { class: 'sp' }), P.started ? h('button', { class: 'btn pri', 'data-input-done': '', onclick: () => this.closeInput() }, 'Done') : h('button', { class: 'btn pri', 'data-input-start': '', title: 'Opens the workspace on the Main Mall demo model, with your files as staged references', onclick: () => this.startImport() }, 'Continue with the demo model')));
    el.replaceChildren(h('div', { class: 'scrim', onclick: () => this.closeInput() }), box);
  }
}
