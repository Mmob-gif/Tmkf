// sets3d.js - PLACES built from the story's words, in real centimetres: rooms with walls, doors and windows; buildings with a
// roof, a sign board and steps; roads with lanes, edges and a kachcha shoulder; open ground; the sky and the far horizon.
// Rules (real-world placement):
//  * A road is a strip with a direction. Buildings, shops, dhabas and clinics stand BESIDE the road, set back behind the shoulder
//    (never on the carriageway). Vehicles drive on the road in their lane; people walk on the shoulder or cross it.
//  * A roadside clinic / shop faces the road: its door and sign board are on the road side.
//  * A room has a floor, four walls (with real openings where a door or window is), a ceiling (seen from low angles and wide
//    interior shots), and its light (tube light / bulb objects) lights what is near it.
//  * The sky and the horizon are seen only outdoors or through an open door / window; a far panorama (hills, tree line, town
//    lights) stays at the horizon and turns with the camera's yaw, so a reverse angle shows the other side of the world.
//
// SET3(W, { ground: { col, size }, sky: "night" | "dawn" | "day" | "dusk" | "overcast", horizon: { kind: "hills" | "trees" | "town" | "flat", col },
//           roads: [ ROAD ], rooms: [ ROOM ], extra: (f, add) => {} })
// ROAD = { from: [x, y], to: [x, y], width: 700, shoulder: 180, col, markings: "dashed" | "solid" | "none", edge: true }
// ROOM = { id, x0, y0, x1, y1, h: 290, wall: { col, out, tex, outTex }, floor: { col, tex }, ceiling: { col } | false, t: 14,
//          openings: [{ wall: "N" | "S" | "E" | "W", at: cm from the wall's west / south end, w, z0, z1 }], roof: { over, col, h }, sign: { wall, text, col, bg, icon } }
const SKY = {
  night: { top: "#0b1026", mid: "#18224a", hor: "#2c3866", stars: true, moon: true },
  dawn: { top: "#3c4f8a", mid: "#c58aa2", hor: "#f3c38f" }, day: { top: "#6fb3e8", mid: "#a5d3f2", hor: "#dbeef7" },
  dusk: { top: "#2b2c5c", mid: "#b8607a", hor: "#f0a060" }, overcast: { top: "#8e9aa6", mid: "#b1bac2", hor: "#cfd4d6" },
};
function SET3(WD, o = {}) {
  const set = { o, rooms: [], roads: o.roads || [] };
  WD.stage = set;
  const sky = SKY[o.sky || "day"];
  set.sky = (f) => {
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    const hy = CAM.horizonY(); const gr = g.createLinearGradient(0, hy - H * 1.2, 0, hy); gr.addColorStop(0, sky.top); gr.addColorStop(0.6, sky.mid); gr.addColorStop(1, sky.hor);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (sky.stars) { const r = rng(7); for (let i = 0; i < 260; i++) { const az = r() * 360, el = 4 + r() * 70, p = dirScreen(az, el); if (p) { g.globalAlpha = 0.35 + 0.5 * r() * (0.7 + 0.3 * Math.sin(f * 0.05 + i)); g.fillStyle = "#fff"; g.fillRect(p[0], p[1], 2, 2); } } g.globalAlpha = 1; }
    if (sky.moon) { const p = dirScreen(o.moonAz ?? 220, o.moonEl ?? 28); if (p) { glowC(p[0], p[1], 120, "220,230,255", 0.25); g.fillStyle = "#f4f1e0"; g.beginPath(); g.arc(p[0], p[1], 26, 0, 7); g.fill(); g.fillStyle = sky.mid; g.globalAlpha = 0.9; g.beginPath(); g.arc(p[0] + 11, p[1] - 6, 23, 0, 7); g.fill(); g.globalAlpha = 1; } }
    // far panorama at the horizon
    const hz = o.horizon || { kind: "hills" };
    if (hz.kind !== "flat") { const col = hz.col || (o.sky === "night" ? "#151b38" : "#7d9a8a"), col2 = shade(col, 0.08);
      for (const [layer, amp, c] of [[0, 1, col2], [1, 0.6, col]]) { const pts = []; for (let a = -180; a <= 180; a += 2) { const n = Math.sin(a * 0.05 + layer * 2) * 0.5 + Math.sin(a * 0.13 + layer) * 0.3 + Math.sin(a * 0.31) * 0.2; const el = hz.kind === "trees" ? 1.6 + 0.5 * hash(a * 0.7 + layer) : hz.kind === "town" ? (hash(Math.floor(a / 4) + layer) > 0.4 ? 1.2 + hash(a) * 1.4 : 0.6) : (2.2 + n * 1.6) * amp; pts.push([a, el]); }
        g.fillStyle = c; g.beginPath(); let started = false; for (const [a, el] of pts) { const p = dirScreen(a, el); if (!p) { started = false; continue; } if (!started) { g.moveTo(p[0], H * 2); g.lineTo(p[0], p[1]); started = true; } else g.lineTo(p[0], p[1]); }
        g.lineTo(W * 2, H * 2); g.closePath(); g.fill(); }
      if (hz.kind === "town" && o.sky === "night") { const r = rng(3); for (let i = 0; i < 80; i++) { const p = dirScreen(r() * 360, 0.4 + r() * 1.2); if (p) { g.fillStyle = "rgba(255,210,140,0.8)"; g.fillRect(p[0], p[1], 2, 2); } } } }
    g.restore();
  };
  // ground: one big quad (flat colour) + a ring of soft patches near the camera for texture
  set.items = (f, opt) => {
    const gc = (o.ground && o.ground.col) || "#b59e78", S2 = (o.ground && o.ground.size) || 6000;
    addItem({ name: "ground", layer: -3, hull: { c: [0, 0, -0.5], yaw: 0, h: [S2, S2, 0.5] }, draw: () => { const c = CAM.pos; const q = [[c[0] - S2, c[1] - S2, 0], [c[0] + S2, c[1] - S2, 0], [c[0] + S2, c[1] + S2, 0], [c[0] - S2, c[1] + S2, 0]]; fillSP(projPoly(q), hazeC(shadeFace(gc, [0, 0, 1], [c[0], c[1], 0], 3), [c[0] + CAM.F[0] * 2000, c[1] + CAM.F[1] * 2000, 0]), 0);
      if (o.ground && o.ground.patches !== false) { const r = rng(11); for (let i = 0; i < 160; i++) { const x = Math.round(c[0] / 400) * 400 + (r() - 0.5) * 4000, y = Math.round(c[1] / 400) * 400 + (r() - 0.5) * 4000, rr = 30 + r() * 90; if (onRoad(x, y)) continue; const pts = []; for (let k = 0; k < 10; k++) { const t = k / 10 * Math.PI * 2; pts.push([x + Math.cos(t) * rr, y + Math.sin(t) * rr * 0.6, 0.05]); } fillSP(projPoly(pts), shade(gc, (r() - 0.5) * 0.12), 0, 0.6); } } } });
    for (const R of set.roads) roadItems(R);
    for (const rm of set.rooms) roomItems(rm, f, opt);
    if (o.extra) o.extra(f, addItem);
  };
  const onRoad = (x, y) => set.roads.some((R) => { const d = roadLocal(R, x, y); return Math.abs(d[1]) < R.width / 2 + (R.shoulder ?? 180) * 0.6 && d[0] > -100 && d[0] < R._len + 100; });
  set.room = (rm) => { set.rooms.push(rm); return rm; };
  set.post = o.post || null;
  for (const rm of o.rooms || []) set.room(rm);
  return set;
}
// a direction (compass azimuth, elevation deg) at infinity -> screen point (null when behind the camera)
function dirScreen(az, el) { const d = [Math.sin(az * D2R) * Math.cos(el * D2R), Math.cos(az * D2R) * Math.cos(el * D2R), Math.sin(el * D2R)]; const c = [V3.dot(d, CAM.R), V3.dot(d, CAM.U), V3.dot(d, CAM.F)]; if (c[2] < 0.05) return null; return [W / 2 + (c[0] / c[2]) * CAM.fpx, H / 2 - (c[1] / c[2]) * CAM.fpx]; }
// road frame: u along the road from `from`, v to its left (+) / right (-)
function roadLocal(R, x, y) { const d = [R.to[0] - R.from[0], R.to[1] - R.from[1]], l = Math.hypot(d[0], d[1]); R._len = l; const u = [d[0] / l, d[1] / l]; const px = x - R.from[0], py = y - R.from[1]; return [px * u[0] + py * u[1], -px * u[1] + py * u[0]]; }
function roadItems(R) {
  const d = [R.to[0] - R.from[0], R.to[1] - R.from[1]], l = Math.hypot(d[0], d[1]), u = [d[0] / l, d[1] / l], v = [-u[1], u[0]], w2 = (R.width || 700) / 2, sh = R.shoulder ?? 180; R._len = l;
  const pt = (s, t, z = 0) => [R.from[0] + u[0] * s + v[0] * t, R.from[1] + u[1] * s + v[1] * t, z];
  const yaw = Math.atan2(u[0], u[1]) / D2R, c = pt(l / 2, 0, 0);
  addItem({ name: "road", layer: -2, hull: { c, yaw, h: [w2 + sh, l / 2, 0.5] }, draw: () => {
    const seg = 600; for (let s = 0; s < l; s += seg) { const s2 = Math.min(l, s + seg);
      fillSP(projPoly([pt(s, -w2 - sh, 0.1), pt(s2, -w2 - sh, 0.1), pt(s2, w2 + sh, 0.1), pt(s, w2 + sh, 0.1)]), hazeC(R.shoulderCol || "#a98f6a", pt(s, 0)), 0);
      fillSP(projPoly([pt(s, -w2, 0.2), pt(s2, -w2, 0.2), pt(s2, w2, 0.2), pt(s, w2, 0.2)]), hazeC(R.col || "#4a4a50", pt(s, 0)), 1);
      if (R.edge !== false) for (const t of [-w2 + 25, w2 - 25]) fillSP(projPoly([pt(s, t - 6, 0.3), pt(s2, t - 6, 0.3), pt(s2, t + 6, 0.3), pt(s, t + 6, 0.3)]), hazeC("#e8e4d8", pt(s, t)), 0);
    }
    if ((R.markings || "dashed") !== "none") for (let s = 0; s < l; s += 900) { const s2 = Math.min(l, s + (R.markings === "solid" ? 900 : 450)); fillSP(projPoly([pt(s, -6, 0.3), pt(s2, -6, 0.3), pt(s2, 6, 0.3), pt(s, 6, 0.3)]), hazeC("#f0e6b0", pt(s, 0)), 0); }
  } });
}
// ROOM: walls as boxes around openings (doors / windows are real holes: through them you see what is outside)
function roomItems(rm, f, opt) {
  const t = rm.t || 14, h = rm.h || 290, wc = (rm.wall && rm.wall.col) || "#e6dcc6", oc = (rm.wall && rm.wall.out) || shade(wc, -0.05);
  const inside = CAM.pos[0] > rm.x0 && CAM.pos[0] < rm.x1 && CAM.pos[1] > rm.y0 && CAM.pos[1] < rm.y1 && CAM.pos[2] < h;
  const cut = opt && opt.cut ? (opt.cut === true ? ["N", "S", "E", "W"] : opt.cut) : [];
  // floor
  const fc = (rm.floor && rm.floor.col) || "#c9b99a";
  addItem({ name: rm.id + ":floor", layer: -2, hull: { c: [(rm.x0 + rm.x1) / 2, (rm.y0 + rm.y1) / 2, 0.3], yaw: 0, h: [(rm.x1 - rm.x0) / 2, (rm.y1 - rm.y0) / 2, 0.3] }, draw: () => {
    const q = [[rm.x0, rm.y0, 0.6], [rm.x1, rm.y0, 0.6], [rm.x1, rm.y1, 0.6], [rm.x0, rm.y1, 0.6]]; if (rm.floor && rm.floor.tex) { const n = 4; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x0 = L(rm.x0, rm.x1, i / n), x1 = L(rm.x0, rm.x1, (i + 1) / n), y0 = L(rm.y0, rm.y1, j / n), y1 = L(rm.y0, rm.y1, (j + 1) / n); const qq = [[x0, y1, 0.6], [x1, y1, 0.6], [x1, y0, 0.6], [x0, y0, 0.6]]; const sp = projPoly(qq); if (sp && sp.length === 4) texQuad(sp, rm.floor.tex, 1, false, "fl" + rm.id + i + j); else fillSP(sp, fc, 1); } }
    else fillSP(projPoly(q), shadeFace(fc, [0, 0, 1], q[0], 3), 1); } });
  // walls: N (y1, faces -y inside), S (y0), E (x1), W (x0). Each wall runs from its west / south end.
  const walls = { S: { a: [rm.x0, rm.y0], b: [rm.x1, rm.y0], n: [0, 1] }, N: { a: [rm.x0, rm.y1], b: [rm.x1, rm.y1], n: [0, -1] }, W: { a: [rm.x0, rm.y0], b: [rm.x0, rm.y1], n: [1, 0] }, E: { a: [rm.x1, rm.y0], b: [rm.x1, rm.y1], n: [-1, 0] } };
  for (const k in walls) {
    if (cut.includes(k) || (rm.skip || []).includes(k)) continue;
    const wdef = walls[k], len = Math.hypot(wdef.b[0] - wdef.a[0], wdef.b[1] - wdef.a[1]), ux = (wdef.b[0] - wdef.a[0]) / len, uy = (wdef.b[1] - wdef.a[1]) / len;
    const ops = (rm.openings || []).filter((q) => q.wall === k).sort((p, q) => p.at - q.at);
    // pieces: [s0, s1, z0, z1]
    const pieces = []; let s = 0;
    for (const op of ops) { if (op.at > s) pieces.push([s, op.at, 0, h]); const z0 = op.z0 ?? 0, z1 = op.z1 ?? 210; if (z0 > 0) pieces.push([op.at, op.at + op.w, 0, z0]); if (z1 < h) pieces.push([op.at, op.at + op.w, z1, h]); s = op.at + op.w; }
    if (s < len) pieces.push([s, len, 0, h]);
    const yaw = Math.atan2(ux, uy) / D2R - 90; // local +y = wall normal
    pieces.forEach(([s0, s1, z0, z1], i) => {
      const cx = wdef.a[0] + ux * (s0 + s1) / 2 - wdef.n[0] * t / 2, cy = wdef.a[1] + uy * (s0 + s1) / 2 - wdef.n[1] * t / 2;
      const T = T3.make([cx, cy, z0], Math.atan2(wdef.n[0], wdef.n[1]) / D2R); void yaw;
      const cols = { front: wc, back: oc, left: shade(wc, -0.04), right: shade(wc, -0.04), top: shade(wc, -0.1), bottom: shade(wc, -0.12) };
      const tex = {}; if (rm.wall && rm.wall.tex) tex.front = rm.wall.tex; if (rm.wall && rm.wall.outTex) tex.back = rm.wall.outTex;
      addItem({ name: `${rm.id}:${k}${i}`, layer: 0, hull: { c: [cx, cy, (z0 + z1) / 2], yaw: T3.yawOf(T), h: [(s1 - s0) / 2 + 0.5, t / 2, (z1 - z0) / 2] }, wall: true,
        draw: () => drawBox(T, [0, 0, (z1 - z0) / 2], [(s1 - s0) / 2, t / 2, (z1 - z0) / 2], cols, { tex, tones: 3 }) });
    });
  }
  // ceiling (inside only)
  if (rm.ceiling !== false && inside) { const cc = (rm.ceiling && rm.ceiling.col) || shade(wc, 0.04); addItem({ name: rm.id + ":ceil", layer: 0, hull: { c: [(rm.x0 + rm.x1) / 2, (rm.y0 + rm.y1) / 2, h + 3], yaw: 0, h: [(rm.x1 - rm.x0) / 2, (rm.y1 - rm.y0) / 2, 3] }, draw: () => { fillSP(projPoly([[rm.x0, rm.y1, h], [rm.x1, rm.y1, h], [rm.x1, rm.y0, h], [rm.x0, rm.y0, h]]), shade(cc, -0.12), 1); } }); }
  // roof slab with an overhang (outside view) + sign board
  if (rm.roof !== false && !inside && !(opt && opt.plan)) { const ov = (rm.roof && rm.roof.over) ?? 40, rc = (rm.roof && rm.roof.col) || "#8a8a86", rh = (rm.roof && rm.roof.h) || 14;
    const T = T3.make([(rm.x0 + rm.x1) / 2, (rm.y0 + rm.y1) / 2, h], 0); addItem({ name: rm.id + ":roof", layer: 0, hull: { c: [T.t[0], T.t[1], h + rh / 2], yaw: 0, h: [(rm.x1 - rm.x0) / 2 + ov, (rm.y1 - rm.y0) / 2 + ov, rh / 2] }, draw: () => drawBox(T, [0, 0, rh / 2], [(rm.x1 - rm.x0) / 2 + ov, (rm.y1 - rm.y0) / 2 + ov, rh / 2], rc, { tones: 3 }) }); }
  if (rm.sign) { const sg = rm.sign, wdef = walls[sg.wall || "S"], n = wdef.n, ux = (wdef.b[0] - wdef.a[0]), uy = (wdef.b[1] - wdef.a[1]), l = Math.hypot(ux, uy), at = sg.at ?? l / 2;
    const cx = wdef.a[0] + ux / l * at - n[0] * (t + 4), cy = wdef.a[1] + uy / l * at - n[1] * (t + 4), T = T3.make([cx, cy, sg.z ?? h - 70], Math.atan2(-n[0], -n[1]) / D2R), sw = sg.w || 220, shh = sg.h || 60;
    const texf = TEX.sign(sg.text, { bg: sg.bg || "#f4efe2", col: sg.col || "#c0392b", icon: sg.icon || "cross" });
    addItem({ name: rm.id + ":sign", layer: 0, hull: { c: [cx, cy, (sg.z ?? h - 70) + shh / 2], yaw: T3.yawOf(T), h: [sw / 2, 3, shh / 2] }, draw: () => drawBox(T, [0, 0, shh / 2], [sw / 2, 3, shh / 2], { front: sg.bg || "#f4efe2", back: "#6b5a48", left: "#6b5a48", right: "#6b5a48", top: "#6b5a48", bottom: "#6b5a48" }, { tex: { front: texf } }) }); }
}
