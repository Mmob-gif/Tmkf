// equipment.js - street, utility and safety equipment, each built to its real shape and size (Indian street furniture as
// it really looks: the red pillar hydrant with chained caps, the India Mark II hand pump on its concrete apron, the white
// kilometre stone with the coloured dome, the PSC electric pole...). Everything that works in a story WORKS here: valves
// turn, caps come off, water flows on a real ballistic arc and lands, handles pump, shutters roll, switches click.
import * as THREE from "three";
import { KIT, rotPivot } from "./kit.js";
import { G, mesh, box, cyl, sphere, tube, lathe, extrude, roundRectPts, rectPts, archPts, merge, torus, ellipsoid, displace } from "../core/geo.js";
import { toon, unlit, canvasTex, FONT, MAT, shade } from "../core/mat.js";
import { V, D2R, clamp, lerp, rng } from "../core/util.js";

// ---------------------------------------------------------------- shared helpers
// a flat 2D shape (pts in its own x / y) turned into a face that looks out of the front (+y) or the back (-y) of an object,
// with uv 0..1 over the shape's bounding box (so a canvas texture is painted straight onto it, never mirrored)
export function faceGeo(pts, side = "front") {
  const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))); const g = new THREE.ShapeGeometry(s, 16);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, (P.getX(i) - x0) / (x1 - x0), (P.getY(i) - y0) / (y1 - y0));
  if (side === "front") g.rotateX(-Math.PI / 2).rotateY(Math.PI); // shape x -> -x (the viewer's right), shape y -> z, normal +y
  else if (side === "back") g.rotateX(Math.PI / 2);               // shape x -> x (the viewer's right from behind), normal -y
  else if (side === "up") { /* normal +z, shape as it is */ }
  return g;
}
// map shape coordinates to canvas pixels (for painting text exactly where the shape has room)
const cmap = (x0, y0, x1, y1, w, h) => ({ x: (x) => ((x - x0) / (x1 - x0)) * w, y: (y) => ((y1 - y) / (y1 - y0)) * h });

// ---- water: a stream that leaves an outlet with a speed and falls on a true parabola until it meets the ground,
// with a splash and droplets that sparkle frame to frame. flow 0..1 scales speed (sqrt: pressure) and thickness.
const WATER = () => toon("#8cc4e2", { opacity: 0.8 });
export function streamPath(from, dir, speed, ground = 0) {
  const v = V.mul(V.norm(dir), speed), pts = [from.slice()];
  for (let i = 1; i < 500; i++) { const t = i * 0.006; const q = [from[0] + v[0] * t, from[1] + v[1] * t, from[2] + v[2] * t - 490.5 * t * t];
    if (q[2] <= ground) { const pv = pts[pts.length - 1], k = (pv[2] - ground) / Math.max(1e-6, pv[2] - q[2]); pts.push([lerp(pv[0], q[0], k), lerp(pv[1], q[1], k), ground]); break; }
    pts.push(q); }
  return pts;
}
export function makeStream(K, name, o) {
  const g = G(name); (o.parent || K.root).add(g); K.inst.parts[name] = g; const mat = WATER();
  const core = new THREE.Mesh(new THREE.BufferGeometry(), mat); core.castShadow = false; g.add(core);
  const splash = new THREE.Mesh(sphere(1, { seg: 14, rows: 6 }).scale(1, 1, 0.22), mat); splash.castShadow = false; g.add(splash);
  const drops = []; for (let i = 0; i < 12; i++) { const d = new THREE.Mesh(sphere(1, { seg: 6, rows: 4 }), mat); d.castShadow = false; g.add(d); drops.push(d); }
  g.userData.stream = { o, flow: -1, core, splash, drops, pts: null }; g.visible = false; return g;
}
export function setStream(g, flow, f = 0) {
  const S = g.userData.stream, o = S.o, r = o.r || 1; g.visible = flow > 0.02; if (!g.visible) return;
  if (Math.abs(flow - S.flow) > 0.03) {
    S.flow = flow; const pts = streamPath(o.from, o.dir, (o.speed || 200) * Math.sqrt(flow), o.ground ?? 0); S.pts = pts;
    const keep = pts.filter((_, i) => i % 3 === 0); if (keep[keep.length - 1] !== pts[pts.length - 1]) keep.push(pts[pts.length - 1]);
    const r0 = r * lerp(0.55, 1, flow); S.core.geometry.dispose(); S.core.geometry = tube(keep.length > 2 ? keep : [pts[0], pts[pts.length - 1]], (t) => r0 * (1 + t * (o.spread ?? 0.6)), { rseg: 8 });
    const end = pts[pts.length - 1]; S.splash.position.set(end[0], end[1], end[2] + 0.15); S.splash.scale.setScalar(r0 * 3.6 * (0.6 + flow * 0.6));
  }
  const R = rng(Math.floor(f) * 13 + 5), pts = S.pts, end = pts[pts.length - 1];
  S.drops.forEach((d, i) => { const along = i < 4, p = along ? pts[Math.floor(pts.length * (0.5 + R() * 0.5)) % pts.length] : end;
    d.position.set(p[0] + (R() - 0.5) * (along ? 2.5 : 9) * r, p[1] + (R() - 0.5) * (along ? 2.5 : 9) * r, p[2] + (along ? (R() - 0.5) * 2 * r : R() * 5 * r * flow));
    d.scale.setScalar(r * (along ? 0.3 : 0.45) * (0.6 + R() * 0.8)); });
}
// a powder / smoke puff cloud along a direction (extinguisher spray, dust): n puffs growing with distance
function makeCloud(K, name, o) {
  const g = G(name); (o.parent || K.root).add(g); K.inst.parts[name] = g; const mat = toon(o.col || "#f4f2ee", { opacity: o.opacity ?? 0.72 });
  const puffs = []; for (let i = 0; i < (o.n || 16); i++) { const m = new THREE.Mesh(sphere(1, { seg: 10, rows: 7 }), mat); m.castShadow = false; g.add(m); puffs.push(m); }
  g.userData.cloud = { o, puffs }; g.visible = false; return g;
}
function setCloud(g, amt, f = 0) {
  const C = g.userData.cloud, o = C.o; g.visible = amt > 0.02; if (!g.visible) return; const R = rng(7), d = V.norm(o.dir), L = (o.len || 120) * amt;
  const side = V.norm(V.cross(d, Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), up = V.cross(side, d);
  C.puffs.forEach((m, i) => { const k = ((i / C.puffs.length) + f * 0.045) % 1, s = k * L, spread = 2 + s * 0.28; const a = R() * 6.28, rr = R() * spread * 0.5;
    const p = V.add(V.add(o.from, V.mul(d, s)), V.add(V.mul(side, Math.cos(a) * rr), V.mul(up, Math.sin(a) * rr))); m.position.set(...p); m.scale.setScalar((2 + s * 0.22) * (0.7 + R() * 0.5) * (1 - k * 0.35)); });
}
// an overhead wire / cable between two world points with a catenary-like sag (for poles, clotheslines, tents)
export function wire(a, b, sag = 40, r = 0.5, col = "#202020") {
  const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t) - sag * 4 * t * (1 - t)]); }
  return mesh(tube(pts, r, { rseg: 5 }), toon(col), { shadow: false });
}

// ---------------------------------------------------------------- FIRE HYDRANT (pillar type, as on Indian streets)
// red cast barrel on a flanged base set in a concrete collar, domed bonnet with the pentagon operating nut,
// a front 2.5" outlet and two side outlets, each with a chained instantaneous-coupling cap.
KIT.def("hydrant", { label: "fire hydrant (pillar)", size: [46, 44, 82], place: "floor",
  states: { open: 0, capFront: "on", capL: "on", capR: "on" },
  uses: ["turn the top nut with a hydrant key (open 0..1, two full turns)", "take a cap off (capFront / capL / capR: on | off)", "water jets from an uncapped outlet while open"],
  build(K, o) { const red = o.col || "#c42a22", dk = shade(red, -0.32), brass = "#c7a24a";
    K.m(cyl(24, 27, 5, { seg: 30, base: true }), MAT.concrete, { at: [0, 0, -2] });
    K.m(cyl(15, 15, 3, { seg: 24, base: true }), dk, { at: [0, 0, 2.6] });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; K.m(cyl(1.3, 1.3, 1.8, { seg: 6 }), "#5a5a5a", { at: [Math.cos(a) * 12.6, Math.sin(a) * 12.6, 6.3] }); }
    K.m(lathe([[11, 5.4], [11, 8.4], [9.6, 11], [9.4, 40], [9.6, 56], [11.2, 58], [11.2, 62]], 30), red);
    K.m(lathe([[11.7, 62], [11.7, 65], [10, 67.5], [7.6, 72.5], [4.4, 75.5], [2.5, 76.5], [0.01, 76.8]], 30), red);
    K.m(cyl(11.9, 11.9, 1.8, { seg: 30 }), dk, { at: [0, 0, 62.6] });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; K.m(sphere(0.8, { seg: 6 }), dk, { at: [Math.cos(a) * 11.9, Math.sin(a) * 11.9, 63.8] }); }
    const nut = K.pivot("nut", [0, 0, 76.4], "z"); K.m(cyl(2.7, 2.7, 4.4, { seg: 5, base: true }), "#4a4a4a", { parent: nut });
    const outlet = (nm, yaw, z, r) => { const g = K.pivot(nm + "Arm", [0, 0, z], "z"); g.rotation.z = -yaw * D2R;
      K.m(cyl(r, r + 0.7, 9.5, { seg: 18 }), red, { at: [0, 13, 0], pitch: 90, parent: g });
      K.m(cyl(r + 1.4, r + 1.4, 2.2, { seg: 18 }), brass, { at: [0, 17.6, 0], pitch: 90, parent: g });
      const cap = G(nm); cap.position.set(0, 18.7, 0); g.add(cap); K.inst.parts[nm] = cap;
      K.m(cyl(r + 1.2, r + 1.2, 2.8, { seg: 18 }), dk, { at: [0, 1.4, 0], pitch: 90, parent: cap });
      for (const s of [-1, 1]) K.m(box(1.5, 2.4, 2.8, { r: 0.3 }), dk, { at: [s * (r + 1.7), 1.4, 0], parent: cap });
      K.m(tube([[r + 1.5, 18.6, -0.5], [r + 2.2, 15.5, -r - 3], [r + 0.4, 11, -r * 0.6]], 0.32, { rseg: 5 }), "#6b6b6b", { parent: g }); return g; };
    outlet("capFront", 0, 36, 5.2); outlet("capL", -90, 46, 3.8); outlet("capR", 90, 46, 3.8);
    makeStream(K, "water", { from: [0, 19, 36], dir: [0, 1, 0.12], speed: 720, r: 2.7, spread: 1.2 });
    makeStream(K, "waterL", { from: [-19, 0, 46], dir: [-1, 0, 0.1], speed: 560, r: 2 }); makeStream(K, "waterR", { from: [19, 0, 46], dir: [1, 0, 0.1], speed: 560, r: 2 });
    K.grip("nut", { at: [0, 0, 81], into: [0, 0, -1], thumb: [1, 0, 0], prim: { type: "cyl", c: [0, 0, 78.6], axis: [0, 0, 1], r: 2.7, h: 4.4 }, style: "key" });
    K.anchor("operator", { at: [0, -45, 0], yaw: 0 }); K.anchor("hoseFront", { at: [0, 20, 36] });
    K.cyl([0, 0, 39], 12, 39); K.box([0, 9, 36], [6.5, 10, 6.5]); K.box([0, 0, 46], [19.5, 5, 5]); },
  apply(K, st, f) { const P = K.inst.parts; rotPivot(P.nut, -st.open * 720);
    for (const [c, w] of [["capFront", "water"], ["capL", "waterL"], ["capR", "waterR"]]) { P[c].visible = st[c] !== "off"; setStream(P[w], st[c] === "off" ? st.open : 0, f); } } });

// ---------------------------------------------------------------- FIRE EXTINGUISHER (6 kg ABC dry powder)
KIT.def("extinguisher", { label: "fire extinguisher (ABC 6 kg)", size: [26, 22, 62], place: "floor", states: { pin: "in", spray: 0 },
  uses: ["pull the pin (pin: out)", "aim the hose and squeeze (spray 0..1: hose comes off its clip, powder cloud)"],
  build(K, o) { const red = "#c8231d";
    K.m(lathe([[0.01, 0.4], [6.6, 0.6], [7.9, 2], [8, 4.4], [8, 43], [7.4, 47.5], [5.6, 50.2], [2.6, 51.6], [2.4, 52.6]], 30), red);
    K.m(cyl(8.3, 8.3, 3.4, { seg: 30, base: true }), "#202022");
    const lab = canvasTex(256, 300, (x, w, h) => { x.fillStyle = "#f3efe4"; x.fillRect(0, 0, w, h); x.fillStyle = red; x.fillRect(0, 0, w, h * 0.17);
      x.textAlign = "center"; x.fillStyle = "#fff"; x.font = `800 38px ${FONT}`; x.fillText("FIRE", w / 2, h * 0.125); x.fillStyle = "#222"; x.font = `800 64px ${FONT}`; x.fillText("ABC", w / 2, h * 0.38);
      x.font = `800 22px ${FONT}`; x.fillText("DRY POWDER 6 kg", w / 2, h * 0.5); for (let i = 0; i < 3; i++) { x.strokeStyle = "#333"; x.lineWidth = 3; x.strokeRect(w * 0.1 + i * w * 0.28, h * 0.58, w * 0.24, h * 0.2);
        x.fillStyle = "#666"; x.fillRect(w * 0.14 + i * w * 0.28, h * 0.64, w * 0.16, h * 0.08); } x.fillStyle = "#777"; for (let i = 0; i < 3; i++) x.fillRect(w * 0.12, h * (0.84 + i * 0.05), w * 0.76, 5); });
    K.m(lathe([[8.06, 15], [8.06, 38]], 26, { phi0: Math.PI - 0.8, phiL: 1.6 }), toon("#ffffff", { map: lab }));
    K.m(cyl(2.7, 2.7, 3, { seg: 14 }), "#9aa0a6", { at: [0, 0, 53.5] });
    K.m(box(5, 7, 5.4, { r: 0.8 }), "#c9ced3", { at: [0, 0, 57.4] });
    const gauge = canvasTex(64, 64, (x, w) => { x.fillStyle = "#f4f4f0"; x.beginPath(); x.arc(32, 32, 31, 0, 7); x.fill(); x.lineWidth = 7; x.strokeStyle = "#d33"; x.beginPath(); x.arc(32, 36, 20, Math.PI * 1.1, Math.PI * 1.4); x.stroke();
      x.strokeStyle = "#2a2"; x.beginPath(); x.arc(32, 36, 20, Math.PI * 1.4, Math.PI * 1.65); x.stroke(); x.strokeStyle = "#d33"; x.beginPath(); x.arc(32, 36, 20, Math.PI * 1.65, Math.PI * 1.9); x.stroke();
      x.strokeStyle = "#111"; x.lineWidth = 3; x.beginPath(); x.moveTo(32, 36); x.lineTo(38, 17); x.stroke(); });
    K.m(cyl(2.3, 2.3, 1.4, { seg: 18 }), "#d0d4d8", { at: [0, 4, 57.6], pitch: 90 });
    K.m(new THREE.CircleGeometry(1.95, 20).rotateX(-Math.PI / 2).rotateY(Math.PI), toon("#ffffff", { map: gauge }), { at: [0, 4.75, 57.6] });
    K.m(box(1.4, 12, 1.4, { r: 0.4 }), "#1f1f22", { at: [0, -5.5, 58.4], pitch: 6 }); // carrying handle (fixed)
    const lev = K.pivot("lever", [0, 2, 60.6], "x"); K.m(box(1.4, 13, 1.3, { r: 0.4 }), "#1f1f22", { at: [0, -6.4, 0.4], parent: lev });
    const pin = G("pin"); K.add(pin, "pin"); K.m(cyl(0.3, 0.3, 7, { seg: 6 }), "#d0d0d0", { at: [0.6, -1.2, 59.6], roll: 90, parent: pin });
    K.m(torus(1.4, 0.28, { ts: 18, rs: 6 }), "#f2c230", { at: [4.6, -1.2, 59.6], roll: 90, parent: pin });
    K.m(tube([[0, 3.6, 59.5], [0, 2.4, 60.8]], 0.12, { rseg: 4 }), "#2a8a2a", { parent: pin }); // tamper seal
    // hose: stowed (clipped down the side) or aimed (out in front, as a hand holds it)
    const hoseS = tube([[-2.6, 0, 56.5], [-6.4, -1.5, 54.5], [-9.6, -2.5, 46], [-9.8, -2.5, 30], [-9.3, -1.6, 21]], 1.05, { rseg: 8 });
    const hoseA = tube([[-2.6, 0, 56.5], [-8, 2, 54], [-14, 10, 46], [-12, 24, 40], [-8, 34, 38]], 1.05, { rseg: 8 });
    const hose = K.m(hoseS, "#1c1c1e", { name: "hose" }); hose.userData.geos = [hoseS, hoseA];
    const noz = G("nozzle"); K.add(noz, "nozzle"); K.m(cyl(1.7, 1.0, 6, { seg: 12 }), "#2a2a2c", { at: [0, 0, -3], parent: noz });
    K.m(torus(8.35, 0.55, { ts: 30, rs: 5 }), "#333", { at: [0, 0, 22] }); // hose clip band
    makeCloud(K, "powder", { from: [-8, 38, 38], dir: [0.05, 1, -0.05], len: 150 });
    K.grip("carry", { at: [0, -5.5, 59.4], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "box", c: [0, -5.5, 58.4], size: [1.4, 12, 1.4] }, style: "hook" });
    K.grip("squeeze", { at: [0, -5, 61.6], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "box", c: [0, -5, 59.5], size: [1.4, 12, 4] }, style: "power" });
    K.grip("hose", { at: [-9.3, -1.6, 22], into: [1, 0, 0], thumb: [0, 0, 1], prim: { type: "cyl", c: [-9.3, -1.6, 21], axis: [0, 0, 1], r: 1.4, h: 6 }, style: "power" });
    K.cyl([0, 0, 30], 8.4, 30); },
  apply(K, st, f) { const P = K.inst.parts, s = st.spray || 0; P.pin.visible = st.pin !== "out"; rotPivot(P.lever, -8 * clamp(s * 3));
    const aimed = s > 0; P.hose.geometry = P.hose.userData.geos[aimed ? 1 : 0];
    if (aimed) put(P.nozzle, [-8, 34, 38], 0, 90); else put(P.nozzle, [-9.3, -1.6, 21], 0, 0);
    setCloud(P.powder, s, f); } });
function put(o, p, yaw, pitch = 0, roll = 0) { o.position.set(...p); o.rotation.set(pitch * D2R, roll * D2R, -yaw * D2R, "ZXY"); }

// ---------------------------------------------------------------- INDIA MARK II HAND PUMP
// the village hand pump everyone knows: concrete apron with a drain lip, pedestal, water tank with the spout, the
// fabricated head with its front cover, and the long handle on its axle. handle +1 = up, -1 = pushed down.
KIT.def("handpump", { label: "hand pump (India Mark II)", size: [150, 260, 112], place: "floor", states: { handle: 0.7, flow: 0 },
  uses: ["pump: drive handle between +1 (up) and -1 (down), flow follows the down-strokes", "a bucket goes on anchor 'under' below the spout"],
  build(K, o) { const col = o.col || "#5f86a3", dk = shade(col, -0.3), con = o.apron || "#a7a197";
    K.m(cyl(74, 76, 10, { seg: 40, base: true }), con, { at: [0, 0, 0] });
    K.m(merge([torus(72, 3.2, { ts: 48, rs: 6 }).translate(0, 0, 10.5)]), shade(con, -0.06));
    K.m(box(26, 110, 6, { r: 1.5, base: true }), con, { at: [0, 120, 0] }); K.m(box(14, 110, 1, { base: true }), shade(con, -0.25), { at: [0, 122, 5.4] }); // drain channel
    K.m(cyl(70, 70, 0.4, { seg: 40, base: true }), shade(con, -0.12), { at: [0, 0, 10] }); // wet apron
    K.m(cyl(7.2, 7.6, 32, { seg: 20, base: true }), col, { at: [0, 0, 10] });
    K.m(cyl(11, 11, 2.2, { seg: 24, base: true }), dk, { at: [0, 0, 41] });
    K.m(cyl(8, 8, 40, { seg: 24, base: true }), col, { at: [0, 0, 43] });
    K.m(cyl(11, 11, 2.2, { seg: 24, base: true }), dk, { at: [0, 0, 82.6] });
    for (const z of [42.1, 83.7]) for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; K.m(cyl(0.9, 0.9, 2.6, { seg: 6 }), "#444", { at: [Math.cos(a) * 9.6, Math.sin(a) * 9.6, z] }); }
    K.m(tube([[0, 6, 73], [0, 14, 73.4], [0, 21, 70.5], [0, 24, 64]], 2.4, { rseg: 12 }), col);
    K.m(cyl(2.9, 2.9, 1.4, { seg: 12 }), dk, { at: [0, 24.2, 63.3] });
    K.m(box(17, 24, 20, { r: 1.6, base: true }), col, { at: [0, -2, 84.8] });
    K.m(box(15, 1.2, 16, { r: 0.6 }), shade(col, 0.08), { at: [0, 10.4, 94.8] });
    for (const [x, z] of [[-6, 88.5], [6, 88.5], [-6, 101], [6, 101]]) K.m(cyl(0.7, 0.7, 1, { seg: 6 }), "#3a3a3a", { at: [x, 11.2, z], pitch: 90 });
    K.m(cyl(3.2, 3.2, 21, { seg: 14 }), dk, { at: [0, -3, 99], roll: 90 });
    const h = K.pivot("handle", [0, -3, 99], "x");
    K.m(box(3.4, 100, 4.2, { r: 0.8 }), col, { at: [0, -50, 0], parent: h });
    K.m(box(5, 14, 7, { r: 1 }), dk, { at: [0, 6, -1], parent: h }); // the chain quadrant end inside the head
    K.m(cyl(2.3, 2.3, 22, { seg: 12 }), "#3b3b3d", { at: [0, -92, 0.4], pitch: 90, parent: h }); // worn grip end
    makeStream(K, "water", { from: [0, 24.4, 62.5], dir: [0, 0.25, -1], speed: 70, r: 1.5, ground: 10, spread: 0.3 });
    K.grip("handle", { pivot: "handle", at: [0, -94, 2.6], into: [0, 0, -1], thumb: [1, 0, 0], prim: { type: "cyl", c: [0, -92, 0.4], axis: [0, 1, 0], r: 2.3, h: 22 }, style: "power" });
    K.grip("handle2", { pivot: "handle", at: [0, -80, 2.6], into: [0, 0, -1], thumb: [1, 0, 0], prim: { type: "cyl", c: [0, -80, 0.4], axis: [0, 1, 0], r: 2.3, h: 10 }, style: "power" });
    K.anchor("pumper", { at: [0, -128, 10], yaw: 0 }); K.anchor("under", { at: [0, 25, 10] }); K.anchor("drinker", { at: [26, 30, 10], yaw: -90 });
    K.cyl([0, 0, 5], 76, 5); K.cyl([0, 0, 47], 8.5, 37); K.box([0, -2, 95], [8.5, 12, 10.2]); K.box([0, 15, 69], [3, 10, 6]);
    K.box([0, -52, 99], [2, 50, 2.5], { pivot: "handle", c: [0, -50, 0] }); },
  apply(K, st, f) { rotPivot(K.inst.pivots.handle, -clamp(st.handle, -1, 1) * 22); setStream(K.inst.parts.water, st.flow || 0, f); } });

// ---------------------------------------------------------------- KILOMETRE STONE (Indian milestone)
// a whitewashed stone: a rectangle with a half-round top; the dome is painted by road class (NH yellow, SH green,
// district road blue/black, village road orange); the road number in the dome, the town and the kilometres below,
// a different town on the back. Set 15 cm into the ground in a little mound of earth: it never floats.
const ROAD = { NH: "#f2c230", SH: "#2f8f4e", MDR: "#2c63b0", ODR: "#222222", village: "#ea7b25" };
KIT.def("milestone", { label: "kilometre stone (milestone)", size: [46, 22, 66], place: "ground",
  build(K, o) { const W = o.w || 45, Hs = o.h || 66, T = o.t || 18, bury = 15, r = W / 2, ySp = Hs - r, band = o.band ?? 12, col = ROAD[o.road || "NH"] || o.road;
    const pts = archPts(-r, r, -bury, ySp, 18), white = o.stone || "#f1eee6";
    // one solid stone in two painted pieces that meet at the paint line (no shell inside a shell): a white body and the coloured dome,
    // both with rounded cast-concrete edges; the lettering is painted flush on the faces (polygon offset, no gap to see into)
    const bev = 1.2;
    K.m(extrude(rectPts(-r, -bury, r, ySp - band), T, { plane: "xz", bevel: bev, bevelSeg: 2 }), white, { name: "stone" });
    K.m(extrude(archPts(-r, r, ySp - band, ySp, 18), T, { plane: "xz", bevel: bev, bevelSeg: 2 }), col, { name: "dome" });
    const fg = (o.road || "NH") === "NH" || (o.road === "village") ? "#111" : "#fff";
    const paint = (side, txt) => canvasTex(256, Math.round(256 * (Hs + bury) / W), (x, w, h) => { const m = cmap(-r, -bury, r, Hs, w, h);
      x.fillStyle = white; x.fillRect(0, 0, w, h); x.fillStyle = col; x.fillRect(0, 0, w, m.y(ySp - band)); x.fillStyle = "rgba(0,0,0,0.12)"; x.fillRect(0, m.y(2), w, h); // soil stain at the foot
      x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = fg; x.font = `800 ${Math.round(w * 0.2)}px ${FONT}`; x.fillText(txt.top || "", w / 2, m.y(ySp + r * 0.32));
      x.fillStyle = "#151515"; let fs = Math.round(w * 0.2); x.font = `800 ${fs}px ${FONT}`; while (x.measureText(txt.place).width > w * 0.9 && fs > 20) { fs -= 2; x.font = `800 ${fs}px ${FONT}`; }
      x.fillText(txt.place, w / 2, m.y(ySp - band - 6.2)); x.font = `800 ${Math.round(w * 0.22)}px ${FONT}`; x.fillText(String(txt.km), w / 2, m.y(ySp - band - 16.4));
      x.font = `800 ${Math.round(w * 0.1)}px ${FONT}`; x.fillText(txt.unit || "कि.मी.", w / 2, m.y(7)); });
    const fr = o.front || { top: o.top || "NH 48", place: o.place || "जयपुर", km: o.km ?? 24 }, bk = o.back || { top: fr.top, place: o.backPlace || "दिल्ली", km: o.backKm ?? 248 };
    K.m(faceGeo(pts, "front"), toon("#ffffff", { map: paint("front", fr), polyOffset: 2 }), { at: [0, T / 2 + bev + 0.02, 0] });
    K.m(faceGeo(pts, "back"), toon("#ffffff", { map: paint("back", bk), polyOffset: 2 }), { at: [0, -T / 2 - bev - 0.02, 0] });
    K.m(ellipsoid(W * 0.72, T * 1.3, 4.5, { seg: 20 }), o.soil || MAT.dirt, { at: [0, 0, -3] }); // packed earth round the foot
    K.anchor("top", { at: [0, 0, Hs] }); K.anchor("sitOn", { at: [0, 0, Hs - 6] });
    K.box([0, 0, (Hs - 0) / 2], [r + bev, T / 2 + bev, Hs / 2]); } });

// ---------------------------------------------------------------- TAPS
function tapHead(K, parent, at, o = {}) { // a brass bib-cock: body, spout pointing down, T handle on a turning spindle
  const brass = o.col || "#cfae55", g = G("tap"); g.position.set(...at); parent.add(g);
  K.m(cyl(1.5, 1.5, 6, { seg: 12 }), brass, { at: [0, 3, 0], pitch: 90, parent: g });
  K.m(sphere(2.3, { seg: 14 }), brass, { at: [0, 6, 0], parent: g }); K.m(tube([[0, 6.4, -1], [0, 8.6, -2.4], [0, 9.6, -4.8]], 1.05, { rseg: 10 }), brass, { parent: g });
  const sp = K.pivot("spindle", [at[0], at[1] + 6, at[2] + 2], "z", parent); K.m(cyl(0.7, 0.7, 3.4, { seg: 8, base: true }), brass, { parent: sp });
  K.m(box(5.6, 1, 1, { r: 0.4 }), brass, { at: [0, 0, 3.4], parent: sp }); return g;
}
KIT.def("standpost", { label: "public tap (stand post)", size: [50, 50, 90], place: "floor", states: { open: 0 },
  uses: ["turn the T handle (open 0..1), water falls to the pad / a bucket on anchor 'under'"],
  build(K) { K.m(box(55, 55, 8, { r: 1, base: true }), MAT.concrete); K.m(box(51, 51, 0.4, { base: true }), shade(MAT.concrete, -0.15), { at: [0, 0, 8] });
    K.m(cyl(2.5, 2.5, 80, { seg: 12, base: true }), "#9aa3ab", { at: [0, -12, 8] }); K.m(cyl(3.4, 3.4, 5, { seg: 12, base: true }), "#8a939b", { at: [0, -12, 8] });
    K.m(tube([[0, -12, 87], [0, -12, 90], [0, -9, 92], [0, -4, 92]], 2.5, { rseg: 12 }), "#9aa3ab"); tapHead(K, K.root, [0, -4, 92]);
    makeStream(K, "water", { from: [0, 5.6, 86.6], dir: [0, 0.05, -1], speed: 40, r: 0.85, ground: 8, spread: 0.2 });
    K.grip("tap", { pivot: "spindle", at: [0, 0, 4.4], into: [0, 0, -1], thumb: [1, 0, 0], prim: { type: "box", c: [0, 0, 3.4], size: [5.6, 1, 1] }, style: "pinch" });
    K.anchor("under", { at: [0, 6, 8] }); K.anchor("user", { at: [0, 45, 0], yaw: 180 });
    K.box([0, 0, 4], [27.5, 27.5, 4]); K.box([0, -10, 50], [3, 3, 42]); },
  apply(K, st, f) { rotPivot(K.inst.pivots.spindle, st.open * 270); setStream(K.inst.parts.water, st.open, f); } });
KIT.def("tap", { label: "wall tap", size: [8, 14, 12], place: "wall", mountZ: 75, states: { open: 0 },
  build(K, o) { K.m(cyl(3.6, 3.6, 1.2, { seg: 14 }), "#d8d0bc", { at: [0, 0.6, 0], pitch: 90 }); K.m(cyl(1.3, 1.3, 3, { seg: 10 }), "#cfae55", { at: [0, 1.6, 0], pitch: 90 });
    tapHead(K, K.root, [0, 2.5, 0]); makeStream(K, "water", { from: [0, 12.1, -5.2], dir: [0, 0.05, -1], speed: 40, r: 0.8, ground: -(o.drop ?? 75), spread: 0.2 });
    K.grip("tap", { pivot: "spindle", at: [0, 0, 4.4], into: [0, 0, -1], thumb: [1, 0, 0], prim: { type: "box", c: [0, 0, 3.4], size: [5.6, 1, 1] }, style: "pinch" }); K.anchor("under", { at: [0, 12, -(o.drop ?? 75)] }); },
  apply(K, st, f) { rotPivot(K.inst.pivots.spindle, st.open * 270); setStream(K.inst.parts.water, st.open, f); } });

// ---------------------------------------------------------------- SWITCHBOARD (modular, with conduit)
KIT.def("switchboard", { label: "switchboard", size: [32, 6, 16], place: "wall", mountZ: 125, states: { sw: "0000", fan: 0 },
  uses: ["press a switch: sw is a string of 0 / 1 (Indian switches: down = on)", "turn the fan regulator (fan 0..5)"],
  build(K, o) { K.m(box(32, 4.2, 15, { r: 0.9 }), "#f3f1ea", { at: [0, 2.1, 0] }); K.m(box(30, 0.6, 13, { r: 0.5 }), "#e6e3da", { at: [0, 4.3, 0] });
    K.m(box(2.6, 2, 70, { r: 0.6 }), "#ecebe4", { at: [-11, 1, 42.5] });
    for (let i = 0; i < 4; i++) { const pv = K.pivot("sw" + i, [-12 + i * 4.4, 4.6, 0], "x"); K.m(box(3.4, 1.4, 5.6, { r: 0.4 }), "#fbfaf6", { at: [0, 0.4, 0], parent: pv });
      K.m(box(1, 0.3, 0.5, { r: 0.1 }), unlit("#e8402c"), { at: [0, 1.15, 1.8], parent: pv, name: "led" + i }); }
    K.m(box(6.4, 0.8, 6.4, { r: 0.6 }), "#fbfaf6", { at: [6.8, 4.8, 0] }); for (const [x, z] of [[-1.4, 1.3], [1.4, 1.3], [0, -1.6]]) K.m(cyl(0.45, 0.45, 0.4, { seg: 8 }), "#222", { at: [6.8 + x, 5.25, z], pitch: 90 });
    const fan = K.pivot("fan", [12.6, 4.6, 0], "y"); K.m(cyl(2.1, 2.3, 1.8, { seg: 16 }), "#fbfaf6", { at: [0, 0.8, 0], pitch: 90, parent: fan }); K.m(box(0.5, 0.4, 2, { r: 0.1 }), "#555", { at: [0, 1.8, 1], parent: fan });
    for (let i = 0; i < 4; i++) K.grip("sw" + i, { pivot: "sw" + i, at: [0, 1.4, -1.4], into: [0, -1, 0], thumb: [0, 0, 1], prim: { type: "box", c: [0, 0.4, 0], size: [3.4, 1.4, 5.6] }, style: "point" });
    K.box([0, 2.6, 0], [16, 2.6, 7.5]); },
  apply(K, st) { const s = String(st.sw || ""); for (let i = 0; i < 4; i++) { const on = s[i] === "1"; rotPivot(K.inst.pivots["sw" + i], on ? -9 : 9); K.inst.parts["led" + i].visible = on; }
    rotPivot(K.inst.pivots.fan, -(st.fan || 0) * 48); } });

// ---------------------------------------------------------------- PADLOCK (brass body, steel shackle)
KIT.def("padlock", { label: "padlock", size: [6, 3, 9], place: "surface", states: { open: 0 },
  build(K, o) { const brass = o.col || "#c9a23c";
    K.m(box(5.8, 2.6, 5.2, { r: 0.9, base: true }), brass); K.m(box(5.9, 2.7, 0.5, { r: 0.2 }), shade(brass, -0.15), { at: [0, 0, 4.6] });
    K.m(box(0.5, 0.3, 1.5, { r: 0.1 }), "#3a2e12", { at: [0, 1.36, 1.7] }); K.m(cyl(0.45, 0.45, 0.3, { seg: 8 }), "#3a2e12", { at: [0, 1.36, 2.5], pitch: 90 });
    const sh = K.pivot("shackle", [-1.75, 0, 5.2], "z"); const steel = "#b9c0c6";
    K.m(torus(1.75, 0.42, { ts: 16, rs: 6, arc: Math.PI }), steel, { at: [1.75, 0, 2.8], pitch: 90, parent: sh });
    K.m(cyl(0.42, 0.42, 6.2, { seg: 8, base: true }), steel, { at: [0, 0, -3.4], parent: sh }); K.m(cyl(0.42, 0.42, 3.6, { seg: 8, base: true }), steel, { at: [3.5, 0, -0.8], parent: sh });
    K.grip("body", { at: [0, -1.5, 2.6], into: [0, 1, 0], thumb: [0, 0, 1], prim: { type: "box", c: [0, 0, 2.6], size: [5.8, 2.6, 5.2] }, style: "pinch" });
    K.anchor("shackle", { at: [0, 0, 7.4] }); K.box([0, 0, 2.6], [2.9, 1.3, 2.6]); },
  apply(K, st) { const pv = K.inst.pivots.shackle, o = clamp(st.open); pv.position.z = 5.2 + 1.7 * clamp(o * 2); pv.rotation.set(0, 0, -100 * D2R * clamp(o * 2 - 1)); } });

// ---------------------------------------------------------------- ROLLING SHUTTER (shop / godown front)
// origin: the opening's bottom centre on the wall face; +y = the street side. open 0 = down and locked, 1 = rolled up.
KIT.def("shutter", { label: "rolling shutter", size: [312, 36, 300], place: "wall", mountZ: 0, states: { open: 0 },
  uses: ["lift by the bottom handles (open 0..1)", "padlocks go on anchors lockL / lockR at the floor hasps"],
  build(K, o) { const W = o.w || 300, H = o.h || 260, col = o.col || "#7f8992", dk = shade(col, -0.3); K.inst.o.W = W; K.inst.o.H = H;
    for (const s of [-1, 1]) { K.m(box(7, 8, H + 4, { r: 0.6, base: true }), dk, { at: [s * (W / 2 + 3.5), 4, 0] }); }
    K.m(box(W + 18, 32, 34, { r: 5, base: true }), col, { at: [0, 16, H] }); K.m(box(W + 18.4, 2, 3, { r: 0.6 }), dk, { at: [0, 31.6, H + 3] });
    const tex = canvasTex(64, 64, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, shade(col, 0.18)); g.addColorStop(0.45, col); g.addColorStop(0.55, shade(col, -0.22)); g.addColorStop(1, shade(col, 0.1)); x.fillStyle = g; x.fillRect(0, 0, w, h); }, { repeat: [1, 1] });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    K.m(new THREE.BoxGeometry(W, 1.6, 1).translate(0, 0, 0.5), toon("#ffffff", { map: tex }), { at: [0, 4, 0], name: "curtain" });
    const bar = G("bar"); K.add(bar, "bar"); K.m(box(W + 2, 4.6, 5.6, { r: 0.8 }), dk, { at: [0, 4.6, 2.8], parent: bar });
    for (const s of [-1, 1]) { K.m(tube([[s * W * 0.22 - 5, 6.8, 9], [s * W * 0.22 - 4, 10, 10], [s * W * 0.22 + 4, 10, 10], [s * W * 0.22 + 5, 6.8, 9]], 0.6, { rseg: 6, tension: 0 }), "#555", { parent: bar });
      K.m(box(2.4, 5, 4.4, { r: 0.3 }), "#555", { at: [s * (W / 2 - 8), 8.6, 3], parent: bar }); K.m(torus(2, 0.55, { ts: 14, rs: 6 }), "#555", { at: [s * (W / 2 - 8), 8, 0.4], pitch: 90, name: "eye" + (s < 0 ? "L" : "R") }); }
    K.anchor("lockL", { at: [-(W / 2 - 8), 9.5, 3] }); K.anchor("lockR", { at: [W / 2 - 8, 9.5, 3] }); K.anchor("front", { at: [0, 55, 0], yaw: 180 });
    K.grip("handleL", { pivot: "bar", at: [-W * 0.22, 10, 10.8], into: [0, 0, -1], thumb: [1, 0, 0], prim: { type: "box", c: [-W * 0.22, 10, 10], size: [8, 1.2, 1.2] }, style: "hook" });
    K.grip("handleR", { pivot: "bar", at: [W * 0.22, 10, 10.8], into: [0, 0, -1], thumb: [1, 0, 0], prim: { type: "box", c: [W * 0.22, 10, 10], size: [8, 1.2, 1.2] }, style: "hook" });
    K.box([0, 4, H / 2], [W / 2, 1, H / 2], { name: "curtain" }); K.box([0, 16, H + 17], [W / 2 + 9, 16, 17]); },
  apply(K, st) { const P = K.inst.parts, W = K.inst.o.W, H = K.inst.o.H, z0 = clamp(st.open) * (H - 4), hc = Math.max(1, H - z0);
    P.curtain.position.z = z0; P.curtain.scale.z = hc; P.curtain.material.map.repeat.set(1, hc / 7.6);
    P.bar.position.z = z0; const cl = K.inst.colliders.find((c) => c.name === "curtain"); cl.c = [0, 4, z0 + hc / 2]; cl.h = [W / 2, 1.2, hc / 2]; } });

// ---------------------------------------------------------------- STREET LIGHT and ELECTRIC POLE
KIT.def("streetlight", { label: "street light (LED, single arm)", size: [40, 200, 780], place: "floor", states: { on: false },
  build(K) { const g = "#9ea6ad"; K.m(cyl(24, 26, 32, { seg: 24, base: true }), MAT.concrete, { at: [0, 0, -18] }); K.m(box(34, 34, 2, { r: 0.5, base: true }), "#868e95", { at: [0, 0, 14] });
    for (const [x, y] of [[-13, -13], [13, -13], [-13, 13], [13, 13]]) K.m(cyl(1.4, 1.4, 5, { seg: 6, base: true }), "#666", { at: [x, y, 14] });
    K.m(lathe([[9, 16], [8.6, 40], [4.6, 750]], 8), g); K.m(cyl(10, 10, 60, { seg: 8, base: true }), "#2b2d30", { at: [0, 0, 16] }); // black-painted foot
    K.m(box(9, 4, 22, { r: 0.6 }), "#8a9299", { at: [0, 8.6, 110] }); // junction box door
    K.m(tube([[0, 0, 738], [0, 30, 756], [0, 100, 768], [0, 165, 772]], 2.7, { rseg: 10 }), g);
    K.m(box(26, 62, 8, { r: 3 }), "#7c858c", { at: [0, 190, 772], pitch: 4, name: "head" }); K.m(box(20, 48, 0.8), unlit("#fffbe8"), { at: [0, 192, 767.4], pitch: 4, name: "lens" });
    K.light("lamp", "#fff2d8", 4.5, 2800, [0, 192, 750]); K.anchor("pool", { at: [0, 192, 0] }); K.cyl([0, 0, 380], 9, 380); },
  apply(K, st) { K.inst.parts.lens.material = unlit(st.on ? "#fffbe8" : "#c9ccc8"); K.inst.parts.lamp.intensity = st.on ? K.inst.parts.lamp.userData.base : 0; } });
KIT.def("pole", { label: "electric pole (PSC, 3 wires)", size: [160, 20, 900], place: "floor",
  build(K) { const c = "#b4afa5"; K.m(lathe([[15, -60], [14, 0], [8, 880]], 4), c, { yaw: 45 });
    for (let z = 60; z < 820; z += 46) for (const s of [-1, 1]) K.m(box(3, 0.6, 7, { r: 0.4 }), shade(c, -0.35), { at: [0, s * (10 - z * 0.00482), z] }); // the holes of the PSC web
    K.m(box(150, 8, 8, { r: 0.6 }), "#6f6f6f", { at: [0, 0, 852] }); K.m(tube([[-60, 0, 848], [-2, 0, 800]], 1, { rseg: 6 }), "#6f6f6f"); K.m(tube([[60, 0, 848], [2, 0, 800]], 1, { rseg: 6 }), "#6f6f6f");
    const ins = (x, z) => { K.m(lathe([[1.4, 0], [5, 2], [4.6, 3.6], [3.8, 4.4], [4.4, 6.2], [3.6, 7.6], [2.2, 9.6], [1.3, 10.4]], 14), "#e6e1d8", { at: [x, 0, z] }); K.anchor("w" + (x < 0 ? 1 : x > 0 ? 3 : 2), { at: [x, 0, z + 9.6] }); };
    ins(-66, 856); ins(66, 856); ins(0, 880); K.cyl([0, 0, 440], 12, 440); } });

// ---------------------------------------------------------------- DRAIN, MANHOLE
KIT.def("drain", { label: "open drain (nali) with slabs", size: [64, 300, 44], place: "ground",
  build(K, o) { const L = o.len || 300, wi = o.w || 40, d = o.depth || 40, t = 10, kerb = 4, con = "#a39d93";
    for (const s of [-1, 1]) { K.m(box(t, L, d + kerb, { r: 0.6, base: true }), con, { at: [s * (wi / 2 + t / 2), 0, -d] }); }
    K.m(box(wi + 2 * t, L, 6, { r: 0.4 }), shade(con, -0.25), { at: [0, 0, -d - 3] });
    for (const s of [-1, 1]) K.m(box(0.3, L, d - 8, { base: true }), shade(con, -0.4), { at: [s * (wi / 2 - 0.2), 0, -d + 6] }); // wet dark inner faces
    K.m(box(wi, L, 0.4), toon("#4d5a44", { opacity: 0.94 }), { at: [0, 0, -d + 12] }); // murky water
    const R = rng(o.seed || 3); for (let i = 0; i < 5; i++) K.m(box(4 + R() * 6, 3 + R() * 5, 0.6, { r: 0.2 }), ["#d8d0c0", "#6d8a5c", "#c4553a"][i % 3], { at: [(R() - 0.5) * wi * 0.7, (R() - 0.5) * L * 0.8, -d + 12.3], yaw: R() * 180 });
    for (const y of o.slabs || [-L * 0.3, L * 0.3]) K.m(box(wi + 2 * t - 2, 38, 7, { r: 1, base: true }), shade(con, 0.04), { at: [0, y, kerb] });
    K.inst.cut = [{ c: [0, 0], hw: wi / 2 + t, hl: L / 2 }];
    for (const s of [-1, 1]) K.box([s * (wi / 2 + t / 2), 0, -d / 2 + kerb / 2], [t / 2, L / 2, (d + kerb) / 2]); K.box([0, 0, -d + 6], [wi / 2, L / 2, 6], { name: "water" }); } });
KIT.def("manhole", { label: "manhole cover", size: [70, 70, 2], place: "ground",
  build(K) { const pat = canvasTex(256, 256, (x, w, h) => { x.fillStyle = "#4c4a47"; x.fillRect(0, 0, w, h); x.strokeStyle = "#625f5a"; x.lineWidth = 6;
      for (let r = 30; r < 128; r += 22) { x.beginPath(); x.arc(128, 128, r, 0, 7); x.stroke(); } for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; x.beginPath(); x.moveTo(128 + Math.cos(a) * 30, 128 + Math.sin(a) * 30); x.lineTo(128 + Math.cos(a) * 124, 128 + Math.sin(a) * 124); x.stroke(); }
      x.fillStyle = "#6d6a64"; x.font = `800 30px ${FONT}`; x.textAlign = "center"; x.fillText("S.W.D.", 128, 138); });
    K.m(cyl(36, 37, 3, { seg: 36 }), "#3c3a37", { at: [0, 0, -0.6] }); K.m(new THREE.CircleGeometry(30, 36), toon("#ffffff", { map: pat }), { at: [0, 0, 1.0] }); K.m(cyl(30.4, 30.4, 1.6, { seg: 36, open: true }), "#3a3835", { at: [0, 0, 0.2] });
    K.box([0, 0, 0.3], [36, 36, 0.8]); } });

// ---------------------------------------------------------------- SIGNS
const SIGN = {
  circle: (x, w, h, o) => { x.fillStyle = "#fff"; x.beginPath(); x.arc(w / 2, h / 2, w / 2 - 2, 0, 7); x.fill(); x.lineWidth = w * 0.1; x.strokeStyle = "#d22018"; x.beginPath(); x.arc(w / 2, h / 2, w / 2 - w * 0.07, 0, 7); x.stroke();
    x.fillStyle = "#111"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `800 ${w * 0.38}px ${FONT}`; x.fillText(o.text ?? "40", w / 2, h * 0.53); },
  stop: (x, w, h, o) => { x.fillStyle = "#c8201b"; x.fillRect(0, 0, w, h); x.strokeStyle = "#fff"; x.lineWidth = w * 0.035; const n = oct(w); x.beginPath(); n.forEach(([a, b], i) => (i ? x.lineTo(a * 0.9 + w * 0.05, b * 0.9 + h * 0.05) : x.moveTo(a * 0.9 + w * 0.05, b * 0.9 + h * 0.05))); x.closePath(); x.stroke();
    x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `800 ${w * 0.27}px ${FONT}`; x.fillText(o.text ?? "STOP", w / 2, h * 0.54); },
  triangle: (x, w, h, o) => { x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.fillStyle = "#111"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `800 ${w * 0.3}px ${FONT}`; x.fillText(o.text ?? "!", w / 2, h * 0.64); },
  info: (x, w, h, o) => { x.fillStyle = o.bg || "#1f5fae"; x.fillRect(0, 0, w, h); x.strokeStyle = "#fff"; x.lineWidth = h * 0.05; x.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
    x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle"; const lines = String(o.text ?? "अस्पताल →").split("\n"); const fs = Math.min(h * 0.62 / lines.length, w * 0.9 / Math.max(...lines.map((l) => l.length)) * 1.6); x.font = `800 ${fs}px ${FONT}`;
    lines.forEach((l, i) => x.fillText(l, w / 2, h * ((i + 0.62) / lines.length))); },
};
const oct = (w) => { const p = []; for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; p.push([w / 2 + Math.cos(a) * w / 2, w / 2 + Math.sin(a) * w / 2]); } return p; };
KIT.def("roadsign", { label: "road sign on a post", size: [62, 10, 260], place: "floor",
  uses: ["o.type: circle (speed limit, o.text '40') | stop | triangle (warning, o.text symbol) | info (blue / green board, o.text, o.bg)"],
  build(K, o) { const type = o.type || "circle", H = o.h || 210; let pts, w = 60, h = 60;
    if (type === "circle") { pts = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; pts.push([Math.cos(a) * 30, Math.sin(a) * 30]); } }
    else if (type === "stop") pts = oct(60).map(([a, b]) => [a - 30, b - 30]);
    else if (type === "triangle") { pts = [[-36, -26], [36, -26], [0, 36]]; w = 72; h = 62; }
    else { w = o.w || 120; h = o.hb || 60; pts = roundRectPts(-w / 2, -h / 2, w / 2, h / 2, 3); }
    const zc = H + h / 2 + 4; K.m(cyl(3.3, 3.3, zc + h / 2 - 4, { seg: 12, base: true }), "#9aa2a9", { at: [0, -3.4, -20] });
    for (let i = 0; i < 5; i++) K.m(cyl(3.4, 3.4, 20, { seg: 12, base: true }), i % 2 ? "#f2f2ee" : "#1d1d1f", { at: [0, -3.4, i * 20] });
    K.m(cyl(9, 11, 6, { seg: 16, base: true }), MAT.concrete, { at: [0, -3.4, -3] });
    K.m(extrude(pts, 0.6, { plane: "xz" }), "#8f969c", { at: [0, 0, zc] });
    const tex = canvasTex(256, Math.round(256 * h / w), (x, cw, ch) => { if (type === "triangle") { x.fillStyle = "#d22018"; x.fillRect(0, 0, cw, ch); x.fillStyle = "#fff"; x.beginPath(); x.moveTo(cw * 0.5, ch * 0.2); x.lineTo(cw * 0.83, ch * 0.88); x.lineTo(cw * 0.17, ch * 0.88); x.closePath(); x.fill(); }
      (type === "triangle" ? (xx, a, b, oo) => { xx.fillStyle = "#111"; xx.textAlign = "center"; xx.textBaseline = "middle"; xx.font = `800 ${a * 0.28}px ${FONT}`; xx.fillText(oo.text ?? "!", a / 2, b * 0.66); } : SIGN[type] || SIGN.info)(x, cw, ch, o); });
    K.m(faceGeo(pts, "front"), toon("#ffffff", { map: tex }), { at: [0, 0.35, zc] });
    for (const z of [zc - h * 0.28, zc + h * 0.28]) K.m(box(8, 1.6, 2.4, { r: 0.3 }), "#777", { at: [0, -1.6, z] });
    K.cyl([0, -3.4, H / 2], 3.4, H / 2); K.box([0, 0, zc], [w / 2, 0.8, h / 2]); } });
KIT.def("signboard", { label: "painted board on two posts", size: [190, 10, 220], place: "floor",
  build(K, o) { const w = o.w || 180, h = o.hb || 60, z = o.z || 150, fg = o.fg || "#fff"; const tex = canvasTex(512, Math.round(512 * h / w), (x, cw, ch) => { x.fillStyle = o.bg || "#2f6d3a"; x.fillRect(0, 0, cw, ch);
      x.strokeStyle = fg; x.lineWidth = ch * 0.04; x.strokeRect(ch * 0.06, ch * 0.06, cw - ch * 0.12, ch - ch * 0.12); x.fillStyle = fg; x.textAlign = "center"; x.textBaseline = "middle";
      const t = String(o.text || "सरकारी गोदाम"), sub = o.sub; let fs = ch * (sub ? 0.4 : 0.55); x.font = `800 ${fs}px ${FONT}`; while (x.measureText(t).width > cw * 0.88 && fs > 12) { fs -= 2; x.font = `800 ${fs}px ${FONT}`; }
      x.fillText(t, cw / 2, ch * (sub ? 0.4 : 0.54)); if (sub) { x.font = `600 ${ch * 0.2}px ${FONT}`; x.fillText(sub, cw / 2, ch * 0.75); } });
    for (const s of [-1, 1]) K.m(box(5, 5, z + h + 20, { r: 0.6, base: true }), "#5c6166", { at: [s * (w / 2 - 12), -4, -20] });
    K.m(box(w, 2, h, { r: 0.4 }), "#7b8086", { at: [0, 0, z + h / 2] }); K.m(faceGeo(rectPts(-w / 2, -h / 2, w / 2, h / 2), "front"), toon("#ffffff", { map: tex }), { at: [0, 1.05, z + h / 2] });
    for (const s of [-1, 1]) K.box([s * (w / 2 - 12), -4, (z + h) / 2], [2.5, 2.5, (z + h) / 2]); K.box([0, 0, z + h / 2], [w / 2, 1, h / 2]); } });
KIT.def("wallsign", { label: "shop / office sign on a wall", size: [200, 6, 60], place: "wall", mountZ: 250,
  build(K, o) { const w = o.w || 200, h = o.hb || 55, fg = o.fg || "#b8201b"; const tex = canvasTex(512, Math.round(512 * h / w), (x, cw, ch) => { x.fillStyle = o.bg || "#f6eecf"; x.fillRect(0, 0, cw, ch);
      x.fillStyle = fg; x.textAlign = "center"; x.textBaseline = "middle"; const t = String(o.text || "बाबा क्लिनिक"); let fs = ch * 0.6; x.font = `800 ${fs}px ${FONT}`; while (x.measureText(t).width > cw * 0.86 && fs > 12) { fs -= 2; x.font = `800 ${fs}px ${FONT}`; }
      if (o.cross) { x.fillStyle = "#d22"; const s = ch * 0.5, cx = ch * 0.5, cy = ch / 2; x.fillRect(cx - s * 0.16, cy - s / 2, s * 0.32, s); x.fillRect(cx - s / 2, cy - s * 0.16, s, s * 0.32); x.fillStyle = fg; }
      x.fillText(t, cw / 2 + (o.cross ? ch * 0.25 : 0), ch * 0.55); });
    K.m(box(w + 6, 4, h + 6, { r: 0.8 }), o.frame || "#8a5a32", { at: [0, 2, 0] }); K.m(faceGeo(rectPts(-w / 2, -h / 2, w / 2, h / 2), "front"), toon("#ffffff", { map: tex }), { at: [0, 4.05, 0] }); K.box([0, 2, 0], [w / 2 + 3, 2, h / 2 + 3]); } });

// ---------------------------------------------------------------- BENCH (park / station, concrete ends + wooden slats)
KIT.def("bench", { label: "park bench (3 seats)", size: [160, 60, 86], place: "floor",
  build(K, o) { const wood = o.wood || "#a5713d", con = o.con || "#b4ada2"; const prof = [[24, 0], [24, 42.5], [-20, 42.5], [-24, 86], [-31, 86], [-28, 42.5], [-27, 0], [-19, 0], [-19, 34], [16, 34], [16, 0]];
    for (const x of [-64, 64]) K.m(extrude(prof, 8, { plane: "yz" }), con, { at: [x, 0, 0] });
    for (const y of [16, 5.5, -5, -15.5]) K.m(box(156, 9.4, 3.4, { r: 0.8 }), wood, { at: [0, y, 44.2] });
    for (const z of [58, 74]) K.m(box(156, 3.2, 10, { r: 0.8 }), wood, { at: [0, -24 - (z - 58) * 0.16, z], pitch: 10 });
    for (const [x, i] of [[-48, 1], [0, 2], [48, 3]]) K.seat({ id: "seat" + i, at: [x, 2, 46], yaw: 0, h: 46 });
    K.anchor("top", { at: [0, 0, 46], size: [150, 40] });
    K.box([0, 0, 44], [78, 21, 2.4]); K.box([0, -26, 66], [78, 3, 14]); for (const x of [-64, 64]) { K.box([x, 20, 21], [4, 4, 21]); K.box([x, -23, 21], [4, 4, 21]); } } });

// ---------------------------------------------------------------- household / street utility
KIT.def("lpg", { label: "LPG cylinder (14.2 kg)", size: [32, 32, 66], place: "floor", states: { regulator: "off" },
  build(K, o) { const red = "#c8261f";
    K.m(cyl(15, 15.2, 9.5, { seg: 30, base: true, open: true }), shade(red, -0.12)); K.m(cyl(14.6, 14.6, 9.4, { seg: 30, base: true, open: true }), shade(red, -0.35), { at: [0, 0, 0.05] });
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; K.m(box(6, 1, 3.4, { r: 0.8 }), "#3b1210", { at: [Math.cos(a) * 15.1, Math.sin(a) * 15.1, 4.6], yaw: 90 - a / D2R }); }
    K.m(lathe([[0.01, 8.6], [11, 8.8], [14.6, 11], [15.5, 15.5], [15.5, 44], [14.4, 50], [10, 54], [5, 55.4], [3, 55.6]], 30), red);
    const band = canvasTex(256, 64, (x, w, h) => { x.fillStyle = red; x.fillRect(0, 0, w, h); x.fillStyle = "#fff"; x.font = `800 30px ${FONT}`; x.textAlign = "center"; x.fillText("LPG  14.2 kg", w / 2, 42); });
    K.m(lathe([[15.56, 26], [15.56, 34]], 30, { phi0: Math.PI - 0.7, phiL: 1.4 }), toon("#ffffff", { map: band }));
    K.m(cyl(9.6, 9.6, 9, { seg: 26, open: true, base: true }), red, { at: [0, 0, 54.6] }); K.m(cyl(9.2, 9.2, 9, { seg: 26, open: true, base: true }), shade(red, -0.35), { at: [0, 0, 54.6] });
    K.m(torus(9.4, 0.6, { ts: 30, rs: 6 }), red, { at: [0, 0, 63.6] });
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; K.m(box(5.4, 0.8, 2.6, { r: 1 }), "#2a0c0a", { at: [Math.cos(a) * 9.6, Math.sin(a) * 9.6, 60.5], yaw: 90 - a / D2R }); }
    K.m(cyl(2.4, 2.6, 4, { seg: 12, base: true }), "#c7a24a", { at: [0, 0, 55.4] });
    const reg = G("regulator"); K.add(reg, "regulator"); K.m(cyl(3.6, 3.6, 4.6, { seg: 16, base: true }), "#2a2a2c", { at: [0, 0, 59.2], parent: reg }); K.m(cyl(2, 2, 1.6, { seg: 12 }), "#e5e2da", { at: [0, 0, 64.4], parent: reg });
    K.m(tube([[0, 3.8, 61.5], [0, 12, 62], [0, 22, 54], [0, 30, 40], [0, 40, 30]], 0.9, { rseg: 7 }), "#e0662a", { parent: reg });
    K.grip("collar", { at: [8, 0, 62], into: [-1, 0, 0], thumb: [0, 1, 0], prim: { type: "cyl", c: [0, 0, 59], axis: [0, 0, 1], r: 9.6, h: 9 }, style: "hook" });
    K.cyl([0, 0, 32], 15.6, 32); },
  apply(K, st) { K.inst.parts.regulator.visible = st.regulator === "on"; } });
KIT.def("dustbin", { label: "dustbin with lid", size: [48, 48, 76], place: "floor", states: { open: 0 },
  build(K, o) { const col = o.col || "#2f8a43";
    // a real moulded bin: outer wall, rolled rim, a 1.2 cm wall down to an inside floor; a black liner bag folded over the rim and
    // rubbish inside (o.fill 0..1: how full; o.empty: no liner, no rubbish)
    K.m(lathe([[0.01, 0.5], [16.6, 0.5], [17.4, 2], [22, 68], [23, 70], [22.8, 71.4], [21.8, 71.6], [21, 70.4]], 32), toon(col, { side: "double" }));
    K.m(lathe([[21, 70.4], [20.6, 66], [16.3, 7], [15.4, 6], [0.01, 6]], 32), toon(shade(col, -0.4), { side: "double" }), { name: "inside" });
    if (!o.empty) { const bag = "#1d1e21", fill = o.fill ?? 0.8, zf = 8 + fill * 56, rf = 16.3 + (20.6 - 16.3) * ((zf - 7) / 59);
      K.m(lathe([[20.6, 64], [20.8, 69.6], [21.6, 71.8], [23.3, 71.4], [23.6, 66.5], [23.2, 63.8]], 32), toon(bag, { side: "double" }), { name: "liner" });
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; K.m(box(4, 0.7, 6.5 + (i % 3) * 1.5, { r: 0.3 }), bag, { at: [Math.cos(a) * 23.4, Math.sin(a) * 23.4, 63.5 - (i % 3)], yaw: 90 - a / D2R }); }
      K.m(lathe([[rf - 0.2, zf - 2], [rf, zf], [rf * 0.6, zf + 2.4], [0.01, zf + 1.4]], 24), toon(bag), { name: "rubbish" });
      const rnd = (i) => Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1, junk = ["#f2efe6", "#d9c38a", "#c23b2a", "#e9e4d4", "#3d6fb0", "#f0a531", "#8a9a5b"];
      for (let i = 0; i < 9; i++) { const a = rnd(i) * Math.PI * 2, d = rnd(i + 20) * (rf - 6), sz = 3 + rnd(i + 40) * 3.4;
        K.m(displace(new THREE.IcosahedronGeometry(sz, 1), sz * 0.35, 0.4, i + 1), junk[i % junk.length], { at: [Math.cos(a) * d, Math.sin(a) * d, zf + 1.6 + sz * 0.4] }); }
      K.m(box(10, 1, 14, { r: 0.4 }), "#e6e1d2", { at: [4, -6, zf + 5], yaw: 30, pitch: 30, roll: 12 }); // a folded newspaper sticking up
      K.m(cyl(3.3, 3.3, 12, { seg: 14 }), "#3f8ec9", { at: [-6, 5, zf + 3], roll: 80, yaw: 20 }); } // a plastic bottle
    const lab = canvasTex(256, 96, (x, w, h) => { x.fillStyle = col; x.fillRect(0, 0, w, h); x.fillStyle = "#fff"; x.font = `800 46px ${FONT}`; x.textAlign = "center"; x.fillText(o.text || "USE ME", w / 2, 64); });
    K.m(lathe([[20.05, 38], [20.9, 50]], 32, { phi0: Math.PI - 0.7, phiL: 1.4 }), toon("#ffffff", { map: lab }));
    const lid = K.pivot("lid", [0, -23.6, 71], "x"); K.m(lathe([[23.6, -1.4], [23.8, 0], [22.8, 1.2], [12, 3.2], [0.01, 3.6]], 32), toon(shade(col, -0.1), { side: "double" }), { at: [0, 23.6, 0], parent: lid }); K.m(lathe([[22.4, -1.2], [21.6, 0.4], [0.01, 1.6]], 32), toon(shade(col, -0.35), { side: "double" }), { at: [0, 23.6, 0], parent: lid });
    for (const s of [-1, 1]) K.m(cyl(1.3, 1.3, 7, { seg: 10 }), shade(col, -0.3), { at: [s * 6, -0.4, 0], roll: 90, parent: lid }); // hinge knuckles
    K.m(box(8, 2.2, 1.6, { r: 0.6 }), shade(col, -0.35), { at: [0, 46.4, 0.4], parent: lid }); K.m(box(12, 3, 2.4, { r: 1 }), shade(col, -0.3), { at: [0, 23.6, 4.4], parent: lid });
    K.grip("lid", { pivot: "lid", at: [0, 47.6, 1.4], into: [0, -1, 0], thumb: [1, 0, 0], prim: { type: "box", c: [0, 46.4, 0.4], size: [8, 2.2, 1.6] }, style: "pinch" });
    K.anchor("mouth", { at: [0, 0, 72] }); K.cyl([0, 0, 36], 22.5, 36); },
  apply(K, st) { rotPivot(K.inst.pivots.lid, 105 * clamp(st.open)); } });
KIT.def("matka", { label: "clay water pot (matka) on a ring", size: [42, 42, 50], place: "surface",
  build(K, o) { const clay = o.col || "#b5562f";
    K.m(torus(10, 2.6, { ts: 26, rs: 8 }), "#8e6a3c", { at: [0, 0, 2.6] });
    K.m(lathe([[0.01, 2.4], [8, 2.8], [14, 6], [19, 16], [20.2, 24], [18.6, 32], [13, 38.4], [9.2, 40.6], [8.6, 42.4], [10, 44], [10.4, 45.2], [9.6, 45.6]], 32), clay);
    K.m(lathe([[20.25, 20], [20.25, 22.5]], 32), shade(clay, -0.22)); K.m(lathe([[19.5, 28.5], [19.3, 29.5]], 32), shade(clay, 0.15));
    K.m(lathe([[11.2, 45.2], [11, 45.6], [9, 46.2], [0.01, 46.6]], 24), "#c9ced3"); // steel plate lid
    K.m(lathe([[3.9, 46.6], [3.4, 55], [0.01, 55.2]], 18), "#d8dde2", { name: "tumbler" }); // a steel tumbler upside down on it... (mouth down)
    K.grip("neck", { at: [10.4, 0, 43], into: [-1, 0, 0], thumb: [0, 0, 1], prim: { type: "cyl", c: [0, 0, 43], axis: [0, 0, 1], r: 9.5, h: 4 }, style: "power" });
    K.anchor("mouth", { at: [0, 0, 45.6] }); K.cyl([0, 0, 23], 20.3, 23); } });
