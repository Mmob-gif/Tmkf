// kit.js - the object kit system. Every object in a story is a KIT: real centimetres, built once in its own frame
// (origin = the floor point under its centre, front = +y, up = +z), with everything a story can need from it:
//   parts     named sub-objects (door leaf, wheel, screen, valve...) that states move or recolour
//   pivots    hinges / axles: a part that turns round an axis (doors swing, wheels roll, levers pump, lids open)
//   anchors   named places on it: surfaces things are put on ("top"), spots ("phoneSpot"), handles, standing spots ("driverOut")
//   seats     where a person sits (vehicles get one per capacity), with the facing and the seat height
//   grips     how a hand holds it (palm contact, palm direction, thumb direction, the grip primitive for the finger solver)
//   colliders solid boxes / cylinders (object space): QA uses them so nothing ever passes through it, hands included
//   states    numbers / strings a story changes (open 0..1, lights on, fill 0..1, screen "ringing"), applied by def.apply()
//   uses      what a person can DO with it (open, pump, spray, ride...) - the actions read this, the docs list it
//   place     how it stands: "floor" (on the ground), "surface" (on another object's anchor), "wall", "hang", "ground" (nature, may sink)
//
//   KIT.def("hydrant", { label, size: [w, d, h], place, build(K, o) { ... }, states: {}, apply(K, st, f) {} })
//   const k = makeKit("hydrant", { id, col }); k.group (THREE.Group) is what goes into the scene; k.set({ open: 1 }, f)
import * as THREE from "three";
import { G, mesh, put, box, cyl } from "../core/geo.js";
import { toon } from "../core/mat.js";
import { V, D2R } from "../core/util.js";

export const KIT = { defs: {} };
KIT.def = (kind, d) => { d.kind = kind; KIT.defs[kind] = d; return d; };
KIT.get = (kind) => { const d = KIT.defs[kind]; if (!d) throw new Error("no kit: " + kind + " (known: " + Object.keys(KIT.defs).join(", ") + ")"); return d; };
KIT.list = () => Object.keys(KIT.defs);

// the builder handed to def.build: collects parts, pivots, anchors, seats, grips, colliders
function builder(inst) {
  const K = {
    inst, root: inst.group, o: inst.o,
    // add a mesh / group to a parent (default the root), optionally named (then a state can find it)
    add(obj, name, parent) { (parent || K.root).add(obj); if (name) { obj.name = name; inst.parts[name] = obj; } return obj; },
    m(geo, col, o = {}) { const mt = col && col.isMaterial ? col : toon(col, o.mat || {}); const mm = mesh(geo, mt, o); return K.add(mm, o.name, o.parent); },
    // a hinge / axle: returns a group placed at `at` whose rotation the state sets (axis "x" | "y" | "z")
    pivot(name, at, axis = "z", parent) { const g = G(name); g.position.set(at[0], at[1], at[2]); g.userData.axis = axis; (parent || K.root).add(g); inst.parts[name] = g; inst.pivots[name] = g; return g; },
    anchor(name, a) { inst.anchors[name] = Object.assign({ yaw: 0 }, a); return a; },
    seat(s) { inst.seats.push(Object.assign({ id: "seat" + (inst.seats.length + 1), yaw: 0 }, s)); return s; },
    grip(name, g) { inst.grips[name] = g; return g; },
    box(c, h, o = {}) { inst.colliders.push(Object.assign({ type: "box", c, h }, o)); },   // h = half sizes [hx, hy, hz]
    cyl(c, r, hh, o = {}) { inst.colliders.push(Object.assign({ type: "cyl", c, r, hh }, o)); }, // vertical cylinder, half height hh
    // built facing -y by mistake of habit? turn everything (meshes, anchors, seats, grips, colliders) half round about z
    turn180() { for (const c of [...K.root.children]) { c.position.set(-c.position.x, -c.position.y, c.position.z); c.rotation.z += Math.PI; }
      const f = (p) => (p ? [-p[0], -p[1], p[2]] : p); for (const a of Object.values(inst.anchors)) { a.at = f(a.at); } for (const s of inst.seats) s.at = f(s.at); for (const c of inst.colliders) c.c = f(c.c);
      for (const g of Object.values(inst.grips)) { g.at = f(g.at); g.into = f(g.into); g.thumb = f(g.thumb); if (g.prim) { g.prim.c = f(g.prim.c); if (g.prim.axis) g.prim.axis = f(g.prim.axis); } } },
    light(name, col, intensity, dist, at, parent) { /* intensity ~ brightness added at 1 m (falls off as 1/d, never closer than 'near' cm) */ const l = new THREE.PointLight(col, intensity * 100, dist, 1); l.position.set(...at); l.userData.near = 0; l.position.set(...at); (parent || K.root).add(l); inst.parts[name] = l; l.userData.base = intensity * 100; return l; },
  };
  return K;
}

export function makeKit(kind, o = {}) {
  const def = KIT.get(kind);
  const group = G("kit:" + (o.id || kind)); group.userData.kit = kind; group.userData.id = o.id || kind;
  const inst = { kind, def, id: o.id || kind, o, group, parts: {}, pivots: {}, anchors: {}, seats: [], grips: {}, colliders: [], st: Object.assign({}, def.states || {}, o.st || {}) };
  const K = builder(inst); inst.K = K;
  def.build(K, o);
  if (!inst.colliders.length && def.solid !== false) { // default collider: the bounding box of the whole object
    const bb = new THREE.Box3().setFromObject(group); if (!bb.isEmpty()) { const c = bb.getCenter(new THREE.Vector3()), s = bb.getSize(new THREE.Vector3()); inst.colliders.push({ type: "box", c: [c.x, c.y, c.z], h: [s.x / 2, s.y / 2, s.z / 2], auto: true }); }
  }
  group.traverse((m) => { if (m.isMesh) { m.userData.kitId = inst.id; } });
  inst.set = (st, f = 0) => { Object.assign(inst.st, st); if (def.apply) def.apply(K, inst.st, f); return inst; };
  inst.update = (f) => { if (def.apply) def.apply(K, inst.st, f); };
  inst.place = (pos, yaw = 0, pitch = 0, roll = 0) => { put(group, pos, yaw, pitch, roll); group.updateMatrixWorld(true); return inst; };
  // world-space helpers
  inst.toWorld = (p) => { group.updateMatrixWorld(true); const v = new THREE.Vector3(...p).applyMatrix4(group.matrixWorld); return [v.x, v.y, v.z]; };
  inst.dirWorld = (d) => { group.updateMatrixWorld(true); const v = new THREE.Vector3(...d).transformDirection(group.matrixWorld); return [v.x, v.y, v.z]; };
  inst.yawWorld = () => { const e = new THREE.Euler().setFromQuaternion(group.getWorldQuaternion(new THREE.Quaternion()), "ZXY"); return -e.z / D2R; };
  inst.anchorWorld = (name) => { const a = inst.anchors[name]; if (!a) throw new Error(inst.id + " has no anchor " + name + " (has: " + Object.keys(inst.anchors).join(", ") + ")"); return { at: a.pivot ? inst.pointWorld(a.at, a.pivot) : inst.toWorld(a.at), yaw: inst.yawWorld() + (a.yaw || 0), size: a.size, a }; };
  // a grip / anchor may live on a moving part ({ pivot: "handle" }): then its at / into / thumb are in that pivot's frame
  const frameOf = (pv) => { const o = pv ? inst.pivots[pv] || inst.parts[pv] : group; o.updateMatrixWorld(true); return o.matrixWorld; };
  inst.pointWorld = (p, pv) => { const v = new THREE.Vector3(...p).applyMatrix4(frameOf(pv)); return [v.x, v.y, v.z]; };
  inst.dirWorldOf = (d, pv) => { const v = new THREE.Vector3(...d).transformDirection(frameOf(pv)); return [v.x, v.y, v.z]; };
  inst.gripWorld = (name) => { const g = inst.grips[name]; if (!g) throw new Error(inst.id + " has no grip " + name + " (has: " + Object.keys(inst.grips).join(", ") + ")");
    return { at: inst.pointWorld(g.at, g.pivot), into: inst.dirWorldOf(g.into, g.pivot), thumb: inst.dirWorldOf(g.thumb, g.pivot), style: g.style, g }; };
  inst.seatWorld = (id) => { const s = typeof id === "number" ? inst.seats[id] : inst.seats.find((x) => x.id === id) || inst.seats[0]; return { at: inst.toWorld(s.at), yaw: inst.yawWorld() + (s.yaw || 0), s }; };
  // colliders in world space: boxes become oriented boxes { c, axes: [x, y, z], h }
  inst.worldColliders = () => { group.updateMatrixWorld(true); const m = group.matrixWorld, q = group.getWorldQuaternion(new THREE.Quaternion());
    return inst.colliders.map((cl) => { const c = new THREE.Vector3(...cl.c).applyMatrix4(m); let q2 = q.clone(); if (cl.yaw) q2.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -cl.yaw * D2R));
      const ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((a) => { const v = new THREE.Vector3(...a).applyQuaternion(q2); return [v.x, v.y, v.z]; });
      if (cl.pivot) { const pv = inst.pivots[cl.pivot]; pv.updateMatrixWorld(true); const c2 = new THREE.Vector3(...cl.c).applyMatrix4(pv.matrixWorld); const q3 = pv.getWorldQuaternion(new THREE.Quaternion()); const ax2 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((a) => { const v = new THREE.Vector3(...a).applyQuaternion(q3); return [v.x, v.y, v.z]; }); return Object.assign({}, cl, { c: [c2.x, c2.y, c2.z], axes: ax2, owner: inst.id }); }
      return Object.assign({}, cl, { c: [c.x, c.y, c.z], axes: ax, owner: inst.id }); }); };
  if (def.apply) def.apply(K, inst.st, 0);
  return inst;
}

// ---------------------------------------------------------------- small shared helpers for kit builders
export const rotPivot = (pv, deg) => { const a = deg * D2R; pv.rotation.set(0, 0, 0); if (pv.userData.axis === "x") pv.rotation.x = a; else if (pv.userData.axis === "y") pv.rotation.y = a; else pv.rotation.z = a; };
// a point inside an oriented collider? (QA, hands, cloth)
export function insideCollider(p, cl, pad = 0) {
  const d = V.sub(p, cl.c);
  if (cl.type === "cyl") { const z = V.dot(d, cl.axes[2]); if (Math.abs(z) > cl.hh + pad) return -1; const r = Math.hypot(V.dot(d, cl.axes[0]), V.dot(d, cl.axes[1])); return r < cl.r + pad ? cl.r + pad - r : -1; }
  const q = [0, 1, 2].map((i) => cl.h[i] + pad - Math.abs(V.dot(d, cl.axes[i]))); return q.every((v) => v > 0) ? Math.min(...q) : -1;
}
// push a point out of an oriented collider by the shortest way (returns the new point)
export function pushOutCollider(p, cl, pad = 0) {
  const d = V.sub(p, cl.c);
  if (cl.type === "cyl") { const lz = V.dot(d, cl.axes[2]), lx = V.dot(d, cl.axes[0]), ly = V.dot(d, cl.axes[1]), r = Math.hypot(lx, ly); const outR = cl.r + pad - r, outZ = cl.hh + pad - Math.abs(lz);
    if (outR <= 0 || outZ <= 0) return p; if (outZ < outR) return V.add(p, V.mul(cl.axes[2], Math.sign(lz || 1) * outZ)); const n = r > 1e-4 ? V.add(V.mul(cl.axes[0], lx / r), V.mul(cl.axes[1], ly / r)) : cl.axes[0]; return V.add(p, V.mul(n, outR)); }
  const l = [0, 1, 2].map((i) => V.dot(d, cl.axes[i])), q = [0, 1, 2].map((i) => cl.h[i] + pad - Math.abs(l[i])); if (!q.every((v) => v > 0)) return p;
  let k = 0; for (let i = 1; i < 3; i++) if (q[i] < q[k]) k = i; return V.add(p, V.mul(cl.axes[k], Math.sign(l[k] || 1) * q[k]));
}
