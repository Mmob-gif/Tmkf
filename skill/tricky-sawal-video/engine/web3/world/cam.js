// cam.js - real camera work on a WORLD: shot sizes, angles, over-the-shoulder, inserts, two-shots, follows, moves, and the
// film's shot list. A shot only LOOKS at the world at a frame; it never changes it.
//
//   SHOT({ a, b, world: W, name, cam: (f, t, W) => spec | spec, dof: { focus: actorId | kitId | [x,y,z], far: 6, near: 6 },
//          subject: actorId (QA: must be in frame), line: [idA, idB] (QA: the 180-degree line is not crossed), grade, fade })
//   spec = { pos, look, mm (35 mm-equivalent focal length: 18 wide ... 85 portrait ... 135 tele), roll }
//
// SIZES: ECU eyes / mouth · CU head + neck · MCU head to mid chest · MS head to waist · MLS head to knees · FS the whole body ·
//        WS the person small in the place · EWS the place, people tiny
// ANGLE: where the camera stands round the subject, degrees from where they face (0 front, 30 front 3/4 from their right,
//        90 profile from their right, 180 behind, -30 from their left). HEIGHT: "eye" | "high" | "low" | "ground" | cm.
import * as THREE from "three";
import { V, D2R, clamp, lerp, eio, sm, fwdOf, rightOf, yawTo } from "../core/util.js";
import { targetPoint } from "./world.js";

export const SHOTS = [];
const SIZES = { ECU: 0.1, CU: 0.21, MCU: 0.34, MS: 0.52, MLS: 0.78, FS: 1.16, WS: 2.6, EWS: 7 };
export const fovOf = (mm) => 2 * Math.atan(12 / mm) / D2R; // vertical fov of a 36x24 frame (16:9 crop keeps the height)
export function SHOT(o) { const s = Object.assign({ name: "s" + (SHOTS.length + 1) }, o); SHOTS.push(s); SHOTS.sort((a, b) => a.a - b.a); return s; }
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || null;

// a smoothed actor frame for cameras (a following camera does not bob with every step)
export function anchor(W, id, f) { const A = W.actors[id]; if (!A) throw new Error("camera: no actor " + id); const M = A.C.M, H = M.H;
  let acc = [0, 0, 0], n = 0; for (let k = -6; k <= 6; k += 3) { const b = A.basePose(f + k); acc = V.add(acc, b.root); n++; } acc = V.mul(acc, 1 / n);
  const cur = A.cur && A.cur.f === f ? A.cur : null; const rootNow = A.basePose(f).root; const dz = cur ? cur.head[2] - rootNow[2] : M.zHeadC - M.zHip;
  const yaw = cur ? cur.yaw : A.basePose(f).yaw || 0; const head = cur ? V.add(cur.head, V.sub(acc, rootNow)) : V.add(acc, [0, 0, dz]);
  return { root: acc, head, eyes: V.add(head, [0, 0, M.rH * 0.12]), top: V.add(head, [0, 0, M.rH * 1.15]), chest: cur ? V.add(cur.chest, V.sub(acc, rootNow)) : V.add(acc, [0, 0, (M.zChest - M.zHip)]), yaw, H, M, lying: !!A.basePose(f).lying };
}
export const CAM = {
  fixed: (pos, look, mm = 35) => ({ pos, look, mm }),
  // ease from spec a to spec b over frames 0..dur of the shot (t = frames into the shot)
  move: (a, b, t, dur, ease = eio) => { const e = ease(clamp(t / dur)); return { pos: V.lerp(a.pos, b.pos, e), look: V.lerp(a.look, b.look, e), mm: lerp(a.mm || 35, b.mm || 35, e), roll: lerp(a.roll || 0, b.roll || 0, e) }; },
  // orbit a point: yaw = bearing from the centre to the camera
  around: (c, yaw, dist, height, mm = 35, lookZ) => ({ pos: [c[0] + fwdOf(yaw)[0] * dist, c[1] + fwdOf(yaw)[1] * dist, height], look: [c[0], c[1], lookZ ?? c[2]], mm }),
  // one person at a shot size, from an angle round them
  single(W, f, id, o = {}) { const A = anchor(W, id, f), size = o.size || "MS", mm = o.mm || ({ ECU: 85, CU: 70, MCU: 55, MS: 45, MLS: 35, FS: 32, WS: 28, EWS: 24 })[size];
    const span = SIZES[size] * A.H, top = A.top[2] + A.H * (size === "CU" || size === "ECU" ? 0.03 : 0.07), zc = top - span / 2; const d = span / (2 * Math.tan(fovOf(mm) * D2R / 2)) * (o.fit ?? 1);
    const yawC = (A.yaw + (o.angle ?? 20)), dir = fwdOf(yawC); const hz = o.height === "high" ? zc + d * 0.35 : o.height === "low" ? zc - d * 0.22 : o.height === "ground" ? 25 : typeof o.height === "number" ? o.height : Math.max(zc, A.eyes[2] - span * 0.15);
    const c = [A.head[0], A.head[1], zc]; if (A.lying) { c[0] = A.chest[0]; c[1] = A.chest[1]; }
    const pos = [c[0] + dir[0] * d, c[1] + dir[1] * d, hz]; const look = [c[0] + (o.shift || 0) * rightOf(yawC + 180)[0] * span, c[1] + (o.shift || 0) * rightOf(yawC + 180)[1] * span, zc - (o.headroom || 0) * span];
    return { pos, look, mm }; },
  // over the shoulder of `from`, looking at `to` (side: R | L | auto = the side away from the line's other end)
  ots(W, f, from, to, o = {}) { const a = anchor(W, from, f), b = anchor(W, to, f), size = o.size || "MCU", mm = o.mm || 45; const d0 = V.dist2(a.head, b.head);
    const dir = V.norm([b.head[0] - a.head[0], b.head[1] - a.head[1], 0]), r = [dir[1], -dir[0], 0]; const k = o.side === "L" ? -1 : 1;
    const pos = V.add(a.head, V.add(V.mul(dir, -0.26 * a.H), V.add(V.mul(r, k * 0.17 * a.H), [0, 0, 0.03 * a.H])));
    const span = SIZES[size] * b.H, look = V.add(b.head, [0, 0, -span * 0.22]); const need = span / (2 * Math.tan(fovOf(mm) * D2R / 2)); return { pos, look, mm: mm * Math.max(0.6, (d0 + 0.26 * a.H) / need) * (o.fit ?? 1) }; },
  // two people in one frame, from the side of their line
  two(W, f, ia, ib, o = {}) { const a = anchor(W, ia, f), b = anchor(W, ib, f), mid = V.lerp(a.chest, b.chest, 0.5), sep = V.dist2(a.head, b.head) + 0.6 * a.H; const mm = o.mm || 32;
    const dir = V.norm([b.head[0] - a.head[0], b.head[1] - a.head[1], 0]), r = [dir[1], -dir[0], 0]; const k = o.side === "L" ? -1 : 1; const d = sep / (2 * Math.tan(fovOf(mm) * D2R / 2) * 16 / 9) * 1.15;
    const rot = (o.angle || 0) * D2R, v = V.add(V.mul(r, k * Math.cos(rot)), V.mul(dir, Math.sin(rot))); return { pos: V.add(mid, V.add(V.mul(v, d), [0, 0, o.h ?? 8])), look: mid, mm }; },
  // an object fills the frame (fill = % of frame height it takes)
  insert(W, f, id, o = {}) { const k = W.kits[id]; const g = k.inst.group; g.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(g); const c = bb.getCenter(new THREE.Vector3()), s = bb.getSize(new THREE.Vector3());
    const mm = o.mm || 60, size = Math.max(s.x, s.y, s.z) / ((o.fill ?? 50) / 100); const d = size / (2 * Math.tan(fovOf(mm) * D2R / 2)); const yaw = o.yaw ?? 200, el = (o.elev ?? 30) * D2R, dir = fwdOf(yaw);
    return { pos: [c.x + dir[0] * d * Math.cos(el), c.y + dir[1] * d * Math.cos(el), c.z + d * Math.sin(el)], look: [c.x, c.y, c.z], mm }; },
  // follow behind / beside a walking person (angle round them, dist cm, height cm)
  follow(W, f, id, o = {}) { const A = anchor(W, id, f), yaw = A.yaw + (o.angle ?? 160), d = o.dist ?? 420, dir = fwdOf(yaw); return { pos: [A.root[0] + dir[0] * d, A.root[1] + dir[1] * d, A.root[2] + (o.height ?? 60)], look: V.add(A.chest, V.mul(fwdOf(A.yaw), o.lead ?? 120)), mm: o.mm || 32 }; },
  // a point of view from a person's eyes toward a target
  pov(W, f, id, target, o = {}) { const A = anchor(W, id, f); return { pos: V.add(A.eyes, V.mul(fwdOf(A.yaw), 6)), look: targetPoint(W, target, f), mm: o.mm || 32 }; },
  // a little hand-held drift on any spec
  hand(spec, f, amt = 1) { const n = (k) => Math.sin(f * 0.07 * k + k) * 0.6 + Math.sin(f * 0.031 * k + 2 * k) * 0.4; return Object.assign({}, spec, { pos: V.add(spec.pos, V.mul([n(1), n(2), n(3)], amt * 1.2)), look: V.add(spec.look, V.mul([n(4), n(5), n(6)], amt * 1.5)) }); },
};
// apply a spec to a THREE camera
export function aimCamera(cam, spec, aspect) { cam.up.set(0, 0, 1); cam.position.set(...spec.pos); cam.lookAt(...spec.look); if (spec.roll) cam.rotateZ(spec.roll * D2R);
  cam.fov = fovOf(spec.mm || 35); cam.aspect = aspect; const far = spec.far || 400000; cam.near = spec.near || clamp(V.dist(spec.pos, spec.look) * 0.02, 2, 40); cam.far = far; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); }
// the focus distance of a dof spec
export function focusDist(W, cam, dof, f) { if (!dof) return null; const p = typeof dof.focus === "number" ? null : targetPoint(W, dof.focus, f); const d = p ? cam.position.distanceTo(new THREE.Vector3(...p)) : dof.focus; return { focus: d, far: dof.far ?? dof.px ?? 6, near: dof.near ?? dof.far ?? dof.px ?? 6 }; }
