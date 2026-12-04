// Helpers for building GLB files in Node from three.js geometry with glTF-Transform.
// No DOM, no GLTFExporter shims: three is used only for geometry maths; glTF-Transform writes the file.
import sharp from "sharp";
import * as THREE from "three";

/** Linear-light RGBA factor from a linear RGB triplet. */
export const rgba = (rgb, a = 1) => [rgb[0], rgb[1], rgb[2], a];

/**
 * Adds a three.js BufferGeometry as a mesh node. Writes POSITION, NORMAL, TEXCOORD_0 and (when present)
 * COLOR_0, plus indices. Returns the created node.
 */
export function addMesh(doc, buffer, parent, name, geometry, material) {
  const geo = geometry.index ? geometry : geometry;
  const prim = doc.createPrimitive().setMaterial(material);
  const attr = (semantic, src, type) => {
    if (!src) return;
    const acc = doc
      .createAccessor(`${name}-${semantic.toLowerCase()}`)
      .setType(type)
      .setArray(new Float32Array(src.array))
      .setBuffer(buffer);
    prim.setAttribute(semantic, acc);
  };
  attr("POSITION", geo.getAttribute("position"), "VEC3");
  attr("NORMAL", geo.getAttribute("normal"), "VEC3");
  attr("TEXCOORD_0", geo.getAttribute("uv"), "VEC2");
  const color = geo.getAttribute("color");
  if (color) attr("COLOR_0", color, color.itemSize === 4 ? "VEC4" : "VEC3");
  if (geo.index) {
    const count = geo.getAttribute("position").count;
    const arr = count > 65535 ? new Uint32Array(geo.index.array) : new Uint16Array(geo.index.array);
    prim.setIndices(doc.createAccessor(`${name}-indices`).setType("SCALAR").setArray(arr).setBuffer(buffer));
  }
  const mesh = doc.createMesh(name).addPrimitive(prim);
  const node = doc.createNode(name).setMesh(mesh);
  parent.addChild(node);
  return node;
}

/** Empty node (anchor, marker) with extras. */
export function addEmpty(doc, parent, name, position, extras) {
  const node = doc.createNode(name).setTranslation(position);
  if (extras) node.setExtras(extras);
  parent.addChild(node);
  return node;
}

/** Encodes an RGBA or grey Uint8 raster as PNG. */
export async function png(raw, width, height, channels = 4, { blur } = {}) {
  let img = sharp(Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength), { raw: { width, height, channels } });
  if (blur) img = img.blur(blur);
  return img.png({ compressionLevel: 9, palette: false }).toBuffer();
}

export function texture(doc, name, image) {
  return doc.createTexture(name).setImage(image).setMimeType("image/png");
}

/** Deterministic PRNG (mulberry32) so builds are reproducible. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth value noise in 1D (for turning marks and grain). */
export function noise1(seed, cells = 64) {
  const r = rng(seed);
  const v = Array.from({ length: cells + 1 }, () => r());
  return (x) => {
    const f = ((x % 1) + 1) % 1;
    const p = f * cells;
    const i = Math.floor(p);
    const t = p - i;
    const s = t * t * (3 - 2 * t);
    return v[i] * (1 - s) + v[i + 1] * s;
  };
}

/** 2D value noise, tileable over [0,1)². */
export function noise2(seed, cells = 16) {
  const r = rng(seed);
  const g = Array.from({ length: cells * cells }, () => r());
  const at = (i, j) => g[((j % cells) + cells) % cells * cells + (((i % cells) + cells) % cells)];
  return (x, y) => {
    const px = x * cells;
    const py = y * cells;
    const i = Math.floor(px);
    const j = Math.floor(py);
    const tx = px - i;
    const ty = py - j;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const a = at(i, j) * (1 - sx) + at(i + 1, j) * sx;
    const b = at(i, j + 1) * (1 - sx) + at(i + 1, j + 1) * sx;
    return a * (1 - sy) + b * sy;
  };
}

/** Fractal sum of 2D value noise, roughly 0..1. */
export function fbm2(seed, octaves = 4, base = 8) {
  const layers = Array.from({ length: octaves }, (_, k) => noise2(seed + k * 101, base << k));
  return (x, y) => {
    let sum = 0;
    let amp = 0.5;
    let norm = 0;
    for (const n of layers) {
      sum += n(x, y) * amp;
      norm += amp;
      amp *= 0.5;
    }
    return sum / norm;
  };
}

/** Replaces a geometry's UVs with planar world-space UVs (metres × scale), chosen per face normal. */
export function worldUV(geometry, scale = 1) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = g.getAttribute("position");
  if (!g.getAttribute("normal")) g.computeVertexNormals();
  const nrm = g.getAttribute("normal");
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nrm.getX(i));
    const ny = Math.abs(nrm.getY(i));
    const nz = Math.abs(nrm.getZ(i));
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    let u;
    let v;
    if (ny >= nx && ny >= nz) [u, v] = [x, z];
    else if (nx >= nz) [u, v] = [z, y];
    else [u, v] = [x, y];
    uv[i * 2] = u * scale;
    uv[i * 2 + 1] = v * scale;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Bakes a scalar per-vertex shade (e.g. analytic ambient occlusion) into COLOR_0. */
export function shadeVertices(geometry, shadeAt) {
  const pos = geometry.getAttribute("position");
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const s = shadeAt(pos.getX(i), pos.getY(i), pos.getZ(i));
    col[i * 3] = s;
    col[i * 3 + 1] = s;
    col[i * 3 + 2] = s;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return geometry;
}

/** Box placed by its min/max corners. */
export function boxMinMax(x0, y0, z0, x1, y1, z1, segs = [1, 1, 1]) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0, ...segs);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

export function triangleCount(geometries) {
  return geometries.reduce((n, g) => n + (g.index ? g.index.count : g.getAttribute("position").count) / 3, 0);
}
