#!/usr/bin/env python3
"""motioncheck.py <video.mp4> — one-take QA: is the camera always moving, and are there hidden hard cuts?
Prints the median frame-to-frame change, near-static frames, the longest still run, and suspected hard cuts
(a single-frame jump with calm frames on both sides; a whip pan is a run of large changes, not one spike).
Targets: longest still run <= 12 frames (0.4 s), no hard cuts."""
import sys, subprocess
import numpy as np

v = sys.argv[1]
probe = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", v], capture_output=True, text=True, check=True).stdout.strip().split(",")
w, h = int(probe[0]), int(probe[1])
sw, sh = (90, 160) if h > w else (160, 90)
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", v, "-vf", f"scale={sw}:{sh},format=gray", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
a = np.frombuffer(raw, np.uint8).reshape(-1, sh, sw).astype(float)
d = np.abs(np.diff(a, axis=0)).mean((1, 2))
run = best = 0; best_end = 0
for i, x in enumerate(d):
    run = run + 1 if x < 0.6 else 0
    if run > best: best, best_end = run, i
cuts = [i + 1 for i in range(1, len(d) - 1) if d[i] > 25 and d[i - 1] < 8 and d[i + 1] < 8]
print(f"frames {len(a)}  median change {np.median(d):.2f}  near-static frames {(d < 0.4).sum()}")
print(f"longest still run {best} frames ({best / 30:.2f} s) ending at frame {best_end + 1}" + ("  OK" if best <= 12 else "  TOO STILL: add a creep/drift there"))
print("suspected hard cuts at frames:", cuts if cuts else "none")
