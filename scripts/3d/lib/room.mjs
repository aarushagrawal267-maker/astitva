// Greybox "Haveli Alcove" (§5A.3.1, §5A.3.1a, §5B.8): the plain inner receiving room (baithak) of a
// western Rajasthan merchant haveli, seen through a trabeated opening on toda brackets from an outer hall.
// Real-world metres. +Y up; the opening's inner face is z = 0, the back wall z = -3.4; the room is
// 6.4 m wide (x = ±3.2). Demonstration geometry pending the commissioned environment artist.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { bajotGeometry } from "./pieces.mjs";
import { boxMinMax, rng, shadeVertices, worldUV } from "./gltf-build.mjs";

export const ROOM = {
  halfWidth: 3.2,
  depth: 3.4,
  height: 3.6,
  frontWall: { z0: 0, z1: 0.45 },
  opening: { halfWidth: 1.9, lintelY: 2.6, lintelTop: 2.92 },
  dado: 1.0,
  hallDepth: 5.2,
  dwar: { halfWidth: 0.55, height: 2.2, depth: 0.55 },
  niche: { x: 2.45, halfWidth: 0.25, sill: 1.1, top: 1.72, depth: 0.3 },
  ledge: { x0: 0.85, x1: 1.85, top: 0.95, depth: 0.3, thickness: 0.07 },
  jaali: { z0: -3.0, z1: -1.9, y0: 0.9, y1: 2.3, wall: 0.3 },
  chowki: { x: 0, z: -1.6, w: 0.9, d: 0.6, h: 0.35 },
  bajotRight: { x: 1.6, z: -1.45, diameter: 0.5, h: 0.3 },
  plinthLeft: { x: -1.65, z: -1.85, size: 0.6, h: 0.45 },
};

const R = ROOM;
const backZ = -R.depth;

/* ------------------------------------------------------------ AO bake */

/** Analytic ambient occlusion: darkening near the room's inner corners and under furniture. */
export function aoAt(x, y, z) {
  const planes = [
    y, // floor
    R.height - y, // ceiling
    x + R.halfWidth, // left wall
    R.halfWidth - x, // right wall
    z - backZ, // back wall
  ];
  let ao = 1;
  for (const d of planes) {
    if (d < 0.004) continue; // the vertex lies on this plane
    ao *= 1 - 0.32 * Math.exp(-Math.max(0, d) / 0.32);
  }
  // Contact shade on the floor under the chowki, the stand and the plinth.
  if (y < 0.02) {
    const box = (cx, cz, hx, hz, k, r) => {
      const dx = Math.max(0, Math.abs(x - cx) - hx);
      const dz = Math.max(0, Math.abs(z - cz) - hz);
      return 1 - k * Math.exp(-Math.hypot(dx, dz) / r);
    };
    ao *= box(R.chowki.x, R.chowki.z, R.chowki.w / 2 - 0.05, R.chowki.d / 2 - 0.05, 0.5, 0.12);
    ao *= box(R.bajotRight.x, R.bajotRight.z, 0.16, 0.16, 0.4, 0.1);
    ao *= box(R.plinthLeft.x, R.plinthLeft.z, R.plinthLeft.size / 2, R.plinthLeft.size / 2, 0.55, 0.1);
  }
  // The outer hall is unlit: it falls off away from the opening, framing the lit alcove.
  if (z > R.frontWall.z1 - 0.001) ao *= 0.5 * Math.exp(-(z - R.frontWall.z1) / 1.8) + 0.12;
  return Math.max(0.08, Math.min(1, ao));
}

/* ---------------------------------------------------------- wall grids */

/**
 * A subdivided wall in its own (u, v) plane with rectangular holes. `toWorld(u, v)` maps to 3D;
 * `normal` is the world normal. Quads entirely inside a hole are skipped. Splits quads into
 * dado (v < dado) and upper (plaster) sets.
 */
function wallGrid({ u0, u1, v0, v1, holes = [], toWorld, normal, step = 0.2, split = R.dado }) {
  const cuts = (a0, a1, extra) => {
    const s = new Set([a0, a1, ...extra.filter((c) => c > a0 && c < a1)]);
    for (let a = a0; a < a1; a += step) s.add(Number(a.toFixed(4)));
    return [...s].sort((a, b) => a - b);
  };
  const us = cuts(u0, u1, holes.flatMap((h) => [h.u0, h.u1]));
  const vs = cuts(v0, v1, [split, ...holes.flatMap((h) => [h.v0, h.v1])]);
  const sets = { lower: [], upper: [] };
  for (let j = 0; j < vs.length - 1; j++) {
    for (let i = 0; i < us.length - 1; i++) {
      const a = us[i];
      const b = us[i + 1];
      const c = vs[j];
      const d = vs[j + 1];
      const cu = (a + b) / 2;
      const cv = (c + d) / 2;
      if (holes.some((h) => cu > h.u0 && cu < h.u1 && cv > h.v0 && cv < h.v1)) continue;
      (cv < split ? sets.lower : sets.upper).push([a, b, c, d]);
    }
  }
  const build = (quads) => {
    if (!quads.length) return null;
    const pos = [];
    const nrm = [];
    for (const [a, b, c, d] of quads) {
      const p00 = toWorld(a, c);
      const p10 = toWorld(b, c);
      const p11 = toWorld(b, d);
      const p01 = toWorld(a, d);
      // Two triangles, wound so the face points along `normal`.
      const tri = [p00, p10, p11, p00, p11, p01];
      const e1 = new THREE.Vector3().subVectors(p10, p00);
      const e2 = new THREE.Vector3().subVectors(p11, p00);
      const n = new THREE.Vector3().crossVectors(e1, e2);
      const ordered = n.dot(normal) >= 0 ? tri : [p00, p11, p10, p00, p01, p11];
      for (const p of ordered) {
        pos.push(p.x, p.y, p.z);
        nrm.push(normal.x, normal.y, normal.z);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
    return g;
  };
  return { lower: build(sets.lower), upper: build(sets.upper) };
}

/** Inward-facing faces of a rectangular recess (reveal) cut into a wall. */
function recess({ x0, x1, y0, y1, zFace, depth, facing = 1, sides = ["left", "right", "top", "bottom", "back"] }) {
  // facing: +1 when the wall face looks toward +z (back wall), the recess goes to zFace - depth.
  const zb = zFace - facing * depth;
  const parts = [];
  const quad = (a, b, c, d, n) => {
    const g = new THREE.BufferGeometry();
    const pts = [a, b, c, a, c, d];
    const e1 = new THREE.Vector3().subVectors(b, a);
    const e2 = new THREE.Vector3().subVectors(c, a);
    const ord = new THREE.Vector3().crossVectors(e1, e2).dot(n) >= 0 ? pts : [a, c, b, a, d, c];
    g.setAttribute("position", new THREE.Float32BufferAttribute(ord.flatMap((p) => [p.x, p.y, p.z]), 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(ord.flatMap(() => [n.x, n.y, n.z]), 3));
    return subdivide(g, 3);
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  if (sides.includes("left")) parts.push(quad(V(x0, y0, zFace), V(x0, y0, zb), V(x0, y1, zb), V(x0, y1, zFace), V(1, 0, 0)));
  if (sides.includes("right")) parts.push(quad(V(x1, y0, zFace), V(x1, y1, zFace), V(x1, y1, zb), V(x1, y0, zb), V(-1, 0, 0)));
  if (sides.includes("top")) parts.push(quad(V(x0, y1, zFace), V(x0, y1, zb), V(x1, y1, zb), V(x1, y1, zFace), V(0, -1, 0)));
  if (sides.includes("bottom")) parts.push(quad(V(x0, y0, zFace), V(x1, y0, zFace), V(x1, y0, zb), V(x0, y0, zb), V(0, 1, 0)));
  if (sides.includes("back")) parts.push(quad(V(x0, y0, zb), V(x1, y0, zb), V(x1, y1, zb), V(x0, y1, zb), V(0, 0, facing)));
  return parts;
}

/** Midpoint subdivision of a non-indexed triangle soup (n rounds) so vertex AO has room to vary. */
function subdivide(g, rounds) {
  let pos = Array.from(g.getAttribute("position").array);
  const n = Array.from(g.getAttribute("normal").array.slice(0, 3));
  for (let r = 0; r < rounds; r++) {
    const next = [];
    for (let i = 0; i < pos.length; i += 9) {
      const a = pos.slice(i, i + 3);
      const b = pos.slice(i + 3, i + 6);
      const c = pos.slice(i + 6, i + 9);
      const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
      const ab = m(a, b);
      const bc = m(b, c);
      const ca = m(c, a);
      next.push(...a, ...ab, ...ca, ...ab, ...b, ...bc, ...ca, ...bc, ...c, ...ab, ...bc, ...ca);
    }
    pos = next;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(Array.from({ length: pos.length / 3 }, () => n).flat(), 3));
  return out;
}

/** Normalises a list of geometries (non-indexed, world UVs, AO colours) and merges them. */
function finish(parts, { uvScale = 1, ao = true, shade } = {}) {
  const prepared = parts.filter(Boolean).map((g) => {
    let n = g.index ? g.toNonIndexed() : g;
    n = worldUV(n, uvScale);
    shadeVertices(n, (x, y, z) => (ao ? aoAt(x, y, z) : 1) * (shade ? shade(x, y, z) : 1));
    return n;
  });
  return prepared.length ? mergeGeometries(prepared) : null;
}

/* ------------------------------------------------------------- the room */

export function buildRoom() {
  const r = rng(1780);
  const lime = [];
  const sandstone = [];
  const floor = [];
  const teak = [];
  const dwar = [];
  const jaali = [];

  // Back wall: dwar at the centre, niches either side (off-axis), seen from the room (+z normal).
  const back = wallGrid({
    u0: -R.halfWidth,
    u1: R.halfWidth,
    v0: 0,
    v1: R.height,
    holes: [
      { u0: -R.dwar.halfWidth, u1: R.dwar.halfWidth, v0: 0, v1: R.dwar.height },
      { u0: -R.niche.x - R.niche.halfWidth, u1: -R.niche.x + R.niche.halfWidth, v0: R.niche.sill, v1: R.niche.top },
      { u0: R.niche.x - R.niche.halfWidth, u1: R.niche.x + R.niche.halfWidth, v0: R.niche.sill, v1: R.niche.top },
    ],
    toWorld: (u, v) => new THREE.Vector3(u, v, backZ),
    normal: new THREE.Vector3(0, 0, 1),
  });
  sandstone.push(back.lower);
  lime.push(back.upper);

  // Left wall with the jaali opening (normal +x), right wall plain (normal -x).
  const left = wallGrid({
    u0: backZ,
    u1: 0,
    v0: 0,
    v1: R.height,
    holes: [{ u0: R.jaali.z0, u1: R.jaali.z1, v0: R.jaali.y0, v1: R.jaali.y1 }],
    toWorld: (u, v) => new THREE.Vector3(-R.halfWidth, v, u),
    normal: new THREE.Vector3(1, 0, 0),
  });
  sandstone.push(left.lower);
  lime.push(left.upper);
  const right = wallGrid({
    u0: backZ,
    u1: 0,
    v0: 0,
    v1: R.height,
    toWorld: (u, v) => new THREE.Vector3(R.halfWidth, v, u),
    normal: new THREE.Vector3(-1, 0, 0),
  });
  sandstone.push(right.lower);
  lime.push(right.upper);

  // Ceiling (normal -y) with teak beams across the room.
  const ceiling = wallGrid({
    u0: -R.halfWidth,
    u1: R.halfWidth,
    v0: backZ,
    v1: R.frontWall.z1,
    toWorld: (u, v) => new THREE.Vector3(u, R.height, v),
    normal: new THREE.Vector3(0, -1, 0),
    step: 0.4,
    split: -99,
  });
  lime.push(ceiling.upper);
  for (let k = 0; k < 5; k++) {
    const z = backZ + 0.45 + k * 0.72;
    teak.push(boxMinMax(-R.halfWidth, R.height - 0.2, z - 0.09, R.halfWidth, R.height, z + 0.09, [16, 1, 1]));
  }

  // Dado cap moulding along the three walls.
  sandstone.push(boxMinMax(-R.halfWidth, R.dado - 0.02, backZ, R.halfWidth, R.dado + 0.025, backZ + 0.035, [24, 1, 1]));
  sandstone.push(boxMinMax(-R.halfWidth, R.dado - 0.02, backZ, -R.halfWidth + 0.035, R.dado + 0.025, R.jaali.z0, [1, 1, 4]));
  sandstone.push(boxMinMax(-R.halfWidth, R.dado - 0.02, R.jaali.z1, -R.halfWidth + 0.035, R.dado + 0.025, 0, [1, 1, 8]));
  sandstone.push(boxMinMax(R.halfWidth - 0.035, R.dado - 0.02, backZ, R.halfWidth, R.dado + 0.025, 0, [1, 1, 16]));

  // Dwar: a deep dark doorway with a teak frame (chaukhat) and a stone threshold.
  dwar.push(
    ...recess({ x0: -R.dwar.halfWidth, x1: R.dwar.halfWidth, y0: 0, y1: R.dwar.height, zFace: backZ, depth: R.dwar.depth, sides: ["left", "right", "top", "back"] }),
  );
  const fw = 0.12;
  teak.push(boxMinMax(-R.dwar.halfWidth - fw, 0, backZ, -R.dwar.halfWidth, R.dwar.height + fw, backZ + 0.06, [1, 8, 1]));
  teak.push(boxMinMax(R.dwar.halfWidth, 0, backZ, R.dwar.halfWidth + fw, R.dwar.height + fw, backZ + 0.06, [1, 8, 1]));
  teak.push(boxMinMax(-R.dwar.halfWidth - fw, R.dwar.height, backZ, R.dwar.halfWidth + fw, R.dwar.height + fw, backZ + 0.06, [4, 1, 1]));
  sandstone.push(boxMinMax(-R.dwar.halfWidth, 0, backZ - R.dwar.depth, R.dwar.halfWidth, 0.06, backZ + 0.05, [4, 1, 2]));
  // Floor inside the dwar, dark.
  dwar.push(boxMinMax(-R.dwar.halfWidth, -0.02, backZ - R.dwar.depth, R.dwar.halfWidth, 0.0, backZ, [2, 1, 2]));

  // Niches (sills at 1.10 m), plastered reveals with a projecting stone sill and lintel stone.
  for (const s of [-1, 1]) {
    const x0 = s * R.niche.x - R.niche.halfWidth;
    const x1 = s * R.niche.x + R.niche.halfWidth;
    lime.push(...recess({ x0, x1, y0: R.niche.sill, y1: R.niche.top, zFace: backZ, depth: R.niche.depth }));
    sandstone.push(boxMinMax(x0 - 0.04, R.niche.sill - 0.05, backZ - R.niche.depth, x1 + 0.04, R.niche.sill, backZ + 0.05, [3, 1, 2]));
    sandstone.push(boxMinMax(x0 - 0.03, R.niche.top, backZ, x1 + 0.03, R.niche.top + 0.06, backZ + 0.03, [3, 1, 1]));
  }

  // Ledges either side of the dwar (0.95 m), on small stepped brackets.
  for (const s of [-1, 1]) {
    const xa = s > 0 ? R.ledge.x0 : -R.ledge.x1;
    const xb = s > 0 ? R.ledge.x1 : -R.ledge.x0;
    sandstone.push(boxMinMax(xa, R.ledge.top - R.ledge.thickness, backZ, xb, R.ledge.top, backZ + R.ledge.depth, [6, 1, 2]));
    for (const bx of [xa + 0.12, xb - 0.12]) {
      sandstone.push(boxMinMax(bx - 0.05, R.ledge.top - R.ledge.thickness - 0.12, backZ, bx + 0.05, R.ledge.top - R.ledge.thickness, backZ + 0.2));
    }
  }

  // Jaali: reveals, an inner sill for the diya, and the hand-cut lattice with irregular cells.
  const jw = R.jaali;
  // Reveals of the jaali opening through the wall thickness (x from -3.2 to -3.5).
  const xr0 = -R.halfWidth - jw.wall;
  const xr1 = -R.halfWidth;
  const rev = (a, b, c, d, n) => {
    const g = new THREE.BufferGeometry();
    const pts = [a, b, c, a, c, d];
    const e1 = new THREE.Vector3().subVectors(b, a);
    const e2 = new THREE.Vector3().subVectors(c, a);
    const ord = new THREE.Vector3().crossVectors(e1, e2).dot(n) >= 0 ? pts : [a, c, b, a, d, c];
    g.setAttribute("position", new THREE.Float32BufferAttribute(ord.flatMap((p) => [p.x, p.y, p.z]), 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(ord.flatMap(() => [n.x, n.y, n.z]), 3));
    return subdivide(g, 2);
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  sandstone.push(rev(V(xr0, jw.y1, jw.z0), V(xr1, jw.y1, jw.z0), V(xr1, jw.y1, jw.z1), V(xr0, jw.y1, jw.z1), V(0, -1, 0)));
  sandstone.push(rev(V(xr0, jw.y0, jw.z0), V(xr0, jw.y1, jw.z0), V(xr1, jw.y1, jw.z0), V(xr1, jw.y0, jw.z0), V(0, 0, 1)));
  sandstone.push(rev(V(xr0, jw.y0, jw.z1), V(xr1, jw.y0, jw.z1), V(xr1, jw.y1, jw.z1), V(xr0, jw.y1, jw.z1), V(0, 0, -1)));
  // Inner sill projecting 0.18 m into the room; its top is the diya's surface.
  sandstone.push(boxMinMax(xr0, jw.y0 - 0.06, jw.z0 - 0.06, -R.halfWidth + 0.18, jw.y0, jw.z1 + 0.06, [1, 1, 6]));
  // Lattice: vertical and horizontal bars on jittered lines, plus diagonals per cell.
  const jx = -R.halfWidth - jw.wall / 2;
  const t = 0.07; // bar depth through the screen
  const bar = 0.03;
  const cols = 7;
  const rows = 9;
  const zs = Array.from({ length: cols + 1 }, (_, i) => jw.z0 + ((jw.z1 - jw.z0) * i) / cols + (i > 0 && i < cols ? (r() - 0.5) * 0.02 : 0));
  const ys = Array.from({ length: rows + 1 }, (_, i) => jw.y0 + ((jw.y1 - jw.y0) * i) / rows + (i > 0 && i < rows ? (r() - 0.5) * 0.02 : 0));
  for (const z of zs) jaali.push(boxMinMax(jx - t / 2, jw.y0, z - bar / 2, jx + t / 2, jw.y1, z + bar / 2));
  for (const y of ys) jaali.push(boxMinMax(jx - t / 2, y - bar / 2, jw.z0, jx + t / 2, y + bar / 2, jw.z1));
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const za = zs[i];
      const zb = zs[i + 1];
      const ya = ys[j];
      const yb = ys[j + 1];
      const len = Math.hypot(zb - za, yb - ya);
      for (const dir of [1, -1]) {
        const g = new THREE.BoxGeometry(t * 0.9, len * 0.98, bar * 0.62);
        g.rotateX(dir * Math.atan2(zb - za, yb - ya));
        g.translate(jx, (ya + yb) / 2 + (r() - 0.5) * 0.004, (za + zb) / 2 + (r() - 0.5) * 0.004);
        jaali.push(g);
      }
    }
  }

  // Front wall with the trabeated opening: piers, lintel and stepped toda brackets.
  const fz0 = R.frontWall.z0;
  const fz1 = R.frontWall.z1;
  const ow = R.opening.halfWidth;
  const pierOuter = 4.4;
  sandstone.push(boxMinMax(-pierOuter, 0, fz0, -ow, R.dado, fz1, [6, 2, 2]));
  sandstone.push(boxMinMax(ow, 0, fz0, pierOuter, R.dado, fz1, [6, 2, 2]));
  lime.push(boxMinMax(-pierOuter, R.dado, fz0, -ow, R.opening.lintelY, fz1, [6, 6, 2]));
  lime.push(boxMinMax(ow, R.dado, fz0, pierOuter, R.opening.lintelY, fz1, [6, 6, 2]));
  lime.push(boxMinMax(-pierOuter, R.opening.lintelTop, fz0, pierOuter, R.height + 0.4, fz1, [12, 3, 2]));
  sandstone.push(boxMinMax(-ow - 0.38, R.opening.lintelY, fz0 - 0.03, ow + 0.38, R.opening.lintelTop, fz1 + 0.03, [12, 2, 2]));
  // Jamb pilasters (stone facing on the opening edges).
  sandstone.push(boxMinMax(-ow - 0.16, 0, fz1, -ow, R.opening.lintelY, fz1 + 0.035, [1, 8, 1]));
  sandstone.push(boxMinMax(ow, 0, fz1, ow + 0.16, R.opening.lintelY, fz1 + 0.035, [1, 8, 1]));
  for (const s of [-1, 1]) {
    const steps = [
      [0.12, 0.24],
      [0.12, 0.15],
      [0.12, 0.075],
    ];
    let yTop = R.opening.lintelY;
    for (const [h, p] of steps) {
      const xa = s < 0 ? -ow : ow - p;
      const xb = s < 0 ? -ow + p : ow;
      sandstone.push(boxMinMax(xa, yTop - h, fz0 + 0.04, xb, yTop, fz1 - 0.04, [2, 1, 1]));
      yTop -= h;
    }
  }
  // Threshold stone, slightly dished by use (the centre a few millimetres lower).
  const th = boxMinMax(-ow, 0, fz0, ow, 0.045, fz1, [24, 1, 4]);
  const tp = th.getAttribute("position");
  for (let i = 0; i < tp.count; i++) {
    if (tp.getY(i) > 0.04) tp.setY(i, 0.045 - 0.006 * Math.exp(-((tp.getX(i) / 0.6) ** 2)));
  }
  th.computeVertexNormals();
  sandstone.push(th);

  // Floor: worn sandstone slabs with 6 mm joints over a dark bed; the outer hall in larger slabs.
  const slabRow = (x0, x1, z0, z1, sx, sz, jitter) => {
    for (let x = x0; x < x1 - 1e-6; x += sx) {
      for (let z = z0; z < z1 - 1e-6; z += sz) {
        const lift = (r() - 0.5) * jitter;
        const shade = 0.93 + r() * 0.1;
        const g = boxMinMax(x + 0.003, -0.04, z + 0.003, Math.min(x1, x + sx) - 0.003, lift, Math.min(z1, z + sz) - 0.003, [4, 1, 4]);
        g.userData.shade = shade;
        floor.push(g);
      }
    }
  };
  slabRow(-R.halfWidth, R.halfWidth, backZ, 0, 0.8, 0.68, 0.003);
  slabRow(-pierOuter, pierOuter, fz1, fz1 + R.hallDepth, 1.1, 0.9, 0.004);
  const bed = boxMinMax(-pierOuter, -0.06, backZ, pierOuter, -0.004, fz1 + R.hallDepth, [8, 1, 8]);

  // Furniture: the chowki (low teak table) with turned legs and one carved apron band.
  const C = R.chowki;
  const chowki = [];
  chowki.push(boxMinMax(C.x - C.w / 2, C.h - 0.05, C.z - C.d / 2, C.x + C.w / 2, C.h, C.z + C.d / 2, [6, 1, 4]));
  const apronIn = 0.035;
  chowki.push(boxMinMax(C.x - C.w / 2 + apronIn, C.h - 0.12, C.z - C.d / 2 + apronIn, C.x + C.w / 2 - apronIn, C.h - 0.05, C.z + C.d / 2 - apronIn));
  // Carving band: a row of small cut lozenges along the front and back aprons.
  for (const zs2 of [C.z + C.d / 2 - apronIn, C.z - C.d / 2 + apronIn]) {
    for (let x = C.x - C.w / 2 + 0.08; x <= C.x + C.w / 2 - 0.08; x += 0.045) {
      const g = new THREE.OctahedronGeometry(0.012, 0);
      g.scale(1, 1.4, 0.35);
      g.translate(x, C.h - 0.085, zs2 + Math.sign(zs2 - C.z) * 0.002);
      chowki.push(g);
    }
  }
  const legProfile = [
    [0, 0],
    [0.022, 0],
    [0.026, 0.02],
    [0.02, 0.06],
    [0.03, 0.12],
    [0.022, 0.18],
    [0.03, C.h - 0.12],
    [0.0, C.h - 0.12],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const leg = new THREE.LatheGeometry(new THREE.SplineCurve(legProfile).getSpacedPoints(36), 20);
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const g = leg.clone();
    g.translate(C.x + sx * (C.w / 2 - 0.06), 0, C.z + sz * (C.d / 2 - 0.06));
    chowki.push(g);
  }

  // A round teak stand on the right (surface 0.30 m) and a sandstone plinth on the left (0.45 m).
  const B = R.bajotRight;
  const stand = bajotGeometry({ diameter: B.diameter, height: B.h }).geometry;
  stand.translate(B.x, 0, B.z);
  const P = R.plinthLeft;
  sandstone.push(boxMinMax(P.x - P.size / 2, 0, P.z - P.size / 2, P.x + P.size / 2, P.h - 0.03, P.z + P.size / 2, [3, 2, 3]));
  sandstone.push(boxMinMax(P.x - P.size / 2 - 0.02, P.h - 0.03, P.z - P.size / 2 - 0.02, P.x + P.size / 2 + 0.02, P.h, P.z + P.size / 2 + 0.02, [3, 1, 3]));

  const geometries = {
    "lime-plaster": finish(lime, { uvScale: 0.7 }),
    sandstone: finish(sandstone, { uvScale: 0.9 }),
    floor: finish(floor, { uvScale: 0.6 }),
    "floor-bed": finish([bed], { uvScale: 1, shade: () => 0.35 }),
    teak: finish([...teak, ...chowki, stand], { uvScale: 2.2 }),
    jaali: finish(jaali, { uvScale: 2 }),
    dwar: finish(dwar, { uvScale: 1, shade: (x, y, z) => 0.25 + 0.75 * Math.exp(-(backZ - z) / 0.12) }),
  };
  // Per-slab tone (worn stone varies slab to slab): applied after the merge via the shade stored per slab.
  applySlabTone(geometries.floor, floor);
  return geometries;
}

/** Multiplies each slab's vertex colours by its tone (slabs are merged in order, 4×1×4 boxes). */
function applySlabTone(merged, slabs) {
  if (!merged) return;
  const col = merged.getAttribute("color");
  let offset = 0;
  for (const g of slabs) {
    const count = (g.index ? g.index.count : g.getAttribute("position").count);
    const tone = g.userData.shade ?? 1;
    for (let i = offset; i < offset + count; i++) {
      col.setXYZ(i, col.getX(i) * tone, col.getY(i) * tone, col.getZ(i) * tone);
    }
    offset += count;
  }
}

/** The brass diya on the jaali sill: a small lamp bowl with a pinched spout. */
export function diyaGeometry() {
  const pts = new THREE.SplineCurve(
    [
      [0, 0],
      [0.018, 0],
      [0.02, 0.004],
      [0.016, 0.008],
      [0.03, 0.014],
      [0.041, 0.026],
      [0.042, 0.029],
      [0.039, 0.028],
      [0.03, 0.018],
      [0.0, 0.013],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  ).getSpacedPoints(48);
  const g = new THREE.LatheGeometry(pts, 48);
  // Pinch a spout toward +x.
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const a = Math.atan2(z, x);
    const k = 1 + 0.35 * Math.exp(-(a * a) / 0.08) * Math.min(1, p.getY(i) / 0.02);
    p.setX(i, x * k);
    p.setZ(i, z * (1 - 0.15 * Math.exp(-(a * a) / 0.08)));
  }
  g.computeVertexNormals();
  return g;
}

/** Anchors per §5B.8 (surface height, max piece height, clear radius, sacred allowed). */
export function anchors() {
  const C = R.chowki;
  return [
    { key: "chowki-centre", type: "TABLE", position: [C.x - 0.1, C.h, C.z], surfaceHeightM: 0.35, maxHeightM: 0.7, clearRadiusM: 0.45, sacredAllowed: false, facing: [0, 1] },
    { key: "chowki-drape", type: "TEXTILE", position: [C.x + 0.28, C.h, C.z + 0.05], surfaceHeightM: 0.35, maxHeightM: 0.15, clearRadiusM: 0.25, sacredAllowed: false, facing: [0, 1] },
    { key: "bajot-right", type: "TABLE", position: [R.bajotRight.x, R.bajotRight.h, R.bajotRight.z], surfaceHeightM: 0.3, maxHeightM: 0.6, clearRadiusM: 0.3, sacredAllowed: false, facing: [-0.35, 1] },
    { key: "plinth-left", type: "PLINTH", position: [R.plinthLeft.x, R.plinthLeft.h, R.plinthLeft.z], surfaceHeightM: 0.45, maxHeightM: 0.9, clearRadiusM: 0.4, sacredAllowed: false, facing: [0.35, 1] },
    { key: "ledge-left", type: "ALTAR_HEIGHT", position: [-1.35, R.ledge.top, backZ + 0.16], surfaceHeightM: 0.95, maxHeightM: 0.65, clearRadiusM: 0.25, sacredAllowed: true, facing: [0, 1] },
    { key: "ledge-right", type: "ALTAR_HEIGHT", position: [1.35, R.ledge.top, backZ + 0.16], surfaceHeightM: 0.95, maxHeightM: 0.65, clearRadiusM: 0.25, sacredAllowed: true, facing: [0, 1] },
    { key: "niche-left", type: "NICHE_RAISED", position: [-R.niche.x, R.niche.sill, backZ - R.niche.depth / 2], surfaceHeightM: 1.1, maxHeightM: 0.45, clearRadiusM: 0.22, sacredAllowed: true, facing: [0, 1] },
    { key: "niche-right", type: "NICHE_RAISED", position: [R.niche.x, R.niche.sill, backZ - R.niche.depth / 2], surfaceHeightM: 1.1, maxHeightM: 0.45, clearRadiusM: 0.22, sacredAllowed: true, facing: [0, 1] },
    { key: "wall-right", type: "WALL", position: [R.halfWidth - 0.02, 1.55, -1.7], surfaceHeightM: 1.55, maxHeightM: 1.0, clearRadiusM: 0, sacredAllowed: false, facing: [-1, 0] },
  ];
}
