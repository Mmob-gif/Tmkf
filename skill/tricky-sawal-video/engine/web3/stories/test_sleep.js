// test_sleep.js - the sleeping test: the chowkidar on his back on one wide charpai, his arm out, the little girl asleep on her
// side with her head on his arm; a razai over them. Frames 0..90 (breathing). Cameras: 0-29 wide, 30-59 close, 60-90 top.
import { PERSON } from "../char/person.js";
import "../kits/all.js";
import { WORLD } from "../world/world.js";
import { SHOT, CAM } from "../world/cam.js";
import { FILM } from "../world/film.js";
import { V } from "../core/util.js";

const q = new URLSearchParams(location.search), P = (k, d) => (q.get(k) != null ? Number(q.get(k)) : d);
const chow = PERSON({ id: "chow", sex: "m", age: 64, H: 166, skin: "#a8744e", hair: { style: "short", col: "#cfcac0" }, moustache: { col: "#d8d3c8" },
  outfit: [{ kind: "kurta", col: "#e6dcc4", sleeve: "long", len: "knee" }, { kind: "pyjama", col: "#d9d2c0" }, { kind: "bare" }] });
const girl = PERSON({ id: "girl", sex: "f", age: 9, H: 128, skin: "#c69670", hair: { style: "braid", col: "#1b1310" }, face: { bindi: true }, outfit: [{ kind: "frock", col: "#e07aa0" }, { kind: "bare" }], acc: [{ kind: "bangles", n: 2 }] });
const W = WORLD({ id: "room", env: q.get("env") || "day", ground: "#8a7a62" });
const bk = (q.get("bed") || "cot:wide").split(":"); /* ?bed=bed:double:wood | floorBed:double | diwan ... (kits/beds.js) */
W.kit("cot", bk[0], { at: [0, 0], yaw: 0, o: { size: bk[1], style: bk[2], pillowX: -22, razai: false } });
const side = q.get("side") || "R";
W.actor(chow, { lie: { on: "cot", side: q.get("cside") || "back", head: 0, at: [P("cx", -22), P("cy", -4)], armOut: q.get("arm") || "L", pose: q.get("cpose") || "" } });
W.actor(girl, { lie: { on: "cot", side, head: 0, at: [P("gx", 20), P("gy", -12)], pose: q.get("gpose") || "curl", headOn: q.get("headon") === "0" ? null : { actor: "chow", arm: q.get("arm") || "L" } } });
if (q.get("razai") !== "0") W.blanket("razai", { on: "cot", over: ["chow", "girl"], size: [P("rw", 140), P("rl", 140)], at: [0, P("ry", -32)], col: "#7a2f3a", print: "razai" });
const m = [0, 0, 50];
SHOT({ a: 0, b: 29, world: W, name: "wide", cam: CAM.fixed([260, -160, 170], [0, 0, 45], 28) });
SHOT({ a: 30, b: 59, world: W, name: "close", cam: CAM.fixed([150, 60, 110], [0, 40, 55], 40) });
SHOT({ a: 60, b: 90, world: W, name: "top", cam: CAM.fixed([0, -10, 330], [0, 5, 40], 24) });
FILM({ total: 91 });
