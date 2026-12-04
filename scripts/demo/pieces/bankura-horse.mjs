// Demonstration Bankura-style terracotta horse — wheel-thrown parts joined by hand, tall neck and ears.
import { makeNoise, clamp, smooth, mix } from "../lib/noise.mjs";
import { tube } from "../lib/surface.mjs";

const v3 = (p) => p.map((q) => q / 100);

export default {
  slug: "bankura-horse",
  title: "Demonstration Bankura-style terracotta horse",
  craftSlug: "terracotta",
  craftFamily: "Terracotta (wheel-thrown, hand-joined)",
  craftCode: "TERRA",
  displayType: "FIGURE",
  arPlacement: "FLOOR",
  weightG: 1800,
  materials: ["Terracotta (fired local clay)", "Red-brown slip"],
  finish: "Slip-coated and fired; incised and stamped decoration",
  description:
    "A stylised horse about 35 cm tall in fired terracotta, made from thrown cylinders joined by hand. Four short column legs carry a barrel body; a tall upright neck ends in a small head with two long pointed ears. Incised rings mark the legs and the base of the neck, a row of stamped circles runs along the saddle, and the red-brown slip shows the darker clouds of an open firing.",
  studio: { camAz: 30 },
  camera: {
    hero: { azimuth: 30, elevation: 12, fill: 0.64 },
    details: [
      { label: "Head and ears", target: [0.085, 0.3, 0], azimuth: 48, elevation: 6, height: 0.12 },
      { label: "Stamped saddle and incised collar", target: [0.02, 0.165, 0.02], azimuth: 20, elevation: 22, height: 0.12 },
    ],
  },
  surfaces() {
    const N = makeNoise(83);
    const parts = [];
    const slip = (c, incise = 0, stamp = 0) => {
      const n = N.fbm(c.x * 30, c.y * 30, c.z * 30, 4), f = N.noise3(c.x * 800, c.y * 800, c.z * 800);
      const cloud = smooth(0.05, 0.45, N.fbm(c.x * 9 + 4, c.y * 9, c.z * 9, 3)); // firing clouds
      const worn = smooth(0.25, 0.6, N.fbm(c.x * 70, c.y * 70 + 2, c.z * 70, 3)); // slip thinner on edges
      let col = [0.6 + 0.04 * n, 0.27 + 0.03 * n, 0.14 + 0.02 * n];
      col = col.map((q, i) => mix(q, [0.71, 0.42, 0.27][i], 0.45 * worn));
      col = col.map((q, i) => mix(q, [0.25, 0.17, 0.13][i], 0.7 * cloud));
      const grog = f > 0.7 ? 0.05 : 0;
      col = col.map((q) => q + grog);
      const cut = Math.max(incise, stamp);
      col = col.map((q, i) => mix(q, [0.45, 0.25, 0.15][i], 0.6 * cut));
      return { c: col, r: 0.78 + 0.08 * n - 0.1 * (1 - worn), m: 0, h: 0.05 * n + 0.02 * f + (grog ? 0.04 : 0) - 0.35 * incise - 0.3 * stamp, ao: 1 };
    };
    const add = (name, ctrl, radius, pattern, segU, segV, tex) => {
      const t = tube(ctrl.map(v3), radius, { disp: (u, v) => 0.0008 * N.noise3(u * 5, v * 6, ctrl.length * 3) });
      parts.push({
        name, segU, segV, wrapU: true, orient: t.orient, P: t.P, tex: { w: tex[0], h: tex[1] },
        shade: (c) => { const [i, s] = pattern ? pattern(c, c.v * t.length * 100) : [0, 0]; return slip(c, i, s); },
        material: { cavity: 0.6, textureQuality: 82 },
      });
    };
    const groove = (d, w = 0.06) => smooth(w, 0, Math.abs(d)); // incised V-line, d in cm
    const ringAt = (s, list) => list.reduce((m, s0) => Math.max(m, groove(s - s0)), 0);
    const capEnds = (r0, r1, a, b) => (v) => {
      const base = r0 + (r1 - r0) * v;
      const capA = a > 0 && v < a ? Math.sqrt(clamp(1 - ((a - v) / a) ** 2)) : 1;
      const capB = b > 0 && v > 1 - b ? Math.sqrt(clamp(1 - ((v - (1 - b)) / b) ** 2)) : 1;
      return (base / 100) * Math.max(0.02, capA * capB);
    };
    // Body: barrel along X.
    add("body", [[-9.0, 13.6, 0], [-3.5, 14.1, 0], [2.5, 14.3, 0], [7.6, 14.0, 0]],
      (v) => (4.5 / 100) * Math.max(0.02, Math.sqrt(clamp(1 - (2 * v - 1) ** 6))) * (1 - 0.1 * (2 * v - 1) ** 2),
      (c) => {
        const x = c.x * 100, y = c.y * 100, z = c.z * 100;
        let inc = 0, st = 0;
        if (c.ny > 0.1) { // saddle: two incised lines and stamped ring-dots between
          for (const x0 of [-4.0, 2.2]) inc = Math.max(inc, groove(x - x0, 0.07));
          if (x > -3.8 && x < 2.0) {
            const gx = (x + 0.7) / 1.1, cx = Math.round(gx);
            const zz = z / 1.1, cz = Math.round(zz);
            const d = Math.hypot(gx - cx, zz - cz) * 1.1;
            if (Math.abs(cz) <= 2) st = groove(d - 0.32, 0.06) + smooth(0.08, 0.0, d) * 0.6;
          }
        }
        if (Math.abs(y - 9.6) < 0.5 && c.ny < -0.3) inc = Math.max(inc, 0.4); // join seam
        return [inc, clamp(st)];
      }, 192, 128, [1536, 1024]);
    // Neck: tall, slightly tapering, leaning forward a little.
    add("neck", [[5.6, 13.2, 0], [6.6, 18.0, 0], [7.2, 24.5, 0], [7.5, 29.8, 0]], capEnds(3.0, 1.9, 0, 0.08),
      (c, s) => [ringAt(s, [3.2, 3.6, 4.0, 9.5]), 0], 128, 160, [512, 1024]);
    // Head: forward from the top of the neck; stamped eyes.
    add("head", [[6.8, 30.0, 0], [9.0, 29.6, 0], [11.4, 27.6, 0], [12.6, 25.8, 0]], capEnds(1.85, 1.05, 0.1, 0.12), (c) => {
      const x = c.x * 100, y = c.y * 100, z = c.z * 100;
      let st = 0;
      if (Math.abs(Math.abs(z) - 1.4) < 0.6) { const d = Math.hypot(x - 8.9, y - 30.3); st = groove(d - 0.38, 0.07) + smooth(0.1, 0, d) * 0.7; }
      const mouth = x > 11.4 ? groove(y - 26.0 + (x - 11.4) * 1.3, 0.06) : 0;
      return [mouth, clamp(st)];
    }, 96, 96, [512, 512]);
    // Long pointed ears.
    for (const sz of [-1, 1])
      add(`ear-${sz < 0 ? "l" : "r"}`, [[7.3, 30.6, sz * 0.95], [7.0, 32.8, sz * 1.25], [6.5, 35.0, sz * 1.45]], capEnds(0.95, 0.04, 0.0, 0.03), null, 48, 48, [256, 256]);
    // Tail: short, raised.
    add("tail", [[-8.8, 14.6, 0], [-11.5, 16.2, 0], [-13.6, 18.6, 0]], capEnds(1.2, 0.6, 0, 0.12), null, 48, 48, [256, 256]);
    // Legs: thrown columns with a slight flare at the foot and incised rings.
    for (const [lx, sz] of [[4.6, -1], [4.6, 1], [-6.2, -1], [-6.2, 1]])
      add(`leg-${lx > 0 ? "f" : "b"}${sz < 0 ? "l" : "r"}`, [[lx, 12.0, sz * 2.7], [lx, 6, sz * 2.85], [lx, 0.0, sz * 2.95]],
        (v) => ((1.55 + 0.35 * smooth(0.82, 1, v)) / 100) * (v > 0.994 ? 0.02 : 1),
        (c, s) => [ringAt(s, [3.0, 3.4, 9.0]), 0], 96, 96, [512, 768]);
    return parts;
  },
};
