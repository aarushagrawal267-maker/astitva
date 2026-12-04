// Demonstration Bidri-style vase — blackened zinc alloy with an original poppy-and-leaf silver inlay.
import { makeNoise, smooth } from "../lib/noise.mjs";
import { profile, lathe } from "../lib/surface.mjs";
import { svgSampler } from "../lib/raster.mjs";

const cm = (pts) => pts.map(([r, y]) => [r / 100, y / 100]);
const S = 2048; // texture space: x = turn (0..1), y = height from 20 cm (top) to 0 cm (bottom)
const Y = (ycm) => ((20 - ycm) / 20) * S;

function design() {
  const rep = 6, wRep = S / rep;
  let g = "";
  const line = (y, w = 9) => `<rect x="0" y="${Y(y) - w / 2}" width="${S}" height="${w}"/>`;
  // Borders: paired wires with a row of sheet triangles between them.
  for (const [a, b] of [[12.35, 12.95], [3.05, 3.65]]) {
    g += line(a) + line(b);
    const n = 48, y0 = Y(b) + 7, y1 = Y(a) - 7;
    for (let k = 0; k < n; k++) { const x = (k / n) * S; g += `<path d="M${x + 4} ${y1} L${x + S / n / 2} ${y0} L${x + S / n - 4} ${y1}Z"/>`; }
  }
  // Main band: a poppy plant per repeat, alternating leaning left and right (original drawing).
  for (let k = 0; k < rep; k++) {
    const cx = (k + 0.5) * wRep, base = Y(3.9), top = Y(11.6);
    const lean = k % 2 ? -1 : 1;
    const H = base - top;
    const sx = (t) => cx + lean * 26 * Math.sin(t * Math.PI * 0.9);
    const sy = (t) => base - t * H * 0.82;
    let d = `M${sx(0)} ${sy(0)}`;
    for (let i = 1; i <= 20; i++) d += ` L${sx(i / 20).toFixed(1)} ${sy(i / 20).toFixed(1)}`;
    g += `<path d="${d}" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/>`;
    // leaves: long lanceolate sheets with a black midrib cut
    for (const [t, side, len, ang] of [[0.22, -1, 150, -38], [0.4, 1, 135, -44], [0.58, -1, 110, -50]]) {
      const x = sx(t), y = sy(t);
      const a = ((side > 0 ? ang : 180 - ang) * Math.PI) / 180;
      const tx = x + Math.cos(a) * len, ty = y + Math.sin(a) * len;
      const nx = -Math.sin(a) * 30, ny = Math.cos(a) * 30;
      const mx = (x + tx) / 2, my = (y + ty) / 2;
      g += `<path d="M${x} ${y} Q${mx + nx} ${my + ny} ${tx} ${ty} Q${mx - nx} ${my - ny} ${x} ${y}Z"/>`;
      g += `<path d="M${x} ${y} Q${mx + nx * 0.15} ${my + ny * 0.15} ${tx - Math.cos(a) * 18} ${ty - Math.sin(a) * 18}" fill="none" stroke="#000" stroke-width="5"/>`;
      // serrations: small notches along the edge
      for (let s = 1; s <= 3; s++) {
        const f = s / 4.2, px = x + (tx - x) * f, py = y + (ty - y) * f;
        g += `<circle cx="${px + nx * 0.55 * Math.sin(f * Math.PI) * 1.4}" cy="${py + ny * 0.55 * Math.sin(f * Math.PI) * 1.4}" r="6" fill="#000"/>`;
      }
    }
    // flower: four broad petals, a seed-head ring and stamen dots
    const fx = sx(0.86), fy = sy(0.86) - 40;
    for (let p = 0; p < 4; p++) {
      const a = (p / 4) * Math.PI * 2 + Math.PI / 4;
      g += `<ellipse cx="${fx + Math.cos(a) * 46}" cy="${fy + Math.sin(a) * 40}" rx="48" ry="36" transform="rotate(${(a * 180) / Math.PI} ${fx + Math.cos(a) * 46} ${fy + Math.sin(a) * 40})"/>`;
    }
    g += `<circle cx="${fx}" cy="${fy}" r="34" fill="#000"/><circle cx="${fx}" cy="${fy}" r="24" fill="none" stroke="#fff" stroke-width="7"/>`;
    for (let p = 0; p < 8; p++) { const a = (p / 8) * Math.PI * 2; g += `<circle cx="${fx + Math.cos(a) * 12}" cy="${fy + Math.sin(a) * 12}" r="3.5"/>`; }
    // a closed bud on a short side stem
    const bx = sx(0.66) + lean * 70, by = sy(0.7) - 20;
    g += `<path d="M${sx(0.62)} ${sy(0.62)} Q${bx - lean * 10} ${by + 40} ${bx} ${by}" fill="none" stroke="#fff" stroke-width="7"/>`;
    g += `<ellipse cx="${bx}" cy="${by - 18}" rx="17" ry="26"/>`;
  }
  // Shoulder: a chain of small lozenges; neck: zigzag wire; lip: a single wire.
  for (let k = 0; k < 36; k++) { const x = ((k + 0.5) / 36) * S, y = Y(13.7); g += `<path d="M${x - 16} ${y} L${x} ${y - 13} L${x + 16} ${y} L${x} ${y + 13}Z"/>`; }
  let z = "M0 " + Y(15.6);
  for (let k = 0; k <= 24; k++) z += ` L${(k / 24) * S} ${Y(k % 2 ? 17.6 : 15.6)}`;
  g += `<path d="${z}" fill="none" stroke="#fff" stroke-width="10" stroke-linejoin="round"/>` + line(15.1, 8) + line(18.1, 8) + line(19.45, 10);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}"><rect width="${S}" height="${S}" fill="#000"/><g fill="#fff">${g}</g></svg>`;
}

export default {
  slug: "bidri-vase",
  title: "Demonstration Bidri-style vase",
  craftSlug: "bidriware",
  craftFamily: "Bidriware (silver inlay on blackened alloy)",
  craftCode: "BIDRI",
  displayType: "VESSEL",
  arPlacement: "FLOOR",
  weightG: 650,
  materials: ["Zinc–copper alloy, blackened", "Silver inlay"],
  finish: "Matt black ground, oiled; silver inlay polished flush",
  description:
    "A slender vase about 20 cm tall in blackened zinc alloy with silver inlay. A round body narrows to a tall neck and a gently flared lip. Six poppy plants, each with three long leaves, a four-petalled flower and a bud, circle the body between bands of small inlaid triangles; a chain of lozenges marks the shoulder and a zigzag wire the neck. The ground is a soft matt black; the silver is polished flush.",
  camera: {
    hero: { azimuth: -22, elevation: 14, fill: 0.64 },
    details: [
      { label: "Poppy flower inlay", target: [0.0, 0.1, 0.045], azimuth: 0, elevation: 6, height: 0.07 },
      { label: "Neck and lip", target: [0, 0.17, 0.012], azimuth: -20, elevation: 14, height: 0.07 },
    ],
  },
  async surfaces() {
    const N = makeNoise(47);
    const art = await svgSampler(design(), S, S);
    const prof = profile(cm([
      [0, 0.3], [2.0, 0.25], [3.0, 0.05], [3.25, 0], [3.45, 0.25], [3.5, 0.8], [4.3, 2.2], [4.95, 4.5], [5.0, 6.2],
      [4.6, 8.8], [3.6, 11.2], [2.3, 13.0], [1.5, 14.6], [1.4, 16.0], [1.55, 17.6], [2.0, 19.0], [2.4, 19.85], [2.45, 20.0],
      [2.25, 19.95], [1.95, 19.2], [1.45, 17.6], [1.2, 16.0], [1.25, 14.6], [0.9, 13.6], [0, 13.5],
    ]), 4096);
    const sRim = prof.ctrlS[17];
    return [{
      name: "bidri", segU: 256, segV: 300, wrapU: true, orient: 1,
      P: lathe(prof, { disp: (th, v, r, y) => 0.00015 * N.noise3(Math.cos(th) * 3, y * 30, Math.sin(th) * 3) }),
      tex: { w: 2048, h: 2048 },
      shade: (c) => {
        const ycm = c.y * 100;
        const n = N.fbm(c.x * 120, c.y * 120, c.z * 120, 3);
        let silver = 0;
        if (c.v < sRim && c.ny > -0.7) silver = art.sample(c.u, (20 - ycm) / 20, true)[0];
        const scratch = N.noise3(c.x * 2000, c.y * 150, c.z * 2000);
        if (silver > 0.5) {
          return { c: [0.9 + 0.03 * n, 0.9 + 0.03 * n, 0.88 + 0.03 * n], r: 0.2 + 0.06 * Math.abs(scratch) + 0.04 * n, m: 1, h: 0.012 + 0.004 * scratch };
        }
        const inside = c.v >= sRim;
        const edge = silver > 0.08 ? -0.02 : 0; // a hair-line where the inlay meets the ground
        return { c: [0.075 + 0.02 * n, 0.072 + 0.018 * n, 0.07 + 0.016 * n], r: inside ? 0.7 : 0.48 + 0.08 * n, m: 0, h: 0.01 * n + edge, ao: inside ? 0.6 : 1 };
      },
      material: { cavity: 0.3 },
    }];
  },
};
