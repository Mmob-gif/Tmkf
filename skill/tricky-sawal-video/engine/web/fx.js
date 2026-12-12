// fx.js - physical effects (filled in below): flame, smoke, liquid streams, splashes, puddles, mist, rain, dust, sparks.
const FX = {
  // flame at world point p, size s (cm), pointing along up (world unit)
  flame(p, s, f, up = [0, 0, 1]) { const q = CAM.proj(p); if (!q) return; const k = q.k, fl = 0.85 + 0.15 * Math.sin(f * 1.3) + 0.08 * hash(f * 3.1);
    glowC(q.x, q.y - s * k, s * 9 * k, "255,190,90", 0.35);
    g.save(); g.translate(q.x, q.y); const ang = Math.atan2(V3.dot(up, CAM.R), V3.dot(up, CAM.U)); g.rotate(ang);
    const h = s * 2.6 * k * fl, w = s * 0.9 * k, sway = Math.sin(f * 0.9) * w * 0.25;
    fillP(new Path2D(`M${-w},0 Q${-w * 1.1},${-h * 0.5} ${sway},${-h} Q${w * 1.1},${-h * 0.5} ${w},0 Q0,${w * 0.8} ${-w},0Z`), "#ffb43a");
    fillP(new Path2D(`M${-w * 0.5},0 Q${-w * 0.55},${-h * 0.35} ${sway * 0.6},${-h * 0.6} Q${w * 0.55},${-h * 0.35} ${w * 0.5},0 Q0,${w * 0.5} ${-w * 0.5},0Z`), "#fff1a8");
    g.restore(); },
};
