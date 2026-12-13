// test_kitchen.js - the kitchen test: a platform with sink, a gas stove with chai and a pressure cooker on it, fridge, chimney,
// spice shelf, plate rack, a thali on the table. Maa stands at the stove; the chai boils, the cooker whistles, then she
// looks at the thali. Frames 0..180. Cameras: 0-59 wide, 60-119 stove close, 120-180 over the table.
import { PERSON } from "../char/person.js";
import "../kits/all.js";
import { WORLD } from "../world/world.js";
import { SHOT, CAM } from "../world/cam.js";
import { FILM } from "../world/film.js";

const q = new URLSearchParams(location.search);
const maa = PERSON({ id: "maa", sex: "f", age: 45, H: 156, skin: "#b98a62", hair: { style: "bun", col: "#1b1310" }, face: { bindi: true },
  outfit: [{ kind: "blouse", col: "#7a2140" }, { kind: "saree", col: "#d9832a", border: "#7a2140", pallu: "L" }, { kind: "chappal" }], acc: [{ kind: "bangles", n: 4 }] });
const W = WORLD({ id: "kitchen", env: q.get("env") || "day", ground: "#b8a88c" });
W.kit("counter", "counter", { at: [0, 0], yaw: 0, o: { W: 240, sinkX: 70 } });
W.kit("stove", "gasStove", { on: ["counter", "stove"], yaw: 0, st: { on: [0.8, 0.6] } });
W.kit("chai", "saucepan", { on: ["stove", "burner1"], yaw: 180, st: { boil: 0, fill: 0.6 } });
W.kit("cooker", "pressureCooker", { on: ["stove", "burner2"], yaw: 0, st: { whistle: 0 } });
W.kit("dabba", "masalaDabba", { on: ["counter", "top", [-20, -6]], st: { open: 1 } });
W.kit("board", "choppingBoard", { on: ["counter", "top", [5, 0]], yaw: 0 });
W.kit("rack", "plateRack", { on: ["counter", "top", [-95, -12]], yaw: 0 });
W.kit("mixer", "mixer", { on: ["counter", "top", [-60, -16]] });
W.kit("chimney", "chimney", { at: [-58, -18], o: { z: 160, W: 80 } });
W.kit("shelf", "spiceShelf", { at: [40, -26], o: { z: 120 } });
W.kit("fridge", "fridge", { at: [170, -2], yaw: 0 });
W.kit("filter", "waterFilter", { at: [-150, 0], yaw: 0 });
W.kit("table", "table", { at: [0, 170], yaw: 0 });
W.kit("thali", "thali", { on: ["table", "top", [-20, 0]] });
W.kit("cup", "cup", { on: ["table", "top", [25, 8]] });
W.kit("basket", "vegBasket", { at: [110, 60], yaw: 0 });
const M = W.actor(maa, { at: [-58, 58], yaw: 0 });
W.tween(20, 60, "chai", { boil: 1 }, "the chai comes to the boil");
W.set(70, "cooker", { whistle: 1 }, "the cooker whistles"); W.set(118, "cooker", { whistle: 0 });
M.look(0, 60, "chai"); M.look(60, 110, "cooker");
M.look(120, 180, "thali");
SHOT({ a: 0, b: 59, world: W, name: "wide", cam: CAM.fixed([230, 330, 190], [-10, 20, 90], 26) });
SHOT({ a: 60, b: 119, world: W, name: "stove", cam: CAM.fixed([-10, 120, 150], [-58, 0, 92], 34) });
SHOT({ a: 120, b: 180, world: W, name: "table", cam: CAM.fixed([-160, 300, 170], [0, 100, 80], 28) });
FILM({ total: 181 });
