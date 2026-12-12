// scene.js - ONE persistent world per location, with a timeline. Shots are only cameras looking at it.
// Because every shot looks at the same world at the same frame, continuity is automatic: a phone that was put on the desk is
// still on the desk in the next angle, a chair that will be sat on is there from the first frame, a door that was opened stays
// open, a bandage that was untied is off the head until someone ties it again.
//
//   const W = WORLD({ id: "clinic", wind: 0, light: { key: [-0.4, -0.6, 0.7], amb: { col: "#1b2340", a: 0.35 } } });
//   W.obj("desk", "desk", { at: [0, 0, 0], yaw: 0 });                    // floor objects: at = floor point under the centre
//   W.obj("phone", "phone", { on: ["desk", "phoneSpot"], yaw: 15 });      // on a surface anchor of another object
//   W.obj("lamp", "bulb", { at: [0, 0, 270] , hang: true });              // hanging things say so (hang / wall: true) - never float
//   const N = W.actor(nisha, { at: [-10, -62], yaw: 0, sit: "chair1" });  // starts seated on chair1 (the chair exists already)
//   N.walk(f, [[x, y], ...], { speed }) N.turn(f, yaw) N.goSit(f, "chair2") N.sit(f, "chair2") N.stand(f)
//   N.pickup(f, dur, "phone", "R", { to: "chest" | "side" | [x,y,z] }) N.putdown(f, dur, "phone", { on: ["desk", "top", [dx, dy]] })
//   N.give(f, dur, "bottle", "kabir", "R")   N.do("phoneEar", f, dur, { hand: "R" })   N.say(f0, f1)   N.face(f, "worried", dur)
//   N.look(f0, f1, "baba" | "phone" | [x, y, z])   W.set(f, "phone", { ringing: true })   W.tween(f, dur, "door", { open: 1 })
//   W.move(f, "bandage", { wear: ["baba", "head"] })  (story changes with no hand action must be explained by the story: QA lists them)
// Frames are absolute video frames (30 fps). Positions are cm (x east, y north, z up). Yaw is a compass angle (0 = faces +y).

const WORLDS = {};
function WORLD(o = {}) {
  const W = { id: o.id || "world", o, objs: {}, list: [], actors: {}, alist: [], events: [], cues: [], notes: [], lightO: o.light || {}, wind: o.wind || 0, windDir: o.windDir || [1, 0, 0], stage: null };
  WORLDS[W.id] = W;
  // ---------------------------------------------------------------- objects
  W.obj = (id, kind, opt = {}) => { OBJ.get(kind); const inst = { id, kind, yaw: opt.yaw || 0, pitch: opt.pitch || 0, roll: opt.roll || 0, st: Object.assign({}, opt.st), opt, place: null, hidden: !!opt.hidden, layer: opt.layer, after: opt.after, set: !!opt.set };
    inst.place0 = opt.on ? { on: opt.on, yaw: inst.yaw } : opt.hand ? { hand: opt.hand } : opt.wear ? { wear: opt.wear } : { at: opt.at || [0, 0, 0], yaw: inst.yaw, pitch: inst.pitch, roll: inst.roll };
    inst.hang = !!(opt.hang || opt.wall); inst.from = opt.from ?? -1e9; inst.until = opt.until ?? 1e9;
    W.objs[id] = inst; W.list.push(inst); return inst; };
  // state change at frame f (instant) and tweened numeric states
  W.set = (f, id, st, why) => { W.events.push({ f, type: "set", id, st, why }); return W; };
  W.tween = (f, dur, id, st, why) => { W.events.push({ f, type: "tween", id, st, dur, why }); return W; };
  W.move = (f, id, place, why) => { W.events.push({ f, type: "move", id, place, why }); return W; };
  // an object travelling on its own power (a truck on the road, a cart pulled by an ox, a ball rolling): from -> to over dur frames
  W.slide = (f, dur, id, from, to, o = {}) => { W.events.push({ f, type: "slide", id, from, to, dur, yaw: o.yaw, ease: o.ease || "lin", why: o.why || "moves on its own power" }); return W; };
  W.cue = (f, name, o2 = {}) => { W.cues.push(Object.assign({ f, name }, o2)); return W; }; // a sound cue (sfx list for the audio step)
  W.note = (txt) => W.notes.push(txt);
  // ---------------------------------------------------------------- actors
  W.actor = (C, opt = {}) => { const A = makeActor(W, C, opt); W.actors[C.id] = A; W.alist.push(A); return A; };
  W.compiled = false;
  fxWorld(W);
  return W;
}

// ---------------------------------------------------------------- actor timeline
function makeActor(W, C, opt) {
  const A = { W, C, id: C.id, segs: [], acts: [], faces: [], looks: [], says: [], wear: [], start: { pos: (opt.at || [0, 0]).slice(0, 2), yaw: opt.yaw || 0, seat: opt.sit || null, lie: opt.lie || null } };
  const seg = (s) => { A.segs.push(s); W.compiled = false; return A; };
  A.walk = (f0, pts, o = {}) => seg({ kind: "walk", f0, pts, speed: o.speed || (C.M.elder ? 85 : 115), face: o.face, back: o.back, o });
  A.run = (f0, pts, o = {}) => seg({ kind: "walk", f0, pts, speed: o.speed || 330, o });
  A.turn = (f0, yaw, dur) => seg({ kind: "turn", f0, to: yaw, dur });
  A.turnTo = (f0, target, dur) => seg({ kind: "turn", f0, toward: target, dur });
  A.sit = (f0, seatId, dur = C.M.elder ? 42 : 32, o = {}) => seg({ kind: "sit", f0, seat: seatId, dur, o });
  A.stand = (f0, dur = C.M.elder ? 40 : 30) => seg({ kind: "stand", f0, dur });
  A.squat = (f0, dur = 24, depth = 1) => seg({ kind: "squat", f0, dur, depth });
  A.rise = (f0, dur = 24) => seg({ kind: "rise", f0, dur });
  A.kneel = (f0, dur = 30, side = "R") => seg({ kind: "kneel", f0, dur, side });
  A.lie = (f0, lie, dur = 45) => seg({ kind: "lie", f0, lie, dur }); // lie = { on: objId, anchor: "top", at: [dx, dy], yaw (feet->head), side: "back"|"R"|"L", armOut, armPillow }
  A.getUp = (f0, pos, yaw, dur = 50) => seg({ kind: "getUp", f0, pos, yaw, dur });
  A.place = (f0, pos, yaw) => seg({ kind: "place", f0, pos, yaw }); // a cut in the story time only (never inside a shot: QA checks)
  // walk to the front of a seat, turn round, sit down
  A.goSit = (f0, seatId, o = {}) => { A._goSit = A._goSit || []; A._goSit.push({ f0, seatId, o }); W.compiled = false; return A; };
  A.goTo = (f0, pt, o = {}) => { A._goTo = A._goTo || []; A._goTo.push({ f0, pt, o }); W.compiled = false; return A; };
  // upper-body actions
  A.do = (kind, f0, dur, o = {}) => { if (!ACTIONS[kind]) throw new Error("no action " + kind); A.acts.push(Object.assign({ kind, f0, dur }, o));
    if (kind === "knock") W.cue(f0 + 8 + Math.round((o.per || 7) / 2), "knock", { n: o.count || 3, gap: (o.per || 7) / 30 });
    return A; };
  A.pickup = (f0, dur, prop, hand = "auto", o = {}) => { if (hand === "auto") hand = nearHand(A, prop, f0); const a = Object.assign({ kind: "pickup", f0, dur, prop, hand, hold: true }, o); A.acts.push(a);
    W.events.push({ f: Math.round(f0 + dur * (o.grab ?? 0.5)), type: "move", id: prop, place: { hand: [C.id, hand] }, by: C.id, act: "pickup" }); W.cue(Math.round(f0 + dur * (o.grab ?? 0.5)), "pickup_" + prop); return A; };
  A.putdown = (f0, dur, prop, place, hand = "R", o = {}) => { const a = Object.assign({ kind: "putdown", f0, dur, prop, hand, place }, o); A.acts.push(a);
    W.events.push({ f: Math.round(f0 + dur * (o.release ?? 0.55)), type: "move", id: prop, place, by: C.id, act: "putdown" }); W.cue(Math.round(f0 + dur * (o.release ?? 0.55)), "putdown_" + prop); return A; };
  A.give = (f0, dur, prop, toId, hand = "R", toHand = "R") => { const a = { kind: "give", f0, dur, prop, hand, to: toId, toHand }; A.acts.push(a);
    W.events.push({ f: Math.round(f0 + dur * 0.6), type: "move", id: prop, place: { hand: [toId, toHand] }, by: C.id, act: "give" }); return A; };
  A.hold = (f0, dur, hand = "R", o = {}) => A.do("hold", f0, dur, Object.assign({ hand }, o));
  A.face = (f0, expr, dur = 1e9, o = {}) => { if (typeof EXPR !== "undefined" && !EXPR[expr]) throw new Error(`${C.id}: no expression "${expr}" (have: ${Object.keys(EXPR).join(" ")})`); A.faces.push(Object.assign({ f0, expr, dur }, o)); return A; };
  A.look = (f0, f1, target, w = 1) => { A.looks.push({ f0, f1, target, w }); return A; };
  A.say = (f0, f1, o = {}) => { A.says.push(Object.assign({ f0, f1 }, o)); return A; };
  A.wears = (f0, state) => { A.wear.push({ f0, state }); return A; }; // C.wear changes (bandage on / off, wound, oil, haldi)
  return A;
}

// real people use the hand nearer to the thing (unless the story says which hand)
function nearHand(A, prop, f) { try { const W = A.W, inst = W.objs[prop]; const T = objWorldT(W, inst, f), p = T.t, b = actorBase(A, f), r = rightOf(b.yaw || 0); return V3.dot(V3.sub(p, b.root), r) >= -5 ? "R" : "L"; } catch (e) { return "R"; } }
// compile: resolve goSit / goTo into walks + turns + sit, order segments, compute the state at the start of each segment
function compileWorld(W) {
  if (W.compiled) return;
  for (const A of W.alist) {
    A.segs = A.segs.filter((s) => !s.auto);
    for (const q of A._goTo || []) A.segs.push({ kind: "walk", f0: q.f0, toPt: q.pt, speed: q.o.speed, o: q.o, auto: true });
    for (const q of A._goSit || []) A.segs.push({ kind: "goSit", f0: q.f0, seat: q.seatId, o: q.o, auto: true });
    A.segs.sort((a, b) => a.f0 - b.f0);
    let st = Object.assign({}, A.start, { mode: A.start.seat ? "seated" : A.start.lie ? "lying" : "standing" });
    const out = [];
    for (const s0 of A.segs) {
      const s = Object.assign({}, s0); s.st = Object.assign({}, st);
      if (s.kind === "goSit") { // expand: walk to the seat front, turn to face away from the seat, sit
        const inst = W.objs[s.seat]; if (!inst) throw new Error(`${A.id}: no seat ${s.seat}`);
        const sp = seatWorld(W, s.seat), G = seatGeom(A.C, sp.p, sp.yaw), front = [G.feetAt[0], G.feetAt[1]];
        const walkTo = [front[0] + G.fw[0] * 4, front[1] + G.fw[1] * 4];
        const w = { kind: "walk", f0: s.f0, pts: [st.pos].concat(s.o.via || [], [walkTo]), speed: s.o.speed || (A.C.M.elder ? 80 : 110), st: Object.assign({}, st), o: {} }; finishWalk(A, w); out.push(w);
        let f = w.f1 + 2; const st2 = Object.assign({}, st, { pos: walkTo, yaw: w.endYaw });
        const tdur = Math.max(10, Math.round(Math.abs(angDiff(st2.yaw, sp.yaw)) / 6)); const t = { kind: "turn", f0: f, to: sp.yaw, dur: tdur, st: st2, shiftTo: front }; t.f1 = f + tdur; out.push(t); f = t.f1 + 1;
        const st3 = Object.assign({}, st2, { pos: front, yaw: sp.yaw }); const si = { kind: "sit", f0: f, seat: s.seat, dur: s.o.dur || (A.C.M.elder ? 42 : 32), st: st3, o: s.o }; si.f1 = f + si.dur; out.push(si);
        st = Object.assign({}, st3, { mode: "seated", seat: s.seat }); continue;
      }
      if (s.kind === "walk") { if (s.toPt) s.pts = [st.pos, s.toPt]; else if (Math.hypot(s.pts[0][0] - st.pos[0], s.pts[0][1] - st.pos[1]) > 3) s.pts = [st.pos].concat(s.pts);
        if (st.mode !== "standing") A.W.notes.push(`ERROR ${A.id}: walk at ${s.f0} while ${st.mode} (stand up first)`);
        finishWalk(A, s); st = Object.assign({}, st, { pos: s.pts[s.pts.length - 1].slice(), yaw: s.endYaw }); }
      else if (s.kind === "turn") { const to = s.toward ? yawTo(st.pos, targetPos(W, s.toward, s.f0)) : s.to; s.to = to; s.dur = s.dur ?? Math.max(10, Math.round(Math.abs(angDiff(st.yaw, to)) / 6)); s.f1 = s.f0 + s.dur; st = Object.assign({}, st, { yaw: to }); }
      else if (s.kind === "sit") { s.f1 = s.f0 + s.dur; const sp = seatWorld(W, s.seat), G = seatGeom(A.C, sp.p, sp.yaw); const dd = Math.hypot(G.feetAt[0] - st.pos[0], G.feetAt[1] - st.pos[1]);
        if (dd > 30) A.W.notes.push(`ERROR ${A.id}: sits on ${s.seat} at ${s.f0} but stands ${dd.toFixed(0)} cm from it (walk there first: use goSit)`);
        if (Math.abs(angDiff(st.yaw, sp.yaw)) > 30) A.W.notes.push(`ERROR ${A.id}: sits on ${s.seat} at ${s.f0} facing the wrong way (turn first)`);
        st = Object.assign({}, st, { mode: "seated", seat: s.seat, pos: [G.feetAt[0], G.feetAt[1]], yaw: sp.yaw }); }
      else if (s.kind === "stand") { s.f1 = s.f0 + s.dur; if (st.mode !== "seated") A.W.notes.push(`WARN ${A.id}: stands up at ${s.f0} but is not seated`); s.seat = st.seat; st = Object.assign({}, st, { mode: "standing", seat: null }); }
      else if (s.kind === "squat" || s.kind === "kneel") { s.f1 = s.f0 + s.dur; st = Object.assign({}, st, { mode: s.kind, depth: s.depth, side: s.side }); }
      else if (s.kind === "rise") { s.f1 = s.f0 + s.dur; s.from = st.mode; s.depth = st.depth; s.side = st.side; st = Object.assign({}, st, { mode: "standing" }); }
      else if (s.kind === "lie") { s.f1 = s.f0 + s.dur; st = Object.assign({}, st, { mode: "lying", lie: s.lie }); }
      else if (s.kind === "getUp") { s.f1 = s.f0 + s.dur; s.fromLie = st.lie; st = Object.assign({}, st, { mode: "standing", lie: null, pos: s.pos.slice(0, 2), yaw: s.yaw }); }
      else if (s.kind === "place") { s.f1 = s.f0; st = Object.assign({}, st, { pos: s.pos.slice(0, 2), yaw: s.yaw ?? st.yaw }); }
      out.push(s);
    }
    A.track = out; A.endSt = st;
    // footstep sound cues from the walks
    for (const s of out) if (s.kind === "walk") { const S = STEP(A.C, s.speed); let last = -1; for (let f = s.f0; f <= s.f1; f++) { const d = travel(s.path.len, s.speed, (f - s.f0) / 30), k = Math.floor((d + S * 0.1) / S); if (k !== last) { if (last >= 0 || d > 1) W.cue(f, "step", { who: A.id, surface: W.o.floor || "floor", soft: A.C.shoes.kind === "bare" }); last = k; } } }
  }
  W.events.sort((a, b) => a.f - b.f);
  // sound cues the story's events imply (each on the frame it happens)
  W.cues = W.cues.filter((c) => !c.auto);
  for (const A of W.alist) for (const s of A.track) { if (s.kind === "sit") W.cues.push({ f: s.f1 - 5, name: "chair", auto: true, who: A.id }, { f: s.f0 + 4, name: "cloth", auto: true }); if (s.kind === "stand") W.cues.push({ f: s.f0 + 3, name: "chair", auto: true }, { f: s.f0 + 8, name: "cloth", auto: true }); }
  const ring = {}; for (const e of W.events) { if (e.type === "set" && e.st && "ringing" in e.st) { if (e.st.ringing && ring[e.id] == null) ring[e.id] = e.f; else if (!e.st.ringing && ring[e.id] != null) { W.cues.push({ f: ring[e.id], name: W.objs[e.id] && W.objs[e.id].st.silent ? "phone_buzz" : "phone_ring", dur: (e.f - ring[e.id]) / 30, auto: true }); ring[e.id] = null; } }
    if (e.type === "tween" && e.st && "open" in e.st && W.objs[e.id] && W.objs[e.id].kind === "door") W.cues.push({ f: e.f, name: "door_open", auto: true });
    if (e.type === "set" && e.st && e.st.broken && W.objs[e.id] && W.objs[e.id].kind === "window") W.cues.push({ f: e.f, name: "glass", auto: true });
    if (e.type === "set" && e.st && e.st.lit && W.objs[e.id] && W.objs[e.id].kind === "matchstick") W.cues.push({ f: e.f, name: "match", auto: true }); }
  for (const id in ring) if (ring[id] != null) W.cues.push({ f: ring[id], name: "phone_ring", dur: 4, auto: true });
  W.compiled = true;
}
function finishWalk(A, s) { s.path = PATH(s.pts); s.dur = Math.max(6, Math.round(travelTime(s.path.len, s.speed) * 30)); s.f1 = s.f0 + s.dur; s.endYaw = s.face ?? (s.back ? s.path.yaw(s.path.len) + 180 : s.path.yaw(s.path.len)); if (s.back) s.face = s.face ?? s.path.yaw(0) + 180; }
function seatWorld(W, id) { const inst = W.objs[id], T = objWorldT(W, inst, 0); const d = OBJ.get(inst.kind), a = d.anchors.seat; return { p: T3.apply(T, a.at), yaw: yawOfDir(T3.dir(T, a.dir || [0, 1, 0])) }; }
const yawOfDir = (d) => Math.atan2(d[0], d[1]) / D2R;

// ---------------------------------------------------------------- world state at frame f
// object placement: { at, yaw } | { on: [objId, anchor, [dx, dy], yaw?] } | { hand: [actorId, "R"|"L"] } | { wear: [actorId, "head"] }
function objState(W, inst, f) {
  let place = inst.place0, st = Object.assign({}, inst.st);
  for (const e of W.events) { if (e.id !== inst.id) continue; if (e.f > f) break;
    if (e.type === "set") Object.assign(st, e.st);
    else if (e.type === "move") place = e.place;
    else if (e.type === "slide") { const u0 = clamp((f - e.f) / Math.max(1, e.dur)), u = e.ease === "lin" ? u0 : sm(u0); place = { at: V3.lerp(e.from, e.to, u), yaw: e.yaw ?? inst.yaw }; }
    else if (e.type === "tween") { const u = sm(clamp((f - e.f) / Math.max(1, e.dur))); for (const k in e.st) { const v = e.st[k]; const from = st[k] ?? 0; st[k] = typeof v === "number" ? L(from, v, u) : v; } } }
  return { place, st };
}
function objWorldT(W, inst, f) {
  const { place } = objState(W, inst, f);
  if (place.at) return T3.make(place.at, place.yaw ?? inst.yaw, place.pitch ?? inst.pitch, place.roll ?? inst.roll);
  if (place.on) { const [pid, an, off, yw] = place.on, par = W.objs[pid]; if (!par) throw new Error(`${inst.id} on missing ${pid}`); const PT = objWorldT(W, par, f), d = OBJ.get(par.kind), a = d.anchors[an || "top"]; if (!a) throw new Error(`${par.kind} has no anchor ${an}`);
    const loc = V3.add(a.at, [off ? off[0] : 0, off ? off[1] : 0, 0]); return T3.compose(PT, T3.make(loc, yw ?? place.yaw ?? inst.yaw ?? 0, 0, 0)); }
  if (place.hand) { const A = W.actors[place.hand[0]]; const S = A && A._S; if (S && S._f === f) { const Fh = S.F["hand" + place.hand[1]]; return gripT(A.C, Fh, inst.kind); } return T3.make([0, 0, -1e4], 0); }
  if (place.wear) return T3.make([0, 0, -1e4], 0);
  return T3.make([0, 0, 0], 0);
}
function targetPos(W, t, f) {
  if (Array.isArray(t)) return t;
  if (W.actors[t]) { const A = W.actors[t]; if (A._S && A._S._f === f) return A._S.J.head; const b = actorBase(A, f); return [b.root[0], b.root[1], b.root[2] + A.C.M.H * 0.4]; }
  if (W.objs[t]) { const inst = W.objs[t], T = objWorldT(W, inst, f), d = OBJ.get(inst.kind); const s = d.size || [10, 10, 10]; return T3.apply(T, [0, 0, s[2] * 0.6]); }
  throw new Error("unknown look target " + t);
}

// base body pose from the track (no upper-body actions)
function actorBase(A, f) {
  compileWorld(A.W);
  const C = A.C; let cur = null; for (const s of A.track) { if (s.f0 <= f) cur = s; else break; }
  const st = cur ? cur.st : Object.assign({}, A.start, { mode: A.start.seat ? "seated" : A.start.lie ? "lying" : "standing" });
  const idle = (s2) => { // held pose after a segment ends
    if (s2.mode === "seated") { const sp = seatWorld(A.W, s2.seat); return poseSit(C, sp.p, sp.yaw, 1, f, s2.o || {}); }
    if (s2.mode === "lying") return lieP(A, s2.lie, f);
    if (s2.mode === "squat") return poseSquat(C, s2.pos, s2.yaw, 1, f, s2.depth ?? 1);
    if (s2.mode === "kneel") return poseKneel(C, s2.pos, s2.yaw, 1, f, s2.side || "R");
    return poseStand(C, s2.pos, s2.yaw, f);
  };
  if (!cur) return idle(st);
  const end = () => { const i = A.track.indexOf(cur); const nx = A.track[i + 1]; return nx ? nx.st : A.endSt; };
  if (f > (cur.f1 ?? cur.f0)) return idle(end());
  const u = clamp((f - cur.f0) / Math.max(1, (cur.f1 ?? cur.f0) - cur.f0));
  switch (cur.kind) {
    case "walk": { const s = travel(cur.path.len, cur.speed, (f - cur.f0) / 30); const P = poseWalk(C, cur.path, s, cur.speed, f, { face: cur.face }); return P; }
    case "turn": { const pos = cur.shiftTo ? [L(cur.st.pos[0], cur.shiftTo[0], sm(u)), L(cur.st.pos[1], cur.shiftTo[1], sm(u))] : cur.st.pos; return poseTurn(C, pos, cur.st.yaw, cur.to, u, f); }
    case "sit": { const sp = seatWorld(A.W, cur.seat); return poseSit(C, sp.p, sp.yaw, u, f, cur.o || {}); }
    case "stand": { const sp = seatWorld(A.W, cur.seat); return poseSit(C, sp.p, sp.yaw, 1 - u, f, { lean: 38 }); }
    case "squat": return poseSquat(C, cur.st.pos, cur.st.yaw, u, f, cur.depth ?? 1);
    case "kneel": return poseKneel(C, cur.st.pos, cur.st.yaw, u, f, cur.side || "R");
    case "rise": return cur.from === "kneel" ? poseKneel(C, cur.st.pos, cur.st.yaw, 1 - u, f, cur.side || "R") : poseSquat(C, cur.st.pos, cur.st.yaw, 1 - u, f, cur.depth ?? 1);
    case "lie": return lerpPose(idle(cur.st), lieP(A, cur.lie, f), sm(u));
    case "getUp": return lerpPose(lieP(A, cur.fromLie, f), poseStand(C, cur.pos, cur.yaw, f), sm(u));
    default: return idle(end());
  }
}
function lieP(A, lie, f) { const W = A.W, inst = W.objs[lie.on]; let top = lie.point;
  if (inst) { const T = objWorldT(W, inst, f), d = OBJ.get(inst.kind), an = d.anchors[lie.anchor || "top"]; top = T3.apply(T, V3.add(an.at, [lie.at ? lie.at[0] : 0, lie.at ? lie.at[1] : 0, 0])); }
  return poseLie(A.C, top || [0, 0, 0], lie.yaw ?? 0, lie.side || "back", f, lie); }
function actorMode(A, f) { compileWorld(A.W); let cur = null; for (const s of A.track) { if (s.f0 <= f) cur = s; else break; } if (!cur) return A.start.seat ? "seated" : A.start.lie ? "lying" : "standing"; if (f <= (cur.f1 ?? cur.f0)) return cur.kind; const i = A.track.indexOf(cur), nx = A.track[i + 1]; return (nx ? nx.st : A.endSt).mode; }

// full pose at frame f: base + actions + look + face + talk, solved
function actorSolve(A, f) {
  const W = A.W, C = A.C, P = actorBase(A, f);
  // velocity for cloth lag (cm per frame)
  const P1 = actorBase(A, f - 1); P.vel = V3.sub(P.root, P1.root);
  // wear state
  let wear = Object.assign({}, C.wear0 || (C.wear0 = Object.assign({}, C.wear))); for (const w of A.wear) if (w.f0 <= f) Object.assign(wear, w.state); C.wear = wear;
  // props in hands
  C.props = {}; for (const inst of W.list) { const { place, st } = objState(W, inst, f); if (place.hand && place.hand[0] === A.id) C.props[place.hand[1]] = { kind: inst.kind, st, id: inst.id }; }
  // colliders for cloth: the seat being sat on
  const mode = actorMode(A, f); C.colliders = [];
  const seatId = (() => { let cur = null; for (const s of A.track) { if (s.f0 <= f) cur = s; else break; } if (cur && (cur.kind === "sit" || cur.kind === "stand")) return cur.seat; const st = cur ? (f > (cur.f1 ?? cur.f0) ? (A.track[A.track.indexOf(cur) + 1] || { st: A.endSt }).st : cur.st) : A.start; return st.mode === "seated" || mode === "seated" ? st.seat : null; })();
  if (seatId && W.objs[seatId]) { const inst = W.objs[seatId], T = objWorldT(W, inst, f), d = OBJ.get(inst.kind), a = d.anchors.seat, sf = (d.anchors.top && d.anchors.top.surface) || [-22, -22, 22, 22];
    const c = T3.apply(T, [(sf[0] + sf[2]) / 2, (sf[1] + sf[3]) / 2, a.at[2] / 2]); C.colliders.push({ c, yaw: T3.yawOf(T), h: [(sf[2] - sf[0]) / 2, (sf[3] - sf[1]) / 2, a.at[2] / 2] }); }
  // the surface a lying person rests on (hair and cloth lie on it, never pass through)
  C.supportZ = null; if (mode === "lying" || mode === "lie") { const lie = (() => { let cur = null; for (const s2 of A.track) { if (s2.f0 <= f) cur = s2; else break; } return cur && cur.lie ? cur.lie : A.start.lie; })(); if (lie) { const inst = W.objs[lie.on]; if (inst) { const T = objWorldT(W, inst, f), d = OBJ.get(inst.kind); C.supportZ = T3.apply(T, d.anchors[lie.anchor || "top"].at)[2]; } else C.supportZ = 0; } } else C.supportZ = 0;
  // solve the base skeleton once (actions read it)
  let S0 = solvePerson(C, P);
  const ctx = { base: S0, W, propGrip: (id, ff) => { const inst = W.objs[id], T = objWorldT(W, inst, ff), d = OBJ.get(inst.kind), g0 = d.anchors && d.anchors.grip; return T3.apply(T, g0 ? g0.at : [0, 0, (d.size || [0, 0, 6])[2] / 2]); } };
  let anyArm = false, look = null, lookW = 0; const head = { bend: 0, side: 0, twist: 0 };
  for (const a of A.acts) {
    if (f < a.f0 - 1 || (!a.hold && f > a.f0 + a.dur + (a.keep || 0) + 1)) continue;
    const fn = ACTIONS[a.kind === "give" ? "reach" : a.kind]; if (!fn) continue;
    let aa = a;
    // an action on a held prop is done with the hand that holds it (never the empty hand)
    if (a.prop && ["pour", "hold", "phoneEar", "phoneLook", "touch", "point"].includes(a.kind)) { const hk = C.props.R && C.props.R.id === a.prop ? "R" : C.props.L && C.props.L.id === a.prop ? "L" : null; if (hk && hk !== a.hand) { aa = Object.assign({}, a, { hand: hk }); } }
    if (!a.prop && ["pour", "phoneEar", "phoneLook"].includes(a.kind) && !(a.hand && C.props[a.hand])) { const hk = C.props.R ? "R" : C.props.L ? "L" : null; if (hk) aa = Object.assign({}, a, { hand: hk }); }
    if (a.kind === "putdown" && !a.at) { aa = Object.assign({}, a, { at: placeGripWorld(W, a.prop, a.place, f) }); }
    if (a.kind === "give") { const B = W.actors[a.to]; aa = Object.assign({}, a, { target: (ff) => { const b = actorBase(B, ff); return V3.add([L(S0.J.chest[0], b.root[0], 0.5), L(S0.J.chest[1], b.root[1], 0.5), 0], [0, 0, (S0.J.chest[2] + b.root[2] + B.C.M.H * 0.2) / 2 - 12]); }, pose: "grip" }); }
    if (a.hold && a.kind === "pickup") { // a picked-up prop stays in the hand until a putdown / give of it starts
      const rel = A.acts.find((b) => (b.kind === "putdown" || b.kind === "give") && b.prop === a.prop && b.f0 > a.f0); if (rel && f >= rel.f0) continue; }
    const out = fn(C, aa, f, ctx); if (!out || !(out.w > 0.001)) continue; const w = clamp(out.w);
    if (out.arms) for (const k in out.arms) { const o2 = out.arms[k], base = P.arms[k] || {}, from = S0.J["wr" + k];
      if (o2.ik) { P.arms[k] = { ik: V3.lerp(base.ik || from, o2.ik, w), pole: o2.pole || base.pole, hand: w > 0.45 ? Object.assign({}, base.hand, o2.hand) : base.hand }; anyArm = true; }
      else if (o2.fk) { P.arms[k] = { fk: o2.fk, hand: o2.hand }; } }
    if (out.spine) { P.spine = Object.assign({}, P.spine); for (const k in out.spine) P.spine[k] = (P.spine[k] || 0) + out.spine[k]; }
    if (out.head) for (const k in out.head) head[k] += out.head[k];
    if (out.pelvisDrop && mode !== "seated" && mode !== "sit") P.root = V3.add(P.root, [0, 0, -out.pelvisDrop]);
    if (out.rootShift) P.root = V3.add(P.root, out.rootShift);
    if (out.look) { look = out.look; lookW = Math.max(lookW, w); }
  }
  // a hand that holds something and has no action keeps a carrying grip
  for (const k of ["R", "L"]) if (C.props[k]) { const arm = P.arms[k] || (P.arms[k] = {}); const kind = C.props[k].kind; arm.hand = Object.assign({ pose: kind === "phone" ? "phone" : "grip" }, arm.hand, { pose: (arm.hand && ["grip", "phone", "pinch", "fist", "knock"].includes(arm.hand.pose)) ? arm.hand.pose : kind === "phone" ? "phone" : "grip" });
    if (!arm.ik && !arm.fk) arm.fk = { fwd: 10, side: 6, elbow: 30 }; else if (arm.fk && !anyArm) arm.fk = Object.assign({}, arm.fk, { elbow: Math.max(arm.fk.elbow || 0, 24) });
    // an upright thing (bottle, glass, lantern) is carried upright: forearm forward, fist round it, never tipped over
    if (isRod(kind) && arm.fk && !(arm.hand && arm.hand.palm)) { arm.fk = Object.assign({}, arm.fk, { elbow: Math.max(arm.fk.elbow || 0, 70), side: Math.max(arm.fk.side || 0, 8) }); arm.hand = Object.assign({}, arm.hand, rodHand(P.yaw || 0, k)); } }
  // looking: explicit look windows override action looks; eyes lead slightly
  for (const lk of A.looks) if (f >= lk.f0 - 6 && f <= lk.f1 + 6) { const e = Math.min(sm(clamp((f - lk.f0 + 6) / 10)), sm(clamp((lk.f1 + 6 - f) / 10))) * lk.w; if (e > 0.01) { look = targetPos(W, lk.target, f); lookW = e; } }
  if (look) { P.look = look; P.lookW = lookW; }
  P.head = Object.assign({}, P.head || {}); for (const k in head) P.head[k] = (P.head[k] || 0) + head[k];
  // face: expression windows + talk + blinks
  const bf = P.face || {}; let expr = bf.expr || "neutral", ex = null; for (const fc of A.faces) if (f >= fc.f0 && f <= fc.f0 + fc.dur) { expr = fc.expr; ex = fc; }
  const talk = A.says.length ? sayOpen(A, f) : 0;
  P.face = Object.assign({}, bf, { expr, blink: bf.blink ?? blinkAt(f + C.seed * 13) }, ex && ex.extra, talk > 0 ? { open: talk, vis: talkVis(f, talk) } : {});
  if (look) { const hd = S0.J.head, d = V3.sub(look, hd); P.face.eyesW = d; }
  const S = solvePerson(C, P); S._f = f; A._S = S; A._P = P; return S;
}
// world grip point where a prop's grip must be when it rests at place
function placeGripWorld(W, id, place, f) {
  const inst = W.objs[id], d = OBJ.get(inst.kind), g0 = d.anchors && d.anchors.grip; const tmp = { id: "_tmp", kind: inst.kind, place0: place, st: {}, yaw: place.yaw ?? 0, pitch: 0, roll: 0 };
  const T = objWorldT({ objs: Object.assign({}, W.objs, { _tmp: tmp }), events: [], actors: W.actors }, tmp, f); return T3.apply(T, g0 ? g0.at : [0, 0, 2]);
}
// mouth from the voice envelope while speaking (+ syllable-like variation so it is not a flapping trap)
function sayOpen(A, f) { for (const s of A.says) if (f >= s.f0 && f <= s.f1) { const v = typeof talkRaw === "function" ? talkRaw(f) : 0.5 + 0.5 * Math.sin(f * 0.9); const e = Math.min(sm(clamp((f - s.f0) / 3)), sm(clamp((s.f1 - f) / 3))); return v < 0.1 ? 0 : clamp(v * 1.15) * e * (s.amount ?? 1); } return 0; }
function talkVis(f, o) {
  if (typeof VIS !== "undefined" && VIS[f] && VIS[f] !== " ") { const m = { a: "aa", e: "ee", o: "oh", u: "oo", m: "mm", f: "ee" }[VIS[f]]; return o < 0.12 ? "mm" : m || "aa"; } // tools/visemes.py (from the words)
  if (o < 0.15) return "mm"; const k = Math.floor(f / 4), h = hash(k * 1.7); if (o > 0.7) return h < 0.6 ? "aa" : "oh"; return h < 0.3 ? "ee" : h < 0.55 ? "oh" : h < 0.8 ? "aa" : "oo"; }

// ---------------------------------------------------------------- lights + draw
function worldLights(W, f) {
  LIGHT.points = []; const lo = W.lightO;
  LIGHT.key = V3.norm(lo.key || [-0.55, -0.35, 0.75]); LIGHT.amb = lo.amb || null; LIGHT.haze = lo.haze || null; LIGHT.dark = lo.dark ?? DK;
  for (const inst of W.list) { if (f < inst.from || f > inst.until) continue; const d = OBJ.get(inst.kind); if (!d.light) continue; const { st } = objState(W, inst, f); if (st.on === false) continue; if (d.light.when && !d.light.when(st)) continue;
    const T = objWorldT(W, inst, f); LIGHT.points.push({ pos: T3.apply(T, d.light.at), col: d.light.col, r: d.light.r, i: d.light.i ?? 1, id: inst.id }); }
  fxLights(W, f);
  WIND3 = W.wind ? V3.mul(V3.norm(W.windDir), W.wind * (0.6 + 0.4 * Math.sin(f * 0.05))) : [0, 0, 0];
}
// add every visible thing to ITEMS (set geometry is added by the set builder via W.set.items(f))
function worldItems(W, f, opt = {}) {
  compileWorld(W); worldLights(W, f);
  for (const A of W.alist) actorSolve(A, f);
  ITEMS = [];
  if (W.stage && W.stage.items) W.stage.items(f, opt);
  for (const inst of W.list) {
    if (f < inst.from || f > inst.until || inst.hidden) continue; const { place, st } = objState(W, inst, f);
    if (place.hand || place.wear) continue; // drawn by the person
    let T = objWorldT(W, inst, f);
    if (st.ringing && place.on && inst.kind === "phone") { const b = Math.sin(f * 2.3) * 0.6; T = T3.compose(T, T3.make([b, 0, 0], Math.sin(f * 3.1) * 2.5, 0, 0)); } // a ringing phone buzzes on the table
    objItems({ id: inst.id, kind: inst.kind, T, st, layer: inst.layer, after: inst.after, held: false, pos: T.t }, f);
  }
  fxItems(W, f);
  for (const A of W.alist) { if (opt.hide && opt.hide.includes(A.id)) continue; const S = A._S, C = A.C, J = S.J;
    const pts = [J.head, J.anR, J.anL, J.wrR, J.wrL, J.elR, J.elL, J.pelvis, J.kneR || J.knR, J.knL, J.toeR, J.toeL, J.heelR, J.heelL];
    let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of pts) if (p) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); }
    const pad = C.M.r * 1.1; lo = [lo[0] - pad, lo[1] - pad, 0]; hi = [hi[0] + pad, hi[1] + pad, hi[2] + C.M.r * 1.2];
    const yaw = S.P.yaw || 0, c = V3.mul(V3.add(lo, hi), 0.5);
    // tighter hull in the body frame (so a person right behind a desk sorts against it correctly)
    const fw = fwdOf(yaw), rt = rightOf(yaw); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of pts) if (p) { const q = V3.sub(p, c); const u = V3.dot(q, rt), v = V3.dot(q, fw); a0 = Math.min(a0, u); a1 = Math.max(a1, u); b0 = Math.min(b0, v); b1 = Math.max(b1, v); }
    const cc = V3.add(c, V3.add(V3.mul(rt, (a0 + a1) / 2), V3.mul(fw, (b0 + b1) / 2)));
    const hull = { c: [cc[0], cc[1], c[2]], yaw, h: [(a1 - a0) / 2 + pad, (b1 - b0) / 2 + pad, (hi[2] - lo[2]) / 2] };
    const seated = actorMode(A, f) === "seated";
    addItem({ name: A.id, hull, person: A, draw: () => drawPersonNow(C, S, f) });
    if (!opt.noShadow) addItem({ name: A.id + ":shadow", layer: -1, hull: { c: [J.pelvis[0], J.pelvis[1], 0.3], yaw, h: [30, 30, 0.3] }, draw: () => { groundShadow(V3.lerp(J.anR, J.anL, 0.5), seated ? 34 : 26, seated ? 30 : 18, yaw, 0.2); } });
  }
  return ITEMS;
}
// people behind a surface (a desk): the person's item is split at the desk top so the desk front covers the legs
// while the chest above the top is drawn after the desk. Done by the cam layer via clip planes (see cam.js: personSlices).

// every sound cue of every world (for the audio step): [{ f, name, who, dur, n, surface, soft }]
window.exportCues = () => { const out = []; for (const id in WORLDS) { const W = WORLDS[id]; compileWorld(W); for (const c of W.cues) out.push(Object.assign({ world: id }, c)); } return out.sort((a, b) => a.f - b.f); };
