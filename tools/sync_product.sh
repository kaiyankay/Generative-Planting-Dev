#!/bin/bash
# Pin a read-only copy of the product at the accepted commit. Never edits the product repo.
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
REPO="${PI_REPO:-/Users/kay/Desktop/ARCH540/Generative-Planting-Dev-final}"
SHA="${PI_SHA:-6cab752}"
OUT="$HERE/product"
rm -rf "$OUT"; mkdir -p "$OUT"
git -C "$REPO" archive "$SHA" index.html src data vendor assets labs lab | tar -x -C "$OUT"
echo "$SHA" > "$OUT/SNAPSHOT_SHA"
echo "product snapshot $SHA -> $OUT ($(du -sh "$OUT" | cut -f1))"
