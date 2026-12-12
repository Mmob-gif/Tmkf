// util.js - math, randomness, noise, easing, colour helpers shared by every module of engine v3.
// Units: cm. Axes: x east, y north, z up. Yaw is a compass angle in degrees: 0 faces +y (north), 90 faces +x (east).
import * as THREE from "three";
THREE.Object3D.DEFAULT_UP.set(0, 0, 1);

export const D2R = Math.PI / 180, R2D = 180 / Math.PI;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => (b === a ? 0 : (v - a) / (b - a));
export const sm = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };          // smoothstep
export const smr = (a, b, v) => sm(invLerp(a, b, v));
export const eio = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }; // ease in-out cubic
export const eo = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const ei = (t) => Math.pow(clamp(t), 3);
export const angDiff = (a, b) => { let d = (b - a) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; };
export const lerpAng = (a, b, t) => a + angDiff(a, b) * t;
// a window weight: 0 before f0, ramps in over rin frames, 1 until f1, ramps out over rout frames
export const win = (f, f0, f1, rin = 8, rout = 8) => Math.min(sm((f - f0) / Math.max(1, rin) + 1e-9), sm((f1 - f) / Math.max(1, rout) + 1e-9));

// ---------------------------------------------------------------- vectors (plain arrays [x, y, z])
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  dist2: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  v3: (a) => new THREE.Vector3(a[0], a[1], a[2] ?? 0),
  arr: (v) => [v.x, v.y, v.z],
};
export const fwdOf = (yaw) => [Math.sin(yaw * D2R), Math.cos(yaw * D2R), 0];
export const rightOf = (yaw) => [Math.cos(yaw * D2R), -Math.sin(yaw * D2R), 0];
export const yawOf = (d) => Math.atan2(d[0], d[1]) * R2D;
export const yawTo = (a, b) => yawOf([b[0] - a[0], b[1] - a[1], 0]);
// rotate a local point (x right, y forward, z up) by yaw, then translate
export const local2world = (p, yaw, l) => { const r = rightOf(yaw), f = fwdOf(yaw); return [p[0] + r[0] * l[0] + f[0] * l[1], p[1] + r[1] * l[0] + f[1] * l[1], p[2] + l[2]]; };
export const world2local = (p, yaw, w) => { const r = rightOf(yaw), f = fwdOf(yaw), d = [w[0] - p[0], w[1] - p[1], w[2] - p[2]]; return [d[0] * r[0] + d[1] * r[1], d[0] * f[0] + d[1] * f[1], d[2]]; };

// ---------------------------------------------------------------- deterministic randomness + noise
export function rng(seed = 1) { let a = (seed * 2654435761) >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const hash3 = (x, y, z) => hash(x * 12.9898 + y * 78.233 + z * 37.719);
// smooth value noise in 3D (deterministic, cheap) and fractal sum
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const h = (i, j, k) => hash3(xi + i, yi + j, zi + k);
  const a = lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v);
  const b = lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v);
  return lerp(a, b, w) * 2 - 1;
}
export const fbm = (x, y, z, oct = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * noise3(x * f, y * f, z * f); f *= 2.03; a *= 0.5; } return s; };

// ---------------------------------------------------------------- colour
export function shade(hex, amt) { // amt -1..1: darker / lighter
  const c = new THREE.Color(hex); const hsl = {}; c.getHSL(hsl);
  c.setHSL(hsl.h, clamp(hsl.s * (amt < 0 ? 1 + amt * 0.1 : 1 - amt * 0.25)), clamp(hsl.l + amt * (amt < 0 ? hsl.l : 1 - hsl.l)));
  return "#" + c.getHexString();
}
export const mix = (a, b, t) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

// ---------------------------------------------------------------- paths (polyline with arc length)
export function PATH(pts) {
  const P = pts.map((p) => [p[0], p[1], p[2] ?? 0]); const seg = []; let L = 0;
  for (let i = 1; i < P.length; i++) { const l = V.dist2(P[i - 1], P[i]); seg.push({ a: P[i - 1], b: P[i], l, s0: L }); L += l; }
  const at = (s) => { s = clamp(s, 0, L); for (const g of seg) if (s <= g.s0 + g.l || g === seg[seg.length - 1]) { const t = g.l ? (s - g.s0) / g.l : 0; return V.lerp(g.a, g.b, clamp(t)); } return P[0]; };
  // heading, smoothed round corners (so a walker turns over ~40 cm, not instantly)
  const yaw = (s) => { const a = at(s - 20), b = at(s + 20); if (V.dist2(a, b) < 1e-3) { const g = seg[seg.length - 1]; return g ? yawTo(g.a, g.b) : 0; } return yawTo(a, b); };
  return { pts: P, len: L, at, yaw, seg };
}
export const fmt = (n, d = 1) => Number(n).toFixed(d);
