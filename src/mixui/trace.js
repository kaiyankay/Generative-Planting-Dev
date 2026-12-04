// R3.1 refinement · STRATEGY DETAIL, the knowledge behind a mix at the scale of the COMMUNITY.
//
//   [site conditions · designer priority · design intention] → [planting system or own roles] → [role groups]
//     → [the plants set in each role, with the reason on record and their share] → [the community as checked on the scope]
//
// A view over records that already exist: the scope context of the mix session, the classification of Spatial Design, the
// intention the mix refers to, the role structure, each member's `why` (the criteria the rule composer recorded, or the
// statement that a role was a design decision), its regional evidence, the site comparison and the plant records with their
// sources. Nothing is computed again here and nothing is added: where no reason is recorded, that is what is said. A
// hand-written example gets no selection history after the fact.
import { specimen } from './forms.js';
import { BASIS_WORD } from './r31.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const m2 = (v) => (v < 100 ? Math.round(v * 10) / 10 : Math.round(v)).toLocaleString('en-CA');
const cap = (t) => { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); };
const short = (n) => String(n || '').split(' · ')[0];
const short2 = (n) => String(n || '').split(' ').slice(0, 2).join(' ').replace(/[,']/g, '');
const CRIT = { growthSeason: 'Growth season', nFixer: 'Nitrogen fixation', dynamic: 'Dynamic filler', longLived: 'Lifespan', bloomAny: 'Flowering season', form: 'Growth form', flowering: 'Flowering', maxHeightM: 'Height limit', minHeightM: 'Height floor', evergreen: 'Evergreen leaf', light: 'Light', proposed: 'Design decision', named: 'Named in the request', height: 'Height', spreading: 'Habit', notSpreading: 'Habit', lightAny: 'Light', use: 'Landscape use', tallerThanRole: 'Height above' };
const FIT_WORD = { supported: 'fits', notSupported: 'known not to fit', unknown: 'not known' };

// one horizontal join: `from` points on the upper edge to `to` points on the lower edge (fractions of the width)
function join(from, to, hgt = 22) {
  const X = (f) => (f * 100).toFixed(2), mid = hgt / 2, all = [...from, ...to], lo = Math.min(...all), hi = Math.max(...all);
  let d = `M${X(lo)} ${mid}H${X(hi)}`; for (const f of from) d += `M${X(f)} 0V${mid}`; for (const f of to) d += `M${X(f)} ${mid}V${hgt}`;
  return `<svg class="tr-join" viewBox="0 0 100 ${hgt}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="#a9b7a0" stroke-width="1.2" vector-effect="non-scaling-stroke"/></svg>`;
}
const cols = (n) => Array.from({ length: n }, (_, i) => (i + 0.5) / n);

// what the trace reads, gathered once: { m, V, M, sys, roles, ctx, cls, intent, origin, chosenSystem, sourcesById }
export function traceData(mx, m, { V, M, sys, roles }) {
  const s = mx.s, ctx = s.context(m.scope), cls = (s.out && s.out.versions && s.out.versions.classification) || null;
  const ids = (m.intentRefs || []).map((r) => (typeof r === 'string' ? r : r && r.id)), intent = s.intents.find((i) => ids.includes(i.id)) || null, I = mx.cardInfo ? mx.cardInfo.get(m.id) : null;
  const origin = m.method === 'live_model' ? 'model' : m.method === 'deterministic_prototype' || m.method === 'knowledge_candidate' ? 'rule' : (I && I.kind === 'example') || m.method === 'test_fixture' ? 'example' : 'hand';
  const rels = s.store.relationsAmong(m.members.map((x) => x.plantId)), nameOf = (pid) => { const p = s.store.plant(pid); return p ? p.name : pid; };
  return { rels: rels.map((r) => ({ id: r.id, type: r.type, a: r.a, b: r.b, aName: nameOf(r.a), bName: nameOf(r.b), statement: r.statement, sourceId: r.source && r.source.id, status: r.evidenceStatus })), cand: (m.proposal && m.proposal.candidate) || null, dir: (m.proposal && m.proposal.direction) || null, m, V, M, sys, roles, ctx, cls, intent, origin, chosenSystem: mx.disc ? mx.disc.system : null, words: mx.disc ? mx.disc.words : '', sourcesById: new Map((V.sources.sources || []).map((x) => [x.id, x])) };
}

// the community through the year: per month how many plants flower on record; plants without a monthly record are counted apart
export function seasonStrip(h, V) {
  const rows = V.season.rows, known = rows.filter((r) => r.known), n = Math.max(1, known.length), none = rows.length - known.length;
  const cells = MONTHS.map((mo, i) => { const k = known.filter((r) => r.flowering && r.flowering[i]).length; return h('i', { style: k ? `background:rgba(110,134,96,${(0.25 + 0.75 * (k / n)).toFixed(2)})` : null, title: `${mo}: ${k ? `${k} plant${k === 1 ? '' : 's'} flowering on record` : 'no flowering on record'}` }, h('span', {}, mo.charAt(0))); });
  const ever = rows.filter((r) => r.evergreen === true).length;
  return h('div', { class: 'tr-season', 'data-detail-season': '' }, h('div', { class: 'strip' }, cells),
    h('small', {}, [known.length ? `${known.length} of ${rows.length} plants with flowering months on record` : 'No flowering month is on record for these plants', ever ? `${ever} evergreen` : null, none && known.length ? `${none} without a monthly record` : null].filter(Boolean).join(' · ')));
}

// the detail of one node or one step, from the records: { title, tag, rows: [[k, v]], notes: [text], records: [{ text, source, url }] }
function detailOf(D, id) {
  const { m, V, M, sys, roles, ctx, cls, intent, origin } = D, mem = new Map(V.conditions.members.map((x) => [x.id, x])), claimsOf = (mid) => (V.sources.claims || []).filter((c) => (c.memberIds || []).includes(mid));
  const srcLine = (cs) => { const by = new Map(); for (const c of cs) by.set(c.sourceId, (by.get(c.sourceId) || 0) + 1); return [...by].map(([sid, n]) => { const S = D.sourcesById.get(sid); return { text: `${S ? S.title : sid} · ${n} record${n === 1 ? '' : 's'}`, url: S ? S.url : null }; }); };
  if (id === 'site') {
    const unk = new Set(), not = new Set(); for (const x of V.conditions.members) { for (const u of (x.ledger && x.ledger.unknown) || []) unk.add(u.label); for (const u of (x.ledger && x.ledger.notCompared) || []) not.add(u.what); }
    return { title: 'Site conditions', tag: 'from Spatial Design', rows: [['Scope', `${ctx.label}${ctx.areaM2 ? ` · ${m2(ctx.areaM2)} m²` : ''}`], ...(ctx.classes || []).slice(0, 6).map((c) => [`Class ${c.classId || '–'}`, `${c.label || ''} · ${m2(c.areaM2)} m² · ${Math.round(c.share * 100)} %`])],
      notes: [unk.size ? `Unknown on this ground, so not counted as fitting and not as failing: ${[...unk].join(', ').toLowerCase()}.` : 'Every condition the plant records are compared with is known on this ground.', not.size ? `Stated by the site but not compared with plant records in this version: ${[...not].join(', ').toLowerCase()}.` : null].filter(Boolean) };
  }
  if (id === 'priority') {
    const basisOf = (c) => (c.axes || []).map((a) => a.label + (a.limits ? ` (${a.limits.join(', ')}${a.unit ? ' ' + a.unit : ''})` : '')).join(' × '), inScope = (ctx.classes || []).map((c) => `${c.classId} ${c.label}`).join(' · '), PR = ctx.priorities && ctx.priorities.length ? ctx.priorities : cls ? [cls] : [];
    return { title: 'Designer priority', tag: 'your choice in Zones', rows: [...(PR.length ? PR.flatMap((c) => [[PR.length > 1 || c.own ? `Priority · ${(c.bedNames || []).join(', ')}` : 'Priority', `${c.schemeLabel || c.scheme}${c.own ? ' · set for this bed' : PR.length > 1 ? ' · global' : ''}`], ['Sorts the ground by', basisOf(c)]]) : [['Priority', 'not recorded']]), inScope ? ['Classes in this scope', inScope] : null].filter(Boolean),
      notes: ['The priority decides how the ground is divided and which part is the scope. The fit of each plant still reads every known condition, whichever priority is chosen.'] };
  }
  if (id === 'intention') {
    if (origin === 'example') return { title: 'Design intention', tag: 'of the example', rows: [['Origin', 'Hand-written example, not a proposal for your words']], notes: [m.rationale && (m.rationale.text || m.rationale) ? `Its author describes it as: “${m.rationale.text || m.rationale}”` : 'Its author recorded no description.', D.words ? `Your words (“${D.words.slice(0, 140)}”) were kept with the project; this example was not chosen by them.` : null].filter(Boolean) };
    const rq = intent ? intent.requests || [] : [];
    return { title: 'Design intention', tag: intent && intent.method === 'manual' ? 'read by no model' : 'as interpreted', rows: [['Words', D.words ? `“${D.words.slice(0, 200)}”` : 'none given'], ...rq.map((r) => [cap(r.facet || r.kind), r.text])], notes: [intent && intent.note ? intent.note : null].filter(Boolean) };
  }
  if (id === 'system') {
    const ref = m.structureRef, src = ref && ref.source ? `${ref.source.id === 'course-gpas-2024' ? 'course deck, ' : ''}${ref.source.locator || ref.source.id}` : null;
    return { title: sys.name, tag: BASIS_WORD[sys.basis] || sys.basis, rows: [['Role structure', roles.map((r) => r.name + (r.required ? '' : ' (optional)')).join(' · ')], src ? ['Source of the roles', src] : null, D.cand && D.cand.cases.length ? ['Recorded cases consulted', D.cand.cases.map((c) => c.name).join(' · ')] : null].filter(Boolean),
      notes: [D.cand ? `The roles come from the source above. How a role is tested against a plant is this project's reading: ${D.cand.fillBasis}` : null, D.cand && D.cand.cases.length ? cap(D.cand.casesBasis) : null, D.cand ? null : origin === 'rule' && m.proposal && m.proposal.why ? m.proposal.why : sys.note, origin === 'example' ? 'The roles of an example are named by its author.' : null].filter(Boolean) };
  }
  if (id === 'step:choose' && D.cand && D.dir) {
    return { title: 'How this candidate was built', tag: 'by rule · not AI', rows: [['Direction', D.dir.name], ['Idea', D.dir.idea], ['Sets it apart', cap(D.dir.differs)], ['Plants considered', `${D.cand.tried} with records, none known to fail everywhere in this scope`],
        ['Order they were tried in', ['a regional record for this site', D.cand.dryFirst ? 'drought tolerant on record, because the soil moisture is not known here' : null, 'drawn in the same role in a recorded case', 'least known mismatch on this ground'].filter(Boolean).join(' → ')]],
      notes: ['A direction is one way of weighting the roles of the system. It names no plant: each plant below met the criteria of its role on a record, which opens when you select the plant.', 'The order is an order of trying, not a ranking. A model can later take this step by proposing in the same form; the checks stay the same.'] };
  }
  if (id === 'step:choose') {
    const picked = D.chosenSystem && D.chosenSystem === sys.key;
    return { title: 'How this system came to be here', tag: origin === 'rule' ? 'rule' : origin === 'example' ? 'example' : origin === 'model' ? 'model proposal' : 'by hand',
      notes: [origin === 'rule' ? (picked ? 'You chose this planting system on Intention. The rules then filled its roles for this scope.' : 'No system was preferred, so the rules tried each of the four systems on this scope. Nothing is ranked.') : origin === 'example' ? 'A hand-written example of this workspace, checked by the same engine against your scope. It is shown as a starting point, not as an answer to your words.' : origin === 'model' ? 'Proposed by the model for your words and checked by the engine.' : 'Composed by hand in this workspace.',
        sys.basis === 'inferred' ? sys.note : null].filter(Boolean) };
  }
  if (id === 'step:roles') {
    const defs = V.composition.declaredRoles || m.roles || [];
    return { title: 'Roles of this community', tag: sys.basis === 'recorded' ? 'role definitions' : 'named by its author', rows: defs.map((r) => [r.name + (r.required ? '' : ' · optional'), D.cand && D.cand.asks[r.id] ? `Asked of a plant: ${D.cand.asks[r.id]}` : r.basis || (origin === 'example' ? 'named by the author of the example' : 'no definition recorded')]),
      notes: ['A role says what a plant does in the community (holds the ground, rises above it, fills a season). It is a design decision, not a property of a species.'] };
  }
  if (id === 'step:mix') {
    return { title: 'Proportions and standing', tag: 'design parameters', rows: M.ps.map((p) => { const x = m.members.find((k) => k.id === p.id) || {}, pr = x.proportion || {}; return [p.name, `${p.shareKnown ? p.pct + ' %' : 'share not set'} · ${pr.basis === 'placeholder' ? 'equal share set by the rules as a placeholder' : pr.basis === 'designer_choice' ? (origin === 'example' ? 'set by the author of the example' : pr.by === 'user' ? 'set by you' : pr.by === 'rule' && pr.note ? String(pr.note).split('. ')[0] : 'a design choice') : pr.basis ? String(pr.basis).replace(/_/g, ' ') : 'no basis recorded'}`]; }),
      notes: ['Shares are targets of the community. Numbers of plants and their positions are made in Composition, on real ground.'] };
  }
  if (id === 'k:relations') {
    return { title: 'Relations between these plants', tag: 'on record', rows: D.rels.map((r) => [`${short2(r.aName)} · ${short2(r.bName)}`, `${cap(String(r.type).replace(/_/g, ' '))}: ${r.statement || 'recorded'}`]),
      notes: [D.rels.length ? 'A recorded relation says two plants were named, seen or planted together. It took no part in choosing them here; it is shown because it bears on whether they belong together.' : 'No relation between plants of this community is on record. That is a gap of the knowledge, not a finding that they do not go together.'] };
  }
  if (id === 'k:cases') {
    const hits = m.members.filter((x) => x.why && x.why.case);
    return { title: 'Recorded cases', tag: 'what was planted elsewhere', rows: hits.map((x) => [short2(x.plantName), `drawn as “${x.why.case.roleWord}” in ${x.why.case.recipeName}`]),
      notes: [D.cand && D.cand.cases.length ? `Consulted for this system: ${D.cand.cases.map((c) => c.name).join(' · ')}. ${cap(D.cand.casesBasis)}` : 'No recorded case was consulted for this community.', hits.length ? null : 'No plant of this community occurs in them.'].filter(Boolean) };
  }
  if (id === 'result') {
    const S3 = m.validation.suitability, F = m.validation.fit && m.validation.fit.allMembers, C = V.composition.completeness || {}, open = (C.requiredOpen || []).map((r) => r.name);
    return { title: short(m.name), tag: 'as checked on this scope', rows: [['Site fit', S3.label || S3.state], F ? ['Ground where every plant', `fits ${m2(F.supported)} m² · is known not to fit ${m2(F.notSupported)} m² · is not known ${m2(F.unknown)} m²`] : null, ['Roles', open.length ? `open: ${open.join(', ')}` : 'every required role has a plant']].filter(Boolean),
      notes: [(S3.unknownBecause || []).length ? `Not known because: ${S3.unknownBecause.join('; ').toLowerCase()}.` : null, S3.provisional && S3.provisional.note ? S3.provisional.note : null].filter(Boolean) };
  }
  if (id.startsWith('role:')) {
    const r = roles.find((x) => 'role:' + x.id === id); if (!r) return null; const def = (V.composition.declaredRoles || m.roles || []).find((x) => x.id === r.id || x.name === r.name) || {}, opt = ((m.proposal && m.proposal.optionalOpen) || []).concat((m.proposal && m.proposal.openRoles) || []).find((x) => x && (x.roleId === r.id || x.name === r.name));
    return { title: r.name, tag: r.required ? 'required role' : 'optional role', rows: [['Share of the community', r.open ? 'no plant yet' : r.shareKnown ? r.pct + ' %' : 'not set'], ['Plants', r.members.map((p) => p.name).join(', ') || 'none'], D.cand && D.cand.asks[r.id] ? ['Asked of a plant', cap(D.cand.asks[r.id])] : null, def.basis ? ['Source of the role', def.basis] : null].filter(Boolean),
      notes: [r.open ? cap((opt && opt.reason) || def.openReason || 'no plant was set in this role') + '.' : null, r.open && opt && opt.lacks && opt.lacks.length ? `Not on record: ${opt.lacks.join('; ')}.` : null, r.open ? 'A plant can be set in this role by hand in Customize.' : null].filter(Boolean) };
  }
  if (id.startsWith('plant:')) {
    const pid = id.slice(6), p = M.ps.find((k) => k.id === pid), x = m.members.find((k) => k.id === pid); if (!p || !x) return null; const why = x.why || {}, f = mem.get(pid), cs = claimsOf(pid), unv = cs.filter((c) => c.evidenceStatus === 'unverified').length, pr = x.proportion || {};
    const crit = (why.role || []).map((c) => (c.criterion === 'proposed' ? ['Role', origin === 'example' ? 'Set in this role by the author of the example: a design decision. No selection reason is recorded.' : origin === 'hand' ? 'Set in this role by you.' : 'Set in this role by the proposer: a design decision, not a property of the species.'] : [CRIT[c.criterion] || cap(c.criterion), c.detail + (c.claimIds && c.claimIds.length ? ` · ${c.claimIds.length} record${c.claimIds.length === 1 ? '' : 's'}` : '')]));
    return { title: p.name, tag: `${x.role}${p.shareKnown ? ' · ' + p.pct + ' %' : ''}`, plantId: pid,
      rows: [...(crit.length ? crit : [['Role', 'No selection reason is recorded for this plant.']]), why.case ? ['Recorded case', `Drawn as “${why.case.roleWord}” in ${why.case.recipeName}. A case, not a finding about this site.`] : null,
        ...D.rels.filter((r) => r.a === x.plantId || r.b === x.plantId).map((r) => [cap(String(r.type).replace(/_/g, ' ')), `with ${r.a === x.plantId ? r.bName : r.aName} · ${r.statement || 'recorded relation'}`]), why.regional ? ['Regional record', cap(why.regional.note || why.regional.state || 'not known')] : null,
        f ? ['On this scope', `${FIT_WORD.supported} ${m2(f.combined.supported)} m² · ${FIT_WORD.notSupported} ${m2(f.combined.notSupported)} m² · ${FIT_WORD.unknown} ${m2(f.combined.unknown)} m²`] : null,
        f && f.ledger && f.ledger.compared && f.ledger.compared.length ? ['Compared with the site', f.ledger.compared.map((c) => c.label).join(', ')] : null, f && f.ledger && f.ledger.notSupported && f.ledger.notSupported.length ? ['Conflict', f.ledger.notSupported.map((c) => `${c.label} on ${m2(c.areaM2)} m²`).join(', ')] : null,
        ['Share', p.shareKnown ? `${p.pct} % · ${pr.basis === 'placeholder' ? 'placeholder of the rules, not a design' : pr.by === 'user' ? 'set by you' : 'a design choice'}` : 'not set']].filter(Boolean),
      notes: [origin === 'rule' && why.fromPool ? 'Taken by the rules from the regionally recorded plants that are not known to fail everywhere in this scope; among equals nothing is ranked.' : null].filter(Boolean),
      records: srcLine(cs), recordNote: cs.length ? `${cs.length} plant record${cs.length === 1 ? '' : 's'} read${unv ? `, ${unv} not verified by a person` : ''}` : 'No record of the knowledge base is used for this plant.' };
  }
  return null;
}

// the trace itself. `sel` = the id of the open node or step; `onPick(id)` re-renders with it; `onPlant(memberId)` opens the plant in Customize
export function renderTrace(h, html, D, sel, onPick, onPlant = null) {
  const { M, sys, roles, ctx, cls } = D, node = (id, cls2, ...kids) => h('button', { class: 'tr-node ' + cls2 + (sel === id ? ' on' : ''), 'data-trace-node': id, 'aria-pressed': String(sel === id), onclick: () => onPick(id) }, kids);
  const step = (id, label) => h('button', { class: 'tr-step' + (sel === id ? ' on' : ''), 'data-trace-node': id, 'aria-pressed': String(sel === id), title: 'Why this step', onclick: () => onPick(id) }, label);
  const n = Math.max(1, roles.length), S3 = D.m.validation.suitability;
  const inputs = h('div', { class: 'tr-row three' }, node('site', 'in', h('b', {}, 'Site conditions'), h('small', {}, `${ctx.label}${ctx.areaM2 ? ` · ${m2(ctx.areaM2)} m²` : ''}`)), node('priority', 'in', h('b', {}, 'Designer priority'), h('small', {}, ctx.priorities && ctx.priorities.length ? ctx.priorities.map((c) => c.schemeLabel).join(' + ') : cls ? cls.schemeLabel || cls.scheme : 'not recorded')), node('intention', 'in', h('b', {}, 'Design intention'), h('small', {}, D.origin === 'example' ? 'of the example' : D.words ? `“${D.words.slice(0, 26)}${D.words.length > 26 ? '…' : ''}”` : 'no words given')));
  const system = h('div', { class: 'tr-row one' }, node('system', 'sys', h('b', {}, sys.name), h('small', {}, sys.basis === 'recorded' ? 'planting system' : sys.basis === 'inferred' ? 'an inference of this page' : 'roles of its author')));
  const groups = h('div', { class: 'tr-row roles', style: `grid-template-columns:repeat(${n},minmax(0,1fr))` }, roles.map((r) => h('div', { class: 'tr-col', 'data-trace-role': r.id },
    node('role:' + r.id, 'role' + (r.open ? ' open' : ''), h('b', {}, r.name), h('small', {}, r.open ? (r.required ? 'required · open' : 'optional · open') : r.shareKnown ? r.pct + ' %' : `${r.members.length} plant${r.members.length === 1 ? '' : 's'}`)),
    r.members.map((p) => node('plant:' + p.id, 'plant', html(specimen(p)), h('span', {}, h('b', {}, p.name), h('small', {}, p.shareKnown ? p.pct + ' %' : 'share not set')))))));
  const result = h('div', { class: 'tr-row one' }, node('result', 'res', h('b', {}, short(D.m.name)), h('small', {}, S3.state === 'known_mismatch' ? 'a plant is known not to fit' : S3.maySayFits ? 'fits what is known' : 'site fit not known yet')));
  const d = sel ? detailOf(D, sel) : null;
  const detail = d ? h('div', { class: 'tr-detail', 'data-trace-detail': sel, role: 'region', 'aria-live': 'polite', 'aria-label': d.title },
    h('div', { class: 'row between' }, h('h3', {}, d.title), d.tag ? h('span', { class: 'tag' }, d.tag) : null),
    d.rows && d.rows.length ? h('table', { class: 'kv' }, h('tbody', {}, d.rows.map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', {}, v))))) : null,
    (d.notes || []).map((t) => h('p', {}, t)),
    d.recordNote ? h('p', { class: 'recs' }, h('small', {}, d.recordNote + (d.records && d.records.length ? ':' : ''))) : null,
    d.records && d.records.length ? h('ul', { class: 'tr-src', 'data-trace-sources': '' }, d.records.map((r) => h('li', {}, r.url ? h('a', { href: r.url, target: '_blank', rel: 'noopener' }, r.text) : r.text))) : null,
    d.plantId && onPlant ? h('button', { class: 'link', 'data-trace-plant': d.plantId, onclick: () => onPlant(d.plantId) }, 'Open this plant in Customize →') : null)
    : h('p', { class: 'tr-hint' }, 'Select a part to see what it rests on.');
  const nCase = D.m.members.filter((x) => x.why && x.why.case).length, nRec = (D.V.sources.claims || []).length;
  const kn = h('div', { class: 'tr-know', 'data-trace-knowledge': '' }, h('small', {}, 'Rests on'),
    h('button', { class: 'tr-chip' + (sel === 'system' ? ' on' : ''), onclick: () => onPick('system') }, `${roles.length} role rule${roles.length === 1 ? '' : 's'}`),
    h('span', { class: 'tr-chip still', title: 'Select a plant to read its records' }, `${nRec} plant record${nRec === 1 ? '' : 's'}`),
    h('button', { class: 'tr-chip' + (sel === 'k:cases' ? ' on' : ''), 'data-trace-node': 'k:cases', onclick: () => onPick('k:cases') }, `${nCase} from recorded cases`),
    h('button', { class: 'tr-chip' + (sel === 'k:relations' ? ' on' : ''), 'data-trace-node': 'k:relations', onclick: () => onPick('k:relations') }, `${D.rels.length} relation${D.rels.length === 1 ? '' : 's'}`),
    h('button', { class: 'tr-chip' + (sel === 'step:mix' ? ' on' : ''), onclick: () => onPick('step:mix') }, 'design choices'));
  return h('div', { class: 'trace', 'data-mix-trace': D.m.id }, kn, h('div', { class: 'tr-graph' }, inputs, h('div', { class: 'tr-link' }, html(join(cols(3), [0.5])), step('step:choose', D.cand && D.dir ? `direction: ${D.dir.name.toLowerCase()}` : D.origin === 'rule' ? 'filled by rules' : D.origin === 'example' ? 'a written example' : D.origin === 'model' ? 'proposed by the model' : 'composed by hand')), system,
    h('div', { class: 'tr-link' }, html(join([0.5], cols(n))), step('step:roles', 'its roles')), groups, h('div', { class: 'tr-link' }, html(join(cols(n), [0.5])), step('step:mix', 'shares')), result), detail);
}
