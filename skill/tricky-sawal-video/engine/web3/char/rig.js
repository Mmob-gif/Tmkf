// rig.js - the skeleton of a person: real human proportions, bones, IK and pose -> bone rotations.
// BODY FIRST: a person is one continuous skinned body on this skeleton; clothes are separate layers skinned to the SAME
// skeleton (wardrobe.js), so they always move with the body and can never leave a limb sitting "on top" of them.
//
// Proportions (fractions of height H, from anthropometric tables; heads a little large for the cartoon look):
//   head 1/6.9 H (child 1/5.2) · shoulders 0.81 H · chest 0.72 · waist 0.62 · hip joint 0.515 · knee 0.285 · ankle 0.045
//   upper arm 0.186 · forearm 0.146 · hand 0.108 · foot 0.152 · shoulder joint half-width 0.105 (f 0.096) · hip joint 0.052
// Neck: visible front length only ~0.035 H (chin to the notch between the collar bones). A long neck is a bug.
import * as THREE from "three";
import { D2R, V, clamp, lerp } from "../core/util.js";

export function proportions(C) {
  const H = C.H || (C.age < 13 ? 125 : C.sex === "f" ? 158 : 170), f = C.sex === "f", child = (C.age ?? 30) < 13, elder = (C.age ?? 30) >= 60;
  const headH = child ? H / 5.2 : H / 6.9;
  const b = { slim: 0.9, avg: 1, heavy: 1.18 }[C.build || "avg"] ?? 1;
  const M = { H, f, child, elder, headH, rH: headH * 0.5, build: b,
    shX: (f ? 0.096 : 0.105) * H * (child ? 0.95 : 1) * (0.94 + 0.06 * b), hipX: 0.052 * H * (f ? 1.06 : 1),
    zHip: 0.515 * H, zKnee: 0.285 * H, zAnkle: 0.045 * H, zShoulder: (child ? 0.79 : 0.81) * H, zNeck: (child ? 0.79 : 0.815) * H, zChest: 0.70 * H, zWaist: 0.615 * H,
    upArm: 0.186 * H, foreArm: 0.146 * H, hand: 0.108 * H, foot: 0.152 * H, palmW: (f ? 0.046 : 0.05) * H, palmT: 0.016 * H };
  M.zHeadC = H - headH * 0.52; // head centre
  M.zHeadJ = M.zHeadC - headH * 0.42; // skull joint (top of neck)
  if (child) { M.zHip = 0.49 * H; M.zKnee = 0.27 * H; M.upArm = 0.17 * H; M.foreArm = 0.135 * H; }
  return M;
}

// bone list: name, parent, rest joint position (character space: x right, y front, z up, origin on the floor)
export function skeletonDef(M) {
  const H = M.H, d = [];
  const J = (name, parent, p) => d.push({ name, parent, p });
  J("pelvis", null, [0, 0, M.zHip + 0.012 * H]);
  J("spine", "pelvis", [0, -0.006 * H, M.zWaist]);
  J("chest", "spine", [0, -0.012 * H, M.zChest]);
  J("neck", "chest", [0, -0.014 * H, M.zNeck]);
  J("head", "neck", [0, -0.008 * H, M.zHeadJ]);
  for (const s of ["R", "L"]) { const k = s === "R" ? 1 : -1;
    J("clav" + s, "chest", [k * 0.022 * H, -0.004 * H, M.zShoulder - 0.012 * H]);
    J("upArm" + s, "clav" + s, [k * M.shX, -0.012 * H, M.zShoulder - 0.012 * H]);
    J("foreArm" + s, "upArm" + s, [k * (M.shX + 0.022 * H), -0.016 * H, M.zShoulder - 0.012 * H - M.upArm]);
    J("hand" + s, "foreArm" + s, [k * (M.shX + 0.03 * H), -0.004 * H, M.zShoulder - 0.012 * H - M.upArm - M.foreArm]);
    J("thigh" + s, "pelvis", [k * M.hipX, 0, M.zHip]);
    J("shin" + s, "thigh" + s, [k * (M.hipX + 0.002 * H), 0.004 * H, M.zKnee]);
    J("foot" + s, "shin" + s, [k * (M.hipX + 0.003 * H), -0.006 * H, M.zAnkle]);
    J("toe" + s, "foot" + s, [k * (M.hipX + 0.008 * H), 0.1 * H, 0.012 * H]);
  }
  return d;
}
// rest child of each bone (what its direction points to) and the rest "up" hint that fixes its twist
export const CHILD = { pelvis: "spine", spine: "chest", chest: "neck", neck: "head", clavR: "upArmR", clavL: "upArmL", upArmR: "foreArmR", upArmL: "foreArmL", foreArmR: "handR", foreArmL: "handL",
  thighR: "shinR", thighL: "shinL", shinR: "footR", shinL: "footL", footR: "toeR", footL: "toeL" };

export function buildSkeleton(M) {
  const def = skeletonDef(M), bones = {}, rest = {};
  for (const b of def) { const bone = new THREE.Bone(); bone.name = b.name; bones[b.name] = bone; rest[b.name] = b.p; }
  for (const b of def) { const bone = bones[b.name]; if (b.parent) { const pp = rest[b.parent]; bone.position.set(b.p[0] - pp[0], b.p[1] - pp[1], b.p[2] - pp[2]); bones[b.parent].add(bone); } else bone.position.set(...b.p); }
  return { bones, rest, def, root: bones.pelvis };
}

// ---------------------------------------------------------------- frames + IK
const _m = new THREE.Matrix4();
// quaternion of an orthonormal frame given a primary axis direction (dir) and a hint (up) — axis order: X = side, Y = dir, Z = up'
export function frameQ(dir, up) {
  const y = new THREE.Vector3(...dir).normalize(); let z = new THREE.Vector3(...up); z.sub(y.clone().multiplyScalar(z.dot(y)));
  if (z.lengthSq() < 1e-8) z = Math.abs(y.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0), z.sub(y.clone().multiplyScalar(z.dot(y)));
  z.normalize(); const x = new THREE.Vector3().crossVectors(y, z); _m.makeBasis(x, y, z); return new THREE.Quaternion().setFromRotationMatrix(_m);
}
// rotation taking the rest frame (restDir, restUp) onto the current frame (dir, up)
export const deltaQ = (restDir, restUp, dir, up) => frameQ(dir, up).multiply(frameQ(restDir, restUp).invert());
// two-bone IK: root a, target t, lengths l1 l2, pole direction (where the middle joint should point). returns middle joint and the reached end
export function ik2(a, t, l1, l2, pole) {
  let d = V.sub(t, a), D = V.len(d); const maxD = (l1 + l2) * 0.9995, minD = Math.abs(l1 - l2) + 0.5;
  const reach = D <= maxD + 0.01; const Dc = clamp(D, minD, maxD); const dn = V.norm(d);
  const x = (l1 * l1 - l2 * l2 + Dc * Dc) / (2 * Dc), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  let pn = V.sub(pole, V.mul(dn, V.dot(pole, dn))); if (V.len(pn) < 1e-4) pn = V.sub([0, 0, -1], V.mul(dn, dn[2] * -1)); pn = V.norm(pn);
  const mid = V.add(a, V.add(V.mul(dn, x), V.mul(pn, h))); const end = V.add(a, V.mul(dn, Dc));
  return { mid, end, reach, short: D - maxD };
}
// quaternion helpers from yaw / pitch / roll in degrees (yaw compass about z, pitch about x, roll about y)
export function qYPR(yaw = 0, pitch = 0, roll = 0) { return new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch * D2R, roll * D2R, -yaw * D2R, "ZXY")); }
export const qMul = (...qs) => qs.reduce((a, b) => a.clone().multiply(b));
export const qApply = (q, v) => { const r = new THREE.Vector3(...v).applyQuaternion(q); return [r.x, r.y, r.z]; };
