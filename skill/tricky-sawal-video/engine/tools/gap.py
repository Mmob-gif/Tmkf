#!/usr/bin/env python3
"""gap.py voice work/words.json --after "last words before the pause" [--secs 10] -> voice_gap.wav + words.json shifted.
The ONLY change ever made to the voice: a silent thinking gap (default 10 s) after the question/rules, before the ending.
The spoken words are never cut, sped up or re-timed. Keeps a backup words_orig.json."""
import argparse, json, subprocess, shutil, re
ap = argparse.ArgumentParser(); ap.add_argument("voice"); ap.add_argument("words"); ap.add_argument("--after", required=True); ap.add_argument("--secs", type=float, default=10.0)
a = ap.parse_args()
W = json.load(open(a.words, encoding="utf-8"))
norm = lambda s: re.sub(r"[^\w]", "", s.lower())
tgt = [norm(x) for x in a.after.split() if norm(x)]
seq = [norm(w["word"]) for w in W]
idx = next((i + len(tgt) - 1 for i in range(len(seq) - len(tgt) + 1) if seq[i:i + len(tgt)] == tgt), None)
if idx is None: raise SystemExit("phrase not found in words.json: " + a.after)
nxt = W[idx + 1]["start"] if idx + 1 < len(W) else W[idx]["end"] + 0.3
cut = round(W[idx]["end"] + min(0.25, max(0.0, (nxt - W[idx]["end"]) / 2)), 3)  # inside the natural pause, never inside a word
shutil.copy(a.words, a.words.replace(".json", "_orig.json"))
for w in W[idx + 1:]: w["start"] = round(w["start"] + a.secs, 3); w["end"] = round(w["end"] + a.secs, 3)
json.dump(W, open(a.words, "w", encoding="utf-8"), ensure_ascii=False)
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", a.voice, "-filter_complex",
    f"[0:a]atrim=0:{cut},asetpts=N/SR/TB[a];[0:a]atrim=start={cut},asetpts=N/SR/TB[b];anullsrc=r=48000:cl=mono,atrim=0:{a.secs}[s];[a]aresample=48000,aformat=channel_layouts=mono[a2];[b]aresample=48000,aformat=channel_layouts=mono[b2];[a2][s][b2]concat=n=3:v=0:a=1[o]",
    "-map", "[o]", "voice_gap.wav"], check=True)
print(f"gap of {a.secs} s inserted at {cut:.2f} s (after word {idx}: {W[idx]['word']}); think timer starts at frame {round(cut * 30)}")
