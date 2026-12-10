#!/usr/bin/env node
/**
 * Packs the intermediate mesh written by build_mesh.py ($BUILD_DIR/<slug>/mesh.{json,bin} + atlas.png)
 * into public/products/<slug>/model.glb (≤ 3 MB, texture ≤ 2048) and room.glb (≤ 1 MB, ~25k triangles,
 * texture ≤ 1024): welded, simplified (meshoptimizer), quantised and Meshopt-compressed with glTF-Transform.
 *
 * Usage: node scripts/products/3d/pack.mjs [slug …]
 */
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, simplify, weld } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const BUILD = process.env.BUILD_DIR || "/tmp/astitva-3d";
const SLUGS = ["saraswati-wood-carving", "terracotta-lotus-tile", "standing-bronze-figure", "dhokra-tribal-couple"];

/** PBR per craft (§10 brief): wood and terracotta matte; bronze and Dhokra metallic ~0.6, roughness ~0.45. */
const MATERIALS = {
  wood: { metallic: 0, roughness: 0.82 },
  terracotta: { metallic: 0, roughness: 0.9 },
  bronze: { metallic: 0.6, roughness: 0.45 },
  dhokra: { metallic: 0.6, roughness: 0.45 },
};

const VARIANTS = {
  model: { file: "model.glb", tris: 140_000, error: 0.002, tex: 2048, quality: 88, maxBytes: 3 * 1024 * 1024 },
  room: { file: "room.glb", tris: 25_000, error: 0.02, tex: 1024, quality: 82, maxBytes: 1024 * 1024 },
};

const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

function readMesh(slug) {
  const dir = path.join(BUILD, slug);
  const desc = JSON.parse(readFileSync(path.join(dir, "mesh.json"), "utf8"));
  const bin = readFileSync(path.join(dir, "mesh.bin"));
  const view = (e, T) => new T(bin.buffer.slice(bin.byteOffset + e.offset, bin.byteOffset + e.offset + e.length));
  const prims = desc.primitives.map((p) => ({
    name: p.name,
    material: p.material,
    P: view(p.P, Float32Array),
    N: view(p.N, Float32Array),
    UV: view(p.UV, Float32Array),
    F: view(p.F, Uint32Array),
  }));
  return { desc, prims, atlas: path.join(dir, "atlas.png") };
}

async function buildVariant(slug, v) {
  // simplify toward the triangle budget; thin side walls simplify less than asked, so correct and retry
  let k = 1;
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await buildOnce(slug, v, k);
    if (res.tris <= v.tris * 1.06 || res.ratio >= 1) return report(slug, v, res);
    k *= (v.tris / res.tris) * 0.98;
  }
  throw new Error(`${slug}/${v.file}: could not reach ${v.tris} triangles`);
}

function report(slug, v, { tris, bytes, texW, texH }) {
  const ok = bytes <= v.maxBytes;
  console.log(`${slug}/${v.file}: ${tris} triangles, ${(bytes / 1024).toFixed(0)} KB, texture ${texW}×${texH}${ok ? "" : "  OVER BUDGET"}`);
  if (!ok) process.exitCode = 1;
}

async function buildOnce(slug, v, k) {
  const { desc, prims, atlas } = readMesh(slug);
  await MeshoptEncoder.ready;
  await MeshoptSimplifier.ready;
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene(slug);
  const root = doc.createNode(slug);
  scene.addChild(root);

  const meta = await sharp(atlas).metadata();
  const scale = Math.min(1, v.tex / Math.max(meta.width, meta.height));
  const jpg = await sharp(atlas)
    .resize(Math.round(meta.width * scale), Math.round(meta.height * scale), { kernel: "lanczos3" })
    .jpeg({ quality: v.quality, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .toBuffer();
  const tex = doc.createTexture("photo").setImage(jpg).setMimeType("image/jpeg");
  const pbr = MATERIALS[desc.material];
  const materials = {
    piece: doc
      .createMaterial(`${desc.material}-photo`)
      .setBaseColorTexture(tex)
      .setMetallicFactor(pbr.metallic)
      .setRoughnessFactor(pbr.roughness),
  };
  if (prims.some((p) => p.material === "plain")) {
    const c = desc.meta.plain_colour.map((x) => srgbToLinear(x * 0.82));
    materials.plain = doc
      .createMaterial(`${desc.material}-back`)
      .setBaseColorFactor([c[0], c[1], c[2], 1])
      .setMetallicFactor(pbr.metallic)
      .setRoughnessFactor(Math.min(1, pbr.roughness + 0.05));
  }

  const mesh = doc.createMesh(slug);
  for (const p of prims) {
    const acc = (name, arr, type) => doc.createAccessor(`${p.name}-${name}`).setArray(arr).setType(type).setBuffer(buffer);
    const prim = doc
      .createPrimitive()
      .setAttribute("POSITION", acc("position", p.P, "VEC3"))
      .setAttribute("NORMAL", acc("normal", p.N, "VEC3"))
      .setAttribute("TEXCOORD_0", acc("uv", p.UV, "VEC2"))
      .setIndices(acc("indices", p.F, "SCALAR"))
      .setMaterial(materials[p.material]);
    mesh.addPrimitive(prim);
  }
  root.setMesh(mesh);
  root.setExtras({
    note: "3D impression from photograph — not a scan of the piece",
    source: `scripts/products/originals/${slug}/original.jpg`,
    method: "Depth Anything V2 Small monocular depth + silhouette inflation; assumed mirrored back",
  });
  doc.getRoot().getAsset().generator = "astitva scripts/products/3d";

  const total = prims.reduce((n, p) => n + p.F.length / 3, 0);
  const ratio = Math.min(1, (v.tris / total) * k);
  await doc.transform(
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio, error: v.error, lockBorder: false }),
    dedup(),
    prune(),
    meshopt({ encoder: MeshoptEncoder, level: "medium" }),
  );
  let tris = 0;
  for (const m of doc.getRoot().listMeshes())
    for (const pr of m.listPrimitives()) tris += (pr.getIndices()?.getCount() ?? pr.getAttribute("POSITION").getCount()) / 3;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
  const out = path.join(ROOT, "public/products", slug, v.file);
  await io.write(out, doc);
  return { tris, ratio, bytes: statSync(out).size, texW: Math.round(meta.width * scale), texH: Math.round(meta.height * scale) };
}

const slugs = process.argv.slice(2).length ? process.argv.slice(2) : SLUGS;
for (const slug of slugs) for (const v of Object.values(VARIANTS)) await buildVariant(slug, v);
