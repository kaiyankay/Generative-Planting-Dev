#!/usr/bin/env python3
"""One-off: writes the first draft of timeline/z01..z04.json from the recorded click points of capture/ch02_spatial.mjs
(assets/captures/ch02/state.json). After this, the JSON files are the timeline and are edited by hand.
Usage: python3 -I tools/draft_ch02.py"""
import json, os, glob
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
S = json.load(open(os.path.join(ROOT, "assets/captures/ch02/state.json")))
C = {k: v["at"] for k, v in S["clicks"].items()}
B = {k: v.get("box") for k, v in S["clicks"].items()}
nfly = lambda p: len(glob.glob(os.path.join(ROOT, f"assets/captures/raw/ch02/{p}_*.png")))
R, c2 = "assets/captures", "raw/ch02/"
def W(n, d): json.dump(d, open(os.path.join(ROOT, "timeline", f"{n}.json"), "w"), indent=1, ensure_ascii=False)
def plate(id, segs, end): return {"id": id, "raw": R, "out": f"assets/plates/{id}.mp4", "size": [2880, 1620], "dpr": 2, "end": end, "gop": 60, "crf": 16, "segments": segs}
def pt(t, k, dur=None): d = {"t": t, "x": C[k][0], "y": C[k][1]}; d.update({"dur": dur} if dur else {}); return d
REST = [1180, 1010]; rest = lambda t, dur=0.6: {"t": t, "x": REST[0], "y": REST[1], "dur": dur}
click = lambda ts: [{"src": "click.wav", "at": t, "dur": 0.12, "vol": 0.5} for t in ts]
CONCEPT = [-39.55, 257.58, 2229.6, 563.4]

# Z01 · reading site conditions (14.5 s)
pr = [0.5, 2.9, 5.0, 6.8, 8.6]
W("z01", {"id": "z01", "title": "Z01 · Reading site conditions", "duration": 14.5, "fps": 30,
 "note": "Real frames (capture/ch02_spatial.mjs). The click on Spatial Planning, then four real fields in Layers. 02 is shown at Round 02B's sheet camera (the product's own plan azimuth and elevation, centred on the strip); the film joins the click and that framing with a short dissolve. Soil moisture is the product's own unknown state.",
 "plates": [plate("z01", [{"at": 0, "file": c2 + "z00_hover_next.png"}, {"at": 0.6, "file": c2 + "z01_cond.png", "dissolve": 0.5},
   {"at": 2.5, "file": c2 + "z01_hover_sun.png"}, {"at": 2.95, "file": c2 + "z01_sun.png"}, {"at": 4.6, "file": c2 + "z01_hover_canopy.png"}, {"at": 5.05, "file": c2 + "z01_canopy.png"},
   {"at": 6.4, "file": c2 + "z01_hover_slope.png"}, {"at": 6.85, "file": c2 + "z01_slope.png"}, {"at": 8.2, "file": c2 + "z01_hover_moisture.png"}, {"at": 8.65, "file": c2 + "z01_moisture.png"},
   {"at": 9.6, "file": c2 + "z01_moisture_rest.png"}], 14.5)],
 "rings": [{"rect": "MOISTURE_NOTE", "at": 9.9, "out": 14.3, "pad": 6}],
 "cursor": {"show": 0, "hide": 14.5, "points": [pt(0, "next"), {"t": 0.9, "x": 1500, "y": 760, "dur": 0.4}, pt(2.5, "sun", 0.8), pt(4.6, "canopy", 0.5), pt(6.4, "slope", 0.5), pt(8.2, "moisture", 0.5), rest(9.6, 0.7)], "presses": pr},
 "sfx": click(pr), "edges": {"in": 0, "out": 0}})

# Z02 · from spatial concept to planting beds (15 s)
pr = [1.1, 5.8, 9.4]
W("z02", {"id": "z02", "title": "Z02 · From spatial concept to planting beds", "duration": 15.0, "fps": 30,
 "note": "Real frames: Beds → Import shape → the real file chooser (MainMall_Drift_Beds.geojson, unchanged; the dialog itself is not drawn by a headless browser, so the film names the chosen file) → the product's import preview → Add 11 beds. The concept sketch (MainMall_Drift_Concept.jpg) is a separate drawing, registered on the lawn strip by its outline for comparison; it is never imported.",
 "plates": [plate("z02", [{"at": 0, "file": c2 + "z01_moisture_rest.png"}, {"at": 0.75, "file": c2 + "z02_hover_beds.png"}, {"at": 1.15, "file": c2 + "z02_beds_empty.png"},
   {"at": 5.4, "file": c2 + "z02_hover_import.png"}, {"at": 6.9, "file": c2 + "z02_preview.png", "dissolve": 0.25}, {"at": 9.0, "file": c2 + "z02_hover_add.png"},
   {"at": 9.45, "file": c2 + "z02_added.png"}, {"at": 10.1, "file": c2 + "z02_added_rest.png"}], 15.0)],
 "veils": [{"rect": [0, 0, 1920, 1080], "at": 1.5, "out": 4.6, "op": 0.86}],
 "stills": [{"id": "concept", "src": "assets/stills/concept.jpg", "rect": CONCEPT, "show": [{"at": 1.6, "out": 4.7, "op": 1}]},
            {"id": "concept2", "src": "assets/stills/concept.jpg", "rect": CONCEPT, "blend": "multiply", "show": [{"at": 10.6, "out": 13.8, "op": 0.8}]}],
 "texts": [{"cls": "tag", "html": "Concept sketch<small>A drawing by the designer, not the imported file</small>", "at": 1.8, "out": 4.5},
           {"cls": "chip", "html": "<span class=\"q\">File chosen</span><b>MainMall_Drift_Beds.geojson</b>", "style": "left:BOXL;top:BOXT", "at": 5.95, "out": 7.4},
           {"cls": "tag", "html": "Sketch over the imported beds<small>For comparison only · the beds come from the file</small>", "at": 10.8, "out": 13.6}],
 "rings": [{"rect": B["import"], "at": 4.9, "out": 6.0, "pad": 5}],
 "cursor": {"show": 0, "hide": 15.0, "points": [rest(0, None), pt(0.75, "beds", 0.6), rest(1.6, 0.5), pt(5.4, "import", 0.9), pt(9.0, "add", 0.8), rest(10.1, 0.6)], "presses": pr},
 "sfx": click(pr), "edges": {"in": 0, "out": 0}})

# Z03 · Conditions × Beds → Zones (13.5 s)
nb5 = nfly("b05fly"); t5 = 8.25
pr = [8.2]
W("z03", {"id": "z03", "title": "Z03 · Conditions × Beds → Zones", "duration": 13.8, "fps": 30,
 "note": "Diagram, then real. Round 02B's clean sheets at the sheet camera: the conditions before any bed exists, then the zones the tool computed. Between them the film draws the real bed outlines (from the imported geometry, outlines.json) and a mask that leaves the conditions only inside the beds. Then the real UI: B05 on the plan, the product's own camera move (sampled every 12.5 ms, shown one per film frame), and its Habitat zones.",
 "plates": [plate("z03", [{"at": 0, "file": c2 + "z02_added_rest.png"}, {"at": 0.2, "file": "r02b/shot-b/sheet_conditions.png", "dissolve": 0.6},
   {"at": 4.9, "file": "r02b/shot-b/sheet_zones.png", "dissolve": 0.8}, {"at": 6.6, "file": c2 + "z03_zones.png", "dissolve": 0.5},
   {"at": 7.8, "file": c2 + "z03_hover_b05.png"}, {"at": t5, "seq": c2 + "b05fly_%03d.png", "from": 0, "to": nb5 - 1}, {"at": round(t5 + nb5 / 30 + 0.05, 3), "file": c2 + "z03_b05.png"}, {"at": round(t5 + nb5 / 30 + 0.75, 3), "file": c2 + "z03_b05_rest.png"}], 13.8)],
 "svg": [{"kind": "outline", "src": "assets/captures/ch02/outlines.json", "at": 1.5, "draw": 1.4, "out": 5.4},
         {"kind": "mask", "src": "assets/captures/ch02/outlines.json", "at": 3.2, "fin": 1.0, "op": 0.86, "out": 5.3, "fout": 0.6}],
 "html_note": "formula line as in Round 02B",
 "texts": [{"cls": "tag", "html": "Diagram<small>Conditions from the tool · bed outlines from the imported file</small>", "at": 0.4, "out": 4.8},
           {"cls": "caption", "html": "Conditions <span class=\"q\">site information</span>", "at": 0.6, "out": 1.6},
           {"cls": "caption", "html": "Conditions × Beds <span class=\"q\">the designer's boundaries</span>", "at": 1.6, "out": 3.2, "fin": 0.3},
           {"cls": "caption", "html": "Conditions × Beds → Zones <span class=\"q\">conditions inside each bed</span>", "at": 3.2, "out": 6.3, "fin": 0.3},
           {"cls": "tag", "html": "Computed by the tool<small>Zones · Global priority Habitat</small>", "at": 5.0, "out": 6.4}],
 "rings": [{"rect": "B05_COMPOSITION", "at": 10.4, "out": 13.6, "pad": 6}],
 "cursor": {"show": 6.7, "hide": 13.8, "points": [rest(6.7, None), pt(7.8, "b05", 0.8), rest(round(t5 + nb5 / 30 + 0.75, 3), 0.6)], "presses": pr},
 "sfx": click(pr), "edges": {"in": 0, "out": 0}})

# Z04 · designer priorities (20 s)
nb3, nb4 = nfly("b03fly"), nfly("b04fly")
t3 = 2.65; e3 = round(t3 + nb3 / 30, 3)
t4hold = 9.15; t4 = 10.15; e4 = round(t4 + nb4 / 30, 3)
pr = [0.8, 2.6, round(e3 + 1.25, 3), round(e3 + 3.15, 3), 9.1, round(e4 + 1.9, 3)]
W("z04", {"id": "z04", "title": "Z04 · Designer priorities", "duration": 20.0, "fps": 30,
 "note": "Real frames: All beds → B03 on the plan → its own priority Light → All beds → B04 on the plan (its selected outline and name are held one second at the overview before the product's camera move plays) → Priority for this bed: Spatial. The other overrides of the design report (B02, B08, B09 Spatial; B10, B11 Light) were set by the same controls without recording; the last frame is that real state: 11 beds, 31 zones.",
 "plates": [plate("z04", [{"at": 0, "file": c2 + "z03_b05_rest.png"}, {"at": 0.4, "file": c2 + "z04_hover_all1.png"}, {"at": 0.9, "file": c2 + "z04_overview_a.png", "dissolve": 0.4},
   {"at": 2.2, "file": c2 + "z04_hover_b03.png"}, {"at": t3, "seq": c2 + "b03fly_%03d.png", "from": 0, "to": nb3 - 1}, {"at": e3 + 0.05, "file": c2 + "z04_b03_habitat.png"},
   {"at": round(e3 + 0.85, 3), "file": c2 + "z04_hover_b03_light.png"}, {"at": round(e3 + 1.3, 3), "file": c2 + "z04_b03_light.png", "dissolve": 0.15}, {"at": round(e3 + 1.9, 3), "file": c2 + "z04_b03_light_rest.png"},
   {"at": round(e3 + 2.75, 3), "file": c2 + "z04_hover_all2.png"}, {"at": round(e3 + 3.2, 3), "file": c2 + "z04_overview_b.png", "dissolve": 0.4},
   {"at": 8.7, "file": c2 + "z04_hover_b04.png"}, {"at": t4hold, "file": c2 + "b04fly_000.png"}, {"at": t4, "seq": c2 + "b04fly_%03d.png", "from": 0, "to": nb4 - 1},
   {"at": e4 + 0.05, "file": c2 + "z04_b04_habitat_cursor.png"}, {"at": round(e4 + 0.75, 3), "file": c2 + "z04_b04_habitat.png"},
   {"at": round(e4 + 1.5, 3), "file": c2 + "z04_hover_b04_spatial.png"}, {"at": round(e4 + 1.95, 3), "file": c2 + "z04_b04_spatial.png", "dissolve": 0.15}, {"at": round(e4 + 2.6, 3), "file": c2 + "z04_b04_spatial_rest.png"},
   {"at": 17.3, "file": c2 + "z04_framework.png", "dissolve": 0.6}], 20.0)],
 "svg": [{"kind": "outline", "cls": "bedfocus", "src": "assets/captures/ch02/outlines.json", "beds": ["bed.003"], "at": 1.5, "out": 2.7},
         {"kind": "outline", "cls": "bedfocus", "src": "assets/captures/ch02/outlines_b.json", "beds": ["bed.004"], "at": round(e3 + 3.7, 3), "out": 9.15}],
 "veils": [{"rect": "WORK_PANEL", "at": round(e4 + 0.6, 3), "out": 16.9, "op": 0.6}],
 "rings": [{"rect": "B04_PRIORITY_ROW", "at": round(e4 + 0.8, 3), "out": round(e4 + 1.9, 3), "pad": 6}, {"rect": "B04_COMPOSITION", "at": round(e4 + 2.4, 3), "out": 16.9, "pad": 6}],
 "texts": [{"cls": "caption", "html": "11 beds · 31 zones <span class=\"q\">Habitat 4 · Light 3 · Spatial 4 · the other beds set with the same control</span>", "at": 17.6, "out": 19.7}],
 "cursor": {"show": 0, "hide": 20.0, "points": [rest(0, None), pt(0.4, "all1", 0.7), pt(2.2, "b03", 0.8), rest(round(e3 + 0.05, 3), 0.5), pt(round(e3 + 0.85, 3), "b03light", 0.6), rest(round(e3 + 1.9, 3), 0.5), pt(round(e3 + 2.75, 3), "all2", 0.6), rest(round(e3 + 3.3, 3), 0.5), pt(8.7, "b04", 0.9), rest(round(e4 + 0.75, 3), 0.6), pt(round(e4 + 1.5, 3), "b04spatial", 0.6), rest(round(e4 + 2.6, 3), 0.6)], "presses": pr},
 "sfx": click(pr), "edges": {"in": 0, "out": 0.6}})
print("z03 b05 frames", nb5, "z04 b03", nb3, "b04", nb4, "e3", e3, "e4", e4)
