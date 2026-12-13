// stetho.js - A REAL STETHOSCOPE: a stiff rubber tube (a rope with bending stiffness, under gravity) with a metal Y-piece,
// two binaural ear tubes ending in earpieces, and a chest piece (diaphragm + bell + stem). Worn round the neck it is laid
// over the collar, falls down both sides of the chest by its own weight (chest piece on one side, ear tubes on the other)
// and keeps hanging, swinging and sliding over the clothes with every move (SIMCLOCK). The same object is used in the
// medical kit (held in a hand, lying on a table, in the ears while listening).
import * as THREE from "three";
import { tube, sphere, cyl, torus, merge, G } from "../core/geo.js";
import { toon, MAT } from "../core/mat.js";
import { V, D2R, clamp, lerp } from "../core/util.js";
import { ROPE, SIMCLOCK, resample } from "../phys/rope.js";
import { bodyCollider } from "../phys/bodycol.js";
import { torsoPoint } from "./body.js";

export const STETHO_STYLES = {
  classic: { tube: "#2b2d33", metal: "#c9ced6", r: 0.5, chest: 2.1 },
  cardio: { tube: "#1d2a4a", metal: "#b8bec8", r: 0.55, chest: 2.3 },
  pink: { tube: "#d4629a", metal: "#d0d4da", r: 0.5, chest: 2.0 },
  red: { tube: "#a52a2a", metal: "#c9ced6", r: 0.5, chest: 2.1 },
  paeds: { tube: "#2f7f6a", metal: "#c9ced6", r: 0.42, chest: 1.6 },
  black: { tube: "#121214", metal: "#3a3c40", r: 0.5, chest: 2.1 }, // all-black "tactical" finish
};

// geometry: o.style; returns { group, draw(nodes, outCentre) } - nodes run from the Y-piece (0) to the chest piece (n-1)
export function makeStethoscope(o = {}) {
  const S = STETHO_STYLES[o.style || "classic"] || STETHO_STYLES.classic, g = G("stethoscope");
  const rub = toon(o.col || S.tube), metal = toon(S.metal), black = toon("#18181a");
  const tubeM = new THREE.Mesh(new THREE.BufferGeometry(), rub); tubeM.name = "stethTube"; tubeM.castShadow = true; tubeM.frustumCulled = false; g.add(tubeM);
  // Y-piece + binaurals (local frame: +z = up the tube from the Y, x = spread of the two ear tubes)
  const ear = G("stethEars"); g.add(ear);
  const bin = []; for (const sd of [-1, 1]) { const pts = [[0, 0, 0], [sd * 0.6, 0, -4], [sd * 2.2, 0.2, -10], [sd * 2.6, 0.9, -13.5]]; bin.push(tube(pts, 0.2, { rseg: 6 }), sphere(0.62, { seg: 10 }).scale(1, 1, 1.25).translate(sd * 2.7, 1.2, -14.1)); }
  const ears = new THREE.Mesh(merge(bin), metal); ears.castShadow = true; ear.add(ears);
  const tips = new THREE.Mesh(merge([-1, 1].map((sd) => sphere(0.5, { seg: 10 }).translate(sd * 2.75, 1.35, -14.4))), black); ear.add(tips);
  const ypc = new THREE.Mesh(merge([cyl(0.42, 0.32, 2.2, { seg: 10 }).translate(0, 0, 1.0), sphere(0.45, { seg: 10 })]), metal); ear.add(ypc);
  // chest piece (local frame: +z = the stem toward the tube, +y = the diaphragm faces out of the chest)
  const cp = G("stethChest"); g.add(cp);
  const R0 = S.chest; const head = merge([cyl(R0, R0, 0.9, { seg: 28 }).rotateX(Math.PI / 2), cyl(R0 * 0.82, R0 * 0.82, 0.3, { seg: 28 }).rotateX(Math.PI / 2).translate(0, 0.55, 0), cyl(R0 * 0.55, R0 * 0.4, 0.9, { seg: 18 }).rotateX(Math.PI / 2).translate(0, -0.85, 0)]);
  const ring = torus(R0 * 0.92, 0.12, { rs: 6, ts: 28 }).rotateX(Math.PI / 2).translate(0, 0.5, 0);
  const cpm = new THREE.Mesh(merge([head, cyl(0.28, 0.28, 3.2, { seg: 8 }).translate(0, -0.2, R0 + 1.4)]), metal); cpm.castShadow = true; cp.add(cpm);
  const dia = new THREE.Mesh(merge([ring, cyl(R0 * 0.8, R0 * 0.8, 0.1, { seg: 28 }).rotateX(Math.PI / 2).translate(0, 0.62, 0)]), black); cp.add(dia);
  const ST = { group: g, S, r: S.r };
  // orient a group: local +z along `up`, local +y toward `face`
  const orient = (grp, at, up, face) => { const z = V.norm(up), x = V.norm(V.cross(face, z)), y = V.cross(z, x); grp.matrixAutoUpdate = false;
    grp.matrix.makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z)); grp.matrix.setPosition(...at); grp.matrixWorldNeedsUpdate = true; };
  ST.draw = (nodes, outC) => {
    const pts = smooth(nodes); tubeM.geometry.dispose(); tubeM.geometry = tube(pts, S.r, { rseg: 8 });
    const n = nodes.length, a = nodes[0], up0 = V.sub(nodes[1], a), b = nodes[n - 1], up1 = V.sub(nodes[n - 2], b);
    const out = (p) => { const d = V.sub(p, outC); d[2] = 0; return V.len(d) > 1e-3 ? V.norm(d) : [0, 1, 0]; };
    orient(ear, a, up0, out(a)); orient(cp, V.add(b, V.mul(V.norm(up1), -(R0 + 2.6))), up1, out(b));
  };
  return ST;
}
const smooth = (p) => { const out = [p[0]]; for (let i = 1; i < p.length - 1; i++) out.push(V.add(V.mul(p[i], 0.5), V.mul(V.add(p[i - 1], p[i + 1]), 0.25))); out.push(p[p.length - 1]); return out; };

// ---------------------------------------------------------------- worn round the neck (acc { kind: "stethoscope", style, side })
// side: which side the chest piece hangs ("R" default: wearer's right; the ear tubes on the left)
export function wornStethoscope(P, a = {}) {
  const { M } = P, H = M.H, ST = makeStethoscope(a); P.group.add(ST.group);
  const sd = a.side === "L" ? -1 : 1, E = (P.neckEase ?? 1.5) + 0.9, zc = M.zNeck + 0.02 * H;
  // rest path (chest rest space): ear side down the chest -> over the collar -> round the back of the neck -> over the other collar -> down
  const path = [[-sd * 24, 0.72], [-sd * 34, 0.77], [-sd * 58, zc / H], [-sd * 105, zc / H + 0.006], [180, zc / H + 0.008], [sd * 105, zc / H + 0.006], [sd * 58, zc / H], [sd * 34, 0.77], [sd * 22, 0.7], [sd * 20, 0.66]];
  const ctl = path.map(([ph, z]) => torsoPoint(M, Math.min(z * H, zc), ph, E));
  const rest = resample(ctl, 1.6), n = rest.length;
  const chestM = () => { const B = P.skel.bones.chest, r = P.skel.rest.chest; B.updateMatrixWorld(true); return B.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(-r[0], -r[1], -r[2])); };
  const W = (m, p) => { const v = new THREE.Vector3(...p).applyMatrix4(m); return [v.x, v.y, v.z]; };
  let rope = null; const clock = SIMCLOCK({ fps: 30, sub: 3 });
  // the rigid ends are heavier (metal): they pull their side of the tube straight down
  const mass = (i) => (i === 0 ? 6 : i === n - 1 ? 9 : 0.6);
  P.updaters.push((pose, f) => {
    const col = bodyCollider(P, { pad: 0.35 }); const push = (p, r) => col.push(p, r);
    clock.to(f, {
      start() { const m = chestM(); rope = ROPE({ pts: rest.map((p) => W(m, p)), closed: false, r: ST.r + 0.1, mass, bend: 0.72, damp: 0.06, friction: 0.75, iters: 20 }); rope.settle(160, push, 1 / 120); },
      step(dt) { rope.step(dt, push); },
    });
    const B = P.skel.bones.chest, c = new THREE.Vector3(); B.getWorldPosition(c); ST.draw(rope.p, [c.x, c.y, c.z]);
  });
  P.stetho = ST; return ST;
}
