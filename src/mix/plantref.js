// ONE READER for a plant's name and photo reference, by plantId (overnight 2026-12-07). 03 Customize, 04 inspection and 05
// Realistic View call it; nothing here is drawn into a plan or a 3D form, the product's line drawings stay what they are.
//   name     the first common name on record, with its level ('species' when a cultivar carries its species' name)
//   photo    the first photo reference: a LINK to Wikimedia Commons (file page + thumbnail), author and licence as recorded,
//            level 'species' always for now (a cultivar never gets a photo labelled as itself)
// A plant without a reference gets null: the page says "no photo reference on record", it never borrows a similar plant.
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function plantRef(store, plantId) {
  let p = null; try { p = store && store.plant ? store.plant(plantId) : null; } catch { p = null; }
  if (!p) return { plantId, name: null, common: null, commonLevel: null, cultivar: null, photo: null };
  const ph = (p.references || []).find((r) => r && r.kind === 'photo' && r.thumbUrl) || null, cv = p.taxonRank === 'cultivar' || !!p.cultivar;
  return { plantId, name: p.name, common: (p.commonNames || [])[0] || null, commonLevel: p.commonNameBasis ? p.commonNameBasis.level : null, cultivar: cv ? p.cultivar || null : null,
    photo: ph ? { thumbUrl: ph.thumbUrl, pageUrl: ph.pageUrl, author: ph.author || 'author not recorded', licence: ph.licence, licenceUrl: ph.licenceUrl || null, level: ph.level || 'species', taxon: ph.taxon || null, cultivarPlant: cv } : null };
}

// a small figure: the photo (loaded lazily, one at a time), what it shows, who made it and under which licence. If the image
// cannot load the figure says so in one line instead of a broken picture.
export function refFigureHtml(ref, { compact = false } = {}) {
  if (!ref || !ref.photo) return `<p class="pref none" data-plant-ref="none">No photo reference on record.</p>`;
  const f = ref.photo, what = f.cultivarPlant ? `Photo of the species${f.taxon ? ' ' + f.taxon : ''}, not of this cultivar` : `Photo of ${f.taxon || 'the species'}`;
  return `<figure class="pref${compact ? ' compact' : ''}" data-plant-ref="${esc(f.level)}"><a href="${esc(f.pageUrl)}" target="_blank" rel="noopener noreferrer" title="Open the file on Wikimedia Commons"><img src="${esc(f.thumbUrl)}" alt="${esc(what)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.closest('figure').classList.add('failed')"></a><figcaption>${esc(what)} · ${esc(f.author)} · ${f.licenceUrl ? `<a href="${esc(f.licenceUrl)}" target="_blank" rel="noopener noreferrer">${esc(f.licence)}</a>` : esc(f.licence)} · Wikimedia Commons<span class="pref-fail"> · the image could not be loaded</span></figcaption></figure>`;
}
