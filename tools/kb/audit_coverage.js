// Knowledge coverage audit, read through the product's own path: KnowledgeStore.load (seed + layers.json) -> plantFacts().
// Body of an async function for tools/phase03_1/jsrun.py. `globalThis.__KB_LAYERS` may name another layers.json.
const M = await import('/src/mix/index.js');
const layersUrl = globalThis.__KB_LAYERS || '/data/knowledge/layers.json';
const st = await M.KnowledgeStore.load('/data/knowledge/seed.json', { layersUrl });
const region = await M.loadRegion('ubc-main-mall-s3-5', { base: '/' });
const recipes = st.recipeList || [];
const inRecipe = new Map(); for (const r of recipes) for (const m of r.members || []) inRecipe.set(m.plantId, (inRecipe.get(m.plantId) || 0) + 1);
const rels = st.relationList || []; const relOf = new Map(); for (const r of rels) for (const id of [r.a, r.b]) relOf.set(id, (relOf.get(id) || 0) + 1);
const rows = [];
for (const p of st.plants()) {
  const F = M.plantFacts(st, p.id, region); if (!F) continue; const ev = M.regionalEvidence(F), u = F.used;
  const claims = st.claimsOf(p.id);
  const src = (k) => (u[k] ? u[k].sourceIds : []);
  rows.push({ id: p.id, name: p.name, sci: p.scientificName || null, rank: p.taxonRank, cultivar: p.cultivar || null, cultivarOf: p.cultivarOf || null, form: p.growthForm || null, profile: p.profile, layer: p.layer,
    common: (p.commonNames || []).length, family: p.family || null,
    height: F.heightM || null, heightAgreed: u.heightM ? u.heightM.agreed : null, heightState: u.heightM ? u.heightM.state : null, heightSrc: src('heightM'), heightCultivarOnly: u.heightM ? u.heightM.cultivarOnly : null,
    spread: F.spreadM || null, spreadAgreed: u.spreadM ? u.spreadM.agreed : null, spreadState: u.spreadM ? u.spreadM.state : null, spreadSrc: src('spreadM'),
    light: F.light || null, lightSrc: src('light'), water: F.water || null, waterSrc: src('water'), soil: F.soil || null, ph: F.phRange || null,
    months: F.floweringMonths || null, seasons: F.floweringSeasons || null, colours: F.flowerColours || null, evergreen: F.evergreen === undefined ? null : F.evergreen,
    habit: F.habit || null, formFact: F.form || null, uses: F.uses || null, ecology: F.ecology || null, usda: F.usda || null, growthRate: F.growthRate || null,
    regional: ev.level, regionalSupports: ev.supports, origin: F.origin ? F.origin.status : null,
    claims: claims.length, sourced: claims.filter((c) => c.source && c.source.id).length, observations: claims.filter((c) => c.field === 'has_observation').length,
    relations: relOf.get(p.id) || 0, recipes: inRecipe.get(p.id) || 0, gaps: F.gaps });
}
return { revision: st.revision, layers: (st.seed.meta.layers || []).map((l) => ({ id: l.id, plants: l.plants, claims: l.claims })), missing: st.layersMissing, sources: st.sourceList.length, claims: st.claimList.length, relations: rels.length, recipes: recipes.length, rows };
