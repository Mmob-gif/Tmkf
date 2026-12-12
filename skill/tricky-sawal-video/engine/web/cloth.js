// cloth.js - clothes that HANG: robes, kurtas, coat tails, frocks, skirts, lehengas, shawls, dupattas, capes.
// Cloth is solved every frame from the body, never drawn as a stiff shape:
//  * it hangs from the hips (or the shoulders for a shawl / cape) and falls straight down with gravity (plus a little A-line flare),
//  * it can never pass through the body or what the body sits on: it lies OVER the thighs and knees of a seated person,
//    falls straight down in front of the shins from the knees, hangs off the edges of the seat, and the hem pools on the floor
//    when there is more cloth than height,
//  * it trails behind a walking or running body, swings, and blows in the wind (WIND3) only where the scene has wind,
//  * folds: the surface ripples around the body, more towards the hem; the lit / dark sides come from the set's light,
//  * kurtas have side slits, an open coat has its front open, the inside of the cloth shows darker.
// Colliders: the person's own legs (capsules) + C.colliders (boxes: the seat they sit on, a cot, a step), set by scene.js.
let WIND3 = [0, 0, 0]; // world wind vector, cm per frame-ish (scene sets it: 0 indoors)

function capsSupport(caps, cx, cy, u, z) { // max extent along horizontal unit u (from centre cx, cy) of capsule cross-sections at height z
  let best = -1e9;
  for (const [a, b, ra, rb] of caps) for (let i = 0; i <= 10; i++) { const t = i / 10, P = V3.lerp(a, b, t), rr = L(ra, rb, t), dz = Math.abs(P[2] - z); if (dz >= rr) continue;
    const half = Math.sqrt(rr * rr - dz * dz), s = (P[0] - cx) * u[0] + (P[1] - cy) * u[1] + half; if (s > best) best = s; }
  return best;
}
function boxSupport(boxes, cx, cy, u, z) {
  let best = -1e9;
  for (const b of boxes) { if (z > b.c[2] + b.h[2] || z < b.c[2] - b.h[2]) continue; const ax = hullAxes(b); const s = (b.c[0] - cx) * u[0] + (b.c[1] - cy) * u[1] + b.h[0] * Math.abs(ax[0][0] * u[0] + ax[0][1] * u[1]) + b.h[1] * Math.abs(ax[1][0] * u[0] + ax[1][1] * u[1]); if (s > best) best = s; }
  return best;
}
// drape a hanging cloth tube. o = { anchors: [world points around the body, ring order], cx, cy (axis), yaw, len (cm along the cloth),
//   flare (cm out per cm down), caps, boxes, vel, seed, folds, skip: (j) => bool (strip without cloth: open front), slit: { at: [strip idx], z } }
function drapeTube(o) {
  const n = o.anchors.length, strips = [], dz = o.step || 3;
  for (let j = 0; j < n; j++) {
    const A = o.anchors[j]; let vx = A[0] - o.cx, vy = A[1] - o.cy; let rho = Math.hypot(vx, vy) || 1; const u = [vx / rho, vy / rho];
    const pts = [A.slice()]; let z = A[2], len = 0; const lenJ = o.len * (o.lenMul ? o.lenMul(j) : 1);
    while (len < lenJ - 0.01) {
      let z1 = z - dz; if (z1 < 0.6) z1 = 0.6;
      const ext = Math.max(capsSupport(o.caps, o.cx, o.cy, u, z1), boxSupport(o.boxes || [], o.cx, o.cy, u, z1)) + 1.4;
      let r1 = Math.max(rho + (o.flare || 0) * (z - z1), ext);
      let seg = Math.hypot(r1 - rho, z - z1);
      if (z - z1 < 0.01) { // on the floor: the rest of the cloth pools outward
        const rem = lenJ - len; r1 = rho + rem * 0.55; pts.push([o.cx + u[0] * r1, o.cy + u[1] * r1, 0.6]); len = lenJ; break; }
      if (len + seg > lenJ) { const k = (lenJ - len) / seg; r1 = rho + (r1 - rho) * k; z1 = z - (z - z1) * k; seg = lenJ - len; }
      pts.push([o.cx + u[0] * r1, o.cy + u[1] * r1, z1]); len += seg; rho = r1; z = z1;
    }
    strips.push({ pts, u });
  }
  // folds, motion lag, wind, sway (more towards the hem). Stays clear of the floor.
  const vel = o.vel || [0, 0, 0], sp = Math.hypot(vel[0], vel[1]);
  // motion lag: the hem trails a walk by ~12 cm and a run by ~25 cm at most (cloth is light, but it is not a wedding train)
  const lagMax = 25, lk = Math.min(5, lagMax / Math.max(0.01, sp)), lvx = -vel[0] * lk, lvy = -vel[1] * lk;
  for (let j = 0; j < n; j++) { const s = strips[j], N2 = s.pts.length - 1; for (let i = 1; i <= N2; i++) { const k = i / Math.max(1, N2), drop = (s.pts[0][2] - s.pts[i][2]) / Math.max(30, o.len);
      const fold = (o.folds ?? 1) * (0.022 + 0.03 * k) * Math.sin(j * (Math.PI * 2 / n) * 7 + (o.seed || 0)) * Math.min(1, drop * 2.2);
      const P = s.pts[i]; const rx = P[0] - o.cx, ry = P[1] - o.cy;
      let ox = rx * fold, oy = ry * fold;
      const lag = clamp(drop, 0, 1) ** 1.4; ox += (lvx + WIND3[0] * 18) * lag; oy += (lvy + WIND3[1] * 18) * lag;
      const sw = Math.sin((o.f || 0) * (0.08 + sp * 0.03) + j * 0.5 + (o.seed || 0)) * (0.4 + sp * 1.2 + V3.len(WIND3) * 3) * lag;
      ox += -s.u[1] * sw; oy += s.u[0] * sw; P[0] += ox; P[1] += oy; } }
  return strips;
}
// a person lying down: cloth lies ALONG the body (on a cot / the floor gravity presses it flat onto the body), so the drape is
// solved in the body's own upright frame and mapped back to the world. Standing / sitting people drape in the world (true gravity).
function bodyLying(S) { const R = S.F.pelvis.R; return R[8] < 0.6; }
function drapeBody(S, C, o) {
  if (!bodyLying(S)) return drapeTube(o);
  const R = S.F.pelvis.R, t = S.F.pelvis.t, Rt = [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]], h = C.M.pelvisZ;
  const toL = (p) => V3.add(T3.mv(Rt, V3.sub(p, t)), [0, 0, h]), toW = (p) => V3.add(T3.mv(R, V3.sub(p, [0, 0, h])), t);
  const lo = Object.assign({}, o, { anchors: o.anchors.map(toL), cx: 0, cy: 0, caps: (o.caps || []).map(([a, b, ra, rb]) => [toL(a), toL(b), ra, rb]), boxes: [], vel: [0, 0, 0], folds: (o.folds ?? 1) * 0.5 });
  return drapeTube(lo).map((st) => ({ pts: st.pts.map(toW), u: st.u }));
}
// draw a draped tube as a cloth surface: outside lit / dark by its folds, inside darker; hem line; panels where skip / slits say
function drawDrape(strips, col, inner, o = {}) {
  const n = strips.length, faces = [], skip = o.skip || (() => false);
  for (let j = 0; j < n; j++) { const j2 = (j + 1) % n; if (skip(j) || (o.open && j2 === 0 && o.open)) continue; const A = strips[j].pts, B = strips[j2].pts, m = Math.min(A.length, B.length);
    for (let i = 0; i < m - 1; i++) {
      if (o.slit && o.slit.at.includes(j) && A[i + 1][2] < o.slit.z) continue;
      const q = [A[i], B[i], B[i + 1], A[i + 1]]; faces.push(q); }
    // ragged ends: close the longer strip with a triangle
    if (A.length > m) for (let i = m - 1; i < A.length - 1; i++) faces.push([A[i], B[m - 1], A[i + 1]]);
    if (B.length > m) for (let i = m - 1; i < B.length - 1; i++) faces.push([A[m - 1], B[i], B[i + 1]]);
  }
  const out = [];
  for (const q of faces) { const n0 = V3.norm(V3.cross(V3.sub(q[q.length - 1], q[0]), V3.sub(q[1], q[0]))), mid = q.length === 4 ? V3.mul(V3.add(q[0], q[2]), 0.5) : V3.mul(V3.add(V3.add(q[0], q[1]), q[2]), 1 / 3);
    // outward normal: faces are wound so cross(B - A, down) points out
    const front = CAM.facing(mid, n0); out.push({ q, d: CAM.depth(mid), c: front ? shadeFace(col, V3.norm([n0[0], n0[1], n0[2] * 0.35]), mid, 2) : hazeC(shade(inner || col, -0.3), mid) }); }
  out.sort((a, b) => b.d - a.d); for (const fc of out) fillSP(projPoly(fc.q), fc.c, 1.1);
  if (o.hem !== false) { const hc = shade(col, -0.2); for (let j = 0; j < n; j++) { const j2 = (j + 1) % n; if (skip(j)) continue; const a = strips[j].pts[strips[j].pts.length - 1], b = strips[j2].pts[strips[j2].pts.length - 1]; const m = V3.mul(V3.add(a, b), 0.5); if (CAM.depth(m) < 1e9) line3(a, b, 0.9, hc, 0.8); } }
}
// the skirt part of a person's clothes -> two draw parts (back half, front half) for correct sorting with arms / hands
function clothParts(C, S, f) {
  const { J, F, P } = S, M = C.M, rings = C._rings || [];
  if (!rings.length) return [];
  const top = C.top, kind = top.kind, isTop = C.long || C.midLen, col = isTop ? (C.over && C.over.kind === "coat" ? top.col : top.col) : C.bot.col;
  // where the cloth hangs from: the hip ring (robe / kurta / frock / coat) or the waist (skirt / lehenga)
  const ringIdx = isTop ? 1 : 2, anchors = rings[ringIdx].map((p) => p.slice());
  const len = isTop ? C.skirtLen : (C.bot.kind === "lehenga" ? M.pelvisZ - 2 : M.H * 0.22);
  const caps = [];
  for (const s of ["R", "L"]) { caps.push([J["hip" + s], J["kn" + s], M.rTH[0], M.rTH[1]], [J["kn" + s], J["an" + s], M.rTH[1], M.rSH[1]], [J["heel" + s], J["toe" + s], 0.024 * M.H, 0.022 * M.H]); }
  // the seat / pelvis block (so a seated robe never goes through the chair seat)
  caps.push([V3.add(J.pelvis, [0, 0, -M.H * 0.04]), V3.add(J.pelvis, [0, 0, -M.H * 0.01]), M.rings[1][2] * 0.95, M.rings[1][2] * 0.95]);
  const flare = kind === "robe" ? 0.07 : kind === "dress" ? 0.12 : kind === "frock" ? 0.3 : kind === "coat" ? 0.05 : kind === "kurta" || kind === "kurti" ? 0.06 : C.bot.kind === "lehenga" ? 0.35 : 0.15;
  const strips = drapeBody(S, C, { anchors, cx: J.pelvis[0], cy: J.pelvis[1], len, flare, caps, boxes: C.colliders || [], vel: P.vel, seed: C.seed, f, folds: kind === "robe" ? 1.2 : 1 });
  const N = anchors.length, front = N / 4;
  const openCoat = C.over && C.over.kind === "coat" ? null : kind === "coat" || top.open;
  const skip = openCoat ? (j) => Math.abs(((j - front + N) % N) - 0) < 1 || Math.abs(((j - front + N) % N) - N) < 1 : null;
  const slit = kind === "kurta" || kind === "kurti" ? { at: [0, N / 2 - 1, N / 2, N - 1], z: J.pelvis[2] - M.H * 0.1 } : null;
  // split into back / front halves around the pelvis depth
  const pd = CAM.depth(J.pelvis);
  const half = (wantFront) => strips.map((s) => s); void half;
  const out = [];
  const inner = shade(col, -0.1);
  out.push({ d: pd + 6, draw: () => drawDrape(strips.map((s) => ({ pts: s.pts, u: s.u })), col, inner, { skip: (j) => (skip && skip(j)) || CAM.depth(strips[j].pts[Math.floor(strips[j].pts.length / 2)]) < pd, slit, hem: true }), tag: "clothBack" });
  out.push({ d: pd - 6, draw: () => drawDrape(strips.map((s) => ({ pts: s.pts, u: s.u })), col, inner, { skip: (j) => (skip && skip(j)) || CAM.depth(strips[j].pts[Math.floor(strips[j].pts.length / 2)]) >= pd, slit, hem: true }), tag: "clothFront" });
  // the doctor's coat over a kurti: its own open tails over the kurti / pants
  if (C.over && C.over.kind === "coat") {
    const cAnch = rings[1].map((p) => { const c = J.pelvis; return [c[0] + (p[0] - c[0]) * 1.08, c[1] + (p[1] - c[1]) * 1.08, p[2] + 2]; });
    const cs = drapeBody(S, C, { anchors: cAnch, cx: J.pelvis[0], cy: J.pelvis[1], len: C.over.len || M.H * 0.27, flare: 0.05, caps: caps.concat(strips.length ? [] : []), boxes: C.colliders || [], vel: P.vel, seed: C.seed + 4, f, folds: 0.6 });
    const sk = (j) => { const d = ((j - front) % N + N) % N; return d === 0 || d === N - 1; };
    out.push({ d: pd + 5, draw: () => drawDrape(cs, C.over.col, "#d8dde0", { skip: (j) => sk(j) || CAM.depth(cs[j].pts[1]) < pd }), tag: "coatBack" });
    out.push({ d: pd - 7, draw: () => drawDrape(cs, C.over.col, "#d8dde0", { skip: (j) => sk(j) || CAM.depth(cs[j].pts[1]) >= pd }), tag: "coatFront" });
  }
  return out;
}
// shawl / dupatta / cape: hangs from the shoulders, lies on the upper body, tails hang with gravity
function overParts(C, S, f) {
  const { J, F, P } = S, M = C.M, rings = C._rings, o = C.over, col = o.col || "#c9a25a", out = [];
  if (!rings) return out; const N = rings[0].length, front = N / 4;
  const sc = (p, k, base = J.chest) => [base[0] + (p[0] - base[0]) * k, base[1] + (p[1] - base[1]) * k, p[2] + 0.8];
  if (o.kind === "shawl" || o.kind === "dupatta") {
    // a cloth shell wrapped over the shoulders and upper back, open in a V at the front (follows the body as it bends / turns)
    const ax = J.chest, scl = (p, k) => [ax[0] + (p[0] - ax[0]) * k, ax[1] + (p[1] - ax[1]) * k, p[2] + 0.6];
    const ringAt = (k) => { const k0 = Math.floor(k), t = k - k0; return rings[k0].map((p, i) => V3.lerp(p, rings[Math.min(6, k0 + 1)][i], t)); };
    const levels = o.kind === "shawl" ? [3.1, 3.7, 4.3, 4.9, 5.5, 5.95] : [4.6, 5.2, 5.9];
    const shell = levels.map((k, li) => ringAt(k).map((p) => scl(p, 1.07 + 0.02 * (levels.length - li) / levels.length)));
    const pd = CAM.depth(J.chest);
    const drawShell = (wantFront) => { const faces = []; for (let li = 0; li < shell.length - 1; li++) for (let i = 0; i < N; i++) { const i2 = (i + 1) % N, d = Math.min(Math.abs(i - front), Math.abs(i2 - front));
        const vCut = (levels.length - 1 - li) * 0.75; if (d < vCut + 0.6) continue; // V opening at the front, deeper lower down
        const q = [shell[li][i], shell[li][i2], shell[li + 1][i2], shell[li + 1][i]], mid = V3.mul(V3.add(q[0], q[2]), 0.5); if ((CAM.depth(mid) < pd) !== wantFront) continue;
        const n0 = V3.norm(V3.cross(V3.sub(q[1], q[0]), V3.sub(q[3], q[0]))); faces.push({ q, d: CAM.depth(mid), c: CAM.facing(mid, n0) ? shadeFace(col, n0, mid, 2) : shade(col, -0.3) }); }
      faces.sort((a, b) => b.d - a.d); for (const fc of faces) fillSP(projPoly(fc.q), fc.c, 1.1);
      for (const s of ["R", "L"]) { const dc = V3.add(J["sh" + s], V3.mul(V3.norm(V3.sub(J["el" + s], J["sh" + s])), M.ua * 0.18)); if ((CAM.depth(dc) < pd) === wantFront) drawCapsule(J["sh" + s], dc, M.rUA[0] * 1.32, M.rUA[0] * 1.25, col); } };
    out.push({ d: pd + 4, draw: () => drawShell(false), tag: "shawlBack" });
    out.push({ d: pd - 9, draw: () => drawShell(true), tag: "shawlFront" });
    // two front tails hanging from the shoulders (shawl) / one long tail over the left shoulder (dupatta)
    const tails = o.kind === "shawl" ? [front - 2.4, front + 2.4] : [front + 2.4];
    for (const ti of tails) { const i0 = ((Math.round(ti) % N) + N) % N, root = sc(rings[5][i0], 1.1), side = V3.norm(V3.sub(rings[5][i0], J.chest));
      const pts = [root]; let p = root; const seg = M.H * 0.045; const down = bodyLying(S) ? V3.mul(V3.norm(V3.sub(J.neck, J.pelvis)), -1) : [0, 0, -1]; for (let i = 0; i < 8; i++) { let q = V3.add(p, V3.mul(down, seg)); q = V3.add(q, V3.mul(P.vel || [0, 0, 0], -0.4 * i / 8)); // keep outside the torso
        const ax = V3.norm(V3.sub(J.neck, J.waist)), rel = V3.sub(q, J.waist), al = V3.dot(rel, ax), rad = V3.sub(rel, V3.mul(ax, al)), rl = V3.len(rad), lim = (al > 0 ? M.rings[3][3] : M.rings[2][3] * 1.2) + 2.5;
        if (al > -8 && rl < lim + 4) q = V3.add(J.waist, V3.add(V3.mul(ax, al), V3.mul(V3.norm(rad), lim + 4))); pts.push(q); p = q; }
      const wv = V3.norm(V3.cross(side, bodyLying(S) ? V3.norm(V3.sub(J.neck, J.pelvis)) : [0, 0, 1])), hw = M.H * 0.05;
      out.push({ d: CAM.depth(pts[4]) - 2, draw: () => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], qd = [V3.add(a, V3.mul(wv, -hw)), V3.add(a, V3.mul(wv, hw)), V3.add(b, V3.mul(wv, hw)), V3.add(b, V3.mul(wv, -hw))]; drawQuad(qd, col, { both: true, tones: 2 }); } line3(V3.add(pts[pts.length - 1], V3.mul(wv, -hw)), V3.add(pts[pts.length - 1], V3.mul(wv, hw)), 1.2, shade(col, -0.25)); }, tag: "tail" });
    }
  }
  if (o.kind === "cape") {
    const anchors = []; for (let i = 0; i < N; i++) { const d = (((i - (front + N / 2)) % N) + N) % N; if (d <= 5 || d >= N - 5) anchors.push(sc(rings[5][i], 1.08)); }
    const caps = [[J.waist, J.chest, M.rings[3][2] * 1.02, M.rings[4][2] * 1.04]]; for (const s of ["R", "L"]) caps.push([J["hip" + s], J["kn" + s], M.rTH[0], M.rTH[1]]);
    const st = drapeBody(S, C, { anchors, cx: J.chest[0], cy: J.chest[1], len: o.len || M.H * 0.55, flare: 0.12, caps, vel: P.vel, seed: C.seed + 9, f, folds: 1.3 });
    out.push({ d: CAM.depth(J.chest) + 8, draw: () => drawDrape(st, col, shade(col, -0.2), { skip: (j) => j === st.length - 1 }), tag: "cape" });
  }
  return out;
}
