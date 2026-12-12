---
name: tricky-sawal-video
description: Make Ranjit's flat no-outline 2D videos: tricky-question videos (quiz mode) or any other story (story mode). 9:16 or 16:9, film-style cuts, any living creature, karaoke captions on Shorts.
---

# Flat-2D video (Tricky Sawal style): voiceover + script → film-style video

## Two modes, decided by the script
- **Quiz mode:** the script is a tricky-question video, usually from `tricky-katha-script`. It has the 10-second timer lines and one of the five fixed endings. Every section below applies.
- **Story mode:** any other story (a folk tale, a real incident, a fact story, a funny story, a moral story…). The look, formats, captions, audio, film camera, variety, any-creature drawing and the workflow all apply the same way. The quiz-only parts do not: no thinking gap or `gap.py`, no `QCARD`, `OPTIONS`, `RULES`, `COUNTDOWN` or `ENDCARD`. Follow "Story mode rules" instead.
- If it is unclear which mode a script is, it is story mode unless it asks the viewer a question and has the timer lines.

Chat with Ranjit in Nepali (Devanagari). The video itself follows the voiceover's language.
The script and the AI Studio voiceover come from the `tricky-katha-script` skill (Hindi for YouTube, Nepali for the Tricky Sathi page). This skill turns the recorded voiceover into the finished MP4.

## What everything looks like (the channel's own style)
Ranjit's reference sheets define the look, and it replaces the Operation Mincemeat look for this channel:
- **No outlines anywhere.** Flat shapes, each in two tones: light on the left, a slightly darker shade on the right (`tone`, `ellT`, `rrT`, `polyT`). Mirrored creatures keep the light on screen-left.
- Characters: simple geometric bodies, round heads, **dot eyes with a tiny white highlight**, rosy cheeks, a small smile, rounded hands, and a soft oval shadow under the feet.
- Backgrounds: soft sky gradients, simple mountains with snow caps, round clouds, a sun with a glow, and one clear landmark or prop per place. Palettes are bright but soft, and each set has its own colour mood.
- Text cards use the rounded **Baloo 2** font (Devanagari + Latin).
- Same character style in every video. Everything else changes from video to video (see Variety).

## Characters must read at a glance
- **Gender is obvious from every view.** Every girl or woman uses `gender: "f"`: a feminine hairstyle (ponytail, bun, long, bob, braid, curly; short styles are switched to a ponytail automatically), earrings, small lashes, and clothes that suit her (dress, kurta, sari-like dress with `band`, dupatta). Never give a girl a short boyish cut and a plain tunic. Boys and men use `gender: "m"` (default).
- **Bodies differ like real people:** `body: "fat"` (wide torso, round belly, thick arms and legs), `"thin"`, `"tall"`, `"short"`, `kid: true`, `elder: true` (grey hair, glasses if fitting). Pick what the story and the character's nature suggest (the jolly shopkeeper can be fat, the old priest thin and elderly…).
- **Cast sheet check:** before any shot, look at the cast sheet and ask: could a viewer tell at once who is a girl/woman, who is a boy/man, who is old, who is a child, who is fat or thin? If not, fix the design first.

## Hands with real fingers
Every human hand has a palm, four fingers and a thumb (`handDraw`), and its pose is set per shot with `st.hands = { R: pose, L: pose }`:
`relax` (default), `open`, `spread` (waving, "stop"), `fist`, `grip` (holding something), `point`, `thumbsup`. Match the hand to the action: a held object needs `grip`, a wave needs `spread`, anger can be a `fist`, showing the way is `point`. Fingers read best in medium shots and close-ups, so give hand moments their own insert or close-up when they matter to the story (a pointing finger, a thumbs-up, a hand dropping a coin).

## Interactions with objects (`doAct`)
Characters can hold, pick up, put down, throw, catch, push, pull, carry, kick, dribble, give, point, wave, clap, give a thumbs-up, squat, sit (chair, bench, ground) and kneel. One call per character per frame draws both the character (arms, body lean, hand pose) and the object in the right place:
```js
doAct(CAST.riya, "side", { x, y: GY, s: 1.6, f }, { kind: "throw", f0: 120, dur: 40, obj: PROP.ball(), to: [900, GY - 30], flight: 24, arc: 160 });
```
- kinds: `hold give pickup putdown throw catch push pull carry kick dribble point wave thumbsup clap squat sit kneel lookup lookdown nod shake tilt lookaround`; `hand: "R"|"L"`; `f0`/`dur` in absolute frames; `from`/`to` are world points; `arc` = flight height, `flight` = flight frames, `spin` = rotation speed, `offset` = object offset from the hands (push/pull/carry), `behind: true` draws a free object behind the character.
- **Joints (realistic movement):** every human has knees and elbows. Legs are thigh + shin + foot, arms are upper arm + forearm + hand, each joint a round joint in the cloth colour, so a bent knee, elbow or waist never shows a cut. They move on their own: elbows are always slightly bent and bend more on the forward swing of a walk, ~85° when running; knees bend while the leg swings forward (more when running), and running leans the upper body forward. Mode `climb` (stairs, slopes, hills: move `y` up as they go) lifts the knees high. Actions bend elbows like real people: hold / carry with forearms forward, wave from the elbow, thumbs-up with the forearm up, a throw winds up with a bent elbow, a kick pulls the knee back first and then snaps the leg straight.
- **Head and neck:** the head really moves, not just the eyes. On any `act` / `doAct` state: `headUp` (-1 looks down … +1 looks up; side view: the neck and head tip back or bow together, front view: the face moves up or down on the head), `headTilt` (degrees, the curious / thinking sideways tilt), `headTurn` (front views, -1 … 1: the face turns left or right, ears and nose follow). The eyes follow the head by themselves unless `look` is given. Ready head actions: `lookup`, `lookdown` (`amount`, `tilt`), `nod` (yes), `shake` (no), `tilt` (`deg`), `lookaround`. Use them on the beats: looking up at the sky / a tall building / someone taller, looking down at a phone, a coin or a child, nodding while listening, shaking the head on "no", tilting the head when confused.
- **Squat, sit, kneel:** the hips move and the feet stay planted, and the knees work themselves out (two-bone solve). `squat` (`reach: true` = hands down to the ground), `sit` (default = chair height; `seat: 0` = on the ground, cross-legged in front view; `seat: n` = any height), `kneel` (`knee: "near"|"far"`). They go down over `in` frames (default 14), hold, and come back up over the last `out` frames (default 14); `stay: true` keeps them down for the whole shot. A kurta / dress lies over the lap when sitting, and feet stay flat on the floor. Always draw what they sit on: `SC.chair(x, GY, s, CAST.x, view, col, flip, back)` before the character (same x, s, view, flip) gives a chair or stool (`back: false`) at exactly the right height. Sitting and kneeling read best in `side` view (and the front view for chair and ground sits).
- **Pose ids** (for your own `pose` overrides): side view `armNear / foreNear / handRNear`, `armFar / foreFar / handLFar`, `legNear / shinNear / footNear`, `legFar / shinFar / footFar`; front and back views `armR / foreR / handR`, `armL / foreL / handL`, `legR / shinR / footR`, `legL / shinL / footL`; plus `hips`, `body`, `neck`, `head`. Upper arm and thigh turn at the shoulder / hip, forearm and shin at the elbow / knee (e.g. `{ armNear: -60, foreNear: -70 }` raises the arm and bends the elbow). Parts also take `tx / ty` to move the joint itself.
- **Body mechanics:** people bend at the waist. The upper body turns at a rounded waist joint (no cut or notch at the back, the back curves smoothly), clothes below the waist (kurta tail, skirt, dress) stay with the legs, and in a deep bend the hips slide back while the legs slant from the feet (hip hinge), like a real person. Hair, dupatta and cape hang with gravity when the body tilts (a cape is stiffer and drapes along the back). Arms hang towards the ground while bending (`pickup` / `putdown` bend about 80° so the hand truly reaches the ground). Nobody reaches the ground facing the camera with straight legs, so `pickup` / `putdown` always turn the character side-on. Leave out `from` / `to`: the object then rests on the ground right under the hand, so it never jumps into the hand. Free objects are drawn at the character's scale (`objScale` to change it). When writing new body parts that are split and clipped, draw them with `layerClip` so the join never shows a seam line.
- `PROP.*` gives ready objects (`ball stone box pot doko stick book phone cup flower cart`), each drawn centred at (0, 0) with a rotation. Draw any other object the story needs in the same way: `(rot) => { g.save(); g.rotate(rot); ...flat two-tone shapes...; g.restore(); }`.
- Timing: start the action on the frame the voiceover describes it, so the throw, catch or push lands on its word. A throw from one character to another: one `throw` shot, then a `catch` shot by the other character whose `from` is the point where the throw shot ended (cut on the action).
- Interactions read best in `side` (or a flipped side) view. In front / back view an arm that reaches forward is foreshortened (shorter, pointing at the camera, hand at full size) instead of swinging sideways, so hold, carry, give, sit and squat still read correctly; wave, point and throw swing out to the side.
- For anything not covered (hugging, sweeping, writing, dancing…), use `pose` overrides (`{ armNear: -70, body: { r: 12 } }`), `hands`, `holdR/holdL` and an object path, in the same way `doAct` does.

## Crowds (only when the place needs them)
- When the story's place would naturally have people (a bazaar, a mela, a school assembly, a wedding, a bus park, a temple, a match, a classroom), fill it with a small crowd of about **5-20 people**: `CROWD(n, seed, opts)` builds everyone different (gender, age, body, skin, hair, clothes, hats), `crowdSlots(...)` places them in rows from back to front, and `crowdDraw(list, slots, f, { view, react })` animates them out of step. Reactions: `clap`, `cheer`, `point`, `wave`, `talk`, `look` (`lookAt`).
- A crowd never steals focus: the speaking character stays in front and sharp. Wide shots show the crowd; close-ups blur it behind (`dof`), or leave it out.
- Do not add crowds where the story has none (a quiet room, a lonely road): an empty place should feel empty.

## Wind: fluttering hair and cloth (only when the story calls for it)
- Long hair, ponytails, braids, dupattas (`top.dupatta`), capes (`top.cape`) and flags (`SC.flag`) are fluttering chains. Without wind they hang and sway gently, and trail behind a walking or running character.
- **Wind is set per shot only when the script or the place asks for it:** a windy hilltop, a storm, a rooftop, a speeding bus or bike, a dramatic moment the script describes as windy. Use `SHOT({ wind: 0.3-1, windDir: -1|1 })`: 0.3 = breeze, 0.7 = strong wind, 1 = storm. Keep the same wind direction through a scene. Indoors and in calm scenes there is no wind.

## Formats
- **9:16 Short** (1080x1920) or **16:9 long** (1920x1080), set per project with `setup.sh <dir> 9x16|16x9` (`ASPECT` in `web/config.js`). If Ranjit did not say which, make the 9:16 Short and offer the 16:9 version in one line at delivery.
- 30 fps. Length = the voiceover (plus the 10-second thinking gap in quiz mode).
- **Captions (both formats):** always burned in, always in the voiceover's language, taken from the script text (Hindi with English words mixed stays mixed exactly as spoken; Nepali stays Nepali; English stays English).
  - **9:16:** big centred karaoke words (2-4 at a time); each word turns from white to yellow exactly while it is spoken.
  - **16:9:** a small documentary-style subtitle line near the bottom, like big storytelling channels: font about 40 px at 1080p, one line of up to ~7 words, centred at y ≈ 1000. Words already spoken are bright white, and words still to come are soft grey, so the line fills in as it is spoken. Thin dark outline and soft shadow, no box. (`captions.py --ar 16x9`)
- Audio: music at **20 %** and SFX at **30 %** of the voice level (`mix.py`).

## Quiz-mode rules (all agreed with Ranjit; no exceptions)
1. **Never reveal the answer visually or by sound.** No option is highlighted, enlarged, coloured differently, held longer, zoomed onto, pointed at or given a sound of its own. All A-D cards are identical in size and colour and appear one by one in the same way. No price tags, numbers, positions, medals or treasure behind a door that would hint at the answer. Nothing during the thinking time points anywhere. No "correct" ding on any option.
2. **Answers never appear in the video.** Hindi (YouTube): the answer is in the pinned comment. Nepali (Tricky Sathi Facebook page, where posts cannot pin a comment): the answer comes in the next Nepali video, so a Nepali script may end with the previous question's answer block after its ending. Show it with `QCARD(answerText, f, f0, { label: "अघिल्लो उत्तर" })` over the last set, synced to its spoken lines. Hindi videos never show a previous answer.
3. **Thinking gap (10 s):** the narrator announces it (Hindi: "आपके पास सोचने के लिए 10 सेकंड हैं... आपका time शुरू होता है... अब!"; Nepali: "तपाईंसँग सोच्नका लागि 10 सेकेन्ड छ... तपाईंको time सुरु हुन्छ... अब!"), and the script then has the 10-second timer cue. That silence is not recorded. Insert exactly 10 s of silence right after "अब!" with `gap.py`, and show `COUNTDOWN` (10 → 1) during it with a soft tick each second. The ending starts only after the timer. This silence is the only change ever made to the voice. Words are never cut, sped up or re-timed. (An older script with a 5-second cue and no spoken announcement gets a 5 s gap: `--secs 5`.)
4. **The ending is fixed by design.** Each script ends with one of the five fixed endings: pinned comment + "see more", write your answer, "Honestly बताइए…", a call to action, and the signature line. On this channel the ending speaks to the viewer and has a call to action on purpose. That overrides the general "no outro / don't address the viewer" preference for other channels. Show `ENDCARD(n, …)` with the **same ending number n** as the script and pinned comment. Its beats land on the spoken lines: pin + see more (Nepali: the "answer in the next video" card, `{ next: true }`), comment bubble, ✓ ✗, theme icon, signature.
5. **Question beats:** `QCARD` pops up when the question is spoken. Each option card pops up on its own spoken line. The `RULES` box (red) shows its lines as they are spoken again. `COUNTDOWN` runs during the gap, starting on the frame right after "अब!".
6. **Any living creature** the story needs is drawn fresh in this style with the rig format (see "Drawing any creature"). There is no fixed parts kit. Humans come from `HUMAN({...})` with varied hairstyles, outfits and hats, designed per character to suit them.
7. **Film style:** cuts between many angles and zooms (see "Film camera").
8. **One request, start to finish.** Once the voiceover arrives, do the whole job in one go: cast sheet, set sheet, shot plan, render, sound, captions, final MP4. Send the cast and set sheets as progress and carry on without waiting. Stop only when something truly blocks the work.

## Story mode rules
- **No quiz parts.** Do not run `gap.py`; the voice stays exactly as recorded. Use `voice.mp3` for envelope, timing, sound and captions.
- **The story is carried by dialogue.** Each speaking character gets close-ups and OTS with lip sync (`TALK`) while their quoted lines play. Narration covers the bridges, shot from new angles each sentence.
- **The ending belongs to the story.** It ends on the story's own last line, with its own fresh final image. There is no outro, no channel-name card, no call to action, no fixed signature, and the ending never speaks to the viewer. Every video's last shot and last move differ from the others (a slow pull-out, a closing door, a last look, a freeze on an object, lights going out…).
- **Fact stories show proof.** When the script states real facts, show the real source screenshot inside the animation with `PROOF(name, f, f0, { source, hl })`: the screenshot sits in a card, the key line is highlighted, and the source is named under it. Ranjit supplies the screenshots, or Claude captures them from the real source pages. Put them in `web/assets/` and register each with `IMG("file.png")` at the top of `shots.js`. Never invent a source or fake a screenshot.
- **Cast and sets are built from the story:** people with `HUMAN`, every animal or imaginary being drawn fresh in the rig format, and places drawn for the story with `SC.*` plus new pieces. Same design rules as quiz mode.
- Captions, formats (9:16 / 16:9), audio levels, film camera, variety and the "one request, start to finish" rule are the same as in quiz mode.

## Film camera
Every scene is shot like a film and covered from **3-5 or more angles**, cut together. Zooms add life.
- **Every narration sentence gets a new angle.** Use establishing, wide, medium, insert of the key prop or hand, high or low angle, POV, tracking, or OTS of a character at work. A sentence longer than ~4 s gets one more cut or a push-in. Shots last about 1.5-4 s on Shorts and 2-5 s on 16:9.
- **Never cut between two shots of the same size and angle** (no jump cut).
- **Close-ups only for a speaking character.** When the voiceover speaks a character's quoted line (e.g. the shopkeeper's words), that character gets the close-up or OTS with a moving mouth (`TALK`). Inside a line longer than ~3 s, cut between CU, OTS from behind the listener, reverse OTS, medium and a reaction shot. Narration never uses a character close-up. Listeners react in medium shots.
- **OTS both ways** in a conversation. The foreground shoulder is the `back` view drawn large in `fg`, with `fgBlur` around 9.
- **Depth of field:** CU and OTS blur the background (`dof` 8-14). Wide shots stay sharp. Question, option and timer shots blur the set behind the cards (`dof` 12-16) and keep it moving slowly.
- **Facing:** in wide and medium shots, characters face each other or their task (`side`, `q3`). `front` is for a character walking towards camera or a short reaction. Nobody looks into the lens. The 180° rule holds within a scene.
- **Each angle has its own background:** the wide shows one side of the set, the reverse (`rev` view) the other.
- **Always some motion:** `film.js` adds drift and a slow push. Add `kicks` for punch-zooms on key words (sparingly), and keep characters alive with blinks, breathing, glances (`look`), head nods while talking and small gestures. No still stretch over 12 frames (`motioncheck.py`).
- Cuts are hard by default; use `dissolve: 12` for a time jump.

## Variety (every video looks, opens and moves differently)
Before building, write `work/LOOK.md` and pick choices that differ from Ranjit's recent videos:
- an **opening shot** type (crane down from sky, insert of the key object, POV, tracking with a walking character, top view, silhouette, close detail pulling out…)
- a **palette mood** (morning blue, sunset orange, night blue, misty green, desert gold, pastel pink…)
- the **places and objects**, drawn fresh for this story
- a **camera personality** (crane-heavy, slow dollies, fast cutting, push-ins, tracking)

The ending card is fixed by its ending number, but its background is this video's last set, blurred. Two videos never share the same first shot.

## Workflow

### 1. Intake
Ranjit sends the voiceover and the script, usually from `tricky-katha-script`. If the **exact spoken text** is missing, ask for it (the assistant cannot hear audio; the text makes the timing and captions exact). Do not ask about the format: use what he said, or 9:16 by default (see Formats).

Also note the **ending number** (the script reply names it, e.g. "एन्डिङ ३"; otherwise match the signature line to the five endings).

### 2. Engine + project
Everything the video needs is inside this skill's own folder (`engine/`). Nothing comes from any other skill or download:
- `engine/web/` is the drawing engine, with the Baloo 2 fonts.
- `engine/tools/` has the renderer, timing, gap, lip-sync, captions, QA and finishing scripts.
- `engine/audio/` has the music and SFX synths and the 20 %/30 % mixer.
- `engine/fonts_ttf/` has the caption fonts.

```
bash <skill folder>/engine/tools/setup.sh ~/tricky/<slug> 9x16      # or 16x9
cd ~/tricky/<slug> && cp <voiceover> voice.mp3
```
Requirements on the machine that runs it: Node 18+ with Playwright + Chromium (`npm i playwright && npx playwright install chromium` if missing), ffmpeg with libass, and Python 3 with numpy, scipy and Pillow. For a voiceover in a script other than Devanagari or Latin, also run `bash <skill folder>/engine/tools/extra_font.sh ~/tricky/<slug> <bengali|tamil|gurmukhi|arabic…>`.

### 3. Timing (and, in quiz mode, the thinking gap)
1. Write `work/script.txt`: only the spoken words, in order. Strip the screen cues `[...]`, the AI Studio `<tags>` and the quotation marks.
2. `python3 timing.py voice.mp3 work/script.txt --out work` → `work/words.json`. If it prints `alignment failed`, use syllable-proportional timing snapped to pauses, as `timing.py` describes.
3. Quiz mode only: `python3 gap.py voice.mp3 work/words.json --after "शुरू होता है... अब!"` (Nepali: `--after "सुरु हुन्छ... अब!"`) (the last words before the timer cue; default 10 s) → `voice_gap.wav`, with `words.json` shifted after the gap. It prints the frame where the timer starts. **From here on, `voice_gap.wav` is the voice.**
4. `python3 envelope.py voice_gap.wav web/env.js` (lip sync; story mode: `voice.mp3`). `TOTAL = round(duration × 30)`.
5. Write `work/LINES.md`: every sentence, quoted line and option with its start and end frames. These frames drive the cuts, the card pop-ups and the ending beats.

### 4. Cast and sets first
- `work/CAST.md`: every character and creature with a name, id, role, the views needed and the expressions.
- `web/cast.js`: `const CAST = { id: HUMAN({...}) | DOG() | <new creature def>, ... };`
- Render `node render.mjs page "castsheet.html?ids=a,b,c" stills/cast.png`. Check each one yourself: the same creature is recognisable in every view, the style rules hold (no outlines, two tones, dot eyes, cheeks, shadow), and walk and talk look right.
- `work/SETS.md` + `web/sets.js`: each place as `set_<name>(view, f)` with the views the shots need (`wide`, `rev`, `cu`, `high`…). Draw rich but clean flat backgrounds from `SC.*` pieces plus pieces made for this story. Make sets wider than the frame (overscan), because the camera moves and zooms: no edge may ever show. Render a set sheet of stills.
- Send the cast and set sheets as progress and continue straight away.

### 5. Shot plan → shots.js
`work/SHOTS.md`: one row per shot with frames, the line spoken, size + angle, set view, who is in it (view, facing, talk), camera keys, dof, UI and SFX. Check it against the film rules and the channel rules. Then write `web/shots.js`:
```js
const TOTAL = 912, GY = 1400;
SHOT({ a: 0, b: 74, cam: [{ f: 0, x: 540, y: 700, z: 0.8 }, { f: 74, x: 560, y: 980, z: 1.0 }],   // cam keys in shot-relative frames
  bg: (f, t) => set_shop("wide", f), act: (f, t) => { act(CAST.riya, "side", { x: L(-80, 260, t / 74), y: GY + 120, s: 1.3, f, mode: "walk" }); } });
SHOT({ a: 75, b: 140, dof: 10, cam: [{ f: 0, x: 600, y: 1080, z: 1.55 }], bg: (f) => set_shop("wide", f),
  act: (f) => act(CAST.dukandar, "q3", { x: 620, y: GY - 40, s: 1.25, f, flip: true, talk: TALK(f, [[80, 132]]), look: [-1, 0] }),
  fg: (f) => act(CAST.riya, "back", { x: 330, y: GY + 520, s: 2.4, f }), fgBlur: 9 });
SHOT({ a: 141, b: 300, dof: 14, bg: (f) => set_cave("wide", f), ui: (f) => { QCARD("…", f, 145); OPTIONS([...], f, [160, 190, 222, 260]); } });
```
API: `doAct` + `PROP.*` (object interactions), `st.hands` (finger poses), `handAt(C, view, st, "R")` (world position of a hand); `CROWD`, `crowdSlots`, `crowdDraw` (crowds); `SHOT({ wind, windDir })` (wind); `SC.flag` (waving flag); `SC.chair` (chair / stool sized to a sitting character); `act(C, view, {x, y, s, flip, f, mode: idle|walk|run|climb|fly|swim|jump, talk, look, expr: smile|o|flat|worried|grin, brow, headUp, headTilt, headTurn, pose: {partId: deg}})`; `holdR(C, fn)` puts a prop in a human's right hand; `TALK(f, windows)`; `SC.*` scenery; `PROOF` + `IMG` (story mode proof screenshots); `QCARD`, `OPTIONS`, `RULES`, `COUNTDOWN`, `ENDCARD` (quiz mode; Nepali: `ENDCARD(n, f, beats, sig, { next: true })` shows "सही उत्तर अर्को video मा" instead of the pinned comment); `kicks`, `dissolve`, `still`, `drift`, `push`. Characters stand on the set's ground line (`GY`), and anything behind a counter or table stands lower so the furniture hides the legs.

UI placement on 9:16: keep text and cards clear of the caption band (y 1350-1600) while words are spoken, and of the Shorts title area (bottom ~300 px, right ~140 px). The timer's default spot is the caption band, because the gap is silent. If speech ever overlaps the timer, move the timer (`opt.y`) or the captions (`--move`).

### 6. Storyboard check
Render the middle frame of every shot (`node render.mjs stills/sb "<frames>"`), then `python3 sheet.py stills/sb stills/sb.jpg`. Look at it and check:
- every rule above holds (answer never hinted)
- eyelines, facing and the 180° rule
- CU only on speakers
- backgrounds differ per angle
- no empty edges, faces and cards clear of the captions
- the opening differs from recent videos

Send the storyboard as progress and continue.

### 7. Render + QA
`node render.mjs frames "0-<TOTAL-1>"`. With 2+ cores, run one background worker per core on separate ranges with `RESUME=1`, and check every ~9 min. Then:
```
ffmpeg -framerate 30 -i frames/f%04d.jpg -c:v libx264 -preset veryfast -crf 22 -pix_fmt yuv420p out/check.mp4
python3 motioncheck.py out/check.mp4
```
The reported cuts must match the planned cuts, and no still run may exceed 12 frames (add drift or a push where it does). Look at the frame just before every cut.

### 8. Sound
`audio/cues.py` (times in seconds = frame / 30):
- `MUSIC`: one light mood for the story (`playful`, `mystery`, `calm`, `folk`, `tense`…). Use a quieter or `mystery` segment for the question, and keep the music running softly through the gap.
- `SFX`: actions on screen (steps, doors, paper, water…), a `pop` as each card appears, a `whoosh` only on fast moves, a `tap` tick on each of the 10 seconds of the countdown, soft pops on the ending beats.
- Never a sound tied to one option.

```
cd audio && python3 score.py ../voice_gap.wav . cues.py && python3 mix.py ../voice_gap.wav music.wav sfx.wav mix.wav   # story mode: ../voice.mp3
```
Confirm music −14.0 dB and SFX −10.5 dB against the voice.

### 9. Finish
`bash finish.sh "<Title>"` (−14 LUFS, H.264 + AAC, QA sheet). Then:
- **9:16:** `python3 captions.py work/words.json out/caps.ass`. Grab 6-8 frames with captions and check that none covers a face, card or key prop (fix with `--move "t0-t1:y"`). Then burn: `ffmpeg -y -i "out/<Title>.mp4" -vf "ass=out/caps.ass" -c:v libx264 -preset veryfast -crf 17 -pix_fmt yuv420p -c:a copy -movflags +faststart "out/<Title> - captions.mp4"`. Deliver this file.
- **16:9:** `python3 captions.py work/words.json out/caps.ass --ar 16x9`, check 6-8 frames the same way (the line must not sit on a face or key prop; move it with `--y`/`--move`), burn it with the same ffmpeg line, and deliver `out/<Title> - captions.mp4`. Keep important picture details out of the bottom strip (y 950-1050).

Run `motioncheck.py` on the delivered file, then send the file to Ranjit with one Nepali line with the LOOK (opening · palette · camera), plus the ending number in quiz mode.

### 10. Save new creatures to the library
After delivery, if the video introduced a creature (or a human design worth reusing) that is not in `engine/web/creatures.js` yet, add its definition there, as a copy of the skill. Give Ranjit the updated skill as a new zip so later videos can reuse it, and mention it in one Nepali line.

## Drawing any creature (the rig format)
Any living thing (animal, bird, fish, insect, sea creature, imaginary being) is a plain object:
```js
const PEACOCK = (c = "#2b7bd4") => ({ id: "peacock", name: "Peacock", seed: 12, h: 260, w: 220, views: { side: [
  { id: "fan",  role: "tail", amp: 4, pv: [-30, -120], draw: (o) => { /* fanned feathers, drawn with ell/poly + tone */ } },
  { id: "legs", role: "static", pv: [0, -60], draw: () => { /* thin legs */ } },
  { id: "body", role: "body", pv: [0, -90], draw: () => tone(P.ell(0, -110, 40, 50), c, 0) },
  { id: "neck", role: "neck", pv: [20, -150], draw: () => { /* long curved neck */ } },
  { id: "head", parent: "neck", role: "head", pv: [30, -200], draw: (o) => { /* head, crest */ eye(o, 40, -215); cheek(36, -202, 4); } },
] } });
```
- **Coordinates:** origin = where it touches the ground (or its centre for swimmers and fliers), up is −y, the `side` view faces right (`flip: true` mirrors it). `h` and `w` are its rough size at s = 1, so sheets can scale it.
- **Parts:** cut the creature where it moves: head, neck, every leg, arms, wings, tail, fins, tentacles, ears, antennae, claws, trunk. Each part gets a pivot `pv` at its joint, an optional `parent` (listed earlier), a `z` for draw order (far legs low, near legs high), a `role`, and `ph` (phase 0-1) so legs, tentacles and wings move out of step.
- **Roles animate it automatically:** `legF legB leg shin foot arm forearm palm hand tail ear wing fin tent neck head hair cloth antenna mouthpart body static`. Modes: `walk run climb fly swim jump idle`. Front and back views lift legs instead of swinging them. Give a leg a child part with role `shin` (and a `foot` under it), or an arm a child with role `forearm`, and the creature gets a knee or elbow that bends by itself (give the joint a round cap in the limb colour so it never shows a cut). Use `pose` overrides for acting beats (a raised paw, a pointing arm, a tilted head).
- **Face:** always use `eye(o, …)` (blinks and `look` built in), `cheek(…)`, `brow(o, …)` and `mouth(o, …)` (talks with `TALK`, expressions via `expr`), so every creature lives and speaks the same way.
- **Style check:** no outlines; two tones (`tone`/`ellT`/`rrT`/`polyT`); far limbs `shade(c, -0.25)`; soft shadow under it; simple shapes even for complex creatures (simplify feathers, scales and legs into a few clean shapes).
- **Views:** give every creature the views its shots need. People get `front q3 side back` from `HUMAN`. An animal usually needs `side`, plus `front` if it faces the camera or talks in close-up, and `back` if it is an OTS foreground.
- Render it on the cast sheet (idle, walk, talk) and fix anything that breaks before using it in shots.

`HUMAN({...})` options (see also "Characters must read at a glance"):
- `gender`: `"f"` or `"m"`; `body`: `fat thin tall short`; `elder`; `kid`
- `hair.style`: `short side spiky bun ponytail long bob curly bald baldside buzz braid`
- `top.kind`: `shirt jacket vest kurta dress robe sweater`, with `sleeve: "short"`, `sash`, `necklace`, `band`, `dupatta: <colour>`, `cape: <colour>`
- `bottom.kind`: `pants skirt shorts`
- `hat.kind`: `none dhaka cap beanie turban strawhat scarf beret helmet`
- `beard`: `mustache beard full`
- also `kid`, `build`, `glasses`, `earrings`, `tika`, `skin`, `shoes`

Choose each character's hair, outfit and colours to suit them and the place. Keep them true to the story, and keep the hair styles varied from video to video.

## Package contents
```
SKILL.md
engine/web/      core.js (incl. wind + flutter, fingered hands) rig.js human.js creatures.js crowd.js actions.js scenery.js film.js quiz.js (quiz cards + story PROOF card) index.html castsheet.html fonts.css fonts/
engine/tools/    setup.sh render.mjs timing.py gap.py envelope.py captions.py sheet.py motioncheck.py finish.sh preview.sh extra_font.sh
engine/audio/    score.py cues_example.py mix.py finish_audio.py dsp.py instruments.py sfx_gen.py
engine/fonts_ttf/ Baloo 2 (caption fonts)
LICENSES/        MIT (audio synths and render/timing tools, from claude-animated-shorts), SIL OFL (Baloo 2)
```
