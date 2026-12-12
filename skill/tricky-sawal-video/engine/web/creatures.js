// creatures.js - starter library. These are EXAMPLES of the part format, not a limit: any living thing a story needs is drawn
// fresh in the same format (see SKILL.md "Drawing any creature"), then added here for later videos.
// Each def uses the style rules: no outlines, two-tone (tone/ellT/rrT), dot eyes via eye(), cheeks via cheek(), mouth via mouth().

const DOG = (c = "#c98f4a", ear = "#8a5a2b", collar = "#e0453a") => ({ id: "dog", name: "Dog", seed: 4, h: 200, w: 190, views: { side: [
  { id: "tail", role: "tail", pv: [-72, -98], z: 0, draw: () => curve("M-72,-98 Q-104,-118 -90,-158", c, 15) },
  { id: "legBf", role: "legB", ph: 0.5, pv: [-50, -86], draw: () => rr(-57, -86, 15, 86, 6, shade(c, -0.25)) },
  { id: "legFf", role: "legF", ph: 0, pv: [36, -86], draw: () => rr(29, -86, 15, 86, 6, shade(c, -0.25)) },
  { id: "body", role: "body", pv: [0, -90], draw: () => { tone(P.ell(-8, -98, 74, 38), c, -8); } },
  { id: "legBn", role: "legB", ph: 0, pv: [-36, -86], draw: () => { rr(-43, -86, 15, 86, 6, c); ell(-35, -2, 12, 5, shade(c, -0.35)); } },
  { id: "legFn", role: "legF", ph: 0.5, pv: [50, -86], draw: () => { rr(43, -86, 15, 86, 6, c); ell(51, -2, 12, 5, shade(c, -0.35)); } },
  { id: "neck", role: "neck", pv: [44, -112], draw: () => { poly([[36, -112], [62, -152], [84, -128], [58, -88]], c); curve("M46,-128 L66,-104", collar, 9); } },
  { id: "head", parent: "neck", role: "head", pv: [62, -130], draw: (o) => { tone(P.ell(76, -156, 33, 33), c, 76); ell(104, -142, 20, 14, shade(c, 0.3)); ell(121, -149, 7, 7, EYE); eye(o, 84, -166); cheek(83, -148, 5.5); mouth(o, 108, -130, 6); } },
  { id: "ear", parent: "head", role: "ear", pv: [60, -176], draw: () => ell(58, -158, 11, 22, ear, 0.3) },
] } });

const CAT = (c = "#8f97a6", belly = "#e8e4dc") => ({ id: "cat", name: "Cat", seed: 9, h: 190, w: 160, views: { side: [
  { id: "tail", role: "tail", pv: [-58, -78], draw: () => curve("M-58,-78 Q-96,-110 -70,-170", c, 12) },
  { id: "legBf", role: "legB", ph: 0.5, pv: [-40, -70], draw: () => rr(-46, -70, 13, 70, 6, shade(c, -0.25)) },
  { id: "legFf", role: "legF", ph: 0, pv: [30, -70], draw: () => rr(24, -70, 13, 70, 6, shade(c, -0.25)) },
  { id: "body", role: "body", pv: [0, -76], draw: () => { tone(P.ell(-6, -82, 62, 30), c, -6); ell(0, -66, 38, 12, belly); } },
  { id: "legBn", role: "legB", ph: 0, pv: [-28, -70], draw: () => rr(-34, -70, 13, 70, 6, c) },
  { id: "legFn", role: "legF", ph: 0.5, pv: [42, -70], draw: () => rr(36, -70, 13, 70, 6, c) },
  { id: "head", role: "head", pv: [52, -100], draw: (o) => { poly([[40, -150], [48, -182], [66, -156]], shade(c, -0.1)); poly([[70, -152], [88, -180], [92, -146]], c); tone(P.ell(68, -130, 32, 29), c, 68); ell(88, -118, 12, 8, belly); eye(o, 64, -136); eye(o, 86, -136); ell(94, -124, 4, 3, "#e87a8a"); cheek(58, -120, 5); mouth(o, 90, -112, 5); stroke([[100, -122], [124, -126]], "#fff", 1.5, 0.8); stroke([[100, -118], [124, -114]], "#fff", 1.5, 0.8); } },
] } });

const FROG = (c = "#6cc46c", belly = "#bfe8a8") => ({ id: "frog", name: "Frog", seed: 2, h: 130, w: 150, views: { front: [
  { id: "legL", role: "legB", ph: 0, pv: [-50, -24], draw: () => { ell(-58, -22, 30, 18, shade(c, -0.08)); ell(-82, -4, 16, 6, shade(c, -0.2)); } },
  { id: "legR", role: "legB", ph: 0.5, pv: [50, -24], draw: () => { ell(58, -22, 30, 18, shade(c, -0.22)); ell(82, -4, 16, 6, shade(c, -0.3)); } },
  { id: "body", role: "body", pv: [0, -20], draw: () => { tone(P.ell(0, -54, 66, 46), c, 0); ell(0, -36, 38, 22, belly); } },
  { id: "armL", parent: "body", role: "arm", pv: [-32, -30], draw: () => rr(-38, -30, 12, 26, 6, c) },
  { id: "armR", parent: "body", role: "arm", ph: 0.5, pv: [32, -30], draw: () => rr(26, -30, 12, 26, 6, shade(c, -0.16)) },
  { id: "head", parent: "body", role: "head", pv: [0, -70], draw: (o) => { ell(-28, -98, 18, 18, c); ell(28, -98, 18, 18, shade(c, -0.16)); eye(o, -28, -98, 5.5); eye(o, 28, -98, 5.5); cheek(-34, -62, 7); cheek(34, -62, 7); mouth(o, 0, -64, 16, "#2f6b2f"); } },
] } });

const BIRD = (c = "#3aa0d8", wing = "#2a7fb0", beak = "#f2a93b") => ({ id: "bird", name: "Bird", seed: 6, h: 120, w: 110, views: { side: [
  { id: "legs", role: "static", pv: [0, -30], draw: () => { stroke([[-6, -30], [-8, 0]], beak, 4); stroke([[8, -30], [6, 0]], beak, 4); } },
  { id: "tail", role: "tail", amp: 6, pv: [-36, -58], draw: () => poly([[-36, -62], [-74, -78], [-70, -52], [-36, -50]], wing) },
  { id: "body", role: "body", pv: [0, -40], draw: () => tone(P.ell(0, -58, 42, 30), c, 0) },
  { id: "head", parent: "body", role: "head", pv: [26, -78], draw: (o) => { tone(P.ell(30, -92, 22, 22), c, 30); poly([[48, -96], [68, -90], [48, -84]], beak); eye(o, 36, -96, 4); cheek(34, -84, 4); } },
  { id: "wing", parent: "body", role: "wing", pv: [-6, -66], draw: () => ell(-12, -60, 26, 14, wing, -0.25) },
] } });

const FISH = (c = "#f28a3b", fin = "#e0662a") => ({ id: "fish", name: "Fish", seed: 8, h: 90, w: 150, views: { side: [
  { id: "tail", role: "fin", pv: [-46, -45], draw: () => poly([[-46, -45], [-82, -72], [-76, -45], [-82, -18]], fin) },
  { id: "topfin", role: "fin", ph: 0.3, amp: 8, pv: [-4, -70], draw: () => poly([[-20, -68], [4, -92], [18, -68]], fin) },
  { id: "body", role: "body", pv: [0, -45], draw: (o) => { tone(P.ell(0, -45, 52, 28), c, 0); stroke([[18, -68], [12, -22]], shade(c, -0.2), 3, 0.6); eye(o, 30, -52, 4.5); cheek(30, -40, 4.5); mouth(o, 46, -38, 4); } },
  { id: "sidefin", parent: "body", role: "fin", ph: 0.6, pv: [4, -42], draw: () => ell(-4, -38, 12, 7, fin, -0.4) },
] } });

const OCTOPUS = (c = "#9a68dd") => { const tents = []; const n = 8;
  for (let i = 0; i < n; i++) { const a = -70 + (i * 140) / (n - 1), x0 = Math.sin(a * D2R) * 52, dir = x0 >= 0 ? 1 : -1, col = i < n / 2 ? c : shade(c, DK);
    tents.push({ id: "t" + i, role: "tent", ph: i / n, pv: [x0, -150], z: i % 2 ? -2 : -1, draw: () => curve(`M${x0},-150 Q${x0 + dir * 40},${-90} ${x0 + dir * 22},${-36} Q${x0 + dir * 12},${-10} ${x0 + dir * 34},${-6}`, col, 18) }); }
  return { id: "octopus", name: "Octopus", seed: 5, h: 300, w: 230, views: { front: [...tents,
    { id: "body", role: "body", pv: [0, -150], draw: (o) => { tone(P.ell(0, -210, 78, 90), c, 0); ell(-34, -260, 9, 9, shade(c, 0.2)); ell(-12, -282, 6, 6, shade(c, 0.2)); ell(34, -258, 8, 8, shade(c, -0.05)); eye(o, -22, -180, 5.5); eye(o, 22, -180, 5.5); cheek(-34, -162, 7, "#f07c9c"); cheek(34, -162, 7, "#f07c9c"); mouth(o, 0, -160, 10, "#3a1d5a"); } },
  ] } }; };

const LIB = { DOG, CAT, FROG, BIRD, FISH, OCTOPUS };
