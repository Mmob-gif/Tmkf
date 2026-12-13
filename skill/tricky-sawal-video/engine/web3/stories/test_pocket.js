// test_pocket.js - hands in pockets on the timeline: a doctor (coat hip pockets) and a man in a shirt + trousers (trouser
// pockets under the hem). A.pocket(f0, f1, "R" | "L" | "both"). Frames 0..60: hands slide in at 5-15, out at 45-55.
import { PERSON } from "../char/person.js";
import "../kits/all.js";
import { WORLD } from "../world/world.js";
import { SHOT, CAM } from "../world/cam.js";
import { FILM } from "../world/film.js";
const doc = PERSON({ id: "doc", sex: "f", age: 34, H: 160, skin: "#c99a74", hair: { style: "ponytail", col: "#1c1411" }, outfit: [{ kind: "doctor_coat" }], acc: [{ kind: "stethoscope" }] });
const man = PERSON({ id: "man", sex: "m", age: 30, H: 174, skin: "#b88660", hair: { style: "short", col: "#18120e" }, outfit: [{ kind: "casual" }] });
const W = WORLD({ id: "pk", env: "day", ground: "#9a9282" });
W.actor(doc, { at: [-45, 0], yaw: 0 }).pocket(5, 55, "both");
W.actor(man, { at: [45, 0], yaw: 0 }).pocket(5, 55, "R");
SHOT({ a: 0, b: 60, world: W, name: "both", cam: CAM.fixed([60, 330, 110], [0, 0, 95], 32) });
FILM({ total: 61 });
