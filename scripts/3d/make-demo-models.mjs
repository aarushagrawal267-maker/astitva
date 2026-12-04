#!/usr/bin/env node
// Generates the 3D lab's demonstration models (§21.2 "3D additions to Phase 1"):
//   public/lab/models/demo-lota.glb          brass lota-like vessel, piece only (AR uses this file)
//   public/lab/models/demo-lota-display.glb  the same vessel standing on the 40 cm round teak display stand
//   public/lab/models/demo-bowl.glb          turned-wood bowl (Viewing Room demo)
//   public/lab/models/demo-pot.glb           terracotta pot (Viewing Room demo)
//   public/lab/models/haveli-alcove-greybox.glb  greybox Haveli Alcove with named anchors
// and src/app/lab/3d/lab-models.generated.json (sizes, triangle counts, real dimensions, anchors).
//
// Every file is "Demo geometry — not an ASTITVA piece". Geometry is procedural (three.js maths in
// Node); the GLB is written with glTF-Transform and Meshopt-compressed (EXT_meshopt_compression +
// KHR_mesh_quantization). Colours of the architecture come from the typed token export.
//
// Run: node scripts/3d/make-demo-models.mjs   (Node ≥ 22.18: imports the TypeScript token module directly)
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Document, Logger, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, KHRMaterialsUnlit } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, weld } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import * as THREE from "three";
import { addEmpty, addMesh, fbm2, png, rgba, texture } from "./lib/gltf-build.mjs";
import {
  bajotGeometry,
  bowlGeometry,
  brassOrm,
  decalPlane,
  lotaGeometry,
  occlusionRaster,
  potGeometry,
  teakGrain,
  terracottaColor,
  terracottaOrm,
  turnedWoodColor,
} from "./lib/pieces.mjs";
import { ROOM, anchors, buildRoom, diyaGeometry } from "./lib/room.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = path.join(root, "public/lab/models");
const manifestPath = path.join(root, "src/app/lab/3d/lab-models.generated.json");

// Token colours (linear-light) from the single source of truth (§5A.4 rule 2, §6.9.1 colour).
const { colorLinear } = await import(path.join(root, "src/styles/tokens/index.ts"));

const DEMO_LABEL = "Demo geometry — not an ASTITVA piece";
const COPYRIGHT = "ASTITVA demonstration geometry (procedural). Not a captured piece.";

/* ------------------------------------------------------------ materials */

/** Physically based metal and dielectric recipes (§5A.5.2 table, §5A.5.5 material QA). */
const BRASS = [0.78, 0.57, 0.27]; // linear F0 of lightly aged brass; sRGB stays inside 30–240
const WALNUT = [0.12, 0.062, 0.034];
const TERRACOTTA = [0.42, 0.13, 0.058];

function newDoc(name) {
  const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN));
  doc.getRoot().getAsset().generator = "ASTITVA scripts/3d/make-demo-models.mjs";
  doc.getRoot().getAsset().copyright = COPYRIGHT;
  doc.getRoot().setExtras({ isDemo: true, label: DEMO_LABEL, name });
  const buffer = doc.createBuffer();
  const scene = doc.createScene(name);
  doc.getRoot().setDefaultScene(scene);
  return { doc, buffer, scene };
}

async function brassMaterial(doc, name, lipV) {
  const orm = texture(doc, `${name}-orm`, await png(brassOrm(64, 512, { insideFromV: lipV }), 64, 512));
  return doc
    .createMaterial(name)
    .setBaseColorFactor(rgba(BRASS))
    .setMetallicFactor(1)
    .setRoughnessFactor(1)
    .setMetallicRoughnessTexture(orm)
    .setOcclusionTexture(orm);
}

async function teakMaterial(doc, name = "teak") {
  const grain = texture(doc, `${name}-grain`, await png(teakGrain(256, 256), 256, 256));
  return doc
    .createMaterial(name)
    .setBaseColorFactor(rgba(scale(colorLinear.teak, 1.35)))
    .setBaseColorTexture(grain)
    .setMetallicFactor(0)
    .setRoughnessFactor(0.48);
}

async function occlusionMaterial(doc, name, opacity) {
  const unlit = doc.createExtension(KHRMaterialsUnlit);
  const tex = texture(doc, `${name}-alpha`, await png(occlusionRaster(256), 256, 256, 4, { blur: 3 }));
  return doc
    .createMaterial(name)
    .setBaseColorFactor(rgba(colorLinear["shadow-teak"], opacity))
    .setBaseColorTexture(tex)
    .setAlphaMode("BLEND")
    .setMetallicFactor(0)
    .setRoughnessFactor(1)
    .setExtension("KHR_materials_unlit", unlit.createUnlit());
}

/** The display stand merged into the piece-page GLB (scale class XS). */
const DISPLAY_STAND = { diameterM: 0.26, heightM: 0.085, scaleClass: "XS" };

const scale = (rgb, k) => [rgb[0] * k, rgb[1] * k, rgb[2] * k].map((c) => Math.min(1, c));

/* --------------------------------------------------------------- pieces */

function dims(geometry) {
  geometry.computeBoundingBox();
  const b = geometry.boundingBox;
  return {
    widthMm: Math.round((b.max.x - b.min.x) * 1000),
    depthMm: Math.round((b.max.z - b.min.z) * 1000),
    heightMm: Math.round((b.max.y - b.min.y) * 1000),
  };
}

async function buildLota({ display }) {
  const name = display ? "demo-lota-display" : "demo-lota";
  const { doc, buffer, scene } = newDoc(name);
  const lota = lotaGeometry();
  const brass = await brassMaterial(doc, "brass", lota.lipV);
  let y = 0;
  if (display) {
    // Scale class XS (a piece under about 20 cm): the 26 cm stand (§5B.7).
    const stand = bajotGeometry({ diameter: DISPLAY_STAND.diameterM, height: DISPLAY_STAND.heightM });
    addMesh(doc, buffer, scene, "display-stand", stand.geometry, await teakMaterial(doc));
    addMesh(doc, buffer, scene, "ground-occlusion", decalPlane(DISPLAY_STAND.diameterM * 1.55, 0), await occlusionMaterial(doc, "ground-occlusion", 0.5));
    y = stand.topY;
    addMesh(doc, buffer, scene, "contact-occlusion", decalPlane(0.17, y), await occlusionMaterial(doc, "contact-occlusion", 0.6));
  }
  const g = lota.geometry.clone();
  g.translate(0, y, 0);
  const node = addMesh(doc, buffer, scene, "piece", g, brass);
  node.setExtras({ role: "piece" });
  return { doc, name, pieceDims: dims(lota.geometry), ...(display ? { stand: { ...DISPLAY_STAND, topM: DISPLAY_STAND.heightM } } : {}) };
}

async function buildBowl() {
  const { doc, buffer, scene } = newDoc("demo-bowl");
  const b = bowlGeometry();
  const tex = texture(doc, "walnut-grain", await png(turnedWoodColor(128, 512), 128, 512));
  const mat = doc.createMaterial("turned-wood").setBaseColorFactor(rgba(WALNUT)).setBaseColorTexture(tex).setMetallicFactor(0).setRoughnessFactor(0.52);
  addMesh(doc, buffer, scene, "piece", b.geometry, mat);
  return { doc, name: "demo-bowl", pieceDims: dims(b.geometry) };
}

async function buildPot() {
  const { doc, buffer, scene } = newDoc("demo-pot");
  const p = potGeometry();
  const col = texture(doc, "terracotta-colour", await png(terracottaColor(128, 512), 128, 512));
  const orm = texture(doc, "terracotta-orm", await png(terracottaOrm(64, 512), 64, 512));
  const mat = doc
    .createMaterial("terracotta")
    .setBaseColorFactor(rgba(TERRACOTTA))
    .setBaseColorTexture(col)
    .setMetallicFactor(1)
    .setRoughnessFactor(1)
    .setMetallicRoughnessTexture(orm);
  addMesh(doc, buffer, scene, "piece", p.geometry, mat);
  return { doc, name: "demo-pot", pieceDims: dims(p.geometry) };
}

/* ----------------------------------------------------------------- room */

function plasterRaster(size) {
  const n = fbm2(310, 5, 4);
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const s = 0.9 + 0.1 * n(x / size, y / size);
      const i = (y * size + x) * 4;
      out[i] = out[i + 1] = out[i + 2] = Math.round(s * 255);
      out[i + 3] = 255;
    }
  return out;
}

function sandstoneRaster(size) {
  const n = fbm2(520, 5, 4);
  const strata = fbm2(521, 3, 2);
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const band = 0.5 + 0.5 * Math.sin((v * 9 + strata(u, v) * 2.2) * Math.PI * 2);
      const s = 0.82 + 0.1 * n(u, v) + 0.06 * band;
      const i = (y * size + x) * 4;
      out[i] = Math.round(Math.min(1, s * 1.01) * 255);
      out[i + 1] = Math.round(Math.min(1, s) * 255);
      out[i + 2] = Math.round(Math.min(1, s * 0.98) * 255);
      out[i + 3] = 255;
    }
  return out;
}

/** The sun-pool through the jaali: a sheared lattice of soft lit cells inside an elliptical envelope. */
function poolRaster(w, h) {
  const out = new Uint8Array(w * h * 4);
  const frac = (x) => x - Math.floor(x);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const v = y / h;
      const lz = u * 7 + v * 2.4;
      const ly = v * 4.2;
      const fz = frac(lz);
      const fy = frac(ly);
      const fd1 = frac(lz + ly);
      const fd2 = frac(lz - ly);
      const edge = (f, wdt) => Math.min(1, Math.min(f, 1 - f) / wdt);
      const cell = edge(fz, 0.12) * edge(fy, 0.14) * Math.min(edge(fd1, 0.09), edge(fd2, 0.09));
      const ex = (u - 0.5) / 0.5;
      const ey = (v - 0.5) / 0.5;
      const env = Math.max(0, 1 - (ex * ex + ey * ey)) ** 0.8;
      const a = Math.min(1, cell * env * 1.15);
      const i = (y * w + x) * 4;
      out[i] = out[i + 1] = out[i + 2] = 255;
      out[i + 3] = Math.round(a * 255);
    }
  return out;
}

function glowRaster(size) {
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5) / size - 0.5;
      const dy = (y + 0.5) / size - 0.5;
      const d = Math.hypot(dx, dy * 0.85) * 2;
      const a = Math.exp(-d * d * 7) * 0.9 + Math.exp(-d * d * 60) * 0.1;
      const i = (y * size + x) * 4;
      out[i] = out[i + 1] = out[i + 2] = 255;
      out[i + 3] = Math.round(Math.min(1, a) * 255);
    }
  return out;
}

async function buildRoomDoc() {
  const { doc, buffer, scene } = newDoc("haveli-alcove-greybox");
  const unlit = doc.createExtension(KHRMaterialsUnlit);
  const plasterTex = texture(doc, "plaster", await png(plasterRaster(256), 256, 256));
  const stoneTex = texture(doc, "sandstone", await png(sandstoneRaster(256), 256, 256));
  const mats = {
    "lime-plaster": doc.createMaterial("lime-plaster").setBaseColorFactor(rgba(colorLinear["ivory-lime"])).setBaseColorTexture(plasterTex).setRoughnessFactor(0.92).setMetallicFactor(0),
    sandstone: doc.createMaterial("sandstone").setBaseColorFactor(rgba(colorLinear.sandstone)).setBaseColorTexture(stoneTex).setRoughnessFactor(0.86).setMetallicFactor(0),
    floor: doc.createMaterial("floor").setBaseColorFactor(rgba(scale(colorLinear.sandstone, 0.92))).setBaseColorTexture(stoneTex).setRoughnessFactor(0.78).setMetallicFactor(0),
    "floor-bed": doc.createMaterial("floor-bed").setBaseColorFactor(rgba(colorLinear.sandstone)).setRoughnessFactor(1).setMetallicFactor(0),
    teak: await teakMaterial(doc),
    jaali: doc.createMaterial("jaali").setBaseColorFactor(rgba(colorLinear.sandstone)).setBaseColorTexture(stoneTex).setRoughnessFactor(0.85).setMetallicFactor(0),
    dwar: doc.createMaterial("dwar").setBaseColorFactor(rgba(colorLinear["shadow-teak"])).setRoughnessFactor(1).setMetallicFactor(0),
  };
  const room = buildRoom();
  for (const [key, geometry] of Object.entries(room)) {
    if (!geometry) continue;
    addMesh(doc, buffer, scene, key, geometry, mats[key]).setExtras({ role: "architecture", material: key });
  }

  // The courtyard light beyond the jaali (unlit plate; the screen reads as backlit).
  const sky = new THREE.PlaneGeometry(ROOM.jaali.z1 - ROOM.jaali.z0 + 0.6, ROOM.jaali.y1 - ROOM.jaali.y0 + 0.6);
  sky.rotateY(Math.PI / 2);
  sky.translate(-ROOM.halfWidth - 0.65, (ROOM.jaali.y0 + ROOM.jaali.y1) / 2, (ROOM.jaali.z0 + ROOM.jaali.z1) / 2);
  const skyMat = doc.createMaterial("courtyard-light").setBaseColorFactor(rgba(colorLinear["ivory-lime"])).setExtension("KHR_materials_unlit", unlit.createUnlit());
  addMesh(doc, buffer, scene, "courtyard-light", sky, skyMat).setExtras({ role: "light-plate" });

  // The sun pool on the floor, in front of the chowki and never on an anchor (§5B.8).
  const poolTex = texture(doc, "jaali-pool", await png(poolRaster(512, 256), 512, 256, 4, { blur: 1.6 }));
  const pool = new THREE.PlaneGeometry(2.1, 0.95);
  pool.rotateX(-Math.PI / 2);
  pool.rotateY(-0.32);
  pool.translate(-0.75, 0.004, -0.72);
  const poolMat = doc
    .createMaterial("jaali-pool")
    .setBaseColorFactor(rgba(colorLinear["ivory-lime"], 0.55))
    .setBaseColorTexture(poolTex)
    .setAlphaMode("BLEND")
    .setExtension("KHR_materials_unlit", unlit.createUnlit());
  addMesh(doc, buffer, scene, "jaali-pool", pool, poolMat).setExtras({ role: "light-pool" });

  // The diya: a working brass lamp on the jaali sill, a static flame card and a baked glow card.
  const sillTop = ROOM.jaali.y0;
  const diyaPos = [-ROOM.halfWidth + 0.08, sillTop, (ROOM.jaali.z0 + ROOM.jaali.z1) / 2 + 0.25];
  const diya = diyaGeometry();
  diya.translate(...diyaPos);
  addMesh(doc, buffer, scene, "diya", diya, await brassMaterial(doc, "diya-brass", 0.55)).setExtras({ role: "diya" });
  const flame = new THREE.PlaneGeometry(0.012, 0.03);
  flame.translate(diyaPos[0] + 0.035, sillTop + 0.045, diyaPos[2]);
  const flameMat = doc.createMaterial("diya-flame").setBaseColorFactor(rgba(colorLinear.marigold)).setDoubleSided(true).setExtension("KHR_materials_unlit", unlit.createUnlit());
  addMesh(doc, buffer, scene, "diya-flame", flame, flameMat).setExtras({ role: "diya-flame" });
  const glowTex = texture(doc, "diya-glow", await png(glowRaster(128), 128, 128));
  const glow = new THREE.PlaneGeometry(0.34, 0.34);
  glow.translate(diyaPos[0] + 0.035, sillTop + 0.05, diyaPos[2]);
  const glowMat = doc
    .createMaterial("diya-glow")
    .setBaseColorFactor(rgba(colorLinear.marigold, 0.5))
    .setBaseColorTexture(glowTex)
    .setAlphaMode("BLEND")
    .setDoubleSided(true)
    .setExtension("KHR_materials_unlit", unlit.createUnlit());
  addMesh(doc, buffer, scene, "diya-glow", glow, glowMat).setExtras({ role: "diya-glow" });

  const anchorList = anchors();
  for (const a of anchorList) {
    addEmpty(doc, scene, `anchor:${a.key}`, a.position, { anchorKey: a.key, anchorType: a.type, surfaceHeightM: a.surfaceHeightM, maxHeightM: a.maxHeightM, clearRadiusM: a.clearRadiusM, sacredAllowed: a.sacredAllowed, facing: a.facing });
  }
  addEmpty(doc, scene, "marker:diya", [diyaPos[0] + 0.035, sillTop + 0.045, diyaPos[2]], { role: "diya-light" });
  addEmpty(doc, scene, "marker:jaali", [-ROOM.halfWidth - 0.15, (ROOM.jaali.y0 + ROOM.jaali.y1) / 2, (ROOM.jaali.z0 + ROOM.jaali.z1) / 2], { role: "sun-source" });
  return { doc, name: "haveli-alcove-greybox", anchors: anchorList, diyaPos };
}

/* ---------------------------------------------------------------- write */

async function write(doc, name) {
  await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
  await doc.transform(dedup(), weld(), prune({ keepLeaves: true, keepAttributes: true, keepExtras: true }));
  const raw = await io.writeBinary(doc);
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  const glb = await io.writeBinary(doc);
  const file = path.join(outDir, `${name}.glb`);
  await writeFile(file, glb);
  const sha = createHash("sha256").update(glb).digest("hex");
  let triangles = 0;
  for (const mesh of doc.getRoot().listMeshes())
    for (const prim of mesh.listPrimitives()) triangles += (prim.getIndices()?.getCount() ?? prim.getAttribute("POSITION")?.getCount() ?? 0) / 3;
  return { file: `/lab/models/${name}.glb`, bytes: glb.byteLength, uncompressedBytes: raw.byteLength, sha256: sha.slice(0, 16), triangles };
}

await mkdir(outDir, { recursive: true });
const results = {};
for (const make of [() => buildLota({ display: false }), () => buildLota({ display: true }), buildBowl, buildPot]) {
  const m = await make();
  const w = await write(m.doc, m.name);
  results[m.name] = { ...w, dimensions: m.pieceDims, ...(m.stand ? { stand: m.stand } : {}) };
}
const room = await buildRoomDoc();
const roomFile = await write(room.doc, room.name);
results[room.name] = {
  ...roomFile,
  dimensions: { widthMm: ROOM.halfWidth * 2000, depthMm: ROOM.depth * 1000, heightMm: ROOM.height * 1000 },
};

const manifest = {
  $comment: "GENERATED by scripts/3d/make-demo-models.mjs. Do not edit by hand.",
  label: DEMO_LABEL,
  compression: "EXT_meshopt_compression + KHR_mesh_quantization (medium); textures PNG (KTX2 pending toktx)",
  models: results,
  room: {
    widthM: ROOM.halfWidth * 2,
    depthM: ROOM.depth,
    heightM: ROOM.height,
    hallDepthM: ROOM.hallDepth,
    openingHalfWidthM: ROOM.opening.halfWidth,
    lintelM: ROOM.opening.lintelY,
    frontWallZ: [ROOM.frontWall.z0, ROOM.frontWall.z1],
    anchors: room.anchors.map((a) => ({
      key: a.key,
      type: a.type,
      position: a.position.map((n) => Math.round(n * 1000) / 1000),
      surfaceHeightM: a.surfaceHeightM,
      maxHeightM: a.maxHeightM,
      clearRadiusM: a.clearRadiusM,
      sacredAllowed: a.sacredAllowed,
      facing: a.facing,
    })),
    diya: room.diyaPos.map((n) => Math.round(n * 1000) / 1000),
  },
};
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
for (const [k, v] of Object.entries(results)) {
  console.log(`${k.padEnd(24)} ${(v.bytes / 1024).toFixed(1).padStart(8)} KB (raw ${(v.uncompressedBytes / 1024).toFixed(1)} KB)  ${v.triangles} tris`);
}
