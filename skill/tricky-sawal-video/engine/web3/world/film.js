// film.js - runs a story: for a frame, find its shot, update that shot's world to the frame, aim the camera, draw.
// Exposes the page API the tools use: window.renderFrame(f) -> jpeg data URL, window.runQA(frames) -> report,
// window.exportCues() -> sound cue list, window.TOTAL. Captions / overlays: shot.ui(ctx2d, f, t).
//
// QA (every frame, or the frames asked for) - errors stop a render, warnings are read by a person:
//   ground   a standing foot under the ground (sunk) or a stance foot hanging above it; a floor kit floating / sunk
//   collide  a hand, a foot or the pelvis inside a kit collider (the seat a person sits on, the bed they lie on, the object
//            in the hand and the surface a hand is pressing are allowed)
//   frame    the shot's subject is out of frame or hidden behind something
//   line     a shot crosses the 180-degree line of a conversation
//   story    notes from the world (an object put down that was never picked up, ...)
import * as THREE from "three";
import { initRenderer, draw, CFG, jpeg } from "../core/render.js";
import { V, D2R, clamp } from "../core/util.js";
import { insideCollider } from "../kits/kit.js";
import { SHOTS, shotAt, aimCamera, focusDist, anchor } from "./cam.js";
import { WORLDS } from "./world.js";

export function FILM(o = {}) {
  initRenderer(); const cam = new THREE.PerspectiveCamera(35, CFG.W / CFG.H, 5, 400000);
  const total = o.total || Math.max(...SHOTS.map((s) => s.b)) + 1; window.TOTAL = total;
  const specOf = (s, f) => (typeof s.cam === "function" ? s.cam(f, f - s.a, s.world) : s.cam);
  window.renderFrame = (f) => { const s = shotAt(f); if (!s) throw new Error("no shot at frame " + f); const W = s.world; W.update(f);
    const spec = specOf(s, f); aimCamera(cam, spec, CFG.W / CFG.H); const fd = focusDist(W, cam, s.dof, f);
    if (s._shR == null) s._shR = s.shadowR || clamp(cam.position.distanceTo(new THREE.Vector3(...spec.look)) * 1.1, 400, 6000); // one shadow box per shot
    W.env.fitShadow(spec.shadowAt || spec.look, s._shR);
    for (const h of s.hide || []) if (W.actors[h]) W.actors[h].P.group.visible = false;
    const out = draw(W.scene, cam, { ink: true, dof: fd, grade: s.grade || W.o.grade, f });
    for (const h of s.hide || []) if (W.actors[h]) W.actors[h].P.group.visible = true;
    if (s.fade) { const t = f - s.a, u = s.b - f; const a = Math.max(s.fade.in ? 1 - t / s.fade.in : 0, s.fade.out ? 1 - u / s.fade.out : 0); if (a > 0) { out.fillStyle = `rgba(0,0,0,${clamp(a)})`; out.fillRect(0, 0, CFG.W, CFG.H); } }
    if (s.ui) s.ui(out, f, f - s.a); if (o.ui) o.ui(out, f, s); return jpeg(); };
  window.exportCues = () => autoCues().filter((c) => { const s = shotAt(c.f); return !c.world || (s && s.world.id === c.world); }).sort((a, b) => a.f - b.f);
  window.runQA = (frames) => runQA(frames || [...Array(total).keys()], cam);
  // flicker test: for frames whose camera does not move into the next frame, draw both frames with every person hidden and
  // count the pixels that change. A still world must give a still picture; what changes (and is not a moving object) flickers.
  window.flickerTest = (frames) => { const rep = []; const grab = (f) => { const s = shotAt(f), W = s.world; W.update(f); const spec = specOf(s, f); aimCamera(cam, spec, CFG.W / CFG.H);
      if (s._shR == null) s._shR = s.shadowR || clamp(cam.position.distanceTo(new THREE.Vector3(...spec.look)) * 1.1, 400, 6000); W.env.fitShadow(spec.shadowAt || spec.look, s._shR);
      for (const A of W.alist) A.P.group.visible = false; const o = draw(W.scene, cam, { ink: true, dof: focusDist(W, cam, s.dof, f), grade: s.grade || W.o.grade, f });
      for (const A of W.alist) A.P.group.visible = true; return { px: o.getImageData(0, 0, CFG.W, CFG.H).data, spec: JSON.stringify([spec.pos, spec.look, spec.mm]) }; };
    for (const f of frames) { const s = shotAt(f); if (!s || shotAt(f + 1) !== s) continue; const a = grab(f), b = grab(f + 1); if (a.spec !== b.spec) continue;
      let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let i = 0; i < a.px.length; i += 4) { const d = Math.abs(a.px[i] - b.px[i]) + Math.abs(a.px[i + 1] - b.px[i + 1]) + Math.abs(a.px[i + 2] - b.px[i + 2]);
        if (d > 30) { n++; const x = (i / 4) % CFG.W, y = Math.floor(i / 4 / CFG.W); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } }
      rep.push({ f, shot: s.name, changed: n, box: n ? [x0, y0, x1, y1] : null }); }
    return rep; };
  window.ready = true;
  return { cam, total };
}

// ---------------------------------------------------------------- QA
function runQA(frames, cam) {
  const errors = [], warnings = [], seen = new Set(); const push = (arr, key, msg) => { if (seen.has(key)) return; seen.add(key); arr.push(msg); };
  for (const W of Object.values(WORLDS)) for (const n of W.notes) warnings.push("story: " + n);
  for (const f of frames) { const s = shotAt(f); if (!s) { errors.push(`f${f}: no shot`); continue; } const W = s.world; W.update(f);
    // colliders of every kit at this frame (moving parts included)
    const cols = W.klist.flatMap((k) => k.inst.worldColliders().map((c) => Object.assign(c, { kit: k.id })));
    for (const A of W.alist) { const P = A.P, M = A.C.M, bp = A.bp; const ok = new Set();
      if (bp.seated) { const st = A.stateAt(f); const seat = st.seat || (st.end && st.end.seat); if (seat) ok.add(seat.kit); } if (bp.lying) { const st = A.stateAt(f); const bed = (st.bed || (st.end && st.end.bed)); if (A.opt.lie) ok.add(A.opt.lie.on); for (const x of A.segs) if (x.lie) ok.add(x.lie.on); }
      for (const h of A.holds) if (f >= h.f0 - 30 && f < h.f1 + 30) ok.add(h.obj);
      for (const a of A.acts) if (f >= a.f0 && f <= a.f1) { if (a.o.kit) ok.add(a.o.kit); if (a.o.obj) { ok.add(a.o.obj); const kk = W.kits[a.o.obj]; for (const t of kk ? kk.track : []) if (t.place.on) ok.add(t.place.on[0]); if (a.o.on) ok.add(a.o.on[0]); } if (a.o.touch) for (const t of [].concat(a.o.touch)) ok.add(t); }
      // feet vs ground (stance feet only: a foot in the air during a step is fine)
      if (!bp.lying && !bp.seated) for (const sd of ["R", "L"]) { const L = bp.legs && bp.legs[sd]; if (!L || !L.ankle) continue; const g = W.groundAt(L.ankle[0], L.ankle[1]); const sole = L.ankle[2] - M.zAnkle;
        if (sole < g - 3) push(errors, `${W.id}:${A.id}:sink:${sd}:${Math.floor(f / 15)}`, `f${f} ${A.id}: ${sd} foot ${(g - sole).toFixed(1)} cm under the ground`); }
      // hands / feet / pelvis inside kits
      const pts = [["hand R", A.cur.hand.R.w], ["hand L", A.cur.hand.L.w], ["pelvis", A.cur.pelvis]]; if (bp.legs) for (const sd of ["R", "L"]) if (bp.legs[sd] && bp.legs[sd].ankle) pts.push(["foot " + sd, bp.legs[sd].ankle]);
      for (const [nm, p] of pts) for (const c of cols) { if (ok.has(c.kit)) continue; const d = insideCollider(p, c, -1.5); if (d > 0) push(errors, `${W.id}:${A.id}:${nm}:${c.kit}:${Math.floor(f / 30)}`, `f${f} ${A.id}: ${nm} is ${d.toFixed(1)} cm inside ${c.kit}${c.name ? " (" + c.name + ")" : ""}`); } }
    // kits on the floor: not floating, not sunk (held / sliding / wall / hang kits skipped)
    if (f === frames[0] || f % 60 === 0) for (const k of W.klist) { const pl = k.inst.def.place; if (pl !== "floor" || k.opt.at?.[2] != null || k.opt.on) continue; const held = k.track.filter((t) => t.f <= f).pop(); if (held && (held.place.hand || held.place.fly)) continue;
      const p = new THREE.Vector3().setFromMatrixPosition(k.inst.group.matrixWorld); const g = k.inst.walk ? W.baseZ(p.x, p.y) : W.groundUnder(p.x, p.y, 10); if (Math.abs(p.z - g) > (k.inst.walk ? 6 : 2.5)) push(warnings, `${W.id}:${k.id}:float`, `f${f} ${k.id} stands ${(p.z - g).toFixed(1)} cm ${p.z > g ? "above" : "below"} the ground under it`); }
    // the subject in frame and not hidden
    if (s.subject) { const spec = typeof s.cam === "function" ? s.cam(f, f - s.a, W) : s.cam; aimCamera(cam, spec, 16 / 9); const a = anchor(W, s.subject, f); const v = new THREE.Vector3(...a.head).project(cam);
      if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || v.z > 1) push(warnings, `frame:${s.name}:${Math.floor(f / 30)}`, `f${f} shot "${s.name}": ${s.subject}'s head is out of frame`); }
    // the 180-degree line: the camera stays on one side of the line between the two people for the whole conversation
    if (s.line) { const spec = typeof s.cam === "function" ? s.cam(f, f - s.a, W) : s.cam; const [ia, ib] = s.line, a = anchor(W, ia, f).head, b = anchor(W, ib, f).head; const side = Math.sign((b[0] - a[0]) * (spec.pos[1] - a[1]) - (b[1] - a[1]) * (spec.pos[0] - a[0]));
      const key = "line:" + s.line.join("-"); W._line = W._line || {}; if (W._line[key] == null) W._line[key] = { side, shot: s.name }; else if (side !== W._line[key].side && !s.cross) push(warnings, `line:${s.name}`, `shot "${s.name}" crosses the 180-degree line of ${s.line.join(" / ")} (set in "${W._line[key].shot}")`); } }
  return { errors, warnings, frames: frames.length };
}

// ---------------------------------------------------------------- sound cues: the world's explicit cues + what the picture implies
// foot plants (bare feet soft; dirt outdoors), sitting down / standing up (chair), pickups and putdowns, knocks, pours,
// phone rings. A cue belongs to its world: it only sounds while a shot of that world is on screen.
function autoCues() { const out = [];
  for (const W of Object.values(WORLDS)) { const outdoor = !!W.terrain;
    for (const c of W.cues) { const m = { ring: "phone_ring", dawn: "birds" }[c.name]; const x = Object.assign({ world: W.id }, c, m ? { name: m } : {});
      if (c.name === "pour") Object.assign(x, { name: "pour_start", until: c.f + Math.round((c.dur || 2) * 30) }); out.push(x); }
    for (const A of Object.values(W.actors)) { if (!A.compiled) A.compile(); const bare = (A.C.outfit || []).some((g) => g.kind === "bare");
      for (const ph of A.phases || []) {
        if (ph.kind === "walk" && ph.g && ph.g.prints) for (const pr of ph.g.prints) out.push({ world: W.id, f: Math.round(pr.f), name: "step", soft: bare, surface: outdoor ? "dirt" : "floor", who: A.id });
        if (ph.kind === "sit" || ph.kind === "stand") out.push({ world: W.id, f: Math.round(ph.f0 + (ph.f1 - ph.f0) * 0.7), name: "chair", who: A.id }); }
      for (const a of A.acts || []) { if (a.kind === "pickup") out.push({ world: W.id, f: Math.round(a.f0 + a.dur * 0.5), name: "pickup_" + (a.o.obj || "x"), who: A.id });
        if (a.kind === "putdown") out.push({ world: W.id, f: Math.round(a.f0 + a.dur * 0.6), name: "putdown_" + (a.o.obj || "x"), who: A.id });
        if (a.kind === "untie") out.push({ world: W.id, f: Math.round(a.f0 + a.dur * 0.4), name: "cloth", dur: a.dur / 60, who: A.id }); } } }
  return out; }

