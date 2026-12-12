// objects_story.js - NEW objects this story needs that the library does not have yet. Written with the same builder (OBJ.def),
// in real centimetres, so they draw right from every camera. After the video, copy the good ones into engine/web/objects.js.
const STONE = "#9c8f7c", STONE_D = "#857866";
// Asirgarh-like hill fort: a hill, stone curtain wall with battlements, two round bastions, a dark gate. Seen far away (2-6 km),
// so it is big and simple: the silhouette is what reads.
OBJ.def("fort", { size: [2600, 1400, 1500], shadow: false, label: "hill fort on a hill (Asirgarh-like)",
  parts: [
    { name: "hill", lathe: [[1500, 0], [1250, 250], [900, 520], [600, 700], [300, 760]], col: "#5f6a4a", seg: 28 },
    { name: "wall", box: [1300, 90, 330], at: [0, 0, 740], col: STONE, cols: { top: STONE_D } },
    ...Array.from({ length: 16 }, (_, i) => ({ box: [44, 92, 46], at: [-630 + i * 84, 0, 1070], col: STONE_D })),
    { name: "bastionW", cyl: [150, 420], at: [-680, 20, 720], col: STONE },
    { name: "bastionE", cyl: [150, 420], at: [680, 20, 720], col: STONE },
    { name: "gate", box: [150, 6, 210], at: [0, -47, 740], col: "#2c2620" },
    { name: "keep", box: [260, 220, 260], at: [180, 200, 1070], col: shade(STONE, -0.06) },
  ],
  hull: [[-1500, -1500, 0], [1500, 1500, 1330]] });
// a narrow dirt trail mark (worn footpath) is just a ROAD with markings: "none" (see world.js)
