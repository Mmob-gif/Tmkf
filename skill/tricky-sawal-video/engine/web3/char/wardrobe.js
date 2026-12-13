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
import { transferSkin, addCover, skinnedPoints } from "./cover.js";
import { panelGeo, rectPanel, seamPts, resample2 } from "./tailor.js";
import { fabricMat, bodyUV, limbUV } from "./fabric.js";
import { expandOutfit, baseKind, topExtras, drawstring } from "./clothes.js";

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

// which body pieces a garment piece may copy its skinning from, read off the bones it was meant for
const partsOf = (cand) => { const out = new Set(); for (const b of Object.keys(cand || {})) { const sd = b.slice(-1);
  if (/^(clav|upArm|foreArm|hand)/.test(b)) out.add("arm" + sd); else if (/^(thigh|shin|foot|toe)/.test(b)) out.add("leg" + sd); else out.add("torso"); }
  if (cand && Object.keys(cand).some((b) => /^clav/.test(b))) out.add("torso"); return out.size ? [...out] : null; };
// what a new layer must stay outside of: the outermost ease so far round each limb / the torso (an outer garment never dips inside an inner one)
const outerOf = (list, t) => list.reduce((m, c) => (t >= c.t0 - 0.02 && t <= c.t1 + 0.02 ? Math.max(m, c.e(t)) : m), -1e9);
const TORSO_BONES = { pelvis: 1, spine: 1, chest: 1, neck: 0.8, clavR: 0.3, clavL: 0.3 };
export function buildWardrobe(P) {
  const { C, M, skel, group } = P, H = M.H; let layer = 0; P.wear = { feet: "bare" };
  // layer order is physical, not the order written: tucked tops, then bottoms, then untucked tops, outerwear, wraps, footwear
  const rank = (g) => { const k = g.kind; if (["pants", "jeans", "shorts", "pyjama", "salwar", "trousers", "dhoti", "skirt", "petticoat", "saree"].includes(k)) return k === "saree" ? 1.5 : 1;
    if (["labcoat", "jacket", "sweater", "vest"].includes(k)) return 3; if (k === "apron") return 3.6; if (["shawl", "angavastram", "dupatta", "sash", "patuka"].includes(k)) return 4; if (["shoes", "boots", "sandals", "chappal"].includes(k)) return 5;
    return g.tuck || g.len === "tucked" || k === "blouse" ? 0 : 2; };
  const outfit = expandOutfit(C.outfit).map(baseKind).map((g, i) => [rank(g), i, g]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
  for (const g of outfit) {
    const k = g.kind, col = g.col || "#888", mat = fabricMat(g, col), trim = toon(g.trim || shade(col, -0.18), { side: "double" }), fit = FIT[g.fit || "regular"];
    // ease (cm off the skin): small, because inner layers are hidden where covered (cover.js) and every layer bends alike
    const e0 = 0.45 + fit * 0.8 + layer * 0.55; layer++; const LAYER = layer;
    // a garment piece: bone weights copied from the skin under it (parts: which body pieces to copy from), tagged with its layer
    const add = (geo, cand, name, m = mat, o2 = {}) => { if (m.map && m.userData.tile) { const nm = name || ""; if (/Sleeve|Cuff/.test(nm)) limbUV(geo, m.userData.tile, 0.33 * H, 36); else if (/Leg/.test(nm)) limbUV(geo, m.userData.tile, 0.45 * H, 56); else bodyUV(geo, m.userData.tile); }
      const gg = P.skinRef && !o2.auto ? transferSkin(geo, P.skinRef, { parts: o2.parts || partsOf(cand), mix: o2.mix }) : autoSkin(geo, skel, cand);
      const mm = skinned(gg, m, skel, { name: name || k, part: k }); mm.userData.layer = LAYER; mm.userData.garment = k; group.add(mm); return mm; };
    const cover = (c) => addCover(P, Object.assign({ layer: LAYER, garment: k }, c));
    if (["shirt", "tshirt", "blouse", "scrubs", "kurta", "robe", "labcoat", "jacket", "sweater", "vest", "frock"].includes(k)) {
      P.neckEase = Math.max(P.neckEase || 0, e0 + 0.8);
      const len = LEN[g.len || (g.tuck ? "tucked" : null) || ({ kurta: "knee", robe: "ankle", labcoat: "knee", frock: "knee", blouse: "tucked", jacket: "hip", vest: "hip" }[k] || "hip")] * H;
      const neck = g.neck || ({ shirt: "collar", tshirt: "round", blouse: "round", scrubs: "v", kurta: "mandarin", robe: "round", labcoat: "open", jacket: "collar", sweater: "round", vest: "v", frock: "scoop" }[k]);
      const isOpen = k === "labcoat" || (k === "jacket" && g.open !== false) || g.open;
      const tailored = neck === "open" && k !== "jacket" || g.lapels; const zBreak = (g.breakZ ?? 0.69) * H; // a tailored coat: notched lapels down to the top button, buttoned below
      const neckZ = M.zNeck + 0.022 * H, vDepth = neck === "v" ? 0.075 * H : neck === "open" && !tailored ? 0.17 * H : 0;
      const neckline = (phi) => { const a = Math.abs(phi); if (vDepth && a < 38) return neckZ - vDepth * (1 - a / 38);
        if (neck === "scoop") return neckZ - 0.012 * H - (a < 80 ? 0.03 * H * Math.cos((a / 80) * Math.PI / 2) : 0) + (a > 120 ? 0.004 * H : 0); // a child's frock / blouse: open round scoop, the neck shows
        return neckZ + (a > 100 ? 0.006 * H : 0); };
      const skirtStart = len >= 0.455 * H ? len : 0.5 * H; // below the hips long garments are draped (they must swing round the legs)
      const openHalf = isOpen ? (tailored ? (z) => (z > zBreak ? lerp(1.5, 24, clamp((z - zBreak) / (neckZ - zBreak))) : 1.5) : (z) => (z > 0.74 * H ? lerp(4, 26, clamp((z - 0.74 * H) / (0.06 * H))) : 4)) : null;
      const draped = len < 0.455 * H, shellOwn = (z) => e0 + (z < 0.56 * H ? 0.6 * sm(clamp((0.56 * H - z) / (0.05 * H))) + (0.56 * H - z) * 0.05 : 0);
      const tIn = (P.torsoLayers = P.torsoLayers || []).slice(), shellEase0 = (z) => Math.max(shellOwn(z), outerOf(tIn, z) + 0.45);
      // a long garment does not cling between the legs: low at the front it bridges from thigh to thigh (room for a step)
      const bridge = draped ? (z, phi = 0) => 2.2 * sm(clamp((0.585 * H - z) / (0.09 * H))) * Math.max(0, Math.cos(((phi ?? 0) * Math.PI) / 180)) : () => 0;
      const shellEase = (z, phi) => shellEase0(z) + bridge(z, phi);
      const frontMix = (p) => { const q = torsoAt(M, p[2]), fr = clamp((p[1] - q.cy) / (q.ryF || 10)); const w = 0.9 * sm(clamp((M.zHip + 0.05 * H - p[2]) / (0.07 * H))) * fr; return { parts: ["torso", "legR", "legL"], w }; };
      P.coatMix = frontMix;
      const segsL = legSegs(P), onShell = (phi, z, e) => { const b = torsoPoint(M, z, phi, shellEase(z, phi)), c = clearPoint(P, b, 0.62 * H, e0, 0, segsL), q = torsoAt(M, z), n = V.norm([b[0], b[1] - q.cy, 0]); return V.add(c, V.mul(n, e - shellEase(z, phi))); };
      const shell = shellGeo(M, { z0: draped ? skirtStart - 0.014 * H : skirtStart, z1: neckZ + 0.012 * H, ease: shellEase, neckline, openHalf, n: 40 });
      if (len < 0.52 * H) clearLegs(shell, P, 0.62 * H, e0); // (a tucked top stays inside the trousers) 
      add(shell, Object.assign({}, TORSO_BONES, { thighR: 0.2, thighL: 0.2 }), k + "Body", mat, { parts: ["torso"], mix: frontMix }); // the front below the hip joint follows the thighs a little
      cover({ type: "torso", z0: draped ? skirtStart : skirtStart, z1: neckline, ease: shellEase, open: openHalf, thick: 0.35 });
      P.torsoLayers.push({ t0: skirtStart, t1: neckZ, e: shellEase });
      if (!draped && len < 0.6 * H) { P.topHem = Math.min(P.topHem ?? 1e9, len); P.topHemEase = Math.max(P.topHemEase ?? 0, shellEase(len, 60)); } // an untucked top over the trouser pockets
      if (draped) cover({ type: "torso", z0: skirtStart - 0.035 * H, z1: skirtStart + 0.02 * H, ease: shellEase, open: openHalf, onlyGarments: true }); // an inner top's hem never peeks out at the coat's waist seam
      // sleeves
      const sl = SLEEVE[g.sleeve || ({ tshirt: "short", blouse: "short", scrubs: "short", vest: "none", frock: "cap", robe: "long" }[k] || "long")];
      if (sl > 0) for (const s of ["R", "L"]) { const own = k === "robe" && !g.gown ? (t) => e0 + 0.5 + Math.max(0, t - 0.55) * 7 : tailored ? (t) => e0 * 0.55 + 0.35 + (1 - t) * 0.5 : (t) => e0 + 0.4 + (t > 0.6 ? (t - 0.6) * 1.5 : 0);
        const inner = (P.armLayers = P.armLayers || { R: [], L: [] })[s].slice(), bell = (t) => Math.max(own(t), outerOf(inner, t) + 0.45); P.armLayers[s].push({ t0: 0, t1: sl, e: bell });
        add(sleeveGeo(M, skel, s, sl, bell), { ["clav" + s]: 0.4, ["upArm" + s]: 1, ["foreArm" + s]: 1, ["hand" + s]: 0.3, chest: 0.2 }, k + "Sleeve" + s, mat, { parts: ["arm" + s] });
        cover({ type: "arm", side: s, t0: 0, t1: sl, ease: bell });
        if (k !== "robe" || g.gown) { const cuff = limbGeo(armPts(skel.rest, s), (t) => armRadius(M, t), { t0: Math.max(0, sl - 0.05), t1: sl, ease: (t) => bell(t) + 0.35, cap: false }); add(cuff, { ["upArm" + s]: 1, ["foreArm" + s]: 1, ["hand" + s]: 0.3 }, k + "Cuff" + s, trim); P.armLayers[s].push({ t0: Math.max(0, sl - 0.06), t1: sl + 0.01, e: (t) => bell(t) + 0.6 }); } }
      // collar / neckline trims
      if (neck === "collar" || neck === "mandarin") { const ring = []; const rows = [neckZ - 0.004 * H, neckZ + (neck === "collar" ? 0.03 : 0.024) * H];
        const rings = rows.map((z, i) => { const out = []; for (let j = 0; j < 32; j++) { const phi = lerp(-160, 160, j / 31); const zz = z - (Math.abs(phi) < 40 ? (40 - Math.abs(phi)) * 0.0004 * H : 0); out.push(torsoPoint(M, Math.min(zz, M.zHeadJ), phi, e0 + 0.6 + i * 0.4)); } return out; });
        add(loft(rings, { closedRing: false }), { neck: 1, chest: 0.6, head: 0.2 }, k + "Collar", trim);
        if (neck === "collar") for (const sd of [-1, 1]) { // the two fold-down points of a shirt collar
          const a = torsoPoint(M, neckZ + 0.012 * H, sd * 12, e0 + 1.2), b = torsoPoint(M, neckZ - 0.035 * H, sd * 22, e0 + 1.0), c = torsoPoint(M, neckZ + 0.004 * H, sd * 48, e0 + 1.3);
          add(triGeo(a, b, c, 0.5), { chest: 1, neck: 0.6 }, k + "CollarTip", trim); } }
      if (neck === "round" || neck === "v" || neck === "scoop") { // a bound neckline: a flat band of trim lying on the garment along its edge
        const N = 72, wB = 0.011 * H, top = [], bot = []; for (let j = 0; j <= N; j++) { const phi = lerp(-180, 180, j / N); top.push([phi, neckline(phi)]); bot.push([phi, neckline(phi) - wB * (vDepth ? 1 + 0.25 * clamp((44 - Math.abs(phi)) / 14) : 1)]); }
        add(panelGeo(M, [bot, top], { rows: N, cols: 2, th: 0.22, ease: (u, v, z, phi) => shellEase(z, phi) + 0.06 }), { neck: 0.6, chest: 1 }, k + "Neck", trim);
        P.torsoLayers.push({ t0: Math.min(...bot.map((p) => p[1])) - 0.01 * H, t1: neckZ + 0.02 * H, e: () => e0 + 0.45 }); } // the trim is part of this layer's thickness
      if (neck === "open" && tailored) tailorCoat(P, { add, cover, g, k, col, e0, neckZ, zBreak, shellEase, skirtStart, mat });
      else if (neck === "open") { // an open jacket: flat lapels + collar round the back of the neck
        for (const sd of [-1, 1]) { const pts = [[sd * 6, neckZ + 0.004 * H], [sd * 24, neckZ - 0.02 * H], [sd * 36, 0.745 * H], [sd * 10, 0.70 * H], [sd * 5, 0.745 * H]];
          add(panelGeo(M, [[pts[4], pts[0]], [pts[3], pts[2], pts[1]]], { ease: e0 + 0.5, th: 0.3 }), { chest: 1, spine: 0.4, neck: 0.3 }, k + "Lapel", toon(shade(col, -0.06), { side: "double" })); }
        const back = []; for (let i = 0; i < 2; i++) { const r = []; for (let j = 0; j <= 24; j++) { const phi = lerp(30, 330, j / 24); r.push(torsoPoint(M, neckZ - 0.006 * H + i * 0.026 * H, phi > 180 ? phi - 360 : phi, e0 + 0.6 + i * 0.4)); } back.push(r); }
        add(loft(back, { closedRing: false }), { neck: 1, chest: 0.6 }, k + "Collar", toon(shade(col, -0.06), { side: "double" })); }
      // placket + buttons
      if (g.buttons !== false && (["shirt", "kurta", "labcoat", "jacket", "robe"].includes(k) || g.buttons) && !tailored && !g.zip) { const zt = (neck === "open" ? 0.7 * H : neck === "v" ? neckZ - vDepth : neckZ - 0.02 * H), zb = k === "kurta" || k === "robe" ? 0.62 * H : Math.max(len + 0.04 * H, 0.52 * H);
        const nb = k === "kurta" || k === "robe" ? 3 : 5; const bmat = toon(g.btn || (k === "labcoat" ? "#e8e8e8" : shade(col, -0.35)));
        for (let i = 0; i < nb; i++) { const z = lerp(zt, zb, i / Math.max(1, nb - 1)), phi = isOpen ? 5 : 0; const p = torsoPoint(M, z, phi, e0 + 0.6);
          add(cyl(0.006 * H, 0.006 * H, 0.004 * H, { seg: 12 }).rotateX(Math.PI / 2).translate(...p), { chest: z > 0.68 * H ? 1 : 0.2, spine: 1, pelvis: z < 0.56 * H ? 1 : 0.1 }, k + "Btn", bmat); } }
      if (g.pocket !== false && !g.pockets && ["shirt", "labcoat", "jacket"].includes(k) && !tailored) { // breast pocket (left side of the wearer), coat hip pockets
        const pk = [[-26, 0.775 * H], [-12, 0.775 * H], [-12, 0.735 * H], [-26, 0.735 * H]]; add(rectPanel(M, -26, -12, 0.735 * H, 0.775 * H, { ease: e0 + 0.3, th: 0.25 }), { chest: 1 }, k + "Pocket", toon(shade(col, -0.05), { side: "double" }));
        if (g.pen !== false && k === "labcoat") { const p0 = torsoPoint(M, 0.79 * H, -22, e0 + 0.9), p1 = torsoPoint(M, 0.755 * H, -22, e0 + 0.9); add(merge([tube([p0, p1], 0.0042 * H, { rseg: 8, cap: true }), cyl(0.0046 * H, 0.0046 * H, 0.012 * H, { seg: 8 }).translate(p0[0], p0[1], p0[2] - 0.004 * H)]), { chest: 1 }, "pen", toon("#2a4fb0")); } }
      topExtras({ P, M, H, g, k, add, cover, e0, neckZ, len, neckline, shellEase, onShell, skirtStart, draped, isOpen, mat, trim, col });
      // the draped skirt below the hips (kurta / robe / labcoat / frock / long shirts)
      if (len < 0.455 * H) { const fl = { robe: 0.06, kurta: 0.04, labcoat: 0.018, frock: 0.14, shirt: 0.02, tshirt: 0.015 }[k] ?? 0.03;
        P.drapes.push(makeDrape(P, { zTop: skirtStart, zHem: len, ease: (ph) => shellEase(skirtStart, ph) - (tailored ? 0.05 : 0.25), legExtra: tailored ? 0 : -0.25, mix: frontMix, e0, flare: fl * H, under: (ph) => shellEase(skirtStart, ph) - 0.1, openHalf: isOpen ? (tailored ? 2.5 : 5) : 0, col, mat, slit: k === "kurta" ? 80 : 0, name: k + "Skirt" })); 
        P.torsoLayers.push({ t0: len, t1: skirtStart + 0.01 * H, e: (z) => shellEase(skirtStart, 90) + 0.8 + fl * H * clamp((skirtStart - z) / Math.max(1, skirtStart - len)) * 1.2 + (P.legOuter || 0) * 0.5 }); }
    }
    else if (["pants", "jeans", "shorts", "pyjama", "salwar", "trousers"].includes(k)) {
      const t1 = { shorts: 0.5, capri: 0.78 }[g.len || k] ?? 0.985, loose = k === "pyjama" || k === "salwar" ? 2.2 : k === "jeans" ? 0.2 : 0.9;
      const top = 0.615 * H, tIn = (P.torsoLayers || []).slice(); // hips part: outside anything tucked in, widening at the bottom into the legs
      const ease = (z) => Math.max(e0 * 0.8 + loose * 0.5 + (loose * 0.5 + 0.5) * sm(clamp((0.53 * H - z) / (0.06 * H))), outerOf(tIn, z) + 0.45);
      const legEOf = (s) => (g.suruwal ? (t) => e0 * 0.8 + 0.4 + 5.2 * (1 - sm(clamp((t - 0.3) / 0.32))) : (t) => e0 * 0.8 + loose + Math.max(0, legRadius(M, 0.48) - legRadius(M, t)) * (k === "jeans" ? 0.4 : 0.85) + (k === "salwar" ? t * 3 : 0));
      P.legOuter = Math.max(P.legOuter || 0, e0 * 0.8 + loose + 0.3, ...[0.09, 0.15, 0.25, 0.35].map((t) => legEOf("R")(t) + 0.3)); // baggy suruwal thighs too
      add(hipsGeo(P, { z1: top, zJ: 0.55 * H, t0: 0.09, ease: (z) => ease(z), legE: legEOf("R"), inner: (z) => outerOf(tIn, z) + 0.45 }), { pelvis: 1, spine: 0.6, thighR: 0.6, thighL: 0.6 }, k + "Hips", mat, { parts: ["torso", "legR", "legL"] }); // the legs come out of it with no ledge
      cover({ type: "torso", z0: 0.468 * H, z1: top, ease }); (P.torsoLayers = P.torsoLayers || []).push({ t0: 0.468 * H, t1: top + 0.02 * H, e: (z) => ease(z) + 0.4 });
      P.hipOuter = Math.max(P.hipOuter || 0, e0 * 0.8 + loose * 0.5 + 0.6);
      for (const s of ["R", "L"]) { const legE = legEOf(s); // suruwal: baggy thighs, close at the calf
        add(pantLegGeo(M, skel, s, t1, legE), { pelvis: 0.4, ["thigh" + s]: 1, ["shin" + s]: 1, ["foot" + s]: 0.2 }, k + "Leg" + s, mat, { parts: ["leg" + s, "torso"] });
        cover({ type: "leg", side: s, t0: 0.09, t1, ease: legE });
        if (k === "jeans") { const pts = []; for (let i = 0; i <= 12; i++) { const t = (i / 12) * t1; } } }
      // waistband (+ belt)
      const wb = []; for (let i = 0; i < 2; i++) { const r = []; for (let j = 0; j < 40; j++) r.push(torsoPoint(M, top - i * 0.018 * H, lerp(-180, 180, j / 40), ease(top - i * 0.018 * H) + 0.35)); wb.push(r); }
      add(loft(wb), { pelvis: 1, spine: 1 }, k + "Band", g.belt ? toon(g.belt) : trim);
      if (g.belt) { const p = torsoPoint(M, top - 0.009 * H, 0, ease(top) + 0.8); add(merge([box(3.6, 0.5, 2.6).translate(...p)]), { pelvis: 1 }, "buckle", toon("#b8a878")); }
      if (g.drawstring) drawstring({ M, H, add, top, ease: ease(top) + 0.35, col2: g.cord });
      P.torsoLayers.push({ t0: top - (g.drawstring ? 0.08 : 0.03) * H, t1: top + 0.01 * H, e: () => ease(top) + (g.belt ? 1.4 : g.drawstring ? 1.2 : 0.7) }); // waistband, belt, cords: what goes over must clear them
    }
    else if (k === "dhoti") { // baggy legs to the calf + the front pleats panel draped between the legs
      for (const s of ["R", "L"]) { const dl = g.len === "ankle" ? 0.93 : 0.78, de = (t) => e0 + 2.5 + t * 3.5; add(pantLegGeo(M, skel, s, dl, de), { pelvis: 0.5, ["thigh" + s]: 1, ["shin" + s]: 1 }, "dhotiLeg" + s, mat, { parts: ["leg" + s, "torso"] }); cover({ type: "leg", side: s, t0: 0.09, t1: dl, ease: de }); }
      add(shellGeo(M, { z0: 0.46 * H, z1: 0.6 * H, ease: e0 + 2.4, n: 36 }), { pelvis: 1, spine: 0.5, thighR: 0.5, thighL: 0.5 }, "dhotiHips", mat, { parts: ["torso", "legR", "legL"] }); cover({ type: "torso", z0: 0.46 * H, z1: 0.6 * H, ease: e0 + 2.4 }); (P.torsoLayers = P.torsoLayers || []).push({ t0: 0.46 * H, t1: 0.615 * H, e: () => e0 + 2.8 });
      P.drapes.push(makeDrape(P, { zTop: 0.585 * H, zHem: (g.len === "ankle" ? 0.08 : 0.22) * H, ease: e0 + 3.0, flare: 0.01 * H, arc: [-24, 24], col, name: "dhotiPleats", pleats: 6 }));
    }
    else if (["skirt", "petticoat", "saree"].includes(k)) {
      const hem = k === "skirt" ? LEN[g.len || "knee"] * H : 0.03 * H;
      add(shellGeo(M, { z0: 0.5 * H, z1: 0.61 * H, ease: e0 + 0.6, n: 36 }), { pelvis: 1, spine: 0.6, thighR: 0.3, thighL: 0.3 }, k + "Hips", mat, { parts: ["torso", "legR", "legL"] }); cover({ type: "torso", z0: 0.5 * H, z1: 0.61 * H, ease: e0 + 0.6 });
      (P.torsoLayers = P.torsoLayers || []).push({ t0: 0.5 * H, t1: 0.625 * H, e: () => e0 + 1.0 }); if (g.lungi || g.gunyu) P.torsoLayers.push({ t0: 0.575 * H, t1: 0.62 * H, e: () => e0 + 2.9 }); // what a top worn over it must clear (the tuck roll too)
      P.drapes.push(makeDrape(P, { zTop: 0.505 * H, zHem: hem, ease: e0 + 1.2, flare: (k === "skirt" ? (g.lungi ? 0.02 : g.gunyu ? 0.04 : 0.06) : 0.035) * H, col, mat, border: g.border, name: k + "Skirt", pleats: k === "saree" ? 0 : 0 }));
      if (g.lungi || g.gunyu) { // a wrapped cloth: the tuck roll at the waist and the overlap fold running down the front
        const zt = 0.6 * H, ph = g.lungi ? -8 : -22; add(merge([tube([-34, -20, -8, 4].map((a) => torsoPoint(M, zt - 0.006 * H, a + ph + 8, e0 + 1.6)), 0.9, { rseg: 8 })]), { pelvis: 1, spine: 0.5 }, k + "Tuck", mat);
        add(panelGeo(M, [[[ph - 1.2, 0.5 * H], [ph - 1.2, zt]], [[ph + 1.2, 0.5 * H], [ph + 1.2, zt]]], { rows: 8, cols: 2, th: 0.25, ease: e0 + 0.85 }), { pelvis: 1 }, k + "Fold", toon(shade(col, -0.1), { side: "double" })); }
      if (k === "saree") { P.drapes.push(makeDrape(P, { zTop: 0.6 * H, zHem: 0.04 * H, ease: e0 + 2.6, flare: 0.01 * H, arc: [-14, 14], col: shade(col, -0.04), name: "sareePleats", pleats: 7 }));
        add(sashGeo(M, g.pallu || "L", e0 + 2.2, 0.11 * H), Object.assign({}, TORSO_BONES, { ["clav" + (g.pallu || "L")]: 0.8 }), "pallu"); }
    }
    else if (k === "apron") { // bib apron: bib on the chest, neck strap, waist ties with a bow at the back, skirt hanging over the thighs
      const tOut = (z) => outerOf(P.torsoLayers || [], z) + 0.5, zW = 0.6 * H, zB = 0.74 * H;
      add(panelGeo(M, [[[-28, zW], [-22, zB]], [[28, zW], [22, zB]]], { rows: 14, cols: 10, th: 0.3, ease: (u, v, z) => tOut(z) }), { chest: 1, spine: 1 }, "apronBib");
      const strap = []; for (let j = 0; j <= 24; j++) { const ph = lerp(21, 339, j / 24), u = sm(clamp(Math.min(j, 24 - j) / 4)), z = lerp(zB - 0.004 * H, M.zNeck + 0.012 * H, u); strap.push(torsoPoint(M, z, ph > 180 ? ph - 360 : ph, tOut(z) + 0.35)); }
      add(tube(strap, 0.45, { rseg: 6 }), { chest: 1, neck: 1 }, "apronStrap", trim);
      add(panelGeo(M, [[[-180, zW - 0.008 * H], [180, zW - 0.008 * H]], [[-180, zW + 0.008 * H], [180, zW + 0.008 * H]]], { rows: 60, cols: 2, th: 0.3, ease: (u, v, z) => tOut(z) + 0.15 }), { spine: 1, pelvis: 0.6 }, "apronTie", trim);
      { const p = torsoPoint(M, zW, 180, tOut(zW) + 0.6), o = V.norm([p[0], p[1] - torsoAt(M, zW).cy, 0]), sd = V.norm(V.cross([0, 0, 1], o)), at = (u, w) => V.add(p, V.add(V.mul(sd, u), [0, 0, w]));
        const lp = (k2) => { const q = []; for (let i = 0; i <= 12; i++) { const t = (i / 12) * Math.PI * 2; q.push(at(k2 * 2.6 * (1 - Math.cos(t)), 1.2 * Math.sin(t))); } return tube(q, 0.3, { rseg: 5, closed: true }); };
        add(merge([lp(-1), lp(1), ellipsoid(0.8, 0.6, 0.7, { seg: 8 }).translate(...p), tube([p, at(-1.5, -5), at(-2.2, -11)], 0.32, { rseg: 4 }), tube([p, at(1.4, -5.5), at(2.4, -10)], 0.32, { rseg: 4 })]), { spine: 1, pelvis: 0.6 }, "apronBow", trim); }
      P.drapes.push(makeDrape(P, { zTop: zW - 0.005 * H, zHem: (LEN[g.len || "knee"] ?? 0.3) * H, ease: tOut(zW), flare: 0.012 * H, arc: [-40, 40], col, mat, name: "apronSkirt" }));
      if (g.pocket !== false) add(rectPanel(M, -18, 18, 0.47 * H, 0.53 * H, { th: 0.25, ease: tOut(0.5 * H) + 3.2 }), { pelvis: 1 }, "apronPocket", toon(shade(col, -0.06), { side: "double" }));
    }
    else if (k === "patuka") { // the long waist sash of Nepali dress: wound round the waist, the knot and its ends at the front
      const tOut = (z) => outerOf(P.torsoLayers || [], z) + 0.45, z0 = 0.575 * H, z1 = 0.625 * H;
      add(panelGeo(M, [[[-180, z0], [180, z0]], [[-180, z1], [180, z1]]], { rows: 60, cols: 4, th: 0.5, ease: (u, v, z) => tOut(z) + 0.4 * Math.sin(v * Math.PI) }), { spine: 1, pelvis: 0.6 }, "patuka");
      const kn = torsoPoint(M, (z0 + z1) / 2, -14, tOut(z1) + 1.4); add(merge([ellipsoid(2.6, 1.6, 2.4, { seg: 12 }).translate(...kn), tube([kn, V.add(kn, [1, 1.5, -9]), V.add(kn, [2, 2.4, -17])], (t) => 1.6 + t * 0.8, { rseg: 8, flat: 0.3 }), tube([kn, V.add(kn, [-2, 1.2, -7]), V.add(kn, [-3, 1.8, -13])], (t) => 1.4 + t * 0.6, { rseg: 8, flat: 0.3 })]), { spine: 1, pelvis: 1 }, "patukaKnot");
      (P.torsoLayers = P.torsoLayers || []).push({ t0: z0, t1: z1, e: (z) => tOut(z) + 1 });
    }
    else if (k === "shawl" || k === "angavastram" || k === "dupatta" || k === "sash") {
      add(sashGeo(M, g.over || "L", e0 + 1.4, (g.w ?? 0.1) * H, g), Object.assign({}, TORSO_BONES, { ["clav" + (g.over || "L")]: 0.8, pelvis: 0.6 }), "sash", toon(col, { side: "double" }));
    }
    else if (["shoes", "boots", "sneakers"].includes(k)) {
      for (const s of ["R", "L"]) { P.meshes["foot" + s].visible = false; const sm2 = add(footGeo(M, skel, s, { ease: g.clog ? 1.5 : k === "boots" ? 1.1 : 0.9, long: g.clog ? 1.6 : 1.2, sole: 0.4 }), { ["foot" + s]: 1, ["toe" + s]: 0.6, ["shin" + s]: 0.1 }, "shoe" + s);
        if (k === "boots") { const sh = skel.rest["shin" + s], an = skel.rest["foot" + s]; add(limbGeo([an, V.lerp(an, sh, 0.45)], () => 0.026 * M.H, { t0: 0, t1: 1, ease: 1.0, cap: false }), { ["shin" + s]: 1, ["foot" + s]: 0.5 }, "bootShaft" + s); }
        if (g.clog) { const an = skel.rest["foot" + s]; add(tube([V.add(an, [-0.03 * H, 0.004 * H, -0.012 * H]), V.add(an, [0, -0.028 * H, -0.006 * H]), V.add(an, [0.03 * H, 0.004 * H, -0.012 * H])], 0.5, { rseg: 6, flat: 0.4 }), { ["foot" + s]: 1 }, "clogStrap" + s); }
        if (g.sneaker) { const an = skel.rest["foot" + s]; for (let i = 0; i < 3; i++) { const y = an[1] + M.foot * (0.28 + i * 0.12), z = 0.05 * H - i * 0.006 * H; add(tube([[an[0] - 1.6, y, z], [an[0], y + 0.3, z + 0.4], [an[0] + 1.6, y, z]], 0.16, { rseg: 4 }), { ["foot" + s]: 1 }, "lace" + s, toon("#f8f8f8")); } }
        const sole = footGeo(M, skel, s, { ease: g.clog ? 1.7 : 1.1, long: g.clog ? 1.9 : 1.6 }); const sp = sole.attributes.position; for (let i = 0; i < sp.count; i++) sp.setZ(i, Math.min(sp.getZ(i), 0.012 * H + 0.6) - 0.012 * H + 0.2); sp.needsUpdate = true; sole.computeVertexNormals();
        group.add(skinned(sole, toon(g.sole || (g.sneaker ? "#f4f4f4" : g.clog ? shade(col, -0.1) : "#2a2626")), skel, { name: "sole" + s })); }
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
// ---------------------------------------------------------------- a tailored coat (lab coat / doctor's coat / blazer)
// notched lapels rolled back from the top button to the neck, a fall collar round the back of the neck, a buttoned front
// placket (the left front laps over the right), two hip patch pockets with a hemmed opening a hand can go into, a chest
// pocket with pens, a back half-belt. Every piece is a thick subdivided panel (tailor.js), skinned from the body under it.
function tailorCoat(P, o) {
  const { M } = P, H = M.H, { cover, g, k, col, e0, neckZ, zBreak, shellEase, skirtStart } = o, add = (geo, cand, name, m, o2 = {}) => o.add(geo, cand, name, m, Object.assign({ parts: ["torso"], mix: P.coatMix }, o2));
  const facing = toon(shade(col, -0.06), { side: "double" }), seam = toon(shade(col, -0.3)), torsoW = { chest: 1, spine: 0.6, neck: 0.3 };
  // top-stitching along an edge [[phi, z]...] at ease fn(z): the thin line that makes a cut piece read in a toon render
  const stitch = (pts, ef, w, name = k + "Stitch") => add(tube(resample2(pts, Math.max(8, pts.length * 8)).map(([a, z]) => onCoat(a, Math.min(z, zN), ef(z))), 0.09, { rseg: 4 }), w || torsoW, name, seam);
  const zN = neckZ - 0.004 * H, se = (z) => shellEase(z), segs = legSegs(P);
  // a point "e" cm off the skin measured from the coat's real surface (which is pushed clear of the thighs low down)
  const onCoat = (phi, z, e) => { const b = torsoPoint(M, z, phi, shellEase(z, phi)), c = clearPoint(P, b, 0.62 * H, e0, 0, segs), q = torsoAt(M, z), n = V.norm([b[0], b[1] - q.cy, 0]); return V.add(c, V.mul(n, e - se(z))); };
  P.coat = { zBreak, pockets: [] };
  for (const sd of [-1, 1]) {
    // lapel: between the roll line (= the coat's opening edge) and the outer edge with its point and notch
    const roll = [[sd * 1.5, zBreak], [sd * 24, zN]];
    const outer = [[sd * 1.5, zBreak], [sd * 11, zBreak + 0.035 * H], [sd * 27, zBreak + 0.07 * H], [sd * 41, zBreak + 0.092 * H], [sd * 36, zBreak + 0.1 * H], [sd * 34, zBreak + 0.115 * H], [sd * 30, zN - 0.012 * H]];
    add(panelGeo(M, [roll, outer], { rows: 22, cols: 8, th: 0.32, ease: (u, v) => se(lerp(zBreak, zN, u)) + 0.18, bulge: (u, v) => (1 - v) * 0.9 * u + 0.25 * Math.sin(v * Math.PI) * u, zCap: zN }), torsoW, k + "Lapel" + (sd > 0 ? "R" : "L"), facing);
    // the roll line itself: the folded edge is a soft round crease
    stitch(outer.map(([a, z], i) => [a - sd * 0.8 * (i > 0 && i < outer.length - 1 ? 1 : 0), z - (i === 0 ? 0 : 0.002 * H)]), (z) => se(z) + 0.55);
    add(tube(seamPts(M, roll, se(zBreak) + 0.5, 16).map((p, i, a) => V.add(p, V.mul(V.norm([p[0], p[1], 0]), 0.5 * (i / (a.length - 1))))), 0.22, { rseg: 6 }), torsoW, k + "Roll", facing);
  }
  // fall collar: stand round the neck, fold, fall down over the coat at the back, ends meeting the lapel notches
  const stand = [], fold = [], fall = [], N = 26;
  for (let j = 0; j <= N; j++) { const t = j / N, phi = lerp(28, 332, t), back = Math.cos(((phi - 180) * Math.PI) / 180) * -1; // 1 at the back, -1 at the front
    const w = (back + 1) / 2; stand.push([phi, lerp(zN - 0.006 * H, zN - 0.004 * H, w)]); fold.push([phi, lerp(zN + 0.004 * H, zN + 0.028 * H, w)]); fall.push([phi, lerp(zBreak + 0.106 * H, zN - 0.018 * H, Math.pow(w, 0.6))]); }
  // stand hugs the neck, the fold stands 1 cm off it, the fall lies down onto the coat (just outside the coat surface there)
  const col3 = (u, v, z) => (v <= 0.5 ? se(zN) + 0.1 + v * 1.6 : lerp(se(zN) + 0.9, se(z) + 0.45, (v - 0.5) * 2));
  // stand->fold->fall: lines run along the collar (u) and across it (v); torsoPoint clamps at the neck
  add(panelGeo(M, [stand, fold, fall], { rows: N * 2, cols: 6, th: 0.3, ease: col3, zCap: M.zHeadJ - 0.01 * H }), { neck: 1, chest: 0.7, head: 0.05 }, k + "Collar", facing);
  cover({ type: "torso", z0: zN - 0.03 * H, z1: zN + 0.026 * H, ease: se(zN) + 1.0, open: () => 26 }); // what is inside the collar never shows
  // front: the left front laps over the right - a placket band from the hem of the shell to the break, buttons on it
  const zLow = skirtStart - 0.02 * H;
  add(panelGeo(M, [[[-3.2, zLow], [-3.2, zBreak + 0.004 * H]], [[3.6, zLow], [3.6, zBreak + 0.004 * H]]], { map: onCoat, rows: 20, cols: 3, th: 0.28, ease: (u) => se(lerp(zLow, zBreak, u)) + 0.1 }), { chest: 1, spine: 1, pelvis: 0.6 }, k + "Placket");
  stitch([[-2.2, zLow], [-2.2, zBreak]], (z) => se(z) + 0.1 + 0.28 + 0.05, { chest: 1, spine: 1, pelvis: 0.6 });
  const bmat = toon(g.btn || "#e9e9e6"), nb = g.nbtn ?? 4;
  for (let i = 0; i < nb; i++) { const z = lerp(zBreak - 0.006 * H, Math.max(skirtStart + 0.012 * H, 0.515 * H), i / (nb - 1)), p = onCoat(0.4, z, se(z) + 0.5);
    add(cyl(0.0058 * H, 0.0058 * H, 0.0032 * H, { seg: 14 }).rotateX(Math.PI / 2).translate(...p), { chest: z > 0.68 * H ? 1 : 0.2, spine: 1, pelvis: z < 0.56 * H ? 1 : 0.1 }, k + "Btn", bmat); }
  // hip patch pockets (open at the top: the hem is a separate raised band; the hand goes in between pocket and coat)
  if (g.pocket !== false) for (const sd of [-1, 1]) { const a0 = sd * 24, a1 = sd * 50, z0 = skirtStart + 0.003 * H, z1 = skirtStart + 0.072 * H;
    const pk = rectPanel(M, Math.min(a0, a1), Math.max(a0, a1), z0, z1, { map: onCoat, th: 0.28, ease: (u) => se(lerp(z0, z1, u)) + 0.12, bulge: (u, v) => 0.5 * Math.sin(v * Math.PI) * (1 - u * 0.6) });
    // a hand inside pushes the pocket out: a morph target (outward bulge, most in the middle and low down), driven by the pose
    { const pp = pk.attributes.position, d = new Float32Array(pp.count * 3), pc = (a0 + a1) / 2, hw = Math.abs(a1 - a0) / 2, zc = (z0 + z1) / 2, hh = (z1 - z0) / 2;
      for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i), q = torsoAt(M, z), ph = Math.atan2(x, y - q.cy) * 180 / Math.PI, n = V.norm([x, y - q.cy, 0]);
        const w = clamp(1 - Math.pow((ph - pc) / (hw * 1.1), 2)) * clamp(1 - Math.pow((z - zc - hh * 0.25) / (hh * 1.3), 2)) * 1.6; d[i * 3] = n[0] * w; d[i * 3 + 1] = n[1] * w; }
      pk.morphAttributes.position = [new THREE.Float32BufferAttribute(d, 3)]; pk.morphTargetsRelative = true; }
    const pkm = add(pk, { pelvis: 1, spine: 0.4 }, k + "Pocket" + (sd > 0 ? "R" : "L"), facing); pkm.updateMorphTargets(); pkm.morphTargetInfluences[0] = 0;
    add(rectPanel(M, Math.min(a0, a1) - 0.5, Math.max(a0, a1) + 0.5, z1 - 0.011 * H, z1, { map: onCoat, th: 0.3, ease: se(z1) + 0.42 }), { pelvis: 1, spine: 0.5 }, k + "PocketHem", toon(shade(col, -0.07), { side: "double" }));
    const i0 = Math.min(a0, a1) + 1.2, i1 = Math.max(a0, a1) - 1.2; stitch([[i0, z1 - 0.011 * H], [i0, z0 + 0.006 * H], [i1, z0 + 0.006 * H], [i1, z1 - 0.011 * H]], (z) => se(z) + 0.12 + 0.28 + 0.06, { pelvis: 1, spine: 0.4 });
    P.coat.pockets.push({ side: sd > 0 ? "R" : "L", phi: (a0 + a1) / 2, z: (z0 + z1) / 2, top: z1, bottom: z0, w: Math.abs(a1 - a0), ease: se(z1) + 0.4, mesh: pkm }); }
  if (P.coat.pockets.length) P.updaters.push((pose) => { for (const pk of P.coat.pockets) { const A = pose.arms && pose.arms[pk.side], d = A && A.pocket ? (A.pocket.depth ?? 1) : 0; pk.mesh.morphTargetInfluences[0] = d; } });
  // chest pocket (wearer's left, outside the lapel) with pens
  if (g.pocket !== false) { const z0 = zBreak + 0.004 * H, z1 = zBreak + 0.05 * H;
    add(rectPanel(M, -48, -30, z0, z1, { th: 0.25, ease: (u) => se(lerp(z0, z1, u)) + 0.1, bulge: (u, v) => 0.25 * Math.sin(v * Math.PI) }), { chest: 1 }, k + "ChestPocket", facing);
    add(rectPanel(M, -48.5, -29.5, z1 - 0.008 * H, z1, { th: 0.28, ease: se(z1) + 0.38 }), { chest: 1 }, k + "ChestPocketHem", toon(shade(col, -0.07), { side: "double" }));
    if (g.pen !== false) for (const [i, [c2, ph]] of [["#2a4fb0", -36], ["#1f1f22", -41]].entries()) {
      const top = z1 + 0.018 * H - i * 0.004 * H, p0 = torsoPoint(M, top, ph, se(z1) + 0.75), p1 = torsoPoint(M, z0 + 0.01 * H, ph, se(z0) + 0.75);
      add(merge([tube([p0, p1], 0.0038 * H, { rseg: 8, cap: true }), cyl(0.0042 * H, 0.0042 * H, 0.012 * H, { seg: 8 }).translate(p0[0], p0[1], p0[2] - 0.004 * H)]), { chest: 1 }, "pen", toon(c2));
      const clip = torsoPoint(M, top - 0.006 * H, ph, se(z1) + 1.15); add(box(0.0016 * H, 0.0012 * H, 0.02 * H).translate(clip[0], clip[1], clip[2] - 0.008 * H), { chest: 1 }, "penClip", toon("#c9ccd2")); } }
  // back: centre seam + half belt with two buttons
  add(tube(seamPts(M, [[180, skirtStart], [180, zN - 0.02 * H]], 0, 20).map((p, i) => { const z = p[2]; return torsoPoint(M, z, 180, se(z) + 0.36); }), 0.12, { rseg: 4 }), { chest: 1, spine: 1, pelvis: 1 }, k + "Seam", seam);
  const bz = 0.6 * H; add(rectPanel(M, 150, 210, bz - 0.012 * H, bz + 0.012 * H, { th: 0.32, ease: se(bz) + 0.15 }), { spine: 1, pelvis: 0.5 }, k + "Belt", facing);
  for (const ph of [156, 204]) { const p = torsoPoint(M, bz, ph, se(bz) + 0.55); add(cyl(0.0052 * H, 0.0052 * H, 0.003 * H, { seg: 12 }).rotateX(Math.PI / 2).translate(...p), { spine: 1 }, k + "Btn", bmat); }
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
// trouser hips: the torso shell above, shrinking at the bottom onto the outline round both trouser legs (the convex hull of the two leg
// sections), so the legs come out of it with no ledge; between the legs it bridges as the crotch seam
function hipsGeo(P, o) { const { M, skel } = P, H = M.H, rows = o.rows ?? 30, n = o.n ?? 48, rings = [];
  const curves = ["R", "L"].map((s) => ({ s, c: new THREE.CatmullRomCurve3(legPts(M, skel.rest, s).map((p) => new THREE.Vector3(...p)), false, "centripetal") }));
  const tAtZ = (cv, z) => { let a = 0, b = 0.5; for (let k = 0; k < 30; k++) { const m = (a + b) / 2; if (cv.getPointAt(m).z > z) a = m; else b = m; } return (a + b) / 2; };
  const zLeg = Math.min(...curves.map((cv) => cv.c.getPointAt(o.t0).z)), z0 = zLeg - 0.006 * H;
  const hull2 = (pts) => { pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o2, a, b) => (a[0] - o2[0]) * (b[1] - o2[1]) - (a[1] - o2[1]) * (b[0] - o2[0]); const lo = [], up = [];
    for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); } return lo.slice(0, -1).concat(up.slice(0, -1)); };
  const rayHull = (hp, c, d) => { let best = 0; for (let i = 0; i < hp.length; i++) { const a = hp[i], b = hp[(i + 1) % hp.length], e = [b[0] - a[0], b[1] - a[1]], den = d[0] * e[1] - d[1] * e[0]; if (Math.abs(den) < 1e-9) continue;
      const t = ((a[0] - c[0]) * e[1] - (a[1] - c[1]) * e[0]) / den, u = ((a[0] - c[0]) * d[1] - (a[1] - c[1]) * d[0]) / den; if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.max(best, t); } return best; };
  for (let i = 0; i <= rows; i++) { const z = lerp(z0, o.z1, i / rows), w = 1 - sm(clamp((z - z0) / (o.zJ - z0))), row = [];
    let hp = null; if (w > 0) { const pts = []; for (const cv of curves) { const t = Math.max(o.t0, tAtZ(cv.c, z)), p = cv.c.getPointAt(t), r = legRadius(M, t) + o.legE(t) + 0.12; for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 2; pts.push([p.x + Math.cos(a) * r, p.y + Math.sin(a) * r]); } } hp = hull2(pts); }
    const q = torsoAt(M, z); for (let j = 0; j < n; j++) { const phi = -180 + 360 * (j / n), tp = torsoPoint(M, z, phi, o.ease(z, phi)); if (!hp) { row.push(tp); continue; }
      const c = [0, q.cy], d0 = [tp[0] - c[0], tp[1] - c[1]], dT = Math.hypot(d0[0], d0[1]), d = [d0[0] / dT, d0[1] / dT], h = rayHull(hp, c, d) || dT;
      const din = o.inner ? o.inner(z) : -1e9, dI = din > -1e8 ? Math.hypot(...((t2) => [t2[0] - c[0], t2[1] - c[1]])(torsoPoint(M, z, phi, din))) : 0;
      const rr = lerp(dT, Math.max(h, dI), w); row.push([c[0] + d[0] * rr, c[1] + d[1] * rr, z]); }
    rings.push(row); }
  return loft(rings, { closedRing: true }); }
function legSegs(P) { const { M, skel } = P; return ["R", "L"].flatMap((s) => { const pts = legPts(M, skel.rest, s); return [[pts[0], pts[1]], [pts[1], V.lerp(pts[1], pts[2], 0.6)]]; }); }
export function clearPoint(P, p, zMax, e0, extra = 0, segs = legSegs(P)) {
  const { M } = P, R = (P.legOuter || 0) + 0.5 + Math.max(0, e0 - 0.7) * 0.8 + extra; if (p[2] > zMax) return p;
  for (const [a, b] of segs) { const ab = V.sub(b, a), u = clamp(V.dot(V.sub(p, a), ab) / V.dot(ab, ab)), c = V.add(a, V.mul(ab, u)); const r = legRadius(M, 0) + R, d = V.sub(p, c); d[2] = 0; const dl = V.len(d);
    // full push at and below the hip joint, fading out above it up to zMax (no ledge in the garment at zMax)
    const w = p[2] <= a[2] ? 1 : 1 - sm(clamp((p[2] - a[2]) / Math.max(1, zMax - a[2])));
    if (dl < r && dl > 1e-3) p = V.add(p, V.mul(d, ((r - dl) / dl) * w)); }
  return p;
}
function clearLegs(geo, P, zMax, e0, extra = 0) {
  const pos = geo.attributes.position, segs = legSegs(P);
  for (let i = 0; i < pos.count; i++) { const p = clearPoint(P, [pos.getX(i), pos.getY(i), pos.getZ(i)], zMax, e0, extra, segs); pos.setXYZ(i, p[0], p[1], p[2]); }
  pos.needsUpdate = true; if (geo.index) geo.computeVertexNormals(); return geo;
}
// ---------------------------------------------------------------- draped skirts (position-based cloth, solved per frame)
function makeDrape(P, s) {
  const { M, skel, group } = P, H = M.H, n = s.arc ? 12 : 64, rows = 20;
  // gravity: a thread hangs straight down; only the cloth's own stiffness holds it out a little (a few degrees), never a cone.
  // The extra width a flared cut has (its rest hem is wider than where it hangs) is not lost: it falls into folds (see below)
  const slope = Math.min(s.flare / Math.max(1, s.zTop - s.zHem) * 1.2, s.stiff ?? 0.1);
  const arc = s.arc || null, open = s.openHalf || 0;
  const phis = []; for (let j = 0; j < n + (arc || open ? 1 : 0); j++) { let ph = arc ? lerp(arc[0], arc[1], j / n) : open ? lerp(open, 360 - open, j / n) : (j / n) * 360; if (ph > 180) ph -= 360; phis.push(ph); }
  const cols = phis.length, closed = !arc && !open;
  const top = phis.map((ph) => torsoPoint(M, s.zTop, ph, typeof s.ease === "function" ? s.ease(ph) : s.ease)); // rest top ring (pelvis space = rest char space)
  if (s.e0 != null) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(top.flat()), 3)); clearLegs(g, P, 1e9, s.e0, s.legExtra ?? -0.25); const a = g.attributes.position; for (let j = 0; j < top.length; j++) top[j] = [a.getX(j), a.getY(j), a.getZ(j)]; }
  const topSkin = s.mix && P.skinRef ? skinnedPoints(P, top, { parts: ["torso"], mix: s.mix }) : null; // the waist seam rides exactly where the garment above it is
  const segL = (s.zTop - s.zHem) / rows;
  const restH = []; for (let i = 0; i <= rows; i++) { const u = i / rows; const r = []; for (let j = 0; j < cols; j++) { const t = top[j]; const out = V.norm([t[0], t[1] - 0, 0]); r.push(V.add(t, [out[0] * s.flare * u * 1.0 + out[0] * 0, out[1] * s.flare * u, -i * segL])); } restH.push(r); }
  const hLen = []; for (let i = 0; i <= rows; i++) { hLen.push([]); for (let j = 0; j < cols - (closed ? 0 : 1); j++) hLen[i].push(V.dist(restH[i][j], restH[i][(j + 1) % cols])); }
  // geometry: grid (rows+1) x cols, indexed; pleats add a zigzag offset across columns
  const pos = new Float32Array((rows + 1) * cols * 3), idx = []; for (let i = 0; i < rows; i++) for (let j = 0; j < cols - (closed ? 0 : 1); j++) { const a = i * cols + j, b = i * cols + ((j + 1) % cols), c = (i + 1) * cols + j, d = (i + 1) * cols + ((j + 1) % cols); idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
  const dm = s.mat || toon(s.col, { side: "double" }); if (dm.map && dm.userData.tile) { const uv = new Float32Array((rows + 1) * cols * 2), tl = dm.userData.tile; for (let i = 0; i <= rows; i++) for (let j = 0; j < cols; j++) { uv[(i * cols + j) * 2] = (phis[j] * D2R * 15) / tl; uv[(i * cols + j) * 2 + 1] = (s.zTop - i * segL) / tl; } geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); }
  const m = new THREE.Mesh(geo, dm); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.name = s.name; group.add(m);
  let hem = null; if (s.border) { hem = new THREE.Mesh(new THREE.BufferGeometry(), toon(s.border, { side: "double" })); hem.frustumCulled = false; group.add(hem); }
  const pts = [], FP = []; for (let i = 0; i <= rows; i++) { pts.push([]); FP.push([]); for (let j = 0; j < cols; j++) { pts[i].push([0, 0, 0]); FP[i].push([0, 0, 0]); } }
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
      const dy = l.y - q.cy, a = Math.atan2(l.x, dy) / D2R, tp = torsoPoint(M, zz, a, s.under ? Math.max(under, s.under(a)) : under), rt = Math.hypot(tp[0], tp[1] - q.cy) * fade, r = Math.hypot(l.x, dy); if (r >= rt || r < 1e-3) return p;
      l.x *= rt / r; l.y = q.cy + dy * rt / r; l.applyMatrix4(Mp); return [l.x, l.y, l.z]; };
    const boxes = (pose.colliders || []);
    const vel = pose.vel || [0, 0, 0], wind = pose.wind || [0, 0, 0];
    // "down" for the cloth: gravity; on a body lying down the skirt lies along the legs (the body's own down) and sags a little to the bed
    const Uw = (() => { const v = new THREE.Vector3(0, 0, 1).transformDirection(Mp); return [v.x, v.y, v.z]; })(), g = pose.lying ? V.norm(V.add(V.mul(Uw, -1), [0, 0, -0.22])) : [0, 0, -1];
    // 1. initial guess: march each thread down from the top ring, flowing over whatever it meets
    if (topSkin) for (const nm of ["pelvis", "thighR", "thighL", "shinR", "shinL", "spine"]) skel.bones[nm] && skel.bones[nm].updateMatrixWorld(true);
    const T = topSkin ? top.map((_, j) => topSkin(j)) : top.map(W), outDir = top.map((t) => { const o = V.norm([t[0], t[1], 0]); const v = new THREE.Vector3(...o).transformDirection(Mp); return [v.x, v.y, v.z]; });
    for (let j = 0; j < cols; j++) { pts[0][j] = pushAlong(T[j], caps, outDir[j], 0.2); let p = pts[0][j]; // the waist ring stays sewn on, but a thigh swinging into it carries it out
      for (let i = 1; i <= rows; i++) { const u = i / rows; let dir = V.norm(V.add(g, V.add(V.mul(outDir[j], slope), V.add(V.mul(vel, -0.02 * u), V.mul(wind, 0.01 * u))))); let q = V.add(p, V.mul(dir, segL));
        q = hipPush(pushOut(pushAlong(q, caps, outDir[j], 0.6), [], boxes, 0.6)); const d = V.sub(q, p); q = V.add(p, V.mul(V.norm(d), segL)); q = hipPush(pushOut(pushAlong(q, caps, outDir[j], 0.6), [], boxes, 0.6)); pts[i][j] = q; p = q; } }
    // 2. relax (distance constraints along threads, max/min round the rings, collisions), top row pinned
    for (let it = 0; it < 14; it++) {
      for (let i = 1; i <= rows; i++) for (let j = 0; j < cols; j++) { const p = pts[i][j], a = pts[i - 1][j]; const d = V.sub(p, a); { const pr = V.dot(d, g), h = V.len(V.sub(d, V.mul(g, pr))); if (pr < 0.45 * h) { const k = 0.45 * h - pr + 0.01; d[0] += g[0] * k; d[1] += g[1] * k; d[2] += g[2] * k; } } /* a hanging thread always runs downhill */ const L0 = V.len(d) || 1; pts[i][j] = V.add(a, V.mul(d, segL / L0)); pts[i][j][2] -= 0.15; }
      for (let i = 1; i <= rows; i++) for (let j = 0; j < cols - (closed ? 0 : 1); j++) { const j2 = (j + 1) % cols, a = pts[i][j], b = pts[i][j2]; const d = V.sub(b, a), L0 = V.len(d) || 1, r = hLen[i][j];
        const tgt = L0 > r * 1.04 ? r * 1.04 : L0 < r * 0.2 ? r * 0.2 : L0; /* cloth bunches up round a ring freely (it folds), it never stretches */ if (tgt !== L0) { const c = V.mul(d, (L0 - tgt) / L0 * 0.5); pts[i][j] = V.add(a, c); pts[i][j2] = V.sub(b, c); } }
      for (let i = 1; i <= rows; i++) for (let j = 0; j < cols; j++) pts[i][j] = hipPush(pushOut(pushAlong(pts[i][j], caps, outDir[j], 0.5), [], boxes, 0.5));
    }
    // 3. a hanging cloth never turns back in below its widest point (no hugging under the hips): radius about the pelvis axis is monotone
    { const c0 = torsoAt(M, s.zTop).cy; for (let j = 0; j < cols; j++) { let rPrev = 0; for (let i = 0; i <= rows; i++) { const l = new THREE.Vector3(...pts[i][j]).applyMatrix4(Mpi), dy = l.y - c0, r = Math.hypot(l.x, dy);
      if (i > 0 && r < rPrev && r > 1e-3) { l.x *= rPrev / r; l.y = c0 + dy * rPrev / r; l.applyMatrix4(Mp); pts[i][j] = [l.x, l.y, l.z]; } else rPrev = r; } } }
    // folds: each ring keeps its cloth. Where it hangs on a shorter round than it was cut to, the excess falls into vertical folds,
    // their depth from the extra length (a wave of k lobes and amplitude A over a round C adds about (pi k A)^2 / C).
    // Fold phases are fixed per thread, so the folds stay put from frame to frame and swing with the cloth.
    const kF = s.pleats || (closed ? (s.folds ?? 10) : Math.max(2, Math.round((cols - 1) / 6))), Amax = (s.foldMax ?? 0.035) * H; let Aprev = 0;
    for (let i = 0; i <= rows; i++) { let C = 0, C0 = 0; for (let j = 0; j < cols - (closed ? 0 : 1); j++) { const a = pts[i][j], b = pts[i][(j + 1) % cols]; C += Math.hypot(b[0] - a[0], b[1] - a[1]); C0 += hLen[i][j]; }
      const E = Math.max(0, C0 - C), A = Math.max(Aprev, Math.min(Amax, Math.sqrt(E * Math.max(C, 1)) / (Math.PI * kF))) ; Aprev = A;
      const soft = (s.pleats ? 0.9 : 0.35) * (H / 170) * (i / rows); // a little softness even where nothing is extra
      for (let j = 0; j < cols; j++) { const ph = (closed ? j / cols : j / (cols - 1)) * Math.PI * 2 * kF + 0.35, w = Math.sin(ph), sh = Math.sign(w) * Math.pow(Math.abs(w), 0.8); // rounded ridges
        const edge = closed ? 1 : sm(clamp(Math.min(j, cols - 1 - j) / 2)); let p = V.add(pts[i][j], V.mul(outDir[j], (A + soft) * sh * edge));
        p = pushAlong(p, caps, outDir[j], 0.3); FP[i][j] = p; const k3 = (i * cols + j) * 3; pos[k3] = p[0]; pos[k3 + 1] = p[1]; pos[k3 + 2] = Math.max(0.2, p[2]); } }
    if (globalThis.DBG_DRAPE) { let bad = 0, worst = 0, where = null; for (let i = 0; i <= rows; i++) for (let j = 0; j < cols; j++) { const p = pts[i][j]; for (const [a, b, r] of caps) { const ab = V.sub(b, a), u = clamp(V.dot(V.sub(p, a), ab) / V.dot(ab, ab)), d = V.dist(p, V.add(a, V.mul(ab, u))) - r; if (d < -0.5) { bad++; if (d < worst) { worst = d; where = [i, j, p.map((x) => x.toFixed(1)).join(",")]; } } } } console.log("DRAPE", s.name, "inside:", bad, "worst", worst.toFixed(1), JSON.stringify(where), "caps", JSON.stringify(caps.map((c) => [c[0].map(Math.round), c[1].map(Math.round), c[2].toFixed(1)]))); }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
    if (hem) { const hp = FP[rows].concat(closed ? [FP[rows][0]] : []); hem.geometry.dispose(); hem.geometry = tube(hp.map((p) => [p[0], p[1], Math.max(0.6, p[2] + 0.8)]), 0.007 * H, { rseg: 5, flat: 0.4, closed: false }); }
    D.pts = pts;
  };
  return D;
}
// push a point out of leg capsules ALONG the cloth's own outward direction (from the body axis): a skirt / coat thread is carried
// over the outside of a leg that swings into it (in front of a stepping thigh, behind a trailing one), never split round it
export function pushAlong(p, caps, dir, pad = 0.5) {
  const dh = V.norm([dir[0], dir[1], 0]);
  for (const [a, b, r, radial] of caps) { const ab = V.sub(b, a), L2 = V.dot(ab, ab), u0 = L2 ? V.dot(V.sub(p, a), ab) / L2 : 0, u = clamp(u0), c = V.add(a, V.mul(ab, u));
    if (radial && (u0 < -0.05 || u0 > 1.05)) continue; const d = V.sub(p, c); d[2] = 0; const R = r + pad, dd = V.dot(d, d); if (dd >= R * R) continue;
    const bq = V.dot(d, dh), t = -bq + Math.sqrt(Math.max(0, bq * bq - (dd - R * R))); p = V.add(p, V.mul(dh, t)); }
  return p;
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
