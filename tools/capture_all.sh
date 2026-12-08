#!/bin/bash
# Re-capture every real tool state Round 02B uses (fresh isolated Chrome profile per shot; nothing outside this folder changes),
# then rebuild the video plates and the compositions. ~15–20 min on this Mac (SwiftShader, 2x screenshots).
# Needs assets/data/MainMall_Drift_Beds.geojson (copied from ../Demo_Bed_Design; not in git).
set -euo pipefail
cd "$(dirname "$0")/.."; source tools/env.sh
[ -f product/SNAPSHOT_SHA ] || tools/sync_product.sh
node capture/shot_a.mjs
node capture/shot_b.mjs
node capture/shot_c.mjs
python3 -I tools/build_plates.py a b c
node tools/gen_html.mjs
