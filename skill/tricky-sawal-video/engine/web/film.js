// film.js - film-style shots: every shot has its own camera (keys in shot-relative frames), background blur (depth of field),
// sharp actors, an optional blurred foreground (OTS shoulder), and a screen-space UI layer (question cards, timer, ending).
// SHOT({ a, b, cam: [{f:0, x, y, z}], bg(f,t), act(f,t), fg(f,t), ui(f,t), dof: px, fgBlur: px, drift: 1, push: 0.0006, wind: 0..1, windDir: +1|-1,
//        still: false, kicks: [t], dissolve: frames, name })
const SHOTS = [];
const SHOT = (s) => { SHOTS.push(s); return s; };
const buf = (() => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; })();
const bx = buf.getContext("2d");
const buf2 = (() => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; })();

function camAt(s, t) {
  const c = keys(s.cam || [{ f: 0, x: W / 2, y: H / 2, z: 1 }], t);
  let x = c.x, y = c.y, z = c.z ?? 1;
  if (!s.still) { const d = s.drift ?? 1; x += Math.sin(t * 0.031 + s.a) * 4 * d; y += Math.cos(t * 0.027 + s.a) * 3 * d; z *= 1 + (s.push ?? 0.0006) * t; }
  for (const k of s.kicks || []) { const u = t - k; if (u >= 0 && u < 12) z *= 1 + 0.045 * Math.sin((u / 12) * Math.PI) * (1 - u / 12); }
  return { x, y, z };
}
function layer(ctx, s, cam, fn, f, t, blur) {
  const target = blur > 0.3 ? bx : g;
  if (blur > 0.3) { bx.setTransform(1, 0, 0, 1, 0, 0); bx.clearRect(0, 0, W, H); }
  const keep = g; // drawing helpers use the global g; point it at the buffer while drawing a blurred layer
  if (target === bx) { g = bx; g.lineJoin = "round"; g.lineCap = "round"; }
  target.setTransform(cam.z, 0, 0, cam.z, W / 2 - cam.x * cam.z, H / 2 - cam.y * cam.z);
  fn(f, t);
  if (target === bx) { g = keep; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.filter = `blur(${blur}px)`; g.drawImage(buf, 0, 0); g.filter = "none"; g.restore(); }
}

function drawShot(s, f) {
  const t = f - s.a;
  if (s.render) { WIND.s = s.wind || 0; s.render(f); g.setTransform(1, 0, 0, 1, 0, 0); if (s.ui) s.ui(f, t); if (UI_ALWAYS) UI_ALWAYS(f); return; } // SHOT3 (3D world through a real camera)
  const cam = camAt(s, t);
  WIND.s = s.wind || 0; WIND.dir = s.windDir || 1; // wind only in shots that ask for it
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = s.clear || "#000"; g.fillRect(0, 0, W, H);
  if (s.bg) layer(g, s, cam, s.bg, f, t, s.dof || 0);
  if (s.act) layer(g, s, cam, s.act, f, t, 0);
  if (s.fg) layer(g, s, cam, s.fg, f, t, s.fgBlur ?? 10);
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (s.ui) s.ui(f, t);
  if (UI_ALWAYS) UI_ALWAYS(f);
}
let UI_ALWAYS = null; // e.g. a running question card that stays over several shots

window.renderFrame = (f) => {
  const s = SHOTS.find((x) => f >= x.a && f <= x.b); if (!s) throw new Error("no shot at frame " + f);
  if (s.dissolve && f - s.a < s.dissolve) {
    const prev = SHOTS.find((x) => x.b === s.a - 1);
    if (prev) { drawShot(prev, Math.min(prev.b, f)); const c2 = buf2.getContext("2d"); c2.setTransform(1, 0, 0, 1, 0, 0); c2.drawImage(cv, 0, 0); drawShot(s, f); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1 - sm((f - s.a) / s.dissolve); g.drawImage(buf2, 0, 0); g.restore(); return cv.toDataURL("image/jpeg", 0.93); }
  }
  drawShot(s, f);
  return cv.toDataURL("image/jpeg", 0.93);
};

// readiness: fonts loaded + shot list checked (no gaps / overlaps up to TOTAL)
window.addEventListener("load", async () => {
  try { await Promise.all([document.fonts.load(`800 40px 'Baloo 2'`, "अआ Ab"), document.fonts.load(`600 40px 'Baloo 2'`, "अआ Ab")]); } catch (e) { console.error("font load", e); }
  if (typeof ASSET_P !== "undefined") await Promise.all(ASSET_P); // story-mode proof screenshots
  if (typeof TOTAL !== "undefined") {
    SHOTS.sort((a, b) => a.a - b.a); let want = 0;
    for (const s of SHOTS) { if (s.a !== want) console.error(`shot gap/overlap at ${want} (next shot starts ${s.a})`); want = s.b + 1; }
    if (want !== TOTAL) console.error(`shots end at ${want - 1}, TOTAL is ${TOTAL}`);
  }
  window.ready = true;
});
