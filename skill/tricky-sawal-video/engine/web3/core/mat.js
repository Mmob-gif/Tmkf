// mat.js - the flat 2D cartoon look on real 3D: toon materials (two tones: lit / shade with a crisp terminator),
// glass that reads as glass (tint + streak highlights, see-through), unlit sign / screen / lamp materials, canvas textures.
import * as THREE from "three";
import { shade } from "./util.js";

// named real-world material colours (objects use these so a kit looks consistent)
export const MAT = {
  // building
  brick: "#b0573f", cement: "#b9b3a8", plaster: "#e6dccb", plasterDirty: "#cfc3ad", whitewash: "#efeae0", tin: "#8f9aa3", tinRust: "#9a6a4a",
  mud: "#a57a52", thatch: "#c9a35b", tile: "#b5523b", stoneWall: "#8f887c", concrete: "#a9a59c", marble: "#ece8e0",
  // ground
  asphalt: "#3e4148", asphaltOld: "#4a4b4f", dirt: "#9a7a52", dust: "#b5976a", sand: "#d8c08e", grass: "#6f9a45", grassDry: "#a89a55", mudDark: "#6b5036",
  // nature
  leaf: "#4f8a3a", leafDark: "#3b6e2c", leafLight: "#77a64a", bark: "#6a4a32", rock: "#8d8a83", rockDark: "#6f6c66", water: "#5aa0c8",
  // furniture / props
  wood: "#a0703f", woodDark: "#6e4526", woodLight: "#c99a62", ply: "#d2b183", steel: "#a9b0b7", chrome: "#d8dde2", blackPlastic: "#25272b",
  plastic: "#e8e4da", rubber: "#222326", fabric: "#7d8fa8", rope: "#c8ad7a", paper: "#f4f1e8", cardboard: "#b98c57", glassTint: "#bfe3ee",
  red: "#c8312b", yellow: "#f2c230", orange: "#e87f2b", blue: "#2f6db3", green: "#3f8f4a", white: "#f5f2ea", black: "#2b2b30",
};

let GRAD = null;
function gradMap() {
  if (GRAD) return GRAD;
  const d = new Uint8Array([0, 255]); GRAD = new THREE.DataTexture(d, 2, 1, THREE.RedFormat); GRAD.minFilter = GRAD.magFilter = THREE.NearestFilter; GRAD.needsUpdate = true; return GRAD;
}
const CACHE = new Map();
// toon(colour, opts) - the standard material. opts: { side: "double", opacity, emissive, flat, map, noShadow }
export function toon(col, o = {}) {
  const key = "t" + col + JSON.stringify(o, (k, v) => (k === "map" ? (v && v.uuid) : v));
  if (CACHE.has(key)) return CACHE.get(key);
  const m = new THREE.MeshToonMaterial({ color: new THREE.Color(col), gradientMap: gradMap() });
  if (o.side === "double") m.side = THREE.DoubleSide;
  if (o.opacity != null && o.opacity < 1) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = !!o.depthWrite; }
  if (o.emissive) { m.emissive = new THREE.Color(o.emissive); m.emissiveIntensity = o.ei ?? 1; }
  if (o.flat) m.flatShading = true;
  if (o.map) { m.map = o.map; }
  if (o.polyOffset) { m.polygonOffset = true; m.polygonOffsetFactor = -o.polyOffset; m.polygonOffsetUnits = -o.polyOffset; }
  CACHE.set(key, m); return m;
}
// unlit (signs, screens, bulbs, sky): keeps its colour whatever the light
export function unlit(col, o = {}) {
  const key = "u" + col + JSON.stringify(o, (k, v) => (k === "map" ? (v && v.uuid) : v));
  if (CACHE.has(key)) return CACHE.get(key);
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(col) });
  if (o.map) m.map = o.map; if (o.side === "double") m.side = THREE.DoubleSide;
  if (o.opacity != null && o.opacity < 1) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = false; }
  if (o.fog === false) m.fog = false; if (o.additive) { m.blending = THREE.AdditiveBlending; m.transparent = true; m.depthWrite = false; }
  CACHE.set(key, m); return m;
}
// glass: see-through tint with two diagonal highlight streaks (how cartoons draw glass so it reads as glass from any side)
let STREAK = null;
function streakTex() {
  if (STREAK) return STREAK;
  STREAK = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = "rgba(255,255,255,0.0)"; x.fillRect(0, 0, w, h);
    const g = (a, b, al) => { x.save(); x.translate(w / 2, h / 2); x.rotate(-0.7); x.fillStyle = `rgba(255,255,255,${al})`; x.fillRect(a * w - w / 2, -h, b * w, h * 2); x.restore(); };
    g(0.18, 0.16, 0.55); g(0.42, 0.06, 0.45); g(0.62, 0.03, 0.3);
  });
  STREAK.wrapS = STREAK.wrapT = THREE.ClampToEdgeWrapping; return STREAK;
}
export function glass(tint = MAT.glassTint, o = {}) {
  const key = "g" + tint + (o.opacity ?? 0.32) + (o.dark ? "d" : "");
  if (CACHE.has(key)) return CACHE.get(key);
  const m = new THREE.MeshToonMaterial({ color: new THREE.Color(tint), gradientMap: gradMap(), transparent: true, opacity: o.opacity ?? 0.32, depthWrite: false, side: THREE.DoubleSide, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0.0 });
  m.emissiveMap = streakTex(); m.emissiveIntensity = o.dark ? 0.25 : 0.6; m.userData.glass = true;
  CACHE.set(key, m); return m;
}
// a lamp / screen / headlight that glows (and is not shaded)
export const glow = (col, ei = 1) => unlit(col, {});

// ---------------------------------------------------------------- canvas textures (signs, plates, screens, painted trucks, faces)
export function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.repeat[0], o.repeat[1]); }
  t.userData = { canvas: c, ctx: x, draw }; return t;
}
// redraw a canvas texture (face expressions, phone screens)
export function redraw(t, draw) { const { canvas: c, ctx: x } = t.userData; x.clearRect(0, 0, c.width, c.height); draw(x, c.width, c.height); t.needsUpdate = true; }
export const FONT = "'Baloo 2', 'Noto Sans Devanagari', sans-serif";
export function signTex(text, o = {}) {
  const w = o.w || 512, h = o.h || 128;
  return canvasTex(w, h, (x) => {
    x.fillStyle = o.bg || "#f5f2ea"; x.fillRect(0, 0, w, h);
    if (o.border) { x.strokeStyle = o.border; x.lineWidth = h * 0.06; x.strokeRect(h * 0.04, h * 0.04, w - h * 0.08, h - h * 0.08); }
    let tx = w / 2; if (o.cross) { x.fillStyle = "#d22"; const s = h * 0.5, cx = h * 0.55, cy = h / 2; x.fillRect(cx - s * 0.16, cy - s / 2, s * 0.32, s); x.fillRect(cx - s / 2, cy - s * 0.16, s, s * 0.32); tx = w / 2 + h * 0.3; }
    x.fillStyle = o.fg || "#b8201b"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `800 ${o.size || h * 0.52}px ${FONT}`; x.fillText(text, tx, h * 0.54);
  });
}
export { shade };
