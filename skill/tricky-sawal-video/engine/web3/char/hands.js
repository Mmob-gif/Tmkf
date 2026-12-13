// hands.js - real hands: palm + four 3-joint fingers + a 3-joint opposable thumb, on bones under the hand bone.
// GRIP SYSTEM: every holdable object declares how it is held (kits: grips). The hand is placed so the PALM touches the grip
// surface, then each finger joint curls until it touches the object (signed-distance test), so fingers wrap a bottle, close
// round a phone's edge, hook a door handle - and never pass through the object or float off it.
//
// grip spec (object space): { at: [x,y,z] palm centre contact point, into: [dir] palm faces this way (into the object),
//   thumb: [dir] where the thumb points, prim: { type: "cyl", c, axis, r, h } | { type: "box", c, size: [x,y,z], q? } , style: "power"|"phone"|"pinch"|"hook" }
import * as THREE from "three";
import { V, clamp, D2R } from "../core/util.js";
import { capsule, ellipsoid, box, merge, sphere } from "../core/geo.js";
import { frameQ } from "./rig.js";
import { rigidSkin } from "./body.js";

export const FINGERS = ["thumb", "index", "middle", "ring", "pinky"];
// hand geometry in hand space: u along the fingers (a), v toward the thumb side (t), w toward the palm side (n). Units: fraction of H
export function handLayout(M) {
  const H = M.H, s = M.f ? 0.93 : 1, pl = 0.058 * H * s;
  return { palmL: pl, palmW: 0.05 * H * s * (M.f ? 0.95 : 1), palmT: 0.017 * H * s,
    base: { index: [pl, 0.0175 * H * s, 0], middle: [pl + 0.002 * H, 0.0058 * H * s, 0], ring: [pl - 0.001 * H, -0.0058 * H * s, 0], pinky: [pl - 0.006 * H, -0.0168 * H * s, 0], thumb: [0.013 * H * s, 0.016 * H * s, 0.0045 * H * s] },
    len: { index: [0.0245, 0.0152, 0.0112], middle: [0.0272, 0.017, 0.012], ring: [0.025, 0.016, 0.0112], pinky: [0.0192, 0.0122, 0.0102], thumb: [0.021, 0.0172, 0.0135] }, rad: { index: 0.0058, middle: 0.006, ring: 0.0056, pinky: 0.005, thumb: 0.0068 },
    thumbDir: [0.62, 0.52, 0.58] };
}
// the rest frame of a hand (char space): a = along fingers, n = palm normal, t = thumb side
export function handRestFrame(rest, s) {
  const a = V.norm(V.sub(rest["hand" + s], rest["foreArm" + s])); const side = s === "R" ? 1 : -1;
  let n = [-side, 0, 0]; n = V.norm(V.sub(n, V.mul(a, V.dot(n, a)))); const t = V.mul(V.cross(a, n), side);
  return { a, n, t, side, o: rest["hand" + s] };
}
const hp = (F, u, v, w) => V.add(F.o, V.add(V.mul(F.a, u), V.add(V.mul(F.t, v), V.mul(F.n, w))));
// add finger bones under the hand bones (rest positions in char space) - call before the Skeleton is made
export function addFingerBones(skel, M) {
  const L = handLayout(M), H = M.H;
  for (const s of ["R", "L"]) { const F = handRestFrame(skel.rest, s), hand = skel.bones["hand" + s];
    for (const fg of FINGERS) { const b0 = L.base[fg]; let p = hp(F, b0[0], b0[1], b0[2]); let dir = fg === "thumb" ? V.norm(V.add(V.mul(F.a, L.thumbDir[0]), V.add(V.mul(F.t, L.thumbDir[1]), V.mul(F.n, L.thumbDir[2])))) : F.a;
      let parent = hand, parentP = skel.rest["hand" + s];
      for (let j = 0; j < 3; j++) { const nm = `${fg}${j}${s}`, bone = new THREE.Bone(); bone.name = nm; bone.position.set(p[0] - parentP[0], p[1] - parentP[1], p[2] - parentP[2]); parent.add(bone); skel.bones[nm] = bone; skel.rest[nm] = p;
        const np = V.add(p, V.mul(dir, L.len[fg][j] * H)); skel.tip = skel.tip || {}; skel.tip[nm] = np; parent = bone; parentP = p; p = np; } } }
  return L;
}
// hand meshes: palm (rounded, a little wider at the knuckles) + finger segments + knuckle joints, all rigidly skinned
export function handGeos(M, skel, L, s) {
  const F = handRestFrame(skel.rest, s), H = M.H, out = [];
  // palm: a lofted rounded slab from the wrist to the knuckles
  const q = frameQ(F.a, F.n); // local Y = a, local Z = n, local X = side axis
  const pg = box(L.palmW * 0.92, L.palmL, L.palmT, { r: L.palmT * 0.45 }); // x width, y along fingers, z thickness
  const pp = pg.attributes.position; for (let i = 0; i < pp.count; i++) { const y = pp.getY(i), u = y / L.palmL + 0.5; pp.setX(i, pp.getX(i) * (0.82 + 0.18 * u)); pp.setZ(i, pp.getZ(i) * (u < 0.2 ? 0.85 : 1) - L.palmT * 0.05); } pp.needsUpdate = true; pg.computeVertexNormals();
  pg.applyQuaternion(q); const pc = hp(F, L.palmL * 0.5, -0.0005 * H, 0); pg.translate(pc[0], pc[1], pc[2]); out.push(rigidSkin(pg, skel, "hand" + s));
  const wrist = sphere(armR(M) * 0.98, { seg: 14, rows: 10 }); wrist.translate(...F.o); out.push(rigidSkin(wrist, skel, "hand" + s));
  // thumb pad (the fleshy base of the thumb)
  const tb = ellipsoid(0.012 * H, 0.02 * H, 0.009 * H, { seg: 14, rows: 10 }); tb.applyQuaternion(q); const tp = hp(F, 0.022 * H, 0.012 * H, 0.004 * H); tb.translate(...tp); out.push(rigidSkin(tb, skel, "hand" + s));
  for (const fg of FINGERS) for (let j = 0; j < 3; j++) { const nm = `${fg}${j}${s}`, a = skel.rest[nm], b = skel.tip[nm], r0 = L.rad[fg] * H * (1 - j * 0.08), r1 = L.rad[fg] * H * (1 - (j + 1) * 0.08) * (j === 2 ? 0.92 : 1);
    out.push(rigidSkin(capsule(a, b, r0, r1, { seg: 10, cap: 4 }), skel, nm)); }
  return out;
}
const armR = (M) => 0.0165 * M.H * (M.f ? 0.88 : 1);

// ---------------------------------------------------------------- hand poses (finger curls in degrees per joint)
// each finger: [flex0, flex1, flex2, splay]; thumb: [flex0, flex1, flex2, opposition]
export const HANDPOSE = {
  relaxed: { thumb: [22, 20, 14, 34], index: [20, 30, 16, 1], middle: [25, 34, 18, 0], ring: [29, 37, 20, -2], pinky: [33, 39, 21, -4] },
  open: { thumb: [0, 4, 2, 5], index: [2, 4, 2, 4], middle: [2, 4, 2, 0], ring: [2, 4, 2, -4], pinky: [3, 4, 2, -8] },
  flat: { thumb: [0, 0, 0, 0], index: [0, 0, 0, 1], middle: [0, 0, 0, 0], ring: [0, 0, 0, -1], pinky: [0, 0, 0, -2] },
  spread: { thumb: [-5, 0, 0, -10], index: [0, 0, 0, 12], middle: [0, 0, 0, 2], ring: [0, 0, 0, -8], pinky: [0, 0, 0, -18] },
  fist: { thumb: [40, 40, 30, 60], index: [85, 95, 60, 0], middle: [88, 98, 62, 0], ring: [90, 98, 62, 0], pinky: [92, 96, 60, 0] },
  knock: { thumb: [35, 30, 20, 55], index: [80, 90, 55, 0], middle: [85, 92, 58, 0], ring: [88, 94, 58, 0], pinky: [90, 92, 56, 0] },
  point: { thumb: [35, 30, 20, 55], index: [2, 4, 2, 2], middle: [85, 95, 60, 0], ring: [88, 96, 60, 0], pinky: [90, 94, 58, 0] },
  pinch: { thumb: [22, 25, 20, 55], index: [38, 45, 20, 0], middle: [30, 40, 18, 0], ring: [36, 44, 20, 0], pinky: [42, 46, 20, 0] },
  cup: { thumb: [15, 15, 10, 35], index: [30, 30, 15, 0], middle: [32, 32, 16, 0], ring: [34, 32, 16, 0], pinky: [36, 32, 16, 0] },
  // japa: the mala over the middle finger, the thumb pulls the beads one by one, the index finger stays out (it does not touch the mala)
  japa: { thumb: [28, 30, 22, 62], index: [6, 10, 6, 10], middle: [42, 58, 22, 0], ring: [48, 58, 24, -2], pinky: [54, 60, 24, -5] },
  namaste: { thumb: [0, 2, 0, -5], index: [2, 3, 2, 0], middle: [2, 3, 2, 0], ring: [2, 3, 2, 0], pinky: [3, 3, 2, 0] },
};
export function lerpHand(a, b, t) { const o = {}; for (const k of FINGERS) o[k] = a[k].map((v, i) => v + (b[k][i] - v) * t); return o; }
// set finger bone rotations for a hand pose (degrees). The bones have identity rest rotation, so local axes = rest char axes.
export function applyHand(skel, s, pose) {
  const F = handRestFrame(skel.rest, s), flexAx = new THREE.Vector3(...V.norm(V.cross(F.a, F.n))), splayAx = new THREE.Vector3(...F.n);
  for (const fg of FINGERS) { const c = pose[fg]; if (!c) continue;
    for (let j = 0; j < 3; j++) { const b = skel.bones[`${fg}${j}${s}`]; let q;
      if (fg === "thumb") { const td = V.norm(V.sub(skel.tip[`thumb0${s}`], skel.rest[`thumb0${s}`])); const ax = new THREE.Vector3(...V.norm(V.cross(td, V.mul(F.t, -1)))); // curl toward the palm / fingers
        q = new THREE.Quaternion().setFromAxisAngle(ax, (c[j] * D2R) * (j === 0 ? 0.6 : 1)); if (j === 0) q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...F.a), -F.side * c[3] * D2R * 0.9)); }
      else { q = new THREE.Quaternion().setFromAxisAngle(flexAx, c[j] * D2R); if (j === 0 && c[3]) q.premultiply(new THREE.Quaternion().setFromAxisAngle(splayAx, F.side * c[3] * D2R)); }
      b.quaternion.copy(q); } }
}
// ---------------------------------------------------------------- grip solving
// signed distance from point p to a primitive (hand-rest space)
function sdf(prim, p) {
  if (prim.type === "cyl") { const d = V.sub(p, prim.c), ax = prim.axis, h = V.dot(d, ax), rad = V.len(V.sub(d, V.mul(ax, h))); const dr = rad - prim.r, dh = Math.abs(h) - prim.h / 2; return dh > 0 ? (dr > 0 ? Math.hypot(dr, dh) : dh) : Math.max(dr, dh); }
  if (prim.type === "box") { const d = V.sub(p, prim.c), q = [V.dot(d, prim.ax[0]), V.dot(d, prim.ax[1]), V.dot(d, prim.ax[2])].map((v, i) => Math.abs(v) - prim.size[i] / 2); const o = Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)); return o + Math.min(Math.max(q[0], q[1], q[2]), 0); }
  if (prim.type === "sphere") return V.dist(p, prim.c) - prim.r;
  return 1e9;
}
// solve a wrap of every finger round prim (in the hand's REST space). Returns a HANDPOSE-like object. Cached per (person, grip).
export function solveGrip(skel, s, L, M, prim, style = "power") {
  const F = handRestFrame(skel.rest, s), H = M.H; const out = {};
  const flexAx = V.norm(V.cross(F.a, F.n));
  const rot = (v, ax, ang) => { const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...ax), ang); const r = new THREE.Vector3(...v).applyQuaternion(q); return [r.x, r.y, r.z]; };
  for (const fg of FINGERS) {
    const lens = L.len[fg].map((l) => l * H), r = L.rad[fg] * H * 0.9; const base = skel.rest[`${fg}0${s}`];
    let dir0 = V.norm(V.sub(skel.tip[`${fg}0${s}`], base));
    const ang = [0, 0, 0]; let opp = fg === "thumb" ? (style === "phone" ? 40 : 55) : 0; const maxA = fg === "thumb" ? [55, 70, 70] : [95, 105, 80];
    const ax = fg === "thumb" ? null : flexAx;
    const chain = () => { const pts = [base]; let d = dir0.slice(), acc = 0; let thumbAx = null;
      if (fg === "thumb") { thumbAx = rot(V.norm(V.cross(d, V.mul(F.t, -1))), F.a, -F.side * opp * D2R * 0.9); d = rot(d, F.a, -F.side * opp * D2R * 0.9); }
      for (let j = 0; j < 3; j++) { acc += ang[j] * D2R * (fg === "thumb" && j === 0 ? 0.6 : 1); const dd = rot(d, fg === "thumb" ? thumbAx : ax, acc); pts.push(V.add(pts[j], V.mul(dd, lens[j]))); } return pts; };
    const hit = (pts, j) => { for (let k = 0; k <= 4; k++) { const p = V.lerp(pts[j], pts[j + 1], k / 4); if (sdf(prim, p) < r) return true; } return false; };
    // does the finger already touch at rest (e.g. it would be inside)? then keep it straight
    for (let j = 0; j < 3; j++) { let pts = chain(); if (hit(pts, j)) break; // already in contact (should be rare)
      while (ang[j] < maxA[j]) { ang[j] += 3; pts = chain(); let touched = false; for (let k = j; k < 3; k++) if (hit(pts, k)) { touched = true; break; } if (touched) { ang[j] -= 3; break; } } }
    out[fg] = fg === "thumb" ? [ang[0], ang[1], ang[2], opp] : [ang[0], ang[1], ang[2], 0];
    out._contact = out._contact || {}; const pts = chain(); out._contact[fg] = Math.min(...[0, 1, 2].map((j) => sdf(prim, pts[j + 1]))) - r;
  }
  return out;
}
// where the hand must be (in object space) to hold the object with grip g: returns { o (wrist), a, n } and the rest->obj transform
export function gripHandFrame(L, s, g) {
  const n = V.norm(g.into), side = s === "R" ? 1 : -1; let t = V.norm(V.sub(g.thumb, V.mul(n, V.dot(g.thumb, n)))); const a = V.mul(V.cross(n, t), side);
  const palmC = V.sub(g.at, V.mul(n, L.palmT * 0.5)); const o = V.sub(palmC, V.mul(a, L.palmL * 0.5));
  return { o, a, n, t };
}
// matrix that maps hand REST space -> object space for a grip (so the object primitive can be moved into hand rest space)
export function restToObj(skel, s, L, g) {
  const R = handRestFrame(skel.rest, s), O = gripHandFrame(L, s, g);
  const qR = frameQ(R.a, R.n), qO = frameQ(O.a, O.n); const q = qO.clone().multiply(qR.clone().invert());
  const m = new THREE.Matrix4().makeRotationFromQuaternion(q); const ro = new THREE.Vector3(...R.o).applyQuaternion(q); m.setPosition(O.o[0] - ro.x, O.o[1] - ro.y, O.o[2] - ro.z); return m;
}
export function primToHandRest(prim, m) { // prim (object space) -> hand rest space using inverse of restToObj
  const inv = m.clone().invert(); const P = (p) => { const v = new THREE.Vector3(...p).applyMatrix4(inv); return [v.x, v.y, v.z]; }; const D = (d) => { const v = new THREE.Vector3(...d).transformDirection(inv); return [v.x, v.y, v.z]; };
  if (prim.type === "cyl") return { type: "cyl", c: P(prim.c), axis: D(prim.axis), r: prim.r, h: prim.h };
  if (prim.type === "box") { const ax = prim.ax || [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; return { type: "box", c: P(prim.c), ax: ax.map(D), size: prim.size }; }
  if (prim.type === "sphere") return { type: "sphere", c: P(prim.c), r: prim.r };
}
