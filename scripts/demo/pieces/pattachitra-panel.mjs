// Demonstration Pattachitra-style painted panel — original non-figurative composition (no deities,
// no narrative scene): layered borders, a pair of fish circling a flower, on a red ground.
import { makeNoise, smooth, mix, mulberry32 } from "../lib/noise.mjs";
import { panel } from "../lib/kit.mjs";
import { svgSampler } from "../lib/raster.mjs";

const W = 60, H = 45; // cm
const TW = 2048, TH = 1536;
const k = TW / W; // px per cm
const RED = "#A92A1D", YEL = "#D9A23A", WHT = "#F1E9D6", BLK = "#1E1A18", BLUE = "#2D4C7A";

function design() {
  const rnd = mulberry32(5);
  let g = `<rect width="${TW}" height="${TH}" fill="${BLK}"/>`;
  const rect = (inset, fill) => `<rect x="${inset * k}" y="${inset * k}" width="${(W - 2 * inset) * k}" height="${(H - 2 * inset) * k}" fill="${fill}"/>`;
  // Border 1: black with white dot rows (0–1.4 cm)
  const dots = (inset, step, r, fill) => {
    let s = "";
    const L = [[inset, inset, W - inset, inset], [W - inset, inset, W - inset, H - inset], [W - inset, H - inset, inset, H - inset], [inset, H - inset, inset, inset]];
    for (const [x0, y0, x1, y1] of L) {
      const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / step);
      for (let i = 0; i < n; i++) { const t = i / n; s += `<circle cx="${(x0 + (x1 - x0) * t) * k}" cy="${(y0 + (y1 - y0) * t) * k}" r="${r * k}" fill="${fill}"/>`; }
    }
    return s;
  };
  g += dots(0.45, 0.55, 0.1, WHT) + dots(0.95, 0.55, 0.1, WHT);
  // Border 2: ochre band with a flowering creeper (1.4–4.0 cm)
  g += rect(1.4, BLK) + rect(1.5, YEL) + rect(3.9, BLK);
  const creeper = (x0, y0, x1, y1, amp) => {
    const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux;
    const step = 2.4, n = Math.floor(L / step);
    let d = "", s = "";
    for (let i = 0; i <= n * 8; i++) {
      const t = (i / (n * 8)) * L, w = Math.sin((t / step) * Math.PI) * amp;
      d += `${i ? "L" : "M"}${((x0 + ux * t + nx * w) * k).toFixed(1)} ${((y0 + uy * t + ny * w) * k).toFixed(1)} `;
    }
    s += `<path d="${d}" fill="none" stroke="${BLK}" stroke-width="${0.13 * k}"/>`;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) * step, side = i % 2 ? 1 : -1;
      const cx = x0 + ux * t + nx * side * amp * 0.25, cy = y0 + uy * t + ny * side * amp * 0.25;
      const lx = cx + nx * side * 0.55, ly = cy + ny * side * 0.55;
      const ang = (Math.atan2(ny * side, nx * side) * 180) / Math.PI;
      s += `<ellipse cx="${lx * k}" cy="${ly * k}" rx="${0.55 * k}" ry="${0.26 * k}" fill="${RED}" stroke="${BLK}" stroke-width="${0.06 * k}" transform="rotate(${ang} ${lx * k} ${ly * k})"/>`;
      const fx = x0 + ux * (t + step / 2) - nx * side * 0.05, fy = y0 + uy * (t + step / 2) - ny * side * 0.05;
      for (let p = 0; p < 5; p++) { const a = (p / 5) * Math.PI * 2; s += `<circle cx="${(fx + Math.cos(a) * 0.22) * k}" cy="${(fy + Math.sin(a) * 0.22) * k}" r="${0.16 * k}" fill="${WHT}" stroke="${BLK}" stroke-width="${0.04 * k}"/>`; }
      s += `<circle cx="${fx * k}" cy="${fy * k}" r="${0.1 * k}" fill="${RED}"/>`;
    }
    return s;
  };
  g += creeper(2.7, 2.7, W - 2.7, 2.7, 0.7) + creeper(W - 2.7, H - 2.7, 2.7, H - 2.7, 0.7) + creeper(2.7, H - 4.4, 2.7, 4.4, 0.7) + creeper(W - 2.7, 4.4, W - 2.7, H - 4.4, 0.7);
  for (const [cx, cy] of [[2.7, 2.7], [W - 2.7, 2.7], [2.7, H - 2.7], [W - 2.7, H - 2.7]]) {
    g += `<circle cx="${cx * k}" cy="${cy * k}" r="${0.95 * k}" fill="${RED}" stroke="${BLK}" stroke-width="${0.08 * k}"/><circle cx="${cx * k}" cy="${cy * k}" r="${0.45 * k}" fill="${WHT}" stroke="${BLK}" stroke-width="${0.06 * k}"/>`;
  }
  // Border 3: sawtooth (4.0–4.7 cm)
  g += rect(4.05, WHT);
  let saw = "";
  const sawRow = (x0, y0, x1, y1, inward) => {
    const L = Math.hypot(x1 - x0, y1 - y0), n = Math.round(L / 0.6), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
    for (let i = 0; i < n; i++) {
      const a = i * (L / n), b = (i + 0.5) * (L / n), c = (i + 1) * (L / n);
      saw += `<path d="M${(x0 + ux * a) * k} ${(y0 + uy * a) * k} L${(x0 + ux * b + inward[0] * 0.5) * k} ${(y0 + uy * b + inward[1] * 0.5) * k} L${(x0 + ux * c) * k} ${(y0 + uy * c) * k}Z" fill="${BLK}"/>`;
    }
  };
  sawRow(4.05, 4.05, W - 4.05, 4.05, [0, 1]); sawRow(W - 4.05, H - 4.05, 4.05, H - 4.05, [0, -1]);
  sawRow(4.05, H - 4.05, 4.05, 4.05, [1, 0]); sawRow(W - 4.05, 4.05, W - 4.05, H - 4.05, [-1, 0]);
  g += saw + rect(4.75, BLK) + rect(4.9, RED);
  // Field: scattered five-dot flowers
  const cx = W / 2, cy = H / 2;
  for (let y = 6.2; y < H - 5.6; y += 2.2)
    for (let x = 6.2 + ((y * 7) % 2.2) * 0.5; x < W - 5.6; x += 2.2) {
      if (Math.hypot((x - cx) / 1.0, (y - cy) / 1.0) < 13.6) continue;
      const jx = x + (rnd() - 0.5) * 0.3, jy = y + (rnd() - 0.5) * 0.3;
      for (let p = 0; p < 5; p++) { const a = (p / 5) * Math.PI * 2 + rnd(); g += `<circle cx="${(jx + Math.cos(a) * 0.2) * k}" cy="${(jy + Math.sin(a) * 0.2) * k}" r="${0.12 * k}" fill="${WHT}"/>`; }
      g += `<circle cx="${jx * k}" cy="${jy * k}" r="${0.08 * k}" fill="${YEL}"/>`;
    }
  // Corner fans
  for (const [fx, fy, rot] of [[4.9, 4.9, 0], [W - 4.9, 4.9, 90], [W - 4.9, H - 4.9, 180], [4.9, H - 4.9, 270]]) {
    let f = "";
    for (let p = 0; p < 5; p++) {
      const a = ((p + 0.5) / 5) * 90;
      f += `<ellipse cx="${2.3 * k}" cy="0" rx="${1.5 * k}" ry="${0.5 * k}" fill="${p % 2 ? YEL : WHT}" stroke="${BLK}" stroke-width="${0.07 * k}" transform="rotate(${a})"/>`;
    }
    f += `<circle r="${1.05 * k}" fill="${YEL}" stroke="${BLK}" stroke-width="${0.08 * k}"/><circle r="${0.5 * k}" fill="${RED}" stroke="${BLK}" stroke-width="${0.06 * k}"/>`;
    g += `<g transform="translate(${fx * k} ${fy * k}) rotate(${rot})">${f}</g>`;
  }
  // Medallion: petal ring, ochre band, black ground, two fish circling a flower
  const M = (s) => `<g transform="translate(${cx * k} ${cy * k})">${s}</g>`;
  let m = `<circle r="${13.2 * k}" fill="${WHT}" stroke="${BLK}" stroke-width="${0.12 * k}"/>`;
  for (let p = 0; p < 36; p++) {
    const a = (p / 36) * 360;
    m += `<path d="M0 ${-11.4 * k} Q${0.7 * k} ${-12.4 * k} 0 ${-13.15 * k} Q${-0.7 * k} ${-12.4 * k} 0 ${-11.4 * k}Z" fill="${RED}" stroke="${BLK}" stroke-width="${0.05 * k}" transform="rotate(${a})"/>`;
  }
  m += `<circle r="${11.3 * k}" fill="${YEL}" stroke="${BLK}" stroke-width="${0.1 * k}"/><circle r="${10.2 * k}" fill="${BLK}"/>`;
  for (let p = 0; p < 48; p++) m += `<circle cx="0" cy="${-10.75 * k}" r="${0.16 * k}" fill="${RED}" transform="rotate(${p * 7.5})"/>`;
  const fish = () => {
    // body along an arc, head at angle 0 (pointing clockwise), tail fan
    let f = `<path d="M${7.6 * k} ${-0.2 * k} C${7.2 * k} ${-3.4 * k} ${3.8 * k} ${-6.6 * k} ${0.4 * k} ${-7.4 * k} C${-0.6 * k} ${-6.0 * k} ${3.6 * k} ${-3.5 * k} ${5.0 * k} ${-0.2 * k} C${5.4 * k} ${0.8 * k} ${7.4 * k} ${0.8 * k} ${7.6 * k} ${-0.2 * k}Z" fill="${WHT}" stroke="${BLK}" stroke-width="${0.1 * k}"/>`;
    f += `<path d="M${0.9 * k} ${-7.1 * k} L${-1.7 * k} ${-8.8 * k} Q${-1.0 * k} ${-7.2 * k} ${-2.0 * k} ${-5.8 * k} Z" fill="${YEL}" stroke="${BLK}" stroke-width="${0.08 * k}"/>`;
    for (let r = 0; r < 7; r++) {
      const t = 0.2 + r * 0.1, px = 6.6 - r * 0.95, py = -1.2 - r * 0.85;
      f += `<path d="M${(px - 0.5) * k} ${(py - 0.2) * k} Q${px * k} ${(py + 0.4) * k} ${(px + 0.5) * k} ${(py + 0.2) * k}" fill="none" stroke="${BLK}" stroke-width="${0.05 * k}" opacity="${0.9 - t * 0.2}"/>`;
    }
    f += `<circle cx="${6.75 * k}" cy="${-0.55 * k}" r="${0.32 * k}" fill="${BLK}"/><circle cx="${6.8 * k}" cy="${-0.6 * k}" r="${0.1 * k}" fill="${WHT}"/>`;
    f += `<path d="M${4.6 * k} ${-3.2 * k} q${0.9 * k} ${0.9 * k} ${0.3 * k} ${1.9 * k}" fill="${RED}" stroke="${BLK}" stroke-width="${0.06 * k}"/>`;
    return f;
  };
  m += `<g transform="rotate(10)">${fish()}</g><g transform="rotate(190)">${fish()}</g>`;
  for (let p = 0; p < 8; p++) m += `<ellipse cx="0" cy="${-1.25 * k}" rx="${0.45 * k}" ry="${0.95 * k}" fill="${p % 2 ? RED : YEL}" stroke="${BLK}" stroke-width="${0.06 * k}" transform="rotate(${p * 45})"/>`;
  m += `<circle r="${0.55 * k}" fill="${WHT}" stroke="${BLK}" stroke-width="${0.06 * k}"/><circle r="${0.2 * k}" fill="${BLUE}"/>`;
  g += M(m);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${TW}" height="${TH}">${g}</svg>`;
}

export default {
  slug: "pattachitra-panel",
  title: "Demonstration Pattachitra-style painted panel",
  craftSlug: "pattachitra",
  craftFamily: "Pattachitra (painting on prepared cloth)",
  craftCode: "PATTA",
  displayType: "FLAT",
  arPlacement: "WALL",
  weightG: 300,
  materials: ["Cotton cloth prepared with chalk and gum", "Natural pigments", "Lacquer coat"],
  finish: "Brush-painted, burnished and lacquered",
  description:
    "A painted cloth panel 60 cm wide and 45 cm high, mounted flat. Three borders frame a red field: a black band with rows of white dots, an ochre band with a flowering creeper of red leaves and white five-petalled flowers, and a black-and-white sawtooth. In the centre a large medallion with a ring of red petals holds two white fish circling a small flower on a black ground; white flowers are scattered over the field and fans fill the corners. The composition is non-figurative and shows no deity or narrative scene.",
  studio: { keyAz: -50, keyEl: 34 },
  camera: {
    hero: { azimuth: -8, elevation: 3, fill: 0.5, maxWidth: 0.86, centreY: 0 },
    details: [
      { label: "Fish medallion", target: [0.035, 0.225, 0.01], azimuth: -6, elevation: 2, height: 0.12 },
      { label: "Creeper border and corner", target: [-0.25, 0.39, 0.01], azimuth: -10, elevation: 2, height: 0.1 },
    ],
  },
  async surfaces() {
    const N = makeNoise(97);
    const art = await svgSampler(design(), TW, TH);
    const canvas = (c, u, v) => {
      // cotton weave under chalk ground: slubs in warp and weft, fine grain
      const wx = N.noise3(u * 900, v * 12, 0), wy = N.noise3(u * 12, v * 680, 3);
      const grain = N.noise3(u * 2400, v * 1800, 7);
      return { wx, wy, grain };
    };
    return panel({
      name: "patta", width: W / 100, height: H / 100, thick: 0.01, seg: [96, 72], tex: [TW, TH],
      frontDisp: (u, v) => 0.0006 * N.fbm(u * 3, v * 3, 1, 3),
      front: (c) => {
        const s = art.sample(c.u, c.v);
        const { wx, wy, grain } = canvas(c, c.u, c.v);
        const n = N.fbm(c.u * 40, c.v * 30, 2, 4);
        const thin = smooth(0.25, 0.7, N.fbm(c.u * 90, c.v * 70, 5, 3)) * 0.18; // paint thinner over weave highs
        const col = [0, 1, 2].map((i) => mix(s[i], 0.93, thin * (0.5 + 0.5 * wx)) * (1 + 0.04 * n + 0.02 * grain));
        return { c: col, r: 0.42 + 0.06 * n + 0.05 * Math.abs(grain), m: 0, h: 0.035 * wx + 0.03 * wy + 0.012 * grain };
      },
      edge: (c) => ({ c: [0.15, 0.12, 0.11], r: 0.6, m: 0, h: 0.02 * N.noise3(c.u * 400, c.v * 10, 1) }),
      back: () => ({ c: [0.85, 0.8, 0.7], r: 0.9, m: 0, h: 0 }),
      material: { normalStrength: 1, cavity: 0.15, textureQuality: 86 },
    });
  },
};
