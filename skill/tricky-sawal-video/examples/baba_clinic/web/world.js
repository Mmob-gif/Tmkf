// world.js - THE STORY AS ONE PERSISTENT WORLD PER PLACE. Every object is placed where the story's words put it, every person moves
// through real space, and every change (door opens, phone rings, bandage comes off) has a cause on the timeline.
// Frames are GLOBAL (the same numbers as shots.js), so a world only has to be right during the frames its shots show.
// Floor plan of the clinic (cm, x east, y north): highway along y = -800 (700 wide, shoulders 200). Clinic room x -250..250,
// y -200..200, door in the SOUTH wall (facing the road) at x -190..-90, window x 80..180. Desk faces the door; the doctor's
// chair behind it (north), the visitor chair in front (south). Baba enters, walks round the visitor chair, sits facing north.

// ================================================================ 1. CLINIC beside the Burhanpur highway, 3 AM
const WC = WORLD({ id: "clinic", light: { key: [-0.3, 0.5, 0.8], amb: { col: "#3a4a7a", a: 0.28 } } });
SET3(WC, { sky: "night", horizon: { kind: "hills" }, ground: { col: "#6f6450" },
  roads: [{ from: [-6000, -800], to: [6000, -800], width: 700, shoulder: 200 }],
  rooms: [{ id: "clinic", x0: -250, y0: -200, x1: 250, y1: 200, h: 290, wall: { col: "#dfe6dc", out: "#c9c1ad" }, floor: { col: "#cfc6b4", tex: TEX.tiles("#d6cfbf", "#c8c0ae", 10) },
    openings: [{ wall: "S", at: 60, w: 100, z0: 0, z1: 212 }, { wall: "S", at: 330, w: 100, z0: 95, z1: 195 }],
    sign: { wall: "S", text: "क्लिनिक 24x7", at: 250, z: 225, w: 220, h: 50, bg: "#f4efe2", col: "#c0392b" } }] });
WC.obj("door", "door", { at: [-140, -207, 0], yaw: 0, st: { open: 0, swing: 1 } });
WC.obj("win", "window", { at: [130, -207, 95], yaw: 0, wall: true });
WC.obj("desk", "desk", { at: [40, 40, 0], yaw: 180 });
WC.obj("nchair", "chair", { at: [50, 102, 0], yaw: 180 });
WC.obj("vchair", "chair", { at: [40, -62, 0], yaw: 0 });   // the visitor chair is there from the first frame (never pops in)
WC.obj("phone", "phone", { on: ["desk", "phoneSpot"], yaw: 20, st: { screen: "off" } });
WC.obj("register", "register", { on: ["desk", "registerSpot"], yaw: 180 });
WC.obj("kit", "firstaid", { on: ["shelf", "shelf2"], yaw: 180 });   // the first-aid box lives on the shelf (it never blocks the desk view)
WC.obj("tube", "tubelight", { at: [0, 192, 240], yaw: 180, wall: true });
WC.obj("shelf", "shelf", { at: [-200, 170, 0], yaw: 180 });
WC.obj("lamp", "streetlight", { at: [300, -420, 0], yaw: 180 });
WC.obj("truck", "truck", { at: [-6000, -950, 0], yaw: 90 });
WC.obj("milestone", "milestone", { at: [-420, -380, 0], yaw: 180 });
WC.slide(0, 150, "truck", [-5200, -960, 0], [5200, -960, 0], { yaw: 90, why: "a truck drives past on the highway" });
WC.cue(30, "truck", { dur: 4 });
WC.cue(0, "night", { dur: 12 });

const B = WC.actor(CAST.baba, { at: [-640, -390], yaw: 80 });   // on the kachcha shoulder (the asphalt ends at y = -450), never on the road
const N = WC.actor(CAST.nisha, { at: [50, 102], yaw: 180, sit: "nchair" });
// Baba walks along the shoulder to the clinic door, stops facing it, knocks three times
B.walk(8, [[-420, -360], [-220, -320], [-140, -268]], { face: 0 });
B.do("knock", 212, 44, { at: [-128, -212, 138], count: 3, per: 8 });
// inside: Nisha at her desk hears the knock, looks up at the door, calls out
N.look(0, 220, "register", 0.8).face(0, "neutral", 200);
N.look(222, 340, [-140, -207, 150]).face(224, "worried", 200);
N.say(272, 296);
// Baba pushes the door (hand on the leaf first, then it swings in)
B.do("reach", 300, 34, { target: [-112, -205, 100], hand: "R", pose: "flat" });
WC.tween(310, 26, "door", { open: 1 }, "Baba pushes it open");
WC.cue(310, "door_open");
// he walks in, round the visitor chair, turns and sits facing Nisha
B.goSit(338, "vchair", { via: [[-140, -150], [-40, -120]] });
N.look(330, 600, "baba").face(330, "worried", 300);
B.face(320, "calm", 2000);
// talk (Baba speaks first: "बेटी, थोड़ा तेल और हल्दी मिलेगा?"; Nisha: "ये चोट कैसे लगी बाबा?")
B.look(470, 600, "nisha");
B.say(482, 540);
N.say(552, 596);
// the phone on the desk rings (it lies on the desk the whole time: it buzzes there, it never floats)
WC.set(602, "phone", { ringing: true, screen: "ringing", caller: "Kabir" }, "an incoming call");
N.look(604, 660, "phone").face(604, "neutral", 200);
N.pickup(640, 30, "phone", "R", { to: "chest" });
WC.set(678, "phone", { ringing: false, screen: "talk" }, "Nisha answers");
N.do("phoneLook", 664, 18);
N.do("phoneEar", 682, 150);
N.say(700, 812).face(700, "worried", 200);
N.look(690, 830, "baba", 0.6);
B.look(600, 900, "nisha");
// the call ends: the phone comes down into her hand, she looks at the screen ("Call ended")
WC.set(832, "phone", { screen: "ended" }, "the caller hangs up");
N.do("phoneLook", 836, 120);
N.look(836, 950, "phone");
// Baba unties the bandage: the fresh wound shows
B.do("backOfHead", 960, 50, { mode: "untie" });
B.wears(1004, { bandageOn: false, wound: true, fresh: true });
N.face(1008, "shocked", 60);
N.look(960, 1060, "baba");
B.look(960, 1060, "nisha");

// ================================================================ 2. GODOWN YARD (the same night): Kabir pours, the chowkidar sleeps
const Y0 = 1061;
const WY = WORLD({ id: "yard", light: { key: [0.4, -0.5, 0.7], amb: { col: "#2c3a6a", a: 0.34 } }, wind: 0.3, windDir: [1, 0.3, 0] });
SET3(WY, { sky: "night", horizon: { kind: "hills" }, ground: { col: "#8a7556", patches: true },
  rooms: [{ id: "godown", x0: -300, y0: 150, x1: 300, y1: 550, h: 340, wall: { col: "#b9ad96", out: "#a89b82" }, openings: [{ wall: "S", at: 230, w: 140, z0: 0, z1: 260 }] }] });
WY.obj("cot", "cot", { at: [-150, 40, 0], yaw: 0 });
WY.obj("drain", "drain", { at: [150, -60, 0], yaw: 90 });
WY.obj("bottle", "bottle", { at: [60, -140, 0], st: { fill: 0.9, liquid: "#a06a2a" } });
WY.obj("lamp", "streetlight", { at: [-320, -120, 0], yaw: 90 });
WY.obj("drum", "drum", { at: [260, 110, 0] });
WY.obj("crate", "crate", { at: [230, 210, 0], yaw: 10 });
const K = WY.actor(CAST.kabir, { at: [-40, -260], yaw: 20 });
WY.actor(CAST.chow, { lie: { on: "cot", yaw: 270, side: "back", armOut: "R", at: [0, 0] } });
WY.actor(CAST.girl, { lie: { on: "cot", yaw: 270, side: "L", at: [-10, -30], armPillow: false } });
K.walk(Y0 + 4, [[40, -175]]);
K.pickup(Y0 + 50, 30, "bottle", "auto", { to: "side" });
K.walk(Y0 + 86, [[120, -100]]);
K.do("pour", Y0 + 120, 100, { hand: "R", target: [150, -60, -20], height: 60 });
WY.fx("pour", Y0 + 132, Y0 + 214, { prop: "bottle", into: [150, -60, -20], col: "rgba(160,110,40,0.85)" });
K.face(Y0, "angry", 400);
K.look(Y0 + 150, Y0 + 200, "chow", 0.7);
WY.fx("mist", Y0, Y0 + 400, { at: [-100, 0, 0], r: 500, n: 16 });
WY.cue(Y0, "night", { dur: 8 });

// ================================================================ 3. DAWN TRAIL to the Asirgarh fort: Baba's bare footprints lead there
const P0 = 1261;
const WP = WORLD({ id: "trail", light: { key: [0.6, 0.4, 0.35], amb: { col: "#c08a7a", a: 0.18 } } });
SET3(WP, { sky: "dawn", horizon: { kind: "hills", col: "#6a6f8a" }, ground: { col: "#a48a66", patches: true },
  roads: [{ from: [0, -400], to: [0, 6000], width: 90, shoulder: 0, col: "#9a7d58", markings: "none", edge: false }] });
WP.obj("fort", "fort", { at: [300, 7200, 0], yaw: 180 });
WP.obj("bush1", "bush", { at: [-160, 300, 0] });
WP.obj("bush2", "bush", { at: [190, 900, 0] });
WP.obj("rock1", "rock", { at: [120, 120, 0] });
WP.obj("tree1", "tree", { at: [-420, 1500, 0] });
const BP = WP.actor(CAST.baba, { at: [0, -120], yaw: 0 });
BP.walk(P0 - 60, [[0, 2400]]);
WP.footprints("baba", P0 - 60, P0 + 400, { col: "rgba(70,45,25,0.6)" });
BP.face(P0 - 60, "calm", 1000).wears(0, { bandageOn: false, wound: true, fresh: false }); // continuity: the bandage came off in the clinic
WP.fx("mist", P0 - 60, P0 + 400, { at: [0, 1500, 0], r: 1600, n: 20 });
WP.cue(P0, "night", { dur: 4 });
