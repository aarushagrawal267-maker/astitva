#!/usr/bin/env node
// Renders the lab's poster and 360° SpinSet for the demo lota with the web viewer itself (§5A.5.5
// render jobs: "piece posters rendered by the web viewer itself", headless Chromium). The framing,
// tone mapping, exposure and environment are the same values PieceViewer3D uses (viewer-logic.ts),
// so the poster and the first live frame agree.
//
// Outputs (WebP):
//   public/lab/posters/demo-lota-display.webp          4:5 poster, 960 × 1200
//   public/lab/spin/demo-lota/frame-00.webp … -35       36 frames at 10°, 640 × 800
//
// Run: node scripts/3d/render-stills.mjs   (needs the Playwright Chromium; uses SwiftShader WebGL)
import { createReadStream } from "node:fs";
import { mkdir, readFile, stat } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const { stageFraming, orbitLimits, cameraOrbit, orientation } = await import(path.join(root, "src/components/three/piece-viewer/viewer-logic.ts"));
const manifest = JSON.parse(await readFile(path.join(root, "src/app/lab/3d/lab-models.generated.json"), "utf8"));
const { colorHex } = await import(path.join(root, "src/styles/tokens/index.ts"));

const FRAMES = Number(process.env.SPIN_FRAMES ?? 36);
const model = manifest.models["demo-lota-display"];
const limits = orbitLimits("VESSEL", false);
const framing = stageFraming({
  pieceHeightM: model.dimensions.heightMm / 1000,
  pieceRadiusM: Math.max(model.dimensions.widthMm, model.dimensions.depthMm) / 2000,
  standTopM: model.stand.topM,
  standDiameterM: model.stand.diameterM,
  aspect: 0.8,
  polarDeg: limits.defaultPolarDeg,
});

// Static server: only public/ and the model-viewer dist.
const types = { ".glb": "model/gltf-binary", ".js": "text/javascript", ".wasm": "application/wasm", ".html": "text/html", ".json": "application/json" };
const page = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;background:transparent}
#stage{width:480px;height:600px;background:radial-gradient(120% 90% at 50% 38%, ${colorHex.paper} 0%, ${colorHex["ivory-lime"]} 58%, ${colorHex["sandstone-tint"]} 100%)}
model-viewer{width:100%;height:100%;--poster-color:transparent;--progress-bar-height:0}
</style><script>self.ModelViewerElement={meshoptDecoderLocation:"/vendor/3d/meshoptimizer-1.3.0/meshopt_decoder.js",dracoDecoderLocation:"/vendor/3d/three-r187/draco/gltf/",ktx2TranscoderLocation:"/vendor/3d/three-r187/basis/"};</script>
<script type="module" src="/mv/model-viewer.min.js"></script></head><body><div id="stage">
<model-viewer id="mv" src="${model.file}" loading="eager" interaction-prompt="none" tone-mapping="neutral" exposure="1" shadow-intensity="0" environment-image="neutral"
 camera-orbit="${cameraOrbit(0, framing.polarDeg, framing.radiusM)}" camera-target="0m ${framing.targetY}m 0m" field-of-view="${framing.fovDeg}deg"
 min-field-of-view="${framing.fovDeg}deg" max-field-of-view="${framing.fovDeg}deg" interpolation-decay="1" orientation="${orientation(0)}"></model-viewer></div></body></html>`;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  if (url.pathname === "/") {
    res.writeHead(200, { "content-type": "text/html" }).end(page);
    return;
  }
  const file = url.pathname.startsWith("/mv/")
    ? path.join(root, "node_modules/@google/model-viewer/dist", url.pathname.slice(4))
    : path.join(root, "public", url.pathname);
  if (!file.startsWith(root)) return void res.writeHead(403).end();
  try {
    await stat(file);
    res.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" });
    createReadStream(file).pipe(res);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const ctx = await browser.newContext({ viewport: { width: 480, height: 600 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => console.error("page error:", e.message));
  await p.goto(`http://127.0.0.1:${port}/`);
  await p.waitForFunction(() => {
    const el = document.getElementById("mv");
    return el && el.loaded && el.modelIsVisible;
  }, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const stage = p.locator("#stage");

  const posterDir = path.join(root, "public/lab/posters");
  await mkdir(posterDir, { recursive: true });
  const posterPng = await stage.screenshot({ type: "png" });
  await sharp(posterPng).webp({ quality: 86 }).toFile(path.join(posterDir, "demo-lota-display.webp"));
  console.log("poster written");

  const spinDir = path.join(root, "public/lab/spin/demo-lota");
  await mkdir(spinDir, { recursive: true });
  await ctx.close();
  const ctx2 = await browser.newContext({ viewport: { width: 480, height: 600 }, deviceScaleFactor: 4 / 3 });
  const p2 = await ctx2.newPage();
  await p2.goto(`http://127.0.0.1:${port}/`);
  await p2.waitForFunction(() => {
    const el = document.getElementById("mv");
    return el && el.loaded && el.modelIsVisible;
  }, null, { timeout: 120000 });
  for (let i = 0; i < FRAMES; i++) {
    const yaw = (i * 360) / FRAMES;
    await p2.evaluate(([o]) => {
      const el = document.getElementById("mv");
      el.orientation = o;
    }, [orientation(yaw)]);
    await p2.waitForTimeout(120);
    const png = await p2.locator("#stage").screenshot({ type: "png" });
    await sharp(png).webp({ quality: 80 }).toFile(path.join(spinDir, `frame-${String(i).padStart(2, "0")}.webp`));
  }
  console.log(`${FRAMES} spin frames written`);
} finally {
  await browser.close();
  server.close();
}
