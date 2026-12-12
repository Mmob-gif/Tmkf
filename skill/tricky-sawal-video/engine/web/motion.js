// motion.js - how people MOVE: base body motion (stand, walk, run, turn, sit down, stand up, squat, kneel, lie) and upper-body
// actions (reach, pick up, put down, give / take, phone to the ear, look at a phone, knock, open a door, pour, apply paste,
// tie / untie a bandage, hand to mouth, scratch head, wipe tears, point, wave, namaste, shrug, cross arms, hands on hips, peek...).
// Real-world rules built in:
//  * feet are PLANTED while they carry weight: a walk places footsteps on the floor and the body travels over them (no sliding),
//    the trailing foot lifts, swings and lands ahead; starts and stops ease in and out; the last step brings the feet together.
//  * the pelvis can never be higher than the legs can reach; it bobs a little with each step; arms swing against the legs.
//  * turning in place is done with small steps, not by spinning on the spot.
//  * to sit, a person walks to the front of the seat, turns their back to it, bends forward as the hips go down onto the seat,
//    then straightens; standing up leans forward first, then rises. Feet stay on the floor in front of the seat.
//  * a hand that reaches lower than the hips makes the body bend and the knees give (squat / hip hinge), never a stretched arm.
//  * eyes lead: the head turns to what the hand is about to touch, just before the hand moves.
// Times are frames at 30 fps. Distances are cm.

const STEP = (C, speed) => clamp(0.4 * C.M.H * Math.pow(speed / 120, 0.45), 0.22 * C.M.H, 0.62 * C.M.H);
// a path (list of floor points [x, y]) as an arc-length function
function PATH(pts) {
  const segs = []; let tot = 0; for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); segs.push([tot, l]); tot += l; }
  const at = (s) => { s = clamp(s, 0, tot); for (let i = 0; i < segs.length; i++) { const [a, l] = segs[i]; if (s <= a + l || i === segs.length - 1) { const t = l ? (s - a) / l : 0; return [L(pts[i][0], pts[i + 1][0], t), L(pts[i][1], pts[i + 1][1], t)]; } } return pts[pts.length - 1].slice(); };
  // smoothed heading: chord over +-30 cm (corners turn gradually, as people do)
  const yaw = (s) => { const a = at(Math.max(0, Math.min(tot - 1, s - 30))), b = at(Math.min(tot, Math.max(1, s + 30))); return yawTo([a[0], a[1]], [b[0], b[1]]); };
  return { len: tot, at, yaw, pts };
}
// trapezoid speed profile: distance covered tt seconds after the start; T = total seconds
function travel(len, v, tt) { const a = Math.min(0.45, len / v / 2 + 0.01), T = len / v + a, vm = len / (T - a); if (tt <= 0) return 0; if (tt >= T) return len;
  if (tt < a) return vm * tt * tt / (2 * a); if (tt > T - a) return len - vm * (T - tt) * (T - tt) / (2 * a); return vm * (a / 2 + (tt - a)); }
const travelTime = (len, v) => len / v + Math.min(0.45, len / v / 2 + 0.01);

// ---------------------------------------------------------------- base motions -> pose P
// stand: idle breathing, a slow weight shift, arms hang naturally
function poseStand(C, pos, yaw, f, o = {}) {
  const P = standPose(C, pos, yaw);
  const br = Math.sin(f * 0.07 + C.seed) , sway = Math.sin(f * 0.021 + C.seed * 2);
  P.root = V3.add(P.root, V3.add(V3.mul(rightOf(yaw), sway * 0.6), [0, 0, br * 0.15]));
  P.spine = { bend: (o.bend ?? (C.M.elder ? 6 : 1)) + br * 0.6, side: sway * 0.8, twist: 0 };
  P.arms.R = { fk: { fwd: 3 + br * 1.2, side: 6, elbow: 11 + br } }; P.arms.L = { fk: { fwd: 3 - br * 1.2, side: 6, elbow: 11 - br } };
  if (C.M.elder) P.neck = { bend: 6 };
  return P;
}
// walk along a PATH: s = distance done, speed (cm/s) for stride and bob; o.face = keep this yaw (step backwards / sideways)
function poseWalk(C, path, s, speed, f, o = {}) {
  const M = C.M, S = o.stride || STEP(C, speed), len = path.len, run = speed > 260;
  const yawP = path.yaw(s), yaw = o.face ?? yawP;
  const plant = (k) => Math.max(0, Math.min(len, k * S)); // plant k: L if even, R if odd
  const foot = (side) => { // side 0 = L, 1 = R
    let kPrev = side, kNext; // L plants 0, 2S, 4S ... R plants (0) S, 3S ...
    if (side === 1) { kPrev = -1; } // the right foot starts at 0 too
    while (true) { const kn = kPrev + 2; if (kn * S - 0.4 * S <= s && plant(kn) > plant(Math.max(kPrev, 0)) - 1e-6 && kn * S <= len + 2 * S) kPrev = kn; else break; }
    kNext = kPrev + 2; const dPrev = plant(Math.max(kPrev, 0)), dNext = plant(kNext);
    let w0 = Math.max(kPrev, 0) * S + 0.8 * S, w1 = Math.min(kNext * S - 0.4 * S, len); if (side === 1 && kPrev === -1) w0 = 0.0; if (w1 <= w0 + 1) w0 = w1 - Math.min(0.25 * S, Math.max(1, w1));
    let u = dNext - dPrev < 0.5 ? 0 : clamp((s - w0) / Math.max(1, w1 - w0)); u = sm(u);
    const d = L(dPrev, dNext, u), pp = path.at(d), fy = o.face ?? path.yaw(d), sx = side ? 1 : -1;
    const p = V3.add([pp[0], pp[1], M.ankleZ], V3.mul(rightOf(fy), sx * M.hipX * 1.02));
    const lift = Math.sin(Math.PI * u) * (run ? 0.12 : 0.06) * M.H * (dNext - dPrev > 1 ? 1 : 0);
    return { p: V3.add(p, [0, 0, lift]), yaw: fy + sx * 5, pitch: Math.sin(Math.PI * u) * 14 - (u > 0.85 ? (u - 0.85) * 40 : 0), u, d };
  };
  const fl = foot(0), fr = foot(1), c = path.at(s);
  const ph = (s / S) * Math.PI; // one step = half a cycle
  const bob = (run ? 0.022 : 0.011) * M.H * (0.5 - 0.5 * Math.cos(2 * ph));
  const fwd = fwdOf(yaw);
  let root = [c[0], c[1], M.pelvisZ - (run ? 0.03 : 0.012) * M.H - bob * 0.6];
  // the pelvis can never be higher than both legs reach
  for (const ft of [fl, fr]) { const side = ft === fr ? 1 : -1, hip = V3.add(root, V3.mul(rightOf(yaw), side * M.hipX)); const hd = Math.hypot(ft.p[0] - hip[0], ft.p[1] - hip[1]), Lg = M.thigh + M.shin - 0.8; const zMax = ft.p[2] + Math.sqrt(Math.max(1, Lg * Lg - hd * hd)) + (M.pelvisZ - M.hipZ); if (root[2] > zMax) root[2] = zMax; }
  const diff = V3.dot(V3.sub(fl.p, fr.p), fwd) / S; // + when the left foot is ahead
  const sw = clamp(diff, -1.2, 1.2), elb = run ? 80 : 14 + Math.abs(sw) * 10;
  const P = { root, yaw, spine: { bend: (run ? 10 : 3) + (o.bend || 0) + (C.M.elder ? 6 : 0), twist: -sw * (run ? 8 : 4), side: 0 }, bend: 0,
    arms: { R: { fk: { fwd: sw * (run ? 40 : 22) * (o.armSwing ?? 1), side: 7, elbow: elb + Math.max(0, sw) * 18 } }, L: { fk: { fwd: -sw * (run ? 40 : 22) * (o.armSwing ?? 1), side: 7, elbow: elb + Math.max(0, -sw) * 18 } } },
    legs: { L: { ik: fl.p, foot: { yaw: fl.yaw, pitch: fl.pitch } }, R: { ik: fr.p, foot: { yaw: fr.yaw, pitch: fr.pitch } } }, face: {} };
  P.root = V3.add(P.root, V3.mul(rightOf(yaw), -sw * 0.8));
  if (C.M.elder) P.neck = { bend: 8 };
  return P;
}
// turn in place from yaw a to b with two small steps
function poseTurn(C, pos, a, b, u, f) {
  const M = C.M, y = lerpAng(a, b, sm(u)), P = poseStand(C, pos, y, f);
  for (const [side, t0] of [["L", 0], ["R", 0.45]]) { const v = sm(clamp((u - t0) / 0.55)), fy = lerpAng(a, b, v), sx = side === "R" ? 1 : -1;
    const p = V3.add([pos[0], pos[1], M.ankleZ], V3.mul(rightOf(fy), sx * M.hipX * 1.05)); P.legs[side] = { ik: V3.add(p, [0, 0, Math.sin(Math.PI * v) * 0.04 * M.H]), foot: { yaw: fy + sx * 6 } }; }
  return P;
}
// sitting on a seat anchor (world point on the seat surface, facing yaw). u: 0 standing in front of the seat -> 1 seated.
function seatGeom(C, seatP, yaw) { const M = C.M, fw = fwdOf(yaw), feetAt = V3.add([seatP[0], seatP[1], 0], V3.mul(fw, M.thigh * 0.9 + 4));
  const rootSeat = V3.add(seatP, V3.add(V3.mul(fw, -2), [0, 0, M.rTH[0] * 0.72 + (M.pelvisZ - M.hipZ)])); return { fw, feetAt, rootSeat }; }
function poseSit(C, seatP, yaw, u, f, o = {}) {
  const M = C.M, G = seatGeom(C, seatP, yaw), stand = V3.add(G.feetAt, [0, 0, 0]);
  const rootStand = [stand[0] - G.fw[0] * 4, stand[1] - G.fw[1] * 4, M.pelvisZ - 0.6];
  const e = sm(u), arc = Math.sin(Math.PI * clamp(u * 1.1));
  const root = V3.add(V3.lerp(rootStand, G.rootSeat, e), [0, 0, -arc * 3]);
  const P = poseStand(C, [stand[0], stand[1]], yaw, f);
  P.root = root; P.yaw = yaw;
  P.spine = { bend: arc * (o.lean ?? 32) + (u >= 1 ? (o.slouch ?? 4) : 0) + (M.elder ? 5 : 0), side: 0, twist: 0 };
  for (const s of ["R", "L"]) { const sx = s === "R" ? 1 : -1; const ft = V3.add(V3.add(G.feetAt, V3.mul(rightOf(yaw), sx * M.hipX * (o.knees ?? 1.15))), [0, 0, M.ankleZ]);
    P.legs[s] = { ik: ft, pole: V3.add(fwdOf(yaw), [0, 0, 0.6]), foot: { yaw: yaw + sx * 8 } }; }
  // hands: brace on the thighs while going down, then rest on the thighs / knees
  const knee = (s) => { const sx = s === "R" ? 1 : -1; return V3.add(V3.add(G.rootSeat, V3.mul(G.fw, M.thigh * 0.72)), V3.add(V3.mul(rightOf(yaw), sx * M.hipX * 1.25), [0, 0, M.rTH[1] - (M.pelvisZ - M.hipZ) + 3])); };
  const hw = clamp(u * 1.4);
  if (o.hands !== false) for (const s of ["R", "L"]) { const sx = s === "R" ? 1 : -1; const k = knee(s); const tgt = V3.add(k, V3.mul(G.fw, -6)); P.arms[s] = { ik: V3.lerp(V3.add(P.root, V3.add(V3.mul(rightOf(yaw), sx * M.shX * 1.3), [0, 0, -M.H * 0.08])), tgt, hw), pole: V3.add(V3.mul(rightOf(yaw), sx), [0, -0.6, 0]), hand: { pose: "relax", palm: [0, 0, -1], fwd: V3.add(G.fw, [sx * 0.15, 0, -0.2]) } }; }
  return P;
}
// squat / crouch at pos (feet planted, knees forward, hips back and down); u 0..1
function poseSquat(C, pos, yaw, u, f, depth = 1) {
  const M = C.M, P = poseStand(C, pos, yaw, f), e = sm(u) * depth;
  P.root = V3.add(P.root, V3.add(V3.mul(fwdOf(yaw), -0.08 * M.H * e), [0, 0, -0.26 * M.H * e]));
  P.spine = { bend: 25 * e + 2, side: 0, twist: 0 };
  for (const s of ["R", "L"]) P.legs[s].pole = V3.add(fwdOf(yaw), V3.mul(rightOf(yaw), (s === "R" ? 1 : -1) * 0.35));
  return P;
}
// kneel on one knee (side "R" | "L" knee down)
function poseKneel(C, pos, yaw, u, f, side = "R") {
  const M = C.M, P = poseStand(C, pos, yaw, f), e = sm(u), fw = fwdOf(yaw), sx = side === "R" ? 1 : -1;
  P.root = V3.add(P.root, [0, 0, -(M.pelvisZ - (M.shin + M.rTH[1] + (M.pelvisZ - M.hipZ))) * e]);
  P.legs[side] = { ik: V3.add(V3.add([pos[0], pos[1], M.ankleZ * (1 - e) + 4 * e], V3.mul(fw, -M.shin * 0.95 * e)), V3.mul(rightOf(yaw), sx * M.hipX)), pole: V3.add(fw, [0, 0, -1]), foot: { yaw, pitch: -70 * e } };
  const o = side === "R" ? "L" : "R"; P.legs[o] = { ik: V3.add(V3.add([pos[0], pos[1], M.ankleZ], V3.mul(fw, M.thigh * 0.9 * e)), V3.mul(rightOf(yaw), -sx * M.hipX)), pole: fw, foot: { yaw } };
  P.spine.bend = 4 * e;
  return P;
}

// ---------------------------------------------------------------- upper-body actions
// Each action kind: (C, A, f, ctx) -> { w (0..1 blend), arms: {R|L: {ik, pole, hand}}, spine, head, look, face, root (offset), pelvisDrop }
// A = { kind, f0, dur, hand, prop, target, ... } (absolute frames). ctx = { base: solved base skeleton, world } (scene.js fills it).
const env3 = (f, f0, dur, i = 8, o = 8) => (f < f0 || f > f0 + dur ? 0 : Math.min(sm(clamp((f - f0) / i)), sm(clamp((f0 + dur - f) / o))));
const sideX = (s) => (s === "R" ? 1 : -1);
const ACTIONS = {};
const ACT = (name, fn) => { ACTIONS[name] = fn; };
// helpers on a solved skeleton
const headPt = (S, v) => V3.add(S.F.head.t, T3.mv(S.F.head.R, v));
const bodyPt = (S, v) => V3.add(S.F.chest.t, T3.mv(S.F.chest.R, v));
// reach: hand to a world point; low targets make the body bend and squat. A.target: [x,y,z] | (f, ctx) => [x,y,z]
ACT("reach", (C, A, f, ctx) => {
  const S = ctx.base, k = A.hand || "R", w = env3(f, A.f0, A.dur, A.in ?? 10, A.out ?? 10), tg = typeof A.target === "function" ? A.target(f, ctx) : A.target;
  const out = { w, arms: { [k]: { ik: tg, pole: A.pole, hand: { pose: A.pose || "open", palm: A.palm, fwd: A.fwd } } }, look: A.look === false ? null : tg };
  lowReach(C, S, tg, w, out); return out;
});
// how much a reach below the waist (or too far) bends the back and drops the hips
function lowReach(C, S, tg, w, out) {
  const M = C.M, sh = S.J.shR, hip = S.J.pelvis, dz = hip[2] - tg[2], far = Math.max(0, V3.dist2(tg, hip) - M.ua * 0.6);
  if (dz > -10 || far > M.ua) { const need = clamp((dz + 10) / (M.pelvisZ * 0.9)), reachOut = clamp(far / (M.ua + M.fa));
    out.spine = { bend: (need * 55 + reachOut * 25) * w }; out.pelvisDrop = need > 0.45 ? (need - 0.45) * 0.45 * M.H * w : 0; }
  void sh;
}
// pick up a prop: reach its grip, the hand closes, then lift it to a carry point in front of the body (A.to: "chest" | "side" | [x,y,z])
ACT("pickup", (C, A, f, ctx) => {
  const S = ctx.base, k = A.hand || "R", M = C.M, t = clamp((f - A.f0) / A.dur), grabT = A.grab ?? 0.5;
  const from = A.from || ctx.propGrip(A.prop, A.f0), carry = A.to === "side" ? bodyPt(S, [sideX(k) * M.shX * 1.2, 0.05 * M.H, -0.32 * M.H]) : Array.isArray(A.to) ? A.to : bodyPt(S, [sideX(k) * 0.06 * M.H, 0.2 * M.H, -0.12 * M.H]);
  const u1 = sm(clamp(t / grabT)), u2 = sm(clamp((t - grabT - 0.08) / (1 - grabT - 0.08)));
  const tg = t < grabT + 0.08 ? from : V3.lerp(from, carry, u2), w = A.hold ? (t > 0 ? 1 : 0) : env3(f, A.f0, A.dur + (A.keep ?? 0), 8, 10);
  const pose = t < grabT * 0.7 ? "open" : A.pose || "grip";
  let hand = { pose, palm: A.palm, fwd: A.fwd }; const pk = ctx.W && ctx.W.objs[A.prop] && ctx.W.objs[A.prop].kind;
  let tgt = tg; if (pk && isRod(pk) && !A.palm) { const yw = yawTo(S.J.chest, from); hand = Object.assign(rodHand(yw, k), { pose }); tgt = V3.sub(tg, V3.add(V3.mul(hand.fwd, C.M.H * 0.032), V3.mul(hand.palm, C.M.H * 0.02))); }
  const out = { w: Math.max(w, A.hold ? u1 : 0), arms: { [k]: { ik: V3.lerp(S.J["wr" + k], tgt, t < grabT ? u1 : 1), hand } }, look: t < grabT + 0.1 ? from : null };
  lowReach(C, S, tg, t < grabT + 0.25 ? 1 : 1 - u2, out); return out;
});
// put a held prop down at a world point (A.at) or on a surface anchor; the hand opens after contact and goes back
ACT("putdown", (C, A, f, ctx) => {
  const S = ctx.base, k = A.hand || "R", t = clamp((f - A.f0) / A.dur), relT = A.release ?? 0.55, to = A.at;
  const u1 = sm(clamp(t / relT)), u2 = sm(clamp((t - relT - 0.05) / (1 - relT - 0.05)));
  const tg = to, out = { w: t < relT ? 1 : 1 - u2, arms: { [k]: { ik: V3.lerp(S.J["wr" + k], tg, t < relT ? u1 : 1), hand: { pose: t < relT ? "grip" : "open" } } }, look: to };
  out.w = Math.max(out.w, 0); lowReach(C, S, tg, out.w, out); if (f < A.f0) out.w = 0; return out;
});
// hold a prop in front (A.at: "chest" default, "waist", "side", "up") for the whole window
ACT("hold", (C, A, f, ctx) => { const S = ctx.base, k = A.hand || "R", M = C.M, w = A.hard ? 1 : env3(f, A.f0, A.dur, A.in ?? 8, A.out ?? 8);
  const at = A.at === "side" ? bodyPt(S, [sideX(k) * M.shX * 1.15, 0.03 * M.H, -0.36 * M.H]) : A.at === "waist" ? bodyPt(S, [sideX(k) * 0.08 * M.H, 0.17 * M.H, -0.2 * M.H]) : A.at === "up" ? bodyPt(S, [sideX(k) * 0.12 * M.H, 0.2 * M.H, 0.1 * M.H]) : Array.isArray(A.at) ? A.at : bodyPt(S, [sideX(k) * 0.07 * M.H, 0.2 * M.H, -0.1 * M.H]);
  return { w, arms: { [k]: { ik: at, hand: { pose: A.pose || "grip", palm: A.palm, fwd: A.fwd } } } }; });
// look at a phone held in the hand: hand in front of the chest, palm (and screen) towards the eyes
ACT("phoneLook", (C, A, f, ctx) => { const S = ctx.base, k = A.hand || "R", M = C.M, w = env3(f, A.f0, A.dur, A.in ?? 10, A.out ?? 10);
  const eye = headPt(S, [0, M.r * 0.9, 0]), yw = S.P.yaw || 0, at = V3.add(eye, V3.add(V3.mul(fwdOf(yw), 0.17 * M.H), V3.add(V3.mul(rightOf(yw), sideX(k) * 0.03 * M.H), [0, 0, -0.15 * M.H]))); // a phone is read ~28 cm in front of the eyes and ~24 cm below them (never down at the lap)
  const palm = V3.norm(V3.sub(eye, at)), fwd = V3.norm(V3.add(V3.cross(palm, rightOf(S.P.yaw)), [0, 0, 0.0])); const fw2 = V3.norm(V3.sub([0, 0, 1], V3.mul(palm, palm[2])));
  const tap = A.tap ? Math.max(0, Math.sin((f - A.f0) * 0.6)) : 0; void fwd;
  return { w, arms: { [k]: { ik: at, hand: { pose: "phone", palm, fwd: fw2, curl: 1 - tap * 0.2 } } }, look: V3.add(at, [0, 0, 2]), head: { bend: 8 * w } }; });
// phone to the ear: the hand brings the phone up the side of the face (screen against the cheek), elbow out and down
ACT("phoneEar", (C, A, f, ctx) => { const S = ctx.base, k = A.hand || "R", M = C.M, r = M.r, sx = sideX(k), w = env3(f, A.f0, A.dur, A.in ?? 12, A.out ?? 12);
  const Fh = S.F.head, side = T3.mv(Fh.R, [sx, 0, 0]), up = T3.mv(Fh.R, [0, 0, 1]), fwd = T3.mv(Fh.R, [0, 1, 0]);
  const wr = V3.add(Fh.t, V3.add(V3.mul(side, r * 1.08 + 2.2), V3.add(V3.mul(fwd, r * 0.55), V3.mul(up, -r * 1.25))));
  const fingers = V3.norm(V3.add(up, V3.mul(fwd, -0.35))), palm = V3.mul(side, -1);
  return { w, arms: { [k]: { ik: wr, pole: V3.add(V3.mul(side, 1), [0, 0, -1.2]), hand: { pose: "phone", palm, fwd: fingers } } }, head: { side: -sx * 6 * w } }; });
// knock on a door: fist to the door surface 3 times (A.at = world point on the door, A.count)
ACT("knock", (C, A, f, ctx) => { const S = ctx.base, k = A.hand || "R", w = env3(f, A.f0, A.dur, 8, 10), n = A.count || 3, per = A.per || 7;
  const tt = f - A.f0 - 8, hit = tt >= 0 && tt < n * per ? Math.abs(Math.sin((tt / per) * Math.PI)) : 1, dir = V3.norm(V3.sub(A.at, S.J.chest)), tg = V3.sub(A.at, V3.mul(dir, 3 + 9 * hit));
  return { w, arms: { [k]: { ik: tg, hand: { pose: "knock", palm: [0, 0, -1], fwd: [0, 0, 1] } } }, look: A.at }; });
// pour: hold a container above the target and tilt it (A.target = where the liquid lands). The liquid itself: FX.pour (scene.js).
ACT("pour", (C, A, f, ctx) => { const S = ctx.base, k = A.hand || "R", sx = sideX(k), w = env3(f, A.f0, A.dur, 12, 12), t = clamp((f - A.f0) / A.dur);
  // the bottle is brought over the target, then tipped past horizontal (liquid only flows once the neck points down), then righted
  const tilt = sm(clamp((t - 0.12) / 0.22)) * (A.tilt ?? 125) * (t > 0.85 ? 1 - sm((t - 0.85) / 0.15) : 1);
  const over = V3.add(A.target, [0, 0, A.height ?? 55]);
  const hd = V3.norm([A.target[0] - S.J.chest[0], A.target[1] - S.J.chest[1], 0]), rt = [hd[1], -hd[0], 0];
  const rod = V3.add(V3.mul([0, 0, 1], Math.cos(tilt * D2R)), V3.mul(hd, Math.sin(tilt * D2R)));
  const lat = V3.mul(rod, sx), p0 = V3.mul(rt, -sx), palm = V3.norm(V3.sub(p0, V3.mul(lat, V3.dot(p0, lat)))), hf = V3.cross(palm, lat);
  const ik = V3.sub(V3.sub(V3.sub(over, V3.mul(hd, 18)), V3.mul(rod, 4)), V3.add(V3.mul(hf, C.M.H * 0.03), V3.mul(palm, C.M.H * 0.015)));
  const out = { w, arms: { [k]: { ik, pole: [sx * 0.6, -0.4, -1], hand: { pose: "grip", palm, fwd: hf } } }, look: A.target };
  lowReach(C, S, ik, w, out); return out; });
// hand frame that holds an upright rod (bottle, glass, lantern, stick) straight up, palm towards the body's middle
function rodHand(yaw, k, tiltFwd = 0) { const sx = sideX(k), fw = fwdOf(yaw), rt = rightOf(yaw); const rod = V3.norm(V3.add([0, 0, Math.cos(tiltFwd * D2R)], V3.mul(fw, Math.sin(tiltFwd * D2R)))), lat = V3.mul(rod, sx), p0 = V3.mul(rt, -sx), palm = V3.norm(V3.sub(p0, V3.mul(lat, V3.dot(p0, lat)))); return { pose: "grip", palm, fwd: V3.cross(palm, lat) }; }
const isRod = (kind) => { const d = OBJDEF[kind]; const g0 = d && d.anchors && d.anchors.grip; return !!(g0 && g0.dir && Math.abs(g0.dir[2]) > 0.9); };
// one finger to a point (apply paste / touch / press a button). A.at world point or (f, ctx) => point
ACT("touch", (C, A, f, ctx) => { const S = ctx.base, k = A.hand || "R", w = env3(f, A.f0, A.dur, A.in ?? 10, A.out ?? 10), at = typeof A.at === "function" ? A.at(f, ctx) : A.at;
  const rub = A.rub ? Math.sin((f - A.f0) * 0.7) * 1.5 : 0, dir = V3.norm(V3.sub(at, S.J["sh" + k])), wr = V3.sub(at, V3.mul(dir, C.M.H * 0.085));
  return { w, arms: { [k]: { ik: V3.add(wr, [rub, 0, rub * 0.5]), hand: { pose: A.pose || "dip", fwd: dir } } }, look: A.look ?? at }; });
// both hands to the back of the head (untie / tie a bandage, fix hair). A.mode "untie" | "tie" | "fix"
ACT("backOfHead", (C, A, f, ctx) => { const S = ctx.base, M = C.M, r = M.r, w = env3(f, A.f0, A.dur, 12, 12), Fh = S.F.head, wig = Math.sin((f - A.f0) * 0.5) * 2;
  const back = V3.add(Fh.t, T3.mv(Fh.R, [0, -r * 1.25, r * 0.15])), arms = {};
  for (const s of ["R", "L"]) { const sx = sideX(s); arms[s] = { ik: V3.add(back, T3.mv(Fh.R, [sx * (r * 0.55 + wig), -2, -r * 0.35])), pole: V3.add(T3.mv(Fh.R, [sx, 0.3, 0]), [0, 0, -0.5]), hand: { pose: "pinch", fwd: T3.mv(Fh.R, [-sx * 0.6, 0, 0.8]), palm: T3.mv(Fh.R, [-sx, 0.2, 0]) } }; }
  return { w, arms, head: { bend: 12 * w } }; });
// both hands around the forehead (wrapping a bandage round): hands circle the head
ACT("wrapHead", (C, A, f, ctx) => { const S = ctx.base, M = C.M, r = M.r, w = env3(f, A.f0, A.dur, 10, 10), Fh = S.F.head, ph = (f - A.f0) * 0.18, arms = {};
  for (const s of ["R", "L"]) { const sx = sideX(s), a = ph + (s === "R" ? 0 : Math.PI); const p = V3.add(Fh.t, T3.mv(Fh.R, [Math.cos(a) * r * 1.35 * sx, Math.sin(a) * r * 0.9 + r * 0.3, r * 0.35])); arms[s] = { ik: V3.add(p, T3.mv(Fh.R, [0, 0, -M.H * 0.06])), hand: { pose: "pinch", fwd: T3.mv(Fh.R, [0, 0, 1]) } }; }
  return { w, arms }; });
// gestures
ACT("handToMouth", (C, A, f, ctx) => { const S = ctx.base, k = A.hand || "R", M = C.M, w = env3(f, A.f0, A.dur, 5, 12), m = headPt(S, [sideX(k) * 0.5, M.r * 1.25, -M.r * 0.45]);
  return { w, arms: { [k]: { ik: V3.add(m, [0, 0, -M.H * 0.05]), hand: { pose: "flat", palm: T3.mv(S.F.head.R, [0, -1, 0]), fwd: [0, 0, 1] } } }, head: { bend: -6 * w } }; });
ACT("scratchHead", (C, A, f, ctx) => { const S = ctx.base, k = A.hand || "R", M = C.M, w = env3(f, A.f0, A.dur, 8, 10), sc = Math.sin((f - A.f0) * 0.9) * 1.6, p = headPt(S, [sideX(k) * M.r * 0.75 + sc, 0, M.r * 0.85]);
  return { w, arms: { [k]: { ik: V3.add(p, [0, 0, -M.H * 0.07]), pole: [sideX(k), 0, -0.3], hand: { pose: "claw", fwd: [0, 0, 1] } } }, head: { side: sideX(k) * -8 * w, bend: 5 * w } }; });
ACT("wipeEyes", (C, A, f, ctx) => { const S = ctx.base, k = A.hand || "R", M = C.M, w = env3(f, A.f0, A.dur, 8, 10), sc = Math.sin((f - A.f0) * 0.5) * 1.2, p = headPt(S, [sideX(k) * M.r * 0.4 + sc, M.r * 1.15, -M.r * 0.05]);
  return { w, arms: { [k]: { ik: V3.add(p, [0, 0, -M.H * 0.055]), hand: { pose: "relax", fwd: [0, 0, 1], palm: T3.mv(S.F.head.R, [0, -1, 0]) } } }, head: { bend: 12 * w } }; });
ACT("point", (C, A, f, ctx) => { const S = ctx.base, k = A.hand || "R", M = C.M, w = env3(f, A.f0, A.dur, 7, 10), d = V3.norm(V3.sub(A.at, S.J["sh" + k]));
  return { w, arms: { [k]: { ik: V3.add(S.J["sh" + k], V3.mul(d, (M.ua + M.fa) * 0.93)), hand: { pose: "point", fwd: d, palm: [0, 0, -1] } } }, look: A.at }; });
ACT("wave", (C, A, f, ctx) => { const S = ctx.base, k = A.hand || "R", M = C.M, w = env3(f, A.f0, A.dur, 7, 8), wg = Math.sin((f - A.f0) * 0.45) * 0.35;
  const at = bodyPt(S, [sideX(k) * (0.2 * M.H + wg * 8), 0.06 * M.H, 0.2 * M.H]);
  return { w, arms: { [k]: { ik: at, pole: [sideX(k), 0, -1], hand: { pose: "spread", fwd: V3.norm([sideX(k) * wg, 0.15, 1]), palm: T3.mv(S.F.chest.R, [0, 1, 0]) } } } }; });
ACT("namaste", (C, A, f, ctx) => { const S = ctx.base, M = C.M, w = env3(f, A.f0, A.dur, 10, 10), c = bodyPt(S, [0, 0.13 * M.H, 0.02 * M.H]), arms = {};
  for (const s of ["R", "L"]) arms[s] = { ik: V3.add(c, V3.add(T3.mv(S.F.chest.R, [sideX(s) * 1.6, 0, -M.H * 0.05]), [0, 0, 0])), pole: [sideX(s), -0.3, -1], hand: { pose: "flat", palm: T3.mv(S.F.chest.R, [-sideX(s), 0, 0]), fwd: [0, 0, 1] } };
  return { w, arms, head: { bend: 12 * w }, spine: { bend: 6 * w } }; });
ACT("shrug", (C, A, f, ctx) => { const S = ctx.base, M = C.M, w = env3(f, A.f0, A.dur, 6, 8), arms = {};
  for (const s of ["R", "L"]) arms[s] = { fk: { fwd: 25, side: 25, elbow: 80, twist: -40 }, hand: { pose: "open", palm: [0, 0, 1] } };
  return { w, arms, head: { side: 8 * w }, fkArms: true }; });
ACT("crossArms", (C, A, f, ctx) => { const S = ctx.base, M = C.M, w = env3(f, A.f0, A.dur, 10, 10), arms = {};
  for (const s of ["R", "L"]) arms[s] = { ik: bodyPt(S, [-sideX(s) * 0.07 * M.H, 0.12 * M.H, -0.06 * M.H + (s === "R" ? 1.5 : -1.5)]), pole: [sideX(s), -0.4, -1], hand: { pose: "relax", palm: T3.mv(S.F.chest.R, [0, -1, 0]) } };
  return { w, arms }; });
ACT("handsOnHips", (C, A, f, ctx) => { const S = ctx.base, M = C.M, w = env3(f, A.f0, A.dur, 10, 10), arms = {};
  for (const s of ["R", "L"]) arms[s] = { ik: V3.add(S.J.pelvis, T3.mv(S.F.pelvis.R, [sideX(s) * M.rings[1][2] * 1.05, 0, M.H * 0.035])), pole: [sideX(s) * 1, -0.6, 0], hand: { pose: "flat", palm: T3.mv(S.F.pelvis.R, [-sideX(s), 0, 0]), fwd: [0, 0, -1] } };
  return { w, arms }; });
ACT("stopHand", (C, A, f, ctx) => { const S = ctx.base, k = A.hand || "R", M = C.M, w = env3(f, A.f0, A.dur, 5, 10);
  return { w, arms: { [k]: { ik: bodyPt(S, [sideX(k) * 0.07 * M.H, 0.3 * M.H, 0.02 * M.H]), hand: { pose: "open", palm: T3.mv(S.F.chest.R, [0, 1, 0]), fwd: [0, 0, 1] } } } }; });
ACT("handOnChest", (C, A, f, ctx) => { const S = ctx.base, k = A.hand || "R", M = C.M, w = env3(f, A.f0, A.dur, 8, 10);
  return { w, arms: { [k]: { ik: bodyPt(S, [-sideX(k) * 0.02 * M.H, 0.075 * M.H, -0.02 * M.H]), hand: { pose: "flat", palm: T3.mv(S.F.chest.R, [0, -1, 0]), fwd: T3.mv(S.F.chest.R, [-sideX(k), 0, 0.6]) } } } }; });
// talk gestures: small beat moves of the hands while speaking (A.hand, A.amount)
ACT("talkHands", (C, A, f, ctx) => { const S = ctx.base, M = C.M, w = env3(f, A.f0, A.dur, 10, 12) * (A.amount ?? 1), k = A.hand || "R", b = Math.max(0, Math.sin((f - A.f0) * 0.23)) * 0.6 + Math.sin((f - A.f0) * 0.11) * 0.4;
  return { w, arms: { [k]: { ik: bodyPt(S, [sideX(k) * 0.1 * M.H, (0.15 + b * 0.03) * M.H, (-0.17 + b * 0.04) * M.H]), hand: { pose: "open", palm: V3.norm(T3.mv(S.F.chest.R, [-sideX(k) * 0.5, 0.2, 0.8])), fwd: T3.mv(S.F.chest.R, [0, 1, 0.2]) } } } }; });
// lean / peek towards a point (through a window, round a corner): the body leans, the head goes forward
ACT("peek", (C, A, f, ctx) => { const S = ctx.base, w = env3(f, A.f0, A.dur, 14, 14), d = V3.sub(A.at, S.J.head);
  return { w, spine: { bend: (A.lean ?? 16) * w }, head: { bend: -4 * w }, look: A.at, rootShift: V3.mul(V3.norm([d[0], d[1], 0]), (A.shift ?? 8) * w) }; });
// head only
ACT("nod", (C, A, f) => ({ w: 1, head: { bend: Math.max(0, Math.sin((f - A.f0) * (A.speed ?? 0.45))) * 14 * env3(f, A.f0, A.dur, 4, 4) } }));
ACT("shake", (C, A, f) => ({ w: 1, head: { twist: Math.sin((f - A.f0) * (A.speed ?? 0.5)) * 22 * env3(f, A.f0, A.dur, 4, 4) } }));
ACT("lookDown", (C, A, f) => ({ w: 1, head: { bend: 25 * env3(f, A.f0, A.dur, 10, 10) }, spine: { bend: 6 * env3(f, A.f0, A.dur, 10, 10) } }));
ACT("lookUp", (C, A, f) => ({ w: 1, head: { bend: -28 * env3(f, A.f0, A.dur, 10, 10) } }));
ACT("headTilt", (C, A, f) => ({ w: 1, head: { side: (A.deg ?? 14) * env3(f, A.f0, A.dur, 10, 10) } }));
ACT("flinch", (C, A, f) => { const e = env3(f, A.f0, A.dur, 3, 14); return { w: 1, spine: { bend: -8 * e }, head: { bend: -10 * e }, rootShift: V3.mul(fwdOf(A.yaw || 0), -6 * e) }; });
ACT("tremble", (C, A, f) => { const e = env3(f, A.f0, A.dur, 6, 6); return { w: 1, head: { twist: (hash(f * 1.3) - 0.5) * 3 * e, side: (hash(f * 2.1) - 0.5) * 2 * e } }; });
ACT("pose", (C, A, f, ctx) => Object.assign({ w: env3(f, A.f0, A.dur, A.in ?? 10, A.out ?? 10) }, A.fn(f, ctx))); // any custom arms / spine / head

// lying down on a surface (cot, bench, floor). top = world point at the middle of the surface where the body lies,
// yawBody = compass direction from the feet to the head, side: "back" | "R" (on the right side) | "L" | "front".
// The body lies flat on the surface (gravity): nothing floats above it, nothing sinks into it. Knees bend a little when on a side,
// the lower arm goes under the head as a pillow (o.armPillow), the upper arm rests on the hip / in front of the chest.
function poseLie(C, top, yawBody, side = "back", f = 0, o = {}) {
  const M = C.M, a = fwdOf(yawBody), up = [0, 0, 1];
  let y, z = a; // body frame: z = towards the head, y = the way the front faces
  if (side === "back") y = up; else if (side === "front") y = [0, 0, -1]; else { const r = V3.cross(a, up); y = side === "R" ? V3.mul(r, -1) : r; } // on the right side the front faces the sleeper's left... see below
  if (side === "R") y = V3.cross(up, a); if (side === "L") y = V3.cross(a, up);
  const x = V3.cross(y, z), R = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
  const thick = side === "back" || side === "front" ? M.rings[1][3] * 0.95 : M.rings[1][2] * 0.9;
  const breath = Math.sin(f * 0.06 + C.seed) * 0.25;
  const root = V3.add(V3.add(top, V3.mul(a, (o.shift ?? 0.03) * M.H)), [0, 0, thick + breath]);
  const P = { root, yaw: yawBody, R, spine: { bend: side === "back" ? 0 : 8, side: 0, twist: 0 }, neck: { bend: side === "back" ? -8 : 4 }, head: { side: side === "R" ? 8 : side === "L" ? -8 : 0 }, arms: {}, legs: {}, face: { expr: o.awake ? "neutral" : "sleepy", blink: o.awake ? 0 : 1 } };
  const knee = side === "back" ? (o.knees ?? 6) : (o.knees ?? 35);
  for (const s of ["R", "L"]) { const sx = s === "R" ? 1 : -1, hip = V3.add(root, T3.mv(R, [sx * M.hipX, 0, M.hipZ - M.pelvisZ]));
    const legLen = M.thigh + M.shin, bendF = Math.sin(knee * D2R) * legLen * 0.5;
    const ank = V3.add(hip, V3.add(V3.mul(a, -legLen * Math.cos(knee * D2R * 0.6)), V3.add(V3.mul(y, bendF), [0, 0, side === "back" ? -thick + M.ankleZ * 0.6 : (s === side ? -thick * 0.6 : thick * 0.3)])));
    P.legs[s] = { ik: ank, pole: y, foot: { d: side === "back" ? V3.add(up, V3.mul(a, -0.3)) : V3.add(y, V3.mul(a, -0.2)), sole: V3.mul(a, -1) } }; }
  const chest = V3.add(root, T3.mv(R, [0, 0, M.chestZ - M.pelvisZ])), headP = V3.add(root, T3.mv(R, [0, 0, M.headZ - M.pelvisZ]));
  if (side === "back") { for (const s of ["R", "L"]) { const sx = s === "R" ? 1 : -1; P.arms[s] = { ik: V3.add(root, V3.add(T3.mv(R, [sx * M.H * 0.13, M.H * 0.02, M.H * 0.06]), [0, 0, 0])), pole: V3.add(T3.mv(R, [sx, 0, 0]), [0, 0, -0.5]), hand: { pose: "relax", palm: [0, 0, -1] } }; }
    if (o.armOut) { const s = o.armOut, sx = s === "R" ? 1 : -1; P.arms[s] = { ik: V3.add(chest, V3.add(T3.mv(R, [sx * (M.ua + M.fa) * 0.92, 0, M.H * 0.06]), [0, 0, -thick * 0.4])), pole: [0, 0, -1], hand: { pose: "relax", palm: [0, 0, 1] } }; } }
  else { const low = side, upS = side === "R" ? "L" : "R", sxl = low === "R" ? 1 : -1;
    P.arms[low] = o.armPillow === false ? { ik: V3.add(chest, V3.add(V3.mul(y, M.H * 0.12), [0, 0, -thick * 0.6])), hand: { pose: "relax" } } : { ik: V3.add(headP, V3.add(V3.mul(a, M.H * 0.04), V3.add(V3.mul(y, M.H * 0.06), [0, 0, -M.r * 0.9]))), pole: V3.add(V3.mul(a, -0.3), [0, 0, -1]), hand: { pose: "relax", palm: [0, 0, 1] } }; void sxl;
    P.arms[upS] = { ik: V3.add(root, V3.add(V3.mul(y, M.H * 0.09), V3.add(V3.mul(a, M.H * 0.03), [0, 0, thick * 0.2]))), pole: [0, 0, 1], hand: { pose: "relax", palm: [0, 0, -1] } }; }
  return P;
}
// blend two poses (sitting down onto a cot then lying, getting up): roots, legs and arms (ik) are interpolated
function lerpPose(A, B, u) { if (u <= 0) return A; if (u >= 1) return B; const P = Object.assign({}, B); P.root = V3.lerp(A.root, B.root, u); P.yaw = lerpAng(A.yaw || 0, B.yaw || 0, u);
  if (A.R || B.R) { const ra = A.R || R_(A.yaw || 0, A.bend || 0, A.side || 0), rb = B.R || R_(B.yaw || 0, B.bend || 0, B.side || 0); const z = V3.norm(V3.lerp([ra[2], ra[5], ra[8]], [rb[2], rb[5], rb[8]], u)), y0 = V3.lerp([ra[1], ra[4], ra[7]], [rb[1], rb[4], rb[7]], u), y = V3.norm(V3.sub(y0, V3.mul(z, V3.dot(y0, z)))), x = V3.cross(y, z); P.R = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; }
  P.legs = {}; for (const s of ["R", "L"]) { const la = A.legs && A.legs[s], lb = B.legs && B.legs[s]; P.legs[s] = la && lb && la.ik && lb.ik ? Object.assign({}, lb, { ik: V3.lerp(la.ik, lb.ik, u) }) : lb; }
  P.arms = {}; for (const s of ["R", "L"]) { const aa = A.arms && A.arms[s], ab = B.arms && B.arms[s]; P.arms[s] = aa && ab && aa.ik && ab.ik ? Object.assign({}, ab, { ik: V3.lerp(aa.ik, ab.ik, u) }) : u < 0.5 ? aa : ab; }
  P.spine = { bend: L((A.spine || {}).bend || 0, (B.spine || {}).bend || 0, u), side: 0, twist: 0 }; return P; }
