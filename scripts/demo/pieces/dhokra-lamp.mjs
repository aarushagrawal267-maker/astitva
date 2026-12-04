// Demonstration Dhokra-style hanging lamp — a lamp dish on three twisted-wire hangers with a bird finial.
import { makeNoise, clamp, smooth } from "../lib/noise.mjs";
import { tube, profile, lathe } from "../lib/surface.mjs";
import { dhokra, thread, coil } from "../lib/kit.mjs";

const v3 = (p) => p.map((q) => q / 100);
const cm = (pts) => pts.map(([r, y]) => [r / 100, y / 100]);

export default {
  slug: "dhokra-lamp",
  title: "Demonstration Dhokra-style hanging lamp",
  craftSlug: "dhokra",
  craftFamily: "Dhokra (lost-wax brass casting)",
  craftCode: "DHOKRA",
  displayType: "VESSEL",
  arPlacement: "FLOOR",
  weightG: 750,
  materials: ["Brass (lost-wax cast)"],
  finish: "Cast skin with burnished thread crowns; dark patina in the recesses",
  description:
    "A small hanging oil lamp about 30 cm tall in lost-wax brass. A shallow lamp dish, banded with wax-thread lines and a ring of coils, hangs from three twisted-wire hangers that meet in a short stem. A small bird sits on top as the finial, with a ring on its back for a chain. Shown standing on its dish.",
  camera: {
    hero: { azimuth: -24, elevation: 14, fill: 0.62 },
    details: [
      { label: "Bird finial", target: [0.002, 0.277, 0], azimuth: -50, elevation: 8, height: 0.075 },
      { label: "Lamp dish and coil band", target: [0, 0.028, 0.03], azimuth: -20, elevation: 22, height: 0.085 },
    ],
  },
  surfaces() {
    const N = makeNoise(31);
    const parts = [];
    const shadeWith = (pattern, len = 1) => (c) => {
      const [rel, rec] = pattern(c, c.v * len * 1000);
      return dhokra(N, c, rel, rec);
    };
    const mat = { cavity: 0.5, textureQuality: 80 };

    // Dish (lathe), 12 cm across, 3.6 cm deep, with a foot ring.
    const prof = profile(cm([
      [0, 0.25], [1.5, 0.22], [2.4, 0.05], [2.6, 0.0], [2.8, 0.2], [3.0, 0.6], [4.3, 1.4], [5.1, 2.6], [5.35, 3.6],
      [5.4, 4.05], [5.2, 4.12], [4.95, 3.85], [4.6, 2.8], [3.8, 1.9], [2.2, 1.25], [0, 1.15],
    ]), 2048);
    const sRim = prof.ctrlS[10];
    parts.push({
      name: "dish", segU: 192, segV: 160, wrapU: true, orient: 1,
      P: lathe(prof, {
        disp: (th, v, r, y) => {
          // five pinched wick lips on the rim, set between the hanger lugs
          let lip = 0;
          for (let k = 0; k < 5; k++) {
            const a = Math.PI / 2 + Math.PI / 5 + (k / 5) * Math.PI * 2;
            const d = Math.atan2(Math.sin(th - a), Math.cos(th - a));
            lip += Math.exp(-((d / 0.13) ** 2));
          }
          return 0.0004 * N.noise3(Math.cos(th) * 4, y * 50, Math.sin(th) * 4) + 0.0085 * lip * smooth(0.022, 0.036, y);
        },
      }),
      tex: { w: 1024, h: 1024 },
      shade: (c) => {
        const y = c.y * 100, th = Math.atan2(-c.z, c.x);
        let rel = 0, rec = 0;
        if (c.v < sRim) {
          // three thread rings, a band of coils, two more rings
          for (const y0 of [0.85, 1.05, 1.25, 3.25, 3.45]) { const t = thread((y - y0) / 0.18 + 0.5, 0.8) * (Math.abs(y - y0) < 0.09 ? 1 : 0); rel = Math.max(rel, t); }
          if (y > 1.55 && y < 2.95) {
            const k = 22, a = ((th / (Math.PI * 2)) * k + 10) % 1;
            const dx = (a - 0.5) * ((2 * Math.PI * 4.8) / k), dy = y - 2.25;
            const cc = coil(dx, dy, 0.52, 0.13);
            rel = Math.max(rel, cc);
            rec = Math.hypot(dx, dy) < 0.52 ? smooth(0.3, 0.05, cc) : 0.15;
          }
        } else rec = 0.25 * smooth(3.8, 1.2, y); // inside: soot-dark and dull towards the floor
        return dhokra(N, c, rel, rec);
      },
      material: mat,
    });
    // Three twisted-wire hangers from the rim lugs to the stem.
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
      const p = (r, y) => [r * Math.cos(a), y, -r * Math.sin(a)];
      const t = tube([p(5.15, 3.9), p(5.0, 6), p(4.3, 12), p(2.2, 19), p(0.6, 23.6), p(0.25, 24.6)].map(v3), (v) => (0.32 / 100) * (v > 0.985 ? 0.3 : 1) * (v < 0.01 ? 0.5 : 1));
      const len = t.length;
      parts.push({
        name: `hanger-${k + 1}`, segU: 24, segV: 200, wrapU: true, orient: t.orient, P: t.P, tex: { w: 128, h: 1024 },
        // two twisted strands: helical grooves
        shade: (c) => {
          const s = c.v * len * 1000;
          const tw = thread(c.u * 2 + s / 4.2, 0.6);
          return dhokra(N, c, tw * 0.8, smooth(0.3, 0.05, tw));
        },
        material: mat,
      });
    }
    // Stem with a collar where the hangers meet.
    const stem = tube([[0, 23.4, 0], [0, 25.0, 0], [0, 26.7, 0]].map(v3), (v) => ((0.55 + 0.35 * Math.exp(-(((v - 0.22) / 0.08) ** 2))) / 100) * (v > 0.97 ? 0.6 : 1) * (v < 0.03 ? 0.5 : 1));
    parts.push({
      name: "stem", segU: 48, segV: 64, wrapU: true, orient: stem.orient, P: stem.P, tex: { w: 256, h: 256 },
      shade: shadeWith((c, s) => { const t = thread(s / 1.3, 0.7); return [t * 0.8, smooth(0.3, 0.05, t)]; }, stem.length),
      material: mat,
    });
    // Bird finial: tail → body → head → beak.
    const bird = tube([[-2.4, 27.4, 0], [-1.2, 26.9, 0], [0.2, 26.95, 0], [1.3, 27.6, 0], [1.75, 28.55, 0], [2.25, 28.65, 0], [2.75, 28.5, 0]].map(v3), (v) => {
      const r = v < 0.25 ? 0.22 + (v / 0.25) * 0.6 : v < 0.55 ? 0.82 + 0.3 * Math.sin(((v - 0.25) / 0.3) * Math.PI) : v < 0.68 ? 0.82 - ((v - 0.55) / 0.13) * 0.32 : v < 0.86 ? 0.5 + 0.12 * Math.sin(((v - 0.68) / 0.18) * Math.PI) : 0.5 * (1 - (v - 0.86) / 0.14) + 0.02;
      const capA = v < 0.03 ? Math.sqrt(clamp(1 - ((0.03 - v) / 0.03) ** 2)) : 1;
      return (Math.max(0.03, r) / 100) * Math.max(0.05, capA) * (1 + (v < 0.25 ? 0 : 0));
    });
    parts.push({
      name: "bird", segU: 96, segV: 160, wrapU: true, orient: bird.orient, P: bird.P, tex: { w: 512, h: 512 },
      shade: (c) => {
        const x = c.x * 100, y = c.y * 100, z = c.z * 100;
        let rel = 0, rec = 0;
        if (x < -0.9) { const t = thread(z / 0.16 + 0.5, 0.8); rel = t * 0.8; rec = smooth(0.3, 0.05, t); } // tail feathers
        else if (x < 1.1 && c.ny > -0.2) { // wing coils
          const k = coil((x + 0.0) / 1, (y - 27.6) / 1, 0.7, 0.14);
          rel = k; rec = Math.hypot(x, y - 27.6) < 0.7 ? smooth(0.3, 0.05, k) : 0;
        }
        for (const sz of [-1, 1]) if (Math.abs(z - sz * 0.45) < 0.4) rel = Math.max(rel, coil(x - 2.05, y - 28.78, 0.2, 0.08)); // eyes
        return dhokra(N, c, rel, rec);
      },
      material: mat,
    });
    // Suspension ring on the bird's back.
    const ring = [];
    for (let k = 0; k <= 24; k++) { const a = (k / 24) * Math.PI * 2; ring.push([0.3 + 0.62 * Math.sin(a), 28.3 + 0.62 * (1 - Math.cos(a)), 0]); }
    const rt = tube(ring.map(v3), () => 0.17 / 100);
    parts.push({
      name: "ring", segU: 24, segV: 96, wrapU: true, orient: rt.orient, P: rt.P, tex: { w: 128, h: 256 },
      shade: (c) => dhokra(N, c, 0.9, 0), material: mat,
    });
    return parts;
  },
};
