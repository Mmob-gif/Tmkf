---
name: tricky-sawal-video
description: Make Ranjit's flat 2D-look videos with a real 3D world engine: tricky-question videos (quiz mode) or any story (story mode). 9:16 or 16:9, places built from the script's words, real cameras (OTS, singles, inserts), continuity, physics-true props, cloth and hands, QA, karaoke captions.
---

# Flat-look story video on a REAL 3D WORLD: voiceover + script → film-style video

Chat with Ranjit in Nepali (Devanagari). The video follows the voiceover's language (Hindi with English words mixed, Nepali,
English: exactly as spoken). The script and the AI Studio voiceover come from `tricky-katha-script` / `pauranik-modern-katha` /
other script skills. This skill turns the recorded voiceover into the finished MP4.

**Read `docs/RULES.md` before every video.** It is the real-world rulebook (places from words, solid objects, joined bodies,
gravity cloth, real hand actions, real cameras, light, continuity, sound) with the mistakes it prevents. `docs/API3D.md` is the
legacy v2 API. `docs/API_V3.md` is the v3 API and `docs/KITS_V3.md` lists every object. `engine/web3/stories/baba_v3.js` is a complete
worked example (3 places, 5 people, 21 shots, QA 0 errors).

## Two engines: v3 (default) and v2 (legacy)
- **v3, `engine/web3/`: the default for every new video.** A real WebGL 3D renderer (three.js) with toon two-tone shading,
  a thin ink outline, depth of field, colour grade and grain. Its parts:
  - People built body first, then clothes cut from the body, then hair and face.
  - Real gait with planted feet; real hand grips; sitting and lying poses.
  - Kits modelled from real references: vehicles with glass, interiors, seats, opening doors, number plates and lamps; equipment
    with insides; buildings with interiors; a hill fort.
  - Terrain with hills, roads and trails; scattered trees, bushes, rocks and grass.
  - Per-frame QA.
  - API: `docs/API_V3.md`. Every object: `docs/KITS_V3.md`. Worked example: `engine/web3/stories/baba_v3.js` (3 worlds,
    5 people, 21 shots, QA 0 errors).
- **v2, `engine/web/`: legacy.** Canvas "3D-lite" plus the 2D rig kit, kept for flat 2D inserts, creatures and old projects
  (`docs/API3D.md`, `examples/baba_clinic/`).

## How the engine thinks (the one idea behind everything)
**A story is one persistent 3D world per place, filmed by real cameras.** Places, objects and people are built once in
centimetres, from the script's words. People move through that world on a timeline: walking, sitting, picking up, pouring,
lying, talking. Every shot is a camera standing somewhere in that world. So:
- a reverse angle really shows the other side (Nisha's front and the desk's front from behind Baba; Baba and the open door from
  behind Nisha);
- a chair that is sat on was always there, and a phone that rings lies on the desk;
- a prop goes where a hand puts it and stays there;
- a window you can see through shows what is really behind it;
- objects and people look different from every side, at their real size;
- the same frame can be filmed from any angle, so cutting is free.

The look is the channel's flat toon style:
- two-tone shading from one key light and a thin ink outline;
- dot eyes with a highlight, rosy cheeks;
- soft shadows;
- Baloo 2 text;
- soft gradient skies (day, dawn, dusk, night) with distant hills.

## Two modes, decided by the script
- **Quiz mode:** a tricky-question video with the 10-second timer lines and one of the five fixed endings (see "Quiz-mode rules").
- **Story mode:** every other story (folk tale, real incident, mythology linked to modern life, fact story...). No quiz parts.
  The voice stays exactly as recorded. Follow "Story mode rules".
- If unclear, it is story mode unless it asks the viewer a question and has the timer lines.

## Formats, captions, audio levels (both modes)
- **9:16 Short** (1080x1920) or **16:9 long** (1920x1080): `setup.sh <dir> 9x16|16x9`. If Ranjit did not say, make 9:16 and
  offer 16:9 in one line at delivery. 30 fps. Length = the voiceover (plus the 10 s gap in quiz mode).
- **Captions** always burned in, in the voiceover's language, from the script text. 9:16: big centred karaoke words (2-4 at a
  time; each turns white → yellow while spoken). 16:9: one small subtitle line near the bottom (about 40 px, up to 7 words, y ≈
  1000; spoken words white, words to come grey; thin outline, no box). Keep faces and key props out of the caption band
  (QA S6 warns when a subject's face sits there).
- Audio: music at **20 %** and SFX at **30 %** of the voice level (`mix.py`).

## The workflow (one request, start to finish)
Once the voiceover arrives, do the whole job in one go. Send the sheets and the storyboard as progress and carry on without
waiting. Stop only when something truly blocks the work.

### 1. Intake
Ranjit sends the voiceover and the script. If the **exact spoken text** is missing, ask for it (the assistant cannot hear audio).
Note the ending number in quiz mode.

### 2. Project
```
bash <skill>/engine/tools/setup.sh ~/tricky/<slug> 9x16      # or 16x9
cd ~/tricky/<slug> && cp <voiceover> voice.mp3
```
Requirements: Node 18+ with Playwright + Chromium, ffmpeg with libass, and Python 3 with numpy, scipy and Pillow. Other scripts
(Bengali, Tamil...): `extra_font.sh`.

### 3. Timing
1. `work/script.txt`: only the spoken words in order (no `[...]` cues, no AI Studio `<tags>`, no quotation marks).
2. `python3 timing.py voice.mp3 work/script.txt --out work` → `work/words.json` (+ phrases).
3. Quiz mode only: `python3 gap.py voice.mp3 work/words.json --after "शुरू होता है... अब!"` → `voice_gap.wav` (10 s gap). From
   then on it is THE voice.
4. Lip sync: `python3 envelope.py <voice> work/env.js` (how open) + `python3 visemes.py work/words.json work/visemes.js` (which
   shape). In v3, import them in the story module and set `W.visemes = { <actorId>: (f) => open 0..1 }` for each world.
   The mouth then follows the voice inside each `say(f0, f1)` window (without it, a natural talking rhythm is used).
   `TOTAL = round(duration × 30)`.
5. `work/LINES.md`: every sentence and quoted line with its start and end frames. Who speaks it and what it shows.

### 4. BREAKDOWN.md (the story's words → the world)
For every place: each phrase that says where something is, and the position you choose (cm). Then every object the story names,
where it is and what state it is in. Every person: look, clothes, what they carry, and wear states (bandage, wound, wet clothes...).
Every action: who does what to what, on which line. Example: "highway clinic" → clinic room x -250..250, y -200..200, door in the
south wall facing the highway at y = -800, shoulder between them.

### 5. Cast, objects, places: build and CHECK (v3)
Write one story module, `engine/web3/stories/<slug>.js`, using `stories/baba_v3.js` as the template. It holds the CAST, the
worlds, the timeline and the shots (`docs/API_V3.md`).

**CAST.** `PERSON({...})` with sex, age, height, build, skin, hair, beard, face marks, outfit layers (inner to outer), footwear
or bare feet, and accessories. Gender, age and build must read from every side. Use a clothes-kit preset when one fits
(doctor_coat, nurse, patient, ppe, daura_suruwal, saree_set, school_girl, police, sadhu ... `docs/API_V3.md` §2) and a print
for patterned cloth. A mala is a real strung mala (`acc: { kind: "mala", type }`, 30 types), worn or in the hand for japa; a
stethoscope is a real hanging tube. Inner clothes never show through outer ones: if a render shows it, that is a bug to fix.
Check: `node render3.mjs page ../web3 "test/char.html?who=<id>&views=0,45,90,135,180,225,270,315" stills/cast_<id>.png`.

**Objects.** Every object is a kit. Look in `docs/KITS_V3.md` first: besides streets, vehicles and buildings there are whole
kits for a clinic / hospital (`medical.js`, 47), beds of every size (`beds.js`: bed kid..king, crib, bunk, folding nivar bed,
gadda, palna, diwan, mosquito net), a kitchen (`kitchen.js`, 33: gas stove and chulha with fire, counter and sink, fridge,
cooker that whistles, kadhai, tawa with roti, thali, masala dabba, chakla-belan, sil-batta ...) and malas lying, coiled, in a
bowl, hung or on a photo frame (`malas.js`). A missing object is written with `KIT.def` in
`kits/*.js`, in real cm, **after looking at a real reference on the internet** (search: "<object> real photo side view",
"<object> dimensions"). Each kit needs:
- parts, pivots (doors, lids, wheels), anchors, seats, grips, colliders and states;
- solid where the real thing is solid, a modelled inside where it is open;
- glass you can see through both ways;
- for road vehicles: plates and lamps on the body skin.

Check the new or changed kits: `test/kits.html?kinds=a,b&views=0,90,180,270&el=12&zoom=1.4` (plus `&st={...}` for open,
lit or ringing states, and `&tgt=x,y,z&zoom=3` for close-ups). Then run `node kitdoc.mjs ../web3 ../../docs/KITS_V3.md`.

**Places.** One `WORLD` per place, laid out by BREAKDOWN.md:
- env (day, dawn, dusk, night);
- terrain with hills, plateau, roads and trails;
- buildings (room, clinic, godown, hut, house, fort) placed on the ground;
- props on anchors (`on: [kit, anchor, [right, fwd]]`);
- nature from `scatter` with `maxSlope` and `where`, kept clear of paths and cameras, plus `grassField`.

Check each place: `index.html?story=stories/<slug>.js&sheet=<a few frames>` and `test/land.html`-style far views. Nothing
floats, nothing is buried, a building's plinth reaches the ground.

**Sleeping, speaking, pockets.** People sleep naturally (`lie` with `pose`, `knee`, `headOn` for a child sleeping on a
parent's arm) under a razai dropped by cloth physics (`W.blanket`); a sleeper is never laid out stiff like a body unless the
story says so. Every spoken line gets `say(f0, f1, { text })` so the lips follow the words. Hands go into pockets with
`pocket(f0, f1, hand)`.

Send the cast and object sheets to Ranjit as progress (one Nepali line) and continue.

### 6. The timeline: acting and continuity
Write the story as events on global frames, timed to LINES.md (`docs/API_V3.md` §5):
- walks: `walk`, `run`, `goSit` with `via` and `speed` (keep an elder's entrance short so they sit before speaking), `goTo`,
  `turnTo`;
- postures: `sit`, `stand`, `lie`, `getUp`, `squat`, `kneel`, `jump`;
- hands: `pickup`, `putdown`, `give`, and `do(...)` with knock, push, pour, pump, untie, phoneEar, throw, pull...;
- looks (`look`), faces (`face`) and speech windows (`say`);
- state changes with a cause (`set` / `tween` with `why`), wear changes (`wears`);
- FX (`fx("stream")`, footprints from the gait's `prints`) and sound cues the world cannot infer (`cue`).

Then write `work/CONTINUITY.md` (RULES §9).
- Start each action on the frame the voice describes it (the knock lands on "दस्तक").
- A person who listens is alive: looks at the speaker, blinks, sometimes nods. Breathing is automatic.
- Sleepers each get their own bed. Two people never share one bed unless the story says so.

### 7. Camera plan → SHOTs
`work/SHOTS.md`: one row per shot with frames, the line spoken, size + angle, subject, line of action, DOF, and why this angle.
Then the `SHOT({...})` list at the end of the story module, with `CAM.*` helpers (`docs/API_V3.md` §6), and `FILM({ total })`.
Film rules:
- **Every narration sentence gets a new angle** (establishing, wide, MS, insert of the prop or hand, high or low, POV, tracking,
  ground-level tilt-up). A sentence longer than about 4 s gets a second cut or a move. Shots last 1.5-4 s on Shorts and 2-5 s on 16:9.
- **Never a jump cut** (same size and angle twice). **Close-ups only for speakers** and for the one detail that matters.
- **Dialogue:**
  - OTS both ways (`CAM.ots`), plus singles (`CAM.single` with a size and an angle) and reactions.
  - Keep every dialogue camera on ONE side of the line (`line: [a, b]`; angles are measured from each person's own front, so
    the two people take opposite signs).
  - Leave `line` off an establishing shot filmed from behind one of them.
  - If a shoulder fills half the frame, use a clean single instead.
- **Inserts** for hands and props (`CAM.insert`): the ringing phone on the desk, the bottle in the fist, the bandage.
- **No camera inside a wall, a door or a head**, and no foreground tree across the subject or the landmark:
  - clear the area (`scatter` `where`) or move the camera;
  - check with the storyboard.
- **Always some motion:** walking, actions, slow moves (`CAM.move`), handheld breath (`CAM.hand`), FX. No locked still frame
  on nothing over 8 s.
- Cuts are hard. Use `fade: { in, out }` for a time or place jump.

### 8. QA + storyboard (never skipped)
1. `PAGE="index.html?story=stories/<slug>.js" node render3.mjs qa ../web3 work/qa.json "$(seq -s, 0 3 <TOTAL-1>)"` → **0
   errors**. Fix every warning, or write in CONTINUITY.md why it is right. QA checks:
   - feet sunk and kits floating or buried;
   - hands, feet or pelvis inside any kit;
   - subjects out of frame;
   - the 180° line;
   - story notes.
2. Storyboard: `index.html?story=...&sheet=<middle frame of every shot>&tw=480&cols=4` → `stills/sb.png`. LOOK at it against
   RULES:
   - heads cut;
   - a camera blocked by a door or a shoulder;
   - people standing when they should sit;
   - hands not visible in a hand shot.

   Look closer at anything odd with extra frames, and fix the world, the action or the camera, never paint over it.
3. Send the storyboard as progress and continue.

### 9. Render
`PAGE="index.html?story=stories/<slug>.js" node render3.mjs frames ../web3 frames "a-b"`:
- one worker per core on separate ranges, `RESUME=1` to continue;
- about 1-1.5 s per 1080p frame per worker on CPU.

Then `ffmpeg -framerate 30 -i frames/f%04d.jpg -c:v libx264 -crf 20 -pix_fmt yuv420p out/check.mp4` and `python3 motioncheck.py
out/check.mp4`. The cuts must match the plan. Look at the frame before every cut.
Cue sheet for the sound: `PAGE=... node render3.mjs cues ../web3 work/cues.json`.

### 10. Sound
1. `node render.mjs cues work/cues.json` → every sound the world implies (foot plants, knocks, rings, pours, chairs, doors, trucks).
2. `python3 audio/world_sfx.py work/cues.json audio/sfx_world.py`.
3. `audio/cues.py`: `from sfx_world import SFX_WORLD`, `SFX = SFX_WORLD + [...]` (ambience beds: night, room_tone, birds,
   crickets...; quiz pops and the countdown tap), and `MUSIC` moods per scene (`mystery`, `tense`, `calm`, `folk`, `playful`, `sad`,
   `epic`, `march`).
4. Voice effects where the story needs them: `python3 audio/voicefx.py voice.wav voice_fx.wav --phone t0 t1 --echo t0 t1` (phone
   caller, memory or divine voice, a voice from outside). The words are never changed.
5. `cd audio && python3 score.py ../<voice> . cues.py && python3 mix.py ../<voice> music.wav sfx.wav mix.wav` (music −14 dB,
   SFX −10.5 dB under the voice).

### 11. Finish and deliver
`bash finish.sh "<Title>"` (−14 LUFS, H.264 + AAC, QA sheet). Captions: `python3 captions.py work/words.json out/caps.ass [--ar
16x9]`, check 6-8 captioned frames (no face or key prop covered: `--move "t0-t1:y"`), and burn them with ffmpeg ass. Deliver
`out/<Title> - captions.mp4` with one Nepali line (opening · palette · camera; plus the ending number in quiz mode).

### 12. Save to the library
New kits go into `engine/web3/kits/*.js` (and `docs/KITS_V3.md` via `kitdoc.mjs`). New actions go into `world/world.js` (ACT),
new garments into `char/wardrobe.js`, and the story module stays in `engine/web3/stories/` as an example.
Give Ranjit the updated skill zip with a one-line Nepali note.

## Quiz-mode rules (all agreed with Ranjit; no exceptions)
1. **Never reveal the answer visually or by sound.** No option is highlighted, enlarged, recoloured, held longer, zoomed onto,
   pointed at or given its own sound. A-D cards are identical and appear the same way. There are no hints in the set (no price tags,
   no medals, no treasure behind a door), and nothing points anywhere during the thinking time.
2. **Answers never appear in the video.** Hindi (YouTube): the answer goes in the pinned comment. Nepali (Tricky Sathi Facebook):
   the answer comes in the next video. A Nepali script may end with the previous answer (`QCARD(answer, f, f0, { label: "अघिल्लो
   उत्तर" })`).
3. **Thinking gap (10 s)** after "अब!" with `gap.py`; `COUNTDOWN` 10 → 1 with a soft tick. This silence is the only change ever
   made to the voice.
4. **The ending is fixed by design**: `ENDCARD(n, …)` with the same ending number as the script (Nepali: `{ next: true }`).
5. **Question beats:** `QCARD` on the question, each option card on its own line, `RULES` (red) as spoken, `COUNTDOWN` from the frame
   after "अब!". During the question and the countdown the world keeps living softly behind the cards (DOF 12-16).

## Story mode rules
- No quiz parts. The voice stays exactly as recorded.
- **Dialogue carries the story**: each quoted line gets the speaker's MCU/CU or OTS with lip sync (`say` + visemes), and
  the listener's reaction. Narration covers bridges from new angles.
- **The ending belongs to the story**: its own last line and its own final image (a slow pull-out, a closing door, footprints
  tilting up to a fort...). There is no outro, no channel card and no call to action.
- **Fact stories show proof**: `PROOF(name, f, f0, { source, hl })` with real screenshots registered via `IMG`. Never invent a
  source.

## Variety (every video looks, opens and moves differently)
Before building, write `work/LOOK.md`: an opening shot type (crane down, insert, POV, tracking, top view, silhouette, ground
tilt-up...), a palette mood (night blue, dawn pink, desert gold, misty green...), the places and objects built fresh, and a camera
personality (slow dollies, fast cutting, push-ins, handheld). Two videos never share the same first shot.

## Animals, creatures and the 2D kit
People, objects and places use the 3D world. The 2D rig kit (`HUMAN`, creature rigs, `CROWD`, `doAct`, `SC.*`, `SHOT`) still
ships and still works for 2D shots (a mythology flashback drawn as a flat tableau, a quick cartoon insert, animals). A creature
that must share a 3D world is built like a person from parts: capsules and spheres on a small skeleton, written as an `OBJ.def`
with `draw` parts and states (legs moving with a phase). Flat 2D shots and 3D shots can be cut together freely
(`SHOT` and `SHOT3` in one `shots.js`).

## Package contents
```
SKILL.md                this file: the workflow and the channel's rules
docs/RULES.md           the real-world rulebook (12 groups + v3 kit rules + checklist)
docs/API_V3.md          the v3 engine API (people, kits, world, actors, cameras, film, QA, tools)
docs/KITS_V3.md         every v3 object: size, states, uses, anchors, seats, grips, pivots (generated by kitdoc.mjs)
docs/API3D.md           the legacy v2 API
docs/CHANGELOG.md       v1 (2D) → v2 (3D-lite) → v3 (three.js world)
engine/web3/            v3: core (geo mat render env util) · char (person body wardrobe clothes tailor cover fabric hair locks
                        face lipsync hands acc malas stetho rig) · motion (gait poses) · phys (rope cloth bodycol) · kits (kit
                        equipment props buildings vehicles vehicles2 nature fort malas medical beds kitchen) · world (world cam
                        film) · stories (baba_v3, test_sleep, test_kitchen, test_pocket) · test pages (kits char
                        gait world land catalog dbg) · lib (three.js r187, MIT)
engine/web/             v2 legacy engine and the 2D kit
examples/baba_v3/       storyboard, QA report and the cue list of the v3 example
examples/baba_clinic/   the v2 worked example
engine/tools/           render3.mjs (page / frames / qa / cues) kitdoc.mjs · render.mjs (v2) setup.sh timing.py gap.py envelope.py
                        visemes.py captions.py sheet.py motioncheck.py finish.sh preview.sh extra_font.sh
engine/audio/           score.py (music + 40 SFX) world_sfx.py voicefx.py mix.py finish_audio.py dsp.py instruments.py
engine/fonts_ttf/       Baloo 2 (caption fonts)
LICENSES/               MIT (audio synths, render/timing tools, three.js), SIL OFL (Baloo 2)
```
