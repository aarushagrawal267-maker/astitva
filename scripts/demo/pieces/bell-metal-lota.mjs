// Demonstration bell-metal (kansa) lota — beaten body, lathe-polished neck, two incised bands.
import { makeNoise, clamp, mix, smooth } from "../lib/noise.mjs";
import { profile, lathe } from "../lib/surface.mjs";

const cm = (pts) => pts.map(([r, y]) => [r / 100, y / 100]);

export default {
  slug: "bell-metal-lota",
  title: "Demonstration bell-metal lota",
  craftFamily: "Bell-metal (kansa)",
  craftSlug: "bell-metal",
  craftCode: "KANSA",
  displayType: "VESSEL",
  arPlacement: "FLOOR",
  weightG: 900,
  materials: ["Bell metal (copper–tin alloy)"],
  finish: "Beaten body, lathe-polished neck and lip, inside left unpolished",
  description:
    "A round-bellied water vessel about 16 cm tall in pale golden bell metal. The body carries shallow overlapping hammer marks; the narrow neck and flared, rolled lip are lathe-polished with fine concentric lines. Two incised bands circle the shoulder and two the foot ring. The inside is left a darker, unpolished bronze.",
  camera: {
    hero: { azimuth: -28, elevation: 16, fill: 0.56 },
    details: [
      { label: "Lip and polished neck", target: [0, 0.135, 0.02], azimuth: -18, elevation: 26, height: 0.085 },
      { label: "Hammer marks on the belly", target: [0.01, 0.07, 0.05], azimuth: -40, elevation: 10, height: 0.09 },
    ],
  },
  surfaces() {
    const N = makeNoise(11);
    const prof = profile(
      cm([
        [0, 0.55], [1.6, 0.5], [3.0, 0.22], [3.45, 0.02], [3.7, 0.0], [3.92, 0.18], [4.05, 0.5],
        [5.1, 1.45], [6.05, 2.85], [6.5, 4.6], [6.38, 6.4], [5.65, 8.1], [4.35, 9.6], [3.28, 10.7],
        [3.0, 11.5], [3.08, 12.4], [3.5, 13.3], [4.02, 13.82], [4.2, 13.97], [4.16, 14.06], [3.98, 14.0],
        [3.82, 13.82], [3.36, 13.32], [2.93, 12.42], [2.85, 11.5], [3.12, 10.7], [4.18, 9.62],
        [5.48, 8.12], [6.22, 6.4], [6.34, 4.6], [5.9, 2.9], [4.95, 1.65], [3.4, 0.85], [1.5, 0.7], [0, 0.68],
      ]),
      4096,
    );
    const sRim = prof.ctrlS[19]; // top of the rolled lip
    const sNeckBottom = prof.ctrlS[13];
    // Handmade irregularity: the vessel is beaten, so the radius wanders by a few tenths of a millimetre.
    const disp = (th, v, r, y) =>
      0.00035 * N.noise3(Math.cos(th) * 3, y * 40, Math.sin(th) * 3) + 0.0002 * Math.sin(th * 2 + 0.7) * smooth(0.02, 0.1, y);
    // Profile drawn at 14 cm; scaled to the piece's measured 16 cm height × 14 cm diameter.
    const SX = 14 / 13.1, SY = 16 / 14.1;
    const P0 = lathe(prof, { disp });
    const P = (u, v) => { const p = P0(u, v); return [p[0] * SX, p[1] * SY, p[2] * SX]; };

    const metal = [0.88, 0.77, 0.62];
    const shade = (c) => {
      const y = (c.y * 100) / SY; // cm, in profile units
      const outer = c.v < sRim;
      const r = (Math.hypot(c.x, c.z) * 100) / SX;
      const th = Math.atan2(-c.z, c.x);
      let h = 0, rough = 0.22, col = metal.slice(), ao = 1, m = 1;
      const slow = N.fbm(c.x * 30, c.y * 30, c.z * 30, 3);
      if (outer) {
        const belly = c.v > prof.ctrlS[6] && c.v < sNeckBottom;
        if (belly) {
          // Hammer marks: overlapping shallow dishes (cellular F1 as a spherical dent).
          const wx = 0.35 * N.noise3(c.x * 60, c.y * 60, c.z * 60);
          const f1 = clamp(N.worleySmooth(c.x * 190 + wx, c.y * 190, c.z * 190 - wx, 14) + 0.12);
          const dent = -0.07 * (1 - clamp(f1 * f1 * 1.5));
          const fade = smooth(1.0, 1.8, y) * (1 - smooth(9.0, 10.2, y));
          h += dent * fade;
          rough = 0.2 + 0.08 * clamp(f1) * fade + 0.03 * slow;
        } else {
          // Lathe-polished bands: fine concentric tool lines.
          h += 0.006 * Math.sin(y * 260 + 3 * N.noise3(th * 2, y, 0)) + 0.004 * N.noise3(th * 40, y * 300, 1);
          rough = 0.16 + 0.03 * Math.abs(Math.sin(y * 260)) + 0.02 * slow;
        }
        // Incised bands (V-grooves): two on the shoulder, two on the foot ring.
        const groove = (y0, w) => -0.12 * clamp(1 - Math.abs(y - y0) / w);
        h += groove(8.55, 0.045) + groove(8.75, 0.045) + groove(1.05, 0.04) + groove(1.22, 0.04);
        // Faint colour variation from beating and polishing; no added ageing (new piece).
        const tint = 0.03 * slow + 0.015 * N.noise3(c.x * 400, c.y * 400, c.z * 400);
        col = [metal[0] + tint, metal[1] + tint * 0.9, metal[2] + tint * 0.6];
        // Underside: rougher, slightly darker turning marks.
        if (c.ny < -0.6) { rough = 0.38 + 0.05 * slow; col = col.map((x) => x * 0.9); h += 0.01 * Math.sin(r * 200); }
      } else {
        // Inside: unpolished, darker bronze; depth darkens ambient light.
        const depth = clamp((14 - y) / 13);
        rough = 0.42 + 0.08 * slow;
        col = [0.7 + 0.04 * slow, 0.55 + 0.04 * slow, 0.38 + 0.03 * slow];
        ao = mix(1, 0.32, smooth(0.0, 0.5, depth));
        h += 0.008 * Math.sin(y * 180) + 0.006 * N.noise3(c.x * 200, c.y * 200, c.z * 200);
        if (y > 13.2) { ao = 1; rough = 0.24; col = metal.slice(); }
      }
      return { c: col, r: rough, m, h, ao };
    };
    return [
      {
        name: "kansa",
        segU: 256,
        segV: 288,
        wrapU: true,
        orient: 1,
        P,
        tex: { w: 2048, h: 2048 },
        shade,
        material: { normalStrength: 1, cavity: 0.6 },
      },
    ];
  },
};
