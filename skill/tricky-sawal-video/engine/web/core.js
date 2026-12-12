// core.js - Tricky Sawal flat style: no outlines, two-tone shapes (light left, dark right), dot eyes, rosy cheeks, soft ground shadows.
// config.js (per project) sets ASPECT = "9x16" | "16x9" before this file.
const AR = typeof ASPECT !== "undefined" ? ASPECT : "9x16";
const W = AR === "16x9" ? 1920 : 1080, H = AR === "16x9" ? 1080 : 1920;
const cv = document.getElementById("c"); cv.width = W; cv.height = H;
let g = cv.getContext("2d"); // `let`: film.js points it at an offscreen buffer while drawing blurred layers
g.lineJoin = "round"; g.lineCap = "round";
const FONT = "'Baloo 2', 'Noto Sans Devanagari', 'Noto Sans', sans-serif";

// ---------- math ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lin = (a, b, x) => clamp((x - a) / (b - a));
const L = (a, b, t) => a + (b - a) * t;
const sm = (t) => t * t * (3 - 2 * t);
const eio = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const eOut = (t) => 1 - (1 - t) ** 3;
const back = (t) => { const u = t - 1; return 1 + u * u * (2.7 * u + 1.7); };
const hash = (k) => { const x = Math.sin(k * 91.7 + 13.1) * 43758.5453; return x - Math.floor(x); };
const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const D2R = Math.PI / 180;
// keyframes: [{f, x, y, z, ...}] -> interpolated object (smooth in-out by default, per-key e: easing)
const keys = (ks, f) => {
  if (f <= ks[0].f) return ks[0];
  for (let i = 0; i < ks.length - 1; i++) { const a = ks[i], b = ks[i + 1];
    if (f <= b.f) { const e = (b.e || eio)(lin(a.f, b.f, f)); const o = {}; for (const k in a) if (k !== "f" && k !== "e") o[k] = typeof a[k] === "number" ? L(a[k], b[k] ?? a[k], e) : a[k]; return o; } }
  return ks[ks.length - 1];
};
// natural blinks: 4-frame blink every 1-3 s, seeded per character
const blinkAt = (f, seed) => { let t = Math.floor(hash(seed) * 30); for (let i = 0; i < 400 && t <= f + 4; i++) { const d = f - t; if (d >= 0 && d < 4) return d < 2 ? 1 : 0.6; t += 30 + Math.floor(hash(seed * 7 + i) * 60); } return 0; };

// ---------- colour ----------
const hex2 = (h) => { h = h.replace("#", ""); if (h.length === 3) h = h.split("").map((c) => c + c).join(""); return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)); };
const rgb = (a) => "#" + a.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
// shade(col, k): k < 0 darker (towards a deep warm shadow), k > 0 lighter (towards white)
const shade = (c, k) => { const a = hex2(c); return rgb(k < 0 ? a.map((v, i) => v * (1 + k) + [40, 20, 60][i] * -k * 0.25) : a.map((v) => v + (255 - v) * k)); };
const mixc = (c1, c2, t) => { const a = hex2(c1), b = hex2(c2); return rgb(a.map((v, i) => L(v, b[i], t))); };
const DK = -0.16; // standard dark-side amount

// ---------- flat primitives (no outlines) ----------
const fillP = (p, col, a = 1) => { g.save(); g.globalAlpha *= a; g.fillStyle = col; g.fill(p); g.restore(); };
const P = {
  ell: (x, y, rx, ry, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, Math.PI * 2); return p; },
  rr: (x, y, w, h, r) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; },
  poly: (pts) => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; },
  svg: (d) => new Path2D(d),
};
// two-tone fill: whole shape light, the part right of sx dark (the style's left-lit look). k = dark amount.
// When a creature is drawn mirrored (FLIP.on), the dark side moves to the local left so light still comes from screen-left.
const FLIP = { on: false };
const tone = (p, col, sx, k = DK, box = [-4000, -4000, 8000, 8000]) => {
  fillP(p, col);
  g.save(); g.clip(p); g.fillStyle = shade(col, k);
  if (FLIP.on) g.fillRect(box[0], box[1], sx - box[0], box[3]); else g.fillRect(sx, box[1], box[0] + box[2] - sx, box[3]);
  g.restore();
};
// layerClip(clipPath, box, fn): draw fn() on a scratch layer, then stamp it through clipPath in one go.
// A clipped two-tone shape drawn straight onto the canvas leaks a faint light line along the clip edge (the light and dark fills
// each blend the edge pixel); stamping a finished layer blends it once, so body pieces join with no visible seam.
// box = [x0, y0, x1, y1] in local units that surely holds the drawing (keeps the scratch work small).
const LAYER = { c: null, x: null };
function layerClip(clipPath, box, fn) {
  const main = g, M = main.getTransform(), W = main.canvas.width, H = main.canvas.height;
  if (!LAYER.c || LAYER.c.width !== W || LAYER.c.height !== H) { LAYER.c = document.createElement("canvas"); LAYER.c.width = W; LAYER.c.height = H; LAYER.x = LAYER.c.getContext("2d"); }
  const xs = [], ys = []; for (const [px, py] of [[box[0], box[1]], [box[2], box[1]], [box[0], box[3]], [box[2], box[3]]]) { const q = M.transformPoint(new DOMPoint(px, py)); xs.push(q.x); ys.push(q.y); }
  const x0 = Math.max(0, Math.floor(Math.min(...xs)) - 2), y0 = Math.max(0, Math.floor(Math.min(...ys)) - 2), x1 = Math.min(W, Math.ceil(Math.max(...xs)) + 2), y1 = Math.min(H, Math.ceil(Math.max(...ys)) + 2);
  if (x1 <= x0 || y1 <= y0) return;
  const o = LAYER.x; o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(x0, y0, x1 - x0, y1 - y0); o.setTransform(M); o.lineJoin = "round"; o.lineCap = "round"; o.globalAlpha = 1;
  g = o; try { fn(); } finally { g = main; }
  main.save(); main.clip(clipPath); main.setTransform(1, 0, 0, 1, 0, 0); main.drawImage(LAYER.c, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); main.restore();
}
const ell = (x, y, rx, ry, col, rot = 0) => fillP(P.ell(x, y, rx, ry, rot), col);
const ellT = (x, y, rx, ry, col, k = DK) => tone(P.ell(x, y, rx, ry), col, x, k);
const rr = (x, y, w, h, r, col) => fillP(P.rr(x, y, w, h, r), col);
const rrT = (x, y, w, h, r, col, k = DK) => tone(P.rr(x, y, w, h, r), col, x + w / 2, k);
const poly = (pts, col) => fillP(P.poly(pts), col);
const polyT = (pts, col, sx, k = DK) => tone(P.poly(pts), col, sx, k);
const stroke = (pts, col, w, a = 1) => { g.save(); g.globalAlpha *= a; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.strokeStyle = col; g.lineWidth = w; g.stroke(); g.restore(); };
const curve = (d, col, w, a = 1) => { g.save(); g.globalAlpha *= a; g.strokeStyle = col; g.lineWidth = w; g.stroke(new Path2D(d)); g.restore(); };
const shadowAt = (x, y, rx, a = 0.15) => { g.save(); g.globalAlpha *= a; g.fillStyle = "#000"; g.fill(P.ell(x, y, rx, rx * 0.15)); g.restore(); };
const glowC = (x, y, r, col = "255,230,140", a = 0.35) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
const vgrad = (x, y, w, h, stops) => { const gr = g.createLinearGradient(0, y, 0, y + h); stops.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(x, y, w, h); };

// ---------- face parts (shared by every living thing) ----------
// o = channel state from act(): {blink 0..1, mouth 0..1, look:[dx,dy], expr, brow}
const EYE = "#2a1d17";
const eye = (o, x, y, r = 4.8) => {
  const lx = (o.look ? o.look[0] : 0) * r * 0.45, ly = (o.look ? o.look[1] : 0) * r * 0.45;
  if (o.blink > 0.5) { curve(`M${x - r * 1.1},${y} Q${x},${y + r * 0.9} ${x + r * 1.1},${y}`, EYE, r * 0.5); return; }
  const sq = o.blink > 0 ? 0.45 : 1;
  ell(x + lx, y + ly, r, r * sq, EYE); if (sq === 1) ell(x + lx + r * 0.33, y + ly - r * 0.33, r * 0.32, r * 0.32, "#fff");
};
const cheek = (x, y, r = 6, col = "#f07c7c") => { g.save(); g.globalAlpha *= 0.5; ell(x, y, r, r, col); g.restore(); };
const brow = (o, x, y, w = 7, tilt = 0, col = EYE) => { const b = (o.brow || 0) * -4; curve(`M${x - w},${y + b + tilt} Q${x},${y + b - 4} ${x + w},${y + b - tilt}`, col, 2.5); };
// mouth: talking opens with o.mouth; otherwise expression
const mouth = (o, x, y, w = 8, lip = "#7a3b2a", inner = "#6b2420") => {
  const m = o.mouth || 0, e = o.expr || "smile";
  if (m > 0.08) { ell(x, y + 1, w * (0.7 + 0.2 * m), w * 0.25 + w * 0.65 * m, inner); ell(x, y + 1 + w * 0.45 * m, w * 0.45, w * 0.22 * m, "#e86d6d"); return; }
  if (e === "o") { ell(x, y + 2, w * 0.42, w * 0.55, inner); return; }
  if (e === "flat") { stroke([[x - w * 0.7, y + 2], [x + w * 0.7, y + 2]], lip, 2.6); return; }
  if (e === "worried") { curve(`M${x - w},${y + 4} Q${x},${y - 3} ${x + w},${y + 4}`, lip, 2.6); return; }
  if (e === "grin") { g.save(); const p = new Path2D(`M${x - w * 1.1},${y - 1} Q${x},${y + w * 1.2} ${x + w * 1.1},${y - 1} Z`); fillP(p, inner); g.restore(); return; }
  curve(`M${x - w},${y - 1} Q${x},${y + w * 0.9} ${x + w},${y - 1}`, lip, 2.6);
};

// ---------- text (canvas) ----------
const fontPx = (px, wt = 800) => `${wt} ${px}px ${FONT}`;
// wrap text to width; returns lines
const wrap = (txt, px, maxW, wt = 800) => { g.font = fontPx(px, wt); const out = []; txt.split("\n").forEach((para) => { let cur = ""; para.split(" ").forEach((w) => { const t = cur ? cur + " " + w : w; if (g.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; }); out.push(cur); }); return out; };
const textC = (txt, x, y, px, col, wt = 800, align = "center") => { g.font = fontPx(px, wt); g.textAlign = align; g.textBaseline = "middle"; g.fillStyle = col; g.fillText(txt, x, y); };

// ---------- wind + flutter (hair, scarves, capes, dupatta, flags) ----------
// WIND.s = 0..1 strength, WIND.dir = +1 blows towards screen-right, -1 towards screen-left. Set per shot: SHOT({ wind: 0.7, windDir: -1 }).
// Use wind ONLY when the script or the place calls for it (a windy hilltop, a storm, a fan, a moving vehicle, running fast).
// Without wind, strands still sway a little and trail behind a walking/running character.
const WIND = { s: 0, dir: 1 };
// flutter strip: a chain hanging from (x, y), length len, width w0 at the root tapering to w1, base angle (rad, PI/2 = straight down).
// o = act() state (mode tells walk/run lag). Deterministic per frame, so frames can render in any order or in parallel.
function flutter(o, x, y, len, w0, w1, col, seed = 1, base = Math.PI / 2, n = 8, grav = 1) { // grav: how freely it falls when the body tilts (hair 1, stiff cape 0.35)
  const f = o.f || 0, wdir = WIND.dir * (FLIP.on ? -1 : 1), s = WIND.s;
  const run = o.mode === "run" ? 1 : o.mode === "walk" ? 0.5 : o.mode === "fly" ? 1 : 0;
  const tW = wdir > 0 ? 0 : Math.PI, tB = Math.PI; // wind target angle, "behind" (local -x) angle
  const pts = [[x, y]]; let px = x, py = y; const seg = len / n;
  for (let i = 1; i <= n; i++) {
    const k = i / n;
    let a = base - (o.rot || 0) * grav * (0.35 + 0.6 * k); // gravity: the root follows the body, the tip falls toward the ground
    a += (tW - base) * Math.min(0.85, s * 0.9) * (0.35 + 0.65 * k);          // wind lifts it toward the wind direction
    a += (tB - base) * run * 0.45 * k;                                         // trails behind a moving character
    a += Math.sin(f * (0.12 + 0.3 * s + 0.15 * run) - i * 0.85 + seed * 3.1) * (0.05 + 0.4 * s + 0.12 * run) * k; // travelling wave
    px += Math.cos(a) * seg; py += Math.sin(a) * seg; pts.push([px, py]);
  }
  const L2 = [], R2 = [];
  pts.forEach(([qx, qy], i) => { const [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[Math.min(n, i + 1)]; let nx = -(by - ay), ny = bx - ax; const m = Math.hypot(nx, ny) || 1; nx /= m; ny /= m; const w = L(w0, w1, i / n) / 2; L2.push([qx + nx * w, qy + ny * w]); R2.push([qx - nx * w, qy - ny * w]); });
  const p = new Path2D(); L2.forEach(([a, b], i) => (i ? p.lineTo(a, b) : p.moveTo(a, b))); R2.reverse().forEach(([a, b]) => p.lineTo(a, b)); p.closePath();
  fillP(p, col);
  return pts[pts.length - 1];
}

// ---------- hands with real fingers ----------
// handDraw(x, y, w, col, pose, ts): palm centre (x, y) in arm space (the arm hangs along +y), w = arm width,
// ts = thumb side (+1 / -1 along x). Poses: relax (fingers together, slightly curled), open (fingers straight), spread (fingers fanned,
// for waving / "stop"), fist, grip (closed around something held), point (index finger out), thumbsup.
function handDraw(x, y, w, col, pose = "relax", ts = 1) {
  const pw = w * 1.08, ph = w * 0.82, fw = w * 0.27, dk = shade(col, -0.13), top = y - ph * 0.55;
  const fx = (i) => x - pw / 2 + pw * (0.15 + i * 0.233);
  const finger = (bx, by, len, ang, c) => { g.save(); g.translate(bx, by); g.rotate(ang * D2R); rr(-fw / 2, -fw * 0.3, fw, len + fw * 0.3, fw / 2, c); g.restore(); };
  const thumbAt = (ang, len) => finger(x + ts * pw * 0.42, top + ph * 0.35, len, -ts * ang, dk);
  if (pose === "fist" || pose === "grip" || pose === "point" || pose === "thumbsup") {
    if (pose !== "thumbsup") thumbAt(pose === "grip" ? 25 : 55, w * 0.42);
    rr(x - pw / 2, top, pw, ph, pw * 0.38, col);
    for (let i = 0; i < 4; i++) { const isIdx = pose === "point" && i === (ts > 0 ? 3 : 0); if (!isIdx) ell(fx(i), top + ph * 0.92, fw * 0.62, fw * 0.58, i % 2 ? dk : col); }
    if (pose === "point") finger(fx(ts > 0 ? 3 : 0), top + ph * 0.8, w * 0.95, 0, col);
    if (pose === "thumbsup") finger(x + ts * pw * 0.4, top + ph * 0.35, w * 0.62, 180 + ts * 12, col);
    return;
  }
  const len = w * (pose === "relax" ? 0.62 : 0.85), spread = pose === "spread" ? 14 : pose === "open" ? 4 : 2;
  thumbAt(pose === "spread" ? 60 : pose === "open" ? 38 : 22, w * 0.5);
  for (let i = 0; i < 4; i++) finger(fx(i), top + ph * 0.82, len * (i === 0 || i === 3 ? 0.86 : 1), -(i - 1.5) * spread, i % 2 ? dk : col);
  rr(x - pw / 2, top, pw, ph, pw * 0.38, col);
}
