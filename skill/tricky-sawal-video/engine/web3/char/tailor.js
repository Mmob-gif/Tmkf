// tailor.js - CUT PIECES OF CLOTH THAT LIE ON THE BODY: lapels, collars, pockets, plackets, belts, yokes, badges.
// A piece is drawn in "body coordinates" (phi = angle round the torso, 0 front, +90 wearer's right; z = height in cm) as
// two or more guide lines (edges / fold lines) and lofted between them over the torso surface at a given ease (cm off the
// skin). It is real cloth: finely subdivided (it bends with the body and catches light smoothly), it has a thickness and
// side walls (the ink outline finds its edges: no flat paper shards), and it can stand off along a roll line (lapels).
import * as THREE from "three";
import { V, clamp, lerp } from "../core/util.js";
import { torsoPoint } from "./body.js";

// resample a polyline [[phi, z], ...] to n+1 points evenly by length (phi degrees weighted to cm at radius ~ r)
export function resample2(pts, n, r = 14) {
  const k = (Math.PI / 180) * r, L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot((pts[i][0] - pts[i - 1][0]) * k, pts[i][1] - pts[i - 1][1]));
  const tot = L[L.length - 1] || 1, out = []; let s = 0;
  for (let i = 0; i <= n; i++) { const d = (i / n) * tot; while (s < L.length - 2 && L[s + 1] < d) s++; const u = clamp((d - L[s]) / (L[s + 1] - L[s] || 1)); out.push([lerp(pts[s][0], pts[s + 1][0], u), lerp(pts[s][1], pts[s + 1][1], u)]); }
  return out;
}
// lines: guide lines across the piece (>= 2), each a polyline [[phi, z], ...] running the same way (u: 0..1 along them).
// ease(u, v) cm off the skin (v: 0 at the first line .. 1 at the last), th thickness, rows / cols subdivisions.
// zCap: heights above it are clamped (pieces near the neck), bulge(u, v): extra stand-off (pocket fullness, lapel roll).
export function panelGeo(M, lines, o = {}) {
  const rows = o.rows ?? 18, cols = o.cols ?? 8, th = o.th ?? 0.3, ease = typeof o.ease === "function" ? o.ease : () => o.ease ?? 1, bulge = o.bulge || (() => 0);
  const L = lines.map((l) => resample2(l, rows)), nl = L.length;
  const at = (i, v) => { const x = v * (nl - 1), s = Math.min(nl - 2, Math.floor(x)), w = x - s; const a = L[s][i], b = L[s + 1][i]; return [lerp(a[0], b[0], w), lerp(a[1], b[1], w)]; };
  const zc = o.zCap ?? 1e9, surf = (i, j, out) => { const u = i / rows, v = j / cols, [phi, z] = at(i, v); const e = ease(u, v, z, phi) + bulge(u, v) + out; return o.map ? o.map(phi, Math.min(z, zc), e) : torsoPoint(M, Math.min(z, zc), phi, e); };
  const pos = [], idx = [], grid = (out) => { const base = pos.length / 3; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) pos.push(...surf(i, j, out)); return base; };
  const F = grid(th), B = grid(0), id = (b, i, j) => b + i * (cols + 1) + j;
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = id(F, i, j), b = id(F, i + 1, j), c = id(F, i + 1, j + 1), d = id(F, i, j + 1); idx.push(a, d, b, b, d, c);
    const a2 = id(B, i, j), b2 = id(B, i + 1, j), c2 = id(B, i + 1, j + 1), d2 = id(B, i, j + 1); idx.push(a2, b2, d2, b2, c2, d2); }
  // side walls: their own vertices, so the rim reads as an edge (hard normals)
  const wall = (ring) => { for (let k = 0; k < ring.length - 1; k++) { const [i0, j0] = ring[k], [i1, j1] = ring[k + 1], base = pos.length / 3;
    pos.push(...surf(i0, j0, th), ...surf(i1, j1, th), ...surf(i1, j1, 0), ...surf(i0, j0, 0)); idx.push(base, base + 1, base + 2, base, base + 2, base + 3); } };
  const rim = []; for (let j = 0; j <= cols; j++) rim.push([0, j]); for (let i = 1; i <= rows; i++) rim.push([i, cols]); for (let j = cols - 1; j >= 0; j--) rim.push([rows, j]); for (let i = rows - 1; i >= 0; i--) rim.push([i, 0]);
  wall(rim);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// a rectangle piece: phi0..phi1, z0..z1 (pockets, belts, plackets, yokes)
export const rectPanel = (M, phi0, phi1, z0, z1, o = {}) => panelGeo(M, [[[phi0, z0], [phi0, z1]], [[phi1, z0], [phi1, z1]]], Object.assign({ cols: Math.max(2, Math.round(Math.abs(phi1 - phi0) / 3)), rows: Math.max(2, Math.round((z1 - z0) / 1.2)) }, o));
// a line of stitching / a seam: a thin dark tube along [[phi, z]...] at ease e
export function seamPts(M, pts, e, n = 30) { return resample2(pts, n).map(([phi, z]) => torsoPoint(M, z, phi, e)); }
