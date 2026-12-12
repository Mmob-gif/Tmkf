// gait.js - realistic walking and running with LOCKED FEET.
// A walk is built from footprints laid along the path first; each foot then stays exactly on its footprint for the whole stance
// (heel strike -> foot flat -> heel rise -> toe off) and swings to the next one, so feet never slide or skate.
// The pelvis follows the path and is shaped by the measured determinants of gait:
//   - vertical: two oscillations per stride, ~5 cm total for an adult (lowest in double support, highest at midstance);
//     and never higher than the stance legs can reach (the knees never hyper-extend, the body steps down on slopes/steps)
//   - lateral: ~5 cm total, over the stance foot      - pelvic list: the swing side drops ~4 deg
//   - pelvic rotation +-4 deg (the swing hip goes forward), the thorax counter-rotates, arms swing opposite to the legs
//   - stance 60 % / swing 40 % (walk); run: stance ~38 %, two flight phases, mid-foot strike, lean 6-10 deg, elbows ~90 deg
//   - cadence: walk 95-120 steps/min (slower for elders), run 160-180; step length = speed / cadence
// Sources: Saunders/Inman determinants of gait; OU HSC gait kinematics notes; J Biomech 2014 (COM excursion); Sci Rep 2020.
//
//   const W = makeGait(C, path(PATH), f0, { mode: "walk"|"run", speed: cm/s, ground: (x, y) => z })
//   W.f1                           last frame of the move (feet together, standing)
//   W.at(f) -> { root, yaw, pelvis, spine, neck, legs: { R: { ankle, pitch, toe, footYaw }, L }, arms: { R: { fk }, L }, vel, phase, moving }
//   W.prints                       [{ s: "R"|"L", pos: [x, y, z], yaw, f }]  every footprint (for footprint decals / QA)
import { V, D2R, clamp, lerp, sm, fwdOf, rightOf } from "../core/util.js";

const FPS = 30;
export function gaitParams(C, mode = "walk", speed) {
  const M = C.M, H = M.H, elder = (C.age || 30) >= 60, child = (C.age || 30) < 13;
  if (mode === "run") {
    const v = speed || (child ? 280 : elder ? 220 : 330), cad = clamp(150 + v * 0.07, 150, 185);
    return { mode, v, cad, step: (v * 60) / cad, stance: 0.32, strike: 0.17, width: 0.02 * H, bob: 0.02 * H, sway: 0.008 * H, list: 3, rot: 6, armFwd: -8, armAmp: 36, elbow: 80, elbowAmp: 8, lean: 7, lift: 0.17 * H, accel: 0.45 * FPS, toeOut: 4, push: 52 };
  }
  const v = speed || (child ? 95 : elder ? 78 : 112), cad = clamp(80 + v * 0.24 - (elder ? 6 : 0), 82, 124);
  return { mode, v, cad, step: (v * 60) / cad, stance: 0.6, strike: 0.5, width: 0.034 * H, bob: 0.0145 * H * clamp(v / 110, 0.6, 1.3), sway: 0.015 * H, list: 4, rot: 4 * clamp(v / 110, 0.6, 1.4), armFwd: 3, armAmp: 15 * clamp(v / 110, 0.5, 1.6), elbow: 16, elbowAmp: 12, lean: elder ? 7 : 2.5, lift: 0.038 * H, accel: 0.6 * FPS, toeOut: 6 };
}

export function makeGait(C, path, f0, o = {}) {
  const M = C.M, H = M.H, g = gaitParams(C, o.mode, o.speed), ground = o.ground || (() => 0);
  const L = path.len, vf = g.v / FPS; // cm per frame
  // distance travelled s(f): ease in over `accel` frames, cruise, ease out
  const ta = Math.min(g.accel, (L / vf) * 0.5), T = L / vf + ta; // accel + decel each cost ta/2 of cruise time
  const sAt = (f) => { const t = f - f0; if (t <= 0) return 0; if (t >= T) return L;
    if (t < ta) return (vf * t * t) / (2 * ta); if (t > T - ta) { const r = T - t; return L - (vf * r * r) / (2 * ta); } return (vf * ta) / 2 + vf * (t - ta); };
  const fAt = (s) => { let a = f0, b = f0 + T; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (sAt(m) < s) a = m; else b = m; } return (a + b) / 2; };
  // footprints: both feet together at s = 0, the first step is shorter, the last step closes the feet together at s = L
  const dHS = g.step * g.strike; // the heel lands this far ahead of the pelvis
  const nSteps = Math.max(1, Math.round((L - g.step * 0.85) / g.step) + 1), first = Math.min(g.step * 0.85, L * 0.6), step = nSteps > 1 ? (L - first) / (nSteps - 1) : 0;
  const lead = o.lead || "R", other = lead === "R" ? "L" : "R";
  const seq = { R: [], L: [] }; seq.R.push({ s: 0, hs: -1e9 }); seq.L.push({ s: 0, hs: -1e9 });
  let side = lead; for (let k = 0; k < nSteps; k++) { const s = nSteps === 1 ? L : first + k * step; seq[side].push({ s, hs: Math.max(0.02 * g.step, s - dHS) }); side = side === "R" ? "L" : "R"; }
  seq[side].push({ s: L, hs: L, last: true }); // the closing step: the trailing foot comes up beside the other one
  // toe-off of each print: stance length in pelvis travel (walk 1.2 step, run 0.76 step), but never after the next print's swing must start
  const stanceS = (g.stance * 2) * g.step, dbl = Math.max(0.05, 2 * g.stance - 1) * g.step; // double support (walk 0.2 step)
  for (const sd of ["R", "L"]) { const A = seq[sd]; for (let i = 0; i < A.length; i++) { const nx = A[i + 1]; if (!nx) { A[i].to = 1e9; continue; }
    A[i].to = Math.min(A[i].hs + stanceS, nx.hs - Math.min(0.5 * g.step, Math.max(6, (nx.hs - Math.max(0, A[i].hs)) * 0.35))); } }
  // from standing: the lead foot lifts at once; the other one leaves after the lead foot has landed (double support)
  seq[lead][0].to = 0; if (seq[other][1]) seq[other][0].to = Math.min(seq[lead][1].hs + dbl, seq[other][1].hs - 6);
  const lat = (sd) => (sd === "R" ? 1 : -1);
  const printPos = (sd, p, standing) => { const s = p.s, y = path.yaw(s), w = standing ? M.hipX * 0.92 : g.width; const c = path.at(s), r = rightOf(y); const x = c[0] + r[0] * lat(sd) * w, yy = c[1] + r[1] * lat(sd) * w; return { pos: [x, yy, ground(x, yy)], yaw: y + lat(sd) * g.toeOut * (standing ? 0.6 : 1) }; };
  for (const sd of ["R", "L"]) seq[sd].forEach((p, i) => Object.assign(p, printPos(sd, p, i === 0 || p.s >= L - 1)));
  const W = { g, f0, f1: Math.ceil(f0 + T), path, seq, prints: [] };
  for (const sd of ["R", "L"]) for (const p of seq[sd]) W.prints.push({ s: sd, pos: p.pos, yaw: p.yaw, f: p.hs < -1e8 ? f0 : Math.round(fAt(Math.max(0, p.hs))) });
  W.prints.sort((a, b) => a.f - b.f);
  const zA = M.zAnkle, heel = 0.032 * H, ball = 0.106 * H;
  // ankle position from a flat-footprint point, foot yaw, pitch (+ toes up: pivot on the heel, - heel up: pivot on the ball)
  const ankleFrom = (pp, yaw, pitch) => { const f = fwdOf(yaw), p = pitch * D2R, c = Math.cos(p), sn = Math.sin(p);
    if (pitch >= 0) { const hx = pp[0] - f[0] * heel, hy = pp[1] - f[1] * heel; const ly = heel * c - zA * sn, lz = heel * sn + zA * c; return [hx + f[0] * ly, hy + f[1] * ly, pp[2] + lz]; }
    const bx = pp[0] + f[0] * ball, by = pp[1] + f[1] * ball; const ly = -ball * c - zA * sn, lz = -ball * sn + zA * c; return [bx + f[0] * ly, by + f[1] * ly, pp[2] + lz]; };
  const run = g.mode === "run";
  const footAt = (sd, s) => {
    const A = seq[sd]; let i = 0; while (i < A.length - 1 && s >= A[i + 1].hs) i++;
    const p = A[i], nx = A[i + 1];
    if (!nx || s <= p.to) { // stance on print i
      const span = Math.max(1, p.to - p.hs), u = p.hs < -1e8 ? 1 : clamp((s - p.hs) / span); let pitch = 0, toe = 0;
      const rock = run ? 0.1 : 0.16; if (!p.last && p.hs > -1e8 && u < rock) pitch = (run ? 6 : 14) * (1 - sm(u / rock));
      if (nx) { const hr = run ? 0.3 * g.step : 0.42 * g.step; const k = clamp(1 - (p.to - s) / hr); if (k > 0) { pitch = -(run ? g.push : 30) * sm(k); toe = Math.min(-pitch, 40); } }
      return { ankle: ankleFrom(p.pos, p.yaw, pitch), pitch, toe, footYaw: p.yaw, stance: true, u: (p.hs < -1e8 ? 0 : u) };
    }
    // swing from print i to print i+1
    const u = clamp((s - p.to) / Math.max(1, nx.hs - p.to));
    const a0 = ankleFrom(p.pos, p.yaw, -(run ? g.push : 30)), a1 = ankleFrom(nx.pos, nx.yaw, nx.last ? 0 : run ? 6 : 14);
    const w = run ? sm(clamp((u - 0.12) / 0.88)) : 0.5 - 0.5 * Math.cos(Math.PI * Math.pow(u, 0.92));
    const hop = Math.min(1, V.dist2(p.pos, nx.pos) / (g.step * 0.9)); // short steps lift less
    const lift = (run ? g.lift * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.15)), 1.3) : g.lift * Math.sin(Math.PI * Math.pow(u, 0.75))) * hop;
    const an = V.lerp(a0, a1, w); an[2] += lift;
    const pitch = u < 0.5 ? lerp(-(run ? g.push : 30), run ? -15 : -6, sm(u / 0.5)) : lerp(run ? -15 : -6, nx.last ? 0 : run ? 6 : 14, sm((u - 0.5) / 0.5));
    return { ankle: an, pitch, toe: Math.max(0, (1 - u * 4)) * (run ? 20 : 15), footYaw: lerp(p.yaw, nx.yaw, sm(u)), stance: false, u };
  };
  // gait phase of the right leg (0 = right heel strike): from its stance / swing state, so it stays in sync with the prints
  const phaseOf = (fs, sd) => { const st = g.stance; const ph = fs.stance ? st * fs.u : st + (1 - st) * fs.u; return sd === "R" ? ph : (ph + 0.5) % 1; };
  W.at = (f) => {
    const s = sAt(f), y = path.yaw(s), fw = fwdOf(y), rt = rightOf(y), c = path.at(s);
    const t = f - f0, sp = (t <= 0 || t >= T) ? 0 : t < ta ? t / ta : t > T - ta ? (T - t) / ta : 1; // 0..1 speed fraction
    const FR = footAt("R", s), FL = footAt("L", s);
    let ph = phaseOf(FR, "R"); if (!FR.stance || !FL.stance || sp > 0) { /* moving */ } else ph = 0.25;
    const k = sm(sp) * (s > 0.5 && s < L - 0.5 ? 1 : 0), TP = Math.PI * 2;
    // pelvis: lateral over the stance foot, bob, list, rotation
    const latS = g.sway * Math.cos(TP * (ph - 0.25)) * k;
    const bob = run ? -g.bob * Math.cos(2 * TP * (ph - g.stance / 2)) : -g.bob * Math.cos(2 * TP * ph);
    const rootStand = M.zHip + 0.012 * H;
    let root = [c[0] + rt[0] * latS, c[1] + rt[1] * latS, ground(c[0], c[1]) + rootStand - (run ? 0.03 : 0.012) * H * k + bob * k];
    // leg-length limit: the hip may never be further from a stance ankle than the leg can reach
    const legL = (M.zHip - M.zAnkle) * 0.992;
    for (const [sd, F] of [["R", FR], ["L", FL]]) { if (!F.stance && F.u > 0.08 && F.u < 0.92) continue; const hip = V.add(root, V.add(V.mul(rt, lat(sd) * M.hipX), [0, 0, -0.012 * H])); const dh = Math.hypot(hip[0] - F.ankle[0], hip[1] - F.ankle[1]); if (dh < legL) { const zmax = F.ankle[2] + Math.sqrt(legL * legL - dh * dh) + 0.012 * H; if (root[2] > zmax) root[2] = zmax; } }
    const pelvis = { roll: -g.list * Math.cos(TP * (ph - 0.25)) * k * (run ? 0.6 : 1), twist: -g.rot * Math.cos(TP * ph) * k, pitch: (run ? 6 : 2) * k };
    const spine = { pitch: (g.lean - (run ? 6 : 2)) * k + (o.leanExtra || 0), twist: -1.3 * pelvis.twist, roll: -0.6 * pelvis.roll };
    const neck = { pitch: -spine.pitch * 0.5 - pelvis.pitch * 0.4, twist: -0.25 * pelvis.twist };
    // arms swing opposite to the legs: the right arm is forward when the left heel strikes (ph = 0.5)
    const arm = (sd) => { const a = Math.cos(TP * (ph - (sd === "R" ? 0.5 : 0))); return { fk: { fwd: g.armFwd * k + g.armAmp * a * k, side: (run ? 8 : 0) * k + 0, elbow: (run ? g.elbow * k + 16 * (1 - k) : 16) + Math.max(0, a) * g.elbowAmp * k } }; };
    return { root, yaw: y, pelvis, spine, neck, legs: { R: { ankle: FR.ankle, pitch: FR.pitch, toe: FR.toe, footYaw: FR.footYaw, pole: V.norm(V.add(fwdOf(FR.footYaw), [0, 0, 0.05])) }, L: { ankle: FL.ankle, pitch: FL.pitch, toe: FL.toe, footYaw: FL.footYaw, pole: V.norm(V.add(fwdOf(FL.footYaw), [0, 0, 0.05])) } },
      arms: { R: arm("R"), L: arm("L") }, vel: V.mul(fw, g.v * sp), phase: ph, moving: k > 0.01, s, feet: { R: FR, L: FL } };
  };
  return W;
}
