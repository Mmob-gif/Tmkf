// person.js - PERSON(def) -> a whole character: skeleton -> body (skin) -> clothes (layers) -> hair -> face -> accessories.
// pose(P, f) solves the skeleton for a frame: spine / neck / head FK, arm + leg IK with natural poles, hands (poses or grips),
// cloth drape for long garments, face expression. Everything is world space (cm), the group stays at the origin.
//
// def: { id, name, sex: "m"|"f", age, H, build: "slim"|"avg"|"heavy", skin, hair: { style, col }, beard: { style, col },
//        face: { eyes, brows, lips, blush, bindi, tika, wrinkles }, outfit: [garments], acc: [accessories], marks: { wound } }
import * as THREE from "three";
import { G, mesh } from "../core/geo.js";
import { toon } from "../core/mat.js";
import { V, D2R, clamp, lerp, fwdOf, rightOf, yawOf } from "../core/util.js";
import { proportions, buildSkeleton, frameQ, deltaQ, ik2, qYPR } from "./rig.js";
import { bodyMeshes, footGeo, headGeo, earGeo, noseGeo, skinned, autoSkin, rigidSkin, torsoAt, torsoPoint, armRadius, legRadius, legPts } from "./body.js";
import { addFingerBones, handGeos, HANDPOSE, applyHand, lerpHand, handRestFrame, solveGrip, restToObj, primToHandRest, gripHandFrame } from "./hands.js";
import { buildWardrobe } from "./wardrobe.js";
import { buildSkinRef, applyCovers } from "./cover.js";
import { buildHair } from "./hair.js";
import { buildFace } from "./face.js";
import { buildAcc } from "./acc.js";

export const CAST = {};
export function PERSON(def) {
  const C = Object.assign({ sex: "m", age: 30, build: "avg", skin: "#c8956a", hair: { style: "short", col: "#1e1612" }, outfit: [], acc: [], face: {}, marks: {} }, def);
  C.M = proportions(C); C.seed = (C.id || "x").split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  CAST[C.id] = C; return C;
}

export function buildPerson(C) {
  const M = C.M, group = G("person:" + C.id); group.userData.person = C.id;
  const skel = buildSkeleton(M); const L = addFingerBones(skel, M);
  const list = Object.keys(skel.bones); skel.index = {}; list.forEach((n, i) => (skel.index[n] = i));
  group.add(skel.root); group.updateMatrixWorld(true); skel.skeleton = new THREE.Skeleton(list.map((n) => skel.bones[n]));
  const P = { C, M, L, group, skel, meshes: {}, drapes: [], updaters: [] };
  const skinMat = toon(C.skin);
  // 1. the body (always whole; clothes go over it)
  for (const m of bodyMeshes(C, M, skel)) { group.add(m); P.meshes[m.name] = m; m.userData.layer = 0; }
  for (const s of ["R", "L"]) { const hg = handGeos(M, skel, L, s); for (const g of hg) { const m = skinned(g, skinMat, skel, { name: "hand" + s }); group.add(m); } }
  // feet: bare unless the outfit has footwear (the wardrobe draws shoes over / instead of the bare foot)
  for (const s of ["R", "L"]) { const m = skinned(footGeo(M, skel, s, { toes: true }), skinMat, skel, { name: "foot" + s }); group.add(m); P.meshes["foot" + s] = m; }
  // head (rigid on the head bone)
  const headBone = skel.bones.head, hj = skel.rest.head, hc = [0, 0.004 * M.H, M.zHeadC];
  const headG = new THREE.Group(); headG.name = "headG"; headG.position.set(hc[0] - hj[0], hc[1] - hj[1], hc[2] - hj[2]); headBone.add(headG); P.headG = headG; P.headC = hc;
  const hm = mesh(headGeo(M), skinMat, { name: "skull" }); headG.add(hm);
  for (const s of ["R", "L"]) headG.add(mesh(earGeo(M, s), skinMat, { name: "ear" + s }));
  headG.add(mesh(noseGeo(M), toon(C.skin), { name: "nose" }));
  // 2. face, 3. clothes, 4. hair, 5. accessories (each module may add updaters run every pose)
  P.skinRef = buildSkinRef(P); // clothes take their bone weights from the skin under them (cover.js)
  buildFace(P); buildWardrobe(P); applyCovers(P); buildHair(P); buildAcc(P);
  P.pose = (pose, f = 0) => posePerson(P, pose, f);
  P.gripCache = {};
  return P;
}

// ---------------------------------------------------------------- pose solving
const tmpQ = new THREE.Quaternion();
function worldQ(bone) { bone.updateMatrixWorld(true); const q = new THREE.Quaternion(); bone.getWorldQuaternion(q); return q; }
function worldP(bone) { bone.updateMatrixWorld(true); const v = new THREE.Vector3(); bone.getWorldPosition(v); return [v.x, v.y, v.z]; }
function setWorldQ(bone, qw) { const pq = worldQ(bone.parent); bone.quaternion.copy(pq.invert().multiply(qw)); bone.updateMatrixWorld(true); }
const perp = (v, d) => { const p = V.sub(v, V.mul(d, V.dot(v, d))); return V.len(p) > 1e-4 ? V.norm(p) : null; };
const rotYPR = (o) => qYPR(o?.twist || 0, -(o?.pitch || 0), o?.roll || 0); // body pitch + = bend FORWARD (qYPR pitch + tilts the front up)

export function posePerson(Pn, P, f) {
  const { skel, M } = Pn, B = skel.bones, rest = skel.rest, yaw = P.yaw || 0;
  // root + spine chain (FK). pitch + = bend forward, roll + = lean to the right, twist + = turn to the right
  B.pelvis.position.set(...P.root);
  const qYaw = qYPR(yaw, 0, 0); if (P.pelvisQ) B.pelvis.quaternion.copy(P.pelvisQ); else B.pelvis.quaternion.copy(qYaw.clone().multiply(rotYPR(P.pelvis))); // pelvisQ: lying / any whole-body orientation
  const sp = P.spine || {}, br = Math.sin((f + Pn.C.seed * 7) * (P.breathRate ?? 0.21)) * (P.breath ?? 1) * 0.6; // breathRate rad / frame: awake ~0.21, asleep ~0.055 (a slow deep breath every ~4 s)
  B.spine.quaternion.copy(qYPR((sp.twist || 0) * 0.45, -(sp.pitch || 0) * 0.5, (sp.roll || 0) * 0.5));
  B.chest.quaternion.copy(qYPR((sp.twist || 0) * 0.55, -(sp.pitch || 0) * 0.5 - br, (sp.roll || 0) * 0.5));
  // neck + head, with look-at split 35 / 65 between them
  let nk = Object.assign({ pitch: 0, roll: 0, twist: 0 }, P.neck), hd = Object.assign({ pitch: 0, roll: 0, twist: 0 }, P.head);
  B.neck.quaternion.identity(); B.head.quaternion.identity(); Pn.group.updateMatrixWorld(true);
  if (P.look && (P.lookW ?? 1) > 0.001) {
    const hq = worldQ(B.chest), hp = V.add(worldP(B.head), [0, 0, M.rH * 0.4]); const d = V.sub(P.look, hp);
    const inv = hq.clone().invert(); const dl = new THREE.Vector3(...d).applyQuaternion(inv); // in chest space (rest: +y front)
    let ty = Math.atan2(dl.x, dl.y) / D2R, tp = -Math.atan2(dl.z, Math.hypot(dl.x, dl.y)) / D2R; ty = clamp(ty, -80, 80); tp = clamp(tp, -40, 55); const w = P.lookW ?? 1;
    nk.twist += ty * 0.35 * w; nk.pitch += tp * 0.35 * w; hd.twist += ty * 0.65 * w; hd.pitch += tp * 0.65 * w;
    Pn.eyeTarget = P.look;
  } else Pn.eyeTarget = null;
  B.neck.quaternion.copy(qYPR(nk.twist, -nk.pitch, nk.roll)); B.head.quaternion.copy(qYPR(hd.twist, -hd.pitch, hd.roll));
  // clavicles (shrug / reach)
  for (const s of ["R", "L"]) { const c = (P.clav && P.clav[s]) || {}; const k = s === "R" ? 1 : -1; B["clav" + s].quaternion.copy(qYPR(-k * (c.fwd || 0), 0, k * -(c.up || 0))); }
  Pn.group.updateMatrixWorld(true);
  // arms
  // legs
  for (const s of ["R", "L"]) solveLeg(Pn, P, s);
  Pn.group.updateMatrixWorld(true);
  for (const s of ["R", "L"]) solveArm(Pn, P, s, f);
  Pn.group.updateMatrixWorld(true);
  // hands: finger poses (grip results are already in P.hands[s] as finger curls)
  for (const s of ["R", "L"]) { const h = (P.hands && P.hands[s]) || "relaxed"; const hp = typeof h === "string" ? HANDPOSE[h] || HANDPOSE.relaxed : h; applyHand(skel, s, hp); }
  Pn.group.updateMatrixWorld(true);
  if (!P.noUpd) for (const u of Pn.updaters) u(P, f); // noUpd: a quick skeleton-only pass (the world reads hands / head from it)
  Pn.lastPose = P; Pn.lastF = f;
}
// body colliders for the arms: the legs (thigh + shin capsules, clothes included) and the torso (its own sections, in pelvis space)
function legCaps(Pn) { const B = Pn.skel.bones, M = Pn.M, e = (Pn.legOuter || 0) + 0.4, out = [];
  for (const s of ["R", "L"]) { const h = worldP(B["thigh" + s]), k = worldP(B["shin" + s]), a = worldP(B["foot" + s]); out.push([h, k, legRadius(M, 0.1) + e], [k, a, legRadius(M, 0.6) + e]); } return out; }
function torsoLocal(Pn, p) { const B = Pn.skel.bones; B.pelvis.updateMatrixWorld(true); const rp = Pn.skel.rest.pelvis; const m = B.pelvis.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(-rp[0], -rp[1], -rp[2])); return { l: new THREE.Vector3(...p).applyMatrix4(m.clone().invert()), m }; }
function bodyHit(Pn, p, r) { const M = Pn.M, H = M.H;
  for (const [a, b, rr] of legCaps(Pn)) { const ab = V.sub(b, a), u = clamp(V.dot(V.sub(p, a), ab) / V.dot(ab, ab)), c = V.add(a, V.mul(ab, u)); if (V.dist(p, c) < rr + r) return true; }
  const { l } = torsoLocal(Pn, p); if (l.z < 0.47 * H || l.z > 0.8 * H) return false; const q = torsoAt(M, l.z), dy = l.y - q.cy, a = Math.atan2(l.x, dy) / D2R, tp = torsoPoint(M, l.z, a, (Pn.neckEase || 0) * 0.8 + r), rt = Math.hypot(tp[0], tp[1] - q.cy); return Math.hypot(l.x, dy) < rt; }
function bodyPush(Pn, p, r) { const M = Pn.M, H = M.H;
  for (const [a, b, rr] of legCaps(Pn)) { const ab = V.sub(b, a), u = clamp(V.dot(V.sub(p, a), ab) / V.dot(ab, ab)), c = V.add(a, V.mul(ab, u)), d = V.sub(p, c), dl = V.len(d); if (dl < rr + r && dl > 1e-3) p = V.add(c, V.mul(d, (rr + r) / dl)); }
  const { l, m } = torsoLocal(Pn, p); if (l.z < 0.47 * H || l.z > 0.8 * H) return p; const q = torsoAt(M, l.z), dy = l.y - q.cy, a = Math.atan2(l.x, dy) / D2R, tp = torsoPoint(M, l.z, a, (Pn.neckEase || 0) * 0.8 + r), rt = Math.hypot(tp[0], tp[1] - q.cy), rr = Math.hypot(l.x, dy);
  if (rr >= rt || rr < 1e-3) return p; l.x *= rt / rr; l.y = q.cy + dy * rt / rr; l.applyMatrix4(m); return [l.x, l.y, l.z]; }
export { bodyHit, bodyPush };
// the smallest outward angle at which a hanging arm (sleeve included) clears the torso and its clothes - heavy bodies and coats
// hold the arms further out, so a hand or sleeve never sinks into the body
function hangSide(Pn) {
  if (Pn._hang != null) return Pn._hang; const { M, skel } = Pn, H = M.H, rest = skel.rest, ease = (Pn.neckEase || 0) * 0.8, sl = Pn.neckEase ? 0.6 : 0.2;
  const inside = (p, r) => { const z = clamp(p[2], 0.47 * H, 0.8 * H), q = torsoAt(M, z), dy = p[1] - q.cy, a = Math.atan2(p[0], dy) / D2R, tp = torsoPoint(M, z, a, ease + r), rt = Math.hypot(tp[0], tp[1] - q.cy); return Math.hypot(p[0], dy) < rt; };
  let side = 4;
  for (; side < 16; side += 1) { const sh = rest.upArmR, d = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(1, 0, 0), 4 * D2R).applyAxisAngle(new THREE.Vector3(0, 1, 0), -side * D2R);
    let ok = true; for (let i = 3; i <= 8 && ok; i++) { const t = i / 10, L = t * (M.upArm + M.foreArm * 0.95), p = [sh[0] + d.x * L, sh[1] + d.y * L + Math.max(0, L - M.upArm) * 0.24, sh[2] + d.z * L]; if (inside(p, armRadius(M, t) + sl)) ok = false; }
    if (ok) break; }
  return (Pn._hang = side + 1);
}
function solveArm(Pn, P, s, f) {
  const { skel, M } = Pn, B = skel.bones, rest = skel.rest, k = s === "R" ? 1 : -1, A = (P.arms && P.arms[s]) || {};
  const sh = worldP(B["upArm" + s]), qc = worldQ(B["clav" + s]);
  const yaw = P.yaw || 0, fw = fwdOf(yaw), rt = rightOf(yaw);
  let wrist = A.wrist, pole = A.pole, pocketQ = null;
  if (A.pocket) { // hand in a pocket: the coat's hip pocket (or a trouser side pocket): the wrist at the opening, the hand down inside it
    const po = typeof A.pocket === "object" ? A.pocket : {}, depth = po.depth ?? 1, H = M.H;
    const pk = (Pn.coat && Pn.coat.pockets.find((q) => q.side === s)) || { phi: k * 62, top: 0.535 * H, ease: (Pn.hipOuter || 2) + 0.2 };
    B.pelvis.updateMatrixWorld(true); const rp = rest.pelvis, Mp = B.pelvis.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(-rp[0], -rp[1], -rp[2]));
    const Wp = (p) => { const v = new THREE.Vector3(...p).applyMatrix4(Mp); return [v.x, v.y, v.z]; }, Wd = (d) => { const v = new THREE.Vector3(...d).transformDirection(Mp); return [v.x, v.y, v.z]; };
    // an untucked shirt over a trouser pocket: the hand slips in under its hem (the forearm stays outside the shirt)
    const under = !(Pn.coat && Pn.coat.pockets.length) && Pn.topHem != null && Pn.topHem < pk.top + 0.01 * H;
    const zW = under ? Pn.topHem - 0.008 * H - depth * 0.025 * H : pk.top + 0.018 * H - depth * 0.04 * H, zR = Math.max(zW, 0.5 * H);
    let eW = under ? (Pn.hipOuter || 2) - 0.2 : pk.ease - 0.9, phW = pk.phi, wr, out;
    // the arm must reach round the body (a big belly, a heavy coat): move the hand out and to the side until the elbow and forearm clear it
    // a trouser pocket under a shirt hem: the hand goes down into the front-side of the thigh (inside the trouser leg)
    const lp = legPts(M, rest, s), thighAt = (z) => { const t = clamp((lp[0][2] - z) / (lp[0][2] - lp[1][2])); return { c: V.lerp(lp[0], lp[1], t), t: t * 0.5 }; };
    for (let it = 0; it < 10; it++) { let tp = torsoPoint(M, zR, phW, eW);
      if (under) { const th = thighAt(zW), a = (Math.abs(phW) - 62 + 48) * D2R, d = [k * Math.sin(a), Math.cos(a), 0]; tp = V.add(th.c, V.mul(d, legRadius(M, th.t) + (Pn.legOuter || 1) - 0.6 + (eW - ((Pn.hipOuter || 2) - 0.2)))); }
      wr = [tp[0], tp[1], zW]; const q = torsoAt(M, zR); out = V.norm([wr[0], wr[1] - q.cy, 0]);
      const w0 = Wp(wr), pl = V.norm(V.add(Wd(out), V.add(Wd([0, -0.6, 0]), [0, 0, -0.2]))), r0 = ik2(sh, w0, M.upArm, M.foreArm, pl);
      const hit = [r0.mid, V.lerp(sh, r0.mid, 0.6), V.lerp(r0.mid, r0.end, 0.5)].some((p) => bodyHit(Pn, p, armRadius(M, 0.5) * 0.7)); if (!hit) break; if (Math.abs(phW) < 84) phW += k * 4; else eW += 1; }
    wrist = Wp(wr); pole = V.norm(V.add(Wd(V.mul(out, 1)), V.add(Wd([0, -0.6, 0]), [0, 0, -0.2]))); // elbow out and back
    const HF = handRestFrame(rest, s), fing = Wd(V.norm(V.add([0, 0, -1], V.mul(out, -0.12)))), palm = Wd(V.mul(out, -1));
    pocketQ = frameQ(V.norm(fing), V.norm(palm)).multiply(frameQ(HF.a, HF.n).invert()); }
  if (!wrist) { // FK-ish default: arm hangs with a little bend (relaxed), or fk { fwd, side, elbow } in degrees
    const fk = A.fk || { fwd: 4, side: hangSide(Pn), elbow: 14 };
    const qb = worldQ(B.chest);
    const down = new THREE.Vector3(0, 0, -1), fwdL = new THREE.Vector3(0, 1, 0);
    const fwdW = fwdL.clone().applyQuaternion(qb);
    const solve = (side) => { // upper arm: down, rotated forward by fwd and out by side (chest space); forearm bends forward by `elbow`
      const ua = down.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), (fk.fwd || 0) * D2R).applyAxisAngle(new THREE.Vector3(0, 1, 0), -k * side * D2R).applyQuaternion(qb);
      const uav = [ua.x, ua.y, ua.z], elb = V.add(sh, V.mul(uav, M.upArm)); const n = perp([fwdW.x, fwdW.y, fwdW.z], uav) || fw;
      const e = (fk.elbow ?? 14) * D2R; const fa = V.add(V.mul(uav, Math.cos(e)), V.mul(n, Math.sin(e)));
      return { elb, fa, n, wrist: V.add(elb, V.mul(fa, M.foreArm)) }; };
    // never through the body or the legs: swing the arm out (a little at a time) until the forearm and hand are clear
    let side = fk.side || 0, sol = solve(side);
    if (!fk.free) for (let i = 0; i < 16; i++) { const pts = [V.lerp(sol.elb, sol.wrist, 0.5), sol.wrist, V.add(sol.wrist, V.mul(sol.fa, M.hand * 0.5))]; if (!pts.some((p) => bodyHit(Pn, p, M.H * 0.018))) break; side += 2; sol = solve(side); }
    wrist = sol.wrist; pole = V.sub(V.mul(sol.n, -1), [0, 0, 0.2]);
  } else if (!A.free && !A.pocket) { wrist = bodyPush(Pn, wrist, M.H * 0.02); }
  pole = pole || V.norm(V.add(V.mul(fwdOf(yaw), -0.6), V.add(V.mul(rt, k * 0.55), [0, 0, -0.55]))); // elbows point back, out and down
  const r = ik2(sh, wrist, M.upArm, M.foreArm, pole); Pn.reach = Pn.reach || {}; Pn.reach[s] = r.reach ? 0 : r.short;
  // bone rotations: upper arm and forearm, with twist from the anterior hints
  const restUa = V.norm(V.sub(rest["foreArm" + s], rest["upArm" + s])), restFa = V.norm(V.sub(rest["hand" + s], rest["foreArm" + s]));
  const ua = V.norm(V.sub(r.mid, sh)), fa = V.norm(V.sub(r.end, r.mid));
  const ant = perp(fa, ua) || perp(V.mul(pole, -1), ua) || perp(fw, ua);
  setWorldQ(B["upArm" + s], deltaQ(restUa, [0, 1, 0], ua, ant));
  // hand orientation: target quaternion (from a grip) or follow the forearm (relaxed wrist, palm toward the body)
  const HF = handRestFrame(rest, s);
  let qh = A.handQ || pocketQ; let faUp;
  if (qh) { const t = new THREE.Vector3(...HF.t).applyQuaternion(qh); faUp = perp(V.add(V.mul([t.x, t.y, t.z], 0.7), V.mul(ant, 0.3)), fa) || ant; }
  else { faUp = perp(V.add(ant, V.mul(fw, 0.0)), fa) || ant; }
  setWorldQ(B["foreArm" + s], deltaQ(restFa, [0, 1, 0], fa, faUp));
  if (qh) setWorldQ(B["hand" + s], qh); else { const qf = worldQ(B["foreArm" + s]); const bend = A.wristBend || 0; setWorldQ(B["hand" + s], qf.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...V.norm(V.cross(HF.a, HF.n))), bend * D2R))); }
}
function solveLeg(Pn, P, s) {
  const { skel, M } = Pn, B = skel.bones, rest = skel.rest, k = s === "R" ? 1 : -1, Lg = (P.legs && P.legs[s]) || {};
  const hip = worldP(B["thigh" + s]); const yaw = Lg.footYaw ?? (P.yaw || 0), fw = fwdOf(yaw);
  let ankle = Lg.ankle; if (!ankle) { const off = V.sub(rest["foot" + s], rest["thigh" + s]); ankle = V.add(hip, [rightOf(P.yaw || 0)[0] * 0 + 0, 0, off[2]]); ankle = V.add(hip, V.add(V.mul(rightOf(P.yaw || 0), k * 0.4), [0, 0, off[2] + 0.5])); }
  const pole = Lg.pole || V.norm(V.add(fw, [0, 0, 0.05]));
  const r = ik2(hip, ankle, M.zHip - M.zKnee, M.zKnee - M.zAnkle, pole);
  const restTh = V.norm(V.sub(rest["shin" + s], rest["thigh" + s])), restSh = V.norm(V.sub(rest["foot" + s], rest["shin" + s]));
  const th = V.norm(V.sub(r.mid, hip)), sh = V.norm(V.sub(r.end, r.mid));
  const ant = perp(V.mul(sh, -1), th) ? perp(V.sub(V.mul(th, 1), sh), th) : null; // knee points where the shin swings from
  const kneeFwd = perp(pole, th) || perp(fw, th);
  setWorldQ(B["thigh" + s], deltaQ(restTh, [0, 1, 0], th, kneeFwd));
  const shUp = perp(V.mul(kneeFwd, 1), sh) || perp(fw, sh); setWorldQ(B["shin" + s], deltaQ(restSh, [0, 1, 0], sh, shUp));
  // foot: flat on its yaw, pitched by footPitch (+ toes up / heel down), toe bend at the ball
  const fq = Lg.footQ || qYPR(yaw, Lg.pitch || 0, 0); setWorldQ(B["foot" + s], fq);
  B["toe" + s].quaternion.copy(qYPR(0, Lg.toe || 0, 0));
  Pn.ankle = Pn.ankle || {}; Pn.ankle[s] = r.end;
}

// ---------------------------------------------------------------- grips: where the hand goes to hold an object
// returns { handQ (world), wrist (world), curls (finger pose) } for an object at world matrix Mobj with grip g
export function gripPose(Pn, s, gripKey, g, Mobj) {
  const { skel, L, M } = Pn; const key = s + ":" + gripKey;
  let cache = Pn.gripCache[key];
  if (!cache) { const m = restToObj(skel, s, L, g); const prim = primToHandRest(g.prim, m); const curls = solveGrip(skel, s, L, M, prim, g.style); cache = Pn.gripCache[key] = { m, curls }; }
  // hand rest -> world = Mobj * restToObj
  const Mw = new THREE.Matrix4().multiplyMatrices(Mobj, cache.m); const q = new THREE.Quaternion(); const p = new THREE.Vector3(); const sc = new THREE.Vector3(); Mw.decompose(p, q, sc);
  const wr = new THREE.Vector3(...skel.rest["hand" + s]).applyMatrix4(Mw);
  return { handQ: q, wrist: [wr.x, wr.y, wr.z], curls: cache.curls, Mw };
}
// the object's world matrix when it is held by hand s of a posed person with grip g (object follows the hand exactly)
export function heldMatrix(Pn, s, gripKey, g) {
  const { skel, L } = Pn; const key = s + ":" + gripKey; let cache = Pn.gripCache[key];
  if (!cache) { const m = restToObj(skel, s, L, g); const prim = primToHandRest(g.prim, m); cache = Pn.gripCache[key] = { m, curls: solveGrip(skel, s, L, Pn.M, prim, g.style) }; }
  const hb = skel.bones["hand" + s]; hb.updateMatrixWorld(true);
  // bone world matrix maps rest-relative geometry: world = boneWorld * boneInverse * rest. The hand rest frame -> world:
  const restInv = new THREE.Matrix4().makeTranslation(-skel.rest["hand" + s][0], -skel.rest["hand" + s][1], -skel.rest["hand" + s][2]);
  const handRestToWorld = new THREE.Matrix4().multiplyMatrices(hb.matrixWorld, restInv);
  // object space -> hand rest space is inverse(cache.m); object -> world = handRestToWorld * inverse(m)
  return new THREE.Matrix4().multiplyMatrices(handRestToWorld, cache.m.clone().invert());
}
