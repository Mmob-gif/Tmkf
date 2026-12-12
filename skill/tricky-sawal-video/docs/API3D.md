# 3D WORLD ENGINE: API REFERENCE

The world is in centimetres: x = east, y = north, z = up. Compass yaw: 0 faces +y (north), 90 faces +x (east), 180 south, 270 west.
Frames are global video frames (30 fps). Script load order: see `web/index.html`.

## Files (engine/web)
| file | what it does |
|---|---|
| core.js | canvas, colours (`shade`, `mixc`), easing (`sm`, `eio`), `keys`, `hash`, `rng`, text |
| w3d.js | V3 vectors, T3 transforms, CAM pinhole camera (`CAM.look(pos, look, mm)`, `CAM.proj`, `CAM.depth`), LIGHT, items + painter's sort per layer, primitives (`drawBox`, `drawLathe`, `drawSphere`, `drawCapsule`, `drawQuad`, `groundShadow`, `texQuad`) |
| objects.js | the OBJECT BUILDER (`OBJ.def`) and the library (chair stool bench desk table cot shelf almirah door window tubelight bulb lantern diya streetlight phone bottle oilbottle bowl glass cup matchbox matchstick canister firstaid register pen stethoscope clock crate sack drum bucket tree bush rock pole milestone truck drain footprint) |
| puppet.js | PERSON designs, the skeleton, IK/FK solve (`solvePerson`), hands (`HANDPOSE`), body drawing, `standPose` |
| face.js | faces (expressions, visemes, blinks), hair (caps and hanging chains), beards, hats, bandage, wounds, turmeric |
| cloth.js | gravity drape for robes, kurtas, coats, skirts, shawls and capes, standing, sitting and lying |
| motion.js | walks (planted feet), turns, sit, squat, kneel, lie, and the ACTIONS library |
| scene.js | WORLD timeline: objects with states, actors with segments and actions, continuity, sound cues, `exportCues` |
| sets3d.js | SKY presets, SET3 (ground, roads, rooms with door and window openings, roofs, signs), panorama |
| fx.js | pour, puddle, fire, smoke, steam, incense, mist, dust, sparks, rain, footprints |
| cam.js | CAM3 shot helpers, occlusion and wall checks, depth of field, `drawWorldFrame`, `SHOT3` |
| qa3d.js | `runQA()`: world and shot validators (see docs/RULES.md) |
| sheets3d.html | cast, objects and floor-plan sheets |

## PERSON (cast.js)
```js
const CAST = { nisha: PERSON({ id: "nisha", gender: "f", age: "adult", height: 160, build: "avg", skin: "#e2ad85",
  hair: { style: "ponytail", col: "#2a1a14", len: 1 }, top: { kind: "kurti", col: "#5aa0c8", sleeve: "long" },
  bottom: { kind: "pants", col: "#2f3550" }, over: { kind: "coat", col: "#f4f4f0" }, shoes: { kind: "shoes", col }, hat: { kind },
  beard: { kind: "long", col }, acc: ["stethoscope", "earrings", "watch", "bindi", "tika", "mala", "glasses"] }) };
CAST.baba.wear = { bandageOn: true, wound: true, fresh: true };   // states the story changes (A.wears)
```
- age: kid teen adult elder. build: thin avg strong fat. gender: m f.
- hair.style: short side crew curly spiky bald baldside long bob ponytail bun braid jata wavy.
- top.kind: shirt tshirt kurta kurti robe dress frock coat jacket sweater vest uniform blouse (sleeve: long threeq short none).
- bottom.kind: pants jeans pajama dhoti shorts skirt lehenga. over.kind: shawl dupatta coat cape.
- shoes.kind: bare chappal shoes boots. hat.kind: cap turban pagdi topi dhaka beanie scarf helmet.

## OBJ.def (objects_story.js: new objects for this story)
```js
OBJ.def("fort", { size: [w, d, h], label, split: true|false, shadow, layer, hull: [[x0,y0,z0],[x1,y1,z1]],
  parts: [ { box: [w,d,h], at, col | cols, tex }, { cyl: [r,h], r2, at, col }, { lathe: [[r,z]...], at, col, open, seg },
           { sphere: r, at, col }, { capsule: [a, b, ra, rb], col }, { prism: [[x,y]...], z: [z0,z1], at, col },
           { quad: [p1,p2,p3,p4], col, tex, both, flat }, { group: [...], at, yaw, pitch, roll, hinge: (st, f) => ({ yaw }) },
           { draw: (T, st, f, inst) => {} }, any part: when: (st) => bool, yaw/pitch/roll, alpha ],
  anchors: { top: { at, surface: [x0,y0,x1,y1] }, seat: { at, dir }, grip: { at, dir }, spout, screen, handle, phoneSpot, ... } });
```
The object's frame: x right, y its FRONT, z up, origin = the floor under its centre. `split: true` for furniture people sit in or behind.

## WORLD (world.js)
```js
const WC = WORLD({ id: "clinic", light: { key: [x,y,z], amb: { col, a } }, wind: 0..1, windDir: [x,y,z] });
SET3(WC, { sky: "night|dawn|day|dusk|overcast", horizon: { kind: "hills|trees|town|flat", col }, ground: { col, patches, size },
  roads: [{ from, to, width, shoulder, col, markings: "dashed|solid|none", edge }],
  rooms: [{ id, x0, y0, x1, y1, h, t, wall: { col, out, tex }, floor: { col, tex }, roof: { over, col } | false,
    openings: [{ wall: "N|S|E|W", at, w, z0, z1 }], sign: { wall, text, at, z, w, h, bg, col }, skip: ["N"] }], extra: (f, add) => {} });
WC.obj(id, kind, { at: [x,y,z] | on: [objId, anchor, [dx,dy], yaw] | hand: [actorId, "R"] | wear, yaw, pitch, roll, st: {...},
  wall|hang, flying, from, until, hidden, ghost });
WC.set(f, id, { state }, why);  WC.tween(f, dur, id, { numeric }, why);  WC.move(f, id, place, why);
WC.slide(f, dur, id, from, to, { yaw, why });   // an object on its own power (truck, cart, boat)
WC.fx(kind, f0, f1, o);  WC.footprints(actorId, f0, f1, { col });  WC.cue(f, name, { dur });  WC.note(text);
```
## Actors
```js
const A = WC.actor(CAST.baba, { at: [x, y], yaw, sit: seatObjId, lie: { on, yaw, side: "back|R|L|front", armOut, armPillow, at } });
A.walk(f0, [[x,y], ...], { speed, face, back });  A.run(...);  A.turn(f0, yaw, dur);  A.turnTo(f0, target, dur);
A.goSit(f0, seatId, { via: [[x,y]] });  A.goTo(f0, [x,y], o);  A.sit(f0, seatId, dur);  A.stand(f0, dur);
A.squat / rise / kneel(f0, dur, ...);  A.lie(f0, lie, dur);  A.getUp(f0, pos, yaw, dur);  A.place(f0, pos, yaw)  // place: only between shots
A.do(action, f0, dur, opts);  A.pickup(f0, dur, prop, "auto"|"R"|"L", { to: "chest|side|[x,y,z]" });  A.putdown(f0, dur, prop, place, hand);
A.give(f0, dur, prop, toId);  A.hold(f0, dur, hand, { at });  A.face(f0, expr, dur);  A.look(f0, f1, target, weight);
A.say(f0, f1, { amount });  A.wears(f0, { bandageOn: false, wound: true, turmeric: true, oily: true });
```
ACTIONS (`A.do`): reach {target, hand, pose}; pickup; putdown; hold; phoneLook {tap}; phoneEar; knock {at, count, per};
pour {target, height}; touch {at, rub}; backOfHead {mode: untie|tie|fix}; wrapHead; handToMouth; scratchHead; wipeEyes;
point {at}; wave; namaste; shrug; crossArms; handsOnHips; stopHand; handOnChest; talkHands; peek; nod; shake; lookDown;
lookUp; headTilt; flinch; tremble; pose {arms, spine, head}. New actions are written with `ACT(name, (C, A, f, ctx) => ({ w, arms, spine, head, look }))`.

## Camera (shots.js)
```js
SHOT3({ a, b, world: WC, name, subject: actorId | null, line: [a, b], cross, outside, hide: [ids], dissolve,
  cam: (f, t, W) => CAMSPEC, dof: { focus: actorId | objId | [x,y,z], px, near }, ui: (f, t) => {} });
CAM3.single(W, f, id, { size: "ECU|CU|MCU|MS|MLS|FS|WS|EWS", angle, height: "eye|high|low|ground"|cm, off, mm, headroom });
CAM3.ots(W, f, overId, atId, { side: "auto|R|L", size, back, edge, off });   CAM3.two(W, f, a, b, { side, size, angle });
CAM3.insert(W, f, objId, { yaw, elev, fill, mm, shift });   CAM3.pov(W, f, who, target);   CAM3.fixed(pos, look, mm);
CAM3.around(centre, yawCam, dist, height, mm, lookZ);   CAM3.move(specA, specB, t, T, ease);   CAM3.hand(spec, f, amount);
actorAnchor(W, id, f) -> { root, head, eyes, chest, top, feet, yaw, S };   targetPos(W, idOrPoint, f)
```
## Tools
- `node render.mjs qa qa.json`: QA report. `node render.mjs cues work/cues.json`: the world sound cues.
- `node render.mjs page "sheets3d.html?s=cast|objects|plan" stills/x.png`.
- `python3 audio/world_sfx.py work/cues.json audio/sfx_world.py`, then `from sfx_world import SFX_WORLD` in cues.py.
- `python3 audio/voicefx.py voice.wav voice_fx.wav --phone t0 t1 --echo t0 t1 --far t0 t1 --whisper t0 t1`.
- `python3 visemes.py work/words.json web/visemes.js`: mouth shapes from the words.
