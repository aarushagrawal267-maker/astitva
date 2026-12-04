// Parametric surfaces → triangle meshes + baked PBR texture sets.
//
// A surface is { name, segU, segV, wrapU, orient, P(u, v) → [x, y, z] (metres),
//   tex: { w, h }, shade(ctx) → { c: [r, g, b] (sRGB 0..1), r: roughness, m: metalness,
//   h: height (mm, relief for the normal map), ao?: baked occlusion 0..1 } ,
//   material: { clearcoat?, clearcoatRoughness?, doubleSided?, normalStrength?, cavity? } }
//
// Texture space and mesh share one parameterisation, so every texel knows its 3D position and
// geometric normal: shading is evaluated as a solid texture on the true surface (wood grain,
// stone veining and casting skin are continuous across seams).
import sharp from "sharp";

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Partial derivatives and unit normal at (u, v); robust at poles (r = 0). */
export function frame(S, u, v) {
  const e = 1e-4;
  const uu = (x) => (S.wrapU ? x : Math.min(1, Math.max(0, x)));
  const vv = (x) => Math.min(1, Math.max(0, x));
  const pu1 = S.P(uu(u + e), v), pu0 = S.P(uu(u - e), v);
  const pv1 = S.P(u, vv(v + e)), pv0 = S.P(u, vv(v - e));
  const Pu = sub(pu1, pu0).map((x) => x / (2 * e));
  const Pv = sub(pv1, pv0).map((x) => x / (2 * e));
  let n = cross(Pu, Pv);
  if (len(n) < 1e-10) {
    // Degenerate (pole): step towards the interior of the parameter domain.
    const v2 = v < 0.5 ? v + 2e-3 : v - 2e-3;
    const a = S.P(uu(u + e), v2), b = S.P(uu(u - e), v2);
    const Pu2 = sub(a, b).map((x) => x / (2 * e));
    n = cross(Pu2, Pv);
  }
  n = norm(n).map((x) => x * (S.orient ?? 1));
  return { Pu, Pv, n };
}

/** Build an indexed triangle mesh (positions, normals, uvs) from a surface. */
export function buildMesh(S) {
  const { segU, segV } = S;
  const nu = segU + 1, nv = segV + 1;
  const pos = new Float32Array(nu * nv * 3), nor = new Float32Array(nu * nv * 3), uv = new Float32Array(nu * nv * 2);
  // Column-wrap: evaluate u = 1 as u = 0 so positions and normals match exactly at the seam.
  for (let j = 0; j < nv; j++) {
    const v = j / segV;
    for (let i = 0; i < nu; i++) {
      const u = i / segU;
      const ue = S.wrapU && i === segU ? 0 : u;
      const p = S.P(ue, v);
      const { n } = frame(S, ue, v);
      const k = j * nu + i;
      pos.set(p, k * 3);
      nor.set(n, k * 3);
      uv[k * 2] = u;
      uv[k * 2 + 1] = v;
    }
  }
  const idx = new Uint32Array(segU * segV * 6);
  let o = 0;
  const flip = (S.orient ?? 1) < 0;
  for (let j = 0; j < segV; j++)
    for (let i = 0; i < segU; i++) {
      const a = j * nu + i, b = a + 1, c = a + 1 + nu, d = a + nu;
      if (!flip) { idx[o++] = a; idx[o++] = b; idx[o++] = c; idx[o++] = a; idx[o++] = c; idx[o++] = d; }
      else { idx[o++] = a; idx[o++] = c; idx[o++] = b; idx[o++] = a; idx[o++] = d; idx[o++] = c; }
    }
  return { pos, nor, uv, idx };
}

function boxBlur(src, w, h, r, wrapU) {
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  const inv = 1 / (2 * r + 1);
  for (let j = 0; j < h; j++) {
    const row = j * w;
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += src[row + (wrapU ? (k + w) % w : Math.min(w - 1, Math.max(0, k)))];
    for (let i = 0; i < w; i++) {
      tmp[row + i] = acc * inv;
      const add = i + r + 1, rem = i - r;
      acc += src[row + (wrapU ? add % w : Math.min(w - 1, add))] - src[row + (wrapU ? (rem + w) % w : Math.max(0, rem))];
    }
  }
  for (let i = 0; i < w; i++) {
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += tmp[Math.min(h - 1, Math.max(0, k)) * w + i];
    for (let j = 0; j < h; j++) {
      out[j * w + i] = acc * inv;
      acc += tmp[Math.min(h - 1, j + r + 1) * w + i] - tmp[Math.max(0, j - r) * w + i];
    }
  }
  return out;
}

/**
 * Bake the texture set for a surface. Returns raw 8-bit RGB buffers for
 * baseColor (sRGB), orm (R occlusion, G roughness, B metalness, linear) and normal (tangent space,
 * glTF convention: +X along +u, +Y towards decreasing v).
 */
export function bake(S) {
  const { w, h } = S.tex;
  const N = w * h;
  const col = new Float32Array(N * 3), rough = new Float32Array(N), metal = new Float32Array(N);
  const hgt = new Float32Array(N), aoB = new Float32Array(N), du = new Float32Array(N), dv = new Float32Array(N);
  const ctx = { u: 0, v: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, i: 0, j: 0, w, h };
  for (let j = 0; j < h; j++) {
    const v = (j + 0.5) / h;
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w;
      const p = S.P(u, v);
      const f = frame(S, u, v);
      ctx.u = u; ctx.v = v; ctx.x = p[0]; ctx.y = p[1]; ctx.z = p[2];
      ctx.nx = f.n[0]; ctx.ny = f.n[1]; ctx.nz = f.n[2]; ctx.i = i; ctx.j = j;
      const s = S.shade(ctx);
      const k = j * w + i;
      col[k * 3] = s.c[0]; col[k * 3 + 1] = s.c[1]; col[k * 3 + 2] = s.c[2];
      rough[k] = s.r; metal[k] = s.m; hgt[k] = (s.h ?? 0) * 1e-3; aoB[k] = s.ao ?? 1;
      du[k] = Math.max(len(f.Pu) / w, 2e-5);
      dv[k] = Math.max(len(f.Pv) / h, 2e-5);
    }
  }
  const strength = S.material?.normalStrength ?? 1;
  const nrm = new Uint8Array(N * 3), base = new Uint8Array(N * 3), orm = new Uint8Array(N * 3);
  // Cavity occlusion from the relief (engraving, pores, threads read in ambient light).
  const cav = S.material?.cavity ?? 0;
  let blur = null;
  if (cav > 0) blur = boxBlur(boxBlur(hgt, w, h, 6, S.wrapU), w, h, 6, S.wrapU);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      const il = S.wrapU ? (i - 1 + w) % w : Math.max(0, i - 1), ir = S.wrapU ? (i + 1) % w : Math.min(w - 1, i + 1);
      const jl = Math.max(0, j - 1), jr = Math.min(h - 1, j + 1);
      let dhdu = (hgt[j * w + ir] - hgt[j * w + il]) / ((ir - il + (ir < il ? w : 0)) * du[k]);
      let dhdv = (hgt[jr * w + i] - hgt[jl * w + i]) / ((jr - jl || 1) * dv[k]);
      dhdu *= strength; dhdv *= strength;
      const lim = 4; // keep slopes sane near poles
      dhdu = Math.max(-lim, Math.min(lim, dhdu)); dhdv = Math.max(-lim, Math.min(lim, dhdv));
      let nx = -dhdu, ny = -dhdv, nz = 1;
      const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      nrm[k * 3] = Math.round((nx * 0.5 + 0.5) * 255);
      nrm[k * 3 + 1] = Math.round((-ny * 0.5 + 0.5) * 255);
      nrm[k * 3 + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      // House material gate (§5A.5.5): albedo within sRGB 30–240, roughness ≥ 0.12.
      for (let c = 0; c < 3; c++) base[k * 3 + c] = Math.round(Math.min(240, Math.max(30, col[k * 3 + c] * 255)));
      let ao = aoB[k];
      if (blur) ao *= Math.max(0.35, Math.min(1, 1 - cav * (blur[k] - hgt[k]) * 1e3));
      orm[k * 3] = Math.round(Math.max(0, Math.min(1, ao)) * 255);
      orm[k * 3 + 1] = Math.round(Math.max(0.12, Math.min(1, rough[k])) * 255);
      orm[k * 3 + 2] = Math.round(Math.max(0, Math.min(1, metal[k])) * 255);
    }
  return { w, h, base, orm, nrm };
}

export async function encodeJpeg(buf, w, h, quality = 88, subsample = true) {
  return sharp(Buffer.from(buf), { raw: { width: w, height: h, channels: 3 } })
    .jpeg({ quality, mozjpeg: true, chromaSubsampling: subsample ? "4:2:0" : "4:4:4" })
    .toBuffer();
}

/* ----------------------------------------------------------- shape helpers */

/** Catmull–Rom smoothed polyline resampled by arclength. pts: [[r, y], …] (metres). */
export function profile(pts, samples = 2048) {
  // Dense Catmull-Rom (centripetal-ish, uniform here) through control points; "sharp" points can be
  // made by duplicating a point.
  const dense = [];
  const n = pts.length;
  for (let k = 0; k < n - 1; k++) {
    const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(n - 1, k + 2)];
    const steps = 24;
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      dense.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  dense.push(pts[n - 1]);
  const L = [0];
  for (let k = 1; k < dense.length; k++) L.push(L[k - 1] + Math.hypot(dense[k][0] - dense[k - 1][0], dense[k][1] - dense[k - 1][1]));
  const total = L[L.length - 1];
  const r = new Float64Array(samples + 1), y = new Float64Array(samples + 1);
  let seg = 0;
  for (let s = 0; s <= samples; s++) {
    const target = (s / samples) * total;
    while (seg < L.length - 2 && L[seg + 1] < target) seg++;
    const t = (target - L[seg]) / (L[seg + 1] - L[seg] || 1);
    r[s] = Math.max(0, dense[seg][0] + (dense[seg + 1][0] - dense[seg][0]) * t);
    y[s] = dense[seg][1] + (dense[seg + 1][1] - dense[seg][1]) * t;
  }
  /** Arclength position (metres) of every control point, for region tests in shaders. */
  const ctrlS = pts.map((p) => {
    let best = 0, bd = 1e9;
    for (let k = 0; k < dense.length; k++) { const d = Math.hypot(dense[k][0] - p[0], dense[k][1] - p[1]); if (d < bd) { bd = d; best = k; } }
    return L[best] / total;
  });
  function at(v) {
    const f = Math.min(1, Math.max(0, v)) * samples;
    const i = Math.min(samples - 1, Math.floor(f)), t = f - i;
    return [r[i] + (r[i + 1] - r[i]) * t, y[i] + (y[i + 1] - y[i]) * t];
  }
  return { at, total, ctrlS };
}

/** Surface of revolution about +Y; θ = 0 faces +X, front (+Z) is u = 0.75. disp(θ, v, r, y) → radial offset (m). */
export function lathe(prof, { disp = null } = {}) {
  return (u, v) => {
    const [r0, y] = prof.at(v);
    const th = u * Math.PI * 2;
    const r = r0 > 0 ? Math.max(0, r0 + (disp ? disp(th, v, r0, y) : 0)) : 0;
    return [r * Math.cos(th), y, -r * Math.sin(th)];
  };
}

/** Rotation-minimising frames along a polyline curve. */
export function tubeFrames(pts) {
  const T = [], N1 = [], N2 = [];
  for (let k = 0; k < pts.length; k++) {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
    T.push(norm(sub(b, a)));
  }
  let ref = Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let n1 = norm(cross(cross(T[0], ref), T[0]));
  for (let k = 0; k < pts.length; k++) {
    if (k > 0) {
      // project previous normal onto the plane of the new tangent
      const t = T[k];
      const d = n1[0] * t[0] + n1[1] * t[1] + n1[2] * t[2];
      n1 = norm([n1[0] - d * t[0], n1[1] - d * t[1], n1[2] - d * t[2]]);
    }
    N1.push(n1);
    N2.push(cross(T[k], n1));
  }
  return { T, N1, N2 };
}

/** Catmull–Rom spline through 3D points, densely sampled and arclength-parameterised. */
export function spline3(ctrl, samples = 600) {
  const dense = [];
  const n = ctrl.length;
  for (let k = 0; k < n - 1; k++) {
    const p0 = ctrl[Math.max(0, k - 1)], p1 = ctrl[k], p2 = ctrl[k + 1], p3 = ctrl[Math.min(n - 1, k + 2)];
    for (let s = 0; s < 32; s++) {
      const t = s / 32, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      dense.push([0, 1, 2].map((q) => f(p0[q], p1[q], p2[q], p3[q])));
    }
  }
  dense.push(ctrl[n - 1]);
  const L = [0];
  for (let k = 1; k < dense.length; k++) L.push(L[k - 1] + len(sub(dense[k], dense[k - 1])));
  const total = L[L.length - 1];
  const out = [];
  let seg = 0;
  for (let s = 0; s <= samples; s++) {
    const target = (s / samples) * total;
    while (seg < L.length - 2 && L[seg + 1] < target) seg++;
    const t = (target - L[seg]) / (L[seg + 1] - L[seg] || 1);
    out.push([0, 1, 2].map((q) => dense[seg][q] + (dense[seg + 1][q] - dense[seg][q]) * t));
  }
  return { pts: out, total };
}

/** Tube along a spline with radius(v) (metres) and optional surface displacement disp(u, v) (metres). */
export function tube(ctrl, radius, { disp = null, samples = 600 } = {}) {
  const sp = spline3(ctrl, samples);
  const fr = tubeFrames(sp.pts);
  const P = (u, v) => {
    const f = Math.min(1, Math.max(0, v)) * samples;
    const i = Math.min(samples - 1, Math.floor(f)), t = f - i;
    const lerp = (A, B) => [0, 1, 2].map((q) => A[q] + (B[q] - A[q]) * t);
    const c = lerp(sp.pts[i], sp.pts[i + 1]);
    const n1 = lerp(fr.N1[i], fr.N1[i + 1]), n2 = lerp(fr.N2[i], fr.N2[i + 1]);
    const a = u * Math.PI * 2;
    const R = Math.max(0, radius(v) + (disp ? disp(u, v) : 0));
    const ca = Math.cos(a), sa = Math.sin(a);
    return [c[0] + R * (ca * n1[0] + sa * n2[0]), c[1] + R * (ca * n1[1] + sa * n2[1]), c[2] + R * (ca * n1[2] + sa * n2[2])];
  };
  // Determine orientation so normals face away from the spine.
  const S = { P, wrapU: true, orient: 1 };
  const { n } = frame(S, 0.13, 0.5);
  const c = sp.pts[Math.floor(samples / 2)];
  const p = P(0.13, 0.5);
  const out = sub(p, c);
  const orient = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] >= 0 ? 1 : -1;
  return { P, orient, length: sp.total, centre: sp.pts };
}

/** Superellipse (rounded rectangle) outline, arclength parameterised. Returns at(u) → { x, z, nx, nz }. */
export function roundedRect(a, b, n = 10, samples = 4096) {
  const raw = [];
  for (let k = 0; k <= samples; k++) {
    const t = (k / samples) * Math.PI * 2;
    const c = Math.cos(t), s = Math.sin(t);
    raw.push([a * Math.sign(c) * Math.abs(c) ** (2 / n), -b * Math.sign(s) * Math.abs(s) ** (2 / n)]);
  }
  const L = [0];
  for (let k = 1; k < raw.length; k++) L.push(L[k - 1] + Math.hypot(raw[k][0] - raw[k - 1][0], raw[k][1] - raw[k - 1][1]));
  const total = L[L.length - 1];
  const tab = [];
  let seg = 0;
  for (let k = 0; k <= samples; k++) {
    const target = (k / samples) * total;
    while (seg < L.length - 2 && L[seg + 1] < target) seg++;
    const t = (target - L[seg]) / (L[seg + 1] - L[seg] || 1);
    tab.push([raw[seg][0] + (raw[seg + 1][0] - raw[seg][0]) * t, raw[seg][1] + (raw[seg + 1][1] - raw[seg][1]) * t]);
  }
  return {
    perimeter: total,
    at(u) {
      const f = (((u % 1) + 1) % 1) * samples;
      const i = Math.min(samples - 1, Math.floor(f)), t = f - i;
      const x = tab[i][0] + (tab[i + 1][0] - tab[i][0]) * t, z = tab[i][1] + (tab[i + 1][1] - tab[i][1]) * t;
      const i2 = (i + 1) % samples, i0 = (i - 1 + samples) % samples;
      const dx = tab[i2][0] - tab[i0][0], dz = tab[i2][1] - tab[i0][1];
      const l = Math.hypot(dx, dz) || 1;
      // outward normal (outline runs clockwise seen from +Y with z = -b sin t)
      return { x, z, nx: -dz / l, nz: dx / l };
    },
  };
}
