#!/usr/bin/env python3
"""captions.py - karaoke captions (.ass), in the SAME language as the voiceover (taken from the script text).
9:16 Shorts: big centred words, each turns white -> yellow exactly while spoken.
16:9 long:   small subtitle line near the bottom (like documentary channels): words already spoken are bright white,
             words still to come are soft grey, one line of up to ~7 words.
usage: python3 captions.py work/words.json out/caps.ass [--ar 9x16|16x9] [--y Y] [--size PX] [--move "t0-t1:y,..."] [--font "Baloo 2"]"""
import argparse, json, math, re, subprocess
ap = argparse.ArgumentParser()
ap.add_argument("src"); ap.add_argument("out")
ap.add_argument("--ar", default="9x16"); ap.add_argument("--y", type=int, default=0); ap.add_argument("--size", type=int, default=0)
ap.add_argument("--move", default=""); ap.add_argument("--font", default="")
a = ap.parse_args()
LONG = a.ar == "16x9"
PX, PY = (1920, 1080) if LONG else (1080, 1920)
if not a.y: a.y = 1000 if LONG else 1480
if not a.size: a.size = 40 if LONG else 84
MAXW, MAXC = (7, 46) if LONG else (4, 20)
words = [[w["word"], w["start"], w["end"]] for w in json.load(open(a.src, encoding="utf-8"))]
END = re.compile(r"[.,?!;:।॥…]$")
# chunks of 2-4 words (max ~20 chars), never across a sentence end
groups, cur = [], []
for w in words:
    cur.append(w)
    n = len(" ".join(x[0] for x in cur))
    if END.search(w[0]) or len(cur) >= MAXW or n >= MAXC: groups.append(cur); cur = []
if cur: groups.append(cur)
moves = []
for m in filter(None, a.move.split(",")):
    r, yy = m.split(":"); t0, t1 = r.split("-"); moves.append((float(t0), float(t1), int(yy)))
fams = subprocess.run(["fc-list", ":", "family"], capture_output=True, text=True).stdout.lower()
txt = " ".join(w[0] for w in words)
font = a.font
if not font:
    latin_or_deva = all(ord(c) < 0x250 or 0x900 <= ord(c) <= 0x97F or c in "।॥…‘’“”–—" for c in txt)
    font = "Baloo 2" if latin_or_deva and "baloo 2" in fams else "Noto Sans"
STYLE = (f"Style: Cap,{font},{a.size},&H00FFFFFF,&H00B4B4B4,&H00201A1A,&H90000000,-1,0,0,0,100,100,0,0,1,2,2,5,120,120,0,1" if LONG
         else f"Style: Cap,{font},{a.size},&H0033D6FF,&H00FFFFFF,&H003A2B2B,&H803A2B2B,-1,0,0,0,100,100,0,0,1,7,4,5,80,80,0,1")
def at(t): return f"{int(t // 3600)}:{int(t % 3600 // 60):02d}:{t % 60:05.2f}"
# colours are &HAABBGGRR: spoken = yellow, not yet spoken = white, outline = deep ink
hdr = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {PX}
PlayResY: {PY}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
{STYLE}

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
ev = []
for i, gr in enumerate(groups):
    s = gr[0][1]; e = gr[-1][2]
    nxt = groups[i + 1][0][1] if i + 1 < len(groups) else e + 0.6
    e2 = min(max(e + 0.25, s + 0.5), nxt)
    y = next((yy for t0, t1, yy in moves if t0 <= s < t1), a.y)
    parts, t = [], s
    for w, ws, we in gr:
        lead = max(0, round((ws - t) * 100)); dur = max(1, round((we - ws) * 100))
        parts.append((f"{{\\k{lead}}}" if lead else "") + f"{{\\k{dur}}}{w}"); t = ws + dur / 100
    anim = "\\fad(80,80)" if LONG else "\\fscx90\\fscy90\\t(0,90,\\fscx103\\fscy103)\\t(90,160,\\fscx100\\fscy100)"
    ev.append(f"Dialogue: 0,{at(s)},{at(e2)},Cap,,0,0,0,,{{\\pos({PX // 2},{y}){anim}}}" + " ".join(parts))
open(a.out, "w", encoding="utf-8").write(hdr + "\n".join(ev) + "\n")
print(f"{len(ev)} captions, font {font}")
