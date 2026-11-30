"""Phase 03.1 · turn the regional research capture into a PRIVATE knowledge layer.

    python3 -I tools/phase03_1/make_supplement.py

R1: the licence of these sources is not settled, so neither the capture nor the claims made from it are tracked. Both live
in data/knowledge/private/ (git-ignored). The engine reads the layer when it is there (data/knowledge/layers.json) and
runs without it when it is not. See docs/phase-03-1/r1/DATA_LICENSING.md.

Input: data/knowledge/private/src/regional_research_2026-11-29.json, the short structured values read on 2026-11-29 from the public
plant pages of Great Plant Picks (maritime Pacific Northwest), Grow Green Guide (Metro Vancouver with UBC Botanical Garden),
E-Flora BC (origin status only) and the species index of the Invasive Species Council of BC, each with its URL.

What this script does, and nothing more: it gives each captured value the typed shape the engine already reads for the
older claims, by the fixed tables below. No value is added from memory; a field a page did not show stays absent.
Every claim keeps the source's own words in `original`, the page URL and the access date, and is written as
`evidenceStatus: unverified`: these are PROPOSED records. Whether each source's terms allow keeping them, and whether each
value was read correctly, is for the researcher to review; nothing here marks anything verified.

Not added on purpose: Hakonechloa macra. It was looked up only as a control (it is in both regional sources) and is left
out of the seed so that "replace a member with a plant the base does not know" can be exercised honestly.
"""
import hashlib, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PRIVATE = os.path.join(ROOT, "data", "knowledge", "private")
SRC = os.path.join(PRIVATE, "src")
OUT = os.path.join(PRIVATE, "regional_supplement.layer.json")
LAYER_ID = "regional-supplement-2026-11-29"
LAYER_NAME = "Phase 03.1 regional supplement"
ACCESSED = "2026-11-29"

# requested (prefix of the research entry) -> the entity the records are attached to
PLANTS = [
    ("Deschampsia cespitosa", {"id": "deschampsia-cespitosa", "name": "Deschampsia cespitosa", "scientificName": "Deschampsia cespitosa", "taxonRank": "species", "commonNames": ["tufted hair grass"], "growthForm": "grass"}),
    ("Calamagrostis", {"id": "calamagrostis-x-acutiflora-karl-foerster", "name": "Calamagrostis × acutiflora 'Karl Foerster'", "scientificName": "Calamagrostis × acutiflora", "cultivar": "Karl Foerster", "taxonRank": "cultivar", "commonNames": ["feather reed grass"], "aliases": ["Calamagrostis x acutiflora 'Karl Foerster'", "Calamagrostis acutiflora Karl Foerster", "Karl Foerster feather reed grass"], "growthForm": "grass"}),
    ("Sesleria autumnalis", {"id": "sesleria-autumnalis", "name": "Sesleria autumnalis", "scientificName": "Sesleria autumnalis", "taxonRank": "species", "commonNames": ["autumn moor grass"], "growthForm": "grass"}),
    ("Carex testacea", {"id": "carex-testacea", "name": "Carex testacea", "scientificName": "Carex testacea", "taxonRank": "species", "commonNames": ["orange New Zealand sedge"], "growthForm": "sedge", "growthFormBasis": "genus Carex is a sedge (Cyperaceae); Grow Green Guide files it under 'Ornamental Grass'"}),
    ("Molinia caerulea", {"id": "molinia-caerulea-variegata", "name": "Molinia caerulea 'Variegata'", "scientificName": "Molinia caerulea", "cultivar": "Variegata", "taxonRank": "cultivar", "commonNames": ["variegated purple moor grass"], "aliases": ["Molinia caerulea ssp. caerulea 'Variegata'"], "growthForm": "grass"}),
    ("Echinacea purpurea", {"id": "echinacea-purpurea-magnus", "name": "Echinacea purpurea 'Magnus'", "scientificName": "Echinacea purpurea", "cultivar": "Magnus", "taxonRank": "cultivar", "commonNames": ["purple coneflower 'Magnus'"], "growthForm": "forb"}),
    ("Rudbeckia fulgida", {"id": "rudbeckia-fulgida-goldsturm", "name": "Rudbeckia fulgida var. sullivantii 'Goldsturm'", "scientificName": "Rudbeckia fulgida var. sullivantii", "cultivar": "Goldsturm", "taxonRank": "cultivar", "commonNames": ["black-eyed Susan 'Goldsturm'"], "aliases": ["Rudbeckia fulgida 'Goldsturm'", "Rudbeckia 'Goldsturm'"], "growthForm": "forb"}),
    ("Hylotelephium", {"id": "hylotelephium-autumn-joy", "taxonRank": "cultivar", "growthForm": "forb", "aliases_add": ["Sedum 'Herbstfreude'", "Hylotelephium 'Herbstfreude'", "Sedum 'Autumn Joy'"], "cultivar_ctx": "Herbstfreude"}),
    ("Nepeta", {"id": "nepeta-racemosa-walkers-low", "name": "Nepeta racemosa 'Walker's Low'", "scientificName": "Nepeta racemosa", "cultivar": "Walker's Low", "taxonRank": "cultivar", "commonNames": ["catmint 'Walker's Low'"], "aliases": ["Nepeta 'Walker's Low'", "Nepeta × faassenii 'Walker's Low'"], "growthForm": "forb"}),
    ("Lavandula", {"id": "lavandula-angustifolia", "growthForm": "shrub", "cultivar_ctx": "Hidcote"}),
    ("Geranium", {"id": "geranium-rozanne", "name": "Geranium 'Gerwat' ROZANNE", "scientificName": "Geranium", "cultivar": "Gerwat (ROZANNE)", "taxonRank": "cultivar", "commonNames": ["Rozanne cranesbill"], "aliases": ["Geranium 'Rozanne'", "Geranium Rozanne"], "growthForm": "forb"}),
    ("Aster × frikartii", {"id": "aster-x-frikartii-monch", "name": "Aster × frikartii 'Mönch'", "scientificName": "Aster × frikartii", "cultivar": "Mönch", "taxonRank": "cultivar", "commonNames": ["Frikart's aster 'Mönch'"], "aliases": ["Aster x frikartii 'Monch'", "Aster frikartii Monch"], "growthForm": "forb"}),
    ("Camassia leichtlinii", {"id": "camassia-leichtlinii", "name": "Camassia leichtlinii", "scientificName": "Camassia leichtlinii", "taxonRank": "species", "commonNames": ["great camas"], "growthForm": None, "growthFormBasis": None}),
    ("Symphyotrichum subspicatum", {"id": "symphyotrichum-subspicatum", "name": "Symphyotrichum subspicatum", "scientificName": "Symphyotrichum subspicatum", "taxonRank": "species", "commonNames": ["Douglas aster"], "aliases": ["Aster subspicatus", "Aster subspicata"], "growthForm": "forb"}),
    ("Struthiopteris spicant", {"id": "struthiopteris-spicant", "growthForm": "fern", "aliases_add": ["Blechnum spicant"]}),
    ("Mahonia nervosa", {"id": "mahonia-nervosa", "name": "Mahonia nervosa", "scientificName": "Mahonia nervosa", "taxonRank": "species", "commonNames": ["dull Oregon grape"], "aliases": ["Berberis nervosa"], "growthForm": "shrub"}),
    ("Epimedium", {"id": "epimedium-x-perralchicum-frohnleiten", "name": "Epimedium × perralchicum 'Fröhnleiten'", "scientificName": "Epimedium × perralchicum", "cultivar": "Fröhnleiten", "taxonRank": "cultivar", "commonNames": ["barrenwort 'Frohnleiten'"], "aliases": ["Epimedium x perralchicum 'Frohnleiten'", "Epimedium 'Frohnleiten'"], "growthForm": "forb"}),
]
NOT_ADDED = ["Hakonechloa macra"]

# ---- the fixed reading tables ------------------------------------------------------------------------------------------
LIGHT_WORDS = [  # (phrase in the source's light line, exposure categories of the existing vocabulary)
    ("full sun to deep shade", ["exposure:full_sun", "exposure:part_sun_part_shade", "exposure:filtered_shade", "exposure:deep_shade"]),
    ("full sun to dappled shade", ["exposure:full_sun", "exposure:part_sun_part_shade", "exposure:filtered_shade"]),
    ("full sun or light to open shade", ["exposure:full_sun", "exposure:part_sun_part_shade"]),
    ("light to deep shade", ["exposure:part_sun_part_shade", "exposure:filtered_shade", "exposure:deep_shade"]),
    ("light to dappled shade", ["exposure:part_sun_part_shade", "exposure:filtered_shade"]),
    ("full sun, part sun, shade", ["exposure:full_sun", "exposure:part_sun_part_shade", "exposure:shade"]),
    ("full sun, part sun", ["exposure:full_sun", "exposure:part_sun_part_shade"]),
    ("part sun, shade", ["exposure:part_sun_part_shade", "exposure:shade"]),
    ("full sun", ["exposure:full_sun"]), ("part sun", ["exposure:part_sun_part_shade"]), ("shade", ["exposure:shade"]),   # R1: the bare word of a three-step scale (sun / part sun / shade) is generic shade; it does not say deep or filtered
]
GG_MOISTURE = {"average tolerance": ["water:average"], "drought tolerant": ["water:dry", "water:average"], "wet tolerant": ["water:moist", "water:wet"]}
SEASON_MONTHS = {"spring": [3, 4, 5], "summer": [6, 7, 8], "fall": [9, 10, 11], "autumn": [9, 10, 11], "winter": [12, 1, 2]}
GG_USE = {"ground cover": "use:ground_cover", "mass planting": "use:group_or_mass_planting", "accent": "use:accent_plant", "containers": "use:container_planting", "edging": "use:edging", "naturalize": "use:naturalizing", "specimen": "use:specimen_plant"}
WINTER_NOTE = {"calamagrostis-x-acutiflora-karl-foerster": "flower plumes stand from summer through winter", "sesleria-autumnalis": "inflorescences in fall and winter"}


def gpp_water(text):
    t = text.lower()
    if "drought tolerant" in t: return ["water:dry", "water:average"], True
    if "regular" in t: return ["water:moist"], False
    if "occasional" in t: return ["water:average"], False
    return None, False


def light(text):
    t = text.lower().strip()
    for phrase, cats in LIGHT_WORDS:
        if t == phrase: return cats
    for phrase, cats in LIGHT_WORDS:
        if phrase in t: return cats
    return None


def metres(text):
    if not text or "not available" in text.lower(): return None
    m = re.findall(r"\(([\d.]+) meters\)", text)
    if m: return float(m[0]), float(m[0])
    n = [float(x) for x in re.findall(r"([\d.]+)\s*m", text)]
    return (min(n), max(n)) if n else None


def months(text):
    if not text or text.lower() == "none": return None, None
    seasons = [s for s in re.split(r"[,\-–\s]+", text.lower()) if s in SEASON_MONTHS]
    if not seasons: return None, None
    if "-" in text or "–" in text:   # "summer-fall": a span
        order = ["winter", "spring", "summer", "fall"]; a, b = order.index("fall" if seasons[0] == "autumn" else seasons[0]), order.index("fall" if seasons[-1] == "autumn" else seasons[-1]); seasons = order[a:b + 1]
    ms = sorted({m for s in seasons for m in SEASON_MONTHS[s]})
    return ms, seasons


def colours(text):
    if not text or text.lower() == "none": return None
    return [c.strip().capitalize() for c in re.split(r"[;,]", text) if c.strip()]


def main():
    research = json.load(open(os.path.join(SRC, "regional_research_2026-11-29.json"), encoding="utf-8"))
    by = {}
    for p in research["plants"]:
        for prefix, ent in PLANTS:
            if p["requested"].startswith(prefix): by[ent["id"]] = p
    plants, claims = [], []

    def claim(pid, field, n, value, statement, place, source, url, original, cultivar=None, kind="attribute"):
        claims.append({"id": f"{pid}:{field}:{n}", "subject": pid, "subjects": [pid], "objects": [], "evidenceStatus": "unverified", "active": True, "confidence": None, "origin": "layer", "layer": LAYER_NAME, "legacyRef": None, "field": field, "value": value, "statement": statement, "place": place, "original": original,
                       "context": {"text": {"gpp": "Great Plant Picks, maritime Pacific Northwest (Eugene to Vancouver)", "growgreen": "Grow Green Guide, Metro Vancouver", "eflora": "E-Flora BC atlas page", "iscbc": "Invasive Species Council of BC, 'Identify' species index only"}[source], "time": [], "conditions": [], "cultivar": cultivar, "scope": "source"},
                       "source": {"id": source, "type": "regional_programme" if source in ("gpp", "growgreen") else "database", "url": url, "accessed": ACCESSED, "also": []}, "knowledgeKind": kind, "review": "proposed 2026-11-29; value and licence not yet reviewed by the researcher"})

    for prefix, ent in PLANTS:
        ent = dict(ent); pid = ent["id"]; r = by[pid]; cult_ctx = ent.pop("cultivar_ctx", None); add_alias = ent.pop("aliases_add", None)
        cultivar = ent.get("cultivar") or cult_ctx
        if "growthFormBasis" not in ent and ent.get("growthForm"): ent["growthFormBasis"] = "plant type as listed by the regional source (" + ("Great Plant Picks" if r["gpp"].get("found") else "Grow Green Guide") + ")"
        if add_alias: ent["aliasesAdd"] = add_alias
        plants.append(ent)
        g, w, e, i = r["gpp"], r["growgreen"], r.get("eflora") or {}, r.get("iscbc") or {}
        if g.get("found"):
            u = g["url"]; nm = g["name_on_page"]
            claim(pid, "regional_selection", "gpp01", {"kind": "categorical", "data": {"programme": "gpp", "list": "Great Plant Picks"}}, f"Great Plant Picks lists {nm}: a selection made for gardens of the maritime Pacific Northwest. A regional selection says nothing about one particular site.", "place:pnw", "gpp", u, nm, cultivar, "list_membership")
            cats = light(g["sun"] or "")
            if cats: claim(pid, "exposure", "gpp01", {"kind": "categorical", "data": cats, "value_label": [c.split(":")[1].replace("_", " ") for c in cats]}, f"Great Plant Picks gives the light exposure as {g['sun']}.", "place:pnw", "gpp", u, g["sun"], cultivar)
            if g.get("water"):
                wc, drought = gpp_water(g["water"])
                if wc: claim(pid, "water_drainage", "gpp01", {"kind": "categorical", "data": wc, "value_label": [c.split(":")[1] for c in wc], "reads": "the source's watering line (a need for watering, read here as a soil-moisture tolerance)"}, "Great Plant Picks describes its watering need in the region" + (" as drought tolerant once established." if drought else " as regular." if wc == ["water:moist"] else " as occasional."), "place:pnw", "gpp", u, g["water"], cultivar)
                if drought: claim(pid, "resistances", "gpp01", {"kind": "categorical", "data": ["stress:drought"], "value_label": ["drought"]}, "Great Plant Picks: drought tolerant once established.", "place:pnw", "gpp", u, g["water"], cultivar)
            for field, key, word in (("mature_height", "height", "height"), ("mature_spread", "width", "width")):
                mm = metres(g.get(key))
                if mm: claim(pid, field, "gpp01", {"kind": "quantitative", "data": {"min": mm[0], "max": mm[1], "unit": "m", "raw": g[key], "measure": "10-year size as labelled by the source"}}, f"Great Plant Picks gives a 10-year {word} of {mm[0]:g} m.", "place:pnw", "gpp", u, g[key], cultivar)
            z = re.findall(r"(\d+)\s*to\s*(\d+)", g.get("hardiness") or "")
            if z and "USDA" in g["hardiness"]: claim(pid, "hardiness_zone", "gpp01", {"kind": "quantitative", "data": {"min": int(z[0][0]), "max": int(z[0][1]), "unit": "USDA"}}, f"Great Plant Picks gives USDA zones {z[0][0]} to {z[0][1]}.", "place:pnw", "gpp", u, g["hardiness"], cultivar)
            d = {}
            ms, seasons = months(g.get("bloom_time"))
            if ms: d.update({"flowering_seasons": seasons, "resolution": "season"})
            if g.get("foliage_type") in ("evergreen", "deciduous"): d["evergreen"] = g["foliage_type"] == "evergreen"
            elif g.get("foliage_type"): d["evergreen"] = g["foliage_type"]
            fc = colours(g.get("flower_color"))
            if fc: d["flower_colour"] = fc
            if pid in WINTER_NOTE: d["winter_interest"] = WINTER_NOTE[pid]; d["winter_interest_kind"] = "persistent_inflorescence"
            if d: claim(pid, "seasonal_interest", "gpp01", {"kind": "categorical", "data": d}, "Great Plant Picks: " + "; ".join(([f"flowering time {g['bloom_time']} (season words only: the source gives no months)"] if ms else []) + ([f"{g['foliage_type']} foliage"] if g.get("foliage_type") else []) + ([WINTER_NOTE[pid]] if pid in WINTER_NOTE else [])) + ".", "place:pnw", "gpp", u, "; ".join(str(x) for x in (g.get("bloom_time"), g.get("foliage_type"), g.get("flower_color")) if x), cultivar)
            if (g.get("other_short_facts") or {}).get("Resistant to") and "deer" in g["other_short_facts"]["Resistant to"].lower(): claim(pid, "resistances", "gpp02", {"kind": "categorical", "data": ["browsing:deer"], "value_label": ["deer"]}, "Great Plant Picks lists it as resistant to deer.", "place:pnw", "gpp", u, g["other_short_facts"]["Resistant to"], cultivar)
        if w.get("found"):
            u = w["url"]; nm = w["name_on_page"]
            claim(pid, "regional_selection", "gg01", {"kind": "categorical", "data": {"programme": "growgreen", "list": "Grow Green Guide plant gallery"}}, f"The Grow Green Guide (Metro Vancouver with UBC Botanical Garden) lists {nm} among its plants for the region. A regional list says nothing about one particular site.", "place:vancouver", "growgreen", u, nm, cultivar, "list_membership")
            cats = light(w["sun"] or "")
            if cats: claim(pid, "exposure", "gg01", {"kind": "categorical", "data": cats, "value_label": [c.split(":")[1].replace("_", " ") for c in cats]}, f"Grow Green Guide gives the sunlight requirement as {w['sun']}.", "place:vancouver", "growgreen", u, w["sun"], cultivar)
            sm = GG_MOISTURE.get((w.get("soil_moisture") or "").lower())
            if sm: claim(pid, "water_drainage", "gg01", {"kind": "categorical", "data": sm, "value_label": [c.split(":")[1] for c in sm], "reads": "the source's three-step soil-moisture line: drought tolerant = dry to average, average tolerance = average, wet tolerant = moist to wet"}, f"Grow Green Guide gives its soil moisture as: {w['soil_moisture'].lower()}.", "place:vancouver", "growgreen", u, w["soil_moisture"], cultivar)
            tol = {"drought tolerant": "stress:drought", "wet tolerant": "stress:wet_soil"}.get((w.get("soil_moisture") or "").lower()); res = ([tol] if tol else []) + (["browsing:deer"] if w.get("resistance") and "deer" in w["resistance"].lower() else [])
            if res: claim(pid, "resistances", "gg01", {"kind": "categorical", "data": res, "value_label": [c.split(":")[1] for c in res]}, "Grow Green Guide: " + ", ".join(c.split(":")[1].replace("_", " ") for c in res) + " (as tolerance or resistance).", "place:vancouver", "growgreen", u, "; ".join(x for x in (w.get("soil_moisture"), w.get("resistance")) if x), cultivar)
            for field, key, word in (("mature_height", "height", "height"), ("mature_spread", "spread", "spread")):
                mm = metres(w.get(key))
                if mm: claim(pid, field, "gg01", {"kind": "quantitative", "data": {"min": mm[0], "max": mm[1], "unit": "m", "raw": w[key]}}, f"Grow Green Guide gives a {word} of {mm[0]:g}" + (f"–{mm[1]:g}" if mm[1] != mm[0] else "") + " m.", "place:vancouver", "growgreen", u, w[key], cultivar)
            z = re.findall(r"(\d+)\s*to\s*(\d+)", w.get("hardiness") or "")
            if z: claim(pid, "hardiness_zone", "gg01", {"kind": "quantitative", "data": {"min": int(z[0][0]), "max": int(z[0][1]), "unit": "zone (scale not named on the page)"}}, f"Grow Green Guide gives hardiness {z[0][0]} to {z[0][1]}; the page does not name the scale, so the value is kept and not compared.", "place:vancouver", "growgreen", u, w["hardiness"], cultivar)
            d = {}
            ms, seasons = months(w.get("bloom_time"))
            if ms: d.update({"flowering_seasons": seasons, "resolution": "season"})
            if (w.get("foliage_type") or "").lower() in ("evergreen", "deciduous"): d["evergreen"] = w["foliage_type"].lower() == "evergreen"
            fc = colours(w.get("bloom_colour"))
            if fc: d["flower_colour"] = fc
            if d: claim(pid, "seasonal_interest", "gg01", {"kind": "categorical", "data": d}, "Grow Green Guide: " + "; ".join(([f"bloom time {w['bloom_time']} (season words only: the source gives no months)"] if ms else []) + ([f"{w['foliage_type'].lower()} foliage"] if w.get("foliage_type") else [])) + ".", "place:vancouver", "growgreen", u, "; ".join(str(x) for x in (w.get("bloom_time"), w.get("foliage_type"), w.get("bloom_colour")) if x and x != "None"), cultivar)
            eco = (["ecology:pollinator"] if w.get("priorities") and re.search(r"bees|butterflies", w["priorities"]) else []) + (["ecology:supports_birds"] if w.get("priorities") and "birds" in w["priorities"] else [])
            if eco: claim(pid, "ecological_value", "gg01", {"kind": "categorical", "data": eco, "value_label": [c.split(":")[1].replace("_", " ") for c in eco]}, "Grow Green Guide marks it: " + w["priorities"].lower() + ".", "place:vancouver", "growgreen", u, w["priorities"], cultivar)
            uses = [GG_USE[x.strip().lower()] for x in (w.get("landscape_use") or "").split(",") if x.strip().lower() in GG_USE]
            if uses: claim(pid, "landscape_use", "gg01", {"kind": "categorical", "data": uses, "value_label": [c.split(":")[1].replace("_", " ") for c in uses]}, "Grow Green Guide lists these landscape uses: " + w["landscape_use"].lower() + ".", "place:vancouver", "growgreen", u, w["landscape_use"], cultivar)
            if w.get("native") in ("Yes", "No"): claim(pid, "origin_status", "gg01", {"kind": "categorical", "data": {"status": "native" if w["native"] == "Yes" else "non_native", "as": "the list's Native line"}}, f"Grow Green Guide marks it as {'native' if w['native'] == 'Yes' else 'not native'}. An origin is not a suitability.", "place:vancouver", "growgreen", u, "Native: " + w["native"], cultivar)
        if e.get("checked") and e.get("origin_status_as_shown"):
            claim(pid, "origin_status", "eflora01", {"kind": "categorical", "data": {"status": e["origin_status_as_shown"].lower(), "as": "Origin Status on the atlas page"}}, f"E-Flora BC shows the origin status {e['origin_status_as_shown']} for {e.get('name_on_page') or pid}. An origin is not a suitability.", "place:bc", "eflora", e["url"], "Origin Status: " + e["origin_status_as_shown"])
        if i.get("listed") is False and i.get("url"):
            claim(pid, "invasive_status", "iscbc01", {"kind": "categorical", "data": "invasive:not_listed", "value_label": "not_listed"}, "Not among the species pages of the Invasive Species Council of BC 'Identify' index as consulted on 2026-11-29. Only this index was consulted; absence from it is not a legal clearance.", "place:bc", "iscbc", i["url"], "not found in the index")

    t = research["terms"]
    doc = {"format": "planting-intelligence/knowledge-layer", "version": "1.0.0", "id": LAYER_ID, "title": LAYER_NAME, "visibility": "private", "accessed": ACCESSED,
           "licence": "NOT SETTLED. Great Plant Picks claims copyright in its text; the Grow Green Guide's copyright notice was not opened. Short structured values with page URL and attribution; kept local until the researcher decides, per source, what may be published.",
           "note": "Proposed regional records for the Mix Development Engine, read from public plant pages on the access date. Typed by tools/phase03_1/make_supplement.py from data/knowledge/private/src/regional_research_2026-11-29.json. Unverified. Season words are kept as season words and are never expanded into months.",
           "notAdded": [{"name": n, "why": "looked up as a control only; left out on purpose"} for n in NOT_ADDED],
           "readingTables": {"light": {p: c for p, c in LIGHT_WORDS}, "growGreenSoilMoisture": GG_MOISTURE, "growGreenLandscapeUse": GG_USE, "greatPlantPicksWatering": {"drought tolerant …": ["water:dry", "water:average"], "occasional …": ["water:average"], "regular …": ["water:moist"]}},
           "predicates": {"origin_status": {"label": "Origin status in the region", "group": "place", "note": "native or not, as a source lists it; an origin is not a suitability"}},
           "sources": [
               {"id": "gpp", "licence": "Checked 2026-11-29: footer claims copyright in text and photos for Great Plant Picks / Elisabeth Carey Miller Garden. The one terms page (" + t["gpp"]["url"] + ") covers images and the logo only; nothing read licenses reuse of text or plant data. Review pending."},
               {"id": "growgreen", "title": "Grow Green Guide (Metro Vancouver, in collaboration with UBC Botanical Garden)", "url": "https://growgreenguide.ca/", "licence": "Checked 2026-11-29: footer © Metro Vancouver, linking a 'Copyright and Disclaimer' PDF that was not opened in this phase. Review pending."},
               {"id": "eflora"}, {"id": "iscbc"}],
           "places": [], "plants": plants, "claims": claims}
    body = json.dumps({k: doc[k] for k in ("sources", "places", "plants", "claims", "predicates")}, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    doc["revision"] = "kl-" + hashlib.sha256(body.encode("utf-8")).hexdigest()[:12]
    json.dump(doc, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    per = {}
    for c in claims: per[c["subject"]] = per.get(c["subject"], 0) + 1
    print(doc["revision"], "·", len(plants), "plants,", len(claims), "claims ->", os.path.relpath(OUT, ROOT)); print(per)


if __name__ == "__main__":
    main()
