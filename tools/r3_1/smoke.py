"""R3.1 smoke check: the minimal acceptance of docs/r3-1 (IMPLEMENTATION_CONTRACT section 8), without pictures.

    python3 -I tools/r3_1/smoke.py                      # this checkout, served from 127.0.0.1
    GP_URL=https://kaiyankay.github.io/Generative-Planting-Dev/ python3 -I tools/r3_1/smoke.py     # the published page

Headless Chrome over CDP (tools/lib/cdp.py, standard library only). Every check is an assertion on the page's own state
(window.GP) or on the DOM; nothing is drawn to a file. No model is called: the last check asserts that the page made no
request to a provider. Prints PASS / FAIL / SKIP per check and exits 1 if anything failed.
"""
import json, os, sys, threading, time
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools")); sys.path.insert(0, os.path.join(ROOT, "tools", "lib"))
import serve  # noqa: E402
from cdp import Chrome  # noqa: E402

PORT = 8921; URL = os.environ.get("GP_URL"); BASE = (URL.rstrip("/") + "/") if URL else f"http://127.0.0.1:{PORT}/"
RES = []
READY = "document.querySelector('#app') && document.querySelector('#app').dataset.ready === '1' && !!window.GP"
SLEEP = "await new Promise(r => setTimeout(r, %d));"


def rec(group, name, ok, detail=""):
    RES.append((group, name, ok, detail)); print(("PASS " if ok is True else "SKIP " if ok is None else "FAIL ") + f"[{group}] {name}" + (f"  -> {detail}" if detail and ok is not True else ""))


def js(c, body, wait=0):
    return json.loads(c.eval("(async () => { " + (SLEEP % wait if wait else "") + body + " })().then(v => JSON.stringify(v === undefined ? null : v))"))


def check(c, group, name, body, wait=0):
    try:
        v = js(c, body, wait); ok = v is True or (isinstance(v, dict) and v.get("ok") is True)
        rec(group, name, True if ok else (None if isinstance(v, dict) and v.get("skip") else False), "" if ok else json.dumps(v)[:600])
    except Exception as e:  # noqa: BLE001
        rec(group, name, False, str(e)[:600])


def open_(c, q=""):
    c.goto(BASE + "index.html" + q); c.wait_for(READY, timeout=120)


def main():
    srv = None
    if not URL: srv = serve.make(PORT); threading.Thread(target=srv.serve_forever, daemon=True).start()
    t0 = time.time()
    with Chrome(1440, 900, 1) as c:
        # ---------------------------------------------------------------- Intro and one project
        open_(c, "")
        check(c, "intro", "a bare first visit opens the Intro with three ways in", "const s = GP.design.intro.state(); return s.open && !s.entry && document.querySelectorAll('[data-start-card]').length === 3 && GP.design.stage() === 'intro';", 400)
        check(c, "intro", "before the demo is chosen the project holds no photograph", "return GP.design.intro.state().attachments.length === 0 && !document.querySelector('#intro [data-attachments]');")
        check(c, "intro", "the demo photograph loads from this site (no broken image)", "const i = document.querySelector('[data-demo-photo]'); if (!i) return { ok: false, why: 'no image' }; if (!i.complete) await new Promise(r => { i.onload = i.onerror = r; }); return { ok: i.naturalWidth > 0 && new URL(i.src).origin === location.origin, w: i.naturalWidth, src: i.src };")
        check(c, "intro", "Interpret is offline: it saves the words and says nothing was interpreted", "const t = document.querySelector('#introText'); t.value = 'A low meadow along the mall'; t.dispatchEvent(new Event('input')); document.querySelector('[data-interpret]').click(); const m = document.querySelector('[data-intro-msg]'); return { ok: !!m && /not connected/.test(m.textContent) && GP.design.intro.state().kept === 'A low meadow along the mall' && GP.design.ai.state().requests === 0, msg: m && m.textContent };")
        check(c, "intro", "Create a site is said to be unavailable, not simulated", "document.querySelector('[data-start=\"create\"]').click(); const m = document.querySelector('[data-intro-msg]'); return !!m && m.dataset.introMsg === 'warn' && GP.design.intro.state().open && !GP.design.intro.state().entry;")
        check(c, "intro", "Main Mall Demo opens 01 with the model, the Layers tree and the photograph as a reference", "document.querySelector('[data-start=\"demo\"]').click(); await new Promise(r => setTimeout(r, 3200)); const s = GP.design.intro.state(); return { ok: !s.open && s.entry === 'demo' && GP.design.stage() === 'site' && s.attachments.some(a => a.kind === 'demo-photo') && document.querySelectorAll('#ltree [data-lt-row]').length >= 8 && !document.querySelector('#siteinsp').hidden && GP.site.buildings.length > 0, s, rows: document.querySelectorAll('#ltree [data-lt-row]').length };")
        # ---------------------------------------------------------------- 01 Site Setup
        check(c, "01", "Plan and Axo only: no separate Section mode is offered", "const b = [...document.querySelectorAll('#views button')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.dataset.v); return { ok: b.join() === 'axo,plan', b };")
        check(c, "01", "an object of the tree is read as Geometry / Properties / Source", "GP.design.siteSetup.select('existingTrees'); const out = {}; for (const t of ['geometry', 'properties', 'source']) { GP.design.siteSetup.tab(t); out[t] = document.querySelector('#siteinsp .body').innerText.length; } return { ok: document.querySelector('[data-site-object]').dataset.siteObject === 'existingTrees' && out.geometry > 80 && out.properties > 40 && out.source > 40, out };")
        check(c, "01", "hiding a layer changes the display only", "const before = GP.site.buildings.length; document.querySelector('[data-lt-vis=\"site.buildings\"]').click(); await new Promise(r => setTimeout(r, 200)); const hidden = document.querySelector('[data-lt-vis=\"site.buildings\"]').getAttribute('aria-pressed') === 'false'; return hidden && GP.site.buildings.length === before;")
        check(c, "01", "a tree marked for removal marks sun and canopy as outdated; no value is changed", "const D = GP.design, id = GP.site.doc.layers.existingTrees[0].id, c0 = JSON.stringify(D.getCells('all').slice(0, 40)); D.siteSetup.setTreeStatus(id, 'remove'); const st = D.siteSetup.stale().map(s => s.field); const same = JSON.stringify(D.getCells('all').slice(0, 40)) === c0; return { ok: st.includes('sunExposure') && st.includes('underCrown') && same && !!document.querySelector('[data-site-stale]'), st, same };", 200)
        # ---------------------------------------------------------------- reload: one project
        open_(c, "?motion=0")
        check(c, "project", "a reload keeps the project: entry, words, layer visibility, tree statement", "const s = GP.design.intro.state(), P = GP.design.project.d; return { ok: !s.open && s.entry === 'demo' && s.kept === 'A low meadow along the mall' && document.querySelector('[data-lt-vis=\"site.buildings\"]').getAttribute('aria-pressed') === 'false' && Object.values(P.site.treeStatus).includes('remove'), s };", 600)
        # ---------------------------------------------------------------- 02 Spatial Design
        check(c, "02", "three peer modes on one canvas; Conditions are complete with no bed", "const D = GP.design; D.setStage('spatial'); await new Promise(r => setTimeout(r, 900)); D.spatial.set('conditions'); await new Promise(r => setTimeout(r, 500)); const tabs = [...document.querySelectorAll('#modes [role=tab]')].map(e => e.dataset.step); return { ok: tabs.join() === 'conditions,beds,zones' && D.getBeds().length === 0 && D.getCells('all').length > 1000 && D.getClassLegend('all').classes.length > 1, tabs, beds: D.getBeds().length };")
        check(c, "02", "the tree holds Individual conditions and Derived classifications as two groups", "const g = [...document.querySelectorAll('#ltree .lt-branch-label')].map(e => e.textContent); return { ok: g.join('|') === 'Individual conditions|Derived classifications' && document.querySelectorAll('#ltree [data-lt-field]').length >= 6 && document.querySelectorAll('#ltree [data-lt-class]').length >= 3, g };")
        check(c, "02", "an individual condition is read with unit, areas, source; unknown stays unknown; the outdated mark shows", "const D = GP.design; D.spatial.pickRawField('sunExposure'); await new Promise(r => setTimeout(r, 400)); const bins = document.querySelectorAll('[data-raw-bin]').length, src = !!document.querySelector('[data-raw-source]'), stale = !!document.querySelector('[data-raw-stale]'); D.spatial.pickRawField('soilPH'); await new Promise(r => setTimeout(r, 400)); const unk = !!document.querySelector('[data-raw-unknown]') && !!document.querySelector('[data-raw-bin=\"unknown\"]'); D.spatial.pickDerived('habitat'); return { ok: bins >= 2 && src && stale && unk, bins, src, stale, unk };")
        check(c, "02", "Beds: one floating row of tools in groups; Curve is marked as not available", "const D = GP.design; D.spatial.set('beds'); await new Promise(r => setTimeout(r, 600)); const g = [...document.querySelectorAll('#bedbar [data-toolgroup]')].map(e => e.dataset.toolgroup), curve = document.querySelector('[data-bedtool=\"curve\"]'); return { ok: g.length === 4 && curve.disabled && !document.querySelector('#bedbar').hidden, g };")
        check(c, "02", "a bed gives Zones; a class lists the beds that hold it", "const D = GP.design; D.ui.instance().loadExample(); await new Promise(r => setTimeout(r, 700)); const n = D.getBeds().length; D.spatial.set('zones'); await new Promise(r => setTimeout(r, 600)); const S = D.getOverlaySummary(); const first = document.querySelector('#dinspect [data-zone-classes] .cbtn'); if (first) first.click(); await new Promise(r => setTimeout(r, 300)); return { ok: n >= 1 && D.spatial.mode() === 'zones' && S.bedsAreaM2 > 0 && !!document.querySelector('[data-zone-beds]') && /read only/.test(document.querySelector('#work [data-doing]').textContent), n, area: S.bedsAreaM2 };")
        check(c, "02", "Clear beds keeps Conditions; Zones are empty; Undo brings the beds back", "const D = GP.design, cls = D.getClassLegend('all').classes.length, cells = D.getCells('all').length; D.spatial.set('beds'); await new Promise(r => setTimeout(r, 400)); const n = D.getBeds().length; document.querySelector('[data-bedtool=\"clear\"]').click(); await new Promise(r => setTimeout(r, 400)); const a = { beds: D.getBeds().length, cls: D.getClassLegend('all').classes.length, cells: D.getCells('all').length }; D.spatial.set('zones'); await new Promise(r => setTimeout(r, 400)); const empty = !!document.querySelector('[data-zones-empty]'); D.ui.instance().undo(); await new Promise(r => setTimeout(r, 400)); return { ok: a.beds === 0 && a.cls === cls && a.cells === cells && empty && D.getBeds().length === n, a, empty, back: D.getBeds().length };")
        # ---------------------------------------------------------------- 03 / 04 / 05 and the whole chain
        EXTRA(c)
        # ---------------------------------------------------------------- no model was called
        check(c, "api", "the page made no request to a provider and reports itself offline", "const s = GP.design.ai.state(), p = GP.design.ai.status(); return { ok: s.requests === 0 && !s.live, requests: s.requests, live: s.live };")
    if srv: srv.shutdown()
    n = len(RES); ok = sum(1 for r in RES if r[2] is True); skip = sum(1 for r in RES if r[2] is None); fail = n - ok - skip
    print(f"\n{ok} passed, {fail} failed, {skip} skipped of {n} in {round(time.time() - t0, 1)} s at {BASE}")
    sys.exit(1 if fail else 0)


def EXTRA(c):
    W = "const w = (ms) => new Promise(r => setTimeout(r, ms)); const D = GP.design; "
    # ---------------------------------------------------------------- 03 Intention & Mix
    check(c, "03", "the demo design loads; stage 03 shows six stages, four optional planting systems and no long dropdown", W + "await D.compose.demo(); await w(1200); D.setStage('mix'); await w(1500); const f = document.querySelectorAll('.mx .workflow button').length, sys = D.mix.systems().length, sel = document.querySelectorAll('.mx select').length; return { ok: f === 6 && sys === 4 && sel === 0 && D.mix.state().view === 'site', f, sys, sel, view: D.mix.state().view };")
    check(c, "03", "a planting system drafts mixes by rules (or says why not): Discover, offline", W + "await D.mix.runSystem('struct:matrix-based'); await w(1200); const v = D.mix.state().view, t = document.body.innerText; return { ok: v === 'board' && D.ai.state().requests === 0 && t.length > 400, v };")
    check(c, "03", "My Palette is grouped by planting system, with Compare and no Group-by control", W + "D.mix.go('palette'); await w(900); const t = document.body.innerText; return { ok: /grouped by planting system/i.test(t) && /Compare/.test(t) && document.querySelectorAll('.mx select').length === 0, head: t.slice(0, 300) };")
    check(c, "03", "every saved mix answers for each placement kind; none is bound to one (engine, palette 0.4)", W + "const s = D.mix.session(), ids = s.palette.slice(), r = ids.map(id => ['area', 'pattern', 'row'].map(k => { const x = s.canPlaceAs(id, k); return typeof x.ready === 'boolean' && !!x.state; })); return { ok: ids.length >= 4 && r.every(a => a.every(Boolean)), ids };")
    # ---------------------------------------------------------------- 04 Composition
    check(c, "04", "one workbench: Layers tree and palette left, grouped floating tools, inspector, offline command bar", W + "D.setStage('composition'); await w(1800); const acts = new Set([...document.querySelectorAll('.cx [data-act]')].map(e => e.dataset.act)), t = document.body.innerText; return { ok: ['kind', 'tool', 'layer', 'view', 'schedule', 'undo'].every(a => acts.has(a)) && document.querySelectorAll('#cmptree [data-lt-mix]').length >= 3 && /OFFLINE/i.test(t) && D.compose.state().view === 'plan', acts: [...acts] };")
    check(c, "04", "the same mix is placed as Area, Pattern and Row in three places; counts and coordinates come from the engine", W + """const I = D.ui.instance().compose, P = I.P, M = 'mix.002', line = P.plan.list.find(a => a.pattern === 'row').line, before = P.plants().length; P.clear(); const out = {};
      const A = P.apply({ mixId: M, kind: 'area', target: { kind: 'bed', bedId: 'bed.003' }, seed: 11 }), B = P.apply({ mixId: M, kind: 'pattern', target: { kind: 'bed', bedId: 'bed.001' }, seed: 12 }), R = P.apply({ mixId: M, kind: 'row', line: { bedId: line.bedId, coordinates: line.coordinates }, seed: 13 });
      const L = P.plan.list.map(a => ({ id: a.id, kind: a.pattern, src: a.kindSource, n: (P.result(a.id) || { plants: [] }).plants.length, ok: (P.result(a.id) || {}).ok })); const pl = P.plants();
      I.sync && I.sync(); D.ui.instance().refresh(); await w(600);
      return { ok: L.length === 3 && new Set(L.map(x => x.kind)).size === 3 && L.every(x => x.src === 'assignment' && x.n > 0 && x.ok) && pl.every(q => Number.isFinite(q.x) && Number.isFinite(q.y)) && pl.length === L.reduce((s, x) => s + x.n, 0), L, before, now: pl.length };""")
    check(c, "04", "no kind and no saved preference: the engine refuses instead of defaulting to an area fill", W + "const I = D.ui.instance().compose, P = I.P, m = P.plan.mix('mix.004'), keep = m.placementRules.pattern; m.placementRules.pattern = null; let code = null; try { P.apply({ mixId: 'mix.004', target: { kind: 'bed', bedId: 'bed.002' }, seed: 5 }); } catch (e) { code = e.code || String(e); } m.placementRules.pattern = keep; return { ok: code === 'NO_KIND', code };")
    check(c, "04", "a trial stays out of the committed result, the Schedule and Overview; Discard removes it", W + """const I = D.ui.instance().compose, P = I.P, committed = P.schedule().plants; let t = null, err = null; try { t = P.apply({ mixId: 'mix.001', kind: 'pattern', target: { kind: 'bed', bedId: 'bed.002' }, seed: 21, options: { trial: true } }); } catch (e) { err = (e.code || '') + ' ' + e.message; }
      if (err) return { ok: false, err }; const tr = P.trials(), sched = P.schedule().plants; D.setStage('overview'); await w(1500); const ov = D.overview.state().committed; D.setStage('composition'); await w(1200);
      for (const x of P.trials()) P.cancelTrial(x.id || x.assignmentId || x); const after = P.trials().length;
      return { ok: tr.length === 1 && sched === committed && ov === committed && after === 0 && P.schedule().plants === committed, trials: tr.length, sched, committed, ov, after };""")
    check(c, "04", "a functional layer can be hidden (display only) and locked (kept by the engine); Undo restores a removal", W + """const I = D.ui.instance().compose, P = I.P, nodes = D.compose.layerNodes(), n0 = P.plants().length; if (!nodes.length || !nodes[0].children.length) return { ok: false, why: 'no layer nodes' };
      const key = nodes[0].children[0].key, eye = document.querySelector(`#cmptree [data-lt-vis="${key}"]`); if (eye) eye.click(); await w(300); const hidden = !!D.project.d.layers.hidden[key], same = P.plants().length === n0; if (eye) document.querySelector(`#cmptree [data-lt-vis="${key}"]`).click(); await w(200);
      const lk = document.querySelector(`#cmptree [data-lt-lock="${key}"]`); if (lk) lk.click(); await w(400); const locks = D.compose.state().locks, locked = !!D.project.d.layers.locked[key];
      const a0 = P.plan.list.length; P.remove(P.plan.list[P.plan.list.length - 1].id); const a1 = P.plan.list.length; P.undo(); const a2 = P.plan.list.length;
      return { ok: hidden && same && locked && locks > 0 && a1 === a0 - 1 && a2 === a0, hidden, same, locked, locks, a0, a1, a2 };""")
    # ---------------------------------------------------------------- 05 Overview
    check(c, "05", "Overview opens on a bed with committed plants; Whole site is one click away; nothing is editable", W + "const I = D.ui.instance().compose; I.save && I.save(); D.setStage('overview'); await w(1800); const O = D.overview, s = O.state(), f0 = s.focus; O.setFocus('site'); await w(700); const s2 = O.state(); O.setFocus(f0); await w(500); return { ok: s.on && !!f0 && f0 !== 'site' && s.committed > 0 && s2.focus === 'site' && s2.shown === s2.committed && document.querySelectorAll('.ov .workflow button').length === 6, f0, committed: s.committed, shown: s2.shown };")
    check(c, "05", "January to December: the same instances, positions and counts; only the look changes", W + "const O = D.overview; O.setFocus('site'); await w(500); O.setMonth(0); await w(300); const a = JSON.stringify(O.instances()), la = JSON.stringify(O.looks(0)); O.setMonth(6); await w(300); const b = JSON.stringify(O.instances()), lb = JSON.stringify(O.looks(6)); return { ok: a === b && a.length > 100 && la !== lb, n: O.instances().length, lookChanged: la !== lb };")
    check(c, "05", "a plant opens a side panel; read-only Layers open on demand; Realistic says what it is", W + "const O = D.overview, sp = O.species()[0]; O.selectPlant(sp.plantId); await w(400); const card = !!document.querySelector('[data-ovw-plantcard]'); O.layers(true); await w(400); const ro = /read only/i.test((document.querySelector('.ov .lt-top') || {}).textContent || ''), noLock = document.querySelectorAll('.ov [data-lt-lock]').length === 0; O.layers(false); O.setView('realistic'); await w(600); const note = !!document.querySelector('[data-ovw-realnote]'), llm = !!document.querySelector('[data-ovw-llm]'); O.setView('axo'); return { ok: card && ro && noLock && note, card, ro, noLock, note, llm };")
    check(c, "05", "an asset confirmation is kept with the project; the package counts equal the committed plants", W + "const O = D.overview, sp = O.species()[0]; O.confirm(sp.plantId, true); await w(200); const conf = !!D.project.d.assets.confirmed[sp.plantId]; const rows = O.exports.scheduleRows(), total = rows.reduce((s, r) => s + (r.quantity || r.count || 0), 0), csv = O.exports.scheduleCsv(), svg = O.exports.planSvg(), model = O.exports.modelJson(); return { ok: conf && total === O.state().committed && csv.length > 50 && /<svg/.test(svg) && !/WGS ?84/i.test((csv + (typeof model === 'string' ? model : JSON.stringify(model))).replace(/NOT WGS84/g, '')), conf, total, committed: O.state().committed };")
    # ---------------------------------------------------------------- the chain: reload inside 05, then back through the stages
    open_(c, "?step=overview&motion=0")
    check(c, "project", "a reload inside 05 comes back to 05 with the same committed plants, focus and confirmation", W + "await w(1500); const s = D.overview.state(); return { ok: D.stage() === 'overview' && s.committed > 0 && Object.keys(D.project.d.assets.confirmed).length >= 1, stage: D.stage(), committed: s.committed };")
    check(c, "project", "from 05 back to 02, 03, 04 and Intro: the same beds, mixes, plants and words everywhere", W + "const n = D.overview.state().committed, out = {}; D.setStage('spatial'); await w(1000); out.beds = D.getBeds().length; D.setStage('mix'); await w(1200); out.mixes = D.mix.session().palette.length; D.setStage('composition'); await w(1500); out.plants = D.ui.instance().compose.P.schedule().plants; D.setStage('intro'); await w(600); out.intro = D.intro.state(); D.setStage('site'); await w(600); return { ok: out.beds >= 3 && out.mixes >= 4 && out.plants === n && out.intro.open && out.intro.kept === 'A low meadow along the mall' && D.stage() === 'site', n, beds: out.beds, mixes: out.mixes, plants: out.plants };")


if __name__ == "__main__":
    main()
