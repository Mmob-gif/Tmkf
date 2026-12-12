// cast.js - every person designed once (PERSON), with the wear states the story changes (C.wear, changed by A.wears in world.js).
const CAST = {
  baba: PERSON({ id: "baba", gender: "m", age: "elder", height: 170, build: "thin", skin: "#c98e62", hair: { style: "jata", col: "#b8b0a2" }, beard: { kind: "long", col: "#efece6" },
    top: { kind: "robe", col: "#d9832e" }, bottom: { kind: "dhoti", col: "#e3a35c" }, over: { kind: "shawl", col: "#b5562a" }, shoes: { kind: "bare" }, acc: ["mala", "tika"] }),
  nisha: PERSON({ id: "nisha", gender: "f", age: "adult", height: 160, skin: "#e2ad85", hair: { style: "ponytail", col: "#2a1a14" }, top: { kind: "kurti", col: "#5aa0c8", sleeve: "long" },
    bottom: { kind: "pants", col: "#2f3550" }, over: { kind: "coat", col: "#f4f4f0" }, acc: ["stethoscope", "earrings", "watch", "bindi"] }),
  kabir: PERSON({ id: "kabir", gender: "m", height: 176, skin: "#d7a27a", hair: { style: "side", col: "#1e1612" }, top: { kind: "jacket", col: "#4b5d3a", sleeve: "long" },
    bottom: { kind: "jeans", col: "#2c3e66" }, shoes: { kind: "shoes", col: "#3a2a20" } }),
  chow: PERSON({ id: "chow", gender: "m", age: "elder", height: 166, skin: "#b97f55", hair: { style: "short", col: "#cfcac0" }, beard: { kind: "mustache", col: "#d8d3c8" },
    top: { kind: "kurta", col: "#e6dcc4", sleeve: "long" }, bottom: { kind: "pajama", col: "#d9d2c0" }, over: { kind: "shawl", col: "#6b4a3a" }, shoes: { kind: "bare" } }),
  girl: PERSON({ id: "girl", gender: "f", age: "kid", skin: "#d9a477", hair: { style: "braid", col: "#2a1a14" }, top: { kind: "frock", col: "#d95f7a", sleeve: "short" }, shoes: { kind: "bare" } }),
};
// Baba arrives with a fresh wound under a bandage (the story's words: "माथे पर ताज़ा घाव, ऊपर पट्टी")
CAST.baba.wear = { bandageOn: true, wound: true, fresh: true };
