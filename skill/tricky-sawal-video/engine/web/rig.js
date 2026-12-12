// rig.js - one rig system for ANY living thing (people, animals, birds, fish, insects, sea creatures, imaginary beings).
// A creature is drawn fresh for each story as separate parts with pivots; this file animates the parts by their ROLE,
// so the engine never needs to know what the creature is.
//
// CREATURE = { id, name, seed, h (height at s=1), views: { side: [part...], front: [...], back: [...], ... } }
// part = { id, parent?, pv: [x, y] pivot in creature-local rest coords, z?, role?, ph? (0..1 phase), amp? (deg), draw: (o, f) => {} }
//   local coords: origin = ground contact centre, up is -y, 'side' view faces RIGHT (act() mirrors with flip).
//   Parents must be listed before their children. z sets draw order (default = list order).
// roles: body head neck legF legB arm hand tail ear wing fin tent hair cloth antenna mouthpart static
const ROLE = {
  body: { amp: 0 }, palm: { amp: 0 }, head: { amp: 2.5 }, neck: { amp: 1.5 }, legF: { amp: 26 }, legB: { amp: 26 }, leg: { amp: 26 },
  arm: { amp: 22 }, forearm: { amp: 0 }, shin: { amp: 0 }, foot: { amp: 0 }, hand: { amp: 6 }, tail: { amp: 12 }, ear: { amp: 6 }, wing: { amp: 38 }, fin: { amp: 16 },
  tent: { amp: 9 }, hair: { amp: 2 }, cloth: { amp: 3 }, antenna: { amp: 8 }, mouthpart: { amp: 6 }, static: { amp: 0 },
};

// rotation (deg) a part gets from the creature's motion mode at frame f
function roleMotion(pt, mode, f, sp, seed, talk, flat) {
  const r = ROLE[pt.role || "static"] || ROLE.static, A = pt.amp ?? r.amp, ph = (pt.ph || 0) * Math.PI * 2;
  const wk = f * sp * Math.PI * 2 + ph, slow = f * 0.045 + ph + seed;
  switch (pt.role) {
    case "legF": case "legB": case "leg":
      if (flat) return 0; // front/back views: legs lift instead of swinging (see legLift)
      if (mode === "walk" || mode === "run") return Math.sin(wk) * A * (mode === "run" ? 1.35 : 1);
      if (mode === "climb") return -(0.55 + 0.45 * Math.sin(wk)) * 48; // stairs / slope: the thigh lifts forward
      if (mode === "jump") return A * 0.8 * (pt.role === "legB" ? 1 : -1);
      if (mode === "swim") return Math.sin(wk * 0.6) * A * 0.5;
      return 0;
    // knee: bends while the leg swings forward (walk ~45°, run ~95°), tucks in a jump, lifts high on stairs
    case "shin":
      if (flat) return 0;
      if (mode === "walk") return 4 + 44 * Math.max(0, -Math.cos(wk - 0.3));
      if (mode === "run") return 10 + 95 * Math.max(0, -Math.cos(wk - 0.3));
      if (mode === "climb") return (0.55 + 0.45 * Math.sin(wk)) * 80;
      if (mode === "jump") return 55;
      return 2;
    // elbow: always a little bent (people never hold arms dead straight), more while walking, ~85° while running; talk adds a gesture
    case "forearm": {
      const fl = pt.flex ?? -1, k = flat ? 0.5 : 1;
      if (mode === "run") return fl * (82 + Math.sin(wk) * 10) * k;
      if (mode === "walk" || mode === "climb") return fl * (14 + Math.max(0, Math.sin(wk)) * 22) * k; // bends more on the forward swing
      return fl * (8 + (talk ? Math.max(0, Math.sin(f * 0.19 + ph)) * 22 * talk : 0)) * k;
    }
    case "body": return !flat && pt.runLean ? (mode === "run" ? 9 : mode === "walk" ? 2 : 0) : 0; // runners lean into the run
    case "arm":
      if (mode === "walk" || mode === "run" || mode === "climb") return -Math.sin(wk) * A * (flat ? 0.3 : 1);
      return Math.sin(slow * 0.7) * 2 + (talk ? Math.sin(f * 0.21 + ph) * 5 * talk : 0);
    case "tail": return Math.sin(slow * (mode === "walk" || mode === "run" ? 2.4 : 1.3)) * A;
    case "wing": return mode === "fly" ? Math.sin(f * 0.8 + ph) * A : Math.sin(slow) * 3;
    case "fin": return Math.sin(f * (mode === "swim" ? 0.35 : 0.12) + ph) * A;
    case "tent": return Math.sin(f * (mode === "swim" ? 0.25 : 0.09) + ph) * A;
    case "ear": { const tw = hash(Math.floor(f / 45) + seed) > 0.7 ? Math.sin((f % 45) * 0.5) * A : 0; return tw; }
    case "antenna": return Math.sin(slow * 2) * A;
    case "head": return Math.sin(slow * 0.6) * A * 0.6 + (talk ? Math.sin(f * 0.33) * 3 * talk : 0);
    case "neck": return Math.sin(slow * 0.5) * A;
    case "hair": case "cloth": return Math.sin(slow * 1.2) * A * (mode === "walk" ? 2 : 1);
    case "hand": return Math.sin(slow) * A * 0.3;
    case "mouthpart": return talk ? talk * A : 0;
    default: return 0;
  }
}

// in front/back views a walking leg lifts (moves up) instead of swinging sideways
const legLift = (pt, mode, f, sp) => { if (!["legF", "legB", "leg"].includes(pt.role) || !(mode === "walk" || mode === "run" || mode === "climb")) return 0; const wk = f * sp * Math.PI * 2 + (pt.ph || 0) * Math.PI * 2; return -Math.max(0, Math.sin(wk)) * (mode === "run" ? 16 : 9); };

// act(C, view, st): draw creature C in a view.
// st = { x, y, s=1, flip=false, f, mode: idle|walk|run|fly|swim|jump, speed (cycles/frame, default 1/18),
//        talk 0..1 (mouth open, from TALK()), look [dx,dy] (-1..1), expr, brow, eyesClosed, pose: { partId: deg | {r,x,y,tx,ty,sx,sy} },
//        alpha, seed }
// rigSolve: the part matrices for one frame (no drawing). Shared by act() and handAt().
function rigSolve(C, view, st) {
  const parts = C.views[view]; if (!parts) throw new Error(`${C.id}: no view ${view}`);
  const f = st.f || 0, s = st.s ?? 1, mode = st.mode || "idle", sp = st.speed ?? 1 / 18, seed = (st.seed ?? C.seed ?? 1) * 1.0, talk = st.talk || 0;
  const o = { blink: st.eyesClosed ? 1 : blinkAt(f, seed + 3), mouth: talk, look: st.look || [(st.headTurn || 0) * 0.6, -(st.headUp || 0) * 0.7], up: st.headUp || 0, turn: st.headTurn || 0, expr: st.expr || "smile", brow: st.brow ?? (talk ? Math.max(0, Math.sin(f * 0.17)) * 0.6 * talk : 0), f, mode, view, hands: st.hands || {}, legOut: !!st.legOut, footFlat: !!st.footFlat };
  // body bob / breath
  const wk = f * sp * Math.PI * 2;
  let by = 0, bs = 1 + Math.sin(f * 0.07 + seed) * 0.008;
  if (mode === "walk" || mode === "climb") by = -Math.abs(Math.sin(wk)) * 5;
  if (mode === "run") by = -Math.abs(Math.sin(wk)) * 10;
  if (mode === "fly" || mode === "swim") by = Math.sin(f * 0.12 + seed) * 8;
  const wbase = new DOMMatrix().translate(st.x, st.y + by * s).scale(s * (st.flip ? -1 : 1), s);
  const M = {}, flat = !/side/.test(view) && !C.swingAllViews;
  for (const pt of parts) {
    let ov = st.pose && st.pose[pt.id]; if (typeof ov === "number") ov = { r: ov }; ov = ov || {};
    // head moves: headUp (-1 = looks down, +1 = looks up), headTilt (deg, sideways tilt), headTurn (front views, -1 .. 1).
    // Side view: the neck carries ~35% and the head ~65% of the turn, so the head really tips back / bows, not just the eyes.
    // Front / back view: the face slides up or down on the head (human.js) and the tilt rotates the head.
    const hu = st.headUp || 0, ht = st.headTilt || 0;
    const headRot = pt.role === "head" ? (flat ? ht : -hu * 30 + ht) : pt.role === "neck" ? (flat ? 0 : -hu * 16) : 0;
    const rot = roleMotion(pt, mode, f, sp, seed, talk, flat) + (ov.r || 0) + headRot;
    const lift = flat ? legLift(pt, mode, f, sp) : 0;
    const [px, py] = pt.pv || [0, 0];
    let m = pt.parent ? M[pt.parent] : new DOMMatrix();
    if (!m) throw new Error(`${C.id}.${pt.id}: parent ${pt.parent} must come first`);
    m = m.translate(px + (ov.tx || 0), py + (ov.ty || 0)).rotate(rot); // tx / ty: move the joint itself (in the parent's space), e.g. hips dropping to sit
    if (pt.role === "body") m = m.scale(1, bs);
    if (ov.sx || ov.sy) m = m.scale(ov.sx ?? 1, ov.sy ?? 1);
    m = m.translate(-px + (ov.x || 0), -py + (ov.y || 0) + lift);
    M[pt.id] = m;
  }
  return { parts, o, M, wbase, f };
}
// act(C, view, st): draw creature C in a view.
// st = { x, y, s=1, flip=false, f, mode: idle|walk|run|fly|swim|jump, speed (cycles/frame, default 1/18),
//        talk 0..1 (mouth open, from TALK()), look [dx,dy] (-1..1), expr, brow, eyesClosed, pose: { partId: deg | {r,x,y,tx,ty,sx,sy} },
//        hands: { R: relax|open|spread|fist|grip|point|thumbsup, L: ... }, alpha, seed }
function act(C, view, st) {
  const { parts, o, M, wbase, f } = rigSolve(C, view, st);
  const base = g.getTransform().multiply(wbase); o.base = base; // parts can draw "flat to the ground" in character space (feet when sitting)
  const order = parts.map((p, i) => [p, p.z ?? i]).sort((a, b) => a[1] - b[1]);
  g.save(); g.globalAlpha *= st.alpha ?? 1; FLIP.on = !!st.flip;
  // o.rot = the part's own tilt (radians) so hair / cloth chains can hang with gravity when the body bends
  for (const [pt] of order) { const m = M[pt.id]; o.rot = Math.atan2(m.b, m.a); g.setTransform(base.multiply(m)); pt.draw(o, f); }
  FLIP.on = false; g.restore();
}
// world position of a part point, e.g. a hand: handAt(C, view, st, "R") -> [x, y] (uses the part that has handKey "R")
function handAt(C, view, st, key = "R") {
  const { parts, M, wbase } = rigSolve(C, view, st);
  const pt = parts.find((p) => p.handKey === key); if (!pt) throw new Error(`${C.id}: no hand ${key} in view ${view}`);
  const q = wbase.multiply(M[pt.id]).transformPoint(new DOMPoint(pt.hand[0], pt.hand[1]));
  return [q.x, q.y];
}

// ground shadow under a creature (call before act, in the same space)
const shadowUnder = (x, y, w, s = 1, a = 0.15) => shadowAt(x, y, w * s, a);

// ---------- lip sync from the voice ----------
// web/env.js (made by envelope.py) defines ENV = { hz: 100, v: [0..1 ...] }.
// TALK(f, [[f0,f1], ...]) -> mouth openness for a character who speaks in those frame windows (0 elsewhere).
const talkRaw = (f) => { if (typeof ENV === "undefined") return 0.5 + 0.5 * Math.sin(f * 0.9); const i = Math.floor((f / 30) * ENV.hz); let m = 0; for (let k = -1; k <= 1; k++) m = Math.max(m, ENV.v[i + k] || 0); return m; };
const TALK = (f, wins) => { for (const [a, b] of wins) if (f >= a && f <= b) { const v = talkRaw(f); return v < 0.12 ? 0 : v < 0.45 ? 0.5 : 1; } return 0; };

// ---------- cast sheet ----------
// sheetCell(C, view, cx, groundY, cellH, f): draws C scaled to fit cellH, with shadow
function sheetCell(C, view, cx, gy, cellH, f = 0, st = {}) {
  const s = Math.min((cellH * 0.82) / (C.h || 400), (st.cellW || 300) * 0.8 / (C.w || 150));
  shadowUnder(cx, gy, (C.w || 120) * 0.5, s);
  act(C, view, Object.assign({ x: cx, y: gy, s, f }, st));
}
