// Demonstration Longpi-style kettle — hand-built black stoneware with a cane-wrapped handle.
import { makeNoise, clamp, smooth, mix } from "../lib/noise.mjs";
import { profile, lathe, tube } from "../lib/surface.mjs";
import { thread } from "../lib/kit.mjs";

const cm = (pts) => pts.map(([r, y]) => [r / 100, y / 100]);
const v3 = (p) => p.map((q) => q / 100);

export default {
  slug: "longpi-kettle",
  title: "Demonstration Longpi-style kettle",
  craftSlug: "longpi",
  craftFamily: "Longpi (hand-built black stoneware)",
  craftCode: "LONGPI",
  displayType: "VESSEL",
  arPlacement: "FLOOR",
  weightG: 1200,
  materials: ["Serpentine stone and clay body", "Cane (handle wrap)"],
  finish: "Fired in an open fire and rubbed with leaves while hot; matt-to-satin black",
  description:
    "A round-bodied kettle about 18 cm tall in hand-built black stoneware. A short, tapering spout rises from the side; a domed lid with a small knob sits in the mouth. An arched handle wrapped in split cane spans the shoulder between two clay lugs. The body is a soft grey-black with a leaf-rubbed sheen and the slight irregularity of hand building.",
  camera: {
    hero: { azimuth: -32, elevation: 16, fill: 0.56 },
    details: [
      { label: "Cane-wrapped handle", target: [0, 0.165, 0.025], azimuth: -38, elevation: 14, height: 0.075 },
      { label: "Spout and burnished body", target: [0.085, 0.085, 0.01], azimuth: 40, elevation: 10, height: 0.085 },
    ],
  },
  surfaces() {
    const N = makeNoise(67);
    const wob = (th, y) => 0.0018 * N.noise3(Math.cos(th) * 1.6, y * 9, Math.sin(th) * 1.6) + 0.0008 * Math.sin(2 * th + 0.4) * smooth(0.0, 0.03, y);
    const black = (c, sheenBias = 0) => {
      const n = N.fbm(c.x * 45, c.y * 45, c.z * 45, 4), f = N.noise3(c.x * 700, c.y * 700, c.z * 700);
      const rubbed = smooth(-0.15, 0.3, N.fbm(c.x * 18 + 5, c.y * 18, c.z * 18, 3));
      const g = 0.125 + 0.025 * n + 0.012 * f;
      const warm = 0.01 * smooth(0.2, 0.6, N.fbm(c.x * 25, c.y * 25 + 9, c.z * 25, 2));
      return { c: [g + warm, g + warm * 0.6, g - 0.004], r: mix(0.62, 0.36, rubbed) + sheenBias + 0.04 * f, m: 0, h: 0.03 * n + 0.012 * f + 0.02 * N.noise3(c.x * 160, c.y * 40, c.z * 160) };
    };
    const body = profile(cm([
      [0, 0.25], [3, 0.18], [4.5, 0.0], [5.6, 0.35], [7.2, 1.8], [8.0, 4.2], [7.9, 6.8], [7.0, 9.3], [5.4, 11.2], [4.2, 11.9],
      [3.75, 12.2], [3.6, 12.32], [3.42, 12.12], [3.5, 11.6], [5.0, 10.8], [6.5, 9.0], [7.3, 6.8], [7.4, 4.2], [6.7, 2.0], [4.5, 1.0], [0, 0.9],
    ]), 2048);
    const sRim = body.ctrlS[11];
    const lid = profile(cm([
      [0, 11.6], [3.15, 11.6], [3.3, 11.75], [3.3, 12.15], [4.0, 12.2], [4.12, 12.4], [3.8, 12.9], [2.6, 13.5], [1.2, 13.8], [0.9, 13.92],
      [0.75, 14.3], [1.05, 14.9], [0.92, 15.25], [0.45, 15.42], [0, 15.44],
    ]), 1024);
    const parts = [
      {
        name: "body", segU: 224, segV: 200, wrapU: true, orient: 1, P: lathe(body, { disp: (th, v, r, y) => wob(th, y) }), tex: { w: 2048, h: 1536 },
        shade: (c) => {
          const s = black(c);
          if (c.v > sRim) { s.ao = 0.4; s.r = 0.8; }
          if (c.ny < -0.7) { s.r = 0.8; s.c = s.c.map((q) => q + 0.03); } // unburnished base
          return s;
        },
        material: { cavity: 0.4, textureQuality: 82 },
      },
      {
        name: "lid", segU: 128, segV: 96, wrapU: true, orient: 1, P: lathe(lid, { disp: (th, v, r, y) => 0.4 * wob(th + 2, y) }), tex: { w: 512, h: 512 },
        shade: (c) => black(c, -0.04), material: { cavity: 0.4 },
      },
    ];
    // Spout: from inside the body wall out and up; the open end reads dark.
    const sp = tube([[5.6, 4.8, 0], [7.6, 6.0, 0], [9.6, 8.4, 0], [11.0, 10.6, 0], [11.35, 11.15, 0]].map(v3), (v) => ((1.55 - 0.85 * v) / 100) * (v > 0.985 ? 0.75 : 1));
    parts.push({
      name: "spout", segU: 64, segV: 96, wrapU: true, orient: sp.orient, P: sp.P, tex: { w: 256, h: 512 },
      shade: (c) => { const s = black(c); if (c.v > 0.975) { s.c = [0.118, 0.118, 0.118]; s.ao = 0.2; s.r = 0.9; } return s; },
      material: { cavity: 0.4 },
    });
    // Lugs.
    for (const sz of [-1, 1]) {
      const lg = tube([[0, 10.1, sz * 4.9], [0, 10.35, sz * 6.25], [0, 10.4, sz * 6.75]].map(v3), (v) => (0.85 / 100) * (v > 0.9 ? Math.sqrt(clamp(1 - ((v - 0.9) / 0.1) ** 2)) : 1));
      parts.push({ name: `lug-${sz < 0 ? "back" : "front"}`, segU: 48, segV: 32, wrapU: true, orient: lg.orient, P: lg.P, tex: { w: 128, h: 128 }, shade: (c) => black(c), material: {} });
    }
    // Handle: arched cane core wrapped with split-cane strips.
    const hd = tube([[0, 10.2, -6.35], [0, 13.0, -6.6], [0, 16.5, -4.2], [0, 17.9, 0], [0, 16.5, 4.2], [0, 13.0, 6.6], [0, 10.2, 6.35]].map(v3), () => 0.58 / 100);
    const L = hd.length;
    parts.push({
      name: "handle", segU: 40, segV: 320, wrapU: true, orient: hd.orient, P: hd.P, tex: { w: 256, h: 2048 },
      shade: (c) => {
        const s = c.v * L * 1000;
        const strip = thread(c.u + s / 5.2, 0.35); // helical strips, 5.2 mm lead
        const gap = smooth(0.08, 0.0, strip);
        const n = N.fbm(c.x * 300, c.y * 300, c.z * 300, 3), fib = N.noise3(c.u * 40, s * 0.9, 1);
        const tone = 0.06 * n + 0.03 * fib + 0.04 * N.noise3(Math.floor(s / 5.2 + c.u), 3, 7);
        const ends = smooth(0.03, 0.0, Math.min(c.v, 1 - c.v));
        const col = gap > 0.5 ? [0.32, 0.22, 0.12] : [0.74 + tone, 0.57 + tone * 0.9, 0.33 + tone * 0.6];
        return { c: ends > 0.5 ? [0.2, 0.15, 0.1] : col, r: gap > 0.5 ? 0.85 : 0.5 + 0.08 * fib, m: 0, h: 0.12 * strip + 0.01 * fib - 0.08 * gap };
      },
      material: { cavity: 0.6 },
    });
    return parts;
  },
};
