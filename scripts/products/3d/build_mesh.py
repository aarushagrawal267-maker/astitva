#!/usr/bin/env python3
"""
3D impressions of the founder's four pieces from ONE photograph each (docs/build/CHANGES_DEC10.md §6, §10).

For each piece this reads public/products/<slug>/original.jpg (the founder's own photograph; nothing else)
and writes an intermediate mesh + texture atlas into $BUILD_DIR/<slug>/ (default /tmp/astitva-3d) that
scripts/products/3d/pack.mjs turns into model.glb / room.glb.

Method
  1. Crop to the piece (three photos are of a screen: the bezel and screen edges are cropped away and
     the moire softened with a small median).
  2. Depth: Depth Anything V2 Small (Apache-2.0), ONNX, run on the crop with its real surroundings.
  3. Mask: foreground by depth, snapped to the photo's edges with a guided filter (plus a colour key for
     the Dhokra, whose bronze is dark on a light tiled wall).
  4. Figure: a closed "relief solid": the silhouette is inflated (round cross-sections from the distance
     transform, capped to the piece's real depth) and the detrended, smoothed, clamped monocular depth is
     added as relief, faded to zero at the silhouette. The front is textured with the photo; the back is
     the mirrored relief (smoother, shallower) textured with the mirrored photo, softened and darkened;
     a thin side wall closes the two.
  5. Base: a turned (round) or rectangular (bevelled) base built row by row from the photo's own
     silhouette, front-projected with the photo; the top face takes the visible top band of the photo.
  6. Tile: perspective-squared, a slab with the depth relief on the front and a plain back.

Python deps (venv): numpy, scipy-free; opencv-python-headless, onnxruntime, pillow.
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
        body=dict(cap_f=0.060, cap_b=0.050, relief=0.035, relief_b=0.012, edge=0.0015, fade=0.012, R=0.03, kmin=0.35),
        material="wood",
    ),
    "standing-bronze-figure": dict(
        kind="figure", box=(60, 300, 520, 1120), screen=True, height_m=0.60, grade=(1.0, 0.98, 0.88), clahe=2.2,
        seg={},
        # turned base: a disc on a domed foot
        base=dict(shape="round", top_back=957, top=976, bottom=1094, mask_rows=(976, 1080)),
        body=dict(cap_f=0.045, cap_b=0.042, relief=0.022, relief_b=0.008, edge=0.0015, fade=0.010, R=0.025),
        material="bronze",
    ),
    "dhokra-tribal-couple": dict(
        kind="figure", box=(320, 230, 900, 1060), screen=False, height_m=0.40,
        seg={"colour": {"dark": 0.40, "sat": 0.28}},
        # one rectangular plinth with bevelled sides, measured on the photo (Y, left, right)
        base=dict(shape="rect", top_back=952, top=977, bottom=1027,
                  profile=[(977, 437, 846), (1000, 428, 852), (1027, 420, 857)], half_depth=0.034),
        body=dict(cap_f=0.030, cap_b=0.028, relief=0.016, relief_b=0.006, edge=0.0012, fade=0.008, R=0.02),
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


# ----------------------------------------------------------------------------- relief solid

def relief_solid(mask, soft, zf, zb, step, wall_uv):
    """Grid mesh clipped to the silhouette, front surface z=zf, back z=zb (pixel units), closed by walls.
    Returns dict of primitives in pixel space (x right, y down, z toward viewer)."""
    H, W = mask.shape
    ny, nx = H // step, W // step
    gy, gx = np.mgrid[0:ny, 0:nx]
    cell = sample(soft, (gx + 0.5) * step, (gy + 0.5) * step).reshape(ny, nx) > 0.5
    # remove diagonal-only contacts (non-manifold corners) by filling one of the two empty cells
    for _ in range(3):
        a, b, c, d = cell[:-1, :-1], cell[:-1, 1:], cell[1:, :-1], cell[1:, 1:]
        diag1 = a & d & ~b & ~c
        diag2 = b & c & ~a & ~d
        fix = diag1 | diag2
        if not fix.any():
            break
        yy, xx = np.nonzero(fix)
        cell[yy, xx + 1] = True  # fill top-right (b) cell
    # drop isolated single cells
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

    # front faces
    v00 = vid[cy, cx]; v01 = vid[cy, cx + 1]; v10 = vid[cy + 1, cx]; v11 = vid[cy + 1, cx + 1]
    Ff = np.concatenate([np.stack([v00, v10, v11], 1), np.stack([v00, v11, v01], 1)])

    # boundary edges: (vertex a, vertex b, outward normal 2D)
    pad = np.zeros((ny + 2, nx + 2), bool)
    pad[1:-1, 1:-1] = cell
    edges = []
    # horizontal edges at grid row i between cells (i-1, j) and (i, j)
    up = pad[:-1, 1:-1]   # cell above edge row i (i-1)
    dn = pad[1:, 1:-1]    # cell below (i)
    iy, jx = np.nonzero(up != dn)
    for sgn_y, sel in ((1, up[iy, jx] & ~dn[iy, jx]), (-1, dn[iy, jx] & ~up[iy, jx])):
        i, j = iy[sel], jx[sel]
        edges.append((vid[i, j], vid[i, j + 1], np.tile([0, sgn_y], (len(i), 1))))
    lf = pad[1:-1, :-1]
    rt = pad[1:-1, 1:]
    iy, jx = np.nonzero(lf != rt)
    for sgn_x, sel in ((1, lf[iy, jx] & ~rt[iy, jx]), (-1, rt[iy, jx] & ~lf[iy, jx])):
        i, j = iy[sel], jx[sel]
        edges.append((vid[i, j], vid[i + 1, j], np.tile([sgn_x, 0], (len(i), 1))))
    ea = np.concatenate([e[0] for e in edges])
    eb = np.concatenate([e[1] for e in edges])
    eo = np.concatenate([e[2] for e in edges]).astype(np.float64)

    # smooth the staircase outline (boundary vertices move along their loop)
    bnd = np.zeros(nv, bool)
    bnd[ea] = True
    bnd[eb] = True
    deg = np.bincount(np.concatenate([ea, eb]), minlength=nv)
    smooth_ok = bnd & (deg == 2)
    for _ in range(6):
        sx = np.zeros(nv); sy = np.zeros(nv)
        np.add.at(sx, ea, X[eb]); np.add.at(sx, eb, X[ea])
        np.add.at(sy, ea, Y[eb]); np.add.at(sy, eb, Y[ea])
        nx_ = 0.5 * X + 0.25 * sx
        ny_ = 0.5 * Y + 0.25 * sy
        X = np.where(smooth_ok, nx_, X)
        Y = np.where(smooth_ok, ny_, Y)
    Zf = sample(zf, X, Y)
    Zb = sample(zb, X, Y)
    Zf[bnd] = np.minimum(Zf[bnd], wall_uv["edge"])
    Zb[bnd] = np.maximum(Zb[bnd], -wall_uv["edge"])

    Pf = np.stack([X, Y, Zf], 1)
    Pb = np.stack([X, Y, Zb], 1)
    Ff = orient(np.stack([X, Y, np.zeros_like(X)], 1), Ff, np.tile([0, 0, 1], (len(Ff), 1)))
    # back faces: reversed winding
    Fb = Ff[:, [0, 2, 1]]
    # walls: each boundary edge -> quad (front a, front b, back b, back a), own vertices
    na = len(ea)
    Pw = np.concatenate([Pf[ea], Pf[eb], Pb[eb], Pb[ea]])
    idx = np.arange(na)
    Fw = np.concatenate([np.stack([idx, idx + na, idx + 2 * na], 1), np.stack([idx, idx + 2 * na, idx + 3 * na], 1)])
    out3 = np.concatenate([np.c_[eo, np.zeros(na)]] * 2)
    Fw = orient(Pw, Fw, out3)
    return dict(Pf=Pf, Ff=Ff, Pb=Pb, Fb=Fb, Pw=Pw, Fw=Fw, bnd=bnd)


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
    im = np.asarray(Image.open(os.path.join(PRODUCTS, slug, "original.jpg")).convert("RGB"))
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

    # --- figure mask: above the base's top front edge; between the top band rows only the feet
    fig = mask.copy()
    fig[Yt + 3:] = False
    feet_cols = cv2.dilate(mask[Yb - 8:Yb - 4].any(0).astype(np.uint8)[None], np.ones((1, 17), np.uint8))[0] > 0
    band = fig[Yb:Yt + 3]
    band[:, ~feet_cols] = False
    fig[Yb:Yt + 3] = band
    from segment import clean
    fig = clean(fig, 0.02, 0)
    fsoft = np.where(fig, np.maximum(soft, 0.51), np.minimum(soft, 0.49)).astype(np.float32)
    fsoft = cv2.GaussianBlur(fsoft, (0, 0), 0.7)

    # --- depth relief within the figure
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
    dn_b = masked_blur(dn, m, px(0.012))

    # --- inflation from the distance transform
    bp = cfg["body"]
    dt = cv2.distanceTransform(m.astype(np.uint8), cv2.DIST_L2, 5).astype(np.float32)
    Rk = int(px(bp["R"]))
    M = cv2.dilate(dt, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * Rk + 1, 2 * Rk + 1)))
    M = masked_blur(M, m, Rk / 2)
    M = np.maximum(M, dt)
    h = np.sqrt(np.clip(2 * M * dt - dt * dt, 0, None))
    fade = smoothstep(0, px(bp["fade"]), dt)
    capf, capb = px(bp["cap_f"]), px(bp["cap_b"])
    e = px(bp["edge"])
    # thickness follows the depth too: far parts (halo, raised hands behind) thinner, near parts fuller
    kmin = bp.get("kmin", 0.6)
    dn_s = masked_blur(dn, m, px(0.008))
    thick_f = capf * np.tanh(h / capf) * (kmin + (1 - kmin) * dn_s)
    thick_b = capb * np.tanh(h / capb) * (kmin + (1 - kmin) * dn_b)
    zf = e + thick_f + px(bp["relief"]) * fade * (dn - 0.35)
    zb = -(e + thick_b + px(bp["relief_b"]) * fade * (dn_b - 0.35))
    zf = np.maximum(zf, e * 0.5)
    zb = np.minimum(zb, -e * 0.5)
    zf = masked_blur(zf, m, 1.0)
    zb = masked_blur(zb, m, 2.0)

    step = max(1, int(round((Ybot - ytop) / 420)))
    mesh = relief_solid(m, fsoft, zf, zb, step, {"edge": e})

    # wrap the photo round the steep flanks: on surfaces that turn away from the camera, sample the texture
    # a little inside the silhouette (in proportion to height and steepness) instead of smearing the edge pixel
    dts = cv2.GaussianBlur(dt, (0, 0), 2.0)
    gx_, gy_ = np.gradient(dts)[1], np.gradient(dts)[0]
    gl = np.sqrt(gx_ ** 2 + gy_ ** 2) + 1e-6
    inx, iny = gx_ / gl, gy_ / gl  # inward unit direction

    def wrap(z, P, k):
        g = np.gradient(z)
        steep = 1 - 1 / np.sqrt(1 + g[0] ** 2 + g[1] ** 2)
        near_edge = 1 - smoothstep(0, px(0.010), dt)  # only the flanks near the silhouette
        amt = np.minimum(k * np.abs(z) * steep * near_edge, px(0.010))
        a = sample(amt, P[:, 0], P[:, 1])
        return P[:, 0] + a * sample(inx, P[:, 0], P[:, 1]), P[:, 1] + a * sample(iny, P[:, 0], P[:, 1])

    wrap_k = bp.get("wrap", 0.6)
    fx_, fy_ = wrap(zf, mesh["Pf"], wrap_k)
    bx_, by_ = wrap(zb, mesh["Pb"], wrap_k)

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
        rows = [(y, c, w) for (y, _, _), c, w in zip(rr, cxs, hws)]
        # below the measured rows: continue to the bottom with a small turned-in foot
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

    # --- texture atlas: [front | back]
    front = fill_outside(rgb, mask, erode=2)
    if "grade" in cfg:  # the screen photos carry a magenta cast: warm them back toward the material
        front = np.clip(front.astype(np.float32) * np.array(cfg["grade"], np.float32), 0, 255).astype(np.uint8)
    if cfg.get("clahe"):  # a soft photo under a metallic material reads flat: lift local contrast
        lab = cv2.cvtColor(front, cv2.COLOR_RGB2LAB)
        lab[..., 0] = cv2.createCLAHE(clipLimit=cfg["clahe"], tileGridSize=(8, 8)).apply(lab[..., 0])
        front = cv2.cvtColor(lab, cv2.COLOR_LAB2RGB)
    # assumed back: the mirrored photo with its features dissolved (no ghost face), keeping the grain
    low = masked_blur(front.astype(np.float32), mask, px(0.016))
    grain = front.astype(np.float32) - cv2.GaussianBlur(front.astype(np.float32), (0, 0), 1.5)
    back = np.clip((low + 0.8 * np.clip(grain, -10, 10)) * 0.80, 0, 255).astype(np.uint8)
    back = fill_outside(back, mask, erode=1)
    # top face of the base: the photo's own top band (or a band of the plinth's face), the feet painted out
    cb0, cb1 = [v - y0 for v in b.get("cap_band", (b["top_back"], b["top"]))]
    strip = front[cb0:cb1].copy()
    feet = fig[cb0:cb1].astype(np.uint8)
    feet = cv2.dilate(feet, np.ones((5, 5), np.uint8))
    strip = cv2.inpaint(strip, feet, 6, cv2.INPAINT_TELEA)
    strip = cv2.GaussianBlur(strip, (0, 0), sigmaX=1.0, sigmaY=2.5)
    S = 48
    strip = cv2.resize(strip, (W, S), interpolation=cv2.INTER_CUBIC)
    atlas = np.concatenate([np.concatenate([front, back], 1), np.concatenate([strip, (strip * 0.8).astype(np.uint8)], 1)], 0)
    HA = H + S
    os.makedirs(out, exist_ok=True)
    Image.fromarray(atlas).save(os.path.join(out, "atlas.png"))
    Image.fromarray((mask * 255).astype(np.uint8)).save(os.path.join(out, "mask.png"))

    uv_front = lambda x, y: np.stack([np.clip(x, 0, W - 1) / (2 * W), np.clip(y, 0, H - 1) / HA], 1)  # noqa: E731
    uv_back = lambda x, y: np.stack([0.5 + np.clip(x, 0, W - 1) / (2 * W), np.clip(y, 0, H - 1) / HA], 1)  # noqa: E731
    uv_cap = lambda x, zr: np.stack([np.clip(x, 0, W - 1) / (2 * W), (H + 1 + np.clip(zr, 0, 1) * (S - 2)) / HA], 1)  # noqa: E731

    def to_m(P):
        return np.stack([(P[:, 0] - cxb) * s, (Ybot - P[:, 1]) * s, P[:, 2] * s], 1).astype(np.float32)

    prims = []

    def add(name, P, F, uv, material, normals=None):
        Pm = to_m(P)
        # pixel space y is down; flipping y mirrors handedness, so reverse winding
        Fm = F[:, [0, 2, 1]].astype(np.uint32)
        Nm = vertex_normals(Pm.astype(np.float64), Fm.astype(np.int64)) if normals is None else normals
        prims.append(dict(name=name, material=material, P=Pm, N=Nm, UV=uv.astype(np.float32), F=Fm))

    add("front", mesh["Pf"], mesh["Ff"], uv_front(fx_, fy_), "piece")
    add("back", mesh["Pb"], mesh["Fb"], uv_back(bx_, by_), "piece")
    add("side", mesh["Pw"], mesh["Fw"], uv_back(mesh["Pw"][:, 0], mesh["Pw"][:, 1]), "piece")
    for i, (P, F, uv) in enumerate(build_base(rows, b["shape"], offset, uv_front, uv_cap)):
        add(f"base{i}", P, F, uv, "piece")
    return prims, dict(scale_m_per_px=s, step=step)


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
