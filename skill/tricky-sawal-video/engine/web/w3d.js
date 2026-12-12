// w3d.js - the 3D-lite world behind every story shot, drawn in the channel's flat no-outline style.
// Everything lives in ONE world measured in real centimetres: x = east (screen right in a north-facing view), y = north
// (into the scene), z = up. The ground is z = 0. A camera is a real camera: a position, a compass yaw, a pitch, a lens (mm).
// Objects, sets and characters are built ONCE; every camera angle then shows them correctly from where it stands:
// the reverse angle shows the other side of the room, an OTS from behind A shows B's front and the desk's front, a chair that
// exists is in every shot, and a phone that lies on the desk is on the desk in every angle.
//
// Yaw is a compass bearing in degrees: 0 = facing north (+y), 90 = east (+x), 180 = south, 270 = west.
// Pitch: + looks up, - looks down. Roll: + tilts the horizon clockwise (dutch angle).
// Lens: focal length in mm measured against the frame width (36 mm wide sensor): 18 wide, 24, 35 normal-wide, 50 normal, 85 portrait, 135 tele.

// ---------------------------------------------------------------- vectors
const V3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  dist2: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
};
const fwdOf = (yaw) => [Math.sin(yaw * D2R), Math.cos(yaw * D2R), 0]; // compass yaw -> horizontal unit vector
const rightOf = (yaw) => [Math.cos(yaw * D2R), -Math.sin(yaw * D2R), 0];
const yawTo = (from, to) => Math.atan2(to[0] - from[0], to[1] - from[1]) / D2R; // compass bearing from -> to
const angDiff = (a, b) => { let d = ((b - a) % 360 + 540) % 360 - 180; return d; }; // signed shortest turn a -> b (deg)
const lerpAng = (a, b, t) => a + angDiff(a, b) * t;

// ---------------------------------------------------------------- rigid transforms (3x3 rotation + translation)
// A transform T = { R: [9] row-major, t: [3] }. Local frame of any object: x = its right, y = its FRONT (the way it faces), z = up.
const T3 = {
  id: () => ({ R: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] }),
  // yaw (compass, around z), pitch (around local x: + tips the front up), roll (around local y: + rolls the right side down)
  rot: (yaw = 0, pitch = 0, roll = 0) => {
    const cy = Math.cos(yaw * D2R), sy = Math.sin(yaw * D2R), cp = Math.cos(pitch * D2R), sp = Math.sin(pitch * D2R), cr = Math.cos(roll * D2R), sr = Math.sin(roll * D2R);
    // columns: local x, y, z axes in world. Rz(compass) * Rx(pitch) * Ry(roll)
    const Rz = [cy, sy, 0, -sy, cy, 0, 0, 0, 1];
    const Rx = [1, 0, 0, 0, cp, -sp, 0, sp, cp];
    const Ry = [cr, 0, sr, 0, 1, 0, -sr, 0, cr];
    return T3.mm(T3.mm(Rz, Rx), Ry);
  },
  mm: (A, B) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]; return o; },
  mv: (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]],
  make: (pos = [0, 0, 0], yaw = 0, pitch = 0, roll = 0) => ({ R: T3.rot(yaw, pitch, roll), t: pos.slice() }),
  apply: (T, p) => V3.add(T3.mv(T.R, p), T.t),
  dir: (T, d) => T3.mv(T.R, d),
  compose: (A, B) => ({ R: T3.mm(A.R, B.R), t: V3.add(T3.mv(A.R, B.t), A.t) }), // A after B: world = A(B(p))
  inv: (T) => { const R = T.R, Rt = [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]]; return { R: Rt, t: V3.mul(T3.mv(Rt, T.t), -1) }; },
  yawOf: (T) => Math.atan2(T.R[1], T.R[4]) / D2R, // compass yaw of the local +y axis
};

// ---------------------------------------------------------------- camera
// CAM.set({ pos, yaw, pitch, roll, mm }) or CAM.look(pos, target, mm, roll). Projection is a real pinhole camera.
const NEAR = 4; // cm
const CAM = {
  pos: [0, -500, 160], yaw: 0, pitch: 0, roll: 0, mm: 35, F: [0, 1, 0], R: [1, 0, 0], U: [0, 0, 1], fpx: 1000,
  set(c) {
    Object.assign(this, c); const y = this.yaw * D2R, p = this.pitch * D2R, r = (this.roll || 0) * D2R;
    const F = [Math.sin(y) * Math.cos(p), Math.cos(y) * Math.cos(p), Math.sin(p)];
    let R = [Math.cos(y), -Math.sin(y), 0], U = V3.cross(R, F);
    if (r) { const R2 = V3.add(V3.mul(R, Math.cos(r)), V3.mul(U, -Math.sin(r))), U2 = V3.add(V3.mul(U, Math.cos(r)), V3.mul(R, Math.sin(r))); R = R2; U = U2; }
    this.F = F; this.R = R; this.U = U; this.fpx = (this.mm / 36) * W; return this;
  },
  look(pos, target, mm = this.mm, roll = 0) { const d = V3.sub(target, pos); return this.set({ pos: pos.slice(), yaw: Math.atan2(d[0], d[1]) / D2R, pitch: Math.atan2(d[2], Math.hypot(d[0], d[1])) / D2R, roll, mm }); },
  toCam(p) { const d = V3.sub(p, this.pos); return [V3.dot(d, this.R), V3.dot(d, this.U), V3.dot(d, this.F)]; },
  // world point -> { x, y (screen px), d (depth cm along the view), k (px per cm at that depth) } or null when behind the camera
  proj(p) { const c = this.toCam(p); if (c[2] < NEAR) return null; const k = this.fpx / c[2]; return { x: W / 2 + c[0] * k, y: H / 2 - c[1] * k, d: c[2], k }; },
  projC(c) { const k = this.fpx / c[2]; return [W / 2 + c[0] * k, H / 2 - c[1] * k]; }, // camera-space point (already in front) -> screen
  depth(p) { return V3.dot(V3.sub(p, this.pos), this.F); },
  // screen point + depth -> world point (for placing things where they must appear)
  unproj(x, y, d) { const cx = (x - W / 2) * d / this.fpx, cy = -(y - H / 2) * d / this.fpx; return V3.add(this.pos, V3.add(V3.mul(this.R, cx), V3.add(V3.mul(this.U, cy), V3.mul(this.F, d)))); },
  horizonY() { return H / 2 + Math.tan(this.pitch * D2R) * this.fpx; },
  facing(p, n) { return V3.dot(n, V3.sub(this.pos, p)) > 0; }, // is a surface at p with normal n facing the camera?
};
CAM.set({});

// near-plane clipping of a camera-space polygon (Sutherland-Hodgman)
function clipNear(cs) {
  const out = []; for (let i = 0; i < cs.length; i++) { const a = cs[i], b = cs[(i + 1) % cs.length], ia = a[2] >= NEAR, ib = b[2] >= NEAR;
    if (ia) out.push(a); if (ia !== ib) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]); } }
  return out;
}
// world polygon -> screen polygon (clipped), or null
function projPoly(pts) { const cs = clipNear(pts.map((p) => CAM.toCam(p))); if (cs.length < 3) return null; return cs.map((c) => CAM.projC(c)); }
const pathOf = (sp) => { const p = new Path2D(); sp.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
// fill a screen polygon; seam = also stroke it with its own colour (hides hairline gaps between neighbouring faces)
function fillSP(sp, col, seam = 0.9, a = 1) { if (!sp) return; const p = pathOf(sp); g.save(); g.globalAlpha *= a; g.fillStyle = col; g.fill(p); if (seam) { g.strokeStyle = col; g.lineWidth = seam; g.lineJoin = "round"; g.stroke(p); } g.restore(); }
// 2D half-plane polygon clip: keep the side where nx*x + ny*y >= c
function clipHalf(poly, nx, ny, c) {
  const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], da = nx * a[0] + ny * a[1] - c, db = nx * b[0] + ny * b[1] - c;
    if (da >= 0) out.push(a); if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
  return out;
}

// ---------------------------------------------------------------- light
// LIGHT.key = direction TOWARDS the main light (world). LIGHT.points = [{ pos, col: "r,g,b", r (reach cm), i (0..1), name }].
// Shading of every surface: lit if it faces its light, dark if not (the channel's two-tone look, now consistent with the world:
// the side of an object that faces the lamp is the light side in EVERY camera angle).
// LIGHT.amb = { col, a } night / evening grade over the world; LIGHT.haze = { col, near, far, max } atmospheric depth.
const LIGHT = { key: V3.norm([-0.55, -0.35, 0.75]), points: [], amb: null, haze: null, dark: DK, top: 0.07 };
// the light direction for a point: the strongest point light that reaches it, else the key
function lightDir(p) {
  let best = null, bw = 0;
  for (const L of LIGHT.points) { if (L.off) continue; const d = V3.dist(L.pos, p), w = (L.i ?? 1) * clamp(1 - d / (L.r || 600)); if (w > bw) { bw = w; best = L; } }
  const L = best && bw > 0.08 ? V3.norm(V3.sub(best.pos, p)) : LIGHT.key;
  // characters get a soft fill from the camera side (film lighting): the light side stays true to the set's light,
  // but a face is never swallowed by the dark tone just because the key is behind it
  return LIGHT.fill ? V3.norm(V3.add(L, V3.mul(V3.norm(V3.sub(CAM.pos, p)), LIGHT.fill))) : L;
}
// colour of a surface with normal n at p: "lit" | "mid" | "dark" tones + haze with distance
function shadeFace(col, n, p, tones = 3) {
  const L = lightDir(p), k = V3.dot(n, L);
  let c;
  if (tones === 2) c = k > 0.02 ? col : shade(col, LIGHT.dark);
  else c = n[2] > 0.7 ? (k > -0.2 ? shade(col, LIGHT.top) : shade(col, LIGHT.dark * 0.6)) : k > 0.15 ? col : k > -0.25 ? shade(col, LIGHT.dark * 0.55) : shade(col, LIGHT.dark);
  return hazeC(c, p);
}
function hazeC(c, p) { const h = LIGHT.haze; if (!h) return c; const d = CAM.depth(p); const t = clamp((d - h.near) / (h.far - h.near)) * (h.max ?? 0.7); return t > 0.01 ? mixc(c, h.col, t) : c; }

// ---------------------------------------------------------------- draw items + depth sorting
// Every visible thing is an ITEM: { name, hull: { c:[x,y,z], yaw, h:[hx,hy,hz] } (an upright box that holds it), draw(), pri, after }.
// Items are sorted back-to-front with a separating-axis test on their hulls (exact for things that do not intersect: a phone ON a
// desk is drawn after the desk, a desk BETWEEN the camera and a sitting person is drawn after her, a wall is drawn before the
// cupboard against it). Intersecting hulls fall back to distance. item.after = name of an item it must follow (a decal on a wall).
let ITEMS = [];
const addItem = (it) => { ITEMS.push(it); return it; };
const hullAxes = (h) => { const y = (h.yaw || 0) * D2R; return [[Math.cos(y), -Math.sin(y), 0], [Math.sin(y), Math.cos(y), 0], [0, 0, 1]]; };
function hullCorners(h) { const ax = hullAxes(h), out = []; for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) out.push(V3.add(h.c, V3.add(V3.mul(ax[0], sx * h.h[0]), V3.add(V3.mul(ax[1], sy * h.h[1]), V3.mul(ax[2], sz * h.h[2]))))); return out; }
function hullBox(h) { // screen bbox of a hull
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of hullCorners(h)) { const q = CAM.proj(p); if (!q) return [-1e9, -1e9, 1e9, 1e9]; x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
  return [x0, y0, x1, y1];
}
const projIv = (h, ax, n) => { const c = V3.dot(h.c, n); let r = 0; for (let i = 0; i < 3; i++) r += Math.abs(V3.dot(ax[i], n)) * h.h[i]; return [c - r, c + r]; };
// +1: a must be drawn after b (a is in front), -1: before, 0: unknown
function orderPair(a, b) {
  const ha = a.hull, hb = b.hull, axA = hullAxes(ha), axB = hullAxes(hb);
  const axes = [axA[0], axA[1], axB[0], axB[1], [0, 0, 1]]; let fallback = 0;
  for (const n of axes) {
    const ia = projIv(ha, axA, n), ib = projIv(hb, axB, n), cc = V3.dot(CAM.pos, n), eps = 0.6;
    if (ia[1] <= ib[0] + eps) { if (cc <= ia[1]) return 1; if (cc >= ib[0]) return -1; fallback = cc < (ia[1] + ib[0]) / 2 ? 1 : -1; }
    else if (ib[1] <= ia[0] + eps) { if (cc >= ia[0]) return 1; if (cc <= ib[1]) return -1; fallback = cc > (ib[1] + ia[0]) / 2 ? 1 : -1; }
  }
  if (fallback) return fallback;
  const da = a.sortD ?? CAM.depth(ha.c), db = b.sortD ?? CAM.depth(hb.c);
  return da < db ? 1 : -1;
}
function sortItems(items) {
  // layers are drawn in order (ground -3, road / floor -2, shadows -1, everything else 0, overlays 1+); inside a layer: hull order
  const layers = {}; for (const it of items) (layers[it.layer ?? 0] = layers[it.layer ?? 0] || []).push(it);
  const out = []; for (const k of Object.keys(layers).map(Number).sort((a, b) => a - b)) for (const it of sortLayer(layers[k])) out.push(it);
  return out;
}
function sortLayer(items) {
  const n = items.length; items.forEach((it, i) => { it._i = i; it._bb = it.screen || hullBox(it.hull); it._d = it.sortD ?? CAM.depth(it.hull.c); });
  const after = items.map(() => []), indeg = new Array(n).fill(0), byName = {};
  items.forEach((it) => { if (it.name) byName[it.name] = it; });
  const edge = (from, to) => { after[from].push(to); indeg[to]++; }; // from is drawn before to
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const A = items[i], B = items[j];
    if (A.after === B.name) { edge(j, i); continue; } if (B.after === A.name) { edge(i, j); continue; }
    const a = A._bb, b = B._bb; if (a[2] < b[0] || b[2] < a[0] || a[3] < b[1] || b[3] < a[1]) continue;
    const o = orderPair(A, B); if (o > 0) edge(j, i); else edge(i, j);
  }
  const out = [], done = new Array(n).fill(false);
  for (let k = 0; k < n; k++) {
    let pick = -1;
    for (let i = 0; i < n; i++) if (!done[i] && indeg[i] <= 0 && (pick < 0 || items[i]._d > items[pick]._d)) pick = i;
    if (pick < 0) { // a cycle (intersecting hulls): break it at the item with the fewest unmet "behind" edges, the farthest first
      for (let i = 0; i < n; i++) if (!done[i] && (pick < 0 || indeg[i] < indeg[pick] || (indeg[i] === indeg[pick] && items[i]._d > items[pick]._d))) pick = i; }
    done[pick] = true; out.push(items[pick]); for (const j of after[pick]) indeg[j]--;
  }
  return out;
}

// ---------------------------------------------------------------- primitives (all in a transform T, sizes in cm)
// Each returns nothing and draws immediately; objects.js wraps them into items. col can be a colour or { top, bottom, front, back, left, right } per face.
const FACE_N = { right: [1, 0, 0], left: [-1, 0, 0], front: [0, 1, 0], back: [0, -1, 0], top: [0, 0, 1], bottom: [0, 0, -1] };
// box centred at local c with half sizes [hx, hy, hz]; tex = { front: (ctx, w, h) => {}, ... } paints a face (signs, screens, wood grain)
function drawBox(T, c, hs, col, opt = {}) {
  const [hx, hy, hz] = hs, P0 = (x, y, z) => T3.apply(T, [c[0] + x * hx, c[1] + y * hy, c[2] + z * hz]);
  const F = {
    right: [P0(1, -1, -1), P0(1, 1, -1), P0(1, 1, 1), P0(1, -1, 1)], left: [P0(-1, 1, -1), P0(-1, -1, -1), P0(-1, -1, 1), P0(-1, 1, 1)],
    front: [P0(1, 1, -1), P0(-1, 1, -1), P0(-1, 1, 1), P0(1, 1, 1)], back: [P0(-1, -1, -1), P0(1, -1, -1), P0(1, -1, 1), P0(-1, -1, 1)],
    top: [P0(-1, -1, 1), P0(1, -1, 1), P0(1, 1, 1), P0(-1, 1, 1)], bottom: [P0(-1, 1, -1), P0(1, 1, -1), P0(1, -1, -1), P0(-1, -1, -1)],
  };
  for (const k in F) {
    if (opt.skip && opt.skip.includes(k)) continue;
    const n = T3.dir(T, FACE_N[k]), pts = F[k], mid = V3.mul(V3.add(pts[0], pts[2]), 0.5);
    if (!CAM.facing(mid, n)) continue;
    const base = typeof col === "string" ? col : col[k] || col.all || col.side || "#999";
    const fc = opt.flat ? hazeC(base, mid) : shadeFace(base, n, mid, opt.tones || 3);
    const sp = projPoly(pts); if (!sp) continue;
    fillSP(sp, fc, opt.seam ?? 0.9, opt.alpha ?? 1);
    if (opt.tex && opt.tex[k]) texQuad(pts, opt.tex[k], opt.texRes || 2, opt.texDark ? V3.dot(n, lightDir(mid)) < 0.15 : false, k);
  }
}
// paint a 2D drawing onto a world quad [p0 (bottom-left), p1 (bottom-right), p2 (top-right), p3 (top-left)] as seen from its front.
// fn(ctx, w, h) draws in a w x h canvas (cm * res). Perspective-correct by subdividing into small affine cells.
const TEXC = {};
function texQuad(q, fn, res = 2, darken = false, key = "") {
  const wcm = V3.dist(q[0], q[1]), hcm = V3.dist(q[0], q[3]); const tw = Math.max(8, Math.min(1400, Math.round(wcm * res))), th = Math.max(8, Math.min(1400, Math.round(hcm * res)));
  const id = (fn.texId || "") + key + tw + "x" + th; let c = fn.texStatic && TEXC[id];
  if (!c) { c = document.createElement("canvas"); c.width = tw; c.height = th; const x = c.getContext("2d"); const keep = g; g = x; g.lineJoin = "round"; g.lineCap = "round"; try { fn(x, tw, th); } finally { g = keep; } if (fn.texStatic) TEXC[id] = c; }
  const N = Math.max(2, Math.min(10, Math.ceil(Math.max(wcm, hcm) / 25)));
  const at = (u, v) => V3.add(V3.lerp(q[0], q[1], u), V3.mul(V3.sub(V3.lerp(q[3], q[2], u), V3.lerp(q[0], q[1], u)), v));
  g.save(); if (darken) g.globalAlpha *= 0.85;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const u0 = i / N, u1 = (i + 1) / N, v0 = j / N, v1 = (j + 1) / N;
    const a = CAM.proj(at(u0, v0)), b = CAM.proj(at(u1, v0)), d = CAM.proj(at(u0, v1)), e = CAM.proj(at(u1, v1)); if (!a || !b || !d || !e) continue;
    // cell in texture space: x = u * tw, y = (1 - v) * th (texture y down = world up)
    const sx0 = u0 * tw, sx1 = u1 * tw, sy0 = (1 - v0) * th, sy1 = (1 - v1) * th;
    g.save(); const p = new Path2D(); const ex = 0.6; // expand slightly to hide cell seams
    const cx = (a.x + b.x + d.x + e.x) / 4, cy = (a.y + b.y + d.y + e.y) / 4, gx = (x) => x + Math.sign(x - cx) * ex, gy2 = (y) => y + Math.sign(y - cy) * ex;
    p.moveTo(gx(a.x), gy2(a.y)); p.lineTo(gx(b.x), gy2(b.y)); p.lineTo(gx(e.x), gy2(e.y)); p.lineTo(gx(d.x), gy2(d.y)); p.closePath(); g.clip(p);
    // affine from texture (sx, sy) to screen using corners a (sx0, sy0), b (sx1, sy0), d (sx0, sy1)
    const m11 = (b.x - a.x) / (sx1 - sx0), m21 = (b.y - a.y) / (sx1 - sx0), m12 = (d.x - a.x) / (sy1 - sy0), m22 = (d.y - a.y) / (sy1 - sy0);
    g.setTransform(m11, m21, m12, m22, a.x - m11 * sx0 - m12 * sy0, a.y - m21 * sx0 - m22 * sy0);
    g.drawImage(c, 0, 0); g.restore();
  }
  g.restore();
}
// solid of revolution around local z (bottles, cups, bowls, pots, lamps, glasses, buckets, columns, tree trunks).
// prof = [[r, z], ...] from bottom to top; seg = sides around. Closed at the bottom / top when the first / last r > 0 (cap: true).
function drawLathe(T, prof, col, opt = {}) {
  const seg = opt.seg || 18, rings = prof.map(([r, z]) => { const a = []; for (let i = 0; i < seg; i++) { const t = (i / seg) * Math.PI * 2; a.push(T3.apply(T, [Math.cos(t) * r, Math.sin(t) * r, z])); } return a; });
  const faces = [];
  for (let k = 0; k < prof.length - 1; k++) for (let i = 0; i < seg; i++) {
    const i2 = (i + 1) % seg, q = [rings[k][i], rings[k][i2], rings[k + 1][i2], rings[k + 1][i]];
    const tm = ((i + 0.5) / seg) * Math.PI * 2, dr = prof[k + 1][0] - prof[k][0], dz = prof[k + 1][1] - prof[k][1], ln = Math.hypot(dr, dz) || 1;
    const nl = [Math.cos(tm) * dz / ln, Math.sin(tm) * dz / ln, -dr / ln], n = T3.dir(T, nl), mid = V3.mul(V3.add(q[0], q[2]), 0.5);
    const cols = Array.isArray(col) ? col[Math.min(col.length - 1, k)] : col;
    const front = CAM.facing(mid, n); if (!front && !opt.open) continue;
    faces.push({ q, d: CAM.depth(mid), c: front ? shadeFace(cols, n, mid, 2) : shade(cols, -0.32) });
  }
  const capAt = (k, up) => { const r = prof[k][0]; if (r <= 0.01) return; const n = T3.dir(T, [0, 0, up ? 1 : -1]), mid = T3.apply(T, [0, 0, prof[k][1]]); if (!CAM.facing(mid, n)) return;
    const cc = (opt.capCol && (up ? opt.capCol.top : opt.capCol.bottom)) || (Array.isArray(col) ? col[up ? col.length - 1 : 0] : col); faces.push({ q: up ? rings[k].slice() : rings[k].slice().reverse(), d: CAM.depth(mid) + (up ? 0 : 1), c: shadeFace(cc, n, mid, 3) }); };
  if (opt.cap !== false) { capAt(0, false); if (!opt.open) capAt(prof.length - 1, true); }
  faces.sort((a, b) => b.d - a.d);
  for (const f of faces) fillSP(projPoly(f.q), f.c, 0.9, opt.alpha ?? 1);
}
const drawCyl = (T, r, h, col, opt = {}) => drawLathe(T, [[r, 0], [opt.r2 ?? r, h]], col, opt);
// sphere (or ellipsoid with s = [sx, sy, sz]) at local c: drawn as a projected disc with its dark side computed from the light
function drawSphere(T, c, r, col, opt = {}) {
  const pw = T3.apply(T, c), q = CAM.proj(pw); if (!q) return; const R = r * q.k;
  const L = lightDir(pw), lc = [V3.dot(L, CAM.R), V3.dot(L, CAM.U), -V3.dot(L, CAM.F)]; // light in screen frame: x right, y up, z towards the camera
  discTwoTone(q.x, q.y, R, hazeC(col, pw), hazeC(shade(col, opt.dark ?? LIGHT.dark), pw), lc, opt.sy || 1, opt.rot || 0);
}
// a disc with a lit side and a dark side; lc = direction to light in screen frame [x right, y up, z to camera]
function discTwoTone(x, y, R, colL, colD, lc, sy = 1, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, sy);
  g.fillStyle = colL; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fill();
  const a = Math.hypot(lc[0], lc[1]), lz = lc[2] / (Math.hypot(lc[0], lc[1], lc[2]) || 1);
  if (a > 1e-3 || lz < 0) {
    const ang = Math.atan2(-lc[1], lc[0]); // screen angle of the light (y down)
    g.rotate(ang); const p = new Path2D(), Rr = R + 0.6; // dark region: far semicircle + terminator half-ellipse
    p.moveTo(0, -Rr); p.arc(0, 0, Rr, -Math.PI / 2, Math.PI / 2, true); // through (-R, 0): the side away from the light
    for (let i = 0; i <= 24; i++) { const th = (i / 24) * Math.PI; p.lineTo(-lz * Math.sin(th) * R, Math.cos(th) * Rr); } // terminator: (0, R) -> (-lz R, 0) -> (0, -R)
    p.closePath(); g.fillStyle = colD; g.fill(p);
  }
  g.restore();
}
// tapered capsule between world points a and b (limbs, poles, ropes, bottle necks): radii ra, rb (cm). Two tones from the light.
function drawCapsule(a, b, ra, rb, col, opt = {}) {
  const ca = CAM.toCam(a), cb = CAM.toCam(b); if (ca[2] < NEAR || cb[2] < NEAR) return;
  const pa = CAM.projC(ca), pb = CAM.projC(cb), Ra = ra * CAM.fpx / ca[2], Rb = rb * CAM.fpx / cb[2];
  const poly = capsulePoly(pa, pb, Ra, Rb, opt.seg || 10);
  const mid = V3.lerp(a, b, 0.5), cL = hazeC(col, mid);
  g.save(); g.globalAlpha *= opt.alpha ?? 1;
  g.fillStyle = cL; g.fill(pathOf(poly));
  if (opt.tones !== 1) { // dark strip along the side away from the light
    const A = V3.norm(V3.sub(cb, ca)), Lw = opt.L || lightDir(mid), L = [V3.dot(Lw, CAM.R), V3.dot(Lw, CAM.U), V3.dot(Lw, CAM.F)], V = V3.norm(V3.mul(V3.lerp(ca, cb, 0.5), -1));
    const Vp = V3.norm(V3.sub(V, V3.mul(A, V3.dot(V, A)))), b1 = V3.norm(V3.cross(A, Vp)), Lp = V3.sub(L, V3.mul(A, V3.dot(L, A)));
    const al = V3.dot(Lp, b1), be = V3.dot(Lp, Vp); let ph = Math.atan2(-al, be); if (ph < 0) ph += Math.PI; const t = Math.cos(ph);
    // screen direction of b1 (cam y up -> screen y down)
    let sx = b1[0], sy = -b1[1]; const sl = Math.hypot(sx, sy) || 1; sx /= sl; sy /= sl;
    const sideDark = al < 0 ? 1 : -1; // the +b1 edge is dark when the light comes from the -b1 side
    // line offset t*R from the axis, keep the dark side
    const ox = (p, R) => [p[0] + sx * t * R, p[1] + sy * t * R], A0 = ox(pa, Ra), B0 = ox(pb, Rb);
    const nx = -(B0[1] - A0[1]), ny = B0[0] - A0[0], nl = Math.hypot(nx, ny) || 1; let NX = nx / nl, NY = ny / nl;
    if (NX * sx + NY * sy < 0) { NX = -NX; NY = -NY; } // normal pointing to +b1
    if (sideDark < 0) { NX = -NX; NY = -NY; }
    const big = capsulePoly(pa, pb, Ra + 0.6, Rb + 0.6, opt.seg || 10), dk = clipHalf(big, NX, NY, NX * A0[0] + NY * A0[1]);
    if (dk.length > 2 && (sideDark > 0 ? t < 0.999 : t > -0.999)) { g.fillStyle = hazeC(shade(col, opt.dark ?? LIGHT.dark), mid); g.fill(pathOf(dk)); }
  }
  g.restore();
  return { pa, pb, Ra, Rb };
}
function capsulePoly(pa, pb, Ra, Rb, seg = 10) {
  const dx = pb[0] - pa[0], dy = pb[1] - pa[1], d = Math.hypot(dx, dy) || 0.001, ang = Math.atan2(dy, dx);
  const s = clamp((Ra - Rb) / d, -0.99, 0.99), off = Math.asin(s); // tangent angle for unequal radii
  const pts = [];
  for (let i = 0; i <= seg; i++) { const t = ang + Math.PI / 2 + off + (i / seg) * (Math.PI - 2 * off); pts.push([pa[0] + Math.cos(t) * Ra, pa[1] + Math.sin(t) * Ra]); }
  for (let i = 0; i <= seg; i++) { const t = ang - Math.PI / 2 - off + (i / seg) * (Math.PI + 2 * off); pts.push([pb[0] + Math.cos(t) * Rb, pb[1] + Math.sin(t) * Rb]); }
  return pts;
}
// extruded prism: a 2D outline (local x, y) pushed up from z0 to z1 (table tops with odd shapes, signboards, steps, roofs)
function drawPrism(T, outline, z0, z1, col, opt = {}) {
  const n = outline.length, bot = outline.map(([x, y]) => T3.apply(T, [x, y, z0])), top = outline.map(([x, y]) => T3.apply(T, [x, y, z1]));
  const faces = [];
  // outline is counter-clockwise seen from above
  for (let i = 0; i < n; i++) { const i2 = (i + 1) % n, q = [bot[i], bot[i2], top[i2], top[i]], e = V3.sub(bot[i2], bot[i]), nn = V3.norm(V3.cross(e, T3.dir(T, [0, 0, 1]))), mid = V3.mul(V3.add(q[0], q[2]), 0.5);
    if (CAM.facing(mid, nn)) faces.push({ q, d: CAM.depth(mid), c: shadeFace(opt.side || col, nn, mid, opt.tones || 3) }); }
  const nt = T3.dir(T, [0, 0, 1]), mt = T3.apply(T, [0, 0, z1]); if (CAM.facing(mt, nt)) faces.push({ q: top, d: -1e9, c: shadeFace(col, nt, mt, 3), top: true });
  const nb = V3.mul(nt, -1), mb = T3.apply(T, [0, 0, z0]); if (CAM.facing(mb, nb)) faces.push({ q: bot.slice().reverse(), d: -1e9, c: shadeFace(col, nb, mb, 3) });
  faces.sort((a, b) => b.d - a.d); for (const f of faces) fillSP(projPoly(f.q), f.c, 0.9, opt.alpha ?? 1);
}
// flat quad (one-sided unless both: true); tex paints it
function drawQuad(q, col, opt = {}) {
  const n = V3.norm(V3.cross(V3.sub(q[1], q[0]), V3.sub(q[3], q[0]))), mid = V3.mul(V3.add(q[0], q[2]), 0.5);
  const front = CAM.facing(mid, n); if (!front && !opt.both) return;
  const c = opt.flat ? hazeC(col, mid) : shadeFace(col, front ? n : V3.mul(n, -1), mid, opt.tones || 3);
  if (col) fillSP(projPoly(q), c, opt.seam ?? 0.9, opt.alpha ?? 1);
  if (opt.tex) texQuad(front ? q : [q[1], q[0], q[3], q[2]], opt.tex, opt.texRes || 2);
}
// a ring of points on the ground -> projected soft contact shadow (an ellipse that lies ON the floor, correct from any angle)
function groundShadow(c, rx, ry, yaw = 0, a = 0.18, z = 0.3) {
  const pts = []; for (let i = 0; i < 24; i++) { const t = (i / 24) * Math.PI * 2, x = Math.cos(t) * rx, y = Math.sin(t) * ry, cy = Math.cos(yaw * D2R), sy = Math.sin(yaw * D2R); pts.push([c[0] + x * cy + y * sy, c[1] - x * sy + y * cy, z]); }
  const sp = projPoly(pts); if (!sp) return; g.save(); g.globalAlpha *= a; g.fillStyle = "#000"; g.filter = "blur(2px)"; g.fill(pathOf(sp)); g.filter = "none"; g.restore();
}
// glow sprite at a world point (lamp bulbs, flames, screens): radius in cm
function glow3(p, rcm, col = "255,230,160", a = 0.5) { const q = CAM.proj(p); if (!q) return; glowC(q.x, q.y, rcm * q.k, col, a); }
// line in the world (wires, ropes, cracks, lane marks); w in cm
function line3(a, b, wcm, col, alpha = 1) { const ca = CAM.toCam(a), cb = CAM.toCam(b); if (ca[2] < NEAR || cb[2] < NEAR) return; const pa = CAM.projC(ca), pb = CAM.projC(cb), w = wcm * CAM.fpx / ((ca[2] + cb[2]) / 2); stroke([pa, pb], col, Math.max(0.7, w), alpha); }
// world text on a vertical / any plane is done with texQuad; screen-facing labels (debug / maps) with label3
function label3(p, txt, px = 22, col = "#fff") { const q = CAM.proj(p); if (q) textC(txt, q.x, q.y, px, col, 700); }
