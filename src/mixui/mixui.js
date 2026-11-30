// Phase 03.2 · "Intention & Mix" inside the same workspace: the third project stage, on the same site, camera and selection.
//
// This file draws nothing of its own invention. Every mix, check, relation, month and area it shows is read from the R1 engine
// (src/mix: MixSession over the Spatial Design output of this very workspace and the knowledge store). Every change goes
// through a turn of that session: previewed, applied whole or not at all, undone as one step.
//
//   view 'site'    the site canvas with the beds, the scope and the question (E0 no beds · E1 first entry)
//   view 'board'   mixes side by side: proposals and "My palette" (E2 · E6), never ranked
//   view 'focus'   one mix: composition, relationships, season, conditions, sources; a member can be selected (E3 · E4)
//   pending        a previewed change waiting for Apply / Discard (E5); a stale mix keeps its composition (E7)
//
// NO MODEL IS CALLED. The bar says "AI not enabled" and never answers. Two honest routes exist: composing and editing by hand,
// and — only when the page is opened with ?demo=fixtures — an OFFLINE DEMO that feeds listed test inputs (hand-written
// interpretations and mix proposals) through the same engine path. A demo result is labelled as test input everywhere.
import { createMixEngine, fixtureAdapter, plantFacts, regionalEvidence, MONTHS, MixError, PLACEMENT_STATE_LABEL, SITE_LIGHT_LABEL } from '../mix/index.js';
import { sectionSvg, shareBar, relationSvg } from './glyphs.js';
import { runMixTurn } from './live.js';
import { icon } from '../design/panels.js';

export const MIX_TABS = [['composition', 'Composition'], ['relationships', 'Relationships'], ['season', 'Season'], ['conditions', 'Conditions'], ['sources', 'Sources']];
const STATE_WORD = { invalid: 'Not readable', concept: 'Concept', provisional: 'Provisional parameters', validated_input: 'Confirmed input' };
const SUIT_WORD = { known_mismatch: 'Known mismatch', partial_mismatch: 'Fits part of the scope', provisional_concept: 'Conditions unknown', no_known_mismatch: 'No known mismatch' };
const METHOD_WORD = { manual: 'Made by hand', deterministic_prototype: 'Offline prototype · test tool, not AI', test_fixture: 'Offline demo · test input, not AI', live_model: 'Proposed by a model, checked by the engine' };
const FIELD_FORMS = { exposure: 'light', water_drainage: 'water', mature_spread: 'range', mature_height: 'range', hardiness_zone: 'zone', regional_selection: 'text', seasonal_interest: 'months' };
const m2 = (v) => (Math.round(v * 10) / 10).toFixed(1);
// the level of a regional record in plain words (the engine's words are identifiers)
const LEVELS = { selection: 'a regional selection programme', inventory: 'the public inventory of the region', description: 'described for the region', user_record: 'your own record', origin_only: 'origin only', sightings: 'sightings only', mention_only: 'a mention only', none: 'none' };
const lvl = (k) => LEVELS[k] || String(k || 'none').replace(/_/g, ' ');
const pct = (v) => Math.round(v * 100) + ' %';
const put = (el, ...kids) => { for (const k of kids.flat(3)) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k)); return el; };
const svg = (str, cls = '') => { const d = document.createElement('div'); d.className = 'svgw ' + cls; d.innerHTML = str; return d; };

export function initMixUI(ui) { return new MixUI(ui); }

class MixUI {
  constructor(ui) {
    this.ui = ui; this.engine = null; this.ready = false; this.error = null;
    this.view = 'site'; this.tab = 'composition'; this.pending = null; this.note = null; this.edge = null;
    this.demo = ui.Q.get('demo') === 'fixtures'; this.FIX = null; this.PFIX = null; this.demoRun = null;
    this.manual = null; this.find = { q: '', rows: null }; this.know = null; this.min = { panel: false, insp: false };
    this.board = ui.h('section', { id: 'mixboard', 'aria-label': 'Mixes', hidden: true }); ui.app.append(this.board);
    this._load();
  }
  get s() { return this.engine ? this.engine.session : null; }
  get store() { return this.engine.store; }
  async _load() {
    try {
      let storage = null; try { storage = this.ui.Q.get('store') === '0' ? null : window.localStorage; } catch { storage = null; }
      // ?layers=public: the tracked public seed alone, without the local knowledge layers (what a public checkout has)
      this.engine = await createMixEngine({ workspace: this.ui.ws, base: './', storage, provider: this.ui.provider, layers: this.ui.Q.get('layers') === 'public' ? false : undefined });
      if (this.demo) { this.FIX = await (await fetch('./tests/fixtures/mix-intent-fixtures.json')).json(); this.PFIX = await (await fetch('./tests/fixtures/mix-proposal-fixtures.json')).json(); }
      try { this.s.load(); } catch (e) { this.note = { kind: 'warn', text: 'The mixes saved in this browser could not be read and were left alone: ' + e.message }; }
      this.ready = true; if (this.ui.S.step === 'mix') this.enter(null); this.ui.refresh();
    } catch (e) { this.error = e.message || String(e); this.ui.refresh(); }
  }
  save() { if (!this.s) return; if (!this.s.save() && this.s.storage) this.note = { kind: 'warn', text: 'Could not save to this browser (storage full or blocked). Export the palette to keep your work.' }; }
  // ---- entering and leaving the stage: the site, the camera and the selection stay; only the scope of the conversation is carried over
  enter(from) {
    if (!this.ready) return; const s = this.s, ui = this.ui; this.stale = s.refresh(); this.pending = null;
    const beds = s.out.beds; if (!beds.length) { this.view = 'site'; return; }
    const sel = ui.selBed && beds.some((b) => b.bedId === ui.selBed) ? { kind: 'bed', bedId: ui.selBed } : null;
    try { if (sel && from) s.setScope(sel); else s.setScope(s.scope); } catch { s.setScope({ kind: 'allBeds' }); }
    this.carried = sel && from ? `Carried over from ${from === 'beds' ? 'Beds' : 'Conditions'}: the bed that was selected there.` : null;
    if (s.openMixId && !s.mix(s.openMixId)) { s.openMixId = null; s.memberId = null; }
    if (this.view === 'focus' && !s.openMixId) this.view = 'site';
  }
  leave() { this.pending = null; this.board.hidden = true; }
  act(fn, ok = null) { try { const r = fn(); this.note = ok ? { kind: 'info', text: ok } : null; this.save(); this.ui.refresh(); return r; } catch (e) { if (!(e instanceof MixError)) throw e; this.note = { kind: 'warn', text: e.message, code: e.code }; this.ui.refresh(); return null; } }
  setScope(scope) { this.act(() => { this.s.setScope(scope); this.carried = null; }); }
  // a click on the site canvas while in this stage: a bed becomes the scope (focus only: nothing is assigned)
  pick(hit) { if (!this.ready || !hit || hit.kind !== 'ground' || this.view !== 'site') return true; const b = this.ui.ws.bedAt(hit.x, hit.y); if (b) this.setScope({ kind: 'bed', bedId: b.bedId }); return true; }
  open(mixId) { this.act(() => { this.s.open(mixId); this.view = 'focus'; this.pending = null; this.edge = null; this.know = null; }); }
  select(memberId) { this.act(() => { this.s.select(memberId); this.know = null; }); }
  back() { if (this.view === 'focus' && this.s.memberId) this.s.select(null); else if (this.view === 'focus') { this.s.openMixId = null; this.view = this.s.proposals.length || this.s.palette.length ? 'board' : 'site'; } else this.view = 'site'; this.pending = null; this.ui.refresh(); }
  // ---- turns: preview first; Apply and Discard are the user's
  // A proposal stays as it was proposed: it is changed only after it has been added to the palette (the session's undo covers the palette).
  propose(turnOf) { try { const turn = turnOf(); if (turn.mixId && !this.s.palette.includes(turn.mixId)) throw new MixError('KEEP_FIRST', 'Add this mix to your palette first. A proposal is kept as it was proposed; your copy in the palette is the one you change.'); const pre = this.s.preview(turn); this.pending = { turn, pre }; this.note = pre.ok ? null : { kind: 'warn', text: pre.errors.map((e) => e.message).join(' · '), code: pre.errors[0].code }; if (!pre.ok) this.pending = null; } catch (e) { if (!(e instanceof MixError)) throw e; this.pending = null; this.note = { kind: 'warn', text: e.message, code: e.code }; } this.ui.refresh(); }
  apply() { const p = this.pending; if (!p) return; this.pending = null; const r = this.act(() => this.s.apply(p.turn), 'Applied: ' + (p.turn.label || 'change') + '. Undo takes it back.'); if (r && r.affects && r.affects.length && !p.turn.edit) this.note = { kind: 'info', text: 'Knowledge saved. Members it concerns were not rewritten: use “Read again from the knowledge” on the member.' }; this.know = null; this.ui.refresh(); }
  discard() { this.pending = null; this.note = { kind: 'info', text: 'Discarded. Nothing was changed.' }; this.ui.refresh(); }
  undo() { this.act(() => { const u = this.s.undo(); if (!u) throw new MixError('NO_CHANGE', 'Nothing to undo in this stage.'); if (this.s.openMixId && !this.s.mix(this.s.openMixId)) { this.s.openMixId = null; this.view = 'board'; } return u; }, 'Undone.'); }
  redo() { this.act(() => { const u = this.s.redo(); if (!u) throw new MixError('NO_CHANGE', 'Nothing to redo.'); return u; }, 'Redone.'); }
  // ---- the bar: a local draft, never sent while no model is connected
  typed(text) { const d = this.ui.ai.drafts.mix; d.text = text; if (this.s) this.s.setDraft(text); this.ui.ai.note = null; this.renderBar(this.ui.ai, this.ui.ai.el); }
  demoFixture(text) { return this.demo && this.FIX ? this.FIX.fixtures.find((f) => f.text.trim().toLowerCase() === String(text).trim().toLowerCase()) || null : null; }
  async send() {
    const A = this.ui.ai, text = A.drafts.mix.text.trim(); if (!text || !this.ready) return null;
    if (this.ui.provider.describe().live) return this.sendLive(text);
    const f = this.demoFixture(text);
    if (!f) { A.note = this.demo ? 'Not run: the offline demo only knows its listed test inputs. Your words stay here as a draft.' : 'Not sent: AI is not enabled. Your draft stays here; you can compose a mix by hand.'; A.noteKind = 'warn'; this.renderBar(A, A.el); return null; }
    return this.runDemo(f.id);
  }
  // PREPARED PATH (src/mixui/live.js): reached only when the provider is live. In this phase that is the labelled test fixture of
  // the local harness; no model has been connected. Proposals appear on the board, one preview becomes the pending card, and
  // nothing is kept, applied or accepted here.
  async sendLive(text) {
    const A = this.ui.ai, s = this.s, fx = this.ui.provider.describe().backend === 'fixture', tag = fx ? '[test fixture, not AI] ' : ''; if (this.busy) return null;
    this.busy = true; A.note = null; this.renderBar(A, A.el); this.liveId = this.liveId || 'mix' + Math.random().toString(36).slice(2, 10); this.liveTurns = (this.liveTurns || 0) + 1;
    if (!fx) { s.requests.network++; s.requests.model++; }
    try {
      const r = await runMixTurn({ provider: this.ui.provider, session: s, text, sessionId: this.liveId, turnId: 't' + this.liveTurns }); this.lastLive = r;
      A.drafts.mix.text = ''; s.setDraft(''); if (r.proposalsTaken) { this.view = 'board'; this.pending = null; }
      const said = [r.message, r.proposalsTaken ? 'Mixes were handed in and checked by the engine. They are proposals: nothing is in your palette.' : null, r.previews.length > 1 ? `${r.previews.length} changes were prepared; the first is shown.` : null,
        r.rejected.length ? `${r.rejected.length} tool call(s) were refused (${[...new Set(r.rejected.map((x) => x.code))].join(', ')}).` : null].filter(Boolean).join(' ');
      if (r.previews.length) this.propose(() => r.previews[0].turn);
      A.note = tag + (said || 'No change was proposed.'); A.noteKind = 'info';
    } catch (e) { const shown = !!(e.partial && e.partial.proposalsTaken); this.lastLive = { error: e.code || 'ERROR', message: e.message, proposalsTaken: shown, rounds: e.partial ? e.partial.rounds : 0 }; if (shown) { this.view = 'board'; this.pending = null; }
      A.note = tag + e.message + (shown ? ' The mixes handed in before that are shown as proposals. Nothing in your palette was changed.' : ' Nothing in your palette was changed.'); A.noteKind = 'warn'; }
    finally { this.busy = false; this.save(); this.ui.refresh(); }
    return this.lastLive;
  }
  // OFFLINE DEMO: a listed test input goes through the same engine path a model's answer would take. Labelled everywhere.
  async runDemo(intentId, proposalId = null) {
    if (!this.demo || !this.ready) return null; const s = this.s, f = this.FIX.fixtures.find((x) => x.id === intentId); if (!f) return null;
    try { await s.ask(f.text, { adapter: fixtureAdapter(this.FIX.fixtures, 'mix-intent-fixtures') });
      const P = proposalId ? this.PFIX.fixtures.find((x) => x.id === proposalId) : null;
      if (P) s.submitProposals(JSON.parse(JSON.stringify(P.submission)), { source: 'mix-proposal-fixtures#' + P.id }); else s.propose();
      this.demoRun = { intentId, proposalId: P ? P.id : null }; this.view = 'board'; this.ui.ai.drafts.mix.text = ''; s.setDraft(''); this.note = null;
    } catch (e) { if (!(e instanceof MixError)) throw e; this.note = { kind: 'warn', text: (e.detail && e.detail.errors ? e.detail.errors.slice(0, 2).map((x) => x.message).join(' · ') : e.message) }; }
    this.ui.refresh(); return this.demoRun;
  }
  // ---- composing by hand: plants found in the knowledge, a role and a share each
  async candidates() { const s = this.s; if (!s.intent) await s.ask(''); const R = s.retrieveNow({ maxCandidates: 40 }); return [...R.matched, ...R.pool].map((c) => ({ plantId: c.plantId, name: c.name, form: c.growthForm, regional: c.regional.level, site: c.site ? c.site.note : null, mismatch: c.site ? c.site.mismatchShare : null })); }
  search(q) { const st = this.store, out = [], seen = new Set(), add = (id, how) => { const p = st.plant(id); if (!p || seen.has(p.id)) return; seen.add(p.id); const ev = regionalEvidence(plantFacts(st, p.id, this.engine.region)); out.push({ plantId: p.id, name: p.name, form: p.growthForm, regional: ev.level, supports: ev.supports, how }); };
    const r = st.resolve(q); for (const id of r.matches || []) add(id, r.status === 'ambiguous' ? 'one of several with this name' : 'name'); for (const id of r.related || []) add(id, 'a selection of it'); for (const h of st.search(q, { limit: 12 }).hits.filter((x) => x.where.includes('name'))) add(h.plantId, 'name contains the words');
    return { q, status: r.status, note: r.note || null, rows: out.slice(0, 10) }; }
  createManual() { const M = this.manual; if (!M) return; const made = this.act(() => this.s.create({ name: M.name || 'My mix', members: M.members.map((x) => ({ plant: { id: x.plantId }, role: x.role || 'Member', weight: Number(x.share) > 0 ? Number(x.share) : 1 })) }), 'Mix made by hand and added to your palette.'); if (made) { this.manual = null; this.open(made.id); } }
  exportPalette() { const doc = this.s.exportPalette(), chk = this.s.check(doc), blob = new Blob([JSON.stringify(doc, null, 1)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `mix-palette-${this.engine.region.siteId}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); this.lastExport = { bytes: blob.size, mixes: doc.palette.length, schemaVersion: doc.schemaVersion, ok: chk.ok, warnings: chk.warnings.length }; this.note = { kind: chk.ok ? 'info' : 'warn', text: chk.ok ? `Palette exported (${doc.palette.length} mix(es), contract ${doc.schemaVersion}). It holds your own additions to the knowledge: keep it local.` : 'Exported, but the file check reports: ' + chk.errors.slice(0, 2).join(' · ') }; this.ui.refresh(); return doc; }
  importPalette(text) { this.act(() => { const r = this.s.importPalette(JSON.parse(text), { mode: 'merge' }); this.view = 'board'; return r; }, 'Palette file read. Its mixes were added to yours.'); }

  // ================================================================ LEFT · scope, intention, my mixes
  renderPanel(el) {
    const ui = this.ui, h = ui.h, s = this.s; el.hidden = false; el.dataset.step = 'mix'; el.dataset.mode = this.view; el.classList.toggle('min', !!this.min.panel);
    const can = this.ready && s.undoStack.length, head = h('header', {}, h('h2', {}, 'Mix'), h('span', { class: 'scope', 'data-doing': '' }, this.view === 'focus' ? 'One mix' : this.view === 'board' ? 'Mixes' : 'Site'),
      h('button', { class: 'ib', 'data-mix-undo': '', disabled: !can, title: can ? `Undo: ${s.undoStack[s.undoStack.length - 1].label}` : 'Nothing to undo', 'aria-label': 'Undo', onclick: () => this.undo() }, icon('undo')),
      h('button', { class: 'ib', 'data-mix-redo': '', disabled: !(this.ready && s.redoStack.length), title: 'Redo', 'aria-label': 'Redo', onclick: () => this.redo() }, icon('redo')),
      h('button', { class: 'x', 'aria-label': this.min.panel ? 'Open panel' : 'Minimise panel', 'aria-expanded': String(!this.min.panel), onclick: () => { this.min.panel = !this.min.panel; ui.refresh(); } }, this.min.panel ? '+' : '–'));
    const body = h('div', { class: 'body' }); el.replaceChildren(head, body); if (this.min.panel) return;
    if (this.error) { put(body, h('p', { class: 'note warn', 'data-mix-error': '' }, 'The knowledge could not be loaded: ' + this.error)); return; }
    if (!this.ready) { put(body, h('p', { class: 'note', 'data-mix-loading': '' }, 'Reading the knowledge…')); return; }
    const ctx = s.context();
    if (!ctx.ok && ctx.empty) { put(body, h('p', { class: 'lead', 'data-mix-empty': '' }, 'No planting bed has been drawn yet.'), h('p', { class: 'note' }, 'A mix needs a bed to refer to. A selected lawn is not a bed, and nothing is made up for an empty site.'), h('div', { class: 'acts' }, h('button', { class: 'btn pri', 'data-return-spatial': '', onclick: () => ui.setStep('beds') }, 'Return to Spatial Design'))); return; }
    // scope: what the conversation is about. Focus only: it assigns nothing and limits no drawing.
    const opts = s.scopeOptions(), cur = JSON.stringify(s.scope);
    put(body, h('h3', {}, 'Design scope', h('small', {}, `${m2(ctx.areaM2)} m²`)),
      h('select', { 'data-mix-scope': '', 'aria-label': 'Design scope', onchange: (e) => this.setScope(JSON.parse(e.target.value)) }, opts.map((o) => { const v = JSON.stringify(o.scope), op = h('option', { value: v }, `${o.label} · ${m2(o.areaM2)} m²`); if (v === cur) op.selected = true; return op; })),
      this.carried ? h('p', { class: 'note', 'data-mix-carried': '' }, this.carried) : null, h('p', { class: 'note' }, 'The scope is what you are talking about. It assigns nothing.'));
    // intention
    const open = s.openMixId ? s.mix(s.openMixId) : null, refs = open && open.intentRefs ? open.intentRefs : [], earlier = !s.intent && s.intents.length ? (s.intents.find((x) => refs.includes(x.id)) || s.intents[s.intents.length - 1]) : null;
    const it = s.intent || earlier, reqs = it ? it.requests.filter((r) => r.from !== 'remembered_preference') : [], remembered = s.personal();
    put(body, h('h3', {}, 'Intention'), reqs.length ? h('div', { class: 'chips', 'data-mix-intent': '' }, reqs.map((r) => h('span', { class: 'chip k-' + r.kind, title: r.kind === 'open' ? 'Kept in your words; not interpreted, so not met by anything' : r.kind }, r.text))) : h('p', { class: 'note', 'data-mix-intent': 'empty' }, 'Not yet described.'),
      it && it.label ? h('p', { class: 'note fixn' }, it.label) : null, earlier ? h('p', { class: 'note', 'data-mix-intent-earlier': '' }, open && refs.includes(earlier.id) ? 'The request this mix came from, kept with it.' : 'Your last request of an earlier visit, kept in this browser.') : null, h('p', { class: 'note', 'data-mix-prefs': '' }, remembered.length ? `${remembered.length} remembered preference(s) join every request.` : 'No preference profile. Nothing is remembered unless you ask.'));
    // my mixes
    const mine = s.palette.map((id) => s.mix(id)).filter(Boolean);
    put(body, h('h3', {}, 'My palette', h('small', {}, String(mine.length))), mine.length ? h('ul', { class: 'mixlist', 'data-mix-palette': '' }, mine.map((m) => { const v = m.validation, stale = v.readiness === 'stale';
      return h('li', { 'data-mix-id': m.id, class: s.openMixId === m.id && this.view === 'focus' ? 'on' : '' }, h('button', { class: 'link name', onclick: () => this.open(m.id) }, m.name), h('span', { class: 'st ' + (stale ? 'stale' : v.placementState) }, stale ? 'Out of date' : STATE_WORD[v.placementState])); })) : h('p', { class: 'note', 'data-mix-palette': 'empty' }, 'Empty. A mix you keep appears here.'),
      h('div', { class: 'acts wrap' }, h('button', { class: 'btn', 'data-mix-board': '', disabled: !(s.proposals.length || mine.length), onclick: () => { this.view = 'board'; this.s.openMixId = null; ui.refresh(); } }, 'All mixes'), h('button', { class: 'btn', 'data-mix-new': '', onclick: () => { this.manual = this.manual || { name: '', members: [], pool: null }; this.view = 'board'; ui.refresh(); } }, 'Compose by hand')),
      h('div', { class: 'acts wrap' }, h('button', { class: 'link', 'data-mix-export': '', disabled: !mine.length, onclick: () => this.exportPalette() }, 'Export palette'), h('label', { class: 'link file' }, 'Import…', h('input', { type: 'file', accept: '.json,application/json', 'data-mix-import': '', onchange: (e) => { const f = e.target.files[0]; if (f) f.text().then((t) => this.importPalette(t)); e.target.value = ''; } }))));
    if (this.stale && this.stale.some((x) => x.stale)) put(body, h('p', { class: 'note warn', 'data-mix-stale': '' }, `${this.stale.filter((x) => x.stale).length} mix(es) were checked against an earlier state of the design. Their composition is kept; open one to re-check it.`));
    // offline demo: only with ?demo=fixtures, and said to be what it is
    if (this.demo && this.FIX) put(body, h('h3', {}, 'Offline demo', h('small', {}, 'test input')), h('p', { class: 'note fixn', 'data-mix-demo': '' }, 'Listed test inputs with hand-written interpretations and proposals, run through the real engine. Not AI, not a recommendation.'),
      h('ul', { class: 'demolist' }, this.FIX.fixtures.slice(0, 6).map((f) => h('li', {}, h('button', { class: 'link', 'data-demo-draft': f.id, title: 'Puts this test input into the bar. Nothing runs until you press Run demo input.', onclick: () => { this.typed(f.text); ui.focusAi(); } }, f.text)))),
      this.demoRun || s.intent ? h('div', { class: 'acts wrap' }, h('small', {}, 'Proposals from:'), h('button', { class: 'link', 'data-demo-prototype': '', disabled: !s.intent || !s.intent.originalText, onclick: () => this.act(() => { s.propose(); this.view = 'board'; }) }, 'offline prototype'), this.PFIX.fixtures.map((p) => h('button', { class: 'link', 'data-demo-proposal': p.id, title: `${p.what} (written for scenario ${p.scenario})`, onclick: () => this.runDemo(p.intentFixture, p.id) }, p.id))) : null);
  }

  // ================================================================ BOTTOM · the same command bar, about the scope, the mix or the member
  renderBar(A, el) {
    const ui = this.ui, h = ui.h, pv = ui.provider.describe(), d = A.drafts.mix; el.dataset.step = 'mix'; el.dataset.live = String(pv.live); el.dataset.backend = pv.backend; el.dataset.state = pv.live ? (this.busy ? 'busy' : 'ready') : 'offline';
    A.status.replaceChildren(h('i', { class: 'dot ' + pv.state }), h('b', {}, 'Claude'), h('span', { 'data-ai-label': '' }, this.demo && !pv.live ? 'AI not enabled · offline demo' : this.busy ? 'Working…' : pv.label)); A.status.setAttribute('aria-expanded', String(!!A.info)); A.status.title = pv.detail || pv.label;
    A.infoEl.hidden = !A.info; if (A.info) A.infoEl.replaceChildren(h('p', { 'data-ai-detail': '' }, pv.detail || pv.label), h('p', { class: 'sm' }, pv.backend === 'fixture' ? 'Scripted test fixture of the local harness: no model is involved and nothing leaves this computer. What it hands in is checked by the engine like anything else.' : pv.live ? 'When you send, your words and a summary of the scope go to this project’s local server, which passes them to the model. What comes back is a proposal or a preview: nothing is kept or applied without you.' : this.demo ? 'Offline demo: listed test inputs only, run through the real engine. Nothing is sent anywhere and nothing here is AI output.' : 'Nothing you type, select or open is sent anywhere. Mixes can be composed and edited by hand.'));
    A.prop.hidden = true; A.pin.hidden = true; A.hist.hidden = true; A.histBtn.hidden = true;
    if (!this.ready) { A.chips.replaceChildren(h('span', { class: 'chip step', 'data-chip': 'step' }, 'Intention & Mix')); A.q.textContent = this.error ? 'The knowledge could not be loaded.' : 'Reading the knowledge…'; A.q.hidden = false; A.sugs.hidden = true; A.sendBtn.disabled = true; A.keepBtn.hidden = true; return; }
    const s = this.s, b = s.bar(), ds = s.draftState(), moved = !!(ds && d.text.trim() && !ds.onCurrentTarget);
    el.dataset.level = b.level; el.dataset.target = JSON.stringify([b.target.level, b.target.mixId, b.target.memberId]);
    const out = [h('span', { class: 'chip step', 'data-chip': 'step' }, 'Intention & Mix')];
    for (const c of b.chips) out.push(h('span', { class: 'chip ' + c.kind, 'data-chip': c.kind, title: c.label }, h('span', { class: 'ct' }, c.label + (c.kind === 'scope' && c.areaM2 ? ` · ${m2(c.areaM2)} m²` : '')), c.kind === 'member' ? h('button', { class: 'cx', 'aria-label': 'Back to the mix', onclick: () => this.select(null) }, icon('x')) : c.kind === 'mix' ? h('button', { class: 'cx', 'aria-label': 'Back to all mixes', onclick: () => { s.memberId = null; this.back(); } }, icon('x')) : null));
    A.chips.replaceChildren(...out);
    A.pin.hidden = !moved; if (moved) A.pin.replaceChildren(h('span', { 'data-ai-pinned': '' }, 'This draft was written about something else.'), h('button', { class: 'link', 'data-ai-retarget': '', onclick: () => { s.retargetDraft(); ui.refresh(); } }, 'Use it here'), h('button', { class: 'link', 'data-ai-clear': '', onclick: () => this.typed('') }, 'Clear draft'));
    const open = A.focused || !!d.text.trim() || b.level === 'site' || b.level === 'empty'; el.dataset.open = String(open); A.q.hidden = !open; A.sugs.hidden = !open || moved;
    A.q.textContent = b.level === 'site' ? 'What kind of planting would you like to create?' : b.question;
    // starts of a sentence fill the draft and send nothing; the routes by hand come first while no model is connected
    const starts = b.level === 'empty' ? [] : b.level === 'site' || b.level === 'proposals' ? ['A naturalistic planting with grasses that …', 'Plants I often use: …', 'It should still look good in winter and …'] : b.level === 'mix' ? ['More of … and less of …', 'Add a plant that …'] : ['Replace this plant with …', 'In my projects this plant …'];
    const hand = b.level === 'empty' ? [['Return to Spatial Design', () => ui.setStep('beds')]] : b.level === 'site' || b.level === 'proposals' ? [['Compose a mix by hand', () => { this.manual = this.manual || { name: '', members: [], pool: null }; this.view = 'board'; ui.refresh(); }]] : [];
    A.sugs.replaceChildren(...hand.map(([t, fn]) => h('button', { class: 'sug hand', 'data-manual': t, onclick: fn }, t)), ...(hand.length && starts.length ? [h('span', { class: 'sep', 'aria-hidden': 'true' })] : []), ...starts.map((t) => h('button', { class: 'sug', 'data-suggest': t, title: 'Puts this into the box for you to edit. Nothing is sent.', onclick: () => { this.typed(t); ui.focusAi(); } }, t)));
    if (A.input.value !== d.text) A.input.value = d.text; A.input.disabled = false; A.input.placeholder = b.level === 'empty' ? 'Draw a bed in Spatial Design first' : b.level === 'site' ? 'Describe a style, plants you like, or your experience…' : b.placeholder;
    const has = !!d.text.trim(), fx = has ? this.demoFixture(d.text) : null;
    A.sendBtn.textContent = pv.live ? (pv.backend === 'fixture' ? 'Run fixture' : 'Send') : this.demo ? 'Run demo input' : 'Send'; A.sendBtn.disabled = pv.live ? (!has || !!this.busy) : !(this.demo && fx); A.sendBtn.dataset.demo = String(!pv.live && !!(this.demo && fx));
    A.sendBtn.title = pv.live ? (pv.backend === 'fixture' ? 'Runs the scripted test fixture. Not AI.' : 'Sends your words and a summary of the scope to the local server.') : this.demo ? (fx ? 'Runs this listed test input through the engine. Not AI.' : 'The offline demo only knows its listed test inputs.') : 'AI is not enabled. Nothing is sent; the text stays here as a draft.';
    A.keepBtn.hidden = !has; A.msg.hidden = !A.note; A.msg.textContent = A.note || ''; A.msg.dataset.kind = A.noteKind || 'info';
  }

  // ================================================================ CENTRE · mixes side by side, or one mix
  renderBoard() {
    this.ui.app.dataset.mixview = this.ui.S.step === 'mix' ? this.view : '';
    const ui = this.ui, h = ui.h, el = this.board, show = ui.S.step === 'mix' && ui.S.view !== 'section' && this.ready && this.view !== 'site' && this.s.context().ok;
    el.hidden = !show; if (!show) { el.replaceChildren(); return; }
    el.dataset.view = this.view; const s = this.s, keep = el.scrollTop, was = el.dataset.key, key = this.view + '|' + (s.openMixId || '') + '|' + this.tab;
    const top = h('header', {}, h('button', { class: 'link back', 'data-mix-back': '', onclick: () => this.back() }, this.view === 'focus' && s.memberId ? '← The mix' : this.view === 'focus' ? '← All mixes' : '← Back to site'));
    const body = h('div', { class: 'mb' }); if (this.note) put(body, h('p', { class: 'note ' + (this.note.kind === 'warn' ? 'warn' : 'ok'), 'data-mix-note': this.note.code || '', role: 'status' }, this.note.text));
    if (this.view === 'board') this.boardView(top, body); else this.focusView(top, body);
    el.replaceChildren(top, body); el.dataset.key = key; el.scrollTop = was === key ? keep : 0;
  }
  card(m, kind) {
    const h = this.ui.h, s = this.s, k = s.card(m.id), v = m.validation, stale = v.readiness === 'stale', V = s.views(m.id).composition, f = k.coverage;
    const sec = svg(sectionSvg(V.members.map((x) => ({ id: x.id, name: x.name, growthForm: x.growthForm, heightM: x.heightM, radiusM: x.radiusM })), { w: 252, h: 86 }));
    const bar = svg(shareBar(V.members.map((x) => ({ id: x.id, name: x.name, share: x.countShare, form: x.growthForm })), { w: 252 }));
    return h('article', { class: 'mixcard', 'data-mix-card': m.id, 'data-kind': kind, 'data-method': m.method },
      h('h3', {}, m.name), h('p', { class: 'meth' }, METHOD_WORD[m.method] || m.method), sec, bar,
      h('p', { class: 'cap' }, 'Schematic sample of the members · relative count share · not a layout'),
      h('ul', { class: 'roles' }, V.roles.map((r) => h('li', {}, h('b', {}, r.role + (r.required ? '' : ' (optional)')), ' ', r.members.map((id) => V.members.find((x) => x.id === id).name.replace(/ var\..*$/, '')).join(', ')))),
      V.completeness.requiredOpen.length ? h('p', { class: 'note warn' }, 'Required role without a member: ' + V.completeness.requiredOpen.map((r) => r.name).join(', ')) : null,
      // the place a mix is meant for (under trees, six hours of sun ...): how much of the scope is such a place, said on the card
      v.premise ? h('p', { class: 'note' + (v.premise.met === 'nowhere' ? ' warn' : ''), 'data-card-premise': v.premise.met }, v.premise.met === 'nowhere' ? `Meant for places ${v.premise.conditions.map((c) => c.label || c.field).join(' and ')}: there is no such place in this scope.` : `Meant for places ${v.premise.conditions.map((c) => c.label || c.field).join(' and ')}: ${m2(v.premise.areaM2.supported)} m² of this scope.`) : null,
      h('p', { class: 'states' }, h('span', { class: 'st ' + (stale ? 'stale' : v.placementState), 'data-placement': v.placementState, title: PLACEMENT_STATE_LABEL[v.placementState] + ': about placement parameters only' }, stale ? 'Out of date' : STATE_WORD[v.placementState]), h('span', { class: 'st fit ' + v.suitability.state, 'data-suitability': v.suitability.state, title: v.suitability.label + '. A statement about the comparable conditions, not a rating.' }, SUIT_WORD[v.suitability.state] + (v.suitability.personalDraft ? ' · personal draft' : ''))),
      f ? h('details', { class: 'fit' }, h('summary', {}, 'Scope and conditions'), h('table', { class: 'kv' }, h('tbody', {}, h('tr', {}, h('td', {}, 'Every member fits'), h('td', {}, `${m2(f.everyMember.supported)} m²`)), h('tr', {}, h('td', {}, 'Known not to fit'), h('td', {}, `${m2(f.everyMember.notSupported)} m²`)), h('tr', {}, h('td', {}, 'Unknown'), h('td', {}, `${m2(f.everyMember.unknown)} m²`)))), h('p', { class: 'cap' }, f.kind === 'area' ? `of ${m2(f.areaM2)} m² in the scope · “every member” is one of three readings; see Conditions` : 'placed on a line or points that do not exist yet: these areas describe the beds only')) : null,
      h('div', { class: 'acts' }, h('button', { class: 'btn', 'data-mix-open': m.id, onclick: () => this.open(m.id) }, 'Explore'),
        kind === 'proposal' ? h('button', { class: 'btn pri', 'data-mix-keep': m.id, disabled: k.inPalette, onclick: () => this.act(() => s.keep(m.id), 'Added to your palette.') }, k.inPalette ? 'In my palette' : 'Add to palette')
          : [h('button', { class: 'link', 'data-mix-dup': m.id, onclick: () => this.act(() => s.duplicate(m.id), 'Copied as a new mix.') }, 'Duplicate'), h('button', { class: 'link del', 'data-mix-remove': m.id, title: 'Takes it out of your palette. Undo brings it back.', onclick: () => this.act(() => s.remove(m.id), 'Removed from your palette. Undo brings it back.') }, 'Remove')]));
  }
  boardView(top, body) {
    const h = this.ui.h, s = this.s, I = s.proposalInfo, mine = s.palette.map((id) => s.mix(id)).filter(Boolean), props = s.proposals.filter((m) => !s.palette.includes(m.id));
    put(top, h('h2', {}, 'Mixes'), h('span', { class: 'sub' }, `${s.context().label} · side by side, not ranked`));
    if (this.manual) put(body, this.manualForm());
    if (s.proposals.length) { put(body, h('h3', { 'data-mix-proposals': '' }, 'Proposals', h('small', {}, I ? I.label : '')), h('p', { class: 'note fixn' }, I && I.method === 'test_fixture' ? 'Offline demo: these mixes were written as test input and checked by the engine. Not AI output, not a recommendation.' : I && I.method === 'deterministic_prototype' ? 'From the offline prototype composer, a test tool that fills recorded role structures from the records held. Not AI, not designed, not a recommendation.' : (I && I.note) || ''));
      put(body, h('div', { class: 'cards' }, props.map((m) => this.card(m, 'proposal')), props.length ? null : h('p', { class: 'note' }, 'Every proposal is in your palette.')));
      if (I && I.notProposed && I.notProposed.length) put(body, h('details', { class: 'more' }, h('summary', {}, `Not proposed (${I.notProposed.length})`), h('ul', {}, I.notProposed.map((n) => h('li', {}, h('b', {}, n.name), ': ', n.reason)))));
      if (I && I.leftOut && I.leftOut.length) put(body, h('details', { class: 'more' }, h('summary', {}, `Left out: known not to fit anywhere in this scope (${I.leftOut.length})`), h('ul', {}, I.leftOut.map((n) => h('li', {}, h('b', {}, n.name), ': ', n.reason))))); }
    put(body, h('h3', { 'data-mix-mine': '' }, 'My palette', h('small', {}, `${mine.length} · a selection of mixes, not an assignment to beds`)), mine.length ? h('div', { class: 'cards' }, mine.map((m) => this.card(m, 'mine'))) : h('p', { class: 'note' }, 'Nothing kept yet.'));
    if (!s.proposals.length && !mine.length && !this.manual) put(body, h('p', { class: 'note' }, 'No mix yet. Compose one by hand from the panel on the left.'));
  }
  manualForm() {
    const h = this.ui.h, M = this.manual, F = this.find;
    const addBtn = (r) => h('button', { class: 'link', 'data-manual-add': r.plantId, disabled: M.members.some((x) => x.plantId === r.plantId), onclick: () => { M.members.push({ plantId: r.plantId, name: r.name, role: '', share: 1 }); this.ui.refresh(); } }, 'Add');
    return h('section', { class: 'manual', 'data-mix-manual': '' }, h('h3', {}, 'Compose by hand', h('small', {}, 'manual · no model')),
      h('div', { class: 'row' }, h('input', { type: 'text', 'data-manual-name': '', placeholder: 'Name of the mix', value: M.name, oninput: (e) => { M.name = e.target.value; } })),
      h('div', { class: 'row' }, h('input', { type: 'text', 'data-manual-find': '', placeholder: 'Find a plant by name…', value: F.q, oninput: (e) => { F.q = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); F.rows = this.search(F.q); this.ui.refresh(); } } }), h('button', { class: 'btn', 'data-manual-search': '', onclick: () => { F.rows = this.search(F.q); this.ui.refresh(); } }, 'Find'),
        h('button', { class: 'btn', 'data-manual-pool': '', title: 'Plants with regional records, with how each stands on this scope', onclick: async () => { M.pool = await this.candidates(); this.ui.refresh(); } }, 'Plants with regional records')),
      F.rows ? h('ul', { class: 'found', 'data-manual-results': '' }, F.rows.rows.length ? F.rows.rows.map((r) => h('li', {}, h('span', {}, r.name), h('small', {}, `${r.form || 'form unknown'} · regional record: ${r.supports ? lvl(r.regional) : 'none (applicability unknown)'} · ${r.how}`), addBtn(r))) : h('li', {}, h('small', {}, F.rows.status === 'unknown' ? 'Not in the knowledge. A mix can still take it: add any plant first, then “Replace” that member by name.' : F.rows.note || 'Nothing found.'))) : null,
      M.pool ? h('ul', { class: 'found pool', 'data-manual-pool-list': '' }, M.pool.map((r) => h('li', {}, h('span', {}, r.name), h('small', {}, `${r.form || '—'} · ${lvl(r.regional)} · ${r.site || ''}`), addBtn(r)))) : null,
      M.members.length ? h('table', { class: 'mm' }, h('thead', {}, h('tr', {}, h('th', {}, 'Plant'), h('th', {}, 'Role (yours to name)'), h('th', {}, 'Share of the count'), h('th', {}))), h('tbody', {}, M.members.map((x, i) => h('tr', {}, h('td', {}, x.name), h('td', {}, h('input', { type: 'text', 'data-manual-role': String(i), value: x.role, placeholder: 'e.g. Ground layer', oninput: (e) => { x.role = e.target.value; } })), h('td', {}, h('input', { type: 'number', min: '0', step: 'any', 'data-manual-share': String(i), value: x.share, oninput: (e) => { x.share = e.target.value; } })), h('td', {}, h('button', { class: 'link del', onclick: () => { M.members.splice(i, 1); this.ui.refresh(); } }, 'Take out')))))) : h('p', { class: 'note' }, 'Add at least one plant.'),
      h('div', { class: 'acts' }, h('button', { class: 'btn pri', 'data-manual-create': '', disabled: !M.members.length, onclick: () => this.createManual() }, 'Make this mix'), h('button', { class: 'btn', onclick: () => { this.manual = null; this.ui.refresh(); } }, 'Cancel')));
  }
  focusView(top, body) {
    const h = this.ui.h, s = this.s, m = s.mix(s.openMixId); if (!m) { this.view = 'board'; return this.boardView(top, body); }
    const V = s.views(m.id), v = m.validation, sel = s.memberId, inPal = s.palette.includes(m.id), stale = v.readiness === 'stale';
    put(top, h('h2', { 'data-mix-title': m.id }, m.name), h('span', { class: 'sub' }, `${METHOD_WORD[m.method] || m.method} · revision ${m.revision}`), !inPal ? h('button', { class: 'btn pri', 'data-mix-keep': m.id, onclick: () => this.act(() => s.keep(m.id), 'Added to your palette.') }, 'Add to palette') : h('span', { class: 'st in' }, 'In my palette'));
    if (stale) put(body, h('p', { class: 'note warn', 'data-mix-stale-one': '' }, 'Checked against an earlier state of the design: ' + (v.staleReasons || []).join('; ') + '. The composition is kept. ', (v.scopeMissing || []).length ? h('span', {}, 'Its scope no longer exists: choose where it should be checked. ', h('select', { 'data-mix-retarget': '', onchange: (e) => { if (e.target.value) this.propose(() => ({ label: 'check this mix on another scope', mixId: m.id, expectRevision: m.revision, edit: { type: 'set_scope', scope: JSON.parse(e.target.value) } })); } }, h('option', { value: '' }, 'Choose a scope…'), s.scopeOptions().map((o) => h('option', { value: JSON.stringify(o.scope) }, o.label)))) : h('button', { class: 'btn', 'data-mix-recheck': m.id, onclick: () => this.act(() => { s.revalidate(m.id); this.stale = s.recheck(); }, 'Checked again on the current design. The composition is unchanged.') }, 'Re-check now')));
    if (m.rationale) put(body, h('p', { class: 'why' }, m.rationale.text, h('small', {}, ' — the proposer\'s words (test input); not checked by the engine')));
    put(body, h('div', { class: 'tabs', role: 'tablist' }, MIX_TABS.map(([id, label]) => h('button', { role: 'tab', 'data-mix-tab': id, 'aria-selected': String(this.tab === id), onclick: () => { this.tab = id; this.edge = null; this.ui.refresh(); } }, label))));
    const pane = h('div', { class: 'pane', 'data-mix-pane': this.tab }); put(body, pane);
    const mem = (id) => V.composition.members.find((x) => x.id === id), nm = (id) => (mem(id) ? mem(id).name : id), pick = (e) => { const g = e.target.closest('[data-member]'); if (g) this.select(g.dataset.member === sel ? null : g.dataset.member); };
    if (this.tab === 'composition') {
      const C = V.composition, sec = svg(sectionSvg(C.members.map((x) => ({ id: x.id, name: x.name, growthForm: x.growthForm, heightM: x.heightM, radiusM: x.radiusM })), { w: 520, h: 150, selected: sel }), 'big'); sec.addEventListener('click', pick);
      const cover = C.members.every((x) => x.proportion && x.proportion.intent === 'cover');
      put(pane, sec, h('p', { class: 'cap' }, 'Schematic section sample: each member at its operational height and width; a dashed outline means the size is not known. Not a planting layout, not a number of plants.'),
        h('h4', {}, 'Relative count share', h('small', {}, ' · not coverage')), svg(shareBar(C.members.map((x) => ({ id: x.id, name: x.name, share: x.countShare, form: x.growthForm })), { w: 520, selected: sel })),
        cover ? [h('h4', {}, 'Share of the ground', h('small', {}, ' · the design choice in this mix; counts follow from it and the radius')), svg(shareBar(C.members.map((x) => ({ id: x.id, name: x.name, share: x.proportion.value, form: x.growthForm })), { w: 520, selected: sel }))] : null,
        h('table', { class: 'mm', 'data-mix-members': '' }, h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', {}, 'Plant'), h('th', {}, 'Role'), h('th', {}, cover ? 'Ground share' : 'Count share'), h('th', {}, 'Count'), h('th', {}, 'Radius'), h('th', {}, 'Height'))),
          h('tbody', {}, C.members.map((x) => h('tr', { 'data-member': x.id, class: x.id === sel ? 'on' : '', tabindex: '0', onclick: () => this.select(x.id === sel ? null : x.id), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.select(x.id === sel ? null : x.id); } } }, h('td', {}, x.id.toUpperCase()), h('td', {}, x.name, x.requested ? h('small', {}, ' · asked for') : null, x.status !== 'established' ? h('small', {}, ' · provisional name') : null), h('td', {}, x.role + (C.roles.find((r) => r.role === x.role && !r.required) ? ' (optional)' : '')),
            h('td', {}, x.proportion ? (x.proportion.intent === 'cover' ? pct(x.proportion.value) : String(x.proportion.value)) : String(x.weight)), h('td', {}, x.countShare === null ? h('span', { class: 'unk', title: 'A ground share without a radius gives no count yet' }, 'not derivable') : pct(x.countShare)), h('td', {}, x.radiusM === null ? h('span', { class: 'unk' }, x.sizeOptions && x.sizeOptions.radiusM ? 'sources apart' : 'unknown') : x.radiusM + ' m'), h('td', {}, x.heightM === null ? h('span', { class: 'unk' }, 'unknown') : x.heightM + ' m'))))),
        C.optionalOpen.length ? h('p', { class: 'note' }, 'Optional roles left open: ' + C.optionalOpen.map((r) => r.name).join(', ')) : null, h('p', { class: 'cap' }, 'Complete means: every role this mix requires has a member. ' + C.spatialNote));
    } else if (this.tab === 'relationships') {
      const R = V.relationships, g = svg(relationSvg(R.nodes, R.edges, { size: 260, selected: sel, picked: this.edge }), 'rel'); g.addEventListener('click', (e) => { const p = e.target.closest('[data-edge]'); if (p) { this.edge = Number(p.dataset.edge); this.ui.refresh(); } else pick(e); });
      const E = this.edge !== null ? R.edges[this.edge] : null, list = (basis, title, note) => { const xs = R.edges.map((e, i) => [e, i]).filter(([e]) => e.basis === basis); return h('div', { class: 'rels ' + basis, 'data-rel-basis': basis }, h('h4', {}, h('i', { class: 'ln ' + basis }), title, h('small', {}, ` ${xs.length}`)), h('p', { class: 'cap' }, note), xs.length ? h('ul', {}, xs.slice(0, 40).map(([e, i]) => h('li', { class: this.edge === i ? 'on' : '' }, h('button', { class: 'link', 'data-edge-open': String(i), onclick: () => { this.edge = i; this.ui.refresh(); } }, `${nm(e.memberRefs[0])} – ${nm(e.memberRefs[1])}: ${e.kind.replace(/_/g, ' ')}`)))) : h('p', { class: 'note' }, 'None.')); };
      put(pane, h('div', { class: 'relwrap' }, g, h('div', { class: 'reldetail', 'data-rel-detail': '' }, E ? [h('h4', {}, `${nm(E.memberRefs[0])} – ${nm(E.memberRefs[1])}`), h('p', {}, h('span', { class: 'st ' + E.basis }, E.basis.replace('_', ' ')), ' ', E.statement || E.kind), E.caution ? h('p', { class: 'cap' }, E.caution) : null, E.method ? h('p', { class: 'cap' }, 'How: ' + E.method) : null, E.refs && E.refs.length ? h('p', { class: 'cap refs' }, 'Records: ' + E.refs.slice(0, 6).join(' · ')) : null] : h('p', { class: 'note' }, 'Click a line or an entry to see what it rests on.'))),
        list('recorded', 'Recorded', 'A record says it: a source, a survey co-listing (a co-mention, not companionship), a shared recipe from another place.'), list('derived', 'Derived', 'Computed from comparable records of the two members. A shared tolerance is not compatibility.'), list('design_proposal', 'Design proposal', 'Intended in this mix: its role structure, or a relation its proposer set. A plan, not an observation.'), h('p', { class: 'cap' }, R.note));
    } else if (this.tab === 'season') {
      const Z = V.season;
      put(pane, h('table', { class: 'seas', 'data-mix-season': '' }, h('thead', {}, h('tr', {}, h('th', {}, ''), MONTHS.map((x) => h('th', {}, x[0])), h('th', {}, 'Season words'), h('th', {}, 'Flower'), h('th', {}, 'Foliage'), h('th', {}, 'Winter structure'))),
        h('tbody', {}, Z.rows.map((r) => h('tr', { 'data-member': r.id, class: r.id === sel ? 'on' : '', onclick: () => this.select(r.id === sel ? null : r.id) }, h('td', { title: r.name }, r.id.toUpperCase() + ' ' + r.name.split(' ').slice(0, 2).join(' ')),
          MONTHS.map((_, i) => h('td', { class: 'mo ' + (r.flowering ? (r.flowering[i] ? 'f' : '') : 'nk'), title: r.flowering ? (r.flowering[i] ? 'flowering recorded this month' : 'no record for this month') : 'no month is recorded' })),
          h('td', {}, r.floweringSeasons ? r.floweringSeasons.join(', ') : r.known ? '' : h('span', { class: 'unk' }, 'no record')), h('td', {}, r.floralDisplay === 'inflorescence' ? 'inflorescence' : r.floralDisplay === 'none' ? 'none (fern)' : r.floralDisplay === 'flower' ? (r.flowerColours ? r.flowerColours.join(', ') : 'flower') : h('span', { class: 'unk' }, 'unknown')), h('td', {}, r.evergreen === true ? 'evergreen' : r.evergreen === false ? 'deciduous' : h('span', { class: 'unk' }, 'unknown')), h('td', {}, r.winterStructure ? r.winterStructure.map((w) => w.kind.replace(/_/g, ' ')).join(', ') : h('span', { class: 'unk' }, 'no record')))))),
        h('p', { class: 'cap' }, 'Filled: a source gives this month. Hatched: no month is recorded for this member. Season words are shown as words and are never drawn as months. A month without a mark is “no record”, not “does not flower”.'), h('p', { class: 'cap' }, Z.note));
    } else if (this.tab === 'conditions') {
      const K = V.conditions; if (!K.ok) put(pane, h('p', { class: 'note warn' }, K.message)); else {
        const S3 = v.suitability, area = (a) => h('span', { class: 'a3', title: 'fits / known not to fit / unknown, in m²' }, h('i', { class: 'ok', style: `flex:${a.supported}` }), h('i', { class: 'no', style: `flex:${a.notSupported}` }), h('i', { class: 'un', style: `flex:${a.unknown}` }));
        put(pane, K.hypothetical.map((x) => h('p', { class: 'note warn', 'data-hypothetical': x.what }, `Assumed, not measured (${x.what}): ${x.note}`)),
          h('p', { class: 'lead', 'data-suit': S3.state }, h('b', {}, S3.label), S3.note ? ' ' + S3.note : '', S3.provisional ? ' ' + S3.provisional.note : ''), S3.unknownBecause.length ? h('p', { class: 'cap' }, 'Unknown because: ' + S3.unknownBecause.join(' · ')) : null,
          K.premise ? h('p', { class: 'note', 'data-premise': K.premise.met }, `This mix is meant for places ${K.premise.conditions.map((c) => c.label || c.field).join(' and ')}: ${m2(K.premise.areaM2.supported)} m² of the scope are, ${m2(K.premise.areaM2.notSupported)} m² are not.`) : null,
          h('table', { class: 'cond', 'data-mix-conditions': '' }, h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', {}, 'Compared and fits'), h('th', {}, 'Known not to fit'), h('th', {}, 'Unknown'), h('th', {}, 'Not compared'), h('th', {}, `of ${m2(K.areaM2)} m²`))),
            h('tbody', {}, K.members.map((x) => { const L = x.ledger, R = K.regional && K.regional[x.id]; return h('tr', { 'data-member': x.id, class: x.id === sel ? 'on' : '', onclick: () => this.select(x.id === sel ? null : x.id) }, h('td', {}, x.id.toUpperCase() + ' ' + x.name.split(' ').slice(0, 2).join(' ')),
              h('td', {}, L.compared.map((c) => `${c.label} ${m2(c.areaM2)}`).join(' · ') || '—'), h('td', { class: L.notSupported.length ? 'bad' : '' }, L.notSupported.map((c) => `${c.label} ${m2(c.areaM2)}`).join(' · ') || '—'), h('td', {}, L.unknown.map((c) => `${c.label} ${m2(c.areaM2)} (${Object.keys(c.because).join('; ')})`).join(' · ') || '—'), h('td', {}, h('small', {}, L.notCompared.map((c) => c.what).join(', '))), h('td', {}, area(x.combined), R && R.regional !== 'supported' ? h('small', { class: 'unk' }, ' regional applicability unknown') : null)); }))),
          h('h4', {}, 'The mix as a whole', h('small', {}, ' · three different questions, none of them a score')), h('table', { class: 'kv' }, h('tbody', {}, Object.values(K.mix).map((x) => h('tr', {}, h('td', {}, x.label), h('td', {}, area(x.area)), h('td', {}, `${m2(x.area.supported)} / ${m2(x.area.notSupported)} / ${m2(x.area.unknown)} m²`))))),
          h('p', { class: 'cap' }, K.spatialInput === 'area' ? K.note : K.spatialNote), h('p', { class: 'cap' }, `Light is the modelled direct sun of ${K.sun.day} (${K.sun.date}): ${Object.values(SITE_LIGHT_LABEL).join(' · ')}.`));
      }
    } else {
      const Sx = V.sources, show = sel ? Sx.claims.filter((c) => (c.memberIds || []).includes(sel)) : Sx.claims;
      put(pane, h('p', { class: 'cap' }, sel ? `Records this mix leans on for ${nm(sel)}.` : 'Records this mix leans on. Select a member to see only its records.'),
        h('table', { class: 'src', 'data-mix-sources': '' }, h('thead', {}, h('tr', {}, h('th', {}, 'Plant'), h('th', {}, 'What'), h('th', {}, 'Statement'), h('th', {}, 'Source · place'), h('th', {}, 'Status'))), h('tbody', {}, show.slice(0, 60).map((c) => c.missing ? h('tr', {}, h('td', { colspan: '5' }, c.claimId + ' (missing)')) : h('tr', { class: c.pending ? 'pend' : '' }, h('td', {}, (this.store.plant(c.plantId) || { name: c.plantId }).name.split(' ').slice(0, 2).join(' ')), h('td', {}, c.field.replace(/_/g, ' ')), h('td', {}, c.statement), h('td', {}, c.url ? h('a', { href: c.url, target: '_blank', rel: 'noopener' }, c.sourceId) : c.sourceId, ' · ', (c.place || 'no place').replace('place:', '')), h('td', {}, String(c.evidenceStatus).replace(/_/g, ' ')))))),
        show.length > 60 ? h('p', { class: 'cap' }, `${show.length - 60} more records not shown.`) : null,
        Sx.observations.length ? [h('h4', {}, 'My observations'), h('ul', {}, Sx.observations.map((o) => h('li', {}, o.statement, h('small', {}, ` — yours (${o.scope}); not a fact about the species`))))] : null,
        Sx.practice.length ? [h('h4', {}, 'Other people\'s experience', h('small', {}, ' · survey respondents; not yours, not a fact about the species')), h('ul', {}, Sx.practice.filter((p) => !sel || p.plantId === (mem(sel) || {}).plantId).slice(0, 12).map((p) => h('li', {}, h('b', {}, (this.store.plant(p.plantId) || { name: p.plantId }).name.split(' ').slice(0, 2).join(' ')), ': ', p.statement)))] : null,
        Sx.pending.length ? [h('h4', {}, 'Statements waiting for you'), h('ul', {}, Sx.pending.map((p) => h('li', {}, p.statement, h('small', {}, ' — ' + p.note))))] : null,
        h('p', { class: 'cap' }, `${Sx.unverified} of ${Sx.claims.length} records are not verified. Knowledge layers in use: ${Sx.layers.used.map((l) => l.id).join(', ') || 'the public base only'}.`));
    }
  }

  // ================================================================ RIGHT · site context, or the mix and its selected member
  renderInspector(el) {
    const ui = this.ui, h = ui.h; if (ui.S.view === 'section') { el.hidden = true; el.replaceChildren(); return; }
    el.hidden = false; el.dataset.step = 'mix'; el.classList.toggle('min', !!this.min.insp);
    const s = this.s, m = this.ready && this.view === 'focus' ? s.mix(s.openMixId) : null, title = m ? (s.memberId ? 'Member' : 'Mix') : 'Site context';
    const head = h('header', {}, h('h2', {}, title), h('button', { class: 'x', 'aria-label': this.min.insp ? 'Open inspector' : 'Minimise inspector', 'aria-expanded': String(!this.min.insp), onclick: () => { this.min.insp = !this.min.insp; ui.refresh(); } }, this.min.insp ? '+' : '–'));
    const body = h('div', { class: 'body' }); el.replaceChildren(head, body); if (this.min.insp || !this.ready) return;
    if (this.pending) put(body, this.pendingCard());
    if (m && !s.palette.includes(m.id)) { put(body, h('p', { class: 'states' }, h('span', { class: 'st ' + m.validation.placementState, 'data-placement': m.validation.placementState }, STATE_WORD[m.validation.placementState]), h('span', { class: 'st fit ' + m.validation.suitability.state, 'data-suitability': m.validation.suitability.state }, SUIT_WORD[m.validation.suitability.state])), h('p', { class: 'lead', 'data-mix-keep-first': '' }, 'A proposal. Look at it as long as you like; to change it, add it to your palette.'), h('div', { class: 'acts' }, h('button', { class: 'btn pri', 'data-mix-keep': m.id, onclick: () => this.act(() => s.keep(m.id), 'Added to your palette.') }, 'Add to palette')), s.memberId ? h('p', { class: 'note' }, (m.members.find((k) => k.id === s.memberId) || {}).plantName + ': see Sources for its records.') : null); return; }
    if (m) return s.memberId ? this.memberInspector(body, m) : this.mixInspector(body, m);
    const c = s.context(), R = this.engine.region; if (!c.ok) { put(body, h('p', { class: 'note' }, c.message)); return; }
    const sun = c.fields.sunHours, kv = (k, val, cls = '') => h('tr', {}, h('td', {}, k), h('td', { class: cls }, val)), H = R.hardiness;
    put(body, h('p', { class: 'lead', 'data-site-region': '' }, R.label), h('p', { class: 'note' }, 'From the site. You are never asked where it is.'),
      h('table', { class: 'kv', 'data-site-context': '' }, h('tbody', {}, kv('Scope', `${c.label} · ${m2(c.areaM2)} m²`), kv('Direct sun', sun.bins.filter((b) => b.areaM2 > 0).map((b) => `${b.from}–${b.to} h: ${m2(b.areaM2)} m²`).join(' · ')), kv('Under a tree crown', `${m2(c.fields.underCrown.values.under)} m²`),
        kv('Soil moisture', c.fields.soilMoisture.knownAreaM2 > 0 ? Object.entries(c.fields.soilMoisture.values).map(([k, a]) => `${k} ${m2(a)} m²`).join(' · ') : 'unknown', c.fields.soilMoisture.knownAreaM2 > 0 ? '' : 'null'), kv('Soil pH', c.fields.soilPH.knownAreaM2 > 0 ? `${c.fields.soilPH.min}–${c.fields.soilPH.max}` : 'unknown', c.fields.soilPH.knownAreaM2 > 0 ? '' : 'null'), kv('Drainage', c.fields.drainage.knownAreaM2 > 0 ? Object.keys(c.fields.drainage.values).join(', ') : 'unknown', c.fields.drainage.knownAreaM2 > 0 ? '' : 'null'), kv('Scenario', c.scenario.id + (c.scenario.assumption ? ' (assumed values)' : '')))),
      c.hypothetical.map((x) => h('p', { class: 'note warn', 'data-hypothetical': x.what }, x.note)), h('p', { class: 'note' }, c.sun.meaning),
      H ? h('details', { class: 'more', 'data-site-hardiness': '' }, h('summary', {}, `Hardiness on record: USDA approach ${H.usda.compared.zone} · Canadian ${H.canadian.compared.zone}`), h('p', { class: 'cap' }, `Two different systems, never converted. USDA approach ${H.usda.compared.zone} (${H.usda.compared.period}): ${H.usda.records[0].how}. Canadian ${H.canadian.compared.zone} (${H.canadian.compared.period}): ${H.canadian.records[0].how}. Read from Natural Resources Canada's maps on ${H.accessed}; provisional, not a measurement of the site.`)) : null);
  }
  pendingCard() {
    const h = this.ui.h, p = this.pending, pre = p.pre, mx = pre.mix;
    return h('section', { class: 'pending', 'data-mix-pending': '', role: 'alertdialog', 'aria-label': 'Change to confirm' }, h('h3', {}, 'Change to confirm'), h('p', { class: 'lead' }, p.turn.label || 'change'),
      p.turn.resolution ? h('p', { class: 'note' }, `Name: ${p.turn.resolution.status}. ${p.turn.resolution.note || ''}`) : null,
      pre.knowledge ? h('div', { 'data-pending-knowledge': '' }, h('h4', {}, 'Knowledge'), h('ul', {}, pre.knowledge.events.map((e) => h('li', {}, e))), h('p', { class: 'cap' }, 'Added to your own layer of knowledge. The shared base is not changed.')) : null,
      mx ? h('div', { 'data-pending-mix': '' }, h('h4', {}, `Mix · revision ${mx.fromRevision} → ${mx.toRevision}`), h('ul', {}, mx.changed.map((c) => h('li', {}, `${c.memberId ? c.memberId.toUpperCase() + ' ' : ''}${c.what}${c.to !== undefined ? ': ' + JSON.stringify(c.from) + ' → ' + JSON.stringify(c.to) : ''}${c.why ? ' (' + c.why + ')' : ''}`))),
        mx.preserved && mx.preserved[0] ? h('p', { class: 'cap' }, 'Kept: ' + mx.preserved[0].kept.join(', ')) : null, mx.unknown && mx.unknown.length ? h('p', { class: 'cap' }, 'Stays unknown: ' + mx.unknown.map((u) => `${u.field} (${u.note})`).join(' · ')) : null,
        h('p', { class: 'cap' }, `Placement state: ${STATE_WORD[mx.after.validation.placementState]} · ${SUIT_WORD[mx.after.validation.suitability.state]} · other members untouched: ${mx.untouchedMembers.length}`)) : null,
      p.turn.needs ? h('p', { class: 'cap' }, 'Still needed afterwards: ' + p.turn.needs.join('; ')) : null,
      h('div', { class: 'acts' }, h('button', { class: 'btn pri', 'data-pending-apply': '', onclick: () => this.apply() }, 'Apply'), h('button', { class: 'btn', 'data-pending-discard': '', onclick: () => this.discard() }, 'Discard')));
  }
  mixInspector(body, m) {
    const h = this.ui.h, s = this.s, v = m.validation, mid = m.id, rev = m.revision, T = (label, edit) => ({ label, mixId: mid, expectRevision: rev, edit });
    put(body, h('p', { class: 'states' }, h('span', { class: 'st ' + v.placementState, 'data-placement': v.placementState }, STATE_WORD[v.placementState]), h('span', { class: 'st fit ' + v.suitability.state, 'data-suitability': v.suitability.state }, SUIT_WORD[v.suitability.state])),
      h('p', { class: 'note' }, 'The first is about placement parameters, the second about the comparable site conditions. Neither stands for the other.'),
      v.parameterBlockers.length ? h('details', { class: 'more', open: true, 'data-mix-blockers': '' }, h('summary', {}, `Before placement (${v.parameterBlockers.length})`), h('ul', {}, v.parameterBlockers.map((b) => h('li', {}, b)))) : null,
      v.assumed.length ? h('p', { class: 'note', 'data-mix-provisional': '' }, `${v.assumed.length} value(s) are provisional: proposed, not confirmed by you.`) : null,
      h('div', { class: 'acts wrap' }, h('button', { class: 'btn', 'data-mix-provisional-spacing': '', title: 'Rule P-S1: plants of one member touch at their radius. Proposed for members that have a radius; marked provisional.', onclick: () => this.propose(() => s.planProvisionalParameters(mid)) }, 'Propose spacing'), h('button', { class: 'btn', 'data-mix-confirm': '', disabled: !v.assumed.length, title: 'Everything provisional in this mix becomes your choice, in one step.', onclick: () => this.propose(() => s.planConfirm(mid)) }, 'Confirm all'),
        h('button', { class: 'btn', 'data-mix-refresh': '', title: 'Read every member again from the knowledge as it is now', onclick: () => this.propose(() => s.planRefresh(mid)) }, 'Read again from the knowledge')),
      h('h3', {}, 'Name'), h('div', { class: 'row' }, h('input', { type: 'text', 'data-mix-name': '', value: m.name, onchange: (e) => this.propose(() => T('rename the mix', { type: 'rename', name: e.target.value })) })),
      h('h3', {}, 'Add a member'), this.addMemberForm(m),
      h('h3', {}, 'Roles of this mix'), h('ul', { class: 'rolelist', 'data-mix-roles': '' }, (m.roles && m.roles.length ? m.roles : s.views(mid).composition.declaredRoles).map((r) => h('li', {}, h('label', {}, h('input', { type: 'checkbox', checked: !!r.required, 'data-role-required': r.id, onchange: (e) => this.propose(() => T(`${e.target.checked ? 'require' : 'make optional'} the role ${r.name}`, { type: 'set_roles', roles: s.views(mid).composition.declaredRoles.map((x) => ({ id: x.id, name: x.name, required: x.id === r.id ? e.target.checked : !!x.required })) })) }), ' ', r.name), h('small', {}, r.required ? ' required' : ' optional')))),
      h('h3', {}, 'For Composition (later)'), (() => { const p = s.palette.includes(mid) ? s.placementInput(mid) : null; return p ? h('p', { class: 'note', 'data-reader': p.state }, `The placement reader says: ${p.stateLabel}. ${p.blockers.length ? p.blockers.length + ' thing(s) missing. ' : ''}No position, no number of plants: those belong to the next stage.`) : h('p', { class: 'note' }, 'Add the mix to your palette to hand it on.'); })());
  }
  addMemberForm(m) {
    const h = this.ui.h, F = this.find, A = this.addM || (this.addM = { role: '', share: 1 });
    return h('div', { class: 'addm', 'data-mix-add': '' }, h('div', { class: 'row' }, h('input', { type: 'text', 'data-add-find': '', placeholder: 'Plant name…', value: F.q, oninput: (e) => { F.q = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); F.rows = this.search(F.q); this.ui.refresh(); } } }), h('button', { class: 'btn', 'data-add-search': '', onclick: () => { F.rows = this.search(F.q); this.ui.refresh(); } }, 'Find')),
      h('div', { class: 'row' }, h('input', { type: 'text', 'data-add-role': '', placeholder: 'Role', value: A.role, oninput: (e) => { A.role = e.target.value; } }), h('input', { type: 'number', min: '0', step: 'any', 'data-add-share': '', value: A.share, title: 'Share of the number of plants', oninput: (e) => { A.share = e.target.value; } })),
      F.rows ? h('ul', { class: 'found' }, F.rows.rows.length ? F.rows.rows.map((r) => h('li', {}, h('span', {}, r.name), h('small', {}, r.supports ? lvl(r.regional) : 'regional applicability unknown'), h('button', { class: 'link', 'data-add-pick': r.plantId, disabled: m.members.some((x) => x.plantId === r.plantId), onclick: () => this.propose(() => ({ label: `add ${r.name}`, mixId: m.id, expectRevision: m.revision, edit: { type: 'add_member', plant: { id: r.plantId }, role: A.role || 'Added', weight: Number(A.share) > 0 ? Number(A.share) : 1 } })) }, 'Add'))) : h('li', {}, h('small', {}, F.rows.note || 'Nothing found.'))) : null);
  }
  memberInspector(body, m) {
    const h = this.ui.h, s = this.s, x = m.members.find((k) => k.id === s.memberId), mid = m.id, rev = m.revision, T = (label, edit) => ({ label, mixId: mid, expectRevision: rev, edit }); if (!x) return;
    const info = m.validation.members[x.id] || {}, needs = s.knowledgeNeeds(mid, x.id), cover = x.proportion && x.proportion.intent === 'cover', basis = (f) => (x.parameterBasis.find((b) => b.field === f) || { kind: 'unknown' });
    put(body, h('p', { class: 'lead', 'data-member-name': x.id }, x.plantName), h('p', { class: 'note' }, `${x.role} · ${info.regional === 'supported' ? 'regional record: ' + lvl(info.regionalLevel) : 'regional applicability unknown (not a finding against the plant)'}`),
      h('table', { class: 'kv', 'data-member-params': '' }, h('tbody', {}, h('tr', {}, h('td', {}, 'Radius'), h('td', { class: x.radiusM === null ? 'null' : '' }, x.radiusM === null ? 'unknown' : `${x.radiusM} m`, h('small', {}, ' ' + basis('radiusM').kind.replace(/_/g, ' ')))), h('tr', {}, h('td', {}, 'Height'), h('td', { class: x.heightM === null ? 'null' : '' }, x.heightM === null ? 'unknown' : `${x.heightM} m`, h('small', {}, ' ' + basis('heightM').kind.replace(/_/g, ' ')))),
        h('tr', {}, h('td', {}, 'Spacing'), h('td', { class: x.spacing ? '' : 'null' }, x.spacing ? `${x.spacing.kind === 'edge_gap_m' ? 'gap between plants' : 'centre to centre'} ${x.spacing.valueM} m` : 'not chosen', x.spacing ? h('small', {}, ' ' + basis('spacing').kind.replace(/_/g, ' ')) : null)))),
      x.sizeOptions ? Object.entries(x.sizeOptions).map(([f, opts]) => h('div', { class: 'opts', 'data-size-options': f }, h('p', { class: 'note warn' }, `The sources give different ${f === 'radiusM' ? 'spreads' : 'heights'}. None is taken for you; all stay on record. Choose one for this mix:`), opts.map((o) => h('button', { class: 'btn', 'data-size-pick': `${f}:${o.sourceId}`, onclick: () => this.propose(() => T(`use the ${f === 'radiusM' ? 'spread' : 'height'} recorded by ${o.sourceId}`, { type: 'set_parameter', memberId: x.id, field: f, value: o[f], refs: [o.claimId], note: `the value recorded by ${o.sourceId}` })) }, `${o.sourceId}: ${o.min === o.max ? o.min : o.min + '–' + o.max} m`)))) : null,
      h('h3', {}, cover ? 'Share of the ground' : 'Share of the count'), h('div', { class: 'row' }, h('input', { type: 'number', min: '0', step: 'any', 'data-member-share': '', value: x.proportion ? x.proportion.value : x.weight }), h('button', { class: 'btn', 'data-member-share-set': '', onclick: (e) => { const val = Number(e.target.previousSibling.value); this.propose(() => T(`change the share of ${x.plantName}`, cover ? { type: 'set_cover_share', memberId: x.id, coverShare: val } : { type: 'set_weight', memberId: x.id, weight: val })); } }, 'Preview')),
      h('h3', {}, 'Role'), h('div', { class: 'row' }, h('input', { type: 'text', 'data-member-role': '', value: x.role }), h('button', { class: 'btn', 'data-member-role-set': '', onclick: (e) => { const val = e.target.previousSibling.value; this.propose(() => T(`role of ${x.plantName}`, { type: 'set_role', memberId: x.id, role: val })); } }, 'Preview')),
      h('h3', {}, 'Replace'), h('div', { class: 'row' }, h('input', { type: 'text', 'data-member-replace': '', placeholder: 'A plant by name, e.g. Hakonechloa macra' }), h('button', { class: 'btn', 'data-member-replace-set': '', onclick: (e) => { const val = e.target.previousSibling.value.trim(); if (val) this.propose(() => s.planReplace(mid, x.id, val)); } }, 'Preview')),
      h('div', { class: 'acts wrap' }, h('button', { class: 'btn', 'data-member-refresh': '', title: 'Read this member again from the knowledge as it is now; role, share and your choices stay', onclick: () => this.propose(() => s.planRefresh(mid, x.id)) }, 'Read again from the knowledge'), h('button', { class: 'link del', 'data-member-remove': '', onclick: () => this.propose(() => T(`remove ${x.plantName}`, { type: 'remove_member', memberId: x.id })) }, 'Remove from the mix')),
      h('h3', {}, 'What this mix would need to know', h('small', {}, String(needs.length))), needs.length ? h('ul', { class: 'needs', 'data-member-needs': '' }, needs.map((n) => h('li', { 'data-need': n.key, 'data-need-state': n.state }, h('b', {}, n.label), h('small', {}, ` ${n.state.replace(/_/g, ' ')}${n.required ? ' · needed' : ''} — ${n.neededFor}`), FIELD_FORMS[n.field] && n.state !== 'pending_model_statement' ? h('button', { class: 'link', 'data-need-add': n.field, onclick: () => { this.know = { field: n.field, neededFor: n.neededFor, statement: '', src: '', url: '', v: {} }; this.ui.refresh(); } }, 'Add what I know') : n.claimId ? h('button', { class: 'link', 'data-need-accept': n.claimId, onclick: () => this.propose(() => s.planAccept(n.claimId)) }, 'Accept this statement') : null))) : h('p', { class: 'note' }, 'Nothing is missing for what this mix uses.'),
      this.know ? this.knowForm(m, x) : null,
      h('h3', {}, 'My experience with this plant'), h('textarea', { 'data-member-obs': '', placeholder: 'What you have seen in your own projects. Kept as your observation, not as a fact about the species.' }),
      h('div', { class: 'acts wrap' }, h('button', { class: 'btn', 'data-member-obs-set': '', onclick: (e) => { const t = e.target.closest('.body').querySelector('[data-member-obs]').value.trim(); if (t) this.propose(() => s.planObservation(t, { plantId: x.plantId, mixId: mid })); } }, 'Preview observation'), h('button', { class: 'link', 'data-member-remember': '', title: 'Only when you want this kept for later projects', onclick: (e) => { const t = e.target.closest('.body').querySelector('[data-member-obs]').value.trim() || `I like to use ${x.plantName}`; this.propose(() => s.planRemember(t, { kind: 'prefer', scope: 'personal', plantIds: [x.plantId] })); } }, 'Remember as my preference…')),
      h('p', { class: 'cap' }, 'Using a plant here is not recorded as liking it. A preference is remembered only when you ask.'));
  }
  knowForm(m, x) {
    const h = this.ui.h, K = this.know, kind = FIELD_FORMS[K.field], v = K.v, chk = (key, val, label) => h('label', {}, h('input', { type: 'checkbox', 'data-know': `${key}:${val}`, checked: (v[key] || []).includes(val), onchange: (e) => { const a = new Set(v[key] || []); if (e.target.checked) a.add(val); else a.delete(val); v[key] = [...a]; } }), ' ' + label), num = (key, ph) => h('input', { type: 'number', step: 'any', min: '0', placeholder: ph, 'data-know': key, value: v[key] ?? '', oninput: (e) => { v[key] = e.target.value; } });
    const inputs = kind === 'light' ? [chk('light', 'exposure:full_sun', 'full sun'), chk('light', 'exposure:part_sun_part_shade', 'part shade'), chk('light', 'exposure:filtered_shade', 'filtered shade'), chk('light', 'exposure:deep_shade', 'deep shade')]
      : kind === 'water' ? [chk('water', 'water:dry', 'dry'), chk('water', 'water:average', 'average'), chk('water', 'water:moist', 'moist'), chk('water', 'water:wet', 'wet')]
      : kind === 'range' ? [num('min', 'from (m)'), num('max', 'to (m)')] : kind === 'zone' ? [num('min', 'hardy from zone'), num('max', 'to zone'), h('small', {}, ' USDA system')] : kind === 'months' ? [h('input', { type: 'text', placeholder: 'months, e.g. 7, 8', 'data-know': 'months', value: v.months || '', oninput: (e) => { v.months = e.target.value; } })] : [h('input', { type: 'text', placeholder: 'which regional list or programme', 'data-know': 'programme', value: v.programme || '', oninput: (e) => { v.programme = e.target.value; } })];
    const build = () => { const n = (k) => (v[k] === '' || v[k] === undefined ? null : Number(v[k])); let value = null;
      if (kind === 'light') value = { kind: 'categorical', data: v.light || [] }; else if (kind === 'water') value = { kind: 'categorical', data: v.water || [] }; else if (kind === 'range') value = { kind: 'quantitative', data: { min: n('min') ?? n('max'), max: n('max') ?? n('min'), unit: 'm' } }; else if (kind === 'zone') value = { kind: 'quantitative', data: { min: n('min'), max: n('max'), unit: 'USDA' } }; else if (kind === 'months') value = { kind: 'categorical', data: { flowering_months: String(v.months || '').split(/[^0-9]+/).filter(Boolean).map(Number).filter((k) => k >= 1 && k <= 12) } }; else value = { kind: 'categorical', data: { programme: v.programme || '', list: v.programme || '' } };
      const empty = (kind === 'light' && !value.data.length) || (kind === 'water' && !value.data.length) || (kind === 'range' && value.data.min === null) || (kind === 'zone' && value.data.min === null && value.data.max === null) || (kind === 'months' && !value.data.flowering_months.length) || (kind === 'text' && !v.programme);
      if (empty) throw new MixError('BAD_VALUE', 'Give a value first.');
      return [{ field: K.field, value, statement: K.statement.trim() || `Stated by the user for ${x.plantName}: ${K.field.replace(/_/g, ' ')}.`, place: 'place:vancouver', neededFor: K.neededFor, ...(K.src.trim() ? { source: { title: K.src.trim(), url: K.url.trim() || null } } : {}) }]; };
    return h('section', { class: 'know', 'data-know-form': K.field }, h('h4', {}, 'What I know: ' + K.field.replace(/_/g, ' ')), h('div', { class: 'row wrap' }, inputs),
      h('textarea', { 'data-know-statement': '', placeholder: 'In your words (optional)', oninput: (e) => { K.statement = e.target.value; } }, K.statement),
      h('div', { class: 'row' }, h('input', { type: 'text', 'data-know-source': '', placeholder: 'Source, if you have one (title)', value: K.src, oninput: (e) => { K.src = e.target.value; } }), h('input', { type: 'text', 'data-know-url': '', placeholder: 'its address', value: K.url, oninput: (e) => { K.url = e.target.value; } })),
      h('p', { class: 'cap' }, 'Kept as your statement' + ' (with a source: cited, not verified). It is never marked verified, and the shared base is not changed.'),
      h('div', { class: 'acts' }, h('button', { class: 'btn pri', 'data-know-preview': '', onclick: () => this.propose(() => this.s.planEnrichment(x.plantId, build(), { by: 'user', mixId: m.id })) }, 'Preview'), h('button', { class: 'btn', onclick: () => { this.know = null; this.ui.refresh(); } }, 'Cancel')));
  }
  // what tests and the next stage can ask this stage (GP.design.mix)
  api() { const self = this; return { ready: () => self.ready, error: () => self.error, demo: () => self.demo, session: () => self.s, engine: () => self.engine, state: () => (self.ready ? { view: self.view, tab: self.tab, scope: self.s.scope, level: self.s.target().level, openMixId: self.s.openMixId, memberId: self.s.memberId, proposals: self.s.proposals.map((m) => m.id), palette: self.s.palette.slice(), pending: !!self.pending, note: self.note, requests: self.s.requests, knowledgeRevision: self.store.revision, events: self.store.events.length, draft: self.ui.ai.drafts.mix.text, lastExport: self.lastExport || null, lastLive: self.lastLive || null } : { ready: false, error: self.error }),
    open: (id) => self.open(id), select: (id) => self.select(id), setScope: (sc) => self.setScope(sc), runDemo: (a, b) => self.runDemo(a, b), exportDoc: () => self.s.exportPalette(), placement: (id) => self.s.placementInput(id) }; }
}
