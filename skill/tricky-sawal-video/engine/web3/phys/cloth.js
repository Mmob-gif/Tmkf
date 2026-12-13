// cloth.js - a sheet of cloth (razai, blanket, bedsheet, tablecloth, a cloth thrown over something): a grid of point masses with
// stretch, shear and bend constraints (position based, like rope.js), gravity, friction where it touches, collision through a
// collide(p, r) function (bodies, beds, the floor). Dropped from above, it settles over whatever lies under it: the shapes of
// the sleepers show through a razai, the edge hangs over the side of the cot.
//   const c = CLOTH({ nx, ny, at: (i, j) => [x, y, z], r: 1.2, iters: 10 }); c.drop(steps, collide); c.mesh(mat) -> THREE.Mesh
import * as THREE from "three";
import { V } from "../core/util.js";
import { GRAV } from "./rope.js";

export function CLOTH(o) {
  const nx = o.nx, ny = o.ny, N = nx * ny, id = (i, j) => j * nx + i;
  const p = [], q = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = o.at(i, j); p.push(a.slice()); q.push(a.slice()); }
  const cons = []; const add = (a, b, k) => cons.push([a, b, V.dist(p[a], p[b]), k]);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (i < nx - 1) add(id(i, j), id(i + 1, j), 1); if (j < ny - 1) add(id(i, j), id(i, j + 1), 1);
    if (i < nx - 1 && j < ny - 1) { add(id(i, j), id(i + 1, j + 1), 0.6); add(id(i + 1, j), id(i, j + 1), 0.6); }
    if (i < nx - 2) add(id(i, j), id(i + 2, j), o.bend ?? 0.08); if (j < ny - 2) add(id(i, j), id(i, j + 2), o.bend ?? 0.08); }
  const r = o.r ?? 1.2, iters = o.iters ?? 10, damp = o.damp ?? 0.06, fr = o.friction ?? 0.8, touch = new Uint8Array(N);
  const C = { nx, ny, p, id };
  C.step = (dt, collide) => { const g = GRAV * dt * dt; touch.fill(0);
    for (let k = 0; k < N; k++) { const v = V.mul(V.sub(p[k], q[k]), 1 - damp); q[k] = p[k]; p[k] = V.add(V.add(p[k], v), [0, 0, -g]); }
    for (let it = 0; it < iters; it++) {
      for (const [a, b, L, s] of cons) { const d = V.sub(p[b], p[a]), l = V.len(d) || 1e-6; if (s < 1 && l < L) continue; // cloth does not stretch; shear and bend only resist folding a little
        const k = ((l - L) / l) * 0.5 * s; p[a] = V.add(p[a], V.mul(d, k)); p[b] = V.sub(p[b], V.mul(d, k)); }
      if (collide && (it === iters - 1 || it === iters >> 1)) for (let k = 0; k < N; k++) { /* colliding twice per step is enough for a slow settle (bodies are costly to test) */ const c = collide(p[k], r); if (c !== p[k] && (c[0] !== p[k][0] || c[1] !== p[k][1] || c[2] !== p[k][2])) { p[k] = c; touch[k] = 1; } } }
    for (let k = 0; k < N; k++) if (touch[k]) q[k] = V.lerp(q[k], p[k], fr);
  };
  C.drop = (steps, collide, dt = 1 / 60) => { for (let s = 0; s < steps; s++) C.step(dt, collide); return C; };
  // the sheet as a mesh: two faces a little apart (so it has a thickness and both sides shade), uv over the grid
  C.mesh = (mat, o2 = {}) => { const th = o2.thick ?? 0.5, pos = [], uv = [], idx = [];
    const nrm = (i, j) => { const a = p[id(Math.max(0, i - 1), j)], b = p[id(Math.min(nx - 1, i + 1), j)], c = p[id(i, Math.max(0, j - 1))], d = p[id(i, Math.min(ny - 1, j + 1))]; return V.norm(V.cross(V.sub(b, a), V.sub(d, c))); };
    for (const side of [1, -1]) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const n = nrm(i, j), x = V.add(p[id(i, j)], V.mul(n, side * th * 0.5)); pos.push(...x); uv.push(i / (nx - 1), j / (ny - 1)); }
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1); idx.push(a, b, d, a, d, c); const o3 = N; idx.push(o3 + a, o3 + d, o3 + b, o3 + a, o3 + c, o3 + d); }
    const edge = (k0, step, n) => { for (let k = 0; k < n - 1; k++) { const a = k0 + k * step, b = a + step; idx.push(a, N + a, b, b, N + a, N + b); } };
    edge(0, 1, nx); edge(id(0, ny - 1), 1, nx); edge(0, nx, ny); edge(nx - 1, nx, ny);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m; };
  return C;
}

// printed cloth textures for bedding: a quilted razai (block print with a border), a checked durrie / blanket, a plain sheet with a border
export function beddingTex(kind, col, canvasTex) {
  return canvasTex(512, 512, (x, w, h) => { const sh = (c, a) => { const k = new THREE.Color(c); k.offsetHSL(0, 0, a); return "#" + k.getHexString(); };
    x.fillStyle = col; x.fillRect(0, 0, w, h);
    if (kind === "razai") { // quilting lines + a block-printed buti in each diamond + a border
      x.strokeStyle = sh(col, -0.08); x.lineWidth = 3; for (let k = -h; k < w + h; k += 48) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + h, h); x.stroke(); x.beginPath(); x.moveTo(k + h, 0); x.lineTo(k, h); x.stroke(); }
      x.fillStyle = sh(col, 0.22); for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) { const cx = i * 48 + (j % 2) * 24, cy = j * 24 * 2 / 2 * 1 + 24; x.beginPath(); for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; x.ellipse(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5, 4, 2.2, a, 0, Math.PI * 2); } x.fill(); }
      x.fillStyle = sh(col, -0.15); x.fillRect(0, 0, w, 26); x.fillRect(0, h - 26, w, 26); x.fillRect(0, 0, 26, h); x.fillRect(w - 26, 0, 26, h);
      x.fillStyle = "#e8c15a"; for (let k = 0; k < w; k += 18) { x.fillRect(k, 10, 9, 6); x.fillRect(k, h - 16, 9, 6); x.fillRect(10, k, 6, 9); x.fillRect(w - 16, k, 6, 9); } }
    else if (kind === "check") { x.globalAlpha = 0.45; x.fillStyle = sh(col, -0.2); for (let k = 0; k < w; k += 64) { x.fillRect(k, 0, 22, h); x.fillRect(0, k, w, 22); } x.globalAlpha = 1; x.fillStyle = sh(col, 0.25); for (let k = 0; k < w; k += 64) { x.fillRect(k + 30, 0, 3, h); x.fillRect(0, k + 30, w, 3); } }
    else { x.fillStyle = sh(col, -0.12); x.fillRect(0, 0, w, 14); x.fillRect(0, h - 14, w, 14); }
  });
}
