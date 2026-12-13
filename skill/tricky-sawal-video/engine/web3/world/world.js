// world.js - ONE persistent 3D world per place, with a timeline. Shots (cam.js) are only cameras looking at it at a frame, so
// continuity is automatic: a phone put on the desk is on the desk in every later angle, a door opened stays open, a bandage
// untied stays off. Frames are absolute video frames (30 fps). Units cm, x east, y north, z up, yaw = compass (0 faces +y).
//
//   const W = WORLD({ id: "clinic", env: "night", terrain: { ...makeTerrain options } | null, ground: "#6f6450" });
//   W.kit("desk", "desk", { at: [40, 40], yaw: 180 })           // floor kits: z comes from the ground under the footprint
//   W.kit("phone", "phone", { on: ["desk", "phoneSpot"], yaw: 20 })   // on an anchor of another kit (optionally [dx, dy] after)
//   W.kit("tube", "tubelight", { at: [0, 192, 240], yaw: 180 })        // wall / hang kits: give z
//   W.set(f, "phone", { ringing: true }) · W.tween(f, dur, "clinic", { door1: 1 }) · W.slide(f, dur, "truck", from, to, { yaw })
//   W.cue(f, "truck", { dur }) (sound list) · W.fx(kind, f0, f1, o) (stream / dust / footprints) · W.note(text)
//   const A = W.actor(CAST.baba, { at: [x, y], yaw } | { sit: "vchair" } | { lie: { on: "cot", side: "back", head: 0, at: [dx, dy], armOut: "R" } })
//   body:    A.walk(f, pts, { speed, face }) A.run(...) A.turn(f, yaw) A.turnTo(f, target) A.goSit(f, seat, { via }) A.sit(f, seat) A.stand(f)
//            A.lie(f, bed) A.getUp(f, feet, yaw) A.squat(f, dur) A.rise(f) A.kneel(f) A.jump(f, to, { h }) A.place(f, feet, yaw)
//   hands:   A.pickup(f, dur, obj, hand, { grip, to: "side"|"chest"|"ear"|[x,y,z] }) A.putdown(f, dur, obj, { on: [kit, anchor, [dx,dy]] | at })
//            A.give(f, dur, obj, toActor, hand) A.do(action, f, dur, o)   actions: knock push reach wave point namaste phoneEar phoneLook
//            pour untie scratch pump pull throw shield handsHips armsCrossed
//   face:    A.look(f0, f1, target, w) A.face(f, expr, dur) A.say(f0, f1) A.wears(f, { bandage: "off" })
// Every hand stays out of the body (person.js pushes it out) and QA (qa.js) checks hands, feet and bodies against the kits'
// colliders and the ground on every frame.
import * as THREE from "three";
import { G, mesh, box, extrude, rectPts } from "../core/geo.js";
import { toon } from "../core/mat.js";
import { V, D2R, clamp, lerp, sm, eio, fwdOf, rightOf, yawTo, PATH } from "../core/util.js";
import { buildEnv } from "../core/env.js";
import { makeKit, KIT } from "../kits/kit.js";
import { makeTerrain } from "../kits/nature.js";
import { buildPerson, gripPose, heldMatrix } from "../char/person.js";
import { HANDPOSE, lerpHand, handRestFrame } from "../char/hands.js";
import { frameQ } from "../char/rig.js";
import { makeGait } from "../motion/gait.js";
import { standPose, sitPose, liePose, squatPose, kneelPose, standSpotFor, blendPose, bump, angD, basisQ, yawQ } from "../motion/poses.js";
import { tube, sphere } from "../core/geo.js";
import { lipSchedule, babbleSchedule } from "../char/lipsync.js";
import { CLOTH, beddingTex } from "../phys/cloth.js";
import { bodyCollider, worldPush } from "../phys/bodycol.js";
import { canvasTex } from "../core/mat.js";

export const WORLDS = {};
const FPS = 30;
const HP = (h) => (typeof h === "string" ? HANDPOSE[h] || HANDPOSE.relaxed : h || HANDPOSE.relaxed);

export function WORLD(o = {}) {
  const scene = new THREE.Scene(); const env = buildEnv(scene, o.env || "day", o.envOpts || {});
  const W = { id: o.id || "world", o, scene, env, cuts: [], kits: {}, klist: [], actors: {}, alist: [], events: [], cues: [], notes: [], fxs: [], walk: [], terrain: null };
  WORLDS[W.id] = W;
  if (o.terrain) { W.terrain = makeTerrain(o.terrain); scene.add(W.terrain.group); }
  else if (o.ground !== false) { const gm = mesh(box(o.groundSize || 60000, o.groundSize || 60000, 4), toon(o.ground || "#8a7a5a"), { at: [0, 0, -2] }); gm.receiveShadow = true; gm.userData.ground = true; scene.add(gm); W.groundMesh = gm; }
  // ---------------------------------------------------------------- the ground: terrain + every walkable kit surface (floors, steps, ramps, roofs)
  W.baseZ = (x, y) => (W.terrain ? W.terrain.heightAt(x, y) : 0);
  W.groundAt = (x, y) => { let z = W.baseZ(x, y), best = -1e9;
    for (const s of W.walk) { let zz = null; const dx = x - s.c[0], dy = y - s.c[1];
      if (s.ramp) { const ab = [s.b[0] - s.a[0], s.b[1] - s.a[1]], L2 = ab[0] ** 2 + ab[1] ** 2, t = ((x - s.a[0]) * ab[0] + (y - s.a[1]) * ab[1]) / L2; if (t < 0 || t > 1) continue; const px = s.a[0] + ab[0] * t, py = s.a[1] + ab[1] * t; if (Math.hypot(x - px, y - py) > s.hw) continue; zz = lerp(s.a[2], s.b[2], t); }
      else if (s.r) { if (Math.hypot(dx, dy) <= s.r) zz = s.z; }
      else { const c = Math.cos(s.yaw * D2R), sn = Math.sin(s.yaw * D2R), u = dx * c - dy * sn, v = dx * sn + dy * c; if (Math.abs(u) <= s.hw && Math.abs(v) <= s.hd) zz = s.z; }
      if (zz != null && zz > best) best = zz; }
    return best > -1e8 ? best : z; };
  W.groundUnder = (x, y, r = 0) => { if (!r) return W.groundAt(x, y); let lo = W.groundAt(x, y); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; lo = Math.min(lo, W.groundAt(x + Math.cos(a) * r, y + Math.sin(a) * r)); } return lo; };
  // ---------------------------------------------------------------- kits
  W.kit = (id, kind, opt = {}) => { const inst = makeKit(kind, Object.assign({ id }, opt.o || {}, opt)); if (opt.st) inst.set(opt.st, 0);
    const k = { id, kind, inst, opt, st0: Object.assign({}, inst.st), yaw: opt.yaw || 0, track: [], slides: [] }; W.kits[id] = k; W.klist.push(k); scene.add(inst.group);
    k.place0 = W.resolvePlace(k, opt); k.track.push({ f: -1e9, place: k.place0 }); W.applyPlace(k, k.place0, 0);
    // kits that cut the ground (a drain, a manhole) open a hole in the flat ground
    if (inst.cut && W.groundMesh) { inst.group.updateMatrixWorld(true); const yw = (k.place0.yaw || 0) % 180; for (const c of inst.cut) { const w = inst.toWorld([c.c[0], c.c[1], 0]); const sw = Math.abs(yw) === 90; W.cuts.push(rectPts(w[0] - (sw ? c.hl : c.hw), w[1] - (sw ? c.hw : c.hl), w[0] + (sw ? c.hl : c.hw), w[1] + (sw ? c.hw : c.hl))); }
      const gs = o.groundSize || 60000; W.groundMesh.geometry.dispose(); W.groundMesh.geometry = extrude(rectPts(-gs / 2, -gs / 2, gs / 2, gs / 2), 4, { holes: W.cuts }); }
    // walkable surfaces of static kits go into the world's ground
    if (inst.walk && !opt.moves) { inst.group.updateMatrixWorld(true); const yw = k.place0.yaw || 0;
      for (const s of inst.walk) { if (s.ramp) { W.walk.push({ ramp: true, a: inst.toWorld(s.a), b: inst.toWorld(s.b), hw: s.hw, c: [0, 0] }); continue; }
        const c = inst.toWorld([s.c[0], s.c[1], s.z]); W.walk.push(s.r ? { c, r: s.r, z: c[2] } : { c, hw: s.hw, hd: s.hd, z: c[2], yaw: yw + (s.yaw || 0) }); } }
    return k; };
  // where a kit sits: { at, yaw } | { on: [kitId, anchor, [dx, dy]] } | { hand: [actorId, s] } | { mat: Matrix4 }
  W.resolvePlace = (k, opt) => { if (opt.on) return { on: opt.on, yaw: opt.yaw || 0 }; const at = opt.at || [0, 0];
    let z = at[2]; if (z == null) { const sz = KIT.get(k.kind).size || [50, 50, 50]; const pl = KIT.get(k.kind).place; z = pl === "ground" ? W.baseZ(at[0], at[1]) : W.groundUnder(at[0], at[1], Math.min(sz[0], sz[1]) * 0.4); }
    return { at: [at[0], at[1], z], yaw: opt.yaw || 0, pitch: opt.pitch || 0, roll: opt.roll || 0 }; };
  W.anchorAt = (ref) => { const [kid, an, off] = ref; const kk = W.kits[kid]; if (!kk) throw new Error("no kit " + kid); const a = kk.inst.anchorWorld(an); let p = a.at; if (off) { const r = rightOf(a.yaw), f = fwdOf(a.yaw); p = V.add(p, V.add(V.mul(r, off[0]), V.mul(f, off[1] || 0))); } return { at: p, yaw: a.yaw }; };
  W.applyPlace = (k, pl, f) => { const g = k.inst.group;
    if (pl.mat) { g.matrixAutoUpdate = false; g.matrix.copy(pl.mat); g.matrixWorldNeedsUpdate = true; g.updateMatrixWorld(true); return; }
    g.matrixAutoUpdate = true; if (pl.on) { const a = W.anchorAt(pl.on); k.inst.place(a.at, a.yaw + (pl.yaw || 0)); } else if (pl.at) k.inst.place(pl.at, pl.yaw || 0, pl.pitch || 0, pl.roll || 0); };
  W.kitMatrix = (id) => { const g = W.kits[id].inst.group; g.updateMatrixWorld(true); return g.matrixWorld.clone(); };
  W.kitPos = (id) => { const g = W.kits[id].inst.group; g.updateMatrixWorld(true); const v = new THREE.Vector3().setFromMatrixPosition(g.matrixWorld); const bb = new THREE.Box3().setFromObject(g); const c = bb.isEmpty() ? v : bb.getCenter(new THREE.Vector3()); return [c.x, c.y, c.z]; };
  // ---------------------------------------------------------------- timeline of kit states
  W.set = (f, id, st, why) => { W.events.push({ f, type: "set", id, st, why }); return W; };
  W.tween = (f, dur, id, st, why) => { W.events.push({ f, type: "tween", id, st, dur, why }); return W; };
  W.slide = (f, dur, id, from, to, o2 = {}) => { W.kits[id].slides.push({ f, dur, from, to, yaw: o2.yaw, ease: o2.ease || "lin", roll: o2.roll !== false }); return W; };
  W.cue = (f, name, o2 = {}) => { W.cues.push(Object.assign({ f, name, world: W.id }, o2)); return W; };
  W.note = (t) => W.notes.push(t);
  // a razai / blanket / sheet over sleepers on a bed: W.blanket(id, { on: kitId, anchor: "top", size: [across, along], at: [dx, dy],
  // over: [actor ids], col, print: "razai" | "check" | "plain", from: f }). It is dropped once the sleepers are posed and settles
  // over them (their shapes show through, the edges hang over the bed's sides); it stays as it fell while they sleep.
  W.blankets = []; W.blanket = (id, o2) => { W.blankets.push({ id, o: o2, mesh: null }); return W; };
  function dropBlanket(bl) { const o2 = bl.o, k = W.kits[o2.on], a = k.inst.anchorWorld(o2.anchor || "top"), r = rightOf(a.yaw), fw = fwdOf(a.yaw), [w, l] = o2.size || [140, 120], off = o2.at || [0, 0];
    const nx = Math.round(w / 4) + 1, ny = Math.round(l / 4) + 1, z0 = a.at[2] + (o2.dropH ?? 42);
    const C = CLOTH({ nx, ny, r: 1.4, at: (i, j) => { const u = off[0] + (i / (nx - 1) - 0.5) * w, v = off[1] + (j / (ny - 1) - 0.5) * l; return [a.at[0] + r[0] * u + fw[0] * v, a.at[1] + r[1] * u + fw[1] * v, z0]; } });
    const bodies = (o2.over || []).map((id) => W.actors[id]).filter(Boolean).map((A) => bodyCollider(A.P, { pad: 0.4 })), gz = W.groundAt ? W.groundAt(a.at[0], a.at[1]) : 0, wpush = worldPush(k.inst.worldColliders(), gz);
    // the sleepers' loose clothes (frock, kurta skirt, dhoti...) are under the razai too: their surface points, hashed, push it out
    const cell = 4, hash = new Map(), hk = (x, y, z) => x + "," + y + "," + z, cR = 1.8;
    for (const id of o2.over || []) { const A = W.actors[id]; if (!A) continue; for (const d of A.P.drapes || []) { const pa = d.mesh && d.mesh.geometry.attributes.position; if (!pa) continue;
      for (let k = 0; k < pa.count; k++) { const v = [pa.getX(k), pa.getY(k), pa.getZ(k)], key = hk(...v.map((c) => Math.floor(c / cell))); (hash.get(key) || hash.set(key, []).get(key)).push(v); } } }
    const clothPush = (p, rr) => { let q = p; const c = q.map((v) => Math.floor(v / cell)), R = cR + rr; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const l = hash.get(hk(c[0] + dx, c[1] + dy, c[2] + dz)); if (!l) continue;
        for (const v of l) { const d = V.sub(q, v), L = V.len(d); if (L < R) { const n = L > 1e-4 ? V.mul(d, 1 / L) : [0, 0, 1]; q = V.add(v, V.mul(n[2] < -0.3 ? [n[0], n[1], -n[2]] : n, R)); } } } return q; }; // never pushed under the cloth
    C.drop(o2.steps ?? 240, (p, rr) => { let q = p; for (const b of bodies) q = b.push(q, rr); if (hash.size) q = clothPush(q, rr); return wpush(q, rr); });
    bl.mesh = C.mesh(toon("#ffffff", { map: beddingTex(o2.print || "razai", o2.col || "#7a2f3a", canvasTex) }), { thick: o2.thick ?? 1.2 }); bl.mesh.name = "blanket:" + bl.id; W.scene.add(bl.mesh); bl.cloth = C; }

  W.fx = (kind, f0, f1, o2 = {}) => { W.fxs.push({ kind, f0, f1, o: o2 }); return W; };
  W.stateAt = (k, f) => { const st = Object.assign({}, k.st0); const ev = W.events.filter((e) => e.id === k.id && e.f <= f).sort((a, b) => a.f - b.f);
    for (const e of ev) { if (e.type === "set") Object.assign(st, e.st); else { const t = eio(clamp((f - e.f) / e.dur)); for (const [key, v] of Object.entries(e.st)) { const a = st[key]; st[key] = typeof v === "number" && typeof a === "number" ? lerp(a, v, t) : typeof v === "number" ? lerp(a ? 1 : 0, v, t) : t > 0.5 ? v : a; } } }
    return st; };
  // ---------------------------------------------------------------- actors
  W.actor = (C, opt = {}) => { const A = makeActor(W, C, opt); W.actors[C.id] = A; W.alist.push(A); scene.add(A.P.group); return A; };
  W.seatOf = (ref) => { const [kid, sid] = typeof ref === "string" ? ref.split(":") : [ref.kit, ref.seat]; const k = W.kits[kid]; if (!k) throw new Error("no seat kit " + kid);
    const s = k.inst.seatWorld(sid ?? 0); const h = s.s.h ?? (s.s.at[2]); return { at: s.at, yaw: s.yaw, h, floor: s.at[2] - h, kit: kid, id: s.s.id }; };
  W.bedOf = (lie) => { const k = W.kits[lie.on]; const a = k.inst.anchorWorld(lie.anchor || "top"); const yaw = a.yaw + (lie.head ?? 0); const r = rightOf(a.yaw), f = fwdOf(a.yaw), off = lie.at || [0, 0];
    return { at: V.add(a.at, V.add(V.mul(r, off[0]), V.mul(f, off[1]))), head: yaw, side: lie.side || "back" }; };
  // ---------------------------------------------------------------- per-frame update
  W.update = (f) => {
    for (const k of W.klist) { const sl = k.slides.find((s) => f >= s.f - 1e-6 && (f <= s.f + s.dur || s === k.slides[k.slides.length - 1])) || null; let pl = null;
      const last = [...k.slides].filter((s) => s.f <= f).pop(); const use = sl && f >= sl.f ? sl : last;
      if (use) { const t = clamp((f - use.f) / use.dur), e = use.ease === "io" ? eio(t) : t; const p = V.lerp(use.from, use.to, e); const yw = use.yaw ?? yawTo(use.from, use.to); p[2] = use.from[2] ?? W.groundAt(p[0], p[1]); pl = { at: p, yaw: yw };
        if (use.roll) k.rollAt = V.dist(use.from, use.to) * e; }
      else if (k.slides.length && f < k.slides[0].f) { const s0 = k.slides[0]; pl = { at: s0.from, yaw: s0.yaw ?? yawTo(s0.from, s0.to) }; }
      const st = W.stateAt(k, f); if (k.rollAt != null && "roll" in st) st.roll = k.rollAt; k.inst.set(st, f);
      const held = k.track.filter((t) => t.f <= f).pop(); if (pl && !(held && held.place.hand)) W.applyPlace(k, pl, f); else if (held && !held.place.hand) W.applyPlace(k, held.place.fly ? flyPlace(held.place.fly, f) : held.place, f); }
    for (const A of W.alist) A.pre(f);
    for (const A of W.alist) A.final(f);
    for (const fx of W.fxs) updFx(W, fx, f);
    for (const bl of W.blankets) { if (!bl.mesh && f >= (bl.o.from ?? -1e9)) dropBlanket(bl); if (bl.mesh) bl.mesh.visible = f >= (bl.o.from ?? -1e9) && f <= (bl.o.to ?? 1e9); }
  };
  const flyPlace = (fl, f) => { const t = clamp((f - fl.f0) / (fl.f1 - fl.f0)); const p = V.lerp(fl.from, fl.to, t); p[2] += fl.h * 4 * t * (1 - t); return { at: p, yaw: fl.yaw + fl.spin * t, pitch: fl.tumble * t }; };
  return W;
}

// ---------------------------------------------------------------- effects: liquid streams, dust, footprints, mist
function updFx(W, fx, f) { const o = fx.o;
  if (!fx.obj) { if (fx.kind === "stream") { fx.obj = fxStream(o); W.scene.add(fx.obj); } else return; }
  const on = f >= fx.f0 && f <= fx.f1; fx.obj.visible = on; if (!on) return;
  if (fx.kind === "stream") { let from = o.from; if (o.kit) { const k = W.kits[o.kit]; from = k.inst.toWorld(o.mouth || [0, 0, 26]); }
    const t = clamp((f - fx.f0) / 6) * clamp((fx.f1 - f) / 6); setFxStream(fx.obj, from, o.to, t, f); }
}
// a poured liquid: leaves the mouth almost level, falls on a parabola to the target, thins as it falls, splashes and puddles there
function fxStream(o) { const g = G("stream"), mat = toon(o.col || "#a06a2a", { opacity: 0.88, depthWrite: true });
  const core = new THREE.Mesh(new THREE.BufferGeometry(), mat); core.castShadow = false; g.add(core);
  const splash = new THREE.Mesh(sphere(1, { seg: 16, rows: 6 }).scale(1, 1, 0.25), mat); g.add(splash);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 24), toon(o.col || "#a06a2a", { opacity: 0.7, polyOffset: 2 })); g.add(pool);
  const drops = []; for (let i = 0; i < 10; i++) { const d = new THREE.Mesh(sphere(1, { seg: 6, rows: 4 }), mat); g.add(d); drops.push(d); }
  g.userData = { o, core, splash, pool, drops, t0: null }; return g; }
function setFxStream(g, from, to, flow, f) { const U = g.userData, o = U.o, r = (o.r || 0.9) * lerp(0.4, 1, flow); g.visible = flow > 0.02; if (!g.visible) return;
  if (U.t0 == null) U.t0 = f; const pts = [];
  for (let i = 0; i <= 16; i++) { const t = i / 16, w = Math.sin(f * 0.9 + t * 9) * 0.35 * t; pts.push([lerp(from[0], to[0], Math.sqrt(t)) + w, lerp(from[1], to[1], Math.sqrt(t)) + w * 0.6, lerp(from[2], to[2], t)]); }
  U.core.geometry.dispose(); U.core.geometry = tube(pts, (t) => r * (1 - 0.45 * t), { rseg: 7, tseg: 24 });
  const k = 1 + 0.25 * Math.sin(f * 1.7); U.splash.position.set(to[0], to[1], to[2] + 0.4); U.splash.scale.set(r * 3.2 * k, r * 3.2 * k, r * 2.2);
  const age = clamp((f - U.t0) / 50); U.pool.position.set(to[0], to[1], to[2] + 0.15); U.pool.scale.setScalar(2 + 14 * age);
  U.drops.forEach((d, i) => { const ph = ((f * 0.11 + i * 0.37) % 1), a = i * 2.4; d.position.set(to[0] + Math.cos(a) * ph * 9, to[1] + Math.sin(a) * ph * 9, to[2] + 7 * ph * (1 - ph) * 4); d.scale.setScalar(r * 0.5 * (1 - ph)); });
}

// ---------------------------------------------------------------- the actor: body segments (postures), hand actions, face
function makeActor(W, C, opt) {
  const P = buildPerson(C), M = C.M, H = M.H;
  const A = { W, C, P, id: C.id, segs: [], acts: [], looks: [], faces: [], says: [], wearList: [], holds: [], opt, compiled: false };
  const seg = (s) => { A.segs.push(s); A.compiled = false; return A; };
  A.walk = (f0, pts, o = {}) => seg({ kind: "walk", f0, pts, o });
  A.run = (f0, pts, o = {}) => seg({ kind: "walk", f0, pts, o: Object.assign({ mode: "run" }, o) });
  A.turn = (f0, yaw, dur) => seg({ kind: "turn", f0, to: yaw, dur });
  A.turnTo = (f0, target, dur) => seg({ kind: "turn", f0, toward: target, dur });
  A.sit = (f0, seat, dur, o = {}) => seg({ kind: "sit", f0, seat, dur: dur || (M.elder ? 44 : 34), o });
  A.stand = (f0, dur) => seg({ kind: "stand", f0, dur: dur || (M.elder ? 44 : 32) });
  A.goSit = (f0, seat, o = {}) => seg({ kind: "goSit", f0, seat, o });
  A.goTo = (f0, pt, o = {}) => seg({ kind: "walk", f0, pts: [pt], o });
  A.lie = (f0, lie, dur = 60) => seg({ kind: "lie", f0, lie, dur });
  A.getUp = (f0, feet, yaw, dur = 60) => seg({ kind: "getUp", f0, feet, yaw, dur });
  A.squat = (f0, dur = 24, depth = 1) => seg({ kind: "squat", f0, dur, depth });
  A.kneel = (f0, dur = 30, side = "R") => seg({ kind: "kneel", f0, dur, side });
  A.rise = (f0, dur = 24) => seg({ kind: "rise", f0, dur });
  A.jump = (f0, to, o = {}) => seg({ kind: "jump", f0, to, dur: o.dur || 34, h: o.h ?? 35, o });
  A.place = (f0, feet, yaw) => seg({ kind: "place", f0, feet, yaw });
  A.do = (kind, f0, dur, o = {}) => { A.acts.push({ kind, f0, f1: f0 + dur, dur, o, hand: o.hand || "R" }); A.compiled = false; return A; };
  A.pickup = (f0, dur, obj, hand = "R", o = {}) => A.do("pickup", f0, dur, Object.assign({ obj, hand }, o));
  A.putdown = (f0, dur, obj, o = {}) => A.do("putdown", f0, dur, Object.assign({ obj }, o));
  A.give = (f0, dur, obj, to, hand = "R", o = {}) => A.do("give", f0, dur, Object.assign({ obj, to, hand }, o));
  A.look = (f0, f1, target, w = 1) => { A.looks.push({ f0, f1, target, w }); return A; };
  A.face = (f0, expr, dur = 1e6) => { A.faces.push({ f0, f1: f0 + dur, expr }); return A; };
  A.say = (f0, f1, o = {}) => { A.says.push({ f0, f1, o }); return A; };
  /* a hand (or both: "both") in the coat / trouser pocket from f0 to f1; it slides in over ~10 frames and out again */
  A.pocket = (f0, f1, hand = "R", o = {}) => { (A.pockets ||= []).push({ f0, f1, hand, o }); return A; };
  A.wears = (f, st) => { A.wearList.push({ f, st }); return A; };

  // ---------------------------------------------------------------- compile: walk the segments in time, keeping the body state
  function compile() {
    const st = { mode: "stand", feet: [...(opt.at || [0, 0]), 0], yaw: opt.yaw || 0 };
    st.feet[2] = W.groundAt(st.feet[0], st.feet[1]);
    if (opt.sit) { const s = W.seatOf(opt.sit); Object.assign(st, { mode: "sit", seat: s, yaw: s.yaw, feet: standSpotFor(C, s) }); }
    if (opt.lie) { const b = W.bedOf(opt.lie); Object.assign(st, { mode: "lie", bed: b, lieO: opt.lie }); }
    const phases = [{ f0: -1e9, f1: -1e9, end: Object.assign({}, st) }];
    const segs = [...A.segs].sort((a, b) => a.f0 - b.f0); let cur = Object.assign({}, st);
    const push = (ph) => { phases.push(ph); cur = Object.assign({}, ph.end); };
    const turnPhase = (f0, yaw1, dur) => { const y0 = cur.yaw, d = angD(y0, yaw1); dur = dur || Math.round(14 + Math.abs(d) / 5); const feet = cur.feet; push({ f0, f1: f0 + dur, kind: "turn", y0, d, feet, end: Object.assign({}, cur, { yaw: y0 + d }) }); };
    for (const s of segs) {
      if (s.kind === "goSit") { const seat = W.seatOf(s.seat), spot = standSpotFor(C, seat); const pts = [...(s.o.via || []), spot];
        const wp = walkPhase(s.f0, pts, s.o); push(wp); turnPhase(wp.f1 + 2, seat.yaw); const fs = phases[phases.length - 1].f1 + 2; push(sitPhase(fs, seat, M.elder ? 44 : 34)); continue; }
      if (s.kind === "walk") { const wp = walkPhase(s.f0, s.pts, s.o); push(wp); if (s.o.face != null) turnPhase(wp.f1 + 1, s.o.face); continue; }
      if (s.kind === "turn") { let y = s.to; if (s.toward) { const t = targetPoint(W, s.toward); y = yawTo(cur.feet, t); } turnPhase(s.f0, y, s.dur); continue; }
      if (s.kind === "sit") { const seat = W.seatOf(s.seat); push(sitPhase(s.f0, seat, s.dur)); continue; }
      if (s.kind === "stand") { const seat = cur.seat; push({ f0: s.f0, f1: s.f0 + s.dur, kind: "stand", seat, end: Object.assign({}, cur, { mode: "stand", seat: null, feet: standSpotFor(C, seat), yaw: seat.yaw }) }); continue; }
      if (s.kind === "lie") { const bed = W.bedOf(s.lie); push({ f0: s.f0, f1: s.f0 + s.dur, kind: "lie", from: Object.assign({}, cur), bed, lieO: s.lie, end: Object.assign({}, cur, { mode: "lie", bed, lieO: s.lie }) }); continue; }
      if (s.kind === "getUp") { const feet = [s.feet[0], s.feet[1], W.groundAt(s.feet[0], s.feet[1])]; push({ f0: s.f0, f1: s.f0 + s.dur, kind: "getUp", from: Object.assign({}, cur), end: Object.assign({}, cur, { mode: "stand", feet, yaw: s.yaw, bed: null }) }); continue; }
      if (s.kind === "squat" || s.kind === "kneel") { push({ f0: s.f0, f1: s.f0 + s.dur, kind: s.kind, depth: s.depth, side: s.side, end: Object.assign({}, cur, { mode: s.kind, depth: s.depth ?? 1, side: s.side }) }); continue; }
      if (s.kind === "rise") { push({ f0: s.f0, f1: s.f0 + s.dur, kind: "rise", from: Object.assign({}, cur), end: Object.assign({}, cur, { mode: "stand" }) }); continue; }
      if (s.kind === "jump") { const to = [s.to[0], s.to[1], W.groundAt(s.to[0], s.to[1])]; push({ f0: s.f0, f1: s.f0 + s.dur, kind: "jump", from: cur.feet, to, h: s.h, end: Object.assign({}, cur, { feet: to, yaw: s.o.yaw ?? yawTo(cur.feet, to) }) }); continue; }
      if (s.kind === "place") { push({ f0: s.f0, f1: s.f0, kind: "place", end: Object.assign({}, cur, { mode: "stand", feet: [s.feet[0], s.feet[1], W.groundAt(s.feet[0], s.feet[1])], yaw: s.yaw ?? cur.yaw }) }); continue; }
    }
    A.phases = phases;
    function walkPhase(f0, pts, o) { const path = PATH([cur.feet, ...pts.map((p) => [p[0], p[1], 0])]); const g = makeGait(C, path, f0, { mode: o.mode || "walk", speed: o.speed, ground: W.groundAt });
      const end = pts[pts.length - 1], yaw = path.yaw(path.len); return { f0, f1: g.f1, kind: "walk", g, end: Object.assign({}, cur, { mode: "stand", feet: [end[0], end[1], W.groundAt(end[0], end[1])], yaw }) }; }
    function sitPhase(f0, seat, dur) { return { f0, f1: f0 + dur, kind: "sit", seat, from: Object.assign({}, cur), end: Object.assign({}, cur, { mode: "sit", seat, yaw: seat.yaw, feet: standSpotFor(C, seat) }) }; }
    // hands: holds from pickup / putdown / give (object tracks)
    for (const a of [...A.acts].sort((x, y) => x.f0 - y.f0)) { const k = a.o.obj && W.kits[a.o.obj];
      if (a.kind === "pickup") { const gk = a.o.grip || Object.keys(k.inst.grips)[0]; a.gripKey = gk; const tg = Math.round(a.f0 + a.dur * 0.5); a.tGrab = tg;
        if (a.hand === "auto") a.hand = "R"; k.track.push({ f: tg, place: { hand: [A.id, a.hand, gk] } }); A.holds.push({ f0: tg, f1: 1e9, obj: a.o.obj, s: a.hand, gk, to: a.o.to || "side", act: a }); }
      if (a.kind === "putdown" || a.kind === "give" || a.kind === "throw") { const h = A.holds.find((x) => x.obj === a.o.obj && x.f1 > a.f0); if (!h) { W.notes.push(`${A.id}: ${a.kind} ${a.o.obj} but it is not in a hand`); continue; } a.hand = h.s; a.gripKey = h.gk;
        const tr = Math.round(a.f0 + a.dur * (a.kind === "throw" ? 0.55 : 0.5)); h.f1 = tr; a.tRel = tr;
        if (a.kind === "putdown") { const pl = a.o.on ? { on: a.o.on, yaw: a.o.yaw || 0 } : { at: [a.o.at[0], a.o.at[1], a.o.at[2] ?? W.groundAt(a.o.at[0], a.o.at[1])], yaw: a.o.yaw || 0 }; k.track.push({ f: tr, place: pl }); a.target = pl; }
        if (a.kind === "throw") { const to = [a.o.to[0], a.o.to[1], a.o.to[2] ?? W.groundAt(a.o.to[0], a.o.to[1])]; a.flyTo = to; k.track.push({ f: tr, place: { fly: { f0: tr, f1: tr + (a.o.flight || 22), from: null, to, h: a.o.h ?? 80, yaw: 0, spin: 200, tumble: 90 }, lazy: [A.id, tr] } }); k.track.push({ f: tr + (a.o.flight || 22), place: { at: to, yaw: 30 } }); }
        if (a.kind === "give") { const B = W.actors[a.o.to]; const s2 = a.o.toHand || (a.hand === "R" ? "R" : "L"); k.track.push({ f: tr, place: { hand: [B.id, s2, a.gripKey] } }); B.holds.push({ f0: tr, f1: 1e9, obj: a.o.obj, s: s2, gk: a.gripKey, to: a.o.toCarry || "chest", act: a }); B.acts.push({ kind: "receive", f0: a.f0, f1: a.f0 + a.dur, dur: a.dur, o: { from: A.id, obj: a.o.obj }, hand: s2, give: a, gripKey: a.gripKey }); } }
      if (a.kind === "throw" || a.kind === "pickup" || a.kind === "give") for (const kk of W.klist) kk.track.sort((x, y) => x.f - y.f); }
    A.compiled = true;
  }
  A.compile = compile;

  // ---------------------------------------------------------------- the base pose at a frame (posture only)
  const phaseAt = (f) => { let ph = A.phases[0]; for (const p of A.phases) if (p.f0 <= f) ph = p; return ph; };
  function postureOf(s, f) { // a steady state
    if (s.mode === "sit") return sitPose(C, s.seat, { hands: s.hands || A.opt.hands });
    if (s.mode === "lie") { const lp = liePose(C, s.bed, s.lieO || {}); return lp; }
    if (s.mode === "squat") return squatPose(C, s.feet, s.yaw, s.depth ?? 1, { ground: W.groundAt });
    if (s.mode === "kneel") return kneelPose(C, s.feet, s.yaw, s.side || "R", { ground: W.groundAt });
    return standPose(C, s.feet, s.yaw, { ground: W.groundAt, f });
  }
  function basePose(f) {
    const ph = phaseAt(f); if (f >= ph.f1 || ph.f0 < -1e8) return postureOf(ph.end, f);
    const t = clamp((f - ph.f0) / Math.max(1, ph.f1 - ph.f0));
    if (ph.kind === "walk") { const g = ph.g.at(f); return Object.assign({ hands: { R: "relaxed", L: "relaxed" }, head: {} }, g); }
    if (ph.kind === "turn") { // step-turn: the right foot steps round first, then the left; the pelvis turns over both steps
      const y = ph.y0 + ph.d * eio(t), P0 = standPose(C, ph.feet, y, { ground: W.groundAt, f }); const Pa = standPose(C, ph.feet, ph.y0, { ground: W.groundAt }), Pb = standPose(C, ph.feet, ph.y0 + ph.d, { ground: W.groundAt });
      const lead = ph.d >= 0 ? "R" : "L", other = lead === "R" ? "L" : "R";
      for (const [s, a0, a1] of [[lead, 0, 0.55], [other, 0.45, 1]]) { const u = clamp((t - a0) / (a1 - a0)), e = sm(u); const la = Pa.legs[s], lb = Pb.legs[s];
        P0.legs[s] = Object.assign({}, lb, { ankle: V.add(V.lerp(la.ankle, lb.ankle, e), [0, 0, 5 * bump(u)]), footYaw: la.footYaw + angD(la.footYaw, lb.footYaw) * e, pitch: -6 * bump(u) }); }
      return P0; }
    if (ph.kind === "sit" || ph.kind === "stand") { const seat = ph.seat; const st = standPose(C, standSpotFor(C, seat), seat.yaw, { ground: W.groundAt }), si = sitPose(C, seat, { hands: A.opt.hands });
      const u = ph.kind === "sit" ? t : 1 - t, e = eio(u); const P = blendPose(st, si, e); P.spine = Object.assign({}, P.spine, { pitch: (P.spine.pitch || 0) + 30 * bump(u) }); P.neck = { pitch: -12 * bump(u) };
      for (const s of ["R", "L"]) { P.legs[s].ankle = si.legs[s].ankle; P.legs[s].footYaw = si.legs[s].footYaw; } // the feet stay planted the whole time
      P.root = V.add(P.root, V.mul(fwdOf(seat.yaw), 0.05 * H * bump(u))); return P; }
    if (ph.kind === "lie" || ph.kind === "getUp") { const from = ph.kind === "lie" ? postureOf(ph.from, f) : postureOf({ mode: "lie", bed: ph.from.bed, lieO: ph.from.lieO }, f); const to = ph.kind === "lie" ? liePose(C, ph.bed, ph.lieO || {}) : postureOf(ph.end, f);
      const P = blendPose(from, to, eio(t)); P.root = V.add(P.root, [0, 0, 0.08 * H * bump(t)]); return P; }
    if (ph.kind === "squat" || ph.kind === "kneel") { const a = postureOf(Object.assign({}, ph.end, { mode: "stand" }), f), b = postureOf(ph.end, f); return blendPose(a, b, eio(t)); }
    if (ph.kind === "rise") { const a = postureOf(ph.from, f), b = postureOf(ph.end, f); return blendPose(a, b, eio(t)); }
    if (ph.kind === "jump") { // crouch (0-.3), take off and fly on a parabola (.3-.72), land and absorb (.72-1); feet tucked in the air
      const yaw = yawTo(ph.from, ph.to); if (t < 0.3) { const d = sm(t / 0.3) * 0.45; return squatPose(C, ph.from, yaw, d, { ground: W.groundAt }); }
      if (t > 0.72) { const d = (1 - sm((t - 0.72) / 0.28)) * 0.5; return squatPose(C, ph.to, yaw, d, { ground: W.groundAt }); }
      const u = (t - 0.3) / 0.42, p = V.lerp(ph.from, ph.to, u); const P = standPose(C, p, yaw, { ground: () => p[2] }); const lift = ph.h * 4 * u * (1 - u) + 6;
      P.root = V.add(P.root, [0, 0, lift - 0.06 * H]); for (const s of ["R", "L"]) { P.legs[s].ankle = V.add(P.legs[s].ankle, [0, 0, lift + 0.08 * H * bump(u)]); P.legs[s].ankle = V.add(P.legs[s].ankle, V.mul(fwdOf(yaw), -0.06 * H * bump(u))); P.legs[s].pitch = -25 * bump(u); }
      P.arms = { R: { fk: { fwd: 60 * bump(u) + 10, side: 18, elbow: 30 } }, L: { fk: { fwd: 60 * bump(u) + 10, side: 18, elbow: 30 } } }; P.spine = { pitch: 10 }; return P; }
    return postureOf(ph.end, f);
  }
  A.basePose = (f) => { if (!A.compiled) compile(); return basePose(f); };
  A.stateAt = (f) => { if (!A.compiled) compile(); const ph = phaseAt(f); return f >= ph.f1 ? ph.end : ph; };

  // ---------------------------------------------------------------- two passes per frame: a quick skeleton pass (pre), then hands + face (final)
  const B = P.skel.bones;
  const wp = (b) => { b.updateMatrixWorld(true); const v = new THREE.Vector3(); b.getWorldPosition(v); return [v.x, v.y, v.z]; };
  const wq = (b) => { b.updateMatrixWorld(true); const q = new THREE.Quaternion(); b.getWorldQuaternion(q); return q; };
  A.pre = (f) => { if (!A.compiled) compile(); const bp = basePose(f); bodyAdjust(bp, f); A.bp = bp; const pa = {}; for (const s of ["R", "L"]) { const ar = bp.arms && bp.arms[s]; pa[s] = ar && ar.rest ? { fk: ar.fk || { fwd: 30, side: 8, elbow: 50 } } : ar; } P.pose(Object.assign({}, bp, { arms: pa, noUpd: true, wear: wearAt(f) }), f);
    A.cur = { f, head: wp(B.head), chest: wp(B.chest), pelvis: wp(B.pelvis), neck: wp(B.neck), yaw: bp.yaw || 0, qc: wq(B.chest), hand: { R: { w: wp(B.handR), q: wq(B.handR) }, L: { w: wp(B.handL), q: wq(B.handL) } }, sh: { R: wp(B.upArmR), L: wp(B.upArmL) } };
    const hu = V.arr(new THREE.Vector3(0, 0, 1).applyQuaternion(wq(B.head))); A.cur.headUp = hu; A.cur.headC = V.add(A.cur.head, V.mul(hu, M.zHeadC - M.zHeadJ));
    A.cur.eyes = V.add(A.cur.headC, V.mul(fwdOf(A.cur.yaw), M.rH * 0.75)); };
  A.final = (f) => { const pose = Object.assign({}, A.bp); pose.arms = Object.assign({}, pose.arms); pose.hands = Object.assign({ R: "relaxed", L: "relaxed" }, pose.hands);
    for (const s of ["R", "L"]) { const ar = pose.arms[s]; if (!ar) continue; if (ar.rest) { const t = restHand(s, ar.rest); const w = ar.restW ?? 1; const m = w >= 1 ? t : mixT0(natural0(s), t, w); pose.arms[s] = { wrist: m.w, handQ: m.q, pole: t.pole }; if (w > 0.5) pose.hands[s] = "relaxed"; } }
    for (const pk of A.pockets || []) { if (f < pk.f0 || f > pk.f1) continue; const e = clamp(Math.min(f - pk.f0, pk.f1 - f) / (pk.o.ease ?? 10));
      for (const s of pk.hand === "both" ? ["R", "L"] : [pk.hand]) { if (e > 0.02) { pose.arms[s] = { pocket: { depth: (pk.o.depth ?? 1) * (0.25 + 0.75 * e) } }; pose.hands[s] = "relaxed"; } } }
    const held = handsAt(f, pose); pose.wear = wearAt(f); pose.face = faceAt(f); lookAt(f, pose); 
    pose.colliders = W.collidersNear ? W.collidersNear(A.cur.pelvis, 120) : null;
    if (pose.headOn) headOnArm(pose);
    P.pose(pose, f); A.pose = pose;
    // held objects follow the hand exactly
    for (const h of held) { const k = W.kits[h.obj]; const g = k.inst.grips[h.gk]; const m = heldMatrix(P, h.s, h.obj + ":" + h.gk, g); W.applyPlace(k, { mat: m }, f); }
    A.cur.hand = { R: { w: wp(B.handR), q: wq(B.handR) }, L: { w: wp(B.handL), q: wq(B.handL) } }; };

  // a sleeper whose head rests on another sleeper's arm (lie: { headOn: { actor, arm: "L", u: 0.4 } }): the other is posed first
  // (actors are posed in the order they were added); the head is moved onto the upper arm (u along shoulder -> elbow): the body
  // slides along the bed under it, the neck bends so the head sits on top of the arm instead of in it
  function headOnArm(pose) { const o = pose.headOn, Bo = W.actors[o.actor]; if (!Bo || !Bo.P) return; const OB = Bo.P.skel.bones, s = o.arm || "L";
    const sh = wp(OB["upArm" + s]), el = wp(OB["foreArm" + s]), c = V.lerp(sh, el, o.u ?? 0.38), armR = 0.03 * Bo.C.M.H + 1.2;
    const hd = wp(B.head), nk = wp(B.neck), up = V.norm(V.sub(hd, nk)), hc = V.add(hd, V.mul(up, 0.045 * H)); // head centre (pre pass)
    const want = [c[0], c[1], c[2] + armR + 0.068 * H]; const d = V.sub(want, hc), dxy = [d[0], d[1], 0];
    pose.root = V.add(pose.root, dxy); pose.legs = Object.assign({}, pose.legs); for (const k of ["R", "L"]) if (pose.legs[k] && pose.legs[k].ankle) pose.legs[k] = Object.assign({}, pose.legs[k], { ankle: V.add(pose.legs[k].ankle, dxy) });
    const tilt = Math.atan2(d[2], 0.11 * H) / D2R * (pose.lying === "L" ? -1 : 1) * (o.sign ?? 1); pose.neck = Object.assign({}, pose.neck, { roll: (pose.neck.roll || 0) + tilt * 0.45 }); pose.head = Object.assign({}, pose.head, { roll: (pose.head.roll || 0) + tilt * 0.55 }); }

  // body adjustments the hands need before the skeleton pass (bending down to pick up from low places)
  function bodyAdjust(bp, f) { for (const a of A.acts) { if (f < a.f0 - 1 || f > a.f1 + 1 || !(a.kind === "pickup" || a.kind === "putdown")) continue; const k = W.kits[a.o.obj]; if (!k) continue;
    const p = a.kind === "pickup" ? W.kitPos(a.o.obj) : (a.target ? (a.target.on ? W.anchorAt(a.target.on).at : a.target.at) : null); if (!p) continue;
    const reachZ = (bp.root[2] - (M.zHip + 0.012 * H)) + M.zHip * 0.95; const low = clamp((reachZ - p[2]) / (0.5 * H)); if (low <= 0) continue; const t = clamp((f - a.f0) / a.dur), env = bump(Math.min(1, t * 1.25));
    bp.spine = Object.assign({}, bp.spine, { pitch: (bp.spine?.pitch || 0) + 55 * low * env }); bp.root = V.add(bp.root, V.add([0, 0, -0.18 * H * low * env], V.mul(fwdOf(bp.yaw || 0), -0.06 * H * low * env)));
    if (!bp.seated) for (const s of ["R", "L"]) bp.legs[s] = Object.assign({}, bp.legs[s], { pole: V.norm(V.add(fwdOf(bp.yaw || 0), [0, 0, 0.1])) }); } }

  // ---------------------------------------------------------------- hands
  const HF = { R: handRestFrame(P.skel.rest, "R"), L: handRestFrame(P.skel.rest, "L") };
  // a world hand quaternion with the fingers along `fing` and the palm facing `palm`
  A.handQ = (s, fing, palm) => frameQ(V.norm(fing), V.norm(palm)).multiply(frameQ(HF[s].a, HF[s].n).invert());
  const objMat = (id) => W.kitMatrix(id);
  // carry targets: an object pose (Matrix4) in front of the body, or null = the hand hangs naturally (object follows)
  function carryMat(h, f, kind) { const k = W.kits[h.obj]; const c = A.cur, yaw = c.yaw, fw = fwdOf(yaw), rt = rightOf(yaw), ks = h.s === "R" ? 1 : -1;
    if (kind === "side" || !kind) return null;
    if (kind === "chest" || kind === "look") { const p = V.add(c.chest, V.add(V.mul(fw, 0.17 * H), V.add(V.mul(rt, ks * 0.04 * H), [0, 0, kind === "look" ? 0.02 * H : -0.04 * H])));
      const z = V.norm(V.sub(c.eyes, p)), yv = V.norm(V.sub([0, 0, 1], V.mul(z, z[2]))); return basisMat(V.cross(yv, z), yv, z, p); }
    if (kind === "ear") { const p = V.add(c.headC, V.add(V.mul(rt, ks * M.rH * 1.12), V.add(V.mul(fw, M.rH * 0.3), [0, 0, -M.rH * 0.25]))); const z = V.mul(rt, -ks); const yv = V.norm(V.add([0, 0, 1], V.mul(fw, -0.55))); const yy = V.norm(V.sub(yv, V.mul(z, V.dot(yv, z)))); return basisMat(V.cross(yy, z), yy, z, p); }
    if (Array.isArray(kind)) return basisMat(rt, fw, [0, 0, 1], kind);
    return null; }
  function gripAt(h, Mobj) { const k = W.kits[h.obj]; const g = k.inst.grips[h.gk]; return gripPose(P, h.s, h.obj + ":" + h.gk, g, Mobj); }
  const natural = (s) => ({ w: A.cur.hand[s].w, q: A.cur.hand[s].q });
  function target(s, h, kind) { const m = carryMat(h, 0, kind); if (!m) return Object.assign(natural(s), { curls: h ? gripAt(h, objMat(h.obj)).curls : null, nat: true }); const g = gripAt(h, m); return { w: g.wrist, q: g.handQ, curls: g.curls }; }
  const setArm = (pose, s, w, q, o = {}) => { const k = s === "R" ? 1 : -1, fw = fwdOf(A.cur.yaw), rt = rightOf(A.cur.yaw); pose.arms[s] = { wrist: w, handQ: q, pole: o.pole || V.norm(V.add(V.mul(fw, -0.15), V.add(V.mul(rt, k * 0.5), [0, 0, -0.85]))), free: o.free }; };
  const mixT = (a, b, e) => ({ w: V.lerp(a.w, b.w, e), q: a.q.clone().slerp(b.q, e) });
  const natural0 = (s) => ({ w: A.cur.hand[s].w, q: A.cur.hand[s].q }); const mixT0 = (a, b, e) => ({ w: V.lerp(a.w, b.w, e), q: a.q.clone().slerp(b.q, e), pole: b.pole });
  // resting hands: "thigh" (seated: palms down on the thighs), "desk:<kitId>" (forearms on a table top in front), "lap"
  function restHand(s, kind) { const k = s === "R" ? 1 : -1, yaw = A.cur.yaw, fw = fwdOf(yaw), rt = rightOf(yaw), pv = A.cur.pelvis;
    if (String(kind).startsWith("desk")) { const kid = kind.split(":")[1]; const top = W.kits[kid].inst.anchorWorld("top").at[2]; const w = V.add([pv[0], pv[1], top + 2.2], V.add(V.mul(fw, 0.2 * H), V.mul(rt, k * 0.1 * H)));
      return { w, q: A.handQ(s, V.norm(V.add(fw, V.mul(rt, -k * 0.45))), [0, 0, -1]), pole: V.norm(V.add(V.mul(rt, k), [0, 0, -0.6])) }; }
    const w = V.add(pv, V.add(V.mul(fw, (kind === "lap" ? 0.12 : 0.165) * H), V.add(V.mul(rt, k * (kind === "lap" ? 0.025 : 0.055) * H), [0, 0, 0.045 * H])));
    return { w, q: A.handQ(s, V.norm(V.add(fw, [0, 0, -0.35])), [0, 0, -1]), pole: V.norm(V.add(V.mul(rt, k * 0.6), [0, 0, -0.5])) }; }
  function handsAt(f, pose) {
    const held = A.holds.filter((h) => f >= h.f0 && f < h.f1); const out = [...held];
    const busy = { R: false, L: false };
    // 1. actions in progress
    for (const a of A.acts) { if (f < a.f0 || f > a.f1) continue; const t = clamp((f - a.f0) / a.dur); const s = a.hand; const fn = ACT[a.kind]; if (!fn) { continue; } fn(A, a, t, f, pose, { held, natural, target, gripAt, objMat, setArm, mixT, carryMat }); busy[s] = true; if (a.o.both) busy[s === "R" ? "L" : "R"] = true; }
    // 2. plain holding (no action on that hand): the object at its carry pose
    for (const h of held) { if (busy[h.s]) continue; const tg = target(h.s, h, h.to); if (!tg.nat) setArm(pose, h.s, tg.w, tg.q); if (tg.curls) pose.hands[h.s] = tg.curls; }
    return out; }
  A.holdingAt = (f, obj) => A.holds.find((h) => h.obj === obj && f >= h.f0 && f < h.f1);

  // ---------------------------------------------------------------- face, eyes, mouth, looking, wear
  function faceAt(f) { const cur = A.faces.filter((x) => x.f0 <= f && f < x.f1).pop(); const prev = cur ? A.faces.filter((x) => x.f0 < cur.f0 && f < x.f1 + 30).pop() : null;
    const F = { expr: cur ? cur.expr : (A.opt.lie ? "sleepy" : "neutral") }; if (prev && cur && f - cur.f0 < 8) { F.expr = prev.expr; F.mix = { expr: cur.expr, t: sm((f - cur.f0) / 8) }; }
    // talking: the lips follow the line's text (A.say(f0, f1, { text })) sound by sound; with no text, varied syllables; a loudness
    // envelope W.visemes[id](f) (0..1, e.g. from the voiceover) scales how wide the mouth opens
    const sp = A.says.find((x) => f >= x.f0 - 2 && f <= x.f1 + 3); if (sp) { const env = W.visemes && W.visemes[A.id];
      if (!sp.sched) sp.sched = sp.o.text ? lipSchedule(sp.o.text, sp.f0, sp.f1, { env }) : babbleSchedule(sp.f0, sp.f1, C.seed * 7 + sp.f0, { env });
      const m = sp.sched(f); F.mouth = m; F.vis = m.vis; F.open = m.open; }
    const bl = (f + C.seed * 13) % 110; if (F.expr !== "sleepy" && bl < 4) F.blink = bump(bl / 4); return F; }
  function lookAt(f, pose) { const L = A.looks.filter((x) => f >= x.f0 - 8 && f <= x.f1 + 8).pop(); if (!L) return; const w = L.w * sm((f - L.f0 + 8) / 10) * sm((L.f1 + 8 - f) / 10); if (w <= 0.001) return; pose.look = targetPoint(W, L.target, f); pose.lookW = w; }
  function wearAt(f) { const w = {}; for (const x of A.wearList) if (x.f <= f) Object.assign(w, x.st); if (A.untie != null) { const u = A.untie(f); if (u != null) w.bandage = u >= 1 ? "off" : u <= 0 ? (w.bandage || "on") : { unwrap: u }; } return w; }
  return A;
}
const basisMat = (x, y, z, p) => new THREE.Matrix4().makeBasis(V.v3(V.norm(x)), V.v3(V.norm(y)), V.v3(V.norm(z))).setPosition(p[0], p[1], p[2]);

// any target: actor id (their eyes), kit id (its centre or "kit:anchor"), or a point
export function targetPoint(W, t, f) {
  if (Array.isArray(t)) return t.length === 2 ? [t[0], t[1], 150] : t;
  if (W.actors[t]) { const A = W.actors[t]; if (A.cur && (f == null || A.cur.f === f)) return A.cur.eyes; const bp = A.basePose(f ?? 0); return V.add(bp.root, [0, 0, A.C.M.zHeadC - A.C.M.zHip]); }
  const [kid, an] = String(t).split(":"); if (W.kits[kid]) return an ? W.kits[kid].inst.anchorWorld(an).at : W.kitPos(kid);
  throw new Error("unknown target " + t);
}

// ---------------------------------------------------------------- the hand actions (each sets the arm targets / finger poses for its hand)
// fn(A, a, t 0..1, f, pose, ctx)
const ACT = {};
const env3 = (t, a = 0.25, b = 0.2) => Math.min(sm(t / a), sm((1 - t) / b)); // ease in, hold, ease out
// pickup: reach the grip (0-.45), close the fingers (.45-.55), lift to the carry pose (.55-1). The object is in the hand from .5
ACT.pickup = (A, a, t, f, pose, c) => { const s = a.hand, h = { obj: a.o.obj, s, gk: a.gripKey }; const k = A.W.kits[a.o.obj];
  const M0 = t < 0.5 ? c.objMat(a.o.obj) : (a._M0 || c.objMat(a.o.obj)); if (t < 0.5) a._M0 = M0; const g = c.gripAt(h, M0); const nat = c.natural(s);
  if (t < 0.45) { const e = sm(t / 0.45), m = c.mixT(nat, { w: g.wrist, q: g.handQ }, e); c.setArm(pose, s, m.w, m.q); pose.hands[s] = lerpHand(HP("relaxed"), HP("open"), e); return; }
  if (t < 0.55) { c.setArm(pose, s, g.wrist, g.handQ); pose.hands[s] = lerpHand(HP("open"), g.curls, sm((t - 0.45) / 0.1)); return; }
  const tg = c.target(s, h, a.o.to || "side"), e = sm((t - 0.55) / 0.45); const m = c.mixT({ w: g.wrist, q: g.handQ }, { w: tg.w, q: tg.q }, e); c.setArm(pose, s, m.w, m.q); pose.hands[s] = g.curls; };
// putdown: carry pose -> the place (0-.5), open the fingers (.5-.6), the hand comes back (.6-1)
ACT.putdown = (A, a, t, f, pose, c) => { const s = a.hand, h = { obj: a.o.obj, s, gk: a.gripKey }, W = A.W; const pl = a.target; const pAt = pl.on ? W.anchorAt(pl.on) : { at: pl.at, yaw: 0 };
  const Mt = new THREE.Matrix4().makeRotationZ(-(pAt.yaw + (pl.yaw || 0)) * D2R).setPosition(...pAt.at); const g = c.gripAt(h, Mt); const nat = c.natural(s);
  if (t < 0.5) { const hold = A.holds.find((x) => x.obj === a.o.obj && x.f1 === a.tRel); const from = c.target(s, h, hold ? hold.to : "side"); const m = c.mixT({ w: from.w, q: from.q }, { w: g.wrist, q: g.handQ }, sm(t / 0.5)); c.setArm(pose, s, m.w, m.q); pose.hands[s] = g.curls; return; }
  if (t < 0.6) { c.setArm(pose, s, g.wrist, g.handQ); pose.hands[s] = lerpHand(g.curls, HP("open"), sm((t - 0.5) / 0.1)); return; }
  const e = sm((t - 0.6) / 0.4), m = c.mixT({ w: g.wrist, q: g.handQ }, nat, e); c.setArm(pose, s, m.w, m.q); pose.hands[s] = lerpHand(HP("open"), HP("relaxed"), e); };
// give / receive: the giver holds it out at the midpoint between the two (0-.5), the receiver's hand comes to it, it changes hands at .5
const meet = (A, B, f) => { const a = A.cur.chest, b = B.cur ? B.cur.chest : a; const m = V.lerp(a, b, 0.5); return V.add(m, [0, 0, -0.1 * A.C.M.H]); };
ACT.give = (A, a, t, f, pose, c) => { const s = a.hand, h = { obj: a.o.obj, s, gk: a.gripKey }; const B = A.W.actors[a.o.to]; const p = meet(A, B, f); const yaw = A.cur.yaw;
  const Mm = basisMat(rightOf(yaw), fwdOf(yaw), [0, 0, 1], p); const g = c.gripAt(h, Mm); const nat = c.natural(s); const hold = A.holds.find((x) => x.obj === a.o.obj && x.f1 === a.tRel); const from = hold ? c.target(s, h, hold.to) : nat;
  if (t < 0.5) { const m = c.mixT({ w: from.w, q: from.q }, { w: g.wrist, q: g.handQ }, sm(t / 0.45)); c.setArm(pose, s, m.w, m.q); pose.hands[s] = g.curls; a._Mm = Mm; return; }
  const e = sm((t - 0.5) / 0.5), m = c.mixT({ w: g.wrist, q: g.handQ }, nat, e); c.setArm(pose, s, m.w, m.q); pose.hands[s] = lerpHand(HP("open"), HP("relaxed"), e); };
ACT.receive = (A, a, t, f, pose, c) => { const s = a.hand, h = { obj: a.o.obj, s, gk: a.gripKey }; const G = A.W.actors[a.o.from]; const p = meet(G, A, f); const yaw = G.cur.yaw;
  const Mm = basisMat(rightOf(yaw), fwdOf(yaw), [0, 0, 1], p); const g = c.gripAt(h, Mm); const nat = c.natural(s);
  if (t < 0.5) { const e = sm(clamp((t - 0.15) / 0.35)); const m = c.mixT(nat, { w: g.wrist, q: g.handQ }, e); c.setArm(pose, s, m.w, m.q); pose.hands[s] = lerpHand(HP("relaxed"), HP("open"), e); return; }
  const hold = A.holds.find((x) => x.obj === a.o.obj && x.act === a.give); const tg = c.target(s, h, hold ? hold.to : "chest"); const e = sm((t - 0.5) / 0.5); const m = c.mixT({ w: g.wrist, q: g.handQ }, { w: tg.w, q: tg.q }, e); c.setArm(pose, s, m.w, m.q); pose.hands[s] = g.curls; };
// carried object poses changed by an action (phone to the ear / to the eyes)
const carryTo = (kind) => (A, a, t, f, pose, c) => { const s = a.hand, h = A.holds.find((x) => f >= x.f0 && f < x.f1 && x.s === s); if (!h) return; const from = c.target(s, h, h.to), to = c.target(s, h, kind); const e = env3(t, Math.min(0.4, 14 / a.dur), Math.min(0.4, 14 / a.dur)); const m = c.mixT({ w: from.w, q: from.q }, { w: to.w, q: to.q }, e); c.setArm(pose, s, m.w, m.q); pose.hands[s] = to.curls || from.curls; };
ACT.phoneEar = carryTo("ear"); ACT.phoneLook = carryTo("look");
// pour: the held bottle goes over the target, tips over (mouth down), pours, comes back up
ACT.pour = (A, a, t, f, pose, c) => { const s = a.hand, h = A.holds.find((x) => f >= x.f0 && f < x.f1 && x.s === s); if (!h) return; const tg = a.o.target, hgt = a.o.height ?? 45; const from = c.target(s, h, h.to);
  const tip = 125 * env3(t, 0.3, 0.2); const yaw = A.cur.yaw, rt = rightOf(yaw), fw = V.norm(V.sub([tg[0], tg[1], 0], [A.cur.pelvis[0], A.cur.pelvis[1], 0]));
  const axis = V.norm(V.cross([0, 0, 1], fw)); const q = new THREE.Quaternion().setFromAxisAngle(V.v3(axis), tip * D2R); const up = V.v3([0, 0, 1]).applyQuaternion(q), fx = V.v3(V.cross(fw, [0, 0, 1])).applyQuaternion(q);
  const p = V.add(tg, [0, 0, hgt]); const mouth = V.add(p, V.mul(V.arr(up), 26)); const base = V.sub(p, V.mul(V.arr(up), 0)); const Mb = basisMat(V.arr(fx), V.cross(V.arr(up), V.arr(fx)), V.arr(up), V.sub(base, V.mul(V.sub(mouth, p), 0.55)));
  const g = c.gripAt(h, Mb); const e = env3(t, 0.3, 0.2); const m = c.mixT({ w: from.w, q: from.q }, { w: g.wrist, q: g.handQ }, e); c.setArm(pose, s, m.w, m.q); pose.hands[s] = g.curls; };
// knock: a fist taps a surface `count` times (o.at = the point, o.per = frames per knock)
ACT.knock = (A, a, t, f, pose, c) => { const s = a.hand, M = A.C.M, H = M.H; const p = a.o.at; const n = V.norm([A.cur.chest[0] - p[0], A.cur.chest[1] - p[1], 0]); const nat = c.natural(s);
  const fing = V.norm(V.add([0, 0, 1], V.mul(n, -0.4))); const q = A.handQ(s, fing, V.mul(rightOf(A.cur.yaw), s === "R" ? -1 : 1)); const per = a.o.per || 8, count = a.o.count || 3, k0 = 0.3, k1 = k0 + (count * per) / a.dur;
  let d = 0.07 * H; if (t > k0 && t < k1) { const u = ((t - k0) * a.dur) % per / per; d = 0.035 * H + 0.06 * H * (u < 0.35 ? 1 - u / 0.35 : sm((u - 0.35) / 0.65)); }
  const w = V.add(p, V.add(V.mul(n, d), [0, 0, -0.04 * H])); const e = env3(t, k0, 0.25); const m = c.mixT(nat, { w, q }, e); c.setArm(pose, s, m.w, m.q); pose.hands[s] = lerpHand(HP("relaxed"), HP("fist"), e);
  if (!a._cued && t > k0) { a._cued = true; } };
// push / reach / touch: a flat palm onto a point (o.at, or o.kit + o.anchor; o.follow: the point moves with a door leaf)
ACT.push = ACT.reach = (A, a, t, f, pose, c) => { const s = a.hand, H = A.C.M.H, W = A.W; let p = a.o.at; if (a.o.kit) { const k = W.kits[a.o.kit]; p = a.o.pivot ? k.inst.pointWorld(a.o.point, a.o.pivot) : k.inst.anchorWorld(a.o.anchor).at; }
  const n = V.norm([A.cur.chest[0] - p[0], A.cur.chest[1] - p[1], 0]); const q = A.handQ(s, [0, 0, 1], V.mul(n, -1)); const w = V.add(p, V.add(V.mul(n, 0.018 * H), [0, 0, -0.05 * H])); const e = env3(t, 0.35, 0.3);
  const m = c.mixT(c.natural(s), { w, q }, e); c.setArm(pose, s, m.w, m.q); pose.hands[s] = lerpHand(HP("relaxed"), HP(a.o.pose || "flat"), e); };
// pump: the hand rides the hand pump's handle (the pump's state 'handle' swings -1..1 at `rate` strokes per second)
ACT.pump = (A, a, t, f, pose, c) => { const s = a.hand, k = A.W.kits[a.o.obj], g = k.inst.grips[a.o.grip || "handle"]; const pv = g.pivot ? k.inst.pivots[g.pivot] : k.inst.group; pv.updateMatrixWorld(true);
  const gp = gripPose(A.P, s, a.o.obj + ":pump", g, pv.matrixWorld.clone().multiply(new THREE.Matrix4())); const e = env3(t, 0.15, 0.12); const m = c.mixT(c.natural(s), { w: gp.wrist, q: gp.handQ }, e); c.setArm(pose, s, m.w, m.q); pose.hands[s] = gp.curls; };
// gestures
ACT.wave = (A, a, t, f, pose, c) => { const s = a.hand, k = s === "R" ? 1 : -1, e = env3(t, 0.2, 0.2); const w = Math.sin(f * 0.5) * 18; pose.arms[s] = { fk: { fwd: 20 * e, side: (10 + 60 * e) + w * e, elbow: 20 + 100 * e, free: true } }; pose.hands[s] = lerpHand(HP("relaxed"), HP("open"), e); };
ACT.point = (A, a, t, f, pose, c) => { const s = a.hand, H = A.C.M.H, p = targetPoint(A.W, a.o.at, f), sh = A.cur.sh[s]; const d = V.norm(V.sub(p, sh)); const w = V.add(sh, V.mul(d, (A.C.M.upArm + A.C.M.foreArm) * 0.94)); const q = A.handQ(s, d, V.norm(V.cross(d, [0, 0, s === "R" ? 1 : -1]))); const e = env3(t, 0.25, 0.25); const m = c.mixT(c.natural(s), { w, q }, e); c.setArm(pose, s, m.w, m.q); pose.hands[s] = lerpHand(HP("relaxed"), HP("point"), e); };
ACT.namaste = (A, a, t, f, pose, c) => { const H = A.C.M.H, fw = fwdOf(A.cur.yaw), e = env3(t, 0.3, 0.25); for (const s of ["R", "L"]) { const k = s === "R" ? 1 : -1; const w = V.add(A.cur.chest, V.add(V.mul(fw, 0.09 * H), V.add(V.mul(rightOf(A.cur.yaw), k * 0.012 * H), [0, 0, -0.05 * H]))); const q = A.handQ(s, [0, 0, 1], V.mul(rightOf(A.cur.yaw), -k)); const m = c.mixT(c.natural(s), { w, q }, e); c.setArm(pose, s, m.w, m.q); pose.hands[s] = lerpHand(HP("relaxed"), HP("flat"), e); } a.o.both = true; };
ACT.handsHips = (A, a, t, f, pose, c) => { const e = env3(t, 0.25, 0.25); for (const s of ["R", "L"]) pose.arms[s] = { fk: { fwd: -10 * e + 4, side: 10 + 30 * e, elbow: 14 + 90 * e } }; a.o.both = true; };
ACT.armsCrossed = (A, a, t, f, pose, c) => { const e = env3(t, 0.25, 0.25), H = A.C.M.H, fw = fwdOf(A.cur.yaw), rt = rightOf(A.cur.yaw); for (const s of ["R", "L"]) { const k = s === "R" ? 1 : -1; const w = V.add(A.cur.chest, V.add(V.mul(fw, 0.11 * H), V.add(V.mul(rt, -k * 0.07 * H), [0, 0, -0.07 * H + (k > 0 ? 0.015 * H : 0)]))); const q = A.handQ(s, V.mul(rt, -k), V.mul(fw, -1)); const m = c.mixT(c.natural(s), { w, q }, e); c.setArm(pose, s, m.w, m.q); pose.hands[s] = "relaxed"; } a.o.both = true; };
ACT.shield = (A, a, t, f, pose, c) => { const e = env3(t, 0.15, 0.3), H = A.C.M.H, fw = fwdOf(A.cur.yaw), rt = rightOf(A.cur.yaw); for (const s of ["R", "L"]) { const k = s === "R" ? 1 : -1; const w = V.add(A.cur.head, V.add(V.mul(fw, 0.14 * H), V.add(V.mul(rt, k * 0.05 * H), [0, 0, -0.02 * H]))); const q = A.handQ(s, [0, 0, 1], fw); const m = c.mixT(c.natural(s), { w, q }, e); c.setArm(pose, s, m.w, m.q); pose.hands[s] = lerpHand(HP("relaxed"), HP("open"), e); } a.o.both = true; };
ACT.scratch = (A, a, t, f, pose, c) => { const s = a.hand, H = A.C.M.H, e = env3(t, 0.3, 0.3); const w = V.add(A.cur.head, V.add([0, 0, A.C.M.rH * 0.5 + Math.sin(f * 0.9) * 1.5], V.mul(rightOf(A.cur.yaw), (s === "R" ? 1 : -1) * A.C.M.rH * 0.7))); const q = A.handQ(s, V.mul(rightOf(A.cur.yaw), s === "R" ? -1 : 1), [0, 0, -1]); const m = c.mixT(c.natural(s), { w: V.add(w, [0, 0, 0.03 * H]), q }, e); c.setArm(pose, s, m.w, m.q); pose.hands[s] = lerpHand(HP("relaxed"), HP("relaxed"), e); };
// untie: both hands to the back of the head, the knot comes undone, the right hand unwinds the bandage turn by turn
ACT.untie = (A, a, t, f, pose, c) => { const H = A.C.M.H, r = A.C.M.rH, fw = fwdOf(A.cur.yaw), rt = rightOf(A.cur.yaw), hd = A.cur.head; const e = env3(t, 0.22, 0.18);
  A.untie = A.untie || ((ff) => { const aa = A.acts.find((x) => x.kind === "untie" && ff >= x.f0); if (!aa) return null; const tt = clamp((ff - aa.f0) / aa.dur); return clamp((tt - 0.3) / 0.55); });
  const u = clamp((t - 0.3) / 0.55); for (const s of ["R", "L"]) { const k = s === "R" ? 1 : -1; let w = V.add(hd, V.add(V.mul(fw, -r * 1.05), V.add(V.mul(rt, k * r * 0.5), [0, 0, r * 0.15])));
    if (s === "R" && u > 0 && u < 1) { const ang = u * Math.PI * 6; w = V.add(hd, V.add(V.mul(fw, Math.cos(ang) * r * 1.25 - r * 0.2), V.add(V.mul(rt, Math.sin(ang) * r * 1.25 + r * 0.6), [0, 0, r * 0.25]))); }
    const q = A.handQ(s, V.norm(V.add(fw, [0, 0, 0.5])), V.mul(V.norm(V.sub(hd, w)), 1)); const m = c.mixT(c.natural(s), { w, q }, e); c.setArm(pose, s, m.w, m.q); pose.hands[s] = lerpHand(HP("relaxed"), HP("pinch") || HP("relaxed"), e); if (s === "R") pose.bandageHand = V.add(m.w, V.mul(V.arr(new THREE.Vector3(...HF_A(A, "R")).applyQuaternion(m.q)), 0.05 * A.C.M.H)); }
  a.o.both = true; };
const HF_A = (A, s) => handRestFrame(A.P.skel.rest, s).a;
ACT.backOfHead = ACT.untie;
// pull: both hands on a rope / handle at o.at, the body leans back and pulls in jerks
ACT.pull = (A, a, t, f, pose, c) => { const H = A.C.M.H, p = a.o.at, e = env3(t, 0.2, 0.2), jerk = 0.5 + 0.5 * Math.sin(f * 0.35); const d = V.norm([A.cur.chest[0] - p[0], A.cur.chest[1] - p[1], 0]);
  for (const s of ["R", "L"]) { const k = s === "R" ? 1 : -1; const w = V.add(p, V.add(V.mul(d, 0.02 * H + jerk * 0.03 * H * e), V.mul(rightOf(A.cur.yaw), k * 0.04 * H))); const q = A.handQ(s, V.mul(d, -1), [0, 0, -1]); const m = c.mixT(c.natural(s), { w, q }, e); c.setArm(pose, s, m.w, m.q); pose.hands[s] = lerpHand(HP("relaxed"), HP("fist"), e); }
  pose.spine = Object.assign({}, pose.spine, { pitch: (pose.spine?.pitch || 0) - 14 * e * jerk }); a.o.both = true; };
// throw: wind up behind the shoulder (0-.4), whip forward and release at .55, follow through
ACT.throw = (A, a, t, f, pose, c) => { const s = a.hand, H = A.C.M.H, sh = A.cur.sh[s], fw = V.norm(V.sub([a.flyTo[0], a.flyTo[1], 0], [sh[0], sh[1], 0])), up = [0, 0, 1];
  const back = V.add(sh, V.add(V.mul(fw, -0.2 * H), V.add([0, 0, 0.12 * H], V.mul(rightOf(A.cur.yaw), (s === "R" ? 1 : -1) * 0.08 * H)))), front = V.add(sh, V.add(V.mul(fw, 0.3 * H), [0, 0, -0.02 * H])), low = V.add(sh, V.add(V.mul(fw, 0.18 * H), [0, 0, -0.3 * H]));
  let w; if (t < 0.4) w = V.lerp(c.natural(s).w, back, sm(t / 0.4)); else if (t < 0.6) w = V.lerp(back, front, sm((t - 0.4) / 0.2)); else w = V.lerp(front, low, sm((t - 0.6) / 0.4));
  const q = A.handQ(s, V.norm(V.add(fw, up)), V.mul(fw, -1)); c.setArm(pose, s, w, q); pose.hands[s] = t < 0.55 ? (c.held.find((h) => h.s === s) ? c.gripAt(c.held.find((h) => h.s === s), c.objMat(a.o.obj)).curls : "fist") : "open";
  pose.spine = Object.assign({}, pose.spine, { twist: (s === "R" ? -1 : 1) * 25 * (t < 0.4 ? sm(t / 0.4) : 1 - sm((t - 0.4) / 0.3)), pitch: (pose.spine?.pitch || 0) + 12 * bump(clamp((t - 0.35) / 0.5)) }); };
export { ACT };
