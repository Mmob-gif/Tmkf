// kits/kitchen.js - THE KITCHEN KIT: a whole Indian / Nepali kitchen, real sizes, every piece working (states that light, boil,
// whistle, open, spin) and holdable (grips on everything a hand picks up):
//   cooking      gasStove (2 / 3 burners, blue flames per burner, knobs turn), chulha (mud stove, wood fire, smoke),
//                induction (display, ring glows)
//   furniture    counter (granite platform, cabinets, tiled wall, steel sink with a running tap), fridge (door opens, light, shelves
//                full), chimney (hood, lights), plateRack (plates, glasses, spoons), spiceShelf (jars with labels)
//   machines     mixer (jar spins / shakes), microwave (door, turntable, timer), kettle (boils, steam), waterFilter (steel
//                gravity filter or wall RO, tap runs)
//   vessels      pressureCooker (whistle: weight lifts + steam jet), kadhai (sabzi sizzles), tawa (roti raw / cooking / puffed),
//                pateela (lid on / ajar / off, boils), saucepan (chai boils up), fryPan (omelette), casserole (rotis inside),
//                tiffin (3 tiers), lota, jug
//   on the table thali (dal, sabzi, rice, roti, raita, achar, salad), cup (chai, saucer), kulhad, masalaDabba (7 spices,
//                lid), jars (rice / dal / atta / sugar, labelled), vegBasket, choppingBoard (chopped onion + tomato), knife,
//                ladle (karchi / palta / jhara / chamcha), chaklaBelan (dough ball -> roti, belan rolls), silBatta (chutney)
// Front is +y (knobs, doors, the side you stand at), up is +z, origin = the floor / surface point under the centre.
import * as THREE from "three";
import { KIT, rotPivot } from "./kit.js";
import { G, box, cyl, sphere, tube, lathe, torus, displace, capsule, extrude, roundRectPts, rectPts, ellipsoid } from "../core/geo.js";
import { toon, unlit, glass, canvasTex, redraw, FONT, MAT, shade } from "../core/mat.js";
import { V, D2R, clamp, lerp, rng } from "../core/util.js";

const STEEL = MAT.steel, CHROME = MAT.chrome || MAT.steel, BLACK = "#1e1f22", BRASS = "#c39a3e", ALU = "#b9bcc0", IRON = "#2c2b2a";
const dbl = (col, o = {}) => toon(col, Object.assign({ side: "double" }, o));
// an open vessel: bottom radius rb, top radius rt, height h, wall t, a rolled lip; solid wall (inside and outside both drawn)
const vessel = (rb, rt, h, t = 0.35, o = {}) => lathe([[0.01, 0], [rb * 0.92, 0], [rb, 0.6], ...(o.belly ? [[o.belly[0], o.belly[1]]] : []), [rt, h], [rt + 0.35, h + 0.15], [rt - t, h], ...(o.belly ? [[o.belly[0] - t, o.belly[1]]] : []), [rb - t, t + 0.6], [0.01, t]], o.seg ?? 32);
// a round content surface (liquid / food) of radius r at height z, lumpy if `lump`
const fill = (r, lump = 0, seed = 1) => (lump ? displace(cyl(r, r, 1.2, { seg: 28 }), lump, 0.35, seed) : cyl(r, r, 0.8, { seg: 28 }));
// steam: puffs that rise, grow and thin out (apply: steamStep)
function steam(K, name, at, n = 7, parent) { const g = K.pivot(name, at, "none", parent); const m = toon("#f6f6f4", { opacity: 0.32 }); for (let i = 0; i < n; i++) K.m(sphere(1, { seg: 8 }), m, { parent: g }); return g; }
function steamStep(g, f, amt = 1, rise = 26, spread = 3) { g.visible = amt > 0.02; if (!g.visible) return; const n = g.children.length;
  g.children.forEach((m, i) => { const t = (f * 0.012 + i / n) % 1; m.position.set(Math.sin(i * 2.3 + f * 0.04) * spread * t, Math.cos(i * 1.7 + f * 0.03) * spread * t, t * rise * amt);
    m.scale.setScalar(Math.max(0.01, (1.2 + t * 4.5) * amt * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5 + 0.2) * (1 - t * 0.5))); }); }
// gas flames: a ring of little blue tongues (apply: flameStep)
function flameRing(K, name, at, R, n = 16, parent) { const g = K.pivot(name, at, "none", parent); const inner = unlit("#4f8dff", { opacity: 0.85 }), tip = unlit("#a8d0ff", { opacity: 0.6 });
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, f = G("fl" + i); f.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); f.rotation.z = a; g.add(f);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.4, 6).rotateZ(-Math.PI / 2 + 0.5).rotateX(0), inner); c.geometry.rotateX(Math.PI / 2); c.position.x = 0.6; f.add(c);
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.2, 5), tip); c2.geometry.rotateX(Math.PI / 2); c2.position.set(1.4, 0, 1.6); f.add(c2); } return g; }
function flameStep(g, f, lvl) { g.visible = lvl > 0.02; if (!g.visible) return; g.children.forEach((c, i) => { const s = (0.45 + lvl * 0.75) * (0.85 + 0.15 * Math.sin(f * 0.9 + i * 1.7)); c.scale.set(s, 1, s); }); }
// wood fire: orange / yellow tongues that flicker (chulha)
function fire(K, name, at, n = 9, parent) { const g = K.pivot(name, at, "none", parent); const cols = ["#ff7a1a", "#ffb22e", "#ffd75a"]; const r = rng(3);
  for (let i = 0; i < n; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.6 + r() * 1.4, 7 + r() * 6, 7), unlit(cols[i % 3], { opacity: 0.9 })); c.geometry.rotateX(Math.PI / 2); c.geometry.translate(0, 0, 4); c.position.set((r() - 0.5) * 12, (r() - 0.5) * 6, 0); g.add(c); } return g; }
function fireStep(g, f, lvl) { g.visible = lvl > 0.02; if (!g.visible) return; g.children.forEach((c, i) => { const s = lvl * (0.7 + 0.3 * Math.sin(f * 0.6 + i * 2.1) + 0.15 * Math.sin(f * 1.7 + i)); c.scale.set(0.8 + 0.2 * s, 0.8 + 0.2 * s, Math.max(0.05, s)); c.rotation.z = Math.sin(f * 0.3 + i) * 0.2; }); }
const label = (text, col = "#f4ecd8", ink = "#5a2a14", w = 128, h = 64) => canvasTex(w, h, (x, W, H) => { x.fillStyle = col; x.fillRect(0, 0, W, H); x.strokeStyle = ink; x.lineWidth = 3; x.strokeRect(3, 3, W - 6, H - 6); x.fillStyle = ink; x.textAlign = "center"; x.font = `700 ${Math.round(H * 0.5)}px ${FONT}`; x.fillText(text, W / 2, H * 0.68); });
let ROTI = null; const rotiTex = () => ROTI || (ROTI = canvasTex(128, 128, (x, w, h) => { x.fillStyle = "#e6c48a"; x.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 60; i++) { x.fillStyle = r() < 0.5 ? "#a8743a" : "#c79650"; x.beginPath(); x.ellipse(r() * w, r() * h, 2 + r() * 5, 1.5 + r() * 3, r() * 3, 0, 7); x.fill(); } }));
const roti = (r = 8.5, puff = 0) => (puff ? ellipsoid(r, r, 0.4 + puff * 3.2, { seg: 20 }) : cyl(r, r, 0.35, { seg: 28 }));
const handleGrip = (K, name, at, axis, r, h, into, thumb, style = "power", pivot) => K.grip(name, { at, into, thumb, prim: { type: "cyl", c: at, axis, r, h }, style, pivot });

// ================================================================ COOKING
KIT.def("gasStove", { label: "gas stove (2 / 3 burners; flames, knobs)", size: [72, 38, 12], place: "surface", states: { on: [0, 0, 0] },
  build(K, o) { const n = o.burners || 2, W = n === 3 ? 88 : 72, D = 38, H = 9;
    K.m(box(W, D, H, { r: 1.5 }), STEEL, { at: [0, 0, H / 2] }); K.m(box(W - 1, D - 1, 0.6, { r: 0.4 }), toon("#0c0d10", { emissive: "#222831", ei: 0.25 }), { at: [0, 0, H + 0.1] }); // toughened glass top
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.m(cyl(1.6, 1.8, 1.5, { seg: 10 }), MAT.rubber, { at: [x * (W / 2 - 5), y * (D / 2 - 5), -0.6] });
    const xs = n === 3 ? [-28, 0, 28] : [-17, 17];
    xs.forEach((x, i) => { const y = -2; K.m(cyl(6.2, 6.6, 1.2, { seg: 28 }), BLACK, { at: [x, y, H + 0.9] }); K.m(cyl(4.2, 4.6, 1.2, { seg: 24 }), BRASS, { at: [x, y, H + 2] }); K.m(cyl(2.2, 2.2, 0.8, { seg: 18 }), BLACK, { at: [x, y, H + 2.8] });
      for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + 0.3; K.m(box(5.5, 1.1, 1.6, { r: 0.3 }), BLACK, { at: [x + Math.cos(a) * 7.6, y + Math.sin(a) * 7.6, H + 3], yaw: a / D2R }); } // pan support prongs
      K.m(torus(10, 0.7, { ts: 30, rs: 6 }), BLACK, { at: [x, y, H + 2.2] });
      flameRing(K, "flame" + i, [x, y, H + 2.4], 4.4, 18);
      const kb = K.pivot("knob" + i, [x, D / 2 + 0.4, H / 2], "y"); K.m(cyl(2.2, 2.4, 2.2, { seg: 18 }).rotateX(Math.PI / 2), BLACK, { at: [0, 1.1, 0], parent: kb }); K.m(box(0.8, 1, 3.4, { r: 0.3 }), "#cfd3d8", { at: [0, 2.3, 0], parent: kb });
      K.anchor("burner" + (i + 1), { at: [x, y, H + 3.8], size: [20, 20] }); K.grip("knob" + (i + 1), { at: [x, D / 2 + 3.5, H / 2], into: [0, -1, 0], thumb: [0, 0, 1], prim: { type: "cyl", c: [x, D / 2 + 1.5, H / 2], axis: [0, 1, 0], r: 2.3, h: 2.2 }, style: "pinch" }); });
    K.m(tube([[W / 2 - 3, -D / 2 + 4, H / 2], [W / 2 + 6, -D / 2 + 4, H / 2], [W / 2 + 14, -D / 2 - 6, -2]], 0.8, { rseg: 8 }), "#ff8a1e"); // the orange gas pipe
    K.inst.nB = xs.length; K.box([0, 0, H / 2], [W / 2, D / 2, H / 2], { name: "stove" }); },
  apply(K, st, f) { for (let i = 0; i < K.inst.nB; i++) { const v = clamp((st.on || [])[i] || 0); flameStep(K.inst.pivots["flame" + i], f, v); rotPivot(K.inst.pivots["knob" + i], -v * 120); } } });

KIT.def("chulha", { label: "mud chulha (two mouths), firewood, fire, smoke", size: [70, 40, 24], place: "floor", states: { fire: 0.8 },
  build(K, o) { const mud = o.col || "#9a6a45", H = 22;
    const shapeU = (x0) => { K.m(displace(box(6, 30, H, { r: 2.5, seg: 3 }), 0.5, 0.3, x0 + 3), mud, { at: [x0 - 9, 0, H / 2] }); K.m(displace(box(6, 30, H, { r: 2.5, seg: 3 }), 0.5, 0.3, x0 + 5), mud, { at: [x0 + 9, 0, H / 2] }); K.m(displace(box(24, 6, H, { r: 2.5, seg: 3 }), 0.5, 0.3, x0), mud, { at: [x0, -12, H / 2] });
      for (const a of [0, 2.1, 4.2]) K.m(sphere(2.4, { seg: 10 }), shade(mud, -0.05), { at: [x0 + Math.cos(a + 1.57) * 9, Math.sin(a + 1.57) * 9, H + 1] }); }; // the three humps a pot sits on
    shapeU(-16); shapeU(16); K.m(cyl(30, 34, 1, { seg: 30 }), shade(mud, 0.08), { at: [0, 2, 0.5], name: "lipai" });
    K.m(cyl(9, 9, 1.4, { seg: 18 }), "#4a4440", { at: [-16, 2, 1.5] }); K.m(cyl(9, 9, 1.4, { seg: 18 }), "#4a4440", { at: [16, 2, 1.5] }); // ash
    const r = rng(4); for (let i = 0; i < 4; i++) { const x = (i < 2 ? -16 : 16) + (r() - 0.5) * 4; K.m(displace(cyl(1.6, 1.9, 46, { seg: 8 }), 0.25, 0.4, i).rotateX(Math.PI / 2), "#6b4a2c", { at: [x, 16 + r() * 4, 3], yaw: (r() - 0.5) * 20 }); K.m(sphere(1.7, { seg: 8 }), "#ff6a1a", { at: [x, -6, 3] }); }
    fire(K, "fireL", [-16, 0, 2.5], 9); fire(K, "fireR", [16, 0, 2.5], 7); steam(K, "smoke", [0, 0, H + 4], 9); K.light("glow", "#ff9a40", 0.7, 260, [0, 6, 8]);
    K.anchor("potL", { at: [-16, 0, H + 3], size: [24, 24] }); K.anchor("potR", { at: [16, 0, H + 3], size: [24, 24] }); K.anchor("blow", { at: [0, 24, 6] }); // where you sit and blow (phunkni)
    K.box([0, 0, H / 2], [34, 15, H / 2], { name: "chulha" }); },
  apply(K, st, f) { const v = clamp(st.fire ?? 0.8); fireStep(K.inst.pivots.fireL, f, v); fireStep(K.inst.pivots.fireR, f * 1.1 + 7, v * 0.85); steamStep(K.inst.pivots.smoke, f * 0.7, v * 0.9, 60, 8);
    K.inst.pivots.smoke.children.forEach((m) => (m.material = toon("#8d8a86", { opacity: 0.28 }))); const l = K.inst.parts.glow; l.intensity = l.userData.base * v * (0.85 + 0.15 * Math.sin(f * 0.7)); } });

KIT.def("induction", { label: "induction cooktop (display, ring glows)", size: [30, 36, 7], place: "surface", states: { on: 0, power: 1600 },
  build(K) { K.m(box(29, 36, 6, { r: 1.2 }), "#2a2b2f", { at: [0, 0, 3] }); K.m(box(28, 27, 0.4, { r: 0.3 }), "#08090b", { at: [0, 3.5, 6.1] }); K.m(torus(8, 0.25, { ts: 40, rs: 4 }), toon("#5a5d63"), { at: [0, 3.5, 6.35], name: "ring" });
    const t = canvasTex(160, 40, () => {}); K.inst.dTex = t; K.m(new THREE.PlaneGeometry(14, 3.5), unlit("#ffffff", { map: t }), { at: [0, -13.5, 6.32] }); K.anchor("top", { at: [0, 3.5, 6.4], size: [24, 24] }); K.box([0, 0, 3], [14.5, 18, 3]); },
  apply(K, st, f) { K.inst.parts.ring.material = st.on ? unlit("#ff5a2a") : toon("#5a5d63"); const k = st.on + "|" + st.power; if (K.inst.dTex.userData.k === k) return; K.inst.dTex.userData.k = k;
    redraw(K.inst.dTex, (x, w, h) => { x.fillStyle = "#08090b"; x.fillRect(0, 0, w, h); x.fillStyle = st.on ? "#ff4a2a" : "#3a1a14"; x.font = `700 30px monospace`; x.textAlign = "center"; x.fillText(st.on ? String(st.power) : "OFF", w / 2, 31); }); } });

// ================================================================ FURNITURE
KIT.def("counter", { label: "kitchen platform: granite top, cabinets, tiled wall, steel sink with tap", size: [240, 62, 85], place: "floor", states: { water: false },
  build(K, o) { const W = o.W || 240, D = 62, H = 85, T = 3, carc = o.col || "#e8e2d4", gran = o.top || "#2b2a2c", sx = o.sink === false ? null : (o.sinkX ?? W / 2 - 50), SW = 52, SD = 42;
    const gt = canvasTex(256, 256, (x, w, h) => { x.fillStyle = gran; x.fillRect(0, 0, w, h); const r = rng(2); for (let i = 0; i < 900; i++) { x.fillStyle = ["#6a6466", "#9a9090", "#141214", "#b8a890"][i % 4]; x.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1 + r() * 2); } }); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(W / 80, 1);
    const gm = toon("#ffffff", { map: gt }), top = (x0, x1, y0, y1) => x1 - x0 > 0.5 && y1 - y0 > 0.5 && K.m(box(x1 - x0, y1 - y0, T, { r: 0.4 }), gm, { at: [(x0 + x1) / 2, (y0 + y1) / 2, H - T / 2] });
    if (sx == null) top(-W / 2, W / 2, -D / 2, D / 2 + 2); else { top(-W / 2, sx - SW / 2, -D / 2, D / 2 + 2); top(sx + SW / 2, W / 2, -D / 2, D / 2 + 2); top(sx - SW / 2, sx + SW / 2, -D / 2, -SD / 2 - 2); top(sx - SW / 2, sx + SW / 2, SD / 2 - 2, D / 2 + 2); }
    K.m(box(W, D - 4, H - T - 10, { r: 0.6 }), carc, { at: [0, -2, (H - T - 10) / 2 + 10] }); K.m(box(W - 2, D - 8, 10), "#3a3634", { at: [0, -5, 5] }); // carcass + recessed plinth
    const nd = Math.max(1, Math.round(W / 60)), dw = W / nd; K.inst.doors = [];
    for (let i = 0; i < nd; i++) { const x0 = -W / 2 + i * dw, cx = x0 + dw / 2, hinge = i % 2 ? 1 : -1, pv = K.pivot("door" + i, [cx + hinge * (dw / 2 - 0.5), D / 2 - 2, 10], "z");
      K.m(box(dw - 1.5, 1.8, H - T - 12, { r: 0.5 }), shade(o.door || "#8a5a3a", (i % 2) * 0.03), { at: [-hinge * (dw / 2 - 1.25), 0.9, (H - T - 12) / 2 + 0.5], parent: pv }); K.m(box(1.2, 1.6, 12, { r: 0.5 }), CHROME, { at: [-hinge * (dw - 6), 2.4, H - T - 22], parent: pv }); K.inst.doors.push([pv, hinge]); }
    K.m(box(W, 1.4, 4, { r: 0.4 }), shade(o.door || "#8a5a3a", -0.1), { at: [0, D / 2 - 1.3, H - T - 2] });
    if (o.wall !== false) { const tt = canvasTex(256, 128, (x, w, h) => { x.fillStyle = o.tile || "#e9efe9"; x.fillRect(0, 0, w, h); x.strokeStyle = "#c7cfc8"; x.lineWidth = 3; for (let i = 0; i <= w; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } for (let j = 0; j <= h; j += 32) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); } x.fillStyle = "#6f9fb0"; x.fillRect(0, 60, w, 8); });
      tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(W / 80, 1); K.m(box(W, 1.2, 60, { r: 0.2 }), toon("#ffffff", { map: tt }), { at: [0, -D / 2 - 0.6, H + 30] }); }
    if (sx != null) { const sd = 20, bz = H - sd; // the steel basin hangs from the hole
      K.m(box(SW - 2, SD - 2, 0.6), STEEL, { at: [sx, 0, bz] }); for (const s of [-1, 1]) { K.m(box(0.6, SD, sd), dbl(STEEL), { at: [sx + s * (SW / 2 - 1), 0, bz + sd / 2] }); K.m(box(SW, 0.6, sd), dbl(STEEL), { at: [sx, s * (SD / 2 - 1), bz + sd / 2] }); }
      K.m(cyl(2.4, 2.4, 0.4, { seg: 16 }), "#6a6d72", { at: [sx, 0, bz + 0.5] }); K.m(box(SW + 2, SD + 2, 0.5), STEEL, { at: [sx, 0, H + 0.15] }).visible = false;
      const tp = [sx, -SD / 2 - 6, H]; K.m(cyl(1.6, 2.2, 4, { seg: 14 }), CHROME, { at: [tp[0], tp[1], H + 2] }); K.m(tube([[tp[0], tp[1], H + 3], [tp[0], tp[1], H + 26], [tp[0], tp[1] + 7, H + 30], [tp[0], tp[1] + 15, H + 22]], 1.1, { rseg: 10 }), CHROME);
      const tv = K.pivot("tapLever", [tp[0], tp[1], H + 14], "x"); K.m(box(1.4, 8, 1.2, { r: 0.4 }), CHROME, { at: [0, -4, 0], parent: tv });
      K.m(cyl(0.55, 0.9, H + 21 - bz, { seg: 10 }), toon("#cfe6f2", { opacity: 0.6 }), { at: [tp[0], tp[1] + 15, (H + 21 + bz) / 2], name: "water" });
      K.anchor("sink", { at: [sx, 0, bz + 0.6], size: [SW - 6, SD - 6] }); K.grip("tap", { at: [tp[0], tp[1] - 8, H + 14], into: [0, 1, 0], thumb: [0, 0, 1], prim: { type: "box", c: [tp[0], tp[1] - 4, H + 14], size: [1.4, 8, 1.2] }, style: "pinch" }); }
    const left = sx == null ? 0 : (-W / 2 + sx - SW / 2) / 2; K.anchor("top", { at: [left, 4, H], size: [sx == null ? W - 10 : sx - SW / 2 + W / 2 - 10, D - 14] });
    K.anchor("stove", { at: [sx == null ? -W / 4 : Math.max(-W / 2 + 45, sx - SW / 2 - 60), 0, H], size: [80, 40] }); K.anchor("stand", { at: [0, D / 2 + 22, 0] });
    if (sx == null) K.box([0, 0, H / 2], [W / 2, D / 2, H / 2], { name: "counter" });
    else { K.box([(-W / 2 + sx - SW / 2) / 2, 0, H / 2], [(sx - SW / 2 + W / 2) / 2, D / 2, H / 2], { name: "counterL" }); K.box([(sx + SW / 2 + W / 2) / 2, 0, H / 2], [(W / 2 - sx - SW / 2) / 2, D / 2, H / 2], { name: "counterR" }); K.box([sx, 0, (H - 20) / 2], [SW / 2, D / 2, (H - 20) / 2], { name: "underSink" }); } },
  apply(K, st, f) { if (K.inst.parts.water) { K.inst.parts.water.visible = !!st.water; K.inst.parts.water.scale.x = K.inst.parts.water.scale.y = 1 + 0.08 * Math.sin(f * 1.3); rotPivot(K.inst.pivots.tapLever, st.water ? 25 : 0); }
    (K.inst.doors || []).forEach(([pv, h], i) => rotPivot(pv, h * 95 * clamp((st.doors || [])[i] || 0))); } });

KIT.def("fridge", { label: "single-door fridge (door opens, light, shelves full)", size: [60, 66, 160], place: "floor", states: { door: 0 },
  build(K, o) { const W = 60, D = 62, H = o.H || 160, body = o.col || "#b8c3cc", t = 2.5, IN = "#eef2f4", fz = 34;
    K.m(box(W, t, H, { r: 1 }), body, { at: [0, -D / 2 + t / 2, H / 2] }); for (const s of [-1, 1]) K.m(box(t, D, H, { r: 1 }), body, { at: [s * (W / 2 - t / 2), 0, H / 2] });
    K.m(box(W, D, t, { r: 1 }), body, { at: [0, 0, H - t / 2] }); K.m(box(W, D, 10, { r: 1 }), shade(body, -0.15), { at: [0, 0, 5] });
    K.m(box(W - 2 * t, D - t - 1, H - 13, {}), dbl(IN), { at: [0, 0.5, (H + 7) / 2] }).material = toon(IN, { side: "double" }); K.inst.parts.liner = null;
    const inner = K.m(box(W - 2 * t - 0.4, 0.5, H - 14), IN, { at: [0, -D / 2 + t + 0.4, (H + 7) / 2] });
    K.m(box(W - 8, D - 14, fz - 4, { r: 1 }), "#dde6ea", { at: [0, -2, H - fz / 2 - 3] }); K.m(box(W - 8, 1, fz - 6, { r: 0.6 }), glass("#cfe6f2", { opacity: 0.35 }), { at: [0, D / 2 - 9, H - fz / 2 - 3] }); // freezer
    for (const z of [42, 72, 100]) K.m(box(W - 2 * t - 1, D - 10, 0.6), glass("#dff0f6", { opacity: 0.4 }), { at: [0, -2, z] });
    K.m(box(W - 8, D - 14, 16, { r: 1.5 }), toon("#cfe6ef", { opacity: 0.55 }), { at: [0, -2, 20] }); // crisper
    const r = rng(5), food = [["#e8eef0", 6, 3.5, 18], ["#d23a2a", 4, 4, 9], ["#f2c94c", 5, 5, 12], ["#6aa84f", 3, 3, 14], ["#fff3d6", 7, 7, 6]]; // milk / tomatoes / dahi / sauce / box
    [44, 74].forEach((z, j) => food.forEach(([c, w, d, h], i) => { if (r() < 0.25) return; const x = -W / 2 + 10 + i * 10; (i % 2 ? K.m(cyl(w / 2, w / 2, h, { seg: 12 }), c, { at: [x, -4 + r() * 6, z + h / 2 + 0.3] }) : K.m(box(w, d, h, { r: 1 }), c, { at: [x, -4 + r() * 6, z + h / 2 + 0.3] })); }));
    for (let i = 0; i < 4; i++) K.m(sphere(2.6, { seg: 10 }), ["#d23a2a", "#e8a13a", "#7cb342", "#c0392b"][i], { at: [-15 + i * 8, -2, 15] });
    const dv = K.pivot("door", [W / 2, D / 2, 10], "z"); K.m(box(W, 4, H - 10, { r: 1.5 }), body, { at: [-W / 2, 2, (H - 10) / 2], parent: dv });
    K.m(box(2, 3, 34, { r: 0.8 }), shade(body, -0.25), { at: [-W + 4, 5, H / 2 + 10], parent: dv }); K.m(box(W - 8, 1, H - 20), IN, { at: [-W / 2, -0.3, (H - 10) / 2], parent: dv });
    for (const z of [26, 62, 98]) { K.m(box(W - 10, 9, 0.8), "#e6ecef", { at: [-W / 2, -5, z], parent: dv }); K.m(box(W - 10, 0.6, 6), toon("#d6e8f0", { opacity: 0.6 }), { at: [-W / 2, -9.5, z + 3], parent: dv }); }
    for (let i = 0; i < 4; i++) K.m(lathe([[0.01, 0], [3.2, 0], [3.2, 18], [1.2, 22], [1.2, 25], [0.01, 25]], 12), ["#4a8f3c", "#e6eef2", "#3d6db5", "#8a3a2a"][i], { at: [-W + 12 + i * 11, -5, 27], parent: dv }); // bottles in the door
    K.m(box(10, 0.4, 4), "#5a6770", { at: [-W / 2, 4.1, H - 30], parent: dv }); K.light("light", "#f6fbff", 0.5, 140, [0, 0, H - 40]);
    K.grip("handle", { at: [-W + 4, 9, H / 2 + 10], into: [0, -1, 0], thumb: [0, 0, 1], prim: { type: "box", c: [-W + 4, 5, H / 2 + 10], size: [2, 3, 34] }, style: "power", pivot: "door" });
    K.anchor("top", { at: [0, 0, H], size: [W - 6, D - 6] }); K.anchor("shelf1", { at: [0, -2, 42.3], size: [W - 10, D - 14] }); K.anchor("stand", { at: [-10, D / 2 + 30, 0] });
    K.box([0, 0, H / 2], [W / 2, D / 2, H / 2], { name: "fridge" }); },
  apply(K, st) { const d = clamp(st.door || 0); rotPivot(K.inst.pivots.door, -105 * d); const l = K.inst.parts.light; l.intensity = d > 0.05 ? l.userData.base : 0; } });

KIT.def("chimney", { label: "kitchen chimney (hood + duct, lights)", size: [90, 50, 100], place: "floor", states: { light: true, fan: 0 },
  build(K, o) { const z0 = o.z ?? 150, W = o.W || 90, col = o.col || "#2a2b2e";
    K.m(lathe([[0.01, 0], [1, 0]], 4), col).visible = false;
    const hood = new THREE.CylinderGeometry(0.5, 1, 1, 4, 1).rotateY(Math.PI / 4).rotateX(Math.PI / 2); hood.scale(W * 0.71, 50 * 0.71, 22).translate(0, 0, 11); K.m(hood, col, { at: [0, 0, z0] });
    K.m(box(W, 50, 3, { r: 0.6 }), shade(col, 0.15), { at: [0, 0, z0 + 1.5] }); K.m(box(28, 26, 70, { r: 0.8 }), col, { at: [0, -10, z0 + 22 + 35] });
    for (const x of [-1, 1]) K.m(box(8, 4, 0.4), "#fff7dc", { at: [x * 30, 14, z0 - 0.1], name: x < 0 ? "lampL" : "lampR" }); K.light("hoodLight", "#fff1d0", 0.35, 120, [0, 10, z0 - 4]);
    K.m(box(W - 10, 30, 0.4), "#6d7075", { at: [0, -4, z0 - 0.1] }); K.m(box(24, 1, 5, { r: 0.4 }), "#111", { at: [0, 25.3, z0 + 3] }); },
  apply(K, st) { const on = !!st.light; K.inst.parts.hoodLight.intensity = on ? K.inst.parts.hoodLight.userData.base : 0; for (const n of ["lampL", "lampR"]) K.inst.parts[n].material = on ? unlit("#fff7dc") : toon("#9a9a90"); } });

KIT.def("plateRack", { label: "steel plate rack: plates, glasses, spoon stand", size: [60, 26, 50], place: "surface",
  build(K, o) { const W = 60, D = 26, H = 48;
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.m(cyl(0.6, 0.6, H, { seg: 6 }), STEEL, { at: [x * W / 2, y * D / 2, H / 2] });
    for (const z of [2, 24, H]) for (const y of [-1, 1]) K.m(cyl(0.4, 0.4, W, { seg: 6 }).rotateY(Math.PI / 2), STEEL, { at: [0, y * D / 2, z] });
    for (let i = 0; i < 14; i++) K.m(cyl(0.25, 0.25, 12, { seg: 4 }), STEEL, { at: [-W / 2 + 3 + i * 4, D / 2, 30] });
    for (let i = 0; i < 9; i++) K.m(lathe([[0.01, 0], [8, 0], [13, 1.2], [13.5, 2], [13, 2.1], [7.6, 0.5], [0.01, 0.5]], 28).rotateY(Math.PI / 2 + 0.12), STEEL, { at: [-24 + i * 3.4, 0, 27 + 13] }); // thalis standing
    for (let i = 0; i < 6; i++) K.m(lathe([[0.01, 0], [3.2, 0], [3.8, 11], [3.5, 11], [2.9, 0.4], [0.01, 0.4]], 16).rotateX(Math.PI), STEEL, { at: [-22 + i * 8, -4, 14] }); // glasses upside down
    K.m(cyl(3.5, 3, 12, { seg: 14, base: true }), STEEL, { at: [W / 2 - 7, -6, 2] }); for (let i = 0; i < 5; i++) K.m(capsule([0, 0, 0], [Math.sin(i) * 2, Math.cos(i) * 2, 18], 0.4), STEEL, { at: [W / 2 - 7, -6, 4] });
    K.anchor("top", { at: [0, 0, H] }); K.box([0, 0, H / 2], [W / 2, D / 2, H / 2]); } });

KIT.def("spiceShelf", { label: "wall shelf of labelled jars (namak, haldi, mirch ...)", size: [70, 16, 40], place: "floor",
  build(K, o) { const z0 = o.z ?? 120, W = 70, wood = o.col || "#7a5130", L = o.labels || ["नमक", "हल्दी", "मिर्च", "धनिया", "जीरा", "राई", "चाय", "चीनी"], C = ["#f4f4f0", "#e8b51e", "#c8321e", "#9a8a3e", "#8a6a3a", "#3a2a1a", "#3a2416", "#f8f8f8"];
    for (const z of [0, 20]) K.m(box(W, 16, 1.8, { r: 0.4 }), wood, { at: [0, 0, z0 + z] }); for (const x of [-1, 1]) K.m(box(1.8, 16, 22, { r: 0.4 }), wood, { at: [x * (W / 2 - 0.9), 0, z0 + 10] });
    L.forEach((t, i) => { const row = i < 4 ? 0 : 20, x = -W / 2 + 10 + (i % 4) * 16.5, z = z0 + row + 1;
      K.m(cyl(4.2, 4.2, 12, { seg: 18, base: true }), glass("#eef6f8", { opacity: 0.3 }), { at: [x, 0, z] }); K.m(cyl(3.9, 3.9, 8, { seg: 16, base: true }), C[i % 8], { at: [x, 0, z + 0.3] });
      K.m(cyl(4.4, 4.4, 1.6, { seg: 18, base: true }), "#c0392b", { at: [x, 0, z + 12] }); K.m(new THREE.PlaneGeometry(6, 3).rotateX(Math.PI / 2).rotateZ(Math.PI), toon("#ffffff", { map: label(t) }), { at: [x, 4.3, z + 5] }); });
    K.anchor("top", { at: [0, 0, z0 + 21], size: [W - 6, 12] }); } });

// ================================================================ MACHINES
KIT.def("mixer", { label: "mixer grinder (jar spins, shakes)", size: [24, 22, 42], place: "surface", states: { on: 0, content: "#d9c07a" },
  build(K, o) { const col = o.col || "#f2f2f0";
    K.m(lathe([[0.01, 0], [11, 0], [11, 2], [10, 14], [9, 18], [0.01, 18]], 24), col); K.m(box(14, 3, 10, { r: 1.2 }), "#2a2b30", { at: [0, 9, 8] });
    const kb = K.pivot("knob", [0, 10.6, 8], "y"); K.m(cyl(2.4, 2.4, 2.4, { seg: 14 }).rotateX(Math.PI / 2), "#c0392b", { parent: kb }); K.m(box(0.8, 1.2, 3.6, { r: 0.3 }), "#fff", { at: [0, 1.3, 0], parent: kb });
    const jar = K.pivot("jar", [0, 0, 18], "none"); K.m(lathe([[0.01, 0], [5.5, 0], [6, 2], [8.5, 18], [8.8, 19], [8.2, 19], [5.4, 2.2], [0.01, 2.2]], 24), STEEL, { parent: jar });
    K.m(cyl(9, 9, 2, { seg: 24 }), "#2a2b30", { at: [0, 0, 20], parent: jar }); K.m(cyl(3, 3, 3, { seg: 14 }), "#2a2b30", { at: [0, 0, 22], parent: jar });
    for (const s of [1]) K.m(tube([[s * 8, 0, 16], [s * 12, 0, 14], [s * 12, 0, 6], [s * 7, 0, 3]], 1, { rseg: 8 }), "#2a2b30", { parent: jar });
    const sw = K.pivot("swirl", [0, 0, 8], "z", jar); K.m(fill(6.6, 0.6, 2), toon("#d9c07a"), { parent: sw, name: "content" });
    K.grip("knob", { at: [0, 13, 8], into: [0, -1, 0], thumb: [0, 0, 1], prim: { type: "cyl", c: [0, 11, 8], axis: [0, 1, 0], r: 2.4, h: 2.4 }, style: "pinch" });
    K.grip("lid", { at: [0, 0, 26], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "cyl", c: [0, 0, 22], axis: [0, 0, 1], r: 3, h: 3 }, style: "power" }); K.box([0, 0, 20], [11, 11, 20]); },
  apply(K, st, f) { const on = clamp(+st.on || 0), j = K.inst.pivots.jar; j.position.x = on * Math.sin(f * 3.1) * 0.15; j.position.y = on * Math.cos(f * 2.7) * 0.15; K.inst.pivots.swirl.rotation.z = on * f * 1.3; K.inst.pivots.swirl.scale.z = 1 + on * 2.5;
    rotPivot(K.inst.pivots.knob, on * 60); K.inst.parts.content.material = toon(st.content || "#d9c07a"); } });

KIT.def("microwave", { label: "microwave (door, turntable, timer display)", size: [48, 36, 28], place: "surface", states: { door: 0, on: 0, t: 90 },
  build(K, o) { const W = 48, D = 36, H = 28, col = o.col || "#2b2d31", cw = 12;
    K.m(box(W, 1.5, H, { r: 0.6 }), col, { at: [0, -D / 2 + 0.75, H / 2] }); for (const s of [-1, 1]) K.m(box(1.5, D, H, { r: 0.6 }), col, { at: [s * (W / 2 - 0.75), 0, H / 2] }); K.m(box(W, D, 1.5, { r: 0.6 }), col, { at: [0, 0, H - 0.75] }); K.m(box(W, D, 1.5, { r: 0.6 }), col, { at: [0, 0, 0.75] });
    K.m(box(1.5, D, H, { r: 0.3 }), col, { at: [W / 2 - cw, 0, H / 2] }); K.m(box(W - cw - 3, D - 3, H - 3), dbl("#d8d4c8"), { at: [-cw / 2, 0, H / 2] }); K.light("cav", "#ffe9b8", 0.25, 60, [-cw / 2, 0, H - 4]);
    const tt = K.pivot("plate", [-cw / 2, 0, 2.2], "z"); K.m(cyl(13, 13, 0.6, { seg: 30 }), glass("#e8f0f2", { opacity: 0.5 }), { parent: tt }); K.m(cyl(5, 5, 4, { seg: 18 }), "#f2efe6", { at: [4, 0, 2.3], parent: tt });
    const dv = K.pivot("door", [-W / 2, D / 2, 0], "z"); K.m(box(W - cw, 2, H - 1, { r: 0.6 }), col, { at: [(W - cw) / 2, 1, H / 2], parent: dv }); K.m(box(W - cw - 10, 0.4, H - 9), glass("#202326", { opacity: 0.55, dark: true }), { at: [(W - cw) / 2 - 1, 2.1, H / 2], parent: dv });
    K.m(box(1.6, 2.5, H - 8, { r: 0.6 }), "#8a8d92", { at: [W - cw - 3, 3, H / 2], parent: dv });
    const t = canvasTex(120, 48, () => {}); K.inst.dTex = t; K.m(new THREE.PlaneGeometry(9, 3.6).rotateX(Math.PI / 2).rotateZ(Math.PI), unlit("#ffffff", { map: t }), { at: [W / 2 - cw / 2, D / 2 + 0.05, H - 5] });
    for (let i = 0; i < 6; i++) K.m(box(2.4, 0.4, 1.4, { r: 0.3 }), "#6a6d72", { at: [W / 2 - cw / 2 + (i % 2 ? 2 : -2), D / 2 + 0.1, H - 10 - Math.floor(i / 2) * 3] });
    K.grip("handle", { at: [W - cw - 3, 6, H / 2], into: [0, -1, 0], thumb: [0, 0, 1], prim: { type: "box", c: [W - cw - 3, 3, H / 2], size: [1.6, 2.5, H - 8] }, style: "power", pivot: "door" });
    K.anchor("top", { at: [0, 0, H], size: [W - 6, D - 6] }); K.anchor("inside", { at: [-cw / 2, 0, 4.6] }); K.box([0, 0, H / 2], [W / 2, D / 2, H / 2]); },
  apply(K, st, f) { rotPivot(K.inst.pivots.door, 100 * clamp(st.door || 0)); K.inst.pivots.plate.rotation.z = st.on ? f * 0.04 : 0; const l = K.inst.parts.cav; l.intensity = st.on || st.door > 0.1 ? l.userData.base : 0;
    const s = st.on ? Math.max(0, (st.t || 0) - Math.floor(f / 30)) : 0, k = (st.on ? 1 : 0) + "|" + s; if (K.inst.dTex.userData.k === k) return; K.inst.dTex.userData.k = k;
    redraw(K.inst.dTex, (x, w, h) => { x.fillStyle = "#0a0c0a"; x.fillRect(0, 0, w, h); x.fillStyle = "#5cff8a"; x.font = `700 34px monospace`; x.textAlign = "center"; x.fillText(st.on ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "12:00", w / 2, 37); }); } });

KIT.def("kettle", { label: "electric kettle (boils, steam, light)", size: [22, 16, 24], place: "surface", states: { boil: 0 },
  build(K, o) { const col = o.col || STEEL; K.m(cyl(9, 9.5, 2.4, { seg: 24, base: true }), "#2a2b30");
    K.m(lathe([[0.01, 2.4], [8.6, 2.4], [8.8, 4], [7.2, 20], [6.6, 21], [0.01, 21]], 28), col); K.m(cyl(5, 5, 1.6, { seg: 20 }), "#2a2b30", { at: [0, 0, 21.4] });
    K.m(tube([[-6.5, 0, 6], [-12, 0, 7], [-12, 0, 18], [-6, 0, 20]], 1.3, { rseg: 8 }), "#2a2b30"); K.m(cyl(1.2, 2, 5, { seg: 10 }).rotateY(-1.0), col, { at: [8.6, 0, 18.5] });
    K.m(sphere(0.6, { seg: 8 }), "#4a1010", { at: [-6.6, 2, 6], name: "led" }); steam(K, "steam", [10.5, 0, 20], 6);
    handleGrip(K, "handle", [-12, 0, 13], [0, 0, 1], 1.3, 10, [1, 0, 0], [0, 0, 1]); K.box([0, 0, 11], [9, 9, 11]); },
  apply(K, st, f) { steamStep(K.inst.pivots.steam, f, clamp(st.boil || 0), 22, 3); K.inst.parts.led.material = st.boil > 0 ? unlit("#ff3a2a") : toon("#4a1010"); } });

KIT.def("waterFilter", { label: "water filter: steel gravity filter (2 pots, tap) or wall RO (style ro)", size: [34, 34, 70], place: "surface", states: { tap: false },
  build(K, o) { if (o.style === "ro") { const z0 = o.z ?? 110; K.m(box(30, 24, 46, { r: 4 }), "#f4f6f8", { at: [0, 0, z0 + 23] }); K.m(box(26, 1, 18, { r: 2 }), toon("#5aa9d6", { opacity: 0.6 }), { at: [0, 12.2, z0 + 30] });
      K.m(box(20, 1, 6, { r: 1 }), "#2a6fa8", { at: [0, 12.3, z0 + 42] }); K.m(tube([[0, 12, z0 + 6], [0, 17, z0 + 6], [0, 17, z0 + 2]], 0.8, { rseg: 8 }), "#2a6fa8"); K.inst.tapAt = [0, 17, z0 + 1.6]; K.inst.drop = z0 - 30; }
    else { const Rr = 13; K.m(cyl(14, 14, 3, { seg: 24, base: true }), "#3a3a3a"); K.m(lathe([[0.01, 3], [Rr, 3], [Rr + 0.6, 5], [Rr + 0.6, 32], [Rr - 0.4, 34], [0.01, 34]], 32), STEEL);
      K.m(lathe([[0.01, 34], [Rr, 34], [Rr + 0.6, 36], [Rr + 0.6, 60], [Rr - 0.4, 62], [0.01, 62]], 32), STEEL); K.m(lathe([[0.01, 62], [Rr + 0.6, 62], [Rr - 2, 64], [3, 66], [0.01, 66]], 32), STEEL); K.m(sphere(2, { seg: 10 }), "#2a2b30", { at: [0, 0, 67] });
      for (const z of [34, 62]) K.m(torus(Rr + 0.6, 0.5, { ts: 40, rs: 6 }), shade(STEEL, -0.1), { at: [0, 0, z] }); K.m(cyl(1, 1, 5, { seg: 10 }).rotateX(Math.PI / 2), BRASS, { at: [0, Rr + 2.6, 8] }); K.m(box(1, 2, 3, { r: 0.4 }), BRASS, { at: [0, Rr + 4.6, 10] });
      K.inst.tapAt = [0, Rr + 5, 7.4]; K.inst.drop = 0; K.grip("tap", { at: [0, Rr + 7, 10], into: [0, -1, 0], thumb: [0, 0, 1], prim: { type: "box", c: [0, Rr + 4.6, 10], size: [1, 2, 3] }, style: "pinch" }); }
    const t = K.inst.tapAt, hh = t[2] - K.inst.drop - 12; K.m(cyl(0.35, 0.5, hh, { seg: 8 }), toon("#cfe6f2", { opacity: 0.6 }), { at: [t[0], t[1], t[2] - hh / 2], name: "water" });
    K.anchor("glass", { at: [t[0], t[1], K.inst.drop] }); K.box([0, 0, 33], [14, 14, 33]); },
  apply(K, st) { K.inst.parts.water.visible = !!st.tap; } });

// ================================================================ VESSELS
KIT.def("pressureCooker", { label: "pressure cooker (whistle: weight lifts, steam jet)", size: [40, 24, 24], place: "surface", states: { whistle: 0, steam: 0 },
  build(K, o) { const R = o.R || 11, H = 15; K.m(vessel(R - 0.6, R, H, 0.4, { belly: [R + 0.3, H * 0.5] }), ALU); K.m(cyl(R - 0.6, R - 0.6, 0.8, { seg: 28 }), "#5a5d62", { at: [0, 0, 0.4] });
    K.m(lathe([[0.01, H + 0.3], [R + 0.4, H + 0.3], [R + 0.2, H + 1.6], [R - 1.5, H + 2.4], [3, H + 3], [0.01, H + 3]], 32), ALU, { name: "lid" });
    K.m(box(20, 3, 2.6, { r: 1.2 }), "#1c1c1c", { at: [R + 9, 0, H - 0.6] }); K.m(box(18, 2.6, 2.2, { r: 1 }), "#1c1c1c", { at: [R + 8, 0, H + 2.4] }); K.m(box(6, 3, 3, { r: 1 }), "#1c1c1c", { at: [-R - 2, 0, H - 0.6] });
    K.m(cyl(0.8, 0.8, 2.6, { seg: 10 }), "#7a7d82", { at: [0, 0, H + 4.2] }); const wt = K.pivot("weight", [0, 0, H + 5.4], "none"); K.m(lathe([[0.01, 0], [2, 0], [2.2, 1.6], [1.3, 3.2], [0.6, 4.2], [0.01, 4.2]], 16), "#1c1c1c", { parent: wt });
    K.m(cyl(0.9, 0.9, 1.2, { seg: 10 }), "#c0392b", { at: [3.2, 3, H + 3.2] }); steam(K, "jet", [0, 0, H + 7], 9);
    handleGrip(K, "handle", [R + 12, 0, H + 0.8], [1, 0, 0], 1.6, 14, [0, 0, -1], [-1, 0, 0]); K.anchor("top", { at: [0, 0, H + 3] }); K.box([0, 0, H / 2 + 1], [R, R, H / 2 + 1]); },
  apply(K, st, f) { const w = clamp(st.whistle || 0), ph = (f % 40) / 40, lift = w * Math.max(0, Math.sin(ph * Math.PI)) * 1.4; K.inst.pivots.weight.position.z = K.inst.pivots.weight.userData.z0 ??= K.inst.pivots.weight.position.z; K.inst.pivots.weight.position.z += lift;
    K.inst.pivots.weight.rotation.z = w * f * 0.5; steamStep(K.inst.pivots.jet, f * (1 + w * 2.5), Math.max(clamp(st.steam || 0) * 0.5, w), 30 + w * 30, 2 + w); } });

KIT.def("kadhai", { label: "kadhai (iron wok, two handles; sabzi sizzles)", size: [40, 32, 10], place: "surface", states: { food: "#c9802a", fill: 0.6, sizzle: 0 },
  build(K, o) { const R = o.R || 15, col = o.col || IRON; K.m(lathe([...Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI * 0.5; return [Math.sin(a) * R, (1 - Math.cos(a)) * 9]; }), [R + 0.5, 9.2], ...Array.from({ length: 9 }, (_, i) => { const a = ((8 - i) / 8) * Math.PI * 0.5; return [Math.max(0.01, Math.sin(a) * (R - 0.4)), (1 - Math.cos(a)) * 8.8 + 0.4]; })], 32), dbl(col));
    K.m(torus(4.5, 0.6, { ts: 18, rs: 6, arc: Math.PI }).rotateZ(-Math.PI / 2), col, { at: [R + 0.5, 0, 8] }); K.m(torus(4.5, 0.6, { ts: 18, rs: 6, arc: Math.PI }).rotateZ(Math.PI / 2), col, { at: [-R - 0.5, 0, 8] });
    const fd = K.pivot("food", [0, 0, 2], "none"); const r = rng(6); K.m(displace(cyl(R * 0.62, R * 0.4, 2.4, { seg: 24 }), 0.6, 0.4, 3), toon("#c9802a"), { parent: fd, name: "foodBed" });
    for (let i = 0; i < 18; i++) K.m(box(1.6, 1.6, 1.4, { r: 0.4 }), ["#e8c25a", "#6aa84f", "#d4572a", "#f2e2b0"][i % 4], { at: [(r() - 0.5) * R, (r() - 0.5) * R * 0.9, 1.4 + r()], parent: fd, yaw: r() * 90 });
    steam(K, "steam", [0, 0, 6], 7); handleGrip(K, "handleR", [R + 5, 0, 8], [0, 1, 0], 0.6, 9, [0, 0, -1], [-1, 0, 0], "hook"); handleGrip(K, "handleL", [-R - 5, 0, 8], [0, 1, 0], 0.6, 9, [0, 0, -1], [1, 0, 0], "hook");
    K.anchor("in", { at: [0, 0, 3] }); K.box([0, 0, 4.5], [R, R, 4.5]); },
  apply(K, st, f) { const v = clamp(st.fill ?? 0.6), fd = K.inst.pivots.food; fd.visible = v > 0.02; fd.scale.set(0.7 + 0.4 * v, 0.7 + 0.4 * v, 0.5 + v); fd.position.z = 0.6 + v * 2.2;
    K.inst.parts.foodBed.material = toon(st.food || "#c9802a"); const s = clamp(st.sizzle || 0); fd.rotation.z = s * Math.sin(f * 0.8) * 0.03; steamStep(K.inst.pivots.steam, f, s, 22, 5); } });

KIT.def("tawa", { label: "tawa (iron griddle) with roti: none / raw / cooking / puffed", size: [42, 28, 4], place: "surface", states: { roti: "raw", puff: 0 },
  build(K, o) { const R = o.R || 13; K.m(lathe([[0.01, 0.4], [R - 1, 0], [R, 0.8], [R + 0.2, 1.2], [R - 1, 0.6], [0.01, 1.0]], 36), dbl(IRON));
    K.m(tube([[R - 1, 0, 1], [R + 6, 0, 2.2], [R + 14, 0, 2.6]], 0.7, { rseg: 8 }), STEEL); K.m(capsule([R + 8, 0, 2.5], [R + 17, 0, 2.7], 1.2), "#3a2416");
    const rt = K.pivot("roti", [0, 0, 1.3], "none"); K.m(roti(8.5), toon("#ffffff", { map: rotiTex() }), { parent: rt, name: "flat" }); K.m(roti(8.5, 1), toon("#ffffff", { map: rotiTex() }), { parent: rt, name: "puffed" });
    handleGrip(K, "handle", [R + 12.5, 0, 2.6], [1, 0, 0], 1.2, 9, [0, 0, -1], [-1, 0, 0]); K.anchor("top", { at: [0, 0, 1.4], size: [18, 18] }); K.box([0, 0, 1], [R, R, 1]); },
  apply(K, st, f) { const r = st.roti || "none", P = K.inst.parts; K.inst.pivots.roti.visible = r !== "none"; P.flat.visible = r !== "puffed"; P.puffed.visible = r === "puffed";
    P.puffed.scale.z = 0.4 + 0.6 * clamp(st.puff ?? 1) + 0.04 * Math.sin(f * 0.5); P.flat.material = toon(r === "raw" ? "#f6ead2" : "#ffffff", r === "raw" ? {} : { map: rotiTex() }); } });

KIT.def("pateela", { label: "steel pateela (pot) with lid: lid on / ajar / off; boils", size: [26, 26, 20], place: "surface", states: { lid: "on", boil: 0, liquid: "#e2c25a", fill: 0.6 },
  build(K, o) { const R = o.R || 11, H = o.H || 14; K.m(vessel(R - 0.6, R, H, 0.35), dbl(STEEL)); K.m(torus(R + 0.2, 0.35, { ts: 40, rs: 6 }), STEEL, { at: [0, 0, H] });
    K.m(cyl(R - 0.5, R - 0.5, 0.8, { seg: 28 }), toon("#e2c25a"), { at: [0, 0, H * 0.6], name: "liquid" }); const bb = K.pivot("bubbles", [0, 0, 0], "none"); for (let i = 0; i < 8; i++) K.m(sphere(0.7, { seg: 8 }), toon("#f2e0a0"), { parent: bb });
    const ld = K.pivot("lid", [0, 0, H + 0.2], "y"); K.m(lathe([[0.01, 1.6], [R - 2, 1.2], [R + 0.4, 0], [R + 0.2, -0.2], [R - 2, 1], [0.01, 1.4]], 32), dbl(STEEL), { parent: ld }); K.m(lathe([[0.01, 0], [1.4, 0], [1.6, 2], [2.4, 2.6], [0.01, 2.8]], 14), "#1c1c1c", { at: [0, 0, 1.4], parent: ld });
    steam(K, "steam", [0, 0, H + 1], 7); K.grip("rim", { at: [R + 1, 0, H], into: [-1, 0, 0], thumb: [0, 0, 1], prim: { type: "cyl", c: [0, 0, H / 2], axis: [0, 0, 1], r: R, h: H }, style: "rim" });
    K.grip("lid", { at: [0, 0, H + 5], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "cyl", c: [0, 0, H + 3], axis: [0, 0, 1], r: 2, h: 2.6 }, style: "pinch", pivot: "lid" }); K.inst.H = H; K.inst.R = R;
    K.anchor("top", { at: [0, 0, H + 2] }); K.box([0, 0, H / 2], [R, R, H / 2]); },
  apply(K, st, f) { const H = K.inst.H, R = K.inst.R, l = K.inst.pivots.lid, b = clamp(st.boil || 0), v = clamp(st.fill ?? 0.6), lq = K.inst.parts.liquid;
    l.visible = st.lid !== "off"; l.position.x = st.lid === "ajar" ? R * 0.35 : 0; l.rotation.y = st.lid === "ajar" ? -8 * D2R : 0; if (st.lid === "on" && b > 0.5) l.position.z = H + 0.2 + Math.max(0, Math.sin(f * 0.9)) * 0.35 * b;
    else l.position.z = H + 0.2 + (st.lid === "ajar" ? 1.2 : 0); lq.visible = v > 0.02; lq.position.z = 0.6 + v * (H - 2); lq.material = toon(st.liquid || "#e2c25a");
    K.inst.pivots.bubbles.visible = b > 0.05 && v > 0.02; K.inst.pivots.bubbles.children.forEach((m, i) => { const t = (f * 0.05 + i * 0.37) % 1, a = i * 2.4; m.position.set(Math.cos(a) * (R - 3) * ((i * 0.31) % 1), Math.sin(a) * (R - 3) * ((i * 0.31) % 1), lq.position.z + 0.4); m.scale.setScalar(Math.max(0.01, Math.sin(t * Math.PI) * b * 1.3)); });
    steamStep(K.inst.pivots.steam, f, st.lid === "on" ? b * 0.45 : b, 28, 4); } });

KIT.def("saucepan", { label: "chai saucepan (handle; chai boils up)", size: [32, 16, 11], place: "surface", states: { boil: 0, liquid: "#b07a4a", fill: 0.6 },
  build(K, o) { const R = o.R || 7.5, H = 9; K.m(vessel(R - 0.3, R, H, 0.3), dbl(o.col || STEEL)); K.m(cyl(1.2, 1.8, 1.4, { seg: 10 }).rotateZ(Math.PI / 2), STEEL, { at: [-R, 0, H - 0.4] }); // pouring lip
    K.m(tube([[R, 0, H - 1.5], [R + 6, 0, H + 0.5], [R + 15, 0, H + 2]], 0.6, { rseg: 8 }), STEEL); K.m(capsule([R + 8, 0, H + 1], [R + 17, 0, H + 2.2], 1), "#1c1c1c");
    K.m(cyl(R - 0.4, R - 0.4, 0.6, { seg: 24 }), toon("#b07a4a"), { name: "liquid" }); steam(K, "steam", [0, 0, H], 6); K.inst.H = H;
    handleGrip(K, "handle", [R + 13, 0, H + 1.8], [1, 0, 0], 1, 9, [0, 0, -1], [-1, 0, 0]); K.anchor("top", { at: [0, 0, H] }); K.box([0, 0, H / 2], [R, R, H / 2]); },
  apply(K, st, f) { const b = clamp(st.boil || 0), v = clamp(st.fill ?? 0.6), l = K.inst.parts.liquid, H = K.inst.H; l.visible = v > 0.02;
    l.position.z = 0.5 + v * (H - 2) + b * (1.2 + Math.sin(f * 0.25) * 0.6); l.position.z = Math.min(H - 0.2, l.position.z); l.material = toon(b > 0.6 ? "#c99a6a" : st.liquid || "#b07a4a"); steamStep(K.inst.pivots.steam, f, b, 24, 3); } });

KIT.def("fryPan", { label: "non-stick frying pan (omelette)", size: [44, 26, 6], place: "surface", states: { food: "omelette" },
  build(K, o) { const R = 12; K.m(vessel(R - 2, R, 4.5, 0.4), dbl("#232427")); K.m(capsule([R + 1, 0, 4], [R + 20, 0, 5.5], 1.2), "#1c1c1c");
    K.m(displace(cyl(9, 9, 0.6, { seg: 28 }), 0.4, 0.3, 2), "#f2c94c", { at: [0, 0, 0.9], name: "omelette" }); for (let i = 0; i < 5; i++) K.m(box(1, 1, 0.4), ["#6aa84f", "#c0392b", "#8e44ad"][i % 3], { at: [Math.cos(i * 1.3) * 4, Math.sin(i * 1.3) * 4, 1.3], parent: K.inst.parts.omelette.parent, name: "bits" + i });
    handleGrip(K, "handle", [R + 14, 0, 5], [1, 0, 0], 1.2, 12, [0, 0, -1], [-1, 0, 0]); K.anchor("top", { at: [0, 0, 1] }); K.box([0, 0, 2.5], [R, R, 2.5]); },
  apply(K, st) { const on = st.food === "omelette"; K.inst.parts.omelette.visible = on; for (let i = 0; i < 5; i++) K.inst.parts["bits" + i].visible = on; } });

KIT.def("casserole", { label: "hotcase / casserole (rotis inside, lid)", size: [26, 22, 14], place: "surface", states: { open: 0 },
  build(K, o) { const R = 11, H = 9; K.m(vessel(R - 0.5, R, H, 1.2), dbl(o.col || "#c0392b")); K.m(torus(R + 0.2, 0.5, { ts: 40, rs: 6 }), "#e8e2d4", { at: [0, 0, H] });
    for (let i = 0; i < 6; i++) K.m(roti(8.4), toon("#ffffff", { map: rotiTex() }), { at: [0, 0, 1.6 + i * 0.6] }); K.m(box(14, 10, 0.3), "#f4efe4", { at: [0, 0, 5.4], yaw: 20 }); // rotis in a napkin
    for (const s of [-1, 1]) K.m(box(2.4, 4, 1.4, { r: 0.6 }), "#e8e2d4", { at: [s * (R + 1.2), 0, H - 2] });
    const ld = K.pivot("lid", [-R, 0, H + 0.2], "y"); K.m(lathe([[0.01, 3.2], [R - 2, 2.6], [R, 0.4], [R + 0.4, 0], [R - 0.6, 0.4], [0.01, 2.6]], 32), dbl(o.col || "#c0392b"), { at: [R, 0, 0], parent: ld }); K.m(box(6, 1.8, 1.6, { r: 0.6 }), "#e8e2d4", { at: [R, 0, 4], parent: ld });
    K.grip("lid", { at: [0, 0, H + 7], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "box", c: [R, 0, 4], size: [6, 1.8, 1.6] }, style: "pinch", pivot: "lid" }); K.box([0, 0, H / 2], [R, R, H / 2]); },
  apply(K, st) { rotPivot(K.inst.pivots.lid, -110 * clamp(st.open || 0)); } });

KIT.def("tiffin", { label: "steel tiffin carrier (3 tiers, clip handle)", size: [16, 14, 30], place: "surface",
  build(K, o) { const R = 7, n = o.tiers || 3, h = 6.2; for (let i = 0; i < n; i++) { K.m(cyl(R, R - 0.2, h, { seg: 28, base: true }), STEEL, { at: [0, 0, i * (h + 0.3)] }); K.m(torus(R, 0.3, { ts: 32, rs: 6 }), shade(STEEL, -0.1), { at: [0, 0, i * (h + 0.3) + h] }); }
    const top = n * (h + 0.3); K.m(lathe([[0.01, 1.6], [R - 1, 1.2], [R + 0.2, 0], [0.01, 0]], 28), STEEL, { at: [0, 0, top] });
    for (const s of [-1, 1]) K.m(box(1.4, 0.4, top + 1, { r: 0.2 }), STEEL, { at: [s * (R + 0.4), 0, (top + 1) / 2 + 0.5] }); K.m(tube([[-R - 0.4, 0, top + 1], [-4, 0, top + 6], [4, 0, top + 6], [R + 0.4, 0, top + 1]], 0.4, { rseg: 6 }), STEEL);
    handleGrip(K, "handle", [0, 0, top + 6], [1, 0, 0], 0.5, 8, [0, 0, -1], [0, 1, 0], "hook"); K.box([0, 0, top / 2], [R, R, top / 2]); } });

KIT.def("lota", { label: "lota (brass / copper water pot)", size: [12, 12, 15], place: "surface", states: { fill: 0.7 },
  build(K, o) { K.m(lathe([[0.01, 0], [4, 0], [5, 1], [6.2, 5], [5.8, 9], [3.6, 11.6], [3.4, 13], [4.4, 14.2], [4.6, 14.6], [4.2, 14.6], [3.1, 13.2], [3.2, 11.6], [0.01, 11.6]], 28), dbl(o.col || BRASS));
    K.grip("body", { at: [-6.4, 0, 6], into: [1, 0, 0], thumb: [0, 0, 1], prim: { type: "cyl", c: [0, 0, 6], axis: [0, 0, 1], r: 6.2, h: 10 }, style: "power" }); K.anchor("mouth", { at: [0, 0, 14.6] }); K.cyl([0, 0, 7.3], 6, 7.3); } });

KIT.def("jug", { label: "steel water jug", size: [18, 13, 22], place: "surface",
  build(K, o) { K.m(lathe([[0.01, 0], [5.6, 0], [6, 1], [6.4, 18], [6.8, 20], [6.4, 20], [6, 18.6], [5.4, 1.2], [0.01, 1.2]], 28), dbl(o.col || STEEL)); K.m(cyl(0.8, 2, 3, { seg: 10 }).rotateY(-0.8), STEEL, { at: [6.8, 0, 19.4] });
    K.m(tube([[-6.2, 0, 17], [-10.5, 0, 16], [-10.5, 0, 6], [-6, 0, 4]], 0.9, { rseg: 8 }), STEEL); handleGrip(K, "handle", [-10.5, 0, 11], [0, 0, 1], 0.9, 9, [1, 0, 0], [0, 0, 1]); K.cyl([0, 0, 10], 6.4, 10); } });

// ================================================================ ON THE TABLE
KIT.def("thali", { label: "thali: dal, sabzi, rice, rotis, raita, achar, salad", size: [34, 34, 4], place: "surface", states: { full: 1 },
  build(K, o) { const R = 16; K.m(lathe([[0.01, 0], [R - 2.5, 0], [R, 1.5], [R + 0.4, 2], [R - 0.2, 2], [R - 2.8, 0.4], [0.01, 0.4]], 40), dbl(STEEL)); const food = K.pivot("food", [0, 0, 0], "none");
    const kat = (x, y, col, lump) => { K.m(vessel(3.6, 4.2, 3, 0.25, { seg: 20 }), dbl(STEEL), { at: [x, y, 0.4], parent: food }); K.m(fill(3.8, lump, x), toon(col), { at: [x, y, 2.6], parent: food }); };
    kat(-7, 8, "#e0a62a", 0); kat(1.5, 10.2, "#c9622a", 0.4); kat(9.4, 6.4, "#f4f0e2", 0); // dal, sabzi, raita
    K.m(displace(sphere(5.5, { seg: 16, thL: Math.PI / 2 }), 0.4, 0.8, 3).scale(1, 1, 0.55), "#fbf8ee", { at: [6, -5, 0.4], parent: food }); // rice mound
    for (let i = 0; i < 2; i++) K.m(roti(6.8), toon("#ffffff", { map: rotiTex() }), { at: [-6.5 + i * 0.8, -5 + i * 0.6, 0.7 + i * 0.4], parent: food, yaw: i * 20 }); // rotis folded flat
    K.m(displace(sphere(1.6, { seg: 10 }), 0.2, 1, 2).scale(1.4, 1, 0.5), "#b8431c", { at: [-1, 1, 0.8], parent: food }); // achar
    for (let i = 0; i < 4; i++) K.m(cyl(1.4, 1.4, 0.4, { seg: 14 }), i % 2 ? "#b5d77a" : "#f2e6f0", { at: [11 + (i % 2) * 1.2, -2 + i * 1.4, 0.7], parent: food }); K.m(box(2.6, 0.8, 0.6, { r: 0.3 }), "#f2e14a", { at: [13, 2, 0.9], parent: food }); // salad + lemon
    K.m(sphere(1, { seg: 8 }), "#7ac142", { at: [12.5, -5.5, 0.9], parent: food }); // a green chilli
    K.grip("rim", { at: [0, -R - 1, 1], into: [0, 1, 0], thumb: [0, 0, 1], prim: { type: "cyl", c: [0, 0, 1], axis: [0, 0, 1], r: R, h: 2 }, style: "rim" }); K.anchor("top", { at: [0, 0, 1] }); K.box([0, 0, 1], [R, R, 1.2]); },
  apply(K, st) { K.inst.pivots.food.visible = (st.full ?? 1) > 0.05; } });

KIT.def("cup", { label: "chai cup and saucer", size: [14, 14, 8], place: "surface", states: { fill: 0.8, liquid: "#b07a4a", steam: 0.4 },
  build(K, o) { K.m(lathe([[0.01, 0], [6.6, 0.4], [7, 0.9], [6.5, 1], [3.2, 0.6], [0.01, 0.6]], 28), dbl(o.col || "#f4f1ea")); K.m(vessel(2.4, 3.8, 6.2, 0.25, { seg: 24 }), dbl(o.col || "#f4f1ea"), { at: [0, 0, 0.8] });
    K.m(torus(1.6, 0.35, { ts: 16, rs: 6 }).rotateX(Math.PI / 2), o.col || "#f4f1ea", { at: [4.6, 0, 4.6] }); K.m(cyl(3.5, 3.5, 0.4, { seg: 22 }), toon("#b07a4a"), { at: [0, 0, 5.4], name: "liquid" }); steam(K, "steam", [0, 0, 7], 5);
    K.grip("handle", { at: [6.4, 0, 4.6], into: [-1, 0, 0], thumb: [0, 0, 1], prim: { type: "cyl", c: [4.6, 0, 4.6], axis: [0, 1, 0], r: 1.6, h: 0.7 }, style: "pinch" }); K.cyl([0, 0, 3.5], 3.8, 3.5); },
  apply(K, st, f) { const l = K.inst.parts.liquid, v = clamp(st.fill ?? 0.8); l.visible = v > 0.02; l.position.z = 1.2 + v * 5; l.material = toon(st.liquid || "#b07a4a"); steamStep(K.inst.pivots.steam, f, v > 0.02 ? clamp(st.steam ?? 0.4) : 0, 12, 2); } });

KIT.def("kulhad", { label: "kulhad (clay chai cup)", size: [8, 8, 9], place: "surface", states: { fill: 0.8 },
  build(K) { K.m(vessel(2.6, 3.8, 8, 0.4, { seg: 20 }), dbl("#a8522e")); K.m(cyl(3.4, 3.4, 0.4, { seg: 18 }), toon("#b07a4a"), { at: [0, 0, 6.6], name: "liquid" });
    K.grip("body", { at: [-4, 0, 4], into: [1, 0, 0], thumb: [0, 0, 1], prim: { type: "cyl", c: [0, 0, 4], axis: [0, 0, 1], r: 3.3, h: 8 }, style: "power" }); K.cyl([0, 0, 4], 3.6, 4); },
  apply(K, st) { const v = clamp(st.fill ?? 0.8); K.inst.parts.liquid.visible = v > 0.02; K.inst.parts.liquid.position.z = 1 + v * 6; } });

KIT.def("masalaDabba", { label: "masala dabba: 7 spice katoris, spoon, lid", size: [24, 24, 8], place: "surface", states: { open: 1 },
  build(K, o) { const R = 11; K.m(vessel(R, R, 6, 0.3), dbl(STEEL)); const C = ["#e8b51e", "#c8321e", "#9a8a3e", "#6b4a2a", "#3a2a1a", "#d9c99a", "#f4f4f0"];
    C.forEach((c, i) => { const a = (i / 6) * Math.PI * 2, x = i === 6 ? 0 : Math.cos(a) * 6.8, y = i === 6 ? 0 : Math.sin(a) * 6.8; K.m(vessel(2.6, 3.2, 4.6, 0.2, { seg: 18 }), dbl(STEEL), { at: [x, y, 0.4] }); K.m(displace(sphere(2.9, { seg: 12, thL: Math.PI / 2 }), 0.25, 1.2, i).scale(1, 1, 0.4), c, { at: [x, y, 3.8] }); });
    K.m(capsule([0, 0, 0], [8, 0, 1.2], 0.3), STEEL, { at: [1, 1.5, 5] }); K.m(ellipsoid(1, 0.8, 0.3, { seg: 10 }), STEEL, { at: [1, 1.5, 4.9] });
    const ld = K.pivot("lid", [0, 0, 6.2], "none"); K.m(lathe([[0.01, 0.8], [R - 1, 0.6], [R + 0.3, 0], [R, -0.6], [R - 0.3, -0.6], [R - 1, 0.3], [0.01, 0.5]], 32), dbl(STEEL), { parent: ld });
    K.grip("rim", { at: [R + 1, 0, 3], into: [-1, 0, 0], thumb: [0, 0, 1], prim: { type: "cyl", c: [0, 0, 3], axis: [0, 0, 1], r: R, h: 6 }, style: "rim" }); K.box([0, 0, 3], [R, R, 3]); },
  apply(K, st) { const l = K.inst.pivots.lid, op = clamp(st.open ?? 1); l.position.set(op * 26, 0, 6.2 - op * 6); l.rotation.x = op * Math.PI; l.position.z = op > 0.5 ? 0.8 : 6.2; } });

KIT.def("jars", { label: "storage dabbe in a row, labelled (chawal / dal / aata / cheeni)", size: [60, 14, 24], place: "surface",
  build(K, o) { const L = o.labels || ["चावल", "दाल", "आटा", "चीनी"], C = o.cols || ["#f6f2e6", "#e6b23a", "#e8d6b0", "#fbfbfb"], h = o.h || 20, n = L.length;
    L.forEach((t, i) => { const x = (i - (n - 1) / 2) * 15; if (o.style === "plastic") { K.m(cyl(6.4, 6.4, h, { seg: 24, base: true }), glass("#f2f6f8", { opacity: 0.25 }), { at: [x, 0, 0] }); K.m(displace(cyl(6, 6, h * 0.7, { seg: 20, base: true }), 0.2, 2, i), C[i % C.length], { at: [x, 0, 0.3] }); K.m(cyl(6.6, 6.6, 2.2, { seg: 24, base: true }), ["#c0392b", "#2a7fb5", "#2e8b57", "#e67e22"][i % 4], { at: [x, 0, h] }); }
      else { K.m(cyl(6.4, 6.4, h, { seg: 28, base: true }), STEEL, { at: [x, 0, 0] }); K.m(lathe([[0.01, 1.4], [5.8, 1.2], [6.6, 0.2], [6.6, -1.6], [6.3, -1.6], [6.3, 0], [0.01, 0.2]], 28), STEEL, { at: [x, 0, h] }); K.m(sphere(1.2, { seg: 10 }), shade(STEEL, -0.1), { at: [x, 0, h + 1.8] }); }
      K.m(new THREE.PlaneGeometry(7.6, 3.8).rotateX(Math.PI / 2).rotateZ(Math.PI), toon("#ffffff", { map: label(t) }), { at: [x, 6.5, h * 0.55] }); });
    K.anchor("top", { at: [0, 0, h + 2] }); K.box([0, 0, h / 2], [n * 7.5, 6.5, h / 2]); } });

KIT.def("vegBasket", { label: "vegetable basket: potatoes, onions, tomatoes, chillies, coriander", size: [40, 30, 18], place: "surface",
  build(K, o) { const weave = canvasTex(128, 64, (x, w, h) => { x.fillStyle = "#b8894a"; x.fillRect(0, 0, w, h); x.strokeStyle = "#8a6230"; x.lineWidth = 3; for (let i = 0; i < w; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } for (let j = 0; j < h; j += 8) { x.strokeStyle = (j / 8) % 2 ? "#c9a060" : "#8a6230"; x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); } }); weave.wrapS = THREE.RepeatWrapping; weave.repeat.set(6, 1);
    K.m(lathe([[0.01, 0], [11, 0], [16, 10], [16.4, 11], [15.6, 11], [10.6, 0.6], [0.01, 0.6]], 32).scale(1.25, 1, 1), toon("#ffffff", { map: weave, side: "double" })); K.m(torus(16.2, 0.9, { ts: 40, rs: 6 }).scale(1.25, 1, 1), "#8a6230", { at: [0, 0, 11] });
    const r = rng(o.seed || 7), put = (geo, col, n, z0) => { for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = r() * 10; K.m(geo(i), col(i), { at: [Math.cos(a) * d * 1.25, Math.sin(a) * d, z0 + r() * 3], yaw: r() * 180, pitch: r() * 30 }); } };
    put((i) => displace(ellipsoid(3.4, 2.6, 2.4, { seg: 12 }), 0.3, 0.6, i), () => "#b5874e", 8, 3); // potatoes
    put(() => sphere(3, { seg: 14 }).scale(1, 1, 0.9), (i) => (i % 2 ? "#8e2d4a" : "#a8445a"), 5, 6); // onions
    put(() => sphere(2.8, { seg: 14 }).scale(1, 1, 0.8), () => "#d4301e", 5, 8); // tomatoes
    put(() => capsule([0, 0, 0], [6, 0.6, 0.4], 0.45, 0.25), () => "#3f9a2a", 6, 10); // green chillies
    for (let i = 0; i < 5; i++) K.m(tube([[0, 0, 0], [Math.cos(i) * 3, Math.sin(i) * 3, 6], [Math.cos(i) * 5, Math.sin(i) * 5, 9]], 0.15, { rseg: 4 }), "#4a8a2a", { at: [-10, 6, 9] }); for (let i = 0; i < 12; i++) K.m(sphere(1.2, { seg: 6 }).scale(1, 1, 0.3), "#5aa832", { at: [-10 + Math.cos(i) * 5, 6 + Math.sin(i * 1.7) * 5, 16 + (i % 3)] }); // dhaniya bunch
    K.box([0, 0, 6], [20, 16, 6]); } });

KIT.def("choppingBoard", { label: "chopping board: onion, tomato, chopped pile", size: [36, 24, 6], place: "surface",
  build(K, o) { K.m(box(36, 24, 1.8, { r: 0.8 }), o.col || "#c9a070", { at: [0, 0, 0.9] }); K.m(cyl(1, 1, 2, { seg: 10 }), "#8a6a48", { at: [15, 9, 0.9] });
    K.m(sphere(3.2, { seg: 14, thL: Math.PI / 2 }).scale(1, 1, 0.95), "#a8445a", { at: [-10, 4, 1.8] }); K.m(cyl(3.1, 3.1, 0.2, { seg: 20 }), toon("#ffffff", { map: canvasTex(64, 64, (x, w, h) => { x.fillStyle = "#f4eef2"; x.fillRect(0, 0, w, h); x.strokeStyle = "#c7a0b4"; x.lineWidth = 2; for (let r = 4; r < 32; r += 5) { x.beginPath(); x.arc(32, 32, r, 0, 7); x.stroke(); } }) }), { at: [-10, 4, 1.85] });
    K.m(sphere(3, { seg: 14, thL: Math.PI / 2 }).scale(1, 1, 0.8), "#d4301e", { at: [-4, -6, 1.8] });
    const r = rng(3); for (let i = 0; i < 26; i++) K.m(box(0.9 + r() * 0.5, 0.9 + r() * 0.5, 0.5), i % 3 ? "#e9d6e0" : "#d4301e", { at: [6 + (r() - 0.5) * 9, -2 + (r() - 0.5) * 7, 2.1 + r() * 0.8], yaw: r() * 90 });
    K.anchor("top", { at: [0, 0, 1.8], size: [30, 18] }); K.grip("hold", { at: [16, 0, 0.9], into: [-1, 0, 0], thumb: [0, 0, 1], prim: { type: "box", c: [0, 0, 0.9], size: [36, 24, 1.8] }, style: "power" }); K.box([0, 0, 1], [18, 12, 1]); } });

KIT.def("knife", { label: "kitchen knife", size: [30, 4, 2], place: "surface",
  build(K, o) { const blade = extrude([[0, -1.2], [17, -1.4], [19.6, 0], [17.5, 1.6], [0, 1.8]], 0.18, {}); K.m(blade, CHROME, { at: [0, 0, 0.6] }); K.m(box(11, 2.4, 1.6, { r: 0.6 }), o.col || "#1c1c1c", { at: [-5.5, 0.2, 0.8] });
    for (const x of [-8, -3]) K.m(cyl(0.3, 0.3, 1.7, { seg: 8 }), "#c9c9c9", { at: [x, 0.2, 0.8] });
    K.grip("handle", { at: [-5.5, 0.2, 2.2], into: [0, 0, -1], thumb: [1, 0, 0], prim: { type: "box", c: [-5.5, 0.2, 0.8], size: [11, 2.4, 1.6] }, style: "power" }); K.box([2, 0, 0.8], [11, 2, 0.8]); } });

KIT.def("ladle", { label: "kitchen tool: karchi (ladle) / palta (spatula) / jhara (skimmer) / chamcha (spoon) - o.type", size: [36, 9, 4], place: "surface",
  build(K, o) { const t = o.type || "karchi", L = t === "chamcha" ? 16 : 30; K.m(capsule([0, 0, 0], [L, 0, 2.2], 0.45, 0.6), STEEL, { at: [-L / 2 + 3, 0, 1] });
    const hx = -L / 2 + 3; if (t === "karchi") K.m(vessel(1.8, 4, 2.6, 0.15, { seg: 20 }), dbl(STEEL), { at: [hx - 3.6, 0, 0] });
    else if (t === "palta") K.m(box(8, 7, 0.25, { r: 0.1 }), STEEL, { at: [hx - 4, 0, 0.4] });
    else if (t === "jhara") { const tex = canvasTex(64, 64, (x, w, h) => { x.fillStyle = "#c9cdd2"; x.fillRect(0, 0, w, h); x.fillStyle = "#000"; for (let i = 6; i < w; i += 8) for (let j = 6; j < h; j += 8) if ((i - 32) ** 2 + (j - 32) ** 2 < 700) { x.beginPath(); x.arc(i, j, 1.8, 0, 7); x.fill(); } });
      K.m(lathe([[0.01, 0], [4.2, 0.8], [4.4, 1]], 28), toon("#ffffff", { map: tex, side: "double", alphaTest: 0 }), { at: [hx - 4.4, 0, 0] }); }
    else K.m(ellipsoid(2, 1.4, 0.5, { seg: 14, th0: Math.PI / 2, thL: Math.PI / 2 }), dbl(STEEL), { at: [hx - 2, 0, 0.6] });
    K.grip("handle", { at: [L / 2 - 2, 0, 3.6], into: [0, 0, -1], thumb: [-1, 0, 0], prim: { type: "cyl", c: [L / 2 - 4, 0, 2.6], axis: [1, 0, 0.08], r: 0.6, h: 10 }, style: "power" }); K.box([0, 0, 1], [L / 2 + 2, 4, 1]); } });

KIT.def("chaklaBelan", { label: "chakla-belan: dough ball -> rolled roti (state roll 0..1, rolling)", size: [34, 26, 6], place: "surface", states: { roll: 0, rolling: false },
  build(K, o) { const wood = o.col || "#c49a64"; K.m(cyl(12, 12, 2.4, { seg: 36 }), wood, { at: [0, 0, 2.6] }); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; K.m(cyl(1.8, 1.6, 1.4, { seg: 10 }), shade(wood, -0.1), { at: [Math.cos(a) * 8, Math.sin(a) * 8, 0.7] }); }
    K.m(sphere(3, { seg: 16 }).scale(1, 1, 0.8), "#f2e6cc", { at: [0, 0, 6.1], name: "ball" }); K.m(cyl(1, 1, 0.3, { seg: 30 }), "#f2e6cc", { at: [0, 0, 4], name: "flat" });
    for (let i = 0; i < 14; i++) K.m(sphere(0.25, { seg: 4 }), "#f8f4ec", { at: [Math.cos(i * 2.4) * (3 + i * 0.6), Math.sin(i * 2.4) * (3 + i * 0.6), 3.9] }); // dry atta dust
    const bl = K.pivot("belan", [0, -14, 5.4], "none"); K.m(lathe([[0.01, -15], [0.9, -15], [1.3, -12], [1.9, -8], [1.9, 8], [1.3, 12], [0.9, 15], [0.01, 15]], 16).rotateY(Math.PI / 2), wood, { parent: bl });
    K.grip("belanL", { at: [-11, -14, 7], into: [0, 0, -1], thumb: [1, 0, 0], prim: { type: "cyl", c: [-11, -14, 5.4], axis: [1, 0, 0], r: 1.2, h: 6 }, style: "power", pivot: "belan" });
    K.grip("belanR", { at: [11, -14, 7], into: [0, 0, -1], thumb: [-1, 0, 0], prim: { type: "cyl", c: [11, -14, 5.4], axis: [1, 0, 0], r: 1.2, h: 6 }, style: "power", pivot: "belan" }); K.box([0, 0, 2], [12, 12, 2]); },
  apply(K, st, f) { const r = clamp(st.roll || 0), P = K.inst.parts, bl = K.inst.pivots.belan; P.ball.visible = r < 0.15; P.flat.visible = r >= 0.15; P.flat.scale.set(3 + r * 6.5, 3 + r * 6.5, 1 + (1 - r) * 3);
    if (st.rolling) { bl.position.set(0, Math.sin(f * 0.18) * 6, 4.6 + 0.3 * (1 - r)); bl.rotation.x = f * 0.18; } else { bl.position.set(0, -14, 4); bl.rotation.x = 0; } } });

KIT.def("silBatta", { label: "sil-batta (grinding stone) with green chutney; state grind", size: [44, 24, 10], place: "floor", states: { grind: false },
  build(K, o) { const st = canvasTex(128, 64, (x, w, h) => { x.fillStyle = "#7a7874"; x.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 400; i++) { x.fillStyle = r() < 0.5 ? "#5e5c58" : "#9a9894"; x.fillRect(r() * w, r() * h, 1.5, 1.5); } });
    K.m(displace(box(42, 22, 5, { r: 1.5, seg: 3 }), 0.3, 0.2, 2), toon("#ffffff", { map: st }), { at: [0, 0, 2.5] }); K.m(displace(cyl(7, 7, 0.4, { seg: 20 }), 0.3, 0.5, 4).scale(1.4, 1, 1), "#4f8a2a", { at: [2, 0, 5.1] });
    const bt = K.pivot("batta", [0, 0, 8.4], "none"); K.m(displace(ellipsoid(4, 10, 3.4, { seg: 16 }), 0.2, 0.3, 3), toon("#ffffff", { map: st }), { parent: bt });
    K.grip("battaL", { at: [0, -7, 12], into: [0, 0, -1], thumb: [1, 0, 0], prim: { type: "cyl", c: [0, -6, 8.4], axis: [0, 1, 0], r: 3.4, h: 6 }, style: "power", pivot: "batta" });
    K.grip("battaR", { at: [0, 7, 12], into: [0, 0, -1], thumb: [1, 0, 0], prim: { type: "cyl", c: [0, 6, 8.4], axis: [0, 1, 0], r: 3.4, h: 6 }, style: "power", pivot: "batta" }); K.anchor("sit", { at: [0, -34, 0] }); K.box([0, 0, 2.5], [21, 11, 2.5]); },
  apply(K, st, f) { const b = K.inst.pivots.batta; b.position.x = st.grind ? Math.sin(f * 0.15) * 12 : 0; b.rotation.y = st.grind ? Math.sin(f * 0.15) * 0.4 : 0; } });
