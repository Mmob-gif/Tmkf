// sheets3d.js - the design sheets every video is checked on BEFORE any shot is planned (node render.mjs page "sheets3d.html?s=..." out.png):
//   ?s=cast     every person in CAST from 8 angles (turnaround) + a row of expressions: gender, age, build, clothes and hair must read
//               from EVERY side, limbs joined to the body, long garments hanging, the same person recognisable in every view
//   ?s=objects  every object kind used in the worlds, from 4 angles at real size next to a 170 cm person silhouette (scale check)
//   ?s=plan     the floor plan of every world from above (rooms, doors, windows, roads, objects with names, people's start points and
//               their walk paths): this is where "the clinic is BESIDE the road, its door faces the road" is checked
//   &w=worldId  only one world (plan), &f=frame for the state shown
window.addEventListener("load", async () => {
  await document.fonts.load("800 40px 'Baloo 2'", "अ A");
  const q = new URLSearchParams(location.search), mode = q.get("s") || "cast", grid = document.getElementById("grid"), gx = grid.getContext("2d");
  const bg = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#e9e2d2"; g.fillRect(0, 0, W, H); };
  const cellsOut = (cells, cols, label) => { const rows = Math.ceil(cells.length / cols), cw = W / 2, ch = H / 2; grid.width = cw * cols; grid.height = ch * rows;
    cells.forEach((fn, i) => { bg(); LIGHT.key = V3.norm([-0.6, -0.5, 0.65]); LIGHT.points = []; LIGHT.amb = null; ITEMS = []; try { fn(); } catch (e) { console.error(e.stack); }
      g.setTransform(1, 0, 0, 1, 0, 0); gx.drawImage(cv, (i % cols) * cw, Math.floor(i / cols) * ch, cw, ch); gx.fillStyle = "rgba(0,0,0,.55)"; gx.fillRect((i % cols) * cw, Math.floor(i / cols) * ch, cw, 34);
      gx.fillStyle = "#fff"; gx.font = "600 22px sans-serif"; gx.fillText(label(i), (i % cols) * cw + 10, Math.floor(i / cols) * ch + 25); }); };
  const floor = () => drawBox(T3.id(), [0, 0, -1], [3000, 3000, 1], "#cdbb9a");
  if (mode === "cast") {
    const ids = (q.get("ids") || Object.keys(CAST).join(",")).split(","), angles = [0, 45, 90, 135, 180, 225, 270, 315], ex = ["neutral", "smile", "worried", "angry", "shocked", "sad", "calm", "thinking"];
    const cells = [], labels = [];
    for (const id of ids) { const C = CAST[id];
      angles.forEach((a) => { cells.push(() => { floor(); const d = C.M.H * 2.4, p = [Math.sin(a * D2R) * d, Math.cos(a * D2R) * d, C.M.H * 0.62]; /* 0 = in front of them (they face +y); the camera goes round */ CAM.look(p, [0, 0, C.M.H * 0.5], 40); groundShadow([0, 0], 26, 18, 0, 0.2); drawPersonNow(C, solvePerson(C, standPose(C, [0, 0, 0], 0, { face: { expr: "neutral" } })), 12); }); labels.push(`${id}: camera ${a} deg round from the front`); });
      ex.forEach((e) => { cells.push(() => { const d = 85, p = [Math.sin(20 * D2R) * d, Math.cos(20 * D2R) * d, C.M.H * 0.93]; CAM.look(p, [0, 0, C.M.H * 0.9], 45); drawPersonNow(C, solvePerson(C, standPose(C, [0, 0, 0], 0, { face: { expr: e } })), 12); }); labels.push(`${id}: ${e}`); }); }
    cellsOut(cells, 8, (i) => labels[i]);
  } else if (mode === "objects") {
    const kinds = [...new Set(Object.values(WORLDS).flatMap((Wd) => Wd.list.map((o) => o.kind)))].filter((k) => !q.get("kinds") || q.get("kinds").split(",").includes(k));
    const cells = [], labels = [];
    for (const k of kinds) { const d = OBJ.get(k), s = d.size || [50, 50, 50], R = Math.max(s[0], s[1], s[2], 60);
      [30, 120, 210, 300].forEach((a) => { cells.push(() => { floor(); const dist = R * 2.2 + 80, c = [0, 0, Math.min(s[2], 200) * 0.45], p = [-Math.sin(a * D2R) * dist, -Math.cos(a * D2R) * dist, c[2] + dist * 0.45]; CAM.look(p, c, 35);
        const T = T3.make([0, 0, 0], 0); const inst = { id: k, kind: k, st: {}, yaw: 0, opt: {} }; void inst; drawObjAt(k, T, {}, 0);
        if (R < 2000) { const h = 170, x = s[0] / 2 + 40; for (const z of [0]) void z; drawCapsule([x, 0, 10], [x, 0, h - 25], 14, 12, "rgba(60,60,80,0.35)"); drawSphere(T3.id(), [x, 0, h - 12], 12, "rgba(60,60,80,0.35)"); } }); labels.push(`${k} (${s.join("x")} cm) from ${a}`); }); }
    cellsOut(cells, 4, (i) => labels[i]);
  } else { // plan
    const ids = q.get("w") ? [q.get("w")] : Object.keys(WORLDS), f = +(q.get("f") || 0), cells = [], labels = [];
    for (const id of ids) { const Wd = WORLDS[id]; compileWorld(Wd);
      cells.push(() => { // a top view: camera high above the centre of what is placed, looking straight down (north = up)
        const pts = Wd.list.map((o) => { const T = objWorldT(Wd, o, f); return T.t; }).filter((p) => Math.abs(p[0]) < 5000 && Math.abs(p[1]) < 5000);
        for (const A of Wd.alist) pts.push(actorBase(A, f).root); const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, span = Math.max(600, Math.max(...xs) - Math.min(...xs), (Math.max(...ys) - Math.min(...ys)) * 16 / 9) * 1.25;
        const mm = 50, hgt = span * (mm / 36); CAM.look([cx, cy - 1, hgt], [cx, cy, 0], mm);
        for (const it of sortItems(worldItems(Wd, f, { plan: true }))) it.draw(); // no roofs: we see inside the rooms
        for (const o of Wd.list) { const T = objWorldT(Wd, o, f), sp = CAM.proj(T.t); if (sp && sp.x > 0 && sp.x < W && sp.y > 0 && sp.y < H) { g.setTransform(1, 0, 0, 1, 0, 0); textC(o.id, sp.x, sp.y - 6, 20, "#b0182b", 800); } }
        for (const A of Wd.alist) { g.setTransform(1, 0, 0, 1, 0, 0); for (const s of A.track) if (s.kind === "walk") { g.strokeStyle = "rgba(30,90,200,0.8)"; g.lineWidth = 4; g.setLineDash([12, 8]); g.beginPath(); s.pts.forEach((p, i) => { const sp = CAM.proj([p[0], p[1], 0]); if (sp) (i ? g.lineTo(sp.x, sp.y) : g.moveTo(sp.x, sp.y)); }); g.stroke(); g.setLineDash([]); }
          const b = actorBase(A, f).root, sp = CAM.proj([b[0], b[1], 0]); if (sp) { g.fillStyle = "#1e5ac8"; g.beginPath(); g.arc(sp.x, sp.y, 12, 0, 7); g.fill(); textC(A.id, sp.x, sp.y + 34, 22, "#1e5ac8", 800); } }
        textC("N ↑", 60, 70, 34, "#222", 800); });
      labels.push(`floor plan: ${id} at f${f} (north up; blue = people and their walks)`); }
    cellsOut(cells, Math.min(2, cells.length), (i) => labels[i]);
  }
  window.done = true;
});
