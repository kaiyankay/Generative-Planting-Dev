#!/bin/bash
# Optional MP4 (not required in Round 02B: the browser preview is the deliverable). Lint, then 1920×1080 · 30 fps · H.264 into renders/.
# Usage: tools/render.sh [a|b|c|all] [draft|high]   (defaults: all, high)
set -euo pipefail
cd "$(dirname "$0")/.."; source tools/env.sh
S="${1:-all}"; Q="${2:-high}"; OUT="renders/PI_Animation_Round02B_${S}_$(date +%Y%m%d-%H%M).mp4"; mkdir -p renders
npx hyperframes lint . || true
if [ "$S" = all ]; then C=.; else C="compositions/shot-$S.html"; fi
npx hyperframes render . --composition "$C" --quality "$Q" --fps 30 --resolution landscape --workers 1 --player-ready-timeout 240000 --protocol-timeout 600000 --video-frame-format png -o "$OUT"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate:format=duration -of compact "$OUT"
echo "$OUT"
