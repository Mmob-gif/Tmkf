// vehicles.js - vehicles that are COMPLETE and USABLE: real proportions in cm, glass you see through, a full interior
// (floor, dashboard, steering, seats by capacity), doors that really open on their hinges (and the body behind them is
// open: you see into the cabin), wheels that roll and steer, lights that switch, number plates, mirrors, wipers.
// Every seat is registered (K.seat) with its door and the standing spot outside it, so actors can get in and out.
//
// shared states: roll (cm travelled: wheels turn), steer (deg, + = right), lights (bool), brake (bool),
//                door<ID> 0..1 (doorFR, doorFL, doorRR, doorRL, doorR, doorL, tailgate...), doors (sets all)
// India: traffic keeps LEFT, so the driver sits on the RIGHT (+x) of every vehicle here.
import * as THREE from "three";
import { KIT, rotPivot } from "./kit.js";
import { G, mesh, box, cyl, sphere, tube, lathe, extrude, roundRectPts, rectPts, merge, torus, ellipsoid } from "../core/geo.js";
import { toon, unlit, glass, canvasTex, FONT, MAT, shade } from "../core/mat.js";
import { V, D2R, clamp, lerp, rng, eio } from "../core/util.js";
import { faceGeo } from "./equipment.js";

const R2D = 180 / Math.PI;
// ---------------------------------------------------------------- geometry helpers
// clip a 2D polygon to lo <= p[axis] <= hi (Sutherland-Hodgman; fine for the concave body profiles used here)
export function clipPoly(pts, axis, lo, hi) {
  const pass = (P, keep, cut) => { const out = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ka = keep(a), kb = keep(b); if (ka) out.push(a); if (ka !== kb) out.push(cut(a, b)); } return out; };
  const at = (v) => (a, b) => { const t = (v - a[axis]) / (b[axis] - a[axis]); const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; p[axis] = v; return p; };
  let P = pass(pts, (p) => p[axis] >= lo, at(lo)); if (P.length) P = pass(P, (p) => p[axis] <= hi, at(hi)); return P;
}
// a slab cut from a side profile (y, z), thickness t across x, centred on x = 0
const slab = (prof, t, bevel = 0) => extrude(prof, t, { plane: "yz", bevel, bevelSeg: 2 });
// a painted face on the side of a vehicle (+x or -x), shape given in (y, z): the canvas is never mirrored
export function sideFace(prof, side) {
  if (side > 0) return faceGeo(prof, "front").rotateZ(-Math.PI / 2);
  const g = faceGeo(prof.map(([y, z]) => [-y, z]), "back").rotateZ(-Math.PI / 2); return g;
}
// a flat quad (glass panes): corners in order
function quad(a, b, c, d) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)); g.computeVertexNormals(); return g; }
// a frame / seal along a polyline (sharp corners kept)
function polyTube(pts, r, closed = false) { const cp = new THREE.CurvePath(); const v = (p) => new THREE.Vector3(p[0], p[1], p[2]);
  const n = closed ? pts.length : pts.length - 1; for (let i = 0; i < n; i++) cp.add(new THREE.LineCurve3(v(pts[i]), v(pts[(i + 1) % pts.length]))); return tube(cp, r, { rseg: 6, step: 3 }); }
// half a tube shell above an x-axis (mudguards)
const halfShell = (r, w, seg = 20) => new THREE.CylinderGeometry(r, r, w, seg, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2);
const plateTex = (txt, o = {}) => canvasTex(256, 64, (x, w, h) => { x.fillStyle = o.bg || "#f8f8f2"; x.fillRect(0, 0, w, h); x.strokeStyle = "#111"; x.lineWidth = 4; x.strokeRect(3, 3, w - 6, h - 6);
  x.fillStyle = o.fg || "#111"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `800 40px ${FONT}`; x.fillText(txt, w / 2, h * 0.56); });

// ---------------------------------------------------------------- shared vehicle parts
function vinit(K) { const I = K.inst; I.wheels = []; I.doors = []; I.lamps = []; I.flash = []; return I; }
// a wheel: tyre (lathe with real sidewall bulge), rim, hub, nuts; on a steer pivot (front) and a spin pivot (all)
function wheel(K, name, at, R, w, o = {}) {
  const steer = K.pivot(name + "Steer", at, "z", o.parent), spin = K.pivot(name, [0, 0, 0], "x", steer), side = at[0] >= 0 ? 1 : -1;
  const tyre = (dx) => { K.m(lathe([[R * 0.63, -w / 2], [R * 0.86, -w / 2 - 0.08 * w], [R * 0.98, -w * 0.4], [R, -w * 0.18], [R, w * 0.18], [R * 0.98, w * 0.4], [R * 0.86, w / 2 + 0.08 * w], [R * 0.63, w / 2]], 30), "#232326", { at: [dx, 0, 0], roll: 90, parent: spin });
    K.m(cyl(R * 0.63, R * 0.63, w * 0.8, { seg: 24 }), o.rim || "#b9bfc5", { at: [dx, 0, 0], roll: 90, parent: spin }); };
  tyre(0); if (o.dual) tyre(-side * (w + 3));
  K.m(cyl(R * 0.24, R * 0.3, 2.4, { seg: 16 }), o.hub || "#d6dadf", { at: [side * w * 0.4, 0, 0], roll: 90, parent: spin });
  for (let i = 0; i < (o.nuts ?? 5); i++) { const a = (i / (o.nuts ?? 5)) * Math.PI * 2; K.m(box(1.4, R * 0.08, R * 0.08), "#5b5e62", { at: [side * (w * 0.4 + 0.9), Math.cos(a) * R * 0.38, Math.sin(a) * R * 0.38], parent: spin }); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; K.m(box(0.8, R * 0.14, R * 0.1, { r: 0.2 }), shade(o.rim || "#b9bfc5", -0.35), { at: [side * w * 0.38, Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5], parent: spin }); }
  const W = { name, steer, spin, R, steers: !!o.steers }; K.inst.wheels.push(W); return W;
}
// a seat: cushion (its top AT the seat point), reclined backrest, optional headrest
function seatMesh(K, at, w, d, o = {}) {
  const col = o.col || "#3e4046", g = G(); g.position.set(at[0], at[1], at[2]); (o.parent || K.root).add(g);
  K.m(box(w, d, o.th ?? 11, { r: 3.5 }), col, { at: [0, 0, -(o.th ?? 11) / 2], parent: g });
  if (o.base) K.m(box(w * 0.8, d * 0.7, o.base, { r: 1 }), "#2a2b2e", { at: [0, 0, -(o.th ?? 11) - o.base / 2], parent: g });
  if (o.back !== false) { const b = G(); b.position.set(0, -d / 2 + 4, -5); b.rotation.x = (o.recline ?? 16) * D2R; g.add(b); const bh = o.backH ?? 56;
    K.m(box(w, 10, bh, { r: 3.5 }), col, { at: [0, -5, bh / 2], parent: b });
    if (o.head) { K.m(box(w * 0.52, 9, 16, { r: 3.5 }), col, { at: [0, -5, bh + 13], parent: b }); for (const s of [-1, 1]) K.m(cyl(0.6, 0.6, 7, { seg: 6 }), "#9a9a9a", { at: [s * w * 0.15, -5, bh + 2.5], parent: b }); } }
  return g;
}
// a lamp that switches: same mesh, its material swaps (on = unlit glow, off = shaded)
function lamp(K, kind, geo, onCol, offCol, o = {}) { const m = K.m(geo, toon(offCol), o); K.inst.lamps.push({ m, kind, on: unlit(onCol), off: toon(offCol) }); return m; }
function steeringWheel(K, at, r, tilt, o = {}) {
  const p = K.pivot("steeringTilt", at, "x", o.parent); p.rotation.x = tilt * D2R; const s = K.pivot("steeringWheel", [0, 0, 0], "z", p);
  K.m(torus(r, r * 0.085, { ts: 32, rs: 8 }), "#202124", { parent: s }); K.m(cyl(r * 0.22, r * 0.26, 3, { seg: 14 }), "#2b2c30", { parent: s });
  for (const a of [90, 210, 330]) { const c = Math.cos(a * D2R), sn = Math.sin(a * D2R); K.m(tube([[c * r * 0.2, sn * r * 0.2, 0], [c * r * 0.95, sn * r * 0.95, 0]], r * 0.07, { rseg: 6 }), "#2b2c30", { parent: s }); }
  K.m(cyl(r * 0.09, r * 0.09, r * 1.4, { seg: 8 }), "#2b2c30", { at: [0, 0, -r * 0.7 - 1], parent: p }); // column
  return s;
}
// the door: a pivot on the hinge line and everything that swings with it (skin, trim, glass, frame, handle, mirror)
function addDoor(K, d) { const I = K.inst; I.doors.push(d); K.anchor("out" + d.id.replace(/^door/, ""), { at: d.out, yaw: d.outYaw }); return d; }

// shared apply: wheels, steering, doors, lights, beacons
function vehApply(K, st, f) {
  const I = K.inst, roll = st.roll || 0, steer = st.steer || 0;
  for (const w of I.wheels) { rotPivot(w.spin, -(roll / w.R) * R2D * (w.dir || 1)); if (w.steers) rotPivot(w.steer, -steer); }
  if (I.pivots.steeringWheel) rotPivot(I.pivots.steeringWheel, -steer * (I.steerRatio || 14));
  if (I.pivots.handlebar) rotPivot(I.pivots.handlebar, -steer);
  for (const d of I.doors) { const v = eio(clamp(st[d.key || d.id] ?? st.doors ?? 0)), pv = I.pivots[d.id];
    if (d.type === "slide") { pv.position.set(d.home[0] + d.side * d.out0 * clamp(v * 4), d.home[1] - d.travel * clamp(v * 1.25 - 0.25), d.home[2]); }
    else if (d.axis === "x") rotPivot(pv, d.sign * d.max * v); else rotPivot(pv, d.sign * d.max * v); }
  for (const l of I.lamps) { const on = (l.kind === "head" && st.lights) || (l.kind === "tail" && (st.lights || st.brake)) || (l.kind === "brake" && st.brake) || (l.kind === "inside" && st.cabinLight);
    l.m.material = on ? l.on : l.off; }
  for (const b of I.flash) { const on = !!st.siren && Math.floor(f / 6 + b.phase) % 2 === 0; b.m.material = on ? b.on : b.off; }
}
const DOOR_STATES = (ids) => Object.fromEntries(ids.map((i) => [i, 0]));

// ---------------------------------------------------------------- CAR-LIKE BODIES (car, taxi, SUV, police jeep, van, ambulance)
// P describes the body in side profile (y forward, z up) and the cabin layout; carLike builds everything from it
function carLike(K, o, P) {
  const I = vinit(K), W = P.W, hw = W / 2, col = o.col || P.col, trim = "#1e1f22", inner = P.inner || "#5a5b60", R = P.R, zW = R, arch = R + 6;
  const archPts = (yc) => { const a = []; for (let i = 0; i <= 16; i++) { const t = (i / 16) * Math.PI; a.push([yc + Math.cos(t) * arch, zW + Math.sin(t) * arch]); } return a; };
  const lower = [...P.top, [P.fA + arch + 6, P.sill], ...archPts(P.fA), [P.fA - arch - 2, P.sill], [P.rA + arch + 2, P.sill], ...archPts(P.rA), [P.rA - arch - 6, P.sill]];
  const yA = P.yA, yC = P.yC, z0 = P.zDoor0, belt = P.belt, tb = P.tumble;
  // body pieces: nose (with the cowl / door jambs), tail, rocker sills, cabin floor
  K.m(slab(clipPoly(lower, 0, yA, 999), W - 4, 2), col, { name: "bodyFront" });
  K.m(slab(clipPoly(lower, 0, -999, yC), W - 4, 2), col, { name: "bodyRear" });
  K.m(box(W - 2, yA - yC, z0 - P.sill, { r: 2 }), col, { at: [0, (yA + yC) / 2, (P.sill + z0) / 2] });
  K.m(box(W - 14, yA - yC, 3), "#2e2f33", { at: [0, (yA + yC) / 2, z0 + 1.5] });
  for (const yc of [P.fA, P.rA]) K.m(box(W - 30, 2 * arch - 4, arch + 2, { r: 2 }), "#141416", { at: [0, yc, zW + arch / 2 - 1] });
  // pillars between doors, roof, headliner, windscreen, rear glass, fixed quarter glass
  const gh = P.gh, gx = hw - tb, roofW = 2 * gx - 2;
  for (const yb of P.bPillars || []) for (const s of [-1, 1]) { K.m(box(4, 7, belt - z0, { r: 1 }), col, { at: [s * (hw - 3.5), yb, (belt + z0) / 2] }); K.m(box(4, 7, P.roofZ - belt, { r: 1 }), trim, { at: [s * (gx - 1), yb, (P.roofZ + belt) / 2] }); }
  K.m(box(roofW, P.roofY0 - P.roofY1, 7, { r: 3 }), col, { at: [0, (P.roofY0 + P.roofY1) / 2, P.roofZ - 3], name: "roof" });
  K.m(box(roofW - 6, P.roofY0 - P.roofY1 - 6, 1.6), "#cfcac0", { at: [0, (P.roofY0 + P.roofY1) / 2, P.roofZ - 7.4] });
  for (const s of [-1, 1]) { K.m(tube([[s * gx, P.wsY0, belt - 1], [s * (gx - 2), P.wsY1, P.roofZ - 4]], 3, { rseg: 8 }), col);  // A pillars
    K.m(tube([[s * gx, P.rgY0, belt + 1], [s * (gx - 2), P.rgY1, P.roofZ - 4]], P.cPillar || 5, { rseg: 8 }), col); }               // C / D pillars
  const gl = glass(MAT.glassTint, { opacity: 0.3 });
  K.m(quad([-(gx - 2), P.wsY0, belt + 0.5], [gx - 2, P.wsY0, belt + 0.5], [gx - 4, P.wsY1, P.roofZ - 5], [-(gx - 4), P.wsY1, P.roofZ - 5]), gl);
  K.m(polyTube([[-(gx - 2), P.wsY0, belt + 0.5], [gx - 2, P.wsY0, belt + 0.5], [gx - 4, P.wsY1, P.roofZ - 5], [-(gx - 4), P.wsY1, P.roofZ - 5]], 1.1, true), trim);
  K.m(quad([-(gx - 3), P.rgY0, belt + 1.5], [gx - 3, P.rgY0, belt + 1.5], [gx - 4, P.rgY1, P.roofZ - 5], [-(gx - 4), P.rgY1, P.roofZ - 5]), gl);
  K.m(polyTube([[-(gx - 3), P.rgY0, belt + 1.5], [gx - 3, P.rgY0, belt + 1.5], [gx - 4, P.rgY1, P.roofZ - 5], [-(gx - 4), P.rgY1, P.roofZ - 5]], 1.1, true), trim);
  for (const s of [-1, 1]) for (const [lo, hi] of P.fixedGlass || []) { const q = clipPoly(gh, 0, lo + 1.5, hi - 1.5); if (q.length > 2) { K.m(slab(q, 0.6), gl, { at: [s * (gx - 0.5), 0, 0] }); K.m(polyTube(q.map(([y, z]) => [s * (gx - 0.5), y, z]), 1.1, true), trim); } }
  for (const s of [-1, 1]) K.m(box(1.6, P.roofY0 - P.rgY1 + 20, 1.6, { r: 0.5 }), trim, { at: [s * (gx - 0.3), (P.wsY0 + P.rgY0) / 2, belt + 0.6] }); // belt seals
  // DOORS (hinged on their front edge, or sliding back along the side)
  for (const d of P.doors) { const s = d.side, pv = K.pivot(d.id, [s * hw, d.y1, 0], "z"), sh = ([y, z]) => [y - d.y1, z];
    const skin = clipPoly(clipPoly(lower, 0, d.y0 + 0.6, d.y1 - 0.6), 1, z0 + 0.6, 999).map(sh);
    K.m(slab(skin, 5, 0.8), col, { at: [-s * 3.5, 0, 0], parent: pv });
    K.m(slab(clipPoly(skin, 1, -999, belt - 3), 2), inner, { at: [-s * 7.6, 0, 0], parent: pv });
    K.m(box(2.4, (d.y1 - d.y0) * 0.5, 3, { r: 1 }), shade(inner, -0.2), { at: [-s * 9.4, (d.y0 - d.y1) * 0.45, belt - 16], parent: pv }); // arm rest
    const win = clipPoly(gh, 0, d.y0 + 2.5, d.y1 - 2.5).map(sh);
    if (win.length > 2) { K.m(slab(win, 0.6), gl, { at: [-s * (tb - 0.5), 0, 0], parent: pv }); K.m(polyTube(win.map(([y, z]) => [-s * (tb - 0.5), y, z]), 1.2, true), trim, { parent: pv }); }
    K.m(box(2.4, 13, 3, { r: 1 }), P.handle || shade(col, -0.18), { at: [s * 0.6, d.y0 - d.y1 + 17, belt - 11], parent: pv });
    if (d.mirror) { K.m(box(9, 14, 10.5, { r: 3.5 }), o.mirrorCol || col, { at: [s * 8, -9, belt + 6.5], parent: pv }); K.m(box(0.6, 11, 7.5, { r: 0.5 }), unlit("#9db2bf"), { at: [s * 8, -15.8, belt + 6.5], parent: pv }); K.m(box(6, 4, 3), trim, { at: [s * 2, -6, belt + 3], parent: pv }); }
    if (d.decal) K.m(sideFace(skin.map(([y, z]) => [y, z]), s), toon("#ffffff", { map: d.decal, opacity: 0.999 }), { at: [s * 0.2, 0, 0], parent: pv });
    if (d.type === "slide") { d.home = [s * hw, d.y1, 0]; d.out0 = 7; d.travel = d.y1 - d.y0 + 4; }
    addDoor(K, Object.assign(d, { sign: s, max: d.max || 64, out: [s * (hw + 48), (d.y0 + d.y1) / 2 + (d.type === "slide" ? 0 : -10), 0], outYaw: s > 0 ? -90 : 90 }));
    K.box([s * (hw - 3.5), (d.y0 + d.y1) / 2, (z0 + belt) / 2], [3, (d.y1 - d.y0) / 2, (belt - z0) / 2], { pivot: d.id, c: [-s * 3.5, (d.y0 - d.y1) / 2, (z0 + belt) / 2] }); }
  for (const [y0, y1] of P.panels || []) for (const s of [-1, 1]) K.m(slab(clipPoly(clipPoly(lower, 0, y0 + 0.6, y1 - 0.6), 1, z0, 999), 5, 0.8), col, { at: [s * (hw - 3.5), 0, 0] }); // fixed side panels
  // INTERIOR: dashboard, instruments, steering (right hand drive), gear lever, seats, rear-view mirror
  const dy = P.dashY; K.m(box(W - 18, 34, 20, { r: 5 }), "#38393d", { at: [0, dy, belt - 6] }); K.m(box(W - 22, 20, 4, { r: 2 }), "#2a2b2e", { at: [0, dy - 6, belt + 4] });
  K.m(box(30, 3, 12, { r: 2 }), "#1c1c1f", { at: [P.drv, dy - 17, belt - 2] }); K.m(box(26, 0.6, 9, { r: 1 }), unlit("#7ec4e8"), { at: [P.drv, dy - 18.8, belt - 2] });
  steeringWheel(K, [P.drv, dy - 26, belt - 8], 18, 58); I.steerRatio = 14;
  K.m(box(20, 20, 18, { r: 4 }), "#38393d", { at: [0, dy - 22, z0 + 12] }); K.m(tube([[0, dy - 30, z0 + 20], [0, dy - 36, z0 + 34]], 0.9, { rseg: 6 }), "#2a2a2c"); K.m(sphere(2.6, { seg: 10 }), "#1c1c1f", { at: [0, dy - 36, z0 + 35] });
  K.m(box(20, 2, 6, { r: 2 }), "#222", { at: [0, P.wsY1 - 6, P.roofZ - 12] });
  for (const st of P.seats) { seatMesh(K, st.at, st.w, st.d, { recline: st.recline, head: st.head !== false, backH: st.backH, col: P.seatCol, base: st.at[2] - z0 - 11 > 4 ? st.at[2] - z0 - 11 : 0 });
    for (const p of st.places || [{ id: st.id, x: st.at[0] }]) K.seat({ id: p.id, at: [p.x, st.at[1] - st.d * 0.08, st.at[2]], yaw: 0, h: st.at[2], floor: z0 + 3, door: p.door || st.door, driver: p.id === "driver" }); }
  // FRONT: lamps, grille, plate, bumper lip, wipers, indicators   REAR: tail lamps, plate, bumper lip
  const yF = P.yF, yR = P.yR;
  // the real front / rear skin at a height (the side profile, plus the slab bevel), so lamps and plates sit ON the skin
  const span = (z) => { let lo = 1e9, hi = -1e9; for (let i = 0; i < lower.length; i++) { const a = lower[i], b = lower[(i + 1) % lower.length]; if ((a[1] - z) * (b[1] - z) > 0 || a[1] === b[1]) { if (a[1] === z) { lo = Math.min(lo, a[0]); hi = Math.max(hi, a[0]); } continue; } const t = (z - a[1]) / (b[1] - a[1]), y = a[0] + (b[0] - a[0]) * t; lo = Math.min(lo, y); hi = Math.max(hi, y); } return [lo - 2, hi + 2]; };
  const fAt = (z) => Math.max(span(z)[1], span(z - 5)[1], span(z + 5)[1]), rAt = (z) => Math.min(span(z)[0], span(z - 5)[0], span(z + 5)[0]);
  for (const s of [-1, 1]) { const fy = fAt(P.headZ), ry = rAt(P.tailZ);
    K.m(box((P.headW || 32) + 5, 8, 17, { r: 4 }), "#2a2c30", { at: [s * (hw - 26), fy - 2.5, P.headZ] }); lamp(K, "head", box(P.headW || 32, 6, 12.5, { r: 4 }), "#fffbe2", "#e9f2f6", { at: [s * (hw - 26), fy + 0.2, P.headZ] });
    K.m(box(11, 6, 5.5, { r: 1.5 }), "#f0a531", { at: [s * (hw - 8), fAt(P.headZ - 12) - 1.5, P.headZ - 12] });
    K.m(box(13, 6, (P.tailH || 22) + 3, { r: 3 }), "#2a2c30", { at: [s * (hw - 10), ry + 1.6, P.tailZ] }); lamp(K, "tail", box(10, 5, P.tailH || 22, { r: 3 }), "#ff4a3a", "#b02a20", { at: [s * (hw - 10), ry - 0.6, P.tailZ] }); }
  K.m(box(P.grilleW || 62, 3, P.grilleH || 13, { r: 3 }), "#1b1c1f", { at: [0, fAt(P.grilleZ) - 0.6, P.grilleZ] }); K.m(box(W * 0.55, 3, 8, { r: 2 }), "#1b1c1f", { at: [0, fAt(P.sill + 14) - 0.8, P.sill + 14] });
  const plate = o.plate || "MH 12 AB 4321", pzR = P.plateZR ?? P.plateZ + 6, pf = fAt(P.plateZ), pr = rAt(pzR);
  K.m(box(56, 2, 15, { r: 0.6 }), "#222", { at: [0, pf + 0.4, P.plateZ] }); K.m(faceGeo(rectPts(-26.5, -6.5, 26.5, 6.5), "front"), toon("#ffffff", { map: plateTex(plate) }), { at: [0, pf + 1.6, P.plateZ] });
  K.m(box(56, 2, 15, { r: 0.6 }), "#222", { at: [0, pr - 0.4, pzR] }); K.m(faceGeo(rectPts(-26.5, -6.5, 26.5, 6.5), "back"), toon("#ffffff", { map: plateTex(plate) }), { at: [0, pr - 1.6, pzR] });
  K.m(box(W - 20, 5, 7, { r: 2.5 }), "#232427", { at: [0, rAt(P.sill + 10) - 1, P.sill + 10] });
  for (const s of [-1, 1]) K.m(tube([[s * 6, P.wsY0 + 2, belt + 1.5], [s * (gx - 20), P.wsY0 + 3, belt + 1.5]], 0.7, { rseg: 4 }), trim);
  // WHEELS
  const tr = P.track / 2;
  for (const [nm, y, steers] of [["wheelFR", P.fA, 1], ["wheelFL", P.fA, 1], ["wheelRR", P.rA, 0], ["wheelRL", P.rA, 0]]) wheel(K, nm, [nm.endsWith("R") ? tr : -tr, y, zW], R, P.tyreW || 18, { steers: !!steers, rim: P.rim });
  // colliders: the shell, not the cabin air (people sit inside)
  K.box([0, (yA + P.yF) / 2, (P.sill + belt) / 2], [hw, (P.yF - yA) / 2, (belt - P.sill) / 2]); K.box([0, (yC + P.yR) / 2, (P.sill + belt) / 2], [hw, (yC - P.yR) / 2, (belt - P.sill) / 2]);
  K.box([0, (yA + yC) / 2, (P.sill + z0) / 2], [hw, (yA - yC) / 2, (z0 - P.sill) / 2]); K.box([0, (P.roofY0 + P.roofY1) / 2, P.roofZ - 3], [gx, (P.roofY0 - P.roofY1) / 2, 4]);
  K.anchor("boot", { at: [0, yR - 40, 0], yaw: 0 }); K.anchor("roofTop", { at: [0, (P.roofY0 + P.roofY1) / 2, P.roofZ + 1], size: [roofW - 10, P.roofY0 - P.roofY1 - 10] });
  return I;
}
const doorSet = (yA, yB, yC, front = true, rear = true, extra = {}) => [
  ...(front ? [{ id: "doorFR", side: 1, y0: yB + 1, y1: yA, mirror: true, ...extra.FR }, { id: "doorFL", side: -1, y0: yB + 1, y1: yA, mirror: true, ...extra.FL }] : []),
  ...(rear ? [{ id: "doorRR", side: 1, y0: yC, y1: yB - 1, ...extra.RR }, { id: "doorRL", side: -1, y0: yC, y1: yB - 1, ...extra.RL }] : [])];

// a small Indian hatchback / sedan-hatch: 5 seats, 4 doors
const CAR = (o) => ({ W: 168, R: 29, track: 146, fA: 122, rA: -121, sill: 20, zDoor0: 30, belt: 98, yF: 191, yR: -190, col: "#d9dde2",
  top: [[-186, 28], [-190, 46], [-190, 78], [-184, 92], [-168, 98], [86, 98], [122, 95], [160, 88], [184, 78], [191, 64], [191, 40], [186, 26]],
  gh: [[88, 98], [28, 146], [-100, 147], [-150, 100]], roofZ: 147, roofY0: 32, roofY1: -104, wsY0: 88, wsY1: 30, rgY0: -150, rgY1: -100, tumble: 7,
  yA: 86, yC: -82, bPillars: [0], fixedGlass: [[-150, -83]], dashY: 70, drv: 38, headZ: 80, tailZ: 80, grilleZ: 60, plateZ: 44,
  doors: doorSet(86, 0, -82, true, true, o.doorExtra || {}),
  seats: [{ id: "driver", at: [38, 18, 47], w: 50, d: 50, recline: 18, door: "doorFR" }, { id: "front", at: [-38, 18, 47], w: 50, d: 50, recline: 18, door: "doorFL" },
    { at: [0, -60, 48], w: 132, d: 46, recline: 22, head: false, backH: 52, places: [{ id: "rearR", x: 40, door: "doorRR" }, { id: "rearM", x: 0, door: "doorRL" }, { id: "rearL", x: -40, door: "doorRL" }] }] });
KIT.def("car", { label: "car (small hatchback, 5 seats)", size: [168, 382, 150], place: "floor", states: { roll: 0, steer: 0, lights: false, brake: false, ...DOOR_STATES(["doorFR", "doorFL", "doorRR", "doorRL"]) },
  uses: ["drive (roll / steer)", "open any door (doorFR doorFL doorRR doorRL 0..1)", "sit: seats driver, front, rearR, rearM, rearL (each knows its door and the spot outside it)"],
  build(K, o) { carLike(K, o, CAR(o)); if (o.taxi) { K.m(box(34, 14, 11, { r: 3 }), unlit("#fff4c2"), { at: [0, -20, 152] }); K.m(box(36, 15, 2, { r: 0.6 }), "#222", { at: [0, -20, 147.5] }); } },
  apply: vehApply });
KIT.def("taxi", { label: "taxi (yellow-black)", size: [168, 382, 160], place: "floor", states: { roll: 0, steer: 0, lights: false, ...DOOR_STATES(["doorFR", "doorFL", "doorRR", "doorRL"]) },
  build(K, o) { const sign = canvasTex(128, 48, (x, w, h) => { x.fillStyle = "#ffd84a"; x.fillRect(0, 0, w, h); x.fillStyle = "#111"; x.font = `800 34px ${FONT}`; x.textAlign = "center"; x.fillText("TAXI", w / 2, 36); });
    carLike(K, Object.assign({ col: "#f2c230", plate: o.plate || "DL 1T 7788" }, o), CAR(o)); const roofCol = "#1d1d1f"; K.inst.parts.roof.material = toon(roofCol);
    K.m(box(36, 15, 12, { r: 3 }), "#f8f2dc", { at: [0, -20, 153] }); K.m(faceGeo(rectPts(-15, -4.6, 15, 4.6), "front"), unlit("#ffffff", { map: sign }), { at: [0, -12.4, 153] }); K.m(faceGeo(rectPts(-15, -4.6, 15, 4.6), "back"), unlit("#ffffff", { map: sign }), { at: [0, -27.6, 153] }); },
  apply: vehApply });
// SUV / jeep: tall, boxy, spare wheel on the tail door, roof rails; o.police adds the light bar and POLICE doors
const SUV = (o) => ({ W: 178, R: 34, track: 150, fA: 134, rA: -136, sill: 26, zDoor0: 40, belt: 114, yF: 201, yR: -201, col: "#f1f1ee",
  top: [[-197, 34], [-201, 52], [-201, 110], [-198, 114], [100, 114], [132, 112], [178, 108], [198, 100], [201, 82], [201, 48], [195, 32]],
  gh: [[98, 114], [62, 184], [-196, 188], [-199, 116]], roofZ: 189, roofY0: 64, roofY1: -199, wsY0: 98, wsY1: 62, rgY0: -199, rgY1: -197, tumble: 6, cPillar: 6,
  yA: 94, yC: -94, bPillars: [0], fixedGlass: [[-199, -95]], dashY: 78, drv: 40, headZ: 94, tailZ: 96, grilleZ: 84, grilleW: 96, grilleH: 24, plateZ: 50, tailH: 30, tyreW: 22, rim: "#8c9196",
  doors: doorSet(94, 0, -94, true, true, o.doorExtra || {}),
  seats: [{ id: "driver", at: [40, 20, 60], w: 52, d: 52, recline: 16, door: "doorFR" }, { id: "front", at: [-40, 20, 60], w: 52, d: 52, recline: 16, door: "doorFL" },
    { at: [0, -62, 62], w: 140, d: 48, recline: 18, head: false, backH: 56, places: [{ id: "rearR", x: 44, door: "doorRR" }, { id: "rearM", x: 0, door: "doorRL" }, { id: "rearL", x: -44, door: "doorRL" }] },
    { at: [0, -150, 58], w: 140, d: 40, recline: 12, head: false, backH: 44, places: [{ id: "backR", x: 40 }, { id: "backL", x: -40 }] }] });
function suvExtras(K, o) { const hw = 89;
  for (const s of [-1, 1]) { K.m(box(3, 230, 3, { r: 1 }), "#2a2b2e", { at: [s * (hw - 14), -66, 193] }); for (const y of [40, -66, -170]) K.m(box(3, 3, 5), "#2a2b2e", { at: [s * (hw - 14), y, 190.5] }); }
  const sp = K.pivot("spare", [0, -209, 92], "x"); K.m(lathe([[21, -11], [30, -12], [34, -7], [34, 7], [30, 12], [21, 11]], 28), "#232326", { pitch: 90, parent: sp }); K.m(cyl(31, 31, 22, { seg: 28 }), o.col || "#f1f1ee", { pitch: 90, at: [0, -2, 0], parent: sp, mat: {} });
  K.m(box(180, 10, 12, { r: 4 }), "#2a2b2e", { at: [0, 200, 40] }); for (const s of [-1, 1]) K.m(box(10, 40, 4, { r: 1 }), "#2a2b2e", { at: [s * 72, 0, 24] }); // bull bar foot + side steps
}
KIT.def("suv", { label: "SUV / jeep (7 seats)", size: [178, 412, 194], place: "floor", states: { roll: 0, steer: 0, lights: false, siren: false, ...DOOR_STATES(["doorFR", "doorFL", "doorRR", "doorRL"]) },
  build(K, o) { carLike(K, o, SUV(o)); suvExtras(K, o); },
  apply: vehApply });
KIT.def("police", { label: "police jeep (light bar)", size: [178, 412, 204], place: "floor", states: { roll: 0, steer: 0, lights: false, siren: false, ...DOOR_STATES(["doorFR", "doorFL", "doorRR", "doorRL"]) },
  uses: ["siren: true flashes the red / blue bar"],
  build(K, o) { const dec = canvasTex(512, 256, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = "rgba(255,255,255,0)"; x.fillRect(0, 0, w, h); x.fillStyle = "#1f4fa8"; x.fillRect(0, h * 0.55, w, h * 0.12); x.fillStyle = "#c8231d"; x.fillRect(0, h * 0.67, w, h * 0.05);
      x.fillStyle = "#1f4fa8"; x.font = `800 ${h * 0.17}px ${FONT}`; x.textAlign = "center"; x.fillText("पुलिस  POLICE", w / 2, h * 0.47); });
    const ex = { decal: dec }; const P = SUV(Object.assign({}, o, { doorExtra: { FR: ex, FL: ex } })); carLike(K, Object.assign({ col: "#f4f4f1", plate: o.plate || "UP 32 G 0100" }, o), P); suvExtras(K, o);
    K.m(box(110, 26, 6, { r: 2 }), "#2a2b2e", { at: [0, 30, 193] });
    for (const [x, c] of [[-28, "#e8322a"], [28, "#2a6be8"]]) { const m = K.m(box(50, 22, 9, { r: 3 }), shade(c, -0.35), { at: [x, 30, 199] }); K.inst.flash.push({ m, on: unlit(c), off: toon(shade(c, -0.35)), phase: x < 0 ? 0 : 1 }); } },
  apply: vehApply });
// van (one-box, 7 seats): front hinged doors + a sliding side door each side + top-hinged tail door. o.ambulance: stretcher, red cross, beacon
const VAN = (o) => ({ W: 150, R: 26, track: 128, fA: 118, rA: -110, sill: 18, zDoor0: 30, belt: 104, yF: 172, yR: -178, col: "#f4f4f2",
  top: [[-176, 26], [-178, 44], [-178, 100], [-176, 104], [120, 104], [150, 102], [166, 96], [172, 84], [172, 44], [168, 26]],
  gh: [[118, 104], [92, 180], [-176, 182], [-177, 106]], roofZ: 183, roofY0: 94, roofY1: -177, wsY0: 118, wsY1: 92, rgY0: -177, rgY1: -176, tumble: 5, cPillar: 5,
  yA: 86, yC: -150, bPillars: [6, -67], panels: [[-150, -67]], fixedGlass: [[-177, -151], [-150, -68]], dashY: 108, drv: 32, headZ: 78, tailZ: 92, grilleZ: 62, plateZ: 42, tyreW: 16,
  doors: [{ id: "doorFR", side: 1, y0: 7, y1: 86, mirror: true }, { id: "doorFL", side: -1, y0: 7, y1: 86, mirror: true },
    { id: "doorSR", side: 1, y0: -66, y1: 5, type: "slide", ...(o.slideExtra || {}) }, { id: "doorSL", side: -1, y0: -66, y1: 5, type: "slide", ...(o.slideExtra || {}) }],
  seats: [{ id: "driver", at: [32, 48, 56], w: 46, d: 46, recline: 14, door: "doorFR" }, { id: "front", at: [-32, 48, 56], w: 46, d: 46, recline: 14, door: "doorFL" },
    ...(o.ambulance ? [{ id: "attendant", at: [-50, -40, 52], w: 40, d: 40, recline: 10, head: false, door: "doorSL" }] :
      [{ at: [0, -36, 54], w: 128, d: 44, recline: 16, head: false, backH: 50, places: [{ id: "midR", x: 40, door: "doorSR" }, { id: "midM", x: 0, door: "doorSL" }, { id: "midL", x: -40, door: "doorSL" }] },
        { at: [0, -118, 54], w: 128, d: 40, recline: 12, head: false, backH: 48, places: [{ id: "backR", x: 36, door: "doorSR" }, { id: "backL", x: -36, door: "doorSL" }] }])] });
KIT.def("van", { label: "van (one-box, sliding doors)", size: [150, 350, 185], place: "floor", states: { roll: 0, steer: 0, lights: false, ...DOOR_STATES(["doorFR", "doorFL", "doorSR", "doorSL"]) },
  build(K, o) { carLike(K, o, VAN(o)); }, apply: vehApply });
KIT.def("ambulance", { label: "ambulance (van, stretcher, beacon)", size: [150, 350, 195], place: "floor", states: { roll: 0, steer: 0, lights: false, siren: false, ...DOOR_STATES(["doorFR", "doorFL", "doorSR", "doorSL"]) },
  build(K, o) { const dec = canvasTex(512, 256, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = "#d42a20"; const s = h * 0.62, cx = w / 2, cy = h * 0.42; x.fillRect(cx - s * 0.17, cy - s / 2, s * 0.34, s); x.fillRect(cx - s / 2, cy - s * 0.17, s, s * 0.34);
      x.fillRect(0, h * 0.8, w, h * 0.07); });
    carLike(K, Object.assign({ plate: o.plate || "DL 1A 1080" }, o), VAN(Object.assign({ ambulance: true, slideExtra: { decal: dec } }, o)));
    const sign = canvasTex(256, 48, (x, w, h) => { x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.save(); x.scale(-1, 1); x.fillStyle = "#d42a20"; x.font = `800 36px ${FONT}`; x.textAlign = "center"; x.fillText("AMBULANCE", -w / 2, 36); x.restore(); });
    K.m(faceGeo(rectPts(-40, -5, 40, 5), "front"), toon("#ffffff", { map: sign }), { at: [0, 172.4, 96] }); K.m(box(84, 1, 12, { r: 0.5 }), "#ffffff", { at: [0, 171.6, 96] });
    const b = K.m(box(40, 18, 10, { r: 3 }), "#7a2620", { at: [0, 50, 189] }); K.inst.flash.push({ m: b, on: unlit("#ff3b2f"), off: toon("#7a2620"), phase: 0 });
    K.m(box(56, 180, 10, { r: 2 }), "#c9ccd0", { at: [22, -80, 52] }); K.m(box(52, 176, 8, { r: 3 }), "#f2f2ee", { at: [22, -80, 61] }); K.m(box(40, 22, 7, { r: 3 }), "#ffffff", { at: [22, -158, 68] });
    K.anchor("stretcher", { at: [22, -80, 65], yaw: 180, size: [52, 176] }); },
  apply: vehApply });

// ---------------------------------------------------------------- INDIAN GOODS TRUCK (two-axle, painted, decorated)
// semi-forward cab over the front wheels with two doors and a 3-seat bench, two-piece windscreen, quarter glass, the painted
// cargo body (planks, posts, the decorated "crown" over the cab), drop-down tailgate with HORN OK PLEASE, dual rear wheels,
// chassis rails, fuel tank, battery box, spare wheel, mudguards and mudflaps.
const truckPaint = {
  side: (col, acc, name) => canvasTex(1024, 256, (x, w, h) => { x.fillStyle = col; x.fillRect(0, 0, w, h); x.strokeStyle = shade(col, -0.35); x.lineWidth = 3; for (let i = 1; i < 8; i++) { x.beginPath(); x.moveTo(0, (i * h) / 8); x.lineTo(w, (i * h) / 8); x.stroke(); }
    x.fillStyle = acc; x.fillRect(0, 0, w, h * 0.14); x.fillRect(0, h * 0.9, w, h * 0.1); const cols = ["#e8322a", "#2a6be8", "#22a04a", "#f2c230"]; for (let i = 0; i < 48; i++) { x.fillStyle = cols[i % 4]; x.beginPath(); x.moveTo(i * w / 48, h * 0.14); x.lineTo((i + 0.5) * w / 48, h * 0.22); x.lineTo((i + 1) * w / 48, h * 0.14); x.fill(); }
    x.fillStyle = "#fff8e0"; x.strokeStyle = "#111"; x.lineWidth = 6; x.font = `800 ${h * 0.2}px ${FONT}`; x.textAlign = "center"; x.strokeText(name, w / 2, h * 0.5); x.fillText(name, w / 2, h * 0.5);
    for (const cx of [w * 0.12, w * 0.88]) { x.fillStyle = "#f2c230"; x.beginPath(); x.arc(cx, h * 0.6, h * 0.16, 0, 7); x.fill(); x.fillStyle = "#e8322a"; x.beginPath(); x.arc(cx, h * 0.6, h * 0.09, 0, 7); x.fill(); } }),
  tail: (col, acc) => canvasTex(512, 300, (x, w, h) => { x.fillStyle = col; x.fillRect(0, 0, w, h); x.fillStyle = acc; x.fillRect(0, 0, w, h * 0.1); x.fillRect(0, h * 0.9, w, h * 0.1);
    x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#f2c230"; x.strokeStyle = "#111"; x.lineWidth = 7; x.font = `800 ${h * 0.17}px ${FONT}`; x.strokeText("HORN OK", w / 2, h * 0.32); x.fillText("HORN OK", w / 2, h * 0.32);
    x.strokeText("PLEASE", w / 2, h * 0.52); x.fillText("PLEASE", w / 2, h * 0.52); x.fillStyle = "#fff"; x.font = `800 ${h * 0.07}px ${FONT}`; x.fillText("USE DIPPER AT NIGHT", w / 2, h * 0.7);
    x.fillStyle = "#fff"; x.font = `800 ${h * 0.08}px ${FONT}`; x.fillText("बुरी नज़र वाले तेरा मुँह काला", w / 2, h * 0.81);
    for (const cx of [w * 0.1, w * 0.9]) { x.fillStyle = "#fff"; x.beginPath(); x.ellipse(cx, h * 0.42, 26, 15, 0, 0, 7); x.fill(); x.fillStyle = "#111"; x.beginPath(); x.arc(cx, h * 0.42, 9, 0, 7); x.fill(); } }),
  crown: (acc, txt) => canvasTex(512, 96, (x, w, h) => { x.fillStyle = acc; x.fillRect(0, 0, w, h); const cols = ["#e8322a", "#22a04a", "#2a6be8", "#fff"]; for (let i = 0; i < 32; i++) { x.fillStyle = cols[i % 4]; x.fillRect(i * w / 32, 0, w / 64, h * 0.18); x.fillRect(i * w / 32 + w / 64, h * 0.82, w / 64, h * 0.18); }
    x.fillStyle = "#111"; x.font = `800 ${h * 0.42}px ${FONT}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(txt, w / 2, h * 0.53); }),
};
KIT.def("truck", { label: "goods truck (Indian, painted)", size: [250, 840, 330], place: "floor",
  states: { roll: 0, steer: 0, lights: false, brake: false, doorR: 0, doorL: 0, tailgate: 0 },
  uses: ["drive (roll / steer)", "open cab doors doorR (driver) / doorL", "drop the tailgate (tailgate 0..1)", "sit: driver, cab2, cab3 (bench) or bed1..bed6 (in the cargo bed)", "load things on anchor 'bed'"],
  build(K, o) { const I = vinit(K), cab = o.cab || "#ee8a2a", body = o.body || "#2f7d45", acc = o.accent || "#f2c230", W = 240, hw = 120, trim = "#1d1d20", gl = glass(MAT.glassTint, { opacity: 0.3 });
    const R = 50, zW = 50, fA = 350, rA = -150, yFront = 432, yCabBack = 250, yBodyF = 246, yBodyR = -400, deck = 128;
    // ---- chassis
    for (const s of [-1, 1]) K.m(box(10, 800, 24, { r: 1 }), "#1c1c1f", { at: [s * 46, 10, 88] }); for (let y = -360; y < 420; y += 110) K.m(box(92, 8, 12), "#1c1c1f", { at: [0, y, 90] });
    K.m(cyl(25, 25, 90, { seg: 20 }), "#c9cdd2", { at: [-92, 150, 88], pitch: 90 }); K.m(cyl(25.5, 25.5, 3, { seg: 20 }), "#9aa0a6", { at: [-92, 150, 88], pitch: 90 });
    K.m(box(40, 50, 34, { r: 2 }), "#2a2b2e", { at: [92, 160, 86] }); K.m(lathe([[30, -12], [46, -13], [50, -8], [50, 8], [46, 13], [30, 12]], 28), "#232326", { at: [0, -330, 62] });
    // ---- cab: nose (below the screen), back wall, roof, floor, steps
    const arcN = []; for (let i = 0; i <= 12; i++) { const a = (56.4 + (i / 12) * 67.2) * D2R; arcN.push([fA + Math.cos(a) * 60, zW + Math.sin(a) * 60]); }
    const cabP = [[yCabBack, 100], [yCabBack, 284], [400, 288], [418, 282], [428, 200], [432, 120], [430, 100], ...arcN];
    K.m(slab(clipPoly(clipPoly(cabP, 0, 361, 999), 1, -999, 198), W, 3), cab, { name: "cabNose" });
    K.m(slab(clipPoly(cabP, 0, -999, 261), W, 3), cab);
    K.m(slab(clipPoly(cabP, 1, 278, 999), W, 3), cab, { name: "cabRoof" });
    K.m(box(W - 4, 100, 20, { r: 2 }), cab, { at: [0, 311, 122] }); K.m(box(W - 20, 100, 3), "#2c2d31", { at: [0, 311, 133.5] });
    K.m(box(W - 64, 120, 52, { r: 3 }), "#141416", { at: [0, fA, 84] }); // front wheel well
    for (const s of [-1, 1]) { for (const [z, dy] of [[72, 0], [104, 6]]) K.m(box(10, 34, 4, { r: 1 }), "#2b2c30", { at: [s * (hw - 2), 282 + dy, z] }); K.m(box(4, 26, 58, { r: 1 }), "#2b2c30", { at: [s * (hw - 1), 262, 92] }); }
    // windscreen (two panes), corner posts, quarter glass
    for (const s of [-1, 1]) { const a = [s * 3, 429, 200], b = [s * (hw - 10), 429, 200], c = [s * (hw - 12), 419, 278], d = [s * 3, 419, 278]; K.m(quad(a, b, c, d), gl); K.m(polyTube([a, b, c, d], 1.4, true), trim);
      K.m(tube([[s * (hw - 4), 430, 196], [s * (hw - 5), 419, 284]], 4.5, { rseg: 8 }), cab);
      const q = [[364, 204], [414, 204], [404, 272], [364, 272]]; K.m(slab(q, 0.6), gl, { at: [s * (hw - 4), 0, 0] }); K.m(polyTube(q.map(([y, z]) => [s * (hw - 4), y, z]), 1.6, true), trim);
      K.m(box(5, 4, 76, { r: 1 }), cab, { at: [s * (hw - 2.5), 362, 238] }); }
    K.m(tube([[0, 430, 198], [0, 419, 282]], 3, { rseg: 8 }), cab);
    // front: bumper, grille, round headlamps, indicators, plate, painted crown band above the screen
    K.m(box(W + 8, 16, 30, { r: 4 }), "#1d1d20", { at: [0, 436, 82] }); for (let i = 0; i < 9; i++) K.m(box(14, 1, 30, { r: 0 }), i % 2 ? "#f2c230" : "#1d1d20", { at: [-56 + i * 14, 444.2, 82] });
    K.m(box(96, 3, 52, { r: 4 }), "#c9ced3", { at: [0, 433, 150] }); for (let i = 0; i < 7; i++) K.m(box(88, 3, 2.6, { r: 1 }), "#7c8288", { at: [0, 434.8, 130 + i * 6.6] });
    for (const s of [-1, 1]) { K.m(cyl(14, 14, 6, { seg: 24 }), "#c9ced3", { at: [s * 80, 432, 140], pitch: 90 }); lamp(K, "head", cyl(11, 11, 3, { seg: 24 }).rotateX(Math.PI / 2), "#fffbe2", "#dfe6ea", { at: [s * 80, 435.6, 140] });
      K.m(box(12, 4, 8, { r: 2 }), "#f0a531", { at: [s * 104, 433, 112] }); }
    const plate = o.plate || "RJ 14 GB 7020"; K.m(faceGeo(rectPts(-28, -7, 28, 7), "front"), toon("#ffffff", { map: plateTex(plate) }), { at: [0, 444.6, 100] });
    K.m(faceGeo(rectPts(-hw + 6, -8, hw - 6, 8), "front"), toon("#ffffff", { map: truckPaint.crown(acc, o.cabText || "जय माता दी") }), { at: [0, 431.5, 188] });
    // ---- cab doors (hinge at the front edge), with the window hole, glass, frame, handle, mirror arm
    for (const s of [1, -1]) { const id = s > 0 ? "doorR" : "doorL", y1 = 360, y0 = 262, pv = K.pivot(id, [s * hw, y1, 0], "z");
      const outl = roundRectPts(y0 - y1 + 0.6, 132, -0.6, 280, 6), hole = roundRectPts(y0 - y1 + 8, 200, -8, 270, 5);
      K.m(extrude(outl, 5, { plane: "yz", holes: [hole] }), cab, { at: [-s * 3, 0, 0], parent: pv }); K.m(slab(clipPoly(outl, 1, -999, 196), 2), "#4d4e53", { at: [-s * 6.5, 0, 0], parent: pv });
      K.m(slab(hole, 0.6), gl, { at: [-s * 3, 0, 0], parent: pv }); K.m(polyTube(hole.map(([y, z]) => [-s * 3, y, z]), 1.4, true), trim, { parent: pv });
      K.m(box(3, 14, 3.4, { r: 1 }), "#c9ced3", { at: [s * 0.8, y0 - y1 + 16, 186], parent: pv });
      K.m(tube([[s * 1, -6, 250], [s * 22, -2, 254], [s * 26, 4, 236]], 1.2, { rseg: 6 }), trim, { parent: pv }); K.m(box(4, 16, 30, { r: 2 }), trim, { at: [s * 27, 6, 222], parent: pv });
      addDoor(K, { id, sign: s, max: 70, out: [s * (hw + 50), 300, 0], outYaw: s > 0 ? -90 : 90 });
      K.box([s * (hw - 3), (y0 + y1) / 2, 206], [3, (y1 - y0) / 2, 74], { pivot: id, c: [-s * 3, (y0 - y1) / 2, 206] }); }
    // cab interior: dashboard, big flat steering wheel (right), bench for three, engine hump, long gear lever
    K.m(box(W - 12, 30, 22, { r: 4 }), "#3a3b3f", { at: [0, 410, 186] }); K.m(box(40, 3, 14, { r: 2 }), "#1c1c1f", { at: [55, 394, 192] });
    steeringWheel(K, [55, 372, 214], 23, 32); I.steerRatio = 20; K.m(box(70, 60, 30, { r: 6 }), "#3a3b3f", { at: [0, 380, 150] });
    K.m(tube([[0, 352, 150], [-4, 342, 190]], 1.2, { rseg: 6 }), "#2a2a2c"); K.m(sphere(3, { seg: 10 }), "#111", { at: [-4, 341, 191] });
    seatMesh(K, [0, 292, 180], 200, 50, { recline: 10, head: false, backH: 62, col: "#5a3b2a", base: 32 });
    for (const [id, x, door] of [["driver", 58, "doorR"], ["cab2", 0, "doorL"], ["cab3", -58, "doorL"]]) K.seat({ id, at: [x, 288, 180], yaw: 0, h: 180, floor: 135, door, driver: id === "driver" });
    // ---- cargo body: deck, painted plank sides, posts, front wall with the crown over the cab, drop tailgate
    const L = yBodyF - yBodyR, Hs = 150, sideT = truckPaint.side(body, acc, o.bodyText || "महालक्ष्मी ट्रांसपोर्ट");
    K.m(box(W + 6, L, 8, { r: 1 }), "#5b3b24", { at: [0, (yBodyF + yBodyR) / 2, deck - 4] }); K.m(box(W - 4, L - 6, 1), "#8a6440", { at: [0, (yBodyF + yBodyR) / 2, deck + 0.4] });
    for (const s of [-1, 1]) { K.m(box(5, L, Hs, { r: 1 }), body, { at: [s * (hw + 0.5), (yBodyF + yBodyR) / 2, deck + Hs / 2] });
      K.m(sideFace(rectPts(yBodyR + 2, deck, yBodyF - 2, deck + Hs), s), toon("#ffffff", { map: sideT }), { at: [s * (hw + 3.1), 0, 0] });
      for (let y = yBodyR + 40; y < yBodyF; y += 92) K.m(box(5, 7, Hs + 6), "#24262a", { at: [s * (hw + 4.6), y, deck + Hs / 2 - 2] });
      K.m(box(8, L + 6, 6, { r: 2 }), acc, { at: [s * (hw + 1), (yBodyF + yBodyR) / 2, deck + Hs + 1] }); }
    K.m(box(W + 6, 6, Hs + 40), body, { at: [0, yBodyF - 3, deck + (Hs + 40) / 2] });
    K.m(box(W + 8, 165, 34, { r: 4 }), body, { at: [0, yBodyF + 82, 306] }); K.m(box(W + 10, 167, 4, { r: 1 }), acc, { at: [0, yBodyF + 82, 324] });
    K.m(faceGeo(rectPts(-hw - 3, -15, hw + 3, 15), "front"), toon("#ffffff", { map: truckPaint.crown(acc, o.crownText || "राम भरोसे") }), { at: [0, yBodyF + 165.2, 306] });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const m = K.m(sphere(2.6, { seg: 8 }), toon("#a8661c"), { at: [s * (hw - 10 - i * 22), yBodyF + 166, 326] }); I.lamps.push({ m, kind: "tail", on: unlit("#ffb53a"), off: toon("#a8661c") }); }
    const tg = K.pivot("tailgate", [0, yBodyR, deck], "x"); K.m(box(W + 6, 5, Hs, { r: 1 }), body, { at: [0, -2.5, Hs / 2], parent: tg });
    K.m(faceGeo(rectPts(-hw, 0, hw, Hs - 4), "back"), toon("#ffffff", { map: truckPaint.tail(body, acc) }), { at: [0, -5.2, 2], parent: tg });
    for (const s of [-1, 1]) K.m(box(4, 3, 8), "#888", { at: [s * (hw - 6), -6, Hs - 10], parent: tg });
    I.doors.push({ id: "tailgate", sign: 1, max: 92, axis: "x" }); K.anchor("tailgate", { at: [0, yBodyR - 50, 0], yaw: 0 });
    // rear: lamps, plate, bumper, mudflaps; mudguards over the duals
    K.m(box(W - 10, 10, 12, { r: 2 }), "#1d1d20", { at: [0, yBodyR - 4, 98] });
    for (const s of [-1, 1]) { lamp(K, "tail", box(16, 4, 10, { r: 2 }), "#ff4a3a", "#a3201b", { at: [s * (hw - 20), yBodyR - 10, 106] });
      K.m(box(52, 2, 44, { r: 1 }), "#1d1d20", { at: [s * 95, rA - 58, 46] }); K.m(halfShell(57, 62), toon("#1d1d20", { side: "double" }), { at: [s * 95, rA, zW] }); }
    K.m(faceGeo(rectPts(-28, -7, 28, 7), "back"), toon("#ffffff", { map: plateTex(plate) }), { at: [0, yBodyR - 9.4, 98] });
    // wheels: single front, dual rear
    for (const [nm, x, y, st, dual] of [["wheelFR", 98, fA, 1, 0], ["wheelFL", -98, fA, 1, 0], ["wheelRR", 105, rA, 0, 1], ["wheelRL", -105, rA, 0, 1]]) wheel(K, nm, [x, y, zW], R, 26, { steers: !!st, dual: !!dual, nuts: 8, rim: "#c23a2a", hub: "#9aa0a6" });
    // anchors / seats in the bed
    K.anchor("bed", { at: [0, (yBodyF + yBodyR) / 2, deck + 1], size: [W - 10, L - 10] });
    [[-1, 140], [-1, 20], [-1, -120], [1, 140], [1, 20], [1, -120]].forEach(([s, y], i) => K.seat({ id: "bed" + (i + 1), at: [s * (hw - 30), y, deck + 1], yaw: s > 0 ? -90 : 90, h: 0, floor: deck + 1, ground: true }));
    K.box([0, 396, 150], [hw, 36, 50]); K.box([0, 255, 192], [hw, 6, 92]); K.box([0, 330, 282], [hw, 80, 4]); K.box([0, 311, 122], [hw, 50, 10]);
    for (const s of [-1, 1]) K.box([s * (hw + 1), (yBodyF + yBodyR) / 2, deck + Hs / 2], [3.5, L / 2, Hs / 2]); K.box([0, (yBodyF + yBodyR) / 2, deck - 4], [hw + 3, L / 2, 4]);
    K.box([0, yBodyF - 3, deck + 95], [hw, 3, 95]); K.box([0, yBodyF + 82, 306], [hw + 4, 82, 17]); K.box([0, yBodyR - 2.5, deck + Hs / 2], [hw, 2.5, Hs / 2], { pivot: "tailgate", c: [0, -2.5, Hs / 2] }); },
  apply: vehApply });

export { carLike, wheel, seatMesh, lamp, steeringWheel, vehApply, vinit, addDoor, polyTube, quad, halfShell, plateTex, slab };
