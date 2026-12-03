// R3.1 · 01 SITE SETUP, the object Inspector. One object of the Layers tree at a time (or the whole site), read three ways:
//   Geometry     what the site model holds: counts, areas, heights, the frame it is drawn in. Read only.
//   Properties   what the designer states about it. Editable; what is not stated is shown as unknown, never guessed.
//   Source       where the geometry comes from: the records of the site model (data/main-mall), with licence and date.
// A statement that would change an analysis (a tree to be removed, a building to be changed, proposed grading) does not
// change any computed value here: the analyses it outdates are NAMED as outdated, in 01 and again where they are read in 02.
// Nothing is recomputed that this build cannot recompute, and nothing is shown as if it had been.

const AREA = (g) => { if (!g) return 0; const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; let a = 0; for (const p of polys) p.forEach((r, i) => { let s = 0; for (let k = 0; k < r.length - 1; k++) s += r[k][0] * r[k + 1][1] - r[k + 1][0] * r[k][1]; a += (i ? -1 : 1) * Math.abs(s) / 2; }); return a; };
const YNU = [['yes', 'Yes'], ['no', 'No'], ['', 'Unknown']];
// the designer statements of each object: [key, label, kind, options | placeholder]
const PROPS = {
  site: [['name', 'Project name', 'text', 'e.g. Main Mall planting study'], ['client', 'Client or course', 'text', ''], ['note', 'Notes', 'note', 'What matters on this site']],
  contours: [['grading', 'Grading basis', 'seg', [['existing', 'Existing'], ['proposed', 'Proposed']]], ['note', 'Notes', 'note', 'Known cut, fill or drainage problems']],
  buildings: [['status', 'Buildings', 'seg', [['existing', 'Stay as they are'], ['change', 'Will change'], ['', 'Unknown']]], ['note', 'Notes', 'note', 'Entrances, overhangs, planned work']],
  hardscape: [['material', 'Surface', 'text', 'e.g. concrete pavers'], ['access', 'Accessible route required', 'seg', YNU], ['note', 'Notes', 'note', '']],
  softscape: [['irrigation', 'Irrigated', 'seg', YNU], ['maintenance', 'Maintenance', 'text', 'e.g. mown weekly'], ['note', 'Notes', 'note', '']],
  existingTrees: [['policy', 'Trees without a statement', 'seg', [['retain', 'Retain'], ['', 'Unknown']]], ['note', 'Notes', 'note', 'Protection, arborist advice']],
  fixedElements: [['note', 'Notes', 'note', 'What must stay reachable or visible']],
  candidatePlantable: [['soilDepth', 'Soil depth', 'text', 'unknown: no survey'], ['services', 'Services below', 'seg', YNU], ['note', 'Notes', 'note', '']],
  labels: [],
};
const NAMES = { site: 'Whole site', contours: 'Terrain', buildings: 'Buildings', hardscape: 'Paths', softscape: 'Lawns and planting', existingTrees: 'Existing trees', fixedElements: 'Fixed elements', candidatePlantable: 'Plantable areas', labels: 'Names' };
const SOURCES = { contours: ['cov-lidar-2022', 'hrdem-2016'], buildings: ['ubc-buildings', 'cov-lidar-2022'], hardscape: ['ubc-landscape'], softscape: ['ubc-landscape'], existingTrees: ['ubc-trees', 'cov-lidar-2022'], fixedElements: ['ubc-waterfeatures', 'ubc-bollards'], candidatePlantable: ['ubc-landscape', 'ubc-sitemap-annotated'], labels: ['ubc-buildings'] };
const TREE_STATUS = [['retain', 'Retain'], ['remove', 'Remove'], ['', 'Unknown']];

export function initSiteSetup(ui) { return new SiteSetup(ui); }
class SiteSetup {
  constructor(ui) { this.ui = ui; this.tab = 'geometry'; this.min = false; this.el = ui.h('aside', { id: 'siteinsp', 'aria-label': 'Site object inspector', hidden: true }); ui.app.append(this.el); }
  get P() { return this.ui.project; }
  feats(k) { const L = this.ui.model.doc.layers[k]; return Array.isArray(L) ? L : (L && L.features) || []; }
  props(k) { const S = this.P.d.site; return S.props[k] || (S.props[k] = {}); }
  set(k, key, v) { const p = this.props(k); if (v === '' || v == null) delete p[key]; else p[key] = v; if (k === 'contours' && key === 'grading') this.P.d.site.terrain = v || 'existing'; this._stale(); this.P.touch('site'); }
  treeStatus(id) { return this.P.d.site.treeStatus[id] || ''; }
  setTreeStatus(id, v) { const T = this.P.d.site.treeStatus; if (!v) delete T[id]; else T[id] = v; this._stale(); this.P.touch('site'); this.ui.applyAll(); }
  // which analyses a statement outdates: [{ field, why }]. The values themselves are left exactly as they were computed.
  stale() {
    const S = this.P.d.site, out = [], rm = Object.values(S.treeStatus).filter((v) => v === 'remove').length;
    if (rm) for (const f of ['sunExposure', 'underCrown']) out.push({ field: f, why: `${rm} existing tree${rm === 1 ? ' is' : 's are'} marked for removal` });
    if ((S.props.contours || {}).grading === 'proposed') for (const f of ['slope', 'sunExposure']) out.push({ field: f, why: 'proposed grading is stated, but no proposed terrain has been imported' });
    if ((S.props.buildings || {}).status === 'change') out.push({ field: 'sunExposure', why: 'buildings are stated to change' });
    return out;
  }
  _stale() { this.P.d.site.stale = [...new Set(this.stale().map((s) => s.field))]; }
  // a sentence for the place where an analysis is read (02 Conditions), or null when nothing outdates it
  staleNote(field) { const s = this.stale().filter((x) => !field || x.field === field); if (!s.length) return null; return `Computed for the site as recorded. Since then: ${[...new Set(s.map((x) => x.why))].join('; ')}. Not recomputed in this build; read the values as the existing condition.`; }
  // the status of one tree, for the tree read that opens when a tree is clicked
  treeControls(tree) {
    const h = this.ui.h, cur = this.treeStatus(tree.id);
    return h('div', { class: 'treestat', 'data-tree-status': tree.id }, h('span', { class: 'cap2' }, 'Design status'), h('div', { class: 'seg', role: 'group', 'aria-label': 'Design status of this tree' }, TREE_STATUS.map(([v, label]) => h('button', { 'aria-pressed': String(cur === v), 'data-tree-set': v || 'unknown', onclick: () => this.setTreeStatus(tree.id, v) }, label))),
      cur === 'remove' ? h('small', {}, 'Stated by the designer. Sun exposure and canopy coverage were computed with this tree standing; they are marked as outdated, not recomputed.') : h('small', {}, 'A statement of intent. It changes no computed value.'));
  }

  geometry(k) {
    const ui = this.ui, m = ui.model, D = m.doc, f = ui.fmt, rows = [], F = this.feats(k), sum = (a) => a.reduce((s, x) => s + x, 0), rng = (vals, d = 1, u = ' m') => { const v = vals.filter((x) => typeof x === 'number'); return v.length ? `${f(Math.min(...v), d)}–${f(Math.max(...v), d)}${u}` : null; };
    if (k === 'site') {
      const ext = m.getDesignExtent('all'), t = D.terrain.statsInContext;
      rows.push(['Site', D.site.name, D.site.extentDescription], ['Plantable area', `${f(ext.areaM2, 0)} m²`, `${this.feats('candidatePlantable').length} areas in ${D.sections.length} sections`], ['Ground', `${f(t.minM, 1)}–${f(t.maxM, 1)} m`, `mean ${f(t.meanM, 1)} m · ${D.terrain.verticalDatum}`],
        ['Objects', `${this.feats('buildings').length} buildings · ${this.feats('existingTrees').length} trees`, `${this.feats('hardscape').length} paved surfaces · ${this.feats('softscape').length} soft surfaces · ${this.feats('fixedElements').length} fixed elements`],
        ['Drawing frame', D.georef.frameId, `Local metres (x east, y north). Projected reference ${D.georef.projectedCrs}; coordinates here are local XY, not longitude and latitude.`]);
    } else if (k === 'contours') { const t = D.terrain.statsInContext, g = D.terrain.grid || {};
      rows.push(['Elevation', `${f(t.minM, 2)}–${f(t.maxM, 2)} m`, `mean ${f(t.meanM, 2)} m · ${D.terrain.verticalDatum}`], ['Surface model', D.terrain.survey.label, g.cellM ? `${g.cellM} m cells` : null], ['Contours', D.terrain.contours && D.terrain.contours.intervalM ? `every ${D.terrain.contours.intervalM} m` : 'drawn from the surface model', null], ['Proposed grading', 'none imported', 'Existing ground only. A proposed surface can be attached under Import / input; it is kept as a reference and not analysed.']);
    } else if (k === 'buildings') rows.push(['Buildings', String(F.length), F.map((b) => b.shortName || b.name).slice(0, 6).join(', ')], ['Model height', rng(F.map((b) => b.heightM && b.heightM.value)) || '—', 'grade to roof, per building in its own read'], ['Footprints', `${f(sum(F.map((b) => b.footprintAreaM2 || AREA(b.geometry))), 0)} m²`, 'opaque in the sun analysis whether shown or not']);
    else if (k === 'hardscape' || k === 'softscape') { const types = {}; for (const x of F) { const t = x.type || x.kind || x.surfaceType || (k === 'hardscape' ? 'paving' : 'soft surface'); types[t] = (types[t] || 0) + 1; }
      rows.push([k === 'hardscape' ? 'Paved surfaces' : 'Soft surfaces', String(F.length), Object.entries(types).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([t, n]) => `${n} ${t}`).join(' · ')], ['Area', `${f(sum(F.map((x) => x.areaM2 || AREA(x.geometry))), 0)} m²`, 'inside the modelled context']);
    } else if (k === 'existingTrees') { const taxa = new Set(F.map((t) => t.taxon).filter(Boolean)), T = this.P.d.site.treeStatus, n = (v) => Object.values(T).filter((x) => x === v).length;
      rows.push(['Trees on record', String(F.length), `${taxa.size} taxa · ${F.filter((t) => !t.taxon).length} without a recorded taxon`], ['Height', rng(F.map((t) => t.heightM && t.heightM.value)) || '—', 'field record or LiDAR, per tree in its own read'], ['Crown radius', rng(F.map((t) => t.crownRadiusM && t.crownRadiusM.value)) || '—', null], ['Root zones', 'unknown', 'no root survey; no protection radius is assumed'],
        ['Design status', `${n('retain')} retain · ${n('remove')} remove`, `${F.length - n('retain') - n('remove')} without a statement. Click a tree on the model to state its status.`]);
    } else if (k === 'fixedElements') { const kinds = {}; for (const x of F) kinds[x.kind || 'element'] = (kinds[x.kind || 'element'] || 0) + 1; rows.push(['Fixed elements', String(F.length), Object.entries(kinds).map(([t, n]) => `${n} ${t.replace(/([A-Z])/g, ' $1').toLowerCase()}`).join(' · ')], ['Position', 'as published', 'point records; some carry a stated position uncertainty']);
    } else if (k === 'candidatePlantable') { const ext = m.getDesignExtent('all'); rows.push(['Plantable areas', String(F.length), `${f(ext.areaM2, 0)} m² in total`], ['Rule', 'lawn minus obstacles', D.site.plantableFramework && D.site.plantableFramework.statement], ['Largest · smallest', `${f(Math.max(...F.map((x) => x.areaM2 || AREA(x.geometry))), 0)} · ${f(Math.min(...F.map((x) => x.areaM2 || AREA(x.geometry))), 0)} m²`, null], ['Use', 'the analysis domain of 02', 'Conditions are read on these areas whether or not a bed is drawn; beds are drawn inside them.']);
    } else rows.push(['Names', String(this.feats('buildings').length + D.sections.length), 'building and section names, display only']);
    return rows;
  }

  render() {
    const ui = this.ui, S = ui.S, h = ui.h, el = this.el, on = S.step === 'site' && !ui.intro.open && S.view !== 'section' && !S.inspect && !S.sel.length && ui.app.dataset.ui !== '0' && !ui.legacyNav;
    el.hidden = !on; if (!on) { el.replaceChildren(); return; }
    const k = ui.siteObj || 'site', P = this.P, demo = P.d.entry === 'demo' || !P.d.entry, stale = this.stale(), keep = el.querySelector('.body') ? el.querySelector('.body').scrollTop : 0, was = el.dataset.key;
    el.classList.toggle('min', this.min);
    const head = h('header', {}, h('div', { class: 'ttl' }, h('h2', { 'data-site-object': k }, NAMES[k]), k === 'site' ? h('span', { class: 'st ' + (demo ? 'source' : 'user_defined') }, demo ? 'Main Mall demo' : P.d.entry === 'import' ? 'imported inputs' : 'new site') : h('button', { class: 'link', 'data-site-whole': '', onclick: () => { ui.siteObj = null; ui.applyAll(); } }, 'whole site')),
      h('div', { class: 'sub' }, k === 'site' ? 'Select a layer on the left to read one kind of object.' : 'One kind of object of the site model.'),
      h('button', { class: 'x', 'aria-label': this.min ? 'Open inspector' : 'Minimise inspector', 'aria-expanded': String(!this.min), 'data-site-toggle': '', onclick: () => { this.min = !this.min; ui.refresh(); requestAnimationFrame(() => ui.relayout()); } }, this.min ? '+' : '–'));
    const body = h('div', { class: 'body' });
    if (!this.min) {
      body.append(h('div', { class: 'seg tabs3', role: 'tablist', 'aria-label': 'What to read' }, [['geometry', 'Geometry'], ['properties', 'Properties'], ['source', 'Source']].map(([id, label]) => h('button', { role: 'tab', 'aria-selected': String(this.tab === id), 'aria-pressed': String(this.tab === id), 'data-site-tab': id, onclick: () => { this.tab = id; ui.refresh(); } }, label))));
      if (stale.length) body.append(h('p', { class: 'note warn', 'data-site-stale': '' }, `Outdated by your statements: ${[...new Set(stale.map((s) => ({ sunExposure: 'sun exposure', underCrown: 'canopy coverage', slope: 'slope' }[s.field] || s.field)))].join(', ')}. ${[...new Set(stale.map((s) => s.why))].join('; ')}. The values are kept as computed for the recorded site and are marked where they are read.`));
      if (this.tab === 'geometry') {
        const t = h('table', { class: 'kv', 'data-site-geometry': k }); for (const [label, value, note] of this.geometry(k)) t.append(h('tr', {}, h('td', {}, label), h('td', {}, h('div', { class: 'v' }, h('span', { class: value === '—' || value === 'unknown' ? 'null' : '' }, value)), note ? h('small', {}, note) : null)));
        body.append(t, h('p', { class: 'note' }, 'Read from the site model. Geometry is not edited here: a different site is brought in under Import / input.'));
        if (k === 'existingTrees') { const T = Object.entries(P.d.site.treeStatus); if (T.length) body.append(h('h3', {}, 'Stated trees', h('small', {}, String(T.length))), h('ul', { class: 'statlist', 'data-tree-list': '' }, T.map(([id, v]) => { const o = ui.model.byId.get(id); return h('li', {}, h('button', { class: 'link', onclick: () => { S.inspect = { id }; ui.applyAll(); } }, (o && (o.commonName || o.taxon)) || id), h('span', { class: 'st ' + (v === 'remove' ? 'user_defined' : 'source') }, v), h('button', { class: 'x', 'aria-label': 'Clear the statement', onclick: () => this.setTreeStatus(id, '') }, '×')); }))); }
      } else if (this.tab === 'properties') {
        const defs = PROPS[k] || [], p = this.props(k), form = h('div', { class: 'propform', 'data-site-props': k });
        if (!defs.length) form.append(h('p', { class: 'note' }, 'Nothing to state for this layer.'));
        for (const [key, label, kind, opt] of defs) {
          const cur = p[key] ?? (k === 'contours' && key === 'grading' ? 'existing' : '');
          if (kind === 'seg') form.append(h('div', { class: 'prow' }, h('span', { class: 'pl' }, label), h('div', { class: 'seg', role: 'group', 'aria-label': label }, opt.map(([v, l]) => h('button', { 'aria-pressed': String(cur === v), 'data-prop': key, 'data-value': v || 'unknown', onclick: () => this.set(k, key, v) }, l)))));
          else if (kind === 'note') form.append(h('label', { class: 'prow col' }, h('span', { class: 'pl' }, label), h('textarea', { rows: 2, 'data-prop': key, placeholder: opt || '', onchange: (e) => this.set(k, key, e.target.value.trim()) }, cur)));
          else form.append(h('label', { class: 'prow col' }, h('span', { class: 'pl' }, label, cur ? null : h('span', { class: 'st unknown' }, 'unknown')), h('input', { type: 'text', value: cur, 'data-prop': key, placeholder: opt || '', onchange: (e) => this.set(k, key, e.target.value.trim()) })));
        }
        if (k === 'contours' && (p.grading === 'proposed')) form.append(h('p', { class: 'note warn' }, 'No proposed surface is in the project. Slope and sun exposure stay those of the existing ground and are marked as outdated.'));
        body.append(form, h('p', { class: 'note' }, 'Statements of the designer, saved with the project in this browser. They are carried into the later stages as context; none of them changes a measured or computed value.'));
      } else {
        const ids = k === 'site' ? ui.model.doc.sources.map((s) => s.id) : SOURCES[k] || [], list = h('ul', { class: 'srclist', 'data-site-sources': k });
        for (const id of ids) { const s = ui.model.doc.sources.find((x) => x.id === id); if (!s) continue; list.append(h('li', {}, h('b', {}, s.title || s.name || s.id), h('small', {}, [s.licence || s.license, s.date || s.retrieved || s.accessed].filter(Boolean).join(' · ')))); }
        body.append(list);
        if (k === 'contours') body.append(h('p', { class: 'note' }, ui.model.doc.terrain.evidence.method));
        const att = P.attachmentsOf('drawing', 'site-photo'); if (att.length) body.append(h('h3', {}, 'Attached by the designer', h('small', {}, String(att.length))), h('ul', { class: 'srclist' }, att.map((a) => h('li', {}, h('b', {}, a.name), h('small', {}, a.kind === 'drawing' ? 'drawing or model file · staged: kept as a reference, not read by this build' : 'site photo · kept for this session')))));
        body.append(h('p', { class: 'note' }, h('a', { href: 'docs/main-mall/SOURCE_MANIFEST.md', target: '_blank', rel: 'noopener' }, 'Source manifest'), ' lists every record with its checksum and licence.'));
      }
      body.append(h('div', { class: 'acts wrap' }, h('button', { class: 'btn', 'data-site-input': '', onclick: () => ui.intro.siteInput() }, 'Import / input'), h('button', { class: 'btn pri', 'data-site-next': '', onclick: () => ui.setStage('spatial') }, 'Continue to Spatial Design')));
    }
    el.replaceChildren(head, body); el.dataset.key = k + '|' + this.tab; body.scrollTop = was === el.dataset.key ? keep : 0;
  }
}
