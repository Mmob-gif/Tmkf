// poses.js - whole-body postures built from where the body really touches things: feet on the ground, buttocks on a seat,
// the back / side on a bed. Every posture is a plain pose object for posePerson (root, yaw | pelvisQ, spine, legs, arms...),
// and blendPose() mixes two of them, so sitting down, standing up, lying down and getting up are smooth and the feet that
// stay on the floor stay EXACTLY where they are (no sliding).
//
//   standPose(C, feet, yaw, o)        feet = ground point between the feet [x, y, z]; o.ground(x, y) for uneven ground
//   sitPose(C, seat, o)               seat = { at: world seat-surface point, yaw, h (seat height above its floor), floor }
//   liePose(C, bed, o)                bed = { at: world point the pelvis lies on, head: yaw from feet to head, side: back|L|R }
//   squatPose(C, feet, yaw, depth)    kneelPose(C, feet, yaw, side)
//   standSpotFor(C, seat)             where to stand (feet) before sitting down so the feet do not move while sitting
import * as THREE from "three";
import { V, D2R, clamp, lerp, sm, fwdOf, rightOf } from "../core/util.js";

const Z = [0, 0, 1];
export const basisQ = (front, up) => { const r = V.norm(V.cross(front, up)); const f = V.norm(V.cross(up, r)); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V.v3(r), V.v3(f), V.v3(V.norm(up)))); };
export const yawQ = (yaw, pitch = 0) => basisQ(V.add(V.mul(fwdOf(yaw), Math.cos(pitch * D2R)), [0, 0, -Math.sin(pitch * D2R)]), V.add(V.mul(fwdOf(yaw), Math.sin(pitch * D2R)), [0, 0, Math.cos(pitch * D2R)]));
const relaxedArms = (o = {}) => ({ R: { fk: Object.assign({ fwd: 4, elbow: 14 }, o.R || o) }, L: { fk: Object.assign({ fwd: 4, elbow: 14 }, o.L || o) } });
// hip joints of a body with pelvis orientation q and root (pelvis bone) r
export function hipsOf(C, root, q) { const M = C.M, H = M.H; const out = {}; for (const s of ["R", "L"]) { const k = s === "R" ? 1 : -1; const v = new THREE.Vector3(k * M.hipX, 0, M.zHip - (M.zHip + 0.012 * H)).applyQuaternion(q); out[s] = [root[0] + v.x, root[1] + v.y, root[2] + v.z]; } return out; }

export function standPose(C, feet, yaw, o = {}) {
  const M = C.M, H = M.H, r = rightOf(yaw), g = o.ground || (() => feet[2] ?? 0), w = M.hipX * 0.92;
  const legs = {}; let lo = 1e9;
  for (const s of ["R", "L"]) { const k = s === "R" ? 1 : -1; const x = feet[0] + r[0] * k * w, y = feet[1] + r[1] * k * w, z = g(x, y); lo = Math.min(lo, z);
    legs[s] = { ankle: [x, y, z + M.zAnkle], pitch: 0, footYaw: yaw + k * 6, pole: V.norm(V.add(fwdOf(yaw), [0, 0, 0.05])) }; }
  const sway = o.f != null ? Math.sin((o.f + C.seed * 7) * 0.035) * 0.6 : 0;
  return { root: [feet[0] + r[0] * sway, feet[1] + r[1] * sway, lo + M.zHip + 0.012 * H - (o.bend || 0)], yaw, pelvis: { roll: sway * 0.8 }, spine: { pitch: C.M.elder ? 5 : 1 }, neck: {}, head: {}, legs, arms: relaxedArms(), hands: { R: "relaxed", L: "relaxed" } };
}
// the feet spot for a seat: the ankles of the seated pose, so standing there and sitting down moves no foot
export function standSpotFor(C, seat) { const H = C.M.H, f = fwdOf(seat.yaw); const reach = seat.feet ?? 0.27 * H; return [seat.at[0] + f[0] * reach, seat.at[1] + f[1] * reach, seat.floor ?? (seat.at[2] - (seat.h ?? 45))]; }
export function sitPose(C, seat, o = {}) {
  const M = C.M, H = M.H, yaw = seat.yaw, f = fwdOf(yaw), r = rightOf(yaw), floor = seat.floor ?? (seat.at[2] - (seat.h ?? 45));
  const lean = o.lean ?? (M.elder ? 10 : 6);
  const root = V.add(seat.at, V.add(V.mul(f, -0.012 * H), [0, 0, 0.072 * H]));
  const q = yawQ(yaw, -6); const hips = hipsOf(C, root, q); const legs = {}; const feet = standSpotFor(C, seat);
  for (const s of ["R", "L"]) { const k = s === "R" ? 1 : -1; const a = [feet[0] + r[0] * k * (M.hipX * 1.05), feet[1] + r[1] * k * (M.hipX * 1.05), floor + M.zAnkle];
    legs[s] = { ankle: o.feet?.[s] || a, pitch: 0, footYaw: yaw + k * 8, pole: V.norm(V.add(f, [0, 0, 0.35])) }; }
  return { root, yaw, pelvisQ: q, spine: { pitch: lean }, neck: { pitch: 2 }, head: {}, legs, arms: { R: { fk: { fwd: 22, side: 8, elbow: 60 }, rest: o.hands || "thigh" }, L: { fk: { fwd: 22, side: 8, elbow: 60 }, rest: o.hands || "thigh" } }, hands: { R: "relaxed", L: "relaxed" }, seated: true };
}
// lying: on the back (face up), or on a side (side: "L" = left side down). head = compass yaw from the feet to the head.
export function liePose(C, bed, o = {}) {
  const M = C.M, H = M.H, side = bed.side || "back", U = fwdOf(bed.head);
  let F, lift; if (side === "back") { F = Z; lift = 0.055 * H; } else { const R = side === "L" ? Z : V.mul(Z, -1); F = V.norm(V.cross(U, R)); lift = 0.095 * H; }
  const q = basisQ(F, U); const root = V.add(bed.at, [0, 0, lift]); const hips = hipsOf(C, root, q); const legs = {}; const legL = (M.zHip - M.zAnkle) * 0.97;
  for (const s of ["R", "L"]) { const k = s === "R" ? 1 : -1;
    if (side === "back") { const a = V.add(hips[s], V.add(V.mul(U, -legL), V.mul(V.cross(F, U), k * 0.02 * H))); a[2] = bed.at[2] + 0.035 * H; legs[s] = { ankle: a, footQ: q, pole: Z }; }
    else { const top = (side === "L") === (s === "R"); const a = V.add(hips[s], V.add(V.mul(U, -0.32 * H), V.mul(F, (top ? 0.2 : 0.14) * H))); a[2] = bed.at[2] + (top ? 0.1 : 0.04) * H; legs[s] = { ankle: a, footQ: q, pole: F }; } }
  const arms = side === "back" ? { R: { fk: { fwd: 0, side: 12, elbow: 12 } }, L: { fk: { fwd: 0, side: 12, elbow: 12 } } } : { R: { fk: { fwd: 55, side: 4, elbow: 75 } }, L: { fk: { fwd: 40, side: 4, elbow: 95 } } };
  let spine = { pitch: side === "back" ? 0 : 14 }, neck = { pitch: side === "back" ? 8 : 6 }, head = { roll: o.headRoll || 0, twist: o.headTwist || 0 };
  // asleep, not laid out: a sleeper is never straight and symmetric. On the back: one knee a little up and out, the head
  // turned to one side, a hand on the belly. Curled on the side (pose "curl"): knees drawn up, back rounded, both hands in
  // front of the face, the top arm over the body.
  if (o.pose !== "straight") {
    if (side === "back") { const k = o.knee || "R", kk = k === "R" ? 1 : -1, sideV = V.cross(F, U); legs[k].ankle = V.add(legs[k].ankle, V.add(V.mul(U, 0.1 * H), V.mul(sideV, kk * 0.03 * H))); legs[k].pole = V.norm(V.add(F, V.mul(sideV, kk * 0.8)));
      // the free hand rests on the belly (wrist on its own side of the belly, the elbow out and down on the bed)
      const hs = o.armOut === "R" ? "L" : "R", hk = hs === "R" ? 1 : -1; arms[hs] = { wrist: V.add(root, V.add(V.add(V.mul(U, 0.11 * H), V.mul(F, 0.1 * H)), V.mul(sideV, hk * 0.06 * H))), pole: V.norm(V.add(V.mul(sideV, hk), V.mul(F, -0.6))) };
      head.twist = o.headTwist ?? (o.armOut === "L" ? 22 : o.armOut === "R" ? -22 : 15); neck.pitch = 14; }
    else if (o.pose === "curl") { for (const s of ["R", "L"]) { const top = (side === "L") === (s === "R"); legs[s].ankle = V.add(hips[s], V.add(V.mul(U, -0.2 * H), V.mul(F, (top ? 0.24 : 0.2) * H))); legs[s].ankle[2] = bed.at[2] + (top ? 0.1 : 0.045) * H; legs[s].pole = V.norm(V.add(F, V.mul(U, 0.3))); }
      spine = { pitch: 26 }; neck.pitch = 14; const top = side === "L" ? "R" : "L", bot = top === "R" ? "L" : "R"; // hands together in front of the chin, the elbows down toward the knees
      const hand = (up) => { const w = V.add(root, V.add(V.mul(U, 0.27 * H), V.mul(F, 0.1 * H))); w[2] = bed.at[2] + up * H; return w; };
      arms[bot] = { wrist: hand(0.035), pole: V.norm(V.add(V.mul(U, -1), V.mul(F, 0.3))) }; arms[top] = { wrist: hand(0.07), pole: V.norm(V.add(V.mul(U, -1), V.mul(F, 0.3))) }; }
  }
  if (o.armOut) arms[o.armOut] = { fk: { fwd: side === "back" ? 4 : 70, side: side === "back" ? 82 : 10, elbow: 10, free: true } };
  return { root, yaw: bed.head + 180, pelvisQ: q, spine, neck, head, legs, arms, hands: { R: "relaxed", L: "relaxed" }, lying: side, headOn: o.headOn || null, breath: o.breath ?? 2.4, breathRate: 0.055 };
}
export function squatPose(C, feet, yaw, depth = 1, o = {}) { const P = standPose(C, feet, yaw, o), M = C.M, H = M.H; const d = clamp(depth); P.root = V.add(P.root, V.add(V.mul(fwdOf(yaw), -0.08 * H * d), [0, 0, -0.27 * H * d])); P.spine.pitch = 10 + 30 * d; P.neck.pitch = -10 * d; for (const s of ["R", "L"]) { P.legs[s].pole = V.norm(V.add(fwdOf(yaw), [0, 0, 0.2])); P.legs[s].pitch = 0; } return P; }
export function kneelPose(C, feet, yaw, side = "R", o = {}) { const P = standPose(C, feet, yaw, o), M = C.M, H = M.H, f = fwdOf(yaw), g = (feet[2] ?? 0); P.root = V.add(P.root, V.add(V.mul(f, -0.02 * H), [0, 0, -0.24 * H]));
  const k = side; P.legs[k].ankle = V.add(P.legs[k].ankle, V.add(V.mul(f, -0.3 * H), [0, 0, 0.02 * H])); P.legs[k].pitch = -60; P.legs[k].toe = 50; const o2 = k === "R" ? "L" : "R"; P.legs[o2].ankle = V.add(P.legs[o2].ankle, V.mul(f, 0.12 * H)); P.legs[o2].ankle[2] = g + M.zAnkle; P.spine.pitch = 12; return P; }

// ---------------------------------------------------------------- blending two poses (t 0 -> a, 1 -> b)
const lerpA = (a, b, t) => (a && b ? V.lerp(a, b, t) : b || a);
const lerpO = (a = {}, b = {}, t) => { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[k] ?? 0, y = b[k] ?? 0; o[k] = typeof x === "number" && typeof y === "number" ? lerp(x, y, t) : t < 0.5 ? a[k] : b[k]; } return o; };
export const poseQ = (P) => P.pelvisQ || yawQ(P.yaw || 0, (P.pelvis && P.pelvis.pitch) || 0);
export function blendPose(a, b, t) {
  if (t <= 0) return a; if (t >= 1) return b;
  const o = Object.assign({}, t < 0.5 ? a : b);
  o.root = V.lerp(a.root, b.root, t); o.yaw = (a.yaw || 0) + angD(a.yaw || 0, b.yaw || 0) * t;
  if (a.pelvisQ || b.pelvisQ) { o.pelvisQ = poseQ(a).clone().slerp(poseQ(b), t); } else o.pelvis = lerpO(a.pelvis, b.pelvis, t);
  o.spine = lerpO(a.spine, b.spine, t); o.neck = lerpO(a.neck, b.neck, t); o.head = lerpO(a.head, b.head, t);
  o.legs = {}; for (const s of ["R", "L"]) { const la = (a.legs && a.legs[s]) || {}, lb = (b.legs && b.legs[s]) || {};
    o.legs[s] = { ankle: lerpA(la.ankle, lb.ankle, t), pitch: lerp(la.pitch || 0, lb.pitch || 0, t), toe: lerp(la.toe || 0, lb.toe || 0, t), footYaw: (la.footYaw ?? a.yaw ?? 0) + angD(la.footYaw ?? a.yaw ?? 0, lb.footYaw ?? b.yaw ?? 0) * t, pole: V.norm(lerpA(la.pole || [0, 1, 0], lb.pole || [0, 1, 0], t)) };
    if (la.footQ || lb.footQ) o.legs[s].footQ = (la.footQ || yawQ(la.footYaw ?? a.yaw ?? 0)).clone().slerp(lb.footQ || yawQ(lb.footYaw ?? b.yaw ?? 0), t); }
  o.arms = {}; for (const s of ["R", "L"]) { const aa = (a.arms && a.arms[s]) || {}, bb = (b.arms && b.arms[s]) || {};
    if (aa.rest || bb.rest) { const r = bb.rest || aa.rest, w = (bb.rest ? t : 1 - t) * ((aa.rest && bb.rest) ? 1 : 1); o.arms[s] = { fk: lerpO(aa.fk || {}, bb.fk || {}, t), rest: r, restW: aa.rest && bb.rest ? 1 : sm(w) }; }
    else if (aa.fk && bb.fk) o.arms[s] = { fk: lerpO(aa.fk, bb.fk, t) }; else o.arms[s] = t < 0.5 ? aa : bb; }
  return o;
}
export const angD = (a, b) => { let d = (b - a) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; };
// a smooth bump 0 -> 1 -> 0 over t 0..1
export const bump = (t) => Math.sin(Math.PI * clamp(t));
export { sm };
