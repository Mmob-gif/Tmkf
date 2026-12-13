// kits/medical.js - THE MEDICAL KIT: everything a clinic, a hospital ward, an ambulance or a doctor's desk has, in real centimetres,
// recognisable from every side and usable (grips for hands, seats / beds to lie on, states that move or show something):
//   furniture   examBed (back rest up/down), hospitalBed (back, knee, rails, wheels), stretcher, wheelchair (wheels roll),
//               stepStool, privacyScreen (fold), medCabinet (glass doors), instrumentTrolley, bedsideLocker
//   machines    ivStand (bag / glass bottle, level, drip), oxygenCylinder (trolley, regulator, flow, humidifier, mask),
//               patientMonitor (ECG trace, HR / SpO2 / BP that animate), bpApparatus (mercury, lid, cuff, bulb),
//               bpDigital, weighScale (dial + height rod), examLamp (on), nebulizer, xrayViewer (on, film), eyeChart
//   waste       bioBins (yellow / red / blue / black, pedal lids), sharpsBox
//   in the hand thermometer (shows temp), oximeter (finger clip, SpO2 / pulse), syringe (plunger), vial, ampoule,
//               tabletStrip (tablets pressed out), syrup (bottle + cup), cottonRoll, bandageRoll, gauze, scissors, forceps,
//               kidneyTray, injectionTray, glovesBox, maskBox, sanitizer, glucometer, otoscope, torch, tongueDepressor,
//               rxPad (prescription pad), reflexHammer, tourniquet
// Front is +y, up is +z, the origin is the floor / surface point under the centre (KIT conventions, kits/kit.js).
import * as THREE from "three";
import { KIT, rotPivot } from "./kit.js";
import { G, box, cyl, sphere, tube, lathe, extrude, roundRectPts, rectPts, merge, torus, capsule, ellipsoid } from "../core/geo.js";
import { toon, unlit, glass, canvasTex, redraw, FONT, MAT } from "../core/mat.js";
import { V, D2R, clamp, lerp, rng, shade } from "../core/util.js";

const STEEL = MAT.steel, CHROME = MAT.chrome, CREAM = "#e9e4d6", BLUEGREY = "#6c7f92", RUB = MAT.rubber;
// a castor wheel (fork + wheel) at a point on the floor
function castor(K, at, r = 5, parent) { K.m(cyl(r, r, r * 0.55, { seg: 16 }).rotateY(Math.PI / 2), RUB, { at: [at[0], at[1], r], parent }); K.m(box(r * 0.8, r * 1.3, r * 1.3), STEEL, { at: [at[0], at[1] - r * 0.25, r * 1.55], parent }); K.m(cyl(r * 0.3, r * 0.3, 3, { seg: 8 }), STEEL, { at: [at[0], at[1], r * 2.4 + 1], parent }); }
// a steel tube between two points
const rod = (K, a, b, r = 1.2, col = STEEL, parent) => K.m(tube([a, V.lerp(a, b, 0.5), b], r, { rseg: 10 }), col, { parent });
// an LCD / screen texture redrawn by states
function screen(K, name, w, h, draw, at, o = {}) { const tex = canvasTex(Math.round(w * 16), Math.round(h * 16), (x, W, H) => { x.fillStyle = "#0b120f"; x.fillRect(0, 0, W, H); });
  const geo = new THREE.PlaneGeometry(w, h); if (!o.flat) geo.rotateX(Math.PI / 2).rotateZ(Math.PI); // faces +y, text upright (flat: faces up, top toward +y)
  const m = K.m(geo, unlit("#ffffff", { map: tex }), { at, name, parent: o.parent, yaw: o.yaw, pitch: o.pitch }); K.inst[name + "Tex"] = tex; K.inst[name + "Draw"] = draw; return m; }
const lcd = (K, name, st, f) => { const t = K.inst[name + "Tex"], d = K.inst[name + "Draw"]; const key = JSON.stringify(st) + "|" + Math.floor(f / 2); if (t.userData.k === key) return; t.userData.k = key; redraw(t, (x, w, h) => d(x, w, h, st, f)); };
const label = (w, h, draw) => canvasTex(w, h, draw);
// printed labels / charts: a plane facing the front (+y, text upright), up (+z, top toward +y) or down (-z)
const facePl = (w, h) => new THREE.PlaneGeometry(w, h).rotateX(Math.PI / 2).rotateZ(Math.PI);
const upPl = (w, h) => new THREE.PlaneGeometry(w, h), downPl = (w, h) => new THREE.PlaneGeometry(w, h).rotateX(Math.PI);

// ================================================================ FURNITURE
// examination couch (doctor's table): powder-coated frame, padded top in two parts, the back rest lifts, a paper roll at the head
KIT.def("examBed", { label: "examination couch (back rest lifts, paper roll)", size: [62, 186, 72], place: "floor", states: { back: 0.3, paper: true },
  build(K, o) { const W = 62, L = 186, H = 72, pad = o.col || "#2f5f7a", fr = o.frame || CREAM;
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { K.m(box(4, 4, H - 8, { r: 0.6 }), fr, { at: [x * (W / 2 - 4), y * (L / 2 - 6), (H - 8) / 2] }); K.m(box(5, 5, 1.5, { r: 0.5 }), RUB, { at: [x * (W / 2 - 4), y * (L / 2 - 6), 0.75] }); }
    for (const z of [12, H - 9]) { for (const x of [-1, 1]) K.m(box(3, L - 10, 3, { r: 0.5 }), fr, { at: [x * (W / 2 - 4), 0, z] }); for (const y of [-1, 1]) K.m(box(W - 8, 3, 3, { r: 0.5 }), fr, { at: [0, y * (L / 2 - 6), z] }); }
    K.m(box(W - 10, L - 14, 1.2, { r: 0.3 }), shade(fr, -0.15), { at: [0, 0, 13.6] }); // the low shelf
    const Lb = 62, Lf = L - Lb; K.m(box(W, Lf, 7, { r: 2.5 }), pad, { at: [0, -L / 2 + Lf / 2, H - 3.5], name: "pad" });
    const bk = K.pivot("back", [0, L / 2 - Lb, H - 3.5], "x"); K.m(box(W, Lb, 7, { r: 2.5 }), pad, { at: [0, Lb / 2, 0], parent: bk, name: "backPad" });
    // paper roll on a bracket at the head, the sheet over the couch
    K.m(cyl(5, 5, W - 6, { seg: 18 }).rotateY(Math.PI / 2), MAT.paper, { at: [0, L / 2 + 5, H - 9], name: "roll" }); for (const x of [-1, 1]) K.m(box(1, 8, 10), fr, { at: [x * (W / 2 - 2), L / 2 + 3, H - 7] });
    K.m(box(W - 12, Lf, 0.3, { r: 0 }), toon(MAT.paper, { polyOffset: 1 }), { at: [0, -L / 2 + Lf / 2, H + 0.2], name: "paper" }); K.m(box(W - 12, Lb, 0.3, { r: 0 }), toon(MAT.paper, { polyOffset: 1 }), { at: [0, Lb / 2, 3.7], parent: bk, name: "paperB" });
    K.anchor("top", { at: [0, -20, H], size: [W - 10, Lf - 10] }); K.anchor("head", { at: [0, L / 2 - 20, H + 8] }); K.seat({ id: "edge", at: [W / 2 - 16, -20, H], yaw: 90, h: H });
    K.box([0, 0, H / 2], [W / 2, L / 2, H / 2]); },
  apply(K, st) { rotPivot(K.inst.pivots.back, 55 * clamp(st.back)); K.inst.parts.paper.visible = K.inst.parts.paperB.visible = !!st.paper; } });

KIT.def("stepStool", { label: "two-step stool (for the couch)", size: [40, 36, 40], place: "floor",
  build(K, o) { const fr = o.frame || CREAM; for (const [i, z] of [[0, 20], [1, 40]]) { K.m(box(40, 16, 3, { r: 0.8 }), fr, { at: [0, 8 - i * 17, z - 1.5] }); K.m(box(36, 14, 0.6, { r: 0.3 }), RUB, { at: [0, 8 - i * 17, z + 0.3] }); }
    for (const x of [-1, 1]) { rod(K, [x * 18, 16, 0], [x * 18, 9, 20], 1.1, fr); rod(K, [x * 18, -18, 0], [x * 18, -10, 40], 1.1, fr); rod(K, [x * 18, 0, 0], [x * 18, -10, 40], 1.1, fr); }
    K.anchor("top", { at: [0, -9, 40], size: [36, 14] }); K.anchor("step", { at: [0, 8, 20] }); } });

// the hospital (Fowler) bed: castors, tilting back and knee sections, side rails that fold down, head / foot boards, crank
KIT.def("hospitalBed", { label: "hospital bed (back / knee rest, side rails, wheels)", size: [100, 214, 60], place: "floor", states: { back: 0.35, knee: 0.1, rails: 1, sheet: "#eaf0f2" },
  build(K, o) { const W = 92, L = 206, H = 56, fr = o.frame || CREAM, board = o.board || "#5c7da0";
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { castor(K, [x * (W / 2 - 6), y * (L / 2 - 8)], 6); K.m(box(4, 4, H - 22, { r: 0.6 }), fr, { at: [x * (W / 2 - 6), y * (L / 2 - 8), 14 + (H - 22) / 2] }); }
    for (const x of [-1, 1]) K.m(box(5, L - 10, 6, { r: 1 }), fr, { at: [x * (W / 2 - 4), 0, H - 9] });
    for (const y of [-1, 1]) { K.m(box(W + 6, 4, y > 0 ? 56 : 44, { r: 2 }), board, { at: [0, y * (L / 2 + 1), H - 12 + (y > 0 ? 28 : 22)] }); K.m(box(W + 10, 5, 3, { r: 1.4 }), fr, { at: [0, y * (L / 2 + 1), H - 12 + (y > 0 ? 56 : 44)] }); }
    K.m(cyl(1.2, 1.2, 8, { seg: 10 }).rotateX(Math.PI / 2), STEEL, { at: [W / 2 - 18, -L / 2 - 6, H - 14] }); K.m(box(12, 2, 2, { r: 0.6 }), STEEL, { at: [W / 2 - 18, -L / 2 - 10, H - 14 - 5] }); // crank
    const mat = o.sheet || "#eaf0f2", mt = (w, l) => box(w, l, 12, { r: 4 });
    const Lb = 78, Lk = 42, Lf = L - 10 - Lb - Lk;
    K.m(box(W - 8, 30, 12, { r: 4 }), mat, { at: [0, L / 2 - 5 - Lb - 15, H - 6 + 6], name: "seatMat" });
    const bk = K.pivot("back", [0, L / 2 - 5 - Lb, H - 6], "x"); K.m(mt(W - 8, Lb), mat, { at: [0, Lb / 2, 6], parent: bk, name: "backMat" });
    K.m(displace0(box(52, 32, 12, { r: 5, seg: 3 })), "#f4f6f6", { at: [0, Lb - 22, 16], parent: bk, name: "pillow" });
    const kn = K.pivot("knee", [0, L / 2 - 5 - Lb - 30, H - 6], "x"); K.m(mt(W - 8, Lk), mat, { at: [0, -Lk / 2, 6], parent: kn, name: "kneeMat" });
    const ft = K.pivot("foot", [0, -Lk, 0], "x", kn); K.m(mt(W - 8, Lf - 30), mat, { at: [0, -(Lf - 30) / 2, 6], parent: ft, name: "footMat" });
    // side rails (each a pivot that folds the rail down along the frame)
    for (const x of [-1, 1]) { const rl = K.pivot("rail" + (x > 0 ? "R" : "L"), [x * (W / 2 + 1), 30, H], "y"); for (const z of [10, 26]) K.m(cyl(1.3, 1.3, 90, { seg: 10 }).rotateX(Math.PI / 2), CHROME, { at: [0, 0, z], parent: rl }); for (const y of [-40, -14, 14, 40]) K.m(cyl(1, 1, 18, { seg: 8 }), CHROME, { at: [0, y, 18], parent: rl }); K.inst.parts["rail" + x] = rl; }
    K.m(cyl(1.4, 1.4, 14, { seg: 10 }), STEEL, { at: [W / 2 + 2, L / 2 - 2, H + 2] }); // IV pole socket
    K.anchor("top", { at: [0, -10, H + 12], size: [W - 10, L - 30] }); K.anchor("head", { at: [0, L / 2 - 30, H + 26] }); K.seat({ id: "edge", at: [W / 2 - 14, -20, H + 10], yaw: 90, h: H + 10 });
    K.box([0, 0, H / 2], [W / 2, L / 2, H / 2]); },
  apply(K, st) { const P = K.inst.pivots; rotPivot(P.back, 65 * clamp(st.back)); rotPivot(P.knee, -25 * clamp(st.knee)); rotPivot(P.foot, 40 * clamp(st.knee));
    const r = clamp(st.rails); rotPivot(P.railR, 100 * (1 - r)); rotPivot(P.railL, -100 * (1 - r)); } });
function displace0(g) { return g; }

KIT.def("stretcher", { label: "stretcher trolley (ambulance / casualty)", size: [62, 196, 86], place: "floor", states: { back: 0.15 },
  build(K, o) { const W = 58, L = 190, H = 80, fr = o.frame || CHROME, pad = o.col || "#d8742a";
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { castor(K, [x * (W / 2 - 5), y * (L / 2 - 14)], 7); rod(K, [x * (W / 2 - 5), y * (L / 2 - 14), 16], [x * (W / 2 - 5), y * (L / 2 - 14), H - 8], 1.6, fr); }
    for (const x of [-1, 1]) { rod(K, [x * (W / 2 - 5), -L / 2 + 14, 30], [x * (W / 2 - 5), L / 2 - 14, 30], 1.4, fr); rod(K, [x * (W / 2), -L / 2 - 8, H - 6], [x * (W / 2), L / 2 + 8, H - 6], 1.8, fr); }
    K.m(box(W - 6, 110, 8, { r: 3.5 }), pad, { at: [0, -L / 2 + 55 + 4, H - 1] }); const bk = K.pivot("back", [0, -L / 2 + 114, H - 5], "x"); K.m(box(W - 6, L - 120, 8, { r: 3.5 }), pad, { at: [0, (L - 120) / 2, 4], parent: bk });
    for (const y of [-30, 30]) K.m(box(W + 4, 5, 1, { r: 0.3 }), "#1d1f24", { at: [0, y, H + 3.6] }); // straps
    K.anchor("top", { at: [0, -20, H + 3], size: [W - 10, L - 20] }); K.anchor("head", { at: [0, L / 2 - 26, H + 10] }); K.box([0, 0, H / 2], [W / 2, L / 2, H / 2]); },
  apply(K, st) { rotPivot(K.inst.pivots.back, 60 * clamp(st.back)); } });

// a folding wheelchair: big rear wheels with push rims, front castors, canvas seat / back, arm rests, foot plates, push handles
KIT.def("wheelchair", { label: "wheelchair (folding, wheels roll)", size: [64, 100, 92], place: "floor", states: { roll: 0 },
  build(K, o) { const W = 62, sh = 48, Rw = 30, fr = o.frame || CHROME, cloth = o.col || "#1f2a44";
    for (const x of [-1, 1]) { const wh = K.pivot("wheel" + (x > 0 ? "R" : "L"), [x * (W / 2 + 2), -12, Rw], "x"); K.m(torus(Rw - 1.5, 1.6, { rs: 8, ts: 40 }).rotateY(Math.PI / 2), RUB, { parent: wh }); K.m(torus(Rw - 3.5, 0.6, { rs: 6, ts: 40 }).rotateY(Math.PI / 2), CHROME, { parent: wh });
      K.m(torus(Rw - 4, 0.6, { rs: 6, ts: 40 }).rotateY(Math.PI / 2), CHROME, { at: [x * 3, 0, 0], parent: wh }); for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; rod(K, [0, 0, 0], [0, Math.cos(a) * (Rw - 3.5), Math.sin(a) * (Rw - 3.5)], 0.18, CHROME, wh); } K.m(cyl(3, 3, 5, { seg: 14 }).rotateY(Math.PI / 2), STEEL, { parent: wh });
      castor(K, [x * (W / 2 - 6), 34], 6.5);
      rod(K, [x * (W / 2 - 4), -14, Rw], [x * (W / 2 - 4), -16, sh + 42], 1.3, fr); rod(K, [x * (W / 2 - 4), -16, sh + 42], [x * (W / 2 - 4), -28, sh + 44], 1.3, fr); K.m(cyl(1.8, 1.8, 11, { seg: 10 }).rotateX(Math.PI / 2), RUB, { at: [x * (W / 2 - 4), -30, sh + 44.5] }); // back post + handle
      rod(K, [x * (W / 2 - 4), -14, sh - 2], [x * (W / 2 - 4), 30, sh - 2], 1.3, fr); rod(K, [x * (W / 2 - 4), 30, sh - 2], [x * (W / 2 - 6), 34, 14], 1.3, fr); rod(K, [x * (W / 2 - 4), 26, sh - 2], [x * (W / 2 - 4), 40, 10], 1.1, fr);
      K.m(box(13, 17, 1.2, { r: 0.5 }), "#2b2d31", { at: [x * 9, 44, 9] }); // foot plate
      rod(K, [x * (W / 2 - 4), -12, sh + 20], [x * (W / 2 - 4), 22, sh + 20], 1.1, fr); K.m(box(5, 26, 3, { r: 1.3 }), RUB, { at: [x * (W / 2 - 4), 6, sh + 22] }); rod(K, [x * (W / 2 - 4), 18, sh + 20], [x * (W / 2 - 4), 18, sh - 2], 1.1, fr); }
    K.m(box(W - 8, 44, 1.6, { r: 0.6 }), cloth, { at: [0, 8, sh - 1.2] }); K.m(box(W - 8, 1.6, 40, { r: 0.6 }), cloth, { at: [0, -16, sh + 22], pitch: -8 });
    rod(K, [-(W / 2 - 6), -8, sh - 10], [W / 2 - 6, 26, sh - 10], 0.9, fr); rod(K, [W / 2 - 6, -8, sh - 10], [-(W / 2 - 6), 26, sh - 10], 0.9, fr); // the X brace
    K.seat({ id: "seat", at: [0, 6, sh], yaw: 0, h: sh }); K.anchor("top", { at: [0, 6, sh], size: [W - 10, 40] });
    K.grip("handleR", { at: [W / 2 - 4, -30, sh + 44.5], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "cyl", c: [W / 2 - 4, -30, sh + 44.5], axis: [0, 1, 0], r: 1.8, h: 11 }, style: "power" });
    K.grip("handleL", { at: [-(W / 2 - 4), -30, sh + 44.5], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "cyl", c: [-(W / 2 - 4), -30, sh + 44.5], axis: [0, 1, 0], r: 1.8, h: 11 }, style: "power" });
    K.box([0, 0, 30], [W / 2 + 4, 30, 30]); },
  apply(K, st) { rotPivot(K.inst.pivots.wheelR, st.roll || 0); rotPivot(K.inst.pivots.wheelL, st.roll || 0); } });

KIT.def("privacyScreen", { label: "folding privacy screen (3 panels on wheels)", size: [180, 40, 170], place: "floor", states: { fold: 0.25 },
  build(K, o) { const pw = 58, Hs = 168, cl = o.col || "#7fa89a"; const mk = (parent) => { for (const x of [-pw / 2 + 1.5, pw / 2 - 1.5]) K.m(cyl(1.4, 1.4, Hs - 12, { seg: 10, base: true }), CHROME, { at: [x, 0, 10], parent }); for (const z of [24, Hs - 2]) K.m(cyl(1.2, 1.2, pw - 3, { seg: 10 }).rotateY(Math.PI / 2), CHROME, { at: [0, 0, z], parent });
      K.m(box(pw - 6, 0.5, Hs - 32, { r: 0 }), toon(cl, { side: "double" }), { at: [0, 0, 24 + (Hs - 26) / 2], parent }); for (const x of [-pw / 2 + 1.5, pw / 2 - 1.5]) castor(K, [x, 0], 4, parent); };
    const c = G("mid"); K.add(c, "mid"); mk(c); for (const s of [-1, 1]) { const pv = K.pivot("hinge" + s, [s * pw / 2, 0, 0], "z"); const g = G("p" + s); g.position.set(s * pw / 2, 0, 0); pv.add(g); mk(g); } },
  apply(K, st) { const a = 70 * clamp(st.fold); rotPivot(K.inst.pivots["hinge-1"], -a); rotPivot(K.inst.pivots.hinge1, a); } });

KIT.def("medCabinet", { label: "medicine cabinet (glass doors, bottles and boxes)", size: [80, 36, 180], place: "floor", states: { open: 0 },
  build(K, o) { const W = 80, D = 36, H = 180, col = o.col || "#e8ebe8", rnd = rng(o.seed ?? 5);
    K.m(box(W, D, 3, { r: 0.6 }), col, { at: [0, 0, H - 1.5] }); K.m(box(W, D, 8, { r: 0.6 }), col, { at: [0, 0, 4] }); for (const x of [-1, 1]) K.m(box(2, D, H, { r: 0.4 }), col, { at: [x * (W / 2 - 1), 0, H / 2] }); K.m(box(W, 1.5, H, { r: 0.3 }), col, { at: [0, -D / 2 + 0.75, H / 2] });
    K.m(facePl(26, 26), toon("#ffffff", { map: label(64, 64, (x, w, h) => { x.fillStyle = "#c8312b"; x.fillRect(w * 0.38, h * 0.12, w * 0.24, h * 0.76); x.fillRect(w * 0.12, h * 0.38, w * 0.76, h * 0.24); }), polyOffset: 1 }), { at: [0, D / 2 + 0.3, H - 18] });
    const shelves = [30, 62, 94, 126]; for (const z of shelves) { K.m(box(W - 4, D - 6, 1.2, { r: 0 }), glass("#d8eef2", { opacity: 0.5 }), { at: [0, -1, z] });
      let x = -W / 2 + 6; while (x < W / 2 - 8) { const t = rnd(); if (t < 0.4) { const r = 2.5 + rnd() * 1.5, h = 8 + rnd() * 8; K.m(cyl(r, r, h, { seg: 14, base: true }), ["#6b3a1e", "#f2f0ea", "#2f6db3", "#a8c8d8"][Math.floor(rnd() * 4)], { at: [x + r, -2 + rnd() * 6, z + 0.6] }); K.m(cyl(r * 0.6, r * 0.6, 2, { seg: 12, base: true }), "#f2f2f2", { at: [x + r, -2, z + 0.6 + h] }); x += r * 2 + 1.5; }
        else { const w = 6 + rnd() * 8, h = 6 + rnd() * 10, d = 4 + rnd() * 8; K.m(box(w, d, h, { r: 0.3 }), ["#f2f0ea", "#e9c46a", "#8ab6d6", "#d98e8e", "#a6d3a0"][Math.floor(rnd() * 5)], { at: [x + w / 2, -4 + rnd() * 6, z + 0.6 + h / 2] }); x += w + 1; } } }
    for (const s of [-1, 1]) { const pv = K.pivot("door" + s, [s * (W / 2 - 1), D / 2, 10], "z"); const g = G("d"); pv.add(g); g.position.set(-s * (W / 4), 0, 0);
      K.m(box(W / 2 - 1, 2, H - 14, { r: 0.4 }), col, { parent: g, at: [0, 0, (H - 14) / 2] }); K.m(box(W / 2 - 8, 2.4, H - 24, { r: 0 }), glass(), { parent: g, at: [0, 0, (H - 14) / 2] }); K.m(box(1.4, 2, 12, { r: 0.5 }), CHROME, { parent: g, at: [-s * (W / 4 - 4), 2, H / 2] }); }
    K.anchor("top", { at: [0, 0, H], size: [W - 4, D - 4] }); K.box([0, 0, H / 2], [W / 2, D / 2, H / 2]); },
  apply(K, st) { const a = 100 * clamp(st.open); rotPivot(K.inst.pivots["door-1"], a); rotPivot(K.inst.pivots.door1, -a); } });

KIT.def("instrumentTrolley", { label: "instrument trolley (2 steel trays, castors)", size: [62, 42, 86], place: "floor",
  build(K, o) { const W = 60, D = 40; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { castor(K, [x * (W / 2 - 3), y * (D / 2 - 3)], 4); K.m(cyl(1.2, 1.2, 76, { seg: 10, base: true }), CHROME, { at: [x * (W / 2 - 3), y * (D / 2 - 3), 8] }); }
    for (const z of [36, 84]) { K.m(box(W, D, 1, { r: 0.2 }), CHROME, { at: [0, 0, z] }); for (const [x, y, w, d] of [[0, D / 2, W, 0.8], [0, -D / 2, W, 0.8], [W / 2, 0, 0.8, D], [-W / 2, 0, 0.8, D]]) K.m(box(w, d, 3, { r: 0.2 }), CHROME, { at: [x, y, z + 1.5] }); }
    K.anchor("top", { at: [0, 0, 84.5], size: [W - 4, D - 4] }); K.anchor("low", { at: [0, 0, 36.5], size: [W - 4, D - 4] }); K.box([0, 0, 43], [W / 2, D / 2, 43]); } });

KIT.def("bedsideLocker", { label: "bedside locker (drawer, cupboard, top)", size: [44, 42, 80], place: "floor", states: { drawer: 0 },
  build(K, o) { const col = o.col || "#dfe3e1"; K.m(box(44, 42, 76, { r: 1.2 }), col, { at: [0, 0, 42] }); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) castor(K, [x * 18, y * 17], 2.2);
    const dr = K.pivot("drawerP", [0, 0, 0], "z"); K.m(box(40, 2, 14, { r: 0.8 }), shade(col, -0.08), { at: [0, 21.2, 70], parent: dr, name: "drawer" }); K.m(box(14, 2.4, 2, { r: 0.8 }), "#9aa2a8", { at: [0, 23, 70], parent: dr });
    K.m(box(40, 1, 44, { r: 0.8 }), shade(col, -0.05), { at: [0, 21.2, 34] }); K.m(box(2, 2.4, 12, { r: 0.8 }), "#9aa2a8", { at: [15, 23, 34] });
    K.anchor("top", { at: [0, 0, 80], size: [40, 38] }); K.box([0, 0, 40], [22, 21, 40]); },
  apply(K, st) { K.inst.parts.drawerP.position.y = 30 * clamp(st.drawer); } });

// ================================================================ MACHINES
// IV stand: five-legged castor base, telescopic pole, four hooks; a bag (or a glass glucose bottle) with fluid, drip chamber,
// roller clamp and the line looping down (to a patient's hand when o.to is given in object space)
KIT.def("ivStand", { label: "IV stand with drip (bag or glass bottle, level, drip rate)", size: [56, 56, 200], place: "floor", states: { fill: 0.8, drip: 1 },
  build(K, o) { const Hp = 196; for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + 0.3, e = [Math.cos(a) * 26, Math.sin(a) * 26]; rod(K, [0, 0, 9], [e[0], e[1], 9], 1.3, STEEL); castor(K, e, 3.5); }
    K.m(cyl(1.6, 1.6, Hp - 9, { seg: 12, base: true }), CHROME, { at: [0, 0, 9] }); K.m(cyl(1.2, 1.2, 4, { seg: 10 }), "#2b2b30", { at: [0, 0, 120] }); // knob
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; K.m(tube([[0, 0, Hp], [Math.cos(a) * 7, Math.sin(a) * 7, Hp + 1], [Math.cos(a) * 11, Math.sin(a) * 11, Hp - 1], [Math.cos(a) * 11.5, Math.sin(a) * 11.5, Hp - 3.5]], 0.45, { rseg: 6 }), CHROME); }
    const hx = 11.3, bottle = o.bottle; const top = Hp - 4; let bot;
    if (bottle) { // the glass glucose / saline bottle hangs upside down in a wire basket
      const hB = 22, rB = 5; K.m(cyl(rB, rB, hB, { seg: 20 }), glass("#e6f3f6", { opacity: 0.4 }), { at: [hx, 0, top - 4 - hB / 2] }); for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; K.m(tube([[hx, 0, top], [hx + Math.cos(a) * rB, Math.sin(a) * rB, top - 6], [hx + Math.cos(a) * rB, Math.sin(a) * rB, top - 4 - hB]], 0.15, { rseg: 4 }), STEEL); }
      K.m(cyl(2.2, rB, 4, { seg: 16 }), glass("#e6f3f6", { opacity: 0.4 }), { at: [hx, 0, top - 6 - hB] }); K.m(cyl(1.6, 1.6, 2.4, { seg: 12 }), "#9a2a2a", { at: [hx, 0, top - 9 - hB] });
      K.m(cyl(rB - 0.4, rB - 0.4, 1, { seg: 18, base: true }), toon("#f4f8f9", { opacity: 0.85 }), { at: [hx, 0, top - 4 - hB], name: "fluid" }); K.inst.fluidH = [top - 4 - hB, hB - 1]; bot = top - 10.5 - hB;
      K.m(facePl(6, 9), toon("#ffffff", { map: label(64, 96, (x, w, h) => { x.fillStyle = "#f6f2e6"; x.fillRect(0, 0, w, h); x.fillStyle = "#2f6db3"; x.font = "bold 15px sans-serif"; x.fillText("DNS", 14, 30); x.fillStyle = "#333"; x.font = "11px sans-serif"; x.fillText("500 ml", 12, 56); }), polyOffset: 1 }), { at: [hx, 5.15, top - 4 - hB / 2] }); }
    else { const hB = 20, wB = 11; K.m(box(wB, 4, hB, { r: 1.8 }), toon("#f2f7f8", { opacity: 0.55 }), { at: [hx, 0, top - 2 - hB / 2], name: "bag" }); K.m(box(wB, 0.3, 2, { r: 0.2 }), "#dfe8ea", { at: [hx, 0, top - 1.5] }); K.m(cyl(0.3, 0.3, 1.5, { seg: 6 }), "#dfe8ea", { at: [hx, 0, top] });
      K.m(box(wB - 1.6, 3.2, 1, { r: 0.8 }), toon("#f9fcfc", { opacity: 0.85 }), { at: [hx, 0, top - 2 - hB], name: "fluid" }); K.inst.fluidH = [top - 2 - hB + 0.5, hB - 2];
      K.m(facePl(wB - 3, 7), toon("#ffffff", { map: label(64, 64, (x, w, h) => { x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.fillStyle = "#2f6db3"; x.fillRect(0, 0, w, 12); x.fillStyle = "#222"; x.font = "bold 13px sans-serif"; x.fillText("NS 0.9%", 4, 32); x.font = "11px sans-serif"; x.fillText("500 ml", 10, 50); }), polyOffset: 1 }), { at: [hx, 2.15, top - 2 - hB * 0.45] });
      K.m(cyl(0.7, 0.9, 2.5, { seg: 10 }), "#e0e6e8", { at: [hx, 0, top - 3.2 - hB] }); bot = top - 4.5 - hB; }
    // drip chamber, the falling drop, roller clamp, the line
    K.m(cyl(0.9, 0.9, 5, { seg: 14 }), glass("#eef6f8", { opacity: 0.45 }), { at: [hx, 0, bot - 3] }); K.m(cyl(0.75, 0.75, 1.4, { seg: 12, base: true }), toon("#f4f8f9", { opacity: 0.85 }), { at: [hx, 0, bot - 5.5] });
    K.m(sphere(0.25, { seg: 8, rows: 6 }), toon("#e8f4f7", { opacity: 0.9 }), { at: [hx, 0, bot - 1], name: "drop" }); K.inst.dropZ = [bot - 1, bot - 4];
    const to = o.to || [hx + 8, 30, 70], p0 = [hx, 0, bot - 5.5], low = Math.min(to[2], 90) - 25;
    const line = [p0, [hx, 0, bot - 30], [hx + 2, 6, low + 30], V.lerp([hx + 2, 6, low], to, 0.3).map((v, i) => (i === 2 ? low : v)), V.lerp([hx, 6, low], to, 0.75).map((v, i) => (i === 2 ? low + 6 : v)), to];
    K.m(tube(line, 0.22, { rseg: 6 }), toon("#eef3f5", { opacity: 0.9 }), { name: "line" }); K.m(box(1.8, 1.4, 4, { r: 0.4 }), "#3d7fb0", { at: [hx, 0, bot - 26] }); K.m(cyl(0.7, 0.7, 1.2, { seg: 10 }).rotateY(Math.PI / 2), "#f2f2f2", { at: [hx, 0.6, bot - 25.5] });
    K.anchor("hook", { at: [hx, 0, top] }); K.anchor("lineEnd", { at: to });
    K.grip("pole", { at: [0, -1.6, 120], into: [0, 1, 0], thumb: [0, 0, 1], prim: { type: "cyl", c: [0, 0, 120], axis: [0, 0, 1], r: 1.6, h: 20 }, style: "power" });
    K.cyl([0, 0, 100], 2, 100); },
  apply(K, st, f) { const fl = K.inst.parts.fluid, [z0, h] = K.inst.fluidH, v = clamp(st.fill); fl.scale.set(1, 1, Math.max(0.05, v * h)); fl.position.z = K.o.bottle ? z0 : z0 + (v * h) / 2; // the bottle hangs neck down: the fluid sits on the neck end
    const d = K.inst.parts.drop, [a, b] = K.inst.dropZ, per = st.drip ? Math.max(4, 30 / st.drip) : 0; if (!per) { d.position.z = a; return; } const t = (f % per) / per; d.position.z = t < 0.7 ? a : lerp(a, b, (t - 0.7) / 0.3); d.scale.setScalar(t < 0.7 ? 0.6 + t * 0.6 : 1); } });

// medical oxygen cylinder on a trolley (Indian colour code: black body, white shoulder), regulator with gauge, flow meter,
// humidifier bottle bubbling, tube to a mask
KIT.def("oxygenCylinder", { label: "oxygen cylinder on trolley (gauge, flow, humidifier, mask)", size: [40, 40, 150], place: "floor", states: { on: true, flow: 4, pressure: 0.75 },
  build(K, o) { const R = 11, Hc = 112, z0 = 6;
    K.m(box(34, 34, 2, { r: 0.4 }), "#3a3d42", { at: [0, 0, 4] }); for (const [x, y] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) castor(K, [x, y], 2.6); rod(K, [-14, -14, 5], [-14, -14, 110], 1.1, "#3a3d42"); rod(K, [14, -14, 5], [14, -14, 110], 1.1, "#3a3d42"); rod(K, [-14, -14, 110], [14, -14, 110], 1.1, "#3a3d42");
    K.m(torus(R + 1, 0.6, { rs: 6, ts: 28 }), "#3a3d42", { at: [0, 0, 70] });
    K.m(lathe([[0.1, 0], [R - 1, 0], [R, 2], [R, Hc - 14], [R * 0.8, Hc - 6], [R * 0.45, Hc - 2], [3, Hc]], 28), "#1d1e21", { at: [0, 0, z0] });
    K.m(lathe([[R + 0.05, Hc - 14], [R * 0.8 + 0.05, Hc - 6], [R * 0.45 + 0.05, Hc - 2], [3.05, Hc]], 28), "#f2f2ee", { at: [0, 0, z0] }); // white shoulder
    const vz = z0 + Hc; K.m(cyl(2.4, 2.4, 6, { seg: 14, base: true }), "#b08a3a", { at: [0, 0, vz] }); K.m(cyl(3.5, 3.5, 1.2, { seg: 16 }), "#2a2a2a", { at: [0, 0, vz + 7] }); // valve, key
    K.m(box(5, 5, 6, { r: 1 }), CHROME, { at: [0, 4, vz + 3] }); const g = G("gauge"); g.position.set(0, 9, vz + 5); K.add(g); K.m(cyl(3.6, 3.6, 1.6, { seg: 24 }).rotateX(Math.PI / 2), CHROME, { parent: g });
    screen(K, "dial", 6.2, 6.2, (x, w, h, st) => { x.fillStyle = "#f6f6f2"; x.beginPath(); x.arc(w / 2, h / 2, w / 2, 0, 7); x.fill(); x.strokeStyle = "#222"; x.lineWidth = 2; for (let k = 0; k <= 10; k++) { const a = Math.PI * (0.75 + k * 0.15); x.beginPath(); x.moveTo(w / 2 + Math.cos(a) * w * 0.4, h / 2 + Math.sin(a) * h * 0.4); x.lineTo(w / 2 + Math.cos(a) * w * 0.46, h / 2 + Math.sin(a) * h * 0.46); x.stroke(); }
      x.fillStyle = "#c8312b"; x.beginPath(); x.arc(w / 2, h / 2, w * 0.43, Math.PI * 0.25, Math.PI * 0.4); x.lineTo(w / 2, h / 2); x.fill(); const a = Math.PI * (0.75 + 1.5 * clamp(st.pressure)); x.strokeStyle = "#111"; x.lineWidth = 4; x.beginPath(); x.moveTo(w / 2, h / 2); x.lineTo(w / 2 + Math.cos(a) * w * 0.38, h / 2 + Math.sin(a) * h * 0.38); x.stroke(); }, [0, 0.85, 0], { parent: g });
    // flow meter (clear tube with a ball) and the humidifier bottle below it
    K.m(cyl(1.4, 1.4, 12, { seg: 14 }), glass("#e8f4f6", { opacity: 0.45 }), { at: [6, 4, vz - 2] }); K.m(sphere(0.8, { seg: 10, rows: 8 }), "#d0412f", { at: [6, 4, vz - 7], name: "flowBall" });
    K.m(cyl(3.6, 3.6, 12, { seg: 18 }), glass("#e8f4f6", { opacity: 0.45 }), { at: [6, 4, vz - 16] }); K.m(cyl(3.3, 3.3, 7, { seg: 18, base: true }), toon("#d9eef3", { opacity: 0.8 }), { at: [6, 4, vz - 22] }); K.m(cyl(3.9, 3.9, 2, { seg: 18 }), "#e8e8e8", { at: [6, 4, vz - 9.5] });
    const bub = G("bubbles"); K.add(bub, "bubbles"); for (let k = 0; k < 5; k++) bub.add(new THREE.Mesh(sphere(0.35, { seg: 6, rows: 4 }), toon("#ffffff", { opacity: 0.8 })));
    const to = o.to || [20, 30, 80]; K.m(tube([[9, 4, vz - 12], [12, 8, vz - 20], [16, 16, 70], V.add(to, [0, -8, -6]), to], 0.35, { rseg: 6 }), toon("#cfe7ee", { opacity: 0.9 }), { name: "o2tube" });
    if (o.mask !== false) { K.m(ellipsoid(4, 3, 5, { seg: 16, rows: 10, thL: Math.PI / 2 }).rotateX(-Math.PI / 2), toon("#d6eef5", { opacity: 0.6, side: "double" }), { at: to, name: "mask" }); }
    K.inst.vz = vz; K.anchor("maskAt", { at: to }); K.grip("rail", { at: [0, -15, 110], into: [0, 1, 0], thumb: [1, 0, 0], prim: { type: "cyl", c: [0, -14, 110], axis: [1, 0, 0], r: 1.1, h: 28 }, style: "power" }); K.cyl([0, 0, 60], 13, 60); },
  apply(K, st, f) { lcd(K, "dial", { pressure: st.pressure }, 0); const vz = K.inst.vz, on = !!st.on, fl = clamp((st.flow || 0) / 15); K.inst.parts.flowBall.position.z = vz - 7 + (on ? fl * 10 : 0);
    K.inst.parts.bubbles.children.forEach((b, k) => { const t = ((f * 0.07 * (1 + fl) + k / 5) % 1); b.visible = on && fl > 0; b.position.set(6 + Math.sin(k * 2.1) * 1.2, 4 + Math.cos(k * 1.3) * 1.2, vz - 22 + t * 6.5); }); } });

// patient monitor (bedside / on a stand): ECG trace that runs, SpO2 pleth, HR / SpO2 / BP / temp numbers; alarm flashes when HR is out of range
KIT.def("patientMonitor", { label: "patient monitor (ECG, SpO2, BP; trace runs)", size: [36, 30, 140], place: "floor", states: { on: true, hr: 82, spo2: 97, sys: 120, dia: 80, temp: 98.6, flat: false },
  build(K, o) { const stand = o.stand !== false, z = stand ? 118 : 12;
    if (stand) { for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2, e = [Math.cos(a) * 24, Math.sin(a) * 24]; rod(K, [0, 0, 8], [e[0], e[1], 8], 1.3, STEEL); castor(K, e, 3.5); } K.m(cyl(1.8, 1.8, z - 18, { seg: 12, base: true }), CHROME, { at: [0, 0, 8] }); K.m(box(10, 8, 8, { r: 1 }), "#4a4f56", { at: [0, 0, z - 10] }); }
    K.m(box(34, 14, 26, { r: 2 }), "#e4e6e8", { at: [0, -2, z + 2] }); K.m(box(30, 1, 21, { r: 0.6 }), "#1b1d20", { at: [0, 5.2, z + 3] }); K.m(box(6, 3, 2, { r: 0.8 }), "#d0412f", { at: [12, 4, z + 16], name: "alarm" });
    screen(K, "mon", 28.5, 19.5, (x, w, h, st, f) => { x.fillStyle = "#050807"; x.fillRect(0, 0, w, h); if (!st.on) return; const gw = w * 0.66;
      const ecg = (t) => { if (st.flat) return 0; const ph = t % 1; return ph < 0.06 ? Math.sin(ph / 0.06 * Math.PI) * 0.12 : ph < 0.1 ? 0 : ph < 0.12 ? -0.15 : ph < 0.15 ? 1 : ph < 0.18 ? -0.3 : ph < 0.3 ? 0 : ph < 0.42 ? Math.sin((ph - 0.3) / 0.12 * Math.PI) * 0.25 : 0; };
      const beat = (st.hr || 80) / 60 / 30, sweep = (f * 8) % gw; x.lineWidth = 3;
      for (const [row, col, fn, amp] of [[0.22, "#34e05a", ecg, 0.17], [0.52, "#27c8f0", (t) => (st.flat ? 0 : Math.pow(Math.max(0, Math.sin((t % 1) * Math.PI * 2 - 0.4)), 2) * 0.8), 0.12]]) { x.strokeStyle = col; x.beginPath();
        for (let px = 0; px < gw; px += 2) { if (Math.abs(px - sweep) < 10) { x.stroke(); x.beginPath(); continue; } const age = px <= sweep ? sweep - px : sweep + gw - px, t = (f - age / 8) * beat; const y = h * row - fn(t) * h * amp * 2; px === 0 || Math.abs(px - sweep - 10) < 2 ? x.moveTo(px, y) : x.lineTo(px, y); } x.stroke(); }
      x.fillStyle = "#34e05a"; x.font = `bold ${h * 0.2}px sans-serif`; x.fillText(st.flat ? "---" : String(st.hr), gw + 8, h * 0.25); x.font = `${h * 0.07}px sans-serif`; x.fillText("HR", gw + 8, h * 0.07);
      x.fillStyle = "#27c8f0"; x.font = `bold ${h * 0.17}px sans-serif`; x.fillText(st.flat ? "--" : st.spo2 + "%", gw + 8, h * 0.52); x.font = `${h * 0.07}px sans-serif`; x.fillText("SpO2", gw + 8, h * 0.33);
      x.fillStyle = "#f2f2f2"; x.font = `bold ${h * 0.11}px sans-serif`; x.fillText(`${st.sys}/${st.dia}`, 8, h * 0.82); x.font = `${h * 0.07}px sans-serif`; x.fillText("NIBP mmHg", 8, h * 0.68); x.fillStyle = "#f2c230"; x.fillText(`T ${st.temp}°F`, gw + 8, h * 0.82); }, [0, 5.8, z + 3]);
    K.anchor("top", { at: [0, -2, z + 15] }); if (stand) K.cyl([0, 0, z / 2], 3, z / 2); },
  apply(K, st, f) { lcd(K, "mon", st, f); const al = st.on && (st.flat || st.hr > 130 || st.hr < 45); K.inst.parts.alarm.material = toon(al && Math.floor(f / 6) % 2 ? "#ff3b2e" : "#7a2a24"); } });

// mercury BP apparatus (the box on every Indian doctor's desk): lid with the mercury column + scale, cuff, rubber bulb
KIT.def("bpApparatus", { label: "BP apparatus (mercury sphygmomanometer, cuff, bulb)", size: [14, 40, 6], place: "surface", states: { open: 1, mmHg: 0 },
  build(K, o) { const W = 13, L = 38; K.m(box(W, L, 5, { r: 1 }), "#2d4a6b", { at: [0, 0, 2.5] }); const lid = K.pivot("lid", [0, -L / 2, 5], "x"); K.m(box(W, L, 1.6, { r: 0.6 }), "#2d4a6b", { at: [0, L / 2, 0.8], parent: lid }); // hinged at the back: open, the scale faces the doctor (front)
    K.m(new THREE.PlaneGeometry(W - 3, L - 4).rotateY(Math.PI), toon("#ffffff", { map: label(64, 256, (x, w, h) => { x.fillStyle = "#f4f0e2"; x.fillRect(0, 0, w, h); x.fillStyle = "#222"; x.font = "10px sans-serif"; for (let k = 0; k <= 30; k++) { const y = h - 10 - k * (h - 20) / 30; x.fillRect(k % 5 ? 36 : 30, y, k % 5 ? 10 : 16, 1.5); if (k % 5 === 0) x.fillText(String(k * 10), 4, y + 4); } }), polyOffset: 1 }), { at: [0, L / 2, -0.05], parent: lid });
    K.m(cyl(0.45, 0.45, L - 8, { seg: 8 }).rotateX(Math.PI / 2), glass("#eeeeee", { opacity: 0.5 }), { at: [2, L / 2, -0.6], parent: lid }); K.m(cyl(0.3, 0.3, 1, { seg: 8 }).rotateX(Math.PI / 2), "#9aa0a8", { at: [2, 4, -0.6], parent: lid, name: "mercury" }); K.inst.Lc = L - 8;
    K.m(box(10, 22, 2.4, { r: 1 }), "#3a4048", { at: [0, 0, 6.4], name: "cuff" }); K.m(ellipsoid(2.4, 3.6, 2.4, { seg: 14, rows: 10 }), "#1d1f22", { at: [10, -10, 2.4], name: "bulb" });
    K.m(tube([[0, 0, 6], [7, -3, 6], [9, -6, 4], [10, -6.4, 2.4]], 0.3, { rseg: 6 }), "#1d1f22"); K.m(tube([[0, 0, 6], [2, 10, 5], [2, 17, 2]], 0.3, { rseg: 6 }), "#1d1f22");
    K.grip("bulb", { at: [10, -10, 2.4], into: [-1, 0, 0], thumb: [0, 0, 1], prim: { type: "sphere", c: [10, -10, 2.4], r: 2.8 }, style: "power" }); K.anchor("top", { at: [0, 0, 5] }); },
  apply(K, st) { rotPivot(K.inst.pivots.lid, 100 * clamp(st.open)); const m = K.inst.parts.mercury, h = Math.max(0.5, clamp((st.mmHg || 0) / 300) * K.inst.Lc); m.scale.set(1, h, 1); m.position.y = 4 + h / 2; } });

KIT.def("bpDigital", { label: "digital BP monitor (cuff, reading)", size: [12, 14, 6], place: "surface", states: { on: true, sys: 128, dia: 84, pulse: 76 },
  build(K) { K.m(box(11, 13, 5, { r: 1.6 }), "#f0f0ee", { at: [0, 0, 2.5] }); K.m(box(8, 0.5, 5, { r: 0.4 }), "#c8ccd0", { at: [0, 6.5, 3] });
    screen(K, "bp", 7, 5.6, (x, w, h, st) => { x.fillStyle = st.on ? "#c7d6be" : "#6e7a6a"; x.fillRect(0, 0, w, h); if (!st.on) return; x.fillStyle = "#1a2218"; x.font = `bold ${h * 0.3}px monospace`; x.fillText(String(st.sys), w * 0.15, h * 0.32); x.fillText(String(st.dia), w * 0.15, h * 0.66); x.font = `bold ${h * 0.18}px monospace`; x.fillText("♥" + st.pulse, w * 0.5, h * 0.92); }, [0, -1, 5.05], { flat: true });
    K.m(cyl(1.2, 1.2, 0.6, { seg: 14 }), "#2f6db3", { at: [0, 4.6, 5.1] }); K.m(tube([[0, 6.5, 2.5], [0, 12, 2], [6, 20, 1.5], [14, 22, 2.4]], 0.35, { rseg: 6 }), "#d8d8d8"); K.m(box(14, 30, 2.6, { r: 1 }), "#2c3a52", { at: [16, 32, 1.3] });
    K.anchor("top", { at: [0, 0, 5] }); },
  apply(K, st) { lcd(K, "bp", st, 0); } });

KIT.def("weighScale", { label: "doctor's weighing scale (dial, height rod)", size: [36, 44, 200], place: "floor", states: { kg: 0, rod: 0 },
  build(K, o) { K.m(box(34, 42, 7, { r: 2 }), "#e4e6e8", { at: [0, 0, 3.5] }); K.m(box(30, 30, 0.6, { r: 0.3 }), RUB, { at: [0, 4, 7.2] }); K.m(box(10, 6, 100, { r: 1.2 }), "#e4e6e8", { at: [0, -18, 57] });
    const head = G("head"); head.position.set(0, -15, 112); K.add(head); K.m(cyl(9, 9, 6, { seg: 32 }).rotateX(Math.PI / 2), "#e4e6e8", { parent: head });
    screen(K, "dial", 15, 15, (x, w, h, st) => { x.fillStyle = "#fbfbf8"; x.beginPath(); x.arc(w / 2, h / 2, w / 2, 0, 7); x.fill(); x.strokeStyle = "#333"; for (let k = 0; k < 60; k++) { const a = -Math.PI / 2 + (k / 60) * Math.PI * 2; x.lineWidth = k % 5 ? 1 : 3; x.beginPath(); x.moveTo(w / 2 + Math.cos(a) * w * 0.38, h / 2 + Math.sin(a) * h * 0.38); x.lineTo(w / 2 + Math.cos(a) * w * (k % 5 ? 0.43 : 0.46), h / 2 + Math.sin(a) * h * (k % 5 ? 0.43 : 0.46)); x.stroke(); }
      x.fillStyle = "#222"; x.font = `${w * 0.07}px sans-serif`; for (let k = 0; k < 12; k++) { const a = -Math.PI / 2 + (k / 12) * Math.PI * 2; x.fillText(String(k * 10), w / 2 + Math.cos(a) * w * 0.3 - 6, h / 2 + Math.sin(a) * h * 0.3 + 4); }
      const a = -Math.PI / 2 + (clamp((st.kg || 0) / 120)) * Math.PI * 2; x.strokeStyle = "#c8312b"; x.lineWidth = 3; x.beginPath(); x.moveTo(w / 2, h / 2); x.lineTo(w / 2 + Math.cos(a) * w * 0.42, h / 2 + Math.sin(a) * h * 0.42); x.stroke(); }, [0, 3.1, 0], { parent: head });
    K.m(cyl(0.8, 0.8, 80, { seg: 10, base: true }), CHROME, { at: [0, -20, 118], name: "rod" }); K.m(box(1.2, 16, 1.2, { r: 0.3 }), CHROME, { at: [0, -12, 198], name: "rodArm" });
    K.anchor("stand", { at: [0, 4, 7.5] }); K.box([0, 0, 3.5], [17, 21, 3.5]); K.box([0, -18, 57], [5, 3, 50]); },
  apply(K, st) { lcd(K, "dial", { kg: st.kg }, 0); const h = (st.rod || 0); K.inst.parts.rodArm.position.z = h ? h : 198; } });

KIT.def("examLamp", { label: "examination lamp (gooseneck on castor stand)", size: [50, 50, 160], place: "floor", states: { on: false },
  build(K, o) { for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2, e = [Math.cos(a) * 22, Math.sin(a) * 22]; rod(K, [0, 0, 7], [e[0], e[1], 7], 1.2, STEEL); castor(K, e, 3); } K.m(cyl(1.3, 1.3, 110, { seg: 10, base: true }), CHROME, { at: [0, 0, 7] });
    const neck = [[0, 0, 116], [0, 2, 132], [0, 12, 146], [0, 26, 148], [0, 34, 140]]; K.m(tube(neck, 0.9, { rseg: 8 }), "#2b2d31"); const hd = G("lampHead"); hd.position.set(0, 34, 140); hd.rotation.x = -0.5; K.add(hd);
    K.m(cyl(3.5, 7, 7, { seg: 22, open: true }), toon("#e8eaec", { side: "double" }), { parent: hd, at: [0, 0, -3] }); K.m(cyl(6.6, 6.6, 0.5, { seg: 22 }), unlit("#fff7d8"), { parent: hd, at: [0, 0, -6.4], name: "lens" });
    K.inst.light = K.light ? K.light("lampLight", "#fff3d6", 0, 300, [0, 34, 132]) : null; K.cyl([0, 0, 60], 2, 60); },
  apply(K, st) { K.inst.parts.lens.material = unlit(st.on ? "#fffbe8" : "#c9c4b4"); if (K.inst.light) K.inst.light.intensity = st.on ? 60 * 100 : 0; } });

KIT.def("nebulizer", { label: "nebulizer (compressor, cup, mask)", size: [24, 18, 12], place: "surface", states: { on: false },
  build(K, o) { K.m(box(22, 16, 10, { r: 3 }), "#eef1f3", { at: [0, 0, 5] }); K.m(cyl(2, 2, 0.8, { seg: 16 }), "#2f6db3", { at: [6, 8.1, 6] }); K.m(box(6, 0.4, 3, { r: 0.3 }), "#ccd2d8", { at: [-4, 8, 6] });
    K.m(cyl(1.6, 2.2, 5, { seg: 14 }), toon("#dcebf2", { opacity: 0.7 }), { at: [16, 4, 3] }); K.m(tube([[0, 8, 3], [6, 12, 2], [14, 8, 1.5], [16, 4, 1]], 0.3, { rseg: 6 }), "#e6edf0");
    K.m(ellipsoid(3.6, 2.8, 4.4, { seg: 16, rows: 10, thL: Math.PI / 2 }).rotateX(-Math.PI / 2), toon("#cfe8f3", { opacity: 0.6, side: "double" }), { at: [16, 7, 7] }); const mist = G("mist"); K.add(mist, "mist"); for (let k = 0; k < 6; k++) mist.add(new THREE.Mesh(sphere(0.8, { seg: 8, rows: 6 }), toon("#ffffff", { opacity: 0.35 })));
    K.anchor("top", { at: [0, 0, 10] }); },
  apply(K, st, f) { K.inst.parts.mist.children.forEach((m, k) => { const t = ((f * 0.05 + k / 6) % 1); m.visible = !!st.on; m.position.set(16 + Math.sin(k) * 1.5 * t, 4, 6 + t * 7); m.scale.setScalar(0.5 + t * 1.5); }); } });

KIT.def("xrayViewer", { label: "X-ray view box (wall, lights up, film)", size: [44, 10, 54], place: "wall", mountZ: 140, states: { on: true, film: "chest" },
  build(K, o) { K.m(box(44, 9, 52, { r: 1 }), "#e8e9ea", { at: [0, 4.5, 26] });
    screen(K, "vb", 40, 44, (x, w, h, st) => { x.fillStyle = st.on ? "#f3f7fb" : "#9aa3aa"; x.fillRect(0, 0, w, h); if (!st.film) return; x.fillStyle = st.on ? "#0f1418" : "#20272c"; x.fillRect(w * 0.08, h * 0.06, w * 0.84, h * 0.88);
      if (st.film === "chest") { x.strokeStyle = st.on ? "rgba(230,240,245,0.75)" : "rgba(160,170,175,0.6)"; x.lineWidth = 5; x.beginPath(); x.moveTo(w / 2, h * 0.12); x.lineTo(w / 2, h * 0.86); x.stroke(); x.lineWidth = 4;
        for (let k = 0; k < 8; k++) for (const s of [-1, 1]) { const y = h * (0.22 + k * 0.075); x.beginPath(); x.moveTo(w / 2 + s * 8, y); x.quadraticCurveTo(w / 2 + s * w * 0.4, y - 10, w / 2 + s * w * 0.36, y + 34); x.stroke(); }
        x.fillStyle = st.on ? "rgba(220,230,235,0.25)" : "rgba(150,160,165,0.2)"; x.beginPath(); x.ellipse(w / 2 + 14, h * 0.62, w * 0.12, h * 0.14, 0, 0, 7); x.fill(); }
      else { x.strokeStyle = st.on ? "rgba(230,240,245,0.8)" : "rgba(160,170,175,0.6)"; x.lineWidth = 14; x.beginPath(); x.moveTo(w * 0.45, h * 0.1); x.lineTo(w * 0.47, h * 0.48); x.moveTo(w * 0.49, h * 0.52); x.lineTo(w * 0.52, h * 0.9); x.stroke(); } }, [0, 9.1, 26]);
    K.anchor("front", { at: [0, 10, 26] }); },
  apply(K, st) { lcd(K, "vb", st, 0); } });

KIT.def("eyeChart", { label: "Snellen eye chart (wall; Latin or Devanagari)", size: [40, 1, 70], place: "wall", mountZ: 120,
  build(K, o) { const dev = o.script === "dev"; const rows = dev ? ["क", "न ल", "स र त", "प ग म ह", "द ब च ज ट", "ख व य अ श ए", "उ इ घ फ ध भ ऋ"] : ["E", "F P", "T O Z", "L P E D", "P E C F D", "E D F C Z P", "F E L O P Z D"];
    const tex = label(256, 448, (x, w, h) => { x.fillStyle = "#fbfbf6"; x.fillRect(0, 0, w, h); x.fillStyle = "#111"; x.textAlign = "center"; let y = 20; rows.forEach((r, i) => { const s = Math.round(70 * Math.pow(0.72, i)); x.font = `bold ${s}px ${dev ? FONT : "sans-serif"}`; y += s + 8; x.fillText(r.split(" ").join(dev ? "  " : " "), w / 2, y); if (i === 4) { x.fillStyle = "#c8312b"; x.fillRect(20, y + 6, w - 40, 2); x.fillStyle = "#111"; } }); });
    K.m(box(41, 0.6, 71, { r: 0.2 }), "#e8e6dc", { at: [0, 0.3, 35] }); K.m(facePl(40, 70), toon("#ffffff", { map: tex, polyOffset: 1 }), { at: [0, 0.62, 35] }); K.anchor("front", { at: [0, 1, 35] }); } });

// ================================================================ WASTE
KIT.def("bioBins", { label: "bio-medical waste bins (yellow, red, blue/white, black; pedal lids)", size: [150, 40, 60], place: "floor", states: { open: "" },
  build(K, o) { const cols = o.cols || [["yellow", "#f2c230", "पीला"], ["red", "#c8312b", "लाल"], ["blue", "#2f6db3", "नीला"], ["black", "#2b2b30", "काला"]];
    cols.forEach(([nm, c, t], i) => { const x = (i - (cols.length - 1) / 2) * 36; K.m(cyl(14, 12, 48, { seg: 24, base: true }), c, { at: [x, 0, 0] }); K.m(box(10, 6, 1.6, { r: 0.6 }), "#2b2b30", { at: [x, 14, 2] });
      const lid = K.pivot("lid_" + nm, [x, -14, 48], "x"); K.m(cyl(14.6, 14.6, 2.4, { seg: 24 }), shade(c, -0.1), { at: [0, 14, 1.2], parent: lid });
      K.m(facePl(14, 9), toon("#ffffff", { map: label(96, 64, (x2, w, h) => { x2.fillStyle = "#ffffff"; x2.fillRect(0, 0, w, h); x2.strokeStyle = "#c8312b"; x2.lineWidth = 3; x2.beginPath(); x2.arc(w / 2, h * 0.42, h * 0.26, 0, 7); x2.stroke(); for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + k * 2.1; x2.beginPath(); x2.arc(w / 2 + Math.cos(a) * h * 0.18, h * 0.42 + Math.sin(a) * h * 0.18, h * 0.12, 0, 7); x2.stroke(); } x2.fillStyle = "#111"; x2.font = `bold 13px ${FONT}`; x2.textAlign = "center"; x2.fillText(t, w / 2, h * 0.95); }), polyOffset: 1 }), { at: [x, 13.6, 30], yaw: 0 }); });
    K.box([0, 0, 24], [cols.length * 18, 15, 24]); },
  apply(K, st) { for (const k of Object.keys(K.inst.pivots)) rotPivot(K.inst.pivots[k], st.open && k.endsWith(st.open) ? -70 : 0); } });

KIT.def("sharpsBox", { label: "sharps container (needles)", size: [16, 12, 20], place: "surface",
  build(K) { K.m(box(15, 11, 17, { r: 1 }), "#f2c230", { at: [0, 0, 8.5] }); K.m(box(15.6, 11.6, 3, { r: 1 }), "#c8312b", { at: [0, 0, 17.5] }); K.m(box(6, 2, 0.4, { r: 0.3 }), "#2b2b30", { at: [0, 2, 19.1] });
    K.m(facePl(9, 9), toon("#ffffff", { map: label(64, 64, (x, w, h) => { x.fillStyle = "#f2c230"; x.fillRect(0, 0, w, h); x.fillStyle = "#111"; x.font = "bold 12px sans-serif"; x.textAlign = "center"; x.fillText("SHARPS", w / 2, 18); x.fillText("☣", w / 2, 50); }), polyOffset: 1 }), { at: [0, 5.65, 9] }); K.anchor("top", { at: [0, 0, 19] }); } });

// ================================================================ HAND-HELD / DESK ITEMS (all lie flat on a surface; grips say how a hand takes them)
const handItem = (kind, label0, size, build, grip, states, apply) => KIT.def(kind, { label: label0, size, place: "surface", states, apply, solid: true,
  build(K, o) { build(K, o); if (grip) K.grip("hold", grip); K.anchor("top", { at: [0, 0, size[2]] }); } });

handItem("thermometer", "digital thermometer (shows temperature)", [2, 13, 1.2], (K) => { K.m(box(1.8, 9, 1.1, { r: 0.5 }), "#f4f4f2", { at: [0, 1.5, 0.55] }); K.m(cyl(0.3, 0.55, 3.5, { seg: 10 }).rotateX(Math.PI / 2), "#f4f4f2", { at: [0, -4.6, 0.5] }); K.m(cyl(0.3, 0.3, 0.6, { seg: 10 }).rotateX(Math.PI / 2), CHROME, { at: [0, -6.5, 0.5] });
    screen(K, "lcd", 1.4, 2.6, (x, w, h, st) => { x.fillStyle = "#c7d6be"; x.fillRect(0, 0, w, h); x.save(); x.translate(w / 2, h / 2); x.rotate(-Math.PI / 2); x.fillStyle = "#1a2218"; x.font = `bold ${w * 0.62}px monospace`; x.textAlign = "center"; x.fillText(st.temp ? st.temp.toFixed(1) : "--", 0, w * 0.22); x.restore(); }, [0, 3, 1.12], { flat: true });
    K.m(cyl(0.35, 0.35, 0.3, { seg: 10 }), "#2f6db3", { at: [0, 5.4, 1.15] }); },
  { at: [0, 2, 0.55], into: [0, 0, -1], thumb: [0, -1, 0], prim: { type: "box", c: [0, 1.5, 0.55], size: [1.8, 9, 1.1] }, style: "pinch" }, { temp: 98.6 }, (K, st) => lcd(K, "lcd", st, 0));

handItem("oximeter", "fingertip pulse oximeter (SpO2, pulse)", [4, 6, 3.4], (K) => { K.m(box(3.6, 5.8, 1.6, { r: 0.7 }), "#2f6db3", { at: [0, 0, 2.6] }); K.m(box(3.4, 5.6, 1.6, { r: 0.7 }), "#e9edf0", { at: [0, 0, 0.8] }); K.m(cyl(0.5, 0.5, 3.4, { seg: 10 }).rotateY(Math.PI / 2), "#1d1f22", { at: [0, -2.6, 1.7] });
    screen(K, "lcd", 2.6, 2, (x, w, h, st, f) => { x.fillStyle = "#050607"; x.fillRect(0, 0, w, h); x.font = `bold ${h * 0.38}px monospace`; x.fillStyle = "#3fd2ff"; x.fillText(String(st.spo2), 2, h * 0.42); x.fillStyle = "#f2c230"; x.fillText(String(st.pulse), 2, h * 0.9); x.fillStyle = Math.floor(f / 8) % 2 ? "#ff3b5c" : "#5a1a24"; x.fillText("♥", w * 0.68, h * 0.9); }, [0, 0.6, 3.42], { flat: true }); },
  { at: [0, 0, 1.7], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "box", c: [0, 0, 1.7], size: [3.6, 5.8, 3.4] }, style: "pinch" }, { spo2: 98, pulse: 78 }, (K, st, f) => lcd(K, "lcd", st, f));

handItem("syringe", "syringe (5 ml, plunger, needle cap)", [1.6, 14, 1.6], (K, o) => { const r = 0.7, L = 7.5; K.m(cyl(r, r, L, { seg: 16, open: true }).rotateX(Math.PI / 2), glass("#f2f7f8", { opacity: 0.45 }), { at: [0, 0, r] });
    for (let k = 0; k <= 5; k++) K.m(box(0.02, 0.12, 0.5, { r: 0 }), "#333", { at: [r + 0.01, -L / 2 + 1 + k * 1.1, r + 0.15] }); K.m(box(2.6, 0.3, 1.4, { r: 0.2 }), "#f4f4f4", { at: [0, L / 2, r] });
    const pl = K.pivot("plunger", [0, 0, 0], "z"); K.m(cyl(0.55, 0.55, L, { seg: 12 }).rotateX(Math.PI / 2), "#f4f4f4", { at: [0, L / 2 + 0.5, r], parent: pl }); K.m(cyl(1.1, 1.1, 0.3, { seg: 14 }).rotateX(Math.PI / 2), "#f4f4f4", { at: [0, L + 0.6, r], parent: pl }); K.m(cyl(0.66, 0.66, 0.6, { seg: 14 }).rotateX(Math.PI / 2), "#2b2b30", { at: [0, -L / 2 + 1.5, r], parent: pl, name: "stopper" });
    K.m(cyl(0.25, 0.45, 1, { seg: 10 }).rotateX(Math.PI / 2), "#f4f4f4", { at: [0, -L / 2 - 0.5, r] }); K.m(cyl(0.05, 0.05, 3, { seg: 6 }).rotateX(Math.PI / 2), CHROME, { at: [0, -L / 2 - 2.4, r], name: "needle" });
    K.m(cyl(0.3, 0.35, 3.2, { seg: 10 }).rotateX(Math.PI / 2), o.capCol || "#3f8f4a", { at: [0, -L / 2 - 2.5, r], name: "cap" }); },
  { at: [0, 1, 0.7], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "cyl", c: [0, 0, 0.7], axis: [0, 1, 0], r: 0.7, h: 7.5 }, style: "pinch" }, { push: 0, cap: true },
  (K, st) => { const p = clamp(st.push); K.inst.pivots.plunger.position.y = -p * 5.6; K.inst.parts.cap.visible = !!st.cap; });

handItem("vial", "injection vial (rubber stopper, aluminium seal)", [2.4, 2.4, 5], (K, o) => { K.m(cyl(1.1, 1.1, 3.6, { seg: 16, base: true }), glass("#e9f3f5", { opacity: 0.5 }), { at: [0, 0, 0] }); K.m(cyl(1, 1, 2.2, { seg: 16, base: true }), toon(o.fluidCol || "#f6efc8", { opacity: 0.8 }), { at: [0, 0, 0.1] });
    K.m(cyl(0.6, 0.6, 0.6, { seg: 12, base: true }), glass("#e9f3f5", { opacity: 0.5 }), { at: [0, 0, 3.6] }); K.m(cyl(0.85, 0.85, 0.8, { seg: 16, base: true }), o.capCol || "#c0c4c8", { at: [0, 0, 4.1] }); K.m(cyl(0.5, 0.5, 0.2, { seg: 12, base: true }), "#c8312b", { at: [0, 0, 4.9] });
    K.m(cyl(1.12, 1.12, 1.6, { seg: 16, open: true, base: true }), toon("#ffffff", { map: label(96, 32, (x, w, h) => { x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.fillStyle = "#2f6db3"; x.fillRect(0, 0, w, 6); x.fillStyle = "#111"; x.font = "bold 12px sans-serif"; x.fillText(o.text || "Inj. 2 ml", 4, 24); }), side: "double" }), { at: [0, 0, 1] }); },
  { at: [0, 0, 2], into: [0, 0, -1], thumb: [1, 0, 0], prim: { type: "cyl", c: [0, 0, 2.5], axis: [0, 0, 1], r: 1.1, h: 5 }, style: "pinch" });

handItem("ampoule", "glass ampoule", [1.4, 1.4, 6], (K) => { K.m(lathe([[0.01, 0], [0.6, 0.1], [0.65, 3.5], [0.3, 4.2], [0.25, 4.6], [0.45, 5.2], [0.01, 6]], 14), glass("#eef7f8", { opacity: 0.5 })); K.m(cyl(0.55, 0.55, 2.6, { seg: 12, base: true }), toon("#fbf6dc", { opacity: 0.7 }), { at: [0, 0, 0.15] }); K.m(torus(0.28, 0.06, { rs: 4, ts: 12 }), "#2f6db3", { at: [0, 0, 4.3] }); },
  { at: [0, 0, 2], into: [0, 0, -1], thumb: [1, 0, 0], prim: { type: "cyl", c: [0, 0, 3], axis: [0, 0, 1], r: 0.65, h: 6 }, style: "pinch" });

handItem("tabletStrip", "tablet strip (blister, tablets pressed out)", [5, 10.5, 0.6], (K, o) => { const n = o.n || 10, cols = 2, rows = Math.ceil(n / cols); K.m(box(5, 10.5, 0.12, { r: 0 }), "#c9ced3", { at: [0, 0, 0.06] });
    K.m(downPl(4.9, 10.4), toon("#ffffff", { map: label(64, 128, (x, w, h) => { x.fillStyle = "#e9edf0"; x.fillRect(0, 0, w, h); x.fillStyle = o.brand || "#c8312b"; x.font = "bold 10px sans-serif"; for (let k = 0; k < 6; k++) x.fillText(o.text || "PARACETAMOL 500", 2, 14 + k * 21); }), polyOffset: 1 }), { at: [0, 0, -0.01] });
    const g = G("pills"); K.add(g, "pills"); for (let i = 0; i < n; i++) { const x = (i % cols - 0.5) * 2.2, y = (Math.floor(i / cols) - (rows - 1) / 2) * 1.95; const b = G("b" + i); b.position.set(x, y, 0.12); g.add(b);
      b.add(new THREE.Mesh(sphere(0.75, { seg: 14, rows: 6, thL: Math.PI / 2 }).scale(1, 1, 0.55), glass("#f0f4f6", { opacity: 0.55 }))); const t = new THREE.Mesh(cyl(0.55, 0.55, 0.3, { seg: 14, base: true }), toon(o.pillCol || "#fbfbf6")); t.name = "tab"; b.add(t); } },
  { at: [0, -3, 0.3], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "box", c: [0, 0, 0.3], size: [5, 10.5, 0.6] }, style: "pinch" }, { taken: 0 },
  (K, st) => K.inst.parts.pills.children.forEach((b, i) => { b.children[1].visible = i >= (st.taken || 0); b.children[0].scale.z = i < (st.taken || 0) ? 0.25 : 0.55; }));

handItem("syrup", "syrup bottle with measuring cup (100 ml)", [6, 6, 15], (K, o) => { const col = o.col || "#6b3a1e"; K.m(lathe([[0.01, 0], [2.8, 0], [2.9, 0.4], [2.9, 9.5], [1.6, 11.2], [1.2, 12], [0.01, 12]], 22), glass(col, { opacity: 0.75 }));
    K.m(cyl(2.92, 2.92, 5, { seg: 22, open: true, base: true }), toon("#ffffff", { map: label(128, 64, (x, w, h) => { x.fillStyle = "#fbf8ef"; x.fillRect(0, 0, w, h); x.fillStyle = "#c8312b"; x.fillRect(0, 0, w, 10); x.fillStyle = "#222"; x.font = "bold 16px sans-serif"; x.fillText(o.text || "COUGH SYRUP", 6, 34); x.font = "11px sans-serif"; x.fillText("100 ml", 6, 54); }), side: "double" }), { at: [0, 0, 2.5] });
    K.m(cyl(1.75, 1.75, 2.8, { seg: 20, base: true }), o.capCol || "#f2f2ee", { at: [0, 0, 11.8] }); K.m(cyl(1.9, 1.6, 2.4, { seg: 18, base: true, open: true }), toon("#f6f6f6", { opacity: 0.7, side: "double" }), { at: [0, 0, 14.4] }); },
  { at: [-2.9, 0, 5], into: [1, 0, 0], thumb: [0, 0, 1], prim: { type: "cyl", c: [0, 0, 5], axis: [0, 0, 1], r: 2.9, h: 9 }, style: "power" });

handItem("cottonRoll", "absorbent cotton roll", [8, 8, 8], (K) => { K.m(cyl(3.6, 3.6, 7, { seg: 22 }).rotateY(Math.PI / 2), "#fbfbf8", { at: [0, 0, 3.6] }); K.m(cyl(3.7, 3.7, 4, { seg: 22, open: true }).rotateY(Math.PI / 2), toon("#2f6db3", { opacity: 0.35, side: "double" }), { at: [1, 0, 3.6] }); K.m(ellipsoid(2, 1.6, 1.3, { seg: 10, rows: 7 }), "#fbfbf8", { at: [-4, 0, 1.5] }); }, { at: [0, 0, 7.2], into: [0, 0, -1], thumb: [1, 0, 0], prim: { type: "cyl", c: [0, 0, 3.6], axis: [1, 0, 0], r: 3.6, h: 7 }, style: "power" });
handItem("bandageRoll", "crepe / gauze bandage roll", [6, 6, 6], (K, o) => { K.m(cyl(2.6, 2.6, 5.5, { seg: 22, base: true }), o.col || "#f3ede0", { at: [0, 0, 0] }); K.m(cyl(0.8, 0.8, 5.6, { seg: 12, base: true }), "#d8d2c4", { at: [0, 0, 0] }); K.m(box(5.5, 3, 0.15, { r: 0 }), o.col || "#f3ede0", { at: [0, 4, 0.08] }); }, { at: [-2.6, 0, 2.7], into: [1, 0, 0], thumb: [0, 0, 1], prim: { type: "cyl", c: [0, 0, 2.7], axis: [0, 0, 1], r: 2.6, h: 5.5 }, style: "pinch" });
handItem("gauze", "gauze pads (packet)", [8, 8, 1], (K) => { K.m(box(8, 8, 0.8, { r: 0.3 }), "#f6f6f2", { at: [0, 0, 0.4] }); K.m(upPl(7.6, 7.6), toon("#ffffff", { map: label(64, 64, (x, w, h) => { x.fillStyle = "#f6f6f2"; x.fillRect(0, 0, w, h); x.strokeStyle = "#2f6db3"; x.strokeRect(4, 4, w - 8, h - 8); x.fillStyle = "#2f6db3"; x.font = "bold 10px sans-serif"; x.fillText("STERILE", 12, 34); }), polyOffset: 1 }), { at: [0, 0, 0.82] }); });

handItem("scissors", "scissors (bandage)", [6, 14, 0.8], (K) => { for (const s of [-1, 1]) { K.m(extrude([[0, 0], [0.6 * s, 0.2], [0.35 * s, 7.5], [0, 7.8]].map(([x, y]) => [x, y]), 0.15), CHROME, { at: [0, -0.5, 0.2 + (s > 0 ? 0.16 : 0)], yaw: s * 4 }); K.m(torus(1.2, 0.3, { rs: 6, ts: 18 }), "#c8312b", { at: [s * 1.5, -3.2, 0.35] }); K.m(cyl(0.3, 0.3, 2.4, { seg: 8 }).rotateX(Math.PI / 2), "#c8312b", { at: [s * 0.7, -1.4, 0.35], yaw: s * 25 }); } K.m(cyl(0.3, 0.3, 0.6, { seg: 10 }), CHROME, { at: [0, -0.4, 0.4] }); },
  { at: [1.5, -3.2, 0.35], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "box", c: [0, -3, 0.35], size: [4.5, 3, 0.7] }, style: "pinch" });
handItem("forceps", "forceps (tweezers)", [1.5, 14, 0.8], (K) => { for (const s of [-1, 1]) K.m(box(0.5, 13, 0.18, { r: 0.05 }), CHROME, { at: [s * 0.35, 0, 0.3], yaw: s * 1.5 }); K.m(box(1.1, 1.2, 0.3, { r: 0.1 }), CHROME, { at: [0, 6.4, 0.3] }); }, { at: [0, -1, 0.3], into: [0, 0, -1], thumb: [1, 0, 0], prim: { type: "box", c: [0, 0, 0.3], size: [1.2, 13, 0.4] }, style: "pinch" });
handItem("kidneyTray", "kidney tray (steel)", [26, 14, 4], (K) => { const pts = []; for (let k = 0; k < 48; k++) { const a = (k / 48) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a); pts.push([c * 12.5, sn * 6.5 - 3.2 * Math.exp(-((a - Math.PI / 2) ** 2) * 2.2) + 0.8]); } // the kidney bean: the inner (front) side pressed in
    K.m(extrude(pts, 0.3, { centre: false }), CHROME); const out = pts.map(([x, y]) => [x * 1.06, (y - 0.4) * 1.12 + 0.4]); K.m(extrude(out, 3.6, { holes: [pts.slice().reverse()], centre: false }), toon(CHROME, { side: "double" }), { at: [0, 0, 0.3] }); K.m(tube([...out.map(([x, y]) => [x, y, 3.9]), [out[0][0], out[0][1], 3.9]], 0.35, { rseg: 6 }), CHROME); K.anchor("in", { at: [0, 0, 0.4], size: [20, 8] }); },
  { at: [-13.4, 0, 3.8], into: [1, 0, 0], thumb: [0, 0, 1], prim: { type: "box", c: [-13, 0, 2], size: [1, 8, 4] }, style: "pinch" });
handItem("injectionTray", "injection tray (syringes, vials, cotton, spirit)", [30, 20, 6], (K) => { K.m(box(30, 20, 0.6, { r: 0.2 }), CHROME, { at: [0, 0, 0.3] }); for (const [x, y, w, d] of [[0, 10, 30, 0.5], [0, -10, 30, 0.5], [15, 0, 0.5, 20], [-15, 0, 0.5, 20]]) K.m(box(w, d, 3, { r: 0.1 }), CHROME, { at: [x, y, 1.8] });
    for (const [k, x, y, yaw] of [["syringe", -6, 2, 90], ["syringe", -6, -3, 95], ["vial", 6, 5, 0], ["vial", 9, 5, 0], ["ampoule", 6, 1, 0], ["cottonBall", 8, -5, 0]]) { const d = KIT.defs[k]; if (!d) continue; const g = G(k); g.position.set(x, y, 0.6); g.rotation.z = -yaw * D2R; K.add(g); const inst = { parts: {}, pivots: {}, anchors: {}, seats: [], grips: {}, colliders: [], group: g, o: {} };
      const K2 = Object.assign({}, K, { root: g, inst, add(obj, name, parent) { (parent || g).add(obj); if (name) inst.parts[name] = obj; return obj; }, m(geo, col, oo = {}) { if (!geo) return null; const mm = new THREE.Mesh(geo, col && col.isMaterial ? col : toon(col)); mm.castShadow = true; mm.receiveShadow = true; if (oo.at) mm.position.set(...oo.at); if (oo.yaw) mm.rotation.z = -oo.yaw * D2R; if (oo.pitch) mm.rotation.x = oo.pitch * D2R; (oo.parent || g).add(mm); if (oo.name) inst.parts[oo.name] = mm; return mm; },
        pivot(name, at, axis, parent) { const p = G(name); p.position.set(...at); p.userData.axis = axis; (parent || g).add(p); inst.pivots[name] = p; return p; }, anchor() {}, grip() {}, box() {}, cyl() {}, seat() {} }); d.build(K2, {}); } });
handItem("cottonBall", "cotton swab ball", [2, 2, 1.5], (K) => K.m(ellipsoid(1.1, 1, 0.75, { seg: 12, rows: 8 }), "#fbfbf8", { at: [0, 0, 0.7] }));
handItem("glovesBox", "box of examination gloves", [24, 12, 9], (K, o) => { K.m(box(24, 12, 8.6, { r: 0.4 }), "#f4f4f2", { at: [0, 0, 4.3] }); K.m(box(11, 4, 0.2, { r: 1.8 }), "#d6dbe0", { at: [0, 0, 8.62] }); K.m(ellipsoid(4, 2, 1.6, { seg: 12, rows: 8 }), o.col || "#8ac4e8", { at: [1, 0, 9.2] });
    K.m(facePl(23, 7.6), toon("#ffffff", { map: label(128, 48, (x, w, h) => { x.fillStyle = "#f4f4f2"; x.fillRect(0, 0, w, h); x.fillStyle = "#2f6db3"; x.font = "bold 16px sans-serif"; x.fillText("NITRILE GLOVES", 6, 22); x.font = "11px sans-serif"; x.fillText("100 pcs  •  M", 6, 40); }), polyOffset: 1 }), { at: [0, 6.12, 4.3] }); });
handItem("maskBox", "box of surgical masks", [19, 10, 9], (K) => { K.m(box(19, 10, 8.6, { r: 0.4 }), "#e8f3f8", { at: [0, 0, 4.3] }); K.m(box(14, 0.6, 0.4, { r: 0.1 }), "#7fc0de", { at: [0, 0, 8.8] }); K.m(box(10, 6, 0.4, { r: 0.4 }), "#7fc0de", { at: [0, 0, 9] }); });
handItem("sanitizer", "hand sanitizer pump bottle (500 ml)", [7, 7, 22], (K) => { K.m(lathe([[0.01, 0], [3.2, 0], [3.3, 0.5], [3.3, 14], [2.2, 16], [1.5, 16.5], [0.01, 16.5]], 22), glass("#d7f0e8", { opacity: 0.6 })); K.m(cyl(3.05, 3.05, 13, { seg: 22, base: true }), toon("#c9ecdc", { opacity: 0.55 }), { at: [0, 0, 0.4] });
    K.m(cyl(1.6, 1.6, 2, { seg: 14, base: true }), "#2f6db3", { at: [0, 0, 16.4] }); K.m(cyl(0.45, 0.45, 2.4, { seg: 8, base: true }), "#2f6db3", { at: [0, 0, 18.3] }); K.m(box(1.4, 4.4, 1.2, { r: 0.4 }), "#2f6db3", { at: [0, 1.6, 21] }); },
  { at: [-3.3, 0, 7], into: [1, 0, 0], thumb: [0, 0, 1], prim: { type: "cyl", c: [0, 0, 7], axis: [0, 0, 1], r: 3.3, h: 13 }, style: "power" });
handItem("glucometer", "glucometer (strip, reading)", [6, 9, 2], (K) => { K.m(box(5.6, 8.8, 1.8, { r: 0.9 }), "#2b2d31", { at: [0, 0, 0.9] }); K.m(box(0.6, 2.4, 0.08, { r: 0 }), "#e9e4d6", { at: [0, -5.4, 1] });
    screen(K, "lcd", 4.2, 3.2, (x, w, h, st) => { x.fillStyle = "#c7d6be"; x.fillRect(0, 0, w, h); x.fillStyle = "#1a2218"; x.font = `bold ${h * 0.5}px monospace`; x.fillText(String(st.mg), w * 0.1, h * 0.65); x.font = `${h * 0.18}px sans-serif`; x.fillText("mg/dL", w * 0.55, h * 0.92); }, [0, 1.4, 1.82], { flat: true }); },
  { at: [0, 0, 0.9], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "box", c: [0, 0, 0.9], size: [5.6, 8.8, 1.8] }, style: "phone" }, { mg: 112 }, (K, st) => lcd(K, "lcd", st, 0));
handItem("otoscope", "otoscope (ear scope)", [3, 16, 3], (K) => { K.m(cyl(1.3, 1.3, 10, { seg: 16 }).rotateX(Math.PI / 2), "#2b2d31", { at: [0, -2, 1.3] }); K.m(cyl(1.6, 1.6, 3, { seg: 16 }).rotateX(Math.PI / 2), "#3a3d42", { at: [0, 4.5, 1.6] }); K.m(cyl(0.3, 1.2, 3, { seg: 14 }).rotateX(-Math.PI / 2), "#f4f4f2", { at: [0, 7.5, 1.6] }); },
  { at: [0, -2, 1.3], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "cyl", c: [0, -2, 1.3], axis: [0, 1, 0], r: 1.3, h: 10 }, style: "power" });
handItem("torch", "pen torch", [1.2, 13, 1.2], (K) => { K.m(cyl(0.55, 0.55, 12.5, { seg: 12 }).rotateX(Math.PI / 2), CHROME, { at: [0, 0, 0.55] }); K.m(box(0.3, 4, 0.5, { r: 0.1 }), CHROME, { at: [0, -3, 1.2] }); K.m(cyl(0.5, 0.5, 0.2, { seg: 12 }).rotateX(Math.PI / 2), unlit("#fff6d8"), { at: [0, 6.3, 0.55] }); },
  { at: [0, -1, 0.55], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "cyl", c: [0, 0, 0.55], axis: [0, 1, 0], r: 0.55, h: 12.5 }, style: "pinch" });
handItem("tongueDepressor", "wooden tongue depressor", [1.8, 15, 0.2], (K) => K.m(extrude(roundRectPts(-0.9, -7.5, 0.9, 7.5, 0.88), 0.18), "#e8cf9e"), { at: [0, -5, 0.1], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "box", c: [0, 0, 0.1], size: [1.8, 15, 0.2] }, style: "pinch" });
handItem("reflexHammer", "reflex hammer", [5, 18, 2.4], (K) => { K.m(cyl(0.4, 0.4, 16, { seg: 10 }).rotateX(Math.PI / 2), CHROME, { at: [0, -1, 1.2] }); K.m(extrude([[-2.4, -1], [2.4, -1], [1.2, 1], [-1.2, 1]], 1.6), "#c8312b", { at: [0, 7.4, 0.4] }); },
  { at: [0, -5, 1.2], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "cyl", c: [0, -5, 1.2], axis: [0, 1, 0], r: 0.4, h: 8 }, style: "power" });
handItem("tourniquet", "tourniquet strap (buckle)", [3, 40, 1], (K) => { K.m(box(2.5, 38, 0.15, { r: 0 }), "#3a6fb0", { at: [0, 0, 0.08] }); K.m(box(3.2, 3, 1, { r: 0.4 }), "#2b2b30", { at: [0, 17, 0.5] }); });
handItem("rxPad", "prescription pad + pen (Rx header)", [16, 22, 1.2], (K, o) => { K.m(box(15, 21, 0.9, { r: 0.1 }), MAT.paper, { at: [0, 0, 0.45] });
    K.m(upPl(14.8, 20.8), toon("#ffffff", { map: label(150, 210, (x, w, h) => { x.fillStyle = "#fbfaf4"; x.fillRect(0, 0, w, h); x.fillStyle = "#1f4f8a"; x.font = "bold 13px sans-serif"; x.fillText(o.name || "Dr. CLINIC", 8, 18); x.fillRect(6, 26, w - 12, 2); x.font = "bold 22px serif"; x.fillText("℞", 8, 56); x.strokeStyle = "#c8d3e0"; for (let y = 70; y < h - 10; y += 14) { x.beginPath(); x.moveTo(8, y); x.lineTo(w - 8, y); x.stroke(); } x.strokeStyle = "#233"; x.lineWidth = 1.4; for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(30, 66 + k * 14); for (let s = 0; s < 14; s++) x.lineTo(30 + s * 6, 66 + k * 14 - (s % 2 ? 4 : 0)); x.stroke(); } }), polyOffset: 1 }), { at: [0, 0, 0.92] });
    K.m(cyl(0.45, 0.45, 13, { seg: 12 }).rotateX(Math.PI / 2), "#1f2f5a", { at: [5, 0, 1.4], yaw: 12 }); K.m(box(0.25, 4, 0.5, { r: 0.1 }), CHROME, { at: [5.6, 3.5, 1.9], yaw: 12 }); },
  { at: [5, 0, 1.4], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "cyl", c: [5, 0, 1.4], axis: [0, 1, 0], r: 0.45, h: 13 }, style: "pinch" });

// a doctor's desk set: everything a GP keeps on the desk, laid out by the same rules (call it on a desk anchor)
KIT.def("doctorDeskSet", { label: "doctor's desk set (BP apparatus, Rx pad, thermometer, oximeter, torch, sanitizer, tablets)", size: [90, 50, 22], place: "surface",
  build(K, o) { for (const [k, x, y, yaw] of [["bpApparatus", -32, 4, 0], ["rxPad", 2, -6, 8], ["thermometer", 18, 8, 30], ["oximeter", 24, -12, 0], ["torch", 30, 4, -20], ["sanitizer", 38, 16, 0], ["tabletStrip", -12, -16, 70], ["glovesBox", -10, 16, 0]]) {
      const d = KIT.defs[k]; const g = G(k); g.position.set(x, y, 0); g.rotation.z = -yaw * D2R; K.add(g, k); const inst = { parts: {}, pivots: {}, anchors: {}, seats: [], grips: {}, colliders: [], group: g, o: {}, st: Object.assign({}, d.states || {}) };
      const K2 = Object.assign({}, K, { root: g, inst, o: {}, add(obj, name, parent) { (parent || g).add(obj); if (name) inst.parts[name] = obj; return obj; },
        m(geo, col, oo = {}) { if (!geo) return null; const mm = new THREE.Mesh(geo, col && col.isMaterial ? col : toon(col, oo.mat || {})); mm.castShadow = true; mm.receiveShadow = true; if (oo.at) mm.position.set(...oo.at); mm.rotation.set((oo.pitch || 0) * D2R, (oo.roll || 0) * D2R, -(oo.yaw || 0) * D2R, "ZXY"); (oo.parent || g).add(mm); if (oo.name) inst.parts[oo.name] = mm; return mm; },
        pivot(name, at, axis, parent) { const p = G(name); p.position.set(...at); p.userData.axis = axis; (parent || g).add(p); inst.pivots[name] = p; return p; }, anchor() {}, grip() {}, box() {}, cyl() {}, seat() {}, light() { return null; } });
      inst.K = K2; d.build(K2, {}); if (d.apply) d.apply(K2, inst.st, 0); } } });
