"""Phase 03.2 · review pictures of the stage "Intention & Mix", taken from a running copy of the page by real clicks.

    .venv/bin/python tools/phase03_2/review_shots.py https://kaiyankay.github.io/Generative-Planting-Dev/ docs/phase-03-2/review
    .venv/bin/python tools/phase03_2/review_shots.py local docs/phase-03-2/qa-local/review      # this checkout, on 127.0.0.1

Headless Chrome opens the address, acts through the page's own controls (the same ones a person uses) and saves one picture
per step, with shots.json saying what each shows and what the page reported. Pictures taken from the PUBLIC site show the
public knowledge seed only and may be published; pictures taken from a local copy that has the private layers may not
(write those under qa-local/).

No model is involved: the stage says "AI not enabled"; the offline demo inputs are listed test inputs, labelled as such.
"""
import json, os, sys, threading, time
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools")); sys.path.insert(0, os.path.join(ROOT, "tools", "lib"))
from cdp import Chrome  # noqa: E402

BASE = sys.argv[1] if len(sys.argv) > 1 else "local"; OUT = os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, "docs", "phase-03-2", "qa-local", "review"))
srv = None
if BASE == "local":
    import serve  # noqa: E402
    srv = serve.make(8884); threading.Thread(target=srv.serve_forever, daemon=True).start(); BASE = "http://127.0.0.1:8884/index.html"
READY = "document.querySelector('#app') && document.querySelector('#app').dataset.ready === '1' && window.GP && GP.design && GP.design.mix && (GP.design.mix.ready() || GP.design.mix.error())"
PRE = """const wait = (ms) => new Promise((r) => setTimeout(r, ms)), one = (q) => document.querySelector(q), all = (q) => [...document.querySelectorAll(q)];
const click = async (q, t = 500) => { const e = typeof q === 'string' ? one(q) : q; if (!e) throw new Error('nothing to click: ' + q); e.click(); await wait(t); };
const setVal = (q, v) => { const e = one(q); if (!e) throw new Error('no element ' + q); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
const M = () => GP.design.mix, S = () => GP.design.mix.session(), ui = () => GP.design.ui.instance();
const say = () => ({ step: ui().S.step, view: M().state().view, label: one('[data-ai-label]') ? one('[data-ai-label]').textContent : null, knowledge: M().engine().store.revision, plants: M().engine().store.plantList.length, layersMissing: (M().engine().store.layersMissing || []).length, beds: ui().ws.beds.length, proposals: S().proposals.length, palette: S().palette.length, requests: S().requests });
"""
# (file, what it shows, script). Each script continues from the state the one before it left.
MAIN = [
    ("01-site-setup", "The address as it always was: Site Setup. The workflow now reads 01 Site Setup, 02 Spatial Design, 03 Intention & Mix, 04 Composition (planned).", "return say();"),
    ("02-no-bed-guard", "Stage 03 with no bed drawn: nothing is generated; the way back to Spatial Design is offered.", "await click('#flow [data-stage=\"mix\"]', 900); return say();"),
    ("03-spatial-design-example", "Back in Spatial Design, Beds: the example design is loaded with the page's own button (three sample beds, marked hypothetical).", "await click('[data-return-spatial]', 700); if (!one('[data-load-demo]')) { const t = one('#work [data-fold-toggle=\"files\"]'); if (t) await click(t, 400); } await click('[data-load-demo]', 1800); return say();"),
    ("04-mix-entry", "Stage 03 on the same site and camera: design scope, site context read from the site, the command bar says AI not enabled and offers the route by hand.", "await click('#flow [data-stage=\"mix\"]', 1200); return say();"),
    ("05-compose-by-hand", "Compose by hand: plants found in the public knowledge, a role and a share each.", "await click('[data-mix-new]', 500); setVal('[data-manual-name]', 'Fern and salal understorey'); setVal('[data-manual-find]', 'Polystichum munitum'); await click('[data-manual-search]', 500); await click('[data-manual-results] [data-manual-add]', 300); setVal('[data-manual-find]', 'Gaultheria shallon'); await click('[data-manual-search]', 500); await click('[data-manual-results] [data-manual-add]', 300); setVal('[data-manual-role=\"0\"]', 'Evergreen fern layer'); setVal('[data-manual-role=\"1\"]', 'Evergreen ground layer'); await wait(300); return say();"),
    ("06-hand-made-mix-in-palette", "The hand-made mix is created and is in the palette: a schematic section sample and share bars, three separate statements (placement parameters, fit, completeness).", "await click('[data-manual-create]', 900); return say();"),
    ("07-offline-demo-proposals", "Offline demo (only with ?demo=fixtures): a listed test input run through the real engine gives mixes side by side, labelled as test input, not AI, not ranked.", "await click('[data-mix-back]', 300); await click('[data-demo-draft=\"F1-grasses\"]', 300); await click('[data-ai-send]', 1500); return say();"),
    ("08-mix-composition", "Explore one mix: Composition. Members with role, share of the ground, count share, radius and height where the knowledge has them; unknown sizes are drawn dashed.", "await click('[data-mix-open]', 900); return say();"),
    ("09-mix-relationships", "Relationships of this mix only: recorded, derived and proposed relations are told apart; an edge opens its basis.", "await click('[data-mix-tab=\"relationships\"]', 800); return say();"),
    ("10-mix-season", "Season: season words stay season words; an empty cell means no record, not zero.", "await click('[data-mix-tab=\"season\"]', 800); return say();"),
    ("11-mix-conditions", "Conditions: per member, the area of the real scope that was compared and fits, is known not to fit, or is unknown, with the reason.", "await click('[data-mix-tab=\"conditions\"]', 800); return say();"),
    ("12-mix-sources", "Sources: every record the mix uses, with its source, region and status.", "await click('[data-mix-tab=\"sources\"]', 800); return say();"),
    ("13-edit-preview", "Editing is a previewed turn: after Add to palette, a new share of the ground for one member is shown as a pending change with Apply and Discard.", "await click('[data-mix-tab=\"composition\"]', 500); await click('#dinspect [data-mix-keep]', 700); await click(all('[data-mix-members] tbody tr')[0], 500); setVal('[data-member-share]', '0.4'); await click('[data-member-share-set]', 700); return say();"),
    ("14-edit-applied-undo", "Applied: the mix has a new revision and the bars follow; Undo and Redo are at the top of the left panel.", "await click('[data-pending-apply]', 800); return say();"),
    ("15-unknown-plant", "Replace by a plant the public knowledge does not hold (Hakonechloa macra): a provisional entry and the mix change in one preview; nothing is invented about it.", "setVal('[data-member-replace]', 'Hakonechloa macra'); await click('[data-member-replace-set]', 900); return say();"),
    ("16-knowledge-needs", "After Apply: the member is selected and the inspector lists what this mix would need to know about it, with the form to add what you know.", "await click('[data-pending-apply]', 900); const r = all('[data-mix-members] tbody tr').find((x) => /Hakonechloa/.test(x.innerText)); if (r && !r.classList.contains('on')) await click(r, 600); return say();"),
    ("17-palette-and-export", "All mixes: proposals and the palette side by side; Export palette writes the mix-palette 0.2.0 file (no bed assignment, no positions).", "await click('[data-mix-back]', 300); if (M().state().view === 'focus') await click('[data-mix-back]', 500); await click('[data-mix-export]', 700); const d = M().exportDoc(); return { ...say(), exported: { schema: d.schema, version: d.schemaVersion, mixes: d.mixes.length, hasBedAssignment: 'bedAssignment' in d } };"),
]


def run(c, js):
    r = c.eval("(async () => { try { " + PRE + js + " } catch (e) { return { error: String(e && e.stack || e).slice(0, 500) }; } })()")
    return r if isinstance(r, dict) else json.loads(r) if isinstance(r, str) else r


def url(q): return BASE + ("&" if "?" in BASE else "?") + q


def main():
    os.makedirs(OUT, exist_ok=True); rec, t0 = [], time.time()

    def shot(c, name, what, js):
        r = run(c, js); time.sleep(0.4); c.screenshot(os.path.join(OUT, name + ".png")); rec.append({"file": name + ".png", "shows": what, "page": r})
        print(("ok   " if not (isinstance(r, dict) and r.get("error")) else "ERR  ") + name + ("" if not (isinstance(r, dict) and r.get("error")) else "  " + r["error"][:300]))

    with Chrome(1440, 900, 1) as c:
        c.goto(url("store=0&demo=fixtures")); c.wait_for(READY, timeout=120); time.sleep(1.0)
        for name, what, js in MAIN: shot(c, name, what, js)
        errors = list(c.errors)
    with Chrome(1440, 900, 1) as c:      # the default page: no demo entry at all
        c.goto(url("store=0&step=beds")); c.wait_for(READY, timeout=120); time.sleep(0.8)
        shot(c, "18-default-no-demo", "The default page (no ?demo): no offline demo anywhere; free text stays a local draft, Send is disabled, AI not enabled.",
             "if (!one('[data-load-demo]')) { const t = one('#work [data-fold-toggle=\"files\"]'); if (t) await click(t, 400); } await click('[data-load-demo]', 1800); await click('#flow [data-stage=\"mix\"]', 1200); setVal('[data-ai-input]', 'A naturalistic planting with grasses that stays interesting in winter'); await wait(400); return { ...say(), sendDisabled: one('[data-ai-send]').disabled, demoEntry: !!one('[data-mix-demo]') };")
        errors += list(c.errors)
    for w, h in ((1024, 768), (390, 844)):
        with Chrome(w, h, 1) as c:
            c.goto(url("store=0&demo=fixtures&step=beds")); c.wait_for(READY, timeout=120); time.sleep(0.8)
            shot(c, f"19-mix-{w}x{h}", f"The mix view in a {w} x {h} window.", "await ui().loadDemo(); await wait(600); await click('#flow [data-stage=\"mix\"]', 1200); await M().runDemo('F1-grasses'); await wait(600); await click('[data-mix-open]', 900); return say();")
            errors += list(c.errors)
    if srv: srv.shutdown()
    bad = [r for r in rec if isinstance(r["page"], dict) and r["page"].get("error")]
    json.dump({"taken": time.strftime("%Y-%m-%d %H:%M:%S"), "from": BASE, "seconds": round(time.time() - t0, 1), "note": "Real page, real clicks. No model is involved. Offline demo inputs are listed test inputs, not AI and not recommendations.",
               "consoleErrors": errors[:20], "shots": rec}, open(os.path.join(OUT, "shots.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print(f"{len(rec) - len(bad)}/{len(rec)} pictures without a script error; console errors: {len(errors)}; in {OUT}"); sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
