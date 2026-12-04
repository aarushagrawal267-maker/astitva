// Demonstration Dhokra-style horse — an abstract standing horse in lost-wax brass, wax-thread surface.
import { makeNoise, clamp, smooth } from "../lib/noise.mjs";
import { tube } from "../lib/surface.mjs";
import { dhokra, thread, coil } from "../lib/kit.mjs";

const v3 = (p) => p.map((q) => q / 100); // cm → m

export default {
  slug: "dhokra-horse",
  title: "Demonstration Dhokra-style horse",
  craftSlug: "dhokra",
  craftFamily: "Dhokra (lost-wax brass casting)",
  craftCode: "DHOKRA",
  displayType: "FIGURE",
  arPlacement: "FLOOR",
  weightG: 1100,
  materials: ["Brass (lost-wax cast)"],
  finish: "Cast skin left as cast; wax-thread crowns burnished, dark patina kept in the recesses",
  description:
    "An abstract standing horse about 22 cm tall, cast in brass by the lost-wax method. The barrel body, legs, tall neck and tail are wound with fine wax-thread lines; a saddle cloth of coiled threads sits on the back, and coiled eyes and tall pointed ears mark the head. Raised threads are burnished bright; the recesses keep a dark brown casting patina.",
  studio: { camAz: 32 },
  camera: {
    hero: { azimuth: 32, elevation: 14, fill: 0.6 },
    details: [
      { label: "Head, coiled eye and ears", target: [0.075, 0.175, 0.01], azimuth: 40, elevation: 10, height: 0.085 },
      { label: "Coiled saddle cloth", target: [-0.01, 0.12, 0.0], azimuth: 20, elevation: 34, height: 0.08 },
    ],
    craft: { azimuth: 70, elevation: 10, fill: 0.62 },
  },
  surfaces() {
    const N = makeNoise(23);
    const parts = [];
    const add = (name, ctrl, radius, pattern, segU, segV, tex) => {
      const t = tube(ctrl.map(v3), radius, { disp: (u, v) => 0.00035 * N.noise3(u * 6, v * 9, ctrl.length) });
      parts.push({
        name, segU, segV, wrapU: true, orient: t.orient, P: t.P, tex: { w: tex[0], h: tex[1] },
        shade: (c) => {
          const s = c.v * t.length * 1000; // mm along the part
          const [rel, rec] = pattern(c, s);
          return dhokra(N, c, rel, rec);
        },
        material: { cavity: 0.5, normalStrength: 1, textureQuality: 78 },
      });
    };
    const capped = (r0, r1, a = 0.06, b = 0.06) => (v) => {
      const base = r0 + (r1 - r0) * v;
      const capA = v < a ? Math.sqrt(clamp(1 - ((a - v) / a) ** 2)) : 1;
      const capB = v > 1 - b ? Math.sqrt(clamp(1 - ((v - (1 - b)) / b) ** 2)) : 1;
      return (base / 100) * Math.max(0.02, capA * capB);
    };
    const footed = (r0, r1) => (v) => {
      const flare = smooth(0.86, 1, v) * 0.18;
      const top = v < 0.05 ? Math.sqrt(clamp(1 - ((0.05 - v) / 0.05) ** 2)) : 1;
      const end = v > 0.993 ? 0.02 : 1;
      return ((r0 + (r1 - r0) * v + flare) / 100) * Math.max(0.02, top) * end;
    };
    const rings = (pitch) => (c, s) => { const t = thread(s / pitch, 0.7); return [t * 0.9, smooth(0.35, 0.05, t)]; };

    // Body: barrel along X, threads wound in three bands; coiled saddle cloth on top.
    add("body", [[-6.6, 10.2, 0], [-3, 10.6, 0], [1, 10.7, 0], [5.4, 10.5, 0]],
      (v) => (3.05 / 100) * Math.max(0.02, Math.sqrt(clamp(1 - (2 * v - 1) ** 8))) * (1 - 0.12 * (2 * v - 1) ** 2),
      (c, s) => {
        const x = c.x * 100;
        let rel = 0, rec = 0;
        for (const x0 of [-5.0, -2.6, 3.0]) if (Math.abs(x - x0) < 0.55) { const t = thread((x - x0) / 0.18 + 0.5, 0.8); rel = Math.max(rel, t); rec = Math.max(rec, smooth(0.35, 0.05, t)); }
        // saddle cloth: coils on the top of the back
        if (c.ny > 0.25 && x > -2.0 && x < 2.2) {
          const gx = x / 1.05, gz = (c.z * 100) / 1.05;
          const cx = Math.round(gx), cz = Math.round(gz);
          const k = coil(gx - cx, gz - cz, 0.5, 0.16);
          rel = Math.max(rel, k);
          rec = Math.max(rec, Math.hypot(gx - cx, gz - cz) < 0.5 ? smooth(0.3, 0.05, k) : 0.6);
          const edge = Math.min(x + 2.0, 2.2 - x);
          if (edge < 0.25) rel = Math.max(rel, thread(edge / 0.12, 0.8));
        }
        // belly seam where the core was supported
        if (c.ny < -0.85) rec = 0.3 * smooth(-0.85, -1, c.ny);
        return [rel, rec];
      }, 192, 128, [1024, 768]);
    // Neck rising to the head; wound threads all along, a coiled mane ridge.
    add("neck", [[3.6, 11.5, 0], [5.0, 14.5, 0], [6.3, 17.2, 0], [7.0, 18.0, 0]], capped(1.7, 1.25, 0.04, 0.12), (c, s) => {
      const t0 = thread(s / 1.7, 0.7);
      let rel = t0 * 0.85;
      const rec = smooth(0.3, 0.05, t0);
      if (c.nx < -0.55 && c.ny > 0.2) { const cy = (s % 6) - 3; rel = Math.max(rel, coil(cy / 3, 0, 0.9, 0.18)); }
      return [rel, rec];
    }, 128, 96, [512, 512]);
    // Head: muzzle forward and down; coiled eyes.
    add("head", [[6.4, 17.9, 0], [7.8, 17.6, 0], [9.0, 16.6, 0], [9.6, 15.9, 0]], capped(1.35, 0.85, 0.08, 0.14), (c) => {
      const x = c.x * 100, y = c.y * 100, z = c.z * 100;
      let rel = 0;
      for (const sz of [-1, 1]) {
        const dz = z - sz * 1.15;
        if (Math.abs(dz) < 0.8) rel = Math.max(rel, coil(x - 7.75, y - 17.95, 0.5, 0.13));
      }
      if (x > 9.0) rel = Math.max(rel, thread(x / 0.17, 0.8) * smooth(9.0, 9.2, x)); // nose band
      return [rel, 0];
    }, 96, 64, [512, 512]);
    // Tall pointed ears.
    for (const sz of [-1, 1])
      add(`ear-${sz < 0 ? "l" : "r"}`, [[6.7, 18.0, sz * 0.6], [6.5, 20.0, sz * 0.85], [6.3, 22.0, sz * 1.0]], capped(0.55, 0.05, 0.02, 0.04),
        (c, s) => [thread(s / 1.4, 0.8) * 0.6, 0], 48, 40, [256, 256]);
    // Legs: slightly splayed, small flared hooves, flat underside.
    for (const [lx, sz] of [[3.9, -1], [3.9, 1], [-4.4, -1], [-4.4, 1]])
      add(`leg-${lx > 0 ? "f" : "b"}${sz < 0 ? "l" : "r"}`, [[lx, 9.6, sz * 1.45], [lx + 0.15 * Math.sign(lx), 4.8, sz * 1.62], [lx + 0.2 * Math.sign(lx), 1.2, sz * 1.68], [lx + 0.2 * Math.sign(lx), 0.0, sz * 1.68]], footed(0.82, 0.58),
        rings(1.6), 64, 96, [256, 768]);
    // Tail: drooping, wound.
    add("tail", [[-6.0, 11.4, 0], [-7.4, 10.8, 0], [-8.1, 8.6, 0], [-8.0, 5.8, 0]], capped(0.6, 0.38, 0.05, 0.08), rings(1.5), 48, 96, [256, 512]);
    return parts;
  },
};
