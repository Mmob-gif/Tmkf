// nature.js - the land and what grows on it. A TERRAIN is a real height field (hills, plateaus, valleys, flats cut for
// buildings and roads) with heightAt(x, y) so that every person, object, tree and rock stands ON it: nothing floats,
// nothing sinks (rocks and roots are set INTO it on purpose, by a known depth). Roads and trails are draped over it.
// Trees are trunks + branches + leaf clusters (neem, banyan with aerial roots, coconut palm, babool, dry tree), bushes are
// clusters, rocks are irregular and half buried, grass is clumps of blades scattered over the ground.
import * as THREE from "three";
import { KIT } from "./kit.js";
import { G, mesh, box, cyl, sphere, tube, lathe, extrude, merge, displace, ellipsoid, vcolor } from "../core/geo.js";
import { toon, unlit, canvasTex, MAT, shade } from "../core/mat.js";
import { D2R, clamp, lerp, rng, fbm, sm, V } from "../core/util.js";

// ---------------------------------------------------------------- TERRAIN
// o: { near: { size, cell }, far: { size, cell }, base, noise: { amp, scale }, hills: [{ c, r, h, plateau: { r, z } }],
//      flats: [{ rect: [x0, y0, x1, y1] | c + r, z, blend }], roads: [{ pts, w, shoulder }], trails: [{ pts, w }], cols: { grass, dirt, rock, sand } }
export function makeTerrain(o = {}) {
  const base = o.base ?? 0, amp = o.noise?.amp ?? 40, sc = o.noise?.scale ?? 4000, seed = o.seed ?? 3, cols = Object.assign({ grass: "#7e9a4c", dry: "#a89a62", dirt: "#9c7c55", rock: "#8a8478", road: "#8f7a5c" }, o.cols || {});
  const hills = o.hills || [], flats = o.flats || [], roads = o.roads || [], trails = o.trails || [];
  const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1; const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2); const q = [a[0] + dx * t, a[1] + dy * t]; return [Math.hypot(p[0] - q[0], p[1] - q[1]), t]; };
  const lineDist = (p, pts) => { let best = 1e12; for (let i = 0; i < pts.length - 1; i++) best = Math.min(best, segDist(p, pts[i], pts[i + 1])[0]); return best; };
  function raw(x, y) {
    let h = base + (fbm(x / sc + seed * 7.1, y / sc - seed * 3.3, 0.5, 4) - 0.5) * 2 * amp;
    for (const k of hills) { const d = Math.hypot(x - k.c[0], y - k.c[1]); if (d > k.r * 1.6) continue;
      const n = (fbm(x / (k.r * 0.5), y / (k.r * 0.5), 2.7, 3) - 0.5) * (k.rough ?? 0.25) * k.h; let hh = k.h * Math.pow(Math.max(0, Math.cos(Math.min(1, d / k.r) * Math.PI / 2)), k.shape ?? 1.3) + n * sm(1 - d / k.r);
      if (k.plateau) { const pr = k.plateau.r, pz = k.plateau.z ?? k.h; const w = sm((pr * 1.25 - d) / (pr * 0.25)); hh = lerp(hh, pz, w); if (d < pr * 1.25) hh = Math.max(hh, lerp(hh, pz, w)); }
      h += hh; }
    return h;
  }
  function heightAt(x, y) {
    let h = raw(x, y);
    for (const f of flats) { let d; if (f.rect) { const [x0, y0, x1, y1] = f.rect; const dx = Math.max(x0 - x, 0, x - x1), dy = Math.max(y0 - y, 0, y - y1); d = Math.hypot(dx, dy); } else d = Math.max(0, Math.hypot(x - f.c[0], y - f.c[1]) - f.r);
      const b = f.blend ?? 300; if (d < b) h = lerp(h, f.z ?? base, sm(1 - d / b)); }
    for (const r of roads) { const d = lineDist([x, y], r.pts), half = r.w / 2 + (r.shoulder ?? 150), b = r.blend ?? 500; if (d < half + b) h = lerp(h, r.z ?? base, sm(1 - (d - half) / b)); }
    for (const t of trails) { const d = lineDist([x, y], t.pts); if (d < t.w) h -= 3 * sm(1 - d / t.w); }
    return h;
  }
  function colorAt(x, y, h, slope) {
    let c = new THREE.Color(cols.grass); const n = fbm(x / 900, y / 900, 1.3, 3);
    c.lerp(new THREE.Color(cols.dry), clamp((n - 0.35) * 2.2)); c.lerp(new THREE.Color(cols.dirt), clamp((fbm(x / 400, y / 400, 4.1, 2) - 0.62) * 4));
    if (slope > 0.55) c.lerp(new THREE.Color(cols.rock), clamp((slope - 0.55) * 3));
    for (const r of roads) { const d = lineDist([x, y], r.pts), half = r.w / 2; if (d < half + (r.shoulder ?? 150)) c.lerp(new THREE.Color(cols.road), sm(1 - Math.max(0, d - half) / (r.shoulder ?? 150)) * 0.9); }
    for (const t of trails) { const d = lineDist([x, y], t.pts); if (d < t.w * 1.4) c.lerp(new THREE.Color(cols.dirt), sm(1 - d / (t.w * 1.4)) * 0.95); }
    for (const f of flats) if (f.col) { let d; if (f.rect) { const [x0, y0, x1, y1] = f.rect; d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)); } else d = Math.max(0, Math.hypot(x - f.c[0], y - f.c[1]) - f.r); if (d < 120) c.lerp(new THREE.Color(f.col), sm(1 - d / 120)); }
    return c;
  }
  const g = G("terrain"), mats = [];
  const build = (size, cell, cx, cy, drop, hole) => { const n = Math.max(2, Math.round(size / cell)); const geo = new THREE.PlaneGeometry(size, size, n, n); const P = geo.attributes.position, C = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i) + cx, y = P.getY(i) + cy; let h = heightAt(x, y); const e = cell * 0.5; const sl = Math.hypot(heightAt(x + e, y) - heightAt(x - e, y), heightAt(x, y + e) - heightAt(x, y - e)) / (2 * e);
      if (hole && Math.abs(x - hole[0]) < hole[2] && Math.abs(y - hole[1]) < hole[2]) h -= drop; P.setXYZ(i, x, y, h); const c = colorAt(x, y, h, sl); C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b; }
    geo.setAttribute("color", new THREE.BufferAttribute(C, 3)); geo.computeVertexNormals(); const m = toon("#ffffff").clone(); m.vertexColors = true; mats.push(m); const me = new THREE.Mesh(geo, m); me.receiveShadow = true; me.castShadow = false; me.userData.ground = true; g.add(me); return me; };
  const nc = o.near?.c || [0, 0], ns = o.near?.size ?? 8000, ncell = o.near?.cell ?? 100;
  build(ns, ncell, nc[0], nc[1]);
  if (o.far !== false) build(o.far?.size ?? 200000, o.far?.cell ?? 2000, nc[0], nc[1], 25, [nc[0], nc[1], ns / 2 - (o.far?.cell ?? 2000)]);
  // roads: draped asphalt ribbons with edge lines and a dashed centre line
  for (const r of roads) if (r.asphalt !== false) g.add(roadMesh(r, heightAt));
  return { group: g, heightAt, raw, colorAt, o,
    // the lowest ground under a footprint (things are set on the low side so they never hang in the air)
    groundUnder(x, y, rad = 0) { if (!rad) return heightAt(x, y); let lo = heightAt(x, y); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; lo = Math.min(lo, heightAt(x + Math.cos(a) * rad, y + Math.sin(a) * rad)); } return lo; },
    normalAt(x, y, e = 30) { const dx = heightAt(x + e, y) - heightAt(x - e, y), dy = heightAt(x, y + e) - heightAt(x, y - e); return V.norm([-dx, -dy, 2 * e]); } };
}
function roadMesh(r, heightAt) {
  const pts = r.pts, w = r.w, pos = [], uv = [], idx = []; let s = 0;
  const dense = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 200)); for (let k = 0; k < n; k++) dense.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); } dense.push(pts[pts.length - 1]);
  for (let i = 0; i < dense.length; i++) { const p = dense[i], q = dense[Math.min(i + 1, dense.length - 1)], pp = dense[Math.max(i - 1, 0)]; const dx = q[0] - pp[0], dy = q[1] - pp[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    if (i) s += Math.hypot(p[0] - dense[i - 1][0], p[1] - dense[i - 1][1]);
    for (const k of [-1, -0.5, 0, 0.5, 1]) { const x = p[0] + nx * k * w / 2, y = p[1] + ny * k * w / 2; pos.push(x, y, heightAt(x, y) + 2 + (1 - k * k) * 4); uv.push((k + 1) / 2, s / 600); } }
  for (let i = 0; i < dense.length - 1; i++) for (let k = 0; k < 4; k++) { const a = i * 5 + k, b = a + 5; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const tex = canvasTex(256, 256, (x, cw, ch) => { x.fillStyle = r.col || MAT.asphalt; x.fillRect(0, 0, cw, ch); const R = rng(2); for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(255,255,255,${R() * 0.05})`; x.fillRect(R() * cw, R() * ch, 2, 2); }
    if (r.marks !== false) { x.fillStyle = "#e9e6dc"; x.fillRect(cw * 0.03, 0, cw * 0.015, ch); x.fillRect(cw * 0.955, 0, cw * 0.015, ch); x.fillStyle = "#f2f0e8"; x.fillRect(cw * 0.493, 0, cw * 0.014, ch * 0.5); } });
  tex.wrapT = THREE.RepeatWrapping; const m = new THREE.Mesh(g, toon("#ffffff", { map: tex })); m.receiveShadow = true; m.userData.ground = true; return m;
}
// footprints pressed into the ground (bare feet / shoes), from a gait's prints or a list of { p, yaw, foot }
export function footprints(T, prints, o = {}) { const g = G("footprints"), mat = toon(o.col || "#5e4a33", { opacity: o.opacity ?? 0.55 });
  const shape = (s) => { const pts = []; for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; const r = (Math.sin(a) > 0 ? 1 : 0.78); pts.push(new THREE.Vector2(Math.cos(a) * 4.6 * r * s, Math.sin(a) * 12.5 * s)); } return new THREE.ShapeGeometry(new THREE.Shape(pts)); };
  for (const f of prints) { const p = f.p || f.at; const m = new THREE.Mesh(shape(o.scale || 1), mat); m.position.set(p[0], p[1], T.heightAt(p[0], p[1]) + 0.6); m.rotation.z = -(f.yaw || 0) * D2R; m.receiveShadow = true; g.add(m);
    if (o.toes !== false) for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.CircleGeometry(1.3 - i * 0.12, 8), mat); const lx = (f.foot === "L" ? 1 : -1) * (-2.6 + i * 1.3) * 0 + (-2.8 + i * 1.4) * (f.foot === "L" ? -1 : 1), ly = 14.6 - Math.abs(i - 1) * 0.9; const c = Math.cos(-(f.yaw || 0) * D2R), s = Math.sin(-(f.yaw || 0) * D2R); t.position.set(p[0] + lx * c - ly * s, p[1] + lx * s + ly * c, m.position.z); g.add(t); } }
  return g; }

// ---------------------------------------------------------------- TREES
const leafMat = (col) => toon(col);
const FT = new Map(); function frondTex(col) { if (FT.has(col)) return FT.get(col); const t = canvasTex(128, 256, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = col; x.lineCap = "round"; x.lineWidth = 7;
  for (let k = 0; k < 34; k++) { const yy = h * (0.04 + k * 0.028); for (const sd of [-1, 1]) { x.beginPath(); x.moveTo(w / 2, yy); x.lineTo(w / 2 + sd * w * 0.48, yy + h * 0.05); x.stroke(); } } x.strokeStyle = shade(col, -0.3); x.lineWidth = 4; x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.stroke(); }); FT.set(col, t); return t; }
function blob(r, seed, detail = 2) { const g = new THREE.IcosahedronGeometry(r, detail); return displace(g, r * 0.32, 2.4 / r, seed, { oct: 3 }); }
function canopy(K, centre, rx, ry, rz, n, cols, seed, o = {}) { const R = rng(seed), parts = [[], [], []];
  for (let i = 0; i < n; i++) { const a = R() * Math.PI * 2, u = Math.sqrt(R()), z = (R() - 0.35) * 2; const p = [centre[0] + Math.cos(a) * rx * u * 0.85, centre[1] + Math.sin(a) * ry * u * 0.85, centre[2] + z * rz * 0.45];
    const r = lerp(o.rMin ?? 0.2, o.rMax ?? 0.34, R()) * Math.min(rx, ry); const g = blob(r, seed * 13 + i, o.detail ?? 1); g.scale(1, 1, o.flat ?? 0.8); g.translate(...p); parts[z > 0.4 ? 0 : z > -0.3 ? 1 : 2].push(g); }
  parts.forEach((ps, k) => { if (ps.length) K.m(merge(ps), leafMat(cols[k] || cols[cols.length - 1]), { name: "leaves" + k }); }); }
function branchTo(K, a, b, r0, r1, col) { const mid = [(a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.08, (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.08, (a[2] + b[2]) / 2 + 10]; return K.m(tube([a, mid, b], (t) => lerp(r0, r1, t), { rseg: 7, cap: "end" }), col); }
KIT.def("tree", { label: "tree (neem / banyan / palm / babool / dry)", size: [600, 600, 800], place: "ground",
  uses: ["o.type neem | banyan | palm | babool | dry | mango; o.h height (cm); o.seed varies the shape"],
  build(K, o) { const type = o.type || "neem", R = rng(o.seed || 7), H = o.h || { neem: 750, mango: 700, banyan: 950, palm: 1100, babool: 520, dry: 600 }[type] || 700, bark = o.bark || (type === "palm" ? "#8a7a62" : type === "babool" ? "#4a3a2c" : MAT.bark);
    const leaves = o.leaves || (type === "babool" ? ["#6f8a3e", "#5d7834", "#4d6a2c"] : type === "mango" ? ["#3f7a34", "#356a2c", "#2b5a24"] : type === "banyan" ? ["#4f8a3a", "#437a32", "#36682a"] : ["#5e9a44", "#4f8a3a", "#407a30"]);
    const lean = [(R() - 0.5) * 0.08 * H, (R() - 0.5) * 0.08 * H];
    if (type === "palm") { const top = [lean[0] * 2.4, lean[1] * 2.4, H]; const pts = [[0, 0, -15], [lean[0] * 0.3, lean[1] * 0.3, H * 0.35], [lean[0] * 1.2, lean[1] * 1.2, H * 0.7], top];
      const tex = canvasTex(64, 64, (x, w) => { x.fillStyle = bark; x.fillRect(0, 0, w, w); for (let i = 0; i < 4; i++) { x.fillStyle = shade(bark, -0.25); x.fillRect(0, i * w / 4, w, 3); } }); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, H / 30);
      K.m(tube(pts, (t) => lerp(18, 13, t), { rseg: 10 }), toon("#ffffff", { map: tex }), { name: "trunk" });
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + R() * 0.3, droop = 0.25 + R() * 0.55, L = 380 + R() * 120; const fr = []; for (let k = 0; k <= 8; k++) { const t = k / 8; fr.push([top[0] + Math.cos(a) * L * t, top[1] + Math.sin(a) * L * t, top[2] + 40 * Math.sin(t * Math.PI * 0.6) - droop * L * t * t]); }
        K.m(tube(fr, (t) => lerp(3, 0.8, t), { rseg: 5 }), "#6b7a3a");
        const pos = [], uv = [], idx = [], nx = -Math.sin(a), ny = Math.cos(a); fr.forEach((p0, k) => { const t = k / 8, wd = 70 * Math.sin(Math.min(1, t * 1.15) * Math.PI) + 8; for (const sd of [-1, 0, 1]) { pos.push(p0[0] + sd * nx * wd, p0[1] + sd * ny * wd, p0[2] - (sd ? wd * 0.35 : -2)); uv.push((sd + 1) / 2, t); } });
        for (let k = 0; k < 8; k++) for (let c = 0; c < 2; c++) { const q = k * 3 + c, r2 = q + 3; idx.push(q, r2, q + 1, r2, r2 + 1, q + 1); }
        const fg = new THREE.BufferGeometry(); fg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); fg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); fg.setIndex(idx); fg.computeVertexNormals();
        const fm = new THREE.MeshToonMaterial({ map: frondTex(i % 2 ? "#4f8a3a" : "#5e9a44"), alphaTest: 0.5, side: THREE.DoubleSide }); const fmesh = new THREE.Mesh(fg, fm); fmesh.castShadow = true; K.root.add(fmesh); }
      for (let i = 0; i < 6; i++) { const a = R() * Math.PI * 2; K.m(sphere(11, { seg: 10 }), "#6b7a2a", { at: [top[0] + Math.cos(a) * 16, top[1] + Math.sin(a) * 16, top[2] - 22] }); }
      K.cyl([0, 0, H / 2], 18, H / 2); K.anchor("base", { at: [0, 0, 0] }); return; }
    // trunk with a root flare sunk into the ground
    const tr = (type === "banyan" ? 60 : type === "babool" ? 18 : 34) * H / 750, crownZ = H * (type === "babool" ? 0.72 : type === "banyan" ? 0.55 : 0.5), top = [lean[0], lean[1], crownZ];
    K.m(lathe([[tr * 1.9, -25], [tr * 1.7, 0], [tr * 1.15, 25], [tr, 60], [tr * 0.98, 90]], 14), bark);
    K.m(tube([[0, 0, 60], [lean[0] * 0.4, lean[1] * 0.4, crownZ * 0.5], top], (t) => lerp(tr * 0.98, tr * 0.7, t), { rseg: 12 }), bark, { name: "trunk" });
    const nB = type === "banyan" ? 7 : type === "dry" ? 6 : 5, tips = [];
    for (let i = 0; i < nB; i++) { const a = (i / nB) * Math.PI * 2 + R() * 0.5, out = (type === "babool" ? 0.55 : type === "banyan" ? 0.7 : 0.42) * H * (0.7 + R() * 0.4), up = type === "babool" ? 0.18 * H : type === "banyan" ? 0.2 * H : 0.32 * H;
      const s = [top[0] + (R() - 0.5) * 20, top[1] + (R() - 0.5) * 20, top[2] - R() * crownZ * 0.25]; const e = [s[0] + Math.cos(a) * out, s[1] + Math.sin(a) * out, s[2] + up * (0.7 + R() * 0.5)];
      branchTo(K, s, e, tr * 0.55, tr * 0.18, bark); tips.push(e);
      if (type === "dry" || R() < 0.7) for (let k = 0; k < 2; k++) { const b2 = [e[0] + Math.cos(a + (k - 0.5) * 1.2) * out * 0.4, e[1] + Math.sin(a + (k - 0.5) * 1.2) * out * 0.4, e[2] + up * 0.35 * (0.5 + R())]; branchTo(K, e, b2, tr * 0.18, tr * 0.06, bark); tips.push(b2); } }
    if (type === "banyan") for (let i = 0; i < 16; i++) { const t = tips[Math.floor(R() * tips.length)], f = 0.3 + R() * 0.6, p = [lerp(top[0], t[0], f), lerp(top[1], t[1], f), lerp(top[2], t[2], f) - 10]; K.m(tube([p, [p[0] + (R() - 0.5) * 10, p[1] + (R() - 0.5) * 10, p[2] * 0.5], [p[0] + (R() - 0.5) * 16, p[1] + (R() - 0.5) * 16, -8]], (t) => lerp(1.4, 2.8, t), { rseg: 5 }), shade(bark, 0.1)); }
    if (type !== "dry") { if (type === "babool") { for (const t of tips) canopy(K, [t[0], t[1], t[2] + 10], H * 0.26, H * 0.26, H * 0.07, 7, leaves, (o.seed || 7) * 31 + t[0], { flat: 0.42 }); }
      else { const cr = type === "banyan" ? H * 0.75 : H * 0.42; canopy(K, [top[0], top[1], top[2] + H * 0.24], cr, cr, H * 0.32, type === "banyan" ? 90 : 60, leaves, (o.seed || 7) * 17);
        for (const t of tips) canopy(K, t, H * 0.17, H * 0.17, H * 0.13, 4, leaves, (o.seed || 7) * 7 + t[1]); }
      if (type === "mango") for (let i = 0; i < 14; i++) { const t = tips[i % tips.length]; K.m(ellipsoid(5, 4, 7, { seg: 8 }), "#c9b12e", { at: [t[0] + (R() - 0.5) * 120, t[1] + (R() - 0.5) * 120, t[2] - 40 - R() * 60] }); } }
    K.cyl([0, 0, crownZ / 2], tr * 1.1, crownZ / 2); K.anchor("base", { at: [0, 0, 0] }); K.anchor("shade", { at: [H * 0.25, 0, 0], yaw: -90 }); } });
// ---------------------------------------------------------------- BUSHES, ROCKS, GRASS
KIT.def("bush", { label: "bush (leaf clusters, optional flowers)", size: [160, 160, 110], place: "ground",
  build(K, o) { const R = rng(o.seed || 3), w = o.w || 150, h = o.h || 100, cols = o.leaves || ["#4f8a3a", "#437a30", "#376a28"];
    K.m(tube([[0, 0, -10], [0, 0, h * 0.4]], 4, { rseg: 6 }), MAT.bark);
    for (let i = 0; i < 4; i++) { const a = R() * 6.28; K.m(tube([[0, 0, 5], [Math.cos(a) * w * 0.3, Math.sin(a) * w * 0.3, h * 0.5]], 2, { rseg: 5 }), MAT.bark); }
    canopy(K, [0, 0, h * 0.5], w / 2, w / 2 * (0.7 + R() * 0.5), h * 0.6, o.n || 22, cols, (o.seed || 3) * 11, { rMin: 0.26, rMax: 0.42, flat: 0.85 });
    if (o.flowers) { const fl = []; for (let i = 0; i < 26; i++) { const a = R() * 6.28, u = 0.5 + R() * 0.5; fl.push(sphere(3.4, { seg: 6, rows: 4 }).translate(Math.cos(a) * w / 2 * u, Math.sin(a) * w / 2 * u * 0.9, h * (0.4 + R() * 0.6))); } K.m(merge(fl), o.flowers === true ? "#e8467a" : o.flowers); }
    K.cyl([0, 0, h / 2], w * 0.4, h / 2); } });
KIT.def("rock", { label: "rock (irregular, set into the ground)", size: [120, 100, 70], place: "ground",
  uses: ["o.kind boulder | slab | pile; o.size cm; it is sunk ~30 % into the ground (its base is below z 0)"],
  build(K, o) { const R = rng(o.seed || 5), s = o.size || 100, kind = o.kind || "boulder", col = o.col || MAT.rock;
    const one = (r, sx, sy, sz, at, seed) => { let g = displace(new THREE.IcosahedronGeometry(r, 3), r * 0.42, 1.3 / r, seed, { oct: 3 }); g = displace(g, r * 0.07, 6 / r, seed + 5, { oct: 2 }); g.scale(sx, sy, sz); g.computeVertexNormals();
      const gg = vcolor(g, (x, y, z) => new THREE.Color(col).lerp(new THREE.Color(shade(col, -0.25)), clamp(0.5 - z / (r * sz * 2))).lerp(new THREE.Color(shade(col, 0.12)), clamp((fbm(x / 30, y / 30, z / 30, 2) - 0.5) * 3))); gg.translate(...at); return gg; };
    const gs = []; if (kind === "pile") for (let i = 0; i < 5; i++) gs.push(one(s * (0.25 + R() * 0.2), 1, 0.9, 0.7, [(R() - 0.5) * s, (R() - 0.5) * s * 0.8, 0], (o.seed || 5) + i));
    else gs.push(one(s / 2, 1, 0.75 + R() * 0.3, kind === "slab" ? 0.35 : 0.62 + R() * 0.2, [0, 0, 0], o.seed || 5));
    const g = merge(gs); const sink = (o.sink ?? 0.3); g.computeBoundingBox(); g.translate(0, 0, -g.boundingBox.min.z - (g.boundingBox.max.z - g.boundingBox.min.z) * sink);
    const m = new THREE.Mesh(g, toon("#ffffff").clone()); m.material.vertexColors = true; m.castShadow = m.receiveShadow = true; K.add(m, "rock");
    g.computeBoundingBox(); const bb = g.boundingBox; K.box([(bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, Math.max(0, bb.max.z) / 2], [(bb.max.x - bb.min.x) / 2 * 0.85, (bb.max.y - bb.min.y) / 2 * 0.85, Math.max(1, bb.max.z) / 2]);
    K.anchor("top", { at: [0, 0, bb.max.z * 0.95] }); } });
// grass: many clumps as ONE mesh (cheap), each blade a thin bent triangle, coloured by a gradient
export function grassField(T, area, o = {}) {
  const [x0, y0, x1, y1] = area, n = o.n || 600, R = rng(o.seed || 9), pos = [], col = [], cA = new THREE.Color(o.base || "#5d7a34"), cB = new THREE.Color(o.tip || "#a7b65a"), avoid = o.avoid || [];
  for (let i = 0; i < n; i++) { const x = lerp(x0, x1, R()), y = lerp(y0, y1, R()); if (avoid.some((r) => x > r[0] && x < r[2] && y > r[1] && y < r[3])) continue; const z = T.heightAt(x, y) - 1, blades = 6 + Math.floor(R() * 8), hh = (o.h || 28) * (0.6 + R() * 0.8);
    for (let b = 0; b < blades; b++) { const a = R() * Math.PI * 2, bend = 0.15 + R() * 0.35, hb = hh * (0.6 + R() * 0.5), w = 1.2 + R() * 1.2, ox = (R() - 0.5) * 8, oy = (R() - 0.5) * 8, dx = Math.cos(a), dy = Math.sin(a);
      const px = -dy * w, py = dx * w, bx = x + ox, by = y + oy, tx = bx + dx * hb * bend, ty = by + dy * hb * bend;
      pos.push(bx - px, by - py, z, bx + px, by + py, z, tx, ty, z + hb); for (const c of [cA, cA, cB]) col.push(c.r, c.g, c.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = toon("#ffffff", { side: "double" }).clone(); m.vertexColors = true; const me = new THREE.Mesh(g, m); me.receiveShadow = true; me.castShadow = false; me.userData.noRay = true; return me;
}
// scatter kits over the terrain (each set on the low side of its footprint so it never hangs)
export function scatter(T, kind, n, area, o = {}) { const R = rng(o.seed || 21), out = [], avoid = o.avoid || []; let tries = 0;
  while (out.length < n && tries++ < n * 30) { const x = lerp(area[0], area[2], R()), y = lerp(area[1], area[3], R()); if (avoid.some((r) => x > r[0] && x < r[2] && y > r[1] && y < r[3])) continue;
    if (o.maxSlope != null) { const n = T.normalAt(x, y, 40); if (Math.sqrt(1 - n[2] * n[2]) / n[2] > o.maxSlope) continue; } // too steep for this kind
    if (o.where && !o.where(x, y)) continue;
    if (out.some((k) => Math.hypot(k.x - x, k.y - y) < (o.minGap || 0))) continue; out.push({ x, y, yaw: R() * 360, s: lerp(o.sMin ?? 0.8, o.sMax ?? 1.25, R()), seed: Math.floor(R() * 1000) }); }
  return out.map((p) => { const k = (o.make || ((s) => s))(p); const kit = o.makeKit(kind, Object.assign({ seed: p.seed }, o.kitOpts || {}, k.opts || {})); const z = T.groundUnder(p.x, p.y, o.rad || 20);
    kit.place([p.x, p.y, z], p.yaw); kit.group.scale.setScalar(p.s); return kit; }); }
