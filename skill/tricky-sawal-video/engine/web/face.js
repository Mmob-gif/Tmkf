// face.js - heads in the flat style: a round head (cranium + jaw), dot eyes with a highlight, rosy cheeks, a small nose,
// ears, hair, beards, hats and head bandages. Everything sits ON the head as it turns, so a three-quarter view, a profile,
// a look up or a bow is always correct, and the far ear, the hair at the back or the bandage knot appear only when that side
// faces the camera.
//
// Expressions: neutral smile happy laugh sad worried scared fear shocked surprised angry determined thinking suspicious calm
//   tired sleepy pain crying relief whisper shout disgust confused proud shy  (S.P.face.expr)
// Mouth shapes for speech (visemes): rest aa ee oo oh mm fv  (S.P.face.vis + S.P.face.open 0..1, from lipsync.js)
// Extras: face.tears 0..1, face.sweat 0..1, face.pale 0..1, face.blush 0..1, face.tremble 0..1, eyesClosed, look target.

// ---------- visible region of a cap of a sphere (all points n with n . axis >= cosA), as a screen polygon
// cW = sphere centre (world), R = radius (cm), axW = cap axis (world unit), cosA. Returns { pts } or { full } or { ring: pts } or null.
function capRegion(cW, R, axW, cosA) {
  const q = CAM.proj(cW); if (!q) return null; const Rs = R * q.k;
  const w = V3.norm(V3.sub(CAM.pos, cW)); let u = V3.sub(CAM.R, V3.mul(w, V3.dot(CAM.R, w))); u = V3.norm(u); const v = V3.cross(w, u);
  const a = axW, aw = V3.dot(a, w), s = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  let e1 = Math.abs(a[2]) < 0.9 ? V3.norm(V3.cross(a, [0, 0, 1])) : V3.norm(V3.cross(a, [1, 0, 0])); const e2 = V3.cross(a, e1);
  const NS = 56, ns = [], vis = [];
  for (let i = 0; i < NS; i++) { const t = (i / NS) * Math.PI * 2, n = V3.add(V3.mul(a, cosA), V3.add(V3.mul(e1, s * Math.cos(t)), V3.mul(e2, s * Math.sin(t)))); ns.push(n); vis.push(V3.dot(n, w) > 0); }
  const toS = (n) => { const p = CAM.proj(V3.add(cW, V3.mul(n, R))); return p ? [p.x, p.y] : [q.x, q.y]; };
  const silAng = (n) => { const x = V3.dot(n, u), y = V3.dot(n, v); return Math.atan2(y, x); };
  const sil = (ang) => [q.x + Rs * Math.cos(ang), q.y - Rs * Math.sin(ang)];
  const nv = vis.filter(Boolean).length;
  if (nv === NS) { const pts = ns.map(toS); return aw > 0 ? { pts } : { ring: pts, disc: [q.x, q.y, Rs] }; }
  if (nv === 0) return aw >= cosA ? { full: [q.x, q.y, Rs] } : null;
  let st = 0; for (let i = 0; i < NS; i++) if (!vis[i] && vis[(i + 1) % NS]) { st = (i + 1) % NS; break; }
  const pts = []; const cross = (i, j) => { const di = V3.dot(ns[i], w), dj = V3.dot(ns[j], w), t = di / (di - dj); return V3.norm(V3.lerp(ns[i], ns[j], t)); };
  const c0 = cross((st - 1 + NS) % NS, st); pts.push(sil(silAng(c0)));
  let i = st; while (vis[i]) { pts.push(toS(ns[i])); i = (i + 1) % NS; }
  const c1 = cross((i - 1 + NS) % NS, i); const a1 = silAng(c1), a0 = silAng(c0); pts.push(sil(a1));
  // silhouette arc from a1 back to a0, on the side that lies inside the cap
  let dA = a0 - a1; while (dA < 0) dA += Math.PI * 2; // ccw sweep
  const midCCW = a1 + dA / 2, mN = V3.add(V3.mul(u, Math.cos(midCCW)), V3.mul(v, Math.sin(midCCW)));
  const ccw = V3.dot(mN, a) >= cosA; const sweep = ccw ? dA : -(Math.PI * 2 - dA);
  for (let k = 1; k < 24; k++) pts.push(sil(a1 + (sweep * k) / 24));
  return { pts };
}
function capPath(reg) { const p = new Path2D(); if (!reg) return p; if (reg.full) { p.arc(reg.full[0], reg.full[1], reg.full[2], 0, Math.PI * 2); return p; }
  if (reg.ring) { p.arc(reg.disc[0], reg.disc[1], reg.disc[2], 0, Math.PI * 2); reg.ring.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; }
  reg.pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; }
// dark half of a sphere (screen path) for two-tone hair / caps
function sphereDark(cW, R) { const q = CAM.proj(cW); if (!q) return null; const L = lightDir(cW); return capRegion(cW, R * 1.002, V3.mul(L, -1), 0); }
// fill a cap of a sphere in two tones (lit / dark by the light)
function capFill(cW, R, axW, cosA, col, opt = {}) {
  const reg = capRegion(cW, R, axW, cosA); if (!reg) return; const p = capPath(reg); const ev = !!reg.ring;
  g.save(); g.fillStyle = hazeC(col, cW); g.fill(p, ev ? "evenodd" : "nonzero"); if (opt.seam !== 0) { g.strokeStyle = hazeC(col, cW); g.lineWidth = 0.7; g.stroke(p); }
  if (opt.tones !== 1) { const dk = sphereDark(cW, R); if (dk) { g.clip(capPath(dk), dk.ring ? "evenodd" : "nonzero"); g.fillStyle = hazeC(shade(col, opt.dark ?? LIGHT.dark), cW); g.fill(p, ev ? "evenodd" : "nonzero"); } }
  g.restore();
}
// band on a sphere between two cap angles (bandage, headband, turban folds, hat bands)
function bandFill(cW, R, axW, cos0, cos1, col, opt = {}) {
  const o = capRegion(cW, R, axW, cos0), i = capRegion(cW, R, axW, cos1); if (!o) return; const p = capPath(o);
  if (i) { const pi = capPath(i); p.addPath(pi); }
  g.save(); g.fillStyle = hazeC(col, cW); g.fill(p, "evenodd");
  if (opt.tones !== 1) { const dk = sphereDark(cW, R); if (dk) { g.clip(capPath(dk), dk.ring ? "evenodd" : "nonzero"); g.fillStyle = hazeC(shade(col, opt.dark ?? LIGHT.dark), cW); g.fill(p, "evenodd"); } }
  g.restore();
}
// decal on a sphere: dirL = direction in head space (x right, y front, z up); draw(o) paints in cm units, x right, y up.
// Returns false when that point faces away from the camera.
function decal(Fh, R, dirL, draw, opt = {}) {
  const Rm = Fh.R, n = V3.norm(T3.mv(Rm, dirL)), p = V3.add(Fh.t, V3.mul(n, R * (opt.lift ?? 1.0)));
  const w = V3.norm(V3.sub(CAM.pos, p)), vis = V3.dot(n, w); if (vis < (opt.minVis ?? 0.06)) return false;
  const xh = T3.mv(Rm, [1, 0, 0]), zh = T3.mv(Rm, [0, 0, 1]);
  let tu = V3.norm(V3.sub(xh, V3.mul(n, V3.dot(xh, n)))), tv = V3.norm(V3.sub(zh, V3.mul(n, V3.dot(zh, n))));
  const a = CAM.proj(p), b = CAM.proj(V3.add(p, tu)), c = CAM.proj(V3.add(p, tv)); if (!a || !b || !c) return false;
  g.save(); g.globalAlpha *= clamp((vis - (opt.minVis ?? 0.06)) / 0.16) * (opt.alpha ?? 1);
  g.transform(b.x - a.x, b.y - a.y, c.x - a.x, c.y - a.y, a.x, a.y); // x -> tu, y (up) -> tv
  FACEP.lit = V3.dot(n, lightDir(p)) > 0.02; FACEP.cur = FACEP.lit ? FACEP.skin : shade(FACEP.skin, LIGHT.dark);
  draw(); g.restore(); return true;
}

// ---------- expressions
const EXPR = {
  neutral: { eye: "dot", brow: [0, 0], mouth: "smile0" }, smile: { eye: "dot", brow: [0.1, 0], mouth: "smile" }, happy: { eye: "happy", brow: [0.25, 0], mouth: "grin" },
  laugh: { eye: "happy", brow: [0.35, 0], mouth: "laugh" }, sad: { eye: "sad", brow: [0.1, 0.7], mouth: "frown" }, worried: { eye: "dot", brow: [0.15, 0.6], mouth: "wavy" },
  scared: { eye: "wide", brow: [0.6, 0.6], mouth: "o" }, fear: { eye: "wide", brow: [0.7, 0.7], mouth: "aah" }, shocked: { eye: "wide", brow: [0.9, 0.2], mouth: "O" },
  surprised: { eye: "wide", brow: [0.8, 0], mouth: "o" }, angry: { eye: "angry", brow: [-0.35, -0.9], mouth: "teeth" }, determined: { eye: "dot", brow: [-0.25, -0.5], mouth: "flat" },
  thinking: { eye: "dot", brow: [0.2, 0.2], mouth: "flat", browL: [0.6, 0], look: [0.6, 0.6] }, suspicious: { eye: "half", brow: [-0.1, -0.3], mouth: "flat", browL: [0.4, 0] },
  calm: { eye: "half", brow: [0, 0.1], mouth: "smile0" }, tired: { eye: "half", brow: [-0.05, 0.3], mouth: "flat" }, sleepy: { eye: "closed", brow: [-0.1, 0.1], mouth: "rest" },
  pain: { eye: "squint", brow: [-0.2, 0.8], mouth: "teeth" }, crying: { eye: "squint", brow: [0.1, 0.9], mouth: "cry", tears: 1 }, relief: { eye: "happy", brow: [0.2, 0.3], mouth: "smile" },
  whisper: { eye: "dot", brow: [0.15, 0.3], mouth: "small" }, shout: { eye: "angry", brow: [-0.3, -0.6], mouth: "O" }, disgust: { eye: "squint", brow: [-0.2, -0.3], mouth: "wavy" },
  confused: { eye: "dot", brow: [0.1, 0.4], mouth: "wavy", browL: [0.6, 0] }, proud: { eye: "half", brow: [0.1, 0], mouth: "smile" }, shy: { eye: "dot", brow: [0.1, 0.4], mouth: "smile0", blush: 1 },
  awe: { eye: "wide", brow: [0.7, 0.3], mouth: "o" }, sorrow: { eye: "half", brow: [0.05, 0.8], mouth: "frown" }, stern: { eye: "half", brow: [-0.3, -0.4], mouth: "flat" },
};
const EYEC = "#2a1d17";
// one eye in decal space (cm): kind, size e (radius), look [lx, ly], blink 0..1, side +1 right / -1 left
function eyeDraw(kind, e, look, blink, side) {
  const lx = (look ? look[0] : 0) * e * 0.38, ly = (look ? look[1] : 0) * e * 0.3;
  if (blink > 0.55 || kind === "closed") { curve(`M${-e * 1.05},${0} Q0,${-e * 0.75} ${e * 1.05},0`, EYEC, e * 0.42); return; }
  if (kind === "happy") { curve(`M${-e * 1.05},${-e * 0.2} Q0,${e * 1.0} ${e * 1.05},${-e * 0.2}`, EYEC, e * 0.42); return; }
  if (kind === "squint") { curve(`M${-e * 1.1},${e * 0.1} Q0,${e * 0.35} ${e * 1.1},${e * 0.1}`, EYEC, e * 0.45); return; }
  const sq = blink > 0 ? 0.5 : 1, big = kind === "wide" ? 1.12 : 1;
  if (kind === "wide") { ell(lx * 0.4, ly * 0.4, e * 1.32, e * 1.45, "#fbf7f0"); }
  ell(lx, ly, e * big, e * 1.12 * big * sq, EYEC);
  if (sq === 1) ell(lx + e * 0.34, ly + e * 0.38, e * 0.32, e * 0.32, "#ffffff");
  if (kind === "half" || kind === "sad" || kind === "angry") { // eyelid: skin over the top of the eye
    const tilt = kind === "sad" ? -0.35 * side : kind === "angry" ? 0.45 * side : 0;
    g.save(); g.fillStyle = FACEP.cur || FACEP.skin; g.beginPath(); g.moveTo(-e * 1.5, e * (0.25 - tilt)); g.lineTo(e * 1.5, e * (0.25 + tilt)); g.lineTo(e * 1.5, e * 2); g.lineTo(-e * 1.5, e * 2); g.closePath(); g.fill(); g.restore();
    stroke([[-e * 1.15, e * (0.25 - tilt)], [e * 1.15, e * (0.25 + tilt)]], EYEC, e * 0.28);
  }
}
const FACEP = { skin: "#d9a073" };
// mouth in decal space (cm): shape, w = half width, open 0..1 for speech visemes
function mouthDraw(shape, w, open = 0, lip = "#8a3b2e") {
  const inner = "#5a1e1e", tongue = "#d8605e", teeth = "#fbf7f0";
  const O = (rx, ry, y = 0) => { ell(0, y, rx, ry, inner); if (ry > w * 0.35) ell(0, y - ry * 0.55, rx * 0.62, ry * 0.32, tongue); };
  switch (shape) {
    case "aa": O(w * (0.62 + 0.1 * open), w * (0.25 + 0.6 * open), -w * 0.1); return;
    case "ee": { const h = w * (0.12 + 0.28 * open); g.save(); g.fillStyle = inner; g.beginPath(); g.ellipse(0, -w * 0.05, w * 0.85, h, 0, 0, 7); g.fill(); g.fillStyle = teeth; g.fillRect(-w * 0.6, -w * 0.05 + h * 0.15, w * 1.2, h * 0.45); g.restore(); return; }
    case "oo": O(w * (0.3 + 0.08 * open), w * (0.3 + 0.18 * open), -w * 0.05); return;
    case "oh": O(w * (0.45 + 0.1 * open), w * (0.42 + 0.32 * open), -w * 0.1); return;
    case "mm": stroke([[-w * 0.6, 0], [w * 0.6, 0]], lip, w * 0.22); return;
    case "fv": { stroke([[-w * 0.6, w * 0.05], [w * 0.6, w * 0.05]], lip, w * 0.2); g.save(); g.fillStyle = teeth; g.fillRect(-w * 0.4, -w * 0.12, w * 0.8, w * 0.16); g.restore(); return; }
    case "rest": curve(`M${-w * 0.55},0 Q0,${-w * 0.12} ${w * 0.55},0`, lip, w * 0.2); return;
    case "smile0": curve(`M${-w * 0.7},${w * 0.12} Q0,${-w * 0.42} ${w * 0.7},${w * 0.12}`, lip, w * 0.2); return;
    case "smile": curve(`M${-w},${w * 0.22} Q0,${-w * 0.75} ${w},${w * 0.22}`, lip, w * 0.22); return;
    case "grin": { const p = new Path2D(`M${-w},${w * 0.18} Q0,${-w * 1.15} ${w},${w * 0.18} Q0,${-w * 0.05} ${-w},${w * 0.18}Z`); fillP(p, inner); g.save(); g.clip(p); g.fillStyle = teeth; g.fillRect(-w, -w * 0.05, w * 2, w * 0.25); g.restore(); return; }
    case "laugh": { const p = new Path2D(`M${-w * 1.05},${w * 0.2} Q0,${-w * 1.5} ${w * 1.05},${w * 0.2} Q0,${w * 0.05} ${-w * 1.05},${w * 0.2}Z`); fillP(p, inner); g.save(); g.clip(p); g.fillStyle = teeth; g.fillRect(-w, -w * 0.02, w * 2, w * 0.26); ell(0, -w * 0.8, w * 0.5, w * 0.3, tongue); g.restore(); return; }
    case "frown": curve(`M${-w * 0.8},${-w * 0.3} Q0,${w * 0.35} ${w * 0.8},${-w * 0.3}`, lip, w * 0.22); return;
    case "cry": { const p = new Path2D(`M${-w * 0.85},${-w * 0.35} Q0,${w * 0.45} ${w * 0.85},${-w * 0.35} Q0,${-w * 0.7} ${-w * 0.85},${-w * 0.35}Z`); fillP(p, inner); return; }
    case "wavy": curve(`M${-w * 0.8},0 Q${-w * 0.4},${w * 0.22} 0,0 Q${w * 0.4},${-w * 0.22} ${w * 0.8},0`, lip, w * 0.2); return;
    case "flat": stroke([[-w * 0.65, 0], [w * 0.65, 0]], lip, w * 0.2); return;
    case "small": O(w * 0.25, w * 0.16); return;
    case "o": O(w * 0.32, w * 0.4, -w * 0.05); return;
    case "O": O(w * 0.5, w * 0.68, -w * 0.15); return;
    case "aah": O(w * 0.62, w * 0.42, -w * 0.1); return;
    case "teeth": { g.save(); g.fillStyle = inner; g.beginPath(); g.ellipse(0, -w * 0.08, w * 0.75, w * 0.26, 0, 0, 7); g.fill(); g.fillStyle = teeth; g.fillRect(-w * 0.62, -w * 0.2, w * 1.24, w * 0.2); g.restore(); stroke([[-w * 0.62, -w * 0.08], [w * 0.62, -w * 0.08]], inner, w * 0.04); return; }
    default: curve(`M${-w * 0.7},${w * 0.12} Q0,${-w * 0.42} ${w * 0.7},${w * 0.12}`, lip, w * 0.2);
  }
}

// ---------- hair styles: built on the head sphere (caps), plus strands / locks / buns that hang with gravity
const NAPE = [[0, -0.97, -0.25], 62]; // the back of the head down to the nape
const TEMPLE_M = [[[0.7, 0.05, 0.71], 34], [[-0.7, 0.05, 0.71], 34]]; // men: hair comes down at the temples (no bowl edge)
const FRAME_F = [[[0.62, 0.3, 0.73], 36], [[-0.62, 0.3, 0.73], 36], [[0.28, 0.52, 0.81], 27]]; // women: hair frames the face, side-swept fringe
const HAIRCAP = { // list of caps [axis in head space, cap angle deg]: their union is the hair on the skull
  short: [[[0, -0.3, 0.95], 79], NAPE, ...TEMPLE_M], side: [[[0.1, -0.3, 0.95], 80], NAPE, ...TEMPLE_M, [[0.35, 0.45, 0.82], 24]], crew: [[[0, -0.35, 0.94], 74], NAPE, ...TEMPLE_M], spiky: [[[0, -0.3, 0.95], 78], NAPE, ...TEMPLE_M], curly: [[[0, -0.28, 0.96], 82], NAPE, ...TEMPLE_M],
  wavy: [[[0, -0.3, 0.95], 82], NAPE, ...FRAME_F], long: [[[0, -0.3, 0.95], 84], NAPE, ...FRAME_F], bob: [[[0, -0.28, 0.96], 86], NAPE, ...FRAME_F], ponytail: [[[0, -0.32, 0.95], 82], NAPE, ...FRAME_F], bun: [[[0, -0.32, 0.95], 82], NAPE, ...FRAME_F],
  braid: [[[0, -0.32, 0.95], 82], NAPE, ...FRAME_F], jata: [[[0, -0.28, 0.96], 84], NAPE, ...TEMPLE_M], baldside: [[[0, -0.92, -0.38], 72]], bald: null,
};
function headParts(C, S, f) {
  const { J, F, P } = S, M = C.M, r = M.r, Fh = F.head, parts = [], hp = C.hair, hc = hp.col, face = Object.assign({}, P.face);
  const E = Object.assign({}, EXPR.neutral, EXPR[face.expr] || {});
  const skin = face.pale ? mixc(C.skin, "#c9ccd6", 0.35 * face.pale) : C.skin; FACEP.skin = skin; C.skinTint = skin;
  const W = (v) => V3.add(Fh.t, T3.mv(Fh.R, v)), cD = CAM.depth(Fh.t);
  const jawC = W([0, r * 0.12, -r * 0.4]), jawR = r * 0.74;
  const wear = C.wear || {};
  const tr = face.tremble ? (hash(f * 1.7) - 0.5) * 0.6 * face.tremble : 0; void tr;
  // ears
  for (const sx of [1, -1]) { const ep = W([sx * r * 0.93, -r * 0.06, -r * 0.1]); parts.push({ d: CAM.depth(ep) + 0.2, draw: () => { drawSphere(T3.id(), ep, r * 0.15, shade(skin, -0.03)); }, tag: "ear" }); }
  // hair volumes behind / around the head
  for (const hv of hairVolumes(C, S, f)) parts.push(hv);
  // nose (only when the face side faces the camera; sorted by depth it hides behind the head otherwise)
  const nose = W([0, r * 0.95, -r * 0.2]); parts.push({ d: CAM.depth(nose) - 0.3, draw: () => drawSphere(T3.id(), nose, r * 0.1, shade(skin, -0.04)), tag: "nose" });
  // main head: cranium + jaw (skin), then everything painted on it
  parts.push({ d: cD, tag: "head", draw: () => {
    // cranium + jaw as ONE shape with ONE smooth light / dark edge across the whole face
    { const a = CAM.proj(Fh.t), b = CAM.proj(jawC); if (a && b) { const u = new Path2D(); u.arc(a.x, a.y, r * a.k, 0, Math.PI * 2); u.moveTo(b.x + jawR * b.k, b.y); u.arc(b.x, b.y, jawR * b.k, 0, Math.PI * 2);
      g.save(); g.fillStyle = hazeC(skin, Fh.t); g.fill(u, "nonzero"); g.clip(u, "nonzero"); const vc = V3.lerp(Fh.t, jawC, 0.35), dk = sphereDark(vc, r * 1.25); if (dk) { g.fillStyle = hazeC(shade(skin, LIGHT.dark), Fh.t); g.fill(capPath(dk), dk.ring ? "evenodd" : "nonzero"); } g.restore(); } }
    // cover the jaw / cranium terminator step: repaint the lit cranium where the jaw overlaps on the light side
    // face
    const look = face.eyes || E.look || [0, 0], blink = face.eyesClosed ? 1 : face.blink ?? blinkAt(f, C.seed + 3);
    const e = r * 0.115, eyeKind = face.eyesClosed ? "closed" : E.eye;
    for (const sx of [1, -1]) decal(Fh, r, [sx * 0.36, 0.93, -0.04], () => eyeDraw(eyeKind, e, look, blink, sx));
    const br = E.brow || [0, 0];
    for (const sx of [1, -1]) { const b = sx === -1 && E.browL ? E.browL : br; decal(Fh, r, [sx * 0.37, 0.86, 0.3 + b[0] * 0.08], () => { const tilt = b[1] * 0.5; curve(`M${-r * 0.17},${-sx * tilt * r * 0.12 * -1} Q0,${r * 0.06} ${r * 0.17},${sx * tilt * r * 0.12 * -1}`, shade(hc, 0.05), r * 0.055); }); }
    const blushA = 0.42 + (face.blush || E.blush || 0) * 0.35;
    for (const sx of [1, -1]) decal(Fh, r, [sx * 0.56, 0.78, -0.27], () => { g.save(); g.globalAlpha *= blushA; ell(0, 0, r * 0.13, r * 0.1, "#ef7b7b"); g.restore(); });
    if (C.acc.includes("tika")) decal(Fh, r, [0, 0.9, 0.42], () => ell(0, 0, r * 0.045, r * 0.08, "#d92b2b"));
    if (C.acc.includes("bindi")) decal(Fh, r, [0, 0.93, 0.26], () => ell(0, 0, r * 0.045, r * 0.045, "#c0172b"));
    if (wear.turmeric) decal(Fh, r, wear.woundDir || [-0.3, 0.86, 0.42], () => { g.save(); g.globalAlpha *= 0.92; ell(0, 0, r * 0.2, r * 0.13, "#e7b416"); ell(r * 0.05, r * 0.03, r * 0.08, r * 0.05, "#f3d24a"); g.restore(); });
    if (wear.wound && !wear.bandageOn) decal(Fh, r, wear.woundDir || [-0.3, 0.86, 0.42], () => { const fr = wear.fresh ? 1 : 0.6; ell(0, 0, r * 0.12, r * 0.035 * (1 + fr * 0.4), "#7a1c1c"); g.save(); g.globalAlpha *= 0.7 * fr; ell(0, -r * 0.01, r * 0.1, r * 0.02, "#c62d2d"); g.restore(); if (wear.fresh) { g.save(); g.globalAlpha *= 0.8; rr(r * 0.02, -r * 0.16, r * 0.025, r * 0.14, r * 0.012, "#b82424"); g.restore(); } });
    // beard and mustache
    if (C.beard) beardDraw(C, S, f, jawC, jawR);
    // mouth (speech viseme beats the expression while talking)
    const open = face.open || 0, shape = open > 0.08 && face.vis ? face.vis : face.mouth || E.mouth;
    decal(Fh, r, [0, 0.9, -0.42], () => mouthDraw(shape, r * 0.2, open, C.beard && C.beard.kind !== "stubble" ? "#7a3428" : "#8a3b2e"), { lift: 1.0 });
    if (C.beard && ["mustache", "full", "long", "beard"].includes(C.beard.kind)) decal(Fh, r, [0, 0.93, -0.3], () => { const bc = C.beard.col || hc, w = r * (C.beard.kind === "long" ? 0.32 : 0.26); fillP(new Path2D(`M${-w},${-r * 0.06} Q${-w * 0.5},${r * 0.07} 0,${r * 0.02} Q${w * 0.5},${r * 0.07} ${w},${-r * 0.06} Q${w * 0.5},${-r * 0.02} 0,${-r * 0.04} Q${-w * 0.5},${-r * 0.02} ${-w},${-r * 0.06}Z`), bc); }, { lift: 1.01 });
    // tears / sweat
    const tears = face.tears ?? E.tears ?? 0;
    if (tears > 0) for (const sx of [1, -1]) { const ph = ((f * 0.04 + (sx > 0 ? 0 : 0.5)) % 1); decal(Fh, r, [sx * 0.42, 0.88, -0.12 - ph * 0.35], () => { g.save(); g.globalAlpha *= tears * (1 - ph * 0.7); ell(0, 0, r * 0.035, r * 0.05, "#8fd0f2"); g.restore(); }, { lift: 1.01 }); decal(Fh, r, [sx * 0.4, 0.9, -0.08], () => { g.save(); g.globalAlpha *= tears * 0.6; rr(-r * 0.015, -r * 0.3, r * 0.03, r * 0.3, r * 0.015, "#a8dcf5"); g.restore(); }, { lift: 1.005 }); }
    if (face.sweat) decal(Fh, r, [0.62, 0.62, 0.38], () => { g.save(); g.globalAlpha *= face.sweat; fillP(new Path2D(`M0,${r * 0.12} Q${r * 0.06},0 0,${-r * 0.03} Q${-r * 0.06},0 0,${r * 0.12}Z`), "#bfe6f7"); g.restore(); }, { lift: 1.01 });
    if (C.acc.includes("glasses")) for (const sx of [1, -1]) decal(Fh, r, [sx * 0.36, 0.93, -0.04], () => { g.save(); g.strokeStyle = "#2a2a2a"; g.lineWidth = r * 0.03; g.beginPath(); g.ellipse(0, 0, r * 0.2, r * 0.17, 0, 0, 7); g.stroke(); g.restore(); }, { lift: 1.03 });
    // hair cap on the head (after the face so the fringe can cover the forehead)
    const cap = HAIRCAP[hp.style];
    if (cap && !(C.hat.kind !== "none" && ["cap", "helmet", "turban", "pagdi", "beanie", "scarf"].includes(C.hat.kind) && hp.style !== "long" && hp.style !== "jata")) {
      for (const cp of cap) capFill(Fh.t, r * 1.03, V3.norm(T3.mv(Fh.R, cp[0])), Math.cos(cp[1] * D2R), hc);
      if (hp.style === "side") capFill(Fh.t, r * 1.045, V3.norm(T3.mv(Fh.R, [0.55, 0.25, 0.8])), Math.cos(34 * D2R), shade(hc, 0.06));
      if (hp.style === "curly") for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, d = V3.norm([Math.cos(a) * 0.75, Math.sin(a) * 0.55 - 0.15, 0.62]); const pW = W(V3.mul(d, r * 0.98)); if (CAM.facing(pW, V3.norm(V3.sub(pW, Fh.t))) || true) drawSphere(T3.id(), pW, r * 0.2, hc); }
    }
    if (C.hat.kind === "headband") bandFill(Fh.t, r * 1.05, V3.norm(T3.mv(Fh.R, [0, -0.12, 1])), Math.cos(58 * D2R), Math.cos(70 * D2R), C.hat.col);
    // head bandage (story prop worn on the head: wear.bandageOn, wear.oily, wear.wound, wear.knot)
    if (wear.bandageOn) bandageDraw(C, S, f);
  } });
  // hats
  for (const hh of hatParts(C, S, f)) parts.push(hh);
  return parts;
}
// beard: a cap on the jaw sphere (+ a hanging mass for a long beard)
function beardDraw(C, S, f, jawC, jawR) {
  const { F } = S, Fh = F.head, b = C.beard, col = b.col || C.hair.col, r = C.M.r;
  const ax = V3.norm(T3.mv(Fh.R, [0, 0.55, -0.83]));
  if (b.kind === "stubble") { g.save(); g.globalAlpha *= 0.28; capFill(jawC, jawR * 1.01, ax, Math.cos(62 * D2R), col, { tones: 1 }); g.restore(); return; }
  if (b.kind === "mustache") return;
  capFill(jawC, jawR * 1.025, ax, Math.cos((b.kind === "full" || b.kind === "long" ? 74 : 64) * D2R), col);
  if (b.kind === "long") { const top = V3.add(jawC, T3.mv(Fh.R, [0, jawR * 0.35, -jawR * 0.72])), len = r * (b.len || 1.6);
    const bot = V3.add(top, [0, 0, -len]); const fw = T3.mv(Fh.R, [0, 1, 0]); const tip = V3.add(bot, V3.mul(fw, r * 0.3));
    drawCapsule(top, V3.lerp(top, tip, 0.55), r * 0.5, r * 0.38, col); drawCapsule(V3.lerp(top, tip, 0.5), tip, r * 0.38, r * 0.12, col); }
}
// the head bandage: a cloth band around the forehead (tilted), a stain over the wound, oil marks, a knot with two tails at the back
function bandageDraw(C, S, f) {
  const { F } = S, Fh = F.head, r = C.M.r, w = C.wear, col = w.bandCol || "#f3efe6";
  const ax = V3.norm(T3.mv(Fh.R, [0.08, -0.2, 1])); // tilted: lower at the front-left over the wound, higher at the back
  bandFill(Fh.t, r * 1.06, ax, Math.cos(52 * D2R), Math.cos(73 * D2R), col);
  const wd = w.woundDir || [-0.3, 0.86, 0.42];
  if (w.wound !== false) decal(Fh, r * 1.065, wd, () => { const fr = w.fresh ? 1 : 0.55; g.save(); g.globalAlpha *= 0.5 + 0.45 * fr; ell(0, 0, r * 0.15 * (0.7 + fr * 0.5), r * 0.1, w.fresh ? "#c22828" : "#8a3a2a"); g.restore(); });
  if (w.oily) decal(Fh, r * 1.065, [wd[0] + 0.25, wd[1], wd[2] - 0.05], () => { g.save(); g.globalAlpha *= 0.55; ell(0, 0, r * 0.28, r * 0.12, "#d9b43a"); ell(-r * 0.25, r * 0.02, r * 0.14, r * 0.08, "#caa22e"); g.restore(); });
  // knot + tails at the back of the head (seen from behind / the side)
  const kP = V3.add(Fh.t, V3.mul(V3.norm(T3.mv(Fh.R, [0.1, -0.95, 0.35])), r * 1.05));
  if (CAM.facing(kP, V3.norm(V3.sub(kP, Fh.t)))) { drawSphere(T3.id(), kP, r * 0.12, col); const t1 = V3.add(kP, [0.5, 0, -r * 0.55]), t2 = V3.add(kP, [-1.5, 0.5, -r * 0.45]); drawCapsule(kP, t1, r * 0.07, r * 0.05, shade(col, -0.05)); drawCapsule(kP, t2, r * 0.07, r * 0.05, col); }
}
// hair that hangs: long hair, ponytail, braid, bun, matted locks (jata), bob sides
function hairVolumes(C, S, f) {
  const { J, F, P } = S, M = C.M, r = M.r, Fh = F.head, hp = C.hair, hc = hp.col, out = [], st = hp.style, W = (v) => V3.add(Fh.t, T3.mv(Fh.R, v));
  const vel = P.vel || [0, 0, 0], wind = (typeof WIND3 !== "undefined" ? WIND3 : [0, 0, 0]);
  // a hanging chain from a root point: falls with gravity, trails against motion, pushed out of the torso, sways a little
  const chain = (root, len, n, r0, r1, seed, col = hc, startDir = [0, 0, -1]) => {
    const pts = [root]; let p = root, d = V3.norm(startDir); const seg = len / n; const body = J.chest, bodyR = M.rings[4][2] * 1.05;
    for (let i = 1; i <= n; i++) { const k = i / n;
      let g2 = V3.norm(V3.add(V3.mul(d, 1 - k * 0.6), V3.add([0, 0, -k * 0.9], V3.add(V3.mul(vel, -0.06 * k), V3.mul(wind, 0.5 * k)))));
      g2 = V3.norm(V3.add(g2, [Math.sin(f * 0.07 + seed + i) * 0.04 * k, Math.cos(f * 0.06 + seed * 2 + i) * 0.04 * k, 0]));
      let q = V3.add(p, V3.mul(g2, seg)); if (C.supportZ != null && q[2] < C.supportZ + 1) q[2] = C.supportZ + 1; // hair lies on what the head rests on (cot, floor), never through it
      // keep hair outside the upper body (a cylinder around the spine)
      const ax = V3.norm(V3.sub(J.neck, J.waist)), rel = V3.sub(q, J.waist), along = V3.dot(rel, ax), radial = V3.sub(rel, V3.mul(ax, along)), rl = V3.len(radial);
      if (along > -5 && along < V3.dist(J.neck, J.waist) + 8 && rl < bodyR) q = V3.add(J.waist, V3.add(V3.mul(ax, along), V3.mul(V3.norm(radial), bodyR)));
      d = V3.norm(V3.sub(q, p)); pts.push(q); p = q; void body; }
    const parts2 = []; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[i + 1], ra = L(r0, r1, i / n), rb = L(r0, r1, (i + 1) / n); parts2.push({ d: CAM.depth(V3.lerp(a, b, 0.5)) + 0.4, draw: () => drawCapsule(a, b, ra, rb, col), tag: "hair" }); }
    return parts2;
  };
  if (st === "long" || st === "wavy") {
    const n = 7; for (let i = 0; i < n; i++) { const a = -Math.PI * 0.44 + (i / (n - 1)) * Math.PI * 0.88; // roots around the back of the head, ear to ear
      const root = W([Math.sin(a) * r * 0.9, -Math.cos(a) * r * 0.85, -r * 0.05]); out.push(...chain(root, (hp.len || 1) * M.H * 0.2, 5, r * 0.3, r * 0.2, i * 1.7, i % 2 ? shade(hc, -0.05) : hc, T3.mv(Fh.R, [Math.sin(a) * 0.3, -0.4, -1]))); }
    for (const sx of [1, -1]) out.push(...chain(W([sx * r * 0.85, r * 0.2, -r * 0.05]), M.H * 0.13 * (hp.len || 1), 4, r * 0.2, r * 0.14, 9 + sx, hc, [0, 0, -1]));
  }
  if (st === "bob") for (let i = 0; i < 6; i++) { const a = -Math.PI * 0.62 + (i / 5) * Math.PI * 1.24; const root = W([Math.sin(a) * r * 0.92, -Math.cos(a) * r * 0.6 + r * 0.1, 0]); out.push(...chain(root, r * 1.15, 3, r * 0.3, r * 0.26, i, hc)); }
  if (st === "ponytail") { const tie = W([0, -r * 0.92, r * 0.42]); out.push({ d: CAM.depth(tie), draw: () => drawSphere(T3.id(), tie, r * 0.2, hc), tag: "hair" }); out.push(...chain(tie, M.H * 0.17 * (hp.len || 1), 6, r * 0.24, r * 0.1, 3, hc, T3.mv(Fh.R, [0, -1, -0.6]))); }
  if (st === "bun") { const b = W([0, -r * 0.78, r * 0.62]); out.push({ d: CAM.depth(b), draw: () => drawSphere(T3.id(), b, r * 0.38, hc), tag: "hair" }); }
  if (st === "braid") { let p = W([0, -r * 0.9, -r * 0.3]); const segs = []; for (let i = 0; i < 7; i++) { const q = V3.add(p, [0, -1.5, -r * 0.34]); segs.push(q); p = q; } segs.forEach((q, i) => out.push({ d: CAM.depth(q) + 0.3, draw: () => drawSphere(T3.id(), q, r * (0.2 - i * 0.012), i % 2 ? shade(hc, -0.08) : hc), tag: "hair" })); }
  if (st === "jata") { // matted locks of a sadhu (jata-joota): a coiled knot of locks on the crown, locks wound round it, and TAPERED
    // locks of different lengths and tones hanging down the BACK (none over the face). Tapered tips and knots read as hair, not fingers.
    const knot = W([0, -r * 0.12, r * 1.02]), kc = shade(hc, -0.05);
    out.push({ d: CAM.depth(knot) - 0.2, draw: () => { drawSphere(T3.id(), knot, r * 0.44, kc); drawSphere(T3.id(), V3.add(knot, T3.mv(Fh.R, [r * 0.05, r * 0.02, r * 0.34])), r * 0.31, hc);
      drawSphere(T3.id(), V3.add(knot, T3.mv(Fh.R, [-r * 0.04, -r * 0.02, r * 0.58])), r * 0.18, shade(hc, 0.05));
      for (let k = 0; k < 5; k++) { const a0 = k * 1.26, a1 = a0 + 1.1, z = r * (0.05 + k * 0.1), rr = r * (0.47 - k * 0.04);
        drawCapsule(V3.add(knot, T3.mv(Fh.R, [Math.cos(a0) * rr, Math.sin(a0) * rr, z])), V3.add(knot, T3.mv(Fh.R, [Math.cos(a1) * rr, Math.sin(a1) * rr, z + r * 0.06])), r * 0.07, r * 0.06, k % 2 ? shade(hc, -0.12) : shade(hc, -0.02)); } }, tag: "hair" });
    const n = 7; for (let i = 0; i < n; i++) { const a = -Math.PI * 0.34 + (i / (n - 1)) * Math.PI * 0.68 + Math.sin(i * 7.3) * 0.06;
      const root = W([Math.sin(a) * r * 0.86, -Math.cos(a) * r * 0.82, -r * (0.05 + 0.08 * Math.abs(Math.sin(i * 3.1)))]), lenK = 0.7 + 0.35 * Math.abs(Math.sin(i * 5.7 + 1));
      const tone = [hc, shade(hc, -0.1), shade(hc, 0.06)][i % 3];
      const parts = chain(root, M.H * 0.19 * lenK * (hp.len || 1), 6, r * 0.17, r * 0.05, i * 2.3, tone, T3.mv(Fh.R, [Math.sin(a) * 0.25, -0.6, -1]));
      out.push(...parts); }
    // two thin short locks behind the ears (they frame the face from the side without covering it)
    for (const sx of [1, -1]) out.push(...chain(W([sx * r * 0.82, -r * 0.3, -r * 0.05]), M.H * 0.1, 4, r * 0.12, r * 0.04, 5 + sx * 2, shade(hc, -0.06), [sx * 0.15, -0.35, -1]));
  }
  if (st === "spiky") for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * 1.3; const b0 = W([Math.sin(a) * r * 0.5, -r * 0.1, r * 0.92]), tip = W([Math.sin(a) * r * 0.8, -r * 0.3, r * 1.35]); out.push({ d: CAM.depth(b0) - 0.1, draw: () => drawCapsule(b0, tip, r * 0.2, r * 0.03, hc), tag: "hair" }); }
  return out;
}
// hats as solids on the head
function hatParts(C, S, f) {
  const { F } = S, r = C.M.r, Fh = F.head, h = C.hat, W = (v) => V3.add(Fh.t, T3.mv(Fh.R, v)), out = [], cD = CAM.depth(Fh.t) - 0.6;
  const Th = (v, yaw = 0, pitch = 0, roll = 0) => T3.compose({ R: Fh.R, t: W(v) }, T3.make([0, 0, 0], yaw, pitch, roll));
  switch (h.kind) {
    case "topi": out.push({ d: cD, draw: () => { drawBox(Th([0, -r * 0.08, r * 0.78], 0, -8), [0, 0, r * 0.22], [r * 0.55, r * 0.95, r * 0.22], h.col || "#f4f1ea"); drawBox(Th([0, -r * 0.08, r * 0.78], 0, -8), [0, 0, r * 0.47], [r * 0.12, r * 0.9, r * 0.05], shade(h.col || "#f4f1ea", -0.08)); } }); break;
    case "dhaka": out.push({ d: cD, draw: () => drawBox(Th([0, -r * 0.05, r * 0.72], 0, -6), [0, 0, r * 0.28], [r * 0.82, r * 0.82, r * 0.28], h.col, { tex: { front: TEX.planks(h.col2 || "#d63b3b", 6) } }) }); break;
    case "cap": out.push({ d: cD, draw: () => { capFill(Fh.t, r * 1.06, V3.norm(T3.mv(Fh.R, [0, -0.2, 1])), Math.cos(68 * D2R), h.col); drawBox(Th([0, r * 0.95, r * 0.42], 0, 6), [0, r * 0.1, 0], [r * 0.62, r * 0.4, r * 0.04], shade(h.col, -0.12)); } }); break;
    case "beanie": out.push({ d: cD, draw: () => { capFill(Fh.t, r * 1.08, V3.norm(T3.mv(Fh.R, [0, -0.15, 1])), Math.cos(72 * D2R), h.col); bandFill(Fh.t, r * 1.1, V3.norm(T3.mv(Fh.R, [0, -0.15, 1])), Math.cos(62 * D2R), Math.cos(74 * D2R), h.col2 || shade(h.col, -0.1)); } }); break;
    case "helmet": out.push({ d: cD, draw: () => capFill(Fh.t, r * 1.14, V3.norm(T3.mv(Fh.R, [0, -0.1, 1])), Math.cos(80 * D2R), h.col) }); break;
    case "turban": case "pagdi": out.push({ d: cD, draw: () => { const c = W([0, -r * 0.05, r * 0.45]); drawSphere(T3.id(), c, r * 1.12, h.col); bandFill(c, r * 1.13, V3.norm(T3.mv(Fh.R, [0.2, 0.1, 1])), Math.cos(55 * D2R), Math.cos(65 * D2R), shade(h.col, -0.12)); if (h.kind === "pagdi") drawSphere(T3.id(), W([0, r * 0.95, r * 0.85]), r * 0.14, h.col2 || "#f2c230"); } }); break;
    case "scarf": out.push({ d: cD + 0.4, draw: () => capFill(Fh.t, r * 1.12, V3.norm(T3.mv(Fh.R, [0, -0.6, 0.6])), Math.cos(95 * D2R), h.col) }); break;
    case "crown": out.push({ d: cD, draw: () => drawLathe(Th([0, 0, r * 0.72]), [[r * 0.75, 0], [r * 0.8, r * 0.38]], h.col || "#e8b83a", { open: true }) }); break;
  }
  return out;
}
// accessories that are not on the head: mala, stethoscope, watch, bangles, armlets, earrings
function accParts(C, S, f) {
  const { J, F } = S, M = C.M, out = [], r = M.r, Fh = F.head;
  if (C.acc.includes("earrings")) for (const sx of [1, -1]) { const p = V3.add(Fh.t, T3.mv(Fh.R, [sx * r * 0.98, 0, -r * 0.32])); out.push({ d: CAM.depth(p) - 0.3, draw: () => drawSphere(T3.id(), p, r * 0.06, "#f2c230") }); }
  const ring = C._rings, Nn = C._ringsN || 20;
  if (C.acc.includes("mala") || C.acc.includes("stethoscope")) {
    const pts = []; const front = Nn / 4; for (let i = -4; i <= 4; i++) { const k = 5.2 - (1 - Math.abs(i) / 4) * (C.acc.includes("mala") ? 2.0 : 1.4); const k0 = Math.floor(k), t = k - k0, idx = ((Math.round(front + i * 1.1 * Nn / 20) % Nn) + Nn) % Nn; const pnt = V3.lerp(ring[k0][idx], ring[k0 + 1][idx], t), cen = V3.lerp(J.waist, J.chest, 0.7); pts.push(V3.add(pnt, V3.mul(V3.norm(V3.sub(pnt, cen)), 1.2))); }
    const col = C.acc.includes("mala") ? "#7a3d22" : "#2b2b30";
    out.push({ d: CAM.depth(pts[4]) - 1, draw: () => { const cen = V3.lerp(J.waist, J.chest, 0.6); for (let i = 0; i < pts.length - 1; i++) { const m = V3.lerp(pts[i], pts[i + 1], 0.5); if (!CAM.facing(m, V3.norm(V3.sub(m, cen)))) continue; if (C.acc.includes("mala")) { drawSphere(T3.id(), pts[i], 0.9, col); drawSphere(T3.id(), m, 0.9, col); } else drawCapsule(pts[i], pts[i + 1], 0.55, 0.55, col, { tones: 1 }); } if (C.acc.includes("stethoscope")) { const e = pts[pts.length - 1]; drawSphere(T3.id(), V3.add(e, [0, 0, -3]), 1.6, "#9aa3ad"); } } });
  }
  for (const s of ["R", "L"]) {
    const Wr = J["wr" + s], E = J["el" + s], Sh = J["sh" + s];
    if (C.acc.includes("watch") && s === "L") out.push({ d: CAM.depth(Wr) - 0.6, draw: () => drawCapsule(V3.lerp(E, Wr, 0.9), V3.lerp(E, Wr, 0.96), M.rFA[1] * 1.25, M.rFA[1] * 1.25, "#2b2b30", { tones: 2 }) });
    if (C.acc.includes("bangles")) out.push({ d: CAM.depth(Wr) - 0.6, draw: () => { drawCapsule(V3.lerp(E, Wr, 0.88), V3.lerp(E, Wr, 0.92), M.rFA[1] * 1.3, M.rFA[1] * 1.3, "#d63b3b", { tones: 2 }); drawCapsule(V3.lerp(E, Wr, 0.93), V3.lerp(E, Wr, 0.96), M.rFA[1] * 1.3, M.rFA[1] * 1.3, "#f2c230", { tones: 2 }); } });
    if (C.acc.includes("armlets")) out.push({ d: CAM.depth(V3.lerp(Sh, E, 0.45)) - 0.6, draw: () => drawCapsule(V3.lerp(Sh, E, 0.4), V3.lerp(Sh, E, 0.48), M.rUA[0] * 1.15, M.rUA[0] * 1.12, "#d9a92e", { tones: 2 }) });
  }
  return out;
}
