# CHANGELOG

## v2.0: a real 3D world under the flat look
v1 drew every shot as a flat 2D picture. A place was a painted backdrop per angle, characters were 2D rigs in fixed views, and props
were pasted on. The Baba clinic video showed what that costs. The clinic stood in the middle of the highway. The reverse angle did
not show the other side. A chair popped in. The robe hung like a board. The phone floated, and hands on the phone looked wrong.
Limbs looked detached, and objects looked the same from every side. v2 replaces the drawing model:

### World and objects
- **w3d.js**: a 3D-lite renderer in cm (pinhole camera with real lenses, flat two-tone shading from one key light, haze, painter's
  sort per layer with hulls, a split of people at desk heights).
- **objects.js**: an OBJECT BUILDER (box, cyl, lathe, sphere, capsule, prism, quad, group with hinges, custom draw), with anchors
  (top, seat, grip, spout, screen, handle...) and states. It has a library of 40 objects and is unlimited: new objects are written
  per story (example: a hill fort).
- **sets3d.js**: places from the story's words: rooms with real door and window openings, roofs, signs, roads with shoulders,
  sky presets, a far panorama, and walls cut away only when asked.
- **fx.js**: pour streams from the bottle mouth, growing puddles, fire with light and smoke, steam, incense, mist, dust from
  foot plants, sparks, rain, and footprints where the feet really planted.

### People
- **puppet.js / face.js / cloth.js**: a new character design. It is one connected body (torso mesh, capsule limbs from joint to
  joint, a shoulder ball, real hands with poses), solved by IK/FK. It looks right from every angle. Faces have 23 expressions,
  visemes and blinks. Hair caps and hanging hair collide with the body and the bed. Jata is a coiled knot plus tapered locks.
  Cloth hangs with gravity (robes, kurtas, coats, skirts, shawls, capes), drapes over knees, lies along lying bodies, and trails a
  walk only a little. Legs stay inside robes. There are bandage, wound, turmeric and oil states.
- **motion.js**: walks with planted feet, turns, sit, squat, kneel, lie (back, side, front, arm as pillow), get up, and 30 actions
  (reach, pickup, putdown, hold, phoneLook, phoneEar, knock, pour, touch, untie behind the head, wrapHead, gestures, head
  actions...). The nearer hand is used, rods are carried upright, and the body bends for low reaches.

### Story and camera
- **scene.js**: one persistent WORLD per place, with a timeline of actor segments, actions, looks, faces, speech, wear states,
  object moves, sets, tweens and slides. It compiles `goSit` and `goTo` into walk, turn and sit, and notes impossible acting.
  Sound cues follow automatically (steps, knocks, rings, pours, chairs, doors, glass, matches). `exportCues()` exports them.
- **cam.js**: real camera work (shot sizes, angles, a shoulder-solving OTS with an auto side, singles that avoid blockers,
  occlusion-scored inserts, POV, two-shots, moves, handheld). Cameras stay inside rooms (fit), see through doors and never through
  walls (`wallBlocked`). Depth of field works by depth bands, with an automatic slow push and handheld breath. `SHOT3` cuts
  freely with 2D `SHOT`s.
- **qa3d.js**: QA before rendering. World checks: floating props, causeless moves and state changes, walking through furniture or
  walls or along a road, a full hand grabbing again. Shot checks: cameras inside things or behind walls, pops, the 180° line, OTS
  faces, subjects in frame, captions on faces, knee cuts, flash shots and dead stills.
- **sheets3d.html**: a cast turnaround (8 angles + 8 expressions), an object sheet (4 sides at scale) and a floor plan (top view
  with walk paths).

### Sound and lip sync
- **score.py**: 15 new story SFX (knock, phone ring and buzz, pour, fire, match, bare and dirt steps, cloth, chair, glass, door,
  truck, room tone, night).
- **world_sfx.py**: turns world cues into SFX lines. **voicefx.py** adds phone, echo, whisper and far voice effects on time windows.
- **visemes.py**: mouth shapes from the words (Devanagari and Latin), not only from loudness.

### Tools
- `render.mjs qa` and `render.mjs cues`. `setup.sh` copies the new files, and `index.html` loads the 3D engine plus the project's
  `objects_story.js` and `world.js`.

### Docs
- SKILL.md rewritten around the world workflow (BREAKDOWN → sheets → timeline → camera plan → QA → storyboard → render → sound →
  finish).
- docs/RULES.md is the real-world rulebook. docs/API3D.md is the API reference. examples/baba_clinic is a full worked example.

### Kept from v1
The flat channel look, the formats, captions, the 20 % / 30 % mix, the quiz-mode rules and endings, the story mode rules, variety
(LOOK.md), the 2D rig kit for creatures and flat tableaux, timing, gap, envelope and finishing tools.

## v3 (three.js world engine, `engine/web3/`)
- **Renderer.** A real WebGL renderer: three.js r187 with toon materials, ink outline, depth of field (focus in cm), colour
  grade, vignette and grain. It renders headless on CPU through SwiftShader with `render3.mjs`.
- **People.** Whole skinned body first, then clothes cut from the body's measurements in layers (shirt, kurta, saree, labcoat,
  robe, shawl, frock, jeans, dhoti...), then hair (bun, braid, jata, long...) and beards. The face has 19 expressions and the
  mouth follows voice windows. Hands use real grips on objects.
- **Motion.** Gait with planted feet and heel-toe roll for walk and run (no foot sliding), footprints, step-turns. Sitting,
  standing up, lying on the back or side, squatting, kneeling, jumping. Actions: knock, push, pick up, put down, give, pour,
  pump, untie, phone to the ear, throw, pull and more.
- **Kits.** 58 objects in real cm, each with parts, pivots, anchors, seats, grips, colliders and states:
  - vehicles with glass, interiors, seats, opening doors, plates and lamps (car, taxi, SUV, police jeep, van, ambulance,
    truck, bus, auto-rickshaw, motorbike, bicycle);
  - equipment with insides (handpump, dustbin, milestone, hydrant...);
  - buildings with interiors (room, clinic, godown, hut, house);
  - a hill fort with gatehouse, bastions, palace and ramp;
  - terrain with hills, roads and trails, plus trees, bushes, rocks and grass.

  The full catalogue is generated from the code (`docs/KITS_V3.md`).
- **World and cameras.** One persistent world per place with a timeline (`WORLD`). Shots are cameras looking at it (`SHOT`,
  `CAM.single/ots/insert/move/hand...`), so continuity is automatic.
- **QA every frame.** It checks for:
  - feet sunk, and kits floating or buried;
  - hands, feet or pelvis inside objects;
  - subjects out of frame;
  - the 180° line;
  - story notes.
- **Fixes from Ranjit's checks:**
  - a real auto-rickshaw with a see-through rear window;
  - number plates and lamps on every vehicle;
  - the bike handlebar joined to the forks;
  - a solid milestone;
  - a dustbin with an inside;
  - a grounded fort;
  - real bushes and rocks;
  - the godown with the chowkidar and the girl on their own cots.

## v3.1: Ranjit's second check (realism pass)
Every point from the seven screenshots, fixed and shown on a checkpoint sheet (`deliver/checkpoints/p*`):
- **No flicker.** 2x supersampling, a shadow box snapped to texels per shot, a still grain, stable ink, no z-fighting; a flicker
  test (`render3.mjs flicker`) measures it.
- **Physics.** `phys/rope.js` (ropes, bead threads, tubes) and `phys/cloth.js` (blankets) with the posed body as a collider.
- **Clothes as real layers.** Skin transfer and cover volumes: scrubs never show through a coat, no skin through cloth. A tailored
  lab coat (lapels, collar, pockets). Hands go inside pockets (`A.pocket`). The stethoscope is a real stiff tube hanging round
  the neck. Skirts, frocks and sarees hang under gravity with folds, also when lying down. A clothes kit of 29 presets
  (medical, Nepali, Indian, school, work, wedding) with prints.
- **Hair as locks.** Hair, beards, moustaches and brows are made of locks (no mud plaster, no box beard). The female face and
  body read as female.
- **Lips follow the words.** `say(f0, f1, { text })`: syllables to mouth shapes (Devanagari and Latin), blended.
- **Malas.** 30 real strung types (beads on a thread, knots, guru bead, tassel) under rope physics; japa in the hand; a mala kit
  (pile, coil, line, bowl, hang, frame) and a rack.
- **Medical kit.** 47 clinic / hospital objects with working states (drip, ECG, BP mercury, lamps, lids, wheels).
- **Sleep.** Natural sleeping poses with breathing (knee up, hand on the belly; a child curled); a child's head on a parent's arm
  (`headOn`); one cot for the chowkidar and the girl, as the script says ("उनकी बाँह पर सिर रखे सो रही थी एक छोटी सी
  बच्ची"); a razai dropped by cloth physics over both (`W.blanket`). Cot sizes. A bed kit of every size.
- **Kitchen kit.** 33 working pieces (fire, steam, whistle, boil, doors, taps, roti that puffs).

