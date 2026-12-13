// kits/beds.js - THE BED KIT: every bed a story needs, in real centimetres, all made up with real bedding, every one of them
// a place a person can lie on (anchor "top" = the sleeping surface, "head" = the pillow; `lie {on:<id>}` works on all of them):
//   bed         size single / kid / double / queen / king (or W / L), style wood (panel headboard) / carved / metal (tubes) /
//               box (upholstered, storage drawers); mattress, fitted sheet, 1-2 pillows, razai folded at the foot or spread
//   crib        baby cot: slats all round, the front side drops (state side 0..1), a mobile that turns over it
//   bunk        two beds one above the other, a ladder, a guard rail on the top; anchors top / head and top2 / head2
//   foldBed     folding nivar bed (steel frame, cotton tape woven): state fold 0 (open, lying) .. 1 (folded up on its wheels)
//   floorBed    gadda (thick cotton mattress) on a durrie on the floor, pillow, razai: the village / guest bed
//   palna       wooden cradle swinging between two posts (state swing = amplitude in degrees), style "jhula" = a cloth jholi
//               hung from a ceiling hook on a spring that bobs
//   diwan       low wooden diwan with a printed cover and gol takiye (round bolsters)
//   mosquitoNet a net box hung over a bed from four strings (o.W, o.L, o.H; tucked or loose)
//   bedside     small bedside table with a drawer, a lamp (on) and a water glass
// Front (the long side you get in from) is +x for beds; the head is +y; up is +z; origin = floor under the centre.
import * as THREE from "three";
import { KIT, rotPivot } from "./kit.js";
import { G, box, cyl, sphere, tube, lathe, torus, displace, capsule, merge } from "../core/geo.js";
import { toon, glass, canvasTex, MAT, shade } from "../core/mat.js";
import { V, D2R, clamp, lerp, rng } from "../core/util.js";

export const BED_SIZE = { kid: [80, 160], single: [92, 190], double: [137, 190], queen: [152, 198], king: [183, 198] };
const STEEL = MAT.steel;
// printed cloth: plain (border stripe), check, floral buta, stripes
const clothTex = (kind, col, seed = 1) => canvasTex(256, 256, (x, w, h) => { const c = new THREE.Color(col), sh = (a) => { const k = c.clone(); k.offsetHSL(0, 0, a); return "#" + k.getHexString(); };
  x.fillStyle = col; x.fillRect(0, 0, w, h); const r = rng(seed);
  if (kind === "check") { x.globalAlpha = 0.4; x.fillStyle = sh(-0.2); for (let k = 0; k < w; k += 42) { x.fillRect(k, 0, 14, h); x.fillRect(0, k, w, 14); } x.globalAlpha = 1; }
  else if (kind === "floral") { for (let i = 0; i < 26; i++) { const cx = r() * w, cy = r() * h; x.fillStyle = sh(0.18); for (let k = 0; k < 5; k++) { const a = k * 1.2566; x.beginPath(); x.ellipse(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6, 5, 3, a, 0, 7); x.fill(); } x.fillStyle = "#e8c15a"; x.beginPath(); x.arc(cx, cy, 2.6, 0, 7); x.fill(); x.fillStyle = sh(-0.2); x.beginPath(); x.ellipse(cx + 12, cy + 4, 6, 2.5, 0.6, 0, 7); x.fill(); } }
  else if (kind === "stripe") { for (let k = 0; k < w; k += 32) { x.fillStyle = (k / 32) % 2 ? sh(-0.12) : sh(0.12); x.fillRect(k, 0, 12, h); } }
  else if (kind === "razai") { x.strokeStyle = sh(-0.1); x.lineWidth = 2; for (let k = -h; k < w + h; k += 32) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + h, h); x.stroke(); x.beginPath(); x.moveTo(k + h, 0); x.lineTo(k, h); x.stroke(); } x.fillStyle = sh(0.22); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { x.beginPath(); x.arc(i * 32 + 16, j * 32, 3.2, 0, 7); x.fill(); } }
  else { x.fillStyle = sh(-0.1); x.fillRect(0, 0, w, 6); x.fillRect(0, h - 6, w, 6); } });
const clothMat = (kind, col, rep = [1, 1], seed) => { const t = clothTex(kind, col, seed); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); return toon("#ffffff", { map: t }); };
// a soft pillow / cushion: a rounded slab, puffed, a little dent where the head goes
const pillowGeo = (w, d, h, seed) => displace(box(w, d, h, { r: Math.min(h * 0.45, 6), seg: 4 }), 0.5, 0.15, seed);

// the made-up bed: mattress, fitted sheet, pillows, razai (folded / spread / none). top = the frame height the mattress sits on
function bedding(K, W, L, top, o = {}) { const mt = o.mattress ?? 18, Z = top + mt, sheet = clothMat(o.sheet || "check", o.sheetCol || "#d9d2c0", [W / 90, L / 90], 3);
  K.m(box(W - 2, L - 2, mt, { r: Math.min(5, mt * 0.3) }), sheet, { at: [0, 0, top + mt / 2], name: "mattress" });
  const np = o.pillows ?? (W > 120 ? 2 : 1), pw = Math.min(62, (W - 14) / np - 4);
  for (let i = 0; i < np; i++) K.m(pillowGeo(pw, 38, 12, 5 + i), o.pillowCol || "#efe9dc", { at: [np === 1 ? 0 : (i - (np - 1) / 2) * (pw + 4), L / 2 - 26, Z + 5.5], name: "pillow" + (i || "") });
  const rz = o.razai ?? "folded", rc = clothMat("razai", o.razaiCol || "#8a3040", [2, 2], 7);
  if (rz === "folded") K.m(displace(box(W - 16, 46, 14, { r: 6, seg: 4 }), 0.8, 0.08, 9), rc, { at: [0, -L / 2 + 34, Z + 7], name: "razai" });
  else if (rz === "spread") { // over the bed from below the pillows to the foot, sides hanging 22 cm down
    const Lr = L - 50, hang = Math.min(22, mt + 6); K.m(displace(box(W + 4, Lr, 4, { r: 2, seg: 3 }), 0.9, 0.05, 4), rc, { at: [0, -L / 2 + Lr / 2 - 2, Z + 2], name: "razai" });
    for (const s of [-1, 1]) K.m(box(2.4, Lr, hang, { r: 1 }), rc, { at: [s * (W / 2 + 2.4), -L / 2 + Lr / 2 - 2, Z + 3 - hang / 2] });
    K.m(box(W + 8, 2.4, hang, { r: 1 }), rc, { at: [0, -L / 2 - 3.5, Z + 3 - hang / 2] });
    K.m(box(W + 4, 16, 6, { r: 3 }), shade(o.sheetCol || "#d9d2c0", 0.05), { at: [0, -L / 2 + Lr - 4, Z + 4] }); } // the sheet turned back over the top edge
  K.anchor("top", { at: [0, 0, Z], size: [W - 8, L - 10] }); K.anchor("head", { at: [0, L / 2 - 26, Z + 10] });
  K.seat({ id: "edge", at: [W / 2 - 10, 0, Z], yaw: -90, h: Z }); return Z; }
const bedColliders = (K, W, L, Z) => { K.box([0, 0, Z / 2], [W / 2, L / 2, Z / 2], { name: "bed" }); };

// ================================================================ BED
KIT.def("bed", { label: "bed (kid / single / double / queen / king; wood / carved / metal / box) made up", size: [137, 205, 100], place: "floor", states: {},
  build(K, o) { const sz = BED_SIZE[o.size] || BED_SIZE.double, W = o.W || sz[0], L = o.L || sz[1], style = o.style || "wood", wood = o.col || "#6b4426", FW = W + 8, FL = L + 8;
    const top = o.H || (style === "box" ? 38 : 30), hb = o.headH || (W < 100 ? 85 : 105);
    if (style === "metal") { const col = o.col || "#3d3f44", t = 1.6;
      for (const [x, y, h] of [[-1, 1, hb], [1, 1, hb], [-1, -1, 62], [1, -1, 62]]) K.m(cyl(2.2, 2.2, h, { seg: 12 }), col, { at: [x * FW / 2, y * FL / 2, h / 2] });
      for (const [y, h] of [[1, hb], [-1, 62]]) { for (const z of [top + 4, h - 3]) K.m(cyl(t, t, FW, { seg: 10 }).rotateY(Math.PI / 2), col, { at: [0, y * FL / 2, z] });
        for (let i = 1; i < 8; i++) { const x = -FW / 2 + (i * FW) / 8; K.m(cyl(1, 1, h - top - 7, { seg: 8 }), col, { at: [x, y * FL / 2, (h + top + 1) / 2] }); }
        for (const x of [-1, 1]) K.m(sphere(3, { seg: 12 }), "#b89a52", { at: [x * FW / 2, y * FL / 2, h + 2] }); }
      for (const x of [-1, 1]) K.m(box(3, FL, 6), col, { at: [x * (FW / 2 - 1), 0, top - 3] }); }
    else { // wooden frame: side rails, legs, a headboard (panel / carved arch / upholstered box) and a low footboard
      const rail = style === "box" ? top : 16; K.m(box(FW, FL, rail, { r: 1.5 }), style === "box" ? (o.fabric || "#7c6a58") : wood, { at: [0, 0, top - rail / 2] });
      if (style !== "box") for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.m(box(7, 7, top - 14, { r: 1 }), shade(wood, -0.1), { at: [x * (FW / 2 - 3.5), y * (FL / 2 - 3.5), (top - 14) / 2] });
      else for (const x of [-1, 1]) for (const y of [-0.27, 0.27]) { K.m(box(1, FL * 0.42, top - 12, { r: 0.6 }), shade(o.fabric || "#7c6a58", -0.08), { at: [x * (FW / 2 + 0.4), y * FL, top / 2] }); K.m(box(1.4, 12, 2, { r: 0.7 }), "#c9b07a", { at: [x * (FW / 2 + 1), y * FL, top / 2 + 4] }); }
      const hbCol = style === "box" ? (o.fabric || "#7c6a58") : wood;
      K.m(box(FW + 4, 6, hb, { r: style === "box" ? 3 : 1.2 }), hbCol, { at: [0, FL / 2 + 3, hb / 2] });
      if (style === "box") for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) K.m(sphere(1.4, { seg: 8 }), shade(hbCol, -0.15), { at: [(-1.5 + i) * (FW / 4.5), FL / 2 - 0.2, top + 30 + j * 24] });
      else if (style === "carved") { K.m(torus(FW * 0.32, 3, { seg: 40, arc: Math.PI }).rotateX(Math.PI / 2), shade(wood, 0.08), { at: [0, FL / 2 - 0.5, hb - 6] }); for (const x of [-1, 1]) K.m(lathe([[0, 0], [3.4, 2], [3.6, 8], [2, 11], [0, 14]], 12), shade(wood, 0.05), { at: [x * (FW / 2 + 1), FL / 2 + 3, hb] }); K.m(sphere(4, { seg: 12 }), shade(wood, 0.1), { at: [0, FL / 2 - 1, hb - 6 + FW * 0.32] }); }
      else for (const x of [-1, 0, 1]) K.m(box(FW * 0.28, 1.4, hb - top - 22, { r: 0.6 }), shade(wood, 0.07), { at: [x * FW * 0.31, FL / 2 - 0.4, (hb + top) / 2] }); // panel insets
      K.m(box(FW + 4, 5, top + 14, { r: 1 }), hbCol, { at: [0, -FL / 2 - 2.5, (top + 14) / 2] }); }
    const Z = bedding(K, W, L, top, o); bedColliders(K, FW, FL, Z); K.box([0, FL / 2 + 3, hb / 2], [FW / 2 + 2, 3, hb / 2], { name: "headboard" }); } });

// ================================================================ CRIB (baby cot)
KIT.def("crib", { label: "baby crib: slats, a front side that drops, a turning mobile", size: [70, 130, 110], place: "floor", states: { side: 0, mobile: true },
  build(K, o) { const W = 66, L = 126, top = 40, H = 100, wood = o.col || "#e9dcc2", slat = (x, y, h, z0, par) => K.m(cyl(1.3, 1.3, h, { seg: 8 }), wood, { at: [x, y, z0 + h / 2], parent: par });
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.m(box(5, 5, H, { r: 1.2 }), shade(wood, -0.06), { at: [x * (W / 2 + 2.5), y * (L / 2 + 2.5), H / 2] });
    for (const y of [-1, 1]) { K.m(box(W, 4, 18, { r: 1.2 }), shade(wood, -0.04), { at: [0, y * (L / 2 + 2), H - 9] }); K.m(box(W, 4, 6, { r: 1 }), wood, { at: [0, y * (L / 2 + 2), top - 3] }); for (let i = 1; i < 9; i++) slat(-W / 2 + (i * W) / 9, y * (L / 2 + 2), H - 18 - top, top); }
    K.m(box(3, L, 5, { r: 1 }), wood, { at: [-(W / 2 + 2), 0, H - 3] }); K.m(box(3, L, 5, { r: 1 }), wood, { at: [-(W / 2 + 2), 0, top - 3] }); for (let i = 1; i < 16; i++) slat(-(W / 2 + 2), -L / 2 + (i * L) / 16, H - 6 - top, top);
    const fs = K.pivot("side", [W / 2 + 2, 0, 0], "z"); fs.userData.axis = "none"; // slides down
    K.m(box(3, L, 5, { r: 1 }), wood, { at: [0, 0, H - 3], parent: fs }); K.m(box(3, L, 5, { r: 1 }), wood, { at: [0, 0, top + 2], parent: fs }); for (let i = 1; i < 16; i++) slat(0, -L / 2 + (i * L) / 16, H - 8 - top - 4, top + 4, fs);
    K.m(box(W - 2, L - 2, 10, { r: 3 }), clothMat("floral", o.sheetCol || "#cfe3ef", [1, 2], 4), { at: [0, 0, top + 5], name: "mattress" });
    K.m(pillowGeo(32, 22, 6, 2), "#fbf6ee", { at: [0, L / 2 - 16, top + 13] }); K.m(displace(box(W - 10, 50, 4, { r: 2, seg: 3 }), 0.6, 0.08, 3), clothMat("check", o.blanketCol || "#f2c7cf", [1, 1], 2), { at: [0, -L / 2 + 32, top + 12] });
    // mobile: a bent rod from the head post, a hub that turns, five toys on threads
    K.m(tube([[-(W / 2 + 2), L / 2 + 2, H], [-(W / 2 + 2), L / 2 + 2, H + 40], [-(W / 2 - 14), L / 2 - 10, H + 52], [0, 10, H + 46]], 0.8, { rseg: 8 }), "#f4f1ea");
    const mb = K.pivot("mobile", [0, 10, H + 46], "z"); K.m(cyl(2.5, 2.5, 2, { seg: 14 }), "#f4f1ea", { parent: mb }); const toys = ["#f2b134", "#5cb8d6", "#e56a7c", "#8bc56f", "#b48de0"];
    toys.forEach((c, i) => { const a = (i / 5) * Math.PI * 2, p = [Math.cos(a) * 14, Math.sin(a) * 14, -2]; K.m(tube([[0, 0, 0], p], 0.25, { rseg: 4 }), "#ddd", { parent: mb }); K.m(tube([p, [p[0], p[1], -14]], 0.15, { rseg: 4 }), "#ccc", { parent: mb }); K.m(i % 2 ? sphere(2.6, { seg: 10 }) : box(4, 4, 4, { r: 1.2 }), c, { at: [p[0], p[1], -16], parent: mb }); });
    K.anchor("top", { at: [0, 0, top + 10], size: [W - 8, L - 10] }); K.anchor("head", { at: [0, L / 2 - 16, top + 15] });
    K.box([0, 0, H / 2], [W / 2 + 4, L / 2 + 4, H / 2], { name: "crib" }); },
  apply(K, st, f) { K.inst.pivots.side.position.z = -36 * clamp(st.side || 0); K.inst.pivots.mobile.rotation.z = st.mobile ? f * 0.012 : 0; } });

// ================================================================ BUNK BED
KIT.def("bunk", { label: "bunk bed: two decks, ladder, guard rail", size: [100, 200, 170], place: "floor",
  build(K, o) { const W = o.W || 92, L = o.L || 190, col = o.col || "#2f5d8a", z1 = 26, z2 = 120, FW = W + 6, FL = L + 6;
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.m(box(5, 5, z2 + 50, { r: 1 }), col, { at: [x * FW / 2, y * FL / 2, (z2 + 50) / 2] });
    for (const z of [z1, z2]) { for (const x of [-1, 1]) K.m(box(4, FL, 8, { r: 1 }), col, { at: [x * FW / 2, 0, z - 4] }); for (const y of [-1, 1]) K.m(box(FW, 4, 8, { r: 1 }), col, { at: [0, y * FL / 2, z - 4] }); }
    for (const y of [-1, 1]) { K.m(box(FW, 3, 22, { r: 1 }), col, { at: [0, y * FL / 2, z1 + 36] }); K.m(box(FW, 3, 26, { r: 1 }), col, { at: [0, y * FL / 2, z2 + 34] }); }
    K.m(box(3, FL * 0.62, 4, { r: 1 }), col, { at: [FW / 2, FL * 0.19, z2 + 30] }); K.m(box(3, 4, 28, { r: 1 }), col, { at: [FW / 2, -FL * 0.12, z2 + 16] }); // guard rail, gap at the foot for the ladder
    const lx = FW / 2 + 6, ly0 = -FL / 2 + 8, ly1 = -FL / 2 + 46; for (const y of [ly0, ly1]) K.m(box(3.5, 3.5, z2 + 32, { r: 1 }), col, { at: [lx, y, (z2 + 32) / 2] }); for (let z = 30; z < z2 + 20; z += 28) K.m(cyl(1.6, 1.6, ly1 - ly0, { seg: 10 }).rotateX(Math.PI / 2), shade(col, 0.15), { at: [lx, (ly0 + ly1) / 2, z] });
    const lo = Object.assign({}, o, { razai: o.razai ?? "folded", mattress: 14 }), Z1 = bedding(K, W, L, z1, Object.assign({}, lo, { sheetCol: o.sheetCol || "#d7dbe5" }));
    const a1 = K.inst.anchors.top, h1 = K.inst.anchors.head, s1 = K.inst.seats.pop(); delete K.inst.anchors.top; delete K.inst.anchors.head;
    const Z2 = bedding(K, W, L, z2, Object.assign({}, lo, { sheetCol: o.sheetCol2 || "#e5d7d0", razaiCol: o.razaiCol2 || "#2f6a4e" })); K.inst.seats.pop();
    K.inst.anchors.top2 = K.inst.anchors.top; K.inst.anchors.head2 = K.inst.anchors.head; K.inst.anchors.top = a1; K.inst.anchors.head = h1; K.inst.seats.push(s1);
    K.box([0, 0, Z1 / 2], [FW / 2, FL / 2, Z1 / 2], { name: "lower" }); K.box([0, 0, (z2 - 8 + Z2) / 2], [FW / 2, FL / 2, (Z2 - z2 + 8) / 2], { name: "upper" }); } });

// ================================================================ FOLDING NIVAR BED
KIT.def("foldBed", { label: "folding nivar bed (steel frame, cotton tape): fold 0 open .. 1 folded on its wheels", size: [80, 190, 45], place: "floor", states: { fold: 0 },
  build(K, o) { const W = o.W || 76, L = o.L || 186, H = 42, col = o.col || "#5b6b5f", half = L / 2;
    const nivar = canvasTex(256, 256, (x, w, h) => { x.fillStyle = "#e9e2cf"; x.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 32) for (let j = 0; j < h; j += 32) { x.fillStyle = ((i + j) / 32) % 2 ? "#c9b98f" : "#f3ecda"; x.fillRect(i + 2, j + 2, 28, 28); } x.fillStyle = "#3f6fa8"; x.fillRect(0, 120, w, 10); }); nivar.wrapS = nivar.wrapT = THREE.RepeatWrapping; nivar.repeat.set(W / 40, half / 40);
    const mk = (pv, s) => { for (const x of [-1, 1]) K.m(cyl(1.5, 1.5, half, { seg: 10 }).rotateX(Math.PI / 2), col, { at: [x * W / 2, s * half / 2, 0], parent: pv }); K.m(cyl(1.5, 1.5, W, { seg: 10 }).rotateY(Math.PI / 2), col, { at: [0, s * half, 0], parent: pv });
      K.m(box(W - 3, half - 3, 0.8), toon("#ffffff", { map: nivar }), { at: [0, s * half / 2, 0], parent: pv });
      const lg = K.pivot(s > 0 ? "legsH" : "legsF", [0, s * (half - 6), 0], "x", pv); /* the legs fold flat under the frame */
      for (const x of [-1, 1]) K.m(tube([[x * W / 2, 0, 0], [x * W / 2, -s * 8, -H / 2], [x * W / 2, 0, -H + 2]], 1.3, { rseg: 8 }), col, { parent: lg }); K.m(cyl(1.3, 1.3, W, { seg: 8 }).rotateY(Math.PI / 2), col, { at: [0, 0, -H + 2], parent: lg }); };
    const A = K.pivot("headHalf", [0, 0, H], "x"), B = K.pivot("footHalf", [0, 0, H], "x"); mk(A, 1); mk(B, -1);
    for (const x of [-1, 1]) K.m(cyl(4, 4, 2.5, { seg: 14 }).rotateY(Math.PI / 2), MAT.rubber, { at: [x * (W / 2 + 3), 0, 4] });
    K.m(pillowGeo(44, 30, 10, 3), o.pillowCol || "#e8e1cf", { at: [0, half - 22, 6], parent: A, name: "pillow" });
    K.anchor("top", { at: [0, 0, H + 1], size: [W - 6, L - 8] }); K.anchor("head", { at: [0, half - 22, H + 10] }); K.seat({ id: "edge", at: [W / 2 - 10, 0, H], yaw: -90, h: H });
    K.box([0, 0, H / 2], [W / 2, half, H / 2], { name: "bed" }); },
  apply(K, st) { const t = clamp(st.fold || 0); rotPivot(K.inst.pivots.headHalf, 88 * t); rotPivot(K.inst.pivots.footHalf, -88 * t); for (const pv of [K.inst.pivots.headHalf, K.inst.pivots.footHalf]) pv.position.z = 42 - t * 30; /* folded it stands upright on its wheels */ rotPivot(K.inst.pivots.legsH, -90 * t); rotPivot(K.inst.pivots.legsF, 90 * t); K.inst.parts.pillow.visible = t < 0.3; } });

// ================================================================ FLOOR BED (gadda)
KIT.def("floorBed", { label: "floor bed: durrie, gadda, pillow, razai (village / guest bed)", size: [110, 200, 16], place: "floor",
  build(K, o) { const W = o.W || (o.size === "double" ? 140 : 96), L = o.L || 194, T = o.T || 11, dur = clothMat("stripe", o.durrieCol || "#3e5a8a", [3, 1], 2);
    K.m(box(W + 30, L + 24, 0.8), dur, { at: [0, 0, 0.4] });
    K.m(displace(box(W, L, T, { r: 4.5, seg: 4 }), 0.5, 0.06, 6, { flatBottom: 2 }), clothMat(o.sheet || "floral", o.sheetCol || "#c9563e", [W / 70, L / 70], 5), { at: [0, 0, T / 2 + 0.8], name: "gadda" });
    for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) K.m(sphere(0.9, { seg: 6 }), "#f2e6c8", { at: [(j - 1) * W / 3.2, -L / 2 + (i + 0.5) * L / 7, T + 0.8] }); // the quilting tufts
    const Z = T + 0.8; K.m(pillowGeo(Math.min(50, W - 20), 32, 11, 2), o.pillowCol || "#efe9dc", { at: [0, L / 2 - 22, Z + 5], name: "pillow" });
    if ((o.razai ?? "folded") === "folded") K.m(displace(box(W - 18, 44, 15, { r: 6, seg: 4 }), 0.8, 0.08, 9), clothMat("razai", o.razaiCol || "#7a2f3a", [2, 2], 7), { at: [0, -L / 2 + 30, Z + 7.5], name: "razai" });
    K.anchor("top", { at: [0, 0, Z], size: [W - 6, L - 8] }); K.anchor("head", { at: [0, L / 2 - 22, Z + 10] }); K.seat({ id: "edge", at: [W / 2 - 14, 0, Z], yaw: -90, h: Z });
    K.box([0, 0, Z / 2], [W / 2, L / 2, Z / 2], { name: "gadda" }); } });

// ================================================================ PALNA (cradle)
KIT.def("palna", { label: "cradle: wooden palna swinging between posts, or a cloth jhula on a spring (state swing, degrees)", size: [70, 110, 110], place: "floor", states: { swing: 8, period: 90 },
  build(K, o) { const wood = o.col || "#8a5a2b", baby = o.blanketCol || "#f2d27a";
    if (o.style === "jhula") { const top = o.hookH || 230; // cloth jholi hanging from a hook on a spring (the floor point is under the hook)
      K.m(cyl(1, 1, 6, { seg: 8 }), STEEL, { at: [0, 0, top - 3] }); const sp = K.pivot("spring", [0, 0, top - 6], "none"); sp.userData.axis = "none";
      const coil = []; for (let i = 0; i <= 80; i++) { const a = i * 0.8; coil.push([Math.cos(a) * 2, Math.sin(a) * 2, -i * 0.3]); } K.m(tube(coil, 0.3, { rseg: 4 }), STEEL, { parent: sp });
      const bot = -26; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.m(tube([[0, 0, -24], [x * 22, y * 36, -24 - 76]], 0.4, { rseg: 4 }), "#d9c9a0", { parent: sp });
      K.m(displace(sphere(1, { seg: 20, th0: Math.PI / 2, thL: Math.PI / 2 }).scale(24, 40, 22), 0.6, 0.06, 4), toon(o.clothCol || "#b23a48", { side: "double", map: clothTex("floral", o.clothCol || "#b23a48", 3) }), { at: [0, 0, bot - 76], parent: sp, name: "jholi" });
      K.m(capsule([0, -9, 0], [0, 9, 0], 7, 7, { seg: 10 }), baby, { at: [0, -4, bot - 84], parent: sp }); K.m(sphere(6, { seg: 12 }), "#c98f6a", { at: [0, 18, bot - 82], parent: sp, name: "babyHead" });
      K.anchor("top", { at: [0, 0, top - 108], size: [30, 60] }); K.anchor("head", { at: [0, 18, top - 108] }); K.inst.jhula = true; return; }
    const W = 46, L = 86, z = 34, post = 96; // two A-frame posts, a basket hung on pins between them
    for (const y of [-1, 1]) { const Y = y * (L / 2 + 10); for (const x of [-1, 1]) K.m(tube([[x * 28, Y, 0], [0, Y, post]], 2.2, { rseg: 8 }), wood); K.m(box(64, 5, 4, { r: 1 }), shade(wood, -0.1), { at: [0, Y, 2] }); K.m(lathe([[0, 0], [3, 1], [3, 6], [0, 8]], 10), "#c9a24a", { at: [0, Y, post] }); }
    K.m(box(5, L + 22, 4, { r: 1 }), shade(wood, -0.1), { at: [0, 0, 6] });
    const sw = K.pivot("cradle", [0, 0, post - 4], "y"); // hinge along the long (y) axis: it rocks side to side
    for (const y of [-1, 1]) K.m(tube([[0, y * (L / 2 + 8), 0], [0, y * (L / 2), -20], [0, y * (L / 2 - 4), -(post - 4 - z - 30)]], 1.4, { rseg: 8 }), shade(wood, 0.1), { parent: sw });
    const zb = -(post - 4 - z); K.m(box(W, L, 3, { r: 1 }), wood, { at: [0, 0, zb], parent: sw });
    for (const x of [-1, 1]) { K.m(box(3, L, 26, { r: 1 }), wood, { at: [x * W / 2, 0, zb + 13], parent: sw }); for (let i = 0; i < 6; i++) K.m(sphere(1.6, { seg: 8 }), "#c9a24a", { at: [x * (W / 2 + 1.6), -L / 2 + 8 + i * (L - 16) / 5, zb + 20], parent: sw }); }
    for (const y of [-1, 1]) K.m(box(W, 3, 34, { r: 1.2 }), shade(wood, 0.06), { at: [0, y * L / 2, zb + 17], parent: sw });
    K.m(box(W - 4, L - 4, 6, { r: 2.5 }), clothMat("floral", o.sheetCol || "#f1e1c6", [1, 2], 3), { at: [0, 0, zb + 4], parent: sw });
    K.m(pillowGeo(22, 14, 5, 1), "#fbf6ee", { at: [0, L / 2 - 12, zb + 9], parent: sw });
    if (o.baby !== false) { K.m(capsule([0, -13, 0], [0, 13, 0], 8, 8, { seg: 10 }), baby, { at: [0, -6, zb + 13], parent: sw, name: "baby" }); K.m(sphere(6.4, { seg: 14 }), "#c98f6a", { at: [0, L / 2 - 14, zb + 13], parent: sw, name: "babyHead" }); }
    K.anchor("top", { at: [0, 0, z + 7], size: [W - 8, L - 8] }); K.anchor("head", { at: [0, L / 2 - 12, z + 12] }); K.anchor("rock", { at: [W / 2 + 4, 0, z + 26] }); // where a hand rocks it
    K.box([0, 0, post / 2], [34, L / 2 + 12, post / 2], { name: "palna" }); },
  apply(K, st, f) { const ph = Math.sin((f / (st.period || 90)) * Math.PI * 2);
    if (K.inst.jhula) { K.inst.pivots.spring.position.z = K.inst.pivots.spring.userData.z0 ??= K.inst.pivots.spring.position.z; K.inst.pivots.spring.position.z += ph * (st.swing || 0) * 0.5; K.inst.pivots.spring.rotation.x = ph * (st.swing || 0) * 0.25 * D2R; return; }
    rotPivot(K.inst.pivots.cradle, ph * (st.swing || 0)); } });

// ================================================================ DIWAN
KIT.def("diwan", { label: "low wooden diwan with a printed cover and round bolsters", size: [90, 195, 45], place: "floor",
  build(K, o) { const W = o.W || 86, L = o.L || 190, H = 32, wood = o.col || "#5a3a22", cov = o.coverCol || "#a8452f";
    K.m(box(W, L, 14, { r: 1.5 }), wood, { at: [0, 0, H - 7] }); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.m(lathe([[3.4, 0], [4, 4], [2.8, 10], [3.6, H - 14]], 12), shade(wood, -0.08), { at: [x * (W / 2 - 4), y * (L / 2 - 4), 0] });
    K.m(box(W + 2, L + 2, 10, { r: 3.5 }), clothMat("floral", cov, [W / 60, L / 60], 8), { at: [0, 0, H + 5], name: "gadda" });
    for (const s of [-1, 1]) K.m(box(W + 3, 1.2, 12, { r: 0.5 }), clothMat("stripe", shade(cov, -0.1), [2, 1], 1), { at: [0, s * (L / 2 + 1.5), H + 3] });
    const bol = clothMat("stripe", o.bolsterCol || "#d8a43a", [3, 1], 4); for (const y of [-1, 1]) K.m(capsule([-(W - 30) / 2, 0, 0], [(W - 30) / 2, 0, 0], 11, 11, { seg: 16 }), bol, { at: [0, y * (L / 2 - 14), H + 21], name: y > 0 ? "bolster" : "bolster2" });
    K.m(box(W * 0.5, 1, 1, {}), "#e8c15a", { at: [0, L / 2 - 2, H + 10] });
    const Z = H + 10; K.anchor("top", { at: [0, 0, Z], size: [W - 8, L - 40] }); K.anchor("head", { at: [0, L / 2 - 30, Z + 10] }); K.seat({ id: "edge", at: [W / 2 - 18, 0, Z], yaw: -90, h: Z }); K.seat({ id: "edge2", at: [W / 2 - 18, -50, Z], yaw: -90, h: Z });
    K.box([0, 0, Z / 2], [W / 2, L / 2, Z / 2], { name: "diwan" }); } });

// ================================================================ MOSQUITO NET
KIT.def("mosquitoNet", { label: "mosquito net hung over a bed from four strings (tucked / loose)", size: [140, 200, 200], place: "floor",
  build(K, o) { const W = (o.W || 137) + 10, L = (o.L || 190) + 10, base = o.base ?? 48, H = o.H || 200, net = toon(o.col || "#f2f2ee", { transparent: true, opacity: 0.32, side: "double", depthWrite: false });
    const sag = (x0, y0, x1, y1, z) => { const g = new THREE.PlaneGeometry(1, 1, 16, 12), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const u = P.getX(i) + 0.5, v = P.getY(i) + 0.5; const zz = lerp(o.loose ? base - 6 : base, z, v) - Math.sin(u * Math.PI) * (1 - v) * 0 - Math.sin(u * Math.PI) * v * 6; const bulge = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 3; const nx = -(y1 - y0), ny = x1 - x0, nl = Math.hypot(nx, ny);
        P.setXYZ(i, lerp(x0, x1, u) - (nx / nl) * bulge, lerp(y0, y1, u) - (ny / nl) * bulge, zz); } g.computeVertexNormals(); return g; };
    const top = base + (H - base) * 0.62; const c = [[-W / 2, -L / 2], [W / 2, -L / 2], [W / 2, L / 2], [-W / 2, L / 2]];
    for (let i = 0; i < 4; i++) K.m(sag(...c[i], ...c[(i + 1) % 4], top), net);
    const tg = new THREE.PlaneGeometry(W, L, 12, 16), P = tg.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setZ(i, top - (1 - Math.abs(2 * x / W) ** 2) * (1 - Math.abs(2 * y / L) ** 2) * 6); } tg.computeVertexNormals(); K.m(tg, net);
    for (const [x, y] of c) { K.m(tube([[x, y, top], [x * 1.08, y * 1.04, H]], 0.2, { rseg: 4 }), "#ddd"); K.m(sphere(1, { seg: 6 }), "#ddd", { at: [x, y, top] }); }
    K.anchor("top", { at: [0, 0, base], size: [W - 16, L - 16] }); } });

// ================================================================ BEDSIDE TABLE
KIT.def("bedside", { label: "bedside table: drawer, lamp (on), water glass", size: [42, 38, 95], place: "floor", states: { lamp: true },
  build(K, o) { const wood = o.col || "#6b4426", H = 52; K.m(box(42, 38, H - 4, { r: 1 }), wood, { at: [0, 0, (H - 4) / 2] }); K.m(box(46, 41, 3, { r: 1 }), shade(wood, 0.06), { at: [0, 0, H - 1.5] });
    K.m(box(36, 1, 12, { r: 0.6 }), shade(wood, 0.1), { at: [0, 19.2, H - 12] }); K.m(sphere(1.3, { seg: 8 }), "#c9a24a", { at: [0, 20.2, H - 12] });
    K.m(lathe([[0, 0], [7, 0], [7, 1.5], [2, 3], [1.4, 20], [0, 20]], 18), "#b9a07a", { at: [-9, -4, H] });
    K.m(lathe([[7, 0], [12, -14]], 24, { open: true }).translate(0, 0, 14), toon(o.shadeCol || "#efe0b8", { side: "double" }), { at: [-9, -4, H + 18], name: "shade" }); // the shade, wide at the bottom
    K.m(sphere(3.2, { seg: 12 }), "#fff8dc", { at: [-9, -4, H + 21], name: "bulb" }); K.light("lamp", "#ffd9a0", 0.7, 220, [-9, -4, H + 22]);
    K.m(lathe([[0, 0], [3, 0], [3.4, 11], [3.2, 11], [2.7, 0.6], [0, 0.6]], 16), glass(), { at: [10, 4, H] }); K.m(cyl(2.7, 2.7, 7, { seg: 14 }), toon("#bfe0ee", { transparent: true, opacity: 0.45 }), { at: [10, 4, H + 4.1] });
    K.anchor("top", { at: [6, 6, H], size: [20, 20] }); K.box([0, 0, H / 2], [22, 20, H / 2], { name: "table" }); },
  apply(K, st) { const l = K.inst.parts.lamp; l.intensity = st.lamp ? l.userData.base : 0; K.inst.parts.bulb.material = toon(st.lamp ? "#fff8dc" : "#d8d4c8"); } });
