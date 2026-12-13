// baba_v3.js - the sample story on engine v3: a wounded Baba at a roadside clinic at 3 AM, the godown where the chowkidar and
// his granddaughter sleep, and Baba's bare footprints on the trail to the hill fort at dawn. Every place is ONE world with real
// kits; every shot is a camera in it. Frames are global (30 fps). Positions cm: x east, y north, z up; yaw 0 faces north.
import { PERSON } from "../char/person.js";
import "../kits/all.js";
import { footprints, grassField, scatter } from "../kits/nature.js";
import { makeKit } from "../kits/kit.js";
import { WORLD } from "../world/world.js";
import { SHOT, CAM, anchor } from "../world/cam.js";
import { FILM } from "../world/film.js";
import { V, fwdOf, rightOf, clamp, eio } from "../core/util.js";

// ================================================================ CAST (body first, then the clothes, then the things they wear)
const CAST = {
  baba: PERSON({ id: "baba", sex: "m", age: 70, H: 172, build: "slim", skin: "#b98055", hair: { style: "jata", col: "#b9b4aa" }, beard: { style: "long", col: "#dedad2", len: 0.16 }, face: { tika: true, tilak: true, wrinkles: true },
    outfit: [{ kind: "robe", col: "#e08a2c" }, { kind: "shawl", col: "#c4581f", over: "L" }, { kind: "bare" }], acc: [{ kind: "mala", type: "rudraksha_sadhu", beads: 80 }, { kind: "bandage" }], marks: { wound: { x: 0.2, z: 0.52, len: 0.3 } } }),
  nisha: PERSON({ id: "nisha", sex: "f", age: 27, H: 160, skin: "#c99a74", hair: { style: "bun", col: "#1c1411" }, face: { bindi: true },
    outfit: [{ kind: "scrubs", col: "#4f86b8" }, { kind: "pants", col: "#34405e" }, { kind: "labcoat", col: "#f2f3f5" }, { kind: "shoes", col: "#3a3030" }], acc: [{ kind: "stethoscope" }, { kind: "earrings", style: "stud" }, { kind: "watch", hand: "L" }] }),
  kabir: PERSON({ id: "kabir", sex: "m", age: 30, H: 175, skin: "#b88660", hair: { style: "short", col: "#18120e" }, beard: { style: "stubble" },
    outfit: [{ kind: "tshirt", col: "#3f5e3a", sleeve: "long" }, { kind: "jeans", col: "#2a3a66" }, { kind: "jacket", col: "#4b3a2a", sleeve: "long", open: true }, { kind: "shoes", col: "#2b2320" }] }),
  chow: PERSON({ id: "chow", sex: "m", age: 64, H: 166, skin: "#a8744e", hair: { style: "short", col: "#cfcac0" }, moustache: { col: "#d8d3c8" },
    outfit: [{ kind: "kurta", col: "#e6dcc4", sleeve: "long", len: "knee" }, { kind: "pyjama", col: "#d9d2c0" }, { kind: "shawl", col: "#6b4a3a", over: "L" }, { kind: "bare" }] }),
  girl: PERSON({ id: "girl", sex: "f", age: 9, H: 128, skin: "#c69670", hair: { style: "braid", col: "#1b1310" }, face: { bindi: true }, outfit: [{ kind: "frock", col: "#e07aa0" }, { kind: "bare" }], acc: [{ kind: "bangles", n: 2 }] }),
};

// ================================================================ 1. CLINIC beside the Burhanpur highway, 3 AM
// highway along y = -800 (asphalt 700 wide, shoulders 200). Clinic 500 x 400 centred at the origin, door in the south wall at
// x = -140 (facing the road), window east of it. Desk faces the door; Nisha behind it, the visitor chair in front.
const WC = WORLD({ id: "clinic", env: "night", terrain: { base: 0, noise: { amp: 6 }, roads: [{ pts: [[-9000, -800], [9000, -800]], w: 700, shoulder: 200, z: 0 }], near: { c: [0, -400], size: 14000, cell: 160 } } });
WC.kit("clinic", "clinic", { at: [0, 0], st: { lights: true, door0: 0 } });
WC.kit("desk", "desk", { at: [40, 40], yaw: 180 });
WC.kit("nchair", "chair", { at: [40, 102], yaw: 180 });
WC.kit("vchair", "chair", { at: [40, -62], yaw: 0 });
WC.kit("phone", "phone", { on: ["desk", "phoneSpot"], yaw: 20, st: { screen: "off" } });
WC.kit("register", "register", { on: ["desk", "registerSpot"], yaw: 180 });
WC.kit("shelf", "shelf", { at: [-170, 168], yaw: 180 });
WC.kit("kit", "firstaid", { on: ["shelf", "shelf2"], yaw: 180 });
WC.kit("lamp", "streetlight", { at: [330, -560], yaw: 180, st: { on: true } });
WC.kit("milestone", "milestone", { at: [-460, -520], yaw: 180, o: { road: "NH", num: "753", place: "बुरहानपुर", km: 12 } });
WC.kit("truck", "truck", { at: [-6000, -960], yaw: 90, moves: true, st: { lights: true } });
WC.slide(0, 160, "truck", [-5600, -960], [5600, -960], { yaw: 90 });
WC.cue(20, "truck", { dur: 4 }); WC.cue(0, "night", { dur: 35 });
const B = WC.actor(CAST.baba, { at: [-660, -420], yaw: 80 });
const N = WC.actor(CAST.nisha, { sit: "nchair", hands: "desk:desk" });
const knock = WC.kits.clinic.inst.anchorWorld("door0Knock").at, push = WC.kits.clinic.inst.anchorWorld("door0Push").at, out = WC.kits.clinic.inst.anchorWorld("door0Out").at;
B.walk(8, [[-420, -400], [-230, -330], [out[0], out[1] - 18]], { speed: 92, face: 0 });
B.do("knock", 212, 46, { at: knock, count: 3, per: 8 }); WC.cue(224, "knock", { n: 3 });
N.face(0, "tired", 220).look(0, 220, "register", 0.7);
N.look(222, 345, knock).face(224, "worried", 200); N.say(272, 296);
B.do("push", 296, 40, { at: push, touch: "clinic" }); WC.tween(308, 28, "clinic", { door0: 1 }, "Baba pushes it open"); WC.cue(308, "door_open");
B.goSit(326, "vchair", { via: [[-150, -158], [-46, -40]], speed: 112 });
N.look(346, 600, "baba").face(346, "worried", 300); B.face(320, "calm", 2000);
B.look(470, 600, "nisha"); B.say(482, 540); N.say(552, 596);
WC.set(602, "phone", { ringing: true, screen: "ringing", caller: "Kabir" }, "an incoming call"); WC.cue(602, "ring", { dur: 2.5 });
N.look(604, 660, "phone").face(604, "neutral", 200);
N.pickup(640, 32, "phone", "R", { to: "look" });
WC.set(680, "phone", { ringing: false, screen: "talk" }, "Nisha answers");
N.do("phoneEar", 684, 148); N.say(700, 812).face(700, "worried", 200); N.look(690, 830, "baba", 0.6);
B.look(600, 940, "nisha");
WC.set(832, "phone", { screen: "ended" }, "the caller hangs up"); N.look(836, 950, "phone");
B.do("untie", 952, 56); WC.cue(960, "cloth");
B.wears(1010, { bandage: "off" });
N.face(1008, "shocked", 60); N.look(960, 1060, "baba"); B.look(960, 1060, "nisha");

// ================================================================ 2. GODOWN, the same night: Kabir pours away the bottle; inside, the chowkidar and the girl sleep
const Y0 = 1061;
const WY = WORLD({ id: "godown", env: "night", ground: "#6d5f4a" });
WY.kit("godown", "godown", { at: [0, 400], st: { door0: 0.75, shutter0: 0 } });
// "उनकी बाँह पर सिर रखे सो रही थी एक छोटी सी बच्ची": ONE wide charpai; the chowkidar on his back, his arm out; the girl curled on
// her side with her head on his arm; one razai over both of them
WY.kit("cot", "cot", { on: ["godown", "sleep", [0, 0]], yaw: 0, o: { size: "wide", pillowX: -22 } });
WY.kit("bulb", "bulb", { at: [-300, 420, 360], st: { on: true } });
WY.kit("lamp", "streetlight", { at: [-620, -260], yaw: 90, st: { on: true } });
WY.kit("drain", "drain", { at: [200, -150], yaw: 90 });
WY.kit("bottle", "bottle", { at: [70, -250], st: { fill: 0.9, liquid: "#a06a2a" } });
WY.kit("drum", "drum", { at: [520, -60] });
WY.kit("crate", "crate", { at: [430, -90], yaw: 10 });
WY.kit("lantern", "lantern", { at: [-330, 260], st: { on: true } });
const K = WY.actor(CAST.kabir, { at: [-120, -560], yaw: 20 });
WY.actor(CAST.chow, { lie: { on: "cot", side: "back", head: 0, at: [-22, -4], armOut: "L" } });
WY.actor(CAST.girl, { lie: { on: "cot", side: "R", head: 0, at: [20, -12], pose: "curl", headOn: { actor: "chow", arm: "L" } } });
WY.blanket("razai", { on: "cot", over: ["chow", "girl"], size: [140, 140], at: [-6, -26], col: "#7a2f3a", print: "razai" });
K.walk(Y0 + 2, [[40, -330]], { speed: 120 });
K.pickup(Y0 + 52, 32, "bottle", "R", { to: "side" });
K.walk(Y0 + 90, [[130, -235]], { speed: 100, face: 0 });
K.do("pour", Y0 + 128, 96, { hand: "R", target: [150, -150, 0], height: 42 });
WY.fx("stream", Y0 + 150, Y0 + 210, { kit: "bottle", mouth: [0, 0, 26], to: [150, -150, -22], col: "#a06a2a" }); WY.tween(Y0 + 150, 60, "bottle", { fill: 0.05 });
K.face(Y0, "angry", 400); K.look(Y0 + 30, Y0 + 60, "bottle"); K.look(Y0 + 226, Y0 + 260, [-440, 360, 60], 0.8);
WY.cue(Y0, "night", { dur: 7 }); WY.cue(Y0 + 150, "pour", { dur: 2 });

// ================================================================ 3. DAWN TRAIL to the hill fort: Baba's bare footprints lead there
const P0 = 1261;
const HILL = { c: [0, 9000], r: 7000, h: 2600, shape: 1.15, rough: 0.3, plateau: { r: 3600, z: 2600 } };
const trail = [[-200, -1200], [-900, 1200], [-1800, 2800], [-1500, 4100], [-300, 5400], [0, 6150]];
const WP = WORLD({ id: "trail", env: "dawn", terrain: { seed: 4, hills: [HILL], trails: [{ pts: trail, w: 220 }], near: { c: [0, 3000], size: 24000, cell: 130 }, noise: { amp: 30 } } });
const T = WP.terrain, fz = T.groundUnder(0, 9000, 2900); WP.kit("fort", "fort", { at: [0, 9000, fz], yaw: 180, o: { w: 5200, d: 4200, h: 900, foot: 1200, rampDrop: 260, rampL: 1500 } });
const avoid = [[-3900, 6300, 3900, 11900]], nearTrail = (x, y) => trail.some((p, i) => i < trail.length - 1 && segD([x, y], p, trail[i + 1]) < 260);
function segD(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy; const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); }
const sc = (kind, n, area, o) => { for (const k of scatter(T, kind, n, area, Object.assign({ makeKit, avoid, minGap: 300, where: (x, y) => !nearTrail(x, y) }, o))) WP.scene.add(k.group); };
sc("tree", 24, [-9000, -2500, 9000, 9000], { seed: 3, where: (x, y) => !trail.some((p, i) => i < trail.length - 1 && segD([x, y], p, trail[i + 1]) < 750), rad: 30, maxSlope: 0.55, minGap: 1100, make: (p) => ({ opts: { type: ["neem", "babool", "mango", "neem", "dry"][p.seed % 5] } }) });
sc("bush", 70, [-6000, -2500, 6000, 7000], { seed: 7, rad: 40, maxSlope: 0.7 });
sc("rock", 50, [-6000, -2500, 6000, 8000], { seed: 11, rad: 60, make: (p) => ({ opts: { type: ["boulder", "slab", "pile"][p.seed % 3] } }) });
for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, rr = HILL.plateau.r * (1.1 + ((i * 37) % 10) / 45), x = HILL.c[0] + Math.cos(a) * rr, y = HILL.c[1] + Math.sin(a) * rr; if (nearTrail(x, y)) continue; const r = makeKit("rock", { type: i % 3 ? "boulder" : "slab", seed: 100 + i }); r.place([x, y, T.heightAt(x, y)], i * 47); r.group.scale.setScalar(1.6 + (i % 5) * 0.5); WP.scene.add(r.group); }
WP.scene.add(grassField(T, [-3500, -2500, 3500, 3500], { n: 2600, seed: 5 }));
const BP = WP.actor(CAST.baba, { at: [-90, -1500], yaw: -10 });
BP.walk(P0 - 80, [[-200, -1200], [-560, 0], [-820, 1100]], { speed: 82 });
BP.wears(0, { bandage: "off" }).face(P0 - 80, "calm", 1000);
WP.cue(P0, "dawn", { dur: 7 });
// bare footprints where his feet planted, each appearing as the foot lifts from it
BP.compile(); const prints = BP.phases.filter((p) => p.kind === "walk").flatMap((p) => p.g.prints);
const pm = prints.map((pr) => { const g = footprints(T, [{ p: pr.pos, yaw: pr.yaw, foot: pr.s }], { col: "#3e2a18", opacity: 0.8 }); g.visible = false; WP.scene.add(g); return { g, f: pr.f + 12 }; });
WP.fx("prints", 0, 99999, {}); const upd = WP.update; WP.update = (f) => { upd(f); for (const p of pm) p.g.visible = f >= p.f; };

// ================================================================ SHOTS
const S = (o) => SHOT(o);
// clinic
S({ a: 0, b: 119, world: WC, name: "01 EWS highway", subject: "baba", cam: (f, t) => CAM.move(CAM.fixed([560, -1650, 240], [-200, -300, 120], 24), CAM.fixed([420, -1540, 215], [-220, -320, 110], 26), t, 119) });
S({ a: 120, b: 189, world: WC, name: "02 side track", cam: (f, t) => { const A = anchor(WC, "baba", f), r = rightOf(A.yaw); return { pos: V.add(A.root, V.add(V.mul(r, 340), [0, 0, -40])), look: V.lerp([A.root[0], A.root[1], 40], A.chest, eio(clamp(t / 69))), mm: 35 }; } });
S({ a: 190, b: 264, world: WC, name: "03 knock", subject: "baba", cam: (f) => CAM.single(WC, f, "baba", { size: "MS", angle: 95 }), dof: { focus: "baba", far: 5 } });
S({ a: 265, b: 309, world: WC, name: "04 Nisha looks up", subject: "nisha", cam: (f) => CAM.single(WC, f, "nisha", { size: "MS", angle: -25 }), dof: { focus: "nisha", far: 5 } });
S({ a: 310, b: 389, world: WC, name: "05 door opens", subject: "baba", cam: CAM.fixed([115, 175, 160], [-140, -200, 115], 28), dof: { focus: "baba", far: 4, near: 8 } });
S({ a: 390, b: 489, world: WC, name: "06 wide inside", subject: "baba", line: ["baba", "nisha"], cam: CAM.fixed([215, 165, 205], [-60, -80, 85], 20) });
S({ a: 490, b: 549, world: WC, name: "07 OTS Nisha->Baba", subject: "baba", line: ["baba", "nisha"], cam: (f) => CAM.ots(WC, f, "nisha", "baba", { side: "L", size: "MS" }), dof: { focus: "baba", far: 5, near: 9 } });
S({ a: 550, b: 601, world: WC, name: "08 OTS Baba->Nisha", subject: "nisha", line: ["baba", "nisha"], cam: (f) => CAM.single(WC, f, "nisha", { size: "MS", angle: -38 }), dof: { focus: "nisha", far: 5, near: 9 } });
S({ a: 602, b: 641, world: WC, name: "09 insert phone", cam: (f) => CAM.insert(WC, f, "phone", { yaw: 200, elev: 42, fill: 42, mm: 70 }), dof: { focus: "phone", far: 6 } });
S({ a: 642, b: 711, world: WC, name: "10 pick up", subject: "nisha", line: ["baba", "nisha"], cam: (f) => CAM.single(WC, f, "nisha", { size: "MS", angle: -28 }), dof: { focus: "nisha", far: 5 } });
S({ a: 712, b: 789, world: WC, name: "11 MCU call", subject: "nisha", line: ["baba", "nisha"], cam: (f) => CAM.hand(CAM.single(WC, f, "nisha", { size: "MCU", angle: -32 }), f, 0.6), dof: { focus: "nisha", far: 6 } });
S({ a: 790, b: 835, world: WC, name: "12 Baba listens", subject: "baba", line: ["baba", "nisha"], cam: (f) => CAM.single(WC, f, "baba", { size: "MCU", angle: 25 }), dof: { focus: "baba", far: 5 } });
S({ a: 836, b: 929, world: WC, name: "13 call ended", subject: "nisha", line: ["baba", "nisha"], cam: (f) => CAM.single(WC, f, "nisha", { size: "MS", angle: -32 }), dof: { focus: "nisha", far: 6 } });
S({ a: 930, b: 1009, world: WC, name: "14 CU bandage off", subject: "baba", line: ["baba", "nisha"], cam: (f) => CAM.single(WC, f, "baba", { size: "MCU", angle: 22 }), dof: { focus: "baba", far: 7 } });
S({ a: 1010, b: 1060, world: WC, name: "15 Nisha shock", subject: "nisha", line: ["baba", "nisha"], cam: (f) => CAM.single(WC, f, "nisha", { size: "MCU", angle: -26 }), dof: { focus: "nisha", far: 6 }, fade: { out: 10 } });
// godown
S({ a: 1061, b: 1140, world: WY, name: "16 wide yard", subject: "kabir", fade: { in: 12 }, cam: (f, t) => CAM.move(CAM.fixed([620, -900, 230], [0, -200, 120], 24), CAM.fixed([540, -820, 210], [20, -180, 110], 26), t, 79) });
S({ a: 1141, b: 1180, world: WY, name: "17 grabs bottle", subject: "kabir", cam: CAM.fixed([340, -560, 120], [80, -270, 85], 30), dof: { focus: "kabir", far: 4 } });
S({ a: 1181, b: 1236, world: WY, name: "18 pours", subject: "kabir", cam: CAM.fixed([420, -470, 100], [150, -190, 75], 26), dof: { focus: "kabir", far: 3 } });
S({ a: 1237, b: 1260, world: WY, name: "19 sleepers inside", subject: "chow", cam: (f) => { const k = WY.kits.cot.inst; return { pos: k.toWorld([-120, 95 + (f - 1237) * 0.5, 215]), look: k.toWorld([8, 28, 46]), mm: 30 }; /* from his side, a little above: his face up, hers turned to him */ }, fade: { out: 10 } });
// trail
S({ a: 1261, b: 1360, world: WP, name: "20 to the fort", subject: "baba", fade: { in: 14 }, cam: (f, t) => { const A = anchor(WP, "baba", f); return { pos: V.add(A.root, [60, -650, 140]), look: V.add(A.chest, [-150, 900, 150 + t * 0.5]), mm: 30 }; } });
S({ a: 1361, b: 1470, world: WP, name: "21 footprints tilt up", fade: { out: 14 }, cam: (f, t) => { const old = prints.filter((p) => p.f < 1245), pr = old[old.length - 1], p0 = pr.pos, fw = fwdOf(pr.yaw), rt = rightOf(pr.yaw); const base = V.add(p0, V.add(V.mul(fw, -80), V.add(V.mul(rt, 4), [0, 0, 34])));
  return CAM.move({ pos: base, look: [p0[0], p0[1] + 30, p0[2]], mm: 28 }, { pos: base, look: [0, 7800, 3000], mm: 28 }, t, 92); }, dof: { focus: 200, far: 2 } });

FILM({ total: 1471 });
