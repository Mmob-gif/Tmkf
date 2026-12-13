// cast.js - the test cast shared by the test pages (each person designed once, body first, then clothes)
import { PERSON } from "../char/person.js";
export function testCast() {
  return {
  nisha: PERSON({ id: "nisha", sex: "f", age: 27, H: 160, skin: "#c99a74", hair: { style: "bun", col: "#1c1411" }, face: { bindi: true }, outfit: [{ kind: "scrubs", col: "#4f86b8" }, { kind: "pants", col: "#34405e" }, { kind: "labcoat", col: "#f2f3f5" }, { kind: "shoes", col: "#3a3030" }], acc: [{ kind: "stethoscope" }, { kind: "earrings", style: "stud" }, { kind: "watch", hand: "L" }] }),
  baba: PERSON({ id: "baba", sex: "m", age: 70, H: 172, build: "slim", skin: "#b98055", hair: { style: "jata", col: "#b9b4aa" }, beard: { style: "long", col: "#dedad2", len: 0.16 }, face: { tika: true, tilak: true, wrinkles: true }, outfit: [{ kind: "robe", col: "#e08a2c" }, { kind: "shawl", col: "#c4581f", over: "L" }], acc: [{ kind: "mala", type: "rudraksha_sadhu" }, { kind: "bandage" }], marks: { wound: { x: 0.2, z: 0.52, len: 0.3 } } }),
  kabir: PERSON({ id: "kabir", sex: "m", age: 30, H: 173, skin: "#b88660", hair: { style: "short", col: "#18120e" }, beard: { style: "stubble" }, outfit: [{ kind: "tshirt", col: "#3f5e3a", sleeve: "long" }, { kind: "jeans", col: "#2a3a66" }, { kind: "sandals", col: "#5a3d28" }] }),
  guard: PERSON({ id: "guard", sex: "m", age: 52, H: 168, build: "heavy", skin: "#a8744e", hair: { style: "short", col: "#3a3330" }, moustache: { col: "#2a2420" }, outfit: [{ kind: "shirt", col: "#8a7a4e", sleeve: "short" }, { kind: "pants", col: "#6e6240" }, { kind: "shoes", col: "#2b2320" }], acc: [{ kind: "topi", col: "#2c3166" }] }),
  girl: PERSON({ id: "girl", sex: "f", age: 9, H: 128, skin: "#c69670", hair: { style: "braid", col: "#1b1310" }, face: { bindi: true }, outfit: [{ kind: "frock", col: "#e07aa0" }, { kind: "sandals", col: "#d04a6a" }], acc: [{ kind: "earrings", style: "stud" }, { kind: "bangles", n: 2 }] }),
};
}
