// Demonstration blue-pottery bowl — quartz-paste body, original cobalt and turquoise floral ring.
import { makeNoise, smooth, mix } from "../lib/noise.mjs";
import { profile, lathe } from "../lib/surface.mjs";
import { svgSampler } from "../lib/raster.mjs";

const cm = (pts) => pts.map(([r, y]) => [r / 100, y / 100]);
const COBALT = "#1B3590", TURQ = "#2F9CA6";
const S = 2048, R = 11; // inside design: top view, ±11 cm
const px = (cmv) => (cmv / R) * (S / 2) + S / 2;
const sc = S / 2 / R;

function insideDesign() {
  let g = "";
  const ring = (r, w, col = COBALT) => `<circle cx="${S / 2}" cy="${S / 2}" r="${r * sc}" fill="none" stroke="${col}" stroke-width="${w * sc}"/>`;
  // centre rosette
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * 360;
    g += `<ellipse cx="${px(0)}" cy="${px(-1.25)}" rx="${0.55 * sc}" ry="${1.05 * sc}" fill="${COBALT}" transform="rotate(${a} ${S / 2} ${S / 2})"/>`;
    g += `<ellipse cx="${px(0)}" cy="${px(-1.35)}" rx="${0.22 * sc}" ry="${0.5 * sc}" fill="${TURQ}" transform="rotate(${a} ${S / 2} ${S / 2})"/>`;
    g += `<circle cx="${px(0)}" cy="${px(-2.45)}" r="${0.16 * sc}" fill="${COBALT}" transform="rotate(${a + 22.5} ${S / 2} ${S / 2})"/>`;
  }
  g += `<circle cx="${S / 2}" cy="${S / 2}" r="${0.42 * sc}" fill="${TURQ}"/><circle cx="${S / 2}" cy="${S / 2}" r="${0.18 * sc}" fill="${COBALT}"/>`;
  g += ring(2.95, 0.12) + ring(3.25, 0.05, TURQ);
  // floral ring: ten scrolling stems, each with a five-petalled flower and two leaves
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * 360;
    const t = `transform="rotate(${a} ${S / 2} ${S / 2})"`;
    const P = (x, y) => `${px(x)} ${px(y)}`;
    g += `<path d="M${P(0, -3.7)} C${P(1.4, -4.0)} ${P(1.8, -5.6)} ${P(0.9, -6.2)} S${P(-0.9, -5.4)} ${P(-0.1, -4.7)}" fill="none" stroke="${COBALT}" stroke-width="${0.11 * sc}" stroke-linecap="round" ${t}/>`;
    g += `<path d="M${P(1.55, -4.8)} Q${P(2.6, -4.3)} ${P(2.9, -5.1)} Q${P(2.2, -5.5)} ${P(1.55, -4.8)}Z" fill="${COBALT}" ${t}/>`;
    g += `<path d="M${P(0.2, -3.75)} Q${P(-0.6, -3.2)} ${P(-1.3, -3.7)} Q${P(-0.6, -4.3)} ${P(0.2, -3.75)}Z" fill="${COBALT}" ${t}/>`;
    for (let p = 0; p < 5; p++) {
      const b = (p / 5) * Math.PI * 2;
      g += `<circle cx="${px(-0.35 + Math.cos(b) * 0.42)}" cy="${px(-5.2 + Math.sin(b) * 0.42)}" r="${0.3 * sc}" fill="${TURQ}" ${t}/>`;
    }
    g += `<circle cx="${px(-0.35)}" cy="${px(-5.2)}" r="${0.2 * sc}" fill="${COBALT}" ${t}/>`;
    g += `<circle cx="${px(0)}" cy="${px(-6.75)}" r="${0.13 * sc}" fill="${COBALT}" transform="rotate(${a + 18} ${S / 2} ${S / 2})"/>`;
  }
  g += ring(7.05, 0.1) + ring(7.4, 0.06, TURQ);
  // leaf strokes and dots
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * 360;
    g += `<path d="M${px(0)} ${px(-7.9)} Q${px(0.35)} ${px(-8.7)} ${px(0)} ${px(-9.6)} Q${px(-0.35)} ${px(-8.7)} ${px(0)} ${px(-7.9)}Z" fill="${COBALT}" transform="rotate(${a} ${S / 2} ${S / 2})"/>`;
    g += `<circle cx="${px(0)}" cy="${px(-8.75)}" r="${0.12 * sc}" fill="${TURQ}" transform="rotate(${a + 4.5} ${S / 2} ${S / 2})"/>`;
  }
  g += ring(10.0, 0.08) + ring(10.75, 0.85);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><rect width="${S}" height="${S}" fill="#fff"/>${g}</svg>`;
}

function outsideDesign() {
  const W = 2048, H = 512; // x = turn, y = height 8 cm (top) … 0
  const Y = (y) => ((8 - y) / 8) * H;
  let g = `<rect x="0" y="${Y(8.05)}" width="${W}" height="${Y(7.35) - Y(8.05)}" fill="${COBALT}"/>`;
  g += `<rect x="0" y="${Y(7.15)}" width="${W}" height="6" fill="${TURQ}"/><rect x="0" y="${Y(2.7)}" width="${W}" height="7" fill="${COBALT}"/>`;
  for (let k = 0; k < 28; k++) {
    const x = ((k + 0.5) / 28) * W;
    g += `<path d="M${x} ${Y(2.95)} C${x + 22} ${Y(4.2)} ${x + 6} ${Y(5.8)} ${x + 14} ${Y(6.8)} C${x - 6} ${Y(5.8)} ${x - 14} ${Y(4.2)} ${x} ${Y(2.95)}Z" fill="${COBALT}"/>`;
    g += `<circle cx="${x + W / 56}" cy="${Y(5.2)}" r="7" fill="${TURQ}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/>${g}</svg>`;
}

export default {
  slug: "blue-pottery-bowl",
  title: "Demonstration blue-pottery bowl",
  craftSlug: "blue-pottery",
  craftFamily: "Blue pottery (quartz paste, oxide painted)",
  craftCode: "BLUEPOT",
  displayType: "VESSEL",
  arPlacement: "FLOOR",
  weightG: 500,
  materials: ["Quartz-based paste", "Cobalt and copper oxide pigments", "Clear glaze"],
  finish: "Hand-painted under a clear, low-fired glaze; foot ring left unglazed",
  description:
    "A shallow bowl about 22 cm across and 8 cm high in a white quartz-paste body. Inside, an eight-petalled cobalt rosette sits at the centre of a ring of ten scrolling stems with turquoise five-petalled flowers, followed by a band of leaf strokes and a deep cobalt rim. Outside, tall cobalt leaf strokes rise between plain bands. The glaze is glossy with small irregularities; the foot ring is unglazed.",
  camera: {
    hero: { azimuth: -20, elevation: 30, fill: 0.42, maxWidth: 0.84 },
    details: [
      { label: "Centre rosette and floral ring", target: [0, 0.03, 0], azimuth: -10, elevation: 62, height: 0.12 },
      { label: "Rim and outside leaf strokes", target: [0, 0.055, 0.1], azimuth: -12, elevation: 12, height: 0.07 },
    ],
  },
  async surfaces() {
    const N = makeNoise(59);
    const inside = await svgSampler(insideDesign(), S, S);
    const outside = await svgSampler(outsideDesign(), 2048, 512);
    const prof = profile(cm([
      [0, 0.4], [2.5, 0.35], [3.6, 0.05], [3.9, 0], [4.2, 0.3], [4.3, 0.8], [6.5, 2.0], [8.8, 3.9], [10.3, 6.0], [10.95, 7.6],
      [11.02, 7.95], [10.88, 8.05], [10.62, 7.75], [9.92, 6.0], [8.4, 4.2], [6.2, 2.6], [3.2, 1.5], [0, 1.25],
    ]), 4096);
    const sRim = prof.ctrlS[11], sFoot = prof.ctrlS[5];
    const white = [0.94, 0.93, 0.885];
    return [{
      name: "glaze", segU: 256, segV: 260, wrapU: true, orient: 1,
      P: lathe(prof, { disp: (th, v, r, y) => 0.0005 * N.noise3(Math.cos(th) * 2.5, y * 20, Math.sin(th) * 2.5) + 0.0003 * Math.sin(th * 3 + 1) * smooth(0.04, 0.08, y) }),
      tex: { w: 2048, h: 2048 },
      shade: (c) => {
        const ycm = c.y * 100;
        const n = N.fbm(c.x * 60, c.y * 60, c.z * 60, 3), fine = N.noise3(c.x * 900, c.y * 900, c.z * 900);
        if (c.v < sFoot) {
          // unglazed foot: sandy quartz body
          return { c: [0.86 + 0.03 * n, 0.82 + 0.03 * n, 0.74 + 0.03 * n], r: 0.85, m: 0, h: 0.03 * fine + 0.02 * n };
        }
        let s;
        if (c.v > sRim) s = inside.sample((c.x * 100) / (2 * R) + 0.5, (c.z * 100) / (2 * R) + 0.5);
        else s = outside.sample(c.u, (8 - ycm) / 8, true);
        // brush loading: pigment strength varies along the stroke; edges are soft in the glaze
        const load = 0.82 + 0.22 * N.fbm(c.x * 260, c.y * 260, c.z * 260, 3);
        const pig = 1 - Math.min(1, (s[0] + s[1] + s[2]) / 3 / 0.97);
        const col = [mix(white[0], s[0], Math.min(1, load * 1.1)), mix(white[1], s[1], Math.min(1, load * 1.1)), mix(white[2], s[2], Math.min(1, load * 1.05))];
        const tint = 0.012 * n;
        // glaze: orange-peel undulation, rare pinholes
        const pin = fine > 0.86 ? -0.04 : 0;
        return { c: [col[0] + tint, col[1] + tint, col[2] + tint * 0.5], r: 0.22 + 0.06 * n + 0.04 * pig, m: 0, h: 0.012 * n + 0.006 * fine + pin + 0.008 * pig, ao: c.v > sRim ? mix(1, 0.8, smooth(6, 1.5, ycm)) : 1 };
      },
      material: { clearcoat: 1, clearcoatRoughness: 0.05, cavity: 0.2 },
    }];
  },
};
