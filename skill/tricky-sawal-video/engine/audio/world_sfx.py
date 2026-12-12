#!/usr/bin/env python3
"""Turn the 3D worlds' sound cues (tools/render.mjs cues cues.json) into SFX lines for score.py.
usage: python3 world_sfx.py cues.json sfx_world.py [--shots shots.json]
Writes a python file with SFX_WORLD = [(t, name, gain, pan, dur), ...]. In the project's cues.py:
    from sfx_world import SFX_WORLD; SFX += SFX_WORLD
Rules: every sound starts on the frame the picture shows it; footsteps follow the real foot plants (bare feet soft, shoes on a
dirt road crunch); a ringing phone rings until it is picked up; knocks are as many as the knuckles hit; pours last as long as
the liquid flows; a fire crackles while it burns. Gains are relative (mix.py sets the 30 % SFX level)."""
import json, sys

def main(src, dst):
    cues = json.load(open(src)); out = []
    for c in cues:
        t = c["f"] / 30.0; n = c["name"]
        if n == "step":
            name = "step_bare" if c.get("soft") else ("step_dirt" if c.get("surface") in ("dirt", "road", "kachcha", "ground") else "step")
            out.append((t, name, 0.32, 0.0, None))
        elif n == "knock": out.append((t, "knock", 0.7, 0.0, c.get("n", 3)))
        elif n in ("phone_ring", "phone_buzz"): out.append((t, n, 0.55, 0.0, round(c.get("dur", 3.0), 2)))
        elif n == "pour_start": out.append((t, "pour", 0.6, 0.0, round(max(0.5, (c.get("until", c["f"] + 60) - c["f"]) / 30.0), 2)))
        elif n == "fire_start": out.append((t, "fire", 0.45, 0.0, round(max(1.0, (c.get("until", c["f"] + 120) - c["f"]) / 30.0), 2)))
        elif n.startswith("pickup_") or n.startswith("putdown_"): out.append((t, "tap" if "phone" in n or "bottle" in n else "cloth", 0.3, 0.0, None))
        elif n in ("chair", "cloth", "door_open", "glass", "match", "creak", "thump", "splash"): out.append((t, n, 0.45, 0.0, None))
        elif n in ("truck", "night", "room_tone", "fire", "pour", "rain", "crickets", "breeze", "birds"): out.append((t, n, {"truck": 0.8, "night": 0.35, "room_tone": 0.25}.get(n, 0.4), 0.0, c.get("dur", 3.0)))
    # the same sound twice within 0.2 s (an explicit cue + the one the event implies) is one sound
    out.sort(key=lambda x: x[0]); ded = []
    for x in out:
        if any(y[1] == x[1] and abs(y[0] - x[0]) < 0.2 and x[1] not in ("step", "step_bare", "step_dirt") for y in ded[-6:]): continue
        ded.append(x)
    out = ded
    with open(dst, "w") as f:
        f.write("# made by world_sfx.py from the world timeline: do not edit by hand, re-run it after changing scenes\n")
        f.write("SFX_WORLD = [\n" + "".join(f"    ({t:.3f}, {name!r}, {g}, {p}, {d!r}),\n" for t, name, g, p, d in out) + "]\n")
    print(f"{len(out)} world SFX -> {dst}")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
