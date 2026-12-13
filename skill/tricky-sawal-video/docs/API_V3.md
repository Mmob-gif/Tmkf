# Engine v3 API (three.js toon renderer) — `engine/web3/`

v3 is the default engine. It is a real WebGL 3D renderer (three.js, toon shading, ink outline, depth of field, grade, grain).
Story files are plain ES modules. A story builds one **WORLD** per place, puts **kits** (objects) and **actors** (people) in it,
writes their timeline, then lists **SHOTs** (cameras). `FILM()` exposes the page API the tools drive.
The old v2 engine (`engine/web/`, canvas "3D-lite" + the 2D rig kit) still ships for 2D inserts and creatures; see `API3D.md`.

Units: **cm**. Frame: **x east, y north, z up**. Yaw is a compass bearing: 0 faces +y, 90 faces +x
(`fwdOf(yaw) = [sin, cos, 0]`, `rightOf(yaw) = [cos, -sin, 0]`). Frames are absolute video frames at **30 fps**.
Every kit is built in its own frame: x right, **y = its FRONT**, z up, with the origin on the floor under its centre.

```
engine/web3/
  index.html            film page: ?story=stories/x.js  (+ ?sheet=f1,f2..&tw=480&cols=4 contact sheet)
  core/   geo.js (box cyl lathe extrude loft tube ring merge displace convex vcolor) · mat.js (toon unlit glass canvasTex MAT)
          render.js (renderer + post: outline, DOF, grade, vignette, grain) · env.js (sky, sun, fog per env) · util.js (V, PATH, ease)
  char/   person.js PERSON(def) · body.js · wardrobe.js · hair.js · face.js (EXPR) · hands.js (grips, HANDPOSE) · acc.js · rig.js
  motion/ gait.js makeGait (walk / run with planted feet, footprints) · poses.js (stand sit lie squat kneel blend)
  kits/   kit.js KIT/makeKit · equipment.js · props.js · buildings.js · vehicles.js · vehicles2.js · nature.js · fort.js · all.js
  world/  world.js WORLD · cam.js SHOT/CAM · film.js FILM/QA
  stories/baba_v3.js    the worked example (3 worlds, 5 people, 21 shots)
  test/   kits.html (object sheets) · char.html (cast sheets) · gait.html · world.html · land.html · catalog.html · dbg.html
```

## 1. Tools (`engine/tools/render3.mjs`, run from `engine/tools`)
```
node render3.mjs page   ../web3 "<page?query>" out.png        # screenshot once window.done (sheets, tests)
PAGE="index.html?story=stories/x.js" node render3.mjs frames ../web3 frames "0-1470"   # jpg per frame (RESUME=1 skips done)
PAGE="index.html?story=stories/x.js" node render3.mjs qa     ../web3 qa.json "$(seq -s, 0 3 1470)"
PAGE="index.html?story=stories/x.js" node render3.mjs cues   ../web3 cues.json          # sound cue list from the world
node kitdoc.mjs ../web3 ../../docs/KITS_V3.md                  # regenerate the kit catalogue from the code
VERBOSE=1 ...   prints the page console.   KEEP_GOING=1 ...   does not stop on a page error.
```
Speed (SwiftShader, no GPU): about 1-1.5 s per 1920×1080 frame per worker. Run one worker per core on separate ranges.
Sheets: `index.html?story=stories/x.js&sheet=60,200,340&tw=480&cols=4` renders a labelled contact sheet (frame + shot name).

## 2. People — `PERSON(def)` (`char/person.js`)
Body first (a whole skinned body), then clothes cut from its measurements and layered, then hair, face, accessories.
```js
PERSON({ id: "nisha", sex: "f", age: 27, H: 160, build: "slim"|"avg"|"heavy", skin: "#c99a74",
  hair: { style, col }, beard: { style, col, len }, moustache: { col },
  face: { bindi, tika, tilak, wrinkles, blush, brows, lips },
  outfit: [ { kind, col, sleeve: "short"|"long"|"none", len: "hip"|"thigh"|"knee"|"calf"|"ankle", open, over: "L"|"R" } ],
  acc: [ { kind, ... } ], marks: { wound: { x, z, len } } })
```
- **hair.style**: short, crew, receding, bald, long, bun, braid, ponytail, jata (sadhu's matted crown). Hair is grown as LOCKS
  (`char/locks.js`): tapering ribbons with strand lines that follow the style's flow from the crown whorl / parting, lying over
  each other in three shades, never a smooth "mud" shell. **beard.style**: stubble, short, full, long (`len` in H, e.g. 0.16);
  beards, moustaches and brows are locks too. Women (`sex: "f"`) get a female face (softer jaw, fuller lips, lashes, finer brows)
  and body; check a new woman from the front, 3/4 and side.
- **outfit kinds** (inner to outer): shirt, tshirt, blouse, vest, scrubs, kurta, sweater, jacket, labcoat, robe, frock, saree
  (pallu), salwar, dupatta, shawl, angavastram, sash; pants, trousers, jeans, pyjama, dhoti, shorts, skirt, petticoat;
  footwear: shoes, sneakers, boots, sandals, chappal, slippers, or `bare`.
- **Clothes kit (`char/clothes.js`)**. A whole costume is one preset entry: `outfit: [{ kind: "doctor_coat", col, col2 }]`.
  Presets: doctor_coat, doctor_scrubs, surgeon, nurse, nurse_dress, patient, ppe, ward_boy, lab_tech, pharmacist, daura_suruwal,
  gunyu_cholo, kurta_pyjama, salwar_kameez, lehenga, saree_set, school_boy, school_girl, office, casual, hoodie_jeans, farmer,
  lungi_vest, cook, police, guard, sadhu, bride_red, groom_sherwani. Extra kinds: gown, daura, cholo, suruwal, lungi, gunyu,
  apron, patuka, sneakers, clogs. Garment options: `print` (check, plaid, stripe, pinstripe, dots, diamond, floral, dhaka, knit,
  denim, paisley) with `col2`, `col3`, `tile` (cm per repeat); `pocket`, `buttons`, `ties`, `cuffs`, `neck`, `cross`, hood, tie,
  zip, belt, drawstring.
- **Layers never show through** (`char/cover.js`): each garment takes its bone weights from the skin under it, and any inner
  triangle inside an outer garment's volume is removed at build time (no scrubs through a coat, no skin through a kurta). Long
  skirts, saree, frock, robe and coat tails are DRAPED each frame under gravity with folds; lying down, gravity follows the body
  (a frock never stands up). Coats are tailored (lapels, collar, patch pockets that bulge with a hand inside).
- **acc**: mala, necklace, garland, bandage, stethoscope, earrings, bangles, watch, glasses, topi, turban; head / face / hand wear:
  surgcap, bouffant, nursecap, mask (`style`: surgical, n95, cloth), faceshield, gloves, shoecovers, headscarf.
  - **stethoscope** (`char/stetho.js`) is a real stiff tube on a rope: over the collar, falling by its own weight down both
    sides, swinging and sliding on the coat when the wearer moves.
  - **mala** (`char/malas.js`, 30 types in `MALA_TYPES`): beads strung on a thread with knots, guru bead and tassel, simulated
    as a rope: `{ kind: "mala", type: "rudraksha_sadhu", beads: 80 }` lies on the chest and swings. Types: rudraksha,
    rudraksha_sadhu, rudraksha_wrist, tulsi, tulsi_kanthi, sphatik, chandan, rakta_chandan, kamal_gatta, vaijayanti, haldi,
    moti, moonga, firoza, navaratna, bodhi, sikh, tasbih, rosary, marigold, rose, jasmine, rajnigandha, jaimala, note,
    mangalsutra, gold_chain, pearl_necklace, lei, glass_beads. Japa in the hand: `{ kind: "mala", type: "rudraksha", hand: "R",
    japa: 1 }`: the loop hangs over the middle finger and the thumb pulls one bead per count.
- **expressions** (`EXPR`): neutral calm smile happy laugh sad worried shocked surprised scared angry sly thinking pain sleepy
  tired determined disgust cry.
- Check every new person: `test/char.html?ids=...` (8 angles + expressions). Gender, age and build must read from every side.

## 3. Objects — kits (`kits/kit.js`)
Every object is a KIT. The full list, with each kit's anchors, seats, grips, states and uses, is **`docs/KITS_V3.md`**
(generated from the code). The kit families (files in `kits/`):
- `props.js`, `equipment.js`, `vehicles*.js`, `buildings.js`, `nature.js`, `fort.js`: the first 58 (cot sizes `single`, `wide`,
  `child`, `double`, `pillowX`).
- `malas.js`: `mala` lying as a `pile` (tangled), `coil`, `line`, in a `bowl`, on a `hang` nail, or as a garland on a photo
  `frame`; `malaRack`. `o.type` is any MALA_TYPES name.
- `medical.js` (47): examBed, hospitalBed, stretcher, wheelchair, stepStool, privacyScreen, medCabinet, instrumentTrolley,
  bedsideLocker, ivStand (drip), oxygenCylinder, patientMonitor (live ECG), bpApparatus, bpDigital, weighScale, examLamp,
  nebulizer, xrayViewer, eyeChart, bioBins, sharpsBox and the hand items (thermometer, oximeter, syringe, vial, ampoule,
  tabletStrip, syrup, cottonRoll, bandageRoll, gauze, scissors, forceps, kidneyTray, injectionTray, cottonBall, glovesBox,
  maskBox, sanitizer, glucometer, otoscope, torch, tongueDepressor, reflexHammer, tourniquet, rxPad, doctorDeskSet).
- `beds.js`: bed (`size`: kid, single, double, queen, king or `W`/`L`; `style`: wood, carved, metal, box; `razai`: folded,
  spread, false), crib (`side` drops, mobile turns), bunk, foldBed (`fold`), floorBed (gadda), palna (wooden cradle that
  swings, or `style: "jhula"` cloth jholi on a spring), diwan, mosquitoNet, bedside (lamp).
- `kitchen.js` (33): gasStove (`on: [b1, b2, b3]` flames), chulha (`fire`, smoke), induction, counter (sink, `water`, `doors`),
  fridge (`door`), chimney, plateRack, spiceShelf, mixer (`on`), microwave (`door`, `on`, `t`), kettle (`boil`), waterFilter
  (`tap`; `style: "ro"`), pressureCooker (`whistle`), kadhai (`food`, `sizzle`), tawa (`roti`: raw / cooking / puffed), pateela
  (`lid`: on / ajar / off, `boil`), saucepan (`boil` chai), fryPan, casserole, tiffin, lota, jug, thali, cup, kulhad,
  masalaDabba (`open`), jars, vegBasket, choppingBoard, knife, ladle (`type`: karchi, palta, jhara, chamcha), chaklaBelan
  (`roll`, `rolling`), silBatta (`grind`).

A kit def:
```js
KIT.def("hydrant", { label: "fire hydrant", size: [w, d, h], place: "floor"|"surface"|"wall"|"hang"|"ground",
  states: { open: 0 }, uses: ["what a person can do with it"],
  build(K, o) {
    K.m(geometry, colour|material, { at, yaw, pitch, roll, parent, name });       // a mesh
    const p = K.pivot("lid", [x, y, z], "x");                                      // a hinge / axle that states turn
    K.anchor("top", { at: [0, 0, 92], yaw: 0, size: [w, d] });                     // a named place on it
    K.seat({ id: "driver", at, yaw, h, floor, driver: true, out: "outDriver" });   // where a person sits
    K.grip("handle", { at, into, thumb, prim: { type: "cyl"|"box", ... }, style: "power"|"pinch"|"hook", pivot });
    K.box(centre, halfSizes) / K.cyl(centre, r, halfH);                            // colliders (QA: nothing passes through)
    K.inst.walk = [...]; K.inst.cut = [...];                                       // walkable surfaces, holes in the ground
  },
  apply(K, st, f) { rotPivot(K.inst.pivots.lid, 105 * st.open); } });
```
Kit rules (they come from the user's checks; all are QA'd or shown on the sheets):
- **Real reference first.** Look up how the real thing looks (search the web) before modelling: proportions, where the lamps,
  plates, handles and hinges are. Example: an Indian auto-rickshaw has a narrow tapered nose over one front wheel, a headlamp on
  the nose, a tall windscreen with a wiper, handlebar steering, a 3-seat bench over the rear axle, a canvas hood whose rear
  window is a real see-through opening.
- **Solid where solid, open where open.** No visible inside of a solid thing (a milestone is one solid stone; its paint is
  flush on its faces). Open things are modelled inside (a dustbin has an inner wall, a floor, a liner and rubbish; a godown has
  a real interior). Windows, windscreens and plastic sheets are glass: you see through them both ways.
- **Every road vehicle** has number plates front and back (on the real body skin, not hidden by a bevel), head lamps, tail
  lamps and indicators that switch with `lights` / `brake`. Two-wheelers: forks reach the yokes, the bar sits in risers on the
  top yoke, the lamp in a nacelle. Nothing floats beside the part it belongs to.
- **Hinges, wheels and lids turn on pivots** at their real axis; doors swing inward or outward as the real one does.
- **Ground kits** (`place: "ground"`) are set into the earth with a mound; floor kits stand on the highest ground under them.
- Check: `test/kits.html?kinds=a,b&views=0,90,180,270&el=12&zoom=1.4&st={"open":1}&tgt=x,y,z` (each from 4 sides).

## 4. The world — `WORLD(o)` (`world/world.js`)
```js
const W = WORLD({ id: "clinic", env: "day"|"dawn"|"dusk"|"night", ground: "#6f6450",
  terrain: { seed, base, noise: { amp }, hills: [{ c, r, h, shape, rough, plateau: { r, z } }],
             roads: [{ pts, w, shoulder, z }], trails: [{ pts, w }], near: { c, size, cell } } });
W.kit(id, kind, { at: [x, y(, z)], yaw, st: {states}, o: {build options}, moves: true });
W.kit(id, kind, { on: [kitId, anchor, [right, fwd]], yaw });     // on another kit's anchor
W.set(f, kitId, { ringing: true }, "why")                       // a state change has a cause (QA reads the why)
W.tween(f, dur, kitId, { door0: 1 }, "why")  ·  W.slide(f, dur, kitId, from, to, { yaw })   // moving vehicles roll their wheels
W.cue(f, "knock", { n, dur })        // sounds the world cannot infer. Implied sounds are added by exportCues: every foot plant
                                     // (bare = soft, outdoors = dirt), sit / stand (chair), pickup / putdown, untie (cloth)
W.fx("stream", f0, f1, { kit: "bottle", mouth: [0, 0, 26], to: [x, y, z], col })   // poured liquid with splash + puddle
W.note(text)                         // a continuity note shown in QA
W.blanket(id, { on: "cot", over: ["chow", "girl"], size: [across, along], at: [dx, dy], col, print: "razai"|"check"|"plain",
  thick, dropH })                    // a razai / sheet dropped by cloth physics (phys/cloth.js) onto the bed, the sleepers' bodies
                                     // and their clothes: it shows their shapes, hangs over the edges, never passes through
W.groundAt(x, y) · W.groundUnder(x, y, r) · W.kitPos(id) · W.anchorAt([kit, anchor, off]) · W.seatOf("kit:seat")
W.terrain (makeTerrain: heightAt, normalAt, groundUnder) · W.scene (add your own meshes: scatter, grassField, footprints)
```
Nature (`kits/nature.js`): `scatter(T, "tree"|"bush"|"rock", n, area, { seed, rad, minGap, maxSlope, avoid, where, make })`,
`grassField(T, area, { n, seed })`, `footprints(T, [{ p, yaw, foot }], { col, opacity })`, `makeTerrain(o)`.
Trees: neem, babool, mango, banyan, palm, dry. Rocks: boulder, slab, pile.

## 5. Actors (`W.actor(CAST.x, start)`)
Start: `{ at: [x, y], yaw }` · `{ sit: "vchair", hands: "thigh"|"lap"|"desk:<kitId>" }` ·
`{ lie: { on: "cot", side: "back"|"L"|"R", head: 0, at: [dx, dy], armOut: "R", pose, knee, headOn } }`. Sleep is natural by
default: on the back one knee is up and out (`knee: "R"|"L"`), the free hand rests on the belly, the head turns toward the out
arm, and the chest breathes slowly. `pose: "curl"` (on a side) draws the knees up with both hands near the chin, as a child
sleeps; `pose: "straight"` is the old stiff pose (only for a patient laid out). `headOn: { actor: "chow", arm: "L", u: 0.38 }`
lays this sleeper's head on another sleeper's upper arm (add that actor first). Any kit with a `top` and a `head` anchor is a
bed: cot, bed, floorBed, diwan, foldBed, bunk (`top2` / `head2` for the upper deck), hospitalBed, examBed.

| body | |
|---|---|
| `walk(f, pts, { speed, face })` / `run(...)` | gait with planted feet (no sliding), heel-toe roll, arm swing; footprints in `.prints` |
| `turn(f, yaw, dur)` / `turnTo(f, target, dur)` | step-turn on the spot |
| `goSit(f, "kit:seat"\|seat, { via })` | walk to the stand spot, turn, sit down with planted feet |
| `sit(f, seat, dur, { hands })` / `stand(f, dur)` | |
| `goTo(f, pt, o)` · `place(f, feet, yaw)` | |
| `lie(f, bed, dur)` / `getUp(f, feet, yaw, dur)` | bed = `{ on, side, head, at, armOut }` |
| `squat(f, dur, depth)` / `kneel(f, dur, side)` / `rise(f, dur)` · `jump(f, to, { h })` | |

| hands | |
|---|---|
| `pickup(f, dur, obj, "R"\|"L"\|"auto", { grip, to: "side"\|"chest"\|"look"\|"ear"\|"point"\|[x,y,z] })` | real grip on the kit's grip; the object follows the hand |
| `putdown(f, dur, obj, { on: [kit, anchor, off] \| at })` · `give(f, dur, obj, toActor, hand)` | |
| `do(action, f, dur, o)` | knock, push, reach, pull, throw, pour, pump, wave, point, namaste, phoneEar, phoneLook, untie, backOfHead, scratch, shield, handsHips, armsCrossed |

Common `do` options: `{ at: [x,y,z] }` target point · `{ hand: "R" }` · `{ count, per }` for knocks · `{ touch: kitId }` lets the
hand press that kit (QA) · `pour: { target, height }` · `throw: { obj, to, h, spin }`.

| face and wear | |
|---|---|
| `look(f0, f1, target, w)` | target = actor id, kit id, `[x,y,z]` (eyes + head + chest share the turn) |
| `face(f, expr, dur)` | blends in and out |
| `say(f0, f1, { text })` | lip-sync from the line's words (`char/lipsync.js`, Devanagari or Latin): m / b / p close the lips, f / v tuck the lower lip, o / u round, i / e spread, word gaps and `, . ? । !` close the mouth; shapes blend (co-articulation). Without text the mouth babbles plausibly inside the window, scaled by the voice envelope `W.visemes[id]` when given |
| `pocket(f0, f1, "R"\|"L"\|"both", { depth, ease })` | the hand slides into the coat's hip pocket (the pocket bulges) or a trouser pocket under the shirt hem, and out again |
| `wears(f, { bandage: "off" })` | wear states (untie a bandage, wet clothes...) |

## 6. Cameras — `SHOT` + `CAM` (`world/cam.js`)
```js
SHOT({ a, b, world: W, name: "07 OTS Nisha->Baba", subject: "baba", line: ["baba", "nisha"],
       cam: (f, t, W) => spec | spec, dof: { focus: actorId|kitId|[x,y,z]|cm, far: 5, near: 8 }, fade: { in: 12, out: 10 }, ui });
spec = { pos: [x,y,z], look: [x,y,z], mm: 35, roll: 0 }        // mm = 35 mm-equivalent focal length
CAM.fixed(pos, look, mm) · CAM.move(specA, specB, t, dur, ease) · CAM.around(c, yaw, dist, height, mm, lookZ)
CAM.single(W, f, id, { size: ECU|CU|MCU|MS|MLS|FS|WS|EWS, angle: deg from their front (+ = their right), height: "eye"|"high"|"low"|"ground"|cm, shift, headroom })
CAM.ots(W, f, from, to, { side: "R"|"L", size }) · CAM.two(W, f, a, b, o) · CAM.insert(W, f, kitId, { yaw, elev, fill, mm })
CAM.follow(W, f, id, o) · CAM.pov(W, f, id, o) · CAM.hand(spec, f, amount)   // handheld breath
anchor(W, id, f) → { root, head, eyes, top, chest, yaw, H }   // smoothed: a following camera does not bob with the steps
```
Rules: a new angle for every sentence; OTS both ways for dialogue; keep the 180° line (`line`), and leave `line` off
establishing shots filmed from the other side; inserts for props and hands; never a camera inside a wall or a head (QA "frame");
leave headroom (singles keep 7 % of the height above the hair).

## 7. FILM + QA (`world/film.js`)
`FILM({ total })` exposes `window.renderFrame(f)`, `window.runQA(frames)`, `window.exportCues()`, `window.TOTAL`.
QA checks every frame asked:
- **sunk**: a foot below the ground or a kit floating or buried;
- **collide**: a hand, foot or pelvis inside a kit collider (except the seat or bed in use, the object in the hand, the surface
  an action presses, and the support of a picked object);
- **frame**: a shot's subject out of frame;
- **line**: a conversation crossing the 180° line;
- **story**: world notes (put down without a pickup, a state change without a cause).
Target: **0 errors**. Every warning is fixed, or explained in `work/CONTINUITY.md`.

## 8. Physics (`phys/`)
Plain deterministic JS (the same render on every machine), stepped once per frame by the world (`SIMCLOCK`), so it can be
re-rendered from any frame.
- `ROPE({ pts, closed, r, bend, damp, friction, iters })` (`rope.js`): Verlet / XPBD chain; `pin(i, p)`, `step(dt, collide)`,
  `settle(n, collide)`, `p`. Used by malas, the stethoscope, IV lines and hair tails.
- `CLOTH({ nx, ny, at(i, j), r, iters, damp, friction, bend })` (`cloth.js`): a grid with structural, shear and bend
  constraints; `drop(steps, collide)`, `mesh(mat, { thick })`. `beddingTex("razai"|"check"|"plain", col, canvasTex)`.
- `bodyCollider(P, { pad })` (`bodycol.js`): the posed person (with clothes thickness) as a collider: `push(p, r)`,
  `inside(p, r)`. `worldPush(colliders, groundZ)` does the same for kit colliders and the ground.

## 9. Test pages and test stories
- `test/char.html?who=nisha&outfit=doctor_coat&acc=mala:rudraksha:hand=R&pose=rest|arms|step|pocket|japa&mouths=rest,mm,aa`
  (`outfit=-` keeps the person's own clothes and adds `acc`).
- `test/kits.html?kinds=bed:bed:carved,gasStove&views=30,210&st={"on":[1,0]}` (`kind:type:style`).
- `stories/test_sleep.js` (`?bed=bed:double:wood|floorBed:double`, `rw`, `rl`, `ry`, `gpose`, `cpose`, `headon=0`),
  `stories/test_kitchen.js`, `stories/test_pocket.js`: render them with `&sheet=f1,f2&tw=640&cols=2`.
