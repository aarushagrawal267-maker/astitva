// Rasterise an original SVG design (drawn in code) into a bilinear sampler for texture baking.
import sharp from "sharp";

/** @returns {Promise<{ w: number, h: number, sample(x: number, y: number): [number, number, number, number] }>} x, y in 0..1 (y down) */
export async function svgSampler(svg, w, h) {
  const { data, info } = await sharp(Buffer.from(svg), { density: 72 })
    .resize(w, h, { fit: "fill" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const f = new Float32Array(W * H * 4);
  for (let i = 0; i < f.length; i++) f[i] = data[i] / 255;
  return {
    w: W,
    h: H,
    sample(x, y, wrapX = false) {
      let fx = x * W - 0.5, fy = y * H - 0.5;
      if (wrapX) fx = ((fx % W) + W) % W;
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      const tx = fx - x0, ty = fy - y0;
      const cx = (i) => (wrapX ? ((i % W) + W) % W : Math.min(W - 1, Math.max(0, i)));
      const cy = (j) => Math.min(H - 1, Math.max(0, j));
      const a = (cy(y0) * W + cx(x0)) * 4, b = (cy(y0) * W + cx(x0 + 1)) * 4;
      const c = (cy(y0 + 1) * W + cx(x0)) * 4, d = (cy(y0 + 1) * W + cx(x0 + 1)) * 4;
      const out = [0, 0, 0, 0];
      for (let k = 0; k < 4; k++) {
        const top = f[a + k] + (f[b + k] - f[a + k]) * tx;
        const bot = f[c + k] + (f[d + k] - f[c + k]) * tx;
        out[k] = top + (bot - top) * ty;
      }
      return out;
    },
  };
}
