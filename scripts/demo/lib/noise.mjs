// Seeded procedural noise for the demonstration pieces (no external data).
// Classic 3D gradient noise (Perlin, improved), fBm, ridged and Worley/cellular helpers.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GRAD = [
  [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
  [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
  [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1],
  [1, 1, 0], [-1, 1, 0], [0, -1, 1], [0, -1, -1],
];

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/** Create a seeded noise kit. All functions return roughly [-1, 1] unless noted. */
export function makeNoise(seed = 1) {
  const rand = mulberry32(seed);
  const p = new Uint8Array(512);
  const perm = new Uint8Array(256);
  for (let i = 0; i < 256; i++) perm[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = perm[i];
    perm[i] = perm[j];
    perm[j] = t;
  }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const gx = new Float32Array(16), gy = new Float32Array(16), gz = new Float32Array(16);
  for (let i = 0; i < 16; i++) { gx[i] = GRAD[i][0]; gy[i] = GRAD[i][1]; gz[i] = GRAD[i][2]; }

  function noise3(x, y, z) {
    const X0 = Math.floor(x), Y0 = Math.floor(y), Z0 = Math.floor(z);
    const xf = x - X0, yf = y - Y0, zf = z - Z0;
    const X = X0 & 255, Y = Y0 & 255, Z = Z0 & 255;
    const u = fade(xf), v = fade(yf), w = fade(zf);
    const A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z;
    const B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z;
    const g = (h, dx, dy, dz) => { const i = h & 15; return gx[i] * dx + gy[i] * dy + gz[i] * dz; };
    const x1 = g(p[AA], xf, yf, zf) + u * (g(p[BA], xf - 1, yf, zf) - g(p[AA], xf, yf, zf));
    const x2 = g(p[AB], xf, yf - 1, zf) + u * (g(p[BB], xf - 1, yf - 1, zf) - g(p[AB], xf, yf - 1, zf));
    const y1 = x1 + v * (x2 - x1);
    const x3 = g(p[AA + 1], xf, yf, zf - 1) + u * (g(p[BA + 1], xf - 1, yf, zf - 1) - g(p[AA + 1], xf, yf, zf - 1));
    const x4 = g(p[AB + 1], xf, yf - 1, zf - 1) + u * (g(p[BB + 1], xf - 1, yf - 1, zf - 1) - g(p[AB + 1], xf, yf - 1, zf - 1));
    const y2 = x3 + v * (x4 - x3);
    return (y1 + w * (y2 - y1)) * 0.97;
  }

  function fbm(x, y, z, oct = 4, lac = 2.03, gain = 0.5) {
    let a = 1, f = 1, s = 0, n = 0;
    for (let i = 0; i < oct; i++) {
      s += a * noise3(x * f, y * f, z * f);
      n += a;
      a *= gain;
      f *= lac;
    }
    return s / n;
  }

  function ridged(x, y, z, oct = 4) {
    let a = 1, f = 1, s = 0, n = 0;
    for (let i = 0; i < oct; i++) {
      s += a * (1 - Math.abs(noise3(x * f, y * f, z * f)));
      n += a;
      a *= 0.5;
      f *= 2.1;
    }
    return s / n; // 0..1
  }

  // Cellular noise: returns [F1, F2, cellHash] (distances in cell units).
  function hash3(i, j, k) {
    return p[(p[(p[i & 255] + j) & 255] + k) & 255];
  }
  function worley(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    let f1 = 9, f2 = 9, id = 0;
    for (let k = -1; k <= 1; k++)
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const h = hash3(xi + i, yi + j, zi + k);
          const h2 = p[(h + 37) & 255], h3 = p[(h + 101) & 255];
          const px = xi + i + h / 255, py = yi + j + h2 / 255, pz = zi + k + h3 / 255;
          const dx = px - x, dy = py - y, dz = pz - z;
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (d < f1) { f2 = f1; f1 = d; id = h; } else if (d < f2) f2 = d;
        }
    return [f1, f2, id / 255];
  }

  /** Smooth-minimum cellular distance (soft creases between cells), k ≈ 8–32. */
  function worleySmooth(x, y, z, k = 16) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    let acc = 0;
    for (let kk = -1; kk <= 1; kk++)
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const h = hash3(xi + i, yi + j, zi + kk);
          const h2 = p[(h + 37) & 255], h3 = p[(h + 101) & 255];
          const dx = xi + i + h / 255 - x, dy = yi + j + h2 / 255 - y, dz = zi + kk + h3 / 255 - z;
          acc += Math.exp(-k * Math.sqrt(dx * dx + dy * dy + dz * dz));
        }
    return -Math.log(acc) / k;
  }

  return { noise3, fbm, ridged, worley, worleySmooth, rand };
}

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
export const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
/** sRGB hex → linear-light triplet is not needed for textures (baseColor is stored sRGB); this returns 0..1 sRGB. */
export const hex = (h) => { const n = parseInt(h.replace("#", ""), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
