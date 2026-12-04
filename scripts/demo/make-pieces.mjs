#!/usr/bin/env node
// Build the procedural demonstration pieces as GLB files in public/demo/models/.
//
//   node scripts/demo/make-pieces.mjs            # all pieces
//   node scripts/demo/make-pieces.mjs lota bowl  # only slugs containing these words
//
// Every model is ARTIST_MODELLED from code: no photographs, scans or third-party imagery are used.
// Units are metres at true size, origin at the base centre, upright (+Y), front facing +Z.
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PIECES } from "./pieces/index.mjs";
import { writeGlb } from "./lib/glb.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const outDir = path.join(root, "public/demo/models");
const statsFile = path.join(here, ".out/model-stats.json");

const filters = process.argv.slice(2);
await mkdir(outDir, { recursive: true });
await mkdir(path.dirname(statsFile), { recursive: true });
let stats = {};
try { stats = JSON.parse(await readFile(statsFile, "utf8")); } catch { /* first run */ }

for (const piece of PIECES) {
  if (filters.length && !filters.some((f) => piece.slug.includes(f))) continue;
  const t0 = Date.now();
  console.log(`• ${piece.slug}`);
  const { glb, stats: s } = await writeGlb(piece.slug, await piece.surfaces());
  const file = path.join(outDir, `${piece.slug}.glb`);
  await writeFile(file, glb);
  const mm = (q) => Math.round((s.bbox.max[q] - s.bbox.min[q]) * 1000);
  stats[piece.slug] = {
    file: `/demo/models/${piece.slug}.glb`,
    fileSizeBytes: glb.byteLength,
    sha256: createHash("sha256").update(glb).digest("hex"),
    triangleCount: s.triangles,
    maxTextureSize: s.maxTextureSize,
    boundingBoxMm: { widthMm: mm(0), heightMm: mm(1), depthMm: mm(2) },
    baseY: s.bbox.min[1],
  };
  console.log(
    `  → ${(glb.byteLength / 1024 / 1024).toFixed(2)} MB, ${s.triangles} tris, ` +
      `${mm(0)}×${mm(2)}×${mm(1)} mm (w×d×h), ${((Date.now() - t0) / 1000).toFixed(1)} s`,
  );
}
await writeFile(statsFile, JSON.stringify(stats, null, 2));
