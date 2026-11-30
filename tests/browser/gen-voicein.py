# Fake mics for deck-edit-test voicein: out/beatbox.wav (Boom / Ka / Tss pattern at 100 bpm, looping) and
# out/hum.wav (a hummed A, C, E, D line). Usage: python3 tests/browser/gen-voicein.py
import numpy as np, wave, os
SR = 48000
OUT = os.path.join(os.path.dirname(__file__), 'out')
rng = np.random.default_rng(1)

def save(name, x):
    x = np.clip(x / max(1e-9, np.abs(x).max()) * 0.8, -1, 1)
    with wave.open(os.path.join(OUT, name), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())

def boom(n=int(0.18 * SR)):
    t = np.arange(n) / SR
    f = 110 * np.exp(-t * 18) + 55
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 16)

def band(lo, hi, n):
    s = np.fft.rfft(rng.standard_normal(n)); fr = np.fft.rfftfreq(n, 1 / SR)
    s[(fr < lo) | (fr > hi)] = 0
    return np.fft.irfft(s, n)

def ka(n=int(0.14 * SR)):
    t = np.arange(n) / SR
    return band(700, 3500, n) * np.exp(-t * 28)

def tss(n=int(0.07 * SR)):
    t = np.arange(n) / SR
    return band(5000, 11000, n) * np.exp(-t * 55)

step = 60 / 100 / 4
x = np.zeros(int(SR * step * 32 * 4))
pat = {0: boom, 4: ka, 8: boom, 10: boom, 12: ka}
for bar in range(8):
    for s in range(16):
        at = int((bar * 16 + s) * step * SR)
        if s in pat: snd = pat[s]()
        elif s % 2 == 0: snd = tss()
        else: continue
        e = min(len(x), at + len(snd)); x[at:e] += snd[:e - at] * (1.0 if s in pat else 0.5)
x += rng.standard_normal(len(x)) * 0.002
save('beatbox.wav', x)

h = np.zeros(int(SR * 8))
for i, (f, d) in enumerate([(220, 0.6), (261.63, 0.6), (329.63, 0.6), (293.66, 0.6)] * 3):
    a = int(i * 0.6 * SR); n = int(d * 0.9 * SR); t = np.arange(n) / SR
    env = np.minimum(1, t / 0.03) * np.minimum(1, (d * 0.9 - t) / 0.05)
    h[a:a + n] += (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(4 * np.pi * f * t) + 0.2 * np.sin(6 * np.pi * f * t)) * env
save('hum.wav', h)
print('ok')
