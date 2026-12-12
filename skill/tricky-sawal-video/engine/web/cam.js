// cam.js - REAL CAMERA WORK on the 3D world: shot sizes, angles, over-the-shoulder, POV, inserts, two-shots, moves,
// depth of field by depth bands, and SHOT3 (a film shot that renders a WORLD through a camera).
//
// SHOT3({ a, b, world: W, cam: (f, t, W) => CAMSPEC | CAMSPEC, dof: { focus: actorId | objId | [x,y,z], px: 6, near: 10 },
//         ui(f, t), hide: [actorIds], line: ["nisha", "baba"] (the 180-degree line), cross: false, name, grade })
// CAMSPEC = { pos, look, mm, roll } (world cm). Build it with the helpers below; they read the world at frame f, so a camera that
// frames a walking person follows them, and a reverse angle really is from the other side.
//
// SHOT SIZES (how much of the person the frame height holds):
//   ECU eyes / mouth only · CU head + neck · MCU head to mid chest · MS head to waist · MLS head to knees · FS whole body with
//   a little floor · WS the person small in the place · EWS the place, people tiny.  Insert: an object fills the frame.
// ANGLES: angle = where the camera stands around the subject, degrees from the direction they face (0 = straight in front,
//   +30 = front three-quarter from their right, 90 = profile from their right, 180 = from behind, -30 = from their left).
//   height: "eye" (default), "high" (looks down on them: weak, alone, watched), "low" (looks up: strong, scary, heroic),
//   "ground" (from the floor: feet, footprints, a tilt up the body), or a number in cm.
const SIZES = { ECU: 0.1, CU: 0.2, MCU: 0.33, MS: 0.5, MLS: 0.78, FS: 1.18, WS: 2.6, EWS: 7 };
const CAM3 = {};
// smoothed body point of an actor (so a camera following a walk does not bob with every step)
function actorAnchor(WD, id, f, what = "head") {
  const A = WD.actors[id]; if (!A) throw new Error("camera: no actor " + id);
  let acc = [0, 0, 0], n = 0; for (let k = -6; k <= 6; k += 3) { const b = actorBase(A, f + k); acc = V3.add(acc, b.root); n++; } acc = V3.mul(acc, 1 / n);
  const S = A._S && A._S._f === f ? A._S : actorSolve(A, f), M = A.C.M, dz = S.J.head[2] - S.J.pelvis[2];
  const yaw = S.P.yaw || 0;
  const head = [acc[0] + (S.J.head[0] - S.J.pelvis[0]) * 0.6, acc[1] + (S.J.head[1] - S.J.pelvis[1]) * 0.6, acc[2] + dz];
  const top = V3.add(head, [0, 0, M.r * 1.12]), eyes = V3.add(head, [0, 0, M.r * 0.05]), chest = [acc[0], acc[1], acc[2] + (M.chestZ - M.pelvisZ) * (dz / (M.headZ - M.pelvisZ))];
  const feet = [acc[0], acc[1], 0];
  return { root: acc, head, top, eyes, chest, feet, yaw, M, S, faceYaw: yaw + (S.P.head ? 0 : 0) };
}
// frame a vertical span [zTop, zBottom] of a subject at point c, from direction yawCam (bearing camera -> subject)
function frameSpan(c, top, span, yawCam, o = {}) {
  const mm = o.mm || 50, fpx = (mm / 36) * W, d = (span * fpx) / (H * 0.9);
  const hgt = o.height ?? "eye";
  let camZ = typeof hgt === "number" ? hgt : hgt === "high" ? top[2] + Math.max(30, span * 0.45) : hgt === "low" ? Math.max(20, top[2] - span * 0.9 - 25) : hgt === "ground" ? 14 : top[2] - span * 0.22;
  const back = fwdOf(yawCam), pos = [c[0] - back[0] * d, c[1] - back[1] * d, camZ];
  // aim so the top of the head sits just under the top of frame (headroom), the rest of the span below it
  const frameH = span / 0.9, head = o.headroom ?? (span < 0.25 * 170 ? -0.02 : span > 0.6 * 170 ? 0.07 : 0.05), aimZ = top[2] + frameH * head - frameH / 2; // headroom: the top of the head sits `head` of the frame height below the top edge (CU crops the hair a little)
  let look = [c[0], c[1], aimZ];
  // lead room: the subject sits off-centre, looking into the larger side of the frame (o.side: -1 left third, +1 right third)
  if (o.off) { const r = rightOf(yawCam); look = V3.add(look, V3.mul(r, -o.off * d * (W / 2) / fpx)); }
  return { pos, look, mm, roll: o.roll || 0 };
}
// a camera never stands inside a wall or outside the room it films: if the framing distance would put it beyond the room's walls,
// it moves in (25 cm from the wall) and the lens widens so the framing stays the same (real crews do exactly this in small rooms).
// o.outside: true lets a shot look in from outside (through a door / window: keep the wall, the opening frames the shot).
CAM3.fit = (WD, spec, subj, o = {}) => {
  if (o.outside || !WD.stage) return spec; const p = spec.pos;
  for (const rm of WD.stage.rooms || []) {
    const inR = (q, m = 0) => q[0] > rm.x0 + m && q[0] < rm.x1 - m && q[1] > rm.y0 + m && q[1] < rm.y1 - m;
    if (!inR(subj) || inR(p, 25)) continue;
    let lo = 0, hi = 1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2, q = V3.lerp(subj, p, m); if (inR(q, 25)) lo = m; else hi = m; }
    const np = V3.lerp(subj, p, lo), d0 = V3.dist(p, spec.look), d1 = Math.max(30, V3.dist(np, spec.look));
    const z = Math.min(np[2], (rm.h || 290) - 25);
    return Object.assign({}, spec, { pos: [np[0], np[1], z], mm: clamp(spec.mm * d1 / d0, 12, 200), fitted: true });
  }
  return spec;
};
// does the line of sight from p to q pass through another person's head or body (or start inside them)? returns a hit count
function blocked(WD, p, q, f, skip = []) {
  let n = 0;
  for (const B of WD.alist) { if (skip.includes(B.id)) continue; const S = B._S && B._S._f === f ? B._S : actorSolve(B, f), M = B.C.M;
    const caps = [[S.J.head, S.J.head, M.r * 1.5], [S.J.neck, S.J.pelvis, M.H * 0.12], [S.J.hipR, S.J.knR, M.H * 0.06], [S.J.hipL, S.J.knL, M.H * 0.06], [S.J.shR, S.J.wrR, M.H * 0.045], [S.J.shL, S.J.wrL, M.H * 0.045]];
    for (let i = 0; i <= 24; i++) { const x = V3.lerp(p, q, i / 24 * 0.92); for (const [a, b, r] of caps) { const ab = V3.sub(b, a), L2 = V3.dot(ab, ab), u = L2 ? clamp(V3.dot(V3.sub(x, a), ab) / L2) : 0; if (V3.dist(x, V3.add(a, V3.mul(ab, u))) < r) { n++; break; } } } }
  return n;
}
// does the line of sight p -> q pass through a room WALL (anywhere but a door / window opening)? returns the number of walls crossed.
// Real cameras film through doors and windows, never through walls: every camera helper scores this, and QA (S1) reports it.
function wallBlocked(WD, p, q) {
  let n = 0;
  for (const rm of (WD.stage && WD.stage.rooms) || []) {
    const walls = { S: [1, rm.y0, rm.x0, rm.x1], N: [1, rm.y1, rm.x0, rm.x1], W: [0, rm.x0, rm.y0, rm.y1], E: [0, rm.x1, rm.y0, rm.y1] };
    for (const k in walls) { if ((rm.skip || []).includes(k)) continue; const [ax, line, lo, hi] = walls[k];
      const a = ax ? p[1] : p[0], b = ax ? q[1] : q[0]; if ((a - line) * (b - line) > 0 || a === b) continue;
      const t = (line - a) / (b - a), along = ax ? L(p[0], q[0], t) : L(p[1], q[1], t), z = L(p[2], q[2], t); if (along < lo || along > hi || z > (rm.h || 290)) continue;
      const s0 = along - lo, open = (rm.openings || []).some((o) => o.wall === k && s0 > o.at + 3 && s0 < o.at + o.w - 3 && z > (o.z0 ?? 0) && z < (o.z1 ?? 210));
      if (!open) n++; }
  }
  return n;
}
// how much of the subject do other people cover (their body points that fall inside the subject's screen box, nearer than it)?
function inFrameBlock(WD, sp, A, f, id, box) {
  const keep = { pos: CAM.pos, yaw: CAM.yaw, pitch: CAM.pitch, roll: CAM.roll, mm: CAM.mm }; CAM.look(sp.pos, sp.look, sp.mm, sp.roll || 0);
  const JN = ["head", "neck", "chest", "waist", "pelvis", "shR", "shL", "elR", "elL", "wrR", "wrL", "hipR", "hipL", "knR", "knL"];
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, dS = 0;
  const pts = box ? box : (A.S ? JN.map((k) => A.S.J[k]).filter(Boolean) : [A.eyes]);
  for (const p of pts) { const q = CAM.proj(p); if (!q) continue; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); dS = Math.max(dS, q.d); }
  const mx = (x1 - x0) * 0.2 + 30, my = (y1 - y0) * 0.15 + 30; x0 = Math.max(0, x0 - mx); x1 = Math.min(W, x1 + mx); y0 = Math.max(0, y0 - my); y1 = Math.min(H, y1 + my);
  let n = 0;
  for (const B of WD.alist) { if (B.id === id) continue; const S = B._S && B._S._f === f ? B._S : actorSolve(B, f);
    for (const k of JN) { const p = S.J[k]; if (!p) continue; const q = CAM.proj(p); if (q && q.d < dS && q.x > x0 && q.x < x1 && q.y > y0 && q.y < y1) n++; } }
  CAM.set(keep); return n;
}
// a single on one person
CAM3.single = (WD, f, id, o = {}) => {
  const A = actorAnchor(WD, id, f); const frac = SIZES[o.size || "MCU"], size = frac <= 0.5 ? frac * A.M.H : Math.max(frac * A.top[2], 0.5 * A.M.H), faceYaw = o.faceYaw ?? A.yaw;
  const c = size > 1.0 * A.M.H ? A.root : A.head;
  // camera stands at faceYaw + angle, looking back at the subject; lead room on the side they look to
  const make = (ang) => CAM3.fit(WD, frameSpan([c[0], c[1], 0], A.top, size, faceYaw + 180 + ang, Object.assign({ off: o.off ?? (Math.abs(ang) > 10 ? -Math.sign(ang) * 0.18 : 0) }, o)), A.eyes, o);
  // a single must see its subject: if other people would cover the frame in front of them, the camera swings round
  const base = o.angle ?? 25; if (o.clear === false) return make(base);
  let best = 1e9, bestS = null;
  for (const dA of [0, 10, -10, 20, -20, 30, -30, 45, -45, 60, -60]) { const sp = make(base + dA), sc = inFrameBlock(WD, sp, A, f, id) + 3 * blocked(WD, sp.pos, A.eyes, f, [id]) + 8 * wallBlocked(WD, sp.pos, A.eyes) + Math.abs(dA) * 0.004; if (sc < best) { best = sc; bestS = sp; bestS.angle = base + dA; } if (sc < 0.05) break; }
  return bestS;
};
// over the shoulder: camera behind `over`'s shoulder (side "R" | "L" of over's body), looking at `at`'s face
CAM3.ots = (WD, f, over, at, o = {}) => {
  // side "auto" (or none given): the shoulder whose camera sees the subject through no wall / door jamb and past no one else
  if (!o.side || o.side === "auto") { const Ab0 = actorAnchor(WD, at, f); let best = null, bs = 1e9;
    for (const sd of ["R", "L"]) { const sp = CAM3.ots(WD, f, over, at, Object.assign({}, o, { side: sd })), sc = 8 * wallBlocked(WD, sp.pos, Ab0.eyes) + 3 * blocked(WD, sp.pos, Ab0.eyes, f, [at, over]) + (sd === "R" ? 0 : 0.1); if (sc < bs) { bs = sc; best = sp; } }
    return best; }
  // Solved like a camera operator does it: the lens is chosen for the subject's shot size, then the camera slides sideways until
  // the near shoulder sits at the frame edge (about 1/8 of the width in) while the subject's eyes sit on the other third.
  const B = actorAnchor(WD, over, f), Ab = actorAnchor(WD, at, f), side = o.side === "L" ? -1 : 1;
  const dir = V3.norm([Ab.eyes[0] - B.eyes[0], Ab.eyes[1] - B.eyes[1], 0]), rt = [dir[1], -dir[0], 0];
  const sh = V3.add(B.eyes, V3.add(V3.mul(rt, side * B.M.shX * 0.95), [0, 0, -B.M.r * 1.45]));
  const back = o.back ?? 75, D = Math.hypot(Ab.eyes[0] - B.eyes[0], Ab.eyes[1] - B.eyes[1]) + back, span = SIZES[o.size || "MCU"] * Ab.M.H;
  const mm = clamp(o.mm || (36 * D * H * 0.9) / (span * W), 24, 100), fpx = (mm / 36) * W;
  const shX = -side * (o.edge ?? 0.36) * W, subX = side * (o.off ?? 0.14) * W, z = B.eyes[2] + (o.up ?? 4);
  let lat = side * 12, pos, look;
  for (let it = 0; it < 6; it++) {
    pos = V3.add(V3.add(sh, V3.mul(dir, -back)), V3.add(V3.mul(rt, lat), [0, 0, 0])); pos[2] = z;
    const aim = V3.add(Ab.eyes, [0, 0, -span * 0.26]), dd = V3.dist2(pos, aim), cr = rightOf(yawTo(pos, aim));
    look = V3.sub(aim, V3.mul(cr, subX / fpx * dd));
    CAM.look(pos, look, mm); const q = CAM.proj(V3.add(sh, [0, 0, B.M.r * 0.5])); if (!q) { lat += side * 10; continue; }
    const err = (q.x - W / 2) - shX; lat += (err / fpx) * q.d * 0.9;
  }
  return CAM3.fit(WD, { pos, look, mm, roll: o.roll || 0, fgActor: over }, Ab.eyes, o);
};
// two people in one frame, camera on one side of the line between them
CAM3.two = (WD, f, a, b, o = {}) => {
  const A1 = actorAnchor(WD, a, f), B1 = actorAnchor(WD, b, f), mid = V3.lerp(A1.eyes, B1.eyes, 0.5), ab = V3.sub(B1.eyes, A1.eyes), sep = Math.hypot(ab[0], ab[1]);
  const lineYaw = yawTo(A1.eyes, B1.eyes), side = o.side ?? 1, yawCam = lineYaw - 90 * side + (o.angle ?? 0);
  const mm = o.mm || 35, fpx = (mm / 36) * W, size = SIZES[o.size || "MS"] * Math.max(A1.M.H, B1.M.H), widthNeed = sep + 90;
  const d = Math.max((size * fpx) / (H * 0.9), (widthNeed * fpx) / (W * 0.85));
  const pos = V3.add([mid[0], mid[1], 0], V3.add(V3.mul(fwdOf(yawCam), -d), [0, 0, typeof o.height === "number" ? o.height : Math.max(A1.top[2], B1.top[2]) - size * 0.22 + (o.height === "high" ? 60 : o.height === "low" ? -60 : 0)]));
  const top = Math.max(A1.top[2], B1.top[2]); const look = [mid[0], mid[1], top - size * 0.57];
  return CAM3.fit(WD, { pos, look, mm }, mid, o);
};
// insert / close-up of an object (its centre, from a bearing and height), lens by size: o.fill = cm across the frame
CAM3.insert = (WD, f, id, o = {}) => {
  const inst = WD.objs[id]; let c;
  if (inst) { const { place } = objState(WD, inst, f); const T = objWorldT(WD, inst, f); const d = OBJ.get(inst.kind), s = d.size || [10, 10, 10]; c = T3.apply(T, [0, 0, s[2] * 0.5]);
    if (place.hand) { const A = WD.actors[place.hand[0]]; if (!A._S || A._S._f !== f) actorSolve(A, f); c = T3.apply(objWorldT(WD, inst, f), [0, 0, s[2] * 0.5]); } }
  else c = targetPos(WD, id, f);
  c = V3.add(c, o.shift || [0, 0, 0]);
  const mm = o.mm || 60, fpx = (mm / 36) * W, fill = o.fill || 40, d = (fill * fpx) / W, elev = (o.elev ?? 35) * D2R;
  const make = (yawCam) => ({ pos: V3.add(c, [-Math.sin(yawCam * D2R) * Math.cos(elev) * d, -Math.cos(yawCam * D2R) * Math.cos(elev) * d, Math.sin(elev) * d]), look: c, mm, roll: o.roll || 0 });
  const box = [V3.add(c, [-fill / 3, 0, -fill / 4]), V3.add(c, [fill / 3, 0, fill / 4]), V3.add(c, [0, -fill / 3, 0]), V3.add(c, [0, fill / 3, 0])];
  let best = 1e9, bestS = null; const base = o.yaw ?? 0;
  for (const dA of [0, 20, -20, 40, -40, 60, -60, 90, -90, 180]) { const sp = make(base + dA); if (o.clear === false) return sp; const sc = inFrameBlock(WD, sp, { eyes: c }, f, null, box) + 3 * blocked(WD, sp.pos, c, f, []) + 8 * wallBlocked(WD, sp.pos, c) + Math.abs(dA) * 0.002; if (sc < best) { best = sc; bestS = sp; } if (sc < 0.05) break; }
  return bestS;
};
// point of view: from the eyes of `who`, looking at target (actor / object / point)
CAM3.pov = (WD, f, who, target, o = {}) => { const A = actorAnchor(WD, who, f), t = targetPos(WD, target, f), dir = V3.norm(V3.sub(t, A.eyes));
  return { pos: V3.add(A.eyes, V3.mul(dir, A.M.r * 1.3)), look: t, mm: o.mm || 35, roll: (o.sway ? Math.sin(f * 0.07) * 1.5 : 0), hide: [who] }; };
// a fixed camera placed in the world: from a point, at a point (wide shots, establishing shots, a camera on a tripod)
CAM3.fixed = (pos, look, mm = 28, roll = 0) => ({ pos, look, mm, roll });
// establishing: around a centre point from a bearing, distance and height
CAM3.around = (c, yawCam, dist, height, mm = 28, lookZ) => ({ pos: [c[0] - Math.sin(yawCam * D2R) * dist, c[1] - Math.cos(yawCam * D2R) * dist, height], look: [c[0], c[1], lookZ ?? c[2] ?? 100], mm });
// a move between two camera specs over the shot (dolly / push-in / pull-out / pan / tilt / crane): CAM3.move(specA, specB, t, T, ease)
CAM3.move = (A, B, t, T, e = eio) => { const u = e(clamp(t / Math.max(1, T))); return { pos: V3.lerp(A.pos, B.pos, u), look: V3.lerp(A.look, B.look, u), mm: L(A.mm, B.mm, u), roll: L(A.roll || 0, B.roll || 0, u), fgActor: A.fgActor || B.fgActor, hide: A.hide || B.hide }; };
// handheld feel (small, slow, never shaky unless o.shake)
CAM3.hand = (c, f, amt = 1) => { const n = (k) => Math.sin(f * 0.031 * k + k) * 0.6 + Math.sin(f * 0.053 * k + 2 * k) * 0.4; return Object.assign({}, c, { look: V3.add(c.look, [n(1) * 1.2 * amt, n(2) * 1.2 * amt, n(3) * 0.8 * amt]), roll: (c.roll || 0) + n(4) * 0.3 * amt }); };

// ---------------------------------------------------------------- SHOT3: render a world through a camera
function applyCam(spec) { CAM.look(spec.pos, spec.look, spec.mm || 35, spec.roll || 0); }
// split a person item at desk / table / counter heights so the furniture top sits between the legs and the chest
function personSlices(WD, items) {
  const out = [], surf = [];
  for (const it of items) if (it.obj && /:top$/.test(it.name)) { const d = OBJ.get(it.obj.kind); if (d.anchors && d.anchors.top && d.anchors.top.surface && d.anchors.top.at[2] > 50 && d.anchors.top.at[2] < 120) surf.push(it); }
  for (const it of items) {
    if (!it.person || !surf.length) { out.push(it); continue; }
    const h = it.hull; let cut = null;
    for (const s of surf) { const sh = s.hull; const z = sh.c[2] + sh.h[2]; if (z < h.c[2] - h.h[2] + 30 || z > h.c[2] + h.h[2] - 30) continue;
      // footprints overlap (with a margin): the person is at / behind / in front of this surface
      const ov = (() => { const ax = hullAxes(sh); for (const n of [ax[0], ax[1], hullAxes(h)[0], hullAxes(h)[1]]) { const ia = projIv(h, hullAxes(h), n), ib = projIv(sh, ax, n); if (ia[1] < ib[0] - 25 || ib[1] < ia[0] - 25) return false; } return true; })();
      if (ov) { cut = z; break; } }
    if (cut == null) { out.push(it); continue; }
    const z0 = h.c[2] - h.h[2], z1 = h.c[2] + h.h[2], c = h.c;
    const line = () => { const r = CAM.R, a = CAM.proj(V3.add([c[0], c[1], cut], V3.mul(r, -200))), b = CAM.proj(V3.add([c[0], c[1], cut], V3.mul(r, 200))), lo = CAM.proj([c[0], c[1], z0]); return a && b && lo ? { a, b, lo } : null; };
    const clipSide = (below) => { const ln = line(); if (!ln) return; const { a, b, lo } = ln; const nx = -(b.y - a.y), ny = b.x - a.x, sLo = Math.sign((lo.x - a.x) * nx + (lo.y - a.y) * ny) || 1, s = below ? sLo : -sLo;
      const k = 1e5, ux = (b.x - a.x), uy = (b.y - a.y), ul = Math.hypot(ux, uy) || 1, dx = ux / ul * k, dy = uy / ul * k, ox = nx / ul * k * s, oy = ny / ul * k * s;
      g.beginPath(); g.moveTo(a.x - dx, a.y - dy); g.lineTo(a.x + dx, a.y + dy); g.lineTo(a.x + dx + ox, a.y + dy + oy); g.lineTo(a.x - dx + ox, a.y - dy + oy); g.closePath(); g.clip(); };
    const lower = Object.assign({}, it, { name: it.name + ":low", hull: { c: [c[0], c[1], (z0 + cut) / 2], yaw: h.yaw, h: [h.h[0], h.h[1], (cut - z0) / 2 - 0.5] }, draw: () => { g.save(); clipSide(true); it.draw(); g.restore(); } });
    const upper = Object.assign({}, it, { name: it.name, hull: { c: [c[0], c[1], (cut + z1) / 2 + 0.5], yaw: h.yaw, h: [h.h[0], h.h[1], (z1 - cut) / 2] }, draw: () => { g.save(); clipSide(false); it.draw(); g.restore(); } });
    out.push(lower, upper);
  }
  return out;
}
const dofBuf = (() => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; })();
function drawWorldFrame(WD, f, spec, o = {}) {
  applyCam(spec);
  const hide = (o.hide || []).concat(spec.hide || []);
  let items = worldItems(WD, f, { hide, cam: spec, cut: o.cut });
  items = personSlices(WD, items);
  if (WD.stage && WD.stage.sky) WD.stage.sky(f); // sky / horizon / far panorama (screen space, from the camera's yaw and pitch)
  const sorted = sortItems(items);
  // depth of field: focus distance -> blur bands
  let focusD = null; if (o.dof && o.dof.focus !== undefined) { const fp = typeof o.dof.focus === "string" ? (WD.actors[o.dof.focus] ? WD.actors[o.dof.focus]._S.J.head : targetPos(WD, o.dof.focus, f)) : o.dof.focus; focusD = CAM.depth(fp); }
  const band = (it) => { if (focusD == null) return 0; if (it.layer === -1) return 0; const d = it._d ?? CAM.depth(it.hull.c), near = it.name === spec.fgActor || (spec.fgActor && it.name === spec.fgActor + ":low");
    if (near || d < focusD * 0.55) return o.dof.near ?? 10; if (d > focusD * 1.45 + 60) return Math.min(o.dof.px ?? 6, (o.dof.px ?? 6) * clamp((d - focusD) / (focusD * 1.5))) || 0; return 0; };
  let run = [], runB = -1;
  const flush = () => { if (!run.length) return; if (runB < 0.4) { for (const it of run) it.draw(); } else { const keep = g; const bx2 = dofBuf.getContext("2d"); bx2.setTransform(1, 0, 0, 1, 0, 0); bx2.clearRect(0, 0, W, H); g = bx2; g.lineJoin = "round"; g.lineCap = "round"; try { for (const it of run) it.draw(); } finally { g = keep; } g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.filter = `blur(${runB.toFixed(1)}px)`; g.drawImage(dofBuf, 0, 0); g.filter = "none"; g.restore(); } run = []; };
  for (const it of sorted) { let b = band(it); b = Math.round(b * 2) / 2; if (b !== runB) { flush(); runB = b; } run.push(it); }
  flush();
  // light grade: night / evening ambient, glows of lamps on top
  if (LIGHT.amb) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "multiply"; g.globalAlpha = LIGHT.amb.a ?? 0.3; g.fillStyle = LIGHT.amb.col; g.fillRect(0, 0, W, H); g.restore(); }
  fxScreen(WD, f);
  if (WD.stage && WD.stage.post) WD.stage.post(f);
  for (const L2 of LIGHT.points) if (L2.glow !== false) { const q = CAM.proj(L2.pos); if (q && q.x > -200 && q.x < W + 200 && q.y > -200 && q.y < H + 200) glowC(q.x, q.y, Math.min(600, (L2.r || 300) * 0.25 * q.k), L2.col || "255,220,160", 0.08 * (L2.i ?? 1)); }
  return sorted;
}
const SHOT3 = (s) => {
  s.kind3 = true;
  s.bg = null; s.still = true;
  s.render = (f) => { const t = f - s.a; let spec0 = typeof s.cam === "function" ? s.cam(f, t, s.world) : s.cam;
    // a real camera is never dead still: a slow push-in (s.push of the distance over the shot, default 4 %) and a handheld breath
    // (s.breath, default 0.3). s.locked: true keeps a tripod-still frame (only when the story wants stillness, e.g. a held tableau).
    if (!s.locked) { const u = clamp(t / Math.max(1, s.b - s.a)), push = s.push ?? 0.04; spec0 = CAM3.hand(Object.assign({}, spec0, { pos: V3.lerp(spec0.pos, spec0.look, push * eio(u)) }), f, s.breath ?? 0.3); }
    s._spec = spec0; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = s.clear || "#000"; g.fillRect(0, 0, W, H); drawWorldFrame(s.world, f, spec0, s); };
  return SHOT(s);
};
// film.js calls s.render when it exists (see drawShot)
