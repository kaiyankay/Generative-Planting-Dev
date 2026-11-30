"""Write tools/ai_backend/tool_schemas.json from the tool definitions of the page (src/design/assistant.js for the spatial
steps; since Phase 03.2 also src/mix/tools.js MODEL_TOOLS for the "mix" step: what a model would be given there, without the
offline prototype composer).

    .venv/bin/python tools/phase02_2/export_tool_schemas.py           # writes the file
    .venv/bin/python tools/phase02_2/export_tool_schemas.py --check   # exits 1 if the file differs from the JS

The local server declares to a model only the tools in this file, and it accepts no tool list from the browser. The file
is generated so that the two sides cannot drift apart; the unit tests run the check. Evaluated in headless Chrome against
the repository on 127.0.0.1 only: nothing leaves this computer.
"""
import hashlib, json, os, sys, threading
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools")); sys.path.insert(0, os.path.join(ROOT, "tools", "lib"))
import serve  # noqa: E402
from cdp import Chrome  # noqa: E402

OUT = os.path.join(ROOT, "tools", "ai_backend", "tool_schemas.json")
JS = """(async () => { const A = await import('/src/design/assistant.js'); const all = [...A.COMMON_TOOLS, ...A.CONDITION_TOOLS, ...A.BED_TOOLS];
  const M = await import('/src/mix/tools.js');   // Phase 03.2: a "propose" tool hands in a proposal or a preview, which counts as writing here
  return JSON.stringify([...all.map((t) => ({ name: t.name, description: t.description, input_schema: t.input_schema, writes: !!t.writes, step: t.step })),
    ...M.MODEL_TOOLS.map((t) => ({ name: t.name, description: t.description, input_schema: t.input_schema, writes: t.kind === 'propose', step: 'mix' }))]); })()"""


def build():
    srv = serve.make(8856); threading.Thread(target=srv.serve_forever, daemon=True).start()
    with Chrome(600, 400, 1) as c:
        c.goto("http://127.0.0.1:8856/tests/blank.html"); c.wait_for("document.readyState === 'complete'"); tools = json.loads(c.eval(JS))
    srv.shutdown()
    names = lambda step: [t["name"] for t in tools if t["step"] == "*" or t["step"] == step]     # noqa: E731
    steps = {"site": [t["name"] for t in tools if t["step"] == "*" and not t["writes"]], "conditions": names("conditions"), "beds": names("beds"),
             "mix": [t["name"] for t in tools if t["step"] == "mix"]}
    digest = hashlib.sha256(json.dumps(tools, sort_keys=True).encode()).hexdigest()[:12]
    return {"version": "03.2-" + digest, "generatedFrom": "src/design/assistant.js + src/mix/tools.js (MODEL_TOOLS)", "generatedBy": "tools/phase02_2/export_tool_schemas.py",
            "note": "Generated. The version is a digest of the definitions; regenerate after changing the tools of the page.", "steps": steps, "tools": tools}


if __name__ == "__main__":
    doc = build(); text = json.dumps(doc, indent=1, ensure_ascii=False) + "\n"
    if "--check" in sys.argv:
        same = os.path.exists(OUT) and open(OUT).read() == text; print("tool_schemas.json", "matches the page" if same else "DIFFERS from the page: run export_tool_schemas.py"); sys.exit(0 if same else 1)
    open(OUT, "w").write(text); print("wrote", os.path.relpath(OUT, ROOT), doc["version"], {k: len(v) for k, v in doc["steps"].items()})
