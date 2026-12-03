// R3.1 · ONE PROJECT. What the stages share and no engine holds: how the project was started, the words and files of the
// Intro, what the designer stated about site objects, the state of the Layers tree, where Overview looks, and which visual
// assets were confirmed. Geometry, conditions and beds stay in the design workspace (src/design/workspace.js), mixes in the
// mix session (src/mix/session.js), placed plants in the composition project (src/place/project.js): nothing is copied here.
//
// Saved to this browser only. An attached picture or drawing is kept for the session (an object URL); what is saved is its
// name and what it was attached as. Nothing here is sent anywhere and nothing here is written to the repository.
export const PROJECT_SCHEMA = 'gp.project', PROJECT_VERSION = '0.1.0';
const KEY = 'gp.project.r31.v1';
const fresh = () => ({
  schema: PROJECT_SCHEMA, version: PROJECT_VERSION,
  entry: null,                       // 'demo' | 'import' | 'create' | null (not started)
  intro: { text: '', kept: null },   // the designer's words; `kept` is the text that was saved as the project context
  attachments: [],                   // [{ id, name, kind: 'site-photo' | 'reference' | 'drawing', mime, bytes, staged, note }]
  site: { terrain: 'existing', props: {}, treeStatus: {}, stale: [] },   // designer statements about site objects; `stale` names analyses they outdate
  layers: { folders: {}, hidden: {}, locked: {} },   // the Layers tree: open folders, hidden and locked functional layers ('mixId' or 'mixId|roleId')
  overview: { focus: null, month: null, view: 'axo', realistic: false },
  assets: { confirmed: {}, photos: {} },   // plant identity -> { status: 'approximate', by: 'designer', at }; photos hold names only
  log: [],                           // confirmed decisions that travel with the conversation: [{ at, stage, text }]
});
const merge = (base, saved) => { for (const [k, v] of Object.entries(saved || {})) { if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) merge(base[k], v); else base[k] = v; } return base; };

export class Project {
  constructor(storage = null) { this.storage = storage; this.d = fresh(); this.urls = new Map(); this.fns = new Set(); this.load(); }
  load() { if (!this.storage) return; try { const raw = this.storage.getItem(KEY); if (raw) { const s = JSON.parse(raw); if (s && s.schema === PROJECT_SCHEMA) this.d = merge(fresh(), s); } } catch { /* an unreadable project is left alone and a new one is used */ } }
  save() { if (!this.storage) return; try { this.storage.setItem(KEY, JSON.stringify(this.d)); } catch { /* storage full or blocked: the project stays in memory */ } }
  on(fn) { this.fns.add(fn); return () => this.fns.delete(fn); }
  touch(what = 'change') { this.save(); for (const f of this.fns) f(what); }
  get started() { return !!this.d.entry; }
  start(entry) { this.d.entry = entry; if (entry !== 'demo') this.d.attachments = this.d.attachments.filter((a) => a.kind !== 'demo-photo'); this.note('intro', entry === 'demo' ? 'Started with the Main Mall demo' : 'Started with imported inputs (staged)'); }
  reset() { for (const u of this.urls.values()) URL.revokeObjectURL(u); this.urls.clear(); this.d = fresh(); this.touch('reset'); }
  // a file attached by the designer: kept for the session, named in the project. Never read into the saved state.
  attach(file, kind) { const id = 'att.' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), image = /^image\//.test(file.type || ''); if (image) this.urls.set(id, URL.createObjectURL(file)); const a = { id, name: file.name, kind, mime: file.type || '', bytes: file.size || 0, staged: !image, note: image ? null : 'staged: not read by this build' }; this.d.attachments.push(a); this.touch('attach'); return a; }
  detach(id) { const u = this.urls.get(id); if (u) { URL.revokeObjectURL(u); this.urls.delete(id); } this.d.attachments = this.d.attachments.filter((a) => a.id !== id); this.touch('attach'); }
  urlOf(id) { return this.urls.get(id) || (this.d.attachments.find((a) => a.id === id) || {}).url || null; }
  attachmentsOf(...kinds) { return this.d.attachments.filter((a) => kinds.includes(a.kind) || (a.kind === 'demo-photo' && kinds.includes('reference'))); }
  note(stage, text) { this.d.log.push({ at: new Date().toISOString(), stage, text }); if (this.d.log.length > 60) this.d.log.shift(); this.touch('log'); }
  // one line that says where the conversation stands: carried into the command bar of the later stages
  contextLine() { const t = (this.d.intro.kept || '').trim(), n = this.d.attachments.length; return [t ? `“${t.length > 90 ? t.slice(0, 88) + '…' : t}”` : null, n ? `${n} attachment${n === 1 ? '' : 's'}` : null].filter(Boolean).join(' · '); }
}
export function openProject(Q) { let storage = null; try { storage = Q && Q.get('store') === '0' ? null : window.localStorage; } catch { storage = null; } return new Project(storage); }
