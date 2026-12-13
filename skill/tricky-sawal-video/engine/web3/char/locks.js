// locks.js - hair made of LOCKS (clumps of strands), not a smooth shell.
// Each lock is a flat, tapering ribbon with a little thickness, painted with strand lines, that grows from a root on the scalp and
// follows the style's flow over the head (away from the crown whorl, toward a bun / ponytail tie, down from a parting...).
// Locks that start higher lie on top of the ones they pass over (each lies a little further out the further it has travelled),
// tips are pointed, and three shades are mixed so the clumps read as separate. The same ribbons make beards, moustaches and brows.
import * as THREE from "three";
import { merge, mesh } from "../core/geo.js";
import { toon } from "../core/mat.js";
import { V, D2R, clamp, lerp, rng, shade, sm } from "../core/util.js";

// ---------------------------------------------------------------- strand texture (lines along the lock: canvas x = across, y = along)
const TEX = new Map();
export function strandTex(seed = 1, o = {}) {
  const key = seed + ":" + (o.coarse ? 1 : 0) + (o.horiz ? "h" : ""); if (TEX.has(key)) return TEX.get(key);
  const W = 128, Hh = 128, cv = typeof document !== "undefined" ? document.createElement("canvas") : null; if (!cv) return null;
  cv.width = W; cv.height = Hh; const g = cv.getContext("2d"), r = rng(seed * 31 + 7);
  g.fillStyle = "#d9d9d9"; g.fillRect(0, 0, W, Hh);
  const n = o.coarse ? 18 : 34;
  for (let i = 0; i < n; i++) { const x = r() * W, w = (o.coarse ? 2.2 : 1.2) + r() * 1.6, dark = r() < 0.62;
    g.strokeStyle = dark ? `rgba(70,70,70,${0.35 + r() * 0.35})` : `rgba(255,255,255,${0.35 + r() * 0.4})`; g.lineWidth = w;
    g.beginPath(); const wob = (r() - 0.5) * 6; g.moveTo(x, 0); g.bezierCurveTo(x + wob, Hh * 0.33, x - wob, Hh * 0.66, x, Hh);
    g.moveTo(x - W, 0); g.bezierCurveTo(x - W + wob, Hh * 0.33, x - W - wob, Hh * 0.66, x - W, Hh); g.moveTo(x + W, 0); g.bezierCurveTo(x + W + wob, Hh * 0.33, x + W - wob, Hh * 0.66, x + W, Hh); g.stroke(); }
  let src = cv; if (o.horiz) { const c2 = document.createElement("canvas"); c2.width = Hh; c2.height = W; const g2 = c2.getContext("2d"); g2.translate(Hh, 0); g2.rotate(Math.PI / 2); g2.drawImage(cv, 0, 0); src = c2; } // lines along u (tubes)
  const t = new THREE.CanvasTexture(src); if (o.horiz) t.repeat.set(4, 3); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; TEX.set(key, t); return t;
}
// three hair materials (shades) with the strand texture; the texture is light grey, so the colour is lifted to keep the tone
export function hairMats(col, seed = 1, o = {}) {
  const tex = strandTex(seed, o), k = o.contrast ?? 1;
  // shades by brightness factor (not HSL lightening, which turns black hair grey-brown): the texture is light grey, so lift a little
  const f = (m) => { const c = new THREE.Color(col).multiplyScalar(m); return "#" + c.getHexString(); };
  return [toon(f(1.18 + 0.12 * k), { map: tex, side: "double" }), toon(f(1.12), { map: tex, side: "double" }), toon(f(1.18 + 0.3 * k), { map: tex, side: "double" })];
}
// ---------------------------------------------------------------- one lock
// pts: path (head-local or char-space); ups: the outward direction at each point (the ribbon lies flat on that surface);
// w(t), th(t): half width and half thickness along the lock (t 0 root .. 1 tip)
export function lockGeo(pts, ups, w, th, o = {}) {
  const N = o.seg ?? Math.max(6, Math.min(24, Math.round(pathLen(pts) / (o.step ?? 1.6)))), R = o.rseg ?? 8;
  const cur = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, "centripetal");
  const L = cur.getLength(), pos = [], uv = [], idx = [];
  const upAt = (t) => { const f = t * (ups.length - 1), i = Math.min(ups.length - 2, Math.floor(f)), u = f - i; return V.norm(V.lerp(ups[i], ups[i + 1], u)); };
  for (let i = 0; i <= N; i++) { const t = i / N, P = cur.getPointAt(t), T = cur.getTangentAt(t), tv = [T.x, T.y, T.z];
    let U = upAt(t); U = V.norm(V.sub(U, V.mul(tv, V.dot(U, tv)))); const S = V.norm(V.cross(tv, U)), ww = w(t), hh = th(t), tw = o.twist ? o.twist(t) : 0;
    const c = Math.cos(tw), s = Math.sin(tw), S2 = V.add(V.mul(S, c), V.mul(U, s)), U2 = V.sub(V.mul(U, c), V.mul(S, s));
    for (let j = 0; j <= R; j++) { const a = (j / R) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      // lens section: full width across, thin, a slight ridge on top so a lock catches the light like a clump
      const q = V.add([P.x, P.y, P.z], V.add(V.mul(S2, ca * ww), V.mul(U2, sa * hh * (sa > 0 ? 1 : 0.6) + (o.bow ?? 0.25) * hh * (1 - ca * ca))));
      pos.push(q[0], q[1], q[2]); uv.push((j / R) * 2 * Math.max(0.6, ww / 1.4), (t * L) / (o.vScale ?? 9) + (o.v0 ?? 0)); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // shading: a lock is lit like the surface it lies on (the head / the back), only slightly rounded across, so a head of hair is one
  // lit mass with its clumps drawn by the strands and the ink, not a zebra of lit and shadowed ribbons
  const nr = g.attributes.normal, round = o.round ?? 0.3; for (let i = 0; i <= N; i++) { const U = upAt(i / N); for (let j = 0; j <= R; j++) { const k = i * (R + 1) + j, n = V.norm(V.add(V.mul(U, 1 - round), V.mul([nr.getX(k), nr.getY(k), nr.getZ(k)], round))); nr.setXYZ(k, n[0], n[1], n[2]); } }
  return g;
}
const pathLen = (pts) => { let l = 0; for (let i = 1; i < pts.length; i++) l += V.dist(pts[i], pts[i - 1]); return l; };
// the usual lock profile: a soft root that blends into the scalp, full body, a pointed tip
export const lockW = (w0, o = {}) => (t) => w0 * (o.root ?? 0.75 + 0.25 * sm(clamp(t / 0.15))) * (1 - Math.pow(clamp((t - (o.tip ?? 0.55)) / (1 - (o.tip ?? 0.55))), 1.4) * 0.94);
export const lockT = (t0) => (t) => t0 * (1 - 0.7 * sm(clamp((t - 0.6) / 0.4)));

// ---------------------------------------------------------------- growing locks over the head
// unit direction of (az, el) in head space (az 0 = front (+y), +90 = right (+x), el up)
export const dirOf = (az, el) => { const a = az * D2R, e = el * D2R; return [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)]; };
const angOf = (d) => [Math.atan2(d[0], d[1]) / D2R, Math.asin(clamp(d[2], -1, 1)) / D2R];
// Fibonacci points on the sphere (even spacing), as [az, el]
export function fibo(n, seed = 1) { const out = [], r = rng(seed), ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) { const z = 1 - (2 * (i + 0.5)) / n, rr = Math.sqrt(1 - z * z), th = i * ga; const d = [Math.cos(th) * rr, Math.sin(th) * rr, z]; const [az, el] = angOf(d); out.push([az + (r() - 0.5) * 3, el + (r() - 0.5) * 3]); } return out; }

// trace one lock over the head from root (az, el): flow(d) gives the wanted tangent direction (3D, unit) at unit direction d;
// surf(az, el, out) gives the head-local point; stop(d, len, travelledDeg) ends it. Returns { pts, ups, travel }
export function traceLock(root, flow, surf, o) {
  let d = dirOf(root[0], root[1]); const pts = [], ups = [], stepDeg = o.stepDeg ?? 4; let len = 0, travel = 0, prev = null, tPrev = null;
  for (let k = 0; k < (o.maxSteps ?? 60); k++) {
    const [az, el] = angOf(d), out = o.out(travel, k), p = surf(az, el, out); if (prev) len += V.dist(p, prev); pts.push(p); ups.push(d); prev = p;
    if (o.stop(d, len, travel, k)) break;
    let t = flow(d); t = V.sub(t, V.mul(d, V.dot(t, d))); const tl = V.len(t); if (tl < 1e-4) break; t = V.mul(t, 1 / tl);
    if (tPrev) t = V.norm(V.lerp(tPrev, t, o.turn ?? 0.6)); tPrev = t;
    const a = stepDeg * D2R; d = V.norm(V.add(V.mul(d, Math.cos(a)), V.mul(t, Math.sin(a)))); travel += stepDeg; }
  return { pts, ups, len, travel };
}
// flows: tangent directions on the unit head sphere
export const flowAway = (W) => (d) => V.sub(V.mul(d, V.dot(d, W)), W); // away from a whorl W along great circles
export const flowToward = (G) => (d) => V.sub(G, V.mul(d, V.dot(d, G))); // toward a gather point
export const flowDown = (side = 0.6) => (d) => { const down = V.sub([0, 0, -1], V.mul(d, -d[2])); const sx = Math.sign(d[0]) || 1; return V.add(down, V.mul(V.sub([sx, 0, 0], V.mul(d, d[0] * sx)), side)); };

// merge a list of geometries into one mesh per shade
export function addShaded(parent, geos, mats, name) { const by = mats.map(() => []); geos.forEach((g, i) => by[i % mats.length].push(g));
  const out = []; by.forEach((list, k) => { if (!list.length) return; const m = mesh(merge(list), mats[k], { name: name + (k ? k : "") }); m.castShadow = false; parent.add(m); out.push(m); }); return out; }
