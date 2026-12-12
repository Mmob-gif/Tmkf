// vehicles2.js - the bus, the auto-rickshaw, the motorbike and the bicycle: same rules as vehicles.js (glass you see through,
// a full interior, every seat registered with how to get to it, wheels that roll and steer, lamps that switch).
import * as THREE from "three";
import { KIT, rotPivot } from "./kit.js";
import { G, box, cyl, sphere, tube, lathe, extrude, roundRectPts, rectPts, torus, ellipsoid, loft } from "../core/geo.js";
import { toon, unlit, glass, canvasTex, FONT, MAT, shade } from "../core/mat.js";
import { D2R, clamp, lerp } from "../core/util.js";
import { faceGeo } from "./equipment.js";
import { wheel, seatMesh, lamp, steeringWheel, vehApply, vinit, addDoor, polyTube, quad, halfShell, plateTex, slab, sideFace, clipPoly } from "./vehicles.js";
const R2D = 180 / Math.PI;

// ---------------------------------------------------------------- STATE TRANSPORT BUS (2+2 seating, two folding doors)
KIT.def("bus", { label: "bus (state transport, 2+2, 41 seats)", size: [250, 1100, 325], place: "floor",
  states: { roll: 0, steer: 0, lights: false, brake: false, door1: 0, door2: 0, cabinLight: false },
  uses: ["doors door1 (front, left side) and door2 (rear, left side) fold inward", "seats: driver + s<row><A-D> (A,B left of the aisle, C,D right)", "drive (roll / steer)"],
  build(K, o) { const I = vinit(K), col = o.col || "#c8312b", top = o.top || "#eeeae0", stripe = o.stripe || "#f2c230", trim = "#1d1d20", gl = glass(MAT.glassTint, { opacity: 0.28 });
    const W = 250, hw = 125, yF = 550, yR = -550, zFl = 100, zWin0 = 176, zWin1 = 272, zRoof = 322, R = 50, zW = 50, fA = 400, rA = -230;
    const d1 = [262, 342], d2 = [-170, -92];
    const archAt = (yc) => { const a = []; for (let i = 0; i <= 14; i++) { const t = (i / 14) * Math.PI; a.push([yc + Math.cos(t) * 58, zW + Math.sin(t) * 58]); } return a; };
    const low = [[yR + 12, zWin0], [yF - 12, zWin0], [yF - 12, 38], [fA + 62, 38], ...archAt(fA), [fA - 62, 38], [rA + 62, 38], ...archAt(rA), [rA - 62, 38], [yR + 12, 38]];
    // sides below the windows: the right side is whole, the left has the two doorways
    K.m(slab(low, 5, 1), col, { at: [hw - 2.5, 0, 0] });
    for (const [a, b] of [[yR, d2[0]], [d2[1], d1[0]], [d1[1], yF]]) K.m(slab(clipPoly(low, 0, a, b), 5, 1), col, { at: [-hw + 2.5, 0, 0] });
    const sideTex = canvasTex(1024, 128, (x, w, h) => { x.fillStyle = col; x.fillRect(0, 0, w, h); x.fillStyle = stripe; x.fillRect(0, 0, w, h * 0.16); x.fillStyle = "#fff"; x.fillRect(0, h * 0.18, w, h * 0.06);
      x.fillStyle = "#fff"; x.font = `800 ${h * 0.4}px ${FONT}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(o.company || "राज्य परिवहन निगम", w * 0.5, h * 0.6); });
    K.m(sideFace(rectPts(-60, zWin0 - 70, 240, zWin0 - 2), 1), toon("#ffffff", { map: sideTex }), { at: [hw + 0.2, 0, 0] });
    K.m(sideFace(rectPts(-60, zWin0 - 70, 240, zWin0 - 2), -1), toon("#ffffff", { map: sideTex }), { at: [-hw - 0.2, 0, 0] });
    for (const s of [-1, 1]) K.m(box(6, L(yF, yR) - 20, 8, { r: 2 }), stripe, { at: [s * (hw - 1), 0, zWin0 + 2] });
    // window band: pillars + glass (left side broken by the doors), upper band, roof
    for (const s of [-1, 1]) { for (let y = yR + 20; y <= yF - 120; y += 104) { if (s < 0 && ((y > d1[0] - 4 && y < d1[1] + 4) || (y > d2[0] - 4 && y < d2[1] + 4))) continue; K.m(box(5, 9, zWin1 - zWin0), trim, { at: [s * (hw - 2), y, (zWin0 + zWin1) / 2] }); }
      const spans = s > 0 ? [[yR + 14, yF - 110]] : [[yR + 14, d2[0]], [d2[1], d1[0]], [d1[1], yF - 110]];
      for (const [a, b] of spans) { K.m(box(1, b - a, zWin1 - zWin0), gl, { at: [s * (hw - 2), (a + b) / 2, (zWin0 + zWin1) / 2] }); }
      K.m(box(6, L(yF, yR) - 24, zRoof - zWin1 - 10, { r: 2 }), top, { at: [s * (hw - 2.5), 0, (zWin1 + zRoof - 10) / 2] }); }
    K.m(box(W, L(yF, yR) - 6, 22, { r: 10 }), top, { at: [0, 0, zRoof - 11] }); K.m(box(W - 12, L(yF, yR) - 30, 2), "#d9d4c6", { at: [0, 0, zRoof - 23] });
    for (const x of [-30, 30]) K.m(box(60, 70, 8, { r: 3 }), shade(top, -0.1), { at: [x * 2, x * 4, zRoof + 2] }); // roof hatches
    // front: lower face, big windscreen in two panes, destination board, lamps, bumper, plate, wipers
    K.m(box(W, 14, zWin0 - 38 + 10, { r: 8 }), col, { at: [0, yF - 7, (38 + zWin0 + 10) / 2] });
    for (const s of [-1, 1]) { const a = [s * 2, yF - 4, zWin0 + 12], b = [s * (hw - 6), yF - 4, zWin0 + 12], c = [s * (hw - 6), yF - 14, 292], d = [s * 2, yF - 14, 292]; K.m(quad(a, b, c, d), gl); K.m(polyTube([a, b, c, d], 2, true), trim); }
    for (const s of [-1, 1]) K.m(box(8, 14, 300 - zWin0, { r: 2 }), top, { at: [s * (hw - 3), yF - 9, (300 + zWin0) / 2] });
    K.m(box(W, 18, 26, { r: 6 }), top, { at: [0, yF - 12, 308] });
    const dest = canvasTex(512, 64, (x, w, h) => { x.fillStyle = "#111"; x.fillRect(0, 0, w, h); x.fillStyle = "#ffb23a"; x.font = `800 ${h * 0.62}px ${FONT}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(o.route || "दिल्ली — जयपुर", w / 2, h * 0.56); });
    K.m(faceGeo(rectPts(-90, -10, 90, 10), "front"), unlit("#ffffff", { map: dest }), { at: [0, yF - 2.6, 306] });
    K.m(box(W + 6, 16, 26, { r: 6 }), "#2a2b2e", { at: [0, yF + 2, 56] }); K.m(box(110, 3, 30, { r: 3 }), "#1b1c1f", { at: [0, yF + 0.5, 104] });
    for (const s of [-1, 1]) { K.m(box(40, 6, 22, { r: 5 }), "#2a2c30", { at: [s * 92, yF + 0.5, 104] }); lamp(K, "head", box(34, 6, 16, { r: 5 }), "#fffbe2", "#cfe3ee", { at: [s * 92, yF + 2.4, 104] }); }
    const plate = o.plate || "RJ 14 PA 1234"; K.m(faceGeo(rectPts(-30, -7.5, 30, 7.5), "front"), toon("#ffffff", { map: plateTex(plate) }), { at: [0, yF + 10.4, 56] });
    for (const s of [-1, 1]) K.m(tube([[s * 10, yF - 3, zWin0 + 16], [s * (hw - 30), yF - 6, zWin0 + 70]], 0.9, { rseg: 4 }), trim);
    for (const s of [-1, 1]) { K.m(tube([[s * (hw - 2), yF - 20, 262], [s * (hw + 26), yF + 12, 262], [s * (hw + 30), yF + 14, 236]], 1.3, { rseg: 6 }), trim); K.m(box(6, 20, 34, { r: 3 }), trim, { at: [s * (hw + 30), yF + 14, 220] }); }
    // rear wall with its window, lamps, plate, ladder
    K.m(box(W, 12, zRoof - 38 - 12, { r: 8 }), col, { at: [0, yR + 6, (38 + zRoof - 12) / 2] }); K.m(box(W - 40, 1, 80), gl, { at: [0, yR - 0.6, 225] });
    for (const s of [-1, 1]) lamp(K, "tail", box(16, 4, 40, { r: 3 }), "#ff4a3a", "#a3201b", { at: [s * (hw - 14), yR - 1.5, 110] });
    K.m(faceGeo(rectPts(-30, -7.5, 30, 7.5), "back"), toon("#ffffff", { map: plateTex(plate) }), { at: [0, yR - 1.4, 80] }); K.m(box(W + 4, 14, 22, { r: 6 }), "#2a2b2e", { at: [0, yR - 3, 52] });
    for (const x of [-hw + 22, -hw + 52]) K.m(box(3, 3, 170), "#888", { at: [x, yR - 9, 220] }); for (let z = 150; z < 310; z += 26) K.m(box(32, 3, 3), "#888", { at: [-hw + 37, yR - 9, z] });
    // floor, wheel wells, the doors (two leaves each, folding inward) with steps
    K.m(box(W - 8, L(yF, yR) - 26, 6), "#4a4c50", { at: [0, 0, zFl - 3] }); K.m(box(W - 10, L(yF, yR) - 30, 60), "#1a1a1c", { at: [0, 0, 64] });
    for (const yc of [fA, rA]) K.m(box(W - 60, 128, 64, { r: 3 }), "#141416", { at: [0, yc, 76] });
    for (const [key, [a, b]] of [["door1", d1], ["door2", d2]]) { const lw = (b - a) / 2 - 0.6;
      for (const [hy, dir, sign] of [[b, -1, 1], [a, 1, -1]]) { const id = key + (dir < 0 ? "a" : "b"), pv = K.pivot(id, [-hw + 3, hy, 0], "z");
        K.m(box(3, lw, 128, { r: 1 }), col, { at: [0, dir * lw / 2, 46 + 64], parent: pv }); K.m(box(1, lw - 8, 100), gl, { at: [0, dir * lw / 2, 230], parent: pv });
        K.m(polyTube([[0, dir * 2, 180], [0, dir * (lw - 2), 180], [0, dir * (lw - 2), 282], [0, dir * 2, 282]], 2, true), trim, { parent: pv });
        I.doors.push({ id, key, sign, max: 84 }); }
      for (const [z, dx] of [[62, 0], [82, 22]]) K.m(box(48 - dx, b - a - 6, 5, { r: 1 }), "#5a5c60", { at: [-hw + 30 + dx / 2, (a + b) / 2, z] });
      K.anchor(key + "Out", { at: [-hw - 55, (a + b) / 2, 0], yaw: 90 }); K.anchor(key + "In", { at: [-hw + 70, (a + b) / 2, zFl], yaw: key === "door1" ? 0 : 180 }); }
    // interior: driver's place (front right), 2+2 rows, ceiling rails
    K.m(box(W - 20, 40, 30, { r: 6 }), "#3a3b3f", { at: [0, yF - 34, 160] }); steeringWheel(K, [85, yF - 70, 178], 26, 40); I.steerRatio = 22;
    seatMesh(K, [85, yF - 112, zFl + 50], 50, 48, { recline: 12, head: true, col: "#2e3034", base: 38 }); K.seat({ id: "driver", at: [85, yF - 116, zFl + 50], yaw: 0, h: zFl + 50, floor: zFl, door: "door1", driver: true });
    K.m(box(4, 60, 90), "#c9ccd0", { at: [40, yF - 150, zFl + 45] });
    const seatCol = o.seatCol || "#3a5a8c"; let row = 0;
    for (let y = yF - 210; y > yR + 60; y -= 76, row++) for (const [x, letter] of [[-94, "A"], [-48, "B"], [48, "C"], [94, "D"]]) {
      if (x < 0 && ((y > d1[0] - 40 && y < d1[1] + 30) || (y > d2[0] - 40 && y < d2[1] + 30))) continue;
      seatMesh(K, [x, y, zFl + 44], 44, 44, { recline: 12, head: false, backH: 62, col: seatCol, base: 32 }); K.seat({ id: "s" + (row + 1) + letter, at: [x, y - 4, zFl + 44], yaw: 0, h: zFl + 44, floor: zFl, door: y > 0 ? "door1" : "door2" }); }
    for (const x of [-26, 26]) K.m(tube([[x, yF - 160, zRoof - 34], [x, yR + 40, zRoof - 34]], 1.4, { rseg: 6, step: 40 }), "#c9ccd0");
    for (let y = yF - 200; y > yR + 60; y -= 152) for (const x of [-26, 26]) K.m(box(1.6, 1.6, 28), "#c9ccd0", { at: [x, y, zRoof - 48] });
    for (let i = 0; i < 4; i++) lamp(K, "inside", box(90, 6, 2, { r: 1 }), "#fffbe8", "#e6e3da", { at: [0, yF - 150 - i * 240, zRoof - 25] });
    for (const [nm, x, y, st, dual] of [["wheelFR", 101, fA, 1, 0], ["wheelFL", -101, fA, 1, 0], ["wheelRR", 104, rA, 0, 1], ["wheelRL", -104, rA, 0, 1]]) wheel(K, nm, [x, y, zW], R, 26, { steers: !!st, dual: !!dual, nuts: 8, rim: "#c9ccd0" });
    K.anchor("roofTop", { at: [0, 0, zRoof + 1], size: [W - 20, 1000] });
    for (const s of [-1, 1]) K.box([s * (hw - 2.5), 0, (38 + zRoof) / 2], [2.5, 548, (zRoof - 38) / 2]); K.box([0, 0, zRoof - 11], [hw, 548, 11]); K.box([0, 0, 64], [hw, 548, 36]);
    K.box([0, yF - 7, 120], [hw, 7, 82]); K.box([0, yR + 6, 170], [hw, 6, 132]); },
  apply: vehApply });
const L = (a, b) => a - b;

// ---------------------------------------------------------------- AUTO-RICKSHAW (Bajaj RE style three-wheeler: CNG green body, yellow canvas hood)
// Real layout (Bajaj RE: ~263 cm long, 130 wide, 170 high, 200 wheelbase): a NARROW tapered sheet-metal nose over ONE front wheel
// (leading-link fork + front mudguard under the nose), headlamp on the nose face, tall near-upright windscreen with a wiper,
// handlebar steering (twist-grip throttle / gear) behind a small dash, driver alone in front, a 3-seat bench over the rear axle,
// the engine in a rounded rear body between the two rear wheels, a canvas hood on a tube frame with roll-up side curtains.
// a rounded-rect cross-section in the x-z plane at y (hw half width, zb..zt, rt / rb corner radii), as a ring for loft()
function rrRing(y, hw, zb, zt, rt = 6, rb = 4, n = 4) {
  const out = [], h = zt - zb; rt = Math.max(0.3, Math.min(rt, hw, h / 2)); rb = Math.max(0.3, Math.min(rb, hw, h / 2));
  const arc = (cx, cz, r, a0, a1) => { for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; out.push([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]); } };
  arc(hw - rb, zb + rb, rb, -Math.PI / 2, 0); arc(hw - rt, zt - rt, rt, 0, Math.PI / 2); arc(-hw + rt, zt - rt, rt, Math.PI / 2, Math.PI); arc(-hw + rb, zb + rb, rb, Math.PI, Math.PI * 1.5);
  return out;
}
const shell = (secs, o = {}) => loft(secs.map((s) => rrRing(...s)), { cap0: o.cap0 !== false, cap1: o.cap1 !== false });
const autoDecal = (txt, bg, fg) => canvasTex(256, 64, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `800 38px ${FONT}`; x.fillText(txt, w / 2, h * 0.55); });
KIT.def("auto", { label: "auto-rickshaw (3 passengers)", size: [134, 262, 180], place: "floor", states: { roll: 0, steer: 0, lights: false, brake: false },
  uses: ["no doors: passengers step in from the left (anchor outL) or right (outR), the driver from the right (outDriver)", "seats driver, p1 p2 p3 (rear bench)", "steer turns the handlebar and the front wheel together"],
  build(K, o) { const I = vinit(K), col = o.col || "#2e8a3e", hood = o.hood || "#f2c230", trim = "#1d1d20", metal = "#c9ced3", gl = glass(MAT.glassTint, { opacity: 0.26 });
    const dbl = (c) => toon(c, { side: "double" }), SPLIT = 94;
    // ---- NOSE (front cowl): narrow beak at the front, widening back to the cabin; green below the crease, yellow above
    const noseLo = [[129, 16, 60, SPLIT, 2, 8], [128, 22, 54, SPLIT, 2, 9], [124, 30, 48, SPLIT, 2, 9], [114, 38, 46, SPLIT, 2, 8], [98, 45, 46, SPLIT, 2, 8], [80, 51, 44, SPLIT, 2, 7], [62, 55, 41, SPLIT, 2, 6], [50, 55, 40, SPLIT, 2, 6]];
    const noseHi = [[129, 16, SPLIT, 100, 8, 2], [127.5, 22, SPLIT, 106, 10, 2], [123, 30, SPLIT, 111, 12, 2], [114, 38, SPLIT, 114, 12, 2], [98, 45, SPLIT, 116, 10, 2], [80, 51, SPLIT, 117, 8, 2], [62, 55, SPLIT, 117, 6, 2], [50, 55, SPLIT, 117, 6, 2]];
    K.m(shell(noseLo), dbl(col), { name: "noseLo" }); K.m(shell(noseHi), dbl(hood), { name: "noseHi" });
    K.m(tube(noseLo.map((s) => [s[1] + 0.6, s[0], SPLIT]), 0.9, { rseg: 5 }), metal); K.m(tube(noseLo.map((s) => [-s[1] - 0.6, s[0], SPLIT]), 0.9, { rseg: 5 }), metal); // chrome crease strips
    // nose face: chrome-ringed round headlamp, horn grille, number plate, indicator pods on the shoulders
    K.m(lathe([[0.01, -3], [9.4, -2], [10.4, 1.4], [9.6, 3]], 24), metal, { at: [0, 128, 84], pitch: 90 });
    lamp(K, "head", cyl(8.4, 8.4, 1.4, { seg: 24 }).rotateX(Math.PI / 2), "#fffbe2", "#cfe3ee", { at: [0, 131.4, 84] });
    for (let i = 0; i < 4; i++) K.m(box(18, 1, 1.2, { r: 0.4 }), "#2a2b2e", { at: [0, 129.6, 68 - i * 2.6] });
    const plateF = o.plate || "DL 1R 2468"; K.m(faceGeo(rectPts(-15, -5, 15, 5), "front"), toon("#ffffff", { map: plateTex(plateF, { bg: "#f2c230" }) }), { at: [0, 129.4, 54] });
    for (const s of [-1, 1]) { K.m(box(5, 7, 5, { r: 2 }), "#2a2b2e", { at: [s * 31, 118, 108] }); lamp(K, "ind", box(5.4, 3, 4.2, { r: 1.5 }), "#ffb02e", "#f0a531", { at: [s * 31, 122, 108] });
      K.m(tube([[s * 40, 104, 114], [s * 52, 98, 126], [s * 58, 98, 132]], 0.7, { rseg: 5 }), trim); K.m(ellipsoid(6, 1.6, 4.5, { seg: 14 }), "#202124", { at: [s * 58, 98, 134] }); K.m(ellipsoid(5.2, 0.4, 3.8, { seg: 14 }), unlit("#b8c6cf"), { at: [s * 58, 99.6, 134] }); }
    // leg shield closing the back of the nose (driver's knees side), dash shelf, speedometer, ignition
    K.m(box(108, 2, 74, { r: 1 }), "#2b2c30", { at: [0, 50, 79] }); K.m(box(100, 16, 3, { r: 1 }), "#2b2c30", { at: [0, 57, 117.5] });
    K.m(cyl(5.5, 5.5, 3, { seg: 18 }), "#202124", { at: [-14, 52, 112], pitch: 70 }); K.m(cyl(4.6, 4.6, 0.6, { seg: 18 }), unlit("#e8f2f6"), { at: [-14, 50.6, 112.8], pitch: 70 });
    // ---- WINDSCREEN: tall, near upright, black rubber frame, centre wiper; the hood frame starts at its top corners
    const ws = [[-52, 66, 118], [52, 66, 118], [50, 60, 166], [-50, 60, 166]];
    K.m(quad(ws[0], ws[1], ws[2], ws[3]), gl); K.m(polyTube(ws, 1.5, true), trim, { name: "wsFrame" });
    K.m(tube([[2, 65.2, 121], [-24, 63.4, 150]], 0.6, { rseg: 5 }), trim); K.m(tube([[2, 65, 121], [2, 63, 126]], 0.9, { rseg: 5 }), trim);
    // ---- FRONT WHEEL on a leading-link fork under the nose, with its own mudguard; steers with the handlebar
    const wf = wheel(K, "wheelF", [0, 100, 20], 20, 10, { nuts: 4, steers: true });
    K.m(new THREE.CylinderGeometry(24, 24, 13, 20, 1, true, -0.75, 2.6).rotateZ(Math.PI / 2), dbl(col), { parent: wf.steer });
    for (const s of [-1, 1]) { K.m(tube([[s * 8.5, 0, 0], [s * 8.5, -4, 14], [s * 8.5, -6, 30]], 1.9, { rseg: 8 }), trim, { parent: wf.steer }); }
    K.m(tube([[-8.5, -6, 30], [8.5, -6, 30]], 2.2, { rseg: 8 }), trim, { parent: wf.steer }); K.m(cyl(2.6, 2.6, 22, { seg: 10 }), trim, { at: [0, -6, 38], parent: wf.steer });
    K.m(tube([[-11, 4, 2], [-11, -4, 22]], 2.4, { rseg: 8 }), "#c23b2a", { parent: wf.steer }); // the red shock absorber spring cover
    // ---- HANDLEBAR: column out of the dash, wide bar, grips (right = throttle), levers, mirror stem
    const hb = K.pivot("handlebar", [0, 58, 0], "z");
    K.m(cyl(2.4, 2.4, 14, { seg: 10 }), trim, { at: [0, 0, 122], pitch: -14, parent: hb }); K.m(box(10, 6, 5, { r: 1.5 }), trim, { at: [0, -2, 128], parent: hb });
    K.m(tube([[-36, -14, 128], [-16, -6, 129], [16, -6, 129], [36, -14, 128]], 1.2, { rseg: 6 }), "#2a2b2e", { parent: hb });
    for (const s of [-1, 1]) { K.m(cyl(1.9, 1.9, 12, { seg: 10 }), "#111", { at: [s * 31, -12.5, 128.2], roll: 90, yaw: -s * 18, parent: hb });
      K.m(tube([[s * 24, -9, 129], [s * 30, -18, 127]], 0.5, { rseg: 4 }), metal, { parent: hb }); }
    K.grip("barR", { pivot: "handlebar", at: [31, -12.5, 130.6], into: [0, 0, -1], thumb: [-1, 0, 0], prim: { type: "cyl", c: [31, -12.5, 128.2], axis: [1, 0, 0], r: 1.9, h: 12 }, style: "power" });
    K.grip("barL", { pivot: "handlebar", at: [-31, -12.5, 130.6], into: [0, 0, -1], thumb: [1, 0, 0], prim: { type: "cyl", c: [-31, -12.5, 128.2], axis: [1, 0, 0], r: 1.9, h: 12 }, style: "power" });
    // ---- FLOOR (driver + passenger area), side sills
    K.m(box(112, 118, 5, { r: 1 }), "#4a4c50", { at: [0, -5, 36] }); for (let i = 0; i < 9; i++) K.m(box(100, 1.2, 0.8), "#3a3c40", { at: [0, -60 + i * 12, 38.8] });
    for (const s of [-1, 1]) K.m(box(4, 118, 10, { r: 1.5 }), col, { at: [s * 56, -5, 38] });
    // ---- DRIVER seat (narrow, own backrest); the backrest panel is the passengers' front grab rail
    seatMesh(K, [0, 22, 74], 46, 34, { recline: 6, head: false, backH: 24, col: "#1f1f22", base: 30 }); K.seat({ id: "driver", at: [0, 20, 74], yaw: 0, h: 74, floor: 39, driver: true, out: "outDriver" });
    K.m(box(88, 3, 26, { r: 1.2 }), col, { at: [0, 2, 84] }); K.m(tube([[-46, 2, 98], [-46, 2, 110], [46, 2, 110], [46, 2, 98]], 1.3, { rseg: 6 }), metal);
    // ---- REAR BENCH over the engine box, for three
    K.m(box(116, 44, 20, { r: 2 }), col, { at: [0, -58, 52] });
    seatMesh(K, [0, -56, 72], 112, 42, { recline: 12, head: false, backH: 40, col: "#2b2b2e", base: 0 });
    for (const [id, x] of [["p1", 36], ["p2", 0], ["p3", -36]]) K.seat({ id, at: [x, -58, 72], yaw: 0, h: 72, floor: 39, out: "outL" });
    // ---- REAR BODY (engine compartment): rounded, green with a yellow top band; tail lamps, plate, CNG decal, exhaust
    const rLo = [[-80, 61, 42, 88, 2, 5], [-112, 61, 42, 88, 2, 7], [-124, 59, 45, 88, 2, 10], [-130, 55, 50, 88, 2, 12], [-132.5, 49, 56, 88, 2, 12]];
    const rHi = [[-80, 61, 88, 104, 4, 2], [-112, 61, 88, 104, 8, 2], [-124, 59, 88, 102, 10, 2], [-130, 55, 88, 99, 10, 2], [-132.5, 49, 88, 96, 8, 2]];
    K.m(shell(rLo), dbl(col), { name: "rearLo" }); K.m(shell(rHi), dbl(hood), { name: "rearHi" });
    for (const s of [-1, 1]) { lamp(K, "tail", box(10, 3, 8, { r: 2 }), "#ff4a3a", "#a3201b", { at: [s * 38, -132.4, 76] }); lamp(K, "ind", box(5, 2.6, 4, { r: 1.4 }), "#ffb02e", "#f0a531", { at: [s * 38, -132.2, 68] }); }
    K.m(faceGeo(rectPts(-20, -6, 20, 6), "back"), toon("#ffffff", { map: plateTex(o.plate || "DL 1R 2468", { bg: "#f2c230" }) }), { at: [0, -133.8, 70] });
    K.m(faceGeo(rectPts(-12, -3.5, 12, 3.5), "back"), toon("#ffffff", { map: autoDecal("CNG", "#2e8a3e", "#ffffff") }), { at: [-26, -133.6, 92] });
    K.m(cyl(2.4, 2.4, 30, { seg: 10 }), "#3a3b3e", { at: [26, -118, 30], pitch: 90 }); K.m(box(34, 40, 14, { r: 2 }), "#3b3d41", { at: [-6, -100, 32] }); // exhaust, engine sump
    for (const s of [-1, 1]) { const w = wheel(K, s > 0 ? "wheelRR" : "wheelRL", [s * 53, -90, 20], 20, 10, { nuts: 4 }); K.m(halfShell(24, 13), dbl(trim), { at: [s * 53, -90, 20] }); }
    // ---- HOOD: tube frame, canvas roof (front visor over the windscreen, crowned, sloping down at the back), rear window, roll-up side curtains
    for (const s of [-1, 1]) { K.m(tube([[s * 50, 60, 166], [s * 60, 62, 172]], 1.6, { rseg: 6 }), trim);
      K.m(tube([[s * 60, -30, 40], [s * 60, -30, 174]], 1.6, { rseg: 6 }), metal); K.m(tube([[s * 60, -30, 112], [s * 60, -86, 112]], 1.3, { rseg: 6 }), metal); // entry pole + side grab rail
      K.m(tube([[s * 60, -112, 104], [s * 61, -106, 170]], 1.6, { rseg: 6 }), trim);
      K.m(cyl(3.4, 3.4, 140, { seg: 12 }), shade(hood, -0.12), { at: [s * 64, -30, 168], pitch: 90 }); for (const y of [-80, 20]) K.m(box(1.4, 2, 9), trim, { at: [s * 65.6, y, 168] });
      K.m(box(1.2, 178, 9, { r: 0.4 }), dbl(hood), { at: [s * 66, -24, 174] }); }
    // the canvas: a crowned sheet swept along the side profile (visor over the windscreen, flat top, rounded drop to the rear body),
    // its side edges turned down into a valance; the rear panel carries a clear plastic window
    const prof = new THREE.CatmullRomCurve3([[76, 0, 171], [66, 0, 180], [0, 0, 183], [-62, 0, 181], [-104, 0, 172], [-124, 0, 154], [-131, 0, 128], [-131, 0, 96]].map((p) => new THREE.Vector3(p[1], p[0], p[2])), false, "catmullrom", 0.4);
    const rings = [], HW = 67, NS = 44;
    for (let i = 0; i <= NS; i++) { const t = i / NS, P = prof.getPointAt(t), Tg = prof.getTangentAt(t), ny = Tg.z, nz = -Tg.y, nl = Math.hypot(ny, nz) || 1, nY = ny / nl, nZ = nz / nl, r = [], off = (b) => [P.y + nY * b, P.z + nZ * b], valance = i < NS - 3 ? 10 : 2;
      r.push([-HW + 1, ...off(-valance)]); for (let j = 0; j <= 14; j++) { const x = -HW + (2 * HW * j) / 14, b = 5 * (1 - Math.pow(x / HW, 4)); r.push([x, ...off(b)]); } r.push([HW - 1, ...off(-valance)]);
      rings.push(r.map((q) => [q[0], q[1], q[2]])); }
    // the rear window is a real opening in the canvas filled with clear PVC sheet: see out from the bench, see in from behind
    const hg = loft(rings, { closedRing: false }), HP = hg.attributes.position, HI = hg.index.array, keep = [], win = [];
    for (let i = 0; i < HI.length; i += 6) { let cx = 0, cy = 0, cz = 0; for (let k = 0; k < 6; k++) { cx += HP.getX(HI[i + k]) / 6; cy += HP.getY(HI[i + k]) / 6; cz += HP.getZ(HI[i + k]) / 6; } // whole quads (6 indices), straight edges
      (cy < -118 && Math.abs(cx) < 34 && cz > 110 && cz < 146 ? win : keep).push(...HI.slice(i, i + 6)); }
    const cg = hg.clone(); cg.setIndex(keep); const wg = hg.clone(); wg.setIndex(win); wg.computeVertexNormals();
    K.m(cg, dbl(hood), { name: "hood" }); K.m(wg, glass(MAT.glassTint, { opacity: 0.18, side: "double" }), { name: "rearWindow" });
    { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const j of win) { x0 = Math.min(x0, HP.getX(j)); x1 = Math.max(x1, HP.getX(j)); z0 = Math.min(z0, HP.getZ(j)); z1 = Math.max(z1, HP.getZ(j)); }
      const yOn = (x, z) => { let best = null, bd = 1e9; for (let j = 0; j < HP.count; j++) { const d = Math.abs(HP.getX(j) - x) + Math.abs(HP.getZ(j) - z) + (HP.getY(j) > -110 ? 1e6 : 0); if (d < bd) { bd = d; best = HP.getY(j); } } return best - 0.6; };
      const fr = []; for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) fr.push([x, yOn(x, z), z]); K.m(polyTube(fr, 1.4, true), trim, { name: "rearWindowFrame" }); } K.m(box(136, 6, 3, { r: 1 }), trim, { at: [0, 70, 172] });
    for (const z of [178, 130]) { const tt = z > 150 ? 0.55 : 0.9; if (z < 150) continue; const P = prof.getPointAt(tt); K.m(box(130, 1.4, 1.4), trim, { at: [0, P.y + (z > 150 ? 0 : 2), P.z - 3] }); }
    K.anchor("outL", { at: [-110, -45, 0], yaw: 90 }); K.anchor("outR", { at: [110, -45, 0], yaw: -90 }); K.anchor("outDriver", { at: [100, 20, 0], yaw: -90 });
    K.box([0, 90, 80], [40, 40, 36]); K.box([0, -106, 72], [60, 26, 32]); K.box([0, -5, 36], [56, 60, 3]); K.box([0, -30, 177], [66, 100, 4]); K.box([0, -58, 52], [58, 22, 10]); },
  apply: vehApply });

// ---------------------------------------------------------------- MOTORBIKE (100-125 cc commuter)
function leanGroup(K) { const lean = G("lean"); for (const c of [...K.root.children]) lean.add(c); K.root.add(lean); K.inst.parts.lean = lean; return lean; }
KIT.def("motorbike", { label: "motorbike (commuter)", size: [72, 196, 118], place: "floor", states: { roll: 0, steer: 0, lights: false, brake: false, stand: "side", lean: 0 },
  uses: ["stand: side (parked, leans left on its side stand) | up (riding, upright; lean = deg into a turn)", "seats rider, pillion; footpegs anchors pegR/pegL, pillionPegR/L; grips barR/barL"],
  build(K, o) { const I = vinit(K), col = o.col || "#b3202a", trim = "#1b1b1e", chrome = "#cfd4d9";
    wheel(K, "wheelR", [0, -62, 30], 30, 9, { nuts: 0, rim: "#2a2b2e", hub: chrome });
    const hb = K.pivot("handlebar", [0, 46, 0], "z");
    // forks run from the axle up through the lower and upper yokes; the bar sits in two risers on the top yoke, the lamp in a nacelle between the legs
    for (const s of [-1, 1]) { K.m(tube([[s * 7, 1.4, 96], [s * 7, 18, 31]], 2.2, { rseg: 8 }), chrome, { parent: hb }); K.m(tube([[s * 7, 6.6, 75], [s * 7, 13, 50]], 2.9, { rseg: 8 }), "#2a2b2e", { parent: hb });
      K.m(cyl(1.8, 2.2, 6, { seg: 10 }), "#2a2b2e", { at: [s * 6, -0.5, 98.5], parent: hb }); }
    K.m(box(23, 9, 3, { r: 1.2 }), "#2a2b2e", { at: [0, 1, 95.5], parent: hb }); K.m(box(21, 8, 3, { r: 1.2 }), "#2a2b2e", { at: [0, 5.6, 79], parent: hb });
    K.m(ellipsoid(11.5, 9, 9.5, { seg: 18 }), col, { at: [0, 3, 90], parent: hb }); K.m(box(14, 3, 4, { r: 1 }), "#2a2b2e", { at: [0, 0.5, 100.5], parent: hb });
    K.m(box(24, 1.5, 10, { r: 1 }), "#2a2b2e", { at: [0, 12.2, 70], parent: hb }); K.m(faceGeo(rectPts(-11, -4, 11, 4), "front"), toon("#ffffff", { map: plateTex(o.plate || "UP 32 AB 1111") }), { at: [0, 13.1, 70], parent: hb });
    for (const s of [-1, 1]) K.m(tube([[s * 7, 7, 76], [s * 9, 11.6, 72]], 0.8, { rseg: 5 }), "#2a2b2e", { parent: hb });
    wheel(K, "wheelF", [0, 18, 30], 30, 9, { parent: hb, nuts: 0, rim: "#2a2b2e", hub: chrome });
    K.m(halfShell(33, 12), toon(col, { side: "double" }), { at: [0, 18, 30], roll: 0, parent: hb });
    K.m(tube([[-34, -6, 104], [-14, -1, 100], [14, -1, 100], [34, -6, 104]], 1.2, { rseg: 6 }), "#2a2b2e", { parent: hb });
    for (const s of [-1, 1]) { K.m(cyl(1.9, 1.9, 12, { seg: 10 }), "#111", { at: [s * 30, -5, 103.6], roll: 90, parent: hb });
      K.m(tube([[s * 22, -1, 101], [s * 28, -3, 124]], 0.6, { rseg: 5 }), "#2a2b2e", { parent: hb }); K.m(cyl(4.5, 4.5, 1, { seg: 16 }), "#2a2b2e", { at: [s * 28, -3, 126], pitch: 80, parent: hb });
      K.m(box(5, 3, 3, { r: 1 }), "#f0a531", { at: [s * 12, 10, 90], parent: hb }); }
    K.m(lathe([[0.01, -4], [7.6, -3], [8.6, 2], [8, 4]], 20), chrome, { at: [0, 8, 88], pitch: 90, parent: hb }); lamp(K, "head", cyl(7.2, 7.2, 1.2, { seg: 20 }).rotateX(Math.PI / 2), "#fffbe2", "#cfe3ee", { at: [0, 12.2, 88], parent: hb });
    K.m(cyl(5.5, 5.5, 5, { seg: 16 }), "#2a2b2e", { at: [0, 1, 101], pitch: 60, parent: hb }); K.m(cyl(4.4, 4.4, 0.6, { seg: 16 }), unlit("#e8f2f6"), { at: [0, -0.4, 103.4], pitch: 60, parent: hb });
    for (const s of [-1, 1]) K.grip(s > 0 ? "barR" : "barL", { pivot: "handlebar", at: [s * 30, -5, 106], into: [0, 0, -1], thumb: [-s, 0, 0], prim: { type: "cyl", c: [s * 30, -5, 103.6], axis: [1, 0, 0], r: 1.9, h: 12 }, style: "power" });
    // frame, tank, seat, side panels, engine, exhaust, chain guard, shocks, rear end
    K.m(tube([[0, 46, 92], [0, 30, 64], [0, 22, 42]], 2.6, { rseg: 8 }), trim); K.m(tube([[0, 44, 88], [0, 10, 74], [0, -20, 70], [0, -62, 78]], 2.2, { rseg: 8 }), trim);
    K.m(ellipsoid(14, 25, 10.5, { seg: 22 }), col, { at: [0, 18, 82], pitch: 8 }); for (const s of [-1, 1]) K.m(box(2, 12, 8, { r: 2 }), trim, { at: [s * 12, 6, 78] });
    K.m(box(26, 70, 8, { r: 4 }), "#1e1e21", { at: [0, -28, 81], pitch: -3 }); for (const s of [-1, 1]) K.m(box(3, 26, 14, { r: 3 }), col, { at: [s * 11, -14, 64] });
    K.m(box(22, 30, 24, { r: 4 }), "#5d6166", { at: [0, 8, 40] }); for (const s of [-1, 1]) K.m(cyl(9, 9, 2, { seg: 18 }), chrome, { at: [s * 11.5, 2, 36], roll: 90 });
    const cylg = G(); cylg.position.set(0, 26, 52); cylg.rotation.x = -32 * D2R; K.root.add(cylg); K.m(box(13, 13, 20, { r: 2 }), "#6a6e73", { parent: cylg }); for (let i = 0; i < 5; i++) K.m(box(17, 17, 1), "#7b7f84", { at: [0, 0, -8 + i * 4], parent: cylg });
    K.m(tube([[6, 32, 42], [9, 34, 28], [13, 14, 22], [15, -28, 30]], 2.2, { rseg: 8 }), chrome); K.m(cyl(4.4, 4.4, 40, { seg: 16 }), chrome, { at: [15.5, -46, 33], pitch: 90 + 6 }); K.m(cyl(3, 3, 1, { seg: 12 }), "#333", { at: [15.5, -66.2, 35], pitch: 96 });
    K.m(box(3, 62, 9, { r: 2 }), trim, { at: [-10, -30, 33] });
    for (const s of [-1, 1]) { K.m(tube([[s * 12, -54, 36], [s * 12, -40, 74]], 1.4, { rseg: 6 }), chrome); K.m(tube([[s * 12, -51, 44], [s * 12, -43, 66]], 2.6, { rseg: 8 }), "#2a2b2e"); }
    K.m(halfShell(33, 12), toon(trim, { side: "double" }), { at: [0, -62, 30] }); K.m(box(18, 20, 6, { r: 2 }), col, { at: [0, -76, 72] });
    lamp(K, "tail", box(10, 4, 6, { r: 2 }), "#ff4a3a", "#a3201b", { at: [0, -87, 72] }); const plate = o.plate || "UP 32 AB 1111";
    K.m(faceGeo(rectPts(-12, -5, 12, 5), "back"), toon("#ffffff", { map: plateTex(plate) }), { at: [0, -90, 60] }); K.m(tube([[-11, -40, 84], [-12, -66, 84], [12, -66, 84], [11, -40, 84]], 1, { rseg: 6 }), chrome);
    for (const [x, y, z, nm] of [[16, 4, 34, "pegR"], [-16, 4, 34, "pegL"], [16, -40, 42, "pillionPegR"], [-16, -40, 42, "pillionPegL"]]) { K.m(cyl(1.2, 1.2, 8, { seg: 8 }), "#2a2b2e", { at: [x, y, z], roll: 90 }); K.anchor(nm, { at: [x, y, z + 1.5] }); }
    const sd = K.pivot("sidestand", [-11, -2, 30], "y"); K.m(tube([[0, 0, 0], [-3, -2, -29]], 1, { rseg: 6 }), "#2a2b2e", { parent: sd });
    K.seat({ id: "rider", at: [0, -16, 85], yaw: 0, h: 85, floor: 0, astride: true, feet: ["pegR", "pegL"] }); K.seat({ id: "pillion", at: [0, -50, 86], yaw: 0, h: 86, floor: 0, astride: true, feet: ["pillionPegR", "pillionPegL"] });
    K.anchor("mountL", { at: [-55, -16, 0], yaw: 90 });
    leanGroup(K); K.box([0, 0, 60], [14, 90, 30]); },
  apply(K, st, f) { vehApply(K, st, f); const P = K.inst.parts, side = st.stand === "side"; P.lean.rotation.y = (side ? -9 : -(st.lean || 0)) * D2R; rotPivot(K.inst.pivots.sidestand, side ? 0 : -80); } });

// ---------------------------------------------------------------- BICYCLE (Indian roadster: rod brakes, carrier, bell, chain guard)
const spokeTex = () => canvasTex(256, 256, (x, w) => { x.clearRect(0, 0, w, w); x.strokeStyle = "#9aa0a6"; x.lineWidth = 1.6; for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2, b = a + (i % 2 ? 0.35 : -0.35);
  x.beginPath(); x.moveTo(w / 2 + Math.cos(b) * 8, w / 2 + Math.sin(b) * 8); x.lineTo(w / 2 + Math.cos(a) * 125, w / 2 + Math.sin(a) * 125); x.stroke(); } x.fillStyle = "#8a9096"; x.beginPath(); x.arc(w / 2, w / 2, 9, 0, 7); x.fill(); });
function cycleWheel(K, name, at, R, parent, steers) {
  const steer = K.pivot(name + "Steer", at, "z", parent), spin = K.pivot(name, [0, 0, 0], "x", steer);
  K.m(torus(R, 1.9, { ts: 48, rs: 8 }), "#1f1f22", { roll: 90, parent: spin }); K.m(torus(R - 2.2, 0.7, { ts: 48, rs: 6 }), "#c9ced3", { roll: 90, parent: spin });
  const sp = new THREE.Mesh(new THREE.CircleGeometry(R - 2.4, 40).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ map: spokeTex(), alphaTest: 0.4, side: THREE.DoubleSide })); spin.add(sp);
  K.m(cyl(2, 2, 9, { seg: 12 }), "#b9bfc5", { roll: 90, parent: spin }); const W = { name, steer, spin, R, steers: !!steers }; K.inst.wheels.push(W); return W;
}
KIT.def("bicycle", { label: "bicycle (roadster)", size: [60, 186, 110], place: "floor", states: { roll: 0, steer: 0, stand: "down", lean: 0 },
  uses: ["stand down (parked upright) | up (riding)", "seats rider (saddle), carrier (sit astride the rear rack)", "pedals turn with roll; grips barR/barL; pedal anchors pedalR/pedalL"],
  build(K, o) { const I = vinit(K), col = o.col || "#18181b", chrome = "#c9ced3", r = 1.5;
    const BB = [0, 0, 30], S = [0, -16, 88], H1 = [0, 40, 97], H0 = [0, 43, 84], A = [0, -55, 35];
    cycleWheel(K, "wheelR", A, 35);
    const fr = (a, b, rr = r) => K.m(tube([a, b], rr, { rseg: 8 }), col);
    fr(H1, S); fr([0, 42, 90], [0, -14, 80]); fr(H0, BB, 1.7); fr(S, BB, 1.6);
    for (const s of [-1, 1]) { fr([s * 3, 0, 30], [s * 5.5, -55, 35], 1.1); fr([s * 2, -16, 86], [s * 5.5, -55, 35], 1.1); }
    K.m(tube([[0, -16, 86], [0, -18, 96]], 1.2, { rseg: 8 }), chrome);
    const hb = K.pivot("handlebar", [0, 42, 0], "z");
    for (const s of [-1, 1]) K.m(tube([[s * 4, 0, 84], [s * 4, 8, 58], [s * 4.5, 15, 35]], 1.3, { rseg: 6 }), col, { parent: hb });
    cycleWheel(K, "wheelF", [0, 15, 35], 35, hb, true);
    K.m(tube([[0, -1, 97], [0, -3, 106]], 1.2, { rseg: 6 }), chrome, { parent: hb });
    K.m(tube([[-26, -20, 103], [-20, -8, 106], [-6, -3, 106], [6, -3, 106], [20, -8, 106], [26, -20, 103]], 1.1, { rseg: 6 }), chrome, { parent: hb });
    for (const s of [-1, 1]) K.m(cyl(1.7, 1.7, 11, { seg: 10 }), "#2b2b2e", { at: [s * 26, -24, 103], pitch: 90, roll: 0, parent: hb });
    K.m(sphere(2.6, { seg: 10, thL: Math.PI / 2 }), chrome, { at: [14, -6, 107], parent: hb });
    for (const s of [-1, 1]) K.grip(s > 0 ? "barR" : "barL", { pivot: "handlebar", at: [s * 26, -24, 105], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "cyl", c: [s * 26, -24, 103], axis: [0, 1, 0], r: 1.7, h: 11 }, style: "power" });
    const mg = (c, p) => { const pts = []; for (let i = 0; i <= 12; i++) { const a = (lerp(20, 160, i / 12)) * D2R; pts.push([0, c[1] + Math.cos(a) * 39, c[2] + Math.sin(a) * 39]); } K.m(tube(pts, 2, { rseg: 6, flat: 0.4 }), col, p ? { parent: p } : {}); };
    mg(A); mg([0, 15, 35], hb);
    K.m(ellipsoid(10, 14, 3.4, { seg: 18 }), "#3a2a1f", { at: [0, -19, 99] }); for (const s of [-1, 1]) K.m(cyl(1.4, 1.4, 6, { seg: 8 }), chrome, { at: [s * 5, -26, 95] });
    for (const s of [-1, 1]) { K.m(tube([[s * 8, -20, 84], [s * 8, -82, 84]], 0.9, { rseg: 6 }), chrome); K.m(tube([[s * 8, -78, 84], [s * 6, -56, 37]], 0.9, { rseg: 6 }), chrome); }
    for (const y of [-24, -42, -60, -80]) K.m(tube([[-8, y, 84], [8, y, 84]], 0.8, { rseg: 6 }), chrome);
    K.m(torus(9, 1, { ts: 28, rs: 6 }), "#8a9096", { at: [7, 0, 30], roll: 90 });
    K.m(extrude([[8, 24], [-56, 30], [-58, 40], [8, 40]], 1.2, { plane: "yz" }), col, { at: [9.5, 0, 0] });
    const ck = K.pivot("crank", BB, "x"); K.m(box(1.4, 3, 17, { r: 0.6 }), chrome, { at: [10, 0, -8.5], parent: ck }); K.m(box(1.4, 3, 17, { r: 0.6 }), chrome, { at: [-10, 0, 8.5], parent: ck });
    K.m(box(9, 4, 2, { r: 0.6 }), "#2a2b2e", { at: [15, 0, -17], parent: ck, name: "pedalRm" }); K.m(box(9, 4, 2, { r: 0.6 }), "#2a2b2e", { at: [-15, 0, 17], parent: ck, name: "pedalLm" });
    K.anchor("pedalR", { pivot: "crank", at: [15, 0, -16] }); K.anchor("pedalL", { pivot: "crank", at: [-15, 0, 18] });
    const sd = K.pivot("stand", [0, -55, 35], "x"); for (const s of [-1, 1]) K.m(tube([[s * 6, 0, 0], [s * 7, -4, -34]], 0.9, { rseg: 6 }), chrome, { parent: sd }); K.m(tube([[-7, -4, -34], [7, -4, -34]], 0.9, { rseg: 6 }), chrome, { parent: sd });
    K.seat({ id: "rider", at: [0, -19, 102], yaw: 0, h: 102, floor: 0, astride: true, feet: ["pedalR", "pedalL"] }); K.seat({ id: "carrier", at: [0, -52, 86], yaw: 0, h: 86, floor: 0, astride: true });
    K.anchor("mountL", { at: [-45, -10, 0], yaw: 90 }); leanGroup(K); K.box([0, 0, 60], [8, 92, 40]); },
  apply(K, st, f) { vehApply(K, st, f); const I = K.inst; rotPivot(I.pivots.crank, -((st.roll || 0) / 35) * R2D * 0.45 + (st.pedal || 0));
    for (const nm of ["pedalRm", "pedalLm"]) I.parts[nm].rotation.x = -I.pivots.crank.rotation.x; // pedals stay level
    rotPivot(I.pivots.stand, st.stand === "up" ? -100 : 0); I.parts.lean.rotation.y = -(st.lean || 0) * D2R; } });
