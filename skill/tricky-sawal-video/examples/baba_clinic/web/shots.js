// shots.js - the camera plan: every shot is a real camera in the 3D world (SHOT3). Frames are global.
// Each shot names its subject (QA checks it is in frame), the 180-degree line of a conversation (QA checks no shot crosses it)
// and outside: true when the camera stands outside the room and looks in through the door.
const TOTAL = 1471;
const sz = (WD, f, id, o) => CAM3.single(WD, f, id, o);
let SN = 0; const S3 = (o) => SHOT3(Object.assign({ name: o.name || "s" + ++SN }, o));

// ---------------------------------------------------------------- CLINIC (beside the highway, night)
// 1 EWS establishing: from across the highway, a truck roars past, the clinic sits BESIDE the road with its sign; Baba on the shoulder
S3({ a: 0, b: 119, world: WC, name: "01 EWS highway", subject: "baba", outside: true,
  cam: (f, t) => CAM3.move(CAM3.fixed([520, -1550, 230], [-180, -300, 120], 22), CAM3.fixed([380, -1450, 210], [-200, -320, 110], 24), t, 119) });
// 2 ground-level: Baba's bare feet on the dusty shoulder, camera low, he walks past toward the door (tilt up as he passes)
S3({ a: 120, b: 189, world: WC, name: "02 low side track", subject: null, outside: true,
  cam: (f, t) => { const A = actorAnchor(WC, "baba", f), r = rightOf(A.yaw); return { pos: V3.add(A.root, V3.add(V3.mul(r, 330), [0, 0, 22])), look: V3.lerp([A.root[0], A.root[1], 40], A.chest, eio(clamp(t / 69))), mm: 35 }; } });
// 3 MS Baba at the closed door, knocking (camera outside, his three-quarter front)
S3({ a: 190, b: 264, world: WC, name: "03 knock", subject: "baba", outside: true, cam: (f) => sz(WC, f, "baba", { size: "MS", angle: 90 }), dof: { focus: "baba", px: 5 } });
// 4 inside: Nisha at the desk hears it, looks up at the door
S3({ a: 265, b: 309, world: WC, name: "04 Nisha looks up", subject: "nisha", cam: (f) => sz(WC, f, "nisha", { size: "MS", angle: -25 }), dof: { focus: "nisha", px: 5 } });
// 5 OTS from behind Baba in the doorway: the door swings in, we see Nisha's FRONT and the desk's FRONT
S3({ a: 310, b: 389, world: WC, name: "05 OTS Baba->Nisha door", subject: "nisha", outside: true, line: ["baba", "nisha"],
  cam: (f) => CAM3.ots(WC, f, "baba", "nisha", { side: "auto", size: "MS", outside: true }), dof: { focus: "nisha", px: 4, near: 8 } });
// 6 wide inside from the far corner: Baba walks in, round the visitor chair (already there), sits facing her
S3({ a: 390, b: 489, world: WC, name: "06 wide inside", subject: "baba", line: ["baba", "nisha"], cam: CAM3.fixed([215, 170, 205], [-60, -80, 80], 20) });
// 7 OTS from behind Nisha: Baba speaks
S3({ a: 490, b: 549, world: WC, name: "07 OTS Nisha->Baba", subject: "baba", line: ["baba", "nisha"],
  cam: (f) => CAM3.ots(WC, f, "nisha", "baba", { side: "L", size: "MCU" }), dof: { focus: "baba", px: 5, near: 9 } });
// 8 reverse OTS from behind Baba: Nisha asks about the wound
S3({ a: 550, b: 601, world: WC, name: "08 OTS Baba->Nisha", subject: "nisha", line: ["baba", "nisha"],
  cam: (f) => CAM3.ots(WC, f, "baba", "nisha", { side: "R", size: "MCU" }), dof: { focus: "nisha", px: 5, near: 9 } });
// 9 insert: the phone rings ON THE DESK (lit screen, buzzing on the wood)
S3({ a: 602, b: 641, world: WC, name: "09 insert phone", cam: (f) => CAM3.insert(WC, f, "phone", { yaw: 200, elev: 40, fill: 45, mm: 70 }), dof: { focus: "phone", px: 6 } });
// 10 MS Nisha picks it up with her right hand, glances at the name, lifts it to her ear
S3({ a: 642, b: 711, world: WC, name: "10 pick up", subject: "nisha", line: ["baba", "nisha"], cam: (f) => sz(WC, f, "nisha", { size: "MS", angle: 30 }), dof: { focus: "nisha", px: 5 } });
// 11 MCU on the phone, the hand at the ear
S3({ a: 712, b: 789, world: WC, name: "11 MCU call", subject: "nisha", line: ["baba", "nisha"], cam: (f) => CAM3.hand(sz(WC, f, "nisha", { size: "MCU", angle: 35 }), f, 0.6), dof: { focus: "nisha", px: 6 } });
// 12 Baba listens (reaction, medium)
S3({ a: 790, b: 835, world: WC, name: "12 Baba listens", subject: "baba", line: ["baba", "nisha"], cam: (f) => sz(WC, f, "baba", { size: "MCU", angle: -25 }), dof: { focus: "baba", px: 5 } });
// 13 the call ends IN HER HAND: over Nisha's shoulder onto the phone screen ("Call ended"), Baba blurred in the background
S3({ a: 836, b: 929, world: WC, name: "13 call ended OTS hand", line: ["baba", "nisha"],
  cam: (f) => { const A = actorAnchor(WC, "nisha", f), ph = targetPos(WC, "phone", f), bb = actorAnchor(WC, "baba", f); const r = rightOf(A.yaw), bk = fwdOf(A.yaw);
    // behind her eyes on the line phone -> eyes (the screen faces her, so it faces us), 20 cm to her right so her head does not hide it
    // over her right shoulder: 34 cm to the right of her eyes (so the line to the phone clears her head), 28 cm behind, eye height
    return { pos: V3.add(A.eyes, V3.add(V3.mul(r, 34), V3.add(V3.mul(bk, -28), [0, 0, 4]))), look: V3.lerp(ph, bb.chest, 0.15), mm: 32 }; },
  dof: { focus: "phone", px: 6, near: 7 } });
// 14 CU Baba unties the bandage: the fresh wound
S3({ a: 930, b: 1009, world: WC, name: "14 CU bandage off", subject: "baba", line: ["baba", "nisha"], cam: (f) => sz(WC, f, "baba", { size: "CU", angle: -20 }), dof: { focus: "baba", px: 7 } });
// 15 Nisha's shock (MCU)
S3({ a: 1010, b: 1060, world: WC, name: "15 Nisha shock", subject: "nisha", line: ["baba", "nisha"], cam: (f) => sz(WC, f, "nisha", { size: "MCU", angle: 25 }), dof: { focus: "nisha", px: 6 } });

// ---------------------------------------------------------------- GODOWN YARD
S3({ a: 1061, b: 1140, world: WY, name: "16 wide yard", subject: "kabir", dissolve: 14, cam: (f, t) => CAM3.move(CAM3.around([0, -40, 80], 20, 820, 320, 26, 60), CAM3.around([0, -40, 80], 32, 760, 300, 26, 70), t, 79) });
S3({ a: 1141, b: 1180, world: WY, name: "17 grabs bottle", cam: (f) => CAM3.insert(WY, f, "bottle", { yaw: 120, elev: 15, fill: 60, mm: 40 }), dof: { focus: "bottle", px: 5 } });
S3({ a: 1181, b: 1260, world: WY, name: "18 pour + sleepers", subject: "kabir", cam: (f) => CAM3.fixed([360, -360, 125], [40, -40, 70], 22), dof: { focus: "kabir", px: 3 } });

// ---------------------------------------------------------------- DAWN TRAIL to the fort
S3({ a: 1261, b: 1360, world: WP, name: "19 walks to the fort", subject: "baba", dissolve: 16, cam: (f, t) => CAM3.move(CAM3.fixed([60, -380, 140], [0, 600, 150], 28), CAM3.fixed([40, -330, 130], [0, 900, 170], 30), t, 99) });
// 20 ground camera at the footprints, tilting up the trail to the fort on its hill (the tilt-up Ranjit liked)
S3({ a: 1361, b: 1470, world: WP, name: "20 footprints tilt up", cam: (f, t) => CAM3.move(CAM3.fixed([10, 40, 22], [0, 120, 0], 26), CAM3.fixed([10, 40, 22], [140, 3000, 420], 26), t, 90), dof: { focus: [0, 140, 0], px: 0 } });
