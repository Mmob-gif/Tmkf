// rope.js - ropes, chains, threads of beads, tubes, hair tails: a chain of point masses (Verlet integration + position
// constraints, the XPBD family). Gravity pulls every node down, segments keep their length, a bending term keeps a stiff
// tube (stethoscope, IV line) from folding like a thread, nodes collide with bodies / objects / the ground and slide with
// friction. Ends can be pinned to moving points (a hand, a hook, the neck, the Y-piece of a stethoscope).
//
//   const r = ROPE({ pts, closed, r: 0.6, mass, bend: 0.2, damp: 0.02, friction: 0.6, iters: 14 })
//   r.pin(i, [x, y, z] | null)          fix node i to a point for the next steps (null frees it)
//   r.step(dt, collide)                 collide(p, radius, i) -> pushed p (or p); world gravity is -z (cm/s^2)
//   r.settle(n, collide)                n quiet steps (no momentum carried): the rope comes to rest where it hangs
//   r.p                                 node positions [[x, y, z], ...] (read them to draw the rope)
//
// Everything is plain deterministic JS: the same inputs give the same rope on every machine and every render.
import { V, clamp } from "../core/util.js";

export const GRAV = 981; // cm/s^2

export function ROPE(o) {
  const n = o.pts.length, closed = !!o.closed;
  const p = o.pts.map((q) => q.slice()), q = o.pts.map((x) => x.slice());
  const rad = typeof o.r === "function" ? o.pts.map((_, i) => o.r(i)) : o.pts.map(() => o.r ?? 0.5);
  const w = o.pts.map((_, i) => 1 / (typeof o.mass === "function" ? o.mass(i) : o.mass ?? 1)); // inverse mass
  const segs = closed ? n : n - 1;
  const L = o.len ? o.pts.map((_, i) => (typeof o.len === "function" ? o.len(i) : o.len)) : [...Array(segs)].map((_, i) => V.dist(p[i], p[(i + 1) % n]));
  const L2 = [...Array(n)].map((_, i) => (closed || i < n - 2 ? V.dist(p[i], p[(i + 2) % n]) : 0)); // rest span over two segments (bending)
  const pins = new Map();
  const R = { p, q, n, closed, rad, L, pins, o, contact: new Uint8Array(n) };
  R.pin = (i, at) => { if (at == null) pins.delete(i); else pins.set(i, at.slice()); return R; };
  R.reset = (pts) => { for (let i = 0; i < n; i++) { p[i] = pts[i].slice(); q[i] = pts[i].slice(); } };
  const bend = o.bend ?? 0.05, damp = o.damp ?? 0.02, fr = o.friction ?? 0.5, iters = o.iters ?? 12, stretch = o.stretch ?? 1.0;
  function project(collide) {
    for (let it = 0; it < iters; it++) {
      // segment lengths (inextensible: a thread / chain does not stretch; stretch > 1 lets it give a little)
      for (let s = 0; s < segs; s++) { const a = s, b = (s + 1) % n, wa = w[a], wb = w[b], ws = wa + wb; if (!ws) continue;
        const d = V.sub(p[b], p[a]), l = V.len(d) || 1e-6, Lr = L[s]; let tgt = l; if (l > Lr * stretch) tgt = Lr * stretch; else if (l < Lr) tgt = Lr; if (tgt === l) continue;
        const k = (l - tgt) / l; p[a] = V.add(p[a], V.mul(d, (k * wa) / ws)); p[b] = V.sub(p[b], V.mul(d, (k * wb) / ws)); }
      // bending: the span over two segments may not shrink below (1 - fold) of its rest (a stiff tube keeps its curves)
      if (bend > 0) for (let i = 0; i < (closed ? n : n - 2); i++) { const a = i, b = (i + 2) % n, wa = w[a], wb = w[b], ws = wa + wb; if (!ws) continue;
        const d = V.sub(p[b], p[a]), l = V.len(d) || 1e-6, min = L2[i] * clamp(bend); if (l >= min) continue; const k = (l - min) / l * 0.5; p[a] = V.add(p[a], V.mul(d, (k * wa) / ws)); p[b] = V.sub(p[b], V.mul(d, (k * wb) / ws)); }
      for (const [i, at] of pins) p[i] = at.slice();
      if (collide) for (let i = 0; i < n; i++) { if (pins.has(i)) continue; const c = collide(p[i], rad[i], i); if (c !== p[i] && (c[0] !== p[i][0] || c[1] !== p[i][1] || c[2] !== p[i][2])) { p[i] = c; R.contact[i] = 1; } }
    }
  }
  R.step = (dt, collide, ext) => {
    const g = (o.gravity ?? GRAV) * dt * dt; R.contact.fill(0);
    for (let i = 0; i < n; i++) { if (pins.has(i)) { q[i] = p[i].slice(); p[i] = pins.get(i).slice(); continue; } if (!w[i]) continue;
      const v = V.mul(V.sub(p[i], q[i]), 1 - damp); q[i] = p[i].slice(); p[i] = V.add(V.add(p[i], v), [0, 0, -g]); if (ext) p[i] = V.add(p[i], V.mul(ext(i), dt * dt)); }
    project(collide);
    // friction: a node resting on something loses part of its sliding speed
    for (let i = 0; i < n; i++) if (R.contact[i]) q[i] = V.lerp(q[i], p[i], fr);
    return R;
  };
  // settle: quiet steps that carry no momentum (start a rope where it would hang)
  R.settle = (steps, collide, dt = 1 / 60) => { for (let k = 0; k < steps; k++) { R.step(dt, collide); for (let i = 0; i < n; i++) q[i] = p[i].slice(); } return R; };
  R.length = () => L.reduce((a, b) => a + b, 0);
  return R;
}

// a rope that belongs to an animated thing drawn frame by frame: keeps its state per frame so a film rendered in order gets
// real motion (swing, bounce, sliding), and a frame asked for out of order is solved from rest at that frame's pose.
//   const sim = SIMCLOCK({ fps: 30, sub: 4 }); sim.to(f, { start(f), step(dt, f, sub), save(), load(s) })
export function SIMCLOCK(o = {}) {
  const fps = o.fps ?? 30, sub = o.sub ?? 4; let last = null, saved = null;
  return {
    to(f, h) {
      if (last === f) return false;
      if (last != null && f === last + 1) { for (let k = 0; k < sub; k++) h.step(1 / (fps * sub), f, k); }
      else if (last != null && f > last && f - last <= 3) { for (let ff = last + 1; ff <= f; ff++) for (let k = 0; k < sub; k++) h.step(1 / (fps * sub), ff, k); }
      else h.start(f);
      last = f; return true;
    },
    get last() { return last; },
    forget() { last = null; },
  };
}

// sample a polyline of nodes at even spacing (for drawing: tubes want evenly spaced points)
export function resample(pts, step) {
  const out = [pts[0]]; let acc = 0;
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = V.dist(a, b); let t = step - acc; while (t <= d) { out.push(V.lerp(a, b, t / d)); t += step; } acc = d - (t - step); }
  if (V.dist(out[out.length - 1], pts[pts.length - 1]) > step * 0.3) out.push(pts[pts.length - 1]); return out;
}
