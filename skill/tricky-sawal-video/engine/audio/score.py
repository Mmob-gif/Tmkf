#!/usr/bin/env python3
"""Long-form score + SFX from a cue sheet.   usage: python3 score.py <voice> <outdir> <cues.py>
cues.py (plain Python, times in SECONDS = frame / 30) defines:
  MUSIC  = [(t0, t1, mood, key_midi, opts)]   mood: march | playful | mystery | calm | tense | sad | epic | folk | silence
           key_midi = tonic, e.g. 55 (G); opts dict: {"bpm": 104, "seed": 3, "button": True}
           Segments fade in 0.4 s and out 0.8 s, so let a new segment start ~0.5 s before the old one ends (crossfade).
  STINGS = [t]                                 timpani hit + cymbal on twist lines (put a MUSIC gap/"silence" right after)
  SFX    = [(t, name, gain, pan[, dur])]       names: see REG below; beds (birds, crowd, crickets, breeze, rain, bubbles, applause) take dur
Writes music.wav and sfx.wav (stems, peak 0.5). Then: python3 mix.py <voice> music.wav sfx.wav mix.wav (20 % / 30 % lock)."""
import sys, importlib.util, subprocess
import numpy as np
from dsp import SR, ns, tt, rng, lp, bp, fades, phase, modal, pan, place, write_wav
from instruments import m2f, pluck, pad, brass, glock, timpani, snare, triangle, fife, musicbox, vibes, cymbal, brush
from sfx_gen import clink, whoosh, bubbles, bird_chirps, babble, applause, crickets, breeze, push_thump, hammer_hit, creak, stroll_step, splash_big, wood_crack, swing_squeak

MAJ, MIN = [0, 2, 4, 5, 7, 9, 11], [0, 2, 3, 5, 7, 8, 10]
PROG = {  # scale-degree chord roots (0-based) per mood
    "march": [0, 3, 4, 0, 0, 3, 4, 0], "playful": [0, 5, 3, 4], "mystery": [0, 0, 5, 4], "calm": [0, 5, 3, 4],
    "tense": [0, 0, 1, 0], "sad": [0, 5, 2, 4], "epic": [0, 5, 3, 4], "folk": [0, 3, 0, 4]}
BPM = {"march": 112, "playful": 120, "mystery": 84, "calm": 76, "tense": 96, "sad": 66, "epic": 92, "folk": 104}


def voice_len(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return len(raw) // 4


def chord(key, scale, deg):
    return [key + scale[(deg + k) % 7] + 12 * ((deg + k) // 7) for k in (0, 2, 4)]


def segment(mood, dur, key, opts):
    r = rng(opts.get("seed", 7))
    out = np.zeros((2, ns(dur) + ns(3)))
    if mood == "silence":
        return out
    scale = MIN if mood in ("mystery", "tense", "sad") else MAJ
    bpm = opts.get("bpm", BPM[mood]); beat = 60 / bpm; bar = 4 * beat
    prog = PROG[mood]
    nb = int(dur / bar) + 1
    mel_prev = key + 12
    for b in range(nb):
        t0 = b * bar
        if t0 > dur:
            break
        ch = chord(key, scale, prog[b % len(prog)])
        root = ch[0] - 24
        if mood == "march":
            for i in range(4):
                if i % 2 == 0:
                    place(out, pan(brass(m2f(root + (7 if i == 2 else 0)), beat * 0.8, 0.6, r, kind="tuba"), -0.1), t0 + i * beat, 0.7)
                else:
                    place(out, pan(snare(0.4, r, tune=1.1), 0.2), t0 + i * beat, 0.4)
                    place(out, pan(brass(m2f(ch[1]), beat * 0.4, 0.3, r, kind="stab"), 0.3), t0 + i * beat, 0.3)
        elif mood in ("playful", "folk"):
            for i in range(4):
                place(out, pan(pluck(m2f(root + (0 if i % 2 == 0 else 7)), 0.7, r, dur=0.5, bright=0.6), -0.2), t0 + i * beat, 0.8)
                if mood == "folk":  # madal-like hand drum: low on 1 & 3, slap on the offbeats
                    place(out, pan(timpani(m2f(root + 12), 0.35, r, dur=0.35), 0.1), t0 + i * beat, 0.35 if i % 2 == 0 else 0.0)
                    place(out, pan(brush(0.35, r), 0.25), t0 + (i + 0.5) * beat, 0.5)
                else:
                    place(out, pan(brush(0.3, r), 0.3), t0 + (i + 0.5) * beat, 0.4)
        elif mood == "mystery":
            for i in range(8):
                place(out, pan(pluck(m2f(root + [0, 7, 12, 7][i % 4]), 0.55, r, dur=0.7, bright=0.3), -0.25), t0 + i * beat / 2, 0.6)
            place(out, pad([m2f(n - 12) for n in ch], bar, 0.35, r, att=0.8, rel=1.0), t0, 0.5)
        elif mood == "calm":
            for i in range(8):
                place(out, pan(musicbox(m2f(ch[i % 3] + 12), 0.45, r, dur=1.2), 0.2), t0 + i * beat / 2, 0.45)
            place(out, pad([m2f(n - 12) for n in ch], bar, 0.3, r, att=0.8, rel=1.0), t0, 0.45)
        elif mood == "tense":
            for i in range(4):
                place(out, timpani(m2f(root + 12), 0.5, r, dur=0.8), t0 + i * beat, 0.45)
            place(out, pad([m2f(n - 12) for n in ch], bar, 0.4, r, att=1.0, rel=1.0), t0, 0.5)
            if b % 2 == 1:
                for k in range(12):
                    place(out, pan(snare(0.1 + 0.03 * k, r, tune=1.2), 0.2), t0 + 2 * beat + k * beat / 6, 0.3)
        elif mood == "sad":
            place(out, pad([m2f(n - 12) for n in ch], bar, 0.45, r, att=1.2, rel=1.4), t0, 0.6)
            for i in (0, 2):
                place(out, pan(vibes(m2f(ch[(b + i) % 3] + 12), 0.4, r, dur=2.4), 0.2), t0 + i * beat, 0.4)
        elif mood == "epic":
            place(out, timpani(m2f(root + 12), 0.8, r, dur=1.6), t0, 0.7)
            place(out, timpani(m2f(root + 19), 0.6, r, dur=1.0), t0 + 2.5 * beat, 0.5)
            for n in ch:
                place(out, pan(brass(m2f(n), bar * 0.9, 0.35, r, kind="horn"), 0.1), t0, 0.3)
            if b % 4 == 0:
                place(out, pan(cymbal(0.4, r, dur=2.0), 0.3), t0, 0.35)
        # melody: one note per beat (half-beats for playful/folk/march), chord tones on strong beats, stepwise otherwise
        if mood in ("march", "playful", "folk", "calm", "epic"):
            steps = 8 if mood in ("playful", "folk", "march") else 4
            for i in range(steps):
                if r.random() < (0.25 if mood == "calm" else 0.15):
                    continue
                if i % (steps // 4 if steps >= 4 else 1) == 0:
                    tgt = min(ch, key=lambda n: abs(n + 12 - mel_prev)) + 12
                else:
                    sc = [key + 12 + s + 12 * o for o in (0, 1) for s in scale]
                    idx = min(range(len(sc)), key=lambda j: abs(sc[j] - mel_prev))
                    tgt = sc[max(0, min(len(sc) - 1, idx + r.choice([-1, 1])))]
                mel_prev = tgt
                ts = t0 + i * bar / steps
                d = bar / steps * 0.9
                if mood == "march":
                    place(out, pan(brass(m2f(tgt), d, 0.45, r, kind="horn"), 0.15), ts, 0.5)
                elif mood == "epic":
                    place(out, pan(brass(m2f(tgt), d, 0.5, r, kind="horn"), 0.15), ts, 0.55)
                elif mood == "calm":
                    pass  # music box already carries it
                else:
                    place(out, pan(fife(m2f(tgt), d, 0.4, r), 0.3), ts, 0.5)
    if opts.get("button", True) and mood not in ("tense", "silence"):
        ch = chord(key, scale, 0)
        place(out, pan(pluck(m2f(ch[0]), 0.8, r, dur=1.0), 0.0), dur - 0.15, 0.7)
        place(out, pan(pluck(m2f(ch[0] - 12), 0.8, r, dur=1.2), 0.0), dur - 0.15, 0.7)
    n = ns(dur + 0.6)
    out = out[:, :n]
    env = np.ones(n); fi, fo = ns(0.4), ns(0.8)
    env[:fi] = np.linspace(0, 1, fi); env[-fo:] = np.linspace(1, 0, fo)
    return out * env


def pn(x, p):
    x = np.asarray(x)
    return x if x.ndim == 2 else pan(x, p)


def tap(r, f0=2400.0):
    t = tt(0.25)
    return modal(0.25, [(f0, 0.6, 0.03), (f0 * 1.62, 0.3, 0.018)], r) + bp(r.standard_normal(len(t)), 900, 5000, 1) * np.exp(-t / 0.008) * 0.6


def pop(r):
    t = tt(0.15)
    return np.sin(phase(600 * (1 + 2 * np.exp(-t / 0.01)))) * np.exp(-t / 0.03)


def paper(r, dur=0.35):  # paper flip / rustle
    t = tt(dur); nz = r.standard_normal(len(t))
    return bp(nz, 1500, 7000, 2) * (np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2) * (0.6 + 0.4 * np.sin(t * 90)) * 0.8


def rain(dur, r):
    n = ns(dur); y = bp(r.standard_normal(n), 800, 9000, 1) * 0.25
    return fades(y, 0.5, 0.8)


REG = {
    "whoosh": lambda r, d: whoosh(0.5, r, peak=0.3), "ting": lambda r, d: glock(m2f(96), 0.6, r), "triangle": lambda r, d: triangle(0.6, r),
    "clink": lambda r, d: clink(r, f0=3200, dur=0.3, bright=1.0), "tap": lambda r, d: tap(r), "thump": lambda r, d: push_thump(r),
    "hammer": lambda r, d: hammer_hit(r), "step": lambda r, d: stroll_step(r), "splash": lambda r, d: splash_big(r), "crack": lambda r, d: wood_crack(r),
    "creak": lambda r, d: creak(d or 0.8, r), "squeak": lambda r, d: swing_squeak(r), "pop": lambda r, d: pop(r), "paper": lambda r, d: paper(r),
    "timpani": lambda r, d: timpani(m2f(31), 0.9, r, dur=2.6), "cymbal": lambda r, d: cymbal(0.6, r),
    "birds": lambda r, d: bird_chirps(d, r, 0.3), "crowd": lambda r, d: babble(d, r, 140, 1.0), "applause": lambda r, d: applause(d, r),
    "crickets": lambda r, d: crickets(d, r), "breeze": lambda r, d: breeze(d, r), "bubbles": lambda r, d: bubbles(d, r, 30, 200, 1200, (0.01, 0.04)),
    "rain": lambda r, d: rain(d, r),
}


if __name__ == "__main__":
    voice, outdir, cuefile = sys.argv[1], sys.argv[2], sys.argv[3]
    spec = importlib.util.spec_from_file_location("cues", cuefile); C = importlib.util.module_from_spec(spec); spec.loader.exec_module(C)
    N = voice_len(voice)
    m = np.zeros((2, N), np.float32); s = np.zeros((2, N), np.float32)
    for k, cue in enumerate(C.MUSIC):
        t0, t1, mood, key = cue[:4]; opts = dict(cue[4]) if len(cue) > 4 else {}
        opts.setdefault("seed", 11 + k)
        place(m, segment(mood, t1 - t0, key, opts), t0, 1.0)
    r = rng(5)
    for t in getattr(C, "STINGS", []):
        place(m, timpani(m2f(31), 0.9, r, dur=2.6), t, 1.2); place(m, pan(cymbal(0.5, r, dur=2.2), 0.2), t, 0.5)
    for cue in C.SFX:
        t, name, gain, p = cue[:4]; d = cue[4] if len(cue) > 4 else None
        place(s, pn(REG[name](r, d), p), t, gain)
    write_wav(f"{outdir}/music.wav", m / max(1e-9, np.abs(m).max()) * 0.5)
    write_wav(f"{outdir}/sfx.wav", s / max(1e-9, np.abs(s).max()) * 0.5)
    print(f"stems written {N / SR:.1f} s, {len(C.MUSIC)} music cues, {len(C.SFX)} sfx")
