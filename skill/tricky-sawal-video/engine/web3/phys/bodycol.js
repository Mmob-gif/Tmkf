// bodycol.js - the shape of a posed person as a collider for ropes, beads, tubes, cloth and hair: the torso (its real
// super-elliptic sections, following the pelvis / spine / chest / neck bones), the head (ellipsoid), arms and legs (capsules),
// all grown by what the person wears (clothes thickness). collide(p, r) pushes a point of radius r out to the surface.
//
//   const col = bodyCollider(P, { pad: 0.2 })   // after P.pose(...) for the frame
//   p = col.push(p, r)                          // world point out of the body (and its clothes)
//   col.inside(p, r) -> depth (cm, > 0 inside)
import * as THREE from "three";
import { V, D2R, clamp } from "../core/util.js";
import { torsoAt, torsoPoint, armRadius, legRadius } from "../char/body.js";

const _v = new THREE.Vector3();
export function bodyCollider(P, o = {}) {
  const { skel, M } = P, H = M.H, B = skel.bones, rest = skel.rest, pad = o.pad ?? 0.15;
  const ease = o.ease ?? (P.neckEase || 0) * 0.9 + 0.2, sleeve = o.sleeve ?? (P.sleeveEase ?? (P.neckEase || 0) * 0.7), legE = (P.legOuter || 0) + 0.3;
  P.group.updateMatrixWorld(true);
  // bone frames: world = boneWorld * T(-rest). inverse maps a world point back to the rest (bind) pose of that bone
  const frame = (nm) => { const m = B[nm].matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(-rest[nm][0], -rest[nm][1], -rest[nm][2])); return { m, inv: m.clone().invert() }; };
  const F = { pelvis: frame("pelvis"), spine: frame("spine"), chest: frame("chest"), neck: frame("neck"), head: frame("head") };
  const wp = (nm) => { B[nm].getWorldPosition(_v); return [_v.x, _v.y, _v.z]; };
  // torso band of each bone (rest z): pelvis below the waist, spine to the chest, chest to the neck root, neck above
  const bands = [["pelvis", -1e9, M.zWaist], ["spine", M.zWaist, M.zChest - 0.02 * H], ["chest", M.zChest - 0.02 * H, M.zNeck], ["neck", M.zNeck, 1e9]];
  const zMaxT = M.zHeadJ + 0.008 * H, zMinT = 0.47 * H;
  const caps = [];
  for (const s of ["R", "L"]) {
    const sh = wp("upArm" + s), el = wp("foreArm" + s), wr = wp("hand" + s), hd = V.add(wr, V.mul(V.norm(V.sub(wr, el)), M.hand * 0.55));
    caps.push([sh, el, (t) => armRadius(M, t * 0.5) + sleeve], [el, wr, (t) => armRadius(M, 0.5 + t * 0.5) + sleeve], [wr, hd, () => 0.025 * H]);
    const hp = wp("thigh" + s), kn = wp("shin" + s), an = wp("foot" + s);
    caps.push([hp, kn, (t) => legRadius(M, t * 0.5) + legE], [kn, an, (t) => legRadius(M, 0.5 + t * 0.5) + legE]);
  }
  const hm = F.head.m, hinv = F.head.inv, hc = P.headC, hr = M.rH, hairT = o.hair ?? 1.2;
  // signed "distance" to the torso surface in a bone's rest space (negative inside): radius of the point minus the radius of
  // the (clothed) section at its height in its direction
  const fT = (x, y, z, r) => { const zz = clamp(z, zMinT, zMaxT), q = torsoAt(M, zz), dy = y - q.cy, a = Math.atan2(x, dy) / D2R, tp = torsoPoint(M, zz, a, (zz > M.zNeck ? 0.4 : ease) + r + pad);
    const rt = Math.hypot(tp[0], tp[1] - q.cy), rr = Math.hypot(x, dy); return rr - rt; };
  function torsoPush(p, r) {
    // find the bone whose rest band the point falls in, then step to the surface along the surface normal (gradient of fT):
    // on the sloping top of the shoulders that is up, on the chest it is out (a bead never gets shoved out sideways)
    for (const [nm, z0, z1] of bands) {
      const l = new THREE.Vector3(...p).applyMatrix4(F[nm].inv); if (l.z < z0 - 1 || l.z > z1 + 1) continue;
      if (l.z < zMinT || l.z > zMaxT) return null;
      let f = fT(l.x, l.y, l.z, r); if (f >= 0) return null; const d0 = -f;
      for (let k = 0; k < 3 && f < 0; k++) { const h = 0.4; const gx = (fT(l.x + h, l.y, l.z, r) - fT(l.x - h, l.y, l.z, r)) / (2 * h), gy = (fT(l.x, l.y + h, l.z, r) - fT(l.x, l.y - h, l.z, r)) / (2 * h), gz = (fT(l.x, l.y, l.z + h, r) - fT(l.x, l.y, l.z - h, r)) / (2 * h);
        const g2 = gx * gx + gy * gy + gz * gz; if (g2 < 1e-8) break; const s = -f / g2; l.x += gx * s; l.y += gy * s; l.z += gz * s; f = fT(l.x, l.y, l.z, r); }
      l.applyMatrix4(F[nm].m); return { p: [l.x, l.y, l.z], d: d0 };
    }
    return null;
  }
  function headPush(p, r) { // ellipsoid in head rest space
    const l = new THREE.Vector3(...p).applyMatrix4(hinv); const c = [l.x - hc[0], l.y - hc[1], l.z - hc[2]]; const ax = [hr * 0.96 + hairT + r + pad, hr * 0.97 + hairT + r + pad, hr * 1.06 + hairT + r + pad];
    const s = Math.hypot(c[0] / ax[0], c[1] / ax[1], c[2] / ax[2]); if (s >= 1) return null; const k = 1 / Math.max(s, 1e-3);
    const out = new THREE.Vector3(hc[0] + c[0] * k, hc[1] + c[1] * k, hc[2] + c[2] * k).applyMatrix4(hm); return { p: [out.x, out.y, out.z], d: (1 - s) * ax[0] };
  }
  function capPush(p, r) {
    let out = p, hit = false;
    for (const [a, b, rf] of caps) { const ab = V.sub(b, a), L2 = V.dot(ab, ab), u = L2 ? clamp(V.dot(V.sub(out, a), ab) / L2) : 0, c = V.add(a, V.mul(ab, u)), d = V.sub(out, c), dl = V.len(d), R = rf(u) + r + pad;
      if (dl < R) { const n = dl > 1e-4 ? V.mul(d, 1 / dl) : [0, 1, 0]; out = V.add(c, V.mul(n, R)); hit = true; } }
    return hit ? out : null;
  }
  const C = {
    push(p, r = 0) { let q = p; for (let k = 0; k < 2; k++) { const t = torsoPush(q, r); if (t) q = t.p; const h = headPush(q, r); if (h) q = h.p; const c = capPush(q, r); if (c) q = c; } return q; },
    inside(p, r = 0) { const t = torsoPush(p, r), h = headPush(p, r); return Math.max(t ? t.d : 0, h ? h.d : 0); },
    caps, F, M,
  };
  return C;
}
// ground + world colliders (kit boxes / cylinders) as one push function
export function worldPush(cols, groundZ = 0) {
  return (p, r = 0) => { let q = p; for (const c of cols || []) q = pushOC(q, c, r); if (q[2] < groundZ + r) q = [q[0], q[1], groundZ + r]; return q; };
}
function pushOC(p, cl, pad) {
  const d = V.sub(p, cl.c);
  if (cl.type === "cyl") { const lz = V.dot(d, cl.axes[2]), lx = V.dot(d, cl.axes[0]), ly = V.dot(d, cl.axes[1]), r = Math.hypot(lx, ly); const oR = cl.r + pad - r, oZ = cl.hh + pad - Math.abs(lz);
    if (oR <= 0 || oZ <= 0) return p; if (oZ < oR) return V.add(p, V.mul(cl.axes[2], Math.sign(lz || 1) * oZ)); const n = r > 1e-4 ? V.add(V.mul(cl.axes[0], lx / r), V.mul(cl.axes[1], ly / r)) : cl.axes[0]; return V.add(p, V.mul(n, oR)); }
  const l = [0, 1, 2].map((i) => V.dot(d, cl.axes[i])), q = [0, 1, 2].map((i) => cl.h[i] + pad - Math.abs(l[i])); if (!q.every((v) => v > 0)) return p;
  let k = 2; for (let i = 0; i < 2; i++) if (q[i] < q[k] * 0.8) k = i; return V.add(p, V.mul(cl.axes[k], Math.sign(l[k] || 1) * q[k]));
}
