"""Silhouette of the piece from the founder's photograph: foreground by monocular depth (the piece stands
well in front of its wall), sharpened on the photo's own edges with a guided filter, optionally intersected
with a colour key, then cleaned (small specks dropped, pin-holes filled)."""
import numpy as np
import cv2


def guided_filter(I, p, r, eps):
    k = (2 * r + 1, 2 * r + 1)
    mI = cv2.boxFilter(I, -1, k)
    mp = cv2.boxFilter(p, -1, k)
    cIp = cv2.boxFilter(I * p, -1, k) - mI * mp
    vI = cv2.boxFilter(I * I, -1, k) - mI * mI
    a = cIp / (vI + eps)
    b = mp - a * mI
    return cv2.boxFilter(a, -1, k) * I + cv2.boxFilter(b, -1, k)


def colour_key(rgb, spec):
    """Foreground by colour: dark pixels, or warm saturated ones (bronze highlights)."""
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV).astype(np.float32)
    f = rgb.astype(np.float32) / 255
    L = f.mean(2)
    S = hsv[..., 1] / 255
    return (L < spec["dark"]) | ((S > spec["sat"]) & (L < spec.get("light", 0.85)))


def clean(mask, min_area_frac=0.01, hole_area=0):
    m = mask.astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
    if n <= 1:
        return mask
    big = st[1:, 4].max()
    keep = np.zeros(n, bool)
    keep[1:] = st[1:, 4] >= big * min_area_frac
    m = keep[lab]
    if hole_area:
        inv = (~m).astype(np.uint8)
        n, lab, st, _ = cv2.connectedComponentsWithStats(inv, 4)
        for i in range(1, n):
            x, y, w, h, a = st[i]
            touches = x == 0 or y == 0 or x + w == m.shape[1] or y + h == m.shape[0]
            if a < hole_area and not touches:
                m[lab == i] = True
    return m


def segment(rgb, disp, cfg):
    """rgb: crop (uint8), disp: its disparity in [0,1]. Returns (binary mask, soft mask)."""
    t = cfg.get("depth_t", 0.2)
    bg = np.percentile(disp, cfg.get("bg_pct", 8), axis=1)
    bg = np.convolve(np.pad(bg, 7, mode="edge"), np.ones(15) / 15, mode="valid")
    rel = disp - bg[:, None]
    fg = (rel > t).astype(np.float32)
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32) / 255
    soft = guided_filter(gray, fg, cfg.get("gf_r", 5), cfg.get("gf_eps", 4e-3))
    if "colour" in cfg:
        key = colour_key(rgb, cfg["colour"])
        near = cv2.dilate(fg.astype(np.uint8), np.ones((15, 15), np.uint8)) > 0
        core = cv2.erode(fg.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
        hard = (key & near) | core
        soft = cv2.GaussianBlur(hard.astype(np.float32), (0, 0), 0.8)
    soft = np.clip(soft, 0, 1)
    m = soft > 0.5
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((2, 2), np.uint8)) > 0
    m = clean(m, cfg.get("min_area_frac", 0.02), cfg.get("hole_area", 120))
    soft = np.where(m, np.maximum(soft, 0.51), np.minimum(soft, 0.49))
    return m, soft.astype(np.float32)
