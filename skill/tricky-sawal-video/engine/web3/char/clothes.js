// clothes.js - THE CLOTHES KIT: outfit presets (whole costumes that expand into layered garments), extra garment
// pieces (patch pockets, kangaroo pocket, zip, hood, necktie, back ties, the crossover flap of a daura / cholo, belts,
// drawstrings), extra garment kinds (apron, patuka waist sash, lungi, gunyu) and the medical / work wear that sits on the
// head, face, hands and feet (surgical cap, bouffant, nurse cap, masks, N95, face shield, gloves, shoe covers, headscarf).
//
// Every piece is real cloth over the body (thick panels, skinned from the skin under it, outside the layer beneath).
//
// PRESETS (C.outfit entries with kind = preset name, plus col / col2 overrides):
//   doctor_coat · doctor_scrubs · surgeon · nurse · nurse_dress · patient · ppe · ward_boy · lab_tech · pharmacist
//   daura_suruwal · gunyu_cholo · kurta_pyjama · salwar_kameez · lehenga · saree_set · school_boy · school_girl
//   office · casual · hoodie_jeans · farmer · lungi_vest · cook · police · guard · sadhu · bride_red · groom_sherwani
import * as THREE from "three";
import { tube, sphere, cyl, box, torus, merge, mesh, ellipsoid, loft } from "../core/geo.js";
import { toon } from "../core/mat.js";
import { V, D2R, clamp, lerp, shade, sm } from "../core/util.js";
import { torsoAt, torsoPoint, skinned, autoSkin, rigidSkin } from "./body.js";
import { panelGeo, rectPanel, resample2 } from "./tailor.js";
import { headPt } from "./hair.js";

// ---------------------------------------------------------------- presets
const P_ = (...g) => g;
export const OUTFITS = {
  doctor_coat: (o) => P_({ kind: "scrubs", col: o.col2 || "#4f86b8", pockets: ["chest"] }, { kind: "pants", col: o.col3 || "#34405e" }, { kind: "labcoat", col: o.col || "#f2f3f5" }, { kind: "shoes", col: "#3a3030" }),
  doctor_scrubs: (o) => P_({ kind: "scrubs", col: o.col || "#3f7fa8", pockets: ["chest", "hip"] }, { kind: "pants", col: o.col || "#3f7fa8", drawstring: true, fit: "loose" }, { kind: "clogs", col: o.shoe || "#e8e8ea" }),
  surgeon: (o) => P_({ kind: "scrubs", col: "#3c8a7a" }, { kind: "pants", col: "#3c8a7a", drawstring: true, fit: "loose" }, { kind: "gown", col: o.col || "#7fa6c9" }, { kind: "clogs", col: "#dfe3e6" }),
  nurse: (o) => P_({ kind: "scrubs", col: o.col || "#7a5aa8", pockets: ["chest", "hip"], trim: "#ffffff" }, { kind: "pants", col: o.col || "#7a5aa8", drawstring: true }, { kind: "clogs", col: "#ffffff" }),
  nurse_dress: (o) => P_({ kind: "frock", col: o.col || "#f4f6f8", len: "knee", sleeve: "short", neck: "collar", buttons: true, belt: o.belt || "#3a4e7a", pockets: ["chest"] }, { kind: "shoes", col: "#f0f0f0" }),
  patient: (o) => P_({ kind: "gown", col: o.col || "#bcd6e6", print: "diamond", col2: o.col2 || "#4a78a0", sleeve: "short", len: "knee", ties: "back", patient: true }, { kind: "chappal", col: "#6a8aa8" }),
  ppe: (o) => P_({ kind: "pants", col: o.col || "#f4f6f8", fit: "loose" }, { kind: "jacket", col: o.col || "#f4f6f8", open: false, zip: true, hood: "up", neck: "hood", len: "hip", sleeve: "long", fit: "loose", pocket: false }, { kind: "boots", col: "#e8e8ea" }),
  ward_boy: (o) => P_({ kind: "scrubs", col: o.col || "#5a7a5a" }, { kind: "pants", col: o.col || "#5a7a5a", drawstring: true }, { kind: "chappal", col: "#3a3a3a" }),
  lab_tech: (o) => P_({ kind: "shirt", col: o.col2 || "#9ab3cf", tuck: true }, { kind: "pants", col: "#3a3a44" }, { kind: "labcoat", col: "#f4f4f2", len: "thigh" }, { kind: "shoes", col: "#2a2626" }),
  pharmacist: (o) => P_({ kind: "shirt", col: o.col2 || "#e6e2d8", tuck: true }, { kind: "pants", col: "#2e3240" }, { kind: "labcoat", col: "#f4f4f2", len: "hip" }, { kind: "shoes", col: "#2a2626" }),
  daura_suruwal: (o) => P_({ kind: "suruwal", col: o.col || "#d8cfb8" }, { kind: "daura", col: o.col || "#d8cfb8" }, { kind: "vest", col: o.col2 || "#2c3042", pocket: false }, { kind: "patuka", col: o.col3 || "#e6dfcf" }, { kind: "shoes", col: "#1d1a18" }),
  gunyu_cholo: (o) => P_({ kind: "cholo", col: o.col2 || "#b02a3a", print: o.print || "floral", col2: "#e8b030" }, { kind: "gunyu", col: o.col || "#6a2a5a", print: "floral", col2: "#d89030" }, { kind: "patuka", col: o.col3 || "#e8d27a" }, { kind: "chappal", col: "#6a3a2a" }),
  kurta_pyjama: (o) => P_({ kind: "pyjama", col: o.col2 || "#f2efe6" }, { kind: "kurta", col: o.col || "#f2efe6" }, { kind: "chappal", col: "#6a4a32" }),
  salwar_kameez: (o) => P_({ kind: "salwar", col: o.col2 || "#f0e0c8" }, { kind: "kurta", col: o.col || "#c8406a", print: o.print || "floral", col2: "#f2c84a", sleeve: "3q" }, { kind: "dupatta", col: o.col3 || "#f2c84a", over: "L" }, { kind: "sandals", col: "#a05a3a" }),
  lehenga: (o) => P_({ kind: "blouse", col: o.col2 || "#b8202a" }, { kind: "skirt", col: o.col || "#c8203a", len: "floor", border: "#e8b030", print: "paisley", col2: "#e8a030" }, { kind: "dupatta", col: o.col3 || "#e85a6a", over: "L" }, { kind: "sandals", col: "#c8a030" }),
  saree_set: (o) => P_({ kind: "blouse", col: o.col2 || "#2a4a8a" }, { kind: "saree", col: o.col || "#d84a6a", border: o.border || "#e8b030" }, { kind: "sandals", col: "#7a4a2a" }),
  school_boy: (o) => P_({ kind: "shirt", col: "#f4f6f8", sleeve: "short", tuck: true, tie: o.tie || "#2a3a7a" }, { kind: "pants", col: o.col || "#2a3240", belt: "#1a1a1a" }, { kind: "shoes", col: "#141414" }),
  school_girl: (o) => P_({ kind: "shirt", col: "#f4f6f8", sleeve: "short", tuck: true, tie: o.tie || "#7a1a2a" }, { kind: "skirt", col: o.col || "#3a3f7a", len: "knee", print: "plaid", col2: "#1e2a5a", col3: "#c83a3a" }, { kind: "shoes", col: "#141414" }),
  office: (o) => P_({ kind: "shirt", col: o.col2 || "#dfe8f2", tuck: true, tie: o.tie || "#7a2a2a" }, { kind: "pants", col: o.col || "#2a2e38", belt: "#141414" }, { kind: "jacket", col: o.col || "#2a2e38", lapels: true, len: "hip" }, { kind: "shoes", col: "#141414" }),
  casual: (o) => P_({ kind: "tshirt", col: o.col || "#c84a3a" }, { kind: "jeans", col: "#2a3a66", print: "denim" }, { kind: "sneakers", col: "#f0f0f0" }),
  hoodie_jeans: (o) => P_({ kind: "tshirt", col: "#e8e8e8" }, { kind: "jeans", col: "#2a3a66", print: "denim" }, { kind: "sweater", col: o.col || "#5a6a7a", hood: true, kangaroo: true, len: "hip", cuffs: "knit" }, { kind: "sneakers", col: "#202020" }),
  farmer: (o) => P_({ kind: "shirt", col: o.col || "#a89a7a", sleeve: "long", print: "check", col2: "#8a7a5a" }, { kind: "pants", col: "#5a5040", fit: "loose" }, { kind: "chappal", col: "#3a2a1a" }),
  lungi_vest: (o) => P_({ kind: "tshirt", col: "#f2f0ea", sleeve: "none" }, { kind: "lungi", col: o.col || "#3a6a9a", print: "check", col2: "#1e3a6a", col3: "#e8e0c8" }, { kind: "chappal", col: "#3a2a1a" }),
  cook: (o) => P_({ kind: "shirt", col: "#f4f4f2", sleeve: "short", tuck: true }, { kind: "pants", col: "#3a3a3a", print: "check", col2: "#202020", tile: 3 }, { kind: "apron", col: o.col || "#f4f4f2" }, { kind: "clogs", col: "#202020" }),
  police: (o) => P_({ kind: "shirt", col: o.col || "#3a4a7a", sleeve: "short", tuck: true, pockets: ["chest", "chestR"] }, { kind: "pants", col: o.col2 || "#2a3458", belt: "#2a1a10" }, { kind: "boots", col: "#141414" }),
  guard: (o) => P_({ kind: "shirt", col: o.col || "#8a7a4e", sleeve: "short", pockets: ["chest", "chestR"] }, { kind: "pants", col: o.col2 || "#6e6240", belt: "#2a1a10" }, { kind: "shoes", col: "#2b2320" }),
  sadhu: (o) => P_({ kind: "robe", col: o.col || "#e08a2c" }, { kind: "shawl", col: o.col2 || "#c4581f", over: "L" }),
  bride_red: (o) => P_({ kind: "blouse", col: "#a01a2a" }, { kind: "saree", col: o.col || "#c81a2a", border: "#e8b030" }, { kind: "dupatta", col: "#d8203a", over: "L", print: "dots", col2: "#e8b030" }, { kind: "sandals", col: "#c8a030" }),
  groom_sherwani: (o) => P_({ kind: "pyjama", col: "#f2ead8" }, { kind: "kurta", col: o.col || "#e8d6a8", neck: "mandarin", len: "knee", print: "paisley", col2: "#c8a868", buttons: true }, { kind: "patuka", col: "#a01a2a" }, { kind: "shoes", col: "#a8803a" }),
};
// expand presets in an outfit list (a preset entry may also carry overrides: col, col2, col3, tie, print ...)
export function expandOutfit(list) { const out = []; for (const g of list) { const f = OUTFITS[g.kind]; if (f) out.push(...f(g)); else out.push(g); } return out; }
// new kinds map onto the parametric base kinds (wardrobe.js) with options
export function baseKind(g) {
  const k = g.kind;
  if (k === "gown") return Object.assign({ len: "calf", sleeve: "long", neck: "round", ties: "back", cuffs: "knit", buttons: false, pocket: false }, g, { kind: "robe", gown: true });
  if (k === "daura") return Object.assign({ len: "knee", sleeve: "long", neck: "round", cross: "R", buttons: false, pocket: false }, g, { kind: "kurta", daura: true });
  if (k === "cholo") return Object.assign({ len: "tucked", sleeve: "3q", neck: "round", cross: "R", buttons: false }, g, { kind: "blouse", cholo: true });
  if (k === "suruwal") return Object.assign({}, g, { kind: "pyjama", suruwal: true, drawstring: true });
  if (k === "lungi") return Object.assign({ len: "ankle" }, g, { kind: "skirt", lungi: true });
  if (k === "gunyu") return Object.assign({ len: "floor" }, g, { kind: "skirt", gunyu: true });
  if (k === "sneakers") return Object.assign({}, g, { kind: "shoes", sneaker: true });
  if (k === "clogs") return Object.assign({}, g, { kind: "shoes", clog: true });
  return g;
}

// ---------------------------------------------------------------- extra pieces on a top garment
// ctx: { P, M, H, g, k, add, cover, e0, neckZ, len, neckline, shellEase, onShell, skirtStart, draped, isOpen, mat, trim, col, sleeveT }
export function topExtras(c) {
  const { P, M, H, g, k, add, len, neckZ, onShell, shellEase: se } = c, torsoW = { chest: 1, spine: 0.6, neck: 0.3 };
  const facing = toon(shade(c.col, -0.06), { side: "double" }), seam = toon(shade(c.col, -0.3));
  const stitch = (pts, ef, w) => add(tube(resample2(pts, Math.max(8, pts.length * 8)).map(([a, z]) => onShell(a, z, ef(z))), 0.09, { rseg: 4 }), w || torsoW, k + "Stitch", seam);
  const patch = (a0, a1, z0, z1, name, hem = true) => { const lo = Math.min(a0, a1), hi = Math.max(a0, a1);
    add(rectPanel(M, lo, hi, z0, z1, { map: onShell, th: 0.25, ease: (u) => se(lerp(z0, z1, u)) + 0.1, bulge: (u, v) => 0.3 * Math.sin(v * Math.PI) * (1 - u * 0.5) }), torsoW, k + name, facing);
    if (hem) add(rectPanel(M, lo - 0.4, hi + 0.4, z1 - 0.009 * H, z1, { map: onShell, th: 0.28, ease: se(z1) + 0.36 }), torsoW, k + name + "Hem", toon(shade(c.col, -0.09), { side: "double" }));
    stitch([[lo + 1.1, z1 - 0.009 * H], [lo + 1.1, z0 + 0.005 * H], [hi - 1.1, z0 + 0.005 * H], [hi - 1.1, z1 - 0.009 * H]], (z) => se(z) + 0.43); };
  // patch pockets
  for (const pk of g.pockets || []) {
    if (pk === "chest") patch(-50, -30, 0.69 * H, 0.735 * H, "ChestPocket");
    if (pk === "chestR") patch(30, 50, 0.69 * H, 0.735 * H, "ChestPocketR");
    if (pk === "hip" && len > 0.455 * H) { const z0 = len + 0.012 * H, z1 = len + 0.075 * H; patch(-52, -26, z0, z1, "HipPocketL"); patch(26, 52, z0, z1, "HipPocketR"); }
  }
  if (g.kangaroo) { const z0 = len + 0.015 * H, z1 = len + 0.1 * H; // a kangaroo pocket: open on both slanted sides
    add(panelGeo(M, [[[-34, z0], [-24, z1]], [[34, z0], [24, z1]]], { map: onShell, rows: 8, cols: 12, th: 0.3, ease: (u) => se(lerp(z0, z1, u)) + 0.12, bulge: (u, v) => 0.5 * Math.sin(v * Math.PI) }), torsoW, k + "Kangaroo", facing); }
  // zip: a metal line down the centre front with its pull at the top
  if (g.zip) { const z0 = Math.max(len, 0.47 * H), z1 = neckZ - 0.004 * H, metal = toon("#b8bcc4");
    add(tube(resample2([[0, z0], [0, z1]], 24).map(([a, z]) => onShell(a, z, se(z) + 0.2)), 0.22, { rseg: 6 }), torsoW, k + "Zip", metal);
    const p = onShell(0, z1 - 0.012 * H, se(z1) + 0.55); add(box(0.7, 0.3, 2.2).translate(p[0], p[1], p[2] - 1), torsoW, k + "ZipPull", metal); }
  // hood lying folded on the upper back
  if (g.hood === "up") hoodUp(P, c.mat || toon(c.col, { side: "double" }), c.col);
  if (g.hood && g.hood !== "up") { const zA = neckZ - 0.002 * H, zB = 0.7 * H, edge = [], fold = [], N = 18;
    for (let j = 0; j <= N; j++) { const ph = lerp(118, 242, j / N), w = Math.sin((j / N) * Math.PI); edge.push([ph, zA + 0.01 * H]); fold.push([ph, lerp(zA - 0.04 * H, zB, w)]); }
    add(panelGeo(M, [edge, fold], { map: onShell, rows: N * 2, cols: 8, th: 0.45, ease: (u, v, z) => se(z) + 0.3 + 2.4 * Math.sin(v * Math.PI) * Math.sin(u * Math.PI) }), { chest: 1, neck: 0.6 }, k + "Hood", c.mat);
    if (g.kangaroo || k === "sweater") for (const sd of [-1, 1]) { const a = onShell(sd * 9, neckZ - 0.02 * H, se(neckZ) + 0.6), b = onShell(sd * 8, neckZ - 0.09 * H, se(neckZ - 0.09 * H) + 0.5);
      add(merge([tube([a, V.lerp(a, b, 0.5), b], 0.18, { rseg: 5 }), sphere(0.4, { seg: 8 }).translate(...b)]), torsoW, k + "Cord", toon("#f2f2f2")); } }
  // necktie (school / office): knot at the collar, blade down the shirt front
  if (g.tie) { const tc = toon(g.tie), zK = neckZ - 0.012 * H, zT = Math.max(len + 0.04 * H, 0.6 * H);
    const kn = onShell(0, zK, se(zK) + 1.0); add(merge([ellipsoid(1.5, 1.0, 1.6, { seg: 12 }).translate(...kn)]), torsoW, "tieKnot", tc);
    add(panelGeo(M, [[[-1.6, zK - 0.006 * H], [-4.2, zT + 0.02 * H], [0, zT]], [[1.6, zK - 0.006 * H], [4.2, zT + 0.02 * H], [0, zT]]], { map: onShell, rows: 16, cols: 4, th: 0.3, ease: (u, v, z) => se(z) + 0.45 + 0.3 * Math.sin(v * Math.PI) }), torsoW, "tieBlade", tc); }
  // ties at the back (surgical / patient gown): bows at the neck and the waist, loops lying flat on the back, tails hanging
  if (g.ties === "back") for (const z of [neckZ - 0.014 * H, 0.6 * H]) { const p = onShell(180, z, se(z) + 0.7), o = V.norm([p[0], p[1] - torsoAt(M, z).cy, 0]), side = V.norm(V.cross([0, 0, 1], o));
    const at = (u, w, n = 0) => V.add(p, V.add(V.mul(side, u), V.add([0, 0, w], V.mul(o, n)))); // u along the back, w up, n out
    const loop = (sd) => { const pts = []; for (let i = 0; i <= 14; i++) { const t = (i / 14) * Math.PI * 2; pts.push(at(sd * (1.9 - 1.9 * Math.cos(t)) * 1.05, 1.0 * Math.sin(t) + sd * 0.25 * (1 - Math.cos(t)), 0.35 * (1 - Math.cos(t)) * 0.5)); } return tube(pts, 0.26, { rseg: 5, flat: 0.45, closed: true }); };
    const tail = (sd, L) => tube([at(0, 0), at(sd * 1.2, -L * 0.4, 0.3), at(sd * 1.8, -L, 0.2)], (t) => 0.27 * (1 + 0.5 * t), { rseg: 4, flat: 0.4 });
    add(merge([loop(-1), loop(1), ellipsoid(0.6, 0.45, 0.5, { seg: 8 }).translate(...p), tail(-1, 6.5), tail(1, 5.5)]), { chest: z > 0.7 * H ? 1 : 0.2, spine: 1 }, k + "Bow", c.trim); }
  // crossover front (daura / cholo): the diagonal edge of the overlapping flap from the left neck to the right side, tied
  if (g.cross) { const sd = g.cross === "L" ? -1 : 1, zTop = neckZ - 0.006 * H, zLow = k === "blouse" ? Math.max(len + 0.01 * H, 0.6 * H) : 0.58 * H;
    const edge = [[-sd * 16, zTop], [-sd * 4, lerp(zTop, zLow, 0.25)], [sd * 22, lerp(zTop, zLow, 0.6)], [sd * 62, zLow]];
    const strip = edge.map(([a, z]) => [a - sd * 3.5, z - 0.004 * H]);
    add(panelGeo(M, [edge, strip], { map: onShell, rows: 24, cols: 2, th: 0.3, ease: (u, v, z) => se(z) + 0.2 }), torsoW, k + "Flap", c.trim);
    stitch(edge.map(([a, z]) => [a - sd * 0.6, z - 0.001 * H]), (z) => se(z) + 0.55);
    for (const u of [0.18, 0.55, 0.95]) { const pts = resample2(edge, 20), i = Math.round(u * 20), [a, z] = pts[i], p = onShell(a, z, se(z) + 0.6), q = torsoAt(M, z), o = V.norm([p[0], p[1] - q.cy, 0]);
      add(merge([sphere(0.45, { seg: 8 }).translate(...p), tube([p, V.add(p, [o[0] * 0.3 + 1.2, o[1] * 0.3, -4])], 0.18, { rseg: 4, flat: 0.4 }), tube([p, V.add(p, [o[0] * 0.3 - 0.8, o[1] * 0.3, -4.5])], 0.18, { rseg: 4, flat: 0.4 })]), torsoW, k + "Tie", c.trim); } }
  // a belt on a dress / tunic
  if (g.belt && !["pants", "jeans"].includes(k)) { const z0 = 0.592 * H, z1 = 0.618 * H, bm = toon(g.belt, { side: "double" });
    add(panelGeo(M, [[[-180, z0], [180, z0]], [[-180, z1], [180, z1]]], { map: onShell, rows: 48, cols: 2, th: 0.35, ease: (u, v, z) => se(z) + 0.25 }), { spine: 1, pelvis: 0.5 }, k + "Belt", bm);
    const p = onShell(0, (z0 + z1) / 2, se(z0) + 0.7); add(box(3.4, 0.5, 2.8).translate(...p), { spine: 1 }, k + "Buckle", toon("#c8b070")); }
}
// drawstring at a trouser waist: two cords with knotted ends hanging at the front
export function drawstring(c) { const { M, H, add, top, ease } = c, cm = toon(c.col2 || "#f2f2f2");
  for (const sd of [-1, 1]) { const a = torsoPoint(M, top - 0.008 * H, sd * 4, ease + 0.6), b = torsoPoint(M, top - 0.07 * H, sd * 7, ease + 0.9), m = V.lerp(a, b, 0.5);
    add(merge([tube([a, V.add(m, [sd * 0.4, 0.4, 0]), b], 0.2, { rseg: 5 }), sphere(0.42, { seg: 8 }).translate(...b)]), { pelvis: 1, spine: 0.4 }, "drawstring", cm); } }


// the real head surface (skull, nose, face cap, and the hair when asked) along a ray from the head centre, in headG space
function headSurface(P, names) {
  const tmp = [], mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  P.headG.children.forEach((o) => { if (o.isMesh && o.visible && names.some((n) => o.name === n || (n === "hairCap" && o.name.startsWith("hairLocks")))) { const m = new THREE.Mesh(o.geometry, mat); m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); m.updateMatrixWorld(true); tmp.push(m); } });
  const rc = new THREE.Raycaster(), O = new THREE.Vector3(), Dv = new THREE.Vector3();
  const dist = (az, el) => { const a = az * D2R, e = el * D2R; Dv.set(Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)); rc.set(O, Dv); let d = 0; for (const h of rc.intersectObjects(tmp, false)) d = Math.max(d, h.distance); return d || V.len(headPt(P.M, az, el, 0)); };
  const dir = (az, el) => { const a = az * D2R, e = el * D2R; return [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)]; };
  return { dist, dir, pt: (az, el, out = 0) => V.mul(dir(az, el), dist(az, el) + out) };
}
// hair tucked under a cap: the bun / band / parting go, and under a bouffant the long hair too
export function tuckHair(P, all) { const re = all === "hood" ? /^(hair|bun|band|parting|longHair|ribbon|braid|ponytail|jata)/ : all ? /^(bun|band|parting|longHair|ribbon|braid|ponytail)/ : /^(bun|band|parting)/; P.group.traverse((o) => { if (o.isMesh && re.test(o.name)) o.visible = false; }); }
// a grid of radial distances made convex along rows and columns, like cloth stretched over the face (no dips beside the nose)
function tension(D, dAz, dEl, it = 60) { const R = D.length, N = D[0].length, ca = Math.cos(dAz * D2R), ce = Math.cos(dEl * D2R);
  for (let k = 0; k < it; k++) { for (let i = 0; i < R; i++) for (let j = 1; j < N - 1; j++) D[i][j] = Math.max(D[i][j], (D[i][j - 1] + D[i][j + 1]) * 0.5 * ca);
    for (let i = 1; i < R - 1; i++) for (let j = 0; j < N; j++) D[i][j] = Math.max(D[i][j], (D[i - 1][j] + D[i + 1][j]) * 0.5 * ce); } return D; }

// a hood worn up (PPE coverall, raincoat, hoodie): a shell round the head and over the ears, an elastic rim round the face, its lower edge
// going down inside the collar. Rigid on the head bone, like the head itself.
function hoodUp(P, mat, col) { const { M, headG } = P, s = M.H / 170, HS = headSurface(P, ["skull", "earR", "earL", "nose"]), N = 56, R = 30, elB = -66;
  const A = (el) => (el > -40 && el < 48 ? 60 * Math.sqrt(Math.max(0, 1 - ((el - 4) / 44) ** 2)) : 0); // half-width of the face opening
  const EL = (i) => lerp(elB, 90, i / R), AZ = (i, j) => { const a = A(EL(i)); return a + (360 - 2 * a) * (j / N); };
  const D = []; for (let i = 0; i <= R; i++) { const el = EL(i), row = []; for (let j = 0; j <= N; j++) { const az = AZ(i, j); let d = HS.dist(az, el) + 2.0 * s; if (el < -30) d += (-30 - el) * 0.09 * s * (0.6 + 0.4 * Math.abs(Math.cos(az * D2R))); row.push(d); } D.push(row); }
  tension(D, 360 / N, 156 / R, 40);
  const rings = []; for (let i = 0; i <= R; i++) { const row = []; for (let j = 0; j <= N; j++) row.push(V.mul(HS.dir(AZ(i, j), EL(i)), D[i][j])); rings.push(row); }
  headG.add(mesh(loft(rings, { closedRing: false }), mat, { name: "hoodUp" })); P.hoodUp = true;
  const rim = []; for (let i = 0; i <= R; i++) if (A(EL(i)) > 0) rim.unshift(rings[i][0]); for (let i = 0; i <= R; i++) if (A(EL(i)) > 0) rim.push(rings[i][N]);
  headG.add(mesh(tube(rim, 0.55 * s, { rseg: 6, closed: true }), toon(shade(col, -0.06)), { name: "hoodRim" })); }
// ---------------------------------------------------------------- head / face / hands / feet wear (acc entries)
// { kind: "surgcap" | "bouffant" | "nursecap" | "mask" (style: "surgical" | "n95" | "cloth") | "faceshield" | "gloves" | "shoecovers" | "headscarf", col }
export function buildWearAcc(P, a) {
  const { M, skel, group, headG } = P, H = M.H, s = H / 170, r = M.rH;
  const head = (geo, mat, name) => { const m = mesh(geo, mat, { name }); headG.add(m); return m; };
  if (a.kind === "surgcap" || a.kind === "bouffant") { const col = a.col || (a.kind === "bouffant" ? "#7fb0d8" : "#3c8a7a"), puff = a.kind === "bouffant" ? 1.18 : 1.02;
    tuckHair(P, a.kind === "bouffant"); const HS = headSurface(P, ["skull", "hairCap"]);
    const g = sphere(r, { seg: 40, rows: 22 }); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const el = Math.asin(clamp(z / r, -1, 1)) / D2R, az = Math.atan2(x, y) / D2R;
      const lowEl = 8 + 14 * Math.max(0, Math.cos(az * D2R)) - 18 * Math.max(0, -Math.cos(az * D2R)); // front edge on the forehead, low at the nape
      const e = Math.max(el, lowEl), q = HS.pt(az, e, 0.6 * s + (puff - 1) * r * Math.max(0, Math.sin(e * D2R) + 0.3) * 1.1);
      p.setXYZ(i, q[0], q[1], q[2]); } p.needsUpdate = true; g.computeVertexNormals();
    head(g, toon(col, { side: "double" }), a.kind);
    const band = []; for (let i = 0; i <= 48; i++) { const az = -180 + (i / 48) * 360, e = 8 + 14 * Math.max(0, Math.cos(az * D2R)) - 18 * Math.max(0, -Math.cos(az * D2R)); band.push(HS.pt(az, e, 0.8 * s)); }
    head(tube(band, 0.35 * s, { rseg: 5, closed: true }), toon(shade(col, -0.12)), a.kind + "Band");
    if (a.kind === "surgcap") { const k = HS.pt(180, -12, 1.0 * s); head(merge([tube([k, V.add(k, [1.5 * s, -0.5, -4 * s])], 0.35 * s, { rseg: 4, flat: 0.4 }), tube([k, V.add(k, [-1.2 * s, -0.5, -4.5 * s])], 0.35 * s, { rseg: 4, flat: 0.4 })]), toon(col), "capTies"); }
    return true; }
  if (a.kind === "nursecap") { const c = headPt(M, 0, 62, 0.8 * s); const g = merge([box(r * 0.9, r * 0.35, r * 0.28, { r: 0.3 }).rotateX(-0.5).translate(c[0], c[1] + r * 0.05, c[2])]);
    head(g, toon(a.col || "#ffffff"), "nursecap"); const cr = V.add(c, [0, r * 0.22, r * 0.05]); head(merge([box(r * 0.22, 0.2, r * 0.07).translate(...cr), box(r * 0.07, 0.2, r * 0.22).translate(...cr)]), toon("#d22a2a"), "nursecapCross"); return true; }
  if (a.kind === "mask") { const st = a.style || "surgical", col = a.col || (st === "n95" ? "#f2f2ee" : st === "cloth" ? "#3a4a6a" : "#8ec3e6"), N = 36, R = 26;
    const HS = headSurface(P, ["skull", "nose", "face"]), HO = headSurface(P, ["skull", "earR", "earL", "hairCap", "hoodUp"]), HH = headSurface(P, ["skull", "hairCap", "hoodUp"]), AZ = (j) => lerp(-70, 70, j / N);
    // top edge over the nose bridge, dropping to the cheekbones; bottom edge under the chin
    const elTop = (az) => -4 - 10 * Math.pow(Math.abs(az) / 70, 1.5), elBot = (az) => -64 + 22 * Math.pow(Math.abs(az) / 70, 2);
    const EL = (i, j) => lerp(elBot(AZ(j)), elTop(AZ(j)), i / R);
    const D = []; for (let i = 0; i <= R; i++) { const row = []; for (let j = 0; j <= N; j++) row.push(HS.dist(AZ(j), EL(i, j))); D.push(row); }
    tension(D, 140 / N, 50 / R);
    const rings = []; for (let i = 0; i <= R; i++) { const row = []; for (let j = 0; j <= N; j++) { const az = AZ(j), cz = Math.cos(az * D2R), v = i / R, edge = Math.min(1, Math.min(j, N - j) / 3);
      const pleat = st === "surgical" ? 0.32 * s * Math.max(0, Math.sin(v * Math.PI * 3.5 - 0.6)) ** 6 * edge : 0; // three folded pleats
      const cup = st === "n95" ? 1.6 * s * Math.sin(v * Math.PI) * cz ** 2 : st === "cloth" ? 0.5 * s * Math.sin(v * Math.PI) * cz : 0.35 * s * Math.sin(v * Math.PI) * cz;
      row.push(V.mul(HS.dir(az, EL(i, j)), D[i][j] + 0.45 * s + pleat + cup)); } rings.push(row); }
    head(loft(rings, { closedRing: false }), toon(col, { side: "double" }), "mask");
    const hem = (i0) => rings[i0].map((q) => V.mul(q, 1.004)); // bound edges, a shade darker
    head(merge([tube(hem(0), 0.16 * s, { rseg: 4 }), tube(hem(R), 0.16 * s, { rseg: 4 })]), toon(shade(col, -0.1)), "maskHem");
    for (const sd of [-1, 1]) { const e0 = rings[Math.round(R * 0.85)][sd < 0 ? 0 : N], e1 = rings[Math.round(R * 0.12)][sd < 0 ? 0 : N];
      const ear = (el, o) => HO.pt(sd * 92, el, o), hd = (az, el) => HH.pt(sd * az, el, 0.45 * s);
      if (st === "n95") { for (const [e, el0, el1] of [[e0, 20, 34], [e1, -22, -30]]) head(tube([e, hd(88, el0 * 0.8), hd(110, el0), hd(150, el1), hd(180, el1)], 0.16 * s, { rseg: 4 }), toon("#e8e4d8"), "maskStrap"); continue; }
      const loop = [e0, ear(6, 1.8 * s), ear(-4, 2.6 * s), ear(-16, 1.6 * s), e1];
      head(tube(loop, 0.13 * s, { rseg: 4 }), toon(st === "n95" ? "#e8e4d8" : "#f4f4f4"), "maskLoop"); }
    if (st !== "cloth") { const ib = R; head(tube(rings[ib].slice(Math.round(N * 0.36), Math.round(N * 0.64) + 1).map((q) => V.mul(q, 1.01)), 0.17 * s, { rseg: 4 }), toon("#d8dce2"), "maskNoseWire"); }
    if (st === "n95") { const c = V.mul(HS.dir(26, -38), D[Math.round(R * 0.4)][Math.round(N * 0.68)] + 2.1 * s); head(cyl(0.9 * s, 0.9 * s, 0.5 * s, { seg: 14 }).rotateX(Math.PI / 2).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...V.norm(c)))).translate(...c), toon("#9aa0a8"), "maskValve"); }
    return true; }
  if (a.kind === "faceshield") { const HS = headSurface(P, ["skull", "hairCap", "hoodUp"]), sh = [], bEl = (az) => 14 + 14 * Math.cos(az * D2R);
    const band = []; for (let j = 0; j <= 48; j++) { const az = -180 + j * 7.5; band.push(HS.pt(az, bEl(az), 0.45 * s)); }
    head(tube(band, 0.32 * s, { rseg: 5, closed: true, flat: 0.45 }), toon(a.col || "#2a7ad8"), "shieldBand");
    const foam = []; for (let j = 0; j <= 16; j++) { const az = lerp(-62, 62, j / 16); foam.push(HS.pt(az, bEl(az), 1.0 * s)); }
    head(tube(foam, 0.75 * s, { rseg: 6, flat: 0.6 }), toon("#f2f2ea"), "shieldFoam");
    for (let i = 0; i <= 6; i++) { const row = []; const z = lerp(foam[8][2] + 0.6 * s, -r * 1.25, i / 6); for (let j = 0; j <= 20; j++) { const az = lerp(-80, 80, j / 20) * D2R; const rr = r * 1.25 + (i / 6) * r * 0.12; row.push([Math.sin(az) * rr, Math.cos(az) * rr * 1.05, z]); } sh.push(row); }
    const m = new THREE.MeshToonMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }); head(loft(sh, { closedRing: false }), m, "faceshield"); return true; }
  if (a.kind === "gloves") { const col = a.col || "#5a8ad8"; P.group.traverse((o) => { if (o.isMesh && /^hand[RL]$/.test(o.name)) { o.material = toon(col); o.name = o.name + "Glove"; } });
    for (const sd of ["R", "L"]) { const w = skel.rest["hand" + sd], fa = skel.rest["foreArm" + sd], d = V.norm(V.sub(w, fa)), a0 = V.add(w, V.mul(d, -0.035 * H)), a1 = V.add(w, V.mul(d, 0.004 * H));
      const g = tube([a0, a1], (t) => 0.0185 * H * (1 + 0.08 * t), { rseg: 14, cap: false }); group.add(skinned(autoSkin(g, skel, { ["foreArm" + sd]: 1, ["hand" + sd]: 0.6 }), toon(col, { side: "double" }), skel, { name: "gloveCuff" + sd })); }
    return true; }
  if (a.kind === "shoecovers") { const col = a.col || "#6aa8d8"; for (const sd of ["R", "L"]) { const an = skel.rest["foot" + sd], g = ellipsoid(0.05 * H, M.foot * 0.62, 0.05 * H, { seg: 18 });
      const p = g.attributes.position; for (let i = 0; i < p.count; i++) { if (p.getZ(i) < -0.01 * H) p.setZ(i, -0.01 * H + (p.getZ(i) + 0.01 * H) * 0.2); } p.needsUpdate = true; g.computeVertexNormals();
      g.translate(an[0], an[1] + M.foot * 0.3, 0.034 * H); group.add(skinned(autoSkin(g, skel, { ["foot" + sd]: 1, ["toe" + sd]: 0.5 }), toon(col), skel, { name: "shoecover" + sd })); }
    return true; }
  if (a.kind === "headscarf") { const col = a.col || "#c8406a", g = sphere(r, { seg: 32, rows: 18 }), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), el = Math.asin(clamp(z / r, -1, 1)) / D2R, az = Math.atan2(x, y) / D2R, fr = Math.cos(az * D2R);
      const low = fr > 0.55 ? 26 : -60, e = Math.max(el, low); const q = headPt(M, az, e, 2.2 * s + (e < 0 ? -e * 0.04 * s : 0)); p.setXYZ(i, q[0], q[1], q[2]); } p.needsUpdate = true; g.computeVertexNormals();
    head(g, toon(col, { side: "double" }), "headscarf"); return true; }
  return false;
}
