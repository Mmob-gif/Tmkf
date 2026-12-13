// kits/malas.js - a mala / garland / necklace as an OBJECT in the world (not worn): it is the same strung thing as char/malas.js
// (every bead on its thread, knots, guru bead, tassel) and it lies where physics leaves it - the string is dropped and settles:
//   style "pile"   dropped on a surface: it falls, slides and heaps (beads never pass through each other)
//   style "coil"   laid down neatly in a spiral (a mala put away)
//   style "line"   stretched out straight-ish, the two strands side by side (a mala laid on a cloth for puja)
//   style "hang"   hung from a nail / hook (the kit includes the nail): the loop hangs by gravity, the tassel below
//   style "frame"  a garland hung over a photo frame on the wall (pinned at the two top corners, the rest sags in a U)
//   style "bowl"   in a small brass katori (the kit includes it): the beads pool at the bottom of the bowl
//   KIT "mala": makeKit("mala", { type: "rudraksha" | any MALA_TYPES key, style: "pile", seed, beads })
// It is simulated once when it is built (deterministic: the same seed lies the same way on every render).
import * as THREE from "three";
import { KIT } from "./kit.js";
import { G, cyl, sphere, box, lathe, tube, merge } from "../core/geo.js";
import { toon } from "../core/mat.js";
import { V, rng, lerp } from "../core/util.js";
import { makeMala, MALA_TYPES } from "../char/malas.js";

// beads may not overlap (except neighbours on the thread): a uniform grid keeps it fast for a 108 + 1 mala
function selfSeparate(p, rad, closed) {
  const n = p.length, cell = Math.max(...rad) * 2.1, grid = new Map(), key = (x, y, z) => x + "," + y + "," + z;
  for (let i = 0; i < n; i++) { const c = p[i].map((v) => Math.floor(v / cell)), k = key(...c); (grid.get(k) || grid.set(k, []).get(k)).push(i); }
  for (let i = 0; i < n; i++) { const c = p[i].map((v) => Math.floor(v / cell));
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const l = grid.get(key(c[0] + dx, c[1] + dy, c[2] + dz)); if (!l) continue;
      for (const j of l) { if (j <= i) continue; const nb = Math.abs(i - j); if (nb <= 1 || (closed && nb === n - 1)) continue;
        const d = V.sub(p[j], p[i]), L = V.len(d), m = (rad[i] + rad[j]) * 0.92; if (L >= m || L < 1e-6) continue; const k = (m - L) / L * 0.5; p[i] = V.sub(p[i], V.mul(d, k)); p[j] = V.add(p[j], V.mul(d, k)); } } }
}

KIT.def("mala", { label: "mala / garland / necklace lying, hanging or in a bowl (physics-settled)", size: [20, 20, 3], place: "surface", solid: false,
  states: {},
  build(K, o) {
    const type = o.type || "rudraksha", st = o.style || "pile", rnd = rng(o.seed ?? 3), T = MALA_TYPES[type] || MALA_TYPES.rudraksha;
    const R = makeMala(type, Object.assign({ seed: o.seed ?? 3 }, o.beads ? { beads: o.beads } : {}, o.col ? { col: o.col } : {})); K.add(R.group, "mala");
    const n = R.N, tot = R.total, rad = R.nodes.map((nd) => nd.d * 0.5 * (T.flower ? 0.8 : 1));
    let floor = (p, r) => (p[2] < r ? [p[0], p[1], r] : p), pts = [], pins = [], extra = null;
    if (st === "pile" || st === "bowl") { // a tangled loop held above, then let go
      // a loose tangle in the hand (a random walk inside a small ball, one bead spacing per step), then let go: it falls and heaps
      const h = st === "bowl" ? 9 : 7, rb = Math.max(3, Math.cbrt(tot) * 1.6); let c = [0, 0, h], dir = [1, 0, 0];
      for (let i = 0; i < n; i++) { pts.push(c.slice()); dir = V.norm(V.add(dir, [rnd() - 0.5, rnd() - 0.5, (rnd() - 0.5) * 0.8])); let nx = V.add(c, V.mul(dir, R.L[i]));
        const off = V.sub(nx, [0, 0, h]); if (V.len(off) > rb) { dir = V.norm(V.sub(dir, V.mul(V.norm(off), 1.6))); nx = V.add(c, V.mul(dir, R.L[i])); } c = nx; } }
    if (st === "bowl") { const Rb = Math.max(5, Math.sqrt(tot) * 0.9), Hb = Rb * 0.55; // a katori: the inside is a spherical cap
      const prof = [[0.01, 0], [Rb * 0.45, 0], [Rb * 0.8, Hb * 0.25], [Rb, Hb], [Rb * 1.06, Hb], [Rb * 0.86, Hb * 0.2], [Rb * 0.5, -0.3], [0.01, -0.3]];
      K.m(lathe(prof.map(([r, z]) => [r, z + 0.3]), 36), "#c99a3c", { name: "katori", mat: { side: "double" } });
      const Rs = (Rb * Rb + Hb * Hb) / (2 * Hb), cz = Rs + 0.3; // inner sphere through the rim, its centre above
      floor = (p, r) => { let q = p.slice(); const d = V.sub(q, [0, 0, cz]), L = V.len(d); if (L > Rs - r && q[2] < Hb + 0.3) q = V.add([0, 0, cz], V.mul(d, (Rs - r) / L)); return q; };
      for (const p of pts) { p[0] *= 0.5; p[1] *= 0.5; } }
    if (st === "coil") { let a = 0, rr = 2.2; for (let i = 0; i < n; i++) { const ds = R.L[i]; pts.push([Math.cos(a) * rr, Math.sin(a) * rr, rad[i] + 0.05]); a += ds / rr; rr += (rad[i] * 2.1) / (2 * Math.PI) * (ds / rr); } }
    if (st === "line") { const half = tot / 2; for (let i = 0; i < n; i++) { const s = (i / n) * tot; const x = s < half ? s - half / 2 : half / 2 - (s - half), y = s < half ? -1.2 : 1.2; pts.push([x, y, rad[i] + 0.05]); } }
    if (st === "hang" || st === "frame") {
      const top = st === "hang" ? 60 : 120; const span = st === "frame" ? Math.min(tot * 0.42, 34) : 0;
      if (st === "hang") { K.m(cyl(0.18, 0.18, 4, { seg: 8 }).rotateX(Math.PI / 2), "#6b6b70", { at: [0, 2, top + 0.4], name: "nail" }); K.m(cyl(0.45, 0.45, 0.25, { seg: 12 }).rotateX(Math.PI / 2), "#6b6b70", { at: [0, 0.15, top + 0.4] }); }
      else { // a framed photo on the wall: wooden frame, glass, a faded photo (just tones)
        const W = span + 6, Hf = W * 1.25, zc = top - Hf / 2; K.m(box(W, 1.6, Hf), "#4a2f1e", { at: [0, 0.8, zc], name: "frame" }); K.m(box(W - 4, 0.3, Hf - 4), "#d8cdb6", { at: [0, 1.65, zc], name: "photo" });
        K.m(sphere((W - 4) * 0.22, { seg: 16, rows: 10 }).scale(1, 0.1, 1.2), "#8a7560", { at: [0, 1.85, zc + Hf * 0.1] }); K.m(box((W - 4) * 0.7, 0.2, Hf * 0.32), "#6f5d4c", { at: [0, 1.85, zc - Hf * 0.26] });
        K.box([0, 0.8, zc], [W / 2, 0.8, Hf / 2], { name: "frame" }); extra = { W, Hf, zc }; }
      const a = st === "hang" ? [0, 2.6, top] : [-span / 2, 2.4, top + 0.6], b = st === "hang" ? [0, 2.6, top] : [span / 2, 2.4, top + 0.6];
      // start as a loop hanging below the pins, a little away from the wall
      if (st === "hang") { for (let i = 0; i < n; i++) { const ang = (i / n) * Math.PI * 2; pts.push(V.add(a, [Math.sin(ang) * 2, 0.6, -(tot / 4) * (1 - Math.cos(ang)) * 0.9])); } pins = [[0, a], [n - 1, V.add(a, [0.9, 0, 0])]]; }
      else { // a closed garland put over the frame: one run lies along the top edge corner to corner, the rest hangs in front as a U
        const Lm = tot / n, k = Math.max(2, Math.round(span / Lm)), drop = Math.max(4, ((n - k) * Lm - span) / 2 * 0.85);
        for (let i = 0; i <= k; i++) { const p = V.lerp(a, b, i / k); pts.push(p); pins.push([i, p]); }
        for (let i = k + 1; i < n; i++) { const t = (i - k) / (n - k); pts.push([lerp(b[0], a[0], t), b[1] + 1.2, b[2] - drop * Math.sin(Math.PI * t)]); } }
      const wallY = st === "frame" ? 1.8 : 0.4; floor = (p, r) => { let q = p.slice(); if (q[1] < wallY + r) q[1] = wallY + r; return q; }; }
    const rope = R.makeRope(pts); for (const [i, at] of pins) rope.pin(i, at);
    const coll = (p, r) => floor(p, r);
    if (st === "pile" || st === "bowl") { for (let k = 0; k < 700; k++) { rope.step(1 / 120, coll); selfSeparate(rope.p, rad, true); for (let i = 0; i < n; i++) rope.p[i] = coll(rope.p[i], rad[i]); } rope.settle(30, coll); }
    else if (st === "coil" || st === "line") { for (let k = 0; k < 60; k++) { rope.settle(1, coll); selfSeparate(rope.p, rad, true); } }
    else { rope.settle(220, coll, 1 / 120); }
    R.draw(rope.p, st === "hang" || st === "frame" ? [0, -30, 40] : [0, 0, -50]);
    if (R.tassel) { const top = V.add(rope.p[0], [0, 0, -R.nodes[0].d * 0.55]); const tr = R.tassel.makeRope(top); tr.pin(0, top); tr.settle(60, coll); R.tassel.draw(tr.p); }
    if (R.pendant) { const pr = R.pendant.makeRope(rope.p[0]); pr.pin(0, rope.p[0]); pr.settle(60, coll); R.pendant.draw(pr.p); }
    // anchors / grips: the guru bead (pick it up there), the top of the pile
    K.anchor("guru", { at: rope.p[0] }); let zt = 0; for (const p of rope.p) zt = Math.max(zt, p[2]); K.anchor("top", { at: [0, 0, zt] });
    K.grip("pick", { at: rope.p[0], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "sphere", c: rope.p[0], r: R.nodes[0].d * 0.6 }, style: "pinch" });
    K.inst.rope = rope; K.inst.mala = R;
  },
});

// a mala stand / hook board (a shop or a puja room): several malas hanging side by side from pegs
KIT.def("malaRack", { label: "peg board with malas hanging (shop / puja room)", size: [60, 6, 70], place: "wall",
  build(K, o) { const types = o.types || ["rudraksha", "tulsi", "sphatik", "kamal_gatta", "chandan", "moti"], W = Math.max(40, types.length * 12);
    K.m(box(W, 1.5, 70), "#6b4a2e", { at: [0, 0.75, 35], name: "board" });
    types.forEach((t, i) => { const x = -W / 2 + (i + 0.5) * (W / types.length); const k = KIT.defs.mala; const sub = { o: { type: t, style: "hang", seed: i + 1 } };
      const g = G("rackMala" + i); K.add(g); const inst = { parts: {}, pivots: {}, anchors: {}, seats: [], grips: {}, colliders: [], group: g, o: sub.o };
      const K2 = Object.assign({}, K, { root: g, inst, add(obj, name, parent) { (parent || g).add(obj); return obj; }, m(geo, col, oo = {}) { return K.m(geo, col, Object.assign({}, oo, { parent: oo.parent || g, name: undefined })); }, anchor() {}, grip() {}, box() {} });
      k.build(K2, sub.o); g.position.set(x, 1.5, 0); });
  },
});
