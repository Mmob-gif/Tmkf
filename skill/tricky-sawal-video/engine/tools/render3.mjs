// render3.mjs - Playwright driver for engine v3 (WebGL through SwiftShader, works headless with no GPU).
//   node render3.mjs page <dir> <page.html?query> <out.png>       screenshot #sheet (or the output canvas) once window.done
//   node render3.mjs frames <dir> <outDir> "0-1470"                 frames via window.renderFrame(f) -> outDir/f0000.jpg (RESUME=1 skips done)
//   node render3.mjs qa <dir> <qa.json> ["0-1470"]                  window.runQA(frames) -> report (every frame checked by default)
//   node render3.mjs cues <dir> <cues.json>                         window.exportCues() -> sound cue list
//   node render3.mjs flicker <dir> <out.json> "0-1470"              frames with a still camera drawn twice (f, f+1) without the people:
//                                                                   any pixel change there is flicker (or an object really moving)
// <dir> is the folder served as the web root (the project's web/ folder, which holds engine/ + the story files).
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [, , mode, dirArg, a1, a2] = process.argv;
const ROOT = path.resolve(dirArg || ".");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".css": "text/css", ".woff2": "font/woff2", ".txt": "text/plain" };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]); if (p === "/") p = "/index.html";
  const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-gpu-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on("console", (m) => { const t = m.text(); if ((m.type() === "error" || m.type() === "warning" || process.env.VERBOSE) && !/GPU stall|GL Driver Message/.test(t)) console.error("[page]", t); });
page.on("pageerror", (e) => { console.error("[pageerror]", e.message, e.stack ? e.stack.split("\n").slice(0, 4).join(" | ") : ""); if (!process.env.KEEP_GOING) process.exit(2); });
const parse = (s) => s.split(",").flatMap((t) => { const m = t.match(/^(\d+)-(\d+)$/); if (!m) return [Number(t)]; const a = []; for (let i = +m[1]; i <= +m[2]; i++) a.push(i); return a; });
const T = 600000;
try {
  if (mode === "page") {
    await page.goto(`http://127.0.0.1:${port}/${a1}`); await page.waitForFunction("window.done === true || window.failed", null, { timeout: T });
    const fail = await page.evaluate(() => window.failed); if (fail) throw new Error("page failed: " + fail);
    const el = (await page.$("#sheet")) || (await page.$("#c")); const dims = await el.evaluate((c) => [c.width, c.height]);
    await page.setViewportSize({ width: Math.max(1920, dims[0]), height: Math.max(1080, dims[1]) });
    const url = await el.evaluate((c) => c.toDataURL("image/png")); fs.writeFileSync(a2, Buffer.from(url.split(",")[1], "base64")); console.log("wrote", a2, dims.join("x"));
  } else if (mode === "frames") {
    const frames = parse(a2); fs.mkdirSync(a1, { recursive: true });
    await page.goto(`http://127.0.0.1:${port}/${process.env.PAGE || "index.html"}`); await page.waitForFunction("window.ready === true || window.failed", null, { timeout: T });
    const t0 = Date.now(); let n = 0;
    for (const f of frames) { const file = path.join(a1, `f${String(f).padStart(4, "0")}.jpg`); if (process.env.RESUME && fs.existsSync(file) && fs.statSync(file).size > 1000) continue;
      const url = await page.evaluate((f) => window.renderFrame(f), f); fs.writeFileSync(file, Buffer.from(url.split(",")[1], "base64")); n++;
      if (n % 20 === 0 || frames.length < 40) console.log(`frame ${f} (${n} done, ${((Date.now() - t0) / n / 1000).toFixed(2)} s/frame)`); }
    console.log(`DONE ${n} frames in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  } else if (mode === "qa") {
    await page.goto(`http://127.0.0.1:${port}/${process.env.PAGE || "index.html"}`); await page.waitForFunction("window.ready === true || window.failed", null, { timeout: T });
    const rep = await page.evaluate((fr) => window.runQA(fr), a2 ? parse(a2) : null); fs.writeFileSync(a1, JSON.stringify(rep, null, 1));
    console.log(`QA: ${rep.errors.length} errors, ${rep.warnings.length} warnings -> ${a1}`); for (const e of rep.errors.slice(0, 60)) console.log("ERROR", e); for (const w of rep.warnings.slice(0, 40)) console.log("WARN ", w);
  } else if (mode === "cues") {
    await page.goto(`http://127.0.0.1:${port}/${process.env.PAGE || "index.html"}`); await page.waitForFunction("window.ready === true || window.failed", null, { timeout: T });
    const cues = await page.evaluate(() => window.exportCues()); fs.writeFileSync(a1, JSON.stringify(cues, null, 1)); console.log(`wrote ${cues.length} cues`);
  } else if (mode === "flicker") {
    await page.goto(`http://127.0.0.1:${port}/${process.env.PAGE || "index.html"}`); await page.waitForFunction("window.ready === true || window.failed", null, { timeout: T });
    const rep = await page.evaluate((fr) => window.flickerTest(fr), parse(a2)); fs.writeFileSync(a1, JSON.stringify(rep, null, 1));
    const bad = rep.filter((r) => r.changed > 40); console.log(`flicker: ${rep.length} still-camera frame pairs, ${bad.length} with changes`); for (const r of bad.slice(0, 40)) console.log("  f" + r.f, r.shot, r.changed + " px", JSON.stringify(r.box));
  } else console.log("modes: page | frames | qa | cues | flicker");
} finally { await browser.close(); server.close(); }
