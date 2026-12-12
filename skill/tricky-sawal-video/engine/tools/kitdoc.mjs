// kitdoc.mjs - writes docs/KITS_V3.md from the live kit registry (test/catalog.html), so the catalogue always matches the code.
//   node kitdoc.mjs ../web3 ../../docs/KITS_V3.md
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { chromium } from "playwright";
const [, , dirArg, outArg] = process.argv; const ROOT = path.resolve(dirArg || "../web3");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };
const server = http.createServer((req, res) => { const p = decodeURIComponent(req.url.split("?")[0]); const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; } res.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res); });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }); const page = await browser.newPage();
page.on("pageerror", (e) => console.error("[pageerror]", e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/test/catalog.html`); await page.waitForFunction("window.done === true", null, { timeout: 300000 });
const cat = await page.evaluate(() => window.CATALOG); await browser.close(); server.close();
const fmt = (o) => Object.entries(o).map(([k, v]) => `\`${k}: ${JSON.stringify(v)}\``).join(" · ") || "-";
let md = `# Engine v3 kit catalogue (generated)\n\nWritten by \`engine/tools/kitdoc.mjs\` from the live registry: every kit is built once and its card read back.\n` +
  `Run it again after adding or changing a kit. Units cm; kit frame: x right, y FRONT, z up, origin on the floor under the centre.\n` +
  `Place a kit: \`W.kit(id, kind, { at: [x, y], yaw, st: {states}, o: {options} })\` or on another kit's anchor: \`{ on: [kitId, anchor, [right, fwd]] }\`.\n\n` +
  `${cat.length} kits: ${cat.map((c) => "`" + c.kind + "`").join(", ")}\n\n`;
for (const c of cat) {
  md += `## ${c.kind} — ${c.label}\n`;
  if (c.err) { md += `**build error:** ${c.err}\n\n`; continue; }
  md += `- size ${c.size ? c.size.join(" × ") + " cm" : "-"} · place \`${c.place}\`${c.walk ? ` · ${c.walk} walkable surface(s)` : ""}${c.cut ? " · cuts the ground" : ""} · ${c.colliders} collider(s)\n`;
  md += `- states: ${fmt(c.states)}\n`;
  if (c.uses.length) md += `- uses:\n${c.uses.map((u) => "  - " + u).join("\n")}\n`;
  if (c.anchors.length) md += `- anchors: ${c.anchors.map((a) => `\`${a.n}\`${a.at ? " [" + a.at.join(", ") + "]" : ""}${a.yaw ? " yaw " + a.yaw : ""}`).join(", ")}\n`;
  if (c.seats.length) md += `- seats: ${c.seats.map((s) => `\`${s.id}\` [${s.at.join(", ")}]${s.driver ? " driver" : ""}${s.astride ? " astride" : ""}`).join(", ")}\n`;
  if (c.grips.length) md += `- grips: ${c.grips.map((g) => `\`${g.n}\` (${g.style}${g.pivot ? ", on " + g.pivot : ""})`).join(", ")}\n`;
  if (c.pivots.length) md += `- pivots: ${c.pivots.map((p) => "`" + p + "`").join(", ")}\n`;
  md += "\n"; }
fs.writeFileSync(outArg || "../../docs/KITS_V3.md", md); console.log("wrote", outArg, cat.length, "kits", cat.filter((c) => c.err).length, "errors");
