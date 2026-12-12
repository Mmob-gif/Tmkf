// fort.js - a hill fort (Rajput / Maratha style) that SITS ON the land: every wall and bastion carries a battered stone
// foundation skirt that goes `foot` cm below its base (default 900), so on an uneven plateau or a slope the fort never
// floats and never shows a gap under it. Put it on a terrain plateau: makeTerrain({ hills: [{ c, r, h, plateau: { r, z } }] })
// and place the fort at [c.x, c.y, T.groundUnder(c.x, c.y, radius)] - the skirt hides the rest.
//
//   makeKit("fort", { w: 6000, d: 4600, h: 950, foot: 900, stone: "#b89c74", palace: true, gateSide: "front" })
//   parts : curtain walls (battered, kangura merlons, wall walk), round bastions (corners + middles) with chhatris,
//           gatehouse (pointed arch, jharokha balcony, two spiked wooden gate leaves), inner palace (arched arcade,
//           domed roof, corner chhatris), stairs up to the wall walk, courtyard floor, a ramp road out of the gate
//   states: gate 0..1 (both leaves swing inwards), flags (bool)
//   anchors: gateOut (outside, on the ramp foot), gateIn, court, palaceDoor, stairFoot, stairTop, rampart, bastion<i>
import * as THREE from "three";
import { KIT, rotPivot } from "./kit.js";
import { G, mesh, box, cyl, lathe, extrude, rectPts, archPts, merge, ellipsoid } from "../core/geo.js";
import { toon, canvasTex, MAT, shade } from "../core/mat.js";
import { D2R, rng } from "../core/util.js";
import { WALLTEX, wallSeg, local } from "./buildings.js";

// stone that tiles in cm on any geometry: extrudes carry cm UVs (rep 1/cm); cylinders / boxes get their own repeat
const SM = new Map();
function stone(col, rx = 0, ry = 0) { const key = col + rx.toFixed(2) + ry.toFixed(2); if (SM.has(key)) return SM.get(key); const base = WALLTEX.stone(col); let t = base;
  if (rx) { t = base.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; } const m = toon("#ffffff", { map: t }); SM.set(key, m); return m; }
// a two-centred pointed arch: opening outline (x0..x1, from y0, springing at ys); arcOnly gives just the arch curve
function pointedArch(x0, x1, y0, ys, n = 8, arcOnly = false) { const w = x1 - x0, r = w * 0.62, mid = (x0 + x1) / 2, cr = x1 - r, cl = x0 + r, aa = Math.acos((mid - cr) / r), arc = [];
  for (let i = 1; i <= n; i++) { const a = (i / n) * aa; arc.push([cr + Math.cos(a) * r, ys + Math.sin(a) * r]); }
  for (let i = 1; i <= n; i++) { const a = Math.PI - aa + (i / n) * aa; arc.push([cl + Math.cos(a) * r, ys + Math.sin(a) * r]); }
  return arcOnly ? arc : [[x0, y0], [x1, y0], [x1, ys], ...arc]; }
const circlePts = (r, n = 40) => [...Array(n)].map((_, i) => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r]);
// one kangura merlon (rounded-top battlement), in the xz plane, base on z 0, thickness d along y
const merlonGeo = (w, h, d) => extrude(archPts(-w / 2, w / 2, 0, h - w / 2, 6), d, { plane: "xz" });
function placeGeo(g, x, y, z, rotZ) { const c = g.clone(); c.rotateZ(rotZ); c.translate(x, y, z); return c; }

// a chhatri: square platform, 4 pillars, a chajja, a ribbed dome and a kalash finial (size s = pillar span)
function chhatri(K, at, s, col, o = {}) { const g = G("chhatri"); g.position.set(...at); K.add(g); const mat = toon(o.col || shade(col, 0.08)), dk = toon(shade(col, -0.18));
  g.add(mesh(box(s + 40, s + 40, 14), mat, { at: [0, 0, 7] }));
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(mesh(cyl(7, 9, s * 0.95, { seg: 10, base: true }), mat, { at: [x * s / 2, y * s / 2, 14] }));
  const zt = 14 + s * 0.95; g.add(mesh(box(s + 30, s + 30, 10), mat, { at: [0, 0, zt + 5] })); g.add(mesh(cyl((s + 60) / 2 * 1.2, (s + 30) / 2 * 1.2, 12, { seg: 4 }).rotateZ(Math.PI / 4), dk, { at: [0, 0, zt + 4] }));
  const R = s * 0.58; g.add(mesh(lathe([[R * 0.98, 0], [R, R * 0.25], [R * 0.95, R * 0.55], [R * 0.75, R * 0.85], [R * 0.42, R * 1.08], [R * 0.12, R * 1.22], [0.01, R * 1.26]], 24), mat, { at: [0, 0, zt + 10] }));
  g.add(mesh(lathe([[0.01, 0], [6, 2], [9, 10], [5, 18], [3, 26], [7, 32], [0.01, 44]], 10), toon("#c8a040"), { at: [0, 0, zt + 10 + R * 1.24] }));
  return g; }

KIT.def("fort", {
  label: "hill fort (walls, bastions, gate, palace)", place: "ground", size: [6000, 4600, 1500], uses: ["enter", "climb", "look out"], states: { gate: 0, flags: true },
  build(K, o) {
    const I = K.inst; I.walk = []; I.doors = []; const W = o.w ?? 6000, D = o.d ?? 4600, H = o.h ?? 950, FOOT = o.foot ?? 900, T = o.t ?? 320, col = o.stone || "#b89c74";
    const sm = stone(col), dark = toon(shade(col, -0.35)), trim = toon(shade(col, 0.1));
    const R = rng(o.seed || 5);
    // ---- curtain walls: battered outer face (local +y = outside, clockwise from above), vertical inner face, skirt to -FOOT
    const batter = 0.11 * (H + FOOT);
    const corners = [[-W / 2, D / 2], [W / 2, D / 2], [W / 2, -D / 2], [-W / 2, -D / 2]]; // clockwise seen from above: N edge first (+y = front)
    const gateW = o.gateW ?? 380, gateH = o.gateH ?? 620, gh = { w: gateW + 520, d: T + 360 }; // gatehouse block size
    const merl = merlonGeo(64, 110, 40), merlGeos = [];
    const curtain = (a, b, skipMid) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), yaw = Math.atan2(-dy, dx) / D2R, mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const segs = skipMid ? [[-L / 2, -gh.w / 2], [gh.w / 2, L / 2]] : [[-L / 2, L / 2]];
      for (const [u0, u1] of segs) { const len = u1 - u0, uc = (u0 + u1) / 2;
        const prof = [[-T / 2, -FOOT], [T / 2 + batter, -FOOT], [T / 2, H], [-T / 2, H]];
        K.m(extrude(prof, len, { plane: "yz" }), sm, { at: local(mid, yaw, [uc, 0, 0]), yaw });
        // outer parapet with kangura merlons and arrow slits, inner low parapet
        K.m(box(len, 44, 60), sm, { at: local(mid, yaw, [uc, T / 2 - 22, H + 30]), yaw });
        K.m(box(len, 30, 50), sm, { at: local(mid, yaw, [uc, -T / 2 + 15, H + 25]), yaw });
        const n = Math.floor(len / 110); for (let i = 0; i < n; i++) { const u = u0 + (i + 0.5) * (len / n), p = local(mid, yaw, [u, T / 2 - 22, H + 60]); merlGeos.push(placeGeo(merl, p[0], p[1], p[2], -yaw * D2R)); }
        // a string course and a few drain spouts / loopholes on the outer face
        K.m(box(len, 16, 18), trim, { at: local(mid, yaw, [uc, T / 2 + 6, H - 40]), yaw });
        const ns = Math.floor(len / 520); for (let i = 0; i < ns; i++) { const u = u0 + (i + 0.5) * (len / ns); K.m(box(14, 6, 50), dark, { at: local(mid, yaw, [u, T / 2 + 1 + batter * 0.25, H * 0.62]), yaw }); }
        K.box(local(mid, yaw, [uc, batter / 2, (H + 110 - FOOT) / 2]), [len / 2, T / 2 + batter / 2, (H + 110 + FOOT) / 2], { yaw });
        I.walk.push({ c: local(mid, yaw, [uc, 0, 0]).slice(0, 2), hw: len / 2, hd: T / 2 - 50, z: H, yaw }); }
      return { mid, yaw, L }; };
    const gateSideIdx = 0; const walls = corners.map((a, i) => curtain(a, corners[(i + 1) % 4], i === gateSideIdx));
    // ---- bastions: round, battered, at the corners and the middles of the long walls (not on the gate side's middle)
    const bR = o.bastionR ?? 360, bH = H + 120, bast = [...corners]; if (W > 3500) bast.push([0, -D / 2]); if (D > 3500) bast.push([-W / 2, 0], [W / 2, 0]);
    bast.forEach((p, i) => { const hh = bH + FOOT, circ = 2 * Math.PI * bR;
      K.m(cyl(bR, bR + batter * 0.9, hh, { seg: 40, base: true }), stone(col, circ / 240, hh / 240), { at: [p[0], p[1], -FOOT] });
      K.m(cyl(bR + 16, bR + 16, 18, { seg: 40 }), trim, { at: [p[0], p[1], bH - 40] });
      K.m(extrude(circlePts(bR + 4), 60, { holes: [circlePts(bR - 40).reverse()], centre: false }), sm, { at: [p[0], p[1], bH] });
      const nm = Math.floor(circ / 120); for (let k = 0; k < nm; k++) { const a = (k / nm) * Math.PI * 2; merlGeos.push(placeGeo(merl, p[0] + Math.cos(a) * (bR - 18), p[1] + Math.sin(a) * (bR - 18), bH + 60, a - Math.PI / 2)); }
      K.m(cyl(bR - 40, bR - 40, 6, { seg: 40 }), toon(shade(col, -0.1)), { at: [p[0], p[1], bH + 3] });
      if (i < 4 && o.chhatris !== false) chhatri(K, [p[0] * 0.985, p[1] * 0.985, bH + 6], 190, col);
      if (i >= 4) { const L = Math.hypot(p[0], p[1]) || 1, dx = p[0] / L, dy = p[1] / L; const cn = K.m(cyl(12, 17, 190, { seg: 12 }).rotateY(Math.PI / 2), toon("#3a3a38"), { at: [p[0] + dx * (bR - 30), p[1] + dy * (bR - 30), bH + 88] }); cn.rotation.z = Math.atan2(dy, dx);
        for (const sd of [-1, 1]) K.m(cyl(30, 30, 10, { seg: 14 }).rotateX(Math.PI / 2), toon("#4a3a2a"), { at: [p[0] + dx * (bR - 80) - dy * sd * 26, p[1] + dy * (bR - 80) + dx * sd * 26, bH + 36] }).rotation.z = Math.atan2(dy, dx); }
      K.cyl([p[0], p[1], (bH - FOOT) / 2], bR + batter * 0.45, (bH + FOOT) / 2);
      K.anchor("bastion" + (i + 1), { at: [p[0], p[1], bH + 6], yaw: Math.atan2(p[0], p[1]) / D2R }); I.walk.push({ c: [p[0], p[1]], r: bR - 40, z: bH + 6 }); });
    // ---- the gatehouse on the front (+y) wall: a tall block with a pointed arch through it, flanked by two bastions
    const gy = D / 2, gz = H + 220; {
      const hole = pointedArch(-gateW / 2, gateW / 2, 0, gateH - gateW * 0.45, 8);
      const shapeG = [[-gh.w / 2, -FOOT], [gh.w / 2, -FOOT], [gh.w / 2, gz], [-gh.w / 2, gz]];
      K.m(extrude(shapeG, gh.d, { plane: "xz", holes: [hole] }), sm, { at: [0, gy, 0] });
      // the dark passage lining (so the arch reads as deep) and its floor
      K.m(box(gateW - 4, gh.d - 6, 4), toon("#8d7a5e"), { at: [0, gy, 1] }); I.walk.push({ c: [0, gy], hw: gateW / 2, hd: gh.d / 2 + 10, z: 2 });
      K.m(extrude(hole.map(([x, z]) => [x * 1.06, z * 1.03]), 10, { plane: "xz", holes: [hole] }), trim, { at: [0, gy + gh.d / 2 + 4, 0] });
      // jharokha balcony over the arch: brackets, a box, three little arches, a curved roof
      const jz = gateH + 90, jy = gy + gh.d / 2; K.m(box(340, 70, 24), trim, { at: [0, jy + 35, jz] });
      for (const x of [-140, 0, 140]) K.m(box(26, 60, 50), trim, { at: [x, jy + 25, jz - 36] });
      K.m(box(320, 60, 130, { base: true }), sm, { at: [0, jy + 32, jz + 12] });
      for (const x of [-100, 0, 100]) K.m(extrude(archPts(-34, 34, 0, 60, 8), 6, { plane: "xz" }), dark, { at: [x, jy + 63, jz + 22] });
      K.m(box(380, 110, 16, { r: 2 }), trim, { at: [0, jy + 32, jz + 150] }); for (const x of [-110, 0, 110]) K.m(lathe([[44, 0], [42, 14], [32, 30], [16, 42], [0.01, 46]], 16), toon(shade(col, 0.16)), { at: [x, jy + 32, jz + 158] });
      // merlons on the gatehouse top
      const n = Math.floor(gh.w / 110); for (let i = 0; i < n; i++) { const u = -gh.w / 2 + (i + 0.5) * gh.w / n; merlGeos.push(placeGeo(merl, u, gy + gh.d / 2 - 22, gz, 0)); }
      // two flanking bastions, a step taller
      for (const s of [-1, 1]) { const p = [s * (gh.w / 2 + 120), gy + 200], hh = gz + 60 + FOOT, circ = 2 * Math.PI * 300; K.m(cyl(300, 300 + batter * 0.9, hh, { seg: 40, base: true }), stone(col, circ / 240, hh / 240), { at: [p[0], p[1], -FOOT] });
        K.m(cyl(316, 316, 18, { seg: 40 }), trim, { at: [p[0], p[1], gz + 20] }); const nm = Math.floor(circ / 120); for (let k = 0; k < nm; k++) { const a = (k / nm) * Math.PI * 2; merlGeos.push(placeGeo(merl, p[0] + Math.cos(a) * 282, p[1] + Math.sin(a) * 282, gz + 60, a - Math.PI / 2)); }
        K.m(cyl(290, 290, 60, { seg: 40 }), sm, { at: [p[0], p[1], gz + 30] }); K.cyl([p[0], p[1], (gz + 60 - FOOT) / 2], 300 + batter * 0.45, (gz + 60 + FOOT) / 2); }
      K.box([-(gh.w / 2 + gateW / 2) / 2, gy, (gz - FOOT) / 2], [(gh.w / 2 - gateW / 2) / 2, gh.d / 2, (gz + FOOT) / 2]);
      K.box([(gh.w / 2 + gateW / 2) / 2, gy, (gz - FOOT) / 2], [(gh.w / 2 - gateW / 2) / 2, gh.d / 2, (gz + FOOT) / 2]);
      K.box([0, gy, (gateH + gz) / 2], [gateW / 2, gh.d / 2, (gz - gateH) / 2]);
      // gate leaves (teak with iron bands and elephant spikes), hinged at the arch jambs, swinging inwards (-y)
      const leafH = gateH - gateW * 0.45, ly = gy - gh.d / 2 + 60, wood = toon("#6b4526", { map: WALLTEX.wood("#7a5030") }), iron = toon("#2e2c2a");
      K.m(extrude([[-gateW / 2, leafH], [gateW / 2, leafH], ...pointedArch(-gateW / 2, gateW / 2, leafH, leafH, 8, true).slice(0, -1)], 16, { plane: "xz" }), wood, { at: [0, ly, 0] });
      for (const s of [-1, 1]) { const pv = K.pivot("gate" + (s < 0 ? "L" : "R"), [s * gateW / 2, ly, 0], "z"); const lw = gateW / 2 - 2;
        K.m(box(lw, 16, leafH - 4, { base: true }), wood, { at: [-s * lw / 2, 0, 2], parent: pv });
        for (const z of [60, leafH * 0.38, leafH * 0.7, leafH - 50]) K.m(box(lw, 4, 12), iron, { at: [-s * lw / 2, 10, z], parent: pv });
        const sp = merge([...Array(12)].map((_, k) => { const c = new THREE.ConeGeometry(4.5, 22, 8); return c.translate(-s * (22 + (k % 3) * (lw - 44) / 2), 20, 170 + Math.floor(k / 3) * 70); }));
        K.m(sp, iron, { parent: pv }); K.m(box(8, 6, 40), iron, { at: [-s * (lw - 14), 12, leafH * 0.45], parent: pv });
        K.box([-s * lw / 2, 0, leafH / 2], [lw / 2, 9, leafH / 2], { pivot: "gate" + (s < 0 ? "L" : "R") }); I.doors.push({ id: "gate", pv, s }); }
    }
    // the merlons, merged
    K.m(merge(merlGeos), sm);
    // ---- courtyard floor (walk) and a well-worn path from the gate to the palace
    const ci = [W - 2 * T + 60, D - 2 * T + 60]; K.m(box(ci[0], ci[1], FOOT, { base: true }), stone("#b39f7c", ci[0] / 240, ci[1] / 240), { at: [0, 0, -FOOT] });
    I.walk.push({ c: [0, 0], hw: ci[0] / 2, hd: ci[1] / 2, z: 0 });
    // ---- stairs up to the wall walk, along the inside of the front wall (left of the gate)
    { const nst = Math.ceil(H / 24), run = 34, sw = 150, x0 = -gh.w / 2 - 480, y = D / 2 - T / 2 - sw / 2; const steps = [];
      for (let i = 0; i < nst; i++) { const z1 = ((i + 1) * H) / nst; steps.push(box(run + 1, sw, z1 + FOOT * 0, { base: true }).translate(x0 - i * run - run / 2, y, 0)); }
      K.m(merge(steps), sm); K.box([x0 - (nst * run) / 2, y, H / 2], [(nst * run) / 2, sw / 2, H / 2]);
      K.anchor("stairFoot", { at: [x0 + 60, y, 0], yaw: -90 }); K.anchor("stairTop", { at: [x0 - nst * run - 40, y + sw / 2 + 60, H], yaw: 0 });
      I.walk.push({ ramp: true, a: [x0, y, 0], b: [x0 - nst * run, y, H], hw: sw / 2 }); }
    // ---- the palace (mahal): arcade storey, roof terrace, central dome on a drum, corner chhatris
    if (o.palace !== false) { const pw = o.palaceW ?? Math.min(2200, W * 0.4), pd = o.palaceD ?? Math.min(1200, D * 0.3), ph = 620, py = -D / 2 + T + pd / 2 + 450;
      const pc = [[-pw / 2, py + pd / 2], [pw / 2, py + pd / 2], [pw / 2, py - pd / 2], [-pw / 2, py - pd / 2]]; const nA = Math.max(3, Math.round(pw / 360));
      const arches = (L, n) => [...Array(n)].map((_, i) => ({ u: -L / 2 + (i + 0.5) * L / n, w: (L / n) * 0.62, z0: 0, z1: ph * 0.72, arch: true }));
      const pz = 60; const wls = pc.map((a, i) => wallSeg(K, a, pc[(i + 1) % 4], { z0: pz, h: ph, t: 60, mat: sm, band: false, holes: i === 0 ? arches(pw, nA) : i === 2 ? arches(pw, nA) : arches(pd, Math.max(2, Math.round(pd / 360))) }));
      void wls; K.m(box(pw - 80, pd - 80, 4), toon("#5c4c3a"), { at: [0, py, pz + 2] }); I.walk.push({ c: [0, py], hw: pw / 2 - 60, hd: pd / 2 - 60, z: pz + 4 });
      K.m(box(pw - 80, pd - 80, 4), toon("#4a3c2e"), { at: [0, py, pz + ph - 2] });
      { const y0 = py + pd / 2 + 140, y1 = D / 2 - T / 2; K.m(box(240, y1 - y0, 3), toon("#9a8460"), { at: [0, (y0 + y1) / 2, 1.5] }); }
      // plinth + steps to the front arcade
      K.m(box(pw + 120, pd + 120, pz, { base: true }), trim, { at: [0, py, 0] }); K.m(box(pw * 0.4, 80, 30, { base: true }), trim, { at: [0, py + pd / 2 + 100, 0] });
      // roof slab, chajja, parapet with little merlons
      K.m(box(pw + 80, pd + 80, 30), trim, { at: [0, py, pz + ph + 15] }); K.m(box(pw + 30, pd + 30, 60, { base: true }), sm, { at: [0, py, pz + ph] });
      K.m(box(pw + 40, pd + 40, 4), toon("#6a5a44"), { at: [0, py, pz + ph + 62] });
      const pm = []; for (const [a, b] of [[pc[0], pc[1]], [pc[1], pc[2]], [pc[2], pc[3]], [pc[3], pc[0]]]) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(L / 80); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; pm.push(placeGeo(merlonGeo(36, 60, 20), x * 1.01, py + (y - py) * 1.02, pz + ph + 60, Math.atan2(b[1] - a[1], b[0] - a[0]))); } }
      K.m(merge(pm), trim);
      // the drum and the dome
      const dr = Math.min(pw, pd) * 0.28; K.m(cyl(dr, dr, 160, { seg: 32, base: true }), stone(col, 2 * Math.PI * dr / 240, 160 / 240), { at: [0, py, pz + ph + 60] });
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; K.m(extrude(archPts(-16, 16, 0, 70, 6), 6, { plane: "xz" }), dark, { at: [Math.cos(a) * (dr + 1), py + Math.sin(a) * (dr + 1), pz + ph + 90], yaw: 90 - a / D2R }); }
      const dR = dr * 1.04; K.m(lathe([[dR, 0], [dR * 1.08, dR * 0.3], [dR * 1.04, dR * 0.62], [dR * 0.86, dR * 0.92], [dR * 0.55, dR * 1.18], [dR * 0.2, dR * 1.36], [0.01, dR * 1.42]], 32), toon(shade(col, 0.16)), { at: [0, py, pz + ph + 220] });
      K.m(lathe([[0.01, 0], [12, 4], [18, 20], [10, 36], [6, 50], [14, 62], [0.01, 90]], 12), toon("#c8a040"), { at: [0, py, pz + ph + 218 + dR * 1.4] });
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) chhatri(K, [x * (pw / 2 - 90), py + y * (pd / 2 - 90), pz + ph + 62], 130, col);
      K.anchor("palaceDoor", { at: [0, py + pd / 2 + 180, 0], yaw: 180 }); K.anchor("palaceIn", { at: [0, py, pz + 4], yaw: 0 }); K.anchor("palaceRoof", { at: [0, py + pd / 2 - 120, pz + ph + 66], yaw: 0 }); }
    // ---- flags on the gate bastions
    for (const s of [-1, 1]) { const pv = K.pivot("flag" + (s < 0 ? "L" : "R"), [s * (gh.w / 2 + 120), gy + 200, gz + 60], "z"); K.m(cyl(3, 4, 420, { seg: 8, base: true }), toon("#4a3a2a"), { parent: pv });
      K.m(extrude([[0, 0], [150, -20], [140, -55], [0, -80]], 1.5, { plane: "xz" }), toon("#e08a1e", { side: "double" }), { at: [4, 0, 410], parent: pv, name: "flagCloth" + (s < 0 ? "L" : "R") }); }
    // ---- ramp road from the gate down the slope (a sloped causeway on its own battered foot)
    { const rl = o.rampL ?? 1800, rw = gateW + 160, drop = o.rampDrop ?? 0; const y0 = gy + gh.d / 2, prof = [[0, 0], [rl, -drop], [rl, -drop - FOOT], [0, -FOOT]];
      K.m(extrude(prof.map(([u, z]) => [u, z]), rw, { plane: "yz" }).translate(0, 0, 0), toon("#ffffff", { map: WALLTEX.stone("#a99272") }), { at: [0, y0, 0] });
      I.walk.push({ ramp: true, a: [0, y0, 0], b: [0, y0 + rl, -drop], hw: rw / 2 });
      K.anchor("gateOut", { at: [0, y0 + Math.min(rl - 100, 600), -drop * Math.min(1, 600 / rl)], yaw: 180 }); }
    K.anchor("gateIn", { at: [0, gy - gh.d / 2 - 200, 0], yaw: 180 }); K.anchor("court", { at: [0, 0, 0], yaw: 180 });
    K.anchor("rampart", { at: [W / 4, D / 2 - T / 2 + 20, H], yaw: 0 });
    I.footprint = { hw: W / 2 + bR, hd: D / 2 + bR + 400, foot: FOOT }; void R;
  },
  apply(K, st, f) { const I = K.inst; const a = (st.gate ?? 0) * 92; if (I.parts.gateL) rotPivot(I.parts.gateL, -a); if (I.parts.gateR) rotPivot(I.parts.gateR, a);
    for (const s of ["L", "R"]) { const pv = I.parts["flag" + s]; if (!pv) continue; pv.visible = st.flags !== false; const c = I.parts["flagCloth" + s]; if (c) c.rotation.z = Math.sin(f * 0.21 + (s === "L" ? 0 : 1.7)) * 0.18; } },
});
