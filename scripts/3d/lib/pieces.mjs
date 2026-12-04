// Procedural demo pieces for the 3D lab: lathe-turned vessels and the round teak display stand (bajot).
// Real-world scale in metres, origin at the base centre, front facing +Z (§5A.5.2 cleanup rules).
// These are demonstration geometry only — never an ASTITVA piece.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fbm2, noise1, rng } from "./gltf-build.mjs";

const v2 = (r, y) => new THREE.Vector2(r, y);

/** Smooth profile through control points; keeps the first/last points exactly on the axis. */
function profile(points, samples) {
  const curve = new THREE.SplineCurve(points.map(([r, y]) => v2(r, y)));
  return curve.getSpacedPoints(samples).map((p) => v2(Math.max(0, p.x), p.y));
}

/**
 * A lota-like vessel: foot ring, round belly, narrow neck and rolled, flared lip, with a real wall
 * thickness (the profile returns down the inside). About 16 cm tall, 14 cm across.
 */
export function lotaGeometry() {
  const outer = [
    [0.0, 0.0],
    [0.034, 0.0],
    [0.04, 0.002],
    [0.041, 0.007],
    [0.036, 0.012],
    [0.043, 0.018],
    [0.055, 0.03],
    [0.065, 0.047],
    [0.0695, 0.066],
    [0.067, 0.084],
    [0.059, 0.099],
    [0.0475, 0.1105],
    [0.0455, 0.1125], // shoulder bead
    [0.0465, 0.1145],
    [0.037, 0.121],
    [0.0315, 0.129],
    [0.031, 0.137],
    [0.0355, 0.147],
    [0.0425, 0.155],
    [0.0468, 0.1588],
    [0.0472, 0.1606],
    [0.0452, 0.1612],
    [0.0418, 0.1585],
    [0.0345, 0.1505],
    [0.0285, 0.1385],
    [0.0278, 0.128],
    [0.0335, 0.1205],
    [0.0545, 0.1045],
    [0.064, 0.084],
    [0.0662, 0.066],
    [0.062, 0.047],
    [0.05, 0.028],
    [0.03, 0.0165],
    [0.0, 0.0145],
  ];
  const pts = profile(outer, 220);
  const geo = new THREE.LatheGeometry(pts, 112);
  // Inside of the vessel starts after the lip (sample index of the topmost point).
  let lipIndex = 0;
  pts.forEach((p, i) => {
    if (p.y > (pts[lipIndex]?.y ?? 0)) lipIndex = i;
  });
  return { geometry: geo, samples: pts.length, lipV: lipIndex / (pts.length - 1), height: 0.1612, radius: 0.0695 };
}

/** A shallow turned bowl with a foot, about 19 cm across and 7 cm tall. */
export function bowlGeometry() {
  const pts = profile(
    [
      [0.0, 0.0],
      [0.036, 0.0],
      [0.04, 0.003],
      [0.04, 0.008],
      [0.046, 0.011],
      [0.068, 0.022],
      [0.086, 0.04],
      [0.094, 0.058],
      [0.0955, 0.0695],
      [0.094, 0.071],
      [0.0905, 0.0695],
      [0.088, 0.059],
      [0.079, 0.042],
      [0.06, 0.027],
      [0.03, 0.019],
      [0.0, 0.0175],
    ],
    160,
  );
  return { geometry: new THREE.LatheGeometry(pts, 112), height: 0.071, radius: 0.0955 };
}

/** A terracotta water pot with a short everted rim, about 22 cm tall. */
export function potGeometry() {
  const pts = profile(
    [
      [0.0, 0.0],
      [0.045, 0.0],
      [0.06, 0.008],
      [0.085, 0.035],
      [0.1, 0.075],
      [0.102, 0.11],
      [0.094, 0.145],
      [0.075, 0.175],
      [0.055, 0.195],
      [0.05, 0.205],
      [0.056, 0.214],
      [0.062, 0.2195],
      [0.0605, 0.2215],
      [0.0555, 0.219],
      [0.047, 0.208],
      [0.05, 0.195],
      [0.09, 0.145],
      [0.095, 0.08],
      [0.06, 0.02],
      [0.0, 0.012],
    ],
    180,
  );
  return { geometry: new THREE.LatheGeometry(pts, 112), height: 0.2215, radius: 0.102 };
}

/**
 * The house's round display stand (§5B.7: "bajot — traditionally a low square stand; ours is round so
 * a piece can turn"). Top disc with a softened edge, a carved apron band and four short turned legs.
 * `diameter` 0.40 for scale class S. Returns geometry and the top surface height.
 */
export function bajotGeometry({ diameter = 0.4, height = 0.11 } = {}) {
  const r = diameter / 2;
  const topT = 0.026;
  const topY = height;
  const top = new THREE.LatheGeometry(
    profile(
      [
        [0, topY - topT],
        [r - 0.012, topY - topT],
        [r - 0.002, topY - topT + 0.006],
        [r, topY - topT / 2],
        [r - 0.002, topY - 0.004],
        [r - 0.008, topY],
        [0, topY],
      ],
      60,
    ),
    128,
  );
  // Apron with one narrow band of carving: a shallow scalloped relief displaced around the ring.
  const apronR = r - 0.018;
  const apronH = 0.032;
  const apron = new THREE.CylinderGeometry(apronR, apronR, apronH, 192, 6, true);
  apron.translate(0, topY - topT - apronH / 2, 0);
  const pos = apron.getAttribute("position");
  const yMid = topY - topT - apronH / 2;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = pos.getY(i);
    const a = Math.atan2(z, x);
    const band = Math.max(0, 1 - Math.abs(y - yMid) / (apronH * 0.32));
    const carve = 0.0028 * band * (0.5 + 0.5 * Math.cos(a * 64));
    const k = (apronR + carve) / Math.hypot(x, z);
    pos.setX(i, x * k);
    pos.setZ(i, z * k);
  }
  apron.computeVertexNormals();
  const legH = topY - topT - apronH + 0.004;
  const leg = new THREE.LatheGeometry(
    profile(
      [
        [0.0, 0.0],
        [0.012, 0.0],
        [0.014, 0.006],
        [0.011, 0.016],
        [0.016, legH * 0.55],
        [0.012, legH * 0.8],
        [0.017, legH],
        [0.0, legH],
      ],
      40,
    ),
    28,
  );
  const legs = [0, 1, 2, 3].map((k) => {
    const g = leg.clone();
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    g.translate(Math.cos(a) * (apronR - 0.03), 0, Math.sin(a) * (apronR - 0.03));
    return g;
  });
  const parts = [top, apron, ...legs].map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    n.deleteAttribute("uv");
    return n;
  });
  const geometry = mergeGeometries(parts);
  geometry.computeBoundingBox();
  // Planar UVs across the grain (top view) so a plank grain texture reads on the top.
  const p = geometry.getAttribute("position");
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = p.getX(i) * 2.5 + 0.5;
    uv[i * 2 + 1] = (p.getZ(i) + p.getY(i) * 0.6) * 2.5 + 0.5;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return { geometry, topY, radius: r };
}

/** A unit plane on XZ (facing +Y) sized `size`, lifted `lift` above y. Used for occlusion decals. */
export function decalPlane(size, y, lift = 0.0006) {
  const g = new THREE.PlaneGeometry(size, size);
  g.rotateX(-Math.PI / 2);
  g.translate(0, y + lift, 0);
  return g;
}

/* ------------------------------------------------------------- rasters */

/** Brass ORM texture for a lathe (u around, v along the profile): AO in R, roughness in G, metal in B. */
export function brassOrm(width, height, { insideFromV }) {
  const turning = noise1(7, 900);
  const wear = noise1(11, 24);
  const around = fbm2(5, 3, 8);
  const out = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    const inside = v > insideFromV;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      let rough = 0.2 + 0.07 * turning(v) + 0.05 * (around(u, v) - 0.5) + 0.05 * wear(v);
      if (inside) rough = 0.42 + 0.06 * turning(v);
      rough = Math.min(0.7, Math.max(0.14, rough));
      const ao = inside ? 0.45 + 0.35 * Math.min(1, (1 - v) * 6) : 1;
      const i = (y * width + x) * 4;
      out[i] = Math.round(ao * 255);
      out[i + 1] = Math.round(rough * 255);
      out[i + 2] = 255;
      out[i + 3] = 255;
    }
  }
  return out;
}

/** Turned-wood base colour (multiplied by the material factor): growth rings sweeping round the bowl. */
export function turnedWoodColor(width, height, seed = 3) {
  const n = fbm2(seed, 4, 4);
  const out = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const ring = 0.5 + 0.5 * Math.sin((v * 46 + Math.sin(u * Math.PI * 4) * 0.9 + n(u, v) * 5) * Math.PI);
      const s = 0.74 + 0.2 * ring + 0.06 * n(u * 3, v * 3);
      const i = (y * width + x) * 4;
      out[i] = Math.round(Math.min(1, s * 1.02) * 255);
      out[i + 1] = Math.round(Math.min(1, s * 0.98) * 255);
      out[i + 2] = Math.round(Math.min(1, s * 0.95) * 255);
      out[i + 3] = 255;
    }
  }
  return out;
}

/** Plank grain for the teak stand: long streaks with soft figure. */
export function teakGrain(width, height, seed = 21) {
  const n = fbm2(seed, 4, 4);
  const streak = noise1(seed + 1, 300);
  const out = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const g = streak(v + n(u * 0.5, v) * 0.08);
      const s = 0.78 + 0.18 * g + 0.04 * n(u * 4, v * 4);
      const i = (y * width + x) * 4;
      out[i] = Math.round(Math.min(1, s) * 255);
      out[i + 1] = Math.round(Math.min(1, s * 0.97) * 255);
      out[i + 2] = Math.round(Math.min(1, s * 0.94) * 255);
      out[i + 3] = 255;
    }
  }
  return out;
}

/** Terracotta: fine speckle and a burnished slip band at the shoulder (roughness lower there). */
export function terracottaOrm(width, height) {
  const r = rng(99);
  const n = fbm2(41, 4, 8);
  const out = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    const band = v > 0.5 && v < 0.62 ? 1 : 0;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const rough = band ? 0.58 + 0.08 * n(u, v) : 0.82 + 0.1 * n(u, v) + (r() - 0.5) * 0.04;
      const i = (y * width + x) * 4;
      out[i] = 255;
      out[i + 1] = Math.round(Math.min(0.95, rough) * 255);
      out[i + 2] = 0;
      out[i + 3] = 255;
    }
  }
  return out;
}

export function terracottaColor(width, height) {
  const r = rng(77);
  const n = fbm2(43, 4, 6);
  const out = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    const band = v > 0.5 && v < 0.62 ? 0.82 : 1;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const s = (0.86 + 0.12 * n(u, v) + (r() - 0.5) * 0.05) * band;
      const i = (y * width + x) * 4;
      out[i] = Math.round(Math.min(1, s) * 255);
      out[i + 1] = Math.round(Math.min(1, s * 0.97) * 255);
      out[i + 2] = Math.round(Math.min(1, s * 0.95) * 255);
      out[i + 3] = 255;
    }
  }
  return out;
}

/** Soft radial occlusion (alpha) for a baked ground-contact decal. RGB white; the material tints it. */
export function occlusionRaster(size, { core = 0.42, falloff = 2.2 } = {}) {
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5) / size - 0.5;
      const dy = (y + 0.5) / size - 0.5;
      const d = Math.hypot(dx, dy) * 2; // 0 centre, 1 edge
      const t = Math.max(0, (d - core) / (1 - core));
      const a = d >= 1 ? 0 : Math.pow(1 - Math.min(1, t), falloff) * (d < core ? 1 : 1);
      const i = (y * size + x) * 4;
      out[i] = 255;
      out[i + 1] = 255;
      out[i + 2] = 255;
      out[i + 3] = Math.round(Math.min(1, a) * 255);
    }
  }
  return out;
}
