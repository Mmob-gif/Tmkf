// acc.js - things a person wears, each lying ON the body / clothes surface and moving with it:
//   stethoscope (tube round the back of the neck over the collar, earpieces + chest piece hanging on the chest),
//   mala (rudraksha beads round the neck lying on the chest in a U, guru bead + tassel), bandage (wrapped round the head
//   OVER the wound, blood seeping through exactly where the wound is; unwraps turn by turn), earrings, bangles, watch,
//   glasses, dhaka topi, turban, lanyard id card, bindi chain.
//
// acc entries: { kind: "stethoscope" } { kind: "mala", beads: 54, col, to: 0.64 } { kind: "bandage" } { kind: "earrings", col, style: "stud"|"hoop"|"jhumka" }
//   { kind: "bangles", col, n } { kind: "watch", col } { kind: "glasses", col } { kind: "topi", col } { kind: "turban", col } { kind: "idcard" }
import * as THREE from "three";
import { mesh, tube, sphere, ellipsoid, cyl, torus, merge, box, G, displace } from "../core/geo.js";
import { toon, MAT, canvasTex } from "../core/mat.js";
import { V, D2R, clamp, lerp, rng, shade } from "../core/util.js";
import { torsoPoint, autoSkin, skinned, rigidSkin, headGeo } from "./body.js";
import { headPt } from "./hair.js";

export function buildAcc(P) {
  const { C, M, skel, group, headG } = P, H = M.H, s = H / 170, hc = P.headC;
  const E = (P.neckEase ?? 2.0) + 0.6; // the outer clothes surface near the neck
  const skinTo = (geo, cand, mat, name, o) => { const m = skinned(autoSkin(geo, skel, cand, o), mat, skel, { name }); group.add(m); return m; };
  for (const a of C.acc) {
    if (a.kind === "stethoscope") {
      const rub = toon(a.col || "#2b2d33"), metal = toon(MAT.chrome);
      // tube: left chest -> over the left collar -> round the back of the neck -> right collar -> right chest
      const zc = M.zNeck + 0.012 * H; const path = [[-22, 0.735], [-30, 0.775], [-52, zc / H - 0.004], [-100, zc / H + 0.006], [-150, zc / H + 0.008], [180, zc / H + 0.008], [150, zc / H + 0.008], [100, zc / H + 0.006], [52, zc / H - 0.004], [30, 0.775], [20, 0.72]];
      const pts = path.map(([ph, z]) => torsoPoint(M, z * H, ph, E + 0.4 * s));
      skinTo(tube(pts, 0.42 * s, { rseg: 8, step: 1 }), { chest: 1, neck: 0.5 }, rub, "stethTube");
      // ear side (wearer's left): the Y splits into two metal ear tubes ending in earpieces, hanging down
      const yP = pts[0]; const e1 = V.add(yP, [-2.2 * s, 0.8 * s, -9 * s]), e2 = V.add(yP, [1.6 * s, 0.9 * s, -9.5 * s]);
      skinTo(merge([tube([yP, V.add(yP, [-1.2 * s, 0.6, -5 * s]), e1], 0.22 * s, { rseg: 6 }), tube([yP, V.add(yP, [1, 0.6, -5 * s]), e2], 0.22 * s, { rseg: 6 }), sphere(0.7 * s, { seg: 10 }).translate(...e1), sphere(0.7 * s, { seg: 10 }).translate(...e2)]), { chest: 1 }, metal, "stethEar");
      // chest piece side (wearer's right): tubing continues down, then the diaphragm disc lying flat on the chest
      const c0 = pts[pts.length - 1], c1 = torsoPoint(M, 0.665 * H, 16, E + 0.7 * s); skinTo(tube([c0, V.lerp(c0, c1, 0.5), c1], 0.42 * s, { rseg: 8 }), { chest: 1, spine: 0.5 }, rub, "stethTube2");
      const n = V.norm([Math.sin(16 * D2R) * 0.6, 1, 0]); const disc = merge([cyl(2.1 * s, 2.1 * s, 0.9 * s, { seg: 24 }), cyl(1.6 * s, 1.6 * s, 1.1 * s, { seg: 24 }).translate(0, 0, 0.2 * s)]); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...n));
      disc.applyQuaternion(q); const dc = V.add(c1, V.mul(n, 0.2 * s)); disc.translate(dc[0], dc[1], dc[2] - 1.6 * s); skinTo(disc, { chest: 1, spine: 0.6 }, metal, "stethDisc");
    }
    if (a.kind === "mala") {
      const nB = a.beads ?? 54, to = (a.to ?? 0.66) * H, br = (a.r ?? 0.72) * s; const ctl = [];
      // the string: round the back of the neck on the collar, then a U down the chest (lies on the cloth)
      for (let i = 0; i <= 48; i++) { const u = i / 48; let ph, z; if (u < 0.3) { ph = lerp(-60, -180, u / 0.3); z = M.zNeck + 0.006 * H; } else if (u < 0.7) { const w = (u - 0.5) / 0.2; ph = lerp(-55, 55, (u - 0.3) / 0.4); z = to + (M.zNeck - to) * Math.pow(Math.abs(Math.sin((ph * D2R) * 1.6)), 1.4); z = lerp(to, M.zNeck - 0.01 * H, Math.pow(Math.abs(ph) / 55, 1.6)); } else { ph = lerp(180, 60, (u - 0.7) / 0.3); z = M.zNeck + 0.006 * H; } ctl.push([ph > 180 ? ph - 360 : ph, z]); }
      const curve = new THREE.CatmullRomCurve3(ctl.map(([ph, z]) => new THREE.Vector3(...torsoPoint(M, z, ph, E + br + 0.4 * s))), true, "centripetal");
      const beads = [], rnd = rng(C.seed + 11); for (let i = 0; i < nB; i++) { const p = curve.getPointAt(i / nB); let b = sphere(br, { seg: 10, rows: 8 }); b = displace(b, br * 0.18, 1.6 / br, i, { oct: 2 }); b.translate(p.x, p.y, p.z); beads.push(b); }
      const bottom = curve.getPointAt(0.5); const guru = sphere(br * 1.35, { seg: 12, rows: 9 }).translate(bottom.x, bottom.y + 0.3, bottom.z - br * 1.8);
      const tas = merge([cyl(br * 0.6, br * 0.9, br * 3.2, { seg: 10 }).translate(bottom.x, bottom.y + 0.4, bottom.z - br * 4.4), sphere(br * 0.6, { seg: 8 }).translate(bottom.x, bottom.y + 0.4, bottom.z - br * 2.9)]);
      skinTo(merge(beads), { chest: 1.2, neck: 0.6, spine: 0.4 }, toon(a.col || "#6b3a1f"), "malaBeads");
      skinTo(merge([guru]), { chest: 1, spine: 0.6 }, toon(shade(a.col || "#6b3a1f", -0.1)), "malaGuru"); skinTo(tas, { chest: 1, spine: 0.6 }, toon(a.tassel || "#c2401c"), "malaTassel");
    }
    if (a.kind === "earrings") { for (const sd of [-1, 1]) { const p = headPt(M, sd * 92, -22, 0.4); const g = a.style === "hoop" ? torus(1.1 * s, 0.18 * s, { rs: 6, ts: 16 }).rotateY(Math.PI / 2).translate(p[0], p[1], p[2] - 1.2 * s) : a.style === "jhumka" ? merge([sphere(0.45 * s, { seg: 8 }).translate(...p), cyl(0.3 * s, 0.9 * s, 1.2 * s, { seg: 12 }).translate(p[0], p[1], p[2] - 1.2 * s)]) : sphere(0.5 * s, { seg: 10 }).translate(...p);
      headG.add(mesh(g, toon(a.col || "#d9a520"), { name: "earring" })); } }
    if (a.kind === "bangles" || a.kind === "watch") { for (const sd of (a.kind === "watch" ? [a.hand || "L"] : ["R", "L"])) { const fa = skel.rest["foreArm" + sd], hd = skel.rest["hand" + sd], d = V.norm(V.sub(hd, fa)); const p = V.add(hd, V.mul(d, -2.2 * s)); const n = a.kind === "watch" ? 1 : a.n ?? 3; const parts = [];
      for (let i = 0; i < n; i++) { const t = torus(0.0185 * H, a.kind === "watch" ? 0.45 * s : 0.22 * s, { rs: 6, ts: 22 }); t.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...d))); const q = V.add(p, V.mul(d, -i * 0.6 * s)); t.translate(...q); parts.push(t); }
      if (a.kind === "watch") { const face = cyl(1.4 * s, 1.4 * s, 0.6 * s, { seg: 18 }); const out = V.norm(V.cross(d, [0, 0, 1])); face.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...(sd === "L" ? V.mul(out, -1) : out)))); face.translate(...V.add(p, V.mul(sd === "L" ? V.mul(out, -1) : out, 0.0185 * H))); parts.push(face); }
      skinTo(merge(parts), { ["foreArm" + sd]: 1, ["hand" + sd]: 0.3 }, toon(a.col || (a.kind === "watch" ? "#3a3d44" : "#d23a5a")), a.kind); } }
    if (a.kind === "glasses") { const r = M.rH, mat = toon(a.col || "#2a2a2a"); const parts = []; for (const sd of [-1, 1]) { const c = headPt(M, sd * 19, 2, 1.6); const t = torus(r * 0.19, 0.16 * s, { rs: 6, ts: 24 }).rotateX(Math.PI / 2).translate(...c); parts.push(t, tube([headPt(M, sd * 32, 3, 1.4), headPt(M, sd * 80, 2, 0.6), headPt(M, sd * 100, -10, 0.2)], 0.14 * s, { rseg: 5 })); }
      parts.push(tube([headPt(M, -8, 5, 1.7), headPt(M, 0, 7, 1.9), headPt(M, 8, 5, 1.7)], 0.13 * s, { rseg: 5 })); headG.add(mesh(merge(parts), mat, { name: "glasses" })); }
    if (a.kind === "topi") { // Nepali dhaka topi: a soft cap, taller at one side, patterned band
      const r = M.rH; const g = cyl(r * 0.92, r * 0.98, r * 0.62, { seg: 28, hseg: 4 }); const Pp = g.attributes.position; for (let i = 0; i < Pp.count; i++) { const x = Pp.getX(i), y = Pp.getY(i), z = Pp.getZ(i); if (z > 0) Pp.setZ(i, z + x * 0.18 - Math.abs(y) * 0.12); Pp.setX(i, x * 1.0); Pp.setY(i, y * 0.86); } Pp.needsUpdate = true; g.computeVertexNormals();
      const tex = canvasTex(256, 64, (x, w, h) => { x.fillStyle = a.col || "#3a3f78"; x.fillRect(0, 0, w, h); const cs = ["#d23a3a", "#f2c230", "#2f8f4a", "#ffffff", "#e07a2a"]; for (let i = 0; i < 60; i++) { x.fillStyle = cs[i % 5]; x.fillRect((i * 37) % w, (i * 13) % h, 6, 6); } }, { repeat: [3, 1] });
      g.translate(0, -r * 0.05, r * 0.72); headG.add(mesh(g, toon("#ffffff", { map: tex }), { name: "topi" })); }
    if (a.kind === "turban") { const r = M.rH; const parts = []; for (let i = 0; i < 6; i++) { const t = torus(r * (1.0 - i * 0.07), r * 0.17, { rs: 8, ts: 32 }); t.rotateX((i % 2 ? 8 : -8) * D2R); t.translate(0, -r * 0.05, r * (0.38 + i * 0.13)); parts.push(t); } parts.push(sphere(r * 0.75, { seg: 20 }).scale(1, 1, 0.7).translate(0, -r * 0.05, r * 0.85)); headG.add(mesh(merge(parts), toon(a.col || "#e0a030"), { name: "turban" })); }
    if (a.kind === "bandage") buildBandage(P, a);
  }
}
// BANDAGE: three turns of gauze round the head THROUGH the wound (so it covers it), tilted down at the back over the occiput,
// a knot + tails at the back, blood seeping through on the outer turn right over the wound.
// state (per frame, from the world): pose.wear.bandage = "on" | "off" | { unwrap: 0..1 }  (unwrapping removes turn by turn;
// the loose end runs from the back of the head to the right hand)
function buildBandage(P, a) {
  const { C, M, headG, group } = P, r = M.rH, s = M.H / 170; const wd = (C.marks && C.marks.wound) || { x: 0.2, z: 0.55 };
  const elW = Math.asin(clamp((wd.z ?? 0.55) / 1.06, -1, 1)) / D2R, azW = Math.asin(clamp((wd.x ?? 0.2) / (0.96 * Math.cos(elW * D2R)), -1, 1)) / D2R;
  const band = (k) => { const pts = []; for (let i = 0; i < 48; i++) { const az = (i / 48) * 360 - 180; const back = (1 - Math.cos(az * D2R)) / 2; const el = elW + (k - 1) * 4.5 - back * (elW + 4) * 0.85 + (k - 1) * back * 2; pts.push(headPt(M, az, el, 0.55 + k * 0.32)); }
    return tube(pts, (a.w ?? 0.2) * r * 0.5, { closed: true, rseg: 10, flat: 0.22, tseg: 96 }); };
  const gauze = toon(a.col || "#f1eee6"), turns = [0, 1, 2].map((k) => { const m = mesh(band(k), gauze, { name: "bandageTurn" + k }); headG.add(m); return m; });
  const knotP = headPt(M, 180, elW * 0.15 - 4, 1.6); const knot = mesh(merge([sphere(r * 0.12, { seg: 12 }).scale(1.3, 0.8, 1).translate(...knotP), tube([knotP, V.add(knotP, [-r * 0.1, -r * 0.15, -r * 0.35]), V.add(knotP, [-r * 0.16, -r * 0.2, -r * 0.62])], r * 0.07, { rseg: 6, flat: 0.3 }), tube([knotP, V.add(knotP, [r * 0.1, -r * 0.15, -r * 0.32]), V.add(knotP, [r * 0.13, -r * 0.18, -r * 0.55])], r * 0.07, { rseg: 6, flat: 0.3 })]), gauze, { name: "bandageKnot" }); headG.add(knot);
  // blood stain on the outer turn over the wound
  const sp = headPt(M, azW, elW, 0.55 + 2 * 0.32 + (a.w ?? 0.2) * r * 0.12); const n = V.norm(sp); const stainTex = canvasTex(128, 128, (x, w, h) => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, "rgba(140,20,18,0.95)"); g.addColorStop(0.45, "rgba(170,40,32,0.75)"); g.addColorStop(1, "rgba(190,70,60,0)"); x.fillStyle = g; x.beginPath(); x.ellipse(64, 64, 62, 40, 0.3, 0, Math.PI * 2); x.fill(); });
  const stain = new THREE.Mesh(new THREE.CircleGeometry(r * 0.24, 20), new THREE.MeshToonMaterial({ map: stainTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); stain.position.set(...V.add(sp, V.mul(n, 0.15))); stain.lookAt(new THREE.Vector3(...V.mul(n, 100))); stain.name = "bandageStain"; headG.add(stain);
  // the loose strip (unwrapping): world-space tube from the back of the head to the hand
  const strip = new THREE.Mesh(new THREE.BufferGeometry(), toon(a.col || "#f1eee6", { side: "double" })); strip.frustumCulled = false; strip.visible = false; group.add(strip);
  P.updaters.push((pose) => { const st = (pose.wear && pose.wear.bandage) ?? "on"; const u = st === "off" ? 1 : st === "on" ? 0 : st.unwrap ?? 0;
    const left = 3 * (1 - u); turns.forEach((m, k) => (m.visible = left > k + 0.05)); knot.visible = u < 0.2; stain.visible = left > 2.05;
    // part of the next turn is shown as an arc being unwound
    if (u > 0 && u < 1) { const k = Math.floor(left); const frac = left - k; const pts = []; for (let i = 0; i <= 30; i++) { const az = -180 + frac * 360 * (i / 30); const back = (1 - Math.cos(az * D2R)) / 2; const el = elW + (k - 1) * 4.5 - back * (elW + 4) * 0.85; pts.push(headPt(M, az, el, 0.55 + k * 0.32)); }
      headG.updateMatrixWorld(true); const W = (p) => { const v = new THREE.Vector3(...p).applyMatrix4(headG.matrixWorld); return [v.x, v.y, v.z]; };
      const hand = pose.bandageHand || null; const wpts = pts.map(W); if (hand) { const last = wpts[wpts.length - 1]; const mid = V.add(V.lerp(last, hand, 0.5), [0, 0, -6 * s]); wpts.push(mid, hand); }
      strip.geometry.dispose(); strip.geometry = tube(wpts, (a.w ?? 0.2) * r * 0.5, { rseg: 8, flat: 0.22 }); strip.visible = true; } else strip.visible = false; });
}
