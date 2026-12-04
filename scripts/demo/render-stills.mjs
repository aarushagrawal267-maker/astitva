#!/usr/bin/env node
// Render studio stills for the demonstration pieces with headless Chromium + three.js.
//
//   node scripts/demo/render-stills.mjs                 # every piece: hero, 2 details, 36-frame SpinSet
//   node scripts/demo/render-stills.mjs lota --only=hero # subset
//   node scripts/demo/render-stills.mjs lota --preview=/tmp/out  # fast low-sample hero into a folder
//
// A temporary static server (127.0.0.1, first free port 4400–4499) serves the harness, three.js and
// the GLBs; it is stopped when the script ends. Output: public/demo/images/<slug>/ (AVIF + WebP).
import { mkdir, writeFile, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import sharp from "sharp";
import { chromium } from "@playwright/test";
import { PIECES, CRAFT_HEROES } from "./pieces/index.mjs";
import { startOnFreePort } from "./lib/static-server.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const imagesDir = path.join(root, "public/demo/images");
const statsDir = path.join(here, ".out/render");

const args = process.argv.slice(2);
const flag = (name) => args.find((a) => a.startsWith(`--${name}`))?.split("=")[1] ?? (args.includes(`--${name}`) ? "1" : undefined);
const filters = args.filter((a) => !a.startsWith("--"));
const shard = flag("shard")?.split("/").map(Number); // e.g. --shard=0/3 renders every third piece
const only = flag("only")?.split(",");
const preview = flag("preview");
const want = (k) => !only || only.includes(k);

const Q = {
  hero: { width: 1600, height: 2000, samples: Number(flag("hero-samples") ?? 160) },
  detail: { width: 1200, height: 1500, samples: Number(flag("detail-samples") ?? 128) },
  spin: { width: 800, height: 1000, samples: Number(flag("spin-samples") ?? 40), frames: 36 },
};
if (preview) {
  Q.hero = { width: 800, height: 1000, samples: Number(flag("hero-samples") ?? 24) };
  Q.detail = { width: 600, height: 750, samples: Number(flag("detail-samples") ?? 24) };
}

const PAPER = [0xfb, 0xf8, 0xf2];

function launch() {
  const opts = { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] };
  return chromium.launch(opts).catch(() => {
    const exe = ["/opt/pw-browsers/chromium-1243/chrome-linux/chrome", "/opt/pw-browsers/chromium/chrome-linux/chrome"].find((p) => existsSync(p));
    return chromium.launch({ ...opts, executablePath: exe });
  });
}

async function encodeSet(png, base, { avif = true, webp = true, sizes = [] } = {}) {
  const out = [];
  const img = sharp(png);
  if (webp) { await img.clone().webp({ quality: 84, effort: 5, smartSubsample: true }).toFile(`${base}.webp`); out.push(`${base}.webp`); }
  if (avif) { await img.clone().avif({ quality: 58, effort: 5, chromaSubsampling: "4:4:4" }).toFile(`${base}.avif`); out.push(`${base}.avif`); }
  for (const w of sizes) {
    const r = img.clone().resize({ width: w });
    await r.clone().webp({ quality: 82, effort: 5 }).toFile(`${base}-${w}.webp`);
    if (avif) await r.clone().avif({ quality: 56, effort: 5, chromaSubsampling: "4:4:4" }).toFile(`${base}-${w}.avif`);
    out.push(`${base}-${w}.webp`);
  }
  return out;
}

/** Mean colour of the piece (pixels that differ from the --paper ground), as #RRGGBB. */
async function dominantColour(png) {
  const { data, info } = await sharp(png).resize({ width: 200 }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < info.width * info.height; i++) {
    const R = data[i * 3], G = data[i * 3 + 1], B = data[i * 3 + 2];
    const d = Math.abs(R - PAPER[0]) + Math.abs(G - PAPER[1]) + Math.abs(B - PAPER[2]);
    if (d > 60) { r += R; g += G; b += B; n++; }
  }
  if (!n) return "#FBF8F2";
  const hx = (x) => Math.round(x / n).toString(16).padStart(2, "0").toUpperCase();
  return `#${hx(r)}${hx(g)}${hx(b)}`;
}

const server = await startOnFreePort({
  "/three/": path.join(root, "node_modules/three/"),
  "/render/": path.join(here, "render/"),
  "/models/": path.join(root, "public/demo/models/"),
});
console.log(`static server on 127.0.0.1:${server.port}`);
const browser = await launch();
await mkdir(statsDir, { recursive: true });
const readStats = async (key) => { try { return JSON.parse(await readFile(path.join(statsDir, `${key}.json`), "utf8")); } catch { return {}; } };
const saveStats = (key, v) => writeFile(path.join(statsDir, `${key}.json`), JSON.stringify(v, null, 2));

try {
  const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log("  [page]", m.text()); });
  page.on("pageerror", (e) => console.log("  [page error]", e.message));
  await page.goto(`http://127.0.0.1:${server.port}/render/index.html`);
  await page.waitForFunction(() => window.studioReady === true);

  const renderOne = async (view, opts) => {
    const r = await page.evaluate(async ([v, o]) => window.studio.render(v, o), [view, opts]);
    return { png: Buffer.from(r.png.split(",")[1], "base64"), ms: r.ms };
  };

  for (const [index, piece] of PIECES.entries()) {
    if (filters.length && !filters.some((f) => piece.slug.includes(f))) continue;
    if (shard && index % shard[1] !== shard[0]) continue;
    const t0 = Date.now();
    console.log(`• ${piece.slug}`);
    const studio = piece.studio ?? {};
    await page.evaluate(async ([url, o]) => window.studio.load(url, o), [`/models/${piece.slug}.glb?v=${Date.now()}`, { ...studio, flat: piece.displayType === "FLAT" }]);
    const dir = preview ? preview : path.join(imagesDir, piece.slug);
    await mkdir(dir, { recursive: true });
    const entry = await readStats(piece.slug);
    const hero = { ...piece.camera.hero };
    const flat = piece.displayType === "FLAT";

    if (want("hero")) {
      const r = await renderOne(hero, Q.hero);
      console.log(`  hero ${Q.hero.width}×${Q.hero.height} ×${Q.hero.samples} in ${(r.ms / 1000).toFixed(1)} s`);
      if (preview) { await writeFile(path.join(dir, `${piece.slug}-hero.png`), r.png); }
      else {
        await encodeSet(r.png, path.join(dir, "hero"), { sizes: [800] });
        entry.dominantColour = await dominantColour(r.png);
        const lq = await sharp(r.png).resize({ width: 16 }).webp({ quality: 50 }).toBuffer();
        entry.lqip = `data:image/webp;base64,${lq.toString("base64")}`;
        entry.hero = { width: Q.hero.width, height: Q.hero.height };
      }
    }
    if (want("details")) {
      entry.details = [];
      for (const [k, d] of piece.camera.details.entries()) {
        const view = { ...d, fov: d.fov ?? 18 };
        const r = await renderOne(view, Q.detail);
        console.log(`  detail ${k + 1} in ${(r.ms / 1000).toFixed(1)} s`);
        if (preview) await writeFile(path.join(dir, `${piece.slug}-detail-${k + 1}.png`), r.png);
        else {
          await encodeSet(r.png, path.join(dir, `detail-${k + 1}`));
          entry.details.push({ label: d.label, width: Q.detail.width, height: Q.detail.height });
        }
      }
    }
    if (want("spin") && !preview) {
      const spinDir = path.join(dir, "spin");
      await rm(spinDir, { recursive: true, force: true });
      await mkdir(spinDir, { recursive: true });
      const F = Q.spin.frames;
      const rots = Array.from({ length: F }, (_, k) => (-k * (360 / F) * Math.PI) / 180);
      let total = 0;
      for (let k = 0; k < F; k++) {
        let view, opts;
        if (flat) {
          // Wall pieces do not turn (§5A.5.5): a raking light sweeps from the left to the right instead.
          const t = k / (F - 1);
          view = { ...hero };
          opts = { ...Q.spin, keyAz: -72 + 144 * t, keyEl: 16 + 10 * Math.sin(Math.PI * t) };
        } else {
          view = { ...hero, rotation: -k * (360 / F), fitRotations: rots };
          opts = { ...Q.spin, reuseB: k > 0 };
        }
        const r = await renderOne(view, opts);
        total += r.ms;
        await sharp(r.png).webp({ quality: 80, effort: 5 }).toFile(path.join(spinDir, `${String(k).padStart(2, "0")}.webp`));
      }
      console.log(`  ${F} ${flat ? "light-sweep" : "turntable"} frames in ${(total / 1000).toFixed(0)} s`);
      entry.spin = { kind: flat ? "LIGHT_SWEEP" : "TURNTABLE", frames: F, width: Q.spin.width, height: Q.spin.height };
    }
    if (want("craft")) {
      for (const [craftSlug, pieceSlug] of Object.entries(CRAFT_HEROES)) {
        if (pieceSlug !== piece.slug) continue;
        const d0 = piece.camera.details[0];
        const view = piece.camera.craft ?? (flat ? { ...d0, height: d0.height * 1.7, fov: 18 } : { ...hero, azimuth: hero.azimuth + (hero.azimuth < 0 ? 48 : -48), elevation: hero.elevation + 5 });
        const r = await renderOne(view, Q.hero);
        console.log(`  craft hero (${craftSlug}) in ${(r.ms / 1000).toFixed(1)} s`);
        if (preview) await writeFile(path.join(dir, `craft-${craftSlug}.png`), r.png);
        else {
          const cdir = path.join(imagesDir, craftSlug);
          await mkdir(cdir, { recursive: true });
          await encodeSet(r.png, path.join(cdir, "hero"), { sizes: [800] });
          await saveStats(`craft-${craftSlug}`, { pieceSlug, width: Q.hero.width, height: Q.hero.height, dominantColour: await dominantColour(r.png) });
        }
      }
    }
    console.log(`  done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    if (!preview) await saveStats(piece.slug, entry);
  }
} finally {
  await browser.close();
  await server.close();
  console.log("static server stopped");
}
