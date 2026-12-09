#!/usr/bin/env python3
"""Guide voice for timing (not the final narration): each line of narration/narration.json is spoken by the local macOS voice
(`say`, free, offline) into assets/audio/voice/<shot>-<n>.wav, and its length is written back as "dur" (seconds).
Usage: python3 -I tools/make_voice.py   (ffmpeg on PATH: source tools/env.sh)"""
import json, os, subprocess, tempfile
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
P = os.path.join(ROOT, "narration", "narration.json")
d = json.load(open(P)); v = d["voice"]; out = os.path.join(ROOT, "assets", "audio", "voice"); os.makedirs(out, exist_ok=True)
count = {}
for ln in d["lines"]:
    k = count[ln["shot"]] = count.get(ln["shot"], 0) + 1
    name = f'{ln["shot"]}-{k}.wav'; ln["src"] = f"voice/{name}"
    with tempfile.TemporaryDirectory() as t:
        aiff = os.path.join(t, "l.aiff")
        subprocess.run(["say", "-v", v["name"], "-r", str(v["rate"]), "-o", aiff, ln["text"]], check=True)
        dst = os.path.join(out, name)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", aiff, "-af", "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,loudnorm=I=-18:TP=-2:LRA=7", "-ar", "48000", "-ac", "1", dst], check=True)
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", dst], capture_output=True, text=True).stdout)
    ln["dur"] = round(dur, 2); ln["words"] = len(ln["text"].split())
    print(f'{name}: {ln["dur"]:.2f} s, {ln["words"]} words, {60 * ln["words"] / ln["dur"]:.0f} wpm')
json.dump(d, open(P, "w"), indent=1, ensure_ascii=False)
