"""Synthesise the film's three quiet interaction sounds (48 kHz mono WAV, deterministic, no samples from anywhere).
click  : a soft UI press (short filtered tick)    settle : a low, felt landing    stroke : a dry brush across paper
Usage: python3 -I tools/make_sfx.py <out dir>"""
import sys, wave
import numpy as np
SR = 48000; out = sys.argv[1]; rng = np.random.default_rng(7)
def save(name, x, peak=0.5):
    x = x / (np.abs(x).max() + 1e-9) * peak; y = (x * 32767).astype('<i2')
    with wave.open(f'{out}/{name}.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())
def lp(x, a):  # one-pole low-pass
    y = np.zeros_like(x); s = 0.0
    for i, v in enumerate(x): s += a * (v - s); y[i] = s
    return y
t = np.arange(int(SR * 0.12)) / SR
click = (np.sin(2 * np.pi * 2300 * t) * 0.5 + lp(rng.standard_normal(t.size), 0.35) * 0.6) * np.exp(-t / 0.012)
click += np.sin(2 * np.pi * 700 * t) * 0.25 * np.exp(-t / 0.02)
save('click', click, 0.45)
t = np.arange(int(SR * 0.9)) / SR
settle = np.sin(2 * np.pi * (78 + 20 * np.exp(-t / 0.08)) * t) * np.exp(-t / 0.22) + lp(rng.standard_normal(t.size), 0.02) * 0.4 * np.exp(-t / 0.15)
save('settle', settle, 0.4)
t = np.arange(int(SR * 2.3)) / SR
env = np.clip(t / 0.08, 0, 1) * np.clip((2.3 - t) / 0.35, 0, 1) * (0.75 + 0.25 * np.sin(2 * np.pi * 2.6 * t) ** 2)
n = rng.standard_normal(t.size); stroke = (lp(n, 0.5) - lp(n, 0.06)) * env
save('stroke', stroke, 0.22)
print('written click, settle, stroke to', out)
