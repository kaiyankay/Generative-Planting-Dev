// R3.1 · INTRO. Where a project begins: words, pictures, a site. Three ways in:
//   Main Mall Demo   the verified site model of this repository (data/main-mall), with its photograph as a reference
//   Import a site    drawings, a model, terrain, references: kept with the project. This build reads none of the CAD
//                    formats into a site model; such files are STAGED (named, kept as references) and said to be so.
//   Create a site    not in this build; said so, not simulated.
// "Interpret" does not call a model. With the assistant offline it saves the words and files as the project context
// and says that nothing was interpreted. The manual way on is always there.
import { flowNav } from '../project/flow.js';

const DEMO_PHOTO = { id: 'demo-photo', name: 'UBC-Main-Mall.jpg', kind: 'demo-photo', mime: 'image/jpeg', url: 'assets/demo/ubc-main-mall.jpg', staged: false, credit: 'Photo: Xicotencatl, CC BY-SA 4.0, Wikimedia Commons', creditUrl: 'https://commons.wikimedia.org/wiki/File:UBC-Main-Mall.jpg' };
const KINDS = { 'site-photo': 'Site photo', reference: 'Reference image', drawing: 'Drawing file', 'demo-photo': 'Demo photograph' };
const ASSEMBLY = [['contours', 'Terrain'], ['hardscape', 'Paths'], ['softscape', 'Lawns and planting'], ['buildings', 'Buildings'], ['existingTrees', 'Existing trees'], ['fixedElements', 'Fixed elements'], ['candidatePlantable', 'Plantable areas'], ['labels', 'Names']];
// the slots of Import / input: [id, title, what it takes, accept, what this build does with it]
const SLOTS = [
  ['model', 'Drawings or model', 'Plan, survey or 3D model of the site', '.dwg,.dxf,.3dm,.vwx,.skp,.ifc,.pdf,.geojson,.json', 'Staged. DWG, DXF, Rhino (3DM), Vectorworks, SketchUp and IFC are not read into the site model by this build.'],
  ['terrain', 'Terrain', 'Contours, spot heights or a surface mesh', '.dxf,.xyz,.csv,.tif,.tiff,.obj,.las,.laz', 'Staged. The terrain of the workspace stays the surveyed surface of the demo site.'],
  ['reference', 'Reference', 'Photographs of the site, precedents, sketches', 'image/*', 'Kept for this session and shown as references. Nothing is recognised in a picture.'],
];

export function initIntro(ui) { return new Intro(ui); }
class Intro {
  constructor(ui) {
    this.ui = ui; const Q = ui.Q, P = ui.project;
    // a first visit starts here; an address that names anything, and a project already started, do not
    this.open = Q.get('intro') === '1' || (!P.started && [...Q.keys()].length === 0);      // the bare address of a new visitor; any address that names a state (tests, shared links) opens that state
    this.msg = null; this.dialog = false; this.grading = 'existing'; this.assembling = null; this._key = null;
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
    this.msg = { kind: 'ok', text: `Saved as the project context${n ? `, with ${n} file${n === 1 ? '' : 's'}` : ''}. The language model is not connected in this build, so nothing was interpreted and nothing was sent. Choose below how to start: your words travel with the project into every later stage.` }; this.render(true);
  }
  start(entry) {
    const P = this.P, ui = this.ui;
    if (entry === 'create') { this.msg = { kind: 'warn', text: 'Creating a site from scratch (drawing its ground, buildings and trees) is not in this build. Use the Main Mall demo, or attach your own drawings as staged references.' }; this.render(true); return; }
    if (entry === 'import') { this.siteInput(); return; }
    if ((P.d.intro.text || '').trim() && !P.d.intro.kept) P.d.intro.kept = P.d.intro.text.trim();
    if (!P.d.attachments.some((a) => a.id === DEMO_PHOTO.id)) P.d.attachments.push({ ...DEMO_PHOTO });      // the photograph of the demo becomes a project reference only now
    P.start('demo'); this.open = false; this.msg = null; ui.siteObj = null; if (ui.S.step !== 'site') ui.setStep('site'); this.assemble();
  }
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
      url ? h('img', { src: url, alt: a.name, loading: 'lazy', onerror: (e) => { const f = e.target.closest('figure'); e.target.remove(); f.classList.add('nofile'); f.prepend(h('span', { class: 'ph' }, 'image not available')); } }) : h('span', { class: 'ph' }, image ? 'picture kept for the session only: attach it again to see it' : (a.name.split('.').pop() || 'file').toUpperCase()),
      h('figcaption', {}, h('b', {}, a.name), h('small', {}, KINDS[a.kind] + (a.staged ? ' · staged' : '') + (a.grading ? ` · ${a.grading} grading` : '')), a.credit ? h('small', {}, h('a', { href: a.creditUrl, target: '_blank', rel: 'noopener' }, a.credit)) : null),
      h('button', { class: 'x', 'aria-label': 'Remove ' + a.name, 'data-detach': a.id, onclick: () => { this.P.detach(a.id); this.render(true); } }, '×'));
  }
  pick(label, kind, accept, slot = null, attr = 'data-attach') { const h = this.ui.h; return h('label', { class: 'btn file', [attr]: slot || kind }, label, h('input', { type: 'file', accept, multiple: true, onchange: (e) => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) this.attach(fs, kind, slot); } })); }
  render(force = false) {
    const ui = this.ui, h = ui.h, P = this.P, d = P.d;
    this.chip.hidden = !this.assembling; if (this.assembling) this.chip.textContent = `Assembling the site model · ${this.assembling}`;
    this.renderDialog();
    const key = JSON.stringify([this.open, d.entry, d.intro.kept, d.attachments, this.msg]); if (!force && key === this._key) return; this._key = key;
    this.el.hidden = !this.open; ui.app.dataset.intro = this.open ? '1' : '0'; if (!this.open) { this.el.replaceChildren(); return; }
    const started = P.started, top = h('header', { class: 'top' }, h('div', { class: 'brand' }, 'Planting Intelligence', h('small', {}, started ? (d.entry === 'demo' ? 'UBC Main Mall · demo project' : 'Project with imported inputs') : 'New project')), flowNav(ui, 'intro'), h('span', { class: 'offline', title: 'No request is made to any model from this page.' }, 'Assistant offline'));
    const ta = h('textarea', { id: 'introText', rows: 3, 'aria-label': 'Describe the project', placeholder: 'For example: a long campus lawn between two buildings; I want a low, drought-tolerant meadow that stays open in the middle and flowers from May to October.', oninput: (e) => { d.intro.text = e.target.value; P.save(); } }, d.intro.text || '');
    const atts = d.attachments.filter((a) => a.kind !== 'demo-photo' || d.entry === 'demo');
    const ask = h('section', { class: 'ask' }, h('p', { class: 'eyebrow' }, 'Intro'), h('h1', {}, 'What is the place, and what should it become?'),
      h('div', { class: 'composer' }, ta, h('div', { class: 'row' }, this.pick('Site photo', 'site-photo', 'image/*'), this.pick('Reference image', 'reference', 'image/*'), this.pick('Drawing file', 'drawing', '.dwg,.dxf,.3dm,.vwx,.skp,.ifc,.pdf,.geojson,.json'), h('span', { class: 'sp' }), h('button', { class: 'btn pri', 'data-interpret': '', title: 'Offline: saves your words and files as the project context. No model is called.', onclick: () => this.interpret() }, 'Interpret'))),
      atts.length ? h('div', { class: 'atts', 'data-attachments': '' }, atts.map((a) => this.thumb(a))) : null,
      this.msg ? h('p', { class: 'msg ' + this.msg.kind, 'data-intro-msg': this.msg.kind, role: 'status' }, this.msg.text) : h('p', { class: 'msg quiet' }, d.intro.kept ? 'Your words are saved as the project context.' : 'Optional. You can start without writing anything; pictures and files stay on this computer.'));
    const card = (id, title, text, foot, o = {}) => h('article', { class: 'card' + (o.off ? ' off' : ''), 'data-start-card': id }, o.media || null, h('div', { class: 'cb' }, h('h2', {}, title), h('p', {}, text), o.credit || null, h('div', { class: 'cf' }, h('button', { class: 'btn' + (o.pri ? ' pri' : ''), 'data-start': id, onclick: () => this.start(id) }, foot), o.tag ? h('span', { class: 'st ' + (o.tagCls || '') }, o.tag) : null)));
    const demoMedia = h('figure', { class: 'media' }, h('img', { src: DEMO_PHOTO.url, alt: 'Main Mall, University of British Columbia: a long lawn between two rows of trees', loading: 'lazy', 'data-demo-photo': '', onerror: (e) => { const f = e.target.parentNode; e.target.remove(); f.classList.add('nofile'); f.append(h('span', { class: 'ph' }, 'UBC Main Mall · photograph not available')); } }));
    const start = h('section', { class: 'start' }, h('p', { class: 'eyebrow' }, started ? 'Project' : 'Start with a site'),
      h('div', { class: 'cards' },
        card('demo', 'Main Mall Demo', 'UBC Main Mall, Sections 3–5: surveyed terrain, buildings, paths, 143 existing trees and the plantable lawns, ready to design on.', started && d.entry === 'demo' ? 'Open the demo again' : 'Start with the demo', { pri: !started, media: demoMedia, credit: h('small', { class: 'credit' }, h('a', { href: DEMO_PHOTO.creditUrl, target: '_blank', rel: 'noopener' }, DEMO_PHOTO.credit)), tag: 'verified site model', tagCls: 'source' }),
        card('import', 'Import a site', 'Attach drawings, a model, terrain and references. Files are kept with the project; CAD, Rhino and Vectorworks files are staged, not converted.', 'Import / input', { tag: 'staged import', tagCls: 'estimated' }),
        card('create', 'Create a site', 'Draw ground, buildings and trees from nothing.', 'Not in this build', { off: true, tag: 'not available', tagCls: 'unknown' })),
      started ? h('div', { class: 'acts' }, h('button', { class: 'btn pri', 'data-intro-continue': '', onclick: () => { this.open = false; ui.applyAll(); } }, 'Continue to Site Setup'), h('button', { class: 'link', 'data-intro-clear': '', onclick: () => { for (const a of d.attachments.filter((x) => x.kind !== 'demo-photo')) P.detach(a.id); d.intro.text = ''; d.intro.kept = null; this.msg = null; P.touch('intro'); this.render(true); } }, 'Clear words and attachments')) : null);
    this.el.replaceChildren(top, h('main', {}, ask, start));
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
      h('footer', {}, h('small', {}, 'Files stay on this computer. Only their names are saved with the project.'), h('span', { class: 'sp' }), P.started ? h('button', { class: 'btn pri', 'data-input-done': '', onclick: () => this.closeInput() }, 'Done') : h('button', { class: 'btn pri', 'data-input-start': '', title: 'Opens the workspace on the Main Mall demo model, with your files as staged references', onclick: () => this.startImport() }, 'Continue with the demo model')));
    el.replaceChildren(h('div', { class: 'scrim', onclick: () => this.closeInput() }), box);
  }
}
