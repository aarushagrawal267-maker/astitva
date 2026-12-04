// Demonstration Channapatna-style spinning tops (set of three) — lathe-turned wood, friction-applied lac.
import { makeNoise, smooth, mix } from "../lib/noise.mjs";
import { profile, lathe } from "../lib/surface.mjs";

const cm = (pts) => pts.map(([r, y]) => [r / 100, y / 100]);
const C = { red: [0.74, 0.11, 0.08], yellow: [0.93, 0.68, 0.1], green: [0.1, 0.43, 0.22], black: [0.12, 0.1, 0.09], ivory: [0.9, 0.84, 0.7] };

// Colour bands by local height (cm): [from, to, colour]
const SCHEMES = [
  [[0.75, 2.55, "red"], [2.55, 2.85, "black"], [2.85, 3.25, "yellow"], [3.25, 3.4, "black"], [3.4, 4.45, "red"], [4.45, 5.3, "green"], [5.3, 6.2, "yellow"]],
  [[0.75, 2.4, "yellow"], [2.4, 2.6, "red"], [2.6, 3.35, "green"], [3.35, 3.55, "red"], [3.55, 4.45, "yellow"], [4.45, 5.25, "red"], [5.25, 6.2, "black"]],
  [[0.75, 2.6, "green"], [2.6, 2.75, "yellow"], [2.75, 3.3, "red"], [3.3, 3.45, "yellow"], [3.45, 4.45, "green"], [4.45, 5.3, "yellow"], [5.3, 6.2, "red"]],
];

export default {
  slug: "channapatna-spinning-top",
  title: "Demonstration Channapatna-style spinning tops (set of three)",
  craftSlug: "channapatna",
  craftFamily: "Channapatna lacquerware (turned wood, lac)",
  craftCode: "CHANNA",
  displayType: "FIGURE",
  arPlacement: "FLOOR",
  weightG: 120,
  materials: ["Turned soft wood", "Lac with natural colours"],
  finish: "Coloured lac pressed on while the piece spins, then leaf-burnished to a gloss",
  description:
    "Three lathe-turned spinning tops, each about 6 cm tall and 5.5 cm across, shown lying at rest. Each has a pointed wooden tip, a broad shoulder and a short stem for spinning, banded in glossy lac: one mostly red, one yellow and one green, with thin black, red and yellow rings. The tips are left as bare pale wood.",
  camera: {
    hero: { azimuth: -18, elevation: 24, fill: 0.36, maxWidth: 0.78 },
    details: [
      { label: "Lac bands and burnish", target: [-0.035, 0.026, 0.01], azimuth: -24, elevation: 18, height: 0.06 },
      { label: "Wooden tip and stem", target: [0.03, 0.022, -0.01], azimuth: 10, elevation: 22, height: 0.06 },
    ],
    craft: { azimuth: -8, elevation: 40, fill: 0.34, maxWidth: 0.78 },
  },
  surfaces() {
    const N = makeNoise(71);
    const prof = profile(cm([
      [0, 0], [0.22, 0.12], [0.6, 0.6], [1.4, 1.5], [2.3, 2.4], [2.75, 2.95], [2.76, 3.15], [2.5, 3.6], [1.9, 4.05], [1.0, 4.3],
      [0.55, 4.42], [0.46, 4.55], [0.45, 5.55], [0.56, 5.72], [0.52, 5.95], [0.3, 6.06], [0, 6.08],
    ]), 2048);
    const base = lathe(prof);
    const tilt = -Math.atan2(3.05, 2.75);
    const place = [
      { yaw: 0.45, at: [-3.6, 0.6] },
      { yaw: 2.6, at: [3.4, -1.2] },
      { yaw: -1.2, at: [0.4, 3.3] },
    ];
    return place.map((pl, k) => {
      const ct = Math.cos(tilt), st = Math.sin(tilt), cy = Math.cos(pl.yaw), sy = Math.sin(pl.yaw);
      const T = (p) => {
        let [x, y, z] = p;
        [x, y] = [x * ct - y * st, x * st + y * ct];
        [x, z] = [x * cy + z * sy, -x * sy + z * cy];
        return [x, y, z];
      };
      let minY = Infinity;
      for (let i = 0; i <= 64; i++) for (let j = 0; j <= 128; j++) minY = Math.min(minY, T(base(i / 64, j / 128))[1]);
      const P = (u, v) => { const [x, y, z] = T(base(u, v)); return [x + pl.at[0] / 100, y - minY, z + pl.at[1] / 100]; };
      const scheme = SCHEMES[k];
      return {
        name: `top-${k + 1}`, segU: 160, segV: 170, wrapU: true, orient: 1, P, tex: { w: 1024, h: 1024 },
        shade: (c) => {
          const [r0, yl] = prof.at(c.v);
          const y = yl * 100, th = c.u * Math.PI * 2;
          const n = N.fbm(Math.cos(th) * 3 + k * 7, y * 4, Math.sin(th) * 3, 3);
          if (y < 0.75 + 0.03 * N.noise3(th, k, 0)) {
            // bare wood tip with fine turning lines
            const g = 0.04 * N.noise3(c.x * 3000, c.y * 200, c.z * 3000);
            return { c: [0.8 + g, 0.66 + g, 0.47 + g * 0.8], r: 0.5, m: 0, h: 0.008 * Math.sin(y * 300) };
          }
          let col = C.ivory;
          for (const [a, b, name] of scheme) if (y >= a && y < b) col = C[name];
          // friction-applied lac: streaks around the turn and softened band edges
          const streak = 0.06 * N.noise3(Math.cos(th) * 1.2 + k, y * 30, Math.sin(th) * 1.2) + 0.03 * n;
          let edgeMix = 0;
          for (const [a] of scheme) edgeMix = Math.max(edgeMix, smooth(0.035, 0.0, Math.abs(y - a)));
          col = col.map((q) => q * (1 + streak));
          col = col.map((q) => mix(q, q * 0.75, edgeMix));
          return { c: col, r: 0.26 + 0.08 * Math.abs(n), m: 0, h: 0.01 * n + 0.004 * N.noise3(c.x * 900, c.y * 900, c.z * 900) - 0.02 * edgeMix };
        },
        material: { clearcoat: 1, clearcoatRoughness: 0.07, cavity: 0.2 },
      };
    });
  },
};
