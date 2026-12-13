// props.js - furniture and hand props, in real centimetres, each recognisable from every side (the room props Ranjit liked,
// rebuilt in true 3D) and usable: seats, surfaces with anchors, grips for hands, states for screens / liquids / lids.
import * as THREE from "three";
import { KIT, rotPivot } from "./kit.js";
import { G, mesh, box, cyl, sphere, tube, lathe, extrude, roundRectPts, rectPts, merge, torus, displace, capsule } from "../core/geo.js";
import { toon, unlit, glass, canvasTex, redraw, FONT, MAT, shade } from "../core/mat.js";
import { V, D2R, clamp, lerp, rng } from "../core/util.js";

// ---------------------------------------------------------------- chairs, tables, beds
// the Indian monobloc plastic chair: one moulded shell, flared legs, slotted back
KIT.def("chair", { label: "plastic chair (monobloc)", size: [54, 52, 84], place: "floor",
  build(K, o) { const col = o.col || "#e9e6dd", sh = 46;
    const seat = extrude(roundRectPts(-22, -21, 22, 21, 6), 3, { bevel: 0.8 }); K.m(seat, col, { at: [0, 0, sh - 1.5] });
    K.m(box(46, 4, 3, { r: 1.2 }), shade(col, -0.05), { at: [0, -21, sh - 3.5] }); // front lip
    for (const [x, y] of [[-21, -19], [21, -19], [-21, 19], [21, 19]]) K.m(tube([[x * 0.96, y * 0.96, sh - 3], [x * 1.12, y * 1.15, 0.8]], (t) => lerp(3.4, 2.3, t), { rseg: 10, cap: true, flat: 0.75 }), col);
    const bk = []; for (let i = 0; i <= 8; i++) { const t = i / 8; bk.push([lerp(-21, 21, t), 20 + Math.sin(t * Math.PI) * 2.5, 0]); }
    const back = extrude(roundRectPts(-21, 0, 21, 34, 7), 2.4, { bevel: 0.6, plane: "xz", holes: [0, 1, 2, 3].map((i) => roundRectPts(-15 + i * 8.5, 9, -10 + i * 8.5, 27, 1.8))}); K.m(back, col, { at: [0, 22, sh + 2], pitch: -8 });
    for (const x of [-21, 21]) K.m(tube([[x, 20, sh - 1], [x * 1.02, 23, sh + 10], [x, 24.5, sh + 34]], 1.9, { rseg: 8, cap: true }), col);
    K.m(tube([[-22, -10, sh + 14], [-23, 6, sh + 15], [-22, 20, sh + 16]], 1.6, { rseg: 8, cap: true }), col); K.m(tube([[22, -10, sh + 14], [23, 6, sh + 15], [22, 20, sh + 16]], 1.6, { rseg: 8, cap: true }), col); // arm rests
    K.anchor("top", { at: [0, -2, sh], size: [42, 38] }); K.seat({ id: "seat", at: [0, -2, sh], yaw: 0, h: sh });
    K.box([0, 0, sh - 2], [24, 23, 2.5], { name: "seat" }); K.box([0, 23.5, sh + 18], [23, 2.5, 17], { name: "back" });
    for (const [x, y] of [[-23, -22], [23, -22], [-23, 22], [23, 22]]) K.box([x, y, (sh - 3) / 2], [2, 2, (sh - 3) / 2], { name: "leg" }); K.turn180(); } });
// a wooden chair (clinic / office / home)
KIT.def("woodchair", { label: "wooden chair", size: [46, 46, 88], place: "floor",
  build(K, o) { const col = o.col || MAT.wood, sh = 45;
    K.m(box(44, 42, 3.2, { r: 0.8 }), col, { at: [0, 0, sh - 1.6] });
    for (const [x, y] of [[-19, -18], [19, -18]]) K.m(box(3.6, 3.6, sh - 3, { r: 0.6 }), shade(col, -0.12), { at: [x, y, (sh - 3) / 2] });
    for (const x of [-19, 19]) K.m(box(3.6, 3.6, sh + 40, { r: 0.6 }), shade(col, -0.12), { at: [x, 18, (sh + 40) / 2] });
    for (let i = 0; i < 3; i++) K.m(box(36, 2.2, 6, { r: 0.6 }), col, { at: [0, 18.5, sh + 14 + i * 9] });
    K.m(box(36, 2.4, 2.4, { r: 0.4 }), shade(col, -0.12), { at: [0, -18, 14] }); K.m(box(2.4, 36, 2.4, { r: 0.4 }), shade(col, -0.12), { at: [-19, 0, 14] }); K.m(box(2.4, 36, 2.4, { r: 0.4 }), shade(col, -0.12), { at: [19, 0, 14] });
    K.anchor("top", { at: [0, 0, sh], size: [40, 38] }); K.seat({ id: "seat", at: [0, -2, sh], yaw: 0, h: sh });
    K.box([0, 0, sh - 1.6], [22, 21, 1.6], { name: "seat" }); K.box([0, 18.5, sh + 22], [20, 2, 20], { name: "back" });
    for (const [x, y] of [[-19, -18], [19, -18], [-19, 18], [19, 18]]) K.box([x, y, (sh - 3) / 2], [1.8, 1.8, (sh - 3) / 2], { name: "leg" }); K.turn180(); } });
// an office / clinic desk with a drawer pedestal on the right, a modesty panel at the back, and a worn top
KIT.def("desk", { label: "office desk with drawers", size: [120, 62, 76], place: "floor",
  build(K, o) { const col = o.col || "#8a5a36", top = o.top || "#a77a4c", W = 120, D = 62, H = 76;
    K.m(box(W, D, 3.4, { r: 0.8 }), top, { at: [0, 0, H - 1.7] });
    K.m(box(40, D - 6, H - 3.4, { r: 0.8 }), col, { at: [W / 2 - 22, 0, (H - 3.4) / 2] }); // pedestal
    for (let i = 0; i < 3; i++) { const z = 12 + i * 22; K.m(box(36, 1.2, 18, { r: 0.6 }), shade(col, 0.08), { at: [W / 2 - 22, -D / 2 + 2.6, z + 9] }); K.m(box(10, 1.8, 1.6, { r: 0.6 }), MAT.chrome, { at: [W / 2 - 22, -D / 2 + 1.4, z + 14] }); }
    K.m(box(3, D - 6, H - 3.4, { r: 0.6 }), col, { at: [-W / 2 + 3, 0, (H - 3.4) / 2] });
    K.m(box(W - 46, 1.6, 40, { r: 0.4 }), shade(col, -0.06), { at: [-20, D / 2 - 6, H - 24] }); // modesty panel (back)
    K.anchor("top", { at: [0, 0, H], size: [W - 6, D - 6] });
    K.anchor("phoneSpot", { at: [36, -10, H], yaw: 0 }); K.anchor("registerSpot", { at: [-14, -4, H], yaw: 0 }); K.anchor("worker", { at: [0, -52, 0], yaw: 0 }); K.anchor("visitor", { at: [0, 62, 0], yaw: 180 });
    K.box([0, 0, H - 1.7], [W / 2, D / 2, 1.7], { name: "top" }); K.box([W / 2 - 22, 0, (H - 3.4) / 2], [20, D / 2 - 3, (H - 3.4) / 2], { name: "pedestal" }); K.box([-W / 2 + 3, 0, (H - 3.4) / 2], [1.5, D / 2 - 3, (H - 3.4) / 2], { name: "side" }); K.box([-20, D / 2 - 6, H - 24], [(W - 46) / 2, 1, 20], { name: "panel" }); } });
// a plain table (4 legs, apron)
KIT.def("table", { label: "table", size: [100, 60, 75], place: "floor",
  build(K, o) { const col = o.col || MAT.wood, W = o.w || 100, D = o.d || 60, H = o.h || 75;
    K.m(box(W, D, 3, { r: 0.8 }), col, { at: [0, 0, H - 1.5] }); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.m(box(4, 4, H - 3, { r: 0.6 }), shade(col, -0.14), { at: [x * (W / 2 - 4), y * (D / 2 - 4), (H - 3) / 2] });
    K.m(box(W - 8, 2, 8, { r: 0.4 }), shade(col, -0.08), { at: [0, -D / 2 + 3, H - 7] }); K.m(box(W - 8, 2, 8, { r: 0.4 }), shade(col, -0.08), { at: [0, D / 2 - 3, H - 7] });
    K.anchor("top", { at: [0, 0, H], size: [W - 6, D - 6] }); K.box([0, 0, H - 1.5], [W / 2, D / 2, 1.5], { name: "top" }); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.box([x * (W / 2 - 4), y * (D / 2 - 4), (H - 3) / 2], [2, 2, (H - 3) / 2], { name: "leg" }); } });
// a charpai (rope cot): four turned legs, side rails, woven rope bed (a pattern texture), a cotton durrie + pillow on it
// sizes: single 92 x 190 (default), wide 122 x 196 (two sleep on it: a parent and a child), child 70 x 130, or o.W / o.L
const COT_SIZE = { single: [92, 190], wide: [122, 196], child: [70, 130], double: [150, 200] };
KIT.def("cot", { label: "charpai (rope cot) with durrie and pillow; sizes single / wide / child / double", size: [96, 196, 50], place: "floor",
  build(K, o) { const wood = o.col || "#7a5130", sz = COT_SIZE[o.size] || COT_SIZE.single, W = o.W || sz[0], L = o.L || sz[1], H = o.H || (L < 160 ? 38 : 44);
    const rope = canvasTex(256, 512, (x, w, h) => { x.fillStyle = "#cdb185"; x.fillRect(0, 0, w, h); x.strokeStyle = "#a8895e"; x.lineWidth = 7; for (let i = -h; i < w + h; i += 18) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + h, h); x.stroke(); x.beginPath(); x.moveTo(i + h, 0); x.lineTo(i, h); x.stroke(); } });
    K.m(box(W - 10, L - 10, 1.4, { r: 0.2 }), toon("#ffffff", { map: rope }), { at: [0, 0, H - 2.4], name: "ropebed" });
    for (const x of [-1, 1]) K.m(box(5.5, L, 6, { r: 1 }), wood, { at: [x * (W / 2 - 2.75), 0, H - 3] });
    for (const y of [-1, 1]) K.m(box(W, 5.5, 6, { r: 1 }), wood, { at: [0, y * (L / 2 - 2.75), H - 3] });
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.m(lathe([[3.2, 0], [3.6, 6], [2.6, 14], [3.8, 22], [2.8, 32], [3.4, 40], [3.2, H + 2]], 12), shade(wood, -0.1), { at: [x * (W / 2 - 2.75), y * (L / 2 - 2.75), 0] });
    if (o.durrie !== false) { const dur = canvasTex(256, 512, (x, w, h) => { x.fillStyle = o.durrieCol || "#3e5a8a"; x.fillRect(0, 0, w, h); for (let i = 0; i < h; i += 40) { x.fillStyle = i % 80 ? "#c9473c" : "#e0c27a"; x.fillRect(0, i, w, 10); } });
      K.m(box(W - 16, L - 22, 1.6, { r: 0.6 }), toon("#ffffff", { map: dur }), { at: [0, -4, H - 0.6], name: "durrie" }); }
    if (o.pillow !== false) K.m(displace(box(Math.min(46, W - 30), 28, 11, { r: 5, seg: 4 }), 0.6, 0.15, 3), o.pillowCol || "#e9e2d0", { at: [o.pillowX || 0, L / 2 - 26, H + 5], name: "pillow" });
    K.anchor("top", { at: [0, 0, H + 0.6], size: [W - 16, L - 22] }); K.anchor("head", { at: [0, L / 2 - 26, H + 10] });
    K.seat({ id: "edge", at: [W / 2 - 14, 0, H], yaw: 90, h: H });
    K.box([0, 0, H - 2.5], [W / 2, L / 2, 3.5], { name: "bed" }); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) K.box([x * (W / 2 - 2.75), y * (L / 2 - 2.75), H / 2], [3, 3, H / 2], { name: "leg" }); } });
// a steel almirah-style shelf / rack with three shelves
KIT.def("shelf", { label: "open shelf rack", size: [80, 34, 160], place: "floor",
  build(K, o) { const col = o.col || "#8a6a48", W = 80, D = 34, H = 160;
    for (const x of [-1, 1]) K.m(box(2.4, D, H, { r: 0.5 }), col, { at: [x * (W / 2 - 1.2), 0, H / 2] });
    K.m(box(W, 1.6, H, { r: 0.3 }), shade(col, -0.1), { at: [0, -D / 2 + 0.8, H / 2] });
    [3, 50, 100, 158].forEach((z, i) => { K.m(box(W - 4, D - 2, 2.2, { r: 0.4 }), shade(col, 0.06), { at: [0, 1, z] }); if (i) K.anchor("shelf" + i, { at: [0, 2, z + 1.1], size: [W - 8, D - 6] }); });
    K.anchor("top", { at: [0, -1, H + 0.1], size: [W - 6, D - 4] });
    K.box([0, 0, H / 2], [W / 2, D / 2, H / 2], { name: "rack" }); } });

// ---------------------------------------------------------------- hand props
// a smartphone: rounded slab, camera bump, a live screen (off / ringing with caller / talk timer / "Call ended"), buzzes when ringing
KIT.def("phone", { label: "smartphone", size: [7.2, 15, 0.85], place: "surface", states: { screen: "off", ringing: false, caller: "", t: 0 },
  build(K, o) { const W = 7.2, L = 15, T = 0.85; const body = K.add(G("body"), "body");
    K.m(extrude(roundRectPts(-W / 2, -L / 2, W / 2, L / 2, 1.0), T, { bevel: 0.12 }), o.col || "#1d1f24", { at: [0, 0, T / 2], parent: body });
    K.m(box(2.2, 2.6, 0.25, { r: 0.4 }), "#2c2f36", { at: [-1.6, 5.4, -0.08], parent: body }); K.m(cyl(0.55, 0.55, 0.2, { seg: 14 }), "#0c0d10", { at: [-1.6, 5.9, -0.2], parent: body });
    const tex = canvasTex(180, 380, (x, w, h) => { x.fillStyle = "#050608"; x.fillRect(0, 0, w, h); }); K.inst.screenTex = tex;
    K.m(new THREE.PlaneGeometry(W - 0.5, L - 0.6), unlit("#ffffff", { map: tex }), { at: [0, 0, T + 0.13], parent: body, name: "screen" });
    K.anchor("top", { at: [0, 0, T] }); K.box([0, 0, T / 2], [W / 2, L / 2, T / 2], { name: "phone" });
    // held: palm on the back, fingers round the long edges, thumb up the side; screen faces the holder
    K.grip("hold", { at: [0, -2.2, -0.05], into: [0, 0, 1], thumb: [0, 1, 0], prim: { type: "box", c: [0, 0, T / 2], size: [W, L, T] }, style: "phone" });
    K.grip("pinch", { at: [0, -L / 2 + 2.5, T / 2], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "box", c: [0, 0, T / 2], size: [W, L, T] }, style: "pinch" }); },
  apply(K, st, f) { const key = st.screen + "|" + st.caller + "|" + (st.screen === "talk" ? Math.floor((st.t || 0) / 30) : st.screen === "ringing" ? Math.floor(f / 8) % 2 : 0); if (K.inst._sk === key) { if (st.ringing) K.inst.parts.body.position.x = Math.sin(f * 2.3) * 0.18; return; } K.inst._sk = key;
    K.inst.parts.body.position.x = st.ringing ? Math.sin(f * 2.3) * 0.18 : 0;
    redraw(K.inst.screenTex, (x, w, h) => { if (st.screen === "off") { x.fillStyle = "#050608"; x.fillRect(0, 0, w, h); x.fillStyle = "rgba(255,255,255,0.05)"; x.fillRect(0, 0, w * 0.4, h); return; }
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#1d3557"); g.addColorStop(1, "#0b1320"); x.fillStyle = g; x.fillRect(0, 0, w, h); x.textAlign = "center"; x.fillStyle = "#fff";
      if (st.screen === "ringing" || st.screen === "talk") { x.font = `600 22px ${FONT}`; x.fillText(st.screen === "ringing" ? "Incoming call" : "On call", w / 2, 60); x.beginPath(); x.arc(w / 2, 140, 40, 0, 7); x.fillStyle = "#8aa"; x.fill(); x.fillStyle = "#fff"; x.font = `700 30px ${FONT}`; x.fillText(st.caller || "Unknown", w / 2, 220);
        if (st.screen === "ringing") { const on = Math.floor(f / 8) % 2; x.fillStyle = "#e23b3b"; x.beginPath(); x.arc(w * 0.27, h - 70, 24, 0, 7); x.fill(); x.fillStyle = on ? "#3ccf5a" : "#2a9e45"; x.beginPath(); x.arc(w * 0.73, h - 70, on ? 27 : 24, 0, 7); x.fill(); }
        else { const s = Math.floor((st.t || 0) / 30); x.font = `500 24px ${FONT}`; x.fillText(`00:${String(s).padStart(2, "0")}`, w / 2, 262); x.fillStyle = "#e23b3b"; x.beginPath(); x.arc(w / 2, h - 70, 26, 0, 7); x.fill(); } }
      else if (st.screen === "ended") { x.font = `700 28px ${FONT}`; x.fillText("Call ended", w / 2, h / 2); x.font = `500 20px ${FONT}`; x.fillText(st.caller || "", w / 2, h / 2 + 36); }
      else if (st.screen === "home") { x.font = `700 48px ${FONT}`; x.fillText("3:04", w / 2, 110); } }); } });
// a cash / patient register (hard-bound book, cloth spine), lying closed or open
KIT.def("register", { label: "register book", size: [22, 32, 3], place: "surface", states: { open: 0 },
  build(K, o) { const col = o.col || "#7a2430"; K.m(box(22, 32, 2.6, { r: 0.4 }), "#f3eee0", { at: [0, 0, 1.3] }); K.m(box(22.6, 32.6, 0.4, { r: 0.15 }), col, { at: [0, 0, 0.2] });
    const lid = K.pivot("cover", [-11.3, 0, 2.6], "y"); K.m(box(22.6, 32.6, 0.4, { r: 0.15 }), col, { at: [11.3, 0, 0.2], parent: lid }); K.m(box(1.2, 32.8, 3, { r: 0.4 }), shade(col, -0.2), { at: [-11.2, 0, 1.4] });
    K.anchor("top", { at: [0, 0, 3] }); K.grip("hold", { at: [8, 0, 1.4], into: [-1, 0, 0], thumb: [0, 0, 1], prim: { type: "box", c: [0, 0, 1.5], size: [22, 32, 3] }, style: "power" }); },
  apply(K, st) { rotPivot(K.inst.pivots.cover, -178 * st.open); } });
// a plastic bottle with a liquid level (fill 0..1, colour), cap on / off; poured with the bottle tilted (the action does that)
KIT.def("bottle", { label: "plastic bottle with liquid", size: [8, 8, 27], place: "surface", states: { fill: 0.9, liquid: "#a06a2a", cap: true },
  build(K, o) { const prof = [[0.01, 0], [3.6, 0.2], [3.9, 1.2], [3.9, 17], [3.3, 20.5], [1.6, 23], [1.4, 24.5]]; const r = (z) => { for (let i = 1; i < prof.length; i++) if (z <= prof[i][1]) return lerp(prof[i - 1][0], prof[i][0], (z - prof[i - 1][1]) / (prof[i][1] - prof[i - 1][1])); return 1.4; };
    K.m(lathe(prof, 22), glass("#d8efe8", { opacity: 0.28 }), { name: "shell" });
    K.m(cyl(1.6, 1.6, 2.2, { seg: 16 }), "#2a6fc0", { at: [0, 0, 25.6], name: "cap" }); K.m(cyl(4.0, 4.0, 6, { seg: 22, open: true }), unlit("#ffffff", { map: canvasTex(128, 32, (x, w, h) => { x.fillStyle = "#f0e6c8"; x.fillRect(0, 0, w, h); x.fillStyle = "#b8201b"; x.font = `800 18px ${FONT}`; x.textAlign = "center"; x.fillText("OIL", w / 2, 22); }) }), { at: [0, 0, 10], name: "label" });
    const liq = K.m(lathe([[0.01, 0.3], [3.6, 0.4], [3.65, 1]], 22), toon("#a06a2a"), { name: "liquid" }); K.inst.lr = r;
    K.anchor("mouth", { at: [0, 0, 24.5] }); K.anchor("top", { at: [0, 0, 26.7] });
    K.grip("body", { at: [-3.9, 0, 11], into: [1, 0, 0], thumb: [0, 0, 1], prim: { type: "cyl", c: [0, 0, 11], axis: [0, 0, 1], r: 3.9, h: 17 }, style: "power" });
    K.grip("neck", { at: [-1.8, 0, 21.5], into: [1, 0, 0], thumb: [0, 0, 1], prim: { type: "cyl", c: [0, 0, 21.5], axis: [0, 0, 1], r: 2.4, h: 4 }, style: "power" });
    K.cyl([0, 0, 13], 3.9, 13, { name: "bottle" }); },
  apply(K, st) { const h = 0.6 + clamp(st.fill) * 19, r = K.inst.lr, n = 12, prof = [[0.01, 0.4]]; for (let i = 0; i <= n; i++) { const z = 0.4 + (h - 0.4) * (i / n); prof.push([r(z) - 0.25, z]); } prof.push([0.01, h]);
    const lm = K.inst.parts.liquid; lm.geometry.dispose(); lm.geometry = lathe(prof, 22); lm.material = toon(st.liquid || "#a06a2a"); lm.visible = st.fill > 0.01; K.inst.parts.cap.visible = !!st.cap; } });
// a glass tumbler, a steel lota, a bucket
KIT.def("tumbler", { label: "glass tumbler", size: [7, 7, 11], place: "surface", states: { fill: 0.6, liquid: "#e8e2c8" },
  build(K) { K.m(lathe([[0.01, 0], [3.0, 0], [3.1, 0.6], [3.6, 11]], 20), glass("#e0f0f4", { opacity: 0.25 })); K.m(cyl(2.9, 3.3, 6, { seg: 18, base: true }), toon("#e8e2c8", { opacity: 0.85 }), { name: "liquid", at: [0, 0, 0.6] });
    K.grip("body", { at: [-3.3, 0, 5], into: [1, 0, 0], thumb: [0, 0, 1], prim: { type: "cyl", c: [0, 0, 5.5], axis: [0, 0, 1], r: 3.3, h: 11 }, style: "power" }); K.cyl([0, 0, 5.5], 3.5, 5.5); },
  apply(K, st) { const l = K.inst.parts.liquid; l.scale.z = Math.max(0.01, st.fill); l.visible = st.fill > 0.02; l.material = toon(st.liquid, { opacity: 0.85 }); } });
KIT.def("bucket", { label: "plastic bucket with handle", size: [32, 32, 34], place: "floor", states: { fill: 0.5 },
  build(K, o) { const col = o.col || "#2f73c0"; K.m(lathe([[0.01, 0], [12, 0], [12.6, 1], [15.5, 30], [16.4, 31], [15.6, 31.6]], 28), toon(col, { side: "double" }));
    K.m(cyl(14.6, 14.6, 0.6, { seg: 28 }), toon(MAT.water, { opacity: 0.8 }), { name: "water", at: [0, 0, 15] }); const h = K.pivot("handle", [0, 0, 29], "x"); K.m(tube(Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (i / 12); return [Math.cos(a) * 15.8, 0, Math.sin(a) * 12]; }), 0.35, { rseg: 6 }), "#d8d8d8", { parent: h });
    K.grip("handle", { at: [0, 0, 41], into: [0, 0, -1], thumb: [1, 0, 0], prim: { type: "cyl", c: [0, 0, 41], axis: [1, 0, 0], r: 0.8, h: 10 }, style: "hook" }); K.cyl([0, 0, 15.8], 16, 15.8); },
  apply(K, st) { const w = K.inst.parts.water; w.position.z = 2 + 27 * clamp(st.fill); w.visible = st.fill > 0.02; } });
// a first-aid box (white, red cross), latches, lid opens
KIT.def("firstaid", { label: "first-aid box", size: [34, 18, 22], place: "surface", states: { open: 0 },
  build(K) { K.m(box(34, 18, 16, { r: 1.5 }), "#f2f0ea", { at: [0, 0, 8] }); const lid = K.pivot("lid", [0, 9, 16], "x"); K.m(box(34, 18, 6, { r: 1.5 }), "#f2f0ea", { at: [0, -9, 3], parent: lid });
    K.m(box(8, 0.5, 2.6, { r: 0.2 }), MAT.red, { at: [0, -18.25, 3.4], parent: lid }); K.m(box(2.6, 0.5, 8, { r: 0.2 }), MAT.red, { at: [0, -18.25, 3.4], parent: lid }); for (const x of [-4.5, 4.5]) K.m(box(1.4, 2.4, 2.2, { r: 0.4 }), "#9a978f", { at: [x, -9, 6.6], parent: lid }); K.m(box(10, 2.4, 1.4, { r: 0.6 }), "#9a978f", { at: [0, -9, 8.2], parent: lid });
    K.grip("handle", { at: [0, 0, 24.2], into: [0, 0, -1], thumb: [1, 0, 0], prim: { type: "box", c: [0, 0, 24.2], size: [10, 2.4, 1.4] }, style: "hook" }); K.box([0, 0, 11], [17, 9, 11]); },
  apply(K, st) { rotPivot(K.inst.pivots.lid, -100 * st.open); } });
// a plastic crate (stackable) and a wooden crate
KIT.def("crate", { label: "plastic crate", size: [55, 38, 30], place: "floor",
  build(K, o) { const col = o.col || "#c8452e"; const g = extrude(rectPts(-27.5, 0, 27.5, 30), 38, { plane: "xz", holes: [0, 1, 2, 3, 4].map((i) => roundRectPts(-22 + i * 9.2, 6, -16 + i * 9.2, 22, 1.5)) });
    K.m(box(55, 38, 2, { r: 0.6 }), col, { at: [0, 0, 1] }); for (const y of [-18, 18]) K.m(extrude(rectPts(-27.5, 0, 27.5, 30), 2, { plane: "xz", holes: [0, 1, 2, 3, 4].map((i) => roundRectPts(-22 + i * 9.2, 6, -16 + i * 9.2, 22, 1.5)) }), col, { at: [0, y, 0] });
    for (const x of [-26.5, 26.5]) K.m(extrude(rectPts(-18, 0, 18, 30), 2, { plane: "yz", holes: [roundRectPts(-8, 20, 8, 26, 2)] }), col, { at: [x, 0, 0] });
    K.anchor("top", { at: [0, 0, 30], size: [52, 36] }); K.box([0, 0, 15], [27.5, 19, 15]); } });
// a jute / plastic grain sack (full, slumped), stackable in a godown
KIT.def("sack", { label: "grain sack (jute)", size: [56, 36, 30], place: "floor",
  build(K, o) { const col = o.col || "#c8b089"; const g = displace(box(56, 36, 30, { r: 13, seg: 5 }), 1.6, 0.09, (o.seed || 1) * 1.7); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const z = P.getZ(i); P.setZ(i, z + 15 - Math.max(0, z) * 0.18); } P.needsUpdate = true; g.computeVertexNormals();
    const tex = canvasTex(128, 128, (x, w, h) => { x.fillStyle = col; x.fillRect(0, 0, w, h); x.strokeStyle = "rgba(0,0,0,0.08)"; for (let i = 0; i < w; i += 4) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); } x.fillStyle = "rgba(160,40,30,0.6)"; x.fillRect(30, 50, 68, 8); x.fillRect(30, 64, 68, 8); });
    K.m(g, toon("#ffffff", { map: tex }), {}); K.m(tube([[-29, -6, 14], [-31, 0, 16], [-29, 6, 14]], 1.6, { rseg: 6, cap: true }), shade(col, -0.2));
    K.anchor("top", { at: [0, 0, 27], size: [46, 28] }); K.box([0, 0, 13], [27, 17, 13]); } });
// an oil drum (200 L), ribs, bung
KIT.def("drum", { label: "200 L oil drum", size: [58, 58, 88], place: "floor",
  build(K, o) { const col = o.col || "#2f5f8a"; K.m(cyl(29, 29, 88, { seg: 28, base: true }), col); for (const z of [1, 29, 59, 87]) K.m(torus(29.2, 1.0, { ts: 28, rs: 6 }), shade(col, -0.15), { at: [0, 0, z] });
    K.m(cyl(3, 3, 1.2, { seg: 12 }), "#b8b8b0", { at: [14, 6, 88.4] }); K.anchor("top", { at: [0, 0, 88], size: [50, 50] }); K.cyl([0, 0, 44], 29.5, 44); } });
// lights: a wall tube light (lit glows), a hanging bulb with a cord
KIT.def("tubelight", { label: "tube light on a wall batten", size: [124, 8, 8], place: "wall", states: { on: true },
  build(K) { /* origin on the wall face, +y into the room */ K.m(box(124, 4, 5.5, { r: 1.2 }), "#d9d8d2", { at: [0, 2, -2.75] });
    for (const x of [-60.5, 60.5]) { K.m(box(3, 7.5, 6.2, { r: 0.6 }), "#c9c8c1", { at: [x, 3.75, -3.1] }); } K.m(cyl(1.6, 1.6, 118, { seg: 12 }), unlit("#fbfff4"), { at: [0, 6.4, 0.2], roll: 90, name: "tube" });
    for (const x of [-57.5, 57.5]) K.m(cyl(1.75, 1.75, 1.4, { seg: 12 }), "#b9b9b2", { at: [x * 1.015, 6.4, 0.2], roll: 90 }); K.light("lamp", "#eef6ff", 0.9, 1100, [0, 70, -30]); K.box([0, 4, -0.5], [62, 4, 3.2]); },
  apply(K, st) { K.inst.parts.tube.material = unlit(st.on ? "#fbfff4" : "#bfc4c4"); K.inst.parts.lamp.intensity = st.on ? K.inst.parts.lamp.userData.base : 0; } });
KIT.def("bulb", { label: "hanging bulb", size: [8, 8, 60], place: "hang", states: { on: true },
  build(K, o) { const L = o.cord || 50; K.m(cyl(0.3, 0.3, L, { seg: 6 }), "#222", { at: [0, 0, -L / 2] }); K.m(cyl(1.6, 1.8, 4, { seg: 12 }), "#3a3a3a", { at: [0, 0, -L - 1] });
    K.m(sphere(3.4, { seg: 16 }), unlit("#fff3c4"), { at: [0, 0, -L - 5.6], name: "glass" }); K.light("lamp", "#ffd38a", 0.75, 900, [0, 0, -L - 6]); K.box([0, 0, -L - 5], [3.4, 3.4, 4]); },
  apply(K, st) { K.inst.parts.glass.material = unlit(st.on ? "#fff3c4" : "#ccc6b0"); K.inst.parts.lamp.intensity = st.on ? K.inst.parts.lamp.userData.base : 0; } });
// a kerosene lantern (hurricane lamp)
KIT.def("lantern", { label: "hurricane lantern", size: [18, 18, 30], place: "surface", states: { on: true },
  build(K) { K.m(cyl(8, 8.5, 6, { seg: 18, base: true }), "#b8402c"); K.m(lathe([[5.5, 6], [7.4, 12], [6.6, 19], [4, 22]], 18), glass("#fff1c8", { opacity: 0.4 })); K.m(cyl(5, 6.5, 4, { seg: 18 }), "#b8402c", { at: [0, 0, 24] });
    K.m(tube([[-8.6, 0, 4], [-9.5, 0, 16], [-6, 0, 27]], 0.4, { rseg: 6 }), "#666"); K.m(tube([[8.6, 0, 4], [9.5, 0, 16], [6, 0, 27]], 0.4, { rseg: 6 }), "#666"); K.m(torus(6, 0.35, { ts: 20, rs: 6 }), "#555", { at: [0, 0, 31], pitch: 90 });
    K.m(sphere(1.6, { seg: 10 }), unlit("#ffcc66"), { at: [0, 0, 13], name: "flame" }); K.light("lamp", "#ffb45a", 0.3, 450, [0, 0, 14]);
    K.grip("handle", { at: [0, 0, 37], into: [0, 0, -1], thumb: [0, 1, 0], prim: { type: "cyl", c: [0, 0, 37], axis: [1, 0, 0], r: 0.4, h: 8 }, style: "hook" }); K.cyl([0, 0, 13], 8.5, 13); },
  apply(K, st) { K.inst.parts.flame.visible = !!st.on; K.inst.parts.lamp.intensity = st.on ? K.inst.parts.lamp.userData.base : 0; } });
