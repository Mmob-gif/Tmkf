// qa3d.js - THE 3D CONTINUITY AND CAMERA QA. Run it before every full render:  node tools/render.mjs qa qa.json
// (window.runQA() returns { errors: [...], warnings: [...], stats }). Every ERROR must be fixed before rendering the video;
// a WARNING must be fixed or written down in CONTINUITY.md with the reason it is right for this story.
//
// What it checks (each is a mistake a viewer notices):
//  WORLD (every world in WORLDS)
//   W1  compile notes: walking while seated, sitting far from the seat or facing away, unknown seats (scene.js notes)
//   W2  floating objects: a thing placed "at" a height with nothing under it (a phone in mid-air, a bottle hanging in space).
//       Allowed only for things that hang (opt.hang / opt.wall: a sign, a clock, a lamp) or fly (opt.flying)
//   W3  objects moved with no one moving them (a move event with no `by` and no `why`)
//   W4  state changes with no cause (a set / tween with no `why` and no actor action within 20 frames): a light that switches
//       itself on, a door that opens by itself
//   W5  people walking through furniture (the path crosses a solid object's footprint) or through walls (crossing a room wall
//       anywhere but a door opening)
//   W6  a prop in a hand whose arm does something else at the same time that needs a free hand (pickup with the full hand)
//  SHOTS (every SHOT3 in SHOTS, sampled at start / middle / end)
//   S1  camera inside a solid object, inside a person, under the ground, or (outside: false) behind a wall of the room it films
//   S2  pops: an object or a person that appears / disappears inside a shot while on screen (opt.from / opt.until / A.place)
//   S3  the 180-degree line: two shots in a row on the same pair of people (s.line) from opposite sides, without s.cross
//   S4  OTS: the subject must face the camera (we see their face, never the back of their head) and the foreground shoulder
//       must be really in front (nearer than the subject); the subject's face must not be covered by the shoulder
//   S5  the subject is in frame: the shot's dof.focus / s.subject person has their head inside the frame (not cut by the edge)
//   S6  captions over faces: a face in the bottom caption band (the lowest 20 % of the frame) of a shot with captions
//   S7  shot length: shorter than 0.7 s is a flash (warning); a fixed camera on nothing moving for more than 8 s is dead (warning)
//   S8  a person on screen is cut in half by the frame bottom at the knees / ankles (bad framing: cut at the waist or above the
//       knees, or show the feet) - warning
// The report lists shot names and frames, so the fix is quick.
(function () {
  const inv = (T, p) => { const d = V3.sub(p, T.t), R = T.R; return [R[0] * d[0] + R[3] * d[1] + R[6] * d[2], R[1] * d[0] + R[4] * d[1] + R[7] * d[2], R[2] * d[0] + R[5] * d[1] + R[8] * d[2]]; };
  const hullOfInst = (d) => d.hull || (d.size ? [[-d.size[0] / 2, -d.size[1] / 2, 0], [d.size[0] / 2, d.size[1] / 2, d.size[2]]] : null);
  const FLAT = /drain|rug|mat|puddle|road|footprint|paper|bandage|cloth|rope|shadow|chalk|leaf|coin|stain/;
  const solid = (inst, d) => { const h = hullOfInst(d); return h && h[1][2] - h[0][2] > 25 && !FLAT.test(inst.kind) && !inst.hang && !inst.opt.ghost; };
  const live = (inst, f) => f >= inst.from && f <= inst.until && !inst.hidden;

  function worldChecks(W, E, Wn) {
    compileWorld(W);
    for (const n of W.notes) (/ERROR/.test(n) ? E : Wn).push(`[${W.id}] W1 ${n}`);
    const actsNear = (f) => W.alist.some((A) => A.acts.some((a) => f >= a.f0 - 20 && f <= a.f0 + a.dur + 20) || A.track.some((s) => Math.abs(s.f0 - f) < 20));
    for (const inst of W.list) {
      const d = OBJ.get(inst.kind), p0 = inst.place0;
      if (p0.at && !inst.hang && !inst.opt.flying) { const hb = hullOfInst(d), bottom = p0.at[2] + (hb ? hb[0][2] : 0); if (bottom > 1.5) E.push(`[${W.id}] W2 "${inst.id}" (${inst.kind}) floats ${bottom.toFixed(0)} cm above the ground: put it on something (on: [objId, "top"]) or mark it hang / flying`); }
    }
    for (const e of W.events) {
      const inst = W.objs[e.id]; if (!inst) { E.push(`[${W.id}] event at f${e.f} names a missing object "${e.id}"`); continue; }
      if (e.type === "move" && !e.by && !e.why) Wn.push(`[${W.id}] W3 f${e.f} "${e.id}" moves with nobody moving it (give it an actor action, or a why: "between scenes")`);
      if (e.type === "move" && e.place && e.place.at && !inst.hang && !inst.opt.flying && e.place.at[2] > 1.5) E.push(`[${W.id}] W2 f${e.f} "${e.id}" is put down in mid-air at z=${e.place.at[2]}`);
      if ((e.type === "set" || e.type === "tween") && !e.why && !actsNear(e.f)) Wn.push(`[${W.id}] W4 f${e.f} "${e.id}" changes ${JSON.stringify(e.st)} with no cause (add why: "..." or the action that causes it)`);
    }
    // W5 paths through furniture and walls
    const rooms = (W.stage && W.stage.rooms) || [];
    for (const A of W.alist) for (const s of A.track) {
      if (s.kind !== "walk") continue; let prev = null;
      for (let f = s.f0; f <= s.f1; f += 3) {
        const b = actorBase(A, f), p = b.root;
        for (const inst of W.list) {
          if (!live(inst, f)) continue; const d = OBJ.get(inst.kind); if (!solid(inst, d)) continue;
          const st = objState(W, inst, f); if (st.place.hand || st.place.wear) continue;
          if (A.track.some((t) => (t.seat === inst.id) && Math.abs(t.f0 - f) < 60)) continue; // stepping up to the seat they sit on
          const T = objWorldT(W, inst, f), q = inv(T, [p[0], p[1], 40]), h = hullOfInst(d), m = 6;
          if (q[0] > h[0][0] + m && q[0] < h[1][0] - m && q[1] > h[0][1] + m && q[1] < h[1][1] - m && h[1][2] > 25) { E.push(`[${W.id}] W5 f${f} ${A.id} walks through "${inst.id}" (${inst.kind}): route the walk round it (via points)`); break; }
        }
        if (prev) for (const rm of rooms) {
          const t = rm.t || 14, walls = { S: [[rm.x0, rm.y0], [rm.x1, rm.y0]], N: [[rm.x0, rm.y1], [rm.x1, rm.y1]], W: [[rm.x0, rm.y0], [rm.x0, rm.y1]], E: [[rm.x1, rm.y0], [rm.x1, rm.y1]] };
          for (const k in walls) { if ((rm.skip || []).includes(k)) continue; const [a, c] = walls[k];
            const horiz = a[1] === c[1], line = horiz ? a[1] : a[0], u0 = horiz ? prev[1] : prev[0], u1 = horiz ? p[1] : p[0];
            if ((u0 - line) * (u1 - line) > 0) continue; const tt = (line - u0) / ((u1 - u0) || 1e-6), cr = horiz ? L(prev[0], p[0], tt) : L(prev[1], p[1], tt);
            const lo = horiz ? rm.x0 : rm.y0, hi = horiz ? rm.x1 : rm.y1; if (cr < lo - t || cr > hi + t) continue;
            const s0 = cr - lo, door = (rm.openings || []).some((o) => o.wall === k && (o.z0 ?? 0) < 20 && s0 > o.at + 12 && s0 < o.at + o.w - 12);
            if (!door) E.push(`[${W.id}] W5 f${f} ${A.id} walks through the ${k} wall of ${rm.id} (no door there: walk through the door opening)`); }
        }
        prev = p;
      }
    }
    // W7 people walking ALONG a road's carriageway (they walk on the shoulder / footpath; crossing is fine: under 1.5 s on the asphalt)
    for (const A of W.alist) for (const s of A.track) { if (s.kind !== "walk") continue; let run = 0;
      for (let f = s.f0; f <= s.f1; f += 3) { const p = actorBase(A, f).root, on = ((W.stage && W.stage.roads) || []).some((R) => { const d = roadLocal(R, p[0], p[1]); return d[0] > 0 && d[0] < R._len && Math.abs(d[1]) < (R.width || 700) / 2 - 10 && (R.width || 700) > 250; });
        run = on ? run + 3 : 0; if (run === 45) { Wn.push(`[${W.id}] W7 f${f} ${A.id} walks along the road's carriageway: walk on the shoulder / footpath (or cross it quickly)`); } } }
    // W6 a full hand used for another grab
    for (const A of W.alist) for (const a of A.acts) if (a.kind === "pickup") {
      const held = W.events.filter((e) => e.type === "move" && e.place && e.place.hand && e.place.hand[0] === A.id && e.place.hand[1] === a.hand && e.f < a.f0 && e.id !== a.prop);
      for (const e of held) { const later = W.events.find((x) => x.id === e.id && x.f > e.f && x.f <= a.f0 + a.dur * 0.5 && x.type === "move"); if (!later) E.push(`[${W.id}] W6 f${a.f0} ${A.id} picks up "${a.prop}" with the ${a.hand} hand that still holds "${e.id}"`); }
    }
  }

  function shotChecks(E, Wn, stats) {
    const list = SHOTS.filter((s) => s.kind3).sort((a, b) => a.a - b.a); stats.shots3 = list.length;
    let prev = null;
    for (const s of SHOTS) { const n = s.b - s.a + 1; if (n < 21) Wn.push(`S7 shot ${s.name || s.a} is ${n} frames (< 0.7 s): a flash, make it longer or cut it`); }
    for (const s of list) {
      const WD = s.world, nm = `shot "${s.name || s.a}" (f${s.a}-${s.b})`;
      const frames = [s.a, Math.round((s.a + s.b) / 2), s.b];
      let specs = [];
      for (const f of frames) {
        let spec; try { spec = typeof s.cam === "function" ? s.cam(f, f - s.a, WD) : s.cam; } catch (e) { E.push(`${nm} camera throws at f${f}: ${e.message}`); continue; }
        specs.push(spec);
        for (const A of WD.alist) { A._S = actorSolve(A, f); A._S._f = f; }
        const P = spec.pos;
        if (!P.every(Number.isFinite)) { E.push(`${nm} camera position is not a number at f${f}`); continue; }
        // S1 camera inside things
        if (P[2] < 3) E.push(`${nm} S1 f${f} camera under the ground (z=${P[2].toFixed(0)})`);
        for (const inst of WD.list) { if (!live(inst, f)) continue; const d = OBJ.get(inst.kind), h = hullOfInst(d); if (!h || inst.opt.ghost) continue; const st = objState(WD, inst, f); if (st.place.hand || st.place.wear) continue;
          const q = inv(objWorldT(WD, inst, f), P); if (q[0] > h[0][0] && q[0] < h[1][0] && q[1] > h[0][1] && q[1] < h[1][1] && q[2] > h[0][2] && q[2] < h[1][2]) E.push(`${nm} S1 f${f} camera is inside "${inst.id}" (${inst.kind})`); }
        for (const A of WD.alist) { const J = A._S.J; for (const k of ["head", "chest", "pelvis"]) if (V3.dist(J[k], P) < A.C.M.r * (k === "head" ? 1.05 : 1.6)) E.push(`${nm} S1 f${f} camera is inside ${A.id}'s ${k}`); }
        if (!s.outside) for (const rm of (WD.stage && WD.stage.rooms) || []) {
          const look = spec.look, inR = (q) => q[0] > rm.x0 && q[0] < rm.x1 && q[1] > rm.y0 && q[1] < rm.y1;
          if (inR(look) && !inR(P)) { const ops = rm.openings || []; Wn.push(`${nm} S1 f${f} camera is outside room ${rm.id} looking in: set outside: true if it really looks through the ${ops.length ? "door / window" : "(no opening!)"}`); }
        }
        { const sj = "subject" in s ? s.subject : (s.dof && typeof s.dof.focus === "string" ? s.dof.focus : null), tp = sj ? (WD.actors[sj] ? WD.actors[sj]._S.J.head : targetPos(WD, sj, f)) : spec.look;
          if (wallBlocked(WD, P, tp)) E.push(`${nm} S1 f${f} a WALL stands between the camera and ${sj || "what it looks at"} (film through the door / window, or move the camera)`); }
        applyCam(spec);
        // S2 pops
        if (f !== s.a) for (const inst of WD.list) { const pf = inst.from > s.a && inst.from <= f ? inst.from : inst.until >= s.a && inst.until < f ? inst.until : null; if (pf == null) continue; const q = CAM.proj(targetPos(WD, inst.id, pf)); if (q && q.x > 0 && q.x < W && q.y > 0 && q.y < H) E.push(`${nm} S2 "${inst.id}" ${pf === inst.from ? "appears" : "vanishes"} on screen at f${pf}: bring it in with an action (carried, placed, unfolded) or start it before the shot`); }
        // S4 / S5 / S6 / S8 people on screen
        const subj = "subject" in s ? s.subject : (s.dof && typeof s.dof.focus === "string" && WD.actors[s.dof.focus] ? s.dof.focus : null);
        for (const A of WD.alist) {
          if ((s.hide || []).includes(A.id)) continue; const J = A._S.J, hq = CAM.proj(J.head); if (!hq) continue;
          const on = hq.x > -50 && hq.x < W + 50 && hq.y > -50 && hq.y < H + 50;
          if (A.id === subj) {
            if (!on || hq.x < W * 0.04 || hq.x > W * 0.96 || hq.y < 0 || hq.y > H * 0.92) E.push(`${nm} S5 f${f} the subject ${A.id}'s head is out of frame (${hq.x.toFixed(0)}, ${hq.y.toFixed(0)})`);
            if (s.captions !== false && hq.y > H * 0.8 && hq.y < H) Wn.push(`${nm} S6 f${f} ${A.id}'s face is in the caption band`);
          }
          if (on && A.id !== spec.fgActor && /stand|walk|turn/.test(actorMode(A, f))) { const fq = CAM.proj([J.pelvis[0], J.pelvis[1], 0]), kq = CAM.proj(J.knR); if (fq && kq && fq.y > H * 1.02 && kq.y > H * 0.9 && kq.y < H * 1.08 && hq.y > 0) Wn.push(`${nm} S8 f${f} ${A.id} is cut at the knees by the frame bottom`); }
        }
        if (spec.fgActor && subj && subj !== spec.fgActor) { // S4 over the shoulder (a hand insert over one's own shoulder is not a conversation OTS)
          const S = WD.actors[subj]._S, fwd = fwdOf(S.P.yaw || 0), toCam = V3.norm([P[0] - S.J.head[0], P[1] - S.J.head[1], 0]);
          const ang = Math.acos(clamp(fwd[0] * toCam[0] + fwd[1] * toCam[1], -1, 1)) / D2R;
          if (ang > 75) E.push(`${nm} S4 f${f} OTS sees ${subj} from ${ang.toFixed(0)} degrees off their front: we must see their face (put the camera behind the one they talk to)`);
          const G = WD.actors[spec.fgActor]._S; if (CAM.depth(G.J.head) > CAM.depth(S.J.head)) E.push(`${nm} S4 f${f} the OTS shoulder (${spec.fgActor}) is behind the subject`);
          const a = CAM.proj(G.J.head), b = CAM.proj(S.J.head); if (a && b && Math.abs(a.x - b.x) < G.C.M.r * a.k * 1.3 && Math.abs(a.y - b.y) < G.C.M.r * a.k * 1.6) E.push(`${nm} S4 f${f} the shoulder / head of ${spec.fgActor} covers ${subj}'s face`);
        }
      }
      // S7 dead fixed frame
      if (specs.length === 3 && s.b - s.a > 240) { const same = V3.dist(specs[0].pos, specs[2].pos) < 1 && V3.dist(specs[0].look, specs[2].look) < 1; const moving = WD.alist.some((A) => A.track.some((t) => t.f0 < s.b && (t.f1 ?? t.f0) > s.a) || A.acts.some((x) => x.f0 < s.b && x.f0 + x.dur > s.a) || A.says.some((x) => x.f0 < s.b && x.f1 > s.a)); if (same && !moving) Wn.push(`${nm} S7 a locked camera on a still picture for ${((s.b - s.a) / 30).toFixed(1)} s: add a move, a cut or an action`); }
      // S3 the 180-degree line
      if (s.line && prev && prev.line && prev.world === WD && !s.cross) {
        const same = (s.line[0] === prev.line[0] && s.line[1] === prev.line[1]) || (s.line[0] === prev.line[1] && s.line[1] === prev.line[0]);
        if (same) { const side = (sh, f) => { const sp = typeof sh.cam === "function" ? sh.cam(f, f - sh.a, WD) : sh.cam; const a = actorBase(WD.actors[sh.line[0]], f).root, b = actorBase(WD.actors[sh.line[1]], f).root, A0 = actorBase(WD.actors[s.line[0]], f).root, B0 = actorBase(WD.actors[s.line[1]], f).root; void a; void b; return Math.sign((B0[0] - A0[0]) * (sp.pos[1] - A0[1]) - (B0[1] - A0[1]) * (sp.pos[0] - A0[0])); };
          const s1 = side(prev, prev.b), s2 = side(s, s.a); if (s1 && s2 && s1 !== s2) E.push(`${nm} S3 crosses the 180-degree line of ${s.line.join(" / ")} from the shot before (set cross: true only after a shot that walks the camera over the line)`); }
      }
      prev = s;
    }
  }

  window.runQA = () => {
    const E = [], Wn = [], stats = { worlds: Object.keys(WORLDS).length };
    for (const id in WORLDS) { try { worldChecks(WORLDS[id], E, Wn); } catch (e) { E.push(`[${id}] QA crashed on the world: ${e.message}`); } }
    try { shotChecks(E, Wn, stats); } catch (e) { E.push(`QA crashed on the shots: ${e.message}`); }
    return { errors: [...new Set(E)], warnings: [...new Set(Wn)], stats };
  };
})();
