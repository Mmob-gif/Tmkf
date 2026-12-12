// geo.js - geometry builders for kits and characters (all z-up, cm). Every kit model is made from these, so every model
// gets bevels (soft real edges), proper curves (lathe / loft / tube / extrude with holes) and noise for natural things.
//
// Object local frame (same for every kit): x = right, y = FRONT (an object with yaw 0 faces +y / north), z = up, origin on the ground
// under the object's centre. A car's nose, a building's door side, a chair's seat front, a person's face all point along local +y.
import * as THREE from "three";
import { RoundedBoxGeometry } from "../lib/addons/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "../lib/addons/BufferGeometryUtils.js";
import { ConvexGeometry } from "../lib/addons/ConvexGeometry.js";
import { D2R, fbm, rng, clamp, lerp } from "./util.js";

export { THREE, mergeVertices };
export const G = (name) => { const g = new THREE.Group(); if (name) g.name = name; return g; };

// place a mesh / group: pos [x,y,z], yaw/pitch/roll degrees (yaw compass about z, pitch about x (nose up +), roll about y)
export function put(o, pos, yaw = 0, pitch = 0, roll = 0, scale) {
  if (pos) o.position.set(pos[0], pos[1], pos[2] ?? 0);
  o.rotation.set(pitch * D2R, roll * D2R, -yaw * D2R, "ZXY");
  if (scale != null) Array.isArray(scale) ? o.scale.set(scale[0], scale[1], scale[2]) : o.scale.setScalar(scale);
  return o;
}
export function mesh(geo, mat, o = {}) {
  const m = new THREE.Mesh(geo, mat); put(m, o.at, o.yaw, o.pitch, o.roll, o.scale);
  m.castShadow = o.shadow !== false; m.receiveShadow = o.recv !== false; if (o.name) m.name = o.name; if (o.noRay) m.userData.noRay = true;
  if (mat && mat.userData && mat.userData.glass) { m.castShadow = false; m.renderOrder = 5; m.userData.glass = true; }
  return m;
}
export const add = (parent, ...kids) => { for (const k of kids) if (k) parent.add(k); return parent; };

// ---------------------------------------------------------------- primitives
// box w (x) × d (y) × h (z). o.r = edge bevel radius (soft real edges), o.base = sits on z = 0 instead of centred
export function box(w, d, h, o = {}) {
  const r = Math.min(o.r ?? Math.min(w, d, h) * 0.06, Math.min(w, d, h) * 0.49);
  const g = r > 0.05 ? new RoundedBoxGeometry(w, d, h, o.seg ?? 2, r) : new THREE.BoxGeometry(w, d, h);
  if (o.base) g.translate(0, 0, h / 2); return g;
}
export function cyl(rTop, rBot, h, o = {}) { // along z, centred (o.base: from z 0 to h)
  const g = new THREE.CylinderGeometry(rTop, rBot, h, o.seg ?? 24, o.hseg ?? 1, !!o.open); g.rotateX(Math.PI / 2); if (o.base) g.translate(0, 0, h / 2); return g;
}
export const sphere = (r, o = {}) => new THREE.SphereGeometry(r, o.seg ?? 24, o.rows ?? Math.max(8, Math.round((o.seg ?? 24) * 0.66)), o.phi0 ?? 0, o.phiL ?? Math.PI * 2, o.th0 ?? 0, o.thL ?? Math.PI).rotateX(Math.PI / 2);
export const ellipsoid = (rx, ry, rz, o = {}) => sphere(1, o).scale(rx, ry, rz);
export function torus(R, r, o = {}) { const g = new THREE.TorusGeometry(R, r, o.rs ?? 10, o.ts ?? 32, o.arc ?? Math.PI * 2); return g; } // in xy plane, axis z
// capsule between points a and b (arrays), radius r (rb: second radius for a tapered limb)
export function capsule(a, b, r, rb = r, o = {}) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
  let g;
  if (Math.abs(r - rb) < 0.01) g = new THREE.CapsuleGeometry(r, Math.max(0.01, L), o.cap ?? 6, o.seg ?? 14);
  else g = lathe(taperProfile(r, rb, L), o.seg ?? 14).rotateX(-Math.PI / 2).translate(0, -L / 2, 0); // lathe along z -> y
  // CapsuleGeometry is along y, centred: point it from A to B
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  g.applyQuaternion(q); const mid = A.clone().add(B).multiplyScalar(0.5); g.translate(mid.x, mid.y, mid.z); return g;
}
function taperProfile(r0, r1, L, n = 6) { // half-sphere r0 at z 0, cone, half-sphere r1 at z L
  const p = []; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI / 2; p.push([Math.cos(a) * r0, Math.sin(a) * r0]); }
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI / 2; p.push([Math.cos(a) * r1, L + Math.sin(a) * r1]); } return p;
}
// lathe a profile [[radius, z], ...] round the z axis
export function lathe(prof, seg = 24, o = {}) {
  const pts = prof.map(([r, z]) => new THREE.Vector2(Math.max(0.0001, r), z)); const g = new THREE.LatheGeometry(pts, seg, o.phi0 ?? 0, o.phiL ?? Math.PI * 2); g.rotateX(Math.PI / 2); return g;
}
// 2D shape helpers
export function shape(pts, holes = []) { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))); for (const h of holes) s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], p[1])))); return s; }
export const rectPts = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export function roundRectPts(x0, y0, x1, y1, r, n = 4) { const p = []; const c = [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]];
  for (const [cx, cy, a0] of c) for (let i = 0; i <= n; i++) { const a = (a0 + (i / n) * 90) * D2R; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return p; }
export function archPts(x0, x1, y0, ySpring, n = 10) { const p = [[x0, y0], [x1, y0]]; const cx = (x0 + x1) / 2, r = (x1 - x0) / 2; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; p.push([cx + Math.cos(a) * r, ySpring + Math.sin(a) * r]); } return p; }
// extrude a 2D shape. plane: "xz" (shape x -> x, y -> z, extruded along y: walls facing ±y, car side profiles use "yz"),
// "yz" (shape x -> y, y -> z, extruded along x), "xy" (shape on the floor, extruded up z). centre: extrusion centred on 0.
export function extrude(pts, depth, o = {}) {
  const s = Array.isArray(pts) ? shape(pts, o.holes || []) : pts;
  const bev = o.bevel ?? 0;
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: o.bevelSeg ?? 2, curveSegments: o.curveSeg ?? 10, steps: 1 });
  if (o.centre !== false) g.translate(0, 0, -depth / 2);
  const pl = o.plane || "xy";
  if (pl === "xz") g.rotateX(Math.PI / 2).scale(1, -1, 1); // shape y -> z, extrusion -> y
  else if (pl === "yz") { g.rotateX(Math.PI / 2); g.rotateZ(Math.PI / 2); g.scale(-1, 1, 1); } // shape x -> y, shape y -> z, extrusion along x
  if (pl === "xz" || pl === "yz") flipIfInside(g);
  return g;
}
// a mirrored extrude comes out inside-out (faces wound inwards): measure the signed volume and turn it right side out
function flipIfInside(g) {
  const P = g.attributes.position, I = g.index; let v = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const n = I ? I.count : P.count; for (let i = 0; i < n; i += 3) { const i0 = I ? I.getX(i) : i, i1 = I ? I.getX(i + 1) : i + 1, i2 = I ? I.getX(i + 2) : i + 2;
    a.fromBufferAttribute(P, i0); b.fromBufferAttribute(P, i1); c.fromBufferAttribute(P, i2); v += a.dot(b.cross(c)); }
  if (v < 0) { if (I) { for (let i = 0; i < I.count; i += 3) { const t = I.getX(i + 1); I.setX(i + 1, I.getX(i + 2)); I.setX(i + 2, t); } I.needsUpdate = true; }
    else for (const k of Object.keys(g.attributes)) { const A = g.attributes[k], s = A.itemSize; for (let i = 0; i < A.count; i += 3) for (let j = 0; j < s; j++) { const t = A.array[(i + 1) * s + j]; A.array[(i + 1) * s + j] = A.array[(i + 2) * s + j]; A.array[(i + 2) * s + j] = t; } A.needsUpdate = true; } }
  g.computeVertexNormals(); return g;
}
// a tube along a 3D curve with radius r (number or fn(t 0..1)); o.closed for rings; o.cap closes the ends with half spheres
export function tube(points, r, o = {}) {
  const curve = points.isCurve || points.getPointAt ? points : new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2]))), !!o.closed, o.ctype || "catmullrom", o.tension ?? 0.5);
  const tseg = o.tseg ?? Math.max(8, Math.round(curve.getLength() / (o.step ?? 2))), rseg = o.rseg ?? 10;
  const frames = curve.computeFrenetFrames(tseg, !!o.closed);
  const pos = [], idx = [], uv = [];
  for (let i = 0; i <= tseg; i++) {
    const t = i / tseg, P = curve.getPointAt(t), N = frames.normals[i], B = frames.binormals[i], rr = typeof r === "function" ? r(t) : r;
    for (let j = 0; j <= rseg; j++) { const a = (j / rseg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), sx = o.flat ? o.flat : 1;
      pos.push(P.x + rr * (c * N.x * sx + s * B.x), P.y + rr * (c * N.y * sx + s * B.y), P.z + rr * (c * N.z * sx + s * B.z)); uv.push(t, j / rseg); }
  }
  for (let i = 0; i < tseg; i++) for (let j = 0; j < rseg; j++) { const a = i * (rseg + 1) + j, b = a + rseg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  let g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (o.cap && !o.closed) { const r0 = typeof r === "function" ? r(0) : r, r1 = typeof r === "function" ? r(1) : r; const e0 = curve.getPointAt(0), e1 = curve.getPointAt(1);
    const s0 = o.cap !== "end" ? sphere(Math.max(0.01, r0), { seg: rseg, rows: 8 }).translate(e0.x, e0.y, e0.z) : null, s1 = o.cap !== "start" ? sphere(Math.max(0.01, r1), { seg: rseg, rows: 8 }).translate(e1.x, e1.y, e1.z) : null;
    g = merge([g, s0, s1]); }
  return g;
}
// loft: rings of points (each ring = array of [x,y,z], same count) joined into a closed surface with optional caps
export function loft(rings, o = {}) {
  const n = rings[0].length, pos = [], idx = [], uv = [];
  rings.forEach((ring, i) => ring.forEach((p, j) => { pos.push(p[0], p[1], p[2]); uv.push(j / n, i / (rings.length - 1)); }));
  const closed = o.closedRing !== false;
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < (closed ? n : n - 1); j++) { const j2 = (j + 1) % n, a = i * n + j, b = (i + 1) * n + j, c = (i + 1) * n + j2, d = i * n + j2; idx.push(a, d, b, b, d, c); }
  const capRing = (ri, flip) => { const ring = rings[ri]; let cx = 0, cy = 0, cz = 0; for (const p of ring) { cx += p[0]; cy += p[1]; cz += p[2]; } const ci = pos.length / 3; pos.push(cx / n, cy / n, cz / n); uv.push(0.5, ri ? 1 : 0);
    for (let j = 0; j < n; j++) { const a = ri * n + j, b = ri * n + ((j + 1) % n); flip ? idx.push(ci, b, a) : idx.push(ci, a, b); } };
  if (o.cap0) capRing(0, !o.flipCaps); if (o.cap1) capRing(rings.length - 1, !!o.flipCaps);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// a super-ellipse ring (rounded rectangle-ish cross section) at height z: rx (side), ry (front/back), p (2 = ellipse, 4 = boxy)
export function ring(n, rx, ry, z, o = {}) { const p = o.p ?? 2.4, out = []; for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
  const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / p) * rx, y = Math.sign(s) * Math.pow(Math.abs(s), 2 / p) * (s > 0 ? (o.ryF ?? ry) : (o.ryB ?? ry)); out.push([x + (o.cx || 0), y + (o.cy || 0), z]); } return out; }
export const merge = (geos) => { const gs = geos.filter(Boolean).map((g) => (g.index ? g.toNonIndexed() : g)); const keepCol = gs.every((g) => g.attributes.color);
  for (const g of gs) { if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((g.attributes.position.count) * 2), 2)); for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].concat(keepCol ? ["color"] : []).includes(k)) g.deleteAttribute(k); if (!g.attributes.normal) g.computeVertexNormals(); }
  for (const g of gs) g.morphAttributes = {}; return mergeGeometries(gs, false); };
// natural shapes: displace every vertex along its normal by fbm noise (rocks, bushes, hills). amp in cm, freq per cm
export function displace(g, amp, freq, seed = 1, o = {}) {
  g = mergeVertices(g.index ? g : g, 0.01); g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); let d = fbm(x * freq + seed * 7.1, y * freq - seed * 3.3, z * freq + seed * 1.7, o.oct ?? 4) * amp;
    if (o.flatBottom && z < o.flatBottom) d *= clamp(z / o.flatBottom); P.setXYZ(i, x + N.getX(i) * d, y + N.getY(i) * d, Math.max(o.minZ ?? -1e9, z + N.getZ(i) * d)); }
  P.needsUpdate = true; g.computeVertexNormals(); return g;
}
export const convex = (pts) => new ConvexGeometry(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
// a vertex-coloured copy (per-vertex tone variation: leaves, rocks, ground)
export function vcolor(g, fn) { g = g.index ? g.toNonIndexed() : g; const P = g.attributes.position, c = new Float32Array(P.count * 3), col = new THREE.Color();
  for (let i = 0; i < P.count; i += 3) { const x = (P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3, y = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3, z = (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3; col.set(fn(x, y, z, i / 3));
    for (let k = 0; k < 3; k++) { c[(i + k) * 3] = col.r; c[(i + k) * 3 + 1] = col.g; c[(i + k) * 3 + 2] = col.b; } }
  g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); return g; }
export { rng, lerp, clamp };
