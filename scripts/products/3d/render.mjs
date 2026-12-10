#!/usr/bin/env node
/**
 * Renders public/products/<slug>/poster.webp and spin/00.webp–35.webp (800 × 1000, every 10°) from model.glb
 * with three.js in headless Chromium (SwiftShader), on a light paper ground with soft studio light.
 * A temporary static server on a free port in 4500–4599 serves the repo; it is closed afterwards.
 *
 * Usage: node scripts/products/3d/render.mjs [slug …]   (SHOTS=dir also writes extra check views there)
 */
import { createServer } from "node:http";
import { createReadStream, existsSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const SLUGS = ["saraswati-wood-carving", "terracotta-lotus-tile", "standing-bronze-figure", "dhokra-tribal-couple"];
const POSTER_DEG = { default: -15, "terracotta-lotus-tile": -28 };
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".glb": "model/gltf-binary", ".wasm": "application/wasm" };

function serve() {
  const server = createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const file = url === "/" ? path.join(ROOT, "scripts/products/3d/render/index.html") : path.join(ROOT, url);
    if (!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
    createReadStream(file).pipe(res);
  });
  return new Promise((resolve, reject) => {
    const tryPort = (port) => {
      if (port > 4599) return reject(new Error("no free port in 4500–4599"));
      server.once("error", () => tryPort(port + 1));
      server.listen(port, "127.0.0.1", () => resolve({ server, port }));
    };
    tryPort(4500 + Math.floor(Math.random() * 50));
  });
}

const toWebp = (dataUrl, q = 84) => sharp(Buffer.from(dataUrl.split(",")[1], "base64")).webp({ quality: q, effort: 5 }).toBuffer();

const { server, port } = await serve();
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 1000 } });
  page.on("console", (m) => m.type() === "error" && console.error("page:", m.text()));
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForFunction(() => window.ready === true);
  const slugs = process.argv.slice(2).length ? process.argv.slice(2) : SLUGS;
  for (const slug of slugs) {
    const dir = path.join(ROOT, "public/products", slug);
    const info = await page.evaluate((u) => window.load(u), `/public/products/${slug}/model.glb?${Date.now()}`);
    mkdirSync(path.join(dir, "spin"), { recursive: true });
    const poster = await page.evaluate((d) => window.shot(d), POSTER_DEG[slug] ?? POSTER_DEG.default);
    await sharp(await toWebp(poster, 86)).toFile(path.join(dir, "poster.webp"));
    for (let i = 0; i < 36; i++) {
      // frame i shows the piece turned i × 10° (00 = front)
      const png = await page.evaluate((d) => window.shot(d), i * 10);
      await sharp(await toWebp(png)).toFile(path.join(dir, "spin", `${String(i).padStart(2, "0")}.webp`));
    }
    console.log(`${slug}: poster + 36 frames, size ${info.size.map((v) => v.toFixed(3)).join(" × ")} m`);
  }
} finally {
  await browser.close();
  server.close();
}
