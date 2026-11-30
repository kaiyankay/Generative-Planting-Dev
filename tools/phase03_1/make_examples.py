"""Write the contract examples of Phase 03.1 from a real run of the engine (docs/phase-03-1/contract/).

    .venv/bin/python tools/phase03_1/make_examples.py

Runs in headless Chrome on 127.0.0.1 with the real Main Mall data 1.1, the hypothetical demo design (three sample beds, the
"vancouver-demo" soil scenario) and the fixture F1 (an interpretation written by hand, not AI):
  mix-palette.schema.json         the JSON Schema of the contract, written from src/mix/schema.js
  mix-palette.example.json        a palette of two mixes: one made parameter_ready by explicit user choices (spacing, confirmed
                                  weights), one single-species row that stays a draft (no centre line)
  placement-input.example.json    what the placement reader gives for each of the two
  retrieval.example.json          the retrieval result behind the first mix (long lists cut)
  mix-tool-schemas.json           the tool definitions prepared for a later live phase (not registered with any server)
Nothing in these files is a planting recommendation for UBC, and no plant position exists in any of them.
"""
import json, os, sys, threading
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools")); sys.path.insert(0, os.path.join(ROOT, "tools", "lib"))
import serve  # noqa: E402
from cdp import Chrome  # noqa: E402

JS = """(async () => {
  const { SiteModel } = await import('/src/site/model.js'), { DesignWorkspace } = await import('/src/design/workspace.js'), X = await import('/src/mix/index.js');
  const clock = () => '2026-11-30T12:00:00Z', M = await SiteModel.load('/data/main-mall/v1.1/'), w = new DesignWorkspace(M, { today: '2026-11-30', clock, scheme: 'habitat' }); w.getClassLegend('all');
  w.importContext(await (await fetch('/docs/phase-02-1/demo/main-mall-demo-context.json')).json());
  const FIX = await (await fetch('/tests/fixtures/mix-intent-fixtures.json')).json(), E = await X.createMixEngine({ workspace: w, clock, adapter: X.fixtureAdapter(FIX.fixtures, 'mix-intent-fixtures') }), s = E.session, fx = (id) => FIX.fixtures.find((f) => f.id === id).text;
  await s.ask(fx('F1-grasses')); const P = s.propose(), k = s.keep(P.proposals.find((m) => m.structureRef.id === 'struct:matrix-based').id), R = P.retrieval;
  s.apply({ label: 'user chose an edge gap of 0.1 m for every member', mixId: k.id, edit: { type: 'batch', ops: k.members.map((x) => ({ type: 'set_parameter', memberId: x.id, field: 'spacing', value: { kind: 'edge_gap_m', valueM: 0.1 } })) } });
  s.apply({ label: 'user confirmed the prototype weights', mixId: k.id, edit: { type: 'confirm' } });
  await s.ask(fx('F3-tree-line')); const row = s.keep(s.propose().proposals[0].id);
  const doc = s.exportPalette(), chk = s.check(doc);
  return JSON.stringify({ doc, chk, placement: { [k.id]: s.placementInput(k.id), [row.id]: s.placementInput(row.id) }, retrieval: R, schema: X.PALETTE_SCHEMA, tools: X.MIX_TOOLS, engine: X.MIX_ENGINE, requests: s.requests });
})()"""


def cut(v, n, what):
    return v[:n] + [f"… {len(v) - n} more {what}"] if isinstance(v, list) and len(v) > n else v


def main():
    srv = serve.make(8875); threading.Thread(target=srv.serve_forever, daemon=True).start()
    with Chrome(600, 400, 1) as c:
        c.goto("http://127.0.0.1:8875/tests/blank.html"); c.wait_for("document.readyState === 'complete'"); r = json.loads(c.eval(JS)); errs = list(c.errors)
    srv.shutdown(); d = os.path.join(ROOT, "docs", "phase-03-1", "contract"); os.makedirs(d, exist_ok=True)
    note = "From a real run of the engine on the real Main Mall data 1.1 with the HYPOTHETICAL demo design (sample beds, assumed soil scenario) and the hand-written fixture F1 / F3 (not AI). Not a planting recommendation and not a UBC design. No plant position is in this file."
    w = lambda name, o: json.dump(o, open(os.path.join(d, name), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    doc = r["doc"]; w("mix-palette.schema.json", r["schema"]); w("mix-palette.example.json", {"_example": {"note": note, "check": r["chk"], "bytes": len(json.dumps(doc))}, **doc})
    w("placement-input.example.json", {"_example": {"note": note}, **r["placement"]})
    R = r["retrieval"]
    for k in ("matched", "pool", "outside"): R[k] = cut(R[k], 6, k + " entries")
    R["relations"] = cut(R["relations"], 6, "relations"); R["couldMatchIfKnown"] = cut(R["couldMatchIfKnown"], 4, "entries")
    w("retrieval.example.json", {"_example": {"note": note + " Long lists are cut; the counts are the real ones."}, **R})
    w("mix-tool-schemas.json", {"note": "Tool definitions prepared for a later live phase. NOT registered with tools/ai_backend and never sent to any model in this phase.", "engine": r["engine"], "tools": r["tools"]})
    print("check:", r["chk"]["ok"], r["chk"]["warnings"], "· mixes:", [(m["id"], m["validation"]["readiness"]) for m in doc["mixes"]], "· placement ready:", {k: v["ready"] for k, v in r["placement"].items()}, "· model requests:", r["requests"], "· console:", errs)
    sys.exit(0 if r["chk"]["ok"] and not errs else 1)


if __name__ == "__main__":
    main()
