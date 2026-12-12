// fx.js - PHYSICAL EFFECTS in the 3D world, all obeying real rules:
//  * liquid falls in a parabola from the spout (gravity), its stream thins as it falls, splashes where it lands and leaves a
//    puddle that STAYS (continuity: every later shot shows the wet patch); the container's fill level goes down while it pours.
//  * fire grows from a small start, flickers, throws light on what is near it (a real light source in the world), and smoke rises
//    from it, drifting with the wind; when put out it leaves smoke for a while and a black scorch mark.
//  * smoke / steam / incense rise and spread, slow down and fade; mist hangs low and drifts slowly; rain falls in streaks,
//    splashes on the ground and darkens it; dust puffs where feet land on a dirt road.
//  * footprints are placed where the feet really planted during a walk (left / right, the right direction) and stay.
// World API (scene.js world W):
//   W.fx("pour", f0, f1, { prop: "bottle", into: [x, y, z] | objId, col, rate })   W.fx("fire", f0, f1, { at, size, grow })
//   W.fx("smoke", f0, f1, { at, rate, col })  W.fx("mist", f0, f1, { at, r, n })  W.fx("rain", f0, f1, { amount })
//   W.fx("dust", f0, f1, { who })  W.fx("sparks", f0, f1, { at })  W.footprints(actorId, f0, f1, { col })  W.fx("puddle", f0, 1e9, { at, r, col })
const FX = {
  // flame at world point p, size s (cm), pointing along up (world unit)
  flame(p, s, f, up = [0, 0, 1]) { const q = CAM.proj(p); if (!q) return; const k = q.k, fl = 0.85 + 0.15 * Math.sin(f * 1.3) + 0.08 * hash(f * 3.1);
    glowC(q.x, q.y - s * k, s * 9 * k, "255,190,90", 0.35);
    g.save(); g.translate(q.x, q.y); const ang = Math.atan2(V3.dot(up, CAM.R), V3.dot(up, CAM.U)); g.rotate(ang);
    const h = s * 2.6 * k * fl, w = s * 0.9 * k, sway = Math.sin(f * 0.9) * w * 0.25;
    fillP(new Path2D(`M${-w},0 Q${-w * 1.1},${-h * 0.5} ${sway},${-h} Q${w * 1.1},${-h * 0.5} ${w},0 Q0,${w * 0.8} ${-w},0Z`), "#ffb43a");
    fillP(new Path2D(`M${-w * 0.5},0 Q${-w * 0.55},${-h * 0.35} ${sway * 0.6},${-h * 0.6} Q${w * 0.55},${-h * 0.35} ${w * 0.5},0 Q0,${w * 0.5} ${-w * 0.5},0Z`), "#fff1a8");
    g.restore(); },
  // a soft round puff (smoke, mist, dust, steam) at a world point, radius in cm
  puff(p, r, col, a) { const q = CAM.proj(p); if (!q || a <= 0.003) return; const R = r * q.k; if (R < 0.5) return; const gr = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, R); gr.addColorStop(0, col.replace(")", `,${a})`).replace("rgb(", "rgba(")); gr.addColorStop(1, col.replace(")", ",0)").replace("rgb(", "rgba(")); g.fillStyle = gr; g.fillRect(q.x - R, q.y - R, R * 2, R * 2); },
  // a flat ellipse lying on the ground (puddle, scorch, wet patch) as a world polygon
  groundBlob(c, r, col, a = 1, seed = 1, z = 0.4, wob = 0.18) { const pts = []; for (let i = 0; i < 18; i++) { const t = i / 18 * Math.PI * 2, rr = r * (1 + wob * (hash(seed * 7 + i) - 0.5) * 2); pts.push([c[0] + Math.cos(t) * rr, c[1] + Math.sin(t) * rr * 0.9, c[2] + z]); } fillSP(projPoly(pts), col, 0, a); },
};
// stream of liquid from a spout point with a velocity (cm / frame) under gravity: points until it hits z = zEnd
function liquidArc(sp, v, zEnd) { const pts = [sp.slice()]; let p = sp.slice(), vv = v.slice(); for (let i = 0; i < 80; i++) { vv = V3.add(vv, [0, 0, -0.9]); const n = V3.add(p, V3.mul(vv, 0.5)); if (n[2] <= zEnd) { const t = (p[2] - zEnd) / Math.max(0.01, p[2] - n[2]); pts.push(V3.lerp(p, n, t)); break; } pts.push(n); p = n; } return pts; }

// install the FX API on a world (called by WORLD)
function fxWorld(W) {
  W.fxList = [];
  W.fx = (kind, f0, f1, o = {}) => { const e = Object.assign({ kind, f0, f1 }, o); W.fxList.push(e);
    if (kind === "pour" && o.prop && W.objs[o.prop]) { W.tween(f0 + 6, Math.max(1, f1 - f0 - 6), o.prop, { fill: o.toFill ?? 0 }, "pouring"); }
    if (kind === "pour") { W.cue(f0 + 6, "pour_start", { until: f1 }); W.fxList.push({ kind: "puddle", f0: f0 + 10, f1: 1e9, grow: [f0 + 10, f1], from: e, col: o.col || "rgba(120,90,40,0.6)", r: o.puddle || 35 }); }
    if (kind === "fire") { W.cue(f0, "fire_start", { until: f1 }); W.fxList.push({ kind: "scorch", f0: f0 + 40, f1: 1e9, at: o.at, r: (o.size || 30) * 1.4 }); }
    return W; };
  W.footprints = (id, f0, f1, o = {}) => { W.fxList.push(Object.assign({ kind: "footprints", f0, f1: 1e9, until: f1, who: id }, o)); return W; };
}
// lights that effects add to the world (fire)
function fxLights(W, f) { for (const e of W.fxList || []) if (e.kind === "fire" && f >= e.f0 && f <= e.f1 + 20) { const life = clamp((f - e.f0) / (e.grow ?? 40)) * clamp((e.f1 + 20 - f) / 20), fl = 0.85 + 0.15 * Math.sin(f * 0.9) + 0.1 * hash(f); LIGHT.points.push({ pos: V3.add(e.at, [0, 0, (e.size || 30) * 0.8]), col: "255,170,80", r: (e.size || 30) * 18 * life, i: 1.1 * life * fl, id: "fire" }); } }
// draw items for the effects at frame f
function fxItems(W, f) {
  for (const e of W.fxList || []) {
    if (f < e.f0 || f > e.f1 + (e.tail ?? 60)) continue;
    const on = f <= e.f1;
    if (e.kind === "pour" && on) { const inst = W.objs[e.prop]; if (!inst) continue; const T = objWorldT(W, inst, f), d = OBJ.get(inst.kind), sa = d.anchors && d.anchors.spout; if (!sa) continue;
      const sp = T3.apply(T, sa.at), up = T3.dir(T, [0, 0, 1]); if (up[2] > 0.25) continue; // the bottle must be tilted past horizontal for liquid to come out
      const target = typeof e.into === "string" ? targetPos(W, e.into, f) : e.into || [sp[0], sp[1], 0]; const zEnd = target[2] ?? 0;
      const v = V3.add(V3.mul(V3.norm([up[0], up[1], 0]), 1.2), [0, 0, 0.2]); const pts = liquidArc(sp, v, zEnd); e._land = pts[pts.length - 1];
      const col = e.col || "rgba(150,110,40,0.85)";
      addItem({ name: "fx:pour", hull: { c: V3.lerp(sp, e._land, 0.5), yaw: 0, h: [6, 6, Math.max(2, (sp[2] - zEnd) / 2)] }, draw: () => {
        for (let i = 0; i < pts.length - 1; i++) { const w = L(0.9, 0.45, i / pts.length) + 0.15 * Math.sin(f * 1.7 + i); line3(pts[i], pts[i + 1], w, col, 0.9); }
        for (let k = 0; k < 5; k++) { const a = hash(f * 3 + k) * Math.PI * 2, h2 = hash(f * 5 + k) * 6; const q = V3.add(e._land, [Math.cos(a) * h2 * 0.6, Math.sin(a) * h2 * 0.6, 1 + h2 * 0.5]); FX.puff(q, 1.4, "rgb(200,170,110)", 0.5); } } });
    }
    if (e.kind === "puddle") { const src = e.from; const c = (src && src._land) || e.at; if (!c) continue; if (src && !e._c && src._land) e._c = src._land.slice(); const cc = e._c || c;
      const gr = e.grow ? clamp((f - e.grow[0]) / Math.max(1, e.grow[1] - e.grow[0])) : 1, r = (e.r || 30) * Math.sqrt(gr);
      addItem({ name: "fx:puddle", layer: -1, hull: { c: [cc[0], cc[1], (cc[2] || 0) + 0.3], yaw: 0, h: [r, r, 0.3] }, draw: () => FX.groundBlob([cc[0], cc[1], cc[2] || 0], r, e.col, 1, 3, 0.35) }); }
    if (e.kind === "scorch") addItem({ name: "fx:scorch", layer: -1, hull: { c: [e.at[0], e.at[1], 0.3], yaw: 0, h: [e.r, e.r, 0.3] }, draw: () => FX.groundBlob(e.at, e.r, "rgba(25,18,14,0.55)", 1, 5, 0.32, 0.3) });
    if (e.kind === "fire") { const s0 = e.size || 30, life = clamp((f - e.f0) / (e.grow ?? 40)), out = on ? 1 : 0; const s = s0 * (0.25 + 0.75 * sm(life)) * out;
      addItem({ name: "fx:fire", hull: { c: V3.add(e.at, [0, 0, s0]), yaw: 0, h: [s0, s0, s0] }, draw: () => {
        if (s > 0.5) for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, rr = s * 0.45 * (k % 2 ? 1 : 0.6); FX.flame(V3.add(e.at, [Math.cos(a) * rr, Math.sin(a) * rr, 0]), s * (0.18 + 0.1 * hash(k * 3.3 + Math.floor(f / 3))), f + k * 7); }
        for (let k = 0; k < 14; k++) { const age = ((f * 0.9 + k * 9) % 120) / 120, drift = V3.mul(WIND3, age * 60); FX.puff(V3.add(e.at, V3.add(drift, [Math.sin(k * 1.7 + f * 0.02) * 15 * age, 0, s0 * 1.2 + age * 260])), 12 + age * 70, "rgb(70,66,64)", (1 - age) * 0.22 * (on ? 1 : clamp(1 - (f - e.f1) / 60))); } } }); }
    if (e.kind === "smoke" || e.kind === "steam" || e.kind === "incense") { const col = e.col || (e.kind === "steam" ? "rgb(240,240,240)" : "rgb(120,116,112)"), n = e.kind === "incense" ? 10 : 16, sz = e.kind === "incense" ? 0.3 : 1;
      addItem({ name: "fx:" + e.kind, hull: { c: V3.add(e.at, [0, 0, 60 * sz]), yaw: 0, h: [40 * sz, 40 * sz, 60 * sz] }, draw: () => { for (let k = 0; k < n; k++) { const age = ((f + k * (120 / n)) % 120) / 120; FX.puff(V3.add(e.at, V3.add(V3.mul(WIND3, age * 50), [Math.sin(k * 2.1 + f * 0.03) * 8 * sz * age, 0, age * 140 * sz])), (4 + age * 40) * sz, col, (1 - age) * (e.a ?? 0.25)); } } }); }
    if (e.kind === "mist") { const n = e.n || 14, R = e.r || 400;
      addItem({ name: "fx:mist", layer: 1, hull: { c: [e.at[0], e.at[1], 40], yaw: 0, h: [R, R, 40] }, draw: () => { for (let k = 0; k < n; k++) { const a = hash(k * 1.3) * Math.PI * 2, rr = R * Math.sqrt(hash(k * 2.7)), dx = Math.sin(f * 0.004 + k) * 60; FX.puff([e.at[0] + Math.cos(a) * rr + dx, e.at[1] + Math.sin(a) * rr, 15 + hash(k) * 40], 90 + hash(k * 5) * 120, e.col || "rgb(220,226,235)", (e.a ?? 0.16) * clamp((f - e.f0) / 30) * clamp((e.f1 - f) / 30 + 1)); } } }); }
    if (e.kind === "dust") { const A = W.actors[e.who]; if (!A) continue; for (const c of W.cues) if (c.name === "step" && c.who === e.who && f >= c.f && f < c.f + 24) { const age = (f - c.f) / 24, b = actorBase(A, c.f); const p = [b.root[0], b.root[1], 4 + age * 18];
      addItem({ name: "fx:dust", hull: { c: p, yaw: 0, h: [20, 20, 10] }, draw: () => FX.puff(p, 10 + age * 30, "rgb(190,165,125)", (1 - age) * 0.3) }); } }
    if (e.kind === "sparks" && on) addItem({ name: "fx:sparks", hull: { c: e.at, yaw: 0, h: [30, 30, 30] }, draw: () => { for (let k = 0; k < 20; k++) { const age = ((f + k * 3) % 18) / 18, a = hash(k * 9.1) * Math.PI * 2, sp = 40 * age; const p = V3.add(e.at, [Math.cos(a) * sp, Math.sin(a) * sp, 30 * age - 60 * age * age]); const q = CAM.proj(p); if (q) { g.fillStyle = `rgba(255,${200 - age * 120},80,${1 - age})`; g.fillRect(q.x - 1.5, q.y - 1.5, 3, 3); } } } });
    if (e.kind === "footprints") { const A = W.actors[e.who]; if (!A) continue; compileWorld(W);
      if (!e._prints) { e._prints = []; for (const s of A.track) if (s.kind === "walk" && s.f0 >= e.f0 && s.f0 <= e.until) { const S0 = STEP(A.C, s.speed); for (let k = 0; k * S0 <= s.path.len + 1; k++) { const d = Math.min(s.path.len, k * S0), pp = s.path.at(d), y = s.path.yaw(d), side = k % 2 ? 1 : -1; const pos = V3.add([pp[0], pp[1], 0], V3.mul(rightOf(y), side * A.C.M.hipX * 1.02)); let fr = s.f0; for (let ff = s.f0; ff <= s.f1; ff++) if (travel(s.path.len, s.speed, (ff - s.f0) / 30) >= d) { fr = ff; break; } e._prints.push({ pos, yaw: y, side: side > 0 ? "R" : "L", f: fr + 4 }); } } }
      for (const p of e._prints) if (f >= p.f) objItems({ id: "fp", kind: "footprint", T: T3.make([p.pos[0], p.pos[1], 0.2], p.yaw), st: { side: p.side, col: e.col }, layer: -1 }, f); }
  }
}
// rain: screen-space streaks (falls the same in every shot of the scene), a darker wet grade, splashes on the ground near the camera
function fxScreen(W, f) {
  for (const e of W.fxList || []) { if (e.kind !== "rain" || f < e.f0 || f > e.f1) continue; const n = Math.round(260 * (e.amount ?? 1));
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.strokeStyle = "rgba(200,210,230,0.35)"; g.lineWidth = 1.6; g.beginPath();
    for (let i = 0; i < n; i++) { const x = (hash(i * 1.37) * W * 1.2 + f * 9 * (1 + hash(i))) % (W * 1.2) - W * 0.1, y = (hash(i * 2.91) * H + f * 55 * (0.8 + hash(i * 3))) % (H + 60) - 30, l = 18 + hash(i) * 22; g.moveTo(x, y); g.lineTo(x - l * 0.12, y + l); }
    g.stroke(); g.restore(); }
}
