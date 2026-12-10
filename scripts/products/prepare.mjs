#!/usr/bin/env node
/**
 * Prepares the founder's piece photographs (docs/build/CHANGES_DEC10.md §6).
 *
 * For every scripts/products/originals/<slug>/original.jpg it writes, into the same folder:
 *   hero.webp      a clean 4:5 crop centred on the piece (960 × 1200)
 *   detail-1.webp  a tighter 4:5 crop (the upper part: face, crown, finial)
 *   detail-2.webp  a tighter 4:5 crop (the hands, the body, the base)
 *   cutout.webp    the piece alone on a transparent ground, trimmed, for the Viewing Room standees
 *   hero-cutout.webp, hero-backdrop.webp
 *                  the hero split in two layers for the piece page's depth effect: the piece alone
 *                  (transparent, aligned to the hero) and the room behind it with the piece filled in
 *
 * Three originals are phone photographs of a screen: the black bezel bar at the bottom and the screen's
 * edges are cut away, the frame is straightened (the lotus tile is also squared by a perspective warp),
 * and the screen's moiré is softened with a light median before a gentle sharpen.
 *
 * Background removal (in order of preference):
 *   1. a cached matte in scripts/products/masks/<slug>.png (committed, so the script is reproducible
 *      without a 1 GB model; delete it to recompute);
 *   2. BiRefNet (MIT licence, https://huggingface.co/onnx-community/BiRefNet-ONNX) run with
 *      onnxruntime-node. Neither is a project dependency. To recompute the mattes:
 *        npm i --prefix /tmp/ort onnxruntime-node
 *        curl -L -o /tmp/birefnet.onnx https://huggingface.co/onnx-community/BiRefNet-ONNX/resolve/main/onnx/model.onnx
 *        ORT_DIR=/tmp/ort BG_MODEL=/tmp/birefnet.onnx node scripts/products/prepare.mjs
 *   3. a colour flood-fill from the frame edges (crude; only for plain backdrops).
 * The lotus tile needs none of these: once squared, its matte is the square itself.
 *
 * The originals are read from public/products/<slug>/original.jpg, or from scripts/products/originals/<slug>.jpg
 * (or originals/<slug>/original.jpg) once they move out of public/.
 *
 * Usage: node scripts/products/prepare.mjs [slug …] [--only=hero,detail-1,…]
 *   --only limits the files written: hero (also writes hero-cutout and hero-backdrop, which derive from it),
 *   detail-1, detail-2, cutout. Without it every file is written. (DEBUG_DIR=<dir> also writes the cleaned
 *   base and matte.)
 */
import { createRequire } from "node:module";
import { existsSync, readdirSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PRODUCTS = path.join(ROOT, "public/products");
const MASKS = path.join(ROOT, "scripts/products/masks");
const ORIGINALS = path.join(ROOT, "scripts/products/originals");

/** The founder's original photograph for a slug, wherever it is kept (public/ first, then scripts/). */
function originalFor(slug) {
  return [
    path.join(PRODUCTS, slug, "original.jpg"),
    path.join(ORIGINALS, `${slug}.jpg`),
    path.join(ORIGINALS, slug, "original.jpg"),
  ].find((f) => existsSync(f));
}

const ONLY = (() => {
  const arg = process.argv.find((a) => a.startsWith("--only="));
  return arg ? new Set(arg.slice("--only=".length).split(",").filter(Boolean)) : null;
})();
const want = (name) => !ONLY || ONLY.has(name);

const HERO = { w: 960, h: 1200 };
const DETAIL = { w: 800, h: 1000 };
const CUTOUT_MAX_H = 1100;

/**
 * Per-photograph clean-up. `content` is the part of the original that is the picture (the bezel and
 * the screen's edges cut away), in original pixels; `rotate` straightens it (degrees, clockwise);
 * `focus` is a point on the piece (cleaned-image pixels), so props such as vases are dropped; `quad` (TL, TR, BR, BL) squares a flat work by a perspective warp; `screen` marks a photograph of a
 * screen (moiré softened). `hero.pad` is the margin round the piece, as a share of its height;
 * `hero.maxBottom` (cleaned-image pixels) keeps the hero above a dark band at the photograph's foot;
 * `details` are tighter crops as [centre x, centre y, height] shares of the piece's bounds.
 */
const CONFIG = {
  "saraswati-wood-carving": {
    content: { left: 0, top: 0, width: 900, height: 1196 },
    rotate: 0.6,
    focus: [445, 700],
    screen: true,
    hero: { pad: 0.14, bottomPad: 0.1 },
    details: [
      [0.5, 0.3, 0.6],
      [0.5, 0.72, 0.6],
    ],
  },
  "standing-bronze-figure": {
    content: { left: 34, top: 0, width: 866, height: 1290 },
    rotate: -0.75,
    focus: [250, 700],
    // the attribute in the raised left hand and the small one in the right are pale grey on a pale wall,
    // which the model misses: they are added where they stand clear of the wall's colour
    add: [
      { left: 66, top: 478, width: 48, height: 128 },
      { left: 336, top: 506, width: 40, height: 36 },
    ],
    screen: true,
    hero: { pad: 0.1, bottomPad: 0.06 },
    details: [
      // the face and the hands: the raised hands with their attributes and the hand hanging at the hip
      [0.5, 0.285, 0.56],
      [0.5, 0.76, 0.6],
    ],
  },
  "terracotta-lotus-tile": {
    content: { left: 0, top: 0, width: 900, height: 1300 },
    quad: [
      [123, 313],
      [745, 307],
      [724, 938],
      [136, 921],
    ],
    focus: [430, 620],
    matte: "square",
    screen: true,
    hero: { pad: 0.17, bottomPad: 0.17 },
    details: [
      [0.56, 0.36, 0.76],
      [0.45, 0.66, 0.76],
    ],
  },
  "dhokra-tribal-couple": {
    content: { left: 0, top: 0, width: 1280, height: 1280 },
    focus: [600, 700],
    screen: false,
    // the counter's front edge falls into a black shadow at y ≈ 1090; the hero stops above it
    hero: { pad: 0.12, bottomPad: 0.1, maxBottom: 1084 },
    details: [
      [0.5, 0.26, 0.6],
      [0.5, 0.66, 0.62],
    ],
  },
};

/* ---------------- geometry ---------------- */

/** Solves the homography that maps the unit square's corners onto `quad`'s (for inverse warping). */
function homography(src, dst) {
  // 8 × 8 linear system, Gaussian elimination
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i];
    const [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    [b[c], b[p]] = [b[p], b[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k];
      b[r] -= f * b[c];
    }
  }
  const h = b.map((v, i) => v / A[i][i]);
  return [...h, 1];
}

/** Warps the image so `quad` becomes an axis-aligned square, keeping the surroundings. */
async function squareUp(input, quad) {
  const { data, info } = await sharp(input).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const side = Math.round(
    (Math.hypot(quad[1][0] - quad[0][0], quad[1][1] - quad[0][1]) +
      Math.hypot(quad[2][1] - quad[1][1], quad[2][0] - quad[1][0]) +
      Math.hypot(quad[3][0] - quad[2][0], quad[3][1] - quad[2][1]) +
      Math.hypot(quad[3][1] - quad[0][1], quad[3][0] - quad[0][0])) /
      4,
  );
  const ox = Math.round((quad[0][0] + quad[3][0]) / 2);
  const oy = Math.round((quad[0][1] + quad[1][1]) / 2);
  const target = [
    [ox, oy],
    [ox + side, oy],
    [ox + side, oy + side],
    [ox, oy + side],
  ];
  // output pixel -> source pixel
  const m = homography(target, quad);
  const out = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = m[6] * x + m[7] * y + m[8];
      const sx = Math.min(W - 1.001, Math.max(0, (m[0] * x + m[1] * y + m[2]) / d));
      const sy = Math.min(H - 1.001, Math.max(0, (m[3] * x + m[4] * y + m[5]) / d));
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const fx = sx - x0;
      const fy = sy - y0;
      for (let c = 0; c < 3; c++) {
        const p = (yy, xx) => data[(yy * W + xx) * 3 + c];
        const v =
          p(y0, x0) * (1 - fx) * (1 - fy) +
          p(y0, x0 + 1) * fx * (1 - fy) +
          p(y0 + 1, x0) * (1 - fx) * fy +
          p(y0 + 1, x0 + 1) * fx * fy;
        out[(y * W + x) * 3 + c] = Math.round(v);
      }
    }
  }
  return {
    buffer: await sharp(out, { raw: { width: W, height: H, channels: 3 } })
      .png()
      .toBuffer(),
    square: { left: ox, top: oy, side },
  };
}

/** The cleaned base photograph: bezel cut away, straightened, moiré softened, gently sharpened. */
async function cleanBase(file, cfg) {
  let buf = await sharp(file).rotate().extract(cfg.content).png().toBuffer();
  let square = null;
  if (cfg.quad) {
    const q = cfg.quad.map(([x, y]) => [x - cfg.content.left, y - cfg.content.top]);
    ({ buffer: buf, square } = await squareUp(buf, q));
  }
  if (cfg.rotate) {
    const meta = await sharp(buf).metadata();
    const rotated = await sharp(buf).rotate(cfg.rotate, { background: "#000" }).png().toBuffer();
    const rm = await sharp(rotated).metadata();
    // crop back to the largest axis-aligned rectangle that has no corner fill
    const a = (Math.abs(cfg.rotate) * Math.PI) / 180;
    const insetX = Math.ceil(meta.height * Math.sin(a)) + 2;
    const insetY = Math.ceil(meta.width * Math.sin(a)) + 2;
    buf = await sharp(rotated)
      .extract({
        left: Math.round((rm.width - meta.width) / 2) + insetX,
        top: Math.round((rm.height - meta.height) / 2) + insetY,
        width: meta.width - 2 * insetX,
        height: meta.height - 2 * insetY,
      })
      .png()
      .toBuffer();
  }
  if (cfg.screen) {
    const d = await descreen(buf);
    buf = d.buffer;
    if (d.notches.length) console.log(`  descreened: grid periods ${d.notches.join(", ")} px`);
  }
  let img = sharp(buf);
  if (cfg.screen)
    img = img.median(3).sharpen({ sigma: 0.9, m1: 0.6, m2: 1.6 }).modulate({ saturation: 1.04 });
  else img = img.sharpen({ sigma: 0.6, m1: 0.4, m2: 1.0 });
  return { buffer: await img.png().toBuffer(), square };
}

/* ---------------- descreening ---------------- */

/** In-place radix-2 FFT (re, im of length 2^n); `inverse` scales by 1/n. */
function fft(re, im, inverse = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nr;
      }
    }
  }
  if (inverse)
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
}

/**
 * Removes a screen's pixel grid from a photograph of it. The grid shows as fine vertical stripes, so
 * the horizontal spectrum of every row peaks at periods of 2–4 px. They are found from the
 * average spectrum and filtered out of each row; everything else is untouched.
 */
async function descreen(buffer) {
  const { data, info } = await sharp(buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  let N = 1;
  while (N < W) N <<= 1;
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  const load = (y, c) => {
    let mean = 0;
    for (let x = 0; x < W; x++) mean += data[(y * W + x) * 3 + c];
    mean /= W;
    re.fill(0);
    im.fill(0);
    // mirror-pad to N so the row's ends do not ring
    for (let x = 0; x < N; x++) {
      const sx = x < W ? x : Math.max(0, 2 * W - x - 2);
      re[x] = data[(y * W + sx) * 3 + c] - mean;
    }
    return mean;
  };
  // 1. the average spectrum of the luminance-ish green channel
  const avg = new Float64Array(N / 2);
  for (let y = 0; y < H; y += 4) {
    load(y, 1);
    fft(re, im);
    for (let k = 0; k < N / 2; k++) avg[k] += Math.hypot(re[k], im[k]);
  }
  // 2. the grid's finest stripes (periods under about 2.6 px) carry no detail of the piece worth
  //    keeping at this resolution: a smooth horizontal low-pass takes them out
  const kHi = N / 2.75;
  const kCut = N / 2.4;
  const gain = new Float64Array(N).fill(1);
  for (let k = 0; k <= N / 2; k++) {
    const g = k <= kHi ? 1 : k >= kCut ? 0 : 0.5 + 0.5 * Math.cos((Math.PI * (k - kHi)) / (kCut - kHi));
    gain[k] = g;
    if (k > 0) gain[N - k] = g;
  }
  // 3. coarser grid harmonics (2.6–4.2 px) stand clear of their neighbourhood: notch them
  const notches = [];
  const kMin = Math.floor(N / 4.2);
  for (let k = kMin; k < kHi; k++) {
    let local = 0;
    let cnt = 0;
    for (let j = k - 30; j <= k + 30; j++)
      if (j >= kMin - 30 && j < N / 2 && Math.abs(j - k) > 8) {
        local += avg[j];
        cnt++;
      }
    local /= Math.max(1, cnt);
    if (avg[k] > 2.2 * local && avg[k] >= avg[k - 1] && avg[k] >= avg[k + 1]) notches.push(k);
  }
  for (const k of notches)
    for (let j = -8; j <= 8; j++) {
      const g = 1 - Math.exp(-(j * j) / (2 * 3 * 3));
      for (const b of [k + j, N - (k + j)]) if (b > 0 && b < N) gain[b] = Math.min(gain[b], g);
    }
  const out = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++)
    for (let c = 0; c < 3; c++) {
      const mean = load(y, c);
      fft(re, im);
      for (let k = 0; k < N; k++) {
        re[k] *= gain[k];
        im[k] *= gain[k];
      }
      fft(re, im, true);
      for (let x = 0; x < W; x++)
        out[(y * W + x) * 3 + c] = Math.max(0, Math.min(255, Math.round(re[x] + mean)));
    }
  return {
    buffer: await sharp(out, { raw: { width: W, height: H, channels: 3 } })
      .png()
      .toBuffer(),
    notches: ["< 2.6", ...notches.map((k) => (N / k).toFixed(2))],
  };
}

/* ---------------- background removal ---------------- */

async function loadOrt() {
  const tries = [
    process.env.ORT_DIR && path.join(process.env.ORT_DIR, "package.json"),
    path.join(ROOT, "package.json"),
  ].filter(Boolean);
  for (const from of tries) {
    try {
      return createRequire(from)("onnxruntime-node");
    } catch {
      /* next */
    }
  }
  return null;
}

let session;
async function modelMatte(buffer) {
  const modelPath = process.env.BG_MODEL;
  const ort = modelPath && existsSync(modelPath) ? await loadOrt() : null;
  if (!ort) return null;
  // no memory arena: the model is large and the second pass would otherwise double the peak
  session ??= await ort.InferenceSession.create(modelPath, {
    enableCpuMemArena: false,
    enableMemPattern: false,
    intraOpNumThreads: 2,
  });
  const S = 1024;
  const { width: W, height: H } = await sharp(buffer).metadata();
  const { data } = await sharp(buffer)
    .removeAlpha()
    .resize(S, S, { fit: "fill", kernel: "lanczos3" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const mean = [0.485, 0.456, 0.406];
  const std = [0.229, 0.224, 0.225];
  const input = new Float32Array(3 * S * S);
  for (let i = 0; i < S * S; i++)
    for (let c = 0; c < 3; c++) input[c * S * S + i] = (data[i * 3 + c] / 255 - mean[c]) / std[c];
  const feeds = { [session.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, S, S]) };
  const out = (await session.run(feeds))[session.outputNames[0]].data;
  // logits -> sigmoid when the export has no final activation
  let min = Infinity;
  let max = -Infinity;
  for (const v of out) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const logits = min < -0.01 || max > 1.01;
  const m = Buffer.alloc(S * S);
  for (let i = 0; i < S * S; i++)
    m[i] = Math.round(255 * Math.min(1, Math.max(0, logits ? 1 / (1 + Math.exp(-out[i])) : out[i])));
  return sharp(m, { raw: { width: S, height: S, channels: 1 } })
    .resize(W, H, { fit: "fill", kernel: "lanczos3" })
    .greyscale()
    .png()
    .toBuffer();
}

/** Crude fallback: everything colour-connected to the frame's edges is background. */
async function floodMatte(buffer) {
  const { data, info } = await sharp(buffer)
    .removeAlpha()
    .blur(1.2)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const bg = new Uint8Array(W * H);
  const stack = [];
  const seed = (x, y) => stack.push([x, y, (y * W + x) * 3]);
  for (let x = 0; x < W; x++) {
    seed(x, 0);
    seed(x, H - 1);
  }
  for (let y = 0; y < H; y++) {
    seed(0, y);
    seed(W - 1, y);
  }
  while (stack.length) {
    const [x, y, ref] = stack.pop();
    const i = y * W + x;
    if (bg[i]) continue;
    const d =
      Math.abs(data[i * 3] - data[ref]) +
      Math.abs(data[i * 3 + 1] - data[ref + 1]) +
      Math.abs(data[i * 3 + 2] - data[ref + 2]);
    if (d > 28) continue;
    bg[i] = 1;
    if (x > 0) stack.push([x - 1, y, i * 3]);
    if (x < W - 1) stack.push([x + 1, y, i * 3]);
    if (y > 0) stack.push([x, y - 1, i * 3]);
    if (y < H - 1) stack.push([x, y + 1, i * 3]);
  }
  const m = Buffer.alloc(W * H);
  for (let i = 0; i < W * H; i++) m[i] = bg[i] ? 0 : 255;
  return sharp(m, { raw: { width: W, height: H, channels: 1 } })
    .blur(0.8)
    .png()
    .toBuffer();
}

/**
 * The model sees 1024 × 1024, so a slender piece in a wide room loses its fine parts (a raised hand's
 * attribute, a feather). A second pass on a crop round the piece found by the first sees it at full size.
 */
async function modelMatteTwoPass(buffer, focus) {
  const first = await modelMatte(buffer);
  if (!first) return null;
  const b = await bounds(await keepPiece(first, focus));
  if (b.x1 < 0) return first;
  const mx = Math.round(b.w * 0.25 + 24);
  const my = Math.round(b.h * 0.08 + 24);
  const crop = { left: Math.max(0, b.x0 - mx), top: Math.max(0, b.y0 - my), width: 0, height: 0 };
  crop.width = Math.min(b.W, b.x1 + mx + 1) - crop.left;
  crop.height = Math.min(b.H, b.y1 + my + 1) - crop.top;
  const second = await modelMatte(await sharp(buffer).extract(crop).png().toBuffer());
  const placed = await sharp({ create: { width: b.W, height: b.H, channels: 3, background: "#000" } })
    .composite([
      { input: await sharp(second).toColourspace("srgb").png().toBuffer(), left: crop.left, top: crop.top },
    ])
    .greyscale()
    .png()
    .toBuffer();
  return keepPiece(placed, focus);
}

async function matteFor(slug, buffer, focus) {
  const cached = path.join(MASKS, `${slug}.png`);
  if (existsSync(cached))
    return { matte: await sharp(cached).greyscale().png().toBuffer(), method: "cached matte" };
  const fromModel = await modelMatteTwoPass(buffer, focus);
  if (fromModel) {
    mkdirSync(MASKS, { recursive: true });
    await sharp(fromModel).greyscale().png({ compressionLevel: 9 }).toFile(cached);
    return { matte: fromModel, method: "BiRefNet" };
  }
  return { matte: await keepPiece(await floodMatte(buffer), focus), method: "flood fill" };
}

/**
 * Keeps only the piece: the region of the matte (alpha > 50%) under the focus point, or else the
 * largest one, plus a 6 px neighbourhood for its soft edge. Drops props (vases, lamps) and specks.
 */
async function keepPiece(matte, focus) {
  const { data, info } = await sharp(matte).greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const label = new Int32Array(W * H).fill(-1);
  let best = -1;
  let bestSize = 0;
  let n = 0;
  for (let s = 0; s < W * H; s++) {
    if (label[s] !== -1 || data[s] < 128) continue;
    const stack = [s];
    label[s] = n;
    let size = 0;
    while (stack.length) {
      const i = stack.pop();
      size++;
      const x = i % W;
      const y = (i - x) / W;
      for (const j of [
        x > 0 ? i - 1 : -1,
        x < W - 1 ? i + 1 : -1,
        y > 0 ? i - W : -1,
        y < H - 1 ? i + W : -1,
      ]) {
        if (j >= 0 && label[j] === -1 && data[j] >= 128) {
          label[j] = n;
          stack.push(j);
        }
      }
    }
    if (size > bestSize) {
      bestSize = size;
      best = n;
    }
    n++;
  }
  if (focus) {
    const f = Math.round(focus[1]) * W + Math.round(focus[0]);
    if (label[f] >= 0) best = label[f];
  }
  // detached parts inside the piece's own bounds (a held flower, a finial) stay
  let bx0 = W;
  let by0 = H;
  let bx1 = 0;
  let by1 = 0;
  for (let i = 0; i < W * H; i++)
    if (label[i] === best) {
      const x = i % W;
      const y = (i - x) / W;
      bx0 = Math.min(bx0, x);
      bx1 = Math.max(bx1, x);
      by0 = Math.min(by0, y);
      by1 = Math.max(by1, y);
    }
  const slack = Math.round((by1 - by0) * 0.03);
  // any region reaching outside those bounds is a prop (a vase, a lamp) and goes
  const outside = new Set();
  for (let i = 0; i < W * H; i++) {
    if (label[i] < 0 || label[i] === best || outside.has(label[i])) continue;
    const x = i % W;
    const y = (i - x) / W;
    if (x < bx0 - slack || x > bx1 + slack || y < by0 - slack || y > by1 + slack) outside.add(label[i]);
  }
  // a 6 px neighbourhood of the kept regions keeps their soft edge
  const keep = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) if (label[i] >= 0 && !outside.has(label[i])) keep[i] = 1;
  const grown = growMask(Buffer.from(keep.map((v) => v * 255)), W, H, 6);
  const out = Buffer.alloc(W * H);
  for (let i = 0; i < W * H; i++) out[i] = grown[i] ? data[i] : 0;
  return sharp(out, { raw: { width: W, height: H, channels: 1 } })
    .png()
    .toBuffer();
}

async function bounds(matte) {
  const { data, info } = await sharp(matte).greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  let x0 = W;
  let y0 = H;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (data[y * W + x] > 127) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, W, H };
}

/** A 4:5 window of the given height, centred on (cx, cy) and kept inside the picture. */
function window45(b, cx, cy, height) {
  let h = Math.min(height, b.H, Math.floor((b.W * 5) / 4));
  let w = Math.round((h * 4) / 5);
  h = Math.round((w * 5) / 4);
  const left = Math.round(Math.min(b.W - w, Math.max(0, cx - w / 2)));
  const top = Math.round(Math.min(b.H - h, Math.max(0, cy - h / 2)));
  return { left, top, width: w, height: h };
}

/**
 * Adds fine parts the model missed: inside each box, pixels that differ clearly from the box's edge
 * colour (the wall behind) join the matte.
 */
async function addByContrast(matte, buffer, boxes = []) {
  if (!boxes.length) return matte;
  const { data: m, info } = await sharp(matte).greyscale().raw().toBuffer({ resolveWithObject: true });
  const { data: px } = await sharp(buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width;
  const out = Buffer.from(m);
  for (const b of boxes) {
    const edge = [[], [], []];
    for (let x = b.left; x < b.left + b.width; x++)
      for (const y of [b.top, b.top + b.height - 1])
        for (let c = 0; c < 3; c++) edge[c].push(px[(y * W + x) * 3 + c]);
    for (let y = b.top; y < b.top + b.height; y++)
      for (const x of [b.left, b.left + b.width - 1])
        for (let c = 0; c < 3; c++) edge[c].push(px[(y * W + x) * 3 + c]);
    const wall = edge.map((v) => v.sort((p, q) => p - q)[v.length >> 1]);
    for (let y = b.top + 1; y < b.top + b.height - 1; y++)
      for (let x = b.left + 1; x < b.left + b.width - 1; x++) {
        const i = y * W + x;
        const d = Math.hypot(px[i * 3] - wall[0], px[i * 3 + 1] - wall[1], px[i * 3 + 2] - wall[2]);
        const a = Math.max(0, Math.min(255, ((d - 26) / 24) * 255));
        out[i] = Math.max(out[i], a);
      }
  }
  return sharp(out, { raw: { width: W, height: info.height, channels: 1 } })
    .png()
    .toBuffer();
}

/** A flat work squared by the perspective warp: its matte is the square itself, corners softened. */
async function squareMatte(buffer, square) {
  const { width: W, height: H } = await sharp(buffer).metadata();
  const inset = 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#000"/><rect x="${square.left + inset}" y="${square.top + inset}" width="${square.side - 2 * inset}" height="${square.side - 2 * inset}" rx="3" fill="#fff"/></svg>`;
  return sharp(Buffer.from(svg)).greyscale().png().toBuffer();
}

/** Grows the white of a one-channel mask by r pixels (a square max filter, run along rows then columns). */
function growMask(mask, W, H, r) {
  const tmp = Buffer.alloc(W * H);
  const out = Buffer.alloc(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let m = 0;
      for (let k = Math.max(0, x - r); k <= Math.min(W - 1, x + r) && m < 255; k++)
        m = Math.max(m, mask[y * W + k]);
      tmp[y * W + x] = m;
    }
  for (let x = 0; x < W; x++)
    for (let y = 0; y < H; y++) {
      let m = 0;
      for (let k = Math.max(0, y - r); k <= Math.min(H - 1, y + r) && m < 255; k++)
        m = Math.max(m, tmp[k * W + x]);
      out[y * W + x] = m;
    }
  return out;
}

function withAlpha(rgb, alpha, n) {
  const rgba = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    rgba[i * 4] = rgb[i * 3];
    rgba[i * 4 + 1] = rgb[i * 3 + 1];
    rgba[i * 4 + 2] = rgb[i * 3 + 2];
    rgba[i * 4 + 3] = alpha[i];
  }
  return rgba;
}

/**
 * Paints the piece out of the hero (push–pull fill): the matte, grown a little, is the hole; the
 * hole is filled from ever coarser averages of the room around it, then softened, so a few pixels of
 * the "room behind" can show when the piece layer moves.
 */
async function inpaint(rgb, matte, W, H) {
  const hole = growMask(Buffer.from(matte.map((v) => (v > 16 ? 255 : 0))), W, H, 10);
  // level 0: premultiplied colour and weight
  let w = W;
  let h = H;
  let col = new Float32Array(W * H * 3);
  let wt = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const k = hole[i] ? 0 : 1;
    wt[i] = k;
    for (let c = 0; c < 3; c++) col[i * 3 + c] = rgb[i * 3 + c] * k;
  }
  const levels = [{ w, h, col, wt }];
  while (w > 4 && h > 4) {
    const nw = Math.ceil(w / 2);
    const nh = Math.ceil(h / 2);
    const ncol = new Float32Array(nw * nh * 3);
    const nwt = new Float32Array(nw * nh);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const j = (y >> 1) * nw + (x >> 1);
        nwt[j] += wt[i] / 4;
        for (let c = 0; c < 3; c++) ncol[j * 3 + c] += col[i * 3 + c] / 4;
      }
    levels.push({ w: nw, h: nh, col: ncol, wt: nwt });
    w = nw;
    h = nh;
    col = ncol;
    wt = nwt;
  }
  // pull: from the coarsest level up, fill what each level lacks from the one below it (bilinear)
  const coarse = levels[levels.length - 1];
  const mean = [0, 0, 0];
  let total = 0;
  for (let i = 0; i < coarse.w * coarse.h; i++) {
    total += coarse.wt[i];
    for (let c = 0; c < 3; c++) mean[c] += coarse.col[i * 3 + c];
  }
  let fill = null;
  for (let l = levels.length - 1; l >= 0; l--) {
    const L = levels[l];
    const out = new Float32Array(L.w * L.h * 3);
    for (let y = 0; y < L.h; y++)
      for (let x = 0; x < L.w; x++) {
        const i = y * L.w + x;
        const a = Math.min(1, L.wt[i]);
        for (let c = 0; c < 3; c++) {
          const own = L.wt[i] > 1e-4 ? L.col[i * 3 + c] / L.wt[i] : 0;
          let below = mean[c] / Math.max(1e-4, total);
          if (fill) {
            const fx = Math.min(fill.w - 1, Math.max(0, (x + 0.5) / 2 - 0.5));
            const fy = Math.min(fill.h - 1, Math.max(0, (y + 0.5) / 2 - 0.5));
            const x0 = Math.floor(fx);
            const y0 = Math.floor(fy);
            const x1 = Math.min(fill.w - 1, x0 + 1);
            const y1 = Math.min(fill.h - 1, y0 + 1);
            const tx = fx - x0;
            const ty = fy - y0;
            const at = (yy, xx) => fill.out[(yy * fill.w + xx) * 3 + c];
            below =
              (at(y0, x0) * (1 - tx) + at(y0, x1) * tx) * (1 - ty) +
              (at(y1, x0) * (1 - tx) + at(y1, x1) * tx) * ty;
          }
          out[i * 3 + c] = own * a + below * (1 - a);
        }
      }
    fill = { w: L.w, h: L.h, out };
  }
  const filled = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H * 3; i++) filled[i] = Math.max(0, Math.min(255, Math.round(fill.out[i])));
  // soften only inside the hole, so the room itself stays sharp
  const soft = await sharp(filled, { raw: { width: W, height: H, channels: 3 } })
    .blur(6)
    .raw()
    .toBuffer();
  const holeSoft = await sharp(hole, { raw: { width: W, height: H, channels: 1 } })
    .blur(4)
    .extractChannel(0)
    .raw()
    .toBuffer();
  const out = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) {
    const k = holeSoft[i] / 255;
    for (let c = 0; c < 3; c++) out[i * 3 + c] = Math.round(rgb[i * 3 + c] * (1 - k) + soft[i * 3 + c] * k);
  }
  return out;
}

/* ---------------- main ---------------- */

async function prepare(slug) {
  const cfg = CONFIG[slug];
  const dir = path.join(PRODUCTS, slug);
  const file = originalFor(slug);
  if (!cfg || !file) {
    console.warn(`skip ${slug}: ${cfg ? "no original photograph" : "no crop config"}`);
    return;
  }
  mkdirSync(dir, { recursive: true });
  const { buffer, square } = await cleanBase(file, cfg);
  let { matte, method } =
    cfg.matte === "square" && square
      ? { matte: await squareMatte(buffer, square), method: "the squared tile's own edges" }
      : await matteFor(slug, buffer, cfg.focus);
  matte = await addByContrast(matte, buffer, cfg.add);
  if (process.env.DEBUG_DIR) {
    await sharp(buffer).toFile(path.join(process.env.DEBUG_DIR, `${slug}-base.png`));
    await sharp(matte).toFile(path.join(process.env.DEBUG_DIR, `${slug}-matte.png`));
  }
  const b = await bounds(matte);

  // hero: the whole piece with a margin, centred, 4:5
  const heroH = b.h * (1 + cfg.hero.pad + cfg.hero.bottomPad);
  const heroCy = b.y0 - b.h * cfg.hero.pad + heroH / 2;
  // `maxBottom` keeps the window above a dark band at the foot of the photograph (a counter's shadow edge)
  const heroArea = cfg.hero.maxBottom ? { ...b, H: Math.min(b.H, cfg.hero.maxBottom) } : b;
  const hero = window45(heroArea, b.x0 + b.w / 2, heroCy, Math.max(heroH, (b.w * 1.2 * 5) / 4));
  if (want("hero")) {
    await sharp(buffer)
      .extract(hero)
      .resize(HERO.w, HERO.h, { kernel: "lanczos3" })
      .webp({ quality: 86, smartSubsample: true })
      .toFile(path.join(dir, "hero.webp"));

    // depth layers for the piece page: the piece, and the room with the piece painted out
    const heroMatte = await sharp(matte)
      .greyscale()
      .extract(hero)
      .resize(HERO.w, HERO.h, { kernel: "lanczos3" })
      .raw()
      .toBuffer();
    const heroRgb = await sharp(buffer)
      .removeAlpha()
      .extract(hero)
      .resize(HERO.w, HERO.h, { kernel: "lanczos3" })
      .raw()
      .toBuffer();
    await sharp(withAlpha(heroRgb, heroMatte, HERO.w * HERO.h), {
      raw: { width: HERO.w, height: HERO.h, channels: 4 },
    })
      .webp({ quality: 84, alphaQuality: 90, smartSubsample: true })
      .toFile(path.join(dir, "hero-cutout.webp"));
    const backdrop = await inpaint(heroRgb, heroMatte, HERO.w, HERO.h);
    await sharp(backdrop, { raw: { width: HERO.w, height: HERO.h, channels: 3 } })
      .webp({ quality: 80, smartSubsample: true })
      .toFile(path.join(dir, "hero-backdrop.webp"));
  }

  // details: tighter 4:5 crops
  for (const [i, [fx, fy, fh]] of cfg.details.entries()) {
    if (!want(`detail-${i + 1}`)) continue;
    const win = window45(b, b.x0 + b.w * fx, b.y0 + b.h * fy, b.h * fh);
    await sharp(buffer)
      .extract(win)
      .resize(DETAIL.w, DETAIL.h, { kernel: "lanczos3" })
      .webp({ quality: 86, smartSubsample: true })
      .toFile(path.join(dir, `detail-${i + 1}.webp`));
  }

  // cut-out: the piece alone, trimmed with a small transparent margin
  const m = 8;
  const box = { left: Math.max(0, b.x0 - m), top: Math.max(0, b.y0 - m), width: 0, height: 0 };
  box.width = Math.min(b.W, b.x1 + m + 1) - box.left;
  box.height = Math.min(b.H, b.y1 + m + 1) - box.top;
  if (want("cutout")) {
    const alpha = await sharp(matte).greyscale().extract(box).raw().toBuffer();
    const rgb = await sharp(buffer).removeAlpha().extract(box).raw().toBuffer();
    const rgba = withAlpha(rgb, alpha, box.width * box.height);
    const scale = Math.min(1, CUTOUT_MAX_H / box.height);
    await sharp(rgba, { raw: { width: box.width, height: box.height, channels: 4 } })
      .resize(Math.round(box.width * scale), Math.round(box.height * scale), { kernel: "lanczos3" })
      .webp({ quality: 88, alphaQuality: 100, smartSubsample: true })
      .toFile(path.join(dir, "cutout.webp"));
  }

  console.log(
    `${slug}: piece ${b.w}×${b.h}px at (${b.x0}, ${b.y0}), hero ${hero.width}×${hero.height}, cut-out ${box.width}×${box.height} (${method})`,
  );
}

const wanted = process.argv.slice(2).filter((a) => !a.startsWith("-"));
const slugs = wanted.length
  ? wanted
  : [...new Set([...readdirSync(PRODUCTS), ...Object.keys(CONFIG)])].filter((s) => originalFor(s));
for (const slug of slugs) await prepare(slug);
