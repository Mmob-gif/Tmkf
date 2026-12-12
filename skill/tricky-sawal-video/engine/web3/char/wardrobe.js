// wardrobe.js - CLOTHES AS REAL LAYERS OVER THE WHOLE BODY.
// Every garment is cut from the body's own measurements (torso sections, limb radii) plus ease, skinned to the same skeleton,
// so it fits and moves with the body. Layers: the n-th garment sits outside the (n-1)-th (ease grows by layer).
// Long loose parts (robe / coat / kurta / saree / frock / dhoti skirts) are DRAPED every frame: threads hang from the hip ring
// under gravity, flow over thighs and seats, are pushed out of the legs (position-based cloth with collisions), trail motion.
//
// outfit entries (inner -> outer):
//   { kind: "shirt"|"tshirt"|"blouse"|"scrubs"|"kurta"|"robe"|"labcoat"|"jacket"|"sweater"|"vest", col, sleeve: "long"|"3q"|"short"|"none",
//     neck: "collar"|"round"|"v"|"mandarin"|"open", len: "tucked"|"hip"|"thigh"|"knee"|"calf"|"ankle", open (front), pocket, buttons, fit }
//   { kind: "pants"|"jeans"|"shorts"|"pyjama"|"salwar"|"dhoti"|"skirt"|"petticoat", col, len }
//   { kind: "saree", col, border, pallu: "L" } · { kind: "frock", col } · { kind: "shawl", col, over: "L" } (angavastram / dupatta)
//   { kind: "shoes"|"sandals"|"chappal"|"boots"|"bare", col }
import * as THREE from "three";
import { G, mesh, tube, loft, cyl, box, sphere, merge, ellipsoid } from "../core/geo.js";
import { toon } from "../core/mat.js";
import { V, D2R, clamp, lerp, shade, sm } from "../core/util.js";
import { torsoAt, torsoPoint, limbGeo, armPts, legPts, armRadius, legRadius, autoSkin, skinned, footGeo, rigidSkin } from "./body.js";

const LEN = { tucked: 0.535, hip: 0.49, thigh: 0.42, knee: 0.3, calf: 0.16, ankle: 0.065, floor: 0.02 };
const SLEEVE = { long: 0.985, "3q": 0.75, short: 0.34, cap: 0.16, none: 0 };
const FIT = { slim: 0.5, regular: 1.0, loose: 2.2 };

// a torso shell (garment body) from z0 up to z1 with ease (cm or fn(z)), neckline(phi)->z cap, open front half-angle(z) in degrees
export function shellGeo(M, o) {
  const n = o.n ?? 36, rows = o.rows ?? 24, H = M.H, z0 = o.z0, z1 = o.z1;
  const open = o.openHalf, rings = [];
  const ncol = n + (open ? 1 : 0); // phi: 0 = front, +90 = right. An open garment runs from +gap round the back to -gap (seam at the front)
  for (let i = 0; i <= rows; i++) { const zr = lerp(z0, z1, i / rows), r = [];
    for (let j = 0; j < ncol; j++) { let phi;
      if (open) { const oh = open(zr); phi = oh + (360 - 2 * oh) * (j / n); if (phi > 180) phi -= 360; } else phi = -180 + 360 * (j / n);
      const zc = o.neckline ? Math.min(zr, o.neckline(phi)) : zr; const e = (typeof o.ease === "function" ? o.ease(zc, phi) : o.ease) + (o.flare ? o.flare(zc) : 0);
      // map phi (front = 0) to the section angle convention of torsoPoint (0 = front, 90 = right)
      r.push(torsoPoint(M, zc, phi, e)); }
    rings.push(r); }
  return loft(rings, { closedRing: !open });
}
// limb sleeve / trouser leg
const sleeveGeo = (M, skel, s, t1, ease, o = {}) => limbGeo(armPts(skel.rest, s), (t) => armRadius(M, t), { t0: o.t0 ?? 0, t1, ease, cap: "start", rseg: 16 });
const pantLegGeo = (M, skel, s, t1, ease) => limbGeo(legPts(M, skel.rest, s), (t) => legRadius(M, t), { t0: 0.09, t1, ease, cap: false, rseg: 18 }); // starts below the hip line: the hips shell covers above

const TORSO_BONES = { pelvis: 1, spine: 1, chest: 1, neck: 0.8, clavR: 0.3, clavL: 0.3 };
export function buildWardrobe(P) {
  const { C, M, skel, group } = P, H = M.H; let layer = 0; P.wear = { feet: "bare" };
  // layer order is physical, not the order written: tucked tops, then bottoms, then untucked tops, outerwear, wraps, footwear
  const rank = (g) => { const k = g.kind; if (["pants", "jeans", "shorts", "pyjama", "salwar", "trousers", "dhoti", "skirt", "petticoat", "saree"].includes(k)) return k === "saree" ? 1.5 : 1;
    if (["labcoat", "jacket", "sweater", "vest"].includes(k)) return 3; if (["shawl", "angavastram", "dupatta", "sash"].includes(k)) return 4; if (["shoes", "boots", "sandals", "chappal"].includes(k)) return 5;
    return g.tuck || g.len === "tucked" || k === "blouse" ? 0 : 2; };
  const outfit = C.outfit.map((g, i) => [rank(g), i, g]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
  for (const g of outfit) {
    const k = g.kind, col = g.col || "#888", mat = toon(col, { side: "double" }), trim = toon(g.trim || shade(col, -0.18), { side: "double" }), fit = FIT[g.fit || "regular"];
    const e0 = 0.7 + fit + layer * 0.9; layer++;
    const add = (geo, cand, name, m = mat) => { const mm = skinned(autoSkin(geo, skel, cand), m, skel, { name: name || k, part: k }); group.add(mm); return mm; };
    if (["shirt", "tshirt", "blouse", "scrubs", "kurta", "robe", "labcoat", "jacket", "sweater", "vest", "frock"].includes(k)) {
      P.neckEase = Math.max(P.neckEase || 0, e0 + 0.8);
      const len = LEN[g.len || ({ kurta: "knee", robe: "ankle", labcoat: "knee", frock: "knee", blouse: "tucked", jacket: "hip", vest: "hip" }[k] || "hip")] * H;
      const neck = g.neck || ({ shirt: "collar", tshirt: "round", blouse: "round", scrubs: "v", kurta: "mandarin", robe: "round", labcoat: "open", jacket: "collar", sweater: "round", vest: "v", frock: "scoop" }[k]);
      const isOpen = k === "labcoat" || (k === "jacket" && g.open !== false) || g.open;
      const neckZ = M.zNeck + 0.022 * H, vDepth = neck === "v" ? 0.075 * H : neck === "open" ? 0.17 * H : 0;
      const neckline = (phi) => { const a = Math.abs(phi); if (vDepth && a < 38) return neckZ - vDepth * (1 - a / 38);
        if (neck === "scoop") return neckZ - 0.012 * H - (a < 80 ? 0.03 * H * Math.cos((a / 80) * Math.PI / 2) : 0) + (a > 120 ? 0.004 * H : 0); // a child's frock / blouse: open round scoop, the neck shows
        return neckZ + (a > 100 ? 0.006 * H : 0); };
      const skirtStart = len >= 0.455 * H ? len : 0.5 * H; // below the hips long garments are draped (they must swing round the legs)
      const openHalf = isOpen ? (z) => (z > 0.74 * H ? lerp(4, 26, clamp((z - 0.74 * H) / (0.06 * H))) : 4) : null;
      const draped = len < 0.455 * H, shellEase = (z) => e0 + (z < 0.56 * H ? 0.6 * sm(clamp((0.56 * H - z) / (0.05 * H))) + (0.56 * H - z) * 0.05 : 0);
      const shell = shellGeo(M, { z0: draped ? skirtStart - 0.028 * H : skirtStart, z1: neckZ + 0.012 * H, ease: (z) => e0 + (z < 0.56 * H ? 0.6 * sm(clamp((0.56 * H - z) / (0.05 * H))) + (0.56 * H - z) * 0.05 : 0), neckline, openHalf, n: 40 });
      clearLegs(shell, P, 0.62 * H, e0); add(shell, Object.assign({}, TORSO_BONES, { thighR: 0.2, thighL: 0.2 }), k + "Body");
      // sleeves
      const sl = SLEEVE[g.sleeve || ({ tshirt: "short", blouse: "short", scrubs: "short", vest: "none", frock: "cap", robe: "long" }[k] || "long")];
      if (sl > 0) for (const s of ["R", "L"]) { const bell = k === "robe" ? (t) => e0 + 0.5 + Math.max(0, t - 0.55) * 7 : (t) => e0 + 0.4 + (t > 0.6 ? (t - 0.6) * 1.5 : 0);
        add(sleeveGeo(M, skel, s, sl, bell), { ["clav" + s]: 0.4, ["upArm" + s]: 1, ["foreArm" + s]: 1, ["hand" + s]: 0.3, chest: 0.2 }, k + "Sleeve" + s);
        if (k !== "robe") { const cuff = limbGeo(armPts(skel.rest, s), (t) => armRadius(M, t), { t0: Math.max(0, sl - 0.05), t1: sl, ease: (t) => bell(t) + 0.35, cap: false }); add(cuff, { ["upArm" + s]: 1, ["foreArm" + s]: 1, ["hand" + s]: 0.3 }, k + "Cuff" + s, trim); } }
      // collar / neckline trims
      if (neck === "collar" || neck === "mandarin") { const ring = []; const rows = [neckZ - 0.004 * H, neckZ + (neck === "collar" ? 0.03 : 0.024) * H];
        const rings = rows.map((z, i) => { const out = []; for (let j = 0; j < 32; j++) { const phi = lerp(-160, 160, j / 31); const zz = z - (Math.abs(phi) < 40 ? (40 - Math.abs(phi)) * 0.0004 * H : 0); out.push(torsoPoint(M, Math.min(zz, M.zHeadJ), phi, e0 + 0.6 + i * 0.4)); } return out; });
        add(loft(rings, { closedRing: false }), { neck: 1, chest: 0.6, head: 0.2 }, k + "Collar", trim);
        if (neck === "collar") for (const sd of [-1, 1]) { // the two fold-down points of a shirt collar
          const a = torsoPoint(M, neckZ + 0.012 * H, sd * 12, e0 + 1.2), b = torsoPoint(M, neckZ - 0.035 * H, sd * 22, e0 + 1.0), c = torsoPoint(M, neckZ + 0.004 * H, sd * 48, e0 + 1.3);
          add(triGeo(a, b, c, 0.5), { chest: 1, neck: 0.6 }, k + "CollarTip", trim); } }
      if (neck === "round" || neck === "v" || neck === "scoop") { const pts = []; for (let j = 0; j <= 40; j++) { const phi = lerp(-180, 180, j / 40); pts.push(torsoPoint(M, neckline(phi), phi, e0 + 0.35)); }
        add(tube(pts, 0.006 * H, { closed: true, rseg: 6, flat: 0.5 }), { neck: 0.6, chest: 1 }, k + "Neck", trim); }
      if (neck === "open") { // a coat: notched lapels folded back on the chest + collar round the back of the neck
        for (const sd of [-1, 1]) { const pts = [[sd * 6, neckZ + 0.004 * H], [sd * 24, neckZ - 0.02 * H], [sd * 36, 0.745 * H], [sd * 10, 0.70 * H], [sd * 5, 0.745 * H]];
          add(patchGeo(M, pts, e0 + 0.7), { chest: 1, spine: 0.4, neck: 0.3 }, k + "Lapel", toon(shade(col, -0.06), { side: "double" })); }
        const back = []; for (let i = 0; i < 2; i++) { const r = []; for (let j = 0; j <= 24; j++) { const phi = lerp(30, 330, j / 24); r.push(torsoPoint(M, neckZ - 0.006 * H + i * 0.026 * H, phi > 180 ? phi - 360 : phi, e0 + 0.6 + i * 0.4)); } back.push(r); }
        add(loft(back, { closedRing: false }), { neck: 1, chest: 0.6 }, k + "Collar", toon(shade(col, -0.06), { side: "double" })); }
      // placket + buttons
      if (g.buttons !== false && ["shirt", "kurta", "labcoat", "jacket", "robe"].includes(k)) { const zt = (neck === "open" ? 0.7 * H : neck === "v" ? neckZ - vDepth : neckZ - 0.02 * H), zb = k === "kurta" || k === "robe" ? 0.62 * H : Math.max(len + 0.04 * H, 0.52 * H);
        const nb = k === "kurta" || k === "robe" ? 3 : 5; const bmat = toon(g.btn || (k === "labcoat" ? "#e8e8e8" : shade(col, -0.35)));
        for (let i = 0; i < nb; i++) { const z = lerp(zt, zb, i / Math.max(1, nb - 1)), phi = isOpen ? 5 : 0; const p = torsoPoint(M, z, phi, e0 + 0.6);
          add(cyl(0.006 * H, 0.006 * H, 0.004 * H, { seg: 12 }).rotateX(Math.PI / 2).translate(...p), { chest: z > 0.68 * H ? 1 : 0.2, spine: 1, pelvis: z < 0.56 * H ? 1 : 0.1 }, k + "Btn", bmat); } }
      if (g.pocket !== false && ["shirt", "labcoat", "jacket"].includes(k)) { // breast pocket (left side of the wearer), coat hip pockets
        const pk = [[-26, 0.775 * H], [-12, 0.775 * H], [-12, 0.735 * H], [-26, 0.735 * H]]; add(patchGeo(M, pk.map(([a, z]) => [a, z]), e0 + 0.45), { chest: 1 }, k + "Pocket", toon(shade(col, -0.05), { side: "double" }));
        if (g.pen !== false && k === "labcoat") { const p0 = torsoPoint(M, 0.79 * H, -22, e0 + 0.9), p1 = torsoPoint(M, 0.755 * H, -22, e0 + 0.9); add(merge([tube([p0, p1], 0.0042 * H, { rseg: 8, cap: true }), cyl(0.0046 * H, 0.0046 * H, 0.012 * H, { seg: 8 }).translate(p0[0], p0[1], p0[2] - 0.004 * H)]), { chest: 1 }, "pen", toon("#2a4fb0")); } }
      // the draped skirt below the hips (kurta / robe / labcoat / frock / long shirts)
      if (len < 0.455 * H) { const fl = { robe: 0.06, kurta: 0.04, labcoat: 0.035, frock: 0.14, shirt: 0.02, tshirt: 0.015 }[k] ?? 0.03;
        P.drapes.push(makeDrape(P, { zTop: skirtStart, zHem: len, ease: shellEase(skirtStart) - 0.25, e0, flare: fl * H, openHalf: isOpen ? 5 : 0, col, slit: k === "kurta" ? 80 : 0, name: k + "Skirt" })); }
    }
    else if (["pants", "jeans", "shorts", "pyjama", "salwar", "trousers"].includes(k)) {
      const t1 = { shorts: 0.5, capri: 0.78 }[g.len || k] ?? 0.985, loose = k === "pyjama" || k === "salwar" ? 2.2 : k === "jeans" ? 0.2 : 0.9;
      const top = 0.615 * H; const ease = (z) => e0 * 0.8 + loose * 0.5; // hips part
      add(shellGeo(M, { z0: 0.468 * H, z1: top, ease, n: 36 }), { pelvis: 1, spine: 0.6, thighR: 0.6, thighL: 0.6 }, k + "Hips");
      P.legOuter = Math.max(P.legOuter || 0, e0 * 0.8 + loose + 0.3); P.hipOuter = Math.max(P.hipOuter || 0, e0 * 0.8 + loose * 0.5 + 0.6);
      for (const s of ["R", "L"]) { const legE = (t) => e0 * 0.8 + loose + Math.max(0, legRadius(M, 0.48) - legRadius(M, t)) * (k === "jeans" ? 0.4 : 0.85) + (k === "salwar" ? t * 3 : 0);
        add(pantLegGeo(M, skel, s, t1, legE), { pelvis: 0.4, ["thigh" + s]: 1, ["shin" + s]: 1, ["foot" + s]: 0.2 }, k + "Leg" + s);
        if (k === "jeans") { const pts = []; for (let i = 0; i <= 12; i++) { const t = (i / 12) * t1; } } }
      // waistband (+ belt)
      const wb = []; for (let i = 0; i < 2; i++) { const r = []; for (let j = 0; j < 40; j++) r.push(torsoPoint(M, top - i * 0.018 * H, lerp(-180, 180, j / 40), e0 * 0.8 + loose * 0.5 + 0.35)); wb.push(r); }
      add(loft(wb), { pelvis: 1, spine: 1 }, k + "Band", g.belt ? toon(g.belt) : trim);
    }
    else if (k === "dhoti") { // baggy legs to the calf + the front pleats panel draped between the legs
      for (const s of ["R", "L"]) add(pantLegGeo(M, skel, s, g.len === "ankle" ? 0.93 : 0.78, (t) => e0 + 2.5 + t * 3.5), { pelvis: 0.5, ["thigh" + s]: 1, ["shin" + s]: 1 }, "dhotiLeg" + s);
      add(shellGeo(M, { z0: 0.46 * H, z1: 0.6 * H, ease: e0 + 2.4, n: 36 }), { pelvis: 1, spine: 0.5, thighR: 0.5, thighL: 0.5 }, "dhotiHips");
      P.drapes.push(makeDrape(P, { zTop: 0.585 * H, zHem: (g.len === "ankle" ? 0.08 : 0.22) * H, ease: e0 + 3.0, flare: 0.01 * H, arc: [-24, 24], col, name: "dhotiPleats", pleats: 6 }));
    }
    else if (["skirt", "petticoat", "saree"].includes(k)) {
      const hem = k === "skirt" ? LEN[g.len || "knee"] * H : 0.03 * H;
      add(shellGeo(M, { z0: 0.5 * H, z1: 0.61 * H, ease: e0 + 0.6, n: 36 }), { pelvis: 1, spine: 0.6, thighR: 0.3, thighL: 0.3 }, k + "Hips");
      P.drapes.push(makeDrape(P, { zTop: 0.505 * H, zHem: hem, ease: e0 + 1.2, flare: (k === "skirt" ? 0.06 : 0.035) * H, col, border: g.border, name: k + "Skirt", pleats: k === "saree" ? 0 : 0 }));
      if (k === "saree") { P.drapes.push(makeDrape(P, { zTop: 0.6 * H, zHem: 0.04 * H, ease: e0 + 2.6, flare: 0.01 * H, arc: [-14, 14], col: shade(col, -0.04), name: "sareePleats", pleats: 7 }));
        add(sashGeo(M, g.pallu || "L", e0 + 2.2, 0.11 * H), Object.assign({}, TORSO_BONES, { ["clav" + (g.pallu || "L")]: 0.8 }), "pallu"); }
    }
    else if (k === "shawl" || k === "angavastram" || k === "dupatta" || k === "sash") {
      add(sashGeo(M, g.over || "L", e0 + 1.4, (g.w ?? 0.1) * H, g), Object.assign({}, TORSO_BONES, { ["clav" + (g.over || "L")]: 0.8, pelvis: 0.6 }), "sash", toon(col, { side: "double" }));
    }
    else if (["shoes", "boots", "sneakers"].includes(k)) {
      for (const s of ["R", "L"]) { P.meshes["foot" + s].visible = false; const sm2 = add(footGeo(M, skel, s, { ease: 0.9, long: 1.2, sole: 0.4 }), { ["foot" + s]: 1, ["toe" + s]: 0.6, ["shin" + s]: 0.1 }, "shoe" + s);
        const sole = footGeo(M, skel, s, { ease: 1.1, long: 1.6 }); const sp = sole.attributes.position; for (let i = 0; i < sp.count; i++) sp.setZ(i, Math.min(sp.getZ(i), 0.012 * H + 0.6) - 0.012 * H + 0.2); sp.needsUpdate = true; sole.computeVertexNormals();
        group.add(skinned(sole, toon(g.sole || "#2a2626"), skel, { name: "sole" + s })); }
      P.wear.feet = "shoes";
    }
    else if (["sandals", "chappal", "slippers"].includes(k)) {
      for (const s of ["R", "L"]) { const an = skel.rest["foot" + s], kk = s === "R" ? 1 : -1; const sole = box(0.075 * H, M.foot * 1.08, 0.012 * H, { r: 0.4 }); sole.translate(an[0] + kk * 0.002 * H, an[1] - 0.032 * H + M.foot * 0.54, 0.006 * H);
        group.add(skinned(autoSkin(sole, skel, { ["foot" + s]: 1, ["toe" + s]: 0.8 }), toon(g.col || "#6a4a32"), skel, { name: "sandal" + s }));
        const strap = tube([V.add(an, [kk * 0.035 * H, 0.06 * H, -0.03 * H]), V.add(an, [0, 0.075 * H, -0.012 * H]), V.add(an, [-kk * 0.032 * H, 0.06 * H, -0.03 * H])], 0.008 * H, { rseg: 6, flat: 0.4 });
        group.add(skinned(autoSkin(strap, skel, { ["foot" + s]: 1 }), toon(g.strap || shade(g.col || "#6a4a32", -0.2)), skel, { name: "strap" + s })); }
      P.wear.feet = "sandals";
    }
  }
  if (P.drapes.length) P.updaters.push((pose, f) => { for (const d of P.drapes) d.update(pose, f); });
}
function triGeo(a, b, c, th) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...c], 3)); g.setIndex([0, 1, 2]); g.computeVertexNormals(); return g; }
// a flat patch lying on the torso surface: pts = [[phi, z], ...] polygon (lapels, pockets, badges), out = offset cm
export function patchGeo(M, pts, out) {
  const s = new THREE.Shape(pts.map(([a, z]) => new THREE.Vector2(a, z))); const g = new THREE.ShapeGeometry(s, 8);
  const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const p = torsoPoint(M, P.getY(i), P.getX(i), out); P.setXYZ(i, p[0], p[1], p[2]); } P.needsUpdate = true; g.computeVertexNormals(); return g;
}
// a sash / shawl / pallu: a band over one shoulder, across the chest to the opposite hip, round the back
function sashGeo(M, over, ease, width, g = {}) {
  const H = M.H, k = over === "L" ? -1 : 1;
  // the path (continuous angle, 0 = front, + = wearer's right): front of the shoulder -> across the chest -> opposite hip -> round the back -> up to the same shoulder
  const ctl = [[25, 0.838], [8, 0.775], [-22, 0.7], [-55, 0.625], [-90, 0.585], [-130, 0.6], [-170, 0.665], [-210, 0.745], [-245, 0.815], [-290, 0.848], [-335, 0.838]].map(([a, z]) => [a * k, z * H]);
  const curve = new THREE.CatmullRomCurve3(ctl.map(([a, z]) => new THREE.Vector3(a, z, 0)), false, "centripetal");
  const N = 110, rows = [], surf = (a, z, out) => torsoPoint(M, Math.min(z, M.zNeck + 0.012 * H), a, out);
  const proj = (p) => { const q = torsoAt(M, p[2]); const a = Math.atan2(p[0], p[1] - q.cy) / D2R; return [a, p[2]]; };
  for (let i = 0; i <= N; i++) { const c = curve.getPointAt(i / N), c2 = curve.getPointAt(Math.min(1, i / N + 0.01)), c0 = curve.getPointAt(Math.max(0, i / N - 0.01));
    const P0 = surf(c.x, c.y, ease), T = V.norm(V.sub(surf(c2.x, c2.y, ease), surf(c0.x, c0.y, ease))); const q = torsoAt(M, c.y); const Nn = V.norm([P0[0], P0[1] - q.cy, 0]); const A = V.norm(V.cross(Nn, T));
    const r = []; for (let j = 0; j <= 5; j++) { const w = (j / 5 - 0.5) * width; const pp = V.add(P0, V.mul(A, w)); const [a, z] = proj(pp); r.push(surf(a, z, ease + 0.25 + 0.35 * Math.cos((j / 5 - 0.5) * Math.PI))); } rows.push(r); }
  return loft(rows, { closedRing: false });
}
// push the low part of an outer shell clear of the (clothed) thigh tubes in the rest pose - no inner layer may show through
function clearLegs(geo, P, zMax, e0, extra = 0) {
  const { M, skel } = P, H = M.H, pos = geo.attributes.position, R = (P.legOuter || 0) + 0.5 + Math.max(0, e0 - 0.7) * 0.8 + extra;
  const segs = ["R", "L"].flatMap((s) => { const pts = legPts(M, skel.rest, s); return [[pts[0], pts[1]], [pts[1], V.lerp(pts[1], pts[2], 0.6)]]; });
  for (let i = 0; i < pos.count; i++) { let p = [pos.getX(i), pos.getY(i), pos.getZ(i)]; if (p[2] > zMax) continue;
    for (const [a, b] of segs) { const ab = V.sub(b, a), u = clamp(V.dot(V.sub(p, a), ab) / V.dot(ab, ab)), c = V.add(a, V.mul(ab, u)); const r = legRadius(M, 0) + R, d = V.sub(p, c); d[2] = 0; const dl = V.len(d);
      // full push at and below the hip joint, fading out above it up to zMax (no ledge in the garment at zMax)
      const w = p[2] <= a[2] ? 1 : 1 - sm(clamp((p[2] - a[2]) / Math.max(1, zMax - a[2])));
      if (dl < r && dl > 1e-3) p = V.add(p, V.mul(d, ((r - dl) / dl) * w)); }
    pos.setXYZ(i, p[0], p[1], p[2]); }
  pos.needsUpdate = true; if (geo.index) geo.computeVertexNormals(); return geo;
}
// ---------------------------------------------------------------- draped skirts (position-based cloth, solved per frame)
function makeDrape(P, s) {
  const { M, skel, group } = P, H = M.H, n = s.arc ? 12 : 40, rows = 20;
  const arc = s.arc || null, open = s.openHalf || 0;
  const phis = []; for (let j = 0; j < n + (arc || open ? 1 : 0); j++) { let ph = arc ? lerp(arc[0], arc[1], j / n) : open ? lerp(open, 360 - open, j / n) : (j / n) * 360; if (ph > 180) ph -= 360; phis.push(ph); }
  const cols = phis.length, closed = !arc && !open;
  const top = phis.map((ph) => torsoPoint(M, s.zTop, ph, s.ease)); // rest top ring (pelvis space = rest char space)
  if (s.e0 != null) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(top.flat()), 3)); clearLegs(g, P, 1e9, s.e0, -0.25); const a = g.attributes.position; for (let j = 0; j < top.length; j++) top[j] = [a.getX(j), a.getY(j), a.getZ(j)]; }
  const segL = (s.zTop - s.zHem) / rows;
  const restH = []; for (let i = 0; i <= rows; i++) { const u = i / rows; const r = []; for (let j = 0; j < cols; j++) { const t = top[j]; const out = V.norm([t[0], t[1] - 0, 0]); r.push(V.add(t, [out[0] * s.flare * u * 1.0 + out[0] * 0, out[1] * s.flare * u, -i * segL])); } restH.push(r); }
  const hLen = []; for (let i = 0; i <= rows; i++) { hLen.push([]); for (let j = 0; j < cols - (closed ? 0 : 1); j++) hLen[i].push(V.dist(restH[i][j], restH[i][(j + 1) % cols])); }
  // geometry: grid (rows+1) x cols, indexed; pleats add a zigzag offset across columns
  const pos = new Float32Array((rows + 1) * cols * 3), idx = []; for (let i = 0; i < rows; i++) for (let j = 0; j < cols - (closed ? 0 : 1); j++) { const a = i * cols + j, b = i * cols + ((j + 1) % cols), c = (i + 1) * cols + j, d = (i + 1) * cols + ((j + 1) % cols); idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, toon(s.col, { side: "double" })); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.name = s.name; group.add(m);
  let hem = null; if (s.border) { hem = new THREE.Mesh(new THREE.BufferGeometry(), toon(s.border, { side: "double" })); hem.frustumCulled = false; group.add(hem); }
  const pts = []; for (let i = 0; i <= rows; i++) { pts.push([]); for (let j = 0; j < cols; j++) pts[i].push([0, 0, 0]); }
  const D = { mesh: m, s };
  D.update = (pose, f) => {
    const pel = skel.bones.pelvis; pel.updateMatrixWorld(true); const restP = skel.rest.pelvis; const Mp = pel.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(-restP[0], -restP[1], -restP[2]));
    const W = (p) => { const v = new THREE.Vector3(...p).applyMatrix4(Mp); return [v.x, v.y, v.z]; };
    // colliders: thighs, shins, the pelvis, + world colliders (seat) + ground
    const bp = (nm) => { const b = skel.bones[nm]; b.updateMatrixWorld(true); const v = new THREE.Vector3(); b.getWorldPosition(v); return [v.x, v.y, v.z]; };
    const caps = []; for (const sd of ["R", "L"]) { const hp = bp("thigh" + sd), kn = bp("shin" + sd), an = bp("foot" + sd); { const th = skel.bones["thigh" + sd], v = new THREE.Vector3(sd === "R" ? -0.018 * H : 0.018 * H, 0.002 * H, 0.012 * H).applyQuaternion(th.getWorldQuaternion(new THREE.Quaternion())); if (P.legOuter) caps.push([[hp[0] + v.x, hp[1] + v.y, hp[2] + v.z], kn, legRadius(M, 0.02) + P.legOuter + 0.3, 1]); } const lo = (P.legOuter || 0) + 0.5, md = V.lerp(hp, kn, 0.4); caps.push([hp, md, legRadius(M, 0.0) + lo, 1], [md, kn, legRadius(M, 0.3) + lo, 1], [kn, an, legRadius(M, 0.6) + lo, 1]); }
    // the hips: a torso-shaped (superellipse) collider in pelvis space, not a round capsule (that pushed cloth out front and back)
    const Mpi = Mp.clone().invert(), under = (P.hipOuter || 0) + 0.5;
    const hipPush = (p) => { const l = new THREE.Vector3(...p).applyMatrix4(Mpi); if (l.z > s.zTop + 0.02 * H || l.z < 0.36 * H) return p; const zz = clamp(l.z, 0.47 * H, s.zTop), q = torsoAt(M, zz), fade = sm(clamp((l.z - 0.36 * H) / (0.11 * H)));
      const dy = l.y - q.cy, a = Math.atan2(l.x, dy) / D2R, tp = torsoPoint(M, zz, a, under), rt = Math.hypot(tp[0], tp[1] - q.cy) * fade, r = Math.hypot(l.x, dy); if (r >= rt || r < 1e-3) return p;
      l.x *= rt / r; l.y = q.cy + dy * rt / r; l.applyMatrix4(Mp); return [l.x, l.y, l.z]; };
    const boxes = (pose.colliders || []);
    const vel = pose.vel || [0, 0, 0], wind = pose.wind || [0, 0, 0];
    // 1. initial guess: march each thread down from the top ring, flowing over whatever it meets
    const T = top.map(W), outDir = top.map((t) => { const o = V.norm([t[0], t[1], 0]); const v = new THREE.Vector3(...o).transformDirection(Mp); return [v.x, v.y, v.z]; });
    for (let j = 0; j < cols; j++) { pts[0][j] = T[j]; let p = pts[0][j];
      for (let i = 1; i <= rows; i++) { const u = i / rows; let dir = V.norm(V.add([0, 0, -1], V.add(V.mul(outDir[j], s.flare / Math.max(1, s.zTop - s.zHem) * 1.2), V.add(V.mul(vel, -0.02 * u), V.mul(wind, 0.01 * u))))); let q = V.add(p, V.mul(dir, segL));
        q = hipPush(pushOut(q, caps, boxes, 0.6)); const d = V.sub(q, p); q = V.add(p, V.mul(V.norm(d), segL)); q = hipPush(pushOut(q, caps, boxes, 0.6)); pts[i][j] = q; p = q; } }
    // 2. relax (distance constraints along threads, max/min round the rings, collisions), top row pinned
    for (let it = 0; it < 14; it++) {
      for (let i = 1; i <= rows; i++) for (let j = 0; j < cols; j++) { const p = pts[i][j], a = pts[i - 1][j]; const d = V.sub(p, a); { const h = Math.hypot(d[0], d[1]); if (d[2] > -0.45 * h) d[2] = -0.45 * h - 0.01; } /* a hanging thread always runs downhill */ const L0 = V.len(d) || 1; pts[i][j] = V.add(a, V.mul(d, segL / L0)); pts[i][j][2] -= 0.15; }
      for (let i = 1; i <= rows; i++) for (let j = 0; j < cols - (closed ? 0 : 1); j++) { const j2 = (j + 1) % cols, a = pts[i][j], b = pts[i][j2]; const d = V.sub(b, a), L0 = V.len(d) || 1, r = hLen[i][j];
        const tgt = L0 > r * 1.04 ? r * 1.04 : L0 < r * 0.55 ? r * 0.55 : L0; if (tgt !== L0) { const c = V.mul(d, (L0 - tgt) / L0 * 0.5); pts[i][j] = V.add(a, c); pts[i][j2] = V.sub(b, c); } }
      for (let i = 1; i <= rows; i++) for (let j = 0; j < cols; j++) pts[i][j] = hipPush(pushOut(pts[i][j], caps, boxes, 0.5));
    }
    // 3. a hanging cloth never turns back in below its widest point (no hugging under the hips): radius about the pelvis axis is monotone
    { const c0 = torsoAt(M, s.zTop).cy; for (let j = 0; j < cols; j++) { let rPrev = 0; for (let i = 0; i <= rows; i++) { const l = new THREE.Vector3(...pts[i][j]).applyMatrix4(Mpi), dy = l.y - c0, r = Math.hypot(l.x, dy);
      if (i > 0 && r < rPrev && r > 1e-3) { l.x *= rPrev / r; l.y = c0 + dy * rPrev / r; l.applyMatrix4(Mp); pts[i][j] = [l.x, l.y, l.z]; } else rPrev = r; } } }
    // pleats: a small in-out zigzag across the columns (folds), growing toward the hem
    for (let i = 0; i <= rows; i++) for (let j = 0; j < cols; j++) { let p = pts[i][j]; if (s.pleats || !closed || true) { const fold = (s.pleats ? 0.9 : 1.15) * Math.sin(j * Math.PI * (s.pleats ? 1 : 0.5)) * (i / rows) * (H / 170); p = V.add(p, V.mul(outDir[j], fold)); } const k3 = (i * cols + j) * 3; pos[k3] = p[0]; pos[k3 + 1] = p[1]; pos[k3 + 2] = Math.max(0.2, p[2]); }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
    if (hem) { const hp = pts[rows].concat(closed ? [pts[rows][0]] : []); hem.geometry.dispose(); hem.geometry = tube(hp.map((p) => [p[0], p[1], Math.max(0.6, p[2] + 0.8)]), 0.007 * H, { rseg: 5, flat: 0.4, closed: false }); }
    D.pts = pts;
  };
  return D;
}
// push a point out of capsules [a, b, r] and boxes { c, h: [hx,hy,hz], yaw } and keep it above the ground
export function pushOut(p, caps, boxes, pad = 0.5) {
  for (const [a, b, r, radial] of caps) { const ab = V.sub(b, a), L2 = V.dot(ab, ab), u0 = L2 ? V.dot(V.sub(p, a), ab) / L2 : 0, u = clamp(u0), c = V.add(a, V.mul(ab, u));
    if (radial && (u0 < 0 || u0 > 1)) continue; // chained limb segments: push only sideways off the bone line, never up or down off its end
    const d = V.sub(p, c); if (radial) d[2] = 0; const dl = V.len(d); if (dl < r + pad) { /* radial: push level (sideways), a hanging cloth is never lifted */ const n = dl > 1e-4 ? V.mul(d, 1 / dl) : [0, 1, 0]; p = V.add(c, V.mul(n, r + pad)); } }
  for (const bx of boxes) { const yaw = (bx.yaw || 0) * D2R, cs = Math.cos(yaw), sn = Math.sin(yaw); const d = V.sub(p, bx.c); const lx = d[0] * cs - d[1] * sn, ly = d[0] * sn + d[1] * cs, lz = d[2];
    const ox = bx.h[0] + pad - Math.abs(lx), oy = bx.h[1] + pad - Math.abs(ly), oz = bx.h[2] + pad - Math.abs(lz);
    if (ox > 0 && oy > 0 && oz > 0) { // inside: leave by the nearest face (prefer the top for seats / tables)
      let nx = lx, ny = ly, nz = lz; if (oz <= ox && oz <= oy || lz > 0 && oz < Math.min(ox, oy) * 2.5) nz = Math.sign(lz || 1) * (bx.h[2] + pad); else if (ox < oy) nx = Math.sign(lx || 1) * (bx.h[0] + pad); else ny = Math.sign(ly || 1) * (bx.h[1] + pad);
      p = [bx.c[0] + nx * cs + ny * sn, bx.c[1] - nx * sn + ny * cs, bx.c[2] + nz]; } }
  if (p[2] < 0.4) p = [p[0], p[1], 0.4]; return p;
}
