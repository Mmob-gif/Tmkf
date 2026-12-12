#!/usr/bin/env python3
"""envelope.py voice.(mp3|wav) web/env.js -> ENV = {hz:100, v:[0..1]} for lip sync (TALK() in rig.js)."""
import sys, subprocess, json
import numpy as np
SR = 16000
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", sys.argv[1], "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
x = np.frombuffer(raw, np.float32)
n = SR // 100
fr = x[: len(x) // n * n].reshape(-1, n)
db = 20 * np.log10(np.sqrt((fr ** 2).mean(1)) + 1e-9)
lo, hi = np.percentile(db, 20), np.percentile(db, 97)
v = np.clip((db - lo - 6) / max(1e-6, hi - lo - 6), 0, 1)
v = np.convolve(v, np.ones(3) / 3, mode="same")
open(sys.argv[2], "w").write("const ENV = " + json.dumps({"hz": 100, "v": [round(float(a), 3) for a in v]}) + ";\n")
print(f"env: {len(v)/100:.1f} s")
