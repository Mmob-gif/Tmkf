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
full API. `examples/baba_clinic/` is a complete worked example (3 places, 5 people, 20 shots, QA clean).

## How the engine thinks (the one idea behind everything)
**A story is one persistent 3D world per place, filmed by real cameras.** Places, objects and people are built once in
centimetres, from the script's words. People move through that world on a timeline: walking, sitting, picking up, pouring,
lying, talking. Every shot is a camera standing somewhere in that world. So:
- a reverse angle really shows the other side (Nisha's front and the desk's front from behind Baba; Baba and the open door from
  behind Nisha);
- a chair that is sat on was always there, and a phone that rings lies on the desk;
- a prop goes where a hand puts it and stays there;
- objects and people look different from every side, at their real size;
- the same frame can be filmed from any angle, so cutting is free.

The look stays the channel's flat style: no outlines; flat two-tone shading from one key light; dot eyes with a highlight;
rosy cheeks; soft shadows; Baloo 2 text; and soft gradient skies with a far panorama.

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
4. Lip sync: `python3 envelope.py <voice> web/env.js` (how open) + `python3 visemes.py work/words.json web/visemes.js` (which shape:
   aa / ee / oh / oo / mm from the actual sounds). `TOTAL = round(duration × 30)`.
5. `work/LINES.md`: every sentence and quoted line with its start and end frames. Who speaks it and what it shows.

### 4. BREAKDOWN.md (the story's words → the world)
For every place: each phrase that says where something is, and the position you choose (cm). Then every object the story names,
where it is and what state it is in. Every person: look, clothes, what they carry, and wear states (bandage, wound, wet clothes...).
Every action: who does what to what, on which line. Example: "highway clinic" → clinic room x -250..250, y -200..200, door in the
south wall facing the highway at y = -800, shoulder between them.

### 5. Cast, objects, places: build and CHECK
- `web/cast.js`: `const CAST = { id: PERSON({...}) }` (API3D.md). Gender, age and build must read from every side (RULES §3).
- `web/objects_story.js`: every object the story needs that the library lacks, written with `OBJ.def` in real cm. The library is
  a cache, never a limit: a fort, a temple bell, a bullock cart, a sword, a drone. Anything is built from box / cyl / lathe /
  sphere / capsule / prism / quad / group / draw parts, with anchors (top, seat, grip, spout, screen) and states.
- `web/world.js`: one `WORLD` + `SET3` per place (rooms with door and window openings, roads, sky, horizon). Objects are placed by
  BREAKDOWN.md, and actors start where the story has them.
- Render the sheets and check each one yourself:
  `node render.mjs page "sheets3d.html?s=cast" stills/cast.png` (8 angles + 8 expressions per person),
  `node render.mjs page "sheets3d.html?s=objects" stills/objects.png` (each object from 4 sides next to a 170 cm figure),
  `node render.mjs page "sheets3d.html?s=plan" stills/plan.png` (top view: the clinic beside the road, the door facing it, walk
  paths through doors, nobody walking along the asphalt).
- Send the cast and plan sheets to Ranjit as progress (one Nepali line) and continue.

### 6. The timeline (world.js): acting and continuity
Write the story as events on global frames, timed to LINES.md: walks (`walk`, `goSit`, `goTo`), actions (`do`, `pickup`, `putdown`,
`give`, `pour`, `knock`...), looks (`look`), faces (`face`), speech (`say` on the speaker's line windows), state changes with a cause
(`set` / `tween` with `why`), wear changes (`wears`), FX (`fx`, `footprints`) and sound cues the world cannot infer (`cue`). Then
`work/CONTINUITY.md` (RULES §9).
- Start each action on the frame the voice describes it (the knock lands on "दस्तक").
- A person who listens is alive: looks at the speaker, blinks, sometimes nods. Breathing is automatic.
- Write the voice windows for every speaking person. The mouth only moves inside them.

### 7. Camera plan → shots.js
`work/SHOTS.md`: one row per shot with frames, the line spoken, size + angle, subject, line of action, DOF, and why this angle. Then
`web/shots.js` with `SHOT3` + `CAM3` helpers (API3D.md). Film rules:
- **Every narration sentence gets a new angle** (establishing, wide, MS, insert of the prop or hand, high or low, POV, tracking,
  ground-level tilt-up). A sentence longer than about 4 s gets a second cut or a move. Shots last 1.5-4 s on Shorts and 2-5 s on 16:9.
- **Never a jump cut** (same size and angle twice). **Close-ups only for speakers** and for the one detail that matters.
- **Dialogue: OTS both ways** (`CAM3.ots`, side "auto" picks the shoulder that sees the face through no door jamb or wall), plus
  singles and reactions. Keep the 180° line (`line: [a, b]`).
- **Inserts** for hands and props (`CAM3.insert`): the ringing phone on the desk, the bottle in the fist, the bandage.
- **Always some motion:** walking, actions, slow moves (`CAM3.move`), handheld breath (`CAM3.hand`), and FX (mist, smoke, fire).
  No locked still frame on nothing over 8 s (QA S7).
- Cuts are hard. Use `dissolve: 12-16` for a time or place jump.
- Quiz overlays (`QCARD`, `OPTIONS`, `RULES`, `COUNTDOWN`, `ENDCARD`) and story `PROOF` cards go in `ui: (f, t) => {}`.

### 8. QA + storyboard (never skipped)
1. `node render.mjs qa qa.json` → 0 errors. Fix every warning or write in CONTINUITY.md why it is right. QA checks floating
   props, pops, causeless moves and state changes, walking through furniture or walls or along roads, cameras inside things or
   behind walls, the 180° line, OTS faces, subjects in frame, captions on faces, knee cuts and shot lengths (RULES.md list).
2. Storyboard: render the middle frame of every shot (`node render.mjs stills/sb "<frames>"`, `python3 sheet.py stills/sb
   stills/sb.jpg 5`) and LOOK at it against RULES §1-11. Look closer at anything odd: render a debug grid of extra angles
   (examples/baba_clinic shows the dbg pattern) and fix the world, the action or the camera, never paint over it.
3. Send the storyboard as progress and continue.

### 9. Render
`node render.mjs frames "0-<TOTAL-1>"` (one worker per core on separate ranges, `RESUME=1`; about 0.6 s per 1080p frame per worker).
Then `ffmpeg -framerate 30 -i frames/f%04d.jpg -c:v libx264 -crf 22 -pix_fmt yuv420p out/check.mp4` and `python3 motioncheck.py
out/check.mp4`. The cuts must match the plan. Look at the frame before every cut.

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
New objects, people worth reusing, new actions and new places go back into `engine/web/objects.js` / `motion.js` / `sets3d.js`.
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
docs/RULES.md           the real-world rulebook (12 groups + checklist)
docs/API3D.md           the 3D engine API
docs/CHANGELOG.md       what changed from v1 (2D only) to v2 (3D world)
examples/baba_clinic/   a full worked example: cast, story objects (a hill fort), 3 worlds, 20 shots, cue sheet, docs
engine/web/             3D engine: w3d objects puppet face cloth motion scene sets3d fx cam qa3d sheets3d (+ index.html order)
                        2D kit: core rig human creatures crowd actions scenery film quiz; fonts
engine/tools/           setup.sh render.mjs (frames / stills / page / qa / cues) timing.py gap.py envelope.py visemes.py
                        captions.py sheet.py motioncheck.py finish.sh preview.sh extra_font.sh
engine/audio/           score.py (music + 40 SFX incl. knock phone_ring phone_buzz pour fire match step_bare step_dirt cloth chair
                        glass door_open truck room_tone night) world_sfx.py voicefx.py mix.py finish_audio.py dsp.py instruments.py
engine/fonts_ttf/       Baloo 2 (caption fonts)
LICENSES/               MIT (audio synths and render/timing tools), SIL OFL (Baloo 2)
```
