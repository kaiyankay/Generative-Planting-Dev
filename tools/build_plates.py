#!/usr/bin/env python3
"""Build the film's video plates from real captured frames, following each shot's timing file (timeline/shot-*.json).

A plate is the sequence of real screenshots laid on film time at 30 fps: a still is held until the next entry starts; a
sequence ("seq") shows its captured frames in order, one film frame each, or spread evenly over "dur" seconds. Nothing is
interpolated or drawn: every film frame of a plate is one captured screenshot (optionally cropped with "crop", CSS px).

Usage: python3 -I tools/build_plates.py [e01 s01 …]   (no argument: every timeline/<shot>.json)   (needs ffmpeg on PATH: source tools/env.sh)
Writes assets/plates/<plate id>.mp4 and timeline/<shot>.frames.json (film frame -> source file, for checking).
"""
import json, os, subprocess, sys, tempfile, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, ".."))


def frame_list(plate, fps):
    """Expand segments into one source entry per film frame."""
    segs = plate["segments"]
    end = plate["end"]
    st0 = plate.get("start", 0.0)          # film time at which this plate begins (a plate may cover only part of a shot)
    n_total = round((end - st0) * fps)
    out = [None] * n_total
    t = st0
    for i, s in enumerate(segs):
        at = s.get("at", t)
        nxt = None
        for s2 in segs[i + 1:]:
            if "at" in s2:
                nxt = s2["at"]
                break
        f0 = round((at - st0) * fps)
        if "seq" in s:
            files = [s["seq"] % k for k in range(s["from"], s["to"] + 1)]
            if "dur" in s:
                nfr = round(s["dur"] * fps)
                for j in range(nfr):
                    k = min(len(files) - 1, int(j * len(files) / nfr))
                    if f0 + j < n_total:
                        out[f0 + j] = (files[k], s.get("crop"))
                t = at + nfr / fps
                f1 = f0 + nfr
            else:
                for j, f in enumerate(files):
                    if f0 + j < n_total:
                        out[f0 + j] = (f, s.get("crop"))
                t = at + len(files) / fps
                f1 = f0 + len(files)
            if nxt is not None and round((nxt - st0) * fps) < round((t - st0) * fps):
                raise SystemExit(f"{plate['id']}: segment {i} ({s['seq']}) runs to {t:.3f}s, past the next entry at {nxt}s")
            # a sequence that ends early holds its last frame until the next entry
            hold_to = round(((nxt if nxt is not None else end) - st0) * fps)
            # f1 counts from f0, so rounding of a half-frame start cannot leave a hole
            last = out[min(n_total - 1, f1 - 1)]
            for j in range(f1, min(hold_to, n_total)):
                out[j] = last
        else:
            stop = round(((nxt if nxt is not None else end) - st0) * fps)
            for j in range(f0, min(stop, n_total)):
                out[j] = (s["file"], s.get("crop"))
            # "dissolve": d seconds from the frame before into this one (a film edit between two real frames; eased weights)
            nd = round(s.get("dissolve", 0) * fps)
            if nd and f0 > 0:
                prev = out[f0 - 1]
                for j in range(nd):
                    x = (j + 1) / (nd + 1)
                    w = x * x * (3 - 2 * x)
                    if f0 + j < n_total:
                        out[f0 + j] = ("mix", prev, (s["file"], s.get("crop")), round(w, 4))
            t = nxt if nxt is not None else end
    missing = [i for i, v in enumerate(out) if v is None]
    if missing:
        raise SystemExit(f"{plate['id']}: film frames without a source: {missing[:5]}…")
    return out


def build(shot):
    tl_path = os.path.join(ROOT, "timeline", f"{shot}.json")
    tl = json.load(open(tl_path))
    fps = tl.get("fps", 30)
    table = {}
    for plate in tl["plates"]:
        raw = os.path.join(ROOT, plate["raw"])
        frames = frame_list(plate, fps)
        w, h = plate["size"]
        dpr = plate.get("dpr", 1)
        tmp = tempfile.mkdtemp(prefix=f"plate-{plate['id']}-")
        try:
            cache = {}

            def resolve(e):
                if e[0] == "mix":
                    key = json.dumps(e)
                    if key not in cache:
                        from PIL import Image
                        a = Image.open(resolve(e[1])).convert("RGB")
                        b = Image.open(resolve(e[2])).convert("RGB")
                        dst = os.path.join(tmp, f"mix_{len(cache):04d}.png")
                        Image.blend(a, b, e[3]).save(dst)
                        cache[key] = dst
                    return cache[key]
                f, crop = e
                src = os.path.join(raw, f)
                if not os.path.exists(src):
                    raise SystemExit(f"missing frame {src}")
                if not crop:
                    # frames of other sizes (Round 02B's 1x frames in a 2x plate) are brought to the plate size once, here
                    key = ("fit", f)
                    if key not in cache:
                        from PIL import Image
                        im = Image.open(src)
                        if im.size == (w, h):
                            cache[key] = src
                        else:
                            dst = os.path.join(tmp, f"fit_{len(cache):04d}.png")
                            im.convert("RGB").resize((w, h), Image.LANCZOS).save(dst)
                            cache[key] = dst
                    return cache[key]
                key = (f, json.dumps(crop))
                if key not in cache:
                    dst = os.path.join(tmp, f"crop_{len(cache):04d}.png")
                    x, y, cw, ch = [round(v * dpr) for v in (crop["x"], crop["y"], crop["w"], crop["h"])]
                    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-vf", f"crop={cw}:{ch}:{x}:{y}", dst], check=True)
                    cache[key] = dst
                return cache[key]

            for i, e in enumerate(frames):
                os.symlink(resolve(e), os.path.join(tmp, f"{i:06d}.png"))
            out = os.path.join(ROOT, plate["out"])
            os.makedirs(os.path.dirname(out), exist_ok=True)
            vf = f"scale={w}:{h}:flags=lanczos+accurate_rnd+full_chroma_int:out_color_matrix=bt709:out_range=tv,format=yuv420p"
            cmd = ["ffmpeg", "-v", "error", "-y", "-framerate", str(fps), "-i", os.path.join(tmp, "%06d.png"), "-vf", vf,
                   "-c:v", "libx264", "-preset", "slow", "-crf", str(plate.get("crf", 14)), "-tune", "stillimage",
                   "-g", str(plate.get("gop", 15)), "-keyint_min", str(plate.get("gop", 15)), "-sc_threshold", "0", "-bf", "0",
                   "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
                   "-movflags", "+faststart", "-an", out]
            subprocess.run(cmd, check=True)
            name = lambda e: f"{name(e[1])} > {name(e[2])} @{e[3]}" if e[0] == "mix" else e[0]
            table[plate["id"]] = [name(e) for e in frames]
            size = os.path.getsize(out) / 1e6
            print(f"{plate['id']}: {len(frames)} frames ({len(frames) / fps:.2f} s) -> {plate['out']} ({size:.1f} MB)")
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
    json.dump(table, open(os.path.join(ROOT, "timeline", f"{shot}.frames.json"), "w"), indent=0)


if __name__ == "__main__":
    ids = sys.argv[1:] or [f[:-5] for f in sorted(os.listdir(os.path.join(ROOT, "timeline"))) if f.endswith(".json") and not f.endswith(".frames.json")]
    for s in ids:
        build(s)
