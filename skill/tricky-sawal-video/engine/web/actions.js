// actions.js - ready-made interactions with objects: hold, pick up, put down, throw, catch, push, pull, carry, kick, dribble,
// give, point, wave, thumbs-up, clap, and body moves: squat, sit (chair or ground), kneel.
// Knees and elbows bend on their own (legs: thigh + shin, arms: upper arm + forearm). One call per character per frame draws the character AND the object in the right place:
//   doAct(C, view, st, { kind, f0, dur, hand: "R"|"L", obj, from, to, arc, flight, spin, offset })
// st is the usual act() state (x, y, s, f, flip, mode, talk, look...). Times are absolute frames: the action runs f0 .. f0+dur.
// obj(rot) draws the object centred on (0, 0) (use a PROP.* maker or draw your own); from / to are WORLD points [x, y].
// Interactions read best in side or q3 views (arms move toward the camera badly in front view). Front view works for
// carry, wave, clap, point-outward and overhead throws.
const PROP = {
  ball: (r = 16, col = "#e0453a") => (rot = 0) => { g.save(); g.rotate(rot); ellT(0, 0, r, r, col); curve(`M${-r * 0.7},${-r * 0.5} Q0,0 ${-r * 0.7},${r * 0.5}`, "#fff", r * 0.15); g.restore(); },
  stone: (r = 14, col = "#8a8f99") => (rot = 0) => { g.save(); g.rotate(rot); polyT([[-r, 2], [-r * 0.6, -r * 0.8], [r * 0.5, -r * 0.9], [r, 0], [r * 0.5, r * 0.8], [-r * 0.6, r * 0.7]], col, 0); g.restore(); },
  box: (w = 70, h = 56, col = "#c48a4e") => (rot = 0) => { g.save(); g.rotate(rot); rrT(-w / 2, -h / 2, w, h, 4, col); rr(-w / 2, -5, w, 10, 2, shade(col, -0.18)); g.restore(); },
  pot: (r = 30, col = "#c26a3a") => (rot = 0) => { g.save(); g.rotate(rot); ellT(0, 6, r, r * 0.9, col); rr(-r * 0.4, -r * 1.05, r * 0.8, r * 0.4, 6, shade(col, -0.1)); g.restore(); },
  doko: (w = 80, h = 90, col = "#b5874a") => (rot = 0) => { g.save(); g.rotate(rot); polyT([[-w / 2, -h / 2], [w / 2, -h / 2], [w * 0.3, h / 2], [-w * 0.3, h / 2]], col, 0); for (let i = 1; i < 4; i++) stroke([[-w / 2 + i * 4, -h / 2 + i * h / 4], [w / 2 - i * 4, -h / 2 + i * h / 4]], shade(col, -0.2), 3); g.restore(); },
  stick: (len = 110, col = "#7a4a2a") => (rot = 0) => { g.save(); g.rotate(rot); rr(-5, -len / 2, 10, len, 5, col); g.restore(); },
  book: (w = 44, h = 56, col = "#2b7bd4") => (rot = 0) => { g.save(); g.rotate(rot); rrT(-w / 2, -h / 2, w, h, 4, col); rr(-w / 2 + 4, -h / 2 + 4, 6, h - 8, 2, shade(col, 0.3)); g.restore(); },
  phone: (col = "#2b2b3a") => (rot = 0) => { g.save(); g.rotate(rot); rr(-11, -20, 22, 40, 5, col); rr(-8, -16, 16, 30, 3, "#6fb3e8"); g.restore(); },
  cup: (col = "#f4efe2") => (rot = 0) => { g.save(); g.rotate(rot); rrT(-12, -14, 24, 28, 5, col); curve("M12,-6 Q22,-2 12,6", col, 4); g.restore(); },
  flower: (col = "#e0453a") => (rot = 0) => { g.save(); g.rotate(rot); stroke([[0, 0], [0, 40]], "#2e9e5b", 4); for (let i = 0; i < 5; i++) ell(Math.cos(i * 1.26) * 8, Math.sin(i * 1.26) * 8 - 4, 7, 7, col); ell(0, -4, 5, 5, "#f2c230"); g.restore(); },
  cart: (w = 150, h = 80, col = "#a5643c") => (rot = 0) => { g.save(); g.rotate(rot); rrT(-w / 2, -h, w, h * 0.7, 6, col); ell(-w * 0.3, -h * 0.15, 18, 18, "#3a3a48"); ell(w * 0.3, -h * 0.15, 18, 18, "#3a3a48"); g.restore(); },
};
const handPartId = (C, view, key) => { const p = C.views[view].find((q) => q.handKey === key); return p && p.id; };
const legPartId = (C, view) => { const ids = C.views[view].map((p) => p.id); return ["legNear", "legR", "legFn", "legL"].find((i) => ids.includes(i)); };
// arc flight from p0 to p1 over n frames, peak height h above the higher end
const arcAt = (p0, p1, u, h) => [L(p0[0], p1[0], u), L(p0[1], p1[1], u) - h * 4 * u * (1 - u)];

// two-bone leg solve in the side-view plane (local units): hip H, ankle target A, thigh T, shin S; the knee bends forward (+x).
// Returns [thigh, shin] angles in radians, measured from straight down toward +x.
function legIK(H, A, T, S) {
  const dx = A[0] - H[0], dy = A[1] - H[1], D = Math.max(1, Math.min(Math.hypot(dx, dy), T + S - 0.01)), phi = Math.atan2(dx, dy);
  const a1 = Math.acos(Math.max(-1, Math.min(1, (T * T + D * D - S * S) / (2 * T * D))));
  const p1 = phi + a1, K = [H[0] + T * Math.sin(p1), H[1] + T * Math.cos(p1)];
  return [p1, Math.atan2(A[0] - K[0], A[1] - K[1])];
}
const armRootId = (C, view, key) => { const p = C.views[view].find((q) => q.armKey === key); return p ? p.id : handPartId(C, view, key); };
const foreId = (C, view, key) => { const p = C.views[view].find((q) => q.foreKey === key); return p && p.id; };
// 0 -> 1 -> 0 envelope for actions that go down and come back up: A.in frames to get there, A.out frames to come back (0 / A.stay = stays)
const envAt = (A, fr) => { const i = A.in ?? 14, o = A.stay ? 0 : A.out ?? 14; return sm(clamp((fr - A.f0) / i)) - (o ? sm(clamp((fr - (A.f0 + A.dur - o)) / o)) : 0); };

function doAct(C, view, st, A) {
  // nobody can reach the ground facing the camera with straight legs: pickup / putdown always turn the character side-on to bend
  if ((A.kind === "pickup" || A.kind === "putdown") && !/side/.test(view)) { const sv = Object.keys(C.views).find((v) => /side/.test(v)); if (sv) view = sv; }
  const f = st.f, k = A.hand || "R", ok = k === "R" ? "L" : "R", side = /side/.test(view), V = C.views[view], R2D = 180 / Math.PI;
  // fwd: rotation sign that swings this arm forward (side view) / outward-up (front view)
  const fwdOf = (key) => (side ? -1 : key === "R" ? -1 : 1);
  const T = (fr) => clamp((fr - A.f0) / A.dur);
  const legDims = () => { const th = V.find((p) => p.role === "leg"), sh = th && V.find((p) => p.parent === th.id && p.role === "shin"), ft = sh && V.find((p) => p.parent === sh.id);
    return th && sh && ft ? { hipY: th.pv[1], T: sh.pv[1] - th.pv[1], S: ft.pv[1] - sh.pv[1], AY: ft.pv[1] } : null; };
  const poseAt = (fr) => {
    const st2 = {}; // head values set by head actions
    const t = T(fr), pose = Object.assign({}, st.pose), hands = Object.assign({ R: "relax", L: "relax" }, st.hands);
    // F = shoulder (swing the whole arm forward by deg), E = elbow (bend the forearm by deg).
    // Side view: real rotations. Front / back view: a forward arm points at the camera, so it is foreshortened (shorter, not swung
    // sideways); how = "out" swings it out to the side instead (wave, point sideways, cheer). The hand keeps its full size.
    const Fa = {}, Fm = {}, inw = (key) => (key === "R" ? 1 : -1) * (view === "back" ? -1 : 1);
    const handId = (key) => { const p = V.find((q) => q.handKey === key && q.role === "palm"); return p && p.id; };
    const F = (deg, key = k, how = "fwd") => { Fa[key] = deg; Fm[key] = how; const id = armRootId(C, view, key);
      if (side || how === "out") { pose[id] = { r: fwdOf(key) * deg }; return; }
      const c = Math.cos(deg / R2D); pose[id] = { r: (c < 0 ? 180 : 0) + inw(key) * 5, sy: Math.max(0.3, Math.abs(c)) }; fixHand(key); };
    const E = (deg, key = k) => { const id = foreId(C, view, key); if (!id) return; const fl = V.find((p) => p.id === id).flex ?? -1;
      if (side || Fm[key] !== "fwd") { pose[id] = { r: fl * deg }; return; }
      const a = (Fa[key] || 0) / R2D, c1 = Math.cos(a), c2 = Math.cos(a + deg / R2D), flip = (c1 < 0) !== (c2 < 0);
      pose[id] = { r: (flip ? 180 : 0) + inw(key) * 4, sy: Math.max(0.3, Math.abs(c2)) / Math.max(0.3, Math.abs(c1)) }; fixHand(key); };
    const fixHand = (key) => { const h = handId(key), a = armRootId(C, view, key), fo = foreId(C, view, key); if (!h) return; const sy = ((pose[a] && pose[a].sy) || 1) * ((fo && pose[fo] && pose[fo].sy) || 1); pose[h] = { sy: 1 / sy }; };
    let lean = 0, legOut = false, bodyT = null, footFlat = false;
    // lower(o): move the hips (o.dx back/forward, o.dy down) while the feet stay planted; knees bend by themselves (two-bone solve).
    // o.feet = { legId: x offset of that foot }, o.fix = { legId: [thighDeg, kneeDeg, footDeg] } for a set pose, o.toe, o.frog (front: knees open outward), o.drape (side: how far a kurta / dress lies over the lap)
    const lower = (o) => {
      const dx = o.dx || 0, dy = o.dy || 0;
      let lapA = 0, kneeY = null;
      for (const th of V.filter((p) => p.role === "leg")) {
        const sh = V.find((p) => p.parent === th.id && p.role === "shin"), ft = sh && V.find((p) => p.parent === sh.id);
        if (!sh || !ft) { pose[th.id] = Object.assign({}, pose[th.id], { tx: side ? dx : 0, ty: dy }); continue; }
        let p1, p2; const fix = o.fix && o.fix[th.id];
        if (fix) { p1 = -fix[0] / R2D; p2 = p1 - fix[1] / R2D; }
        else [p1, p2] = legIK([dx, th.pv[1] + dy], [(o.feet && o.feet[th.id]) ?? o.foot ?? 0, ft.pv[1]], sh.pv[1] - th.pv[1], ft.pv[1] - sh.pv[1]);
        lapA = Math.max(lapA, p1 * R2D);
        if (side) { pose[th.id] = { r: -p1 * R2D, tx: dx, ty: dy }; pose[sh.id] = { r: (p1 - p2) * R2D }; pose[ft.id] = { r: fix ? fix[2] ?? p2 * R2D : p2 * R2D + ((o.toe && o.toe[th.id]) || 0) }; }
        else if (o.frog) { // front / back squat: knees open outward, feet stay under the hips (no squashing)
          const T = sh.pv[1] - th.pv[1], S = ft.pv[1] - sh.pv[1], sg = th.pv[0] < 0 ? -1 : 1, kv = T * Math.max(0.15, Math.cos(p1)), kx = Math.sqrt(Math.max(0, T * T - kv * kv)) * (o.frog === true ? 0.8 : o.frog);
          const kvv = Math.sqrt(T * T - kx * kx), rem = (ft.pv[1] - (th.pv[1] + dy)) - kvv, dist = Math.hypot(kx, rem), t1 = -Math.atan2(sg * kx, kvv) * R2D, t2 = -Math.atan2(-sg * kx, rem) * R2D;
          pose[th.id] = { r: t1, ty: dy }; pose[sh.id] = { r: t2 - t1, sy: dist / S }; pose[ft.id] = { r: -t2, sy: S / dist }; kneeY = th.pv[1] + dy + kvv; }
        else { const c1 = Math.max(0.12, Math.cos(p1)), c2 = Math.max(0.12, Math.cos(p2));
          pose[th.id] = { ty: dy, sy: c1 }; pose[sh.id] = { sy: c2 / c1 }; pose[ft.id] = { sy: 1 / c2 }; kneeY = th.pv[1] + dy + (sh.pv[1] - th.pv[1]) * c1; }
      }
      if (V.some((p) => p.id === "hips")) {
        if (side) { const a = Math.max(0, Math.min(90, lapA)) * (o.drape ?? 1); pose.hips = { r: -a, tx: dx, ty: dy, sx: 1 - 0.4 * a / 90 }; }
        // front / back: the tunic / dress ends on the lap (at the knees) instead of hanging into the floor
        else { let sy = 1; if (C.hemY != null && C.hipY != null) { const floor = lapA > 35 && kneeY != null ? kneeY + 14 : -12, room = floor - (C.hipY + dy), len = C.hemY - C.hipY; if (len > room) sy = Math.max(0.2, room / len); } pose.hips = { ty: dy, sy }; }
      }
      bodyT = { tx: side ? dx : 0, ty: dy }; footFlat = !o.fix;
      if (lapA > 35) legOut = true;
    };
    switch (A.kind) {
      case "hold": F(12); E(78); hands[k] = "grip"; break;
      // pickup / putdown: bend at the waist + soft knees + hips back (hip hinge), arm hangs to the ground
      case "pickup": case "putdown": { const b = sm(lin(0, 0.45, t)) - sm(lin(0.55, 1, t)); lean = 78 * b; F(82 * b); E(4 * b); hands[k] = (A.kind === "pickup" ? t >= 0.5 : t < 0.5) ? "grip" : "open"; if (side) { const d = legDims(); if (d) lower({ dx: -0.15 * d.T * 2 * b, dy: 0.1 * d.T * 2 * b }); } break; }
      case "throw": { const w = sm(lin(0, 0.35, t)), s2 = eOut(lin(0.35, 0.5, t)), r = sm(lin(0.65, 1, t)); F(L(L(0, -110, w), 150, s2) * (1 - r), k, "out"); E(L(L(8, 75, w), 6, s2) * (1 - r) + 8 * r); lean = (-6 * w + 14 * s2) * (1 - r); hands[k] = t < 0.45 ? "grip" : "open"; break; }
      case "catch": { const up = sm(lin(0, 0.4, t)), hold = t > 0.6; F(L(0, hold ? 45 : 72, up)); F(L(0, hold ? 42 : 68, up), ok); E(L(8, hold ? 62 : 25, up)); E(L(8, hold ? 62 : 25, up), ok); hands[k] = hold ? "grip" : "spread"; hands[ok] = hold ? "grip" : "spread"; break; }
      case "push": F(76); F(72, ok); E(14); E(16, ok); lean = 14; hands[k] = hands[ok] = "open"; break;
      case "pull": F(52); F(48, ok); E(58); E(55, ok); lean = -12; hands[k] = hands[ok] = "fist"; break;
      case "carry": F(16); F(14, ok); E(84); E(82, ok); hands[k] = hands[ok] = "grip"; break;
      // kick: knee pulls back first, then the leg snaps straight through the ball
      case "kick": { const lg = legPartId(C, view), sh = lg && V.find((p) => p.parent === lg && p.role === "shin"), w = sm(lin(0, 0.3, t)), s2 = eOut(lin(0.3, 0.42, t)), r = sm(lin(0.55, 1, t)); pose[lg] = { r: (side ? 1 : 0) * L(L(0, 35, w), -70, s2) * (1 - r) }; if (sh && side) pose[sh.id] = { r: L(L(0, 85, w), 0, s2) * (1 - r) }; lean = -6 * s2 * (1 - r); F(-20 * s2 * (1 - r), k, "out"); E(30 * w); break; }
      case "dribble": { const u = Math.abs(Math.sin((fr - A.f0) * 0.35)); F(26 + u * 8); E(30 + u * 30); hands[k] = "open"; break; }
      case "give": { const e = sm(lin(0, 0.5, t)); F(58 * e); E(L(70, 22, e) * e + 8); hands[k] = "grip"; break; }
      case "point": F(85 * sm(lin(0, 0.25, t)), k, "out"); E(2); hands[k] = "point"; break;
      // wave: the upper arm goes up, the forearm waves from the elbow (like people really wave)
      case "wave": { const u = sm(lin(0, 0.2, t)), w = Math.sin((fr - A.f0) * 0.45) * sm(lin(0.15, 0.3, t)); if (side) { F(95 * u); E(75 * u + w * 22); } else { F(100 * u, k, "out"); E(-85 * u + w * 24); } hands[k] = "spread"; break; }
      case "thumbsup": { const u = sm(lin(0, 0.3, t)); F(22 * u); E(85 * u); hands[k] = "thumbsup"; break; }
      case "clap": { const c = Math.abs(Math.sin((fr - A.f0) * 0.5)); if (side) { F(32); F(30, ok); E(L(55, 88, c)); E(L(55, 88, c), ok); } else { F(-8, k, "out"); F(-8, ok, "out"); E(L(28, 42, c)); E(L(28, 42, c), ok); } hands[k] = hands[ok] = "open"; break; }
      // head moves (can also be set on any act / doAct state: headUp, headTilt, headTurn)
      case "lookup": case "lookdown": { const b = envAt(A, fr); st2.headUp = (A.kind === "lookup" ? 1 : -1) * (A.amount ?? 0.9) * b; st2.headTilt = (A.tilt || 0) * b; break; }
      case "nod": { const b = envAt(Object.assign({ in: 4, out: 4 }, A), fr); st2.headUp = -Math.max(0, Math.sin((fr - A.f0) * (A.speed ?? 0.45))) * 0.75 * b; break; }
      case "shake": { const b = envAt(Object.assign({ in: 4, out: 4 }, A), fr); const w = Math.sin((fr - A.f0) * (A.speed ?? 0.5)); if (side) st2.headTilt = w * 7 * b; else st2.headTurn = w * 0.8 * b; break; }
      case "tilt": { const b = envAt(A, fr); st2.headTilt = (A.deg ?? 14) * b; break; }
      case "lookaround": { const b = envAt(A, fr), w = Math.sin((fr - A.f0) * (A.speed ?? 0.09)); if (side) { st2.headUp = w * 0.35 * b; } else st2.headTurn = w * b; break; }
      // squat: hips drop and go back, knees bend forward, arms forward for balance (A.reach: hands down to the ground)
      case "squat": { const b = envAt(A, fr), d = legDims(); if (d) lower({ dx: -0.28 * d.T * b, dy: 0.95 * d.T * b, frog: !side, drape: 0.8 }); lean = (A.reach ? 45 : 28) * b; if (A.reach) { F(70 * b); F(66 * b, ok); E(6 * b); E(6 * b, ok); } else { F(48 * b); F(44 * b, ok); E(28 * b); E(28 * b, ok); } break; }
      // sit: on a chair / bench / wall (A.seat = seat height above the feet in local units, default knee height) or on the ground (A.seat: 0)
      case "sit": { const b = envAt(A, fr), d = legDims(); if (d) { const hy = A.seat == null ? d.hipY + d.T - 6 : A.seat === 0 ? -16 : -A.seat; const dy = (hy - d.hipY) * b; // hip height: chair = just above knee height
          const foot = A.seat === 0 ? (d.T + d.S) * 0.82 : d.T * 0.92 + (A.feetFwd || 0); lower({ dx: (A.dx || 0) * b, dy, foot: foot * b, drape: A.drape ?? 0.85, frog: side ? false : A.seat === 0 ? true : 0.32 }); }
        lean = (A.seat === 0 ? -8 : -3) * b + (A.lean || 0) * b; F(22 * b); F(20 * b, ok); E(48 * b); E(46 * b, ok); break; }
      // kneel: one knee on the ground (A.knee: "near" | "far", side view), the other foot planted forward
      case "kneel": { const b = envAt(A, fr), d = legDims(); if (d) { const down = side ? (A.knee === "far" ? "legFar" : "legNear") : (A.knee === "L" ? "legL" : "legR"), up = V.filter((p) => p.role === "leg").map((p) => p.id).find((id) => id !== down);
          const dy = (-(d.T + 12) - d.hipY) * b; lower({ dy, feet: { [up]: d.T * 0.95 * b }, fix: { [down]: [8 * b, 98 * b, -40 * b] }, drape: 0.6 }); }
        lean = 6 * b; F(30 * b); E(40 * b); break; }
    }
    if (lean || bodyT) { const r = (side ? 1 : 0) * lean; pose.body = Object.assign({}, pose.body, { r }, bodyT || {}); }
    return Object.assign({ pose, hands, legOut, footFlat }, st2);
  };
  const now = poseAt(f), stN = Object.assign({}, st, now);
  const keepR = C.propR, keepL = C.propL, setProp = (key, fn) => { if (key === "R") C.propR = fn; else C.propL = fn; };
  const obj = A.obj || PROP.ball(), t = T(f), flightN = A.flight ?? 22, spin = A.spin ?? 0.35;
  let world = null; // [x, y, rot] when the object is free in the world
  const relFrame = (fr) => Object.assign({}, st, { f: fr }, poseAt(fr));
  switch (A.kind) {
    case "hold": case "give": setProp(k, () => obj(0)); break;
    // pickup / putdown: leave out from / to and the object rests exactly where the hand reaches (no jump into the hand)
    // pickup / putdown: leave out from / to and the object sits on the ground (A.ground, default st.y; A.rest = its half height) under the hand
    case "pickup": case "putdown": { const inHand = A.kind === "pickup" ? t >= 0.5 : t < 0.5; if (inHand) setProp(k, () => obj(0)); else { const given = A.kind === "pickup" ? A.from : A.to; const h = handAt(C, view, relFrame(A.f0 + Math.round(A.dur * 0.5)), k); const p = given || [h[0], Math.max(h[1], (A.ground ?? st.y) - (A.rest ?? 22 * (st.s ?? 1)))]; world = [p[0], p[1], 0]; } break; }
    case "throw": { const fr = A.f0 + Math.round(A.dur * 0.45); if (f < fr) setProp(k, () => obj(0)); else { const p0 = handAt(C, view, relFrame(fr), k), u = clamp((f - fr) / flightN); const p = arcAt(p0, A.to, eOut(u) * 0.15 + u * 0.85, A.arc ?? 160); world = [p[0], p[1], (f - fr) * spin * (u < 1 ? 1 : 0)]; } break; }
    case "catch": { const fc = A.f0 + Math.round(A.dur * 0.6), fs = fc - flightN; if (f >= fc) setProp(k, () => obj(0)); else if (f >= fs) { const p1 = handAt(C, view, relFrame(fc), k), u = clamp((f - fs) / flightN); const p = arcAt(A.from, p1, u, A.arc ?? 140); world = [p[0], p[1], (f - fs) * spin]; } else world = [...A.from, 0]; break; }
    case "push": case "pull": case "carry": { const h1 = handAt(C, view, stN, k), h2 = A.kind === "carry" ? handAt(C, view, stN, ok) : h1, off = A.offset || [0, 0]; world = [(h1[0] + h2[0]) / 2 + off[0], (h1[1] + h2[1]) / 2 + off[1], 0]; break; }
    case "kick": { const fk = A.f0 + Math.round(A.dur * 0.4); if (f < fk) world = [...A.from, 0]; else { const u = clamp((f - fk) / flightN); const p = arcAt(A.from, A.to, u, A.arc ?? 120); world = [p[0], p[1], (f - fk) * spin * (u < 1 ? 1 : 0)]; } break; }
    case "dribble": { const h = handAt(C, view, stN, k), gy = A.ground ?? st.y, u = Math.abs(Math.cos((f - A.f0) * 0.35)); world = [h[0], L(gy - 18, h[1] + 20, u), 0]; break; }
  }
  // a free object is drawn in front of the character, unless A.behind (e.g. a ball rolling behind them)
  const os = A.objScale ?? st.s ?? 1; // free objects use the character's scale, so they match the held size
  if (world && A.behind) { g.save(); g.translate(world[0], world[1]); g.scale(os, os); obj(world[2]); g.restore(); }
  act(C, view, stN);
  if (world && !A.behind) { g.save(); g.translate(world[0], world[1]); g.scale(os, os); obj(world[2]); g.restore(); }
  C.propR = keepR; C.propL = keepL;
}
