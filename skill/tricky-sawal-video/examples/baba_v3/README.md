# Baba v3: the worked example for engine v3

The story module is `engine/web3/stories/baba_v3.js`. It runs 1471 frames (49 s at 30 fps), in 3 worlds with 5 people and
21 shots. QA: 0 errors.

| # | world | what happens | shots |
|---|---|---|---|
| 1 | **clinic** by the highway, 3 AM (night terrain, highway, streetlight, milestone, a truck passing) | Baba walks up the shoulder, knocks, pushes the door, walks in and sits. Nisha looks up, they talk, the phone rings, she picks it up and listens; the call ends; Baba unties his bandage; Nisha is shocked | 01-15 |
| 2 | **godown**, the same night (shutter, door, sacks, bulb, lantern, drain, drum, crate) | Kabir walks in, picks up the bottle and pours it into the drain (stream, splash, puddle). Inside, the chowkidar sleeps on his back on one cot and the girl on her side on another | 16-19 |
| 3 | **dawn trail** to the hill fort (hill with plateau, battered fort with gate and bastions, scattered trees, bushes, rocks, grass) | Baba walks barefoot up the trail. His footprints appear as each foot lifts; the camera tilts up from them to the fort | 20-21 |

How to run it (from `engine/tools`):
```
node render3.mjs page ../web3 "index.html?story=stories/baba_v3.js&sheet=60,330,520,700,960,1200,1250,1440&tw=480&cols=4" sb.png
PAGE="index.html?story=stories/baba_v3.js" node render3.mjs qa ../web3 qa.json "$(seq -s, 0 6 1470)"
PAGE="index.html?story=stories/baba_v3.js" node render3.mjs frames ../web3 frames "0-1470"
PAGE="index.html?story=stories/baba_v3.js" node render3.mjs cues ../web3 cues.json
python3 ../audio/world_sfx.py cues.json sfx_world.py   # then score.py with a cues.py (MUSIC moods + SFX_WORLD)
```

Files here:
- `storyboard.jpg`: the middle frame of every shot.
- `qa.json`: the QA report.
- `cues.json` and `cues.py`: the sound cue list and the score file.

What the example teaches:
- **Continuity.** The door opened in shot 05 stays open; the phone picked up in 10 is at the ear in 11; the bandage untied
  in 14 stays off on the trail.
- **One side of the line.** All dialogue cameras stay on one side. Angles are measured from each person's own front, so
  Baba's singles use + angles and Nisha's use − angles. The establishing shot 05 from behind Nisha carries no `line`.
- **Timing.** An elder's `goSit` gets a short `via` path and a `speed`, so he is seated before his first line.
- **Sleepers each get their own cot**, placed with `on: ["godown", "sleep", [±56, 0]]`.
- **Clear landmarks.** Trees are kept off the trail (`scatter` `where`), so the fort and the walker stay clear in shot 20.
