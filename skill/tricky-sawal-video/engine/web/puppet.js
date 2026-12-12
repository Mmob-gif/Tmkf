// puppet.js - PEOPLE as real 3D puppets drawn in the flat style (no outlines, two tones, dot eyes, rosy cheeks).
// A person is a skeleton of joints in centimetres (pelvis, waist, chest, neck, head, shoulders, elbows, wrists, fingers, hips,
// knees, ankles, toes). Every body part is drawn BETWEEN its two joints, so an arm always starts inside the shoulder, a forearm
// always starts at the elbow and a hand always sits on the wrist: limbs can never float, detach or slide off the body.
// Because the puppet stands in the real 3D world, the camera decides what is seen: front, three-quarter, side, back, from above
// or below, and everything in between, with smooth turns (no snapping between drawn views).
//
// PERSON({ id, name, gender: "f"|"m", age: "kid"|"teen"|"adult"|"elder", height (cm), build: "thin"|"avg"|"fat"|"strong",
//          skin, hair: { style, col }, beard: { kind: "stubble"|"mustache"|"beard"|"long"|"full", col }, brows,
//          top: { kind, col, col2, sleeve, len, open, pattern }, bottom: { kind, col }, over: { kind, col }, shoes: { kind, col },
//          hat: { kind, col, col2 }, acc: [ ... ], seed })
//   top.kind: shirt tshirt kurta kurti robe dress frock blouse jacket coat (doctor's coat) vest sweater uniform
//   top.sleeve: long | threeq | short | none ; top.len (cm below the waist for kurta / coat / robe; robe default = to the ankle)
//   bottom.kind: pants jeans pajama dhoti shorts skirt lehenga (ignored under a full robe / dress)
//   over.kind: shawl | dupatta | cape | apron ; shoes.kind: shoes | chappal | boots | bare
//   hair.style: short side crew curly spiky bald baldside long bob ponytail bun braid jata (matted locks, sadhu) wavy
//   hat.kind: none topi dhaka cap turban pagdi helmet beanie scarf crown(only if the story says so) headband
//   acc: "glasses" "earrings" "tika" "mala" "stethoscope" "watch" "bangles" "armlets" "bindi" "nosering" "bag"
//   A head bandage / wound is NOT an accessory: it is a story prop with states (see props in scene.js) worn on the head.

const PUPPETS = {};
function PERSON(p) {
  const fem = p.gender === "f", age = p.age || "adult", kid = age === "kid", teen = age === "teen", elder = age === "elder";
  const Hc = p.height || (kid ? 118 : teen ? (fem ? 152 : 158) : fem ? 158 : elder ? 166 : 172);
  const build = p.build || "avg", bw = build === "fat" ? 1.32 : build === "thin" ? 0.84 : build === "strong" ? 1.12 : 1, belly = build === "fat" ? 1 : 0;
  const head = kid ? 0.2 : teen ? 0.165 : 0.152; // head height as a share of the body (stylised: a little bigger than real)
  const r = Hc * head * 0.5;
  const skin = p.skin || "#d9a073", hair = Object.assign({ style: fem ? "ponytail" : "short", col: elder ? "#dcd8d0" : "#241a15" }, p.hair);
  const top = Object.assign({ kind: "shirt", col: "#3f7fbf", sleeve: "long" }, p.top), bot = Object.assign({ kind: "pants", col: "#3a3f55" }, p.bottom);
  const long = ["robe", "dress"].includes(top.kind), midLen = ["kurta", "kurti", "coat", "frock"].includes(top.kind);
  const skirtLen = top.len ?? (top.kind === "robe" || top.kind === "dress" ? Hc * 0.5 : top.kind === "kurta" ? Hc * 0.24 : top.kind === "kurti" ? Hc * 0.2 : top.kind === "coat" ? Hc * 0.27 : top.kind === "frock" ? Hc * 0.17 : 0);
  const bottomSkirt = ["skirt", "lehenga"].includes(bot.kind);
  const M = {
    H: Hc, r, fem, kid, elder, bw,
    ankleZ: 0.045 * Hc, kneeZ: 0.285 * Hc, hipZ: 0.505 * Hc, pelvisZ: 0.53 * Hc, waistZ: 0.615 * Hc, chestZ: 0.70 * Hc, shZ: 0.795 * Hc, neckZ: 0.818 * Hc,
    headZ: Hc - r * 1.04, shX: (0.1 + (fem ? -0.008 : 0)) * Hc * (0.85 + 0.15 * bw), hipX: (fem ? 0.056 : 0.05) * Hc * (0.8 + 0.2 * bw),
    ua: 0.172 * Hc, fa: 0.152 * Hc, handL: 0.1 * Hc, footL: 0.15 * Hc,
    rUA: [0.027 * Hc * bw, 0.021 * Hc * bw], rFA: [0.021 * Hc * Math.sqrt(bw), 0.016 * Hc * Math.sqrt(bw)], rTH: [0.05 * Hc * bw, 0.034 * Hc * Math.sqrt(bw)], rSH: [0.033 * Hc * Math.sqrt(bw), 0.022 * Hc], rNeck: 0.034 * Hc * (fem ? 0.85 : 1),
  };
  if (elder) { M.shZ -= 0.005 * Hc; }
  M.thigh = M.hipZ - M.kneeZ; M.shin = M.kneeZ - M.ankleZ;
  // torso rings: [frame (0 pelvis, 1 waist, 2 chest), z offset from that joint, half width, half depth, forward offset, squareness]
  const wW = fem ? 0.06 : 0.068, hW = fem ? 0.088 : 0.08;
  M.rings = [
    [0, -0.05 * Hc, 0.06 * Hc * bw, 0.045 * Hc * bw, 0, 0.3],                // crotch
    [0, 0, hW * Hc * bw, 0.058 * Hc * bw, 0, 0.35],                            // hips
    [1, 0, (wW + belly * 0.035) * Hc * bw, (0.05 + belly * 0.045) * Hc * bw, belly * 0.025 * Hc, 0.3], // waist / belly
    [2, 0, 0.084 * Hc * (0.9 + 0.1 * bw), (0.056 + (fem ? 0.006 : 0)) * Hc * bw, (fem ? 0.008 : 0) * Hc, 0.35],   // chest
    [2, 0.06 * Hc, 0.092 * Hc * (0.88 + 0.12 * bw), 0.05 * Hc * bw, 0, 0.45],  // upper chest
    [2, 0.095 * Hc, 0.088 * Hc * (0.88 + 0.12 * bw), 0.042 * Hc * bw, -0.004 * Hc, 0.5], // shoulder line
    [2, 0.118 * Hc, 0.04 * Hc, 0.034 * Hc, -0.004 * Hc, 0.1],                 // neck base
  ];
  const C = { kind: "person", id: p.id, name: p.name || p.id, p, M, fem, skin, hair, top, bot, long, midLen, skirtLen, bottomSkirt, seed: p.seed ?? (String(p.id).length * 7.13 + 3),
    shoes: Object.assign({ kind: kid ? "shoes" : "chappal", col: "#3b2a20" }, p.shoes), hat: Object.assign({ kind: "none", col: "#c0392b", col2: "#f4efe2" }, p.hat), beard: p.beard ? (typeof p.beard === "string" ? { kind: p.beard } : p.beard) : null,
    over: p.over || null, acc: p.acc || [], props: {}, wear: {} };
  C.skinD = shade(skin, -0.14);
  PUPPETS[p.id] = C;
  return C;
}

// ------------------------------------------------------------ skeleton solve
// P (pose) = { root: [x, y, z] pelvis centre in the world, yaw, bend (pelvis tilt forward), side,
//   spine: { bend, side, twist }, neck: { bend, side, twist }, head: { bend, side, twist } (bend + = chin down, twist + = turn right),
//   look: [x, y, z] world point the head (and eyes) turn to, within neck limits,
//   arms: { R: { ik: [x,y,z] wrist target, pole: [x,y,z] direction the elbow points, fk: { fwd, side, twist, elbow }, hand: { pose, fwd, palm, flex } }, L: {...} },
//   legs: { R: { ik: [x,y,z] ankle target, pole, fk: { fwd, side, knee }, foot: { yaw, pitch } }, L: {...} },
//   face: { expr, vis (viseme), open 0..1, blink 0..1, eyes: [x, y] (-1..1), brow }, vel: [vx, vy, vz] (cm/frame, for cloth lag) }
const R_ = (yaw = 0, bend = 0, side = 0) => T3.rot(yaw, -bend, side);
function ik2(S, T, a, b, pole) {
  let d = V3.sub(T, S), D = V3.len(d); const Dc = clamp(D, Math.abs(a - b) + 0.5, a + b - 0.05); const u = V3.mul(d, 1 / (D || 1));
  let w = V3.sub(pole, V3.mul(u, V3.dot(pole, u))); if (V3.len(w) < 1e-4) w = Math.abs(u[2]) < 0.9 ? V3.cross(u, [0, 0, 1]) : V3.cross(u, [1, 0, 0]); w = V3.norm(w);
  const ca = clamp((a * a + Dc * Dc - b * b) / (2 * a * Dc), -1, 1), sa = Math.sqrt(1 - ca * ca);
  const E = V3.add(S, V3.add(V3.mul(u, a * ca), V3.mul(w, a * sa)));
  const Tn = V3.add(S, V3.mul(u, Dc)); // reachable target
  return { E, T: Tn, reach: D / (a + b) };
}
// rotate vector v around unit axis k by angle (deg)
function rotAx(v, k, deg) { const t = deg * D2R, c = Math.cos(t), s = Math.sin(t); return V3.add(V3.add(V3.mul(v, c), V3.mul(V3.cross(k, v), s)), V3.mul(k, V3.dot(k, v) * (1 - c))); }

function solvePerson(C, P) {
  const M = C.M, J = {}, F = {};
  const yaw = P.yaw || 0, Rp = P.R || R_(yaw, P.bend || 0, P.side || 0); /* P.R: explicit pelvis rotation (lying down) */ F.pelvis = { R: Rp, t: P.root.slice() };
  const sp = P.spine || {}, k1 = 0.45, k2 = 0.55;
  const Rw = T3.mm(Rp, R_((sp.twist || 0) * k1, (sp.bend || 0) * k1, (sp.side || 0) * k1)), Rc = T3.mm(Rw, R_((sp.twist || 0) * k2, (sp.bend || 0) * k2, (sp.side || 0) * k2));
  J.pelvis = P.root.slice();
  J.waist = V3.add(J.pelvis, T3.mv(Rp, [0, 0, M.waistZ - M.pelvisZ]));
  J.chest = V3.add(J.waist, T3.mv(Rw, [0, 0, M.chestZ - M.waistZ]));
  J.neck = V3.add(J.chest, T3.mv(Rc, [0, -0.004 * M.H, M.neckZ - M.chestZ + 0.006 * M.H]));
  F.waist = { R: Rw, t: J.waist }; F.chest = { R: Rc, t: J.chest };
  // neck + head (look-at)
  let nk = Object.assign({ bend: 0, side: 0, twist: 0 }, P.neck), hd = Object.assign({ bend: 0, side: 0, twist: 0 }, P.head);
  if (P.look) {
    const hc0 = V3.add(J.neck, T3.mv(Rc, [0, 0.01 * M.H, M.headZ - M.neckZ])), dW = V3.sub(P.look, hc0), dl = T3.mv([Rc[0], Rc[3], Rc[6], Rc[1], Rc[4], Rc[7], Rc[2], Rc[5], Rc[8]], dW);
    const ty = clamp(Math.atan2(dl[0], dl[1]) / D2R, -75, 75), tp = clamp(-Math.atan2(dl[2], Math.hypot(dl[0], dl[1])) / D2R, -45, 50);
    const w = P.lookW ?? 1; nk.twist += ty * 0.45 * w; hd.twist += ty * 0.55 * w; nk.bend += tp * 0.35 * w; hd.bend += tp * 0.65 * w;
  }
  const Rn = T3.mm(Rc, R_(nk.twist, nk.bend, nk.side)), Rh = T3.mm(Rn, R_(hd.twist, hd.bend, hd.side));
  J.headBase = V3.add(J.neck, T3.mv(Rn, [0, 0.006 * M.H, 0.035 * M.H]));
  J.head = V3.add(J.headBase, T3.mv(Rh, [0, 0.008 * M.H, M.headZ - M.neckZ - 0.035 * M.H]));
  F.head = { R: Rh, t: J.head }; F.neck = { R: Rn, t: J.neck };
  // arms
  for (const s of ["R", "L"]) {
    const sx = s === "R" ? 1 : -1, A = (P.arms && P.arms[s]) || {};
    const S = V3.add(J.chest, T3.mv(Rc, [sx * M.shX, -0.006 * M.H, M.shZ - M.chestZ])); J["sh" + s] = S;
    let E, Wr, d2;
    if (A.ik) {
      const pole = A.pole || V3.norm(V3.add(T3.mv(Rc, [sx * 0.55, -0.6, -0.4]), [0, 0, 0]));
      const r2 = ik2(S, A.ik, M.ua, M.fa, pole); E = r2.E; Wr = r2.T; d2 = V3.norm(V3.sub(Wr, E));
    } else {
      const fk = Object.assign({ fwd: 4, side: 7, twist: 0, elbow: 12 }, A.fk);
      const Ra = T3.mm(Rc, T3.mm(T3.rot(0, fk.fwd, 0), T3.mm(T3.rot(0, 0, -sx * fk.side), T3.rot(sx * (fk.twist || 0), 0, 0))));
      const d1 = T3.mv(Ra, [0, 0, -1]); E = V3.add(S, V3.mul(d1, M.ua));
      const ax = T3.mv(Ra, [1, 0, 0]); d2 = rotAx(d1, ax, fk.elbow); Wr = V3.add(E, V3.mul(d2, M.fa));
    }
    J["el" + s] = E; J["wr" + s] = Wr;
    // hand frame: y = towards the fingers, z = out of the palm, x = towards the thumb
    const H = Object.assign({ pose: "relax" }, A.hand);
    let hf = H.fwd ? V3.norm(H.fwd) : d2;
    if (H.flex) { const sideAx = V3.norm(V3.cross(hf, H.palm || T3.mv(Rc, [-sx, 0, 0]))); hf = rotAx(hf, sideAx, H.flex); }
    let palm = H.palm || (A.ik ? V3.add(T3.mv(Rc, [-sx * 0.8, 0, 0]), [0, 0, -0.5]) : T3.mv(Rc, [-sx, 0.15, 0]));
    palm = V3.norm(V3.sub(palm, V3.mul(hf, V3.dot(palm, hf)))); if (H.twist) palm = rotAx(palm, hf, H.twist * sx);
    const lat = V3.cross(hf, palm); // a proper rotation for both hands: x = lat (the thumb side on the right hand, the little-finger side on the left)
    F["hand" + s] = { R: [lat[0], hf[0], palm[0], lat[1], hf[1], palm[1], lat[2], hf[2], palm[2]], t: Wr, pose: H.pose, side: sx, grip: H.grip, curl: H.curl };
  }
  // legs
  for (const s of ["R", "L"]) {
    const sx = s === "R" ? 1 : -1, Lg = (P.legs && P.legs[s]) || {};
    const Hj = V3.add(J.pelvis, T3.mv(Rp, [sx * M.hipX, 0, M.hipZ - M.pelvisZ])); J["hip" + s] = Hj;
    let K, A;
    if (Lg.ik) { const pole = Lg.pole || T3.mv(Rp, [sx * 0.12, 1, 0]); const r2 = ik2(Hj, Lg.ik, M.thigh, M.shin, pole); K = r2.E; A = r2.T; }
    else { const fk = Object.assign({ fwd: 0, side: 1.5, knee: 2 }, Lg.fk); const Rl = T3.mm(Rp, T3.mm(T3.rot(sx * (fk.twist || 0), fk.fwd, 0), T3.rot(0, 0, -sx * fk.side))); const d1 = T3.mv(Rl, [0, 0, -1]); K = V3.add(Hj, V3.mul(d1, M.thigh)); const d2 = rotAx(d1, T3.mv(Rl, [1, 0, 0]), -fk.knee); A = V3.add(K, V3.mul(d2, M.shin)); }
    J["kn" + s] = K; J["an" + s] = A;
    const ft = Object.assign({ yaw: yaw + sx * 6, pitch: 0 }, Lg.foot), fy = ft.yaw;
    const fd = ft.d ? V3.norm(ft.d) : [Math.sin(fy * D2R) * Math.cos(ft.pitch * D2R), Math.cos(fy * D2R) * Math.cos(ft.pitch * D2R), Math.sin(ft.pitch * D2R)];
    const sole = ft.sole ? V3.norm(ft.sole) : [0, 0, -1]; // direction from the ankle to the sole (down when standing)
    J["heel" + s] = V3.add(A, V3.add(V3.mul(fd, -0.035 * M.H), V3.mul(sole, M.ankleZ * 0.75)));
    J["toe" + s] = V3.add(A, V3.add(V3.mul(fd, M.footL * 0.78), V3.add(V3.mul(sole, M.ankleZ * 0.78), ft.d ? [0, 0, 0] : [0, 0, Math.sin(ft.pitch * D2R) * 4])));
    F["foot" + s] = { yaw: fy, pitch: ft.pitch, d: fd };
  }
  return { J, F, P, C };
}

// ------------------------------------------------------------ drawing the body
// Parts are collected with their camera depth and drawn back to front, so a near arm crosses in front of the chest, a far arm
// hides behind it, and a hand at the ear is in front of the head only when the ear faces the camera.
const HANDPOSE = {
  //        [MCP, PIP, DIP] per finger (index, middle, ring, little), spread deg, thumb [swing to palm, flex]
  relax: { f: [[18, 26, 16], [22, 28, 18], [26, 30, 18], [30, 32, 20]], sp: 3, th: [28, 18] },
  open: { f: [[4, 4, 2], [4, 4, 2], [5, 5, 2], [6, 6, 3]], sp: 4, th: [18, 4] },
  spread: { f: [[0, 2, 0], [0, 2, 0], [0, 2, 0], [0, 2, 0]], sp: 13, th: [50, 0] },
  flat: { f: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], sp: 1, th: [12, 0] },
  fist: { f: [[88, 100, 62], [90, 102, 62], [90, 102, 60], [90, 100, 58]], sp: 0, th: [62, 42] },
  knock: { f: [[88, 100, 62], [90, 102, 62], [90, 102, 60], [90, 100, 58]], sp: 0, th: [62, 42] },
  grip: { f: [[58, 58, 36], [60, 60, 38], [62, 62, 38], [64, 64, 40]], sp: 1, th: [70, 26] },
  phone: { f: [[40, 34, 18], [44, 36, 20], [48, 38, 22], [52, 40, 24]], sp: 0, th: [36, 8] },
  pinch: { f: [[42, 44, 22], [64, 74, 44], [70, 80, 46], [74, 82, 48]], sp: 2, th: [74, 30] },
  point: { f: [[0, 4, 0], [90, 102, 62], [90, 102, 60], [90, 100, 58]], sp: 0, th: [56, 40] },
  thumbsup: { f: [[90, 102, 62], [90, 102, 62], [90, 102, 60], [90, 100, 58]], sp: 0, th: [-10, -8] },
  cup: { f: [[26, 20, 10], [26, 20, 10], [28, 22, 12], [30, 24, 12]], sp: 2, th: [34, 10] },
  claw: { f: [[30, 60, 40], [30, 60, 40], [30, 60, 40], [30, 60, 40]], sp: 9, th: [40, 30] },
  dip: { f: [[6, 10, 4], [70, 80, 46], [74, 84, 48], [78, 86, 50]], sp: 2, th: [62, 34] }, // one finger out (applying paste)
};
// hand geometry in hand space (x = lat, y = towards the fingers, z = out of the palm); returns world segments
function handSegs(C, F) {
  const M = C.M, Hh = M.H, pl = 0.052 * Hh, pw = 0.048 * Hh, fl = 0.046 * Hh, rf = 0.0072 * Hh * Math.sqrt(M.bw), sx = F.side;
  const pose = HANDPOSE[F.pose] || HANDPOSE.relax, cu = F.curl ?? 1, Rm = F.R, W2 = (v) => V3.add(F.t, T3.mv(Rm, v));
  const segs = [];
  // palm: three capsules across its width (wide seen from the front, thin seen edge-on)
  for (const k of [-1, 0, 1]) segs.push({ a: W2([k * pw * 0.28, pl * 0.12, 0]), b: W2([k * pw * 0.3, pl * 0.86, 0]), ra: pw * 0.24, rb: pw * 0.2, palm: true });
  const lens = [0.46, 0.3, 0.24], fm = [0.96, 1, 0.95, 0.8];
  for (let i = 0; i < 4; i++) {
    const base = [sx * (1.5 - i) * pw * 0.25, pl * 0.92, 0]; let dir = [0, 1, 0];
    dir = rotAx(dir, [0, 0, 1], -sx * (1.5 - i) * pose.sp * 0.8); // fan
    let p = base; const L0 = fl * fm[i];
    for (let j = 0; j < 3; j++) { const ax = V3.norm(V3.cross(dir, [0, 0, 1])); dir = rotAx(dir, ax, -pose.f[i][j] * cu); // bend towards +z (palm side)
      const q = V3.add(p, V3.mul(dir, L0 * lens[j])); segs.push({ a: W2(p), b: W2(q), ra: rf, rb: rf * (j === 2 ? 0.9 : 1), finger: i }); p = q; }
  }
  // thumb: starts at the base of the palm on the thumb side, swings across the palm
  { let p = [sx * pw * 0.42, pl * 0.2, pw * 0.08], dir = V3.norm([sx * 0.72, 0.62, 0.15]);
    dir = rotAx(dir, [0, 1, 0], sx * pose.th[0] * cu * 0.9); // towards the palm side
    const L0 = fl * 0.8;
    for (let j = 0; j < 2; j++) { const q = V3.add(p, V3.mul(dir, L0 * (j ? 0.45 : 0.55))); segs.push({ a: W2(p), b: W2(q), ra: rf * 1.12, rb: rf * 1.05, finger: 4 }); p = q; const ax = V3.norm(V3.cross(dir, [0, 0, 1])); dir = rotAx(dir, ax, -pose.th[1] * cu); }
  }
  return segs;
}
// grip transform of a hand (where a held object's grip anchor goes): palm centre, slightly in front of the palm
function gripT(C, F, kind) {
  const Hh = C.M.H, pl = 0.052 * Hh, d = kind && OBJDEF[kind], g0 = d && d.anchors && d.anchors.grip;
  // object frame: the object's grip axis (anchor dir) lies along the hand's lat axis for rods (bottle, stick), along y for flat things (phone)
  const flatObj = d && d.size && d.size[2] < 3;
  let R;
  if (flatObj) R = F.R; // phone / book: lies in the palm, screen facing away from the palm
  else { const lat = [F.R[0], F.R[3], F.R[6]], fw = [F.R[1], F.R[4], F.R[7]], pm = [F.R[2], F.R[5], F.R[8]]; const up = V3.mul(lat, F.side); // rod axis along the thumb direction
    const yv = V3.mul(pm, 1), xv = V3.cross(yv, up); R = [xv[0], yv[0], up[0], xv[1], yv[1], up[1], xv[2], yv[2], up[2]]; void fw; }
  const off = flatObj ? [0, pl * 0.55, 0.0035 * Hh + 0.6] : [0, pl * 0.62, 0.02 * Hh];
  let T = { R, t: V3.add(F.t, T3.mv(F.R, off)) };
  if (g0) T = T3.compose(T, { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: V3.mul(g0.at, -1) });
  return T;
}

function personParts(C, S, f) {
  const { J, F } = S, M = C.M, parts = [], add = (d, draw, tag, under) => parts.push({ d, draw, tag, under });
  const top = C.top, sleeveCol = C.over && C.over.kind === "coat" ? C.over.col : top.col;
  const skinL = C.skinTint || C.skin;
  // --- torso mesh
  const Fr = [F.pelvis, F.waist, F.chest];
  const N = 28, rings0 = M.rings.map(([fi, zo, hw, hd, fw, sq]) => { const Fm = Fr[fi], e = 1 - sq * 0.55, pts = [];
    for (let i = 0; i < N; i++) { const t = (i / N) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), x = Math.sign(c) * Math.abs(c) ** e * hw, y = Math.sign(s) * Math.abs(s) ** e * hd * (s < 0 ? 0.92 : 1); pts.push(V3.add(Fm.t, T3.mv(Fm.R, [x, y + fw, zo]))); }
    return pts; });
  // finer surface: one extra ring between each pair (smoother light / dark edge)
  const rings = []; rings0.forEach((r0, k) => { rings.push(r0); if (k < rings0.length - 1) rings.push(r0.map((p, i) => V3.lerp(p, rings0[k + 1][i], 0.5))); });
  C._rings = rings0.map((r0) => r0.filter((_, i) => i % 7 !== 99)); C._ringsN = N;
  const lowCol = C.midLen || C.long ? top.col : (C.bot.kind === "dhoti" ? C.bot.col : C.bot.col), shirtHip = ["shirt", "tshirt", "jacket", "sweater", "vest", "uniform", "blouse"].includes(top.kind);
  const tcol = C.over && C.over.kind === "coat" ? C.over.col : top.col;
  const bandCol = (k) => (k === 0 ? (C.long || C.midLen ? top.col : C.bot.col) : k === 1 ? (shirtHip || C.long || C.midLen ? top.col : C.bot.col) : tcol);
  const tc = V3.lerp(J.waist, J.chest, 0.4);
  add(CAM.depth(tc), () => {
    const faces = [];
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < N; i++) { const i2 = (i + 1) % N, q = [rings[k][i], rings[k][i2], rings[k + 1][i2], rings[k + 1][i]];
      const n = V3.norm(V3.cross(V3.sub(q[1], q[0]), V3.sub(q[3], q[0]))), mid = V3.mul(V3.add(q[0], q[2]), 0.5); if (!CAM.facing(mid, n)) continue;
      // shading normal = the direction out from the spine (a clean, smooth light / dark edge down the body)
      const ax0 = J.pelvis, axd = V3.norm(V3.sub(J.neck, J.pelvis)), rel = V3.sub(mid, ax0), rad = V3.sub(rel, V3.mul(axd, V3.dot(rel, axd)));
      faces.push({ q, d: CAM.depth(mid), c: shadeFace(bandCol(Math.floor(k / 2)), V3.norm(V3.add(V3.norm(rad), [0, 0, n[2] * 0.25])), mid, 2) }); }
    const topC = rings[rings.length - 1], nT = V3.norm(V3.sub(J.headBase, J.neck)); if (CAM.facing(J.neck, nT)) faces.push({ q: topC, d: -1e9, c: shadeFace(top.col, nT, J.neck, 2) });
    faces.sort((a, b) => b.d - a.d); for (const fc of faces) fillSP(projPoly(fc.q), fc.c, 1.1);
    torsoDecals(C, S, rings0);
  }, "torso");
  // --- neck
  const nb = V3.lerp(J.neck, J.chest, 0.15), nt = V3.add(J.head, T3.mv(F.head.R, [0, -M.r * 0.12, -M.r * 0.62]));
  add(Math.max(CAM.depth(V3.lerp(nb, nt, 0.5)), CAM.depth(J.head) + 2) + 1, () => drawCapsule(nb, nt, M.rNeck, M.rNeck * 0.92, C.skinD, { tones: 2 }), "neck"); // never in front of the head
  // --- arms
  for (const s of ["R", "L"]) {
    const Sh = J["sh" + s], E = J["el" + s], Wr = J["wr" + s], sl = top.sleeve || "long", none = sl === "none" || top.kind === "vest";
    const uaCol = none ? skinL : sleeveCol, faCol = sl === "long" ? sleeveCol : skinL;
    const dc = V3.add(V3.add(Sh, V3.mul(V3.norm(V3.sub(J.chest, Sh)), M.rUA[0] * 0.4)), V3.mul(V3.norm(V3.sub(E, Sh)), M.rUA[0] * 0.5)); add(CAM.depth(Sh) + 2, () => drawSphere(T3.id(), dc, M.rUA[0] * 0.94, none ? skinL : sleeveCol), "delt" + s);
    if (sl === "short") { const mid = V3.lerp(Sh, E, 0.5);
      add(CAM.depth(V3.lerp(Sh, E, 0.5)), () => { drawCapsule(mid, E, M.rUA[0] * 0.9, M.rUA[1], skinL); drawCapsule(Sh, mid, M.rUA[0] * 1.1, M.rUA[0] * 1.05, sleeveCol); }, "ua" + s); }
    else add(CAM.depth(V3.lerp(Sh, E, 0.5)), () => drawCapsule(Sh, E, M.rUA[0], M.rUA[1], uaCol), "ua" + s);
    if (sl === "threeq") { const mid = V3.lerp(E, Wr, 0.45); add(CAM.depth(V3.lerp(E, Wr, 0.5)), () => { drawCapsule(mid, Wr, M.rFA[0] * 0.92, M.rFA[1], skinL); drawCapsule(E, mid, M.rUA[1] * 1.02, M.rFA[0] * 1.08, sleeveCol); }, "fa" + s); }
    else add(CAM.depth(V3.lerp(E, Wr, 0.5)), () => { drawCapsule(E, Wr, M.rUA[1] * 0.98, M.rFA[1], faCol); if (sl === "long") drawCapsule(V3.lerp(E, Wr, 0.9), Wr, M.rFA[1] * 1.12, M.rFA[1] * 1.12, shade(faCol, -0.06)); }, "fa" + s);
    // hand (+ held object)
    const Fh = F["hand" + s], segs = handSegs(C, Fh), hc = V3.add(Fh.t, T3.mv(Fh.R, [0, 0.045 * M.H, 0]));
    const held = C.props[s];
    add(CAM.depth(hc) - 0.5, () => {
      const items = segs.map((sg) => ({ d: CAM.depth(V3.lerp(sg.a, sg.b, 0.5)), fn: () => drawCapsule(sg.a, sg.b, sg.ra, sg.rb, sg.palm ? skinL : skinL, { tones: 2, seg: 6 }) }));
      if (held) { const T = gripT(C, Fh, held.kind); const d = OBJ.get(held.kind); const [lo, hi] = d.hull || boundsIn({ group: d.parts }, T3.id()); const cm = T3.apply(T, V3.mul(V3.add(lo, hi), 0.5)); items.push({ d: CAM.depth(cm) + (held.kind === "phone" ? 0.3 : 0), fn: () => drawObjAt(held.kind, T, held.st || {}, f) }); held.T = T; }
      items.sort((a, b) => b.d - a.d); for (const it of items) it.fn();
    }, "hand" + s);
  }
  // --- legs
  const under = C.long; // legs inside a long robe / dress are drawn first so the cloth always covers them
  const legCol = ["shorts"].includes(C.bot.kind) ? null : C.bot.col;
  for (const s of ["R", "L"]) {
    const Hj = J["hip" + s], K = J["kn" + s], A = J["an" + s];
    const thCol = C.bot.kind === "shorts" ? C.bot.col : C.bottomSkirt ? skinL : legCol || skinL, shCol = C.bot.kind === "shorts" || C.bottomSkirt || C.bot.kind === "dhoti" && false ? skinL : legCol || skinL;
    const showShin = !C.long; // under a full robe the shins only matter below the hem: drawn, and the robe covers what it covers
    add(CAM.depth(V3.lerp(Hj, K, 0.5)) + 3, () => { if (C.bot.kind === "shorts") { const m = V3.lerp(Hj, K, 0.6); drawCapsule(m, K, M.rTH[1] * 1.08, M.rSH[0], skinL); drawCapsule(Hj, m, M.rTH[0], M.rTH[1] * 1.25, thCol); } else drawCapsule(Hj, K, M.rTH[0], M.rTH[1], thCol); }, "th" + s, under);
    add(CAM.depth(V3.lerp(K, A, 0.5)) + 2, () => { drawCapsule(K, A, C.bot.kind === "shorts" ? M.rSH[0] : M.rTH[1], M.rSH[1], shCol); }, "sh" + s, under && false);
    const hl = J["heel" + s], toe = J["toe" + s], sh = C.shoes;
    add(CAM.depth(V3.lerp(hl, toe, 0.5)) + 1, () => {
      const footSkin = shade(skinL, -0.04), rr0 = 0.021 * M.H, rr1 = 0.019 * M.H;
      if (sh.kind === "bare") drawCapsule(hl, toe, rr0 * 0.95, rr1 * 0.85, footSkin);
      else if (sh.kind === "chappal") { const d = V3.sub(toe, hl); drawCapsule(V3.add(hl, [0, 0, -1.2]), V3.add(toe, [0, 0, -1.2]), rr0 * 0.7, rr1 * 0.7, sh.col, { tones: 1 }); drawCapsule(hl, toe, rr0 * 0.88, rr1 * 0.8, footSkin); const m = V3.add(V3.lerp(hl, toe, 0.62), [0, 0, 0.4]); drawCapsule(V3.add(m, V3.mul(rightOf(C._yaw || 0), 2.5)), V3.add(m, V3.mul(rightOf(C._yaw || 0), -2.5)), 0.9, 0.9, shade(sh.col, 0.1), { tones: 1 }); void d; }
      else { drawCapsule(V3.add(hl, [0, 0, 0.5]), toe, rr0 * 1.08, rr1 * 1.1, sh.col); if (sh.kind === "boots") drawCapsule(hl, V3.add(hl, [0, 0, 0.07 * M.H]), rr0 * 1.1, rr0 * 1.15, sh.col); }
    }, "foot" + s, false);
  }
  // --- clothes that hang (robe, kurta, coat tails, frock, skirt): cloth.js
  // legs are INSIDE a robe / dress / skirt (and the thighs inside a kurta): draw them between the back and the front of the cloth,
  // never in front of it. Only what shows below the hem stays visible (a leg can never poke out through the front of a robe).
  if (C.long || C.midLen || C.bottomSkirt) { const pd = CAM.depth(J.pelvis), inside = C.long || C.bottomSkirt ? /^(th|sh|foot)[RL]$/ : /^th[RL]$/;
    for (const p of parts) if (p.tag && inside.test(p.tag)) p.d = clamp(p.d, pd - 4, pd + 4); }
  if (C.long || C.midLen || C.bottomSkirt) for (const cp of clothParts(C, S, f)) parts.push(cp);
  // --- over-garments (shawl / dupatta / cape) and accessories
  if (C.over && C.over.kind !== "coat") for (const cp of overParts(C, S, f)) parts.push(cp);
  // --- head (face, hair, hat, beard, bandage)
  for (const hp of headParts(C, S, f)) parts.push(hp);
  for (const ap of accParts(C, S, f)) parts.push(ap);
  return parts;
}
// neckline, buttons, coat lapels, patterns: painted on the torso surface (only where it faces the camera)
function torsoDecals(C, S, rings) {
  const N = rings[0].length, top = C.top, kind = top.kind;
  // ring positions are given in 20ths of a turn (5 = the front) whatever the mesh resolution
  const at = (k, i) => { const k0 = Math.floor(k), k1 = Math.min(rings.length - 1, k0 + 1), t = k - k0, ii = (i * N) / 20, ia = Math.floor(ii), tb = ii - ia, i0 = ((ia % N) + N) % N, i1 = (i0 + 1) % N;
    return V3.lerp(V3.lerp(rings[k0][i0], rings[k0][i1], tb), V3.lerp(rings[k1][i0], rings[k1][i1], tb), t); };
  const front = 5; // the front of the body (angle 90 deg = +y)
  const vis = (p) => { const c = rings[3][0], cc = rings[3][Math.floor(N / 2)]; const cen = V3.mul(V3.add(c, cc), 0.5); return CAM.facing(p, V3.norm(V3.sub(p, cen))); };
  const poly3 = (pts, col) => { if (!pts.every(vis)) { if (!vis(pts[Math.floor(pts.length / 2)])) return; } fillSP(projPoly(pts), col, 0.6); };
  const neck = C.skin;
  if (["kurta", "kurti", "shirt", "robe", "dress", "frock", "blouse", "uniform"].includes(kind) || C.over && C.over.kind === "coat") {
    const deep = kind === "shirt" ? 4.7 : kind === "kurta" || kind === "robe" ? 4.75 : 5.15;
    poly3([at(5.6, front - 1.1), at(5.6, front + 1.1), at(deep, front)], neck);
    if (kind === "kurta" || kind === "shirt" || kind === "uniform") { const pc = shade(top.col, -0.12); for (let k = 3.4; k < 4.6; k += 0.42) { const p = at(k, front), q = CAM.proj(p); if (q && vis(p)) ell(q.x, q.y, 0.5 * q.k, 0.5 * q.k, top.col2 || pc); } }
  } else if (kind === "tshirt" || kind === "sweater") poly3([at(5.7, front - 1.2), at(5.7, front + 1.2), at(5.35, front + 0.6), at(5.3, front - 0.6)], neck);
  if (C.over && C.over.kind === "coat") { // open doctor's coat: inner top visible in the front strip, lapels
    const inner = top.col, coat = C.over.col;
    poly3([at(0.7, front - 1.05), at(0.7, front + 1.05), at(5.2, front + 0.75), at(5.2, front - 0.75)], inner);
    poly3([at(5.6, front - 1.2), at(4.1, front - 0.45), at(4.6, front - 1.6)], shade(coat, -0.08)); poly3([at(5.6, front + 1.2), at(4.1, front + 0.45), at(4.6, front + 1.6)], shade(coat, -0.08));
    const pk = [at(3.1, front - 2.1), at(3.1, front - 3.2), at(2.5, front - 3.2), at(2.5, front - 2.1)]; poly3(pk, shade(coat, -0.05));
  }
  if (top.pattern === "stripes") for (let k = 0.6; k < 5; k += 0.5) { const pts = []; for (let i = front - 4; i <= front + 4; i++) pts.push(at(k, i)); for (let i = front + 4; i >= front - 4; i--) pts.push(at(k + 0.12, i)); poly3(pts, shade(top.col, -0.1)); }
  if (top.belt || ["uniform"].includes(kind)) { const pts = []; for (let i = front - 4.5; i <= front + 4.5; i++) pts.push(at(1.85, i)); for (let i = front + 4.5; i >= front - 4.5; i--) pts.push(at(2.05, i)); poly3(pts, top.belt || "#3b2a20"); }
}

// draw a solved person now (inside its draw item). Legs under a long robe first, then everything back to front.
function drawPersonNow(C, S, f) {
  C._yaw = S.P.yaw || 0;
  const parts = personParts(C, S, f);
  const under = parts.filter((p) => p.under), rest = parts.filter((p) => !p.under);
  rest.sort((a, b) => b.d - a.d);
  const keep = LIGHT.fill; LIGHT.fill = C.fill ?? 0.75;
  try { for (const p of under) p.draw(); for (const p of rest) p.draw(); } finally { LIGHT.fill = keep; }
}
// a standing rest pose for a person at a floor point, facing yaw (used by sheets and as the base of motion.js)
function standPose(C, pos, yaw, extra = {}) {
  const M = C.M, fw = fwdOf(yaw), rt = rightOf(yaw);
  const root = [pos[0], pos[1], (pos[2] || 0) + M.pelvisZ - 0.4];
  const foot = (s) => { const sx = s === "R" ? 1 : -1; return V3.add([pos[0], pos[1], (pos[2] || 0) + M.ankleZ], V3.add(V3.mul(rt, sx * M.hipX * 1.05), V3.mul(fw, -1))); };
  return Object.assign({ root, yaw, legs: { R: { ik: foot("R"), foot: { yaw: yaw + 7 } }, L: { ik: foot("L"), foot: { yaw: yaw - 7 } } }, arms: { R: {}, L: {} }, face: {} }, extra);
}
