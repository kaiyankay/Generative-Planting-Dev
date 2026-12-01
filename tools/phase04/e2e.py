"""Phase 04 · acceptance run of "Composition" in the REAL workspace page (headless Chrome, 127.0.0.1 only).

    .venv/bin/python tools/phase04/e2e.py              # every journey, local server
    GP_ONLY=2 .venv/bin/python tools/phase04/e2e.py    # one journey (1 states of the confirmed prototype · 2 new targets and edits · 3 window sizes)
    GP_URL=https://<pages>/ .venv/bin/python tools/phase04/e2e.py     # the same steps against a deployed page

Every step acts through the page: real mouse clicks on real controls and on the site canvas, the real placement engine
behind them, the real Main Mall site data. The page is opened with ?layers=public (the tracked public knowledge seed
alone), so the record holds nothing of a private layer and the run is the same on any checkout and on the deployed page.
The mixes are the hand-written examples of Phase 03 (not AI); the beds are the three sample beds of Phase 02.

Writes  docs/phase-04/qa/composition_e2e.json     every step with its evidence (text; tracked)
        docs/phase-04/qa-local/shots/*.png        the pictures (LOCAL, git-ignored: the public-release check accepts no
                                                  picture it cannot read; GP_SHOTS=<folder> writes them elsewhere)
No model is called; the last step of journey 1 reads the page's own request record.
"""
import json, os, sys, tempfile, threading, time
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools")); sys.path.insert(0, os.path.join(ROOT, "tools", "lib"))
import serve  # noqa: E402
from cdp import Chrome  # noqa: E402

PORT = 8894; ONLY = os.environ.get("GP_ONLY"); URL = os.environ.get("GP_URL"); BASE = (URL.rstrip("/") + "/") if URL else f"http://127.0.0.1:{PORT}/"
SHOTS = os.environ.get("GP_SHOTS") or os.path.join(ROOT, "docs", "phase-04", "qa-local", "shots" + ("-live" if URL else "")); OUT = os.path.join(ROOT, "docs", "phase-04", "qa", "composition_e2e" + ("_live" if URL else "") + ".json")
READY = "document.querySelector('#app').dataset.ready === '1' && window.GP && GP.design && GP.design.mix && (GP.design.mix.ready() || GP.design.mix.error())"
HELP = r"""
window.T = (() => {
  const C = GP.design.compose, P = () => C.project(), pin = (ring, x, y) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
  const inside = (mp, x, y) => mp.some((p) => pin(p[0], x, y) && !p.slice(1).some((h) => pin(h, x, y)));
  const dseg = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; let t = l ? ((px - a[0]) * dx + (py - a[1]) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); };
  const edge = (mp, x, y) => { let d = Infinity; for (const p of mp) for (const r of p) for (let i = 0; i < r.length - 1; i++) d = Math.min(d, dseg(x, y, r[i], r[i + 1])); return d; };
  // the point of an outline that lies deepest inside it (coarse), for a click that surely hits it
  const deep = (mp) => { let best = null, bd = -1; for (const p of mp) { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const q of p[0]) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); } const n = 36; for (let i = 1; i < n; i++) for (let j = 1; j < n; j++) { const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * j) / n; if (!inside([p], x, y)) continue; const d = edge([p], x, y); if (d > bd) { bd = d; best = [x, y]; } } } return best; };
  const bedMP = (id) => P().out.beds.find((b) => b.bedId === id).geometry.coordinates;
  const coords = () => P().plants().map((q) => [q.id, q.x, q.y, !!q.locked]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
  const vis = (sel) => { const e = document.querySelector(sel); if (!e) return false; const s = getComputedStyle(e), r = e.getBoundingClientRect(); return !e.hidden && s.display !== 'none' && s.visibility !== 'hidden' && r.width > 1 && r.height > 1; };
  const rect = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v * 10) / 10); };
  const txt = (sel) => { const e = document.querySelector(sel); return e ? e.innerText.replace(/\s+/g, ' ').trim() : null; };
  const insp = () => txt('#cmpinsp'), toast = () => (document.querySelector('#cmptoast').hidden ? null : txt('#cmptoast'));
  const asg = () => P().plan.list.map((a) => ({ id: a.id, mix: a.mixName, pattern: a.pattern, target: P().targetLabel(a), state: P().stateOf(a.id).state, plants: P().stateOf(a.id).plants, areaM2: a.areaM2 ?? null }));
  const set = (sel, value) => { const e = document.querySelector(sel); if (e.type === 'checkbox') e.checked = !!value; else e.value = value; e.dispatchEvent(new Event('change', { bubbles: true })); };
  return { C, P, inside, edge, deep, bedMP, coords, hash, vis, rect, txt, insp, toast, asg, set, sig: () => hash(JSON.stringify(coords())) };
})();
"""
results = []; pictures = {}


def main():
    os.makedirs(SHOTS, exist_ok=True); os.makedirs(os.path.dirname(OUT), exist_ok=True); srv = None
    if not URL: srv = serve.make(PORT); threading.Thread(target=srv.serve_forever, daemon=True).start()
    for jid, title, fn in (("1", "The states of the confirmed prototype, on the demo design placed by the engine", journey1), ("2", "New targets, overlaps, edits, trial, stale design, an area-only palette", journey2), ("3", "Window sizes 1440 x 900 and 1024 x 768", journey3)):
        if ONLY and ONLY != jid: continue
        print(f"\n== journey {jid} · {title}")
        for attempt in range(3):
            try:
                with Chrome(1440, 900, 1) as c: fn(Ctx(c, jid))
                break
            except FileNotFoundError: time.sleep(2)      # headless Chrome sometimes fails to start under load
    if srv: srv.shutdown()
    ok = sum(1 for r in results if r["ok"]); rec = {"ok": ok, "total": len(results), "ran": time.strftime("%Y-%m-%d %H:%M:%S"), "page": BASE + "index.html?layers=public", "runner": "headless Chrome over CDP: real mouse clicks on the page and on the site canvas", "label": "Real Main Mall site model; the three sample beds of Phase 02; the public knowledge seed alone; hand-written example mixes (not AI). Every count is computed on the page by the placement engine. No model was called; no ecological performance was validated.", "pictures": pictures, "steps": results}
    json.dump(rec, open(OUT, "w", encoding="utf-8"), indent=1, ensure_ascii=False); print(f"\n{ok}/{len(results)} steps passed · wrote {os.path.relpath(OUT, ROOT)} · pictures in {SHOTS}")
    sys.exit(0 if ok == len(results) else 1)


class Ctx:
    def __init__(self, c, jid): self.c = c; self.jid = jid
    def open(self, q="layers=public"):
        self.c.goto(BASE + "index.html?" + q); self.c.wait_for(READY, timeout=90); time.sleep(0.4)
    def J(self, expr): return json.loads(self.c.eval(f"JSON.stringify((() => {{ return {expr}; }})())") or "null")
    def run(self, body): return json.loads(self.c.eval("(async () => { " + body + " })().then((v) => JSON.stringify(v === undefined ? null : v))") or "null")
    def settle(self, s=0.45): time.sleep(s)
    def helpers(self): self.c.eval(HELP)
    def click(self, sel, wait=0.45):
        r = self.J(f"(() => {{ const e = document.querySelector({json.dumps(sel)}); if (!e) return null; e.scrollIntoView({{ block: 'nearest' }}); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, e.disabled ? 1 : 0]; }})()")
        if not r: raise RuntimeError("no element " + sel)
        if r[2]: raise RuntimeError("disabled: " + sel)
        self.c.click(r[0], r[1]); self.settle(wait)
    def ground(self, x, y, wait=0.5):
        p = self.J(f"T.C.screenOf({x}, {y})"); self.c.click(p[0], p[1]); self.settle(wait); return p
    def shot(self, name):
        path = os.path.join(SHOTS, name + ".png"); self.c.eval("document.querySelector('#cmptoast').hidden = true"); self.c.screenshot(path); pictures[name] = os.path.basename(path); return os.path.basename(path)
    def enter(self):
        self.click('#flow [data-stage="composition"]', 0.9); self.helpers(); self.c.wait_for("GP.design.compose.ready()", timeout=60); self.settle(0.5)
    def demo(self):
        self.click('[data-cmp-demo]'); self.click('#cmpmodal [data-act="demoYes"]', 0.3); self.c.wait_for("!T.C.state().busy && T.P().plants().length > 0 && document.querySelector('[data-cmp-tab=\"planting\"]').classList.contains('active')", timeout=90); self.settle(1.0)
    def step(self, sid, what, expect):
        def deco(fn):
            t = time.time()
            try: ev = fn() or {}; ok = bool(ev.pop("ok", True))
            except Exception as e: ev = {"error": f"{type(e).__name__}: {e}"[:900]}; ok = False
            results.append({"id": f"{self.jid}.{sid}", "what": what, "expected": expect, "ok": ok, "evidence": ev, "seconds": round(time.time() - t, 1), "consoleErrors": self.c.errors[:4]})
            print(("PASS " if ok else "FAIL ") + f"{self.jid}.{sid} {what}" + ("" if ok else "\n      -> " + json.dumps(ev, ensure_ascii=False)[:1400])); self.c.errors.clear(); return fn
        return deco


# ============================================================================================================== journey 1
def journey1(X):
    c, J, step = X.c, X.J, X.step
    X.open("layers=public")

    @step("01", "a new browser: open 04 Composition from the stage bar", "the stage opens on the same site; with no bed and no saved mix it says so, places nothing, and each message leads back to the stage that makes what is missing")
    def _():
        X.enter(); pic = X.shot("00_Empty"); a = {"step": J("GP.design.ui.state().step"), "noBeds": J("T.vis('[data-cmp-nobeds]')"), "noMix": J("T.vis('[data-cmp-nomix]')"), "apply": J("!!document.querySelector('[data-cmp-apply]')"), "plants": J("T.P().plants().length"), "operations": J("T.C.state().operations")}
        X.click('#cmpempty [data-stage="spatial"]', 0.8); s1 = J("GP.design.ui.state().step"); X.click('#flow [data-stage="composition"]', 0.9); X.click('#cmptray [data-stage="mix"]', 0.8); s2 = J("GP.design.ui.state().step"); X.click('#mixchrome [data-flow="composition"]', 0.9); s3 = J("GP.design.ui.state().step")
        return {"ok": a["step"] == "compose" and a["noBeds"] and a["noMix"] and not a["apply"] and a["plants"] == 0 and a["operations"] == [] and s1 in ("conditions", "beds") and s2 == "mix" and s3 == "compose", **a, "toSpatial": s1, "toMix": s2, "backFromMix": s3, "picture": pic}

    @step("02", "Load demo design: read the question, cancel, then load", "the loader asks before it replaces anything and cancelling changes nothing; then the three example mixes are placed by the engine on this page: 85, 95 and 5 plants, the same plants a fresh project gives for the same inputs, and the independent check passes")
    def _():
        X.click('[data-cmp-demo]'); q = J("T.txt('#cmpmodal')"); X.click('#cmpmodal [data-act="close"]'); b0 = J("GP.design.workspace.beds.length"); X.demo()
        ev = X.run("""const PL = await import('./src/place/index.js'), P = T.P(), F = new PL.CompositionProject({ out: P.out, palette: P.palette, siteDoc: GP.site.doc });
          for (const a of P.plan.list) F.apply(a.pattern === 'row' ? { mixId: a.mixId, line: { bedId: a.line.bedId, coordinates: a.line.coordinates }, seed: a.seed } : { mixId: a.mixId, target: a.target, seed: a.seed, ...(a.points ? { grid: { angleDeg: a.points.grid.angleDeg } } : {}) });
          const V = P.verify(); return { counts: P.plan.list.map((a) => [a.mixName, a.pattern, P.result(a.id).plants.length]), sameAsFresh: P.plan.list.every((a, i) => P.result(a.id).hash === F.result(F.plan.list[i].id).hash), verify: [V.ok, V.checks.length, V.book.ok], palette: T.C.state().operations, beds: P.out.beds.map((b) => b.bedId), engine: PL.PLACEMENT_ENGINE.version };""")
        ok = "replaces working data" in q and b0 == 0 and ev["counts"] == [["Low dry carpet", "area_fill", 85], ["Flowering rhythm", "points", 95], ["Dogwood row", "row", 5]] and ev["sameAsFresh"] and ev["verify"] == [True, 12, True]
        return {"ok": ok, "question": q[:260], "bedsAfterCancel": b0, **ev}

    @step("03", "Planting, Plan, fit all (picture 02)", "the plan shows the real beds with every placed plant at its own radius; the inspector reads the selected bed's result: 85 placed, the ground share against its target, counts per plant")
    def _():
        X.click('[data-cmp-fit]', 0.9); pic = X.shot("02_Planting"); t = J("T.insp()"); st = J("T.C.state()")
        return {"ok": st["tab"] == "planting" and st["view"] == "plan" and st["drawn"] == {"symbols": 185, "volumes": 0, "flat": 0, "visible": True} and "Low dry carpet" in t and "85 Placed plants" in t and "70 / 30 target · 69.7 / 30.3 achieved (nominal crown area)" in t and "Yarrow 62" in t, "inspector": t[:420], "drawn": st["drawn"], "picture": pic}

    @step("04", "click the pattern bed on the plan (pictures 03 and 04)", "the bed is focused; 95 of 210 points are filled, 115 stay empty for stated reasons (66 known mismatch, 49 too close to the edge), nothing is substituted, and the changed proportions are said")
    def _():
        # the bed is full of plants and a click on a plant selects the plant: the click goes to an empty point, well clear of every plant
        p = J("(() => { const a = T.P().plan.list.find((x) => x.pattern === 'points'), r = T.P().result(a.id); let best = null, bd = -1; for (const u of r.points.unfilled) { const d = Math.min(...r.plants.map((q) => Math.hypot(q.x - u.x, q.y - u.y) - q.radiusM)); if (d > bd) { bd = d; best = [u.x, u.y]; } } return best; })()"); X.ground(p[0], p[1], 1.0); pic = X.shot("03_Pattern_Review"); t = J("T.insp()"); X.click('[data-act="issuesDialog"]'); d = J("T.txt('#cmpmodal')"); pic2 = X.shot("04_Empty_Points"); X.click('#cmpmodal [data-act="viewIssues"]', 0.8)
        r = J("(() => { const a = T.P().plan.list.find((x) => x.pattern === 'points'), r = T.P().result(a.id); return { filled: r.points.filled, candidates: r.points.candidates, by: r.points.unfilledByReason, shares: r.counts.byMember.map((b) => [b.targetCountShare, b.achievedCountShare]), substituted: r.points.substituted, markers: [GP.design.ui.instance().scene.dLines.has('cmpCross'), GP.design.ui.instance().scene.dLines.has('cmpEdge')] }; })()")
        ok = "115 points remain empty" in t and "66 environment conflicts · 49 edge restrictions" in t and "not silently substituted" in t and "95 of 210 candidate points were filled" in d and "Known environmental mismatch 66" in d and "Too close to bed edge 49" in d and r["substituted"] == 0 and r["markers"] == [True, True] and J("T.C.state().focus")
        return {"ok": ok, "inspector": t[:300], "dialog": d[:420], **r, "pictures": [pic, pic2]}

    @step("05", "click the island on the plan (picture 05)", "the row: 5 plants on a 13.0 m centreline at the spacing of the mix, the length left over, how many crowns reach over the edge; 2 stand where their fit is recorded, 3 where it is unknown")
    def _():
        X.click('[data-cmp-fit]', 1.0); row = J("T.P().plan.list.find((x) => x.pattern === 'row')")
        pt = J("(() => { const mp = T.bedMP('bed.002'), ps = T.P().plants().filter((q) => q.bedId === 'bed.002'); let best = null, bd = -1; for (let i = 0; i < 400; i++) { const b = mp[0][0], k = b[i % b.length], c = T.deep(mp), x = c[0] + (k[0] - c[0]) * 0.55 * ((i * 7) % 10) / 10, y = c[1] + (k[1] - c[1]) * 0.55 * ((i * 7) % 10) / 10; if (!T.inside(mp, x, y)) continue; const d = Math.min(...ps.map((q) => Math.hypot(q.x - x, q.y - y) - q.radiusM)); if (d > bd) { bd = d; best = [x, y]; } } return best; })()")
        X.ground(pt[0], pt[1], 1.0); pic = X.shot("05_Linear"); t = J("T.insp()"); r = J(f"(() => {{ const r = T.P().result('{row['id']}'); return {{ row: {{ lengthM: r.row.lengthM, remainderM: r.row.remainderM, pitches: [...new Set(r.row.pitchesM)], gaps: r.row.gaps.length }}, edge: r.edge, fit: [r.fit.supported, r.fit.unknown] }}; }})()")
        ok = "Dogwood row" in t and "Linear planting" in t and "5 Placed plants" in t and "3 Fit unknown" in t and "13.0 m centreline" in t and "2.75 m spacing · 1.99 m remaining" in t and r["fit"] == [2, 3]
        return {"ok": ok, "inspector": t[:420], **r, "picture": pic}

    @step("06", "click one shrub of the row, then one plant of the area fill (picture 06)", "a plant is inspected with the numbers of its mix and its recorded fit; in a row it cannot be moved or kept and the page says why; in an area fill it can be kept where it is, and is drawn as kept")
    def _():
        q = J("T.P().plants().filter((q) => q.bedId === 'bed.002')[4]"); X.ground(q["x"], q["y"], 0.7); pic = X.shot("06_Plant_Inspector"); t = J("T.insp()"); a = {"lock": J("!!document.querySelector('[data-cmp-lock]')"), "move": J("!!document.querySelector('[data-cmp-move]')"), "note": J("T.txt('[data-cmp-noedit]')")}
        X.click('[data-act="plantBack"]'); X.click('[data-cmp-fit]', 0.9); k = J("T.P().plants().filter((q) => q.bedId === 'bed.003' && q.radiusM > 0.5)[3]"); X.ground(k["x"], k["y"], 0.7); t2 = J("T.insp()"); X.click('[data-cmp-lock]'); pic2 = X.shot("06b_Plant_Kept"); st = J(f"({{ locks: [...T.P().locks], flag: T.P().find('{k['id']}').q.locked, ring: GP.design.ui.instance().scene.dLines.has('cmpPlant'), button: T.txt('[data-cmp-lock]') }})")
        ok = "Red osier dogwood" in t.replace("-", " ") and "Operational radius 1.375 m" in t and "Height Not on record" in t and not a["lock"] and not a["move"] and "order and spacing of the row" in (a["note"] or "") and "Operational radius 0.685 m" in t2 and st["locks"] == [k["id"]] and st["flag"] and st["button"] == "Unlock location"
        X.click('[data-act="plantBack"]'); return {"ok": ok, "rowPlant": t[:330], **a, "fillPlant": t2[:200], **st, "pictures": [pic, pic2]}

    @step("07", "Axo and Section of the same design", "the same 185 plants in the site scene from the side: volumes at the recorded height, footprints only where no height is recorded; the section cuts the selected bed on the real ground and draws the plants of the cut, those without a height marked as such")
    def _():
        X.click('[data-cmp-view="axo"]', 1.6); X.click('[data-cmp-focus]', 1.0); pic = X.shot("12_Axo"); ax = J("T.C.state()"); note = J("T.txt('#cmpnote')"); X.click('[data-cmp-fit]', 1.0); pic1 = X.shot("12b_Axo_all")
        p = J("T.deep([T.bedMP('bed.002')[0]])"); X.click('[data-cmp-view="plan"]', 1.2); X.click('[data-cmp-fit]', 0.8); q = J("T.P().plants().filter((q) => q.bedId === 'bed.002')[2]"); X.ground(q["x"], q["y"] , 0.6); X.click('[data-act="plantBack"]'); X.click('[data-cmp-view="section"]', 2.0); pic2 = X.shot("13_Section_row")
        s1 = J("({ view: GP.view.state().view, plants: [...document.querySelectorAll('#sectionSvg [data-plant]')].map((e) => e.dataset.plant), cut: document.querySelectorAll('#sectionSvg [data-cut=\"1\"]').length, noHeight: document.querySelectorAll('#sectionSvg [data-height=\"unknown\"]').length, bed: T.C.state().bedId })")
        X.click('[data-cmp-view="plan"]', 1.2); X.click('[data-cmp-fit]', 0.9); k = J("T.deep([T.bedMP('bed.003')[0]])"); kk = J("(() => { const ps = T.P().plants().filter((q) => q.bedId === 'bed.003'); return ps[10]; })()"); X.ground(kk["x"], kk["y"], 0.7); X.click('[data-act="plantBack"]'); X.click('[data-cmp-view="section"]', 2.0); pic3 = X.shot("13_Section"); s2 = J("({ plants: document.querySelectorAll('#sectionSvg [data-plant]').length, cut: document.querySelectorAll('#sectionSvg [data-cut=\"1\"]').length, noHeight: document.querySelectorAll('#sectionSvg [data-height=\"unknown\"]').length, ids: [...document.querySelectorAll('#sectionSvg [data-plant]')].every((e) => !!T.P().find(e.dataset.plant)) })")
        sec_svg = J("new XMLSerializer().serializeToString(document.querySelector('#sectionSvg'))"); plan_svg = J("T.C.planSvg()"); rv = os.path.join(ROOT, "docs", "phase-04", "review")
        if not URL:
            os.makedirs(rv, exist_ok=True); open(os.path.join(rv, "Composition_plan.svg"), "w", encoding="utf-8").write(plan_svg); open(os.path.join(rv, "Composition_section.svg"), "w", encoding="utf-8").write(sec_svg)
        X.click('[data-cmp-view="plan"]', 1.3); X.click('[data-cmp-fit]', 0.9)
        ok = plan_svg.count("data-plant=") == 185 and sec_svg.count("data-plant=") == s2["plants"] and ax["view"] == "axo" and ax["drawn"]["symbols"] == 185 and ax["drawn"]["volumes"] == 180 and ax["drawn"]["flat"] == 5 and "5 plants have no recorded height" in (note or "") and s1["view"] == "section" and s1["cut"] == 5 and s1["noHeight"] >= 5 and s2["plants"] > 20 and s2["cut"] > 3 and s2["ids"] and s2["noHeight"] == 0
        return {"ok": ok, "drawingsKeptAsText": {"docs/phase-04/review/Composition_plan.svg": plan_svg.count("data-plant="), "docs/phase-04/review/Composition_section.svg": sec_svg.count("data-plant=")}, "axo": ax["drawn"], "axoNote": note, "sectionThroughRow": {k2: (len(v) if isinstance(v, list) else v) for k2, v in s1.items()}, "sectionThroughFill": s2, "pictures": [pic, pic1, pic2, pic3]}

    @step("08", "Schedule (picture 07) and Export CSV", "counted from the placed plants: 185 plants of 4 species, yarrow one line for both mixes, the area of the two fills apart from the 13.0 m of the row, unknown fit counted apart; the CSV holds the same numbers")
    def _():
        X.click('[data-cmp-tab="schedule"]', 0.7); pic = X.shot("07_Schedule"); s = J("({ plants: T.txt('[data-cmp-s-plants]'), species: T.txt('[data-cmp-s-species]'), area: T.txt('[data-cmp-s-area]'), row: T.txt('[data-cmp-s-row]'), rows: [...document.querySelectorAll('[data-cmp-species] tbody tr')].map((r) => r.innerText.replace(/\\s+/g, ' ').trim()), foot: T.txt('[data-cmp-species] tfoot'), asg: [...document.querySelectorAll('[data-cmp-assignments] tbody tr')].map((r) => r.innerText.replace(/\\s+/g, ' ').trim()), scroll: getComputedStyle(document.querySelector('#cmpsched .schedule')).overflowY })")
        X.click('[data-cmp-csv]'); csv = J("T.C.lastDownload().text"); S = J("T.P().schedule()")
        ok = [s["plants"], s["species"], s["area"], s["row"]] == ["185", "4", "138.5 m²", "13.0 m"] and any(r.startswith("Yarrow Achillea millefolium") and "Flowering rhythm · Low dry carpet" in r.replace("Low dry carpet · Flowering rhythm", "Flowering rhythm · Low dry carpet") and " 143 " in r + " " for r in s["rows"]) and "Total 185" in s["foot"] and len(s["asg"]) == 3 and "Total,,,,,185," in csv and S["plants"] == 185 and S["bySpecies"][0]["quantity"] == 143 and s["scroll"] == "auto"
        return {"ok": ok, **s, "csvHead": csv.split("\n")[:7], "picture": pic}

    @step("09", "Assign: a mix without placement numbers (pictures 08 and 09), assigned all the same", "the palette lists the saved mixes with their own arrangement; the concept mix says it needs parameters, lists the reader's blockers, leads to Intention & Mix; assigned, it places nothing and is in no total; coming back from stage 03 the design is as it was")
    def _():
        sig = J("T.sig()"); X.click('[data-cmp-tab="assign"]', 0.9); cards = J("[...document.querySelectorAll('[data-cmp-mix]')].map((e) => [e.querySelector('strong').innerText, e.dataset.pattern, e.dataset.ready])"); g = J("[...document.querySelectorAll('[data-cmp-mix]')].find((e) => e.dataset.ready === 'concept').dataset.cmpMix")
        X.click(f'[data-cmp-mix="{g}"]'); pic = X.shot("08_Missing_Parameters"); t = J("T.insp()"); X.click('#cmpinsp [data-act="params"]'); d = J("T.txt('#cmpmodal')"); pic2 = X.shot("09_Parameter_Dialog"); n = J("document.querySelectorAll('#cmpmodal table tr').length")
        X.click('#cmpmodal [data-stage="mix"]', 1.2); s1 = J("[GP.design.ui.state().step, GP.design.mix.state ? 1 : 0]"); X.click('#mixchrome [data-flow="composition"]', 1.2); X.helpers(); back = J("[GP.design.ui.state().step, T.sig()]")
        X.click(f'[data-cmp-mix="{g}"]'); p = J("T.deep([T.bedMP('bed.002')[0]])"); X.ground(p[0], p[1]); X.click('[data-cmp-apply]', 0.8); a = J("T.asg()"); toast = J("T.toast()"); S = J("(() => { const s = T.P().schedule(); return [s.plants, s.blocked.length]; })()"); X.click('[data-cmp-tab="planting"]', 0.8); t2 = J("T.insp()"); X.click('[data-cmp-undo]', 0.6)
        ok = [c[0] for c in cards] == ["Low dry carpet", "Flowering rhythm", "Dogwood row", "Grass matrix"] and [c[1] for c in cards] == ["area_fill", "points", "row", "area_fill"] and "Needs placement parameters" in t and "Before placing Grass matrix" in d and n >= 2 and s1[0] == "mix" and back == ["compose", sig] and a[-1]["state"] == "blocked" and a[-1]["plants"] == 0 and S == [185, 1] and "Parameters needed" in t2 and len(J("T.asg()")) == 3
        return {"ok": ok, "cards": cards, "inspector": t[:260], "dialog": d[:520], "blockers": n, "assigned": a[-1], "toast": toast, "scheduleTotalsAndBlocked": S, "pictures": [pic, pic2]}

    @step("10", "Clear, look at Assign with nothing assigned (picture 01), Undo", "clearing asks first and is one step; Assign shows the saved mixes, the real beds and the selected target with nothing placed; Undo brings back every assignment, every plant and the kept plant")
    def _():
        sig = J("T.sig()"); X.click('[data-cmp-clear]'); q = J("T.txt('#cmpmodal')"); X.click('#cmpmodal [data-act="clearYes"]', 0.9); X.click('[data-cmp-mix]:first-child'); pic = X.shot("01_Assign"); st = J("({ tab: T.C.state().tab, plants: T.P().plants().length, assigned: T.txt('[data-cmp-assigned]'), beds: T.txt('[data-cmp-beds]'), target: T.txt('#cmpinsp [data-cmp-bed]'), un: T.vis('[data-cmp-unassigned]'), axo: document.querySelector('[data-cmp-view=\"axo\"]').disabled })")
        X.click('[data-cmp-undo]', 0.8); back = J("[T.sig(), T.P().plan.list.length, [...T.P().locks].length]")
        return {"ok": "3 assignments and 185 placed plants are removed" in q and st["plants"] == 0 and st["assigned"] == "0 / 3" and st["beds"] == "3 beds · 213.9 m²" and st["un"] and st["axo"] and back == [sig, 3, 1], **st, "afterUndo": back[1:], "picture": pic}

    @step("11", "reload the page; then save the Composition file, clear, and open the file", "after a reload the design is there as it was saved: the same coordinates, the kept plant, and no plant placed again (every result keeps the time it was solved); the file round trip gives the same again")
    def _():
        before = J("({ sig: T.sig(), solved: T.P().plan.list.map((a) => T.P().result(a.id).solvedAt), locks: [...T.P().locks] })"); X.open("layers=public"); X.enter(); after = J("({ sig: T.sig(), solved: T.P().plan.list.map((a) => T.P().result(a.id).solvedAt), locks: [...T.P().locks], restored: T.C.state().restored, stale: T.P().stale().length, tab: T.C.state().tab })")
        X.click('[data-cmp-menu]'); d = J("T.txt('#cmpmodal')"); X.click('#cmpmodal [data-act="export"]'); doc = J("T.C.lastDownload().text"); f = os.path.join(tempfile.mkdtemp(), "Main_Mall_composition.json"); open(f, "w", encoding="utf-8").write(doc); head = json.loads(doc)
        X.click('[data-cmp-clear]'); X.click('#cmpmodal [data-act="clearYes"]', 0.8); empty = J("T.P().plants().length"); c.set_files('#cmpfile', [f]); X.c.eval("document.querySelector('#cmpfile').dispatchEvent(new Event('change'))"); X.settle(1.2); again = J("({ sig: T.sig(), solved: T.P().plan.list.map((a) => T.P().result(a.id).solvedAt), locks: [...T.P().locks], verify: T.P().verify().ok, tab: T.C.state().tab })")
        ok = after["sig"] == before["sig"] and after["solved"] == before["solved"] and after["locks"] == before["locks"] and after["restored"] == {"assignments": 3, "plants": 185, "stale": 0} and after["stale"] == 0 and empty == 0 and again["sig"] == before["sig"] and again["solved"] == before["solved"] and again["locks"] == before["locks"] and again["verify"] and head["schema"] == "planting-intelligence/composition" and head["schemaVersion"] == "1.0.0"
        return {"ok": ok, "restored": after["restored"], "sameCoordinatesAfterReload": after["sig"] == before["sig"], "solvedAtUnchanged": after["solved"] == before["solved"], "fileDialog": d[:300], "file": {"schema": head["schema"], "version": head["schemaVersion"], "bytes": len(doc), "keys": list(head.keys())}, "afterOpeningTheFile": {k: (v if k != "solved" else v == before["solved"]) for k, v in again.items()}}

    @step("12", "what the page asked for", "only static files of this origin: no API path, no model, no private knowledge layer")
    def _():
        r = J("(() => { const e = performance.getEntriesByType('resource').map((x) => x.name), bad = e.filter((u) => !u.startsWith(location.origin) || /\\/api\\/|\\/turn|knowledge\\/private/.test(u)); return { requests: e.length, bad, model: GP.design.ai.state().requests, live: GP.design.ai.state().live }; })()")
        return {"ok": r["bad"] == [] and not r["live"] and (r["model"] in (0, None) or r["model"] == {"total": 0} or (isinstance(r["model"], dict) and sum(v for v in r["model"].values() if isinstance(v, (int, float))) == 0)), **r}


# ============================================================================================================== journey 2
def journey2(X):
    c, J, step = X.c, X.J, X.step
    X.open("layers=public&store=0"); X.enter(); X.demo(); X.click('[data-cmp-clear]'); X.click('#cmpmodal [data-act="clearYes"]', 0.9)
    mix = lambda name: J(f"[...document.querySelectorAll('[data-cmp-mix]')].find((e) => e.querySelector('strong').innerText === {json.dumps(name)}).dataset.cmpMix")  # noqa: E731

    @step("01", "Area fill on one environment zone: choose the mix, click the bed, choose Environment zone, click a zone on the plan, Apply", "Same class names every zone of that class across the beds; the zone target is that zone of that bed, not the whole bed; every plant's centre lies inside the zone, every whole plant inside the bed, some crowns reach over the zone's line and are recorded; the independent check passes")
    def _():
        X.click(f'[data-cmp-mix="{mix("Low dry carpet")}"]'); p = J("T.deep([T.bedMP('bed.003')[0]])"); X.ground(p[0], p[1]); J("T.set('[data-cmp-scope]', 'class')"); X.settle(); cls = J("({ target: T.C.state().scope, info: T.txt('[data-cmp-target-area]'), engine: (() => { const t = GP.design.compose.project().out.zones.find((z) => z.zoneId === T.C.state().zoneId); return t ? T.P().out.zones.filter((z) => z.classKey === t.classKey).map((z) => z.bedId) : []; })() })"); J("T.set('[data-cmp-scope]', 'zone')"); X.settle(); z = J("T.P().out.zones.filter((z) => z.bedId === 'bed.003' && z.geometry).sort((a, b) => b.areaM2 - a.areaM2).map((z) => ({ id: z.zoneId, label: z.label, areaM2: z.areaM2, pt: T.deep(z.geometry.type === 'Polygon' ? [z.geometry.coordinates] : z.geometry.coordinates) }))")
        tgt = z[1] if len(z) > 1 else z[0]; X.ground(tgt["pt"][0], tgt["pt"][1]); picked = J("T.C.state().zoneId"); area = J("T.txt('[data-cmp-target-area]')"); X.click('[data-cmp-apply]', 1.0); a = J("T.asg()")[-1]
        r = J(f"(() => {{ const A = T.P().plan.get('{a['id']}'), r = T.P().result(A.id), bed = T.bedMP('bed.003'); return {{ target: A.target, inZone: r.plants.every((q) => T.inside(A.region, q.x, q.y)), inBed: r.plants.every((q) => T.inside(bed, q.x, q.y) && T.edge(bed, q.x, q.y) >= q.radiusM - 2e-4), overLine: r.edge.overInternal, overEdge: r.edge.overhanging, verify: T.P().verify().ok, tab: T.C.state().tab }}; }})()")
        ok = picked == tgt["id"] and a["state"] == "placed" and a["plants"] > 0 and r["target"] == {"kind": "zone", "zoneId": tgt["id"]} and r["inZone"] and r["inBed"] and r["overEdge"] == 0 and r["verify"] and abs(a["areaM2"] - tgt["areaM2"]) < 0.02 and r["tab"] == "planting"
        ok = ok and cls["target"] == "class" and len(cls["engine"]) >= 1 and (len(set(cls["engine"])) < 2 or "beds" in (cls["info"] or ""))
        return {"ok": ok, "sameClassOffered": cls, "zones": [[x["label"], x["areaM2"]] for x in z], "picked": tgt["label"], "targetArea": area, "assignment": a, **r, "picture": X.shot("20_Zone_target")}

    @step("02", "Pattern fill on a region drawn by hand, the grid turned 45 degrees: click four corners, close, Apply", "the region is cut to the bed; the grid is the mix's, its direction is this placement's; plants stand only where the drawn region and the bed overlap")
    def _():
        X.click('[data-cmp-tab="assign"]', 0.8); X.click(f'[data-cmp-mix="{mix("Flowering rhythm")}"]'); p = J("T.deep([T.bedMP('bed.002')[0]])"); X.ground(p[0], p[1]); J("T.set('[data-cmp-scope]', 'region')"); X.settle(); J("T.set('[data-change=\"angle\"]', '45')"); X.settle()
        corners = [[p[0] - 3.2, p[1] - 6], [p[0] + 3.2, p[1] - 6], [p[0] + 3.2, p[1] + 6], [p[0] - 3.2, p[1] + 6]]
        for q in corners: X.ground(q[0], q[1], 0.3)
        n = J("T.C.state().draft.region.length"); dis = J("document.querySelector('[data-cmp-apply]').disabled"); X.click('[data-act="closeRegion"]'); info = J("T.txt('[data-cmp-target-area]')"); pic = X.shot("21_Region_drawn"); X.click('[data-cmp-apply]', 1.0); a = J("T.asg()")[-1]
        r = J(f"(() => {{ const A = T.P().plan.get('{a['id']}'), r = T.P().result(A.id), bed = T.bedMP('bed.002'), poly = [[A.target.geometry.coordinates[0]]], base = Math.atan2(T.P().out.frame.mallAxis.dir[1], T.P().out.frame.mallAxis.dir[0]) * 180 / Math.PI; return {{ kind: A.target.kind, clipped: !!A.clippedToBed, drawnM2: A.drawnM2, areaM2: A.areaM2, inBoth: r.plants.every((q) => T.inside(bed, q.x, q.y) && T.inside(poly, q.x, q.y)), turned: Math.round((r.geometry.grid.angleDeg - base) * 100) / 100, spacingM: r.geometry.grid.spacingM, layout: r.geometry.grid.layout, candidates: r.points.candidates, filled: r.points.filled, verify: T.P().verify().ok }}; }})()")
        ok = n == 4 and dis and a["pattern"] == "points" and r["kind"] == "region" and r["clipped"] and r["areaM2"] < r["drawnM2"] and r["inBoth"] and r["turned"] == 45 and r["candidates"] > 0 and r["verify"]
        return {"ok": ok, "corners": n, "applyDisabledBeforeClosing": dis, "target": info, "assignment": a, **r, "pictures": [pic, X.shot("21b_Region_placed")]}

    @step("03", "Linear planting: click a start and an end in one part of a bed; first try an end in the other part", "a line from one part of a bed to the other is refused and nothing is assigned; a line inside one part is placed by arc length, every plant on it; the fill of the zone it crosses made room: only plants next to the row went, the others did not move")
    def _():
        X.click('[data-cmp-tab="assign"]', 0.8); X.click(f'[data-cmp-mix="{mix("Dogwood row")}"]'); hint0 = J("T.txt('[data-cmp-linehint]')"); mp = J("T.bedMP('bed.003')"); a0 = J("T.deep([T.bedMP('bed.003')[0]])"); b1 = J("T.deep([T.bedMP('bed.003')[1]])")
        before = J("T.coords()"); X.ground(a0[0], a0[1], 0.4); X.ground(b1[0], b1[1], 0.5); refused = J("[T.toast(), T.C.state().draft.line.length, T.asg().length]")
        e = J("(() => { const mp = [T.bedMP('bed.003')[0]], c = T.deep(mp); let best = null, bd = 0; for (let k = 0; k < 72; k++) { const t = (k / 72) * 6.2832; let L = 0; for (let s = 0.5; s < 14; s += 0.25) { const x = c[0] + Math.cos(t) * s, y = c[1] + Math.sin(t) * s; if (!T.inside(mp, x, y) || T.edge(mp, x, y) < 0.3) break; L = s; } if (L > bd) { bd = L; best = [c[0] + Math.cos(t) * L, c[1] + Math.sin(t) * L]; } } return best; })()")
        X.ground(e[0], e[1], 0.5); hint = J("T.txt('[data-cmp-linehint]')"); pic = X.shot("22_Centreline_drawn"); X.click('[data-cmp-apply]', 1.0); toast = J("T.toast()"); a = J("T.asg()")[-1]
        r = J(f"(() => {{ const A = T.P().plan.get('{a['id']}'), r = T.P().result(A.id), L = A.line.coordinates, dl = (q) => {{ const dx = L[1][0] - L[0][0], dy = L[1][1] - L[0][1], l = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((q.x - L[0][0]) * dx + (q.y - L[0][1]) * dy) / l)); return Math.hypot(q.x - L[0][0] - t * dx, q.y - L[0][1] - t * dy); }}; return {{ onLine: r.plants.every((q) => dl(q) < 3e-4), placed: r.plants.length, lengthM: r.row.lengthM, remainderM: r.row.remainderM, part: A.line.part, verify: T.P().verify().ok }}; }})()")
        after = {k[0]: k for k in J("T.coords()")}; fill = [k for k in before if k[0].startswith("asg.001") or True]; stayed = [k for k in before if k[0] in after]; moved = [k for k in stayed if after[k[0]][1:3] != k[1:3]]; gone = [k for k in before if k[0] not in after]
        ok = "one connected bed part" in (refused[0] or "") and refused[1] == 1 and refused[2] == 2 and "Centreline ready" in hint and a["pattern"] == "row" and a["state"] == "placed" and r["onLine"] and r["placed"] >= 1 and r["verify"] and moved == [] and len(gone) > 0
        return {"ok": ok, "hintAtFirst": hint0, "lineAcrossThePath": refused, "hintWhenDrawn": hint, "assignment": a, **r, "fillPlantsThatWent": len(gone), "fillPlantsThatMoved": len(moved), "toast": toast, "pictures": [pic, X.shot("22b_Row_placed")]}

    @step("04", "Apply a mix over ground that is taken: Cancel, then Keep existing, Undo, then Replace, Undo", "the page asks what should happen; Cancel changes nothing; Keep existing gives the new mix only the free ground; Replace takes the shared ground from the earlier fill, whose remaining plants do not move; each is one step that Undo takes back whole")
    def _():
        X.click('[data-cmp-tab="assign"]', 0.8); X.click(f'[data-cmp-mix="{mix("Flowering rhythm")}"]'); p = J("T.deep([T.bedMP('bed.003')[1]])"); X.ground(p[0], p[1]); J("T.set('[data-cmp-scope]', 'bed')"); X.settle(); s0 = J("[T.sig(), T.asg().length]"); bedArea = J("T.P().out.beds.find((b) => b.bedId === 'bed.003').areaM2")
        X.click('[data-cmp-apply]'); q = J("T.txt('#cmpmodal')"); X.click('#cmpmodal [data-act="close"]'); s1 = J("[T.sig(), T.asg().length]")
        X.click('[data-cmp-apply]'); X.click('#cmpmodal [data-overlap="keep_existing"]', 1.0); keep = J("T.asg()"); led = J("T.P().plan.ledger()"); v1 = J("T.P().verify().ok"); X.click('[data-cmp-undo]', 0.8); s2 = J("[T.sig(), T.asg().length]")
        X.click('[data-cmp-tab="assign"]', 0.6); X.click('[data-cmp-apply]'); X.click('#cmpmodal [data-overlap="replace"]', 1.0); rep = J("T.asg()"); led2 = J("T.P().plan.ledger()"); v2 = J("T.P().verify().ok"); pic = X.shot("23_Replaced"); X.click('[data-cmp-undo]', 0.8); s3 = J("[T.sig(), T.asg().length]")
        zone = [a for a in keep if a["pattern"] == "area_fill"][0]; new = keep[-1]
        ok = "Replace this assignment?" in q and s1 == s0 and len(keep) == s0[1] + 1 and abs(new["areaM2"] + zone["areaM2"] - bedArea) < 0.05 and led["sharedM2"] == 0 and v1 and s2 == s0 and not any(a["pattern"] == "area_fill" for a in rep) and abs(rep[-1]["areaM2"] - bedArea) < 0.05 and led2["sharedM2"] == 0 and v2 and s3 == s0
        return {"ok": ok, "question": q[:260], "afterCancel": s1 == s0, "keepExisting": {"new": new, "zoneFill": zone, "bedAreaM2": bedArea, "sharedM2": led["sharedM2"]}, "afterUndo": s2 == s0, "replace": {"assignments": rep, "sharedM2": led2["sharedM2"]}, "afterSecondUndo": s3 == s0, "picture": pic}

    @step("05", "Keep a plant, then Refine placement: draw a region, preview, Discard; again, Apply; Undo", "a preview changes nothing and shows what would go and what would come; Discard leaves the design as it was; Apply places again only inside the region, the kept plant and everything outside it stay at their coordinates, and the whole design passes the independent check; Undo restores it")
    def _():
        X.click('[data-cmp-tab="planting"]', 0.8); X.click('[data-cmp-fit]', 0.9); fill = [a for a in J("T.asg()") if a["pattern"] == "area_fill"][0]; ps = J(f"T.P().result('{fill['id']}').plants"); A = J(f"T.P().plan.get('{fill['id']}').region")
        k = sorted(ps, key=lambda q: -q["radiusM"])[0]; X.ground(k["x"], k["y"], 0.7); X.click('[data-cmp-lock]'); X.click('[data-act="plantBack"]'); s0 = J("[T.sig(), T.P().rev]"); X.click('[data-cmp-refine]'); choose = J("T.txt('[data-cmp-refinepanel]')"); X.click('[data-act="refineDraw"]', 0.6)
        xs = [q["x"] for q in ps]; ys = [q["y"] for q in ps]; cx = sum(xs) / len(xs); cy = sum(ys) / len(ys)
        for q in ([cx - 30, cy - 30], [cx + 30, cy - 30], [cx + 30, cy + 30], [cx - 30, cy + 30])[:0]: pass
        box = [[min(xs) - 1, min(ys) - 1], [max(xs) + 1, min(ys) - 1], [max(xs) + 1, max(ys) + 1], [min(xs) - 1, max(ys) + 1]]
        for q in box: X.ground(q[0], q[1], 0.3)
        X.click('[data-act="refineClose"]', 1.0); pv = J("T.C.state().refine"); s1 = J("[T.sig(), T.P().rev]"); pic = X.shot("24_Refine_preview"); panel = J("T.txt('[data-cmp-refinepanel]')"); X.click('[data-act="refineDiscard"]', 0.6); s2 = J("[T.sig(), T.P().rev]")
        X.click('[data-cmp-refine]'); X.click('[data-act="refineDraw"]', 0.6)
        for q in box: X.ground(q[0], q[1], 0.3)
        X.click('[data-act="refineClose"]', 1.0); X.click('[data-act="refineApply"]', 1.0); after = J(f"T.P().result('{fill['id']}').plants"); V = J("(() => { const v = T.P().verify(); return [v.ok, v.book.ok]; })()"); kept = [q for q in after if q["id"] == k["id"]]; X.click('[data-cmp-undo]', 0.8); s3 = J("T.sig()")
        ok = "stay where they are" in choose and pv and pv["preview"]["ok"] and pv["preview"]["added"] > 0 and s1 == s0 and s2 == s0 and len(kept) == 1 and kept[0]["x"] == k["x"] and kept[0]["y"] == k["y"] and kept[0]["locked"] and V == [True, True] and [q["id"] for q in after] != [q["id"] for q in ps] and s3 == s0[0]
        return {"ok": ok, "preview": pv, "previewPanel": panel[:200], "designUnchangedByPreview": s1 == s0, "unchangedAfterDiscard": s2 == s0, "keptPlantStayed": bool(kept) and kept[0]["x"] == k["x"], "placedAnew": len([q for q in after if q["id"] not in {p["id"] for p in ps}]), "verify": V, "undoRestores": s3 == s0[0], "picture": pic}

    @step("06", "Move one plant of the area fill by clicking: first onto another plant, then onto free ground", "a position that fails is refused with the reason and nothing moves; a position that passes is taken: the plant keeps its identity, is kept there, counts stay, and the design passes the independent check")
    def _():
        fill = [a for a in J("T.asg()") if a["pattern"] == "area_fill"][0]; ps = J(f"T.P().result('{fill['id']}').plants")
        free = X.run(f"const P = T.P(), ps = P.result('{fill['id']}').plants; for (const q of ps) for (let dx = -0.4; dx <= 0.4; dx += 0.04) for (let dy = -0.4; dy <= 0.4; dy += 0.04) {{ if (Math.hypot(dx, dy) < 0.06) continue; const c = P.checkMove(q.id, q.x + dx, q.y + dy); if (c.ok) return {{ id: q.id, from: [q.x, q.y], to: [c.x, c.y] }}; }} return null;")
        if not free: return {"ok": False, "why": "no plant of this fill has free ground to move to"}
        nb = [q for q in ps if q["id"] != free["id"]][0]; X.ground(free["from"][0], free["from"][1], 0.7); sel = J("T.C.state().plantId"); s0 = J("T.sig()"); X.click('[data-cmp-move]'); help_ = J("T.txt('[data-cmp-help]')"); X.ground(nb["x"], nb["y"], 0.6); bad = J("[T.toast(), T.sig(), T.C.state().moving]")
        zoom = J("GP.design.ui.instance().scene.camera.zoom"); X.ground(free["to"][0], free["to"][1], 0.9); now = J(f"T.P().find('{free['id']}').q"); V = J("(() => { const v = T.P().verify(); return [v.ok, v.book.ok]; })()"); n = J(f"T.P().result('{fill['id']}').plants.length")
        ok = sel == free["id"] and "Click a free position" in help_ and "cannot stand there" in (bad[0] or "") and bad[1] == s0 and bad[2] and abs(now["x"] - free["to"][0]) < 0.6 / zoom + 0.05 and abs(now["y"] - free["to"][1]) < 0.6 / zoom + 0.05 and now["locked"] and now["id"] == free["id"] and (now["x"], now["y"]) != tuple(free["from"]) and V == [True, True] and n == len(ps)
        return {"ok": ok, "refused": bad[0], "nothingMoved": bad[1] == s0, "moved": {"id": now["id"], "from": free["from"], "to": [now["x"], now["y"]], "locked": now["locked"]}, "verify": V, "plantsBeforeAndAfter": [len(ps), n], "picture": X.shot("25_Moved")}

    @step("07", "A mix whose numbers are proposed and not confirmed: assign it, then place it as a trial", "assigned, it places nothing and says why; as an explicit trial it is placed and marked, listed apart in the schedule and counted in no total; the fit of its plants is not changed by accepting the numbers")
    def _():
        made = X.run("""const X = await import('./src/mix/index.js'), s = GP.design.mix.session(), ST = await (await fetch('./src/mixui/starters.json')).json(), f = ST.fixtures.find((x) => x.id === 'S3-carpet');
          await s.ask(f.text, { adapter: X.fixtureAdapter(ST.fixtures, 'starter-mixes') }); s.submitProposals(X.clone(f.submission), { source: 'starter-mixes#' + f.id, label: ST.label }); const m = s.keep(s.proposals[0].id), ops = [];
          for (const x of s.mix(m.id).members) { const o = x.sizeOptions && x.sizeOptions.radiusM; if (x.radiusM === null && o) { const k = o.find((v) => v.tier === 'regional') || o[0]; ops.push({ type: 'set_parameter', memberId: x.id, field: 'radiusM', value: k.radiusM, refs: k.claimIds }); } }
          if (ops.length) s.apply({ mixId: m.id, edit: { type: 'batch', ops } }); s.apply(s.planProvisionalParameters(m.id)); T.C.sync(); return { id: m.id, state: s.placementInput(m.id).state };""")
        X.click('[data-cmp-tab="assign"]', 0.8); X.click(f'[data-cmp-mix="{made["id"]}"]'); t = J("T.insp()"); p = J("T.deep([T.bedMP('bed.001')[0]])"); X.ground(p[0], p[1]); X.click('[data-cmp-apply]', 0.9); a = J("T.asg()")[-1]; toast = J("T.toast()"); S0 = J("T.P().schedule().plants")
        X.click(f'[data-cmp-asg="{a["id"]}"] [data-act="trialAsk"]'); d = J("T.txt('#cmpmodal')"); pic = X.shot("26_Trial_question"); X.click('#cmpmodal [data-act="trialYes"]', 1.0); b = J("T.asg()")[-1]; X.click('[data-cmp-tab="schedule"]', 0.7); S = J("(() => { const s = T.P().schedule(); return { plants: s.plants, trials: s.trials.map((t) => [t.mix, t.placed]), table: T.vis('[data-cmp-trials]') }; })()"); r = J(f"(() => {{ const r = T.P().result('{a['id']}'); return {{ trial: r.trial, unknown: r.fit.unknown, plants: r.plants.length, note: r.trialNote }}; }})()"); pic2 = X.shot("26b_Schedule_with_trial")
        ok = made["state"] == "provisional" and "Numbers proposed, not confirmed" in t and a["state"] == "provisional" and a["plants"] == 0 and "counted in no total" in d and b["state"] == "trial" and b["plants"] > 0 and S["plants"] == S0 and S["trials"] == [[b["mix"], b["plants"]]] and S["table"] and r["trial"] and r["unknown"] == r["plants"]
        return {"ok": ok, "mix": made, "assigned": a, "toast": toast, "question": d[:330], "asTrial": b, "schedule": S, "result": r, "pictures": [pic, pic2]}

    @step("08", "Go to Spatial Design, change the outline of one bed there, come back", "what stands on the changed bed is out of date: its plants stay on the plan, marked, and leave the schedule; nothing was placed again by the visit; a re-check here says the mix itself must be re-checked in stage 03 first (nothing is placed with a stale mix); after that it is placed on the bed as it is now")
    def _():
        X.click('[data-cmp-tab="planting"]', 0.6); before = J("({ sig: T.sig(), asg: T.asg(), total: T.P().schedule().plants })"); X.click('#cmpchrome [data-flow="spatial"]', 1.0); s1 = J("GP.design.ui.state().step")
        ed = X.run("const ws = GP.design.workspace, p = ws.tools.preview({ type: 'buffer', bedId: 'bed.002', distanceM: -0.3 }); ws.tools.commit(p.id); return { areaM2: ws.beds.find((b) => b.bedId === 'bed.002').areaM2 };"); X.click('#flow [data-stage="composition"]', 1.2); X.helpers()
        st = J("({ sig: T.sig(), stale: T.P().stale().map((s) => s.id), tag: T.txt('[data-cmp-stale]'), total: T.P().schedule().plants, listed: T.P().schedule().stale.length, tab: T.C.state().tab })"); ids = st["stale"]; onBed = [a["id"] for a in before["asg"] if "island" in a["target"]]
        p = J("T.deep([T.bedMP('bed.002')[0]])"); X.click('[data-cmp-fit]', 0.8); X.ground(p[0], p[1], 0.9); card = J("T.txt('[data-cmp-stalecard]')"); pic = X.shot("27_Out_of_date"); n = len(ids)
        for _i in range(n):
            if not J("!!document.querySelector('#cmpinsp [data-act=\"recheck\"]')"):
                more = J("[...document.querySelectorAll('#cmpinsp [data-act=\"asg\"]')].map((e) => e.dataset.id)"); nxt = [i for i in more if i in J("T.P().stale().map((s) => s.id)")]
                if not nxt: break
                X.click(f'#cmpinsp [data-act="asg"][data-id="{nxt[0]}"]', 0.6)
            X.click('#cmpinsp [data-act="recheck"]', 1.0)
        mid = J("({ asg: T.asg(), why: T.P().plan.list.map((a) => T.P().stateOf(a.id)).filter((s) => s.state === 'blocked').map((s) => s.reasons[0]), panel: T.insp() })")
        # the bed edit also made the MIXES of stage 03 stale (their own rule): they are re-checked there, as a designer would, and then the assignment can be placed
        X.run("const s = GP.design.mix.session(); s.refresh(); s.revalidate(); GP.design.mix.session().save && 0; T.C.sync();"); X.settle(0.6); now = J("!!document.querySelector('#cmpinsp [data-cmp-placenow]')")
        if now: X.click('#cmpinsp [data-cmp-placenow]', 1.0)
        elif J("!!document.querySelector('#cmpinsp [data-act=\"recheck\"]')"): X.click('#cmpinsp [data-act="recheck"]', 1.0)
        for sid in J("T.P().stale().map((s) => s.id)"): X.run(f"T.C.run('recheck', {{ id: '{sid}' }});"); X.settle(0.5)
        after = J("({ stale: T.P().stale().length, asg: T.asg(), verify: T.P().verify().ok, total: T.P().schedule().plants, inBed: T.P().plants().filter((q) => q.bedId === 'bed.002').every((q) => T.inside(T.bedMP('bed.002'), q.x, q.y)) })")
        ok = s1 in ("conditions", "beds") and st["sig"] == before["sig"] and sorted(ids) == sorted(onBed) and len(ids) > 0 and st["total"] < before["total"] and st["listed"] == len(ids) and "to re-check" in (st["tag"] or "") and "Out of date" in (card or "") and after["stale"] == 0 and after["verify"] and after["inBed"] and all(a["state"] in ("placed", "trial") for a in after["asg"]) and (not mid["why"] or "stale" in mid["why"][0])
        return {"ok": ok, "afterFirstRecheck": {"states": [[a["mix"], a["state"]] for a in mid["asg"]], "blockedBecause": mid["why"]}, "bedAfterEdit": ed, "plantsUntouchedByTheVisit": st["sig"] == before["sig"], "outOfDate": ids, "tag": st["tag"], "scheduleBefore": before["total"], "scheduleWhileOutOfDate": st["total"], "card": (card or "")[:240], "afterRecheck": {"stale": after["stale"], "verify": after["verify"], "total": after["total"], "assignments": [[a["mix"], a["state"], a["plants"]] for a in after["asg"]]}, "picture": pic}

    @step("09", "A palette that holds only area fills (picture 10): remove the pattern and the row from the palette in stage 03, come back", "Composition offers what the saved palette uses and nothing else: no centreline and no grid control anywhere; assignments of the removed mixes are out of date and say so; an area fill is applied from start to finish")
    def _():
        X.run("const s = GP.design.mix.session(); for (const id of s.palette.slice()) { const m = s.mix(id); if (m.placementRules.pattern !== 'area_fill') s.remove(id); } GP.design.mix.instance ? 0 : 0; T.C.sync();"); X.click('[data-cmp-clear]'); X.click('#cmpmodal [data-act="clearYes"]', 0.9)
        cards = J("[...document.querySelectorAll('[data-cmp-mix]')].map((e) => [e.querySelector('strong').innerText, e.dataset.pattern])"); ops = J("document.querySelector('[data-cmp-cards]').dataset.cmpOperations"); helpt = J("T.txt('[data-cmp-help]')"); ctrl = []
        for i in range(len(cards)):
            X.click(f'[data-cmp-mix]:nth-child({i + 1})', 0.35); ctrl.append(J("[!!document.querySelector('[data-cmp-linehint]'), !!document.querySelector('[data-change=\"angle\"]'), !!document.querySelector('[data-cmp-scope]')]"))
        X.click('[data-cmp-mix]:first-child'); X.click('[data-cmp-fit]', 1.0); p = J("T.deep([T.bedMP('bed.003')[0]])"); X.ground(p[0], p[1]); pic = X.shot("10_Area_Only"); X.click('[data-cmp-apply]', 1.0); a = J("T.asg()"); X.click('[data-cmp-tab="schedule"]', 0.6); S = J("T.P().schedule()")
        ok = len(cards) >= 2 and all(c[1] == "area_fill" for c in cards) and ops == "area_fill" and all(c == [False, False, True] for c in ctrl) and "centreline" not in helpt and len(a) == 1 and a[0]["state"] == "placed" and a[0]["plants"] > 0 and S["plants"] == a[0]["plants"] and S["rowLengthM"] == 0
        return {"ok": ok, "cards": cards, "operations": ops, "help": helpt, "controlsPerCard[line, grid, selection]": ctrl, "assignment": a[0], "schedule": [S["plants"], S["species"], S["areaM2"], S["rowLengthM"]], "picture": pic}


# ============================================================================================================== journey 3
def journey3(X):
    c, J, step = X.c, X.J, X.step
    X.open("layers=public&store=0"); X.enter(); X.demo()
    CHECK = """(() => { const W = innerWidth, H = innerHeight, r = (s) => T.rect(s), inWin = (b) => !!b && b[0] >= -0.5 && b[1] >= -0.5 && b[2] <= W + 0.5 && b[3] <= H + 0.5, fr = r('#cmpframe'), cv = r('#c3d'), insp = r('#cmpinsp'), tray = r('#cmptray'), tools = r('#cmptools'), ie = document.querySelector('#cmpinsp');
      const over = (a, b) => !!a && !!b && a[0] < b[2] - 1 && a[2] > b[0] + 1 && a[1] < b[3] - 1 && a[3] > b[1] + 1;
      return { window: [W, H], pageScroll: [document.documentElement.scrollWidth <= W, document.documentElement.scrollHeight <= H], canvasInFrame: cv[0] >= fr[0] - 0.5 && cv[1] >= fr[1] - 0.5 && cv[2] <= fr[2] + 0.5 && cv[3] <= fr[3] + 0.5, canvas: [Math.round(cv[2] - cv[0]), Math.round(cv[3] - cv[1])], applyInWindow: inWin(r('[data-cmp-apply]')), tabsInWindow: inWin(r('[data-cmp-tab="schedule"]')), viewsInWindow: inWin(r('[data-cmp-view="section"]')), menuInWindow: inWin(r('[data-cmp-menu]')), inspectorAboveTray: insp[3] <= tray[1] + 0.5, inspectorScrollsItself: getComputedStyle(ie).overflowY === 'auto' && ie.scrollHeight >= ie.clientHeight, canvasNotUnderInspector: !over(cv, insp), canvasNotUnderTray: !over(cv, tray), toolsOnCanvas: over(tools, cv), cards: document.querySelector('.tray-cards').scrollWidth >= document.querySelector('.tray-cards').clientWidth, bedsOnScreen: T.P().out.beds.every((b) => b.geometry.coordinates.every((p) => p[0].every((q) => { const s = T.C.screenOf(q[0], q[1]); return s[0] >= cv[0] && s[0] <= cv[2] && s[1] >= cv[1] && s[1] <= cv[3]; }))) }; })()"""
    @step("00", "Load demo design a second time", "the example mixes that are already in the palette are used again (no duplicate is added), re-checked against the beds that were just replaced, and the engine places the same 185 plants")
    def _():
        XY = "T.hash(JSON.stringify(T.P().plants().map((q) => [q.x, q.y, q.plantId]).sort()))"      # positions and plants; the assignments get new numbers
        a = J("({ sig: " + XY + ", mixes: T.C.state().operations, n: document.querySelectorAll('[data-cmp-mix]').length })"); X.demo(); b = J("({ sig: " + XY + ", n: document.querySelectorAll('[data-cmp-mix]').length, asg: T.asg().map((x) => [x.mix, x.state, x.plants]), verify: T.P().verify().ok })")
        return {"ok": b["n"] == a["n"] == 4 and b["sig"] == a["sig"] and b["asg"] == [["Low dry carpet", "placed", 85], ["Flowering rhythm", "placed", 95], ["Dogwood row", "placed", 5]] and b["verify"], "savedMixes": [a["n"], b["n"]], "samePlants": b["sig"] == a["sig"], "assignments": b["asg"]}

    good = lambda v: all(v["pageScroll"]) and v["canvasInFrame"] and v["applyInWindow"] and v["tabsInWindow"] and v["viewsInWindow"] and v["menuInWindow"] and v["inspectorAboveTray"] and v["inspectorScrollsItself"] and v["canvasNotUnderInspector"] and v["canvasNotUnderTray"] and v["bedsOnScreen"] and v["canvas"][0] > 300 and v["canvas"][1] > 200  # noqa: E731
    for w, h, name in ((1440, 900, None), (1024, 768, "11_Desktop_1024")):
        @step(f"0{1 if w == 1440 else 2}", f"window {w} x {h}: Planting and Assign", "a fixed-height working canvas; the palette and the inspector keep their own room; no action control is covered or outside the window; the inspector scrolls by itself; all beds are on screen after Fit all; the schedule scrolls")
        def _(w=w, h=h, name=name):
            c.resize(w, h); X.settle(0.9); X.click('[data-cmp-tab="planting"]', 0.6); X.click('[data-cmp-fit]', 1.0); a = J(CHECK); pic = X.shot(name or "11b_Desktop_1440"); X.click('[data-cmp-tab="assign"]', 0.9); X.click('[data-cmp-fit]', 0.9); b = J(CHECK); pic2 = X.shot((name or "11b_Desktop_1440") + "_assign")
            X.click('[data-cmp-tab="schedule"]', 0.6); s = J("(() => { const e = document.querySelector('#cmpsched .schedule'); return { scrolls: e.scrollHeight > e.clientHeight, overflow: getComputedStyle(e).overflowY, csv: T.rect('[data-cmp-csv]')[2] <= innerWidth }; })()"); X.click('[data-cmp-tab="planting"]', 0.6)
            return {"ok": good(a) and good(b) and s["overflow"] == "auto" and s["csv"], "planting": a, "assign": b, "schedule": s, "pictures": [pic, pic2]}


if __name__ == "__main__":
    main()
