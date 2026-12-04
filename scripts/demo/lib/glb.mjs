// Write a set of baked surfaces to a GLB (glTF 2.0) with PBR metal-rough materials,
// KHR_materials_clearcoat where needed, and Meshopt geometry compression (§5A.6).
import { Document, NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression, KHRMaterialsClearcoat, KHRMeshQuantization } from "@gltf-transform/extensions";
import { meshopt, prune, dedup } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
import { buildMesh, bake, encodeJpeg } from "./surface.mjs";

/**
 * @param {string} name scene / node name
 * @param {Array} surfaces surface definitions (see surface.mjs)
 * @param {{ textureQuality?: number }} opts
 * @returns {Promise<{ glb: Uint8Array, stats: object }>}
 */
export async function writeGlb(name, surfaces, opts = {}) {
  const doc = new Document();
  doc.getRoot().getAsset().generator = "ASTITVA demo-pieces (procedural, scripts/demo)";
  const buffer = doc.createBuffer();
  const clearcoatExt = doc.createExtension(KHRMaterialsClearcoat);
  const scene = doc.createScene(name);
  const root = doc.createNode(name);
  scene.addChild(root);
  let triangles = 0, maxTex = 0, texBytes = 0;
  const bbox = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };

  for (const S of surfaces) {
    const t0 = Date.now();
    const m = buildMesh(S);
    for (let k = 0; k < m.pos.length; k += 3)
      for (let q = 0; q < 3; q++) {
        bbox.min[q] = Math.min(bbox.min[q], m.pos[k + q]);
        bbox.max[q] = Math.max(bbox.max[q], m.pos[k + q]);
      }
    triangles += m.idx.length / 3;
    const prim = doc
      .createPrimitive()
      .setAttribute("POSITION", doc.createAccessor().setType("VEC3").setArray(m.pos).setBuffer(buffer))
      .setAttribute("NORMAL", doc.createAccessor().setType("VEC3").setArray(m.nor).setBuffer(buffer))
      .setAttribute("TEXCOORD_0", doc.createAccessor().setType("VEC2").setArray(m.uv).setBuffer(buffer))
      .setIndices(doc.createAccessor().setType("SCALAR").setArray(m.idx).setBuffer(buffer));

    const tx = bake(S);
    maxTex = Math.max(maxTex, tx.w, tx.h);
    const q = S.material?.textureQuality ?? opts.textureQuality ?? 86;
    const [baseJ, ormJ, nrmJ] = await Promise.all([
      encodeJpeg(tx.base, tx.w, tx.h, q, true),
      // ORM channels are independent data: no chroma subsampling.
      encodeJpeg(tx.orm, tx.w, tx.h, Math.min(95, q + 4), false),
      // Normals: high quality, 4:4:4, or 8×8 DCT blocks show in close-up reflections.
      encodeJpeg(tx.nrm, tx.w, tx.h, Math.min(97, q + 10), false),
    ]);
    texBytes += baseJ.length + ormJ.length + nrmJ.length;
    const mk = (suffix, data) => doc.createTexture(`${S.name}-${suffix}`).setImage(new Uint8Array(data)).setMimeType("image/jpeg").setURI(`${S.name}-${suffix}.jpg`);
    const ormTex = mk("orm", ormJ);
    const mat = doc
      .createMaterial(S.name)
      .setBaseColorFactor([1, 1, 1, 1])
      .setMetallicFactor(1)
      .setRoughnessFactor(1)
      .setBaseColorTexture(mk("basecolor", baseJ))
      .setMetallicRoughnessTexture(ormTex)
      .setOcclusionTexture(ormTex)
      .setNormalTexture(mk("normal", nrmJ))
      .setDoubleSided(!!S.material?.doubleSided);
    if (S.material?.clearcoat) {
      const cc = clearcoatExt
        .createClearcoat()
        .setClearcoatFactor(S.material.clearcoat)
        .setClearcoatRoughnessFactor(S.material.clearcoatRoughness ?? 0.08);
      mat.setExtension("KHR_materials_clearcoat", cc);
    }
    prim.setMaterial(mat);
    const mesh = doc.createMesh(S.name).addPrimitive(prim);
    root.addChild(doc.createNode(S.name).setMesh(mesh));
    console.log(`    ${S.name}: ${m.idx.length / 3} tris, tex ${tx.w}×${tx.h}, ${((baseJ.length + ormJ.length + nrmJ.length) / 1024).toFixed(0)} KB, ${Date.now() - t0} ms`);
  }

  await MeshoptEncoder.ready;
  doc.createExtension(KHRMeshQuantization);
  await doc.transform(dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression, KHRMaterialsClearcoat, KHRMeshQuantization])
    .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
  const glb = await io.writeBinary(doc);
  return { glb, stats: { triangles, maxTextureSize: maxTex, textureBytes: texBytes, bbox } };
}
