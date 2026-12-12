// objects.js - the OBJECT BUILDER. Any object a story needs is described once, in real centimetres, from simple solids
// (box, cyl, lathe, sphere, capsule, prism, quad, group) plus anchors (where it is held, where things rest on it, where a person
// sits) and states (open / closed, lit / off, full / empty, ringing, tied, broken ...). The engine then draws it correctly from
// ANY camera angle, at its real size next to people, lit by the set's lights. The library below is a cache, never a limit:
// a new story's new objects are written the same way in the project's objects file (and saved back to the library afterwards).
//
// OBJ.def(kind, { size: [w, d, h], parts: [...], anchors: {...}, split, hull, label })
//   parts (all positions in the object's own frame: x = right, y = its FRONT, z = up; origin = the floor point under its centre):
//     { box: [w, d, h], at: [x, y, z] (centre of the bottom face), col | cols {top, front, back, left, right, bottom}, tex: { front: fn }, name }
//     { cyl: [r, h], r2 (top radius), at, col }                 vertical cylinder / cone frustum standing at `at`
//     { lathe: [[r, z], ...], at, col (or [col per band]) }     bottles, cups, bowls, pots, lamps (profile bottom -> top)
//     { sphere: r, at (centre), col }
//     { capsule: [[x, y, z], [x, y, z], ra, rb], col }          rods, handles, pipes, legs of a cot, ropes
//     { prism: [[x, y], ...] (counter-clockwise from above), z: [z0, z1], at, col }
//     { quad: [[x, y, z] x4], col, tex, both }                  thin panels, screens, posters, signs
//     { group: [...parts], at, yaw, pitch, roll, hinge: (state, f) => ({ yaw, pitch, roll }) }   moving sub-assemblies (door leaf, lid, drawer)
//     { draw: (T, st, f, inst) => {} }                          any custom drawing in the object's transform (fire, liquid, screen glow)
//     part.when: (st) => bool — the part exists only in some states (a broken pane, a lit flame, a bandage knot)
//     every part may set yaw / pitch / roll (degrees) around its `at`, and alpha (glass).
//   anchors: { name: { at: [x, y, z], dir?: [x, y, z], surface?: [x0, y0, x1, y1] } } in the object frame:
//     "top" (things rest on it), "seat" (a person sits: at = seat centre on its surface, dir = the way the sitter faces),
//     "grip" (where a hand holds it, dir = the grip axis), "spout", "screen", "lid", "hinge", "door" (walk-through point) ...
//   split: true — each top-level part is its own draw item (furniture people sit in or behind: chairs, desks, cots, counters).
const OBJDEF = {};
const OBJ = {
  def(kind, d) { d.kind = kind; OBJDEF[kind] = d; return d; },
  get(kind) { const d = OBJDEF[kind]; if (!d) throw new Error("no object kind " + kind + " (define it with OBJ.def)"); return d; },
};
// common materials (flat colours that read well in the style)
const MAT = {
  wood: "#a5683f", woodDark: "#7a4a2a", woodLight: "#c89060", ply: "#d7b17c", steel: "#9aa3ad", steelDark: "#5f6873", iron: "#4a4f57", rust: "#8a4b2c",
  plastic: "#e8e4da", plasticBlue: "#2f6fc0", plasticRed: "#c8443a", glass: "#bfe3f2", brass: "#c9a04a", paper: "#f4efe2", cloth: "#d9d2c2",
  brick: "#b0573f", cement: "#b9b3a8", plaster: "#e6dccb", tin: "#8f9aa3", asphalt: "#3e4148", dirt: "#9a7a52", stone: "#8d8a83", black: "#2b2b30", white: "#f5f2ea",
};

// ------------------------------------------------------------ part geometry helpers
const partT = (T, p) => (p.at || p.yaw || p.pitch || p.roll ? T3.compose(T, T3.make(p.at || [0, 0, 0], p.yaw || 0, p.pitch || 0, p.roll || 0)) : T);
// local bounds of a part (in its own frame, before at / rotation)
function partBounds(p) {
  if (p.box) { const [w, d, h] = p.box; return [[-w / 2, -d / 2, 0], [w / 2, d / 2, h]]; }
  if (p.cyl) { const r = Math.max(p.cyl[0], p.r2 ?? p.cyl[0]); return [[-r, -r, 0], [r, r, p.cyl[1]]]; }
  if (p.lathe) { const r = Math.max(...p.lathe.map((q) => q[0])), z0 = Math.min(...p.lathe.map((q) => q[1])), z1 = Math.max(...p.lathe.map((q) => q[1])); return [[-r, -r, z0], [r, r, z1]]; }
  if (p.sphere) { const r = p.sphere; return [[-r, -r, -r], [r, r, r]]; }
  if (p.capsule) { const [a, b, ra, rb] = p.capsule, r = Math.max(ra, rb); return [[Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.min(a[2], b[2]) - r], [Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r, Math.max(a[2], b[2]) + r]]; }
  if (p.prism) { const xs = p.prism.map((q) => q[0]), ys = p.prism.map((q) => q[1]); return [[Math.min(...xs), Math.min(...ys), p.z[0]], [Math.max(...xs), Math.max(...ys), p.z[1]]]; }
  if (p.quad) { const q = p.quad; return [[Math.min(...q.map((v) => v[0])), Math.min(...q.map((v) => v[1])), Math.min(...q.map((v) => v[2]))], [Math.max(...q.map((v) => v[0])), Math.max(...q.map((v) => v[1])), Math.max(...q.map((v) => v[2]))]]; }
  if (p.group) { let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const c of p.group) { const [a, b] = boundsIn(c, T3.id()); lo = lo.map((v, i) => Math.min(v, a[i])); hi = hi.map((v, i) => Math.max(v, b[i])); } return [lo, hi]; }
  if (p.bounds) return p.bounds;
  return [[-5, -5, 0], [5, 5, 10]];
}
// bounds of a part in a parent frame (applies its at / rotation)
function boundsIn(p, T) {
  const [a, b] = partBounds(p), PT = T3.compose(T, T3.make(p.at || [0, 0, 0], p.yaw || 0, p.pitch || 0, p.roll || 0));
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const x of [a[0], b[0]]) for (const y of [a[1], b[1]]) for (const z of [a[2], b[2]]) { const q = T3.apply(PT, [x, y, z]); lo = lo.map((v, i) => Math.min(v, q[i])); hi = hi.map((v, i) => Math.max(v, q[i])); }
  return [lo, hi];
}
// draw one part (recursively for groups)
function drawPart(T, p, st, f, inst) {
  if (p.when && !p.when(st, f)) return;
  const a = p.alpha ?? 1;
  if (p.group) { let PT = partT(T, p); if (p.hinge) { const h = p.hinge(st, f) || {}; PT = T3.compose(PT, T3.make(h.at || [0, 0, 0], h.yaw || 0, h.pitch || 0, h.roll || 0)); }
    const kids = p.group.filter((c) => !c.when || c.when(st, f)).map((c) => { const [lo, hi] = boundsIn(c, PT); return { c, d: CAM.depth(V3.mul(V3.add(lo, hi), 0.5)) }; }).sort((x, y) => y.d - x.d);
    for (const k of kids) drawPart(PT, k.c, st, f, inst); return; }
  const PT = partT(T, p), col = typeof p.col === "function" ? p.col(st, f) : p.col;
  if (p.box) { const [w, d, h] = p.box; drawBox(PT, [0, 0, h / 2], [w / 2, d / 2, h / 2], p.cols || col || "#999", { tex: p.tex, alpha: a, tones: p.tones, skip: p.skip, flat: p.flat, texRes: p.texRes }); }
  else if (p.cyl) drawLathe(PT, [[p.cyl[0], 0], [p.r2 ?? p.cyl[0], p.cyl[1]]], col, { seg: p.seg, alpha: a, open: p.open, capCol: p.capCol });
  else if (p.lathe) drawLathe(PT, p.lathe, p.cols || col, { seg: p.seg, alpha: a, open: p.open, capCol: p.capCol });
  else if (p.sphere) drawSphere(PT, [0, 0, 0], p.sphere, col);
  else if (p.capsule) { const [A, B, ra, rb] = p.capsule; drawCapsule(T3.apply(PT, A), T3.apply(PT, B), ra, rb, col, { alpha: a }); }
  else if (p.prism) drawPrism(PT, p.prism, p.z[0], p.z[1], col, { side: p.side, alpha: a });
  else if (p.quad) drawQuad(p.quad.map((v) => T3.apply(PT, v)), col, { tex: p.tex, both: p.both, alpha: a, flat: p.flat, texRes: p.texRes });
  if (p.draw) p.draw(PT, st, f, inst);
}

// ------------------------------------------------------------ instances in the world
// WORLD.objects: { id: { id, kind, pos, yaw, pitch, roll, st (state), parent (attachment), scale } }
// An instance's place over time comes from the scene timeline (scene.js): resting on a surface, held in a hand, in a pocket,
// falling, poured ... Its transform at frame f = objT(inst).
function objT(inst) { return inst.T || T3.make(inst.pos || [0, 0, 0], inst.yaw || 0, inst.pitch || 0, inst.roll || 0); }
// world position of an anchor of an instance
function anchorW(inst, name) { const d = OBJ.get(inst.kind), a = d.anchors && d.anchors[name]; if (!a) throw new Error(`${inst.kind} has no anchor ${name}`); return T3.apply(objT(inst), a.at); }
function anchorDirW(inst, name) { const d = OBJ.get(inst.kind), a = d.anchors[name]; return T3.dir(objT(inst), a.dir || [0, 1, 0]); }
// draw items for an instance (pushed into ITEMS for sorting)
function objItems(inst, f) {
  const d = OBJ.get(inst.kind), T = objT(inst), st = inst.st || {};
  if (inst.hidden) return;
  const mk = (parts, name, extra) => { let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const p of parts) { if (p.when && !p.when(st, f)) continue; const [a, b] = boundsIn(p, T3.id()); lo = lo.map((v, i) => Math.min(v, a[i])); hi = hi.map((v, i) => Math.max(v, b[i])); }
    if (lo[0] > hi[0]) return; if (d.hull && !extra) { lo = d.hull[0]; hi = d.hull[1]; }
    const cL = V3.mul(V3.add(lo, hi), 0.5), c = T3.apply(T, cL), h = V3.mul(V3.sub(hi, lo), 0.5).map((v) => Math.max(0.3, v));
    addItem({ name, layer: inst.layer ?? d.layer ?? 0, hull: { c, yaw: T3.yawOf(T), h }, after: inst.after, obj: inst,
      draw: () => { const ps = parts.filter((p) => !p.when || p.when(st, f)).map((p) => { const [a, b] = boundsIn(p, T); return { p, dd: CAM.depth(V3.mul(V3.add(a, b), 0.5)) }; }).sort((x, y) => y.dd - x.dd); for (const q of ps) drawPart(T, q.p, st, f, inst); } }); };
  if (d.split) d.parts.forEach((p, i) => mk([p], inst.id + ":" + (p.name || i), true));
  else mk(d.parts, inst.id);
  if (d.shadow !== false && !inst.held && (inst.pos ? inst.pos[2] < 2 : true) && d.size) {
    const s = d.size, c = T3.apply(T, [0, 0, 0]);
    addItem({ name: inst.id + ":shadow", layer: -1, hull: { c: [c[0], c[1], 0.2], yaw: T3.yawOf(T), h: [s[0] / 2, s[1] / 2, 0.2] }, draw: () => groundShadow(c, s[0] * 0.55, s[1] * 0.55, T3.yawOf(T), d.shadowA ?? 0.16) });
  }
}
// draw an object directly (outside the item sorter): object sheets, props held in a hand (drawn inside the character)
function drawObjAt(kind, T, st = {}, f = 0) { const d = OBJ.get(kind); const ps = d.parts.filter((p) => !p.when || p.when(st, f)).map((p) => { const [a, b] = boundsIn(p, T); return { p, dd: CAM.depth(V3.mul(V3.add(a, b), 0.5)) }; }).sort((x, y) => y.dd - x.dd); for (const q of ps) drawPart(T, q.p, st, f, null); }

// ------------------------------------------------------------ texture painters (for tex: { front: fn })
// sign board text: TEX.sign("क्लिनिक", { bg, col, icon: "cross" | "drop" | null, px })
const TEX = {
  sign: (txt, o = {}) => { const fn = (x, w, h) => { x.fillStyle = o.bg || "#2f6fc0"; x.fillRect(0, 0, w, h); x.fillStyle = o.border || shade(o.bg || "#2f6fc0", -0.2); x.fillRect(0, 0, w, h * 0.06); x.fillRect(0, h * 0.94, w, h * 0.06);
      let tx = w / 2; if (o.icon === "cross") { const s = h * 0.56, cx = h * 0.55, cy = h / 2; x.fillStyle = o.iconBg || "#ffffff"; x.beginPath(); x.arc(cx, cy, s * 0.62, 0, 7); x.fill(); x.fillStyle = o.iconCol || "#d93636"; x.fillRect(cx - s * 0.14, cy - s * 0.42, s * 0.28, s * 0.84); x.fillRect(cx - s * 0.42, cy - s * 0.14, s * 0.84, s * 0.28); tx = h * 1.05 + (w - h * 1.05) / 2; }
      x.fillStyle = o.col || "#fff"; x.font = `800 ${o.px ? o.px * h : h * 0.5}px ${FONT}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(txt, tx, h * 0.56); if (o.sub) { x.font = `700 ${h * 0.2}px ${FONT}`; x.fillText(o.sub, tx, h * 0.84); } };
    fn.texId = "sign" + txt + (o.bg || "") + (o.icon || ""); fn.texStatic = true; return fn; },
  planks: (col = MAT.wood, n = 5, dir = "v") => { const fn = (x, w, h) => { x.fillStyle = col; x.fillRect(0, 0, w, h); x.fillStyle = shade(col, -0.12); for (let i = 1; i < n; i++) { if (dir === "v") x.fillRect((i * w) / n - 1, 0, 2, h); else x.fillRect(0, (i * h) / n - 1, w, 2); } }; fn.texId = "planks" + col + n + dir; fn.texStatic = true; return fn; },
  bricks: (col = MAT.brick, mortar = "#cfc4b2") => { const fn = (x, w, h) => { x.fillStyle = mortar; x.fillRect(0, 0, w, h); const bw = 46, bh = 16; for (let r = 0; r * bh < h; r++) for (let c = -1; c * bw < w; c++) { x.fillStyle = shade(col, (hash(r * 31 + c) - 0.5) * 0.12); x.fillRect(c * bw + (r % 2 ? bw / 2 : 0) + 1.5, r * bh + 1.5, bw - 3, bh - 3); } }; fn.texId = "bricks" + col; fn.texStatic = true; return fn; },
  tiles: (a = "#d8d0c0", b = "#cbc2b0", n = 8) => { const fn = (x, w, h) => { const s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j * s < h; j++) { x.fillStyle = (i + j) % 2 ? a : b; x.fillRect(i * s, j * s, s + 1, s + 1); } }; fn.texId = "tiles" + a + b + n; fn.texStatic = true; return fn; },
  stains: (col = "#000", a = 0.08, seed = 3) => { const fn = (x, w, h) => { const r = rng(seed); x.fillStyle = col; for (let i = 0; i < 9; i++) { x.globalAlpha = a * (0.5 + r()); x.beginPath(); x.ellipse(r() * w, r() * h, 20 + r() * 60, 10 + r() * 40, r() * 3, 0, 7); x.fill(); } x.globalAlpha = 1; }; fn.texId = "stains" + seed; fn.texStatic = true; return fn; },
  poster: (lines, o = {}) => { const fn = (x, w, h) => { x.fillStyle = o.bg || "#f4efe2"; x.fillRect(0, 0, w, h); x.fillStyle = o.col || "#2b2b3a"; x.textAlign = "center"; x.textBaseline = "middle"; lines.forEach((t, i) => { x.font = `800 ${h * (i ? 0.1 : 0.16)}px ${FONT}`; x.fillText(t, w / 2, h * (0.2 + i * 0.17)); }); if (o.icon === "cross") { x.fillStyle = "#d93636"; x.fillRect(w * 0.45, h * 0.62, w * 0.1, h * 0.28); x.fillRect(w * 0.36, h * 0.71, w * 0.28, h * 0.1); } }; fn.texId = "poster" + lines.join("|"); fn.texStatic = true; return fn; },
};

// ------------------------------------------------------------ the starter library (real sizes, cm)
// FURNITURE -------------------------------------------------------------
// chair: seat 45 cm high, faces its front (+y). anchors.seat = where the hips go; a sitter faces anchors.seat.dir.
OBJ.def("chair", { size: [46, 46, 92], split: true, label: "chair (wooden, backrest)",
  parts: [
    { name: "seat", box: [46, 44, 4], at: [0, 0, 43], col: MAT.wood },
    { name: "legFL", box: [4, 4, 43], at: [-19, 18, 0], col: MAT.woodDark }, { name: "legFR", box: [4, 4, 43], at: [19, 18, 0], col: MAT.woodDark },
    { name: "back", group: [{ box: [4, 4, 92], at: [-19, -18, 0], col: MAT.woodDark }, { box: [4, 4, 92], at: [19, -18, 0], col: MAT.woodDark }, { box: [42, 3, 22], at: [0, -18, 64], col: MAT.wood }, { box: [42, 3, 6], at: [0, -18, 52], col: MAT.wood }] },
  ],
  anchors: { seat: { at: [0, 2, 47], dir: [0, 1, 0] }, top: { at: [0, 0, 47], surface: [-23, -22, 23, 22] }, grip: { at: [0, -18, 88] } } });
OBJ.def("stool", { size: [36, 36, 46], split: true, parts: [{ name: "seat", cyl: [18, 4], at: [0, 0, 42], col: MAT.wood }, { name: "legs", group: [0, 1, 2, 3].map((i) => ({ capsule: [[Math.cos(i * 1.57 + 0.78) * 12, Math.sin(i * 1.57 + 0.78) * 12, 42], [Math.cos(i * 1.57 + 0.78) * 16, Math.sin(i * 1.57 + 0.78) * 16, 0], 1.8, 1.8], col: MAT.woodDark })) }],
  anchors: { seat: { at: [0, 0, 46], dir: [0, 1, 0] }, top: { at: [0, 0, 46], surface: [-15, -15, 15, 15] } } });
OBJ.def("bench", { size: [150, 40, 45], split: true, parts: [{ name: "seat", box: [150, 38, 5], at: [0, 0, 40], col: MAT.wood, tex: { top: TEX.planks(MAT.wood, 3, "h") } }, { name: "legsL", box: [6, 34, 40], at: [-62, 0, 0], col: MAT.woodDark }, { name: "legsR", box: [6, 34, 40], at: [62, 0, 0], col: MAT.woodDark }],
  anchors: { seat: { at: [0, 2, 45], dir: [0, 1, 0] }, seatL: { at: [-40, 2, 45], dir: [0, 1, 0] }, seatR: { at: [40, 2, 45], dir: [0, 1, 0] }, top: { at: [0, 0, 45], surface: [-74, -18, 74, 18] } } });
// desk: the FRONT (+y) is the visitor side with the modesty panel; the person who works at it sits at its back (-y side) facing +y.
OBJ.def("desk", { size: [120, 60, 76], split: true, label: "office / clinic desk",
  parts: [
    { name: "top", box: [120, 60, 4], at: [0, 0, 72], col: MAT.woodLight },
    { name: "panel", box: [112, 2.5, 52], at: [0, 27, 18], col: MAT.wood },
    { name: "drawers", box: [38, 54, 68], at: [38, 0, 4], cols: { front: MAT.wood, back: MAT.wood, left: MAT.wood, right: MAT.wood, top: MAT.wood }, tex: { back: (x, w, h) => { x.fillStyle = MAT.wood; x.fillRect(0, 0, w, h); x.fillStyle = shade(MAT.wood, -0.18); for (let i = 1; i < 3; i++) x.fillRect(4, (i * h) / 3 - 1, w - 8, 2); x.fillStyle = MAT.brass; for (let i = 0; i < 3; i++) x.fillRect(w / 2 - 10, (i + 0.5) * h / 3 - 2, 20, 4); } } },
    { name: "legL", box: [4, 54, 72], at: [-56, 0, 0], col: MAT.wood },
  ],
  anchors: { top: { at: [0, 0, 76], surface: [-58, -28, 58, 28] }, worker: { at: [-10, -62, 0], dir: [0, 1, 0] }, visitor: { at: [0, 100, 0], dir: [0, -1, 0] }, phoneSpot: { at: [22, -14, 76] }, penSpot: { at: [-8, -12, 76] }, registerSpot: { at: [-28, -4, 76] } } });
OBJ.def("table", { size: [90, 60, 75], split: true, parts: [{ name: "top", box: [90, 60, 4], at: [0, 0, 71], col: MAT.wood }, ...[[-41, -26], [41, -26], [-41, 26], [41, 26]].map(([x, y], i) => ({ name: "leg" + i, box: [5, 5, 71], at: [x, y, 0], col: MAT.woodDark }))],
  anchors: { top: { at: [0, 0, 75], surface: [-43, -28, 43, 28] } } });
// charpai / cot (rope bed), 45 cm high
OBJ.def("cot", { size: [190, 90, 45], split: true, parts: [
  { name: "frame", group: [{ box: [190, 6, 6], at: [0, -42, 37], col: MAT.woodDark }, { box: [190, 6, 6], at: [0, 42, 37], col: MAT.woodDark }, { box: [6, 90, 6], at: [-92, 0, 37], col: MAT.woodDark }, { box: [6, 90, 6], at: [92, 0, 37], col: MAT.woodDark }] },
  { name: "web", box: [180, 80, 2], at: [0, 0, 40], col: "#d8c49a", tex: { top: (x, w, h) => { x.fillStyle = "#d8c49a"; x.fillRect(0, 0, w, h); x.strokeStyle = "#b9a072"; x.lineWidth = 3; for (let i = -h; i < w; i += 14) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h, h); x.stroke(); x.beginPath(); x.moveTo(i + h, 0); x.lineTo(i, h); x.stroke(); } } } },
  ...[[-92, -42], [92, -42], [-92, 42], [92, 42]].map(([x, y], i) => ({ name: "leg" + i, cyl: [3.5, 43], at: [x, y, 0], col: MAT.wood })),
], anchors: { top: { at: [0, 0, 42], surface: [-88, -38, 88, 38] }, seat: { at: [0, 30, 44], dir: [0, 1, 0] }, pillow: { at: [-75, 0, 42] } } });
OBJ.def("shelf", { size: [90, 32, 180], split: false, parts: [
  { box: [90, 32, 2], at: [0, 0, 0], col: MAT.wood }, { box: [2.5, 32, 180], at: [-44, 0, 0], col: MAT.wood }, { box: [2.5, 32, 180], at: [44, 0, 0], col: MAT.wood }, { box: [90, 2, 180], at: [0, -15, 0], col: shade(MAT.wood, -0.1) },
  ...[45, 90, 135, 178].map((z) => ({ box: [88, 30, 2.5], at: [0, 0, z], col: MAT.woodLight })),
], anchors: { top: { at: [0, 0, 180], surface: [-44, -15, 44, 15] }, shelf1: { at: [0, 0, 47.5], surface: [-42, -14, 42, 14] }, shelf2: { at: [0, 0, 92.5], surface: [-42, -14, 42, 14] }, shelf3: { at: [0, 0, 137.5], surface: [-42, -14, 42, 14] } } });
OBJ.def("almirah", { size: [90, 50, 190], parts: [{ box: [90, 50, 190], col: MAT.steel, tex: { front: (x, w, h) => { x.fillStyle = MAT.steel; x.fillRect(0, 0, w, h); x.fillStyle = shade(MAT.steel, -0.2); x.fillRect(w / 2 - 1, 4, 2, h - 8); x.fillStyle = "#5f6873"; x.fillRect(w / 2 - 8, h * 0.45, 4, h * 0.1); x.fillRect(w / 2 + 4, h * 0.45, 4, h * 0.1); } } }],
  anchors: { top: { at: [0, 0, 190], surface: [-44, -24, 44, 24] } } });

// DOORS, WINDOWS -----------------------------------------------------------
// door: frame in the wall plane (x along the wall), leaf hinged at the left edge, st.open 0..1 (opens away from the front, to +y... use swing: -1 to open towards -y)
OBJ.def("door", { size: [100, 12, 215], split: true, label: "wooden door with frame; st.open 0..1",
  parts: [
    { name: "frame", group: [{ box: [8, 14, 215], at: [-50, 0, 0], col: MAT.woodDark }, { box: [8, 14, 215], at: [50, 0, 0], col: MAT.woodDark }, { box: [108, 14, 8], at: [0, 0, 207], col: MAT.woodDark }] },
    { name: "leaf", group: [{ box: [90, 4, 205], at: [45, 0, 0], col: MAT.wood, tex: { front: TEX.planks(MAT.wood, 4), back: TEX.planks(MAT.wood, 4) } }, { cyl: [2.2, 3], at: [82, 4, 100], col: MAT.brass, pitch: 90 }, { cyl: [2.2, 3], at: [82, -4, 100], col: MAT.brass, pitch: -90 }],
      at: [-45, 0, 2], hinge: (st) => ({ yaw: -(st.open || 0) * 95 * (st.swing ?? 1) }) },
  ],
  anchors: { knockFront: { at: [15, 30, 0], dir: [0, -1, 0] }, knockBack: { at: [15, -30, 0], dir: [0, 1, 0] }, through: { at: [0, 0, 0] }, handle: { at: [37, 4, 100] } } });
// window: an opening frame with bars and glass; st.broken = true breaks a pane (shards stay in the frame), st.open 0..1 shutters
OBJ.def("window", { size: [100, 10, 100], split: false, label: "window with frame, iron bars, glass panes; st.broken",
  parts: [
    { box: [100, 10, 6], at: [0, 0, 0], col: MAT.woodDark }, { box: [100, 10, 6], at: [0, 0, 94], col: MAT.woodDark }, { box: [6, 10, 100], at: [-47, 0, 0], col: MAT.woodDark }, { box: [6, 10, 100], at: [47, 0, 0], col: MAT.woodDark },
    ...[-30, -10, 10, 30].map((x) => ({ cyl: [1.2, 88], at: [x, 0, 6], col: MAT.iron })),
    { quad: [[-44, 2, 6], [0, 2, 6], [0, 2, 94], [-44, 2, 94]], col: MAT.glass, alpha: 0.28, both: true, flat: true, when: (s) => !s.broken },
    { quad: [[0, 2, 6], [44, 2, 6], [44, 2, 94], [0, 2, 94]], col: MAT.glass, alpha: 0.28, both: true, flat: true },
    { name: "shards", draw: (T) => { const sh = [[[-44, 6], [-30, 6], [-40, 30]], [[-44, 94], [-20, 94], [-38, 70]], [[-10, 94], [0, 94], [0, 60], [-8, 76]], [[0, 6], [-14, 6], [0, 26]]]; for (const s of sh) drawQuad([...s.map(([x, z]) => T3.apply(T, [x, 2, z])), T3.apply(T, [s[s.length - 1][0], 2, s[s.length - 1][1]])].slice(0, 4), MAT.glass, { both: true, flat: true, alpha: 0.55 }); }, when: (s) => !!s.broken, bounds: [[-44, -1, 6], [0, 3, 94]] },
  ],
  anchors: { peekFront: { at: [0, 45, -15], dir: [0, -1, 0] }, peekBack: { at: [0, -45, -15], dir: [0, 1, 0] }, sill: { at: [0, 0, 0] } } });

// LIGHTS (each also adds a light source: see scene.js LIGHTS) ---------------
OBJ.def("tubelight", { size: [122, 6, 6], shadow: false, parts: [{ box: [124, 5, 3], at: [0, 0, 0], col: MAT.white }, { cyl: [1.6, 120], at: [-60, 3.5, 2.5], roll: 90, pitch: 0, yaw: 0, col: "#ffffff", when: (s) => s.on !== false },
  { cyl: [1.6, 120], at: [-60, 3.5, 2.5], roll: 90, col: "#cfd6d8", when: (s) => s.on === false },
  { draw: (T, s, f) => { if (s.on === false) return; const fl = s.flicker ? (hash(Math.floor(f / 2)) > 0.8 ? 0.3 : 1) : 1; glow3(T3.apply(T, [0, 4, 2]), 120, "235,250,255", 0.5 * fl); } }], light: { at: [0, 20, -10], col: "230,245,255", r: 900, i: 1 } });
OBJ.def("bulb", { size: [8, 8, 30], shadow: false, parts: [{ capsule: [[0, 0, 30], [0, 0, 12], 0.4, 0.4], col: MAT.black }, { lathe: [[0.01, 0], [3.5, 2], [4, 6], [2, 10], [1.5, 12]], col: (s) => (s.on === false ? "#e8e2d0" : "#fff6c8") },
  { draw: (T, s, f) => { if (s.on === false) return; glow3(T3.apply(T, [0, 0, 5]), 90, "255,220,140", 0.55); } }], light: { at: [0, 0, 5], col: "255,214,150", r: 700, i: 1 } });
OBJ.def("lantern", { size: [20, 20, 36], parts: [{ cyl: [9, 3], at: [0, 0, 0], col: MAT.tin }, { lathe: [[6, 3], [9, 12], [8, 22], [5, 27]], col: MAT.glass, alpha: 0.4 }, { cyl: [7, 3], at: [0, 0, 27], col: MAT.tin }, { capsule: [[-7, 0, 30], [7, 0, 30], 0.6, 0.6], col: MAT.iron },
  { draw: (T, s, f) => { if (s.on === false) return; const fl = 0.85 + Math.sin(f * 0.7) * 0.08 + hash(f) * 0.07; glow3(T3.apply(T, [0, 0, 14]), 70 * fl, "255,190,90", 0.6); const q = CAM.proj(T3.apply(T, [0, 0, 13])); if (q) { ell(q.x, q.y, 2.2 * q.k, 4.5 * q.k * fl, "#ffd36a"); } } }],
  anchors: { grip: { at: [0, 0, 31], dir: [1, 0, 0] } }, light: { at: [0, 0, 14], col: "255,180,90", r: 600, i: 0.9 } });
OBJ.def("diya", { size: [10, 10, 4], parts: [{ lathe: [[2, 0], [5, 2], [5.5, 3.5]], col: "#b5603a" }, { draw: (T, s, f) => { if (s.on === false) return; FX.flame(T3.apply(T, [3, 0, 3.5]), 3, f); } }], light: { at: [0, 0, 8], col: "255,180,90", r: 300, i: 0.7 } });
OBJ.def("streetlight", { size: [30, 30, 650], parts: [{ cyl: [7, 630], r2: 4, col: MAT.steelDark }, { capsule: [[0, 0, 628], [0, 90, 640], 3, 3], col: MAT.steelDark }, { box: [22, 40, 8], at: [0, 100, 632], col: MAT.steelDark },
  { draw: (T, s) => { if (s.on === false) return; glow3(T3.apply(T, [0, 100, 630]), 260, "255,215,140", 0.45); } }], light: { at: [0, 100, 600], col: "255,210,140", r: 1600, i: 1 } });

// SMALL PROPS (all carryable: anchors.grip = where the hand closes, dir = grip axis) ------
// mobile phone 15 x 7 x 0.9; st.ringing -> lit screen + buzz; st.screen = "call" | "off" | "home" | "ended"; st.caller
OBJ.def("phone", { size: [7.2, 15, 0.9], shadow: false, label: "mobile phone; states: ringing, screen",
  parts: [{ box: [7.2, 15, 0.9], at: [0, 0, 0], col: "#25262e" },
    { quad: [[-3.2, -6.6, 0.95], [3.2, -6.6, 0.95], [3.2, 6.8, 0.95], [-3.2, 6.8, 0.95]], col: null, flat: true, texRes: 22, tex: (() => { const fn = (x, w, h) => { const s = PHONESTATE; const on = s.screen && s.screen !== "off";
        x.fillStyle = on ? (s.screen === "ended" ? "#3a3f4c" : "#1d4f7a") : "#15161b"; x.fillRect(0, 0, w, h); if (!on) return;
        x.fillStyle = "#fff"; x.textAlign = "center"; x.font = `700 ${w * 0.12}px ${FONT}`; x.fillText(s.screen === "ended" ? "Call ended" : s.caller || "", w / 2, h * 0.3);
        if (s.screen === "call" || s.screen === "ringing") { x.fillStyle = "#2ecc71"; x.beginPath(); x.arc(w * 0.3, h * 0.82, w * 0.1, 0, 7); x.fill(); x.fillStyle = "#e74c3c"; x.beginPath(); x.arc(w * 0.7, h * 0.82, w * 0.1, 0, 7); x.fill(); }
        if (s.screen === "talk") { x.fillStyle = "#e74c3c"; x.beginPath(); x.arc(w * 0.5, h * 0.82, w * 0.1, 0, 7); x.fill(); x.font = `600 ${w * 0.09}px ${FONT}`; x.fillStyle = "#cfe3f5"; x.fillText(s.timer || "00:12", w / 2, h * 0.4); } }; return fn; })() },
    { draw: (T, s, f) => { if (s.ringing) { const q = CAM.proj(T3.apply(T, [0, 0, 1])); if (q) { glowC(q.x, q.y, 18 * q.k, "120,190,255", 0.35 + 0.15 * Math.sin(f * 0.9)); } } } }],
  anchors: { grip: { at: [0, -1, 0.45], dir: [0, 1, 0] }, screen: { at: [0, 0, 1] }, ear: { at: [0, 6, 0.9] } }, hull: [[-3.6, -7.5, 0], [3.6, 7.5, 1]] });
let PHONESTATE = {}; // texture reads the drawing phone's state (set by the phone's part draw before the screen)
OBJ.get("phone").parts.unshift({ draw: (T, s) => { PHONESTATE = s; }, bounds: [[0, 0, 0], [0.1, 0.1, 0.1]] });
OBJ.def("bottle", { size: [7, 7, 26], label: "glass bottle; st.fill 0..1, st.liquid colour, st.cap", parts: [
  { lathe: [[3.4, 0], [3.6, 1], [3.6, 16], [3.2, 18.5], [1.5, 21], [1.3, 25]], col: "#6b8f5a", alpha: 0.75 },
  { cyl: [1.5, 1.6], at: [0, 0, 25], col: MAT.steelDark, when: (s) => s.cap !== false },
  { draw: (T, s) => { const fl = s.fill ?? 0.7; if (fl <= 0.02) return; drawLathe(T, [[3.2, 0.6], [3.3, 0.6 + 15.5 * Math.min(1, fl)]], s.liquid || "#8a5a2b", { alpha: 0.6 }); }, bounds: [[-3.6, -3.6, 0], [3.6, 3.6, 16]] }],
  anchors: { grip: { at: [0, 0, 10], dir: [0, 0, 1] }, spout: { at: [0, 0, 25.5], dir: [0, 0, 1] } } });
OBJ.def("oilbottle", { size: [6, 6, 16], label: "small mustard-oil bottle (plastic)", parts: [{ lathe: [[2.8, 0], [3, 10], [2, 12.5], [1, 14]], col: "#e8c045", alpha: 0.92 }, { cyl: [1.1, 2], at: [0, 0, 14], col: MAT.plasticRed }],
  anchors: { grip: { at: [0, 0, 6], dir: [0, 0, 1] }, spout: { at: [0, 0, 16], dir: [0, 0, 1] } } });
OBJ.def("bowl", { size: [12, 12, 5], label: "small steel bowl; st.paste colour (haldi = #e7b416)", parts: [{ lathe: [[3, 0], [5.5, 1.5], [6, 5]], col: MAT.steel, open: true, seg: 20 },
  { draw: (T, s) => { if (!s.paste) return; drawLathe(T, [[0.01, 3.2], [5.2, 3.6]], s.paste, { seg: 20 }); } }],
  anchors: { grip: { at: [5.5, 0, 3], dir: [0, 0, 1] }, top: { at: [0, 0, 3.6], surface: [-4, -4, 4, 4] } } });
OBJ.def("glass", { size: [7, 7, 11], parts: [{ lathe: [[2.8, 0], [3.4, 11]], col: MAT.glass, alpha: 0.45, open: true }, { draw: (T, s) => { const fl = s.fill ?? 0; if (fl > 0.02) drawLathe(T, [[2.7, 0.3], [2.8 + 0.5 * fl, 0.3 + 10 * fl]], s.liquid || "#d9eef7", { alpha: 0.7 }); } }],
  anchors: { grip: { at: [0, 0, 5], dir: [0, 0, 1] }, spout: { at: [3.2, 0, 11], dir: [0, 0, 1] } } });
OBJ.def("cup", { size: [9, 9, 9], parts: [{ lathe: [[3, 0], [3.8, 1], [4.2, 9]], col: MAT.white, open: true }, { capsule: [[4.2, 0, 7], [6.5, 0, 4.5], 0.7, 0.7], col: MAT.white }, { draw: (T, s) => { if (s.tea !== false) drawLathe(T, [[0.01, 7.6], [4, 7.8]], s.liquid || "#9a6a3a"); } }],
  anchors: { grip: { at: [6, 0, 6], dir: [0, 0, 1] } } });
OBJ.def("matchbox", { size: [5.5, 3.6, 1.6], shadow: false, parts: [{ box: [5.5, 3.6, 1.6], cols: { top: "#e0453a", bottom: "#e0453a", front: "#6b3a25", back: "#6b3a25", left: "#e8d2a8", right: "#e8d2a8" } }], anchors: { grip: { at: [0, 0, 0.8], dir: [1, 0, 0] } } });
// matchstick: st.lit -> flame at the head (flame light follows it)
OBJ.def("matchstick", { size: [0.4, 0.4, 5], shadow: false, parts: [{ capsule: [[0, 0, 0], [0, 0, 4.6], 0.18, 0.18], col: "#e8d2a8" }, { sphere: 0.35, at: [0, 0, 4.8], col: "#8a2b1e" },
  { draw: (T, s, f) => { if (s.lit) FX.flame(T3.apply(T, [0, 0, 5.2]), 1.4, f, T3.dir(T, [0, 0, 1])); } }], anchors: { grip: { at: [0, 0, 0.8], dir: [0, 0, 1] } }, light: { at: [0, 0, 6], col: "255,180,90", r: 220, i: 0.6, when: (s) => !!s.lit } });
OBJ.def("canister", { size: [22, 16, 32], label: "kerosene / petrol jerrycan; st.fill", parts: [{ box: [22, 14, 28], col: MAT.plasticRed }, { capsule: [[-6, 0, 30], [6, 0, 30], 1.4, 1.4], col: MAT.plasticRed }, { cyl: [2.2, 4], at: [8, 0, 28], col: MAT.black }],
  anchors: { grip: { at: [0, 0, 30], dir: [1, 0, 0] }, spout: { at: [8, 0, 32], dir: [0, 0, 1] } } });
OBJ.def("bandageRoll", { size: [6, 6, 5], parts: [{ cyl: [3, 5], col: "#f4f1ea", roll: 90, at: [-2.5, 0, 3] }], anchors: { grip: { at: [0, 0, 3], dir: [1, 0, 0] } } });
OBJ.def("firstaid", { size: [30, 12, 20], parts: [{ box: [30, 12, 20], col: MAT.white, tex: { front: (x, w, h) => { x.fillStyle = MAT.white; x.fillRect(0, 0, w, h); x.fillStyle = "#d93636"; x.fillRect(w * 0.42, h * 0.22, w * 0.16, h * 0.56); x.fillRect(w * 0.3, h * 0.42, w * 0.4, h * 0.16); } } }, { capsule: [[-6, 0, 21], [6, 0, 21], 1, 1], col: MAT.steelDark }],
  anchors: { grip: { at: [0, 0, 21], dir: [1, 0, 0] }, top: { at: [0, 0, 20], surface: [-14, -5, 14, 5] } } });
OBJ.def("register", { size: [22, 30, 2], shadow: false, parts: [{ box: [22, 30, 2], col: "#2b5fa3", tex: { top: (x, w, h) => { x.fillStyle = "#f4efe2"; x.fillRect(4, 4, w - 8, h - 8); x.fillStyle = "#9aa"; for (let i = 1; i < 12; i++) x.fillRect(8, i * h / 12, w - 16, 1); } } }], anchors: { grip: { at: [10, 0, 1], dir: [0, 1, 0] } } });
OBJ.def("pen", { size: [1, 14, 1], shadow: false, parts: [{ capsule: [[0, -7, 0.5], [0, 7, 0.5], 0.45, 0.45], col: "#2b5fa3" }], anchors: { grip: { at: [0, -4, 0.5], dir: [0, 1, 0] } } });
OBJ.def("stethoscope", { size: [30, 20, 3], shadow: false, parts: [{ draw: (T) => { const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16 * Math.PI; pts.push(T3.apply(T, [Math.cos(t) * 12, Math.sin(t) * 9 - 4, 1])); } for (let i = 0; i < 16; i++) drawCapsule(pts[i], pts[i + 1], 0.5, 0.5, "#2b2b30", { tones: 1 }); } , bounds: [[-13, -5, 0], [13, 6, 2]] }, { cyl: [2, 1.2], at: [0, -8, 0], col: MAT.steel }] });
OBJ.def("clock", { size: [30, 4, 30], shadow: false, parts: [{ cyl: [15, 4], pitch: 90, at: [0, -2, 15], col: MAT.white, capCol: { top: MAT.white, bottom: MAT.white } },
  { draw: (T, s) => { const c = T3.apply(T, [0, 2.2, 15]), q = CAM.proj(c); if (!q) return; const hh = (s.h ?? 3), mm = (s.m ?? 0); const hand = (ang, len, w) => { const e = T3.apply(T, [Math.sin(ang) * len, 2.3, 15 + Math.cos(ang) * len]); line3(c, e, w, "#2b2b30"); }; hand(((hh % 12) + mm / 60) / 12 * Math.PI * 2, 7, 0.9); hand(mm / 60 * Math.PI * 2, 11, 0.6); } }] });
OBJ.def("crate", { size: [60, 45, 40], parts: [{ box: [60, 45, 40], col: MAT.woodLight, tex: { front: TEX.planks(MAT.woodLight, 4, "h"), back: TEX.planks(MAT.woodLight, 4, "h"), left: TEX.planks(MAT.woodLight, 4, "h"), right: TEX.planks(MAT.woodLight, 4, "h") } }], anchors: { top: { at: [0, 0, 40], surface: [-29, -21, 29, 21] } } });
OBJ.def("sack", { size: [50, 34, 70], parts: [{ lathe: [[18, 0], [24, 8], [25, 40], [21, 60], [12, 68], [5, 72]], col: "#c9b48a" }], anchors: { top: { at: [0, 0, 66], surface: [-10, -10, 10, 10] } } });
OBJ.def("drum", { size: [58, 58, 88], label: "oil drum / barrel", parts: [{ cyl: [29, 88], col: "#2e6fa8" }, ...[20, 66].map((z) => ({ cyl: [29.8, 2.5], at: [0, 0, z], col: shade("#2e6fa8", -0.2) }))], anchors: { top: { at: [0, 0, 88], surface: [-25, -25, 25, 25] } } });
OBJ.def("bucket", { size: [30, 30, 30], parts: [{ lathe: [[11, 0], [15, 30]], col: "#3a8fd4", open: true }, { draw: (T, s) => { if ((s.fill ?? 0) > 0.02) drawLathe(T, [[0.01, 0], [11 + 4 * s.fill, 30 * s.fill]], s.liquid || "#8fc7e8", { alpha: 0.8 }); } }], anchors: { grip: { at: [0, 0, 34], dir: [1, 0, 0] } } });

// OUTDOOR ----------------------------------------------------------------
OBJ.def("tree", { size: [120, 120, 520], label: "neem-like tree", parts: [{ cyl: [16, 300], r2: 11, col: "#6b4a30" }, { capsule: [[0, 0, 250], [60, 10, 340], 8, 5], col: "#6b4a30" }, { capsule: [[0, 0, 270], [-55, -10, 360], 8, 5], col: "#6b4a30" },
  { sphere: 110, at: [0, 0, 400], col: "#3f7a3c" }, { sphere: 80, at: [70, 20, 350], col: "#3a7337" }, { sphere: 80, at: [-70, -20, 360], col: "#447f40" }, { sphere: 70, at: [10, -10, 470], col: "#4a8a45" }], hull: [[-150, -130, 0], [150, 130, 540]], anchors: { trunk: { at: [0, -18, 0] } } });
OBJ.def("bush", { size: [120, 80, 70], parts: [{ sphere: 40, at: [-30, 0, 30], col: "#4f8f45" }, { sphere: 45, at: [20, 5, 35], col: "#46853e" }, { sphere: 32, at: [0, -10, 52], col: "#559a4a" }], hull: [[-70, -45, 0], [65, 50, 85]] });
OBJ.def("rock", { size: [80, 60, 50], parts: [{ sphere: 34, at: [0, 0, 18], col: MAT.stone }, { sphere: 22, at: [26, 8, 12], col: shade(MAT.stone, -0.05) }], hull: [[-34, -34, 0], [48, 34, 52]] });
OBJ.def("pole", { size: [16, 16, 800], parts: [{ cyl: [8, 800], r2: 6, col: "#7d7466" }, { box: [120, 8, 8], at: [0, 0, 760], col: "#5f5850" }] });
OBJ.def("milestone", { size: [40, 20, 70], label: "Indian highway milestone (yellow top)", parts: [{ box: [40, 18, 50], col: MAT.white, tex: { front: (x, w, h) => { x.fillStyle = MAT.white; x.fillRect(0, 0, w, h); x.fillStyle = "#222"; x.textAlign = "center"; x.font = `800 ${h * 0.22}px ${FONT}`; x.fillText(MILE.txt || "", w / 2, h * 0.45); x.font = `800 ${h * 0.26}px ${FONT}`; x.fillText(MILE.km || "", w / 2, h * 0.78); } } }, { cyl: [20, 18], at: [0, 0, 50], pitch: 90, yaw: 0, col: "#f2c230" }], hull: [[-20, -9, 0], [20, 9, 72]] });
let MILE = { txt: "", km: "" };
OBJ.def("truck", { size: [250, 820, 340], label: "Indian goods truck", parts: [
  { box: [240, 560, 230], at: [0, -120, 100], col: "#d9862b", tex: { left: TEX.planks("#d9862b", 6), right: TEX.planks("#d9862b", 6) } },
  { box: [240, 200, 200], at: [0, 290, 90], col: "#e0b02f" }, { quad: [[-110, 391, 200], [110, 391, 200], [110, 391, 270], [-110, 391, 270]], col: "#9cc3d6", flat: true },
  ...[[-110, 280], [110, 280], [-110, -40], [110, -40], [-110, -300], [110, -300]].map(([x, y]) => ({ cyl: [48, 28], at: [x + (x > 0 ? -14 : 14), y, 48], roll: 90, col: "#25262b" })),
], hull: [[-125, -400, 0], [125, 400, 340]] });
// open drain: a trench cut into the ground (only its inside and its cement rim are visible; the ground hides the rest)
OBJ.def("drain", { size: [60, 400, 30], label: "open roadside drain (naali), sunk into the ground", layer: -1, shadow: false, parts: [
  { quad: [[-26, -200, -28], [26, -200, -28], [26, 200, -28], [-26, 200, -28]], col: "#2e3326", flat: true },
  { quad: [[-26, -200, -24], [26, -200, -24], [26, 200, -24], [-26, 200, -24]], col: "#4b5a3a", flat: true, alpha: 0.85 },
  { quad: [[-26, 200, 0], [-26, -200, 0], [-26, -200, -28], [-26, 200, -28]], col: shade(MAT.cement, -0.25) }, // inner wall faces (+x inside)
  { quad: [[26, -200, 0], [26, 200, 0], [26, 200, -28], [26, -200, -28]], col: shade(MAT.cement, -0.25) },
  { quad: [[-34, -200, 0.4], [-26, -200, 0.4], [-26, 200, 0.4], [-34, 200, 0.4]], col: MAT.cement, flat: true }, { quad: [[26, -200, 0.4], [34, -200, 0.4], [34, 200, 0.4], [26, 200, 0.4]], col: MAT.cement, flat: true },
], anchors: { mouth: { at: [0, 0, 0] }, water: { at: [0, 0, -24] } }, hull: [[-34, -200, -28], [34, 200, 0.5]] });
// footprint decal on the ground: st.side "L" | "R" (a real foot shape: heel, sole, 5 toes)
OBJ.def("footprint", { size: [11, 26, 0.3], shadow: false, layer: -1, parts: [{ draw: (T, s) => { const col = s.col || "rgba(60,40,25,0.55)", m = s.side === "L" ? -1 : 1;
    const pts = [[0, -11], [3.5, -10], [4.2, -6], [3.6, -1], [4.8, 5], [4.6, 9], [2, 11], [-1.5, 10.5], [-3.6, 7], [-3.2, 1], [-3.4, -5], [-3, -10]].map(([x, y]) => T3.apply(T, [x * m, y, 0.25]));
    const sp = projPoly(pts); if (!sp) return; g.save(); g.fillStyle = col; g.fill(pathOf(sp)); [[4.6, 13.4, 1.4], [2.4, 14.4, 1.1], [0.2, 14.4, 1], [-1.8, 13.8, 0.9], [-3.4, 12.6, 0.8]].forEach(([x, y, r]) => { const q = CAM.proj(T3.apply(T, [x * m, y, 0.25])); if (q) { g.beginPath(); g.ellipse(q.x, q.y, r * q.k, r * q.k * 0.6, 0, 0, 7); g.fill(); } }); g.restore(); }, bounds: [[-5, -11, 0], [5, 15, 0.3]] }] });
