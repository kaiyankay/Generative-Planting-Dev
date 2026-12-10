// Narrative R1 · 03B Knowledge reuse. The same matrix turned on its side: six kinds of existing knowledge, what each gives,
// what was taken from it, how it is used. Then ONE plant is followed through all six: what the knowledge base really holds
// about it from each kind of source, with its scope, and where it holds nothing. Every sentence in the last column is a
// record copied by tools/build_data.py from data/knowledge of this repository (claim ids are kept in data/knowledge.json).
const ROWS = [
  { k: 'library', name: 'Plant Library', n: (c) => c.plants, sub: () => 'plants in curated databases', gives: 'Botanical profiles and growing requirements', got: 'Source-backed traits and tolerances', use: 'Filter candidates for the site' },
  { k: 'literature', name: 'Design literature', n: (c) => c.structures.length, sub: () => 'role structures for a mix', gives: 'Principles of spatial and community design', got: 'Canopy, screen, scrim, barrier, groundcover; functional roles', use: 'Select plants by design function' },
  { k: 'recipes', name: 'Detroit planting recipes', n: (c) => c.recipes, sub: () => 'documented combinations', gives: 'Species combinations and planting roles', got: 'Mix membership and composition logic', use: 'Reuse and adapt planting mixes' },
  { k: 'robertson', name: 'Robertson (1929)', n: (c) => c.robertsonPlants, sub: () => 'plants with visitor lists', gives: 'Observed plant–insect associations', got: 'Recorded flower–visitor links', use: 'Explore pollinator-oriented strategies' },
  { k: 'local', name: 'Metro Vancouver', n: (c) => c.mvRecords, sub: () => 'local watering records', gives: 'Regional watering requirements', got: 'Location-specific management rules', use: 'Check local constraints' },
  { k: 'survey', name: 'Designer survey', n: (c) => c.surveyRespondents, sub: () => 'respondents', gives: 'Planting experience and preferences', got: 'Attributed observations and design choices', use: 'Compare approaches and retain individual preferences' },
];
const STATE_WORD = { record: 'on record', design: 'design proposal', related: 'related record', context: 'applies by place', none: 'nothing on record' };
// a raw statement on record ("Source: Plant — value (context).") is cut to its value; curated lines pass through
const tidy = (s) => { s = String(s || ''); const m = s.match(/—\s*([^()]+?)(?:\s*\(|\.$|$)/); let v = m && s.length > 70 ? m[1] : s; v = v.replace(/^[^:]{3,40}:\s*/, '').replace(/\.$/, ''); return v.charAt(0).toUpperCase() + v.slice(1); };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function mountKnowledge(root) {
  const K = await (await fetch('data/knowledge.json')).json(), C = K.counts; let plant = 0;
  root.innerHTML = `
    <div class="head"><h1>Knowledge reuse</h1><p class="km-legend" data-show="2-"><span><i></i>record about the plant</span><span><i class="w"></i>design proposal</span><span><i class="o"></i>reached by relation or place</span><span><i class="x"></i>nothing on record</span></p></div>
    <div class="km" role="table" aria-label="Six kinds of existing planting knowledge, and one plant followed through them">
      <div class="km-row km-head"><div>Existing knowledge</div><div>What it provides</div><div data-show="1-">What I extracted</div><div data-show="1-">How I use it</div>
        <div class="km-pick" data-show="2-"><span>One plant, followed</span><span class="seg" role="group" aria-label="Plant to follow">${K.threads.map((t, i) => `<button type="button" data-plant="${i}" aria-pressed="${i === 0}">${esc(t.common)}</button>`).join('')}</span></div></div>
      ${ROWS.map((r, i) => `<div class="km-row" style="--i:${i}"><div class="km-src"><span class="n">${r.n(C)}</span><div><strong>${r.name}</strong><span>${esc(r.sub(C))}</span></div></div><div>${r.gives}</div><div data-show="1-">${r.got}</div><div class="km-use" data-show="1-">${r.use}</div><div class="km-t" data-row="${r.k}" data-show="2-"></div></div>`).join('')}
    </div>
    <div class="km-out" data-show="3-">
      <strong>Planting Knowledge Base</strong>
      <p class="km-chain"><span>Design question</span><i></i><span>Linked traits, roles, recipes and context</span><i></i><span>Planting strategy</span></p>
    </div>`;
  const cells = [...root.querySelectorAll('.km-t')];
  function paint() {
    const t = K.threads[plant];
    cells.forEach((cell) => { const v = t.rows[cell.dataset.row]; cell.dataset.state = v.state;
      const text = v.records ? v.records.slice(0, 3).map((r) => esc(tidy(r.text))).join(' · ') : esc(v.text);
      const src = v.records ? [...new Set(v.records.map((r) => r.sourceTitle.split(/[:(—]/)[0].trim()))].slice(0, 2).join(', ') : '';
      cell.innerHTML = `<i class="node" title="${STATE_WORD[v.state]}"></i><div><b>${text}</b>${v.scope || src ? `<span>${esc(v.scope || src)}</span>` : ''}</div>`; });
    root.querySelectorAll('.km-pick button').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.plant === plant ? 'true' : 'false'));
  }
  root.querySelectorAll('.km-pick button').forEach((b) => b.addEventListener('click', () => { plant = +b.dataset.plant; root.classList.add('km-swap'); paint(); requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('km-swap'))); }));
  paint();
  return { setStep() {}, counts: C };
}
