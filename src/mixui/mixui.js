// Phase 03.2 · "Intention & Mix" inside the same workspace: the third project stage, on the same site, camera and selection.
//
// This file draws nothing of its own invention. Every mix, check, relation, month and area it shows is read from the R1 engine
// (src/mix: MixSession over the Spatial Design output of this very workspace and the knowledge store). Every change goes
// through a turn of that session: previewed, applied whole or not at all, undone as one step.
//
// FINAL VISUAL: the stage is drawn as the confirmed prototype's page (Phase03_Visual_Prototype.html): a top bar with the
// project stages, step tabs with the design scope, and below them either the real site with the question (Intention) or
// a full page (Discover, Customize, My Palette). Layout, stylesheet and drawing code are the prototype's; every name,
// number, state and map on the page comes from the engine, the knowledge and the Spatial Design output.
// Four steps, one after the other:
//   view 'site'     1 INTENTION   the site, the scope and the question; starting points while no model is connected
//   view 'board'    2 DISCOVER    mixes side by side as drawings (src/mixui/forms.js), never ranked
//   view 'focus'    3 CUSTOMIZE   one mix: its drawing, plants, proportion, season, relationships, site fit, knowledge
//   view 'palette'  4 MY PALETTE  the mixes the designer keeps, as one sheet: what Composition (Phase 04) is handed
//   pending         a previewed change waiting for Apply / Discard; a stale mix keeps its composition
//
// A MODEL IS REACHED ONLY THROUGH THE LOCAL SERVER, when its owner has switched it on (Final AI Integration). Then a sentence in
// the bar starts one bounded turn (src/mixui/live.js): what comes back are draft proposals on the board and ONE review of every
// change it prepared (`review`), for the designer to confirm. On the public page there is no server: the bar says "AI not
// enabled" and never answers. Two honest routes exist without a model: composing and editing by hand, and STARTING POINTS (src/mixui/starters.json): a sentence, a hand-written reading of it and whole mixes written offline
// from plants the public seed holds, fed through the same engine path as any proposal and labelled as examples, not AI.
// With ?demo=fixtures the test inputs of the development harness are listed as well.
import { createMixEngine, fixtureAdapter, plantFacts, regionalEvidence, coverageOf, MONTHS, MixError, PLACEMENT_STATE_LABEL, ARRANGEMENTS, ARRANGEMENT_LABEL, ARRANGEMENT_INPUT, arrangementLabel, arrangementNeeds, memberOrderOf, buildReview, previewPart, applyPart, reviewStale } from '../mix/index.js';
import { sceneModel, section, plan, glyph, specimen, specimenOfForm, shareBarHtml, MODE_WORD } from './forms.js';
import { runMixTurn, mixLimits } from './live.js';
import { icon } from '../design/panels.js';

export const MIX_TABS = [['composition', 'Composition'], ['season', 'Season'], ['relationships', 'Relationships'], ['conditions', 'Site fit'], ['sources', 'Knowledge']];
const VIEW_WORD = { site: 'Intention', board: 'Discover', focus: 'Customize', palette: 'My Palette' };
const STATE_WORD = { invalid: 'Not readable', concept: 'Concept', provisional: 'Sizes provisional', validated_input: 'Ready to place' };
const SUIT_WORD = { known_mismatch: 'Known not to fit', partial_mismatch: 'Known not to fit on part of the scope', provisional_concept: 'Fit unverified', no_known_mismatch: 'No known mismatch' };
// the same four states on a card, after the area of the target place
const FIT_SHORT = { known_mismatch: 'plants known not to fit', partial_mismatch: 'plants known not to fit on part of it', provisional_concept: 'plant fit unverified', no_known_mismatch: 'no known plant mismatch' };
// R2 · the arrangement of a mix in the words of the page; the geometry itself is chosen in Composition (stage 04)
const ARR_FIT = { points: 'Fit checked at placement, on the points', row: 'Fit checked at placement, along the line' };
const ARR_CAPS = { area_fill: ['Section study', 'Plan swatch'], points: ['Section study', 'Point pattern'], row: ['Elevation along the line', 'Plan · centreline'], other: ['Plants of the mix', 'Plan swatch'] };
const arrOf = (m) => m.placementRules.pattern, arrKnown = (m) => ARRANGEMENTS.includes(arrOf(m)), rs = (m) => m.validation.ruleState || m.validation.placementState;
const METHOD_WORD = { manual: 'Made by hand', deterministic_prototype: 'Offline prototype · not AI', test_fixture: 'Example · hand-authored, not AI', live_model: 'Proposed by a model, checked by the engine' };
const FIELD_FORMS = { exposure: 'light', water_drainage: 'water', mature_spread: 'range', mature_height: 'range', hardiness_zone: 'zone', regional_selection: 'text', seasonal_interest: 'months' };
const m2 = (v) => (Math.round(v * 10) / 10).toFixed(1);
// the level of a regional record in plain words (the engine's words are identifiers)
const LEVELS = { selection: 'a regional selection programme', inventory: 'the public inventory of the region', description: 'described for the region', user_record: 'your own record', origin_only: 'origin only', sightings: 'sightings only', mention_only: 'a mention only', none: 'none' };
const lvl = (k) => LEVELS[k] || String(k || 'none').replace(/_/g, ' ');
const pct = (v) => Math.round(v * 100) + ' %';
const put = (el, ...kids) => { for (const k of kids.flat(3)) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k)); return el; };
const svg = (str, cls = '') => { const d = document.createElement('div'); d.className = 'svgw ' + cls; d.innerHTML = str; return d; };
const svgs = (str, cls = '') => { const d = document.createElement('span'); d.className = 'svgi ' + cls; d.innerHTML = str; return d; };
// display only: the short name of a mix or a plant (the full name stays in the data and in the title)
const shortName = (n) => String(n || '').split(' · ')[0].replace(/ var\..*$/, '');
const shareOf = (x) => (x.proportion && typeof x.proportion.value === 'number' ? x.proportion.value : typeof x.countShare === 'number' ? x.countShare : typeof x.weight === 'number' ? x.weight : null);
const seedOf = (m) => m.members.map((x) => x.plantId).join('+');
const html = (str) => { const d = document.createElement('div'); d.innerHTML = str; return d.firstChild; };
const cap = (t) => { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); };
// a model's closing text as plain words: the note under the bar shows text, not Markdown
const plain = (t) => (t ? String(t).replace(/\*\*|__|`/g, '').replace(/(^|\s)[*_]([^*_\n]+)[*_](?=[\s.,;:)]|$)/g, '$1$2').replace(/^\s*[-•]\s+/gm, '').replace(/^#+\s*/gm, '').replace(/\s*\n+\s*/g, ' ').trim() : t);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function initMixUI(ui) { return new MixUI(ui); }

class MixUI {
  constructor(ui) {
    this.ui = ui; this.engine = null; this.ready = false; this.error = null;
    this.view = 'site'; this.tab = 'composition'; this.pending = null; this.note = null; this.edge = null;
    this.demo = ui.Q.get('demo') === 'fixtures'; this.FIX = null; this.PFIX = null; this.demoRun = null; this.ST = null; this.from = 'board'; this.lastOpen = null;
    this.manual = null; this.find = { q: '', rows: null }; this.know = null; this.min = { panel: false, insp: false };
    this.folds = {}; this.placeOpen = false; this.showRecords = false;
    this.chrome = ui.h('div', { id: 'mixchrome', class: 'mx', hidden: true }); this.place = ui.h('aside', { id: 'mixplace', class: 'mx mixinsp', 'aria-label': 'This place', hidden: true }); this.emptyEl = ui.h('div', { id: 'mixempty', class: 'mx', hidden: true });
    this.board = ui.h('section', { id: 'mixboard', class: 'mx', 'aria-label': 'Mixes', hidden: true });
    // Final AI Integration: everything a model turn prepared, in one place, waiting for the designer
    this.review = null; this.heldAccept = 'all'; this.abort = null; this.progress = null; this.reviewEl = ui.h('aside', { id: 'mixreview', class: 'mx', 'aria-label': 'To confirm', hidden: true });
    ui.app.append(this.chrome, this.place, this.emptyEl, this.board, this.reviewEl);
    // two things the question card has and the shared bar does not: the way to compose by hand, and the last request of an earlier visit
    this.composeLink = ui.h('button', { class: 'composelink', 'data-mix-new': '', hidden: true, onclick: () => this.compose() }, 'Compose manually'); this.earlierLink = ui.h('button', { class: 'earlier', 'data-mix-intent-earlier': '', hidden: true, title: 'Puts it back into the box. Nothing is sent.' });
    this.stopBtn = ui.h('button', { class: 'btn', 'data-ai-stop': '', hidden: true, title: 'Gives the request up. Its answer is dropped and nothing is applied.', onclick: () => this.stop() }, 'Stop');
    queueMicrotask(() => { if (ui.ai && ui.ai.el) { ui.ai.el.append(this.earlierLink, this.composeLink); if (ui.ai.sendBtn) ui.ai.sendBtn.before(this.stopBtn); } });
    this._load();
  }
  get s() { return this.engine ? this.engine.session : null; }
  get store() { return this.engine.store; }
  async _load() {
    try {
      let storage = null; try { storage = this.ui.Q.get('store') === '0' ? null : window.localStorage; } catch { storage = null; }
      // ?layers=public: the tracked public seed alone, without the local knowledge layers (what a public checkout has)
      this.engine = await createMixEngine({ workspace: this.ui.ws, base: './', storage, provider: this.ui.provider, layers: this.ui.Q.get('layers') === 'public' ? false : undefined });
      try { this.ST = await (await fetch('./src/mixui/starters.json')).json(); } catch { this.ST = null; }
      if (this.demo) { this.FIX = await (await fetch('./tests/fixtures/mix-intent-fixtures.json')).json(); this.PFIX = await (await fetch('./tests/fixtures/mix-proposal-fixtures.json')).json(); }
      try { this.s.load(); } catch (e) { this.note = { kind: 'warn', text: 'The mixes saved in this browser could not be read and were left alone: ' + e.message }; }
      this.ready = true; if (this.ui.S.step === 'mix') this.enter(null); this.ui.refresh();
    } catch (e) { this.error = e.message || String(e); this.ui.refresh(); }
  }
  save() { if (!this.s) return; if (!this.s.save() && this.s.storage) this.note = { kind: 'warn', text: 'Could not save to this browser (storage full or blocked). Export the palette to keep your work.' }; }
  // ---- entering and leaving the stage: the site, the camera and the selection stay; only the scope of the conversation is carried over
  enter(from) {
    if (!this.ready) return; const s = this.s, ui = this.ui; this.stale = s.refresh(); this.pending = null; if (!this.camBefore) this.camBefore = ui.scene.getCamera(); this.fitTick = (this.fitTick || 0) + 1;
    const beds = s.out.beds; if (!beds.length) { this.view = 'site'; return; }
    const sel = ui.selBed && beds.some((b) => b.bedId === ui.selBed) ? { kind: 'bed', bedId: ui.selBed } : null;
    try { if (sel && from) s.setScope(sel); else s.setScope(s.scope); } catch { s.setScope({ kind: 'allBeds' }); }
    this.carried = sel && from ? `Carried over from ${from === 'beds' ? 'Beds' : 'Conditions'}: the bed that was selected there.` : null;
    if (s.openMixId && !s.mix(s.openMixId)) { s.openMixId = null; s.memberId = null; }
    if (this.view === 'focus' && !s.openMixId) this.view = 'site';
    if (this.lastOpen && !s.mix(this.lastOpen)) this.lastOpen = null;
  }
  leave() { if (this.camBefore) { this.ui.cam.target = null; this.ui.scene.setCamera(this.camBefore); if (this.ui.scene._after) this.ui.scene._after(); this.camBefore = null; this.fitKey = null; }
    this.pending = null; this.board.hidden = true; this.reviewEl.hidden = true; this.chrome.hidden = true; this.place.hidden = true; this.emptyEl.hidden = true; this.composeLink.hidden = true; this.earlierLink.hidden = true; this.ui.app.dataset.mixview = ''; this.ui.app.dataset.mixempty = ''; }
  act(fn, ok = null) { try { const r = fn(); this.note = ok ? { kind: 'info', text: ok } : null; this.save(); this.ui.refresh(); return r; } catch (e) { if (!(e instanceof MixError)) throw e; this.note = { kind: 'warn', text: e.message, code: e.code }; this.ui.refresh(); return null; } }
  setScope(scope) { this.act(() => { this.s.setScope(scope); this.carried = null; }); }
  // a click on the site canvas while in this stage: a bed becomes the scope (focus only: nothing is assigned)
  pick(hit) { if (!this.ready || !hit || hit.kind !== 'ground' || this.view !== 'site') return true; const b = this.ui.ws.bedAt(hit.x, hit.y); if (b) this.setScope({ kind: 'bed', bedId: b.bedId }); return true; }
  open(mixId, from = null) { this.act(() => { this.s.open(mixId); if (from) this.from = from; else if (this.view !== 'focus') this.from = this.view === 'palette' ? 'palette' : 'board'; this.view = 'focus'; this.lastOpen = mixId; this.pending = null; this.edge = null; this.know = null; }); }
  // the steps of the stage. Leaving Customize closes the mix for the conversation; the step remembers which one it was.
  // INTENTION shows the beds one is asked about: the camera frames the beds of the scope in the part of the window the question
  // card, the bars and "This place" leave free (the workspace's own panel-aware fit). The view of Spatial Design is put back on leaving.
  fitBeds() { const ui = this.ui; if (!this.ready || ui.S.step !== 'mix' || this.view !== 'site') return; const c = this.s.context(); if (!c.ok) return;
    const ids = new Set(c.fragments.map((f) => f.bedId)), pts = this.s.out.beds.filter((b) => ids.has(b.bedId)).flatMap((b) => ui.scene.extentPoints(b.geometry)); if (pts.length) { ui.scene._userMoved = false; ui.cam.fit({ kind: 'points', points: pts }, { animate: false }); } }
  go(view, keepManual = false) { const s = this.s; if (!s) return; if (view === 'site') this.fitTick = (this.fitTick || 0) + 1; if (view === 'focus') { const id = s.openMixId || (this.lastOpen && s.mix(this.lastOpen) ? this.lastOpen : null); if (id) this.open(id, this.from); return; }
    if (this.view === 'focus') { s.openMixId = null; s.memberId = null; } if (!keepManual) this.manual = null; this.view = view; this.pending = null; this.note = null; this.ui.refresh(); }
  // composing by hand is a page of its own, reached only from its link; any step tab leaves it
  compose() { this.manual = this.manual || { name: '', members: [], pool: null }; this.go('palette', true); }
  select(memberId) { this.act(() => { this.s.select(memberId); this.know = null; }); }
  back() { if (this.view === 'focus' && this.s.memberId) this.s.select(null); else if (this.view === 'focus') { this.s.openMixId = null; this.view = this.from === 'palette' && this.s.palette.length ? 'palette' : this.s.proposals.length ? 'board' : this.s.palette.length ? 'palette' : 'site'; } else this.view = 'site'; this.pending = null; this.ui.refresh(); }
  // ---- turns: preview first; Apply and Discard are the user's
  // A proposal stays as it was proposed: it is changed only after it has been added to the palette (the session's undo covers the palette).
  propose(turnOf) { try { const turn = turnOf(); if (turn.mixId && !this.s.palette.includes(turn.mixId)) throw new MixError('KEEP_FIRST', 'Add this mix to your palette first. A proposal is kept as it was proposed; your copy in the palette is the one you change.'); const pre = this.s.preview(turn); this.pending = { turn, pre }; this.note = pre.ok ? null : { kind: 'warn', text: pre.errors.map((e) => e.message).join(' · '), code: pre.errors[0].code }; if (!pre.ok) this.pending = null; } catch (e) { if (!(e instanceof MixError)) throw e; this.pending = null; this.note = { kind: 'warn', text: e.message, code: e.code }; } this.ui.refresh(); }
  apply() { const p = this.pending; if (!p) return; this.pending = null; const r = this.act(() => this.s.apply(p.turn), 'Applied: ' + (p.turn.label || 'change') + '. Undo takes it back.'); if (r && r.affects && r.affects.length && !p.turn.edit) {
      // knowledge was confirmed: the plants it concerns are not rewritten silently. Where a mix is open, the refresh it makes possible is offered at once as the next previewed change.
      const s = this.s, mid = s.openMixId; let offered = false;
      if (this.view === 'focus' && mid && s.palette.includes(mid)) { try { const turn = s.planRefresh(mid, s.memberId || undefined), pre = s.preview(turn); if (pre.ok && pre.mix && pre.mix.changed && pre.mix.changed.length) { this.pending = { turn, pre }; offered = true; } } catch (e) { if (!(e instanceof MixError)) throw e; } }
      this.note = { kind: 'info', text: offered ? 'Knowledge saved. The plant is not rewritten yet: what reading it again would change is shown for you to apply.' : 'Knowledge saved. Members it concerns were not rewritten: use “Read again from the knowledge” on the member.' }; }
    this.know = null; this.ui.refresh(); }
  discard() { this.pending = null; this.note = { kind: 'info', text: 'Discarded. Nothing was changed.' }; this.ui.refresh(); }
  undo() { this.act(() => { const u = this.s.undo(); if (!u) throw new MixError('NO_CHANGE', 'Nothing to undo in this stage.'); if (this.s.openMixId && !this.s.mix(this.s.openMixId)) { this.s.openMixId = null; this.view = this.from === 'palette' ? 'palette' : 'board'; } return u; }, 'Undone.'); }
  redo() { this.act(() => { const u = this.s.redo(); if (!u) throw new MixError('NO_CHANGE', 'Nothing to redo.'); return u; }, 'Redone.'); }
  // ---- the bar: a local draft, never sent while no model is connected
  typed(text) { const d = this.ui.ai.drafts.mix; d.text = text; if (this.s) this.s.setDraft(text); this.ui.ai.note = null; this.renderBar(this.ui.ai, this.ui.ai.el); }
  starter(text) { const k = String(text).trim().toLowerCase(); return this.ST ? this.ST.fixtures.find((f) => f.text.trim().toLowerCase() === k) || null : null; }
  demoFixture(text) { const k = String(text).trim().toLowerCase(); return this.starter(text) || (this.demo && this.FIX ? this.FIX.fixtures.find((f) => f.text.trim().toLowerCase() === k) || null : null); }
  async send() {
    const A = this.ui.ai, text = A.drafts.mix.text.trim(); if (!text || !this.ready) return null;
    if (this.ui.provider.describe().live) {
      // What may leave this computer: the public knowledge seed, the public site data and what the designer typed. A knowledge layer
      // whose licence is not settled is never sent to a model: with one loaded, a real request is refused here, before anything is built.
      const priv = this.ui.provider.describe().backend === 'local' ? (this.store.layers || []).filter((L) => (L.visibility || 'public') !== 'public') : [];
      if (priv.length) { A.note = `Not sent: this page has ${priv.length} local knowledge layer${priv.length === 1 ? '' : 's'} loaded whose licence is not settled, and those are never sent to a model. Open the page with ?layers=public to use Claude on the public knowledge.`; A.noteKind = 'warn'; this.lastLive = { error: 'PRIVATE_LAYERS', message: A.note, rounds: 0 }; this.renderBar(A, A.el); return this.lastLive; }
      return this.sendLive(text);
    }
    const f = this.demoFixture(text);
    if (!f) { A.note = this.demo ? 'Not run: the offline demo only knows its listed test inputs. Your words stay here as a draft.' : 'Not sent: AI is not enabled in this preview. Your words stay here as a draft. Choose a starting point, or compose a mix by hand.'; A.noteKind = 'warn'; this.renderBar(A, A.el); return null; }
    return this.runDemo(f.id);
  }
  // THE LIVE PATH (src/mixui/live.js): reached only when the provider is live: the local server with a model behind it, or the
  // labelled test fixture of the local harness. Proposals appear on the board as drafts; EVERY change the turn prepared goes into
  // one review; a submission with plants the base does not hold waits there too. Nothing is kept, applied or accepted here.
  async sendLive(text) {
    const A = this.ui.ai, s = this.s, fx = this.ui.provider.describe().backend === 'fixture', tag = fx ? '[test fixture, not AI] ' : ''; if (this.busy) return null;
    this.busy = true; A.note = null; this.abort = typeof AbortController !== 'undefined' ? new AbortController() : null; this.progress = { round: 1, of: mixLimits(this.ui.provider).rounds, phase: 'asking' }; this.renderBar(A, A.el);
    this.liveId = this.liveId || 'mix' + Math.random().toString(36).slice(2, 10); this.liveTurns = (this.liveTurns || 0) + 1;
    if (!fx) { s.requests.network++; s.requests.model++; }
    const had = !!this.review; s.say('user', text);
    try {
      const r = await runMixTurn({ provider: this.ui.provider, session: s, text, sessionId: this.liveId, turnId: 't' + this.liveTurns, signal: this.abort ? this.abort.signal : null, onProgress: (p) => { this.progress = p; this.renderBar(A, A.el); } }); this.lastLive = r;
      A.drafts.mix.text = ''; s.setDraft(''); if (r.proposalsTaken) { this.view = 'board'; this.pending = null; }
      // one review of everything that was prepared; a review that was still waiting is replaced, and that is said
      this.review = null; this.pending = null; if (r.previews.length) this.review = this.makeReview(r, fx);
      if (r.held) this.heldAccept = 'all';
      const n = this.review ? this.review.parts.length : 0, did = [r.proposalsTaken ? `draft proposals on the board: ${s.proposals.map((m) => m.name).join(', ')}` : null, r.held && s.held ? `a submission with new plants (${s.held.newPlants.map((p) => p.name).join(', ')}) waits for the designer` : null, n ? `prepared for confirmation: ${this.review.parts.map((p) => p.title).join('; ')}` : null].filter(Boolean).join(' · ');
      s.say('assistant', r.message || '(no text)', did || 'nothing was prepared');
      const said = [plain(r.message), r.proposalsTaken ? 'Mixes were handed in and checked by the engine. They are proposals: nothing is in your palette.' : null, r.held && s.held ? `The proposal uses ${s.held.newPlants.length === 1 ? 'a plant' : 'plants'} the knowledge base does not hold. It waits for you under “To confirm”.` : null,
        n === 1 ? 'One change was prepared for you to confirm.' : n > 1 ? `${n} sets of changes were prepared; all are shown together for you to confirm.` : null, had && (n || r.held) ? 'It replaces what was waiting before.' : null, r.stop === 'round_limit' ? 'The turn used all its requests; what was prepared so far is shown.' : null, r.restoredBoard ? 'The mixes you had on the board were kept.' : null,
        r.rejected.length ? `${r.rejected.length} tool call(s) were refused (${[...new Set(r.rejected.map((x) => x.code))].join(', ')}).` : null].filter(Boolean).join(' ');
      A.note = tag + (said || 'No change was proposed.'); A.noteKind = 'info';
    } catch (e) { const pa = e.partial || {}, shown = !!pa.proposalsTaken; this.lastLive = { error: e.code || 'ERROR', message: e.message, proposalsTaken: shown, held: !!pa.held, rounds: pa.rounds || 0, calls: pa.calls || [], previews: pa.previews || [], usage: pa.usage || null, budget: pa.budget || null }; if (shown) { this.view = 'board'; this.pending = null; }
      // what a turn prepared before it failed is not offered: a half-finished set of changes is not a proposal
      s.say('assistant', `(the turn ended early: ${e.code || 'ERROR'})`, shown ? 'draft proposals were shown before that' : 'nothing was prepared');
      A.note = tag + e.message + (shown ? ' The mixes handed in before that are shown as proposals. Nothing in your palette was changed.' : ' Nothing in your palette was changed.'); A.noteKind = 'warn'; }
    finally { this.busy = false; this.abort = null; this.progress = null; this.save(); this.ui.refresh(); }
    return this.lastLive;
  }
  // the designer's Stop: the request is given up, its answer is dropped, nothing is applied
  stop() { if (this.abort) this.abort.abort(); }

  // ================================================================ TO CONFIRM · one review of what a turn prepared
  makeReview(r, fixture) { const s = this.s, R = buildReview(s, r.previews), word = { mix: (p) => `${p.ops.length} change${p.ops.length === 1 ? '' : 's'} to ${shortName(s.mix(p.mixId).name)}`, knowledge: () => 'statements about plants', observation: () => 'your observation', preference: () => 'a preference to remember' };
    for (const p of R.parts) { p.title = word[p.kind](p); p.on = true; p.accept = 'all'; }
    return { id: 'rv' + Date.now().toString(36), at: s.now(), fixture: !!fixture, message: r.message || null, parts: R.parts, basis: R.basis }; }
  reviewParts() { return this.review ? this.review.parts : []; }
  // tick or untick one model statement of a part (accepting is the designer's; unticked statements stay pending)
  toggleAccept(part, claimId, all) { const cur = part.accept === 'all' ? all.slice() : (part.accept || []).slice(), i = cur.indexOf(claimId); if (i >= 0) cur.splice(i, 1); else cur.push(claimId); part.accept = cur; this.ui.refresh(); }
  applyReview(partId = null) {
    const R = this.review, s = this.s; if (!R) return null; const todo = R.parts.filter((p) => (partId ? p.id === partId : p.on)), done = [];
    for (const p of todo) { try { const x = applyPart(s, p, { accept: p.accept }); done.push(p); s.say('event', `the designer confirmed: ${p.title}`, x.accepted.length ? `${x.accepted.length} model statement(s) accepted to work with (unverified)` : null); }
      catch (e) { if (!(e instanceof MixError)) throw e; R.parts = R.parts.filter((q) => !done.includes(q)); this.note = { kind: 'warn', text: `${cap(p.title)} could not be applied: ${e.message}`, code: e.code }; this.save(); this.ui.refresh(); return { applied: done.length, error: e.code }; } }
    R.parts = R.parts.filter((q) => !done.includes(q)); if (!R.parts.length) this.review = null; this.stale = s.recheck();
    this.note = { kind: 'info', text: done.length ? `Applied: ${done.map((p) => p.title).join('; ')}. Undo takes it back${done.length > 1 ? ', one step for each' : ''}.` : 'Nothing was selected.' }; this.save(); this.ui.refresh(); return { applied: done.length };
  }
  discardReview(partId = null) { const R = this.review; if (!R) return; const gone = R.parts.filter((p) => !partId || p.id === partId); R.parts = R.parts.filter((p) => !gone.includes(p)); for (const p of gone) this.s.say('event', `the designer discarded: ${p.title}`); if (!R.parts.length) this.review = null; this.note = { kind: 'info', text: 'Discarded. Nothing was changed.' }; this.save(); this.ui.refresh(); }
  // the waiting submission: add its plants, accept what is ticked, build the mixes. One step, one undo.
  confirmHeld() { const s = this.s; if (!s.held) return null;
    // statements about plants the base already holds, prepared in the same turn, are applied in the same press (ticked = accepted)
    const R = this.review; for (const p of R ? R.parts.filter((q) => q.kind === 'knowledge' && q.on) : []) { try { applyPart(s, p, { accept: p.accept }); R.parts = R.parts.filter((q) => q !== p); s.say('event', `the designer confirmed: ${p.title}`); } catch (e) { if (!(e instanceof MixError)) throw e; this.note = { kind: 'warn', text: `${cap(p.title)} could not be applied: ${e.message}`, code: e.code }; this.ui.refresh(); return null; } }
    if (R && !R.parts.length) this.review = null;
    const names = s.held.newPlants.map((p) => p.name).join(', '), r = this.act(() => s.confirmHeld({ accept: this.heldAccept }), null); if (!r) return null;
    s.say('event', `the designer confirmed adding ${names}; the mixes of that proposal are on the board`, `${r.accepted.length} model statement(s) accepted to work with (unverified), ${r.pendingLeft.length} left pending`);
    this.view = 'board'; this.pending = null; this.heldAccept = 'all'; this.note = { kind: 'info', text: `Added ${names} as provisional name${r.added.length === 1 ? '' : 's'}${r.accepted.length ? ` and accepted ${r.accepted.length} model statement${r.accepted.length === 1 ? '' : 's'} to work with (not verified)` : ''}. The mixes are proposals: nothing is in your palette. Undo takes all of it back.` }; this.save(); this.ui.refresh(); return r; }
  discardHeld() { const s = this.s; if (!s.held) return; s.say('event', `the designer discarded the proposal with ${s.held.newPlants.map((p) => p.name).join(', ')}`); s.discardHeld(); this.note = { kind: 'info', text: 'Discarded. Nothing was added to the knowledge and no mix was built.' }; this.save(); this.ui.refresh(); }
  // add a draft to the palette and make its proposed parameters the designer's own in the same press
  keepConfirmed(id) { const s = this.s; const r = this.act(() => { const m = s.keep(id); let n = 0; try { const a = s.apply(s.planConfirm(m.id)); n = a.changed.length; } catch (e) { if (!(e instanceof MixError) || e.code !== 'NO_CHANGE') throw e; } return { m, n }; }, null); if (!r) return null;
    const v = s.mix(id).validation, st = v.ruleState || v.placementState; s.say('event', `the designer added ${r.m.name} to their palette and confirmed its parameters`);
    this.note = { kind: 'info', text: `Added to My Palette${r.n ? `; ${r.n} proposed value${r.n === 1 ? ' is' : 's are'} now your choice` : ''}. ${st === 'validated_input' ? 'Its rules are complete: it can be placed in Composition.' : 'Composition will still ask for: ' + (v.ruleBlockers || v.blockers || []).slice(0, 2).join('; ') + '.'} Whether the plants fit the site is a separate reading: ${SUIT_WORD[v.suitability.state].toLowerCase()}.` }; this.save(); this.ui.refresh(); return r; }
  renderReview() {
    const ui = this.ui, h = ui.h, el = this.reviewEl, s = this.s, on = ui.S.step === 'mix' && this.ready && !!s && (!!s.held || !!(this.review && this.review.parts.length)) && s.context().ok;
    el.hidden = !on; ui.app.dataset.mixreview = on ? '1' : ''; if (!on) { el.replaceChildren(); return; }
    const fx = (this.review && this.review.fixture) || (s.held && s.held.method === 'test_fixture'), keep = el.scrollTop, stale = this.review ? reviewStale(s, this.review) : [], kids = [];
    const stateLine = (v) => h('span', { class: 'rvstate' }, h('span', { class: 'stt', 'data-rules': v.ruleState || v.placementState, title: 'About the parameters of the mix only' }, STATE_WORD[v.ruleState || v.placementState]), h('span', { class: 'stt' + (v.suitability.state === 'known_mismatch' ? ' warn' : ''), 'data-suitability': v.suitability.state, title: v.suitability.label }, SUIT_WORD[v.suitability.state]));
    const field = (f) => ({ exposure: 'light', water_drainage: 'soil moisture', mature_spread: 'spread', mature_height: 'height', hardiness_zone: 'hardiness', seasonal_interest: 'season', regional_selection: 'regional record', soil_type: 'soil' }[f] || String(f).replace(/_/g, ' '));
    const stmt = (x, checked, toggle) => h('li', { class: 'rvstmt', 'data-review-statement': x.claimId }, x.byModel ? h('label', {}, h('input', { type: 'checkbox', checked, 'data-review-accept': x.claimId, onchange: toggle }), h('span', {}, h('b', {}, shortName(x.plantName) + ' · ' + field(x.field)), ' ', x.statement)) : h('span', {}, h('b', {}, shortName(x.plantName) + ' · ' + field(x.field)), ' ', x.statement),
      h('small', { 'data-statement-status': x.status }, x.byModel ? (x.source ? 'model statement · source named, not checked · not verified' : 'model statement · no source · not verified') : x.kind === 'observation' ? 'your own observation · not a fact about the species' : 'from you'));
    kids.push(h('header', {}, h('h3', {}, 'To confirm'), h('p', { class: 'rvfrom', 'data-review-from': fx ? 'fixture' : 'model' }, fx ? 'TEST FIXTURE · scripted, not AI' : 'Prepared by the model · checked by the engine · nothing is applied until you say so')));
    // ---- a proposal that names plants the knowledge base does not hold
    if (s.held) { const H = s.held, P = s.heldPreview({ accept: this.heldAccept }), all = P.statements.filter((x) => x.byModel).map((x) => x.claimId), sel = this.heldAccept === 'all' ? all : this.heldAccept;
      kids.push(h('section', { class: 'rvpart', 'data-review-part': 'held', 'data-held': H.id }, h('h4', {}, `A proposal with ${H.newPlants.length === 1 ? 'a new plant' : H.newPlants.length + ' new plants'}`),
        h('p', { class: 'cap' }, 'New to the knowledge base. Confirming adds each as a provisional name in your own layer; the shared base is not changed.'), h('ul', { class: 'rvplants', 'data-review-newplants': '' }, H.newPlants.map((p) => h('li', {}, h('b', {}, p.name), h('small', {}, ' provisional name · identity not reviewed')))),
        P.statements.length ? [h('h5', {}, 'What the mix would need to know about them'), h('ul', {}, P.statements.map((x) => stmt(x, sel.includes(x.claimId), () => { const cur = sel.slice(), i = cur.indexOf(x.claimId); if (i >= 0) cur.splice(i, 1); else cur.push(x.claimId); this.heldAccept = cur; ui.refresh(); }))), h('p', { class: 'cap' }, 'A tick accepts a statement to work with. It stays unverified. Unticked statements are kept as pending and nothing is computed from them.')] : h('p', { class: 'cap', 'data-held-noknowledge': '' }, 'Nothing is stated about them yet: the mixes would be concepts until sizes and tolerances are known.'),
        h('h5', {}, P.ok ? 'The mixes, as they would be' : 'The mixes'), P.ok ? h('ul', { 'data-held-mixes': '' }, P.mixes.map((m) => h('li', {}, h('b', {}, shortName(m.name)), ' ', stateLine(m.validation)))) : h('p', { class: 'hint warn' }, P.errors.map((e) => e.message).join(' · ')),
        h('div', { class: 'acts' }, h('button', { class: 'btn pri', 'data-held-confirm': '', disabled: !P.ok, title: this.reviewParts().some((q) => q.kind === 'knowledge' && q.on) ? 'Also applies the statements about plants listed below, as they are ticked.' : '', onclick: () => this.confirmHeld() }, this.reviewParts().some((q) => q.kind === 'knowledge' && q.on) ? 'Confirm all and show the mixes' : 'Confirm and show the mixes'), h('button', { class: 'btn', 'data-held-discard': '', onclick: () => this.discardHeld() }, 'Discard')))); }
    // ---- the changes a turn prepared
    for (const p of this.reviewParts()) { const bad = stale.find((x) => x.partId === p.id); let P = null, err = bad ? bad.why : null;
      if (!bad) { try { P = previewPart(s, p, { accept: p.accept }); if (!P.pre.ok) err = P.pre.errors.map((e) => e.message).join(' · '); } catch (e) { if (!(e instanceof MixError)) throw e; err = e.message; } }
      const S = P ? P.statements : { statements: [], plants: [], preferences: [] }, all = S.statements.filter((x) => x.byModel).map((x) => x.claimId), sel = p.accept === 'all' ? all : p.accept || [], mx = P && P.pre.mix, m = p.kind === 'mix' ? s.mix(p.mixId) : null;
      kids.push(h('section', { class: 'rvpart' + (err ? ' bad' : ''), 'data-review-part': p.kind, 'data-part-id': p.id, ...(p.mixId ? { 'data-part-mix': p.mixId } : {}) },
        h('h4', {}, this.reviewParts().length > 1 || s.held ? h('label', {}, h('input', { type: 'checkbox', checked: p.on && !err, disabled: !!err, 'data-review-on': p.id, onchange: (e) => { p.on = e.target.checked; ui.refresh(); } }), ' ', cap(p.title)) : cap(p.title)),
        err ? h('p', { class: 'hint warn', 'data-review-error': '' }, err) : null,
        S.plants.length ? h('ul', { class: 'rvplants', 'data-review-newplants': '' }, S.plants.map((x) => h('li', {}, h('b', {}, x.name), h('small', {}, ' new to the knowledge base · added as a provisional name')))) : null,
        mx ? h('ul', { class: 'rvchanges', 'data-review-changes': '' }, mx.changed.map((c) => this.changeLine(c, mx))) : null,
        p.kind === 'mix' && p.ops.some((o) => o.note) ? h('ul', { class: 'rvwhy', 'data-review-why': '' }, p.ops.filter((o) => o.note).map((o) => { const mem = o.memberId && m ? m.members.find((k) => k.id === o.memberId) : null; return h('li', {}, h('small', {}, (mem ? shortName(mem.plantName) + ': ' : '') + String(o.note).slice(0, 300))); })) : null,
        S.statements.length ? h('ul', {}, S.statements.map((x) => stmt(x, sel.includes(x.claimId), () => this.toggleAccept(p, x.claimId, all)))) : null,
        (S.preferences || []).map((x) => h('p', { class: 'rvpref', 'data-review-preference': x.id }, 'Remember for later designs: “' + x.text + '”', h('small', {}, ` ${x.kind} · ${x.scope} · yours to change or remove`))),
        all.length ? h('p', { class: 'cap' }, 'A tick accepts a model statement to work with; it stays unverified. Unticked, it is kept as pending.') : null,
        mx && mx.after ? h('p', { class: 'cap', 'data-review-after': '' }, 'After this: ', stateLine(mx.after.validation), mx.unknown && mx.unknown.length ? ' · stays unknown: ' + mx.unknown.map((u) => u.field).join(', ') : '') : null,
        this.reviewParts().length > 1 ? h('div', { class: 'acts small' }, h('button', { class: 'link', 'data-part-apply': p.id, disabled: !!err, onclick: () => this.applyReview(p.id) }, 'Apply this'), h('button', { class: 'link', 'data-part-discard': p.id, onclick: () => this.discardReview(p.id) }, 'Leave this out')) : null));
    }
    if (this.reviewParts().length) { const n = this.reviewParts().filter((p) => p.on).length; kids.push(h('div', { class: 'acts', 'data-mix-pending': '' }, h('button', { class: 'btn pri', 'data-pending-apply': '', disabled: !n, onclick: () => this.applyReview() }, this.reviewParts().length > 1 ? `Apply ${n === this.reviewParts().length ? 'all' : n + ' selected'}` : 'Apply'), h('button', { class: 'btn', 'data-pending-discard': '', onclick: () => this.discardReview() }, this.reviewParts().length > 1 ? 'Discard all' : 'Discard'))); }
    el.replaceChildren(...kids.flat(3).filter(Boolean)); el.scrollTop = keep;
  }
  // one line of a previewed change, in the words of the page (shared by the review and the pending card)
  changeLine(c, mx) { const h = this.ui.h, mem = c.memberId ? (mx.after.members || []).find((k) => k.id === c.memberId) : null, who = mem ? shortName(mem.plantName) + ' · ' : c.memberId ? c.memberId.toUpperCase() + ' ' : '', share = /coverShare/i.test(String(c.what)) && typeof c.to === 'number', nm = (id) => { const x = this.store.plant(id), k = (mx.after.members || []).find((q) => q.plantId === id); return x ? shortName(x.name) : k ? shortName(k.plantName) : id; };
    const val = (q) => (share && typeof q === 'number' ? Math.round(q * 100) + ' %' : q && typeof q === 'object' && q.kind && typeof q.valueM === 'number' ? `${q.valueM} m ${q.kind === 'edge_gap_m' ? 'between plants' : 'centre to centre'}` : typeof q === 'number' ? String(q) : q === null || q === undefined ? 'not set' : JSON.stringify(q));
    if (c.what === 'placement.pattern') return h('li', { 'data-pending-arrangement': c.to }, `Arrangement: ${arrangementLabel(c.from)} → ${arrangementLabel(c.to)} (plants and proportions are kept)`);
    if (c.what === 'placement.memberOrder') return h('li', {}, `Order of the plants: ${c.to ? (c.to.kind === 'explicit' ? 'a set repeating order' : 'each as often as its share, spread evenly') : 'not set'}${c.why ? ' (' + c.why + ')' : ''}`);
    if (c.what === 'placement.pointPattern') return h('li', {}, `Point grid: ${c.to ? `${c.to.layout}, ${c.to.spacingM} m between points` : 'not set'}`);
    if (c.what === 'roles') return h('li', {}, c.added ? `Adds the role “${c.added}” (${c.required ? 'required' : 'optional'})` : 'The roles of the mix change');
    if (c.what === 'plant') return h('li', {}, `${nm(c.from)} → ${nm(c.to)}`);
    if (c.what === 'added') return h('li', {}, `Adds ${nm(c.to)}`);
    if (c.what === 'removed') return h('li', {}, `Removes ${c.from ? nm(c.from) : who}`);
    if (c.what === 'claimRefs' || c.what === 'nicheRules') return h('li', {}, `${who}${c.what === 'claimRefs' ? 'records it leans on' : 'tolerances compared with the site'}: read again${c.why ? ' (' + c.why + ')' : ''}`);
    const label = { radiusM: 'radius (m)', heightM: 'height (m)', spacing: 'spacing', clusterRadiusM: 'cluster radius (m)', weight: 'share of the count', name: 'name', role: 'role' }[c.what] || c.what;
    return h('li', {}, `${who}${share ? 'ground share' : label}${c.to !== undefined ? ': ' + val(c.from) + ' → ' + val(c.to) : ''}${c.why ? ' (' + c.why + ')' : ''}`); }
  // OFFLINE DEMO: a listed test input goes through the same engine path a model's answer would take. Labelled everywhere.
  async runDemo(intentId, proposalId = null) {
    if (!this.ready) return null; const s = this.s, st = this.ST ? this.ST.fixtures.find((x) => x.id === intentId) : null, f = st || (this.demo && this.FIX ? this.FIX.fixtures.find((x) => x.id === intentId) : null); if (!f) return null;
    try { await s.ask(f.text, { adapter: fixtureAdapter(st ? this.ST.fixtures : this.FIX.fixtures, st ? 'starter-mixes' : 'mix-intent-fixtures') });
      const P = !st && proposalId ? this.PFIX.fixtures.find((x) => x.id === proposalId) : null;
      if (st) s.submitProposals(JSON.parse(JSON.stringify(st.submission)), { source: 'starter-mixes#' + st.id, label: this.ST.label });
      else if (P) s.submitProposals(JSON.parse(JSON.stringify(P.submission)), { source: 'mix-proposal-fixtures#' + P.id }); else s.propose();
      this.demoRun = { intentId, proposalId: P ? P.id : null }; if (this.view === 'focus') { s.openMixId = null; s.memberId = null; } this.view = 'board'; this.ui.ai.drafts.mix.text = ''; s.setDraft(''); this.note = null;
    } catch (e) { if (!(e instanceof MixError)) throw e; this.note = { kind: 'warn', text: (e.detail && e.detail.errors ? e.detail.errors.slice(0, 2).map((x) => x.message).join(' · ') : e.message) }; if (this.view === 'site') { this.ui.ai.note = this.note.text; this.ui.ai.noteKind = 'warn'; } }
    this.ui.refresh(); return this.demoRun;
  }
  // ---- composing by hand: plants found in the knowledge, a role and a share each
  async candidates() { const s = this.s; if (!s.intent) await s.ask(''); const R = s.retrieveNow({ maxCandidates: 40 }); return [...R.matched, ...R.pool].map((c) => ({ plantId: c.plantId, name: c.name, form: c.growthForm, regional: c.regional.level, site: c.site ? c.site.note : null, mismatch: c.site ? c.site.mismatchShare : null })); }
  search(q) { const st = this.store, out = [], seen = new Set(), add = (id, how) => { const p = st.plant(id); if (!p || seen.has(p.id)) return; seen.add(p.id); const ev = regionalEvidence(plantFacts(st, p.id, this.engine.region)); out.push({ plantId: p.id, name: p.name, form: p.growthForm, regional: ev.level, supports: ev.supports, how }); };
    const r = st.resolve(q); for (const id of r.matches || []) add(id, r.status === 'ambiguous' ? 'one of several with this name' : 'name'); for (const id of r.related || []) add(id, 'a selection of it'); for (const h of st.search(q, { limit: 12 }).hits.filter((x) => x.where.includes('name'))) add(h.plantId, 'name contains the words');
    return { q, status: r.status, note: r.note || null, rows: out.slice(0, 10) }; }
  createManual() { const M = this.manual; if (!M) return; const made = this.act(() => this.s.create({ name: M.name || 'My mix', members: M.members.map((x) => ({ plant: { id: x.plantId }, role: x.role || 'Member', weight: Number(x.share) > 0 ? Number(x.share) : 1 })) }), 'Mix made by hand and added to My Palette.'); if (made) { this.manual = null; this.open(made.id, 'palette'); } }
  exportPalette() { const doc = this.s.exportPalette(), chk = this.s.check(doc), blob = new Blob([JSON.stringify(doc, null, 1)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `mix-palette-${this.engine.region.siteId}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); this.lastExport = { bytes: blob.size, mixes: doc.palette.length, schemaVersion: doc.schemaVersion, ok: chk.ok, warnings: chk.warnings.length }; this.note = { kind: chk.ok ? 'info' : 'warn', text: chk.ok ? `Palette exported (${doc.palette.length} mix(es), contract ${doc.schemaVersion}). It holds your own additions to the knowledge: keep it local.` : 'Exported, but the file check reports: ' + chk.errors.slice(0, 2).join(' · ') }; this.ui.refresh(); return doc; }
  importPalette(text) { this.act(() => { const r = this.s.importPalette(JSON.parse(text), { mode: 'merge' }); if (this.view === 'focus') { this.s.openMixId = null; this.s.memberId = null; } this.view = 'palette'; return r; }, 'Palette file read. Its mixes were added to yours.'); }

  // ================================================================ THE PAGE OF THE STAGE (final visual: the confirmed prototype's layout)
  // Stage 03 has no left panel and does not use the workspace's inspector: the stage draws its own page.
  renderPanel(el) { el.hidden = true; el.replaceChildren(); }
  renderInspector(el) { el.hidden = true; el.replaceChildren(); }
  // top bar (stages), step tabs with the design scope, "This place" on Intention, and the no-bed state
  renderChrome() {
    const ui = this.ui, h = ui.h, on = ui.S.step === 'mix'; this.chrome.hidden = !on; if (!on) { this.place.hidden = true; this.emptyEl.hidden = true; this.composeLink.hidden = true; this.earlierLink.hidden = true; ui.app.dataset.mixempty = ''; return; }
    const s = this.s, ready = this.ready, ctx = ready ? s.context() : null, ok = !!(ctx && ctx.ok), mine = ready ? s.palette.length : 0, nP = ready ? s.proposals.length : 0, openId = ready ? (s.openMixId || (this.lastOpen && s.mix(this.lastOpen) ? this.lastOpen : null)) : null, live = ui.provider.describe().live;
    const top = h('header', { class: 'top' }, h('div', { class: 'brand' }, 'PLANTING INTELLIGENCE', h('small', {}, 'UBC MAIN MALL · WORKING DESIGN')),
      h('nav', { class: 'workflow', 'aria-label': 'Project stages' }, h('button', { 'data-flow': 'site', onclick: () => ui.setStage('site') }, '01 Site Setup'), h('button', { 'data-flow': 'spatial', onclick: () => ui.setStage('spatial') }, '02 Spatial Design'), h('span', { class: 'active', 'aria-current': 'step' }, '03 Intention & Mix'), h('button', { 'data-flow': 'composition', onclick: () => ui.setStage('composition') }, '04 Composition')),
      h('div', { class: 'preview-label' }, live ? 'DEVELOPMENT PREVIEW' : 'DEVELOPMENT PREVIEW · AI OFFLINE'));
    const step = (id, n, label, enabled, extra = {}) => h('button', { class: 'step' + (this.view === id ? ' on' : ''), 'data-mix-step': id, 'aria-current': this.view === id ? 'step' : null, disabled: !enabled, onclick: () => this.go(id), ...extra }, h('b', {}, '0' + n), label);
    const stale = this.stale ? this.stale.filter((x) => x.stale).length : 0, can = ready && s.undoStack.length > 0, canRe = ready && s.redoStack.length > 0;
    const tools = [stale ? h('button', { class: 'link warn', 'data-mix-stale': '', title: 'Checked against an earlier state of the design. Open one in My Palette to re-check it.', onclick: () => this.go('palette') }, `${stale} mix${stale === 1 ? '' : 'es'} to re-check`) : null,
      h('button', { class: 'link', 'data-mix-undo': '', hidden: !can, title: can ? `Undo: ${s.undoStack[s.undoStack.length - 1].label}` : '', onclick: () => this.undo() }, 'Undo'), h('button', { class: 'link', 'data-mix-redo': '', hidden: !canRe, onclick: () => this.redo() }, 'Redo')];
    let side;
    if (!ok) side = h('div', { class: 'scope' });
    else if (this.view === 'palette') side = h('div', { class: 'scope' }, tools, h('span', {}, `${mine} saved mix${mine === 1 ? '' : 'es'}`));
    else { const opts = s.scopeOptions(), cur = JSON.stringify(s.scope);
      side = h('div', { class: 'scope' }, tools, this.carried ? h('span', { 'data-mix-carried': '', title: this.carried }, 'carried over') : null, h('span', {}, 'Design scope'),
        h('select', { 'data-mix-scope': '', 'aria-label': 'Design scope', onchange: (e) => this.setScope(JSON.parse(e.target.value)) }, opts.map((o) => { const v = JSON.stringify(o.scope), op = h('option', { value: v }, `${o.label} · ${m2(o.areaM2)} m²`); if (v === cur) op.selected = true; return op; }))); }
    const sub = h('div', { class: 'sub' }, h('nav', { class: 'steps', 'data-mix-steps': '', 'aria-label': 'Steps of this stage' }, step('site', 1, 'Intention', true), step('board', 2, 'Discover', nP > 0, { 'data-mix-board': '' }), step('focus', 3, 'Customize', !!openId), step('palette', 4, 'My Palette' + (mine ? ` · ${mine}` : ''), ok)), side);
    this.chrome.replaceChildren(top, sub);
    // test inputs of the development harness: only with ?demo=fixtures
    if (this.demo && this.FIX && ok) put(this.chrome, h('details', { id: 'mixdev', 'data-mix-demo': '' }, h('summary', {}, 'Test inputs (development)'), this.FIX.fixtures.slice(0, 6).map((f) => h('button', { 'data-demo-draft': f.id, title: 'Puts this test input into the bar. Nothing runs until you press Run.', onclick: () => { this.typed(f.text); ui.focusAi(); } }, f.text)),
      this.demoRun || s.intent ? h('div', { class: 'rowx' }, h('button', { 'data-demo-prototype': '', disabled: !s.intent || !s.intent.originalText, onclick: () => this.act(() => { s.propose(); this.view = 'board'; }) }, 'offline prototype'), this.PFIX.fixtures.map((p) => h('button', { 'data-demo-proposal': p.id, title: p.what, onclick: () => this.runDemo(p.intentFixture, p.id) }, p.id))) : null));
    // no bed, loading, or an error: one card, nothing else
    const none = !ok; ui.app.dataset.mixempty = none ? '1' : ''; this.emptyEl.hidden = !none;
    if (none) this.emptyEl.replaceChildren(...(this.error ? [h('h2', {}, 'The knowledge could not be loaded'), h('p', { 'data-mix-error': '' }, this.error)] : !ready ? [h('p', { 'data-mix-loading': '' }, 'Reading the knowledge…')]
      : ctx.empty ? [h('h2', { 'data-mix-empty': '' }, 'Draw a planting bed first'), h('p', {}, 'A mix is made for a bed. Beds are drawn in Spatial Design.'), h('button', { class: 'primary', 'data-return-spatial': '', onclick: () => ui.setStep('beds') }, 'Go to Spatial Design')] : [h('p', {}, ctx.message)]));
    // THIS PLACE: the real conditions of the scope, opened when wanted (Intention)
    this.place.hidden = !ok; if (ok) this.place.replaceChildren(this.placeCard(ctx));
    const hero = ok && this.view === 'site'; this.composeLink.hidden = !hero;
    if (hero) { const key = this.fitTick + '|' + JSON.stringify(s.scope) + '|' + (this.placeOpen ? 1 : 0); if (key !== this.fitKey) { this.fitKey = key; setTimeout(() => this.fitBeds(), 80); } }
    const earlier = hero && !s.intent && s.intents.length ? s.intents[s.intents.length - 1] : null; this.earlierLink.hidden = !(earlier && earlier.originalText);
    if (earlier && earlier.originalText) { this.earlierLink.replaceChildren(h('b', {}, 'Your last request'), ' · “' + earlier.originalText + '”'); this.earlierLink.onclick = () => { this.typed(earlier.originalText); ui.focusAi(); }; }
  }
  placeCard(c) {
    const h = this.ui.h, R = this.engine.region, F = c.fields, sun = F.sunHours, H = R.hardiness, tot = c.areaM2 || 1, wet = F.soilMoisture, moistKnown = wet.knownAreaM2 > 0;
    const bar = (parts) => h('div', { class: 'bar' }, parts.filter((x) => x[1] > 0).map(([label, a, tone]) => h('i', { style: `width:${(a / tot) * 100}%;background:${tone}`, title: `${label}: ${m2(a)} m²` })));
    const SUN = ['#c9d2bb', '#d0cfae', '#d7b76a', '#d2a850'], WET = { dry: '#e3dcc0', average: '#d4dcc8', moist: '#b9cdc4', wet: '#9cbcc0' };
    const d = h('details', { class: 'site-info', 'data-site-context': '', open: !!this.placeOpen }, h('summary', {}, 'This place'),
      h('div', { class: 'metric', 'data-site-region': '' }, h('span', { class: 'minor' }, R.label)),
      h('div', { class: 'metric' }, 'Direct sun', bar(sun.bins.map((b, i) => [`${b.from}–${b.to} h`, b.areaM2, SUN[Math.min(i, SUN.length - 1)]])), h('span', { class: 'minor' }, sun.bins.filter((b) => b.areaM2 > 0).map((b) => `${b.from}–${b.to} h · ${m2(b.areaM2)} m²`).join(' / '))),
      h('div', { class: 'metric' }, 'Under a tree crown ', bar([['under a crown', F.underCrown.values.under, '#a8bd9c'], ['open sky', Math.max(0, tot - F.underCrown.values.under), '#edf0e9']]), h('span', { class: 'minor' }, `${m2(F.underCrown.values.under)} m²`)),
      h('div', { class: 'metric' }, 'Soil moisture', moistKnown ? bar(Object.entries(wet.values).map(([k, a]) => [k, a, WET[k] || '#d4dcc8'])) : null, h('span', { class: 'minor' }, moistKnown ? Object.entries(wet.values).filter(([, a]) => a > 0).map(([k, a]) => `${k} · ${m2(a)} m²`).join(' / ') + (c.scenario.assumption ? ' · assumed demo value' : '') : 'unknown')),
      h('details', { class: 'more', 'data-site-more': '' }, h('summary', {}, 'About these values'),
        h('div', { class: 'note' }, `Soil pH ${F.soilPH.knownAreaM2 > 0 ? F.soilPH.min + '–' + F.soilPH.max : 'unknown'} · drainage ${F.drainage.knownAreaM2 > 0 ? Object.keys(F.drainage.values).join(', ') : 'unknown'} · scenario ${c.scenario.id}${c.scenario.assumption ? ' (assumed values)' : ''}`),
        c.hypothetical.map((x) => h('div', { class: 'note warn', 'data-hypothetical': x.what }, x.note)), h('div', { class: 'note' }, c.sun.meaning),
        H ? h('div', { class: 'note', 'data-site-hardiness': '' }, `Hardiness on record: USDA approach ${H.usda.compared.zone} (${H.usda.compared.period}) · Canadian ${H.canadian.compared.zone} (${H.canadian.compared.period}). Two systems, never converted; read from Natural Resources Canada's maps on ${H.accessed}; provisional.`) : null));
    d.addEventListener('toggle', () => { if (this.placeOpen !== d.open) { this.placeOpen = d.open; this.fitKey = null; setTimeout(() => this.fitBeds(), 80); } }); return d;
  }

  // ================================================================ BOTTOM · the same command bar, about the scope, the mix or the member
  renderBar(A, el) {
    const ui = this.ui, h = ui.h, pv = ui.provider.describe(), d = A.drafts.mix; el.dataset.step = 'mix'; el.dataset.live = String(pv.live); el.dataset.backend = pv.backend; el.dataset.state = pv.live ? (this.busy ? 'busy' : 'ready') : 'offline';
    A.status.replaceChildren(h('i', { class: 'dot ' + pv.state }), h('b', {}, 'Claude'), h('span', { 'data-ai-label': '' }, this.demo && !pv.live ? 'AI not enabled · offline demo' : this.busy ? (this.progress ? (this.progress.phase === 'tools' ? `Reading and checking · request ${this.progress.round} of ${this.progress.of}` : `Thinking · request ${this.progress.round} of ${this.progress.of}`) : 'Working…') : pv.label)); A.status.setAttribute('aria-expanded', String(!!A.info)); A.status.title = pv.detail || pv.label;
    A.infoEl.hidden = !A.info; if (A.info) A.infoEl.replaceChildren(h('p', { 'data-ai-detail': '' }, pv.detail || pv.label), h('p', { class: 'sm' }, pv.backend === 'fixture' ? 'Scripted test fixture of the local harness: no model is involved and nothing leaves this computer. What it hands in is checked by the engine like anything else.' : pv.live ? 'When you send, your words and a summary of the scope go to this project’s local server, which passes them to the model. What comes back is a proposal or a preview: nothing is kept or applied without you.' : this.demo ? 'Offline demo: listed test inputs only, run through the real engine. Nothing is sent anywhere and nothing here is AI output.' : 'Claude is not connected in this preview: nothing you type, select or open is sent anywhere. The starting points are examples written by hand; mixes can also be composed and edited by hand.'));
    A.prop.hidden = true; A.pin.hidden = true; A.hist.hidden = true; A.histBtn.hidden = true;
    if (!this.ready) { A.chips.replaceChildren(h('span', { class: 'chip step', 'data-chip': 'step' }, 'Intention & Mix')); A.q.textContent = this.error ? 'The knowledge could not be loaded.' : 'Reading the knowledge…'; A.q.hidden = false; A.sugs.hidden = true; A.sendBtn.disabled = true; A.keepBtn.hidden = true; return; }
    const s = this.s, b = s.bar(), ds = s.draftState(), moved = !!(ds && d.text.trim() && !ds.onCurrentTarget);
    el.dataset.level = b.level; el.dataset.target = JSON.stringify([b.target.level, b.target.mixId, b.target.memberId]);
    const out = [h('span', { class: 'chip step', 'data-chip': 'step' }, 'Intention & Mix')];
    for (const c of b.chips) out.push(h('span', { class: 'chip ' + c.kind, 'data-chip': c.kind, title: c.label }, h('span', { class: 'ct' }, (c.kind === 'member' ? shortName(String(c.label).split(' · ').slice(1).join(' · ') || c.label) : c.kind === 'mix' ? shortName(c.label) : c.label) + (c.kind === 'scope' && c.areaM2 ? ` · ${m2(c.areaM2)} m²` : '')), c.kind === 'member' ? h('button', { class: 'cx', 'aria-label': 'Back to the mix', onclick: () => this.select(null) }, icon('x')) : c.kind === 'mix' ? h('button', { class: 'cx', 'aria-label': 'Back to all mixes', onclick: () => { s.memberId = null; this.back(); } }, icon('x')) : null));
    if (this.view === 'site' && b.level !== 'empty') out.push(h('span', { class: 'chip region', 'data-chip': 'region', title: this.engine.region.label }, h('span', { class: 'ct' }, this.engine.region.label.split(' · ').slice(0, 2).join(' · '))));
    A.chips.replaceChildren(...out);
    A.pin.hidden = !moved; if (moved) A.pin.replaceChildren(h('span', { 'data-ai-pinned': '' }, 'This draft was written about something else.'), h('button', { class: 'link', 'data-ai-retarget': '', onclick: () => { s.retargetDraft(); ui.refresh(); } }, 'Use it here'), h('button', { class: 'link', 'data-ai-clear': '', onclick: () => this.typed('') }, 'Clear draft'));
    const hero = this.view === 'site' && b.level !== 'empty'; el.dataset.hero = String(hero);
    const open = A.focused || !!d.text.trim() || hero || b.level === 'empty'; el.dataset.open = String(open); A.q.hidden = !open; A.sugs.hidden = !open || moved;
    A.q.textContent = hero ? 'What would you like to grow here?' : b.level === 'empty' ? b.question : ''; if (!hero && b.level !== 'empty') A.q.hidden = true;
    // starts of a sentence fill the draft and send nothing; the routes by hand come first while no model is connected
    const starts = b.level === 'empty' || b.level === 'site' || b.level === 'proposals' ? [] : b.level === 'mix' ? ['More of … and less of …', 'Add a plant that …'] : ['Replace this plant with …', 'In my projects this plant …'];
    const hand = [];
    // examples: one press shows whole mixes for the scope. Hand-authored; nothing is sent anywhere.
    const starters = hero && this.ST ? this.ST.fixtures : [];
    A.sugs.replaceChildren(...(starters.length ? [h('span', { class: 'suglabel' }, pv.live ? 'Or explore an example' : 'Explore an example while AI is offline')] : []),
      ...starters.map((f) => { const b2 = h('button', { class: 'sug example', 'data-starter': f.id, title: f.text, onclick: () => this.runDemo(f.id) }); b2.innerHTML = specimenOfForm(f.form || 'Perennial'); b2.append(h('span', {}, h('strong', {}, f.title), h('small', {}, f.hint))); return b2; }),
      ...hand.map(([t, fn]) => h('button', { class: 'sug hand', 'data-manual': t, onclick: fn }, t)), ...(hand.length && starts.length ? [h('span', { class: 'sep', 'aria-hidden': 'true' })] : []), ...starts.map((t) => h('button', { class: 'sug', 'data-suggest': t, title: 'Puts this into the box for you to edit. Nothing is sent.', onclick: () => { this.typed(t); ui.focusAi(); } }, t)));
    if (A.input.value !== d.text) A.input.value = d.text; A.input.disabled = false; A.input.placeholder = b.level === 'empty' ? 'Draw a bed in Spatial Design first' : hero ? 'Describe your planting preferences…' : b.level === 'site' || b.level === 'proposals' ? 'Describe a different planting direction…' : b.level === 'mix' ? 'Replace a plant or describe a change…' : b.placeholder;
    const has = !!d.text.trim(), fx = has ? this.demoFixture(d.text) : null;
    A.sendBtn.textContent = pv.live ? (pv.backend === 'fixture' ? 'Run fixture' : 'Send') : fx && this.starter(d.text) ? 'Show mixes' : this.demo ? 'Run demo input' : 'Send'; A.sendBtn.disabled = pv.live ? (!has || !!this.busy || !!pv.exhausted) : !fx; A.sendBtn.dataset.demo = String(!pv.live && !!fx);
    A.sendBtn.title = pv.live ? (pv.backend === 'fixture' ? 'Runs the scripted test fixture. Not AI.' : pv.exhausted ? 'The budget of the local server is used up. Nothing is sent.' : 'Sends your words and the context of this stage to the local server, which asks the model.') : this.demo ? (fx ? 'Runs this listed test input through the engine. Not AI.' : 'The offline demo only knows its listed test inputs.') : 'AI is not enabled. Nothing is sent; the text stays here as a draft.';
    // while a request runs, Stop stands beside Send
    A.keepBtn.hidden = true; this.stopBtn.hidden = !(this.busy && pv.live);
    A.msg.hidden = !A.note; A.msg.textContent = A.note || ''; A.msg.dataset.kind = A.noteKind || 'info';
    // the board scrolls clear of the bar, however tall a note makes it
    requestAnimationFrame(() => { const hgt = Math.round(el.getBoundingClientRect().height); if (hgt) ui.app.style.setProperty('--mixbar-h', hgt + 'px'); });
    // what the local server has spent and may still spend, and the switch that stops it (only where there is a local server)
    if (A.info && pv.backend === 'local') { const B = pv.budget, hl = ui.provider.health || {};
      put(A.infoEl, B ? h('p', { class: 'sm', 'data-ai-budget': B.exhausted ? 'exhausted' : 'open' }, `Used on this computer since ${String(B.since || '').slice(0, 10)}: ${B.usedRequests} of ${B.maxRequests} requests, about US$ ${Number(B.usedUsd).toFixed(2)} of ${Number(B.maxUsd).toFixed(2)}.${B.exhausted ? ' The limit is reached: nothing more is sent until its owner raises it.' : ''}`) : null,
        hl.model ? h('p', { class: 'sm', 'data-ai-model': '' }, `Model: ${hl.modelSeen || hl.model}${hl.modelVerified ? '' : ' (not yet confirmed by a reply)'} · at most ${mixLimits(ui.provider).rounds} requests for one of your messages.`) : null,
        hl.liveEnabled ? h('p', { class: 'sm' }, h('button', { class: 'link', 'data-ai-pause': pv.paused ? 'resume' : 'pause', onclick: async () => { try { await ui.provider.control(pv.paused ? 'resume' : 'pause'); } catch (e) { A.note = e.message; A.noteKind = 'warn'; } ui.refresh(); } }, pv.paused ? 'Resume AI' : 'Pause AI'), pv.paused ? ' Paused: nothing is sent.' : ' Pausing stops every request at once; nothing else changes.') : null); }
  }

  // ================================================================ DISCOVER · CUSTOMIZE · MY PALETTE
  renderBoard() {
    const ui = this.ui, h = ui.h, el = this.board; ui.app.dataset.mixview = ui.S.step === 'mix' ? this.view : ''; this.renderChrome(); this.renderReview();
    const show = ui.S.step === 'mix' && this.ready && this.view !== 'site' && this.s.context().ok;
    el.hidden = !show; if (!show) { el.replaceChildren(); return; }
    el.dataset.view = this.view; const s = this.s, keep = el.firstChild ? el.firstChild.scrollTop : 0, was = el.dataset.key, key = this.view + '|' + (s.openMixId || '') + '|' + this.tab + '|' + (this.manual ? 'm' : '');
    const root = h('div', { class: 'content' });
    if (this.view === 'board') this.boardView(root); else if (this.view === 'palette') this.paletteView(root); else this.focusView(root);
    el.replaceChildren(root); el.dataset.key = key; root.scrollTop = was === key ? keep : 0;
  }
  noteEl() { const h = this.ui.h; return this.note ? h('p', { class: 'hint ' + (this.note.kind === 'warn' ? 'warn' : 'ok'), 'data-mix-note': this.note.code || '', role: 'status' }, this.note.text) : null; }
  // what the drawings need of a mix: its members with form, height, share and a recorded flower colour
  sceneMembers(V) { const sea = new Map(V.season.rows.map((r) => [r.id, r])); return V.composition.members.map((x) => { const r = sea.get(x.id) || {}; return { id: x.id, name: x.commonName || shortName(x.name), latin: x.name, plantId: x.plantId, growthForm: x.growthForm, heightM: x.heightM, radiusM: x.radiusM, share: shareOf(x), role: x.role, evergreen: r.evergreen, flowerColours: r.flowerColours, flowering: r.flowering || null }; }); }
  model(m) { const V = this.s.views(m.id), ms = this.sceneMembers(V); return { V, ms, M: sceneModel(ms, { arrangement: arrOf(m), order: memberOrderOf(m) }) }; }
  // the arrangement of a mix as one small line: on a Discover card, on a palette card
  arrName(m) { return this.ui.h('div', { class: 'arrangement-name' + (arrKnown(m) ? '' : ' warn'), 'data-arrangement': arrOf(m), title: arrKnown(m) ? ARRANGEMENT_INPUT[arrOf(m)] + ' in Composition' : 'This arrangement cannot be placed: choose one in Customize' }, arrangementLabel(arrOf(m))); }
  // where a mix is meant for, and how it stands on this scope: the short line under a card
  fitLine(m) {
    const h = this.ui.h, v = m.validation, P = v.premise, S3 = v.suitability, word = (P ? FIT_SHORT[S3.state] : SUIT_WORD[S3.state]) + (S3.personalDraft ? ' · personal draft' : ''), bad = S3.state === 'known_mismatch' || (P && P.met === 'nowhere');
    const target = P ? cap(P.conditions.map((c) => c.label || String(c.field)).join(' and ')) : this.s.context(m.scope).label;
    // a line or a point pattern: the areas of the scope describe the beds, never the line or the points
    if (ARR_FIT[arrOf(m)]) return h('div', { class: 'fit', 'data-card-fit': 'at_placement' }, h('i', {}), h('span', {}, h('strong', {}, target), h('small', {}, ARR_FIT[arrOf(m)] + (S3.state === 'known_mismatch' ? ' · a plant is known not to fit these beds' : ''))));
    return h('div', { class: 'fit' + (bad ? ' warn' : ''), ...(P ? { 'data-card-premise': P.met } : {}) }, h('i', {}), h('span', {}, h('strong', {}, target), h('small', {}, P ? (P.met === 'nowhere' ? 'no such place in this scope' : `${m2(P.areaM2.supported)} m² of this scope is such a place`) + ' · ' : '', h('span', { 'data-suitability': S3.state, title: S3.label }, word))));
  }
  // the rules of a mix on a card, apart from the site: only for mixes a model or a test fixture handed in (drafts to complete)
  rulesLine(m) { if (m.method !== 'live_model' && !(m.method === 'test_fixture' && this.ui.provider.describe().backend === 'fixture')) return null; const h = this.ui.h, v = m.validation, st = rs(m), b = v.ruleBlockers || v.parameterBlockers || v.blockers || [];
    return h('div', { class: 'fit rules' + (st === 'concept' ? ' warn' : ''), 'data-card-rules': st, title: 'About the parameters a placement needs. It says nothing about the site.' }, h('i', {}), h('span', {}, h('strong', {}, st === 'validated_input' ? 'Ready to place' : st === 'provisional' ? 'Ready to place once you confirm' : 'Concept'), h('small', {}, st === 'provisional' ? `${v.assumed.length} proposed value${v.assumed.length === 1 ? '' : 's'} to confirm` : st === 'concept' ? `${b.length} thing${b.length === 1 ? '' : 's'} missing for placement` : 'parameters complete'))); }
  target(m) { const P = m.validation.premise; return P ? cap(P.conditions.map((c) => c.label || String(c.field)).join(' and ')) : this.s.context(m.scope).label; }
  art(M, cls, onopen, order = ['section', 'plan']) { const d = svg(order.map((k) => (k === 'section' ? section(M) : plan(M))).join(''), cls); d.addEventListener('click', onopen); return d; }
  card(m) {
    const h = this.ui.h, s = this.s, { V, M } = this.model(m), inPal = s.palette.includes(m.id), forms = [...new Set(M.ps.map((p) => p.f))];
    return h('article', { class: 'card', 'data-mix-card': m.id, 'data-kind': 'proposal', 'data-method': m.method }, this.art(M, 'art', () => this.open(m.id, 'board')),
      h('div', { class: 'card-body' }, this.arrName(m), h('h2', {}, shortName(m.name)), h('p', {}, m.rationale ? m.rationale.text : METHOD_WORD[m.method] || ''), html(shareBarHtml(M)),
        h('div', { class: 'legend' }, h('span', {}, `${M.ps.length} plant${M.ps.length === 1 ? '' : 's'}`), h('span', {}, '·'), h('span', {}, forms.join(' + '))),
        V.composition.completeness.requiredOpen.length ? h('div', { class: 'fit warn' }, h('i', {}), h('span', {}, 'Still needs: ' + V.composition.completeness.requiredOpen.map((r) => r.name).join(', '))) : null, this.fitLine(m), this.rulesLine(m),
        h('div', { class: 'actions' }, h('button', { 'data-mix-open': m.id, onclick: () => this.open(m.id, 'board') }, 'Customize'), h('button', { class: 'primary', 'data-mix-keep': m.id, disabled: inPal, onclick: () => this.act(() => s.keep(m.id), 'Added to My Palette.') }, inPal ? '✓ In palette' : '+ Palette')),
        !inPal && rs(m) === 'provisional' ? h('button', { class: 'link keepc', 'data-mix-keep-confirm': m.id, title: 'Adds the mix to My Palette and makes the proposed sizes, spacing and shares your own choice, in one press. Site fit is a separate reading and is not changed by this.', onclick: () => this.keepConfirmed(m.id) }, 'Confirm its parameters and add') : null));
  }
  boardView(root) {
    const h = this.ui.h, s = this.s, I = s.proposalInfo, props = s.proposals, src = I && I.submission ? I.submission.source || '' : '', st = /^starter-mixes#/.test(src) && this.ST ? this.ST.fixtures.find((f) => 'starter-mixes#' + f.id === src) : null;
    const title = st ? st.heading : s.intent && s.intent.originalText ? '“' + s.intent.originalText + '”' : 'Mixes for ' + s.context().label, n = props.length;
    const kind = st ? 'hand-authored examples, not AI-generated' : I && I.method === 'deterministic_prototype' ? 'offline prototype composer, a test tool, not AI' : (I && I.label) || '';
    put(root, h('header', { class: 'heading' }, h('div', {}, h('div', { class: 'eyebrow' }, 'Discover'), h('h1', {}, title), h('p', { 'data-mix-proposals': '' }, n ? `${n} ${st ? 'example ' : ''}${n === 1 ? 'mix' : 'mixes'} · ${kind} · side by side, not ranked` : 'No mixes to compare yet.')),
      h('button', { 'data-mix-back': '', onclick: () => this.go('site') }, 'Change intention')), !st && s.intent && s.intent.label ? h('p', { class: 'minor fixn', style: 'margin:-12px 0 18px' }, 'Read as: ' + s.intent.requests.filter((r) => r.from !== 'remembered_preference').map((r) => r.text).join(' · ') + ' — ' + s.intent.label) : null, this.noteEl());
    if (s.restored && n) put(root, h('p', { class: 'hint', 'data-mix-restored': s.restored.what }, 'These are the proposals of your last visit, put back and checked again on the design as it is now. They are still proposals: nothing is in your palette.'));
    else if (s.restored && s.restored.what === 'dropped') put(root, h('p', { class: 'hint warn', 'data-mix-restored': 'dropped' }, 'The proposals of your last visit could not be put back: ' + s.restored.why + '.'));
    if (!n) { put(root, h('div', { class: 'empty' }, h('h2', { style: 'font-weight:500' }, 'Nothing to compare yet'), h('p', {}, 'Describe the planting on the Intention step, or explore one of its examples.'), h('button', { class: 'primary', onclick: () => this.go('site') }, 'Go to Intention'))); return; }
    put(root, h('div', { class: 'cards' }, props.map((m) => this.card(m))), h('p', { class: 'footer-note' }, 'Concept sketches · colours identify the plants · not actual planting positions or quantities.'));
    if (I && I.notProposed && I.notProposed.length) put(root, h('details', { class: 'more' }, h('summary', {}, `Not proposed (${I.notProposed.length})`), h('ul', { class: 'note' }, I.notProposed.map((x) => h('li', {}, h('b', {}, x.name), ': ', x.reason)))));
    if (I && I.leftOut && I.leftOut.length) put(root, h('details', { class: 'more' }, h('summary', {}, `Left out: known not to fit anywhere in this scope (${I.leftOut.length})`), h('ul', { class: 'note' }, I.leftOut.map((x) => h('li', {}, h('b', {}, x.name), ': ', x.reason)))));
  }
  // MY PALETTE: the mixes the designer keeps. What Composition (stage 04, not implemented) will be handed.
  paletteView(root) {
    const h = this.ui.h, s = this.s, mine = s.palette.map((id) => s.mix(id)).filter(Boolean), n = mine.length;
    if (this.manual) { put(root, h('header', { class: 'heading' }, h('div', {}, h('div', { class: 'eyebrow' }, h('button', { class: 'link', 'data-mix-back': '', onclick: () => this.go('palette') }, '← My Palette'), h('span', { class: 'sep' }, '/'), 'Compose'), h('h1', {}, 'Compose a mix by hand'), h('p', {}, 'Plants from the knowledge, a role and a share each. No model is involved.'))), this.noteEl(), this.manualForm()); return; }
    put(root, h('header', { class: 'heading' }, h('div', {}, h('div', { class: 'eyebrow' }, 'My Palette'), h('h1', {}, 'Your planting mixes'), h('p', {}, `${n} saved mix${n === 1 ? '' : 'es'} · not yet placed in beds`)),
      h('div', { class: 'sideactions' }, h('button', { 'data-mix-newmix': '', onclick: () => this.go('site') }, '+ New mix'), h('label', { class: 'file' }, 'Import', h('input', { type: 'file', accept: '.json,application/json', 'data-mix-import': '', onchange: (e) => { const f = e.target.files[0]; if (f) f.text().then((t) => this.importPalette(t)); e.target.value = ''; } })), h('button', { 'data-mix-export': '', disabled: !n, onclick: () => this.exportPalette() }, 'Export'))), this.noteEl());
    if (!n) { put(root, h('div', { class: 'empty', 'data-mix-palette': 'empty' }, h('h2', { style: 'font-weight:500' }, 'No mixes saved yet'), h('p', {}, 'Choose or customize a mix in Discover.'), h('button', { class: 'primary', onclick: () => this.go(s.proposals.length ? 'board' : 'site') }, s.proposals.length ? 'Explore mixes' : 'Start with an intention'))); return; }
    // what Composition will offer follows the palette, not the list of what the system can do
    const ops = ARRANGEMENTS.filter((k) => mine.some((m) => arrOf(m) === k)), other = mine.filter((m) => !arrKnown(m)).length;
    put(root, h('div', { class: 'palette-grid', 'data-mix-palette': '' }, mine.map((m, i) => { const { M } = this.model(m), stale = m.validation.readiness === 'stale';
      return h('article', { class: 'palette-card', 'data-mix-card': m.id, 'data-kind': 'mine', 'data-mix-id': m.id, 'data-method': m.method }, this.art(M, 'art2', () => this.open(m.id, 'palette'), ['plan', 'section']),
        h('div', { class: 'body' }, h('div', { class: 'eyebrow' }, 'Mix ' + String(i + 1).padStart(2, '0')), h('h2', {}, h('button', { class: 'name', onclick: () => this.open(m.id, 'palette') }, shortName(m.name))),
          this.arrName(m), h('div', { class: 'minor' }, `${M.ps.length} plant${M.ps.length === 1 ? '' : 's'} · ${this.target(m)}`, stale ? h('span', { class: 'stt warn', style: 'margin-left:8px' }, 'Re-check') : null), html(shareBarHtml(M)),
          h('div', { class: 'actions' }, h('button', { 'data-mix-open': m.id, onclick: () => this.open(m.id, 'palette') }, 'Customize'), h('span', { class: 'rm' }, h('button', { class: 'link', 'data-mix-dup': m.id, onclick: () => this.act(() => s.duplicate(m.id), 'Copied as a new mix.') }, 'Duplicate'), h('button', { class: 'link', 'data-mix-remove': m.id, title: 'Undo brings it back.', onclick: () => this.act(() => s.remove(m.id), 'Removed from My Palette. Undo brings it back.') }, 'Remove'))))); })),
      h('div', { class: 'next', 'data-mix-next': '', 'data-mix-operations': ops.join(' ') }, h('div', {}, h('strong', {}, 'Next: Composition'), h('div', { class: 'minor' }, ops.length ? `These mixes are applied to your planting beds by: ${ops.map((k) => ARRANGEMENT_LABEL[k]).join(' · ')}. Only what your palette uses is offered there.` : 'Applying these mixes to your planting beds is stage 04.', other ? ` ${other} mix${other === 1 ? ' has' : 'es have'} an arrangement that cannot be placed yet.` : '')), h('button', { class: 'primary', 'data-open-composition': '', onclick: () => ui.setStage('composition') }, 'Open Composition')),
      h('div', { class: 'footer-note' }, 'The swatches are conceptual. Actual planting geometry is supplied in Composition.'));
  }
  // CUSTOMIZE: one mix. Five views of the same mix on the left; the selected plant, or the mix itself, on the right.
  focusView(root) {
    const h = this.ui.h, s = this.s, m = s.mix(s.openMixId); if (!m) { this.view = 'board'; this.ui.app.dataset.mixview = 'board'; this.board.dataset.view = 'board'; return this.boardView(root); }
    const { V, ms, M } = this.model(m), v = m.validation, sel = s.memberId, inPal = s.palette.includes(m.id), stale = v.readiness === 'stale';
    put(root, h('header', { class: 'heading' }, h('div', {}, h('div', { class: 'eyebrow' }, h('button', { class: 'link', ...(sel ? {} : { 'data-mix-back': '' }), 'data-mix-leave': '', onclick: () => { s.memberId = null; this.back(); } }, this.from === 'palette' ? '← My Palette' : '← Discover'), h('span', { class: 'sep' }, '/'), 'Customize'),
      h('h1', { 'data-mix-title': m.id, title: m.name }, shortName(m.name)), h('p', {}, m.rationale ? m.rationale.text : METHOD_WORD[m.method] || '')),
      !inPal ? h('button', { class: 'primary', 'data-mix-keep': m.id, onclick: () => this.act(() => s.keep(m.id), 'Added to My Palette. You can change it now.') }, 'Add to My Palette') : h('button', { 'data-mix-step': 'palette', onclick: () => this.go('palette') }, '✓ In My Palette')), this.noteEl());
    if (stale) put(root, h('p', { class: 'hint warn', 'data-mix-stale-one': '' }, 'Checked against an earlier state of the design: ' + (v.staleReasons || []).join('; ') + '. The composition is kept. ', (v.scopeMissing || []).length ? h('span', {}, 'Its scope no longer exists: choose where it should be checked.', h('select', { 'data-mix-retarget': '', onchange: (e) => { if (e.target.value) this.propose(() => ({ label: 'check this mix on another scope', mixId: m.id, expectRevision: m.revision, edit: { type: 'set_scope', scope: JSON.parse(e.target.value) } })); } }, h('option', { value: '' }, 'Choose a scope…'), s.scopeOptions().map((o) => h('option', { value: JSON.stringify(o.scope) }, o.label)))) : h('button', { class: 'link', 'data-mix-recheck': m.id, onclick: () => this.act(() => { s.revalidate(m.id); this.stale = s.recheck(); }, 'Checked again on the current design. The composition is unchanged.') }, 'Re-check now')));
    const pane = h('div', { class: 'diagram', 'data-mix-pane': this.tab }), pick = (id) => this.select(id === sel ? null : id), P = (id) => M.ps.find((p) => p.id === id);
    const onPick = (e) => { const g = e.target.closest('[data-member]'); if (g) pick(g.dataset.member); };
    if (this.tab === 'composition') this.paneComposition(pane, m, V, ms, M, sel, onPick); else if (this.tab === 'season') this.paneSeason(pane, V, M, sel, pick); else if (this.tab === 'relationships') this.paneRelations(pane, V, M, sel, onPick);
    else if (this.tab === 'conditions') this.paneFit(pane, m, V, sel, pick); else this.paneKnowledge(pane, m, V, ms, sel);
    const side = h('aside', { class: 'inspector mixinsp', 'data-mix-inspector': sel ? 'plant' : 'mix' }); if (this.pending) put(side, this.pendingCard());
    if (sel && m.members.some((k) => k.id === sel)) this.memberInspector(side, m, P(sel), ms.find((x) => x.id === sel), inPal); else this.mixInspector(side, m, inPal);
    put(root, h('div', { class: 'refine' }, h('section', { class: 'mainview' }, h('div', { class: 'tabs', role: 'tablist' }, MIX_TABS.map(([id, label]) => h('button', { role: 'tab', class: this.tab === id ? 'on' : '', 'data-mix-tab': id, 'aria-selected': String(this.tab === id), onclick: () => { this.tab = id; this.edge = null; this.ui.refresh(); } }, label))), pane), side));
  }
  paneComposition(pane, m, V, ms, M, sel, onPick) {
    const h = this.ui.h, inPal = this.s.palette.includes(m.id), C = V.composition, cover = C.members.every((x) => x.proportion && x.proportion.intent === 'cover'), typical = M.ps.filter((p) => p.typical).length;
    const mark = (str) => { const d = svg(str); const sv = d.firstChild; if (sel) { sv.classList.add('dim'); for (const g of sv.querySelectorAll('[data-member]')) if (g.dataset.member === sel) g.classList.add('on'); } d.addEventListener('click', onPick); return d; };
    const members = h('div', { class: 'members' + (M.ps.length > 5 ? ' many' : ''), 'data-mix-members': '' }, M.ps.map((p) => { const x = C.members.find((k) => k.id === p.id);
      return h('button', { class: 'member' + (p.id === sel ? ' selected' : ''), 'data-member': p.id, 'aria-pressed': String(p.id === sel), title: x.name + (x.requested ? ' · asked for' : '') + (x.status !== 'established' ? ' · provisional name' : ''), onclick: () => this.select(p.id === sel ? null : p.id) }, html(specimen(p)), h('strong', {}, p.name), h('small', {}, p.shareKnown ? p.pct + '%' : 'share not set'), p.typical ? h('small', { class: 'typ', title: 'Its height is not on record: drawn at a typical size for its form' }, 'typical form') : null); }));
    // ARRANGEMENT: a property of the mix, changed like everything else here (previewed, then Apply or Discard; Undo takes it back)
    const pat = arrOf(m), known = arrKnown(m), need = arrangementNeeds(m), caps = ARR_CAPS[M.arr], order = memberOrderOf(m), T = (label, edit) => ({ label, mixId: m.id, expectRevision: m.revision, edit });
    const arr = h('div', { class: 'arrangement-row', 'data-mix-arrangement': pat }, h('div', {}, h('strong', {}, 'Arrangement'), h('div', { class: 'arrangement-detail' }, known ? ARRANGEMENT_INPUT[pat] : `“${pat}” has no reader: it is kept as it is and cannot be placed. Choose one to place this mix.`)),
      h('div', { class: 'choices', role: 'group', 'aria-label': 'Arrangement' }, ARRANGEMENTS.map((k) => h('button', { class: pat === k ? 'on' : '', 'data-arr': k, 'aria-pressed': String(pat === k), title: ARRANGEMENT_INPUT[k] + ' in Composition', onclick: () => { if (pat !== k) this.propose(() => T(`arrange as ${ARRANGEMENT_LABEL[k]}`, { type: 'set_placement', patch: { pattern: k } })); } }, ARRANGEMENT_LABEL[k]))));
    const sketch = pat === 'row' ? `Concept form and order along a line · the centreline is drawn in Composition. ${M.ps.length > 1 ? (order ? (order.kind === 'explicit' ? 'The plants repeat in the order set for this mix.' : 'Each plant as often as its share, spread evenly.') : 'The order of the plants is not set yet: drawn by share.') : ''}`
      : pat === 'points' ? `Concept point pattern · the points are generated in the chosen area in Composition. ${M.ps.length > 1 ? (order ? (order.kind === 'explicit' ? 'The plants repeat in the order set for this mix.' : 'Each plant as often as its share, spread evenly.') : 'The order of the plants is not set yet: drawn by share.') : ''}`
      : known ? `Concept form and proportion · representative shapes, not a scaled layout. ${MODE_WORD[M.mode]}, as the proportions suggest.` : 'The plants of the mix, once each. No arrangement is drawn for it.';
    put(pane, arr, h('div', { class: 'largeart' }, h('div', {}, h('div', { class: 'viewcap' }, caps[0]), mark(section(M))), h('div', {}, h('div', { class: 'viewcap' }, caps[1]), mark(plan(M)))),
      h('div', { class: 'note', 'data-arr-note': pat }, sketch + (typical ? ` ${typical} of ${M.ps.length} plants have no height on record and are drawn as a typical form.` : '')),
      known && need.ruleBlockers.length ? h('p', { class: 'hint warn', 'data-arr-missing': '' }, 'Still to decide for this arrangement: ' + need.ruleBlockers.map((b) => b.replace(/ \(placementRules\.[a-zA-Z]+\)/, '')).join('; ') + '. ', inPal ? h('button', { class: 'link', 'data-arr-propose': '', title: 'Proposes each plant as often as its share, spread evenly. Marked provisional until you confirm it.', onclick: () => this.propose(() => this.s.planProvisionalParameters(m.id)) }, 'Propose one') : null) : null,
      html(shareBarHtml(M, { selected: sel })), members,
      h('p', { class: 'minor' }, (cover ? 'Ground-share composition' : 'Plant-count composition') + ' · select a plant to refine it.'),
      C.completeness.requiredOpen.length ? h('p', { class: 'hint warn' }, 'A role this mix requires has no plant yet: ' + C.completeness.requiredOpen.map((r) => r.name).join(', ')) : null,
      C.optionalOpen.length ? h('p', { class: 'minor' }, 'Optional roles left open: ' + C.optionalOpen.map((r) => r.name).join(', ')) : null);
  }
  paneSeason(pane, V, M, sel, pick) {
    const h = this.ui.h, Z = V.season, any = Z.rows.some((r) => r.flowering && r.flowering.some(Boolean));
    const grid = h('div', { class: 'timeline', 'data-mix-season': '' }, h('span', {}), 'J F M A M J J A S O N D'.split(' ').map((x) => h('span', { class: 'month' }, x)));
    for (const r of Z.rows) { const p = M.ps.find((k) => k.id === r.id) || { name: r.name, c: '#c5acbc' };
      put(grid, h('button', { class: 'tn' + (r.id === sel ? ' on' : ''), 'data-member': r.id, title: r.name, onclick: () => pick(r.id) }, p.name), MONTHS.map((mo, i) => h('i', { 'data-m': r.id, class: r.flowering ? (r.flowering[i] ? 'bloom' : '') : 'unk', style: r.flowering && r.flowering[i] ? `background:${p.c}` : null, title: `${mo}: ${r.flowering ? (r.flowering[i] ? 'flowering on record' : 'no record for this month') : 'no month is on record'}` }))); }
    const word = (r) => [r.floweringSeasons ? 'season words: ' + r.floweringSeasons.join(', ') : null, r.floralDisplay === 'inflorescence' ? 'inflorescence' : r.floralDisplay === 'none' ? 'no flower (fern)' : r.flowerColours ? 'flower ' + r.flowerColours.join(', ') : null, r.evergreen === true ? 'evergreen' : r.evergreen === false ? 'deciduous' : null, r.winterStructure ? 'winter: ' + r.winterStructure.map((w) => w.kind.replace(/_/g, ' ')).join(', ') : null].filter(Boolean);
    put(pane, h('div', { class: 'eyebrow' }, 'Seasonal interest'), h('p', { class: 'minor' }, any ? 'A month is filled only where a source gives flowering months. Unknown dates remain unfilled.' : 'No flowering month is on record for these plants. Unknown dates remain unfilled; nothing is assumed.'), grid,
      h('div', { class: 'legend', style: 'margin-top:20px' }, h('span', {}, h('i', { class: 'k bloom' }), 'Flowering on record'), h('span', {}, h('i', { class: 'k' }), 'No record for this month'), h('span', {}, h('i', { class: 'k unk' }), 'No monthly record')),
      h('details', { class: 'more' }, h('summary', {}, 'Other season records'), put(h('dl', { class: 'kvlist' }), Z.rows.map((r) => { const w = word(r), p = M.ps.find((k) => k.id === r.id); return [h('dt', {}, p ? p.name : r.name), h('dd', { class: w.length ? '' : 'unkv' }, w.length ? w.join(' · ') : 'nothing on record')]; })), h('p', { class: 'note' }, Z.note)));
  }
  paneRelations(pane, V, M, sel, onPick) {
    const h = this.ui.h, R = V.relationships, nm = (id) => { const p = M.ps.find((k) => k.id === id); return p ? p.name : id; }, n = R.nodes.length, W = 650, Hh = 255, cx = 325, cy = 125;
    const pos = new Map(R.nodes.map((nd, i) => [nd.id, [cx + Math.cos(i * 2 * Math.PI / n - Math.PI / 2) * (n > 1 ? 210 : 0), cy + Math.sin(i * 2 * Math.PI / n - Math.PI / 2) * (n > 1 ? 96 : 0)]]));
    const RANK = { recorded: 0, derived: 1, design_proposal: 2 }, STY = { recorded: 'stroke="#6f8468" stroke-width="1.5"', derived: 'stroke="#9aa894" stroke-width="1.2" stroke-dasharray="5 4"', design_proposal: 'stroke="#b8a07a" stroke-width="1.2" stroke-dasharray="1.5 4"' };
    const pairs = new Map(); R.edges.forEach((e, i) => { const k = e.memberRefs.slice().sort().join('|'), cur = pairs.get(k); if (!cur || RANK[e.basis] < RANK[cur[0].basis]) pairs.set(k, [e, i]); });
    let g = ''; for (const [e, i] of pairs.values()) { const a = pos.get(e.memberRefs[0]), b = pos.get(e.memberRefs[1]); if (a && b) g += `<path data-edge="${i}" d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" fill="none" ${STY[e.basis] || STY.derived} stroke-linecap="round"${this.edge === i ? '' : ' opacity=".8"'}/>`; }
    for (const nd of R.nodes) { const [x, y] = pos.get(nd.id), p = M.ps.find((k) => k.id === nd.id); g += `<g data-member="${nd.id}"><circle cx="${x}" cy="${y}" r="30" fill="white" stroke="${nd.id === sel ? '#769267' : '#d7dfd1'}"${nd.id === sel ? ' stroke-width="1.6"' : ''}/>${p ? glyph(p, x, y + 23, 35, p.f === 'Groundcover' ? 18 : 39, 1) : ''}<text x="${x}" y="${y + 43}" font-size="10" text-anchor="middle" fill="#53634e">${esc(nm(nd.id))}</text></g>`; }
    const graph = svg(`<svg xmlns="http://www.w3.org/2000/svg" class="relgraph" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Relations among the plants of this mix">${g}</svg>`);
    graph.addEventListener('click', (e) => { const p = e.target.closest('[data-edge]'); if (p) { this.edge = Number(p.dataset.edge); this.ui.refresh(); } else onPick(e); });
    const E = this.edge !== null ? R.edges[this.edge] : null, TITLE = { recorded: 'Recorded', derived: 'Derived from the records', design_proposal: 'Design intent of this mix' }, NOTE = { recorded: 'A source says it: named companions, a shared recipe from another place, or a survey co-listing (a co-mention, not companionship).', derived: 'Computed from comparable records of two plants. A shared tolerance is not compatibility.', design_proposal: 'How this mix sets its plants to each other: its roles, or a relation whoever wrote it intends. A plan, not an observation.' };
    const item = (basis) => { const xs = R.edges.map((e, i) => [e, i]).filter(([e]) => e.basis === basis); return h('div', { class: 'knowledge-item', 'data-rel-basis': basis }, h('strong', {}, `${TITLE[basis]} · ${xs.length}`), h('p', {}, NOTE[basis]),
      xs.length ? h('details', { open: !!(E && E.basis === basis) }, h('summary', {}, 'Show'), h('ul', {}, xs.slice(0, 40).map(([e, i]) => h('li', { class: this.edge === i ? 'on' : '' }, h('button', { 'data-edge-open': String(i), onclick: () => { this.edge = i; this.ui.refresh(); } }, `${nm(e.memberRefs[0])} – ${nm(e.memberRefs[1])}: ${e.kind.replace(/_/g, ' ')}`))))) : null); };
    put(pane, graph, h('div', { class: 'legend' }, h('span', {}, h('i', { class: 'ln' }), 'Recorded'), h('span', {}, h('i', { class: 'ln derived' }), 'Derived'), h('span', {}, h('i', { class: 'ln design_proposal' }), 'Design intent'), h('span', {}, R.edges.length ? 'Select a line or a plant' : 'No relation is recorded or computable between these plants')),
      h('div', { class: 'knowledge-list' }, h('div', { class: 'knowledge-item' + (E ? ' picked' : ''), 'data-rel-detail': '' }, E ? [h('strong', {}, `${nm(E.memberRefs[0])} – ${nm(E.memberRefs[1])} · ${TITLE[E.basis]}`), h('p', {}, E.statement || E.kind), E.caution ? h('p', {}, E.caution) : null, E.method ? h('p', {}, 'How: ' + E.method) : null, E.refs && E.refs.length ? h('p', { class: 'refs' }, 'Records: ' + E.refs.slice(0, 6).join(' · ')) : null] : [h('strong', {}, 'Ecological relationship not verified'), h('p', {}, 'Co-occurrence or shared conditions do not prove biological compatibility. Select a line to see what it rests on.')]),
        item('recorded'), item('derived'), item('design_proposal')));
  }
  // SITE FIT: the real bed x cell fragments of the scope, by what is known about every plant of the mix there
  fitMap(m, sel) {
    const s = this.s, ctx = s.context(m.scope), mem = m.members.filter((x) => !sel || x.id === sel), cov = mem.map((x) => coverageOf(x, ctx, s.cache).per), state = (id) => { let unk = false; for (const per of cov) { const st = per.get(id); if (st === 'not_supported') return 'no'; if (st !== 'supported') unk = true; } return unk ? 'unk' : 'ok'; };
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const ax = (this.ui.ws.grid && this.ui.ws.grid.m && this.ui.ws.grid.m.ax) || { ox: 0, oy: 0, dx: 1, dy: 0 }, uv = ([x, y]) => [(x - ax.ox) * ax.dx + (y - ax.oy) * ax.dy, -(x - ax.ox) * ax.dy + (y - ax.oy) * ax.dx];
    const ring = (g, fn) => { for (const poly of g.coordinates) for (const r of poly) fn(r.map(uv)); }, ext = (g) => ring(g, (r) => { for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
    const beds = s.out.beds, inScope = new Set(ctx.fragments.map((f) => f.bedId)); for (const b of beds) if (inScope.has(b.bedId)) ext(b.geometry); if (!isFinite(x0)) return '';
    const pad = Math.max(1.5, (x1 - x0) * 0.06), W = 520, sc = W / (x1 - x0 + 2 * pad), Hh = Math.max(120, Math.round((y1 - y0 + 2 * pad) * sc)), X = (x) => ((x - x0 + pad) * sc).toFixed(1), Y = (y) => ((y1 - y + pad) * sc).toFixed(1);
    const d = (g) => { let out = ''; ring(g, (r) => { out += 'M' + r.map(([x, y]) => X(x) + ' ' + Y(y)).join('L') + 'Z'; }); return out; }, FILL = { ok: '#a8bd9c', no: '#d9a393', unk: 'url(#fitunk)' };
    let body = '<defs><pattern id="fitunk" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#f3f5f0"/><line x1="0" y1="0" x2="0" y2="5" stroke="#cfd6ca" stroke-width="1.6"/></pattern></defs>';
    for (const b of beds) if (!inScope.has(b.bedId)) body += `<path d="${d(b.geometry)}" fill="#eef1ea" stroke="#d6dcd1" stroke-width=".8" fill-rule="evenodd"/>`;
    for (const f of ctx.fragments) body += `<path d="${d(f.geometry)}" fill="${FILL[state(f.fragmentId)]}" stroke="#fff" stroke-width=".25" fill-rule="evenodd"/>`;
    for (const b of beds) if (inScope.has(b.bedId)) body += `<path d="${d(b.geometry)}" fill="none" stroke="#5f7a57" stroke-width="1.1" fill-rule="evenodd"><title>${esc(b.name)}</title></path>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" class="fitmap" data-fit-map="" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="The beds of the scope by what is known about the fit of ${sel ? 'the selected plant' : 'every plant of this mix'}">${body}</svg>`;
  }
  paneFit(pane, m, V, sel, pick) {
    const h = this.ui.h, K = V.conditions, v = m.validation; if (!K.ok) { put(pane, h('p', { class: 'hint warn' }, K.message)); return; }
    // Two statements, kept apart: the PLACE the mix is meant for (how much of the scope is such a place), and the PLANT FIT
    // (where every plant of the mix is known to fit, where at least one is known not to, and where the records do not say).
    // The map and its three areas are always about the whole mix; one plant is read in the table below.
    const S3 = v.suitability, ctx = this.s.context(m.scope), F = ctx.fields, tot = ctx.areaM2 || 1, A = K.mix.allMembers ? K.mix.allMembers.area : Object.values(K.mix)[0].area;
    const bar = (parts) => h('div', { class: 'bar' }, parts.filter((x) => x[1] > 0).map(([label, a, tone]) => h('i', { style: `width:${(a / tot) * 100}%;background:${tone}`, title: `${label}: ${m2(a)} m²` }))), area = (a) => h('span', { class: 'a3', title: 'fits / known not to fit / unknown, in m²' }, h('i', { class: 'ok', style: `flex:${a.supported}` }), h('i', { class: 'no', style: `flex:${a.notSupported}` }), h('i', { class: 'un', style: `flex:${a.unknown}` }));
    const SUN = ['#c9d2bb', '#d0cfae', '#d7b76a', '#d2a850'], wet = F.soilMoisture, P = K.premise;
    const verdict = A.notSupported > 0.05 && A.supported < 0.05 && A.unknown < 0.05 ? 'At least one plant is known not to fit anywhere in the scope.' : A.notSupported > 0.05 ? `At least one plant is known not to fit on ${m2(A.notSupported)} m².` : A.unknown > 0.05 ? 'No mismatch is known, and the fit is not verified.' : 'Every plant is known to fit across the scope.';
    const ctxOnly = K.spatialInput !== 'area', geoWord = K.spatialInput === 'line' ? 'line' : K.spatialInput === 'points' ? 'points' : 'geometry';
    if (ctxOnly) put(pane, h('p', { class: 'hint', 'data-fit-context': K.spatialInput }, h('b', {}, `${arrangementLabel(arrOf(m))} · bed conditions are context only. `), `The areas below describe the beds of the scope, not the ${geoWord} of this mix. Its fit is checked in Composition, on the actual ${geoWord}.`));
    put(pane, h('div', { class: 'fitlayout' }, h('div', {}, h('div', { class: 'eyebrow' }, ctxOnly ? 'Bed conditions against the plants · context only' : 'Plant fit · all plants of this mix'), html(this.fitMap(m, null)),
        h('div', { class: 'legend' }, h('span', {}, h('i', { class: 'k ok' }), `Every plant known to fit · ${m2(A.supported)} m²`), h('span', {}, h('i', { class: 'k no' }), `A plant known not to fit · ${m2(A.notSupported)} m²`), h('span', {}, h('i', { class: 'k unk' }), `Not known · ${m2(A.unknown)} m²`)),
        h('div', { class: 'hint', 'data-suit': S3.state, style: 'margin:12px 0 0' }, h('b', {}, SUIT_WORD[S3.state] + '. '), ctxOnly ? verdict.replace('across the scope', 'on the beds of the scope').replace('anywhere in the scope', 'anywhere on the beds of the scope') + ` This is not a fit of the ${geoWord}.` : verdict, A.unknown > 0.05 && S3.unknownBecause.length ? ' Not known because: ' + S3.unknownBecause.join(' · ') + '.' : '', S3.provisional ? ' ' + S3.provisional.note : ''),
        h('div', { class: 'note' }, 'The real beds of the scope, by what the plant records say against the site conditions. A comparison, not a placement.')),
      h('div', {}, h('div', { class: 'eyebrow' }, 'Target place'), h('h2', { style: 'font-size:20px;font-weight:500;margin:8px 0' }, this.target(m)),
        h('p', { 'data-premise': P ? P.met : '' }, P ? `${m2(P.areaM2.supported)} m² of this scope are such a place, ${m2(P.areaM2.notSupported)} m² are not.` : `${m2(ctx.areaM2)} m² in this scope.`), h('p', { class: 'minor', style: 'margin-top:-6px' }, 'Where the mix is meant for. It says nothing yet about whether its plants fit there: that is the map.'),
        h('div', { class: 'metric' }, h('b', {}, 'Direct sun'), bar(F.sunHours.bins.map((b, i) => [`${b.from}–${b.to} h`, b.areaM2, SUN[Math.min(i, 3)]])), h('div', { class: 'minor' }, F.sunHours.bins.filter((b) => b.areaM2 > 0).map((b) => `${b.from}–${b.to} h: ${m2(b.areaM2)} m²`).join(' · '))),
        h('div', { class: 'metric' }, h('b', {}, 'Soil moisture'), h('div', { class: 'minor' }, wet.knownAreaM2 > 0 ? Object.entries(wet.values).filter(([, a]) => a > 0).map(([k, a]) => `${k} ${m2(a)} m²`).join(' · ') + (ctx.scenario.assumption ? ' · assumed demo value' : '') : 'unknown')),
        K.hypothetical.map((x) => h('div', { class: 'note warn', style: 'color:#8a5540;margin-bottom:8px', 'data-hypothetical': x.what }, `Assumed, not measured (${x.what}): ${x.note}`)))),
      h('details', { class: 'more' }, h('summary', {}, 'Plant by plant'), h('table', { class: 'cond', 'data-mix-conditions': '' }, h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', {}, 'Compared and fits'), h('th', {}, 'Known not to fit'), h('th', {}, 'Unknown'), h('th', {}, 'Not compared'), h('th', {}, `of ${m2(K.areaM2)} m²`))),
        h('tbody', {}, K.members.map((x) => { const L = x.ledger, R = K.regional && K.regional[x.id]; return h('tr', { 'data-member': x.id, class: x.id === sel ? 'on' : '', onclick: () => pick(x.id) }, h('td', {}, shortName(x.name)), h('td', {}, L.compared.map((c) => `${c.label} ${m2(c.areaM2)}`).join(' · ') || '—'), h('td', { class: L.notSupported.length ? 'bad' : '' }, L.notSupported.map((c) => `${c.label} ${m2(c.areaM2)}`).join(' · ') || '—'), h('td', {}, L.unknown.map((c) => `${c.label} ${m2(c.areaM2)} (${Object.keys(c.because).join('; ')})`).join(' · ') || '—'), h('td', {}, h('small', {}, L.notCompared.map((c) => c.what).join(', '))), h('td', {}, area(x.combined), R && R.regional !== 'supported' ? h('small', { class: 'unkv' }, ' regional applicability unknown') : null)); }))),
        h('table', { class: 'kv' }, h('tbody', {}, Object.values(K.mix).map((x) => h('tr', {}, h('td', {}, x.label), h('td', {}, area(x.area)), h('td', {}, `${m2(x.area.supported)} / ${m2(x.area.notSupported)} / ${m2(x.area.unknown)} m²`))))),
        h('p', { class: 'note' }, K.spatialInput === 'area' ? K.note : K.spatialNote), h('p', { class: 'note' }, `Light is the modelled direct sun of ${K.sun.day} (${K.sun.date}).`)));
  }
  paneKnowledge(pane, m, V, ms, sel) {
    const h = this.ui.h, Sx = V.sources, x = sel ? ms.find((k) => k.id === sel) : null, mem = sel ? m.members.find((k) => k.id === sel) : null, show = sel ? Sx.claims.filter((c) => (c.memberIds || []).includes(sel)) : Sx.claims;
    const F = mem && this.store.plant(mem.plantId) ? plantFacts(this.store, mem.plantId, this.engine.region) : null, rng = (r, u) => (r ? (r.min === r.max ? r.min : `${r.min}–${r.max}`) + ' ' + u : null), U = h('span', { class: 'unkv' }, 'not on record');
    const attrs = F ? put(h('dl', { class: 'kvlist', 'data-plant-attributes': '' }), [['Height', rng(F.heightM, 'm')], ['Spread', rng(F.spreadM, 'm')], ['Light', (F.light || []).map((k) => String(k).replace(/_/g, ' ')).join(', ')], ['Water', (F.water || []).map((k) => String(k).replace(/_/g, ' ')).join(', ')], ['Flowering months', F.floweringMonths ? F.floweringMonths.map((k) => MONTHS[k - 1]).join(' ') : null], ['Leaf', F.evergreen === true ? 'evergreen' : F.evergreen === false ? 'deciduous' : null], ['Regional record', lvl(regionalEvidence(F).level)]].map(([k, val]) => [h('dt', {}, k), h('dd', {}, val || U.cloneNode(true))])) : null;
    const obs = Sx.observations.filter((o) => !mem || !o.plantId || o.plantId === mem.plantId);
    put(pane, h('div', { class: 'eyebrow' }, 'Knowledge for ' + (x ? x.name : 'this mix')), h('div', { class: 'knowledge-list' },
      h('div', { class: 'knowledge-item' }, h('strong', {}, 'Design role'), h('p', {}, x ? `${x.role} in this mix.` : V.composition.roles.map((r) => `${r.role}${r.required ? '' : ' (optional)'}: ${r.members.map((id) => (ms.find((k) => k.id === id) || {}).name).join(', ')}`).join(' · ')), m.rationale ? h('p', {}, `“${m.rationale.text}” — the words of whoever wrote this mix; not checked.`) : null),
      h('div', { class: 'knowledge-item' }, h('strong', {}, 'Plant attributes on record'), attrs || h('p', {}, x ? 'This plant is not in the knowledge base: nothing is known about it yet.' : 'Select a plant to see what the knowledge holds about it. Unknown values stay unknown.')),
      h('div', { class: 'knowledge-item' }, h('strong', {}, 'My experience'), obs.length ? h('ul', { style: 'columns:1' }, obs.map((o) => h('li', {}, o.statement, h('small', {}, ` — yours (${o.scope})`)))) : h('p', {}, 'None yet. Personal observations are kept apart from plant facts; add one from the plant panel.'))),
      h('details', { class: 'more sourcebtn', 'data-mix-records': '', open: !!this.showRecords, ontoggle: (e) => { this.showRecords = e.target.open; } }, h('summary', {}, `View records & sources (${show.length})`),
        h('table', { class: 'src', 'data-mix-sources': '' }, h('thead', {}, h('tr', {}, h('th', {}, 'Plant'), h('th', {}, 'What'), h('th', {}, 'Statement'), h('th', {}, 'Source · place'), h('th', {}, 'Status'))), h('tbody', {}, show.slice(0, 60).map((c) => c.missing ? h('tr', {}, h('td', { colspan: '5' }, c.claimId + ' (missing)')) : h('tr', { class: c.pending ? 'pend' : '' }, h('td', {}, shortName((this.store.plant(c.plantId) || { name: c.plantId }).name)), h('td', {}, c.field.replace(/_/g, ' ')), h('td', {}, c.statement), h('td', {}, c.url ? h('a', { href: c.url, target: '_blank', rel: 'noopener' }, c.sourceId) : c.sourceId, ' · ', (c.place || 'no place').replace('place:', '')), h('td', {}, String(c.evidenceStatus).replace(/_/g, ' ')))))),
        show.length > 60 ? h('p', { class: 'note' }, `${show.length - 60} more records not shown.`) : null,
        Sx.practice.length ? [h('p', { class: 'note' }, 'Other people’s experience (survey respondents; not yours, not a fact about the species):'), h('ul', { class: 'note' }, Sx.practice.filter((p) => !mem || p.plantId === mem.plantId).slice(0, 12).map((p) => h('li', {}, h('b', {}, shortName((this.store.plant(p.plantId) || { name: p.plantId }).name)), ': ', p.statement)))] : null,
        Sx.pending.length ? [h('p', { class: 'note' }, 'Statements waiting for you:'), h('ul', { class: 'note' }, Sx.pending.map((p) => h('li', {}, p.statement, h('small', {}, ' — ' + p.note))))] : null,
        h('p', { class: 'note' }, `${Sx.unverified} of ${Sx.claims.length} records are not verified. Knowledge layers in use: ${Sx.layers.used.map((l) => l.id).join(', ') || 'the public base only'}.`)));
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
  pendingCard() {
    const h = this.ui.h, p = this.pending, pre = p.pre, mx = pre.mix;
    return h('section', { class: 'pending', 'data-mix-pending': '', role: 'alertdialog', 'aria-label': 'Change to confirm' }, h('h3', {}, 'Change to confirm'), h('p', { class: 'lead' }, p.turn.label || 'change'),
      p.turn.resolution ? h('p', { class: 'note' }, `Name: ${p.turn.resolution.status}. ${p.turn.resolution.note || ''}`) : null,
      pre.knowledge ? h('div', { 'data-pending-knowledge': '' }, h('h4', {}, 'Knowledge'), h('ul', {}, pre.knowledge.events.map((e) => h('li', {}, e))), h('p', { class: 'cap' }, 'Added to your own layer of knowledge. The shared base is not changed.')) : null,
      mx ? h('div', { 'data-pending-mix': '' }, h('h4', {}, `Mix · revision ${mx.fromRevision} → ${mx.toRevision}`), h('ul', {}, mx.changed.map((c) => this.changeLine(c, mx))),
        mx.preserved && mx.preserved[0] ? h('p', { class: 'cap' }, 'Kept: ' + mx.preserved[0].kept.join(', ')) : null, mx.unknown && mx.unknown.length ? h('p', { class: 'cap' }, 'Stays unknown: ' + mx.unknown.map((u) => `${u.field} (${u.note})`).join(' · ')) : null,
        h('p', { class: 'cap' }, `Rules of the mix: ${STATE_WORD[mx.after.validation.ruleState || mx.after.validation.placementState]} · ${SUIT_WORD[mx.after.validation.suitability.state]} · other members untouched: ${mx.untouchedMembers.length}`)) : null,
      p.turn.needs ? h('p', { class: 'cap' }, 'Still needed afterwards: ' + p.turn.needs.join('; ')) : null,
      h('div', { class: 'acts' }, h('button', { class: 'btn pri', 'data-pending-apply': '', onclick: () => this.apply() }, 'Apply'), h('button', { class: 'btn', 'data-pending-discard': '', onclick: () => this.discard() }, 'Discard')));
  }
  // the right side of Customize when no plant is selected: the mix itself
  mixInspector(body, m, inPal) {
    const h = this.ui.h, s = this.s, v = m.validation, mid = m.id, rev = m.revision, T = (label, edit) => ({ label, mixId: mid, expectRevision: rev, edit }), det = (key, title, ...kids) => this.det(key, title, kids);
    const rs = v.ruleState || v.placementState, rb = v.ruleBlockers || v.parameterBlockers, geo = v.geometry && v.geometry.state === 'at_assignment';
    const states = h('div', { class: 'sts' }, h('span', { class: 'stt', 'data-placement': v.placementState, 'data-rules': rs, title: PLACEMENT_STATE_LABEL[rs] + ': about the rules of the mix only' + (geo ? '. Its ' + (v.geometry.input === 'line' ? 'line' : 'points') + ' are supplied in Composition.' : '') }, STATE_WORD[rs]), h('span', { class: 'stt' + (v.suitability.state === 'known_mismatch' ? ' warn' : ''), 'data-suitability': v.suitability.state, title: v.suitability.label }, SUIT_WORD[v.suitability.state]));
    put(body, h('div', { class: 'eyebrow' }, 'This mix'), h('h2', {}, shortName(m.name)), h('div', { class: 'minor' }, `${METHOD_WORD[m.method] || m.method} · ${m.members.length} plant${m.members.length === 1 ? '' : 's'}`), states);
    if (!inPal) { put(body, h('p', { class: 'hint', 'data-mix-keep-first': '' }, 'Select a plant to look at it. To change plants or proportions, add this mix to My Palette first.'), h('button', { class: 'primary wide', 'data-mix-keep': m.id, onclick: () => this.act(() => s.keep(m.id), 'Added to My Palette. You can change it now.') }, 'Add to My Palette')); return; }
    put(body, h('p', { class: 'hint' }, 'Select a plant in the drawing or in the row of plants to refine it.'),
      det('mix-add', 'Add a plant', this.addMemberForm(m)),
      det('mix-name', 'Name and roles', h('div', { class: 'row' }, h('input', { type: 'text', 'data-mix-name': '', value: m.name, onchange: (e) => this.propose(() => T('rename the mix', { type: 'rename', name: e.target.value })) })),
        h('ul', { class: 'rolelist', 'data-mix-roles': '' }, (m.roles && m.roles.length ? m.roles : s.views(mid).composition.declaredRoles).map((r) => h('li', {}, h('label', {}, h('input', { type: 'checkbox', checked: !!r.required, 'data-role-required': r.id, onchange: (e) => this.propose(() => T(`${e.target.checked ? 'require' : 'make optional'} the role ${r.name}`, { type: 'set_roles', roles: s.views(mid).composition.declaredRoles.map((x) => ({ id: x.id, name: x.name, required: x.id === r.id ? e.target.checked : !!x.required })) })) }), ' ', r.name), h('small', {}, r.required ? ' required' : ' optional'))))),
      det('mix-ready', `Before Composition${rb.length ? ` (${rb.length})` : ''}`, rb.length ? h('ul', { 'data-mix-blockers': '' }, rb.map((b) => h('li', {}, b))) : h('p', { 'data-mix-rules-ok': '' }, 'Nothing is missing in the rules of this mix.'),
        v.geometry ? h('p', { class: 'minor', 'data-mix-geometry': v.geometry.state }, `${arrangementLabel(arrOf(m))}: in Composition you supply ${v.geometry.needs || 'nothing: this arrangement cannot be placed'}.`, (v.geometry.notes || []).map((n) => h('span', { class: 'gnote' }, ' ' + cap(n) + '.'))) : null,
        v.assumed.length ? h('p', { 'data-mix-provisional': '' }, `${v.assumed.length} value(s) are provisional: proposed, not confirmed by you.`) : null,
        h('div', { class: 'acts' }, h('button', { 'data-mix-provisional-spacing': '', title: 'Plants of one kind touch at their spread; several plants on a line or a pattern follow their shares; a pattern gets a grid from its widest plant. Proposed where the sizes are known; marked provisional.', onclick: () => this.propose(() => s.planProvisionalParameters(mid)) }, arrOf(m) === 'area_fill' ? 'Propose spacing' : 'Propose spacing and order'), h('button', { 'data-mix-confirm': '', disabled: !v.assumed.length, title: 'Everything provisional in this mix becomes your choice, in one step.', onclick: () => this.propose(() => s.planConfirm(mid)) }, 'Confirm all'), h('button', { 'data-mix-refresh': '', title: 'Read every plant again from the knowledge as it is now', onclick: () => this.propose(() => s.planRefresh(mid)) }, 'Read again from the knowledge')),
        (() => { const p = s.placementInput(mid); return p ? h('p', { 'data-reader': p.state, 'data-reader-rules': p.rules.state }, `For Composition: ${PLACEMENT_STATE_LABEL[p.rules.state]}. ${p.rules.blockers.length ? p.rules.blockers.length + ' thing(s) missing in the mix. ' : ''}${p.geometry.blockers.length ? (p.geometry.required === 'line' ? 'Its line is drawn there. ' : 'Its points are set there. ') : ''}No position and no number of plants: those belong to the next stage.`) : null; })()));
  }
  // a fold of the inspector that remembers whether it is open
  det(key, title, kids, open = false) { const h = this.ui.h, d = h('details', { 'data-det': key, open: this.folds[key] === undefined ? open : this.folds[key] }, h('summary', {}, title)); put(d, kids); d.addEventListener('toggle', () => { this.folds[key] = d.open; }); return d; }
  addMemberForm(m) {
    const h = this.ui.h, F = this.find, A = this.addM || (this.addM = { role: '', share: 1 });
    return h('div', { class: 'addm', 'data-mix-add': '' }, h('div', { class: 'row' }, h('input', { type: 'text', 'data-add-find': '', placeholder: 'Plant name…', value: F.q, oninput: (e) => { F.q = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); F.rows = this.search(F.q); this.ui.refresh(); } } }), h('button', { class: 'btn', 'data-add-search': '', onclick: () => { F.rows = this.search(F.q); this.ui.refresh(); } }, 'Find')),
      h('div', { class: 'row' }, h('input', { type: 'text', 'data-add-role': '', placeholder: 'Role', value: A.role, oninput: (e) => { A.role = e.target.value; } }), h('input', { type: 'number', min: '0', step: 'any', 'data-add-share': '', value: A.share, title: 'Share of the number of plants', oninput: (e) => { A.share = e.target.value; } })),
      F.rows ? h('ul', { class: 'found' }, F.rows.rows.length ? F.rows.rows.map((r) => h('li', {}, h('span', {}, r.name), h('small', {}, r.supports ? lvl(r.regional) : 'regional applicability unknown'), h('button', { class: 'link', 'data-add-pick': r.plantId, disabled: m.members.some((x) => x.plantId === r.plantId), onclick: () => this.propose(() => ({ label: `add ${r.name}`, mixId: m.id, expectRevision: m.revision, edit: { type: 'add_member', plant: { id: r.plantId }, role: A.role || 'Added', weight: Number(A.share) > 0 ? Number(A.share) : 1 } })) }, 'Add'))) : h('li', {}, h('small', {}, F.rows.note || 'Nothing found.'))) : null);
  }
  // the right side of Customize: the selected plant
  memberInspector(body, m, p, sm, inPal) {
    const h = this.ui.h, s = this.s, x = m.members.find((k) => k.id === s.memberId), mid = m.id, rev = m.revision, T = (label, edit) => ({ label, mixId: mid, expectRevision: rev, edit }); if (!x || !p) return;
    const info = m.validation.members[x.id] || {}, needs = s.knowledgeNeeds(mid, x.id), cover = !!(x.proportion && x.proportion.intent === 'cover'), basis = (f) => (x.parameterBasis.find((b) => b.field === f) || { kind: 'unknown' }), det = (key, title, kids, open) => this.det(key, title, kids, open);
    put(body, h('div', { class: 'eyebrow', style: 'display:flex;justify-content:space-between' }, 'Selected plant', h('button', { class: 'link', 'data-mix-back': '', title: 'Back to the mix', onclick: () => this.back() }, 'Close')), h('div', { class: 'plantpic' }, html(specimen(p))), h('h2', { 'data-member-name': x.id }, p.name), p.name !== shortName(x.plantName) ? h('div', { class: 'latin' }, x.plantName) : null,
      h('div', { class: 'minor', style: 'margin-top:8px' }, `${p.f} · ${x.role}`), p.typical ? h('div', { class: 'cap' }, 'Height not on record: drawn as a typical form.') : null);
    const details = h('table', { class: 'kv', 'data-member-params': '' }, h('tbody', {}, h('tr', {}, h('td', {}, 'Spread radius'), h('td', {}, x.radiusM === null ? h('span', { class: 'unkv' }, 'not on record') : `${x.radiusM} m`, x.radiusM === null ? null : h('small', {}, ' ' + basis('radiusM').kind.replace(/_/g, ' ')))), h('tr', {}, h('td', {}, 'Height'), h('td', {}, x.heightM === null ? h('span', { class: 'unkv' }, 'not on record') : `${x.heightM} m`, x.heightM === null ? null : h('small', {}, ' ' + basis('heightM').kind.replace(/_/g, ' ')))),
      h('tr', {}, h('td', {}, 'Spacing'), h('td', {}, x.spacing ? `${x.spacing.kind === 'edge_gap_m' ? 'gap between plants' : 'centre to centre'} ${x.spacing.valueM} m` : h('span', { class: 'unkv' }, 'not chosen'), x.spacing ? h('small', {}, ' ' + basis('spacing').kind.replace(/_/g, ' ')) : null)),
      h('tr', {}, h('td', {}, 'Regional record'), h('td', {}, info.regional === 'supported' ? lvl(info.regionalLevel) : h('span', { class: 'unkv' }, 'applicability unknown')))));
    if (!inPal) { put(body, h('div', { class: 'field' }, h('div', { class: 'label' }, h('span', {}, cover ? 'Ground share' : 'Share of plants'), h('strong', {}, p.shareKnown ? p.pct + '%' : 'not set'))), h('p', { class: 'hint', 'data-mix-keep-first': '' }, 'To change this plant or its share, add the mix to My Palette first.'), h('button', { class: 'primary wide', 'data-mix-keep': m.id, onclick: () => this.act(() => s.keep(m.id), 'Added to My Palette. You can change it now.') }, 'Add to My Palette'), det('pl-details', 'Plant details', [details, h('p', {}, 'Its records are under Knowledge.')])); return; }
    // proportion: a slider and a clear percentage; the change is previewed, then applied or discarded (and can be undone)
    const val = h('strong', { id: 'shareval' }, p.shareKnown ? p.pct + '%' : 'not set'), go = h('button', { class: 'wide', 'data-member-share-set': '', hidden: true }, 'Preview this change');
    const range = cover ? h('input', { type: 'range', min: '5', max: '85', step: '1', value: String(p.pct), 'aria-label': 'Ground share in percent', 'data-member-share': '', oninput: (e) => { val.textContent = Math.round(Number(e.target.value)) + '%'; go.hidden = false; } })
      : h('input', { type: 'number', min: '0', step: 'any', value: x.proportion ? x.proportion.value : x.weight, 'aria-label': 'Relative number of plants', 'data-member-share': '', oninput: () => { go.hidden = false; } });
    // a ground share is set as the percentage shown: the plant gets it, the others keep their ratio to each other and fill the rest (one change, previewed whole)
    go.onclick = () => { const n = Number(range.value); if (!cover) { this.propose(() => T(`change the relative number of ${p.name}`, { type: 'set_weight', memberId: x.id, weight: n })); return; }
      const P = Math.round(n) / 100, own = { type: 'set_cover_share', memberId: x.id, coverShare: P }, others = m.members.filter((k) => k.id !== x.id && k.proportion && k.proportion.intent === 'cover' && typeof k.proportion.value === 'number'), sumO = others.reduce((a, k) => a + k.proportion.value, 0);
      const ops = P > 0 && P < 1 && others.length && sumO > 0 ? [own, ...others.map((k) => ({ type: 'set_cover_share', memberId: k.id, coverShare: Math.round((k.proportion.value * (1 - P) / sumO) * 10000) / 10000 }))] : [own];
      this.propose(() => T(`set ${p.name} to ${Math.round(n)} % of the ground` + (ops.length > 1 ? '; the others fill the rest in their ratio' : ''), ops.length > 1 ? { type: 'batch', ops } : own)); };
    put(body, h('div', { class: 'field' }, h('div', { class: 'label' }, h('span', {}, cover ? 'Ground share' : 'Relative number of plants'), val), range, go, cover ? null : h('div', { class: 'cap' }, `Now ${p.pct}% of the plants of this mix.`)));
    const rep = det('pl-replace', 'Replacement options', [h('div', { class: 'row' }, h('input', { type: 'text', 'data-member-replace': '', placeholder: 'A plant by name' }), h('button', { 'data-member-replace-set': '', onclick: (e) => { const t = e.target.previousSibling.value.trim(); if (t) this.propose(() => s.planReplace(mid, x.id, t)); } }, 'Preview')), h('p', {}, 'A plant the knowledge does not hold becomes a provisional name: nothing is assumed about it.')]);
    put(body, h('button', { class: 'wide', 'data-member-replace-open': '', onclick: () => { rep.open = true; const i = rep.querySelector('input'); if (i) i.focus(); } }, 'Replace plant'), rep,
      det('pl-details', 'Plant details', [details,
        x.sizeOptions ? Object.entries(x.sizeOptions).map(([f, opts]) => h('div', { class: 'opts', 'data-size-options': f }, h('p', { style: 'color:#8a5540;flex:1 0 100%' }, `The sources give different ${f === 'radiusM' ? 'spreads' : 'heights'}. None is taken for you. Choose one for this mix:`), opts.map((o) => h('button', { 'data-size-pick': `${f}:${o.sourceId}`, onclick: () => this.propose(() => T(`use the ${f === 'radiusM' ? 'spread' : 'height'} recorded by ${o.sourceId}`, { type: 'set_parameter', memberId: x.id, field: f, value: o[f], refs: [o.claimId], note: `the value recorded by ${o.sourceId}` })) }, `${o.sourceId}: ${o.min === o.max ? o.min : o.min + '–' + o.max} m`)))) : null,
        h('h4', {}, 'Role'), h('div', { class: 'row' }, h('input', { type: 'text', 'data-member-role': '', value: x.role }), h('button', { 'data-member-role-set': '', onclick: (e) => { const t = e.target.previousSibling.value; this.propose(() => T(`role of ${p.name}`, { type: 'set_role', memberId: x.id, role: t })); } }, 'Preview')),
        h('div', { class: 'acts' }, h('button', { class: 'link', 'data-member-refresh': '', title: 'Read this plant again from the knowledge as it is now; role, share and your choices stay', onclick: () => this.propose(() => s.planRefresh(mid, x.id)) }, 'Read again from the knowledge'), h('button', { class: 'link del', 'data-member-remove': '', onclick: () => this.propose(() => T(`remove ${p.name}`, { type: 'remove_member', memberId: x.id })) }, 'Remove from the mix'))], !!x.sizeOptions),
      det('pl-exp', 'My experience', [h('textarea', { 'data-member-obs': '', placeholder: 'Add a personal observation…' }), h('div', { class: 'acts' }, h('button', { 'data-member-obs-set': '', onclick: (e) => { const t = e.target.closest('details').querySelector('[data-member-obs]').value.trim(); if (t) this.propose(() => s.planObservation(t, { plantId: x.plantId, mixId: mid })); } }, 'Preview note'), h('button', { class: 'link', 'data-member-remember': '', title: 'Only when you want this kept for later projects', onclick: (e) => { const t = e.target.closest('details').querySelector('[data-member-obs]').value.trim() || `I like to use ${x.plantName}`; this.propose(() => s.planRemember(t, { kind: 'prefer', scope: 'personal', plantIds: [x.plantId] })); } }, 'Remember as my preference…')), h('p', {}, 'Kept as your observation, apart from plant facts. Using a plant is not recorded as liking it.')]),
      det('pl-gaps', `Knowledge gaps & sources${needs.length ? ` (${needs.length})` : ''}`, [needs.length ? h('ul', { class: 'needs', 'data-member-needs': '' }, needs.map((n) => h('li', { 'data-need': n.key, 'data-need-state': n.state }, h('b', {}, n.label), h('small', {}, ` ${n.state.replace(/_/g, ' ')}${n.required ? ' · needed' : ''} — ${n.neededFor} `), FIELD_FORMS[n.field] && n.state !== 'pending_model_statement' ? h('button', { class: 'link', 'data-need-add': n.field, onclick: () => { this.know = { field: n.field, neededFor: n.neededFor, statement: '', src: '', url: '', v: {} }; this.folds['pl-gaps'] = true; this.ui.refresh(); } }, 'Add what I know') : n.claimId ? h('button', { class: 'link', 'data-need-accept': n.claimId, onclick: () => this.propose(() => s.planAccept(n.claimId)) }, 'Accept this statement') : null))) : h('p', {}, 'Nothing is missing for what this mix uses.'),
        this.know ? this.knowForm(m, x) : null, h('p', {}, 'Its records and their sources are under Knowledge.')], !!this.know));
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
  api() { const self = this; return { ready: () => self.ready, error: () => self.error, demo: () => self.demo, session: () => self.s, engine: () => self.engine, state: () => (self.ready ? { view: self.view, tab: self.tab, scope: self.s.scope, level: self.s.target().level, openMixId: self.s.openMixId, memberId: self.s.memberId, proposals: self.s.proposals.map((m) => m.id), palette: self.s.palette.slice(), pending: !!self.pending || !!(self.review && self.review.parts.length), review: self.review ? self.review.parts.map((p) => ({ id: p.id, kind: p.kind, title: p.title, mixId: p.mixId || null, ops: p.ops ? p.ops.map((o) => o.type) : [], on: p.on })) : [], held: self.s.held ? { id: self.s.held.id, newPlants: self.s.held.newPlants, mixes: self.s.held.mixes } : null, restored: self.s.restored, busy: !!self.busy, note: self.note, requests: self.s.requests, knowledgeRevision: self.store.revision, events: self.store.events.length, draft: self.ui.ai.drafts.mix.text, lastExport: self.lastExport || null, lastLive: self.lastLive || null } : { ready: false, error: self.error }),
    applyReview: (id) => self.applyReview(id || null), discardReview: (id) => self.discardReview(id || null), confirmHeld: () => self.confirmHeld(), keepConfirmed: (id) => self.keepConfirmed(id), stop: () => self.stop(), go: (v) => self.go(v),
    open: (id) => self.open(id), select: (id) => self.select(id), setScope: (sc) => self.setScope(sc), runDemo: (a, b) => self.runDemo(a, b), exportDoc: () => self.s.exportPalette(), placement: (id) => self.s.placementInput(id) }; }
}
