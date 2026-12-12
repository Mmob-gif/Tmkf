# REAL-WORLD RULES (read before every video, check every shot against them)

These are the rules a viewer feels even when they cannot name them. Every rule here comes from a real mistake in an earlier video
(the Baba / Ashwatthama clinic story), so each one says what went wrong and what is right. The engine enforces many of them by itself.
`web/qa3d.js` checks the rest (`node render.mjs qa qa.json`). The storyboard check is for the rules no code can judge.

---------------------------------------------------------------------------------------------------------------------------------
## 1. PLACES COME FROM THE STORY'S WORDS (floor plan first)
- **Read every place word in the script and turn it into a position.** "A clinic on the Burhanpur highway" is a clinic **beside**
  the highway. Its door and sign face the road, with a kachcha shoulder between them. It is NEVER in the middle of the road
  (that was the first video's biggest mistake). "Behind the godown" is behind it. "Across the road" is the other side. "At the
  end of the lane" is at the end. "Outside the window" is outside the wall that has the window.
- Write `work/BREAKDOWN.md`: for every place, each phrase of the script that says where something is, and the position you chose
  (in cm: x east, y north, z up).
- Draw the floor plan (`sheets3d.html?s=plan`) and check it against BREAKDOWN.md before any shot: rooms, doors, windows, roads,
  furniture, every prop, everyone's start point and walk path. People walk on the shoulder or footpath, never along the asphalt
  (QA W7). Doors open into rooms against a wall. Furniture leaves walking space (60 cm or more).
- A place is one persistent world. A shot never redraws a place. It films the same world from another camera. So the reverse
  angle really shows the other wall, the door really is where the wide showed it, and a prop put down stays put down.
- Real sizes: door 100x210 cm, desk 120x60x76, chair seat 46 high, cot 190x90x45, a road lane 350 wide, a person 150-180 tall,
  a child 110-130, a phone 15 cm, a bottle 25-30 cm. Objects are built in centimetres (OBJ.def), so they are never the wrong size
  next to people.

## 2. OBJECTS ARE SOLID AND STAY WHERE THEY ARE
- **Everything rests on something.** A phone lies on the desk, sits in a pocket or is in a hand. It never floats (QA W2). Hanging
  things (a sign, a clock, a tube light, a picture) are marked `wall: true` / `hang: true`.
- **Nothing pops.** A chair that someone sits on exists from the first frame of the scene. In the first video the chair appeared
  out of nowhere, which is wrong. A prop that comes into the story is carried in, taken out of a bag or drawer, or picked up. It
  is never switched on in the middle of a shot (QA S2).
- **Objects move only when something moves them.** A person's hand (`pickup`, `putdown`, `give`, `pour`), an engine (`W.slide`:
  a truck, a cart), wind, or a cut between scenes (with `why:`). QA W3 reports a move with no cause.
- **States change for a reason.** The phone rings because a call comes in (`why`). The door opens because Baba pushes it (`reach`
  plus tween). The light goes on because someone flips the switch. The bandage comes off because his hands untie it
  (`backOfHead` plus `wears`) (QA W4).
- **An object looks different from every side**, because it is drawn from its 3D shape. A desk from the visitor's side shows its
  modesty panel and front, and from the worker's side its drawers and knee space. If an object is a flat picture that looks the
  same from every angle, that is a mistake.
- **People never walk through furniture or walls** (QA W5). Walks go round things (`via` points), and through door openings.

## 3. PEOPLE: BODIES THAT HOLD TOGETHER
- Every limb is joined: the upper arm grows out of the shoulder, the forearm out of the elbow, and the hand out of the wrist, with no gaps,
  seams or floating hands. This is built into the PERSON body (capsules from joint to joint, a shoulder ball, a torso mesh).
- Proportions stay real: heads are a little big (style), but arm span is about the height, the elbow is at the waist and the
  fingertips are at mid-thigh.
- **Gender, age and build read from every angle**: women have feminine hair (ponytail, bun, braid, long), bindi or earrings, and
  clothes that suit them. Elders have grey hair and a slower, slightly stooped walk. Children are 110-130 cm with bigger heads.
  Check the cast sheet (`sheets3d.html?s=cast`): 8 angles, 8 expressions.
- Expressions are named (neutral, smile, happy, laugh, sad, worried, scared, fear, shocked, surprised, angry, determined,
  thinking, suspicious, calm, tired, sleepy, pain, crying, relief, whisper, shout, disgust). An unknown name is an error, never a
  silent fallback.

## 4. CLOTH, HAIR AND GRAVITY
- Long garments (robe, sari, dress, kurta, coat tails, shawl, dupatta) **hang down with gravity** from the shoulders or waist,
  drape over the knees when sitting, fall along the body when lying, and pool on the floor. The legs are INSIDE a robe or skirt:
  a leg never pokes out through the front of the cloth, and only the feet show below the hem.
- Walking makes the hem trail a little (about 12 cm, at most 25 cm when running), never a wedding train. Wind blows cloth only
  when the scene has wind.
- Hair hangs and lies on what the head rests on (the cot, the floor), never through it. Jata (matted locks) are a coiled knot on
  the crown and tapered locks of different lengths down the back. Never a fan of equal thick "fingers" around the face.

## 5. HANDS DO REAL WORK
- A hand that holds something grips it (`grip`, `pinch`, `phone` poses). A rod-like prop (bottle, stick, torch) is carried
  upright at the side or in front, never horizontal like a gun. The hand nearer to the object picks it up (`hand: "auto"`),
  unless the story says which.
- **The phone**: it rings ON the desk (or in a pocket: buzz) and does not fly. She picks it up (`pickup`) and glances at the name
  (`phoneLook`: about 28 cm in front of the eyes and 24 cm below, screen facing her). Then the phone goes to the ear (`phoneEar`:
  screen against the cheek, elbow out and down). When the call ends, the phone comes down into her hand and she looks at the
  screen ("Call ended"). Film that over HER shoulder, with the screen readable and the other person behind.
- Pour: the container tilts with its mouth over the target, and the liquid falls from the mouth into the target (a drain, a cup)
  for as long as it pours. The bottle empties (fill tween) and a puddle grows.
- Knock: knuckles on the door at chest or head height, 2-4 knocks, with a sound on each hit.
- Every action has body language: a reach low bends the back and the knees, a heavy lift leans back, a nervous person
  fidgets (`tremble`, `scratchHead`), and a listener nods. Look at the thing before touching it (the head leads the hand).

## 6. MOVEMENT
- Walking plants each foot (no sliding). The pelvis bobs, the arms swing opposite to the legs, and the body turns along the path
  (`PATH` smooths corners). Speeds: elder 85 cm/s, adult 115, run 330. A walk takes its real time: 5 m at 115 cm/s is 4.3 s.
- Sitting: walk to the front of the seat, turn round, sit (`goSit`). Standing up reverses it. Nobody sits on air, faces away from
  the desk, or sits down while walking (scene.js notes errors).
- Lying: on the back, on a side or face down, with the head on a pillow or an arm. A child can sleep with her head on the
  chowkidar's arm (`armOut`). The body lies on the surface (cot or floor), the cloth drapes along the body, and breathing shows.
- People take time: a 70-year-old sits in about 1.4 s and stands in about 1.3 s.

## 7. CAMERA: A REAL CAMERA IN A REAL PLACE
- **Each angle sees what is really there from that side.** An OTS from behind Baba at the door shows Nisha's FRONT, the desk's
  front and the wall behind her. The reverse OTS from behind Nisha shows Baba's front, the open door and the night outside.
  An OTS must see the subject's face, not the back of their head (QA S4).
- The camera stands where a camera can stand: inside the room it films (CAM3.fit pulls it in from the walls and widens the
  lens), never inside a wall, a desk or a person, and never filming through a wall (QA S1, `wallBlocked`). When the camera is
  outside looking in, it looks through the door or window (`outside: true`).
- Nobody blocks the subject: the camera helpers swing round if another person or a door jamb is in the way (`inFrameBlock`,
  `blocked`, `wallBlocked`).
- The 180-degree line holds within a conversation (`line: [a, b]`, QA S3). Cross it only with a shot that moves over it.
- Shot sizes are true to their names (ECU, CU, MCU, MS, MLS, FS, WS, EWS), with headroom (the top of the head just under the frame
  edge; CU crops the hair a little). Never cut at the knees or ankles (QA S8).
- A tilt-up from the feet (ground camera) is a good, deliberate shot (Ranjit likes it). A ground camera on footprints tilting up to
  the fort is the trail's ending.
- Depth of field by distance: the focus person is sharp, the OTS shoulder is blurred, and the far background is softer.
- Insert shots for hands and props: the phone ringing on the desk, the bottle in the fist, the bandage coming off.

## 8. LIGHT
- One key light per place: the moon or a streetlight at night, the sun by day, a tube light indoors. Faces are lit from that side.
  At night everything has a blue ambient grade, and lamps glow.
- A fire lights the faces near it with a warm flicker (fxLights). A phone screen lights the face that looks at it.

## 9. CONTINUITY (write work/CONTINUITY.md)
- What each person wears and carries, scene by scene: the bandage on, then off at 33.4 s, and the wound visible from then on.
  It stays off in every later scene (a later world sets `wears`).
- Where every prop is at the start and end of each scene, and every state (door open or closed, phone on the desk or in the
  hand, bottle full or empty).
- Time of day and weather carry over (night stays night until a dissolve to dawn).

## 10. SOUND MATCHES THE PICTURE
- Every sound the world makes comes from its timeline (`render.mjs cues`, then `world_sfx.py`): footsteps on each real foot plant
  (bare feet soft, shoes crunch on dirt), knocks on each hit, the phone rings until it is picked up, a pour while liquid flows, a
  chair creak as someone sits, a door as it swings, a truck as it passes.
- Room tone inside, night ambience (crickets, distant traffic) outside, birds at dawn.
- A voice on the other end of a phone is band-limited (`voicefx.py --phone`). A memory or divine voice gets the echo
  (`--echo`), and a voice from outside the room is muffled (`--far`).

## 11. STORY CLARITY
- Every beat the narration names is shown on its words: the knock on "दरवाज़े पर दस्तक", the bandage on "पट्टी", the bottle
  on "बोतल". Show it with an insert or a medium shot, held long enough to read (0.7 s at least, usually 1.5-4 s).
- Close-ups are for speakers and for the one detail that matters. A wide re-establishes the place after every 4-6 close shots.

## 11b. OBJECTS LOOK LIKE THE REAL THING (v3 kits; each rule comes from a mistake Ranjit caught)
- **Look it up first.** Before building or changing an object, search the internet for photos and dimensions of the real
  one and copy its layout.
  - Mistake: an auto-rickshaw built as a box with a wide flat front. A real one (Bajaj RE type) has a narrow tapered nose over
    ONE front wheel, a headlamp on the nose, a tall near-upright windscreen with a wiper, handlebar steering, a 3-seat bench
    over the rear axle, a rounded engine body at the back and a canvas hood on a tube frame.
- **Windows are windows.** Glass, plastic sheet and windscreens are see-through from BOTH sides.
  - Mistake: the auto's rear window was a black panel. It is a clear opening in the canvas: from behind you see the bench and
    the windscreen; from inside you see the road behind.
- **Every road vehicle has number plates front and back, head lamps, tail lamps and indicators**, mounted on the body's real
  surface (not hidden inside a bevel or sunk in a panel). Two-wheelers carry a plate on the front fork or mudguard too.
- **Parts that are joined are joined.** A handlebar sits in risers on the top yoke, the forks run through both yokes to the
  axle, and the headlamp sits in a nacelle between the fork legs.
  - Mistake: a motorbike handlebar floating above the forks.
  - Check every joint from the side and from the front.
- **Solid things are solid all round.** A kilometre stone is one cast stone with rounded edges. Its paint (the coloured dome,
  the lettering) is flush on its faces, with no gap and no inner surface visible from any angle.
- **Open things have an inside.** A dustbin has an inner wall, a floor, a rolled rim, a lid with an underside and hinge
  knuckles, a liner bag folded over the rim and rubbish. A godown has walls, a floor, sacks and a real sleeping corner.
  - Mistake: a dustbin that was an empty shell.
- **Beds hold one sleeper each** unless the story says otherwise. The chowkidar and the girl each get their own cot.
- **Check every object on the sheet from 4 sides AND in each state** (open, lit, ringing), plus a close-up of anything with
  glass, joints or lettering: `test/kits.html?...&st={...}&tgt=x,y,z&zoom=3`.

## 12. CHECKLIST BEFORE RENDERING (all must be yes)
- Every object was checked against a real reference: plates and lamps on vehicles, glass see-through both ways, joints
  joined, solid things solid, open things with an inside (§11b).
1. BREAKDOWN.md lists every place phrase, and the plan sheet matches it.
2. Cast sheet: every person reads (gender, age, build) from all 8 angles. Limbs are joined, and cloth hangs.
3. Object sheet: every object at real size, correct from 4 sides, with nothing missing that the story names.
4. CONTINUITY.md written. `qa` shows 0 errors, and every warning is fixed or explained.
5. Storyboard (the middle frame of every shot) checked against sections 1-11, frame by frame.
6. The first frame of every shot is checked for pops, and the last frame of every shot for a good cut.
