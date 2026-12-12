#!/usr/bin/env python3
"""Voice effects on time windows of the voice track (applied before mixing; the rest of the voice is untouched).
usage: python3 voicefx.py voice.wav out.wav [--phone t0 t1] ... [--echo t0 t1] ... [--whisper t0 t1] ... [--far t0 t1]
  --phone   the other side of a phone call: band-limited 300-3400 Hz, a little crunch, quieter room (real phone sound)
  --echo    a memory / flashback / divine voice: soft hall reverb + one echo 0.28 s later (narration of the past, a voice in the head)
  --whisper breathy, slightly closer (more high end, less low end)
  --far     a voice from outside the room / far away: duller and quieter, with room reflections
Each window fades in / out over 40 ms, so there are no clicks."""
import sys
import numpy as np
from dsp import SR, read_wav, write_wav, bp, lp, hp, make_ir, convolve_st, peq

def window(n, t0, t1, fade=0.04):
    w = np.zeros(n); a, b = int(t0 * SR), int(t1 * SR); f = int(fade * SR)
    a = max(0, a); b = min(n, b)
    if b <= a: return w
    w[a:b] = 1.0
    r = np.linspace(0, 1, f)
    w[a:a + f] = r[: max(0, min(f, b - a))]; w[max(a, b - f):b] = r[::-1][: b - max(a, b - f)]
    return w

def mono(x): return x if x.ndim == 1 else x.mean(axis=0)

def fx_phone(y): z = bp(y, 300, 3400, 4); z = np.tanh(z * 2.2) / 2.2; return z * 0.9
def fx_echo(y):
    ir = make_ir(1.6, 7); wet = convolve_st(y, ir); wet = mono(wet)[: len(y)]
    d = int(0.28 * SR); e = np.zeros_like(y); e[d:] = y[:-d] * 0.35
    return y * 0.75 + wet * 0.35 + e
def fx_whisper(y): return peq(hp(y, 180), 5000, 4.0, 0.7)
def fx_far(y):
    ir = make_ir(0.9, 3); wet = mono(convolve_st(lp(y, 2500), ir))[: len(y)]
    return lp(y, 2500) * 0.45 + wet * 0.3

FX = {"--phone": fx_phone, "--echo": fx_echo, "--whisper": fx_whisper, "--far": fx_far}

def main(argv):
    src, dst = argv[0], argv[1]; x, sr = read_wav(src); y = mono(np.asarray(x, dtype=np.float64)); out = y.copy()
    i = 2
    while i < len(argv):
        k = argv[i]; t0, t1 = float(argv[i + 1]), float(argv[i + 2]); i += 3
        w = window(len(y), t0 - 0.05, t1 + 0.05); z = FX[k](y)[: len(y)]
        out = out * (1 - w) + z * w
    write_wav(dst, out.astype(np.float32))
    print("voice fx ->", dst)

if __name__ == "__main__":
    main(sys.argv[1:])
