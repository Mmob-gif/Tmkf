// fabric.js - CLOTH PATTERNS: woven checks (gamchha / lungi), tartan plaid (school skirts), stripes and pinstripes,
// polka dots, the small diamond print of a hospital patient gown, floral prints (kurta, saree, frock), dhaka weave
// (Nepali topi / shawl), knit ribs, denim twill, paisley. Each is a small tiling canvas texture used as the colour map
// of a toon material; garments get texture coordinates measured in centimetres on the body (cylindrical round the torso,
// along / around a sleeve or trouser leg), so a 6 cm check stays a 6 cm check on every garment and every person.
//
//   g.print: "check" | "plaid" | "stripe" | "pinstripe" | "dots" | "diamond" | "floral" | "dhaka" | "knit" | "denim" | "paisley"
//   g.col (ground colour), g.col2 (pattern colour), g.col3 (third colour), g.tile (cm per repeat)
import * as THREE from "three";
import { canvasTex, toon } from "../core/mat.js";
import { shade, rng } from "../core/util.js";

const TEX = new Map();
export const PRINTS = ["check", "plaid", "stripe", "pinstripe", "dots", "diamond", "floral", "dhaka", "knit", "denim", "paisley"];
export const PRINT_TILE = { check: 7, plaid: 12, stripe: 4, pinstripe: 2.5, dots: 3, diamond: 3, floral: 9, dhaka: 6, knit: 1.2, denim: 2, paisley: 10 };
export function fabricTex(kind, col, col2, col3) {
  const key = [kind, col, col2, col3].join("|"); if (TEX.has(key)) return TEX.get(key);
  const c2 = col2 || shade(col, -0.35), c3 = col3 || shade(col, 0.25), N = 128;
  const t = canvasTex(N, N, (x, w, h) => {
    x.fillStyle = col; x.fillRect(0, 0, w, h); const R = rng(7);
    if (kind === "check") { x.fillStyle = c2; x.globalAlpha = 0.85; x.fillRect(0, 0, w / 2, h / 2); x.fillRect(w / 2, h / 2, w / 2, h / 2); x.globalAlpha = 0.45; x.fillRect(0, h / 2, w / 2, h / 2);
      x.globalAlpha = 1; x.fillStyle = c3; for (const p of [0.25, 0.75]) { x.fillRect(p * w - 1.5, 0, 3, h); x.fillRect(0, p * h - 1.5, w, 3); } }
    else if (kind === "plaid") { const band = (pos, wd, cc, a) => { x.globalAlpha = a; x.fillStyle = cc; x.fillRect(pos * w, 0, wd * w, h); x.fillRect(0, pos * h, w, wd * h); };
      band(0, 0.32, c2, 0.55); band(0.5, 0.12, c2, 0.45); band(0.42, 0.03, c3, 0.9); band(0.82, 0.02, c3, 0.9); x.globalAlpha = 1; }
    else if (kind === "stripe") { x.fillStyle = c2; x.fillRect(0, 0, w * 0.5, h); x.fillStyle = c3; x.fillRect(w * 0.5, 0, 3, h); }
    else if (kind === "pinstripe") { x.fillStyle = c2; x.fillRect(w / 2 - 1, 0, 2, h); }
    else if (kind === "dots") { x.fillStyle = c2; for (const [a, b] of [[0.25, 0.25], [0.75, 0.75]]) { x.beginPath(); x.arc(a * w, b * h, w * 0.11, 0, 7); x.fill(); } }
    else if (kind === "diamond") { x.strokeStyle = c2; x.lineWidth = 5; x.beginPath(); x.moveTo(w / 2, 6); x.lineTo(w - 6, h / 2); x.lineTo(w / 2, h - 6); x.lineTo(6, h / 2); x.closePath(); x.stroke();
      x.fillStyle = c3; x.beginPath(); x.arc(w / 2, h / 2, 6, 0, 7); x.fill(); }
    else if (kind === "floral") { for (const [a, b, s] of [[0.25, 0.3, 1], [0.75, 0.8, 0.8], [0.7, 0.25, 0.55], [0.2, 0.8, 0.6]]) { const cx = a * w, cy = b * h, r = 13 * s;
        x.fillStyle = c2; for (let k = 0; k < 5; k++) { const an = (k / 5) * Math.PI * 2; x.beginPath(); x.ellipse(cx + Math.cos(an) * r * 0.75, cy + Math.sin(an) * r * 0.75, r * 0.55, r * 0.35, an, 0, 7); x.fill(); }
        x.fillStyle = c3; x.beginPath(); x.arc(cx, cy, r * 0.32, 0, 7); x.fill(); x.strokeStyle = shade(c2, -0.3); x.lineWidth = 3; x.beginPath(); x.moveTo(cx + r, cy + r * 0.4); x.quadraticCurveTo(cx + r * 1.6, cy + r * 1.2, cx + r * 2.1, cy + r * 0.9); x.stroke(); } }
    else if (kind === "dhaka") { const cs = [c2, c3, "#d23a3a", "#f2c230", "#2f8f4a", "#ffffff"]; const s = w / 8;
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const k = (i * 3 + j * 5) % 6; if ((i + j) % 2) continue; x.fillStyle = cs[k]; x.beginPath(); x.moveTo(i * s + s / 2, j * s); x.lineTo(i * s + s, j * s + s / 2); x.lineTo(i * s + s / 2, j * s + s); x.lineTo(i * s, j * s + s / 2); x.fill(); } }
    else if (kind === "knit") { x.fillStyle = shade(col, -0.12); for (let i = 0; i < 4; i++) x.fillRect(i * (w / 4), 0, w / 10, h); }
    else if (kind === "denim") { x.strokeStyle = shade(col, 0.12); x.lineWidth = 3; for (let i = -h; i < w; i += 10) { x.beginPath(); x.moveTo(i, h); x.lineTo(i + h, 0); x.stroke(); }
      for (let i = 0; i < 300; i++) { x.fillStyle = R() < 0.5 ? shade(col, 0.18) : shade(col, -0.12); x.fillRect(R() * w, R() * h, 2, 2); } }
    else if (kind === "paisley") { x.fillStyle = c2; for (const [a, b, r] of [[0.3, 0.35, 1], [0.78, 0.82, 0.8]]) { const cx = a * w, cy = b * h, s = 22 * r;
        x.beginPath(); x.moveTo(cx, cy - s); x.bezierCurveTo(cx + s, cy - s * 0.6, cx + s * 0.9, cy + s * 0.8, cx, cy + s * 0.7); x.bezierCurveTo(cx - s * 0.9, cy + s * 0.6, cx - s * 0.5, cy - s * 0.2, cx, cy - s); x.fill();
        x.fillStyle = c3; x.beginPath(); x.arc(cx + s * 0.05, cy + s * 0.25, s * 0.25, 0, 7); x.fill(); x.fillStyle = c2; } }
  }, { repeat: [1, 1] });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; TEX.set(key, t); return t;
}
// a toon material for garment g (plain colour when g has no print)
export function fabricMat(g, col, o = {}) {
  if (!g.print) return toon(col, Object.assign({ side: "double" }, o));
  const m = toon("#ffffff", Object.assign({ side: "double", map: fabricTex(g.print, col, g.col2, g.col3) }, o)); m.userData.tile = g.tile || PRINT_TILE[g.print] || 6; return m;
}
// texture coordinates in cm on the body: cylindrical round the body axis (torso pieces, skirts), rescaled tube coords (limbs)
export function bodyUV(geo, tile, R0 = 15) {
  const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); uv[i * 2] = (Math.atan2(x, y) * R0) / tile; uv[i * 2 + 1] = z / tile; }
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); return geo;
}
export function limbUV(geo, tile, len, circ) {
  const a = geo.attributes.uv; if (!a) return bodyUV(geo, tile);
  for (let i = 0; i < a.count; i++) a.setXY(i, (a.getY(i) * circ) / tile, (a.getX(i) * len) / tile); a.needsUpdate = true; return geo;
}
