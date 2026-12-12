#!/usr/bin/env python3
"""visemes.py work/words.json web/visemes.js [--fps 30]
Mouth SHAPES from the spoken words (lip sync that matches the sounds, not only the loudness):
  aa (open: आ अ ा, a), ee (wide: इ ई ए ऐ ि ी े ै, i e y), oh (round: ओ औ ो ौ, o), oo (small round: उ ऊ ु ू, u w),
  mm (closed: म ब प भ फ, m b p, and every pause), ff (lip on teeth: फ़ व f v), the rest of the consonants take the shape of the vowel after them.
Writes const VIS = "....." (one letter per frame: a e o u m f, space = no speech). scene.js talkVis() uses it when it exists,
and the loudness (ENV from envelope.py) still sets how wide the mouth opens."""
import json, sys, re

V = {"a": "aअआा", "e": "इईएऐिीेैॅy", "o": "ओऔोौ", "u": "उऊुूऋृ", "m": "मबपभ", "f": "फ़वf"}
LAT = {"a": "a", "e": "ie", "o": "o", "u": "uw", "m": "mbp", "f": "fv"}

def letters(word):
    out = []
    for ch in word.lower():
        k = None
        for key, s in V.items():
            if ch in s: k = key; break
        if k is None:
            for key, s in LAT.items():
                if ch in s: k = key; break
        if k is None and re.match(r"[क-ह]", ch): k = "c"  # a consonant: shape of the next vowel (inherent a)
        if k: out.append(k)
    # consonant -> next vowel's shape; a bare consonant (inherent vowel) -> a
    res = []
    for i, k in enumerate(out):
        if k == "c":
            nx = out[i + 1] if i + 1 < len(out) else "a"
            res.append(nx if nx in "aeou" else "a")
        else: res.append(k)
    return res or ["a"]

def main(src, dst, fps=30):
    words = json.load(open(src)); n = int(max(w["end"] for w in words) * fps) + 2; vis = [" "] * n
    for w in words:
        a, b = int(w["start"] * fps), max(int(w["start"] * fps) + 1, int(w["end"] * fps)); L = letters(w["word"])
        for f in range(a, b): vis[f] = L[min(len(L) - 1, int((f - a) / max(1, b - a) * len(L)))]
        if b < n and vis[b] == " ": vis[b] = "m"  # lips close at the end of a word
    open(dst, "w").write("const VIS = " + json.dumps("".join(vis)) + ";\n")
    print(f"visemes: {n} frames -> {dst}")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
