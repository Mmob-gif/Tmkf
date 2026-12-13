// malas.js - MALAS, GARLANDS AND NECKLACES AS REAL STRUNG THINGS. Every bead sits on a thread (the thread runs through the
// hole of each bead, knots sit between knotted beads, the two ends meet in the guru bead and go on into the tassel), and the
// whole string is a rope of beads (phys/rope.js): it hangs by gravity, lies on the chest and the clothes, swings when the
// wearer moves, slides through fingers, piles on a table, hangs from a hook. Flowers garlands are strings of real flower
// heads. All types share one builder; a type is data (bead shape, size, count, colours, thread, knots, guru, tassel).
//
//   worn:  acc: [{ kind: "mala", type: "rudraksha", beads: 108 }]  (char/acc.js)        held / placed: KIT "mala" (kits/malas.js)
//   MALA_TYPES[type] = { label, bead, d, n, col, cols, thread, knots, guru, tassel, gap, ... }
import * as THREE from "three";
import { tube, sphere, ellipsoid, cyl, merge, lathe, box, torus, displace, G } from "../core/geo.js";
import { toon, MAT } from "../core/mat.js";
import { V, clamp, lerp, rng, shade, fbm } from "../core/util.js";
import { ROPE, SIMCLOCK } from "../phys/rope.js";

// ---------------------------------------------------------------- the types (sizes in cm: d = bead diameter)
export const MALA_TYPES = {
  rudraksha: { label: "Rudraksha japa mala (108 + 1, knotted)", bead: "rudraksha", d: 0.95, n: 108, col: "#6e3d22", vary: 0.18, thread: "#b3262b", knots: true, guru: { bead: "rudraksha", d: 1.35 }, tassel: { col: "#c8352a" } },
  rudraksha54: { label: "Rudraksha mala to wear (54 + 1)", bead: "rudraksha", d: 1.15, n: 54, col: "#6a3a20", vary: 0.2, thread: "#b3262b", knots: true, guru: { bead: "rudraksha", d: 1.5 }, tassel: { col: "#c8352a" } },
  rudraksha_sadhu: { label: "Sadhu's big rudraksha mala (54, black thread)", bead: "rudraksha", d: 1.6, n: 54, col: "#5a301a", vary: 0.22, thread: "#2a2420", knots: false, gap: 0.05, guru: { bead: "rudraksha", d: 2.0 }, tassel: null },
  rudraksha_wrist: { label: "Rudraksha bracelet (27 beads, elastic)", bead: "rudraksha", d: 0.9, n: 27, col: "#6e3d22", vary: 0.15, thread: "#3a2a20", knots: false, guru: null, tassel: null, wrist: true },
  tulsi: { label: "Tulsi japa mala (108, carved basil wood)", bead: "barrel", d: 0.6, len: 0.75, n: 108, col: "#c9a26b", vary: 0.1, thread: "#f0ebe0", knots: false, gap: 0.08, guru: { bead: "barrel", d: 0.9, len: 1.1 }, tassel: { col: "#f2efe6" } },
  tulsi_kanthi: { label: "Tulsi kanthi (tiny beads, worn close round the neck)", bead: "barrel", d: 0.32, len: 0.4, n: 110, col: "#c49a62", vary: 0.08, thread: "#f0ebe0", knots: false, guru: null, tassel: null, close: true },
  sphatik: { label: "Sphatik (clear quartz crystal) mala", bead: "crystal", d: 0.8, n: 108, col: "#e9f4f7", vary: 0.03, thread: "#f2f2f2", knots: true, guru: { bead: "crystal", d: 1.1 }, tassel: { col: "#f5f5f5" }, crystal: true },
  chandan: { label: "Chandan (white sandalwood) mala", bead: "round", d: 0.8, n: 108, col: "#c99a6a", vary: 0.06, thread: "#e8d9b0", knots: false, gap: 0.06, guru: { bead: "round", d: 1.1 }, tassel: { col: "#e7c34a" } },
  rakta_chandan: { label: "Rakta chandan (red sandalwood) mala", bead: "round", d: 0.8, n: 108, col: "#8e2b22", vary: 0.08, thread: "#d33a2a", knots: false, gap: 0.06, guru: { bead: "round", d: 1.1 }, tassel: { col: "#d33a2a" } },
  kamal_gatta: { label: "Kamal gatta (lotus seed) mala", bead: "lotus", d: 0.85, n: 108, col: "#2b211c", vary: 0.1, thread: "#b3262b", knots: false, gap: 0.06, guru: { bead: "lotus", d: 1.1 }, tassel: { col: "#c8352a" } },
  vaijayanti: { label: "Vaijayanti (Job's tears seed) mala", bead: "seed", d: 0.75, n: 108, col: "#a8a59c", vary: 0.12, thread: "#efe9da", knots: false, gap: 0.05, guru: { bead: "seed", d: 1.0 }, tassel: { col: "#e9d08a" }, gloss: true },
  haldi: { label: "Haldi (turmeric) mala", bead: "knobby", d: 0.8, n: 108, col: "#d59a1e", vary: 0.12, thread: "#e3b02e", knots: false, gap: 0.06, guru: { bead: "knobby", d: 1.1 }, tassel: { col: "#e3b02e" } },
  moti: { label: "Moti (pearl) mala", bead: "round", d: 0.7, n: 108, col: "#f3efe6", vary: 0.03, thread: "#f7f3ea", knots: true, guru: { bead: "round", d: 1.0 }, tassel: { col: "#f7f3ea" }, gloss: true },
  moonga: { label: "Moonga (red coral) mala", bead: "round", d: 0.7, n: 108, col: "#d0412f", vary: 0.06, thread: "#c8352a", knots: true, guru: { bead: "round", d: 1.0 }, tassel: { col: "#c8352a" } },
  firoza: { label: "Firoza (turquoise) mala", bead: "round", d: 0.8, n: 108, col: "#3fb2a6", vary: 0.1, thread: "#f2efe6", knots: false, gap: 0.05, guru: { bead: "round", d: 1.1 }, tassel: { col: "#f2efe6" } },
  navaratna: { label: "Navaratna (nine gems) mala", bead: "round", d: 0.75, n: 108, cols: ["#b0172a", "#f3efe6", "#d0412f", "#1f8a4c", "#e5b521", "#eef3f6", "#1c3f9a", "#a5562a", "#9c8a52"], vary: 0.04, thread: "#d8b04a", knots: false, gap: 0.08, guru: { bead: "round", d: 1.0, col: "#d8b04a" }, tassel: { col: "#d8b04a" }, gloss: true },
  bodhi: { label: "Bodhi seed (Buddhist) mala: 108 + 3 marker beads, counters", bead: "bodhi", d: 0.9, n: 108, col: "#dcc9a0", vary: 0.08, thread: "#8a2a24", knots: false, gap: 0.05, markers: { every: 27, col: "#b8322a" }, guru: { bead: "round", d: 1.3, col: "#b8322a" }, tassel: { col: "#8a2a24" }, counters: true },
  sikh: { label: "Sikh simran mala (108, wooden, knotted)", bead: "round", d: 0.8, n: 108, col: "#3a2a22", vary: 0.08, thread: "#f2efe6", knots: true, guru: { bead: "round", d: 1.15 }, tassel: { col: "#f2efe6" } },
  tasbih: { label: "Tasbih (99 beads, two markers, imame + tassel)", bead: "round", d: 0.7, n: 99, col: "#3d5a3e", vary: 0.08, thread: "#2b2b2b", knots: false, gap: 0.04, markers: { every: 33, col: "#c9a34a", bead: "disc" }, guru: { bead: "imame", d: 0.9, col: "#3d5a3e" }, tassel: { col: "#2b2b2b" } },
  tasbih33: { label: "Tasbih (33 beads)", bead: "round", d: 0.8, n: 33, col: "#6a4a2a", vary: 0.08, thread: "#2b2b2b", knots: false, gap: 0.04, markers: { every: 11, col: "#c9a34a", bead: "disc" }, guru: { bead: "imame", d: 1.0, col: "#6a4a2a" }, tassel: { col: "#2b2b2b" } },
  rosary: { label: "Rosary (5 decades on a chain, medal, crucifix)", bead: "round", d: 0.6, n: 55, col: "#6a3a2a", vary: 0.05, thread: "#b5b8bc", chain: true, decades: true, guru: { bead: "medal", d: 1.6, col: "#c0c4c8" }, pendant: "cross" },
  marigold: { label: "Genda (marigold) garland", bead: "marigold", d: 5.0, n: 28, cols: ["#f28a12", "#f2b418"], vary: 0.06, thread: "#e8e0c8", knots: false, gap: -1.2, flower: true, guru: null, tassel: { col: "#2f8a3a", flowerTail: true } },
  rose: { label: "Rose garland", bead: "rose", d: 4.2, n: 30, cols: ["#c41e3a", "#d63a5a"], vary: 0.05, thread: "#e8e0c8", knots: false, gap: -0.6, flower: true, leaves: "#3d7a35", guru: null, tassel: null },
  jasmine: { label: "Jasmine (bela) garland", bead: "bud", d: 1.0, len: 2.0, n: 70, col: "#f7f6ee", vary: 0.03, thread: "#e8e0c8", knots: false, gap: -0.35, flower: true, guru: null, tassel: null },
  rajnigandha: { label: "Rajnigandha (tuberose) garland", bead: "tuberose", d: 1.3, len: 3.0, n: 46, col: "#f6f3e4", vary: 0.04, thread: "#e8e0c8", knots: false, gap: -0.5, flower: true, guru: null, tassel: null },
  jaimala: { label: "Jaimala (wedding garland: roses, marigold, white flowers)", bead: "marigold", d: 6.5, n: 24, cols: ["#c41e3a", "#f2b418", "#f7f6ee", "#c41e3a", "#f28a12"], vary: 0.04, thread: "#e8e0c8", knots: false, gap: -1.8, flower: true, mixed: ["rose", "marigold", "tuberose", "rose", "marigold"], guru: null, tassel: { col: "#c41e3a", flowerTail: true } },
  note: { label: "Note mala (folded currency notes)", bead: "note", d: 6.0, len: 2.2, n: 26, cols: ["#e9dcc0", "#d9c3d6", "#c9dcc4"], vary: 0.03, thread: "#d8b04a", knots: false, gap: 0.0, flower: true, guru: null, tassel: { col: "#d8b04a" } },
  mangalsutra: { label: "Mangalsutra (black beads, gold vati pendant)", bead: "round", d: 0.3, n: 150, col: "#141414", vary: 0.02, thread: "#d8b04a", knots: false, gap: 0.02, spacers: { every: 15, col: "#d8a530", bead: "round", d: 0.45 }, guru: { bead: "vati", d: 1.6, col: "#d8a530" }, tassel: null, gloss: true, close: true },
  gold_chain: { label: "Gold chain", bead: "link", d: 0.6, n: 90, col: "#d8a530", vary: 0.0, thread: null, chain: true, links: true, guru: null, tassel: null, gloss: true, close: true },
  pearl_necklace: { label: "Pearl necklace (choker)", bead: "round", d: 0.8, n: 46, col: "#f3efe6", vary: 0.03, thread: "#f7f3ea", knots: true, guru: { bead: "round", d: 1.2 }, tassel: null, gloss: true, close: true },
  lei: { label: "Flower lei", bead: "petals", d: 4.0, len: 2.5, n: 40, cols: ["#e8457a", "#f2b418", "#f7f6ee", "#a55ad0"], vary: 0.04, thread: "#e8e0c8", knots: false, gap: -0.9, flower: true, guru: null, tassel: null },
  glass_beads: { label: "Glass bead necklace (pote / tribal)", bead: "round", d: 0.45, n: 160, cols: ["#c8312b", "#2f6db3", "#f2c230", "#3f8f4a", "#f5f2ea"], vary: 0.05, thread: "#2a2a2a", knots: false, gap: 0.02, guru: null, tassel: null, gloss: true },
};

// ---------------------------------------------------------------- bead shapes (unit diameter, the hole along z)
const GEO = {};
export function beadGeo(kind) {
  if (GEO[kind]) return GEO[kind];
  let g;
  if (kind === "round") g = sphere(0.5, { seg: 14, rows: 10 });
  else if (kind === "crystal") g = sphere(0.5, { seg: 10, rows: 7 }).toNonIndexed();
  else if (kind === "rudraksha") { // deep mukhi grooves from hole to hole + a warty surface (the real seed)
    g = sphere(0.5, { seg: 26, rows: 18 }); const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); const lon = Math.atan2(y, x), r = Math.hypot(x, y, z) || 1;
      const groove = Math.pow(Math.abs(Math.cos((lon * 5) / 2)), 10); const wart = fbm(x * 9, y * 9, z * 9, 2) * 0.06; const pole = Math.abs(z) / r;
      const s = 1 - groove * 0.16 * (1 - pole * pole) + wart * (1 - groove) - (pole > 0.92 ? (pole - 0.92) * 1.2 : 0); P.setXYZ(i, x * s, y * s, z * s * 0.92); }
    P.needsUpdate = true; g.computeVertexNormals(); }
  else if (kind === "barrel") g = lathe([[0.18, -0.5], [0.38, -0.46], [0.5, -0.3], [0.52, 0], [0.5, 0.3], [0.38, 0.46], [0.18, 0.5]], 12);
  else if (kind === "lotus") { g = ellipsoid(0.42, 0.42, 0.5, { seg: 14, rows: 10 }); g = merge([g, cyl(0.12, 0.16, 0.12, { seg: 8 }).translate(0, 0, 0.5)]); }
  else if (kind === "seed") { g = ellipsoid(0.42, 0.42, 0.55, { seg: 14, rows: 10 }); }
  else if (kind === "knobby") { g = displace(ellipsoid(0.42, 0.42, 0.55, { seg: 14, rows: 10 }), 0.08, 5, 3, { oct: 2 }); }
  else if (kind === "bodhi") { g = sphere(0.5, { seg: 16, rows: 12 }); g = displace(g, 0.02, 14, 5, { oct: 2 }); }
  else if (kind === "disc") g = cyl(0.62, 0.62, 0.38, { seg: 16 });
  else if (kind === "imame") g = lathe([[0.2, -0.6], [0.5, -0.45], [0.42, -0.1], [0.3, 0.5], [0.22, 1.4], [0.28, 1.6], [0.12, 1.75]], 14);
  else if (kind === "medal") g = merge([cyl(0.5, 0.5, 0.12, { seg: 20 }).rotateX(Math.PI / 2), torus(0.5, 0.05, { rs: 6, ts: 24 }).rotateX(Math.PI / 2)]);
  else if (kind === "vati") g = merge([sphere(0.32, { seg: 12, phi0: 0, thL: Math.PI / 2 }).rotateY(Math.PI / 2).translate(-0.34, 0, -0.3), sphere(0.32, { seg: 12, thL: Math.PI / 2 }).rotateY(Math.PI / 2).translate(0.34, 0, -0.3), cyl(0.12, 0.12, 0.25, { seg: 8 }).translate(0, 0, 0.1)]);
  else if (kind === "link") g = torus(0.32, 0.075, { rs: 6, ts: 14 }).scale(1, 1.5, 1).rotateX(Math.PI / 2);
  else if (kind === "marigold") { // a dense ruffled rosette of petals, flatter along the thread
    const parts = []; const rnd = rng(7); for (let k = 0; k < 3; k++) { const n = 14 - k * 3; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + k * 0.4, rr = 0.36 - k * 0.1; const pet = ellipsoid(0.16, 0.07, 0.2, { seg: 6, rows: 4 });
      pet.rotateZ(a).translate(Math.cos(a) * rr, Math.sin(a) * rr, (rnd() - 0.5) * 0.25); parts.push(pet); } } parts.push(sphere(0.24, { seg: 10, rows: 7 })); g = displace(merge(parts), 0.02, 9, 2, { oct: 1 }).scale(1, 1, 0.75); }
  else if (kind === "rose") { const parts = [lathe([[0.02, -0.3], [0.25, -0.25], [0.3, 0], [0.2, 0.12]], 12).rotateY(Math.PI / 2)]; // a rose head facing +x (out from the garland)
    for (let k = 0; k < 4; k++) { const n = 5; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + k * 0.6, rr = 0.1 + k * 0.08; parts.push(sphere(0.2 + k * 0.04, { seg: 8, rows: 6, thL: Math.PI * 0.45 }).scale(0.5, 1, 1).rotateY(Math.PI / 2).rotateX(a).translate(0.1 - k * 0.05, Math.cos(a) * rr, Math.sin(a) * rr)); } }
    g = merge(parts); }
  else if (kind === "bud") { g = merge([ellipsoid(0.32, 0.32, 0.5, { seg: 8, rows: 6 }), cyl(0.12, 0.2, 0.3, { seg: 6 }).translate(0, 0, -0.55)]); }
  else if (kind === "tuberose") { const parts = []; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; parts.push(ellipsoid(0.16, 0.16, 0.42, { seg: 6, rows: 5 }).rotateX(0.35).rotateZ(a)); } g = merge(parts); }
  else if (kind === "petals") { const parts = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; parts.push(ellipsoid(0.2, 0.06, 0.32, { seg: 6, rows: 4 }).rotateX(Math.PI / 2).rotateZ(a).translate(Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0)); } g = merge(parts); }
  else if (kind === "note") { const pos = []; for (let i = 0; i <= 8; i++) { const z = -0.5 + i / 8, x = (i % 2 ? 0.12 : -0.12); pos.push([x, -0.5, z], [x, 0.5, z]); } const geo = new THREE.BufferGeometry(); const arr = []; const idx = [];
    pos.forEach((p) => arr.push(p[0], p[1], p[2])); for (let i = 0; i < 8; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } geo.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3)); geo.setIndex(idx); geo.computeVertexNormals(); g = geo; }
  else g = sphere(0.5, { seg: 12, rows: 8 });
  g.computeVertexNormals(); GEO[kind] = g; return g;
}
// size of a bead along the thread (hole axis) for spacing
const beadLen = (kind, d, len) => (len ?? (kind === "barrel" ? d * 1.25 : kind === "lotus" || kind === "seed" || kind === "knobby" ? d * 1.15 : kind === "rudraksha" ? d * 0.92 : kind === "disc" ? d * 0.38 : kind === "link" ? d * 0.9 : kind === "marigold" ? d * 0.75 : d));

// ---------------------------------------------------------------- a mala: the string of nodes + how to draw it
// returns { group, rope, nodes: [{ kind, d, col, len }], update(), layout }
export function makeMala(typeOrDef, o = {}) {
  const T = Object.assign({}, typeof typeOrDef === "string" ? MALA_TYPES[typeOrDef] || MALA_TYPES.rudraksha : typeOrDef, o);
  const n = o.beads ?? T.n, d = T.d, rnd = rng(o.seed ?? 17);
  const knotL = T.knots ? Math.max(0.16, d * 0.22) : 0, gap = (T.gap ?? 0.02); // gap: a fraction of the bead size; for flowers in cm (negative = the flowers press into each other)
  // node list: the guru first (if any), then the beads; markers / spacers / decades replace some beads
  const nodes = [];
  if (T.guru) nodes.push({ kind: T.guru.bead, d: T.guru.d, len: T.guru.len, col: T.guru.col || T.col, guru: true });
  for (let i = 0; i < n; i++) {
    let kind = T.bead, dd = d * (1 + (rnd() - 0.5) * (T.flower ? 0.08 : 0.06)), col = T.cols ? T.cols[i % T.cols.length] : T.col;
    if (T.mixed) kind = T.mixed[i % T.mixed.length];
    if (T.markers && i > 0 && i % T.markers.every === 0 && i < n) { nodes.push({ kind: T.markers.bead || T.bead, d: d * (T.markers.bead === "disc" ? 1.1 : 1.05), col: T.markers.col, marker: true }); }
    if (T.spacers && i > 0 && i % T.spacers.every === 0) nodes.push({ kind: T.spacers.bead, d: T.spacers.d, col: T.spacers.col });
    if (T.decades) { const k = i % 11; if (k === 0) { kind = "round"; dd = d * 1.4; } }
    nodes.push({ kind, d: dd, len: T.len ? T.len * (dd / d) : undefined, col: shade(col, (rnd() - 0.5) * (T.vary ?? 0.1) * 2) });
  }
  const N = nodes.length;
  // spacing along the thread between node centres
  const L = nodes.map((nd, i) => { const nx = nodes[(i + 1) % N]; return beadLen(nd.kind, nd.d, nd.len) / 2 + beadLen(nx.kind, nx.d, nx.len) / 2 + knotL + (T.flower ? gap : gap * d) + (T.chain ? d * 0.35 : 0); }).map((x) => Math.max(0.15, x));
  const total = L.reduce((a, b) => a + b, 0);
  const group = G("mala:" + (o.type || "custom"));
  // instanced beads, one InstancedMesh per bead shape
  const byKind = {}; nodes.forEach((nd, i) => { (byKind[nd.kind] = byKind[nd.kind] || []).push(i); });
  const inst = {};
  for (const [kind, ids] of Object.entries(byKind)) {
    const mat = beadMat(T, kind); const im = new THREE.InstancedMesh(beadGeo(kind), mat, ids.length); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.name = "malaBeads";
    const c = new THREE.Color(); ids.forEach((id, k) => im.setColorAt(k, c.set(nodes[id].col))); im.instanceColor.needsUpdate = true; group.add(im); inst[kind] = { im, ids };
  }
  // knots: small thread-coloured lumps half way between knotted beads
  let knots = null; if (T.knots && T.thread) { knots = new THREE.InstancedMesh(sphere(0.5, { seg: 8, rows: 6 }).scale(1, 1, 0.8), toon(T.thread), N); knots.castShadow = true; knots.frustumCulled = false; knots.name = "malaKnots"; group.add(knots); }
  // the thread (rebuilt each frame through every node)
  const threadR = T.chain ? 0.045 : T.flower ? 0.1 : Math.max(0.035, d * 0.055);
  const thread = T.thread ? new THREE.Mesh(new THREE.BufferGeometry(), toon(T.thread)) : null; if (thread) { thread.frustumCulled = false; thread.name = "malaThread"; thread.castShadow = !T.flower; group.add(thread); }
  // chain links between beads (rosary / gold chain): a small link instanced per segment
  let links = null; if (T.chain) { links = new THREE.InstancedMesh(beadGeo("link"), toon(T.links ? T.col : "#b5b8bc"), N); links.frustumCulled = false; links.castShadow = true; links.name = "malaLinks"; group.add(links); }
  // tassel / pendant: their own short ropes hanging from the guru node
  const tassel = T.tassel && T.guru !== null ? makeTassel(T, d) : T.tassel && T.tassel.flowerTail ? makeTassel(T, d) : null; if (tassel) group.add(tassel.g);
  const pendant = T.pendant ? makePendant(T, d) : null; if (pendant) group.add(pendant.g);

  const R = { group, nodes, N, L, total, T, threadR };
  // the rope: one node per bead, radius = bead half size, heavier guru / flowers
  R.makeRope = (pts) => ROPE({ pts, closed: !o.open, r: (i) => nodes[i].d * 0.5 * (T.flower ? 0.8 : 1), mass: (i) => (nodes[i].guru ? 3 : T.flower ? 2 : 1), len: (i) => L[i], bend: T.chain || T.flower ? 0.0 : 0.15, damp: T.flower ? 0.08 : 0.05, friction: 0.7, iters: 24 });
  // draw the current node positions
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3(), zA = new THREE.Vector3(), xA = new THREE.Vector3(), yA = new THREE.Vector3();
  R.draw = (p, outC) => {
    // the centre the beads face away from (flowers look out, a bodhi seed shows its eye): the loop's centroid or a given point
    let cc = outC; if (!cc) { cc = [0, 0, 0]; for (const x of p) cc = V.add(cc, x); cc = V.mul(cc, 1 / p.length); }
    const tang = (i) => { const a = p[(i - 1 + N) % N], b = p[(i + 1) % N]; let t = V.sub(b, a); if (o.open && (i === 0 || i === N - 1)) t = i === 0 ? V.sub(p[1], p[0]) : V.sub(p[N - 1], p[N - 2]); return V.norm(t); };
    for (const { im, ids } of Object.values(inst)) {
      ids.forEach((id, k) => { const nd = nodes[id], t = tang(id); let out = V.sub(p[id], cc); out = V.sub(out, V.mul(t, V.dot(out, t))); if (V.len(out) < 1e-4) out = [0, 0, 1]; out = V.norm(out);
        zA.set(...t); xA.set(...out); yA.crossVectors(zA, xA).normalize(); xA.crossVectors(yA, zA); m4.makeBasis(xA, yA, zA);
        const roll = nd.kind === "link" ? (id % 2 ? Math.PI / 2 : 0) : nd.kind === "rose" || nd.kind === "petals" || nd.kind === "bodhi" ? 0 : (id * 2.399) % (Math.PI * 2); if (roll) m4.multiply(new THREE.Matrix4().makeRotationZ(roll));
        const s = nd.d; m4.scale(sc.set(s, s, nd.len ? nd.len : s)); m4.setPosition(pv.set(...p[id])); im.setMatrixAt(k, m4); });
      im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); }
    if (knots) { for (let i = 0; i < N; i++) { const a = p[i], b = p[(i + 1) % N]; const ra = beadLen(nodes[i].kind, nodes[i].d, nodes[i].len) / 2, rb = beadLen(nodes[(i + 1) % N].kind, nodes[(i + 1) % N].d, nodes[(i + 1) % N].len) / 2, dl = V.dist(a, b) || 1;
        const t = clamp((ra + (dl - ra - rb) / 2) / dl, 0, 1); const k = V.lerp(a, b, t); const s = knotL * 0.95; m4.makeScale(s, s, s); m4.setPosition(pv.set(...k)); knots.setMatrixAt(i, m4); } knots.instanceMatrix.needsUpdate = true; }
    if (links) { for (let i = 0; i < N; i++) { const a = p[i], b = p[(i + 1) % N], m = V.lerp(a, b, 0.5), t = V.norm(V.sub(b, a)); zA.set(...t); xA.set(0, 0, 1); if (Math.abs(V.dot(t, [0, 0, 1])) > 0.9) xA.set(1, 0, 0); yA.crossVectors(zA, xA).normalize(); xA.crossVectors(yA, zA);
        m4.makeBasis(xA, yA, zA); if (i % 2) m4.multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)); const s = d * 0.8; m4.scale(sc.set(s, s, s)); m4.setPosition(pv.set(...m)); links.setMatrixAt(i, m4); } links.instanceMatrix.needsUpdate = true; }
    if (thread) { const pts = o.open ? p : [...p, p[0]]; thread.geometry.dispose(); thread.geometry = tube(smoothPts(pts, !o.open), threadR, { rseg: 5, closed: false }); }
  };
  R.tassel = tassel; R.pendant = pendant;
  return R;
}
function smoothPts(p, closed) { // a little smoothing so the thread curves through the bead holes
  const out = []; const n = p.length; for (let i = 0; i < n; i++) { const a = p[(i - 1 + n) % n], b = p[i], c = p[(i + 1) % n]; if (!closed && (i === 0 || i === n - 1)) { out.push(b); continue; } out.push(V.add(V.mul(b, 0.6), V.mul(V.add(a, c), 0.2))); } return out; }
function beadMat(T, kind) {
  if (T.crystal) { const m = new THREE.MeshToonMaterial({ color: 0xffffff, transparent: true, opacity: 0.72, emissive: new THREE.Color("#cfe6ee"), emissiveIntensity: 0.35, gradientMap: toon("#fff").gradientMap }); return m; }
  const m = toon("#ffffff").clone(); if (T.gloss) { m.emissive = new THREE.Color("#ffffff"); m.emissiveIntensity = 0.06; } return m;
}
// a tassel (phunda): a wrapped head and a spray of threads, a short rope so it hangs and swings below the guru bead
function makeTassel(T, d) {
  const g = G("tassel"), col = T.tassel.col, L0 = T.flower ? 7 : Math.max(3.5, d * 5), n = 6;
  const mat = toon(col, { side: "double" }); const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); mesh.frustumCulled = false; mesh.castShadow = true; mesh.name = "tassel"; g.add(mesh);
  const rnd = rng(31), strands = [...Array(T.flower ? 7 : 22)].map(() => [rnd() * Math.PI * 2, 0.3 + rnd() * 0.7, 0.85 + rnd() * 0.3]);
  const tz = { g, len: L0, n, mesh, flower: !!T.flower };
  tz.makeRope = (top) => ROPE({ pts: [...Array(n)].map((_, i) => V.add(top, [0, 0, (-i * L0) / (n - 1)])), closed: false, r: 0.2, mass: 0.3, bend: 0.3, damp: 0.12, friction: 0.6, iters: 8 });
  tz.draw = (p) => { // p: rope nodes from the top
    const parts = []; const head = d * (T.flower ? 0.5 : 0.55), wrapEnd = Math.min(2, n - 1);
    const axis = (u) => { const f = u * (n - 1), i = Math.min(n - 2, Math.floor(f)), t = f - i; return V.lerp(p[i], p[i + 1], t); };
    if (T.flower) { for (const [a, r, l] of strands) { const pts = []; for (let k = 0; k <= 6; k++) { const u = (k / 6) * l * 0.95, c = axis(u); pts.push(V.add(c, [Math.cos(a) * r * 1.2 * u, Math.sin(a) * r * 1.2 * u, 0])); } parts.push(tube(pts, 0.14, { rseg: 4 })); }
      for (let k = 1; k < 5; k++) { const c = axis(k / 5); parts.push(sphere(0.9, { seg: 8, rows: 6 }).translate(...c)); } }
    else { parts.push(tube([axis(0), axis(0.12), axis(0.25)], (t) => head * (0.6 + 0.6 * t), { rseg: 10, cap: true }));
      for (const [a, r, l] of strands) { const pts = []; for (let k = 0; k <= 6; k++) { const u = 0.22 + (k / 6) * (l * 0.78), c = axis(Math.min(1, u)); const spread = head * (0.5 + r * 0.9) * (0.4 + 1.2 * (u - 0.22)); pts.push(V.add(c, [Math.cos(a) * spread, Math.sin(a) * spread, 0])); }
        parts.push(tube(pts, 0.06, { rseg: 3 })); } }
    mesh.geometry.dispose(); mesh.geometry = merge(parts);
  };
  return tz;
}
// a pendant on a short chain (rosary: big bead, three small, big bead, crucifix)
function makePendant(T, d) {
  const g = G("pendant"), n = 7, L0 = 8; const mat = toon("#6a3a2a"), metal = toon("#c0c4c8");
  const beads = new THREE.Mesh(new THREE.BufferGeometry(), mat); beads.frustumCulled = false; g.add(beads); const cross = new THREE.Mesh(merge([box(0.4, 0.25, 3.4), box(2.2, 0.25, 0.4).translate(0, 0, 0.6), box(0.25, 0.3, 1.2).translate(0, 0.1, 0.3)]), metal); cross.castShadow = true; g.add(cross);
  const chain = new THREE.Mesh(new THREE.BufferGeometry(), metal); chain.frustumCulled = false; g.add(chain);
  const P = { g, n, len: L0 };
  P.makeRope = (top) => ROPE({ pts: [...Array(n)].map((_, i) => V.add(top, [0, 0, (-i * L0) / (n - 1)])), closed: false, r: 0.35, mass: (i) => (i === n - 1 ? 3 : 1), bend: 0, damp: 0.08, friction: 0.6, iters: 8 });
  P.draw = (p) => { const sizes = [0, d * 1.4, d, d, d, d * 1.4, 0]; const parts = []; for (let i = 1; i < n - 1; i++) parts.push(sphere(sizes[i] / 2, { seg: 10, rows: 7 }).translate(...p[i])); beads.geometry.dispose(); beads.geometry = merge(parts);
    chain.geometry.dispose(); chain.geometry = tube(p, 0.05, { rseg: 4 }); const e = p[n - 1], t = V.norm(V.sub(p[n - 2], e)); cross.position.set(e[0], e[1], e[2] - 1.6); cross.rotation.set(0, 0, Math.atan2(t[0], t[1]) * 0); };
  return P;
}

// ---------------------------------------------------------------- a mala worn round the neck of a person (acc "mala")
// the loop starts round the back of the neck on the collar, its front falls as a U on the chest; then it settles under
// gravity on the body (and keeps hanging and swinging with every move: SIMCLOCK)
import { bodyCollider } from "../phys/bodycol.js";
import { torsoPoint, torsoAt } from "./body.js";
export function wornMala(P, a) {
  const { M } = P, H = M.H; const type = a.type || (a.beads && a.beads < 80 ? "rudraksha54" : "rudraksha");
  const T0 = MALA_TYPES[type] || MALA_TYPES.rudraksha;
  const R = makeMala(type, Object.assign({ seed: P.C.seed }, a.beads ? { beads: a.beads } : {}, a.col ? { col: a.col } : {}, a.d ? { d: a.d } : {}));
  P.group.add(R.group); let rope = null, tr = null, pr = null; const clock = SIMCLOCK({ fps: 30, sub: 3 });
  // the loop in rest space (pelvis-relative rest pose), then mapped by the chest bone
  const restLoop = (drop, lift = 0) => { const ctl = [], zc = M.zNeck + (0.021 + lift) * H, E = (P.neckEase || 1) * (1 - lift * 12) + R.threadR + 0.6; // the back of the loop lies on the root of the neck (a short one higher, round the neck itself)
    const K = 64; for (let i = 0; i < K; i++) { const u = i / K; let ph, z;
      if (u < 0.32 || u > 0.68) { const v = u < 0.32 ? u / 0.32 : (1 - u) / 0.32; ph = (u < 0.32 ? -1 : 1) * (180 - v * 120); z = zc + 0.003 * H * Math.sin(v * Math.PI); }
      else { // the front hangs straight down over the chest as a U (it does not wrap round the body): x from the neck side to the middle, y on the chest
        const v = (u - 0.32) / 0.36, S = torsoPoint(M, zc, -60, Math.max(0.6, E) + 0.3); z = zc - drop * Math.sin(v * Math.PI); const x = S[0] * Math.cos(v * Math.PI);
        const q = torsoAt(M, Math.max(z, 0.47 * H)), rx = q.rx + E, ry = q.ryF + E, k = Math.min(0.999, Math.abs(x) / rx); const y = q.cy + ry * Math.pow(1 - Math.pow(k, q.p), 1 / q.p) + 0.8;
        ctl.push([x, Math.max(y, S[1]), z]); continue; }
      ctl.push(torsoPoint(M, Math.max(z, 0.47 * H), ph, Math.max(0.6, E) + 0.3)); } return ctl; };
  const loopLen = (pts) => pts.reduce((s, p, i) => s + V.dist(p, pts[(i + 1) % pts.length]), 0);
  // find the drop that gives the mala's real length (a mala too short to hang sits higher, round the neck), then place nodes evenly
  const placeNodes = () => { let lift = 0;  while (lift < 0.05 && loopLen(restLoop(0, lift)) > R.total) lift += 0.005;
    let lo = 0, hi = 0.45 * H, best = null; for (let k = 0; k < 24; k++) { const mid = (lo + hi) / 2, c = restLoop(mid, lift), L = loopLen(c); best = c; if (L < R.total) lo = mid; else hi = mid; }
    const c = best, cum = [0]; for (let i = 1; i <= c.length; i++) cum.push(cum[i - 1] + V.dist(c[i - 1], c[i % c.length])); const out = []; let s = 0, j = 0; // the guru (node 0) at the bottom of the front U (u = 0.5)
    const start = cum[c.length] * 0.5; for (let i = 0; i < R.N; i++) { const target = (start + s) % cum[c.length]; while (j < c.length && cum[j + 1] < target) j++; if (cum[j] > target) j = 0; while (cum[j + 1] < target) j++;
      const t = (target - cum[j]) / (cum[j + 1] - cum[j]); out.push(V.lerp(c[j], c[(j + 1) % c.length], t)); s += R.L[i] * (cum[c.length] / R.total); } return out; };
  const rest = placeNodes();
  const chestM = () => { const B = P.skel.bones.chest, r = P.skel.rest.chest; B.updateMatrixWorld(true); return B.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(-r[0], -r[1], -r[2])); };
  const W = (m, p) => { const v = new THREE.Vector3(...p).applyMatrix4(m); return [v.x, v.y, v.z]; };
  P.updaters.push((pose, f) => {
    const col = bodyCollider(P, { pad: 0.05 }); const push = (p, r) => col.push(p, r);
    clock.to(f, {
      start() { const m = chestM(); rope = R.makeRope(rest.map((p) => W(m, p))); rope.settle(150, push, 1 / 120); if (R.tassel) { const top = V.add(rope.p[0], [0, 0, -R.nodes[0].d * 0.55]); tr = R.tassel.makeRope(top); tr.pin(0, top); tr.settle(40, push); } if (R.pendant) { pr = R.pendant.makeRope(rope.p[0]); pr.pin(0, rope.p[0]); pr.settle(40, push); } },
      step(dt) { rope.step(dt, push); if (tr) { tr.pin(0, V.add(rope.p[0], [0, 0, -R.nodes[0].d * 0.55])); tr.step(dt, push); } if (pr) { pr.pin(0, rope.p[0]); pr.step(dt, push); } },
    });
    // the beads face out from the chest: the centre they look away from is inside the body
    const B = P.skel.bones.chest; const cpos = new THREE.Vector3(); B.getWorldPosition(cpos);
    R.draw(rope.p, [cpos.x, cpos.y, cpos.z]); if (tr) R.tassel.draw(tr.p); if (pr) R.pendant.draw(pr.p);
  });
  return R;
}

// ---------------------------------------------------------------- a mala held in the hand for japa (acc { kind: "mala", hand: "R", japa: 1 })
// the loop hangs over the middle finger between the thumb and the finger; with japa the thumb pulls one bead toward the palm
// every `japa` seconds (default 1.2 s, a bead a breath): the pinned beads slide along the finger and the whole loop follows
// (it swings, the hanging part rotates round). The hand takes the "japa" finger pose (index finger out) and the thumb moves
// with each bead. Pass `from`/`to` frames to hold it only then (worn mode is a separate acc entry).
import { HANDPOSE, applyHand } from "./hands.js";
export function heldMala(P, a) {
  const { M } = P, s = a.hand === "L" ? "L" : "R", type = a.type || (a.beads && a.beads < 80 ? "rudraksha54" : "rudraksha");
  const R = makeMala(type, Object.assign({ seed: P.C.seed + 5 }, a.beads ? { beads: a.beads } : {}, a.col ? { col: a.col } : {}));
  P.group.add(R.group); let rope = null, tr = null; const clock = SIMCLOCK({ fps: 30, sub: 3 }); const per = (a.japa === true ? 1.2 : a.japa || 0) * 30;
  const wp = (nm) => { const b = P.skel.bones[nm]; b.updateMatrixWorld(true); const v = new THREE.Vector3().setFromMatrixPosition(b.matrixWorld); return [v.x, v.y, v.z]; };
  const grip = (f) => { // the pinch point between the thumb tip and the middle finger, the finger axis (tip -> palm), how far the current bead has moved
    const m1 = wp("middle1" + s), m2 = wp("middle2" + s), t2 = wp("thumb2" + s), k = per ? f / per : 0, i = Math.floor(k), u = k - i;
    return { at: V.lerp(m1, t2, 0.45), ax: V.norm(V.sub(m1, m2)), i, u }; };
  const pinAt = (g) => { // node (i) sits u of a spacing past the pinch toward the palm, node (i+1) before it: the bead in the thumb moves smoothly
    const n = R.N, a0 = g.i % n, a1 = (g.i + 1) % n, Ls = R.L[a0]; return [[a1, V.add(g.at, V.mul(g.ax, (g.u - 0.5) * Ls))], [a0, V.add(g.at, V.mul(g.ax, (g.u + 0.5) * Ls))]]; };
  P.updaters.push((pose, f) => {
    const on = (a.from == null || f >= a.from) && (a.to == null || f < a.to); R.group.visible = on; if (!on) return;
    // the hand: japa fingers, the thumb flexing a little more as it pulls the bead in
    const g0 = grip(f), hp = JSON.parse(JSON.stringify(HANDPOSE.japa)); if (per) { const pull = Math.sin(g0.u * Math.PI); hp.thumb[1] += 18 * pull; hp.thumb[2] += 14 * pull; } applyHand(P.skel, s, hp);
    const col = bodyCollider(P, { pad: 0.05 }); const push = (p, r) => { let q = col.push(p, r); if (q[2] < r) q = [q[0], q[1], r]; return q; };
    clock.to(f, {
      start(ff) { const g = grip(ff); const n = R.N, tot = R.total, pts = [];
        for (let i = 0; i < n; i++) { const t = ((i - g.i + n) % n) / n, ang = t * Math.PI * 2, depth = tot / 2 * 0.6; pts.push(V.add(g.at, [Math.sin(ang) * 3, 2 * Math.sin(ang), -depth * (1 - Math.cos(ang)) / 2])); }
        rope = R.makeRope(pts); for (const [i, at] of pinAt(g)) rope.pin(i, at); rope.settle(200, push, 1 / 120);
        if (R.tassel) { const top = rope.p[0]; tr = R.tassel.makeRope(top); tr.pin(0, top); tr.settle(40, push); } },
      step(dt, ff) { const g = grip(ff); rope.pins.clear(); for (const [i, at] of pinAt(g)) rope.pin(i, at); rope.step(dt, push); if (tr) { tr.pin(0, V.add(rope.p[0], [0, 0, -R.nodes[0].d * 0.55])); tr.step(dt, push); } },
    });
    R.draw(rope.p); if (tr) R.tassel.draw(tr.p);
  });
  R.counted = (f) => (per ? Math.floor(f / per) : 0); // beads told so far
  return R;
}
