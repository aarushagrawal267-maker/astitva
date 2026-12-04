// Demonstration Kalamkari-style wall hanging — an original hand-drawn tree of life in madder and indigo.
import { makeNoise, smooth, mix, mulberry32 } from "../lib/noise.mjs";
import { panel } from "../lib/kit.mjs";
import { svgSampler } from "../lib/raster.mjs";

const W = 60, H = 90; // cm
const TW = 1536, TH = 2304;
const k = TW / W;
const GROUND = "#EEE1C8", RED = "#9E2F27", INDIGO = "#2C3C68", BLACK = "#2A211D", MUSTARD = "#C6982F", GREEN = "#4E6B47";

function design() {
  const rnd = mulberry32(17);
  const j = (a) => (rnd() - 0.5) * a;
  let g = `<rect width="${TW}" height="${TH}" fill="${GROUND}"/>`;
  // Border: red rules and a band of leaf arches, all drawn freehand (slight jitter).
  const rule = (inset, w, col) => `<rect x="${inset * k}" y="${inset * k}" width="${(W - 2 * inset) * k}" height="${(H - 2 * inset) * k}" fill="none" stroke="${col}" stroke-width="${w * k}"/>`;
  g += rule(1.2, 0.35, RED) + rule(5.6, 0.3, RED) + rule(6.1, 0.1, INDIGO);
  const arches = (x0, y0, x1, y1, inward) => {
    const L = Math.hypot(x1 - x0, y1 - y0), n = Math.round(L / 3.0), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
    let s = "";
    for (let i = 0; i < n; i++) {
      const a = i * (L / n), b = (i + 1) * (L / n), m = (a + b) / 2;
      const p = (t, h) => `${((x0 + ux * t + inward[0] * h) * k).toFixed(1)} ${((y0 + uy * t + inward[1] * h) * k).toFixed(1)}`;
      s += `<path d="M${p(a + 0.2, 0)} Q${p(m, 3.6 + j(0.3))} ${p(b - 0.2, 0)}" fill="none" stroke="${BLACK}" stroke-width="${0.09 * k}"/>`;
      s += `<path d="M${p(m, 0.4)} Q${p(m + 0.75, 1.5)} ${p(m, 2.7)} Q${p(m - 0.75, 1.5)} ${p(m, 0.4)}Z" fill="${RED}" stroke="${BLACK}" stroke-width="${0.07 * k}"/>`;
      s += `<circle cx="${(x0 + ux * b + inward[0] * 0.8) * k}" cy="${(y0 + uy * b + inward[1] * 0.8) * k}" r="${0.32 * k}" fill="${INDIGO}" stroke="${BLACK}" stroke-width="${0.05 * k}"/>`;
    }
    return s;
  };
  g += arches(1.6, 1.6, W - 1.6, 1.6, [0, 1]) + arches(W - 1.6, H - 1.6, 1.6, H - 1.6, [0, -1]);
  g += arches(1.6, H - 1.6, 1.6, 1.6, [1, 0]) + arches(W - 1.6, 1.6, W - 1.6, H - 1.6, [-1, 0]);
  // Mound: scalloped hill at the foot of the tree.
  const mx = W / 2, my = H - 9.5;
  g += `<path d="M${(mx - 17) * k} ${my * k} Q${mx * k} ${(my - 12) * k} ${(mx + 17) * k} ${my * k}Z" fill="${MUSTARD}" stroke="${BLACK}" stroke-width="${0.12 * k}"/>`;
  for (let row = 0; row < 5; row++) {
    const yy = my - 1.0 - row * 1.8, half = 15 - row * 3.1;
    for (let x = mx - half; x < mx + half - 0.5; x += 1.6)
      g += `<path d="M${x * k} ${yy * k} q${0.8 * k} ${-1.2 * k} ${1.6 * k} 0" fill="none" stroke="${RED}" stroke-width="${0.12 * k}"/>`;
  }
  // Tree: recursive tapering branches with leaves and flowers.
  const leaves = [], flowers = [], branches = [];
  const grow = (x, y, ang, len, w, depth) => {
    const segs = 6;
    let px = x, py = y, a = ang;
    const pts = [[px, py]];
    for (let s = 0; s < segs; s++) {
      a += j(0.18) + Math.sin(depth * 1.7 + s) * 0.05;
      px += Math.cos(a) * (len / segs); py += Math.sin(a) * (len / segs);
      pts.push([px, py]);
      if (depth >= 1 && s >= 1) leaves.push([px, py, a + (s % 2 ? 1.0 : -1.0) + j(0.3), 1.4 + rnd() * 0.9 - depth * 0.08]);
    }
    branches.push({ pts, w });
    if (depth >= 6 || len < 2.2) { flowers.push([px, py, 1.5 + rnd() * 0.6]); return; }
    const n = depth < 3 ? 3 : 2;
    for (let b = 0; b < n; b++) {
      const spread = n === 3 ? [-0.62, 0.05, 0.62][b] : b ? 0.48 : -0.48;
      grow(px, py, a + spread + j(0.2), len * (0.74 + rnd() * 0.1), w * 0.64, depth + 1);
    }
    if (depth >= 1 && rnd() > 0.35) flowers.push([pts[3][0], pts[3][1], 1.1 + rnd() * 0.4]);
  };
  grow(mx, my - 4, -Math.PI / 2, 17, 3.0, 0);
  // small dot flowers scattered over the open ground, kept clear of the tree
  const occupied = (x, y) => branches.some((b) => b.pts.some((p) => Math.hypot(p[0] - x, p[1] - y) < 3.2)) || flowers.some((f) => Math.hypot(f[0] - x, f[1] - y) < 3) || leaves.some((l) => Math.hypot(l[0] - x, l[1] - y) < 2.4) || (y > my - 12 && Math.abs(x - mx) < 18);
  for (let y = 9; y < H - 8; y += 3.4)
    for (let x = 9 + ((Math.round(y / 3.4) % 2) * 1.7); x < W - 8; x += 3.4) {
      if (occupied(x, y)) continue;
      for (let p = 0; p < 4; p++) { const a = (p / 4) * Math.PI * 2 + 0.4; g += `<circle cx="${(x + Math.cos(a) * 0.35) * k}" cy="${(y + Math.sin(a) * 0.35) * k}" r="${0.22 * k}" fill="${RED}"/>`; }
      g += `<circle cx="${x * k}" cy="${y * k}" r="${0.14 * k}" fill="${BLACK}"/>`;
    }
  const path = (pts) => pts.map((p, i) => `${i ? "L" : "M"}${(p[0] * k).toFixed(1)} ${(p[1] * k).toFixed(1)}`).join(" ");
  for (const b of branches) g += `<path d="${path(b.pts)}" fill="none" stroke="${BLACK}" stroke-width="${(b.w + 0.25) * k}" stroke-linecap="round" stroke-linejoin="round"/>`;
  for (const b of branches) g += `<path d="${path(b.pts)}" fill="none" stroke="${RED}" stroke-width="${b.w * k}" stroke-linecap="round" stroke-linejoin="round"/>`;
  for (const b of branches) if (b.w > 0.6) g += `<path d="${path(b.pts)}" fill="none" stroke="${BLACK}" stroke-width="${0.05 * k}" stroke-dasharray="${0.3 * k} ${0.45 * k}"/>`;
  for (const [x, y, a, L] of leaves) {
    const tx = x + Math.cos(a) * L, ty = y + Math.sin(a) * L, nx = -Math.sin(a) * L * 0.32, ny = Math.cos(a) * L * 0.32;
    const m = [(x + tx) / 2, (y + ty) / 2];
    const fill = rnd() > 0.45 ? GREEN : INDIGO;
    g += `<path d="M${x * k} ${y * k} Q${(m[0] + nx) * k} ${(m[1] + ny) * k} ${tx * k} ${ty * k} Q${(m[0] - nx) * k} ${(m[1] - ny) * k} ${x * k} ${y * k}Z" fill="${fill}" stroke="${BLACK}" stroke-width="${0.07 * k}"/>`;
    g += `<path d="M${x * k} ${y * k} L${(x + (tx - x) * 0.85) * k} ${(y + (ty - y) * 0.85) * k}" stroke="${GROUND}" stroke-width="${0.05 * k}"/>`;
  }
  for (const [x, y, r] of flowers) {
    const n = 7 + Math.floor(rnd() * 3), rot = rnd() * 360;
    let f = "";
    for (let p = 0; p < n; p++) f += `<ellipse cx="0" cy="${-r * 0.62 * k}" rx="${r * 0.3 * k}" ry="${r * 0.45 * k}" fill="${RED}" stroke="${BLACK}" stroke-width="${0.06 * k}" transform="rotate(${(p / n) * 360})"/>`;
    f += `<circle r="${r * 0.36 * k}" fill="${MUSTARD}" stroke="${BLACK}" stroke-width="${0.06 * k}"/>`;
    for (let p = 0; p < 6; p++) f += `<circle cx="${Math.cos(p) * r * 0.18 * k}" cy="${Math.sin(p) * r * 0.18 * k}" r="${0.07 * k}" fill="${BLACK}"/>`;
    g += `<g transform="translate(${x * k} ${y * k}) rotate(${rot})">${f}</g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${TW}" height="${TH}">${g}</svg>`;
}

export default {
  slug: "kalamkari-wall-hanging",
  title: "Demonstration Kalamkari-style wall hanging",
  craftSlug: "kalamkari",
  craftFamily: "Kalamkari (pen-drawn, mordant-dyed cotton)",
  craftCode: "KALAM",
  displayType: "FLAT",
  arPlacement: "WALL",
  weightG: 250,
  materials: ["Cotton", "Natural dyes (madder, indigo, pomegranate rind)", "Iron black"],
  finish: "Drawn with a bamboo pen, mordanted, dyed and washed",
  description:
    "A cotton wall hanging 60 cm wide and 90 cm long. A tree of life rises from a scalloped ochre mound: its red trunk divides again and again into branches carrying green and indigo leaves and red flowers with ochre centres, all outlined in iron black with a freely drawn line. A border of black arches with red leaves and indigo dots runs around the edge between red rules. The cloth hangs with gentle folds.",
  studio: { keyAz: -46, keyEl: 30 },
  camera: {
    hero: { azimuth: -6, elevation: 2, fill: 0.68, maxWidth: 0.86, centreY: 0 },
    details: [
      { label: "Flowers and leaves, pen line", target: [0.06, 0.52, 0.004], azimuth: -8, elevation: 2, height: 0.16 },
      { label: "Border and mound", target: [-0.2, 0.08, 0.004], azimuth: -10, elevation: 3, height: 0.17 },
    ],
  },
  async surfaces() {
    const N = makeNoise(103);
    const art = await svgSampler(design(), TW, TH);
    return panel({
      name: "kalam", width: W / 100, height: H / 100, thick: 0.003, seg: [120, 180], tex: [TW, TH],
      // hangs from the top edge: soft vertical folds that deepen towards the hem
      frontDisp: (u, v) => (0.004 + 0.004 * v) * (0.5 + 0.5 * Math.sin(u * Math.PI * 7 + 0.6 + 0.8 * N.noise3(u * 2, v * 1.5, 0))) + 0.0012 * N.fbm(u * 6, v * 5, 4, 3),
      front: (c) => {
        const s = art.sample(c.u, c.v);
        const n = N.fbm(c.u * 30, c.v * 45, 2, 4);
        const warp = N.noise3(c.u * 1500, c.v * 20, 0), weft = N.noise3(c.u * 20, c.v * 2250, 5);
        const blot = smooth(0.1, 0.5, N.fbm(c.u * 70, c.v * 105, 8, 3));
        const dyed = 1 - Math.min(1, (s[0] + s[1] + s[2]) / 3 / 0.9);
        const col = [0, 1, 2].map((i) => {
          const base = s[i] * (1 + 0.06 * n + 0.03 * warp + 0.03 * weft);
          return mix(base, base * 1.12, 0.35 * blot * dyed); // uneven dye take-up
        });
        return { c: col, r: 0.9, m: 0, h: 0.05 * warp + 0.05 * weft + 0.02 * n };
      },
      edge: (c) => ({ c: [0.62, 0.22, 0.18], r: 0.9, m: 0, h: 0 }),
      back: () => ({ c: [0.85, 0.78, 0.66], r: 0.95, m: 0, h: 0 }),
      material: { cavity: 0.0, textureQuality: 84, doubleSided: true },
    });
  },
};
