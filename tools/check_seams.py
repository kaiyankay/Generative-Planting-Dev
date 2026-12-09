#!/usr/bin/env python3
"""Seams between this round's 2x stills and Round 02B's reused 1x frames: the new still is brought to 1920x1080 and compared with
the Round 02B frame the cut joins. Reports mean absolute difference (0-255) and the share of pixels that differ by more than 24.
Usage: python3 -I tools/check_seams.py"""
import os
from PIL import Image, ImageChops
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
A, B = os.path.join(ROOT, "assets/captures/raw/ch01"), os.path.join(ROOT, "assets/captures/r02b/shot-a")
PAIRS = [("s02_hover_exploded", "hover_exploded"), ("s02_exploded", "exploded"), ("s02_exploded", "ex_070"),
         ("s04_hover_3d", "hover_3d"), ("s04_hover_3d", "as_000"), ("s04_assembled", "assembled"), ("s04_assembled", "as_071"), ("s02_home", "home")]
for a, b in PAIRS:
    x = Image.open(f"{A}/{a}.png").convert("L").resize((1920, 1080), Image.LANCZOS); y = Image.open(f"{B}/{b}.png").convert("L")
    d = ImageChops.difference(x, y); h = d.histogram(); n = sum(h)
    mean = sum(i * c for i, c in enumerate(h)) / n; big = sum(h[25:]) / n
    bb = d.point(lambda v: 255 if v > 24 else 0).getbbox()
    print(f"{a:22s} ~ {b:15s} mean {mean:5.2f}  >24: {big * 100:5.2f} %  where {bb}")
