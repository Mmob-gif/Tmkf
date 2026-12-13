// face.js - the cartoon face, painted live on a canvas that wraps the front of the skull (planar projection on a cap that
// shares the skull's own surface, so it is part of the head, not a mask). Expressions, blinks, gaze, talking visemes,
// age lines, bindi / tika, wounds (a wound is painted on the SKIN: a bandage is a real object over it and hides it).
import * as THREE from "three";
import { mesh } from "../core/geo.js";
import { toon, canvasTex, redraw } from "../core/mat.js";
import { clamp, lerp, shade, mix } from "../core/util.js";
import { headGeo } from "./body.js";

// expression = brows (y up +, inner raise, knit), lids (upper open 0..1, lower raise), mouth (smile -1..1, open 0..1, width, shape)
export const EXPR = {
  neutral: { bY: 0, bIn: 0, bKnit: 0, lid: 0.85, low: 0, sm: 0.08, op: 0, w: 1 },
  calm: { bY: 0, bIn: 0, bKnit: 0, lid: 0.7, low: 0.05, sm: 0.18, op: 0, w: 1 },
  smile: { bY: 0.02, bIn: 0, bKnit: 0, lid: 0.78, low: 0.12, sm: 0.6, op: 0, w: 1.1 },
  happy: { bY: 0.04, bIn: 0.02, bKnit: 0, lid: 0.75, low: 0.2, sm: 0.85, op: 0.35, w: 1.2, teeth: 1 },
  laugh: { bY: 0.06, bIn: 0.03, bKnit: 0, lid: 0.35, low: 0.35, sm: 1, op: 0.75, w: 1.25, teeth: 1 },
  sad: { bY: -0.01, bIn: 0.09, bKnit: 0.02, lid: 0.68, low: 0, sm: -0.5, op: 0, w: 0.9 },
  worried: { bY: 0.02, bIn: 0.1, bKnit: 0.05, lid: 0.9, low: 0, sm: -0.3, op: 0.08, w: 0.85 },
  shocked: { bY: 0.08, bIn: 0.06, bKnit: 0, lid: 1.15, low: 0, sm: -0.1, op: 0.55, w: 0.7, shape: "o" },
  surprised: { bY: 0.09, bIn: 0.03, bKnit: 0, lid: 1.1, low: 0, sm: 0.1, op: 0.4, w: 0.75, shape: "o" },
  scared: { bY: 0.07, bIn: 0.12, bKnit: 0.04, lid: 1.12, low: 0, sm: -0.45, op: 0.3, w: 1.0, teeth: 1 },
  angry: { bY: -0.04, bIn: -0.1, bKnit: 0.08, lid: 0.72, low: 0.1, sm: -0.45, op: 0.12, w: 1.05, teeth: 1 },
  sly: { bY: 0, bIn: -0.05, bKnit: 0.02, lid: 0.52, low: 0.12, sm: 0.45, op: 0, w: 1.0, asym: 0.3 },
  thinking: { bY: 0.02, bIn: 0.04, bKnit: 0.03, lid: 0.7, low: 0.05, sm: -0.05, op: 0, w: 0.8, asym: 0.25 },
  pain: { bY: -0.02, bIn: 0.12, bKnit: 0.1, lid: 0.3, low: 0.3, sm: -0.6, op: 0.25, w: 1.15, teeth: 1 },
  sleepy: { bY: -0.01, bIn: 0.0, bKnit: 0, lid: 0.0, low: 0, sm: 0.05, op: 0, w: 0.9 },
  tired: { bY: -0.02, bIn: 0.05, bKnit: 0, lid: 0.45, low: 0, sm: -0.15, op: 0, w: 0.95 },
  determined: { bY: -0.03, bIn: -0.06, bKnit: 0.05, lid: 0.75, low: 0.08, sm: -0.1, op: 0, w: 0.95 },
  disgust: { bY: -0.02, bIn: -0.04, bKnit: 0.06, lid: 0.6, low: 0.2, sm: -0.4, op: 0.1, w: 1.0, asym: -0.3 },
  cry: { bY: 0.0, bIn: 0.14, bKnit: 0.06, lid: 0.35, low: 0.25, sm: -0.8, op: 0.35, w: 1.1, tears: 1 },
};
const VIS = { aa: { op: 0.75, w: 1.0, shape: "a" }, ee: { op: 0.3, w: 1.25, shape: "e" }, oh: { op: 0.6, w: 0.7, shape: "o" }, oo: { op: 0.35, w: 0.55, shape: "o" }, mm: { op: 0.0, w: 0.9, shape: "m" }, ff: { op: 0.15, w: 1.0, shape: "f" } };

// face cap: the front of the skull with planar UVs (u = x, v = z), slightly outside the skull so it draws on top
function faceCapGeo(M) {
  const g = headGeo(M), r = M.rH, P = g.attributes.position, idx = g.index.array, keep = [];
  for (let i = 0; i < idx.length; i += 3) { let ok = true; for (let k = 0; k < 3; k++) { const v = idx[i + k]; if (P.getY(v) < r * 0.12) ok = false; } if (ok) keep.push(idx[i], idx[i + 1], idx[i + 2]); }
  const uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { uv[i * 2] = 0.5 + P.getX(i) / (2 * r); uv[i * 2 + 1] = 0.5 + P.getZ(i) / (2 * r * 1.06); }
  g.setIndex(keep); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.scale(1.004, 1.004, 1.004); return g;
}
export function buildFace(P) {
  const C = P.C, M = P.M; const S = 512;
  const tex = canvasTex(S, S, () => {}); P.faceTex = tex;
  const cap = mesh(faceCapGeo(M), toon("#ffffff", { map: tex }), { name: "face", shadow: false }); P.headG.add(cap);
  P.face = { last: "" };
  P.updaters.push((pose, f) => drawFace(P, pose, f));
  drawFace(P, { face: { expr: "neutral" } }, 0);
}
// canvas coords from head-local (x right, z up) in units of r
const cx = (x) => 256 + x * 256, cy = (z) => 256 - (z / 1.06) * 256;
export function drawFace(P, pose, f) {
  const C = P.C, F = Object.assign({ expr: "neutral" }, pose.face || {}), M = P.M;
  const E0 = EXPR[F.expr] || EXPR.neutral, E = Object.assign({}, E0, F.mix ? mixExpr(E0, EXPR[F.mix.expr], F.mix.t) : {});
  const vis = F.open > 0.02 ? VIS[F.vis || "aa"] : null;
  // gaze: eye target in head space -> pupil offset
  let gx = 0, gz = 0; if (P.eyeTarget) { const hg = P.headG; hg.updateMatrixWorld(true); const inv = hg.matrixWorld.clone().invert(); const v = new THREE.Vector3(...P.eyeTarget).applyMatrix4(inv); const d = Math.hypot(v.x, v.y, v.z) || 1; gx = clamp(v.x / Math.max(1, v.y), -0.6, 0.6); gz = clamp(v.z / Math.max(1, v.y), -0.5, 0.5); }
  const blink = F.blink ?? 0; const key = [F.expr, F.mix && F.mix.expr, F.mix && F.mix.t.toFixed(2), (F.open || 0).toFixed(2), F.vis, F.mouth ? ["open", "w", "round", "teethT", "tongue", "press", "tuck"].map((k) => F.mouth[k].toFixed(2)).join(",") : "", blink.toFixed(2), gx.toFixed(2), gz.toFixed(2), JSON.stringify(C.marks), F.wound, F.tears].join("|");
  if (key === P.face.last) return; P.face.last = key;
  const fc = C.face || {}, skin = C.skin, dark = shade(skin, -0.35), brow = fc.browCol || (M.elder ? "#d9d4cc" : shade((C.hair && C.hair.col) || "#222", -0.1));
  redraw(P.faceTex, (x, w, h) => {
    x.fillStyle = skin; x.fillRect(0, 0, w, h);
    // cheeks (blush), age lines
    if (fc.blush !== false) { x.fillStyle = "rgba(225,110,110,0.32)"; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(cx(s * 0.52), cy(-0.28), 30, 20, 0, 0, Math.PI * 2); x.fill(); } }
    x.lineCap = "round"; x.lineJoin = "round";
    if (M.elder || fc.wrinkles) { x.strokeStyle = shade(skin, -0.22); x.lineWidth = 3; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(cx(-0.32), cy(0.5 + i * 0.09)); x.quadraticCurveTo(cx(0), cy(0.53 + i * 0.09), cx(0.32), cy(0.5 + i * 0.09)); x.stroke(); }
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { x.beginPath(); x.moveTo(cx(s * 0.6), cy(0.02 - i * 0.07)); x.lineTo(cx(s * 0.7), cy(0.05 - i * 0.1)); x.stroke(); } }
    // wound on the skin (under any bandage): a red gash with darker edges and dried blood
    const wd = C.marks && C.marks.wound; if (wd && F.wound !== false) { const wx = cx(wd.x ?? 0.22), wy = cy(wd.z ?? 0.55), L = (wd.len ?? 0.3) * 256;
      x.save(); x.translate(wx, wy); x.rotate(wd.ang ?? -0.35); x.fillStyle = "rgba(150,30,25,0.35)"; x.beginPath(); x.ellipse(0, 0, L * 0.62, L * 0.2, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#7d1414"; x.beginPath(); x.ellipse(0, 0, L * 0.5, L * 0.07, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = "#c0281f"; x.beginPath(); x.ellipse(0, 0, L * 0.42, L * 0.035, 0, 0, Math.PI * 2); x.fill();
      x.strokeStyle = "#8a1c16"; x.lineWidth = 3; for (let i = 0; i < 2; i++) { x.beginPath(); x.moveTo(-L * 0.2 + i * L * 0.3, L * 0.04); x.lineTo(-L * 0.18 + i * L * 0.3, L * 0.22 + i * 6); x.stroke(); } x.restore(); }
    // bindi / tika / tilak
    if (fc.bindi) { x.fillStyle = fc.bindi === true ? "#c81e2a" : fc.bindi; x.beginPath(); x.arc(cx(0), cy(0.36), 7, 0, Math.PI * 2); x.fill(); }
    if (fc.tika) { x.fillStyle = "#d42a1e"; x.beginPath(); x.ellipse(cx(0), cy(0.34), 6, 15, 0, 0, Math.PI * 2); x.fill(); if (fc.tilak) { x.fillStyle = "#f0e6c8"; for (const s of [-1, 1]) x.fillRect(cx(s * 0.06) - 3, cy(0.55), 6, 52); } }
    // eyes: white, iris, pupil, highlight; lids follow the expression and blink
    const open = clamp(E.lid * (1 - blink), 0, 1.2), ey = 0.02;
    for (const s of [-1, 1]) { const ex = cx(s * 0.34), ezz = cy(ey), rw = 25, rh = 30 * (fc.eyeH || 1);
      const asym = (E.asym || 0) * (s > 0 ? 1 : -1); const op = clamp(open + asym * 0.25, 0, 1.2);
      x.save(); x.beginPath(); x.ellipse(ex, ezz, rw, rh, 0, 0, Math.PI * 2); x.clip();
      x.fillStyle = "#fbf8f2"; x.fillRect(ex - rw, ezz - rh, rw * 2, rh * 2);
      const px = ex + gx * 14, pz = ezz - gz * 12; x.fillStyle = fc.iris || "#3a2418"; x.beginPath(); x.arc(px, pz, 17, 0, Math.PI * 2); x.fill(); x.fillStyle = "#120c0a"; x.beginPath(); x.arc(px, pz, 9.5, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#fff"; x.beginPath(); x.arc(px + 6, pz - 7, 5, 0, Math.PI * 2); x.fill();
      // upper lid (skin) coming down, lower lid up
      const lidY = ezz - rh + (1 - clamp(op, 0, 1)) * rh * 2.05; x.fillStyle = shade(skin, -0.04); x.fillRect(ex - rw - 2, ezz - rh - 2, rw * 2 + 4, lidY - (ezz - rh) + 2);
      const lowY = ezz + rh - (E.low || 0) * rh * 1.1; x.fillRect(ex - rw - 2, lowY, rw * 2 + 4, rh);
      x.restore();
      // lid line + lashes
      x.strokeStyle = "#2a1a14"; x.lineWidth = 4.5; x.beginPath(); const ly = Math.min(ezz + rh * 0.95, ezz - rh + (1 - clamp(op, 0, 1)) * rh * 2.05); x.moveTo(ex - rw - 1, Math.max(ly, ezz - rh * 0.4) + 3); x.quadraticCurveTo(ex, ly - 6 * clamp(op, 0, 1), ex + rw + 1, Math.max(ly, ezz - rh * 0.4) + 3); x.stroke();
      if (C.sex === "f") { // kajal: a thicker lid line ending in a small wing, and a row of curled lashes along the upper lid
        const lyy = Math.max(ly, ezz - rh * 0.4); x.fillStyle = "#1c120e"; x.beginPath(); x.moveTo(ex + s * (rw - 4), lyy + 2); x.quadraticCurveTo(ex + s * (rw + 6), lyy - 2, ex + s * (rw + 12), lyy - 9); x.lineTo(ex + s * (rw - 2), lyy - 2); x.closePath(); x.fill();
        if (op > 0.25) { x.lineWidth = 2.4; for (let k = 0; k < 6; k++) { const u = 0.25 + k * 0.14, lx = ex + s * (u - 0.5) * 2 * rw * 0.95, lyk = lyy - 4 * Math.sin(u * Math.PI) * clamp(op, 0, 1) + 1; x.beginPath(); x.moveTo(lx, lyk); x.quadraticCurveTo(lx + s * 3 * u, lyk - 7, lx + s * 6 * u + s * 1, lyk - 10); x.stroke(); } }
        x.lineWidth = 1.6; x.strokeStyle = "rgba(42,26,20,0.6)"; x.beginPath(); x.moveTo(ex - rw * 0.7, ezz + rh * 0.92); x.quadraticCurveTo(ex, ezz + rh * 1.08, ex + rw * 0.7, ezz + rh * 0.92); x.stroke(); }
      // brow
      // brow: a filled, tapering shape (thick at the inner end, thin tail); arched and slim on a woman, straighter and heavier on a man,
      // bushy with stray hairs on an elder
      const by = cy(0.27 + E.bY) , bin = E.bIn * 256 * 0.9, knit = E.bKnit * 256 * 0.6, fem = C.sex === "f";
      const b0 = [ex - s * (rw * 0.95 + knit), by + 2 - bin * 0.9 + (asym * 10)], b2 = [ex + s * (rw + (fem ? 13 : 9)), by + (fem ? 9 : 5) + bin * 0.15], b1 = [ex + s * (fem ? 8 : 2), by - (fem ? 14 : 8) - bin * 0.3]; // inner end (by the nose) -> arch -> tail
      const tk0 = fem ? 5.5 : M.elder ? 10 : 10.5, tk2 = fem ? 1.2 : M.elder ? 5 : 4;
      x.fillStyle = brow; x.beginPath(); x.moveTo(b0[0], b0[1] - tk0 / 2); x.quadraticCurveTo(b1[0], b1[1] - (tk0 + tk2) / 4, b2[0], b2[1] - tk2 / 2); x.lineTo(b2[0], b2[1] + tk2 / 2); x.quadraticCurveTo(b1[0], b1[1] + (tk0 + tk2) / 4, b0[0], b0[1] + tk0 / 2); x.closePath(); x.fill();
      if (M.elder) { x.strokeStyle = brow; x.lineWidth = 2; for (let k = 0; k < 9; k++) { const u = k / 8, px2 = lerp(b0[0], b2[0], u), py2 = lerp(lerp(b0[1], b1[1], u), lerp(b1[1], b2[1], u), u); x.beginPath(); x.moveTo(px2, py2 + 3); x.lineTo(px2 + s * (6 + 4 * u), py2 - 6 + (k % 2) * 4); x.stroke(); } }
      if (F.tears || E.tears) { x.fillStyle = "rgba(140,200,240,0.8)"; x.beginPath(); x.ellipse(ex + s * 6, ezz + rh + 18, 5, 11, 0, 0, Math.PI * 2); x.fill(); }
    }
    // mouth: one parametric mouth (opening, width, rounding, teeth, tongue, pressed / tucked lips) from the expression, and while talking
    // from the lip-sync shape of the sound being said (char/lipsync.js), so every viseme is a real mouth, not a swapped icon
    const lip = fc.lips || (C.sex === "f" ? "#b4505a" : shade(skin, -0.3)), fem = C.sex === "f" || fc.lipsFull;
    const T = F.mouth, mm = T ? { open: Math.max(E.op * 0.35, T.open), w: T.w * 0.75 + E.w * 0.25, round: T.round, teethT: T.teethT, teethB: T.teethB, tongue: T.tongue, press: T.press, tuck: T.tuck }
      : { open: vis ? Math.max(E.op * 0.4, vis.op * (F.open || 0)) : E.op, w: vis ? vis.w * 0.6 + E.w * 0.4 : E.w, round: (vis ? vis.shape : E.shape) === "o" ? 0.8 : 0, teethT: E.teeth || E.op > 0.3 ? 0.6 : 0, teethB: 0, tongue: E.op > 0.4 ? 0.3 : 0, press: 0, tuck: 0 };
    const mx = cx(0 + (E.asym || 0) * 0.04), mz = cy(-0.47), sm = E.sm, W = 38 * mm.w * (C.sex === "f" ? 0.86 : 1) * (1 - 0.28 * mm.round), Hh = mm.open * 22;
    const yl = mz - sm * 10 + (E.asym || 0) * 6, yr = mz - sm * 10 - (E.asym || 0) * 6, ym = mz + sm * 18;
    if (Hh < 1.6) { // closed
      const press = mm.press || 0, mw = W;
      if (fem) { const k = 1 - 0.45 * press, mid = (t) => (1 - t) * (1 - t) * yl + 2 * t * (1 - t) * ym + t * t * yr; x.fillStyle = lip;
        x.beginPath(); x.moveTo(mx - mw, yl); x.quadraticCurveTo(mx - mw * 0.5, mid(0.25) - 11 * k, mx - mw * 0.14, mid(0.45) - 12 * k); x.quadraticCurveTo(mx, mid(0.5) - 8 * k, mx + mw * 0.14, mid(0.55) - 12 * k); x.quadraticCurveTo(mx + mw * 0.5, mid(0.75) - 11 * k, mx + mw, yr); x.quadraticCurveTo(mx, ym, mx - mw, yl); x.fill();
        x.fillStyle = shade(lip, 0.06); x.beginPath(); x.moveTo(mx - mw * 0.92, yl + 1); x.quadraticCurveTo(mx, ym + 2, mx + mw * 0.92, yr + 1); x.quadraticCurveTo(mx + mw * 0.4, mid(0.7) + 15 * k, mx, mid(0.5) + 16 * k); x.quadraticCurveTo(mx - mw * 0.4, mid(0.3) + 15 * k, mx - mw * 0.92, yl + 1); x.fill();
        if (!press) { x.fillStyle = "rgba(255,255,255,0.28)"; x.beginPath(); x.ellipse(mx + 4, mid(0.5) + 9, mw * 0.25, 3, 0, 0, Math.PI * 2); x.fill(); }
        x.strokeStyle = shade(lip, -0.35); x.lineWidth = 3 + press * 1.5; x.beginPath(); x.moveTo(mx - mw, yl); x.quadraticCurveTo(mx, ym, mx + mw, yr); x.stroke(); }
      else { x.strokeStyle = lip; x.lineWidth = 6 + press * 1.5; x.beginPath(); x.moveTo(mx - mw, yl); x.quadraticCurveTo(mx, ym, mx + mw, yr); x.stroke();
        x.fillStyle = "rgba(0,0,0,0.08)"; x.beginPath(); x.ellipse(mx, ym + 12, mw * 0.45, 5, 0, 0, Math.PI * 2); x.fill(); } }
    else { // open: the opening (a superellipse: boxy when wide, oval when rounded), teeth, tongue, then the lips round it
      const pw = lerp(3.4, 2, mm.round), cyo = mz + Hh * 0.28, pts = [];
      for (let k = 0; k < 48; k++) { const a = (k / 48) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), px = Math.sign(c) * Math.pow(Math.abs(c), 2 / pw) * W, py = Math.sign(sn) * Math.pow(Math.abs(sn), 2 / pw) * Hh * (sn > 0 ? 1.05 : 0.8);
        pts.push([mx + px, cyo + py - sm * 10 * c * c + (mm.tuck ? (sn > 0 ? -Hh * 0.5 : 0) : 0)]); }
      const path = () => { x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (const q of pts) x.lineTo(q[0], q[1]); x.closePath(); };
      x.fillStyle = "#4a1418"; path(); x.fill();
      x.save(); path(); x.clip();
      const top = Math.min(...pts.map((q) => q[1])), bot = Math.max(...pts.map((q) => q[1]));
      if (mm.tongue > 0.05) { x.fillStyle = "#c4505a"; x.beginPath(); x.ellipse(mx, bot - Hh * 0.15, W * 0.62, Hh * 0.55 * mm.tongue + 2, 0, 0, Math.PI * 2); x.fill(); }
      if (mm.teethT > 0.05) { x.fillStyle = "#f5f2ea"; x.fillRect(mx - W, top - 2, W * 2, 2 + Math.min(Hh * 1.1, 9) * mm.teethT); x.fillStyle = "rgba(0,0,0,0.12)"; for (let k = -3; k <= 3; k++) x.fillRect(mx + k * W * 0.22, top, 1.2, Math.min(Hh * 1.1, 9) * mm.teethT); }
      if (mm.teethB > 0.05) { x.fillStyle = "#ece8de"; const hb = Math.min(Hh * 0.8, 7) * mm.teethB; x.fillRect(mx - W * 0.85, bot - hb, W * 1.7, hb + 2); }
      x.restore();
      // lips: the upper band along the top of the opening (with the bow), the fuller lower band along the bottom
      const tU = (fem ? 7.5 : 4) * (1 - 0.3 * mm.round) + mm.round * 2.5, tL = (fem ? 9.5 : 5.5) + mm.round * 3;
      x.strokeStyle = lip; x.lineCap = "round"; x.lineJoin = "round";
      x.lineWidth = tU; x.beginPath(); for (let k = 24; k <= 48; k++) { const q = pts[k % 48]; if (k === 24) x.moveTo(q[0], q[1] - tU * 0.4); else x.lineTo(q[0], q[1] - tU * 0.4 - (fem && Math.abs(q[0] - mx) < W * 0.25 ? 1.5 : 0)); } x.stroke();
      x.lineWidth = tL; x.beginPath(); for (let k = 0; k <= 24; k++) { const q = pts[k]; if (!k) x.moveTo(q[0], q[1] + tL * 0.38); else x.lineTo(q[0], q[1] + tL * 0.38); } x.stroke();
      if (fem) { x.fillStyle = "rgba(255,255,255,0.25)"; x.beginPath(); x.ellipse(mx + 3, bot + tL * 0.45, W * 0.22, 2.5, 0, 0, Math.PI * 2); x.fill(); }
      x.strokeStyle = shade(lip, -0.35); x.lineWidth = 2; path(); x.stroke(); }
    // nose shadow (the 3D nose sits on top; this grounds it)
    x.fillStyle = "rgba(0,0,0,0.07)"; x.beginPath(); x.ellipse(cx(0.02), cy(-0.26), 20, 9, 0, 0, Math.PI * 2); x.fill();
  });
}
function mixExpr(a, b, t) { if (!b) return {}; const o = {}; for (const k in a) if (typeof a[k] === "number") o[k] = lerp(a[k], b[k] ?? a[k], t); return o; }
