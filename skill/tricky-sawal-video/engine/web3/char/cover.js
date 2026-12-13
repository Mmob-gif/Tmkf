// cover.js - LAYERS THAT NEVER SHOW THROUGH EACH OTHER.
// 1. Skin transfer: every garment vertex takes its bone weights from the body vertices under it (not its own guess), so a
//    shirt, the coat over it and the skin under both bend in exactly the same way: layers keep their gaps in every pose.
// 2. Cover volumes: each garment says what space it encloses (a torso shell between a hem and a neckline with an open front,
//    a sleeve tube to some length, a trouser leg). Any triangle of an INNER layer (the skin, a shirt under a coat) that lies
//    inside an outer garment's volume is removed at build time: what is covered cannot poke out, flicker or show through.
//    The open front of a coat, the neck opening, a short sleeve's end stay visible, because they are not covered.
// 3. Outer surface: P.outerAt(z, phi) = how far (cm) the outermost layer stands off the body there (colliders, malas,
//    stethoscopes, hands in pockets read it).
import * as THREE from "three";
import { V, D2R, clamp, lerp } from "../core/util.js";
import { torsoAt, torsoPoint, armPts, legPts, armRadius, legRadius } from "./body.js";

// ---------------------------------------------------------------- skin transfer
export function buildSkinRef(P) {
  const list = []; for (const nm of ["torso", "armR", "armL", "legR", "legL"]) { const m = P.meshes[nm]; if (m) list.push([nm, m.geometry]); }
  const cell = 2.5, grid = new Map(), pts = [], si = [], sw = [], part = [];
  for (const [nm, g] of list) { const Pp = g.attributes.position, I = g.attributes.skinIndex, Wt = g.attributes.skinWeight;
    for (let i = 0; i < Pp.count; i++) { const id = pts.length; const p = [Pp.getX(i), Pp.getY(i), Pp.getZ(i)]; pts.push(p); si.push([I.getX(i), I.getY(i), I.getZ(i), I.getW(i)]); sw.push([Wt.getX(i), Wt.getY(i), Wt.getZ(i), Wt.getW(i)]); part.push(nm);
      const k = key(p, cell); let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(id); } }
  return { cell, grid, pts, si, sw, part };
}
const key = (p, c) => `${Math.floor(p[0] / c)},${Math.floor(p[1] / c)},${Math.floor(p[2] / c)}`;
// bone weights at rest point p from the nearest body vertices (only: Set of body pieces to look at, null = all)
function weightsAt(ref, p, only) {
  const c = ref.cell, cx = Math.floor(p[0] / c), cy = Math.floor(p[1] / c), cz = Math.floor(p[2] / c);
  let found = []; for (let R = 1; R <= 8 && found.length < 6; R++) { found = [];
    for (let x = cx - R; x <= cx + R; x++) for (let y = cy - R; y <= cy + R; y++) for (let z = cz - R; z <= cz + R; z++) { const a = ref.grid.get(`${x},${y},${z}`); if (!a) continue;
      for (const id of a) { if (only && !only.has(ref.part[id])) continue; const d = V.dist(p, ref.pts[id]); if (d <= R * c) found.push([d, id]); } } }
  found.sort((a, b) => a[0] - b[0]); found = found.slice(0, 6);
  const acc = new Map(); for (const [d, id] of found) { const w = 1 / (d * d + 0.3); for (let k = 0; k < 4; k++) { const b = ref.si[id][k], ww = ref.sw[id][k] * w; if (ww > 0) acc.set(b, (acc.get(b) || 0) + ww); } }
  const tot = [...acc.values()].reduce((s, x) => s + x, 0) || 1; for (const [k, v] of acc) acc.set(k, v / tot); return acc;
}
// o.parts: body pieces to copy from; o.mix(p) -> { parts, w }: blend in (weight w) the skinning of other pieces at that point
// (a coat front low down follows the thighs a little, more the lower it is: no seam where the weighting changes)
export function transferSkin(geo, ref, o = {}) {
  const Pp = geo.attributes.position, n = Pp.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), only0 = o.parts ? new Set(o.parts) : null, sets = new Map();
  const setOf = (ps) => { const kk = ps.join(); if (!sets.has(kk)) sets.set(kk, new Set(ps)); return sets.get(kk); };
  for (let i = 0; i < n; i++) {
    const p = [Pp.getX(i), Pp.getY(i), Pp.getZ(i)]; let acc = weightsAt(ref, p, only0);
    const mx = o.mix && o.mix(p); if (mx && mx.w > 0.001) { const alt = weightsAt(ref, p, setOf(mx.parts)); const out = new Map(); for (const [k, v] of acc) out.set(k, v * (1 - mx.w)); for (const [k, v] of alt) out.set(k, (out.get(k) || 0) + v * mx.w); acc = out; }
    const best = [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4); const tot = best.reduce((s, x) => s + x[1], 0) || 1;
    for (let k = 0; k < 4; k++) { si[i * 4 + k] = best[k] ? best[k][0] : 0; sw[i * 4 + k] = best[k] ? best[k][1] / tot : 0; }
    if (!best.length) { si[i * 4] = 0; sw[i * 4] = 1; }
  }
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4)); return geo;
}

// ---------------------------------------------------------------- cover volumes
// torso: { type: "torso", layer, z0, z1: fn(phi) | number, ease: fn(z, phi) | number, open: fn(z) half angle (0 = closed) }
// limb:  { type: "arm" | "leg", side, layer, t0, t1, ease: fn(t) | number }
// head:  { type: "head", layer, el0 (lowest elevation covered, deg), out (cm off the skull) }
export function addCover(P, c) { (P.covers = P.covers || []).push(c); return c; }
const ev = (f, ...a) => (typeof f === "function" ? f(...a) : f);
// the torso coordinates of a rest point: height, angle round the body (0 front, +90 right), radius from the section centre
// phi is torsoPoint's own section parameter (the section is a superellipse, so it is not the plain polar angle: necklines and openings line up exactly)
export function torsoCoord(M, p) { const q = torsoAt(M, p[2]), dy = p[1] - q.cy, X = Math.abs(p[0]) / q.rx, Y = Math.abs(dy) / (dy > 0 ? q.ryF : q.ryB), e = q.p / 2;
  return { z: p[2], phi: Math.atan2(Math.sign(p[0]) * Math.pow(X, e), Math.sign(dy || 1) * Math.pow(Y, e)) / D2R, r: Math.hypot(p[0], dy), q }; }
const surfR = (M, z, phi, e) => { const q = torsoAt(M, z), tp = torsoPoint(M, z, phi, e); return Math.hypot(tp[0], tp[1] - q.cy); };
// project a rest point on a limb polyline: t (0..1 along it) and the distance to it
function limbCoord(pts, p) { let best = null, acc = 0; const L = []; for (let i = 0; i < pts.length - 1; i++) L.push(V.dist(pts[i], pts[i + 1])); const tot = L.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], ab = V.sub(b, a), u = clamp(V.dot(V.sub(p, a), ab) / V.dot(ab, ab)), c = V.add(a, V.mul(ab, u)), d = V.dist(p, c);
    if (!best || d < best.d) best = { d, t: (acc + u * L[i]) / tot }; acc += L[i]; } return best; }
// is rest point p (of a mesh at layer `layer`) inside the volume of an outer cover?
export function coveredBy(P, c, p, part) {
  const M = P.M, H = M.H, m = c.margin ?? 0.012 * H;
  if (c.type === "torso") { const tc = torsoCoord(M, p); if (tc.z < c.z0 + m) return false; const z1 = ev(c.z1, tc.phi); if (tc.z > z1 - m) return false;
    if (c.open) { const oh = ev(c.open, tc.z); if (Math.abs(tc.phi) < oh + 7) return false; }
    if (c.backOpen) { const oh = ev(c.backOpen, tc.z); if (180 - Math.abs(tc.phi) < oh + 7) return false; }
    return tc.r <= surfR(M, tc.z, tc.phi, ev(c.ease, tc.z, tc.phi)) + 0.15; }
  if (c.type === "arm" || c.type === "leg") { const pts = c.type === "arm" ? armPts(P.skel.rest, c.side) : legPts(M, P.skel.rest, c.side); const lc = limbCoord(pts, p);
    const mt = c.type === "arm" ? 0.035 : 0.025; if (lc.t < c.t0 + (c.t0 > 0.05 ? mt : -1) || lc.t > c.t1 - mt) return false; const rad = (c.type === "arm" ? armRadius(M, lc.t) : legRadius(M, lc.t)) + ev(c.ease, lc.t);
    return lc.d <= rad + 0.15; }
  if (c.type === "head") { const hc = P.headC, d = V.sub(p, hc), el = Math.atan2(d[2], Math.hypot(d[0], d[1])) / D2R; if (el < c.el0 + 4) return false; const r = V.len(d); return r <= M.rH * 1.06 + (c.out ?? 1) + 0.15; }
  return false;
}
// remove the covered triangles of every layered mesh (body = layer 0)
export function applyCovers(P) {
  const covers = P.covers || []; if (!covers.length) return;
  P.group.traverse((o) => { if (!o.isMesh || o.userData.layer == null || !o.geometry.index) return; const L = o.userData.layer, outer = covers.filter((c) => c.layer > L && !(c.onlyGarments && L === 0)); if (!outer.length) return;
    const g = o.geometry, Pp = g.attributes.position, hid = new Uint8Array(Pp.count);
    for (let i = 0; i < Pp.count; i++) { const p = [Pp.getX(i), Pp.getY(i), Pp.getZ(i)]; for (const c of outer) if (coveredBy(P, c, p, o.userData.part)) { hid[i] = 1; break; } }
    const idx = g.index.array, keep = []; for (let i = 0; i < idx.length; i += 3) if (!(hid[idx[i]] && hid[idx[i + 1]] && hid[idx[i + 2]])) keep.push(idx[i], idx[i + 1], idx[i + 2]);
    if (keep.length !== idx.length) { g.setIndex(keep); o.userData.hidden = (idx.length - keep.length) / 3; } });
}
// outermost layer thickness at a torso point (cm off the skin), for anything that lies on the clothes
export function outerAt(P, z, phi) { let e = 0; for (const c of P.covers || []) { if (c.type !== "torso") continue; if (z < c.z0 || z > ev(c.z1, phi)) continue; if (c.open && Math.abs(phi) < ev(c.open, z)) continue; e = Math.max(e, ev(c.ease, z, phi) + (c.thick ?? 0.3)); } return e; }

// CPU skinning of a few rest points with the same weights a garment there would get (drape top rings, sewn-on parts):
// returns world(i) -> [x, y, z] for the current pose (bone world x inverse bind, the way the GPU skins the garment)
export function skinnedPoints(P, pts, o = {}) {
  const ref = P.skinRef, sk = P.skel.skeleton, only = o.parts ? new Set(o.parts) : null, m4 = new THREE.Matrix4(), v = new THREE.Vector3();
  const W = pts.map((p) => { let acc = weightsAt(ref, p, only); const mx = o.mix && o.mix(p);
    if (mx && mx.w > 0.001) { const alt = weightsAt(ref, p, new Set(mx.parts)), out = new Map(); for (const [k, x] of acc) out.set(k, x * (1 - mx.w)); for (const [k, x] of alt) out.set(k, (out.get(k) || 0) + x * mx.w); acc = out; }
    return [...acc.entries()].filter((e) => e[1] > 1e-3); });
  return (i) => { const p = pts[i], out = [0, 0, 0]; for (const [b, w] of W[i]) { m4.multiplyMatrices(sk.bones[b].matrixWorld, sk.boneInverses[b]); v.set(p[0], p[1], p[2]).applyMatrix4(m4); out[0] += v.x * w; out[1] += v.y * w; out[2] += v.z * w; } return out; };
}
