// buildings.js - rooms and buildings built like real ones: walls with real thickness and real holes (doors, windows,
// ventilators, rolling-shutter bays, arches), door leaves on hinges inside proper frames, windows with grills and
// shutters, chajja sunshades, plinth and steps, and a real roof (flat RCC with parapet, tin gable on steel trusses,
// single-slope shed, thatch, clay tile). Inside: floor, ceiling, lights. Everything walkable is declared (inst.walk)
// so actors stand on floors and steps, and every wall piece is a collider with the openings left open.
//
//   makeKit("room", { w: 500, d: 400, h: 290, roof: "flat", walls: { S: [{ kind: "door", at: -140, w: 100 }, { kind: "window", at: 130, w: 100 }] } })
//   opening.at = the WORLD x (S / N walls) or y (E / W walls) of the opening's centre, in the room's own frame (origin = room centre)
//   kinds: door (leaf on a hinge: hinge "min" | "max", swing "in" | "out"), double (two leaves), window (grill + 2 shutters),
//          vent (small, high, bars), shutter (rolling shutter kit), arch (open arched doorway), hole (plain opening)
//   states: door<i> / win<i> / shutter<i> 0..1 (i counts openings of that kind in the order S, E, N, W), lights (bool)
import * as THREE from "three";
import { KIT, makeKit, rotPivot } from "./kit.js";
import { G, mesh, box, cyl, sphere, tube, lathe, extrude, roundRectPts, rectPts, archPts, merge, torus, ellipsoid, displace } from "../core/geo.js";
import { toon, unlit, glass, canvasTex, FONT, MAT, shade } from "../core/mat.js";
import { D2R, clamp, lerp, rng, eio } from "../core/util.js";

// ---------------------------------------------------------------- textures (UVs of extruded walls are in cm)
const TEXC = new Map();
function tiled(key, size, draw, cm) { if (TEXC.has(key)) return TEXC.get(key); const t = canvasTex(size, size, draw); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / cm, 1 / cm); TEXC.set(key, t); return t; }
export const WALLTEX = {
  plaster: (col) => tiled("pl" + col, 128, (x, w) => { x.fillStyle = col; x.fillRect(0, 0, w, w); const R = rng(3); for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${R() < 0.5 ? "0,0,0" : "255,255,255"},${0.025 + R() * 0.03})`; x.fillRect(R() * w, R() * w, 2 + R() * 6, 2 + R() * 6); } }, 160),
  brick: (col) => tiled("br" + col, 256, (x, w) => { x.fillStyle = "#cdbfa8"; x.fillRect(0, 0, w, w); const bh = w / 8, bw = w / 2.6; for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) { const R = rng(r * 9 + c); x.fillStyle = shade(col, (R() - 0.5) * 0.22); x.fillRect(c * bw + (r % 2) * bw / 2 + 2, r * bh + 2, bw - 4, bh - 4); } }, 92),
  stone: (col) => tiled("st" + col, 256, (x, w) => { x.fillStyle = shade(col, -0.3); x.fillRect(0, 0, w, w); for (let r = 0; r < 5; r++) { const R = rng(r * 5 + 1); let cx = -R() * 60; while (cx < w) { const bw = 50 + R() * 50; x.fillStyle = shade(col, (R() - 0.5) * 0.25); x.fillRect(cx + 3, r * w / 5 + 3, bw - 6, w / 5 - 6); cx += bw; } } }, 240),
  mud: (col) => tiled("md" + col, 128, (x, w) => { x.fillStyle = col; x.fillRect(0, 0, w, w); const R = rng(8); for (let i = 0; i < 120; i++) { x.strokeStyle = `rgba(60,40,20,${0.05 + R() * 0.08})`; x.lineWidth = 1 + R() * 2; x.beginPath(); const a = R() * w, b = R() * w; x.moveTo(a, b); x.quadraticCurveTo(a + 10, b + (R() - 0.5) * 20, a + 20 + R() * 20, b + (R() - 0.5) * 10); x.stroke(); } }, 150),
  tiles: (a, b) => tiled("tl" + a + b, 128, (x, w) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? a : b; x.fillRect(i * w / 4, j * w / 4, w / 4, w / 4); } x.strokeStyle = "rgba(0,0,0,0.15)"; x.lineWidth = 2; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * w / 4, 0); x.lineTo(i * w / 4, w); x.stroke(); x.beginPath(); x.moveTo(0, i * w / 4); x.lineTo(w, i * w / 4); x.stroke(); } }, 120),
  tin: (col) => tiled("tn" + col, 64, (x, w) => { for (let i = 0; i < w; i++) { const t = (i / w) * Math.PI * 2; x.fillStyle = shade(col, Math.sin(t) * 0.16); x.fillRect(i, 0, 1, w); } }, 7.6),
  tileRoof: (col) => tiled("tr" + col, 128, (x, w) => { x.fillStyle = shade(col, -0.25); x.fillRect(0, 0, w, w); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const g = x.createLinearGradient(c * w / 4, 0, (c + 1) * w / 4, 0); g.addColorStop(0, shade(col, -0.15)); g.addColorStop(0.5, shade(col, 0.12)); g.addColorStop(1, shade(col, -0.15)); x.fillStyle = g; x.fillRect(c * w / 4 + 1, r * w / 4 + 1, w / 4 - 2, w / 4 - 4); } }, 80),
  thatch: (col) => tiled("th" + col, 128, (x, w) => { x.fillStyle = shade(col, -0.1); x.fillRect(0, 0, w, w); const R = rng(4); for (let i = 0; i < 500; i++) { x.strokeStyle = shade(col, (R() - 0.5) * 0.4); x.lineWidth = 1; x.beginPath(); const a = R() * w, b = R() * w; x.moveTo(a, b); x.lineTo(a + (R() - 0.5) * 4, b + 14 + R() * 10); x.stroke(); } }, 90),
  wood: (col) => tiled("wd" + col, 128, (x, w) => { x.fillStyle = col; x.fillRect(0, 0, w, w); const R = rng(6); for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(40,20,5,${0.08 + R() * 0.1})`; x.lineWidth = 1; x.beginPath(); const yy = R() * w; x.moveTo(0, yy); x.bezierCurveTo(w * 0.3, yy + (R() - 0.5) * 8, w * 0.6, yy + (R() - 0.5) * 8, w, yy + (R() - 0.5) * 4); x.stroke(); } }, 60),
};
const wallMat = (o, col) => { const t = o.tex || "plaster"; const tx = t === "tiles" ? WALLTEX.tiles(col, shade(col, -0.08)) : WALLTEX[t](col); return toon("#ffffff", { map: tx }); };

// ---------------------------------------------------------------- one straight wall with holes
// a -> b along the wall's centre line (room perimeter is walked CLOCKWISE seen from above, so local +y = outside).
// holes: [{ u (centre, along the wall from its middle), w, z0, z1, arch }]; top: [[u, z] ... from +L/2 to -L/2] (gables)
export function wallSeg(K, a, b, o) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), yaw = Math.atan2(-dy, dx) / D2R, mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const z0 = o.z0 ?? 0, h = o.h, t = o.t ?? 23, top = o.top || [[L / 2, h], [-L / 2, h]];
  const holes = (o.holes || []).map((q) => q.arch ? archPts(q.u - q.w / 2, q.u + q.w / 2, q.z0, q.z1 - q.w / 2, 12).reverse() : rectPts(q.u - q.w / 2, q.z0, q.u + q.w / 2, q.z1));
  const shape = [[-L / 2, 0], [L / 2, 0], ...top];
  const m = K.m(extrude(shape, t, { plane: "xz", holes }), o.mat || toon(o.col || MAT.plaster), { at: [mid[0], mid[1], z0], yaw, name: o.name });
  // the plinth band / skirting at the foot, outside and inside
  if (o.band !== false) { const bh = o.bandH ?? 18; K.m(box(L, 1.2, bh), o.bandCol || shade(o.col || MAT.plaster, -0.28), { at: local(mid, yaw, [0, t / 2 + 0.6, z0 + bh / 2]), yaw }); }
  // colliders: pieces between and around the holes
  const hs = [...(o.holes || [])].sort((p, q) => p.u - q.u); let u = -L / 2; const H = Math.max(...top.map((p) => p[1]));
  const cb = (u0, u1, za, zb) => { if (u1 - u0 < 1 || zb - za < 1) return; K.box(local(mid, yaw, [(u0 + u1) / 2, 0, z0 + (za + zb) / 2]), [(u1 - u0) / 2, t / 2, (zb - za) / 2], { yaw }); };
  for (const q of hs) { cb(u, q.u - q.w / 2, 0, H); cb(q.u - q.w / 2, q.u + q.w / 2, 0, q.z0); cb(q.u - q.w / 2, q.u + q.w / 2, q.z1, H); u = q.u + q.w / 2; } cb(u, L / 2, 0, H);
  return { mid, yaw, L, t, mesh: m };
}
// a point given in a wall's frame (u along, v out, z up) -> the room frame
export const local = (mid, yaw, p) => { const c = Math.cos(-yaw * D2R), s = Math.sin(-yaw * D2R); return [mid[0] + p[0] * c - p[1] * s, mid[1] + p[0] * s + p[1] * c, p[2]]; };

// ---------------------------------------------------------------- door / window / vent hardware placed in a wall's frame
function frameAround(K, grp, w, z0, z1, t, col, sill = false) {
  for (const s of [-1, 1]) K.m(box(7, t + 3, z1 - z0 + 7), col, { at: [s * (w / 2 + 3.5), 0, (z0 + z1) / 2 + 3.5], parent: grp });
  K.m(box(w + 14, t + 3, 7), col, { at: [0, 0, z1 + 3.5], parent: grp }); if (sill) K.m(box(w + 14, t + 8, 5), shade(col, -0.05), { at: [0, 2.5, z0 - 2.5], parent: grp });
}
function chajja(K, grp, w, z, t) { K.m(box(w + 40, 48, 8, { r: 1 }), MAT.cement, { at: [0, t / 2 + 24, z], parent: grp }); }
function doorLeaf(K, pv, w, h, dir, col, o = {}) { // a panelled leaf from the hinge (local 0) along dir (+1 / -1)
  K.m(box(w, 4, h, { r: 0.8 }), col, { at: [dir * w / 2, 0, h / 2], parent: pv });
  for (const [zc, hh] of [[h * 0.27, h * 0.36], [h * 0.72, h * 0.4]]) for (const s of [-1, 1]) K.m(box(w * 0.7, 1, hh), shade(col, 0.08), { at: [dir * w / 2, s * 2.3, zc], parent: pv });
  if (o.glassTop) K.m(box(w * 0.6, 1, h * 0.3), glass(MAT.glassTint, { opacity: 0.35 }), { at: [dir * w / 2, 0, h * 0.75], parent: pv });
  for (const s of [-1, 1]) { K.m(box(2.4, 6, 14, { r: 1 }), "#c7a24a", { at: [dir * (w - 8), s * 4, h * 0.47], parent: pv }); K.m(sphere(2.2, { seg: 10 }), "#c7a24a", { at: [dir * (w - 8), s * 6.5, h * 0.47], parent: pv }); }
  K.m(torus(3, 0.5, { ts: 14, rs: 6 }), "#555", { at: [dir * (w - 4), 4.5, h * 0.6], pitch: 90, parent: pv }); // kunda (chain latch ring)
}
// returns { kind, i, pivots[], anchors } for the opening
function fitOpening(K, wl, q, ctx) {
  const grp = G(); const p = local(wl.mid, wl.yaw, [q.u, 0, 0]); grp.position.set(p[0], p[1], ctx.z0); grp.rotation.z = -wl.yaw * D2R; K.root.add(grp);
  const t = wl.t, w = q.w, wood = q.col || ctx.wood, I = K.inst;
  if (q.kind === "door" || q.kind === "double") { frameAround(K, grp, w, q.z0, q.z1, t, wood); if (ctx.chajja && q.chajja !== false) chajja(K, grp, w, q.z1 + 20, t);
    const inward = q.swing !== "out", yv = inward ? -t / 2 + 3 : t / 2 - 3, leaves = q.kind === "double" ? [["min", w / 2], ["max", w / 2]] : [[q.hinge || "min", w]];
    for (const [hg, lw] of leaves) { const sgn = hg === "min" ? 1 : -1, id = "door" + q.idx + (leaves.length > 1 ? hg : ""), pv = K.pivot(id, [-sgn * w / 2 + sgn * 0.5, yv, q.z0], "z", grp);
      doorLeaf(K, pv, lw - 1, q.z1 - q.z0 - 1, sgn, q.leafCol || shade(wood, 0.1), { glassTop: q.glassTop });
      I.doors.push({ id, key: "door" + q.idx, sign: inward ? -sgn : sgn, max: q.max || 95 });
      K.box([0, 0, 0], [lw / 2, 2, (q.z1 - q.z0) / 2], { pivot: id, c: [sgn * lw / 2, 0, (q.z1 - q.z0) / 2] }); }
    const out = local(wl.mid, wl.yaw, [q.u, t / 2 + 70, 0]), inn = local(wl.mid, wl.yaw, [q.u, -t / 2 - 70, 0]);
    K.anchor("door" + q.idx + "Out", { at: [out[0], out[1], ctx.z0 + (ctx.stepOut ?? 0)], yaw: wl.yaw + 180 }); K.anchor("door" + q.idx + "In", { at: [inn[0], inn[1], ctx.z0 + ctx.floorZ], yaw: wl.yaw });
    K.anchor("door" + q.idx + "Knock", { at: local(wl.mid, wl.yaw, [q.u + w * 0.15, t / 2 + 1, ctx.z0 + q.z0 + 135]), yaw: wl.yaw + 180 });
    K.anchor("door" + q.idx + "Push", { at: local(wl.mid, wl.yaw, [q.u + (q.hinge === "max" ? -1 : 1) * w * 0.32, t / 2 - 2, ctx.z0 + q.z0 + 100]), yaw: wl.yaw + 180 });
    if (ctx.plinth > 0) { const sp = local(wl.mid, wl.yaw, [q.u, t / 2 + 20, 0]); K.m(box(w + 40, 40, ctx.plinth / 2 + 0.5, { r: 1 }), MAT.cement, { at: [sp[0], sp[1], ctx.plinth / 4], yaw: wl.yaw }); I.walk.push({ c: [sp[0], sp[1]], hw: (w + 40) / 2, hd: 20, z: ctx.plinth / 2, yaw: wl.yaw }); }
    return; }
  if (q.kind === "window" || q.kind === "vent") { frameAround(K, grp, w, q.z0, q.z1, t, wood, true); if (ctx.chajja && q.kind === "window" && q.chajja !== false) chajja(K, grp, w, q.z1 + 20, t);
    const bars = Math.max(2, Math.round(w / 12)); for (let i = 1; i < bars; i++) K.m(cyl(0.8, 0.8, q.z1 - q.z0, { seg: 6 }), "#3a3a3d", { at: [-w / 2 + (i * w) / bars, t / 2 - 5, (q.z0 + q.z1) / 2], parent: grp });
    for (const f of [0.33, 0.66]) K.m(box(w, 1, 2.4), "#3a3a3d", { at: [0, t / 2 - 5, lerp(q.z0, q.z1, f)], parent: grp });
    if (q.glass !== false && q.kind === "window") K.m(box(w - 4, 0.6, q.z1 - q.z0 - 4), glass(MAT.glassTint, { opacity: 0.25 }), { at: [0, -t / 2 + 6, (q.z0 + q.z1) / 2], parent: grp });
    if (q.kind === "window" && q.shutters !== false) for (const sgn of [1, -1]) { const id = "win" + q.idx + (sgn > 0 ? "a" : "b"), pv = K.pivot(id, [-sgn * w / 2, -t / 2 + 2, q.z0], "z", grp);
      K.m(box(w / 2 - 1, 3, q.z1 - q.z0 - 1, { r: 0.6 }), shade(wood, 0.12), { at: [sgn * (w / 4), 0, (q.z1 - q.z0) / 2], parent: pv }); K.m(box(w / 2 - 10, 0.8, q.z1 - q.z0 - 14), shade(wood, 0.22), { at: [sgn * (w / 4), -1.6, (q.z1 - q.z0) / 2], parent: pv });
      I.doors.push({ id, key: "win" + q.idx, sign: -sgn, max: 100, def: q.open ?? 1 }); }
    return; }
  if (q.kind === "shutter") { const sk = makeKit("shutter", { w: w - 2, h: q.z1 - q.z0 - 2, col: q.col }); sk.group.position.set(0, t / 2, q.z0); grp.add(sk.group); I.subs.push({ kit: sk, map: (st) => ({ open: st["shutter" + q.idx] ?? 0 }) });
    K.anchor("shutter" + q.idx + "Out", { at: local(wl.mid, wl.yaw, [q.u, t / 2 + 60, 0]), yaw: wl.yaw + 180 }); K.anchor("shutter" + q.idx + "In", { at: local(wl.mid, wl.yaw, [q.u, -t / 2 - 80, ctx.floorZ + ctx.z0]), yaw: wl.yaw });
    for (const s of [-1, 1]) { const lk = local(wl.mid, wl.yaw, [q.u + s * (w / 2 - 9), t / 2 + 10, ctx.z0 + q.z0 + 3]); K.anchor("shutter" + q.idx + "Lock" + (s < 0 ? "L" : "R"), { at: lk }); }
    if (ctx.plinth > 0) { const sp = local(wl.mid, wl.yaw, [q.u, t / 2 + 30, 0]); K.m(box(w + 20, 60, ctx.plinth * 0.6, { r: 1 }), MAT.cement, { at: [sp[0], sp[1], ctx.plinth * 0.3], yaw: wl.yaw }); I.walk.push({ c: [sp[0], sp[1]], hw: (w + 20) / 2, hd: 30, z: ctx.plinth * 0.6, yaw: wl.yaw }); }
    return; }
  if (q.kind === "arch" || q.kind === "hole") { if (q.kind === "arch") K.m(tube(archPts(-w / 2 - 4, w / 2 + 4, q.z0, q.z1 - w / 2, 16).slice(2).map(([x, z]) => [x, t / 2 + 1, z]), 4, { rseg: 6 }), shade(ctx.col, -0.15), { parent: grp }); return; }
}

// ---------------------------------------------------------------- ROOFS
function roofFlat(K, o, c) { const W = o.w + 2 * c.t, D = o.d + 2 * c.t, z = c.z0 + o.h;
  K.m(box(W + 16, D + 16, 15, { r: 1.5 }), o.roofCol || MAT.cement, { at: [0, 0, z + 7.5] }); K.m(box(o.w, o.d, 1), o.ceiling || "#f1eee6", { at: [0, 0, z - 0.4] });
  if (o.parapet !== false) { const ph = o.parapetH ?? 60; for (const [cx, cy, ww, dd] of [[0, D / 2 + 2, W + 16, 12], [0, -D / 2 - 2, W + 16, 12], [W / 2 + 2, 0, 12, D - 8], [-W / 2 - 2, 0, 12, D - 8]]) K.m(box(ww, dd, ph, { r: 1 }), wallMat(o, o.col || MAT.plaster), { at: [cx, cy, z + 15 + ph / 2] }); }
  if (o.tank) { const tz = z + 15; K.m(box(110, 110, 14, { r: 1 }), MAT.cement, { at: [W * 0.25, D * 0.2, tz + 7] }); K.m(lathe([[0.01, 0], [52, 0], [55, 6], [55, 92], [50, 100], [20, 106], [16, 112], [0.01, 112]], 28), "#1f2023", { at: [W * 0.25, D * 0.2, tz + 14] });
    for (let i = 0; i < 4; i++) K.m(torus(55.4, 1.2, { ts: 36, rs: 5 }), "#151618", { at: [W * 0.25, D * 0.2, tz + 30 + i * 18] }); }
  K.box([0, 0, z + 7.5], [W / 2 + 8, D / 2 + 8, 7.5]); K.anchor("roof", { at: [0, 0, z + 15], size: [W, D] }); }
// gable roof with the ridge along x; tin sheets (corrugated) on steel trusses and purlins, or clay tiles, or thatch
function roofGable(K, o, c, kind) { const t = c.t, W = o.w + 2 * t, D = o.d + 2 * t, z = c.z0 + o.h, rise = o.rise ?? (o.d + 2 * t) * 0.28, ov = o.overhang ?? 45;
  const half = D / 2 + ov, slope = Math.atan2(rise, D / 2), len = half / Math.cos(slope), th = kind === "thatch" ? 26 : kind === "tile" ? 7 : 2.2;
  const mat = kind === "tin" ? toon("#ffffff", { map: WALLTEX.tin(o.roofCol || MAT.tin) }) : kind === "tile" ? toon("#ffffff", { map: WALLTEX.tileRoof(o.roofCol || MAT.tile) }) : toon("#ffffff", { map: WALLTEX.thatch(o.roofCol || MAT.thatch) });
  for (const s of [-1, 1]) { const g = G(); g.position.set(0, 0, z + rise); g.rotation.x = s * slope; K.root.add(g); // s = +1: the north half (falls to +y)
    const geo = new THREE.BoxGeometry(W + 2 * ov, len, th); const uv = geo.attributes.uv, P = geo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i), P.getY(i)); // cm uvs
    const m = new THREE.Mesh(geo, mat); m.position.set(0, s * len / 2, th / 2 + (kind === "tin" ? 0 : -th * 0.3)); if (s < 0) m.position.y = -len / 2; m.rotation.x = 0; m.castShadow = m.receiveShadow = true; g.add(m);
    g.rotation.x = s > 0 ? -slope : slope; }
  if (kind === "tin") { K.m(box(W + 2 * ov, 26, 6, { r: 1 }), shade(o.roofCol || MAT.tin, 0.05), { at: [0, 0, z + rise + 3] }); // ridge cap
    for (let x = -W / 2 + 150; x < W / 2 - 100; x += 300) { const tr = [[x, -D / 2, z], [x, 0, z + rise], [x, D / 2, z]]; K.m(tube(tr, 3, { rseg: 4, ctype: "catmullrom", tension: 0 }), "#5a5e63"); K.m(tube([[x, -D / 2, z], [x, D / 2, z]], 2.6, { rseg: 4 }), "#5a5e63");
      for (const f of [0.33, 0.66]) K.m(tube([[x, -D / 2 * f, z + rise * (1 - f) - 2], [x, -D / 2 * f, z]], 1.6, { rseg: 4 }), "#5a5e63"), K.m(tube([[x, D / 2 * f, z + rise * (1 - f) - 2], [x, D / 2 * f, z]], 1.6, { rseg: 4 }), "#5a5e63"); }
    for (const f of [0.15, 0.45, 0.75]) for (const s of [-1, 1]) K.m(box(W, 6, 8), "#4e5257", { at: [0, s * D / 2 * (1 - f), z + rise * f - 5] }); // purlins
    for (let x = -W / 2 + 250; x < W / 2 - 150; x += 500) { K.m(cyl(12, 14, 10, { seg: 16 }), "#b9c0c6", { at: [x, 0, z + rise + 9] }); K.m(sphere(22, { seg: 18, rows: 8, thL: Math.PI / 2 }), toon("#cfd5da"), { at: [x, 0, z + rise + 14] }); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; K.m(box(1.2, 14, 16), "#9aa1a7", { at: [x + Math.cos(a) * 21, Math.sin(a) * 21, z + rise + 22], yaw: 90 - a / D2R }); } } }
  if (kind === "tile") K.m(cyl(9, 9, W + 2 * ov, { seg: 12 }), shade(o.roofCol || MAT.tile, -0.1), { at: [0, 0, z + rise + 4], roll: 90 });
  if (kind === "thatch") { K.m(cyl(16, 16, W + 2 * ov, { seg: 12 }), shade(o.roofCol || MAT.thatch, -0.15), { at: [0, 0, z + rise + 10], roll: 90 }); for (const s of [-1, 1]) for (let x = -W / 2 - ov; x < W / 2 + ov; x += 14) K.m(box(14, 10, 6 + rng(x)() * 10), shade(o.roofCol || MAT.thatch, -0.05), { at: [x + 7, s * (half * Math.cos(slope) - 4), z + rise - half * Math.sin(slope) - 8] }); }
  if (o.ceiling) K.m(box(o.w, o.d, 2), o.ceiling, { at: [0, 0, z - 1] });
  K.box([0, -D / 4, z + rise / 2], [W / 2 + ov, D / 4 + ov / 2, rise / 2 + th], {}); K.box([0, D / 4, z + rise / 2], [W / 2 + ov, D / 4 + ov / 2, rise / 2 + th], {});
  return rise; }
function roofShed(K, o, c) { const t = c.t, W = o.w + 2 * t, D = o.d + 2 * t, z = c.z0 + o.h, rise = o.rise ?? 60, ov = o.overhang ?? 40, slope = Math.atan2(rise, D), len = (D + 2 * ov) / Math.cos(slope);
  const g = G(); g.position.set(0, 0, z + rise / 2); g.rotation.x = slope; K.root.add(g); const geo = new THREE.BoxGeometry(W + 2 * ov, len, 2.2), uv = geo.attributes.uv, P = geo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i), P.getY(i));
  const m = new THREE.Mesh(geo, toon("#ffffff", { map: WALLTEX.tin(o.roofCol || MAT.tinRust) })); m.position.z = 2; m.castShadow = m.receiveShadow = true; g.add(m); K.box([0, 0, z + rise / 2], [W / 2 + ov, D / 2 + ov, rise / 2 + 4]); return rise; }

// ---------------------------------------------------------------- THE ROOM BUILDER
export function buildRoom(K, o) {
  const I = K.inst; I.doors = I.doors || []; I.subs = I.subs || []; I.walk = I.walk || [];
  const w = o.w || 500, d = o.d || 400, h = o.h || 290, t = o.t ?? 23, pl = o.plinth ?? 15, col = o.col || MAT.plaster, wood = o.wood || "#7a4a2a";
  const z0 = pl, ctx = { z0, t, col, wood, plinth: pl, floorZ: 0, chajja: o.chajja !== false && o.roof !== "thatch", stepOut: pl > 0 ? pl / 2 : 0 };
  const mat = wallMat(o, col), x0 = -w / 2 - t / 2, x1 = w / 2 + t / 2, y0 = -d / 2 - t / 2, y1 = d / 2 + t / 2;
  // plinth and floor
  if (pl > 0) K.m(box(w + 2 * t + 16, d + 2 * t + 16, pl, { r: 1, base: true }), o.plinthCol || shade(MAT.cement, -0.08), { at: [0, 0, 0] });
  const fm = o.floorTex ? toon("#ffffff", { map: o.floorTex === "tiles" ? WALLTEX.tiles(o.floor || "#d6cfbf", shade(o.floor || "#d6cfbf", -0.07)) : WALLTEX[o.floorTex](o.floor || MAT.cement) }) : toon(o.floor || "#cfc6b4");
  const fl = new THREE.BoxGeometry(w, d, 2); { const uv = fl.attributes.uv, P = fl.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i), P.getY(i)); }
  K.add(mesh(fl, fm, { at: [0, 0, z0 + 0.6] }), "floor"); I.walk.push({ c: [0, 0], hw: w / 2, hd: d / 2, z: z0 + 1.6 });
  // walls, clockwise from above (local +y = outside): S east->west, W south->north, N west->east, E north->south
  const roofK = o.roof || "flat", gable = ["tin", "tile", "thatch"].includes(roofK), rise = gable ? (o.rise ?? (d + 2 * t) * 0.28) : 0, shedRise = roofK === "shed" ? (o.rise ?? 60) : 0;
  const counters = { door: 0, double: 0, window: 0, vent: 0, shutter: 0, arch: 0, hole: 0 }; const idxOf = (k) => (k === "double" ? counters.door++ : counters[k]++);
  const sides = [["S", [x1, y0], [x0, y0], (q) => -q], ["W", [x0, y0], [x0, y1], (q) => q], ["N", [x0, y1], [x1, y1], (q) => q], ["E", [x1, y1], [x1, y0], (q) => -q]];
  const walls = {};
  for (const [nm, a, b, toU] of sides) { const ops = (o.walls?.[nm] || []).map((q) => { const kind = q.kind || "door";
      const dz = kind === "door" || kind === "double" ? [0, q.h ?? 210] : kind === "window" ? [q.sill ?? 90, (q.sill ?? 90) + (q.h ?? 120)] : kind === "vent" ? [q.sill ?? h - 70, (q.sill ?? h - 70) + (q.h ?? 45)] : kind === "shutter" ? [0, q.h ?? Math.min(h - 30, 300)] : [q.sill ?? 0, (q.sill ?? 0) + (q.h ?? 230)];
      return Object.assign({}, q, { kind, u: toU(q.at ?? 0), w: q.w ?? (kind === "door" ? 100 : kind === "window" ? 110 : kind === "vent" ? 60 : kind === "shutter" ? 300 : 120), z0: dz[0], z1: dz[1], idx: idxOf(kind), arch: kind === "arch" }); });
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) + (nm === "S" || nm === "N" ? t : -t);
    let top = null; if (gable && (nm === "E" || nm === "W")) top = [[L / 2, h], [0, h + rise], [-L / 2, h]];
    if (shedRise && (nm === "E" || nm === "W")) top = nm === "W" ? [[L / 2, h + shedRise], [-L / 2, h]] : [[L / 2, h], [-L / 2, h + shedRise]];
    if (shedRise && nm === "N") top = [[L / 2, h + shedRise], [-L / 2, h + shedRise]];
    const ext = nm === "S" || nm === "N" ? t / 2 : -t / 2, dir = [(b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]), (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1])];
    const A = [a[0] - dir[0] * ext, a[1] - dir[1] * ext], B = [b[0] + dir[0] * ext, b[1] + dir[1] * ext];
    const wl = wallSeg(K, A, B, { z0, h, t, top, holes: ops, mat, col, name: "wall" + nm, bandCol: o.bandCol });
    walls[nm] = wl; for (const q of ops) fitOpening(K, wl, q, ctx);
    K.anchor("wall" + nm, { at: local(wl.mid, wl.yaw, [0, -t / 2, z0]), yaw: wl.yaw + 180, size: [wl.L - 2 * t, h] }); // the inside face, at floor level, facing into the room
    K.anchor("wall" + nm + "Out", { at: local(wl.mid, wl.yaw, [0, t / 2, z0]), yaw: wl.yaw, size: [wl.L, h] }); }
  I.walls = walls;
  if (roofK === "flat") roofFlat(K, o, ctx); else if (gable) roofGable(K, o, ctx, roofK); else if (roofK === "shed") roofShed(K, o, ctx);
  // a sign over the first door outside (wallsign kit), lights on the walls (tubelight kits)
  if (o.sign) { const wl = walls[o.sign.wall || "S"], u = (o.sign.wall || "S") === "S" || (o.sign.wall || "S") === "E" ? -(o.sign.at ?? 0) : (o.sign.at ?? 0); const sk = makeKit("wallsign", { text: o.sign.text, w: o.sign.w || 220, hb: o.sign.h || 55, bg: o.sign.bg, fg: o.sign.fg, cross: o.sign.cross });
    const p = local(wl.mid, wl.yaw, [u, t / 2, z0 + (o.sign.z ?? h - 50)]); sk.place(p, wl.yaw); K.root.add(sk.group); I.subs.push({ kit: sk, map: () => ({}) }); }
  for (const lt of o.lights || []) { const wl = walls[lt.wall || "N"], u = (lt.wall === "S" || lt.wall === "E") ? -(lt.at ?? 0) : (lt.at ?? 0); const lk = makeKit(lt.kind || "tubelight");
    const p = local(wl.mid, wl.yaw, [u, -t / 2, z0 + (lt.z ?? h - 40)]); lk.place(p, wl.yaw + 180); K.root.add(lk.group); I.subs.push({ kit: lk, map: (st) => ({ on: !!st.lights }) }); }
  // anchors inside: centre and corners at floor level
  K.anchor("floor", { at: [0, 0, z0 + 1.6], size: [w, d] }); for (const [nm, sx, sy] of [["cornerNE", 1, 1], ["cornerNW", -1, 1], ["cornerSE", 1, -1], ["cornerSW", -1, -1]]) K.anchor(nm, { at: [sx * (w / 2 - 40), sy * (d / 2 - 40), z0 + 1.6], yaw: sy > 0 ? 180 : 0 });
  return I;
}
function roomApply(K, st, f) { const I = K.inst;
  for (const dr of I.doors) { const v = eio(clamp(st[dr.key] ?? (dr.def != null && st[dr.key] == null ? dr.def : 0))); rotPivot(I.pivots[dr.id], dr.sign * dr.max * v); }
  for (const s of I.subs) s.kit.set(s.map(st), f); }

KIT.def("room", { label: "room (any size, openings, roof)", size: [550, 450, 320], place: "floor", states: { lights: false },
  uses: ["doors door<i>, windows win<i>, shutters shutter<i> 0..1", "lights on/off", "anchors door<i>Out / In / Knock / Push, wall<S|N|E|W>, floor, corners"],
  build(K, o) { buildRoom(K, o); }, apply: roomApply });

// ---------------------------------------------------------------- READY-MADE BUILDINGS
// a roadside clinic: plastered room, flat roof with parapet and a black water tank, glass-topped door, barred window, sign
KIT.def("clinic", { label: "roadside clinic (room + sign)", size: [560, 460, 400], place: "floor", states: { lights: true, door0: 0, win0: 1 },
  build(K, o) { buildRoom(K, Object.assign({ w: 500, d: 400, h: 290, col: "#dfe6dc", floor: "#d6cfbf", floorTex: "tiles", roof: "flat", tank: true, wood: "#5d3b22",
    walls: { S: [{ kind: "door", at: -140, w: 100, glassTop: true }, { kind: "window", at: 130, w: 100 }], E: [{ kind: "window", at: 40, w: 90 }] },
    sign: { wall: "S", text: o.signText || "क्लिनिक 24x7", at: 0, z: 232, w: 260, h: 52, bg: "#f4efe2", fg: "#c0392b", cross: true }, lights: [{ wall: "N", at: 0, z: 240 }] }, o)); },
  apply: roomApply });
// the godown: brick-plastered walls, a tin gable roof on steel trusses with turbo ventilators, a rolling shutter bay,
// the chowkidar's small wooden door beside it, high barred ventilators, a painted name, a bulb inside, sacks stacked
KIT.def("godown", { label: "godown (tin roof, shutter, door, ventilators)", size: [1250, 850, 720], place: "floor", states: { lights: false, shutter0: 0, door0: 0 },
  uses: ["shutter0 (front bay), door0 (the chowkidar's door), lights", "anchors: floor, sleep (a clear spot for a cot), stock (the stacked sacks)"],
  build(K, o) { const W = o.w || 1200, D = o.d || 800, H = o.h || 450;
    buildRoom(K, Object.assign({ w: W, d: D, h: H, col: "#cdbf9f", bandCol: "#8b7d63", floor: "#9c968a", roof: "tin", roofCol: "#8f9aa3", rise: 230, wood: "#5a3b25", chajja: false,
      walls: { S: [{ kind: "shutter", at: -150, w: 340, h: 330 }, { kind: "door", at: 300, w: 95, h: 205 }, { kind: "vent", at: 470, w: 70, sill: 330 }],
        N: [{ kind: "vent", at: -350, w: 80, sill: 330 }, { kind: "vent", at: 0, w: 80, sill: 330 }, { kind: "vent", at: 350, w: 80, sill: 330 }],
        E: [{ kind: "vent", at: 0, w: 80, sill: 330 }], W: [{ kind: "vent", at: 0, w: 80, sill: 330 }] },
      lights: [{ wall: "N", at: 200, z: 380, kind: "tubelight" }] }, o));
    const name = canvasTex(1024, 160, (x, w, h) => { x.fillStyle = "rgba(0,0,0,0)"; x.clearRect(0, 0, w, h); x.fillStyle = "#7a1f1a"; x.font = `800 ${h * 0.62}px ${FONT}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(o.name || "भंडार गृह  गोदाम नं. 3", w / 2, h * 0.55); });
    K.m(faceGeo2(rectPts(-W * 0.36, -45, W * 0.36, 45)), toon("#ffffff", { map: name, opacity: 0.999 }), { at: [0, -D / 2 - 23 - 0.4, (o.plinth ?? 15) + H - 70] });
    // stacked sacks along the back wall (stock), leaving the middle and the front clear (the sleeping place)
    if (o.stock !== false) { const R = rng(o.seed || 5), sack = []; const pl = o.plinth ?? 15;
      for (let bx = -W / 2 + 60; bx < W / 2 - 300; bx += 58) for (let row = 0; row < 3; row++) for (let lay = 0; lay < 5 - row; lay++) { const g = box(56, 36, 28, { r: 11 }); g.translate(bx + (R() - 0.5) * 4, D / 2 - 40 - row * 40, pl + 16 + lay * 27); sack.push(g); }
      K.m(merge(sack), toon("#ffffff", { map: WALLTEX.thatch("#cdb68f") }), { name: "stock" }); K.box([-150, D / 2 - 80, pl + 70], [W / 2 - 300 + 30, 60, 70]); K.anchor("stock", { at: [-150, D / 2 - 140, pl + 1.6] }); }
    K.anchor("sleep", { at: [-W / 2 + 160, -40, (o.plinth ?? 15) + 1.6], yaw: 90, size: [220, 260] }); },
  apply: roomApply });
function faceGeo2(pts) { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))); const g = new THREE.ShapeGeometry(s); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, (P.getX(i) - x0) / (x1 - x0), (P.getY(i) - y0) / (y1 - y0)); g.rotateX(Math.PI / 2); return g; } // faces -y (a south wall's outside)
// a village hut: mud walls (rounded, uneven), thatched gable roof, a low wooden door, a small window
KIT.def("hut", { label: "village hut (mud, thatch)", size: [520, 420, 420], place: "floor", states: { door0: 0, win0: 1 },
  build(K, o) { buildRoom(K, Object.assign({ w: 420, d: 320, h: 220, t: 30, col: "#b08a5e", tex: "mud", bandCol: "#7d5c3a", floor: "#8a6a48", plinth: 20, plinthCol: "#9a7a52", roof: "thatch", rise: 150, overhang: 55, wood: "#5b3a20", chajja: false,
    walls: { S: [{ kind: "door", at: -60, w: 80, h: 175 }, { kind: "window", at: 110, w: 50, h: 50, sill: 100, glass: false }] } }, o)); },
  apply: roomApply });
// a small village / town house: brick-plastered, painted, flat roof with a black water tank, steel door, two windows
KIT.def("house", { label: "small house (flat roof, tank)", size: [720, 560, 420], place: "floor", states: { lights: false, door0: 0, win0: 1, win1: 1 },
  build(K, o) { buildRoom(K, Object.assign({ w: 660, d: 500, h: 300, col: o.col || "#e8d6a8", floor: "#cfc6b4", floorTex: "tiles", roof: "flat", tank: true, wood: "#4f6b8a",
    walls: { S: [{ kind: "door", at: 0, w: 100 }, { kind: "window", at: -200, w: 120 }, { kind: "window", at: 200, w: 120 }] }, lights: [{ wall: "N", at: 0 }] }, o)); },
  apply: roomApply });
export { roomApply };
