// hair.js - hair that follows the skull: a cap grown from the scalp up to a real hairline (forehead, temples, above the ears,
// nape), then the style's volume (bun, ponytail, braid, long fall, jata) and facial hair (beard, moustache).
// Hair that falls onto the back / chest is skinned head -> neck -> chest along its length, so it lies on the body and the clothes
// (never through them) and moves with the head.
import * as THREE from "three";
import { mesh, tube, sphere, ellipsoid, merge, loft, G, torus } from "../core/geo.js";
import { toon } from "../core/mat.js";
import { V, D2R, clamp, lerp, rng, shade, fbm, sm } from "../core/util.js";
import { headGeo, torsoPoint, autoSkin, skinned } from "./body.js";
import { hairMats, strandTex, lockGeo, lockW, lockT, traceLock, flowAway, flowToward, flowDown, fibo, dirOf, addShaded } from "./locks.js";

// hairline elevation (degrees above the head centre's horizontal plane) as a function of the azimuth (0 = front, 180 = back)
function hairline(style, az) {
  const a = Math.abs(az); if (style === "bald") return 90;
  const front = style === "receding" ? 36 : 24, temple = 16, ear = -2, back = -38; // above the ears, down to the nape
  if (a < 40) return lerp(front, temple + 4, sm(a / 40)); if (a < 80) return lerp(temple + 4, temple - 2, (a - 40) / 40); if (a < 110) return lerp(temple - 2, ear, (a - 80) / 30); return lerp(ear, back, sm((a - 110) / 70));
}
// the scalp cap: skull vertices above the hairline pushed out by thickness (with soft volume on top), below it tucked inside
function capGeo(M, style, thick, seed = 1) {
  const g = headGeo(M), P = g.attributes.position, r = M.rH; const rnd = rng(seed);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); const az = Math.atan2(x, y) / D2R, el = Math.atan2(z, Math.hypot(x, y)) / D2R;
    const hl = hairline(style, az), inside = el - hl; const len = Math.hypot(x, y, z); const k = clamp(inside / 9 + 0.5);
    const top = clamp((el - 20) / 60); let t = thick * (0.55 + 0.45 * top) * (1 + 0.12 * fbm(x * 0.2, y * 0.2, z * 0.2 + seed, 3));
    if (style === "short" || style === "crew") t *= 0.85; const s = (len + lerp(-0.6, t, sm(k))) / len; // continuous: the edge is the smooth line where the offset crosses zero (no stair steps on the grid)
    P.setXYZ(i, x * s, y * s, z * s); }
  P.needsUpdate = true; g.computeVertexNormals(); return g;
}
// a point on the head surface (head-local) at azimuth az (0 front), elevation el, plus out cm
function headPt(M, az, el, out = 0) { const r = M.rH; const a = az * D2R, e = el * D2R; let x = Math.sin(a) * Math.cos(e), y = Math.cos(a) * Math.cos(e), z = Math.sin(e);
  const jaw = z < -0.1 ? 1 - 0.22 * Math.pow((-z - 0.1) / 0.9, 1.3) : 1; return [x * (r * 0.96 * jaw + out), y * (r * 0.97 + out), z * (r * 1.06 + out)]; }


// LOCKS over the scalp: roots spread evenly above the hairline, each traced along the style's flow; tips pointed
function headLocks(P, st, col) {
  const { C, M, headG } = P, s = M.H / 170, rr = rng((C.seed || 1) * 13 + 3), mats = hairMats(col, C.seed || 1);
  const gather = { bun: dirOf(180, 22), ponytail: dirOf(180, 5), braid: dirOf(180, 4), jata: dirOf(160, 64) }[st];
  const W = st === "side" ? dirOf(-28, 60) : dirOf(172, 66);
  const flow = gather ? flowToward(gather) : st === "long" ? flowDown(0.7)
    : (d) => { const t = flowAway(W)(d); return d[1] > 0.55 && st !== "side" ? V.add(t, [0.3 * d[1], 0, 0]) : t; }; // a short cut combed forward and a little to one side in front
  const short = st === "short" || st === "crew" || st === "receding" || st === "side";
  const L = { short: 7.5, crew: 4.5, receding: 6.5, side: 10, long: 14 }[st] ?? 30, wid = { crew: 1.05, short: 1.4, receding: 1.35, side: 1.6 }[st] ?? 1.7;
  const thickAll = (st === "crew" ? 0.5 : st === "long" ? 1.4 : 1.0) * s, roots = fibo(st === "crew" ? 460 : gather ? 440 : 340, C.seed || 1).filter(([az, el]) => el > hairline(st, az) + 1.5 && (!gather || V.dot(dirOf(az, el), gather) < Math.cos(14 * D2R)));
  const geos = [];
  for (const root of roots) { const j = rr(), myL = L * (0.75 + 0.5 * j) * s, front = Math.abs(root[0]) < 45;
    const tr = traceLock(root, flow, (az, el, out) => headPt(M, az, el, out), { stepDeg: 3.5, turn: 0.5,
      out: (tv) => 0.35 * s + Math.min(thickAll, tv * thickAll / 55) + j * 0.15 * s,
      stop: (d, len, tv) => { const az = Math.atan2(d[0], d[1]) / D2R, el = Math.asin(d[2]) / D2R; if (gather) return V.dot(d, gather) > Math.cos(9 * D2R) || len > 40 * s;
        if (len > myL) return true; return el < hairline(st, az) - (front ? (st === "receding" ? 1 : 6) : st === "long" ? 14 : 1.5); } });
    if (tr.pts.length < 3) continue;
    geos.push(lockGeo(tr.pts, tr.ups, lockW(wid * s * (0.8 + 0.4 * rr()), { tip: gather ? 0.85 : 0.5 }), lockT(0.3 * s), { vScale: 8, v0: rr() * 3, twist: (t) => (rr() - 0.5) * 0.2 * t })); }
  addShaded(headG, geos, mats, "hairLocks");
}
export function buildHair(P) {
  const { C, M, skel, group, headG } = P, H = M.H, hc = P.headC; const st = (C.hair && C.hair.style) || "short", col = (C.hair && C.hair.col) || "#1e1612";
  const mat = toon(col), dark = toon(shade(col, -0.25)), light = toon(shade(col, 0.18));
  const toChar = (p) => V.add(p, hc); // head-local (rest) -> char rest space
  // 1. scalp cap
  if (st !== "bald") { const thick = { short: 1.1, crew: 0.55, bun: 0.9, ponytail: 0.9, braid: 0.9, long: 1.4, jata: 1.6, side: 1.3, curly: 2.4, receding: 0.8 }[st] ?? 1;
    // the scalp cap is now only the under-layer (darker, thin) that fills between the locks grown over it
    headG.add(mesh(capGeo(M, st, (st === "jata" || st === "curly" ? thick : 0.45 + thick * 0.25) * (H / 170), C.seed), st === "curly" ? mat : hairMats(col, C.seed || 1)[1], { name: "hairCap" }));
    if (st !== "curly") headLocks(P, st, col); }
  // parting line (a thin darker groove) for neat styles
  // 2. style volume
  if (st === "bun") { const c = headPt(M, 180, 22, 3.2 * (H / 170)), rb = M.rH * 0.36, b = sphere(rb * 0.94, { seg: 20, rows: 14 }); b.scale(1, 0.85, 0.9).translate(...c); headG.add(mesh(b, toon(shade(col, -0.22)), { name: "bun" }));
    // locks wound round the bun: each a spiral over the ball, tucked in at its end
    const A = V.norm(c), e1 = V.norm(V.cross(A, [0, 0, 1])), e2 = V.cross(A, e1), mats = hairMats(col, (C.seed || 1) + 5), geos = [], rr = rng((C.seed || 1) + 9), s1 = H / 170;
    for (let k = 0; k < 11; k++) { const a0 = (k / 11) * Math.PI * 2 + rr(), pts = [], ups = []; for (let i = 0; i <= 16; i++) { const u = i / 16, a = a0 + u * 4.6, lat = lerp(-55, 62, u) * D2R;
        const d = V.add(V.mul(V.add(V.mul(e1, Math.cos(a)), V.mul(e2, Math.sin(a))), Math.cos(lat)), V.mul(A, Math.sin(lat))), sc = [1, 0.85, 0.9]; const q = V.add(c, [d[0] * rb * sc[0] * (1.03 + 0.01 * k), d[1] * rb * sc[1] * (1.03 + 0.01 * k), d[2] * rb * sc[2] * (1.03 + 0.01 * k)]); pts.push(q); ups.push(V.norm(d)); }
      geos.push(lockGeo(pts, ups, lockW(1.5 * s1, { tip: 0.75 }), lockT(0.32 * s1), { vScale: 7 })); }
    addShaded(headG, geos, mats, "bunLocks");
    headG.add(mesh(torus(M.rH * 0.2, 0.5, { rs: 6, ts: 20 }).rotateX(Math.PI / 2).translate(c[0], c[1] + M.rH * 0.22, c[2]), toon("#c23b5a"), { name: "band" })); }
  if (st === "ponytail" || st === "braid") { // gathered at the back, then down the back (skinned so it lies on the shoulders / back)
    const base = headPt(M, 180, 5, 1.5), pts = [base]; const n = st === "braid" ? 9 : 6, len = (C.hair.len ?? (st === "braid" ? 0.26 : 0.18)) * H;
    for (let i = 1; i <= n; i++) { const u = i / n; const z = hc[2] + base[2] - u * len; const back = torsoPoint(M, Math.max(z, 0.55 * H), 180, 2.2 + (1 - u) * 1.5); pts.push(V.sub([back[0] + Math.sin(u * 3) * 1.2, back[1], z], hc)); }
    const gpts = pts.map(toChar); let geo;
    if (st === "braid") { const parts = []; const cur = new THREE.CatmullRomCurve3(gpts.map((p) => new THREE.Vector3(...p)));
      for (let i = 0; i < 16; i++) { const u = (i + 0.5) / 16, p = cur.getPointAt(u), t = cur.getTangentAt(u); const r = M.rH * (0.17 - u * 0.07); const e = ellipsoid(r * 1.1, r * 0.8, r * 1.45, { seg: 12, rows: 8 }); e.lookAt(t); e.rotateZ((i % 2 ? 1 : -1) * 0.5); e.translate(p.x + (i % 2 ? 0.6 : -0.6), p.y, p.z); parts.push(e); }
      parts.push(sphere(M.rH * 0.08, { seg: 10 }).translate(...gpts[gpts.length - 1])); geo = merge(parts);
      // ribbon at the end
      const endp = gpts[gpts.length - 1]; const rib = merge([ellipsoid(2, 1, 3, { seg: 8 }).translate(endp[0] - 2, endp[1] - 0.6, endp[2] + 2), ellipsoid(2, 1, 3, { seg: 8 }).translate(endp[0] + 2, endp[1] - 0.6, endp[2] + 2)]);
      group.add(skinned(autoSkin(rib, skel, { chest: 1, spine: 0.5 }), toon("#d23a6a"), skel, { name: "ribbon" }));
    } else { // a ponytail: a bundle of locks round the tail's line, fanning a little and pointed at the ends
      const cur = new THREE.CatmullRomCurve3(gpts.map((p) => new THREE.Vector3(...p))), rnd = rng((C.seed || 1) + 21), parts = [], s1 = H / 170;
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2 + rnd() * 0.4, lenK = 0.8 + rnd() * 0.2, pts = [], ups = [];
        for (let i = 0; i <= 10; i++) { const u = (i / 10) * lenK, p = cur.getPointAt(u), t = cur.getTangentAt(u), tv = [t.x, t.y, t.z], e1 = V.norm(V.cross(tv, [1, 0, 0])), e2 = V.cross(tv, e1), rad = M.rH * (0.16 - 0.08 * u) + u * 1.2 * s1 * (k % 3) * 0.4, d = V.add(V.mul(e1, Math.cos(a)), V.mul(e2, Math.sin(a)));
          pts.push(V.add([p.x, p.y, p.z], V.mul(d, rad))); ups.push(d); }
        parts.push(lockGeo(pts, ups, lockW(1.7 * s1, { tip: 0.6 }), lockT(0.4 * s1), { vScale: 9 })); }
      parts.push(tube(gpts.slice(0, -1), (t) => M.rH * (0.15 - 0.08 * t), { rseg: 10, cap: true })); geo = merge(parts); }
    group.add(skinned(autoSkin(geo, skel, { head: 1.4, neck: 1, chest: 1, spine: 0.6 }, { tip: { head: V.add(hc, [0, 0, 6]) } }), hairMats(col, (C.seed || 1) + 2)[0], skel, { name: st })); }
  if (st === "long") { // a fall of hair over the back to the shoulder blades: lofted sheet following the back surface
    const rows = []; for (let i = 0; i <= 8; i++) { const u = i / 8, r = []; for (let j = 0; j <= 16; j++) { const az = lerp(95, 265, j / 16);
      if (u < 0.35) r.push(toChar(headPt(M, az, lerp(-5, -60, u / 0.35), 1.6))); else { const z = lerp(M.zNeck, (C.hair.to ?? 0.66) * H, (u - 0.35) / 0.65); r.push(torsoPoint(M, z, az > 180 ? az - 360 : az, 2.0 + (1 - u) * 1.4)); } } rows.push(r); }
    group.add(skinned(autoSkin(loft(rows, { closedRing: false }), skel, { head: 1.4, neck: 1, chest: 1, spine: 0.6 }, { tip: { head: V.add(hc, [0, 0, 6]) } }), toon(col, { side: "double" }), skel, { name: "longHair" })); }
  if (st === "jata") buildJata(P, mat, dark, light, toChar);
  if (st === "curly") { const rnd = rng(C.seed); for (let i = 0; i < 40; i++) { const az = rnd() * 360 - 180, el = hairline(st, az) + 4 + rnd() * (80 - hairline(st, az)); const p = headPt(M, az, el, 2.2); headG.add(mesh(sphere(M.rH * 0.13, { seg: 8, rows: 6 }).translate(...p), rnd() > 0.5 ? mat : dark)); } }
  // 3. facial hair
  const b = C.beard || {}; if (b.style && b.style !== "none") buildBeard(P, b);
  if (C.moustache || (b.style && b.style !== "stubble" && b.moustache !== false)) buildMoustache(P, (C.moustache && C.moustache.col) || b.col || col);
}
// JATA: matted locks (thick, lumpy, rope-like) of a sadhu: a wound coil on the crown + a mass of locks down the back
function buildJata(P, mat, dark, light, toChar) {
  const { C, M, skel, group, headG } = P, H = M.H, hc = P.headC, rnd = rng(C.seed + 7), s = H / 170;
  const cols = hairMats(C.hair.col, (C.seed || 1) + 4, { coarse: true, contrast: 0.6, horiz: true }); // matted locks: coarse strands along each rope, three shades
  // crown coil: three turns of a thick rope spiralling up on the crown (a jata bun is locks wound round themselves)
  const c0 = headPt(M, 160, 62, 1.5); const coil = []; for (let i = 0; i <= 60; i++) { const u = i / 60, a = u * Math.PI * 2 * 2.6, rr = M.rH * (0.42 - u * 0.22); coil.push(V.add(c0, [Math.cos(a) * rr, Math.sin(a) * rr * 0.9 - 1, u * M.rH * 0.55])); }
  headG.add(mesh(tube(coil, (t) => 2.1 * s * (1 - t * 0.3) * (1 + 0.15 * Math.sin(t * 40)), { rseg: 10, cap: true }), cols[0], { name: "jataCoil" }));
  headG.add(mesh(sphere(M.rH * 0.3, { seg: 16, rows: 10 }).scale(1, 0.95, 0.7).translate(c0[0], c0[1], c0[2] + M.rH * 0.12), dark));
  // locks: start round the back half of the scalp, fall over the nape, lie on the back of the robe down to mid-back
  const n = 26; for (let i = 0; i < n; i++) {
    const az = lerp(118, 242, (i + rnd() * 0.6) / n), el = lerp(-4, 30, rnd()); const start = toChar(headPt(M, az, el, 0.6));
    const len = (0.17 + rnd() * 0.12) * H, pts = [start]; const back = 180 + (az - 180) * 0.42; const phiB = back > 180 ? back - 360 : back; const side = false; // fan in toward the spine: matted locks lie on the upper back
    for (let k = 1; k <= 7; k++) { const u = k / 7; const zHead = start[2] - u * len;
      if (u < 0.25) { const p = toChar(headPt(M, az, lerp(el, -70, u / 0.25), 1.6 + u * 2)); pts.push(p); }
      else { const z = Math.max(zHead, 0.55 * H); const tp = torsoPoint(M, Math.min(z, M.zNeck - 0.01 * H), phiB * (side ? 0.97 : 1), 2.6 + rnd() * 0.8 + (1 - u) * 1.2); pts.push([tp[0] + (rnd() - 0.5) * 1.5, tp[1], z]); } }
    const r0 = (1.25 + rnd() * 0.55) * s, wob = rnd() * 10;
    const geo = tube(pts, (t) => r0 * (1 - Math.pow(t, 1.6) * 0.75) * (1 + 0.12 * Math.sin(t * 22 + wob) + 0.06 * Math.sin(t * 57 + wob)), { rseg: 8, cap: false, step: 1.5, flat: 0.7 });
    group.add(skinned(autoSkin(geo, skel, { head: 1.6, neck: 1.0, chest: 1.0, spine: 0.5 }, { tip: { head: V.add(hc, [0, -4, 4]) } }), cols[i % 3], skel, { name: "jataLock" }));
  }
  // a dense under-mass so no gaps show between the locks (matted hair is a mass, not separate fingers)
  const rows = []; for (let i = 0; i <= 6; i++) { const u = i / 6, r = []; for (let j = 0; j <= 14; j++) { const az = lerp(105, 255, j / 14);
    if (u < 0.3) r.push(toChar(headPt(M, az, lerp(10, -60, u / 0.3), 1.2))); else { const z = lerp(M.zNeck - 0.005 * H, 0.64 * H, (u - 0.3) / 0.7); r.push(torsoPoint(M, z, az > 180 ? az - 360 : az, 2.0)); } } rows.push(r); }
  group.add(skinned(autoSkin(loft(rows, { closedRing: false }), skel, { head: 1.4, neck: 1, chest: 1, spine: 0.5 }, { tip: { head: V.add(hc, [0, -4, 4]) } }), hairMats(C.hair.col, (C.seed || 1) + 4, { coarse: true, contrast: 0.6 })[1], skel, { name: "jataMass" }));
}
// BEARD: a U-shaped volume from the cheeks round the jaw; a long beard continues down in front of the neck and lies on the chest
function buildBeard(P, b) {
  const { C, M, skel, group, headG } = P, H = M.H, hc = P.headC, r = M.rH; const col = b.col || C.hair.col, mat = toon(col, { side: "double" }); const longB = b.style === "long", len = longB ? (b.len ?? 0.17) * H : b.style === "full" ? 0.04 * H : 0.015 * H;
  if (b.style === "stubble") { // a darker band painted round the jaw: a thin shell
    const g = headGeo(M), Pp = g.attributes.position; for (let i = 0; i < Pp.count; i++) { const x = Pp.getX(i), y = Pp.getY(i), z = Pp.getZ(i); const el = Math.atan2(z, Math.hypot(x, y)) / D2R; const k = el < -12 && y > -r * 0.2 ? 1.006 : 0.97; Pp.setXYZ(i, x * k, y * k, z * k); } Pp.needsUpdate = true;
    headG.add(mesh(g, toon(shade(C.skin, -0.18), { opacity: 0.8 }), { name: "stubble" })); return; }
  // rows from the top (cheek / lip line) down to the tip; columns across from ear to ear
  const rows = [], NR = longB ? 12 : 6, NC = 22;
  const chinZ = -r * 1.0; // head-local z of the chin underside
  for (let i = 0; i <= NR; i++) { const u = i / NR, row = [];
    for (let j = 0; j <= NC; j++) { const v = j / NC, az = lerp(-105, 105, v); const center = 1 - Math.abs(az) / 105; // 1 at the chin centre
      const topEl = lerp(-10, -38, sm(center * 1.3)); // high on the cheeks, lower in the middle (the mouth stays clear)
      if (!longB || u < 0.45) { const uu = longB ? u / 0.45 : u; const el = lerp(topEl, -86 + Math.abs(az) * 0.25, uu); row.push(V.add(headPt(M, az, el, 0.9 + uu * 1.4 * (H / 170)), hc)); }
      else { const uu = (u - 0.45) / 0.55; const z = lerp(hc[2] + chinZ * 1.02, hc[2] + chinZ - len, uu); const w = (1 - uu * 0.85) * r * 0.85; const yC = torsoPoint(M, Math.min(z, M.zNeck), 0, 0)[1];
        const yFront = Math.max(yC + 2.5 * (H / 170), hc[1] + lerp(r * 0.55, r * 0.2, uu)); const a = (v - 0.5) * Math.PI * 0.9; row.push([Math.sin(a) * w + Math.sin(uu * 7 + v * 3) * 0.4, yFront + Math.cos(a) * r * 0.22 * (1 - uu) + uu * 1.5, z]); } }
    rows.push(row); }
  // the beard: a textured under-mass (the sheet) with LOCKS over it, running down from the cheeks and jaw to pointed, uneven tips.
  // Locks start at every column, at a few depths, so the front is a mass of clumps (not a flat box); the outer ones curve in to the point.
  const mats = hairMats(col, (C.seed || 1) + 8, { coarse: longB, contrast: 0.7 }), s1 = H / 170, rnd = rng(C.seed + 3), skinB = { head: 2.2, neck: longB ? 0.8 : 0.1, chest: longB ? 0.9 : 0.01 };
  const geos = [];
  const axisY = hc[1] - r * 0.25; // the beard bulges out from a vertical line behind the mouth
  const upOf = (p) => V.norm([p[0] * 0.8, p[1] - axisY, 0.15]);
  for (let layer = 0; layer < 2; layer++) for (let j = 0; j <= NC; j += 1) { if (layer && (j % 2)) continue;
    const jj = clamp(j + (rnd() - 0.5) * 0.8, 0, NC), j0 = Math.floor(jj), fj = jj - j0, iEnd = Math.round(NR * (longB ? 0.78 + rnd() * 0.22 : 0.85 + rnd() * 0.15)), i0 = layer ? Math.round(NR * 0.12) : 0;
    const pts = [], ups = []; for (let i = i0; i <= iEnd; i++) { const a = rows[i][j0], b = rows[i][Math.min(NC, j0 + 1)], p = V.lerp(a, b, fj), up = upOf(p);
      const toMid = longB ? (i / NR) ** 1.5 * (0.5 - jj / NC) * r * 0.5 : 0; // long beard: outer locks draw in toward the point
      pts.push(V.add(V.add(p, [toMid, 0, 0]), V.mul(up, (0.55 + layer * 0.55) * s1 + Math.sin(i * 1.3 + j) * 0.15 * s1))); ups.push(up); }
    if (pts.length < 3) continue;
    geos.push(lockGeo(pts, ups, lockW((longB ? 1.7 : 1.25) * s1 * (0.8 + 0.4 * rnd()), { tip: 0.6 }), lockT(0.38 * s1), { vScale: 8, v0: rnd() * 4, twist: (t) => Math.sin(t * 5 + j) * 0.25 })); }
  const geo = loft(rows, { closedRing: false });
  group.add(skinned(autoSkin(geo, skel, skinB, { tip: { head: V.add(hc, [0, 2, 0]) }, pow: 4 }), mats[1], skel, { name: "beard" }));
  const by = mats.map(() => []); geos.forEach((g, k) => by[k % 3].push(g));
  by.forEach((list, k) => { if (list.length) group.add(skinned(autoSkin(merge(list), skel, skinB, { tip: { head: V.add(hc, [0, 2, 0]) }, pow: 4 }), mats[k], skel, { name: "beardLocks" + k })); });
}
// MOUSTACHE: locks from under the nose sweeping out and down over the lip corners (a bigger, droopier one on an elder)
function buildMoustache(P, col) { const { C, M, headG } = P, s1 = M.H / 170, mats = hairMats(col, (C.seed || 1) + 6, { contrast: 0.7 }), rnd = rng((C.seed || 1) + 17), geos = [], big = !!M.elder;
  for (const sd of [-1, 1]) for (let k = 0; k < 7; k++) { const az0 = sd * (2 + k * 2.6), el0 = -15.5 - (k % 2) * 1.2, az1 = sd * (big ? 40 : 32) + sd * rnd() * 4, el1 = big ? -34 : -25;
    const pts = [], ups = []; for (let i = 0; i <= 8; i++) { const u = i / 8, az = lerp(az0, az1, u ** 0.8), el = lerp(el0, el1, u ** 1.6) - Math.sin(u * Math.PI) * 1.5; const d = dirOf(az, el); pts.push(headPt(M, az, el, (0.9 + Math.sin(u * Math.PI) * (big ? 1.1 : 0.7) + k * 0.06) * s1)); ups.push(d); }
    geos.push(lockGeo(pts, ups, lockW((big ? 1.05 : 0.85) * s1, { tip: 0.5, root: 0.9 }), lockT(0.36 * s1), { vScale: 5, v0: rnd() * 3 })); }
  addShaded(headG, geos, mats, "moustache"); }
export { headPt };
