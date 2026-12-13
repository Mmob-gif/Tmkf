// body.js - the continuous body: torso + neck loft, arm and leg tubes, feet, head. All skinned to one skeleton by
// envelope auto-weights (smooth blends at every joint: shoulders, elbows, hips, knees bend like flesh, no gaps, no seams).
// Garments (wardrobe.js) call the SAME section / tube functions with an ease (cm) so a sleeve is the arm plus cloth thickness.
import * as THREE from "three";
import { loft, ring, tube, sphere, ellipsoid, merge, mesh, G } from "../core/geo.js";
import { toon } from "../core/mat.js";
import { clamp, lerp, V } from "../core/util.js";
import { CHILD } from "./rig.js";

// ---------------------------------------------------------------- torso sections [z/H, rx/H, ryF/H, ryB/H, cy/H, p]
const TORSO_M = [
  [0.47, 0.052, 0.036, 0.04, 0.004, 2.0], [0.495, 0.088, 0.056, 0.066, 0.0, 2.4], [0.545, 0.091, 0.058, 0.064, 0.0, 2.4], [0.59, 0.083, 0.054, 0.055, 0.0, 2.3],
  [0.64, 0.088, 0.059, 0.055, 0.0, 2.4], [0.69, 0.097, 0.065, 0.059, -0.001, 2.6], [0.74, 0.103, 0.066, 0.06, -0.004, 2.8], [0.785, 0.106, 0.058, 0.058, -0.007, 3.0],
  [0.805, 0.098, 0.05, 0.052, -0.009, 3.0], [0.822, 0.072, 0.042, 0.046, -0.011, 2.6], [0.836, 0.044, 0.034, 0.039, -0.012, 2.2], [0.848, 0.033, 0.031, 0.032, -0.012, 2.0], [0.88, 0.031, 0.03, 0.03, -0.01, 2.0]];
const TORSO_F = [
  [0.47, 0.054, 0.036, 0.042, 0.004, 2.0], [0.495, 0.098, 0.056, 0.072, 0.0, 2.4], [0.545, 0.098, 0.056, 0.07, 0.0, 2.4], [0.595, 0.074, 0.05, 0.053, 0.0, 2.3],
  [0.64, 0.08, 0.055, 0.053, 0.0, 2.4], [0.685, 0.09, 0.07, 0.056, 0.0, 2.5], [0.72, 0.092, 0.079, 0.057, -0.002, 2.6], [0.75, 0.094, 0.07, 0.057, -0.005, 2.8], [0.785, 0.097, 0.056, 0.056, -0.007, 3.0],
  [0.805, 0.09, 0.048, 0.05, -0.009, 3.0], [0.822, 0.066, 0.04, 0.044, -0.011, 2.6], [0.836, 0.04, 0.032, 0.037, -0.012, 2.2], [0.848, 0.03, 0.029, 0.03, -0.012, 2.0], [0.88, 0.029, 0.028, 0.028, -0.01, 2.0]];
export function torsoSections(M) {
  const T = M.f ? TORSO_F : TORSO_M, H = M.H, b = M.build;
  return T.map(([z, rx, ryF, ryB, cy, p]) => { const zz = z < 0.8 ? z : z; const bw = zz < 0.82 ? b : 1;
    // the neck rows follow the real head joint (heads are a little big: the neck top must sit inside the skull)
    let Z = zz * H; if (zz >= 0.836) Z = lerp(M.zNeck + 0.02 * H, M.zHeadJ + 0.01 * H, (zz - 0.836) / (0.88 - 0.836));
    if (M.child) Z = zz < 0.8 ? lerp(0.47 * H, M.zNeck, (zz - 0.47) / (0.805 - 0.47)) : Z;
    return { z: Z, rx: rx * H * bw * (zz < 0.6 && b > 1 ? 1.05 : 1), ryF: ryF * H * bw * (zz > 0.55 && zz < 0.7 && b > 1 ? 1.15 : 1), ryB: ryB * H * bw, cy: cy * H, p }; });
}
// a loft between z0 and z1 through the sections, each grown by ease (cm, can be a fn(z)), flare(z) extra cm at the bottom
export function torsoGeo(M, o = {}) {
  const S = torsoSections(M), n = o.n ?? 32, z0 = o.z0 ?? S[0].z, z1 = o.z1 ?? S[S.length - 1].z;
  const at = (z) => { let i = 0; while (i < S.length - 2 && S[i + 1].z < z) i++; const a = S[i], b = S[i + 1], t = clamp((z - a.z) / (b.z - a.z)), s = (x) => lerp(a[x], b[x], t * t * (3 - 2 * t));
    return { rx: s("rx"), ryF: s("ryF"), ryB: s("ryB"), cy: s("cy"), p: s("p") }; };
  const rows = o.rows ?? 26, rings = [];
  for (let i = 0; i <= rows; i++) { const z = lerp(z0, z1, i / rows), q = at(z), e = typeof o.ease === "function" ? o.ease(z) : o.ease || 0, fl = o.flare ? o.flare(z) : 0;
    let r = ring(n, q.rx + e + fl, q.ryF + e + fl, z, { p: q.p, ryF: q.ryF + e + fl + (o.front ? o.front(z) : 0), ryB: q.ryB + e + fl, cy: q.cy });
    if (o.open) r = r.map((p) => p); rings.push(r); }
  return loft(rings, { cap0: o.cap0 ?? false, cap1: o.cap1 ?? false });
}
export const torsoAt = (M, z) => { const S = torsoSections(M); let i = 0; while (i < S.length - 2 && S[i + 1].z < z) i++; const a = S[i], b = S[i + 1], t = clamp((z - a.z) / (b.z - a.z)); const s = (x) => lerp(a[x], b[x], t); return { rx: s("rx"), ryF: s("ryF"), ryB: s("ryB"), cy: s("cy"), p: s("p") }; };
// a point on the torso surface (rest pose) at height z, angle a (0 = front centre, 90 = right side), plus out cm
export function torsoPoint(M, z, a, out = 0) { const q = torsoAt(M, z), r = (a * Math.PI) / 180, s = Math.sin(r), c = Math.cos(r), p = q.p;
  const x = Math.sign(s) * Math.pow(Math.abs(s), 2 / p) * (q.rx + out), y = Math.sign(c) * Math.pow(Math.abs(c), 2 / p) * ((c > 0 ? q.ryF : q.ryB) + out); return [x, y + q.cy, z]; }

// ---------------------------------------------------------------- limbs
export function armRadius(M, t) { // t 0 shoulder .. 1 wrist
  const k = [[0, 0.034], [0.08, 0.034], [0.3, 0.028], [0.5, 0.022], [0.56, 0.021], [0.66, 0.0245], [0.85, 0.019], [1, 0.0165]];
  let i = 0; while (i < k.length - 2 && k[i + 1][0] < t) i++; const u = clamp((t - k[i][0]) / (k[i + 1][0] - k[i][0])); return lerp(k[i][1], k[i + 1][1], u) * M.H * (M.f ? 0.88 : 1) * (0.9 + 0.1 * M.build);
}
export function legRadius(M, t) { // t 0 hip .. 1 ankle
  const k = [[0, 0.05], [0.1, 0.055], [0.3, 0.045], [0.46, 0.032], [0.52, 0.032], [0.62, 0.036], [0.8, 0.026], [0.94, 0.019], [1, 0.018]];
  let i = 0; while (i < k.length - 2 && k[i + 1][0] < t) i++; const u = clamp((t - k[i][0]) / (k[i + 1][0] - k[i][0])); return lerp(k[i][1], k[i + 1][1], u) * M.H * (M.f ? 1.02 : 1) * (0.88 + 0.12 * M.build);
}
// a limb tube through rest joints pts (array of [x,y,z]) from t0 to t1 (fractions of length), radius fn(t)+ease
export function limbGeo(pts, rfn, o = {}) {
  const t0 = o.t0 ?? 0, t1 = o.t1 ?? 1; const cur = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, "centripetal");
  const sub = []; const N = 24; for (let i = 0; i <= N; i++) { const t = lerp(t0, t1, i / N); sub.push(cur.getPointAt(t)); }
  const e = o.ease || 0; const r = (u) => { const t = lerp(t0, t1, u); return rfn(t) + (typeof e === "function" ? e(t) : e); };
  return tube(sub, r, { rseg: o.rseg ?? 16, tseg: o.tseg ?? 30, cap: o.cap, flat: o.flat });
}
export const armPts = (rest, s) => [V.add(rest["upArm" + s], [s === "R" ? -1.5 : 1.5, 0, 0.5]), rest["foreArm" + s], rest["hand" + s]];
export const legPts = (M, rest, s) => [V.add(rest["thigh" + s], [s === "R" ? -0.018 * M.H : 0.018 * M.H, 0.002 * M.H, 0.012 * M.H]), rest["thigh" + s], rest["shin" + s], rest["foot" + s]];

// ---------------------------------------------------------------- envelope auto-skinning
// For each vertex: distance to each candidate bone segment (rest pose); weight ~ 1/d^5, top 4, normalised.
// cand: { boneName: scale } (scale < 1 makes a bone pull less, e.g. thighs on the buttocks)
export function autoSkin(geo, skel, cand, o = {}) {
  const names = Object.keys(cand), P = geo.attributes.position, n = P.count;
  const segs = names.map((nm) => { const a = skel.rest[nm], c = CHILD[nm] && skel.rest[CHILD[nm]] ? skel.rest[CHILD[nm]] : (o.tip && o.tip[nm]) || V.add(a, [0, 0, 0.001]); return { nm, a, b: c, idx: skel.index[nm], k: cand[nm] }; });
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const p = [P.getX(i), P.getY(i), P.getZ(i)]; const ws = [];
    for (const s of segs) { const ab = V.sub(s.b, s.a), L2 = V.dot(ab, ab), u = L2 > 1e-6 ? clamp(V.dot(V.sub(p, s.a), ab) / L2) : 0; const d = V.dist(p, V.add(s.a, V.mul(ab, u))) + 0.5;
      ws.push([s.idx, s.k / Math.pow(d, o.pow ?? 5)]); }
    if (o.force) { const f = o.force(p); if (f) { si[i * 4] = skel.index[f]; sw[i * 4] = 1; continue; } }
    ws.sort((a, b) => b[1] - a[1]); let tot = 0; for (let k = 0; k < 4 && k < ws.length; k++) tot += ws[k][1];
    for (let k = 0; k < 4; k++) { if (k < ws.length) { si[i * 4 + k] = ws[k][0]; sw[i * 4 + k] = ws[k][1] / tot; } }
  }
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4)); return geo;
}
// a skinned mesh on the shared skeleton
export function skinned(geo, mat, skel, o = {}) {
  const m = new THREE.SkinnedMesh(geo, mat); m.frustumCulled = false; m.castShadow = o.shadow !== false; m.receiveShadow = true; m.name = o.name || "skin";
  m.bind(skel.skeleton, new THREE.Matrix4()); m.userData.part = o.part; return m;
}
// rigid weights: every vertex follows one bone (hands, head parts)
export function rigidSkin(geo, skel, bone) { const n = geo.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), b = skel.index[bone]; for (let i = 0; i < n; i++) { si[i * 4] = b; sw[i * 4] = 1; }
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4)); return geo; }

// ---------------------------------------------------------------- body meshes
export function bodyMeshes(C, M, skel) {
  const skin = toon(C.skin || "#c8956a"), out = [];
  // torso + neck (one piece: the neck grows out of the shoulders through the trapezius slope)
  const tg = autoSkin(torsoGeo(M, { cap0: true }), skel, { pelvis: 1, spine: 1, chest: 1, neck: 1, head: 0.6, clavR: 0.35, clavL: 0.35, thighR: 0.25, thighL: 0.25 });
  out.push(skinned(tg, skin, skel, { name: "torso", part: "torso" }));
  for (const s of ["R", "L"]) {
    const ag = autoSkin(limbGeo(armPts(skel.rest, s), (t) => armRadius(M, t), { cap: true }), skel, { ["clav" + s]: 0.5, ["upArm" + s]: 1, ["foreArm" + s]: 1, ["hand" + s]: 0.6, chest: 0.15 });
    out.push(skinned(ag, skin, skel, { name: "arm" + s, part: "arm" + s }));
    const lg = autoSkin(limbGeo(legPts(M, skel.rest, s), (t) => legRadius(M, t), { cap: true }), skel, { pelvis: 0.5, ["thigh" + s]: 1, ["shin" + s]: 1, ["foot" + s]: 0.5 });
    out.push(skinned(lg, skin, skel, { name: "leg" + s, part: "leg" + s }));
  }
  return out;
}
// bare foot / shoe: a loft from heel to toes (wider at the ball), skinned to foot + toe; bare feet get toes
export function footGeo(M, skel, s, o = {}) {
  const k = s === "R" ? 1 : -1, an = skel.rest["foot" + s], toe = skel.rest["toe" + s], H = M.H, e = o.ease || 0, L = M.foot + (o.long || 0);
  const heelY = an[1] - 0.032 * H, tipY = heelY + L, rings = [], n = 20;
  const prof = [[0, 0.022, 0.03], [0.12, 0.028, 0.045], [0.35, 0.03, 0.05], [0.6, 0.034, 0.036], [0.78, 0.034, 0.026], [0.92, 0.03, 0.018], [1, 0.016, 0.012]]; // [u, halfwidth/H, height/H]
  for (const [u, hw, hh] of prof) { const y = lerp(heelY, tipY, u), w = hw * H + e, h = hh * H + e * 0.6 + (o.sole || 0);
    const r = []; for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a); const zz = sn >= 0 ? sn * h : sn * 0.012 * H; r.push([an[0] + k * 0.004 * H + c * w + (u > 0.5 ? -k * (u - 0.5) * 0.02 * H : 0), y, zz + 0.012 * H - (o.sole ? 0 : 0)]); } rings.push(r); }
  let g = loft(rings, { cap0: true, cap1: true });
  if (o.toes) { const tg = []; for (let i = 0; i < 5; i++) { const x = an[0] + k * (0.026 * H - i * 0.0115 * H) * 0.9 - k * 0.004 * H, y = tipY - 0.012 * H - Math.abs(i - 0.5) * 0.004 * H - i * 0.0035 * H, r = (i === 0 ? 0.0085 : 0.0062 - i * 0.0004) * H;
    tg.push(ellipsoid(r, r * 1.25, r * 0.85, { seg: 10, rows: 7 }).translate(x, y, 0.012 * H + r * 0.6)); } g = merge([g, ...tg]); }
  return autoSkin(g, skel, { ["foot" + s]: 1, ["toe" + s]: 0.9, ["shin" + s]: 0.15 }, { tip: { ["toe" + s]: V.add(toe, [0, 0.05 * H, 0]) } });
}
// the head: slightly egg-shaped skull with a narrower jaw, ears, a small nose; parented to the head bone (rigid)
export function headGeo(M) {
  const r = M.rH, g = sphere(r, { seg: 40, rows: 30 }); const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const zn = z / r;
    // jaw / chin: narrower and a little forward below the cheek line; flatter at the back of the skull top
    const jaw = zn < -0.1 ? 1 - 0.22 * Math.pow((-zn - 0.1) / 0.9, 1.3) : 1; x *= jaw * 0.96; y *= (zn < -0.1 ? 1 - 0.1 * ((-zn - 0.1) / 0.9) : 1) * 0.97; if (y > 0 && zn < -0.2) y += r * 0.04 * ((-zn - 0.2) / 0.8);
    z *= 1.06; P.setXYZ(i, x, y, z); }
  P.needsUpdate = true; g.computeVertexNormals(); return g;
}
export function earGeo(M, s) { const r = M.rH, k = s === "R" ? 1 : -1; const g = ellipsoid(r * 0.13, r * 0.2, r * 0.27, { seg: 14, rows: 10 }); g.translate(k * r * 0.93, -r * 0.05, -r * 0.08); return g; }
export function noseGeo(M) { const r = M.rH, k = M.f ? 0.8 : 1; const g = ellipsoid(r * 0.11 * k * (M.f ? 0.92 : 1), r * 0.12 * k, r * 0.13 * k, { seg: 14, rows: 10 }); g.translate(0, r * (M.f ? 0.98 : 1.0), -r * 0.18); return g; } // a woman's nose: smaller, slimmer
