// human.js - people in the flat style, built from parameters. Views: front, q3 (three-quarter, faces right), side (faces right), back.
// HUMAN({ id, name, seed, gender: "f"|"m", body: "fat"|"thin"|"tall"|"short", elder, skin, hair: {style, col},
//         top: {kind, col, inner, dupatta, cape}, bottom: {kind, col}, shoes, hat: {kind, col, col2},
//         beard: none|mustache|beard|full, beardCol, kid, build (width scale), tika, earrings, glasses })
// gender "f": always reads as a girl/woman at a glance - a feminine hairstyle (short/spiky/buzz/bald styles become ponytail),
//   earrings, small lashes. body "fat": wide torso, round belly, thicker limbs. elder: grey hair (unless given), slight stoop.
// top.dupatta / top.cape: a cloth strip that flutters (wind, walking, running). Long hair, ponytail and braid flutter too.
// hair styles: short side spiky bun ponytail long bob curly bald baldside buzz braid
// top kinds: shirt jacket vest kurta dress robe sweater
// bottom kinds: pants skirt shorts (ignored for dress/robe)
// hats: none dhaka cap beanie turban strawhat scarf beret helmet
function HUMAN(p) {
  const kid = !!p.kid, fem = p.gender === "f", body = p.body || "", fat = body === "fat";
  if (fem) { p.hair = Object.assign({ style: "ponytail" }, p.hair); if (["short", "spiky", "buzz", "bald", "baldside"].includes(p.hair.style)) p.hair.style = "ponytail"; if (p.earrings === undefined) p.earrings = true; }
  if (p.elder && !(p.hair && p.hair.col)) p.hair = Object.assign({}, p.hair, { col: "#d8d4cc" });
  const bw = (p.build || 1) * (fat ? 1.45 : body === "thin" ? 0.8 : 1), lk = body === "tall" ? 1.15 : body === "short" ? 0.85 : 1;
  const skin = p.skin || "#e3a77c", sk2 = shade(skin, -0.1), hairC = (p.hair && p.hair.col) || "#2a1d17", HS = (p.hair && p.hair.style) || "short", hs = HS;
  const top = Object.assign({ kind: "shirt", col: "#f2c230", inner: "#f4efe2" }, p.top), bot = Object.assign({ kind: "pants", col: "#34456a" }, p.bottom);
  const shoe = p.shoes || "#3b2a20", hat = Object.assign({ kind: "none", col: "#c0392b", col2: "#f4efe2" }, p.hat);
  // proportions
  const LEG = (kid ? 105 : 160) * lk, TOR = (kid ? 112 : 152) * (body === "tall" ? 1.06 : 1), HR = kid ? 36 : 38, TW = (kid ? 30 : 40) * bw;
  const hipY = -LEG, shY = hipY - TOR, neckY = shY - 12, HY = shY - 46 - (kid ? -6 : 0), ARM = kid ? 92 : 124;
  const long = ["robe", "dress"].includes(top.kind), tunic = top.kind === "kurta";
  const hemY = top.kind === "robe" ? -8 : top.kind === "dress" ? -LEG * 0.32 : tunic ? hipY + 70 : hipY + 8;
  const legShow = !long;

  // ----- face -----
  const face = (o, fx, side) => {
    // fx: how far the face is turned (0 = front, 11 = q3, negative = the other way; changes smoothly), o.up moves the face up / down
    const t = Math.max(-1.4, Math.min(1.4, fx / 11)), at = Math.abs(t), sg = t < 0 ? -1 : 1;
    const eyesAt = () => { const a = [L(-0.37, -0.3, at) * HR + 11 * at, L(0.37, 0.42, at) * HR + 11 * at]; return sg > 0 ? a : [-a[1], -a[0]]; };
    const ex = side ? [HR * 0.6] : eyesAt();
    g.save(); if (!side) g.translate(0, -(o.up || 0) * 9);
    const ey = HY + 4;
    ex.forEach((x) => { brow(o, x, ey - 12, 7, 0, shade(hairC, 0.05)); eye(o, x, ey); if (fem && o.blink < 0.5) { stroke([[x + 4, ey - 4], [x + 8, ey - 8]], EYE, 2); stroke([[x + 1, ey - 5], [x + 3, ey - 10]], EYE, 2); } });
    if (p.glasses) ex.forEach((x) => { g.save(); g.strokeStyle = "#2a2a2a"; g.lineWidth = 2.5; g.stroke(P.ell(x, ey, 10, 9)); g.restore(); });
    const cx = side ? HR * 0.55 : (() => { const a = [L(-0.58, -0.5, at) * HR + 11 * at, L(0.58, 0.6, at) * HR + 11 * at]; return sg > 0 ? a : [-a[1], -a[0]]; })();
    (Array.isArray(cx) ? cx : [cx]).forEach((x) => cheek(x, HY + 18, 6));
    if (p.tika && !side) ell(fx || 0, HY - 12, 3.2, 4.5, "#d92b2b");
    if (p.beard === "beard" || p.beard === "full") { const bc = p.beardCol || hairC; if (side) poly([[HR * 0.1, HY + 6], [HR * 0.95, HY + 16], [HR * 0.7, HY + HR + 8], [HR * 0.05, HY + HR * 0.8]], bc); else fillP(new Path2D(`M${-HR * 0.85 + (fx || 0)},${HY + 6} Q${(fx || 0)},${HY + HR * 1.75} ${HR * 0.85 + (fx || 0)},${HY + 6} Q${(fx || 0)},${HY + HR * 0.75} ${-HR * 0.85 + (fx || 0)},${HY + 6}Z`), bc); }
    const mx = side ? HR * 0.72 : fx || 0, my = HY + 23;
    if (p.beard === "mustache" || p.beard === "full") { const bc = p.beardCol || hairC; ell(mx - (side ? 0 : 6), my - 6, side ? 8 : 9, 3.5, bc); if (!side) ell(mx + 6, my - 6, 9, 3.5, bc); }
    mouth(o, mx, my, side ? 5.5 : 8);
    if (side) ell(HR * 0.98, HY + 8, 7, 7, skin); // nose
    else if (Math.abs(fx) > 2) ell(fx + 3 * sg, HY + 12, 4, 3.5, sk2);
    if (p.earrings && !side) { if (t < 0.5) ell(HR + 1 + fx * 0.25, HY + 10, 3, 3, "#f2c230"); if (t > -0.5) ell(-HR - 1 + fx * 0.25, HY + 10, 3, 3, "#f2c230"); }
    g.restore();
  };

  // ----- hair (back layer and front layer), per view -----
  const hairBack = (v) => {
    const c = hairC, w = v === "side" ? 40 : 46;
    const ox = v === "side" ? -14 : 0;
    if (hs === "long") { const top2 = HY - 26, len = (shY + 30) - HY; rr(ox - w, top2, w * 2, 40, 18, c); for (let i = 0; i < 5; i++) flutter(HO, ox - w + 9 + i * (w * 2 - 18) / 4, HY + 4, len, 22, 12, i % 2 ? shade(c, -0.06) : c, i + 1); }
    if (hs === "braid" && v !== "front") flutter(HO, ox - (v === "side" ? 20 : 0), HY + 10, 74, 16, 10, c, 7);
    if (hs === "bob") rr(ox - w, HY - 26, w * 2, 46 + 14, 16, c);
    if (hs === "ponytail" && v !== "front") { const sx = v === "back" ? 0 : -30; ell(sx, HY - 26, 9, 9, c); flutter(HO, sx, HY - 26, 70, 22, 8, c, 3, v === "back" ? Math.PI / 2 : Math.PI * 0.62); }
    if (hs === "ponytail" && v === "front") { ell(HR * 0.78, HY - HR * 0.55, 11, 11, c); flutter(HO, HR * 0.95, HY - HR * 0.45, 46, 16, 7, c, 4, Math.PI * 0.42); }
    if (hs === "ponytail" && v === "front" && WIND.s > 0.25) flutter(HO, WIND.dir * (FLIP.on ? -1 : 1) * 30, HY - 26, 62, 18, 8, c, 3, Math.PI / 2);
    if (hs === "bun" && v === "side") ell(-26, HY - 32, 15, 15, c);
  };
  let HO = { f: 0, mode: "idle" }; // current act() state, refreshed by the hairB/body parts each frame
  const covered = ["cap", "beanie", "helmet", "turban", "strawhat", "scarf"].includes((p.hat && p.hat.kind) || "none");
  const hairFront = (v, fx = 0) => {
    const c = hairC, R = HR, hs = covered && ["spiky", "curly", "bun"].includes(HS) ? "short" : HS;
    if (v === "back") {
      if (!["bald", "baldside"].includes(hs)) ell(0, HY - 2, R + 1, R + 1, hs === "buzz" ? shade(c, 0.15) : c);
      if (hs === "baldside") fillP(new Path2D(`M${-R * 0.95},${HY + R * 0.35} Q0,${HY + R * 1.1} ${R * 0.95},${HY + R * 0.35} Q0,${HY + R * 0.9} ${-R * 0.95},${HY + R * 0.35}Z`), c);
      if (hs === "bun") ell(0, HY - R - 6, 15, 15, c);
      if (hs === "ponytail") rr(-8, HY, 16, 62, 8, c);
      if (hs === "braid") { for (let i = 0; i < 5; i++) ell(0, HY + 24 + i * 16, 9, 10, shade(c, i % 2 ? -0.1 : 0)); }
      return;
    }
    if (v === "side") {
      if (hs === "bald") return;
      if (hs === "baldside") { ell(-R * 0.55, HY - 8, 9, 12, c); return; }
      fillP(new Path2D(`M${-R},${HY + 6} Q${-R - 5},${HY - R - 8} ${2},${HY - R - 8} Q${R * 0.84},${HY - R - 8} ${R * 0.97},${HY - 18} Q${R * 0.42},${HY - 28} 0,${HY - 22} Q${-R * 0.37},${HY - 16} ${-R * 0.4},${HY + 8} Q${-R * 0.68},${HY + 18} ${-R},${HY + 6}Z`), hs === "buzz" ? shade(c, 0.2) : c);
      if (hs === "spiky") for (let i = 0; i < 4; i++) poly([[-R * 0.8 + i * 18, HY - R + 2], [-R * 0.7 + i * 18, HY - R - 20], [-R * 0.45 + i * 18, HY - R + 2]], c);
      if (hs === "curly") for (let i = 0; i < 6; i++) ell(-R * 0.9 + i * 13, HY - R + 2 + Math.abs(i - 2.5) * 3, 11, 11, c);
      if (hs === "side") fillP(new Path2D(`M${-R * 0.2},${HY - R - 6} Q${R * 0.9},${HY - R} ${R * 0.95},${HY - 14} Q${R * 0.5},${HY - 30} ${-R * 0.2},${HY - R - 6}Z`), shade(c, 0.08));
      if (hs === "braid") for (let i = 0; i < 4; i++) ell(-R * 0.9, HY + 26 + i * 16, 9, 10, shade(c, i % 2 ? -0.1 : 0));
      return;
    }
    // front / q3
    if (hs === "bald") return;
    if (hs === "baldside") { ell(-R * 0.9 + fx * 0.4, HY - 10, 6, 11, c); ell(R * 0.9 + fx * 0.4, HY - 10, 6, 11, c); return; }
    const x0 = fx * 0.5, cc = hs === "buzz" ? shade(c, 0.2) : c;
    fillP(new Path2D(`M${-R + x0},${HY + 2} Q${-R - 2 + x0},${HY - R - 10} ${x0},${HY - R - 10} Q${R + 2 + x0},${HY - R - 10} ${R + x0},${HY + 2} Q${R * 0.84 + x0},${HY - R * 0.58} ${x0},${HY - R * 0.62} Q${-R * 0.84 + x0},${HY - R * 0.58} ${-R + x0},${HY + 2}Z`), cc);
    if (hs === "side") fillP(new Path2D(`M${-R + x0},${HY - 4} Q${-R * 0.6 + x0},${HY - R - 8} ${R * 0.7 + x0},${HY - R * 0.7} Q${x0},${HY - R * 0.4} ${-R * 0.55 + x0},${HY - 10}Z`), shade(c, 0.08));
    if (hs === "spiky") for (let i = 0; i < 5; i++) poly([[-R * 0.8 + i * R * 0.36 + x0, HY - R + 4], [-R * 0.62 + i * R * 0.36 + x0, HY - R - 22], [-R * 0.44 + i * R * 0.36 + x0, HY - R + 4]], c);
    if (hs === "curly") for (let i = 0; i < 7; i++) ell(-R * 0.95 + i * (R * 0.32) + x0, HY - R + 2 + Math.abs(i - 3) * 5, 12, 12, c);
    if (hs === "bun") ell(x0, HY - R - 12, 15, 15, c);
    if (hs === "long" || hs === "bob") { rr(-R - 6 + x0, HY - 10, 12, hs === "long" ? 64 : 40, 6, c); rr(R - 6 + x0, HY - 10, 12, hs === "long" ? 64 : 40, 6, c); }
    if (hs === "braid") for (let i = 0; i < 5; i++) ell(R * 0.85 + x0, HY + 30 + i * 16, 9, 10, shade(c, i % 2 ? -0.1 : 0));
  };
  const hatDraw = (v, fx = 0) => {
    const k = hat.kind, c = hat.col, c2 = hat.col2, R = HR, side = v === "side", x0 = side ? 2 : fx * 0.5;
    if (k === "none") return;
    if (k === "dhaka") { const w = side ? 0.8 : 1; polyT([[-R * 0.82 * w + x0, HY - R + 8], [R * 0.82 * w + x0, HY - R + 8], [R * 0.7 * w + x0, HY - R - 22], [-R * 0.58 * w + x0, HY - R - 22]], c2, x0); for (let i = 0; i < 4; i++) poly([[-R * 0.5 + i * 15 + x0, HY - R], [-R * 0.38 + i * 15 + x0, HY - R - 10], [-R * 0.26 + i * 15 + x0, HY - R]], ["#d63b3b", "#2b7bd4", "#2e9e5b", "#d63b3b"][i]); }
    if (k === "cap") { tone(new Path2D(`M${-R + x0},${HY - 14} Q${-R + x0},${HY - R - 12} ${x0},${HY - R - 12} Q${R + x0},${HY - R - 12} ${R + x0},${HY - 14}Z`), c, x0); if (side) rr(R * 0.4, HY - 20, R * 0.95, 9, 4, shade(c, -0.15)); else ell(x0 + fx * 0.3, HY - 14, R * 1.05, 8, shade(c, -0.15)); }
    if (k === "beanie") { tone(new Path2D(`M${-R - 2 + x0},${HY - 8} Q${-R + x0},${HY - R - 18} ${x0},${HY - R - 18} Q${R + x0},${HY - R - 18} ${R + 2 + x0},${HY - 8}Z`), c, x0); rr(-R - 4 + x0, HY - 20, R * 2 + 8, 16, 8, c2); }
    if (k === "turban") { tone(P.ell(x0, HY - R * 0.62, R * 1.08, R * 0.62), c, x0); curve(`M${-R * 0.9 + x0},${HY - R * 0.5} Q${x0},${HY - R * 1.2} ${R * 0.9 + x0},${HY - R * 0.4}`, shade(c, -0.2), 4); ell(x0, HY - R * 0.95, 6, 6, c2); }
    if (k === "strawhat") { ell(x0, HY - R * 0.55, R * 1.9, side ? 10 : 14, shade(c, -0.05)); tone(P.rr(-R * 0.8 + x0, HY - R - 26, R * 1.6, 34, 14), c, x0); rr(-R * 0.8 + x0, HY - R + 0, R * 1.6, 7, 3, c2); }
    if (k === "beret") ell(x0 + 6, HY - R * 0.75, R * 1.05, R * 0.4, c, -0.15);
    if (k === "helmet") { tone(new Path2D(`M${-R - 4 + x0},${HY - 4} Q${-R + x0},${HY - R - 16} ${x0},${HY - R - 16} Q${R + x0},${HY - R - 16} ${R + 4 + x0},${HY - 4}Z`), c, x0); rr(-R - 6 + x0, HY - 10, R * 2 + 12, 8, 4, shade(c, -0.2)); }
  };
  const hoodBack = (v) => { if (hat.kind !== "scarf") return; const c = hat.col; if (v === "side") { tone(P.ell(-4, HY + 4, HR + 14, HR + 16), c, 0); } else tone(P.ell(0, HY + 4, HR + 15, HR + 17), c, 0); };
  const hoodRim = (v, fx = 0) => { if (hat.kind !== "scarf" || v === "back") return; const c = hat.col2; const p2 = new Path2D(); p2.ellipse(fx * 0.4 + (v === "side" ? 6 : 0), HY + 4, HR + 15, HR + 17, 0, 0, Math.PI * 2); p2.ellipse(fx * 0.4 + (v === "side" ? 10 : 0), HY + 6, HR + 3, HR + 4, 0, 0, Math.PI * 2); g.save(); g.fillStyle = c; g.fill(p2, "evenodd"); g.restore(); };

  // ----- body pieces -----
  const shoeAt = (x, w = 20, fwd = 0) => ell(x + fwd, -2, w, 8, shoe);
  // legs = thigh + shin (knee joint) + foot. The knee is a round joint in the leg colour, so a bent knee never shows a cut.
  // Under a long dress / robe the legs are the dress cloth and only show when the thigh swings out a lot (sitting, kneeling).
  const KY = hipY + LEG * 0.5, AY = -8; // knee, ankle
  const legCol = (c) => (long ? shade(top.col, -0.04) : c);
  const legVis = (o) => legShow || o.legOut || Math.abs(o.rot || 0) > 0.5;
  const thighDraw = (o, x, w, col) => { if (!legVis(o)) return; const c = legCol(col); rr(x - w / 2, hipY - 2, w, KY - hipY + 2, 4, c); ell(x, KY, w / 2, w / 2, c); };
  const shinDraw = (o, x, w, col) => { if (!legVis(o)) return; const c = legCol(col); rr(x - w / 2, KY, w, AY + 6 - KY, w * 0.4, c); ell(x, KY, w / 2, w / 2, c); }; // rounded ankle end hides under the shoe
  const torsoPath = (w, v) => { const bottom = long ? hemY : tunic ? hemY : hipY + 8; const flare = long || tunic ? 14 : 0;
    if (fat) { const by = L(shY, hipY, 0.68), bf = v === "side" ? 0 : 18, bs = v === "side" ? 26 : 0; // belly bulges sideways (front) or forward (side)
      return new Path2D(`M${-w + 6},${shY} L${w - 6},${shY} Q${w + 2},${shY + 6} ${w},${shY + 30} Q${w + bf + bs},${by - 30} ${w + bf + bs},${by} Q${w + bf + bs},${bottom - 10} ${w + flare},${bottom} L${-w - flare},${bottom} Q${-w - bf},${bottom - 10} ${-w - bf},${by} Q${-w - bf},${by - 30} ${-w},${shY + 30} Q${-w - 2},${shY + 6} ${-w + 6},${shY}Z`); }
    return P.poly([[-w + 6, shY], [w - 6, shY], [w, shY + 8], [w + flare, bottom], [-w - flare, bottom], [-w, shY + 8]]); };
  const clothBack = (v) => {
    if (top.cape) { const w = TW + 4; for (let i = 0; i < 4; i++) flutter(HO, -w + 6 + i * (w * 2 - 12) / 3, shY + 4, (hipY - shY) + 70, 34, 40, i % 2 ? shade(top.cape, -0.1) : top.cape, 10 + i, Math.PI / 2, 9, 0.35); }
    if (top.dupatta && v !== "front") flutter(HO, v === "side" ? -8 : TW * 0.6, shY + 10, 150, 26, 22, top.dupatta, 21, Math.PI * (v === "side" ? 0.6 : 0.5), 9);
  };
  const clothFront = (v) => {
    if (top.dupatta && v === "front") { poly([[-TW + 2, shY + 4], [-TW + 22, shY + 4], [TW, hipY + 4], [TW - 20, hipY + 4]], top.dupatta); flutter(HO, TW - 6, hipY + 2, 70, 22, 18, shade(top.dupatta, -0.08), 23); }
    if (top.dupatta && v === "side") poly([[-6, shY + 2], [10, shY + 2], [TW * 0.7, hipY], [TW * 0.7 - 14, hipY]], top.dupatta);
    if (fat && v !== "back") curve(`M${v === "side" ? TW * 0.2 : -TW * 0.55},${hipY - 6} Q${v === "side" ? TW * 0.7 : 0},${hipY + 6} ${v === "side" ? TW * 1.05 : TW * 0.55},${hipY - 8}`, shade(top.col, -0.22), 3, 0.6);
  };
  const WY = hipY - 6; // waist line: the upper body bends here, clothes below it stay with the legs
  // upper piece overlaps 2 px below the waist line so no hairline seam shows when standing
  const TBOX = [-TW * 2 - 60, shY - 60, TW * 2 + 60, 30]; // everything the torso draws lives inside this
  const clipY = (upper, fn) => { const p2 = new Path2D(); if (upper) p2.rect(-400, -2000, 800, 2002 + WY); else p2.rect(-400, WY, 800, 2000); layerClip(p2, TBOX, fn); };
  // waist joint: a rounded cap of plain cloth above the waist on the hips piece. Hidden while standing (the upper body covers it);
  // when the upper body bends or twists it fills the wedge behind the waist, so the back curves smoothly like a real body (no cut).
  const hipCap = (v, w0) => { const bot0 = long || tunic ? hemY : hipY + 8, fl = long || tunic ? 14 : 0; // radius = the real cloth half-width at the waist
    const w = (fat ? (v === "side" ? w0 : w0 + 18) : w0 + fl * (WY - shY - 8) / (bot0 - shY - 8)) + 1;
    const p2 = new Path2D(); p2.ellipse(0, WY, w, w, 0, Math.PI, Math.PI * 2); p2.rect(-w, WY - 1, w * 2, 3); layerClip(p2, TBOX, () => tone(torsoPath(w0, v), top.col, 0)); };
  const drawTorso = (v, w) => {
    const c = top.col, mid = v === "side" ? 0 : 0;
    if (top.kind === "dress" || top.kind === "skirtless") {}
    tone(torsoPath(w, v), c, mid);
    clothFront(v);
    if (top.kind === "jacket" && v !== "back") { const ix = v === "side" ? w * 0.55 : 0; rr(ix - 9, shY + 2, 18, (hipY + 8) - shY - 4, 4, top.inner); }
    if (top.kind === "vest" && v !== "back") { rr(-w, shY + 6, w * 0.55, (hipY + 8) - shY - 6, 6, top.inner); rr(w * 0.45, shY + 6, w * 0.55, (hipY + 8) - shY - 6, 6, top.inner); }
    if (top.kind === "sweater") rr(-w, hipY - 6, w * 2, 14, 6, shade(c, -0.08));
    if ((top.kind === "dress" || top.kind === "robe") && top.inner && top.band) rr(-w - 10, hemY - 18, w * 2 + 20, 16, 4, top.band);
    if (top.sash) poly([[-w + 4, shY + 4], [-w + 18, shY + 4], [w, hipY - 10], [w - 14, hipY - 6]], top.sash);
    if (top.necklace && v !== "back") curve(`M${-w * 0.45},${shY + 6} Q0,${shY + 30} ${w * 0.45},${shY + 6}`, top.necklace, 5);
  };
  const bottomPiece = () => { if (long) return; if (bot.kind === "skirt") tone(P.poly([[-TW - 2, hipY - 4], [TW + 2, hipY - 4], [TW + 16, -18], [-TW - 16, -18]]), bot.col, 0); };
  const armCol = top.sleeve === "short" ? skin : top.col;
  // arm + a real hand with fingers. key = "R"|"L" (which hand), ts = thumb side (+1 / -1 in arm-local x)
  // arm = upper arm (shoulder) + forearm (elbow joint) + hand. Round elbow in the sleeve colour: bending never shows a cut.
  const UA = ARM * 0.46; // shoulder to elbow
  const upperDraw = (sx, sy, w, colA) => { rr(sx - w / 2, sy - 8, w, UA + 8, w / 2, colA); ell(sx, sy + UA, w / 2, w / 2, colA); if (top.sleeve === "short") rr(sx - w / 2, sy - 8, w, ARM * 0.35, w / 2, top.col); };
  const foreDraw = (sx, sy, w, colA) => { ell(sx, sy + UA, w / 2, w / 2, colA); rr(sx - w / 2, sy + UA, w, ARM - 6 - UA - 8, w / 2, colA); };

  // part builders. arm(id, foreId, x, key, ph, colA, colH, ts, extra): upper arm (pose id = id) + forearm (pose id = foreId, holds the hand)
  const armParts = (id, fid, x, key, ph, colA, colH, ts, flex, z, prop = true, hx = x) => [
    { id, parent: "body", role: "arm", armKey: key, ph, pv: [x, shY + 6], z, draw: (o) => { HO = o; upperDraw(x, shY + 6, AWv(id), colA); } },
    { id: fid, parent: id, role: "forearm", foreKey: key, flex, ph, pv: [x, shY + 6 + UA], z, draw: (o) => { HO = o; foreDraw(x, shY + 6, AWv(id), colA); } },
    // the hand is its own part (pivot = palm), so it keeps its size when the forearm points at the camera
    { id: "hand" + key + (id.length > 4 ? id.slice(3) : ""), parent: fid, role: "palm", pv: [x, shY + ARM + 2], z, handKey: key, hand: [hx, shY + ARM + 2], draw: (o) => { HO = o; handDraw(x, shY + ARM + 2, AWv(id), colH, (o.hands && o.hands[key]) || "relax", ts); const pr = key === "R" ? C.propR : C.propL; if (prop && pr) { g.save(); g.translate(hx, shY + ARM + 2); pr(); g.restore(); } } },
  ];
  // legParts(id, shinId, footId, x, w, col, ph, z, shoe): thigh (pose id = id) + shin + foot
  const legParts = (id, sid, fid, x, w, col, ph, z, shoeFn) => [
    { id, role: "leg", ph, pv: [x, hipY], z, draw: (o) => { HO = o; thighDraw(o, x, w, col); } },
    { id: sid, parent: id, role: "shin", ph, pv: [x, KY], z, draw: (o) => { shinDraw(o, x, w, col); } },
    // feet stay flat on the floor whatever the knee does when footFlat (sitting, squatting, kneeling poses set it)
    { id: fid, parent: sid, role: "foot", pv: [x, AY], z, draw: (o) => { if (o.footFlat && o.base) { const q = g.getTransform().transformPoint(new DOMPoint(x, AY)), l = o.base.inverse().transformPoint(q); g.setTransform(o.base); g.translate(l.x - x, l.y - AY); } shoeFn(); } },
  ];
  // ----- views -----
  const W2 = TW, AW = fat ? 24 : bw < 0.9 ? 15 : 18, AX = TW + AW / 2, legW = 26 * Math.min(1.35, bw), Lx = 13 * Math.min(1.35, bw);
  const AWv = (id) => (id === "armNear" ? AW + 2 : AW);
  const front = (fx = 0) => [
    ...legParts("legL", "shinL", "footL", -Lx, legW, bot.col, 0, undefined, () => shoeAt(-Lx - 3)),
    ...legParts("legR", "shinR", "footR", Lx, legW, shade(bot.col, DK), 0.5, undefined, () => shoeAt(Lx + 3)),
    { id: "hips", pv: [0, hipY], draw: () => { bottomPiece(); clipY(false, () => drawTorso("front", W2)); hipCap("front", W2); } },
    { id: "body", role: "body", runLean: true, pv: [0, WY], draw: () => { clipY(true, () => drawTorso("front", W2)); } },
    ...armParts("armL", "foreL", -AX, "L", 0.5, armCol, skin, 1, -1),
    ...armParts("armR", "foreR", AX, "R", 0, shade(armCol, DK), sk2, -1, 1),
    { id: "neck", parent: "body", pv: [0, shY], draw: () => rr(-10, neckY - 8, 20, 24, 4, shade(skin, -0.12)) },
    { id: "head", parent: "neck", role: "head", pv: [0, neckY], draw: (o) => { const F = fx + (o.turn || 0) * 11; if (F > -5.5) ell(-HR + Math.max(0, F) * 0.36, HY + 4, 8, 8, sk2); if (F < 5.5) ell(HR + Math.min(0, F) * 0.36, HY + 4, 8, 8, sk2); ell(F * 0.25, HY, HR, HR, skin); hairFront("front", F); face(o, F, false); hoodRim("front", F); hatDraw("front", F); } },
    { id: "clothB", parent: "body", pv: [0, shY], z: -6, draw: (o) => { HO = o; clothBack("front"); } },
    { id: "hairB", parent: "head", pv: [0, neckY], z: -5, draw: (o) => { HO = o; hoodBack("front"); hairBack("front"); } },
  ];
  const side = () => [
    ...legParts("legFar", "shinFar", "footFar", 0, legW - 2, shade(bot.col, -0.3), 0.5, -3, () => shoeAt(0, 21, 6)),
    ...legParts("legNear", "shinNear", "footNear", 0, legW, bot.col, 0, undefined, () => shoeAt(0, 22, 8)),
    { id: "hips", pv: [0, hipY], draw: () => { bottomPiece(); clipY(false, () => drawTorso("side", W2 * 0.7)); hipCap("side", W2 * 0.7); } },
    { id: "body", role: "body", runLean: true, pv: [0, WY], draw: () => { clipY(true, () => drawTorso("side", W2 * 0.7)); } },
    ...armParts("armFar", "foreFar", 0, "L", 0, shade(armCol, -0.28), shade(skin, -0.25), 1, -1, -4),
    { id: "neck", parent: "body", pv: [0, shY], draw: () => rr(-8, neckY - 8, 18, 24, 4, shade(skin, -0.12)) },
    { id: "head", parent: "neck", role: "head", pv: [0, neckY], draw: (o) => { ell(0, HY, HR - 1, HR - 1, skin); hairFront("side"); ell(-HR * 0.22, HY + 6, 8, 9, sk2); face(o, 0, true); hoodRim("side"); hatDraw("side"); } },
    { id: "clothB", parent: "body", pv: [0, shY], z: -6, draw: (o) => { HO = o; clothBack("side"); } },
    { id: "hairB", parent: "head", pv: [0, neckY], z: -5, draw: (o) => { HO = o; hoodBack("side"); hairBack("side"); } },
    ...armParts("armNear", "foreNear", 0, "R", 0.5, shade(armCol, DK * 0.6), sk2, 1, -1, undefined, true, 2),
  ];
  const backV = () => [
    ...legParts("legL", "shinL", "footL", -Lx, legW, bot.col, 0.5, undefined, () => shoeAt(-Lx - 3)),
    ...legParts("legR", "shinR", "footR", Lx, legW, shade(bot.col, DK), 0, undefined, () => shoeAt(Lx + 3)),
    { id: "hips", pv: [0, hipY], draw: () => { bottomPiece(); clipY(false, () => drawTorso("back", W2)); hipCap("back", W2); } },
    { id: "body", role: "body", runLean: true, pv: [0, WY], draw: () => { clipY(true, () => drawTorso("back", W2)); } },
    { id: "clothB", parent: "body", pv: [0, shY], draw: () => clothBack("back") },
    ...armParts("armL", "foreL", -AX, "L", 0, armCol, skin, -1, -1, undefined, false),
    ...armParts("armR", "foreR", AX, "R", 0.5, shade(armCol, DK), sk2, 1, 1, undefined, false),
    { id: "neck", parent: "body", pv: [0, shY], draw: () => rr(-10, neckY - 8, 20, 24, 4, shade(skin, -0.12)) },
    { id: "head", parent: "neck", role: "head", pv: [0, neckY], draw: () => { ell(-HR, HY + 4, 8, 8, sk2); ell(HR, HY + 4, 8, 8, sk2); ell(0, HY, HR, HR, skin); hoodBack("back"); hairFront("back"); hatDraw("back"); } },
    { id: "hairB", parent: "head", pv: [0, neckY], draw: (o) => { HO = o; hairBack("back"); } },
  ];
  const C = { id: p.id, elder: !!p.elder, fem, name: p.name || p.id, seed: p.seed ?? hash(String(p.id).length * 7.3) * 50, h: -HY + HR + 30, w: TW * 2 + 40, kind: "human", params: p, hipY, hemY, longTop: long || tunic, shoulderY: shY + 6,
    views: { front: front(0), q3: front(11), side: side(), back: backV() } };
  if (p.tall) C.scale = p.tall;
  return C;
}
// hold a prop: holdR(C, () => { ...draw at hand origin... }); holdL(...) for the left hand; pass null to empty the hand.
// The hand origin is the middle of the palm; the arm hangs along +y. Set st.hands = { R: "grip" } so the fingers close on it.
const holdR = (C, fn) => { C.propR = fn; };
const holdL = (C, fn) => { C.propL = fn; };
