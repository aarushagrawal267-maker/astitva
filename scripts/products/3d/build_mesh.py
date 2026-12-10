#!/usr/bin/env python3
"""
3D impressions of the founder's four pieces from ONE photograph each (docs/build/CHANGES_DEC10.md §6, §10).

For each piece this reads scripts/products/originals/<slug>/original.jpg (the founder's own photograph; nothing else)
and writes an intermediate mesh + texture atlas into $BUILD_DIR/<slug>/ (default /tmp/astitva-3d) that
scripts/products/3d/pack.mjs turns into model.glb / room.glb.

Method
  1. Crop to the piece (three photos are of a screen: the bezel and screen edges are cropped away and
     the moire softened with a small median).
  2. Depth: Depth Anything V2 Small (Apache-2.0), ONNX, run on the crop with its real surroundings.
  3. Mask: foreground by depth, snapped to the photo's edges with a guided filter (plus a colour key for
     the Dhokra, whose bronze is dark on a light tiled wall).
  4. Figure: a closed solid volume. The silhouette is inflated from its distance transform with a
     superelliptic cross-section whose depth is a fixed share of the local width (depth/width about
     0.6 for the Saraswati, 0.7-0.85 for the bronzes), softly capped to the piece's real depth; the cut
     where the figure meets its base is not treated as an edge, so the volume stays full there. A broad
     mid-plane follows the photo's depth (nearer parts sit forward) and the detrended monocular depth is
     added as relief. Front and back are heightfields over the silhouette inset by ~22% of the local
     half-width; a round side band carries the section from the front rim round the silhouette to the
     back rim, with its own texture strips baked into the atlas: the photo where the band still faces
     the camera, then the photo's edge colours (blurred along the outline) blending into the back's,
     with triplanar material noise, so there is no seam and nothing is stretched. The back is the
     front's relief mirrored at about 40% amplitude (face-scale detail softened) plus a small material-
     noise displacement, textured with the piece's low-passed colours, the same material noise (wood
     grain / cast bronze skin / Dhokra wax-thread lumps) and the mirrored relief's cavity shading.
     Normals are shared across the UV seams; the body is watertight and consistently wound.
  5. Base: a turned (round) or rectangular (bevelled) base built row by row from the photo's own
     silhouette, front-projected with the photo; the top face takes the visible top band of the photo.
  6. Tile: perspective-squared, a slab with the depth relief on the front and a plain back.

Python deps (venv): numpy, opencv-python-headless, onnxruntime, pillow.
  python3 -m venv /tmp/astitva-3d/venv && /tmp/astitva-3d/venv/bin/pip install numpy opencv-python-headless onnxruntime pillow
  curl -L -o /tmp/astitva-3d/da2s.onnx https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/main/onnx/model.onnx
Usage: DEPTH_MODEL=/tmp/astitva-3d/da2s.onnx python build_mesh.py [slug ...]
"""
import json
import os
import sys

import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from depth import estimate  # noqa: E402
from segment import segment  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, "../../.."))
PRODUCTS = os.path.join(ROOT, "public/products")
ORIGINALS = os.path.join(ROOT, "scripts/products/originals")
BUILD = os.environ.get("BUILD_DIR", "/tmp/astitva-3d")
MODEL = os.environ.get("DEPTH_MODEL", os.path.join(BUILD, "da2s.onnx"))

# All pixel values are in the original photograph's coordinates. Real sizes from §10.
CONFIG = {
    "saraswati-wood-carving": dict(
        kind="figure", box=(150, 230, 740, 1130), screen=True, height_m=0.45, grade=(1.0, 0.98, 0.86),
        seg={},
        # base: rectangular plinth (upper slab + fluted lower tier) on the photo's own outline
        base=dict(shape="rect", top_back=946, top=953, bottom=1102, mask_rows=(953, 1096), depth_ratio=0.52,
                  cap_band=(954, 962)),
        body=dict(af=0.72, ab=0.62, cap_f=0.090, cap_b=0.080, relief=0.035, relief_b=0.014, mid=0.020, fade=0.012,
                  R=0.03, kmin=0.4, noise_m=0.0004, p=2.6),
        material="wood",
    ),
    "standing-bronze-figure": dict(
        kind="figure", box=(60, 300, 520, 1120), screen=True, height_m=0.60, grade=(1.0, 0.98, 0.88), clahe=2.2,
        seg={},
        # turned base: a disc on a domed foot
        base=dict(shape="round", top_back=957, top=976, bottom=1094, mask_rows=(976, 1080)),
        body=dict(af=0.72, ab=0.66, cap_f=0.060, cap_b=0.055, relief=0.022, relief_b=0.009, mid=0.012, fade=0.010,
                  R=0.025, kmin=0.7, noise_m=0.0002, p=2.2),
        material="bronze",
    ),
    "dhokra-tribal-couple": dict(
        kind="figure", box=(320, 230, 900, 1060), screen=False, height_m=0.40,
        seg={"colour": {"dark": 0.40, "sat": 0.28}},
        # one rectangular plinth with bevelled sides, measured on the photo (Y, left, right)
        base=dict(shape="rect", top_back=952, top=977, bottom=1027,
                  profile=[(977, 437, 846), (1000, 428, 852), (1027, 420, 857)], half_depth=0.034),
        body=dict(af=0.88, ab=0.82, cap_f=0.030, cap_b=0.028, relief=0.016, relief_b=0.0065, mid=0.006, fade=0.008,
                  R=0.02, kmin=0.7, noise_m=0.0004, p=2.3),
        material="dhokra",
    ),
    "terracotta-lotus-tile": dict(
        kind="tile", box=(60, 250, 820, 1000), screen=True, size_m=0.30, body_m=0.019, relief_m=0.011,
        material="terracotta",
    ),
}


# ----------------------------------------------------------------------------- helpers

def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def masked_blur(a, m, sigma):
    m = m.astype(np.float32)
    if a.ndim == 3:
        m = m[..., None]
    num = cv2.GaussianBlur(a * m, (0, 0), sigma)
    den = cv2.GaussianBlur(m, (0, 0), sigma)
    if a.ndim == 3 and den.ndim == 2:
        den = den[..., None]
    return np.where(den > 1e-4, num / np.maximum(den, 1e-4), 0).astype(np.float32)


def fill_outside(rgb, mask, erode=2):
    """Bleeds the piece's own colours outwards so texture filtering never picks up the backdrop."""
    inner = cv2.erode(mask.astype(np.uint8), np.ones((2 * erode + 1, 2 * erode + 1), np.uint8))
    if inner.sum() == 0:
        inner = mask.astype(np.uint8)
    _, labels = cv2.distanceTransformWithLabels((1 - inner).astype(np.uint8), cv2.DIST_L2, 5,
                                                labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(inner == 0)
    zy, zx = np.nonzero(inner)
    # label -> coordinates of the zero (inside) pixel
    lab_of_zero = labels[zy, zx]
    lut = np.zeros((labels.max() + 1, 2), np.int32)
    lut[lab_of_zero] = np.stack([zy, zx], 1)
    out = rgb.copy()
    src = lut[labels[ys, xs]]
    out[ys, xs] = rgb[src[:, 0], src[:, 1]]
    # soften the bled region so it does not band
    blurred = cv2.GaussianBlur(out, (0, 0), 2)
    out[ys, xs] = blurred[ys, xs]
    return out


def vertex_normals(P, F):
    n = np.zeros_like(P)
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
    fn = np.cross(b - a, c - a)
    for k in range(3):
        np.add.at(n, F[:, k], fn)
    ln = np.linalg.norm(n, axis=1, keepdims=True)
    n = n / np.maximum(ln, 1e-12)
    n[ln[:, 0] < 1e-12] = [0, 0, 1]
    return n.astype(np.float32)


def sample(img, xs, ys):
    """Bilinear sample of a float image at pixel coords (clamped to the image)."""
    img = img.astype(np.float32)
    H, W = img.shape[:2]
    x = np.clip(np.asarray(xs, np.float64).ravel(), 0, W - 1)
    y = np.clip(np.asarray(ys, np.float64).ravel(), 0, H - 1)
    x0 = np.minimum(np.floor(x).astype(np.int64), W - 2); y0 = np.minimum(np.floor(y).astype(np.int64), H - 2)
    fx = x - x0; fy = y - y0
    if img.ndim == 3:
        fx = fx[:, None]; fy = fy[:, None]
    return (img[y0, x0] * (1 - fx) * (1 - fy) + img[y0, x0 + 1] * fx * (1 - fy)
            + img[y0 + 1, x0] * (1 - fx) * fy + img[y0 + 1, x0 + 1] * fx * fy)


def orient(P, F, want):
    """Flips faces whose normals disagree with `want` (N×3 directions, per face)."""
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
    fn = np.cross(b - a, c - a)
    flip = (fn * want).sum(1) < 0
    F = F.copy()
    F[flip] = F[flip][:, [0, 2, 1]]
    return F


# ----------------------------------------------------------------------------- volumetric figure

def grid_solid(inner, step):
    """Regular grid over the inner (inset) silhouette: front and back heightfield faces share the same xy
    vertices; the boundary is returned as closed, consistently oriented loops with outward normals.
    All coordinates in crop pixels (x right, y down)."""
    H, W = inner.shape
    ny, nx = H // step, W // step
    gy, gx = np.mgrid[0:ny, 0:nx]
    cell = sample(inner.astype(np.float32), (gx + 0.5) * step, (gy + 0.5) * step).reshape(ny, nx) > 0.5
    # remove diagonal-only contacts (non-manifold corners) by filling one of the two empty cells
    for _ in range(4):
        a, b, c, d = cell[:-1, :-1], cell[:-1, 1:], cell[1:, :-1], cell[1:, 1:]
        fix = (a & d & ~b & ~c) | (b & c & ~a & ~d)
        if not fix.any():
            break
        yy, xx = np.nonzero(fix)
        cell[yy, xx + 1] = True
    # drop specks (tiny islands make degenerate side bands)
    n, lab, st, _ = cv2.connectedComponentsWithStats(cell.astype(np.uint8), 4)
    if n > 2:
        keep = np.zeros(n, bool)
        keep[1:] = st[1:, 4] >= 6
        cell = keep[lab]
    vid = -np.ones((ny + 1, nx + 1), np.int64)
    used = np.zeros((ny + 1, nx + 1), bool)
    cy, cx = np.nonzero(cell)
    for dy, dx in ((0, 0), (0, 1), (1, 0), (1, 1)):
        used[cy + dy, cx + dx] = True
    vy, vx = np.nonzero(used)
    vid[vy, vx] = np.arange(len(vy))
    X = (vx * step).astype(np.float64)
    Y = (vy * step).astype(np.float64)
    nv = len(vy)
    v00 = vid[cy, cx]; v01 = vid[cy, cx + 1]; v10 = vid[cy + 1, cx]; v11 = vid[cy + 1, cx + 1]
    # wound counter-clockwise seen from +z (x right, y down): consistent by construction
    F = np.concatenate([np.stack([v00, v11, v10], 1), np.stack([v00, v01, v11], 1)])

    # boundary edges with their outward (2D) normal
    pad = np.zeros((ny + 2, nx + 2), bool)
    pad[1:-1, 1:-1] = cell
    ea, eb, eo = [], [], []
    up, dn = pad[:-1, 1:-1], pad[1:, 1:-1]
    iy, jx = np.nonzero(up != dn)
    for sgn, sel in ((1, up[iy, jx] & ~dn[iy, jx]), (-1, dn[iy, jx] & ~up[iy, jx])):
        i, j = iy[sel], jx[sel]
        ea.append(vid[i, j]); eb.append(vid[i, j + 1]); eo.append(np.tile([0, sgn], (len(i), 1)))
    lf, rt = pad[1:-1, :-1], pad[1:-1, 1:]
    iy, jx = np.nonzero(lf != rt)
    for sgn, sel in ((1, lf[iy, jx] & ~rt[iy, jx]), (-1, rt[iy, jx] & ~lf[iy, jx])):
        i, j = iy[sel], jx[sel]
        ea.append(vid[i, j]); eb.append(vid[i + 1, j]); eo.append(np.tile([sgn, 0], (len(i), 1)))
    ea = np.concatenate(ea); eb = np.concatenate(eb); eo = np.concatenate(eo).astype(np.float64)
    # orient every boundary edge so that the outside is on the same hand: cross(d, eo) > 0
    d = np.stack([X[eb] - X[ea], Y[eb] - Y[ea]], 1)
    sw = d[:, 0] * eo[:, 1] - d[:, 1] * eo[:, 0] < 0
    ea2 = np.where(sw, eb, ea); eb2 = np.where(sw, ea, eb)
    ea, eb = ea2, eb2

    # smooth the staircase outline (boundary vertices slide along their loop)
    bnd = np.zeros(nv, bool)
    bnd[ea] = True; bnd[eb] = True
    deg = np.bincount(np.concatenate([ea, eb]), minlength=nv)
    ok = bnd & (deg == 2)
    def area(X, Y):
        a, b, c = F[:, 0], F[:, 1], F[:, 2]
        return (X[b] - X[a]) * (Y[c] - Y[a]) - (Y[b] - Y[a]) * (X[c] - X[a])

    for _ in range(8):
        sx = np.zeros(nv); sy = np.zeros(nv)
        np.add.at(sx, ea, X[eb]); np.add.at(sx, eb, X[ea])
        np.add.at(sy, ea, Y[eb]); np.add.at(sy, eb, Y[ea])
        Xn = np.where(ok, 0.5 * X + 0.25 * sx, X)
        Yn = np.where(ok, 0.5 * Y + 0.25 * sy, Y)
        # never fold a triangle over: vertices of faces that would invert keep their position
        for _ in range(4):
            bad = area(Xn, Yn) <= 0.05 * step * step
            if not bad.any():
                break
            vb = np.unique(F[bad])
            Xn[vb] = X[vb]; Yn[vb] = Y[vb]
        X, Y = Xn, Yn

    # chain the directed edges into loops
    nxt = {}
    for a, b in zip(ea.tolist(), eb.tolist()):
        nxt.setdefault(a, []).append(b)
    loops = []
    while nxt:
        start = next(iter(nxt))
        loop = [start]
        cur = start
        while True:
            outs = nxt.get(cur)
            if not outs:
                break
            nb = outs.pop()
            if not outs:
                del nxt[cur]
            if nb == start:
                break
            loop.append(nb)
            cur = nb
        if len(loop) >= 4:
            loops.append(np.array(loop, np.int64))
    # outward normal per loop vertex from its neighbours along the loop
    eo_of = {}
    for a, o in zip(ea.tolist(), eo):
        eo_of[a] = o
    normals = []
    for L in loops:
        p = np.stack([X[L], Y[L]], 1)
        t = np.roll(p, -1, 0) - np.roll(p, 1, 0)
        n = np.stack([t[:, 1], -t[:, 0]], 1)
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        ref = np.array([eo_of[v] for v in L.tolist()])
        if (n * ref).sum() < 0:
            n = -n
        normals.append(n)
    return dict(X=X, Y=Y, F=F, loops=loops, normals=normals, bnd=bnd)


def band_profile(xy, n, s0, R, zf, zb, c, t, p=2.0):
    """Side band from the front rim (t=0) round the silhouette (t=0.5) to the back rim (t=1): the
    (super)elliptic cross-section of the inflation continued past the inset, so the wall is round, not a
    vertical strip. All per-column arrays are (N,) or (N,2); t is (K,). Returns positions (N,K,3) in pixels."""
    e = 2.0 / p
    psi0 = np.arccos(np.clip(1 - s0 / R, 0, 1) ** (1 / e))[:, None]
    tt = t[None, :]
    front = tt <= 0.5
    psi = np.where(front, psi0 * (1 - 2 * tt), psi0 * (2 * tt - 1))
    s = R[:, None] * (1 - np.cos(psi) ** e)
    out = s0[:, None] - s
    k = np.sin(psi) ** e / np.maximum(np.sin(psi0) ** e, 1e-6)
    z = c[:, None] + np.where(front, zf[:, None] - c[:, None], zb[:, None] - c[:, None]) * k
    px_ = xy[:, None, 0] + n[:, None, 0] * out
    py_ = xy[:, None, 1] + n[:, None, 1] * out
    return np.stack([px_, py_, z], -1)


def smooth_normals(P, F):
    """Vertex normals averaged over all vertices sharing a position (across UV seams), so the front, side
    band and back shade as one surface."""
    key = np.round(P / 1e-3).astype(np.int64)
    _, inv = np.unique(key, axis=0, return_inverse=True)
    inv = inv.ravel()
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
    fn = np.cross(b - a, c - a)
    acc = np.zeros((inv.max() + 1, 3))
    for k in range(3):
        np.add.at(acc, inv[F[:, k]], fn)
    n = acc[inv]
    ln = np.linalg.norm(n, axis=1, keepdims=True)
    return (n / np.maximum(ln, 1e-12)).astype(np.float32)


def material_noise(shape, material, seed=7):
    """Zero-mean, unit-std surface noise in pixel space, shaped per craft: wood has a vertical grain and
    soft mottling, bronze a fine cast skin with patina blotches, Dhokra the lumpy wax-thread casting."""
    rng = np.random.default_rng(seed)
    H, W = shape

    def octave(sx, sy, w):
        r = rng.standard_normal((H, W)).astype(np.float32)
        r = cv2.GaussianBlur(r, (0, 0), sigmaX=sx, sigmaY=sy)
        return w * r / max(r.std(), 1e-6)

    if material == "wood":
        g = octave(0.7, 0.7, 0.35) + octave(0.9, 7.0, 0.8) + octave(2.0, 14.0, 0.45) + octave(18, 18, 0.35)
    elif material == "bronze":
        g = octave(0.7, 0.7, 0.45) + octave(2.5, 2.5, 0.5) + octave(12, 12, 0.6)
    else:  # dhokra
        g = octave(0.8, 0.8, 0.4) + octave(1.8, 1.8, 0.7) + octave(5, 5, 0.5) + octave(16, 16, 0.4)
    return (g / g.std()).astype(np.float32)

# ----------------------------------------------------------------------------- base (lathe)

def lathe_base(rows, shape, offset, N):
    """rows: list of (y, cx, halfwidth). Cross-section round (ellipse) or rounded rectangle (superellipse)
    with half-depth = halfwidth - offset. Returns ring positions (R×N×3) in pixel units, pixel coords."""
    th = np.linspace(0, 2 * np.pi, N, endpoint=False)
    c, s = np.cos(th), np.sin(th)
    if shape == "round":
        fx, fz = c, s
    else:
        p = 10.0
        fx = np.sign(c) * np.abs(c) ** (2 / p)
        fz = np.sign(s) * np.abs(s) ** (2 / p)
    rings = []
    for y, cx, hw in rows:
        hd = max(hw - offset, 4.0)
        rings.append(np.stack([cx + hw * fx, np.full(N, y), hd * fz], 1))
    return np.array(rings), fx, fz


def build_base(rows, shape, offset, uvmap, capmap, N=160):
    rings, fx, fz = lathe_base(rows, shape, offset, N)
    R = len(rings)
    P = rings.reshape(-1, 3)
    # side faces (ring k to k+1), seams closed by wrapping
    F = []
    for k in range(R - 1):
        a = k * N + np.arange(N)
        b = k * N + (np.arange(N) + 1) % N
        c = (k + 1) * N + np.arange(N)
        d = (k + 1) * N + (np.arange(N) + 1) % N
        F.append(np.stack([a, c, d], 1))
        F.append(np.stack([a, d, b], 1))
    F = np.concatenate(F)
    # outward: away from the ring's axis
    cxs = np.repeat([r[1] for r in rows], N)
    ctr = np.stack([cxs, P[:, 1], np.zeros(len(P))], 1)
    want = (P - ctr)
    fwant = want[F].mean(1)
    F = orient(P, F, fwant)
    # UV: front projection; on the flanks, shift inward so the sides show the carving near the edge
    hw = np.repeat([r[2] for r in rows], N)
    hd = np.maximum(hw - offset, 4.0)
    rel = np.abs(P[:, 0] - cxs) / np.maximum(hw, 1)
    w = smoothstep(0.75, 1.0, rel)
    xt = cxs + (P[:, 0] - cxs) * 0.985 - np.sign(P[:, 0] - cxs) * w * 0.35 * (hd - P[:, 2]).clip(0)
    uv = uvmap(xt, P[:, 1])

    # top cap: concentric rings toward the centre; v maps depth onto the visible top band of the photo
    top_ring = rings[0]
    cx0, hw0 = rows[0][1], rows[0][2]
    hd0 = max(hw0 - offset, 4.0)
    caps_P, caps_uv, caps_F = [], [], []
    K = 6
    base_idx = 0
    for k in range(K + 1):
        t = 1 - k / K
        ring = np.stack([cx0 + (top_ring[:, 0] - cx0) * t, top_ring[:, 1], top_ring[:, 2] * t], 1)
        caps_P.append(ring)
    caps_P = np.concatenate(caps_P)
    for k in range(K):
        a = k * N + np.arange(N)
        b = k * N + (np.arange(N) + 1) % N
        c = (k + 1) * N + np.arange(N)
        d = (k + 1) * N + (np.arange(N) + 1) % N
        caps_F.append(np.stack([a, c, d], 1))
        caps_F.append(np.stack([a, d, b], 1))
    caps_F = np.concatenate(caps_F)
    caps_F = orient(caps_P, caps_F, np.tile([0, -1, 0], (len(caps_F), 1)))  # up = -y in pixel space
    zrel = (caps_P[:, 2] + hd0) / (2 * hd0)  # 0 back .. 1 front
    caps_uv = capmap(cx0 + (caps_P[:, 0] - cx0) * 0.985, zrel)

    # bottom cap: fan
    bot = rings[-1]
    cb = np.array([[rows[-1][1], rows[-1][0], 0.0]])
    bP = np.concatenate([bot, cb])
    i = np.arange(N)
    bF = np.stack([i, (i + 1) % N, np.full(N, N)], 1)
    bF = orient(bP, bF, np.tile([0, 1, 0], (N, 1)))
    buv = uvmap(np.full(len(bP), rows[-1][1]), np.full(len(bP), rows[-1][0] - 3))
    return [(P, F, uv), (caps_P, caps_F, caps_uv), (bP, bF, buv)]


# ----------------------------------------------------------------------------- pieces

def load_crop(cfg, slug):
    im = np.asarray(Image.open(os.path.join(ORIGINALS, slug, "original.jpg")).convert("RGB"))
    x0, y0, x1, y1 = cfg["box"]
    c = np.ascontiguousarray(im[y0:y1, x0:x1])
    if cfg.get("screen"):
        # photographed off a screen: soften the moire (horizontal scan banding) along y, then re-sharpen gently
        c = cv2.medianBlur(c, 3)
        c = cv2.GaussianBlur(c, (0, 0), sigmaX=0.5, sigmaY=1.5)
        blur = cv2.GaussianBlur(c, (0, 0), 2.0)
        c = cv2.addWeighted(c, 1.35, blur, -0.35, 0)
    return c


def build_figure(slug, cfg, out):
    x0, y0, x1, y1 = cfg["box"]
    rgb = load_crop(cfg, slug)
    H, W = rgb.shape[:2]
    disp = estimate(rgb, MODEL, long_side=910)
    mask, soft = segment(rgb, disp, cfg["seg"])
    b = cfg["base"]
    Yb, Yt, Ybot = b["top_back"] - y0, b["top"] - y0, b["bottom"] - y0
    rows_any = np.nonzero(mask.any(1))[0]
    ytop = rows_any[0]
    s = cfg["height_m"] / (Ybot - ytop)  # metres per pixel
    px = lambda m: m / s  # noqa: E731
    material = cfg["material"]

    # --- figure mask: above the base's top front edge; between the top band rows only the feet
    fig = mask.copy()
    fig[Yt + 3:] = False
    feet_cols = cv2.dilate(mask[Yb - 8:Yb - 4].any(0).astype(np.uint8)[None], np.ones((1, 17), np.uint8))[0] > 0
    band = fig[Yb:Yt + 3]
    band[:, ~feet_cols] = False
    fig[Yb:Yt + 3] = band
    from segment import clean
    fig = clean(fig, 0.02, 0)
    # close hairline inlets and pin-holes: in the round they would read as slits through the volume
    kc = max(3, int(round(px(0.0022))) * 2 + 1)
    fig = cv2.morphologyEx(fig.astype(np.uint8), cv2.MORPH_CLOSE,
                           cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (kc, kc))) > 0
    fig = clean(fig, 0.02, int(px(0.012) ** 2))

    # --- depth relief within the figure (detrended, normalised, smoothed)
    m = fig
    d = disp.copy()
    yy, xx = np.nonzero(m)
    A = np.stack([np.ones_like(yy), yy, xx], 1).astype(np.float64)
    coef, *_ = np.linalg.lstsq(A, d[yy, xx].astype(np.float64), rcond=None)
    gy, gx = np.mgrid[0:H, 0:W]
    d = d - (coef[0] + coef[1] * gy + coef[2] * gx)
    lo, hi = np.percentile(d[m], [3, 98])
    dn = np.clip((d - lo) / max(hi - lo, 1e-6), 0, 1).astype(np.float32)
    dn = masked_blur(dn, m, 1.6)
    dn = cv2.medianBlur((dn * 255).astype(np.uint8), 5).astype(np.float32) / 255

    # --- volume: elliptic inflation of the silhouette from the distance transform.
    # R = local half-width (the distance transform's local maximum, spread and smoothed); the cross-section
    # at distance dt from the silhouette is an ellipse with half-axes R (in the photo plane) and T (depth),
    # so every part is round in section and its depth is a fixed share of its own width.
    bp = cfg["body"]
    # the cut where the figure meets its base is not a silhouette: continue the mask below it so the
    # volume stays full down into the base instead of pinching to an edge
    ycut = np.nonzero(m.any(1))[0][-1]
    PADR = 400
    mp = np.zeros((H + PADR, W), np.uint8)
    mp[:H] = m
    mp[ycut + 1:] = m[max(0, ycut - 2):ycut + 1].any(0)
    dt = cv2.distanceTransform(mp, cv2.DIST_L2, 5)[:H].astype(np.float32)
    dt = np.where(m, np.maximum(dt - 0.5, 0), 0).astype(np.float32)
    Rk = max(2, int(px(bp["R"])))
    M = cv2.dilate(dt, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * Rk + 1, 2 * Rk + 1)))
    M = masked_blur(M, m, Rk / 2)
    R = np.maximum(np.maximum(M, dt), 1.5).astype(np.float32)
    # superelliptic section (p=2 is an ellipse; a little higher reads as carved/cast, fuller at the sides)
    sp = bp.get("p", 2.0)
    ell = (1 - np.clip(1 - dt / R, 0, 1) ** sp) ** (1 / sp)
    dn_s = masked_blur(dn, m, px(0.008))
    kmin = bp.get("kmin", 0.6)
    kmod = kmin + (1 - kmin) * dn_s  # parts that sit back in the photo (halo, far hands) a little thinner
    capf, capb = px(bp["cap_f"]), px(bp["cap_b"])
    Tf = capf * np.tanh(bp["af"] * R / capf) * kmod
    Tb = capb * np.tanh(bp["ab"] * R / capb) * kmod
    fade = smoothstep(0, px(bp["fade"]), dt)
    # mid-plane follows the photo's depth: what is nearer in the photo sits forward in the volume
    dn_c = masked_blur(dn, m, px(0.02))
    foot = m.copy(); foot[: max(rows_any[0], Yb - 40)] = False
    ref = float(np.median(dn_c[foot])) if foot.any() else float(np.median(dn_c[m]))
    c = masked_blur(px(bp.get("mid", 0.0)) * (dn_c - ref), m, 4.0)

    # back: the front's relief mirrored at reduced amplitude (fine detail kept, face-scale features softened)
    # plus a small displacement from the craft's material noise
    nzmax = int(np.ceil(np.max(Tf + Tb) + np.abs(c).max() + px(bp["relief"]) + 8))
    NB = material_noise((max(H, 2 * nzmax + 4), max(W, 2 * nzmax + 4)), material)
    noise = NB[:H, :W]
    dn_bk = masked_blur(dn, m, px(bp.get("back_sigma", 0.004)))
    rel_f = px(bp["relief"]) * fade * (dn - 0.35)
    rel_b = px(bp["relief_b"]) * fade * (dn_bk - 0.35)
    zf = masked_blur(c + Tf * ell + rel_f, m, 1.0)
    zb = masked_blur(c - Tb * ell - rel_b, m, 1.0)
    zb = zb - px(bp.get("noise_m", 0.0003)) * fade * cv2.GaussianBlur(noise, (0, 0), 0.8)
    zf = np.maximum(zf, c + 0.4)
    zb = np.minimum(zb, c - 0.4)

    axis = m & (dt >= 0.85 * R) & (R > 4)
    ratio = np.median(((zf - zb) / (2 * R))[axis]) if axis.any() else 0
    tot_depth = (zf[m].max() - zb[m].min()) * s
    width = (np.ptp(np.nonzero(m.any(0))[0]) + 1) * s

    # --- inner (inset) region carries the front/back heightfields; the rest is the round side band
    inner = m & (dt >= bp.get("beta", 0.22) * R)
    step = max(1, int(round((Ybot - ytop) / 420)))
    g = grid_solid(inner, step)
    X, Y = g["X"], g["Y"]
    Pf = np.stack([X, Y, sample(zf, X, Y)], 1)
    Pb = np.stack([X, Y, sample(zb, X, Y)], 1)
    Ff = g["F"]
    Fb = Ff[:, [0, 2, 1]]

    # --- base rows
    if "profile" in b:
        prof = np.array(b["profile"], np.float64)
        ys = np.arange(b["top"], b["bottom"] + 1, 2.0)
        L = np.interp(ys, prof[:, 0], prof[:, 1]); Rr = np.interp(ys, prof[:, 0], prof[:, 2])
        rows = [(y - y0, (l + r) / 2 - x0, (r - l) / 2) for y, l, r in zip(ys, L, Rr)]
    else:
        r0, r1 = b["mask_rows"][0] - y0, b["mask_rows"][1] - y0
        rr = []
        for y in range(r0, r1 + 1):
            xs = np.nonzero(mask[y])[0]
            rr.append((y, (xs[0] + xs[-1] + 1) / 2, (xs[-1] + 1 - xs[0]) / 2))
        rr = np.array(rr, np.float64)
        k = 5
        sm = lambda v: np.convolve(np.pad(v, k, mode="edge"), np.ones(2 * k + 1) / (2 * k + 1), mode="valid")  # noqa: E731
        cxs = np.full(len(rr), np.median(rr[:, 1]))
        hws = sm(rr[:, 2])
        rows = [(y, c_, w) for (y, _, _), c_, w in zip(rr, cxs, hws)]
        lasty, lastw = rows[-1][0], rows[-1][2]
        for y in np.arange(lasty + 2, Ybot + 1, 2.0):
            t = (y - lasty) / max(Ybot - lasty, 1)
            rows.append((y, cxs[0], lastw * (1 - 0.06 * t * t)))
        rows = rows[::2] if len(rows) > 120 else rows
    cxb = float(np.median([r[1] for r in rows]))
    hw_max = max(r[2] for r in rows)
    if b["shape"] == "round":
        offset = 0.0
    elif "half_depth" in b:
        offset = hw_max - px(b["half_depth"])
    else:
        offset = hw_max * (1 - b["depth_ratio"])

    # --- textures: front photo; assumed back; the base's top band
    front = fill_outside(rgb, mask, erode=2)
    if "grade" in cfg:  # the screen photos carry a magenta cast: warm them back toward the material
        front = np.clip(front.astype(np.float32) * np.array(cfg["grade"], np.float32), 0, 255).astype(np.uint8)
    if cfg.get("clahe"):  # a soft photo under a metallic material reads flat: lift local contrast
        lab = cv2.cvtColor(front, cv2.COLOR_RGB2LAB)
        lab[..., 0] = cv2.createCLAHE(clipLimit=cfg["clahe"], tileGridSize=(8, 8)).apply(lab[..., 0])
        front = cv2.cvtColor(lab, cv2.COLOR_LAB2RGB)
    ff = front.astype(np.float32)
    # the photo's own grain, to match the synthetic material noise to it
    lum = ff.mean(2)
    hp = lum - cv2.GaussianBlur(lum, (0, 0), 2.0)
    core = cv2.erode(m.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
    amp = float(np.clip(hp[core].std() / max(lum[core].mean(), 1), 0.02, 0.12)) * bp.get("grain", 1.0)
    # back: the piece's own colours, low-passed (no ghost of the face), with the craft's surface noise and
    # the shading of the mirrored relief baked in (hollows a little darker, ridges a little lighter)
    # (the photo's front lighting is halved: the back keeps the piece's colour regions, not its highlights)
    low = masked_blur(ff, mask, px(bp.get("back_blur", 0.005)))
    broad = masked_blur(ff, mask, px(0.04))
    low = broad + 0.5 * (low - broad)
    rb_hp = rel_b - masked_blur(rel_b, m, 6.0)
    shade = 1 + 0.35 * np.tanh(rb_hp / max(px(bp["relief_b"]) * 0.25, 0.3))
    back = low * bp.get("back_tone", 0.9) * (1 + amp * 1.2 * noise)[..., None] * shade[..., None]
    back = fill_outside(np.clip(back, 0, 255).astype(np.uint8), mask, erode=1)
    bf = back.astype(np.float32)
    # edge colours of the photo (a ring just inside the silhouette, blurred along it) for the side band
    ring = m & (dt >= 2) & (dt <= 9)
    Ef = masked_blur(ff, ring, 4.0)
    Eb = masked_blur(bf, ring, 4.0)

    cb0, cb1 = [v - y0 for v in b.get("cap_band", (b["top_back"], b["top"]))]
    strip = front[cb0:cb1].copy()
    feet = cv2.dilate(fig[cb0:cb1].astype(np.uint8), np.ones((5, 5), np.uint8))
    strip = cv2.inpaint(strip, feet, 6, cv2.INPAINT_TELEA)
    strip = cv2.GaussianBlur(strip, (0, 0), sigmaX=1.0, sigmaY=2.5)
    S = 48
    strip = cv2.resize(strip, (W, S), interpolation=cv2.INTER_CUBIC)

    # --- side band: per boundary loop, chunks laid out as strips in the atlas below the photo
    K, Kt = 12, 24
    tK = np.arange(K + 1) / K
    tT = np.arange(Kt) / (Kt - 1)
    AW = 2 * W
    mmax = (AW - 4) // 2
    chunks = []  # (loop index, start, m)
    for li, Lp in enumerate(g["loops"]):
        n = len(Lp)
        for k0 in range(0, n, mmax):
            chunks.append((li, k0, min(mmax, n - k0)))
    layout = []
    cx_, cy_, shelf_h = 0, H + S, Kt + 2
    for li, k0, mm in chunks:
        wcol = 2 * mm + 1 + 2
        if cx_ + wcol > AW:
            cx_, cy_ = 0, cy_ + shelf_h
        layout.append((cx_, cy_))
        cx_ += wcol
    HA = cy_ + shelf_h
    atlas = np.zeros((HA, AW, 3), np.uint8)
    atlas[:H, :W] = front
    atlas[:H, W:] = back
    atlas[H:H + S, :W] = strip
    atlas[H:H + S, W:] = (strip * 0.8).astype(np.uint8)

    uv_front = lambda x, y: np.stack([np.clip(x, 0, W - 1) / AW, np.clip(y, 0, H - 1) / HA], 1)  # noqa: E731
    uv_back = lambda x, y: np.stack([(W + np.clip(x, 0, W - 1)) / AW, np.clip(y, 0, H - 1) / HA], 1)  # noqa: E731
    uv_cap = lambda x, zr: np.stack([np.clip(x, 0, W - 1) / AW, (H + 1 + np.clip(zr, 0, 1) * (S - 2)) / HA], 1)  # noqa: E731

    zoff = nzmax + 2.0

    def colparams(Lp, nrm, idx_f):
        """Band column parameters at fractional loop positions idx_f (wrapping)."""
        n = len(Lp)
        i0 = np.floor(idx_f).astype(np.int64)
        w = (idx_f - i0)[:, None]
        a, b2 = i0 % n, (i0 + 1) % n
        va, vb = Lp[a], Lp[b2]
        xy = np.stack([X[va], Y[va]], 1) * (1 - w) + np.stack([X[vb], Y[vb]], 1) * w
        nn = nrm[a] * (1 - w) + nrm[b2] * w
        nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9)
        w = w[:, 0]
        zf_ = Pf[va, 2] * (1 - w) + Pf[vb, 2] * w
        zb_ = Pb[va, 2] * (1 - w) + Pb[vb, 2] * w
        c_ = sample(c, xy[:, 0], xy[:, 1])
        R_ = np.maximum(sample(R, xy[:, 0], xy[:, 1]), 1.5)
        s0 = np.clip(sample(dt, xy[:, 0], xy[:, 1]), 0.3, R_ * 0.95)
        zf_ = np.maximum(zf_, c_ + 0.3)
        zb_ = np.minimum(zb_, c_ - 0.3)
        return xy, nn, s0, R_, zf_, zb_, c_

    front_edges = set()
    for k_ in range(3):
        front_edges.update(zip(Ff[:, k_].tolist(), Ff[:, (k_ + 1) % 3].tolist()))
    band_P, band_F, band_UV = [], [], []
    nbv = 0
    for (li, k0, mm), (ax, ay) in zip(chunks, layout):
        Lp, nrm = g["loops"][li], g["normals"][li]
        # mesh: vertex columns at loop vertices k0..k0+mm; exact rim positions so it welds to front/back
        prm = colparams(Lp, nrm, (k0 + np.arange(mm + 1)).astype(np.float64))
        Pm = band_profile(*prm, tK, sp)
        vv = Lp[(k0 + np.arange(mm + 1)) % len(Lp)]
        Pm[:, 0] = Pf[vv]
        Pm[:, -1] = Pb[vv]
        uu = (ax + 1 + 2 * np.arange(mm + 1) + 0.5) / AW
        vvt = (ay + 1 + 0.5 + tK * (Kt - 1)) / HA
        UV = np.stack(np.broadcast_arrays(uu[:, None], vvt[None, :]), -1)
        ii, jj = np.mgrid[0:mm, 0:K]
        q00 = ii * (K + 1) + jj; q10 = (ii + 1) * (K + 1) + jj; q01 = q00 + 1; q11 = q10 + 1
        Fq = np.concatenate([np.stack([q00, q10, q11], -1).reshape(-1, 3), np.stack([q00, q11, q01], -1).reshape(-1, 3)])
        Pflat = Pm.reshape(-1, 3)
        axis_pt = np.concatenate([prm[0], prm[6][:, None]], 1)  # rim xy at the mid-plane, per column
        ax3 = np.repeat(axis_pt, K + 1, 0)
        want = Pflat[Fq].mean(1) - ax3[Fq].mean(1)
        # winding: the band's rim edge must run opposite to the front face's edge it shares (topological,
        # robust where the band turns tightly); fall back to the geometric test for a loop with no match
        rim = [(int(vv[i]), int(vv[i + 1])) for i in range(mm)]
        same = sum(e_ in front_edges for e_ in rim)
        opp = sum((e_[1], e_[0]) in front_edges for e_ in rim)
        if same + opp:
            flip = same > opp
        else:
            fa, fb, fc = Pflat[Fq[:, 0]], Pflat[Fq[:, 1]], Pflat[Fq[:, 2]]
            flip = ((np.cross(fb - fa, fc - fa) * want).sum(1) < 0).mean() > 0.5
        if flip:
            Fq = Fq[:, [0, 2, 1]]
        band_P.append(Pflat); band_F.append(Fq + nbv); band_UV.append(UV.reshape(-1, 2))
        nbv += len(Pflat)

        # texture: 2 texels per loop interval, Kt rows round the band
        idx_f = k0 + np.arange(2 * mm + 1) / 2.0
        xy, nn, s0, R_, zf_, zb_, c_ = colparams(Lp, nrm, idx_f)
        Pt = band_profile(xy, nn, s0, R_, zf_, zb_, c_, tT, sp)
        dP = np.gradient(Pt, axis=1)
        d_out = (dP[..., :2] * nn[:, None, :]).sum(-1)
        dz = dP[..., 2]
        ln = np.maximum(np.hypot(d_out, dz), 1e-9)
        nz = d_out / ln
        nxy = (-dz / ln)[..., None] * nn[:, None, :]
        Xs, Ys, Zs = Pt[..., 0].ravel(), Pt[..., 1].ravel(), Pt[..., 2].ravel()
        Cf = sample(ff, Xs, Ys).reshape(Pt.shape[0], Kt, 3)
        Cb = sample(bf, Xs, Ys).reshape(Pt.shape[0], Kt, 3)
        sil = xy + nn * s0[:, None]
        ef = sample(Ef, sil[:, 0], sil[:, 1])
        eb = sample(Eb, sil[:, 0], sil[:, 1])
        # soften the edge colour along the loop so single dark/bright edge pixels do not streak across
        kk = np.ones(41) / 41
        ef = np.stack([np.convolve(np.pad(ef[:, ch], 20, mode="edge"), kk, mode="valid") for ch in range(3)], 1)
        eb = np.stack([np.convolve(np.pad(eb[:, ch], 20, mode="edge"), kk, mode="valid") for ch in range(3)], 1)
        tb = smoothstep(0.3, 0.7, tT)[None, :, None]
        Cs = ef[:, None, :] * (1 - tb) + eb[:, None, :] * tb
        # triplanar material noise (same field the back uses on its own plane)
        wx, wy, wz = np.abs(nxy[..., 0]) ** 4, np.abs(nxy[..., 1]) ** 4, np.abs(nz) ** 4
        ws = wx + wy + wz + 1e-9
        gx_ = sample(NB, Zs + zoff, Ys).reshape(wx.shape)
        gy_ = sample(NB, Xs, Zs + zoff).reshape(wx.shape)
        gz_ = sample(NB, Xs, Ys).reshape(wx.shape)
        gn = (wx * gx_ + wy * gy_ + wz * gz_) / ws
        Cs = Cs * (1 + amp * 1.2 * gn)[..., None]
        wf = np.maximum(smoothstep(0.5, 0.85, nz), 1 - smoothstep(0.0, 0.06, tT)[None, :])
        wb = np.maximum(smoothstep(0.5, 0.85, -nz), smoothstep(0.94, 1.0, tT)[None, :])
        wf = np.where(tT[None, :] <= 0.5, wf, 0); wb = np.where(tT[None, :] >= 0.5, wb, 0)
        ws_ = (1 - wf - wb)[..., None]
        C = wf[..., None] * Cf + wb[..., None] * Cb + ws_ * Cs
        tile = np.clip(C, 0, 255).astype(np.uint8).transpose(1, 0, 2)  # Kt × columns
        tile = cv2.copyMakeBorder(tile, 1, 1, 1, 1, cv2.BORDER_REPLICATE)
        atlas[ay:ay + tile.shape[0], ax:ax + tile.shape[1]] = tile

    # fill the unused atlas area so mip levels do not pull in black
    used = np.zeros(atlas.shape[:2], bool); used[:H + S] = True
    for (li, k0, mm), (ax, ay) in zip(chunks, layout):
        used[ay:ay + Kt + 2, ax:ax + 2 * mm + 3] = True
    if (~used).any():
        atlas[~used] = np.median(front[core], 0).astype(np.uint8)

    os.makedirs(out, exist_ok=True)
    Image.fromarray(atlas).save(os.path.join(out, "atlas.png"))
    Image.fromarray((mask * 255).astype(np.uint8)).save(os.path.join(out, "mask.png"))

    def to_m(P):
        return np.stack([(P[:, 0] - cxb) * s, (Ybot - P[:, 1]) * s, P[:, 2] * s], 1).astype(np.float32)

    prims = []

    def add(name, P, F, uv, material_, smooth=False):
        Pm = to_m(P)
        # pixel space y is down; flipping y mirrors handedness, so reverse winding
        Fm = F[:, [0, 2, 1]].astype(np.uint32)
        if smooth:
            Nm = smooth_normals(Pm.astype(np.float64), Fm.astype(np.int64))
        else:
            Nm = vertex_normals(Pm.astype(np.float64), Fm.astype(np.int64))
        prims.append(dict(name=name, material=material_, P=Pm, N=Nm, UV=uv.astype(np.float32), F=Fm))

    nf = len(Pf)
    BP = np.concatenate(band_P); BF = np.concatenate(band_F); BUV = np.concatenate(band_UV)
    body_P = np.concatenate([Pf, Pb, BP])
    body_F = np.concatenate([Ff, Fb + nf, BF + 2 * nf])
    body_UV = np.concatenate([uv_front(X, Y), uv_back(X, Y), BUV])
    add("body", body_P, body_F, body_UV, "piece", smooth=True)
    for i, (P, F, uv) in enumerate(build_base(rows, b["shape"], offset, uv_front, uv_cap)):
        add(f"base{i}", P, F, uv, "piece")
    print(f"  depth/width on the axis {ratio:.2f}, piece depth {tot_depth * 100:.1f} cm x width {width * 100:.1f} cm,"
          f" {len(g['loops'])} loops, grain {amp:.3f}")
    return prims, dict(scale_m_per_px=s, step=step, depth_width=round(float(ratio), 3))


def find_tile_quad(rgb):
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    m = ((hsv[..., 0] < 22) | (hsv[..., 0] > 170)) & (hsv[..., 1] > 70) & (hsv[..., 2] > 90)
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    cnts, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cnts, key=cv2.contourArea)
    hull = cv2.convexHull(c)
    peri = cv2.arcLength(hull, True)
    for f in (0.01, 0.02, 0.03, 0.05):
        q = cv2.approxPolyDP(hull, f * peri, True)
        if len(q) == 4:
            break
    q = q.reshape(-1, 2).astype(np.float32)
    # order TL, TR, BR, BL
    ssum = q.sum(1); diff = q[:, 0] - q[:, 1]
    return np.array([q[np.argmin(ssum)], q[np.argmax(diff)], q[np.argmax(ssum)], q[np.argmin(diff)]], np.float32)


def build_tile(slug, cfg, out):
    rgb = load_crop(cfg, slug)
    quad = find_tile_quad(rgb)
    S = 900
    inset = 3
    dst = np.array([[0, 0], [S, 0], [S, S], [0, S]], np.float32)
    Hm = cv2.getPerspectiveTransform(quad, dst)
    sq = cv2.warpPerspective(rgb, Hm, (S, S), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    sq = sq[inset:S - inset, inset:S - inset]
    sq = cv2.resize(sq, (S, S), interpolation=cv2.INTER_CUBIC)
    # depth on the squared tile with a little of its wall around it for context
    ctx = 60
    big = cv2.warpPerspective(rgb, np.array([[1, 0, ctx], [0, 1, ctx], [0, 0, 1]], np.float64) @ Hm,
                              (S + 2 * ctx, S + 2 * ctx), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    disp = estimate(big, MODEL, long_side=910)[ctx + inset:ctx + S - inset, ctx + inset:ctx + S - inset]
    disp = cv2.resize(disp, (S, S), interpolation=cv2.INTER_CUBIC)
    gy, gx = np.mgrid[0:S, 0:S]
    A = np.stack([np.ones(S * S), gy.ravel(), gx.ravel()], 1)
    # fit the plane to the flat ground of the tile (lowest half of disparities), iterate
    sel = np.ones(S * S, bool)
    for _ in range(3):
        coef, *_ = np.linalg.lstsq(A[sel], disp.ravel()[sel], rcond=None)
        res = disp.ravel() - A @ coef
        sel = res < np.percentile(res, 45)
    res = res.reshape(S, S)
    lo = np.percentile(res, 30)
    hi = np.percentile(res, 99.5)
    r = np.clip((res - lo) / (hi - lo), 0, 1).astype(np.float32)
    r = cv2.GaussianBlur(r, (0, 0), 1.4)
    r = cv2.medianBlur((r * 255).astype(np.uint8), 5).astype(np.float32) / 255
    edge = np.minimum(np.minimum(gx, S - 1 - gx), np.minimum(gy, S - 1 - gy)).astype(np.float32)
    r *= smoothstep(4, 28, edge)

    size = cfg["size_m"]
    s = size / S
    body, rel = cfg["body_m"], cfg["relief_m"]
    n = 300
    st = S / n
    ii, jj = np.mgrid[0:n + 1, 0:n + 1]
    X = jj * st; Y = ii * st
    Z = body / 2 + rel * sample(r, X, Y).reshape(X.shape)
    # rounded front edge: ease the outermost 2 mm
    ed = np.minimum(np.minimum(X, S - X), np.minimum(Y, S - Y)) * s
    Z = np.where(ed < 0.002, body / 2 - 0.002 + np.sqrt(np.clip(0.002 ** 2 - (0.002 - ed) ** 2, 0, None)), Z)
    Pf = np.stack([(X - S / 2) * s, (S - Y) * s, Z], -1).reshape(-1, 3)
    vid = np.arange((n + 1) ** 2).reshape(n + 1, n + 1)
    a = vid[:-1, :-1].ravel(); b2 = vid[:-1, 1:].ravel(); c = vid[1:, :-1].ravel(); d = vid[1:, 1:].ravel()
    Ff = np.concatenate([np.stack([a, c, d], 1), np.stack([a, d, b2], 1)])
    Ff = orient(Pf, Ff, np.tile([0, 0, 1], (len(Ff), 1)))
    uvf = np.stack([X.ravel() / S, Y.ravel() / S], 1)
    # sides: perimeter loop
    loop = np.concatenate([vid[0, :], vid[1:, -1], vid[-1, -2::-1], vid[-2:0:-1, 0]])
    top = Pf[loop]
    bot = top.copy(); bot[:, 2] = -body / 2
    L = len(loop)
    Ps = np.concatenate([top, bot])
    i = np.arange(L); j = (i + 1) % L
    Fs = np.concatenate([np.stack([i, j, j + L], 1), np.stack([i, j + L, i + L], 1)])
    ctr = np.array([0, size / 2, 0])
    Fs = orient(Ps, Fs, (Ps[Fs].mean(1) - ctr) * [1, 1, 0])
    uvs = np.concatenate([uvf[loop], uvf[loop]])
    # nudge the side UVs a little inward so the side shows the tile's edge colour, not the wall
    uvs = 0.5 + (uvs - 0.5) * 0.985
    # back: plain
    Pb = np.array([[-size / 2, 0, -body / 2], [size / 2, 0, -body / 2], [size / 2, size, -body / 2], [-size / 2, size, -body / 2]])
    Fb = orient(Pb, np.array([[0, 1, 2], [0, 2, 3]]), np.tile([0, 0, -1], (2, 1)))
    uvb = np.full((4, 2), 0.5)

    os.makedirs(out, exist_ok=True)
    Image.fromarray(sq).save(os.path.join(out, "atlas.png"))
    Image.fromarray((r * 255).astype(np.uint8)).save(os.path.join(out, "relief.png"))
    back_col = np.median(sq.reshape(-1, 3), 0) / 255.0
    prims = []
    for name, P, F, uv, mat in (("front", Pf, Ff, uvf, "piece"), ("side", Ps, Fs, uvs, "piece"), ("back", Pb, Fb, uvb, "plain")):
        P = P.astype(np.float32)
        prims.append(dict(name=name, material=mat, P=P, N=vertex_normals(P.astype(np.float64), F.astype(np.int64)),
                          UV=uv.astype(np.float32), F=F.astype(np.uint32)))
    return prims, dict(scale_m_per_px=s, plain_colour=[float(v) for v in back_col], quad=quad.tolist())


def write(out, prims, meta, cfg):
    blobs = bytearray()
    desc = []
    for p in prims:
        ent = dict(name=p["name"], material=p["material"])
        for key in ("P", "N", "UV", "F"):
            arr = np.ascontiguousarray(p[key])
            ent[key] = dict(offset=len(blobs), length=arr.nbytes, shape=list(arr.shape), dtype=str(arr.dtype))
            blobs += arr.tobytes()
            while len(blobs) % 4:
                blobs += b"\0"
        desc.append(ent)
    with open(os.path.join(out, "mesh.bin"), "wb") as f:
        f.write(blobs)
    with open(os.path.join(out, "mesh.json"), "w") as f:
        json.dump(dict(primitives=desc, meta=meta, material=cfg["material"]), f, indent=1)
    tris = sum(len(p["F"]) for p in prims)
    print(f"  {len(prims)} primitives, {tris} triangles, meta {meta}")


def main(slugs):
    for slug in slugs:
        cfg = CONFIG[slug]
        out = os.path.join(BUILD, slug)
        print(slug)
        prims, meta = (build_tile if cfg["kind"] == "tile" else build_figure)(slug, cfg, out)
        write(out, prims, meta, cfg)


if __name__ == "__main__":
    main(sys.argv[1:] or list(CONFIG))
