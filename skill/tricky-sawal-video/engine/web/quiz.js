// quiz.js - screen-space UI in the same flat style: question card, A-D options (always identical in look), 10-second timer,
// rules box, and the five ending cards that match the five fixed script endings / pinned comments.
// Never reveal the answer: no option is ever highlighted, enlarged, coloured differently, held longer or pointed at.
const U = Math.min(W, H) / 1080, V = AR === "9x16";
const UIC = { card: "#fffaf0", ink: "#2b2b3a", soft: "#6b6b7a", accent: "#f2c230", red: "#e0453a", blue: "#2b7bd4", green: "#2e9e5b" };
const shadowCard = (x, y, w, h, r, col, a = 1) => { g.save(); g.globalAlpha *= a; g.globalAlpha *= 0.14; rr(x, y + 10 * U, w, h, r, "#000"); g.restore(); g.save(); g.globalAlpha *= a; rr(x, y, w, h, r, col); g.restore(); };
const popIn = (f, f0, d = 10) => clamp(back(lin(f0, f0 + d, f)), 0, 1.2);
const scaleAt = (cx, cy, k, fn) => { g.save(); g.translate(cx, cy); g.scale(k, k); g.translate(-cx, -cy); fn(); g.restore(); };

// question card (top of frame). opt: { y, w, size, col, label }
function QCARD(text, f, f0, opt = {}) {
  if (f < f0) return; const k = popIn(f, f0, 12); if (k <= 0) return;
  const w = opt.w || (V ? 940 : 1500) * U, px = opt.size || (V ? 60 : 56) * U, lines = wrap(text, px, w - 80 * U), lh = px * 1.25;
  const h = lines.length * lh + 70 * U, x = (W - w) / 2, y = opt.y ?? (V ? 210 : 70) * U;
  scaleAt(W / 2, y + h / 2, k, () => { shadowCard(x, y, w, h, 34 * U, opt.col || UIC.card); if (opt.label) { rr(x + 40 * U, y - 26 * U, 230 * U, 52 * U, 26 * U, UIC.accent); textC(opt.label, x + 155 * U, y, 32 * U, UIC.ink, 800); }
    lines.forEach((ln, i) => textC(ln, W / 2, y + 38 * U + lh * (i + 0.5), px, UIC.ink, 800)); });
}
// options A-D: list of strings, starts = frame each option appears (sync each to its spoken line). opt: { y, letters }
function OPTIONS(list, f, starts, opt = {}) {
  const letters = opt.letters || ["A", "B", "C", "D"], n = list.length;
  const cols = V ? 1 : 2, gap = 26 * U, w = V ? 940 * U : 830 * U, px = (V ? 44 : 42) * U;
  const heights = list.map((t) => Math.max(110 * U, wrap(t, px, w - 160 * U).length * px * 1.22 + 46 * U));
  const rowH = Math.max(...heights); // every card the same size, whatever its text length
  const y0 = opt.y ?? (V ? 620 * U : 380 * U), x0 = (W - (cols * w + (cols - 1) * gap)) / 2;
  list.forEach((t, i) => {
    const s0 = starts[i] ?? starts[0]; if (f < s0) return; const k = popIn(f, s0, 10);
    const c = i % cols, r = Math.floor(i / cols), x = x0 + c * (w + gap), y = y0 + r * (rowH + gap);
    scaleAt(x + w / 2, y + rowH / 2, k, () => {
      shadowCard(x, y, w, rowH, 26 * U, UIC.card);
      ell(x + 66 * U, y + rowH / 2, 38 * U, 38 * U, UIC.blue); textC(letters[i], x + 66 * U, y + rowH / 2 + 2 * U, 44 * U, "#fff", 800);
      const ls = wrap(t, px, w - 160 * U), lh = px * 1.22; ls.forEach((ln, j) => textC(ln, x + 124 * U, y + rowH / 2 + (j - (ls.length - 1) / 2) * lh, px, UIC.ink, 700, "left"));
    });
  });
}
// 10-second timer (ring empties, number counts down 10 -> 1). tick SFX on each second in cues.py. opt: { x, y, r }
// default spot: 9:16 = the caption band (y 1480), free because nobody speaks during the thinking gap; 16:9 = below the option grid (y 900).
function COUNTDOWN(f, f0, secs = 10, opt = {}) {
  const t = (f - f0) / 30; if (t < 0 || t > secs + 0.3) return;
  const x = opt.x ?? W / 2, y = opt.y ?? (V ? 1480 * U : 900 * U), r = opt.r ?? 120 * U, k = popIn(f, f0, 8);
  scaleAt(x, y, k, () => {
    g.save(); g.globalAlpha = 0.16; ell(x, y + 10 * U, r + 18 * U, r + 18 * U, "#000"); g.restore();
    ell(x, y, r + 18 * U, r + 18 * U, UIC.card);
    g.save(); g.lineWidth = 20 * U; g.strokeStyle = "#e9e1cf"; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = UIC.accent; g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(1 - t / secs)); g.stroke(); g.restore();
    const n = Math.max(1, Math.ceil(secs - t)), b = 1 + 0.12 * Math.max(0, 1 - ((t % 1) / 0.25));
    scaleAt(x, y, b, () => textC(String(n), x, y + 6 * U, 120 * U, UIC.ink, 800));
  });
}
// rules box (red), lines appear at their spoken frames
function RULES(lines, f, starts, opt = {}) {
  if (f < starts[0]) return; const w = opt.w || (V ? 940 : 1300) * U, px = (V ? 42 : 40) * U, lh = px * 1.45;
  const h = lines.length * lh + 110 * U, x = (W - w) / 2, y = opt.y ?? (V ? 560 * U : 250 * U), k = popIn(f, starts[0], 12);
  scaleAt(W / 2, y + h / 2, k, () => { shadowCard(x, y, w, h, 30 * U, UIC.red); textC(opt.title || "नियम", W / 2, y + 48 * U, 48 * U, "#fff", 800);
    lines.forEach((ln, i) => { if (f < (starts[i] ?? starts[0])) return; const a = clamp((f - starts[i]) / 6); g.save(); g.globalAlpha = a; ell(x + 54 * U, y + 100 * U + lh * (i + 0.5), 7 * U, 7 * U, "#fff"); textC(ln, x + 80 * U, y + 100 * U + lh * (i + 0.5), px, "#fff", 700, "left"); g.restore(); }); });
}
// "previous answer"-free ending. n = ending number 1..5 (same as the script's ending and pinned comment).
// beats = { pin, write, honest, cta, sig } frames where those spoken lines start; sigText = the signature line as spoken.
const ICON = {
  pin: (x, y, s) => { ell(x, y - 18 * s, 16 * s, 16 * s, UIC.red); poly([[x - 6 * s, y - 6 * s], [x + 6 * s, y - 6 * s], [x, y + 22 * s]], "#8a8a96"); },
  bubble: (x, y, s, col = UIC.blue) => { rr(x - 46 * s, y - 34 * s, 92 * s, 62 * s, 18 * s, col); poly([[x - 20 * s, y + 26 * s], [x - 34 * s, y + 46 * s], [x - 2 * s, y + 26 * s]], col); [-20, 0, 20].forEach((d) => ell(x + d * s, y - 3 * s, 6 * s, 6 * s, "#fff")); },
  trap: (x, y, s) => { rrT(x - 90 * s, y - 10 * s, 180 * s, 40 * s, 8 * s, "#c48a4e"); curve(`M${x - 60 * s},${y - 10 * s} Q${x - 60 * s},${y - 80 * s} ${x + 10 * s},${y - 80 * s} L${x + 10 * s},${y - 10 * s}`, "#9aa0ab", 9 * s); poly([[x + 30 * s, y - 10 * s], [x + 84 * s, y - 10 * s], [x + 84 * s, y - 50 * s]], "#f2c230"); ell(x + 62 * s, y - 22 * s, 5 * s, 5 * s, "#d9a51c"); },
  brain: (x, y, s) => { const c = "#f29bb5"; [[-40, -10, 44], [0, -34, 46], [40, -10, 44], [-22, 22, 40], [24, 22, 40]].forEach(([dx, dy, r], i) => ell(x + dx * s, y + dy * s, r * s, r * 0.85 * s, i % 2 ? shade(c, -0.08) : c)); curve(`M${x - 50 * s},${y - 6 * s} Q${x - 20 * s},${y - 30 * s} ${x},${y - 4 * s} Q${x + 20 * s},${y + 20 * s} ${x + 50 * s},${y - 6 * s}`, "#d9708f", 6 * s); },
  board: (x, y, s) => { rrT(x - 110 * s, y - 70 * s, 220 * s, 140 * s, 18 * s, "#2f3e5c"); curve(`M${x - 70 * s},${y} L${x - 45 * s},${y + 26 * s} L${x - 10 * s},${y - 30 * s}`, UIC.green, 14 * s); stroke([[x + 30 * s, y - 26 * s], [x + 80 * s, y + 26 * s]], UIC.red, 14 * s); stroke([[x + 80 * s, y - 26 * s], [x + 30 * s, y + 26 * s]], UIC.red, 14 * s); },
  friends: (x, y, s) => { [[-60, "#2b7bd4", "#e3a77c"], [60, "#e0453a", "#c98c63"]].forEach(([dx, c, sk]) => { rrT(x + (dx - 34) * s, y - 10 * s, 68 * s, 80 * s, 24 * s, c); ell(x + dx * s, y - 44 * s, 32 * s, 32 * s, sk); ell(x + (dx - 10) * s, y - 46 * s, 4 * s, 4 * s, EYE); ell(x + (dx + 10) * s, y - 46 * s, 4 * s, 4 * s, EYE); }); curve(`M${x - 20 * s},${y - 90 * s} Q${x},${y - 120 * s} ${x + 20 * s},${y - 90 * s}`, UIC.accent, 8 * s); poly([[x + 14 * s, y - 100 * s], [x + 30 * s, y - 86 * s], [x + 10 * s, y - 82 * s]], UIC.accent); },
  pawn: (x, y, s) => { const c = "#3a3a48"; ell(x, y - 70 * s, 26 * s, 26 * s, c); polyT([[x - 20 * s, y - 46 * s], [x + 20 * s, y - 46 * s], [x + 40 * s, y + 30 * s], [x - 40 * s, y + 30 * s]], c, x); rr(x - 56 * s, y + 24 * s, 112 * s, 24 * s, 10 * s, c); },
};
const ENDING_THEME = { 1: { icon: "trap", col: "#fde7c6" }, 2: { icon: "brain", col: "#fde2ea" }, 3: { icon: "board", col: "#e3ecfb" }, 4: { icon: "friends", col: "#e2f4e6" }, 5: { icon: "pawn", col: "#ece6f7" } };
function ENDCARD(n, f, beats, sigText, opt = {}) {
  if (f < beats.pin) return; const T = ENDING_THEME[n] || ENDING_THEME[1];
  const cx = W / 2, top = opt.y ?? (V ? 250 * U : 120 * U), w = (V ? 920 : 1100) * U;
  // 1) pinned comment mock: pin, avatar dots, grey lines, then the "see more" pill with a bouncing arrow
  //    opt.next (Nepali / Facebook): instead, a "next video" card - the answer comes in the next video
  const k = popIn(f, beats.pin, 12), x = cx - w / 2, h = 300 * U;
  if (opt.next) scaleAt(cx, top + h / 2, k, () => {
    shadowCard(x, top, w, h, 30 * U, UIC.card);
    const ix = x + 120 * U, iy = top + h / 2, b = Math.sin((f - beats.pin) * 0.2) * 6 * U;
    rr(ix - 70 * U, iy - 80 * U, 140 * U, 160 * U, 18 * U, "#e3ecfb"); [-40, -5, 30].forEach((d) => rr(ix - 44 * U, iy + d * U, 88 * U, 16 * U, 8 * U, "#b9c7e3"));
    poly([[ix + 64 * U + b, iy - 34 * U], [ix + 104 * U + b, iy], [ix + 64 * U + b, iy + 34 * U]], UIC.red); rr(ix + 30 * U + b, iy - 12 * U, 40 * U, 24 * U, 6 * U, UIC.red);
    const ls = wrap(opt.nextText || "सही उत्तर अर्को video मा", 54 * U, w - 300 * U); ls.forEach((ln, i) => textC(ln, x + 270 * U, iy + (i - (ls.length - 1) / 2) * 66 * U, 54 * U, UIC.ink, 800, "left"));
  });
  else scaleAt(cx, top + h / 2, k, () => {
    shadowCard(x, top, w, h, 30 * U, UIC.card);
    ICON.pin(x + 60 * U, top + 62 * U, 1.1 * U); textC("Pinned", x + 100 * U, top + 52 * U, 34 * U, UIC.soft, 700, "left");
    ell(x + 66 * U, top + 140 * U, 30 * U, 30 * U, "#d9dbe4");
    [[0.62, 120], [0.48, 168]].forEach(([fr, yy]) => rr(x + 116 * U, top + yy * U, w * fr, 22 * U, 11 * U, "#e3e3ea"));
    const sm2 = f >= beats.pin + 14; if (sm2) { const px = x + 116 * U, py = top + 214 * U, b = Math.sin((f - beats.pin) * 0.25) * 8 * U; rr(px, py, 230 * U, 56 * U, 28 * U, UIC.blue); textC("see more", px + 115 * U, py + 29 * U, 34 * U, "#fff", 800);
      poly([[px + 270 * U + b, py + 28 * U], [px + 310 * U + b, py + 6 * U], [px + 310 * U + b, py + 50 * U]], UIC.red); rr(px + 306 * U + b, py + 18 * U, 50 * U, 20 * U, 6 * U, UIC.red); }
  });
  // 2) write-your-answer: comment bubble pops on the "comment में लिखिए" line
  if (beats.write != null && f >= beats.write) { const b = popIn(f, beats.write, 10); scaleAt(cx + w / 2 - 70 * U, top + h + 70 * U, b, () => ICON.bubble(cx + w / 2 - 70 * U, top + h + 70 * U, 1.1 * U)); }
  // 3) honestly: ✓ and ✗ side by side (both equal - they ask, they never answer)
  const hy = top + h + (V ? 210 : 150) * U;
  if (beats.honest != null && f >= beats.honest) { const b = popIn(f, beats.honest, 10); scaleAt(cx, hy, b, () => { ell(cx - 90 * U, hy, 56 * U, 56 * U, UIC.green); curve(`M${cx - 116 * U},${hy} L${cx - 96 * U},${hy + 20 * U} L${cx - 62 * U},${hy - 22 * U}`, "#fff", 12 * U); ell(cx + 90 * U, hy, 56 * U, 56 * U, UIC.red); stroke([[cx + 68 * U, hy - 22 * U], [cx + 112 * U, hy + 22 * U]], "#fff", 12 * U); stroke([[cx + 112 * U, hy - 22 * U], [cx + 68 * U, hy + 22 * U]], "#fff", 12 * U); }); }
  // 4) theme icon on the call-to-action line
  const iy = hy + (V ? 260 : 200) * U;
  if (beats.cta != null && f >= beats.cta) { const b = popIn(f, beats.cta, 12); scaleAt(cx, iy, b, () => { ell(cx, iy, 150 * U, 150 * U, T.col); ICON[T.icon](cx, iy + 10 * U, 1.15 * U); }); }
  // 5) signature line, big, word by word on its spoken line
  if (beats.sig != null && f >= beats.sig && sigText) { const px = (V ? 64 : 58) * U, ls = wrap(sigText, px, w - 40 * U), sy = iy + (V ? 260 : 210) * U; const b = popIn(f, beats.sig, 12);
    scaleAt(cx, sy, b, () => { const bh = ls.length * px * 1.3 + 50 * U; shadowCard(cx - w / 2, sy - bh / 2, w, bh, 30 * U, UIC.ink); ls.forEach((ln, i) => textC(ln, cx, sy + (i - (ls.length - 1) / 2) * px * 1.3, px, UIC.accent, 800)); }); }
}

// ---------- story mode: documentary proof card (real source screenshot, highlighted, with the source named) ----------
// Put the screenshot file in web/assets/ and call IMG("name.png") at the top level of shots.js so it loads before rendering.
const ASSET = {}, ASSET_P = [];
const IMG = (name) => { if (!ASSET[name]) { const im = new Image(); ASSET[name] = im; ASSET_P.push(new Promise((ok) => { im.onload = ok; im.onerror = () => { console.error("missing asset " + name); ok(); }; })); im.src = "assets/" + name; } return ASSET[name]; };
// PROOF(name, f, f0, { source: "BBC News, 2019", hl: [x, y, w, h] (highlight box in image pixels), y, w })
function PROOF(name, f, f0, opt = {}) {
  if (f < f0) return; const im = IMG(name); if (!im.naturalWidth) return;
  const k = popIn(f, f0, 12), w = opt.w || (V ? 900 : 1200) * U, sc = w / im.naturalWidth, h = im.naturalHeight * sc;
  const x = (W - w) / 2, y = opt.y ?? (V ? 420 * U : (H - h) / 2 - 30 * U);
  scaleAt(W / 2, y + h / 2, k, () => {
    shadowCard(x - 16 * U, y - 16 * U, w + 32 * U, h + 32 * U + 70 * U, 24 * U, UIC.card);
    g.save(); g.beginPath(); g.roundRect(x, y, w, h, 12 * U); g.clip(); g.drawImage(im, x, y, w, h); g.restore();
    if (opt.hl) { const [hx, hy, hw, hh] = opt.hl, t = clamp((f - f0 - 14) / 12); if (t > 0) { g.save(); g.globalAlpha = 0.28; rr(x + hx * sc, y + hy * sc, hw * sc * t, hh * sc, 6 * U, "#f2e230"); g.restore(); g.save(); g.strokeStyle = UIC.red; g.lineWidth = 6 * U; g.globalAlpha = t; g.strokeRect(x + hx * sc - 6 * U, y + hy * sc - 6 * U, hw * sc + 12 * U, hh * sc + 12 * U); g.restore(); } }
    if (opt.source) textC("स्रोत / Source: " + opt.source, W / 2, y + h + 40 * U, 32 * U, UIC.soft, 700);
  });
}
