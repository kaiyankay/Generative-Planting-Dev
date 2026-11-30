"""Phase 03.2 (refined) · review pictures of the stage "Intention & Mix", taken from a running copy of the page by real clicks.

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
# Phase 03 refinement: the four steps of the stage, as a first-time visitor reaches them (no ?demo parameter).
MAIN = [
    ("00-no-bed-guard", "Stage 03 with no bed drawn: nothing is generated; the way to Spatial Design is offered.", "await click('#flow [data-stage=\"mix\"]', 900); return say();"),
    ("01-intention", "1 Intention: the site with its beds, the place in three bars, and one question. Starting points are examples written by hand (no model is connected).", "await click('[data-return-spatial]', 700); if (!one('[data-load-demo]')) { const t = one('#work [data-fold-toggle=\"files\"]'); if (t) await click(t, 400); } await click('[data-load-demo]', 1800); await click('#flow [data-stage=\"mix\"]', 1400); return say();"),
    ("02-discover", "2 Discover: the mixes of one starting point side by side, each drawn as a whole planting from its own members and proportions. Not ranked.", "await click('[data-starter=\"S1-meadow\"]', 1400); return say();"),
    ("03-customize", "3 Customize: one mix opened. Its drawing, its plants and proportion; Season, Relationships, Site fit and Knowledge behind the tabs. Added to My Palette, one plant selected.", "await click('[data-mix-open]', 900); await click('#mixboard [data-mix-keep]', 600); await click('[data-member-chip]', 600); return say();"),
    ("03b-customize-season", "Customize, Season: flowering months only where a source gives months; a hatched row means no month is on record.", "await click('[data-mix-tab=\"season\"]', 700); one('#mixboard').scrollTop = 330; await wait(300); return say();"),
    ("03c-customize-edit-preview", "Customize: a change of proportion is previewed first, then applied or discarded (Undo takes it back).", "await click('[data-mix-tab=\"composition\"]', 500); one('#mixboard').scrollTop = 0; setVal('[data-member-share]', '0.35'); await click('[data-member-share-set]', 800); return say();"),
    ("04-my-palette", "4 My Palette: the mixes the designer kept (two starting points here), their plants once as forms, and what comes next. Nothing is placed in the beds yet.", "await click('[data-pending-discard]', 400); await click('[data-mix-step=\"site\"]', 600); await click('[data-starter=\"S2-woodland\"]', 1400); await click(all('#mixboard [data-mix-keep]')[0], 400); await click(all('#mixboard [data-mix-keep]')[1], 400); await click('[data-mix-step=\"palette\"]', 800); return say();"),
]
SMALL = "await ui().loadDemo(); await wait(600); await click('#flow [data-stage=\"mix\"]', 1200); await click('[data-starter=\"S2-woodland\"]', 1400); return say();"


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
        c.goto(url("store=0")); c.wait_for(READY, timeout=120); time.sleep(1.0)
        for name, what, js in MAIN: shot(c, name, what, js)
        errors = list(c.errors)
    for w, h in ((1024, 768), (390, 844)):
        with Chrome(w, h, 1) as c:
            c.goto(url("store=0&step=beds")); c.wait_for(READY, timeout=120); time.sleep(0.8)
            shot(c, f"05-discover-{w}x{h}", f"Discover in a {w} x {h} window.", SMALL)
            errors += list(c.errors)
    if srv: srv.shutdown()
    bad = [r for r in rec if isinstance(r["page"], dict) and r["page"].get("error")]
    json.dump({"taken": time.strftime("%Y-%m-%d %H:%M:%S"), "from": BASE, "seconds": round(time.time() - t0, 1), "note": "Real page, real clicks. No model is involved. The starting points are examples written by hand, not AI and not recommendations.",
               "consoleErrors": errors[:20], "shots": rec}, open(os.path.join(OUT, "shots.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print(f"{len(rec) - len(bad)}/{len(rec)} pictures without a script error; console errors: {len(errors)}; in {OUT}"); sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
