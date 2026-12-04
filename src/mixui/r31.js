// R3.1 · stage 03 "Intention & Mix": what the reviewed workflow adds to the page, kept apart from the page itself.
//
//   PLANTING SYSTEMS   the four role structures the knowledge base holds (data/knowledge/seed.json, `structures`: Matrix based,
//                      True meadow, Maximal color, Under trees). They are offered as optional inspiration on Intention, they
//                      head the Plant-to-System drawing, and they group My Palette. Nothing about them is written here: names
//                      and roles are read from the store.
//   systemOf(mix)      which system a mix belongs to, and HOW THAT IS KNOWN: recorded in the mix (it was composed from that
//                      structure), read from its role names or its target place (an inference, said as one), or not at all
//                      (the roles are the author's own).
//   systemTree()       System → Roles → Species, as one small drawing. Drawn from the roles and members of the mix as they are.
//
// No engine is touched from here and nothing is computed that the engine does not already state.
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const SYSTEM_IDS = ['struct:matrix-based', 'struct:true-meadow', 'struct:maximal-color', 'struct:under-trees'];
export const SYSTEM_TITLE = { 'struct:matrix-based': 'Matrix Based', 'struct:true-meadow': 'True Meadow', 'struct:maximal-color': 'Maximal Color', 'struct:under-trees': 'Under Trees' };
// the drawing of a system on its entry card: the plant forms its role definitions ask for (seed.json, `fill.anyForm` and the
// place it is meant for), in the six forms the page already draws. A picture of the kind of community, not a plant list.
export const SYSTEM_FORMS = { 'struct:matrix-based': ['Grass', 'Perennial', 'Grass', 'Groundcover'], 'struct:true-meadow': ['Grass', 'Perennial', 'Grass', 'Perennial'], 'struct:maximal-color': ['Perennial', 'Shrub', 'Perennial', 'Grass'], 'struct:under-trees': ['Tree', 'Fern', 'Groundcover', 'Fern'] };
export const BASIS_WORD = { recorded: 'recorded in the mix', inferred: 'read from its roles · an inference', own: 'roles of its author · no system recorded' };
// the wording of the three kinds of relation between plants: only a record of the knowledge base is called a source record
export const REL_WORD = { recorded: 'Source record', derived: 'Inference', design_proposal: 'Design intent' };
export const REL_NOTE = {
  recorded: 'A source in the knowledge base says it: named companions, a shared recipe from another place, or a survey co-listing (a co-mention, not companionship).',
  derived: 'Computed here from comparable records of two plants. A shared tolerance is not compatibility.',
  design_proposal: 'How this mix sets its plants to each other: its roles, or a relation its author intends. A plan, not an observation.',
};

export function systemsOf(store) {
  return SYSTEM_IDS.map((id) => (store && store.structure ? store.structure(id) : null)).filter(Boolean).map((s) => ({ id: s.id, name: SYSTEM_TITLE[s.id] || s.name, roles: s.roles.map((r) => ({ id: r.id, name: r.name, required: !!r.required, emphasis: r.emphasis || null, basis: r.basis || null })), source: s.source || null, context: s.context || null, allRolesBasis: s.allRolesBasis || null }));
}
const GUESS = [[/matrix/i, 'struct:matrix-based'], [/cool season|warm season/i, 'struct:true-meadow'], [/canopy|woodland|fern floor|under ?stor|under trees/i, 'struct:under-trees'], [/base block|colou?r block|colou?r theme/i, 'struct:maximal-color']];
export function systemOf(mix, store) {
  const ref = mix.structureRef || null;
  if (ref && SYSTEM_TITLE[ref.id]) return { key: ref.id, name: SYSTEM_TITLE[ref.id], basis: 'recorded', note: 'This mix was composed from the role definitions of this system.' };
  if (ref && ref.id) return { key: ref.id, name: ref.name || ref.id, basis: 'recorded', note: 'The role structure this mix was composed from.' };
  const roles = [...(Array.isArray(mix.roles) ? mix.roles.map((r) => r.name) : []), ...(mix.members || []).map((m) => m.role)].filter(Boolean).join(' · ');
  const P = mix.validation && mix.validation.premise, under = !!(P && (P.conditions || []).some((c) => c.field === 'underCrown'));
  const hit = under ? 'struct:under-trees' : (GUESS.find(([re]) => re.test(roles)) || [])[1];
  if (hit && (!store || !store.structure || store.structure(hit))) return { key: hit, name: SYSTEM_TITLE[hit], basis: 'inferred', note: under ? 'Read from its target place (under a tree crown). An inference of this page, not a record.' : 'Read from the names of its roles. An inference of this page, not a record.' };
  return { key: 'own', name: 'Own roles', basis: 'own', note: 'The roles were named by whoever wrote this mix. No planting system is recorded for it.' };
}
// the roles of a mix with their plants, in the order the mix declares them: [{ id, name, required, open, pct, members: [p] }]
export function rolesWithPlants(V, M) {
  const C = V.composition, out = [], seen = new Set(), ps = new Map(M.ps.map((p) => [p.id, p]));
  const add = (id, name, required, ids) => { const members = ids.map((k) => ps.get(k)).filter(Boolean); out.push({ id: id || name, name, required: !!required, open: !members.length, pct: members.reduce((a, p) => a + (p.shareKnown ? p.pct : 0), 0), shareKnown: members.every((p) => p.shareKnown), members }); };
  for (const d of C.declaredRoles || []) { const r = (C.roles || []).find((x) => x.roleId === d.id || x.role === d.name); if (r) seen.add(r); add(d.id, d.name, d.required, r ? r.members : []); }
  for (const r of C.roles || []) if (!seen.has(r)) add(r.roleId, r.role, r.required, r.members);
  return out;
}
const cut = (t, n) => { t = String(t || ''); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
// System → Roles → Species. `roles` from rolesWithPlants(); `sel` = a member id to mark.
export function systemTree(system, roles, { sel = null, cls = 'systree', maxSpecies = 9, definition = false } = {}) {
  const W = 320, n = Math.max(1, roles.length), all = roles.flatMap((r) => r.members.map((p) => ({ p, r }))), shown = all.slice(0, maxSpecies), more = all.length - shown.length, k = Math.max(1, shown.length + (more > 0 ? 1 : 0));
  const rx = (i) => 22 + (i + 0.5) * ((W - 44) / n), px = (i) => 12 + (i + 0.5) * ((W - 24) / k), ry = 58, py = 112, tw = Math.min(170, Math.max(96, system.name.length * 6.6 + 26));
  let g = `<rect x="${(W - tw) / 2}" y="5" width="${tw}" height="22" rx="11" fill="#f1f5ed" stroke="#a9b7a0"${system.basis === 'recorded' ? '' : ' stroke-dasharray="3 3"'}/><text x="${W / 2}" y="20" font-size="10.5" text-anchor="middle" fill="#3b3f38">${esc(cut(system.name, 24))}</text>`;
  roles.forEach((r, i) => { const x = rx(i); g += `<g data-role="${esc(r.id)}"><path d="M${W / 2} 27L${x} ${ry - 12}" stroke="#b5bdb0" fill="none"/><circle cx="${x}" cy="${ry}" r="11" fill="${r.open ? '#fff' : '#f6f8f3'}" stroke="${r.open && r.required && !definition ? '#c98f76' : '#aab5a4'}"${r.open ? ' stroke-dasharray="3 3"' : ''}/><text x="${x}" y="${ry + 3.5}" font-size="8.5" text-anchor="middle" fill="#56624f">${r.open ? '–' : r.shareKnown ? r.pct + '%' : '·'}</text><text x="${x}" y="${ry + 24}" font-size="8.5" text-anchor="middle" fill="${r.open && r.required && !definition ? '#8a5540' : '#3b3f38'}">${esc(cut(r.name, Math.max(9, Math.floor(46 / n))))}${r.required ? '' : ' ○'}</text><title>${esc(r.name)}${r.required ? ' · required' : ' · optional'}${r.open ? ' · no plant yet' : ''}</title></g>`; });
  shown.forEach(({ p, r }, i) => { const x = px(i), f = rx(roles.indexOf(r)), on = p.id === sel; g += `<g data-member="${esc(p.id)}"><path d="M${f} ${ry + 28}L${x} ${py - 10}" stroke="#adb8a5" fill="none"/><circle cx="${x}" cy="${py}" r="8.5" fill="${p.c}" fill-opacity=".55" stroke="${on ? '#344b36' : '#8b9b82'}"${on ? ' stroke-width="1.8"' : ''}/><text x="${x}" y="${py + 19}" font-size="7.5" text-anchor="middle" fill="#3b3f38"${on ? ' font-weight="600"' : ''}>${esc(cut(String(p.name).split(' ')[0], Math.max(6, Math.floor(50 / k))))}</text><title>${esc(p.name)} · ${esc(r.name)}</title></g>`; });
  if (more > 0) g += `<text x="${px(shown.length)}" y="${py + 3}" font-size="9" text-anchor="middle" fill="#7d8878">+${more}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="${cls}" viewBox="0 0 ${W} 138" role="img" aria-label="${esc(system.name)}: roles and plants of this mix">${g}</svg>`;
}
// the definition of a system as the knowledge holds it: System → Roles, no plants (Intention, the no-bed state)
export function systemDefinition(sys) {
  return systemTree({ name: sys.name, basis: 'recorded' }, sys.roles.map((r) => ({ id: r.id, name: r.name, required: r.required, open: true, pct: 0, shareKnown: false, members: [] })), { cls: 'systree def', definition: true }).replace(/ viewBox="0 0 320 138"/, ' viewBox="0 0 320 92"');
}
