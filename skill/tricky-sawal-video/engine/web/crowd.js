// crowd.js - small crowds (about 5-20 people) when the story's place needs them: a bazaar, a school assembly, a mela, a wedding,
// a bus stop, a temple, a match. Everyone is different (gender, age, body, skin, hair, clothes, hat) and moves out of step.
// CROWD(n, seed, { palette, kids: 0.15, elders: 0.15, hats: 0.25, female: 0.5 }) -> array of HUMAN defs
// crowdSlots(n, x0, x1, yBack, yFront, seed, sBack, sFront) -> [{x, y, s}] rows from back to front (smaller further back)
// crowdDraw(list, slots, f, { view: "front"|"q3"|"side"|"back", flip, react: none|clap|cheer|point|look|talk, mode, lookAt: [dx,dy], skip: [i...] })
const CROWD_PAL = ["#e0453a", "#2b7bd4", "#f2c230", "#2e9e5b", "#8e5bd1", "#e67e22", "#16a085", "#d35d8a", "#7a4a2a", "#34456a", "#c0392b", "#f4efe2"];
const SKINS = ["#f1c09a", "#e3a77c", "#d39a70", "#c98c63", "#b9774f", "#9c6342"];
function CROWD(n, seed = 1, opt = {}) {
  const r = rng(Math.floor(seed * 9973) + 7), pal = opt.palette || CROWD_PAL, pick = (a) => a[Math.floor(r() * a.length)];
  const out = [];
  for (let i = 0; i < n; i++) {
    const f = r() < (opt.female ?? 0.5), kid = r() < (opt.kids ?? 0.15), elder = !kid && r() < (opt.elders ?? 0.15);
    const body = kid ? "" : pick(["", "", "", "fat", "thin", "tall", "short"]);
    const hairF = ["ponytail", "bun", "long", "bob", "braid", "curly"], hairM = ["short", "side", "spiky", "curly", "buzz", "baldside"];
    const top = f ? pick(["dress", "kurta", "sweater", "shirt", "jacket"]) : pick(["shirt", "jacket", "vest", "kurta", "sweater"]);
    const hat = !kid && r() < (opt.hats ?? 0.25) ? (f ? pick(["scarf", "strawhat", "beanie"]) : pick(["dhaka", "cap", "dhaka", "beanie", "strawhat", "turban"])) : "none";
    out.push(HUMAN({ id: `crowd${seed}_${i}`, seed: seed * 31 + i * 7.7, gender: f ? "f" : "m", kid, elder, body, skin: pick(SKINS),
      hair: { style: f ? pick(hairF) : elder && r() < 0.5 ? "baldside" : pick(hairM), col: elder ? "#d8d4cc" : pick(["#2a1d17", "#2a1d17", "#3b2a20", "#4a3020"]) },
      top: { kind: top, col: pick(pal), inner: "#f4efe2", sleeve: r() < 0.3 ? "short" : undefined, dupatta: f && !kid && r() < 0.3 ? pick(pal) : undefined },
      bottom: { kind: f && r() < 0.5 ? "skirt" : "pants", col: pick(["#34456a", "#2f3e5c", "#5a4a3a", "#3a3a48", pick(pal)]) },
      hat: { kind: hat, col: pick(pal), col2: "#f4efe2" }, beard: !f && !kid && r() < 0.3 ? pick(["mustache", "beard", "full"]) : undefined, glasses: elder && r() < 0.5 }));
  }
  return out;
}
function crowdSlots(n, x0, x1, yBack, yFront, seed = 1, sBack = 0.7, sFront = 1.1) {
  const r = rng(Math.floor(seed * 7919) + 3), rows = Math.max(1, Math.round(Math.sqrt(n / 2.5))), per = Math.ceil(n / rows), out = [];
  for (let k = 0; k < rows; k++) { const t = rows === 1 ? 1 : k / (rows - 1), y = L(yBack, yFront, t), s = L(sBack, sFront, t);
    for (let j = 0; j < per && out.length < n; j++) { const span = (x1 - x0) / per; out.push({ x: x0 + span * (j + 0.5) + (r() - 0.5) * span * 0.5 + (k % 2) * span * 0.35, y: y + (r() - 0.5) * 20, s: s * (0.95 + r() * 0.1) }); } }
  return out;
}
const REACT = {
  clap: (f, i) => { const c = Math.abs(Math.sin(f * 0.5 + i)); return { armL: -8, armR: 8, foreL: -L(28, 42, c), foreR: L(28, 42, c) }; },
  cheer: (f, i) => { const w = Math.sin(f * 0.3 + i) * 10; return { armL: 150 + w, armR: -150 - w, foreL: -18, foreR: 18 }; },
  point: (f, i) => ({ armR: -95 + Math.sin(f * 0.1 + i) * 4, foreR: -4 }),
  wave: (f, i) => ({ armR: -100, foreR: -85 + Math.sin(f * 0.4 + i) * 24 }),
};
function crowdDraw(list, slots, f, opt = {}) {
  const order = slots.map((sl, i) => [sl, i]).sort((a, b) => a[0].y - b[0].y);
  for (const [sl, i] of order) {
    if (opt.skip && opt.skip.includes(i)) continue;
    const C = list[i % list.length], view = opt.view || "front", rx = opt.react && REACT[opt.react] ? REACT[opt.react](f + i * 5, i) : null;
    shadowAt(sl.x, sl.y, (C.w || 120) * 0.45 * sl.s);
    act(C, view, { x: sl.x, y: sl.y, s: sl.s, f: f + i * 13, flip: opt.flip ?? (view !== "front" && view !== "back" && i % 3 === 0), mode: opt.mode || "idle",
      talk: opt.react === "talk" ? Math.max(0, Math.sin(f * 0.6 + i * 2)) * 0.8 : 0, look: opt.lookAt || [Math.sin(i) * 0.6, 0],
      expr: opt.react === "cheer" || opt.react === "clap" ? "grin" : opt.expr, pose: rx || undefined });
  }
}
