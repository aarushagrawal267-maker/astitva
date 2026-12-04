// Shared building blocks for the demonstration pieces: transforms, material recipes and patterns.
import { clamp, mix, smooth } from "./noise.mjs";

/** Wrap a surface function with a rotation (about X, then Y, then Z, radians) and translation (metres). */
export function transformP(P, { rx = 0, ry = 0, rz = 0, t = [0, 0, 0], s = 1 } = {}) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  return (u, v) => {
    let [x, y, z] = P(u, v);
    x *= s; y *= s; z *= s;
    [y, z] = [y * cx - z * sx, y * sx + z * cx];
    [x, z] = [x * cy + z * sy, -x * sy + z * cy];
    [x, y] = [x * cz - y * sz, x * sz + y * cz];
    return [x + t[0], y + t[1], z + t[2]];
  };
}

/** Thread ridge profile: 1 on a thread crown, 0 in the valley. phase in thread pitches. */
export function thread(phase, sharp = 0.5) {
  const f = phase - Math.floor(phase);
  const d = Math.abs(f - 0.5) * 2; // 0 at crown centre … 1 at valley
  return Math.pow(clamp(1 - d), sharp);
}

/**
 * Dhokra (lost-wax brass) surface. relief: 0..1 thread/ornament relief (1 = crown of a wax thread),
 * recess: 0..1 how sunk the point is (valleys, joints). Burnished crowns are bare brass (metal 1);
 * the black-brown casting patina stays in the recesses (metal 0); broad skin is dull brass.
 */
export function dhokra(N, c, relief, recess = 0) {
  const n1 = N.fbm(c.x * 90, c.y * 90, c.z * 90, 4);
  const n2 = N.noise3(c.x * 600, c.y * 600, c.z * 600);
  const skinH = 0.06 * n1 + 0.015 * n2 + 0.04 * N.fbm(c.x * 300, c.y * 300, c.z * 300, 2);
  const h = skinH + 0.32 * relief - 0.15 * recess;
  // patina where the surface is low and in noisy patches on the broad skin
  const patchy = smooth(0.05, 0.35, N.fbm(c.x * 40 + 3, c.y * 40, c.z * 40, 3));
  let patina = Math.max(smooth(0.25, 0.05, relief) * (relief > 0.001 ? 1 : 0), recess, patchy * (1 - relief));
  patina = patina > 0.5 ? 1 : 0; // metalness is binary (§5A.5.5); the AA band comes from texture filtering
  const crown = smooth(0.55, 0.95, relief);
  if (patina) {
    const t = clamp(0.5 + 0.6 * n1);
    return { c: [mix(0.13, 0.27, t), mix(0.095, 0.18, t), mix(0.065, 0.11, t)], r: 0.72 + 0.1 * n2, m: 0, h, ao: 0.85 };
  }
  const bright = crown;
  return {
    c: [mix(0.6, 0.83, bright) + 0.04 * n1, mix(0.45, 0.66, bright) + 0.035 * n1, mix(0.26, 0.4, bright) + 0.02 * n1],
    r: mix(0.5, 0.28, bright) + 0.05 * n2,
    m: 1,
    h,
  };
}

/** Archimedean coil (spiral of wax thread) around a centre: returns relief 0..1 inside radius R, else 0. */
export function coil(dx, dy, R, pitch) {
  const r = Math.hypot(dx, dy);
  if (r > R) return 0;
  const a = Math.atan2(dy, dx) / (Math.PI * 2);
  return thread(r / pitch - a) * smooth(R, R * 0.85, r);
}

/** Linear-light helpers for colours given as sRGB 0..1. */
export const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/**
 * A flat panel (wall piece) of width × height × thickness metres: front face (+Z) with its own shading,
 * a perimeter edge strip and a back. Bottom edge at y = 0, back face at z = 0, centred on x.
 * frontDisp(u, v) → metres of relief/drape offset along +Z.
 */
export function panel({ name, width, height, thick, front, edge, back, frontDisp = null, seg = [160, 120], tex = [2048, 1536], edgeTex = [2048, 64], backTex = [512, 384], material = {} }) {
  const W = width, H = height;
  const fz = (u, v) => thick + (frontDisp ? frontDisp(u, v) : 0);
  const Pf = (u, v) => [(u - 0.5) * W, (1 - v) * H, fz(u, v)];
  const per = 2 * (W + H);
  // Edge: walk the perimeter (bottom-left → bottom-right → top-right → top-left), v from front to back.
  const edgePt = (u) => {
    let d = u * per;
    if (d < W) return [d / W, 1];
    d -= W;
    if (d < H) return [1, 1 - d / H];
    d -= H;
    if (d < W) return [1 - d / W, 0];
    d -= W;
    return [0, d / H];
  };
  const Pe = (u, v) => {
    const [fu, fv] = edgePt(u);
    return [(fu - 0.5) * W, (1 - fv) * H, mix(fz(fu, fv), 0, v)];
  };
  const Pb = (u, v) => [(0.5 - u) * W, (1 - v) * H, 0];
  return [
    { name: `${name}-face`, segU: seg[0], segV: seg[1], wrapU: false, orient: -1, P: Pf, tex: { w: tex[0], h: tex[1] }, shade: front, material },
    { name: `${name}-edge`, segU: 4 * 64, segV: 2, wrapU: true, orient: -1, P: Pe, tex: { w: edgeTex[0], h: edgeTex[1] }, shade: edge, material: { ...material, textureQuality: 80 } },
    { name: `${name}-back`, segU: 2, segV: 2, wrapU: false, orient: -1, P: Pb, tex: { w: backTex[0], h: backTex[1] }, shade: back ?? edge, material: { textureQuality: 75 } },
  ];
}
