"use client";

/**
 * The Haveli Alcove (§5B.8, §5A.3.1a): the plain inner receiving room (baithak) of a western Rajasthan
 * merchant haveli, 6.4 × 3.4 m, seen through a trabeated opening on carved toda brackets.
 *
 * Demonstration environment, art-directed in code while the commissioned artist's room is made:
 * - hand-laid araish lime plaster above a buff Jodhpur sandstone dado to 1.0 m, with an artist-style
 *   "baked" wear map painted into each wall (corner occlusion, a floor-wash line, niche soot);
 * - a dark central dwar in a stepped, carved teak frame, ledges either side, raised niches with cusped
 *   plaster heads (cusping only in plaster, no multifoil arches);
 * - a hand-cut, irregular jaali in the left wall: the late sun (28°) lays its pool in front of the
 *   chowki, never on an anchor; a brass deepak burns steadily on its sill at about 1900 K;
 * - a carved, oiled teak chowki (turned legs, lotus-and-bead apron with a cusped lower edge, brass
 *   leg collars) and a matching low bajot.
 * Every surface is painted procedurally into canvas textures, so nothing is downloaded. No text, logos,
 * deity imagery, garlands, bells, smoke or dust are drawn in the scene.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { roomLite } from "./room-capability";

const W = 6.4; // room width (x: -3.2 … 3.2)
const D = 4.0; // room depth (back wall z = -2, opening z = +2)
const H = 3.4; // ceiling
const BACK = -D / 2;
const FRONT = D / 2;
const DADO = 1.0;
const PX_PER_M = 170;

/* ================================================================ textures */

function rng(seed: number) {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}

type Paint = (g: CanvasRenderingContext2D, w: number, h: number) => void;

function makeCanvas(w: number, h: number, paint: Paint) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (g) paint(g, w, h);
  return c;
}

function texture(canvas: HTMLCanvasElement, opts: { repeat?: [number, number]; colour?: boolean; wrap?: boolean } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (opts.colour !== false) t.colorSpace = THREE.SRGBColorSpace;
  if (opts.wrap !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
  t.anisotropy = 8;
  return t;
}

/** Soft radial blotches, wrapped so a tile stays seamless. */
function mottle(g: CanvasRenderingContext2D, w: number, h: number, seed: number, colours: string[], count: number, rMin: number, rMax: number, alpha: number) {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = r() * w;
    const y = r() * h;
    const rad = rMin + r() * (rMax - rMin);
    const col = colours[Math.floor(r() * colours.length)] ?? "#000";
    g.globalAlpha = alpha * (0.35 + r() * 0.65);
    for (const dx of [-w, 0, w])
      for (const dy of [-h, 0, h]) {
        const grad = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rad);
        grad.addColorStop(0, col);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = grad;
        g.fillRect(x + dx - rad, y + dy - rad, rad * 2, rad * 2);
      }
  }
  g.globalAlpha = 1;
}

/** Fine grain noise for bump maps (grey = flat). */
function grain(g: CanvasRenderingContext2D, w: number, h: number, seed: number, amount: number, size = 1) {
  const r = rng(seed);
  for (let y = 0; y < h; y += size)
    for (let x = 0; x < w; x += size) {
      const v = Math.floor(128 + (r() - 0.5) * amount);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x, y, size, size);
    }
}

/** Vertical gradient band helper. */
function band(g: CanvasRenderingContext2D, x: number, y0: number, w: number, y1: number, from: string, to: string) {
  const grad = g.createLinearGradient(0, y0, 0, y1);
  grad.addColorStop(0, from);
  grad.addColorStop(1, to);
  g.fillStyle = grad;
  g.fillRect(x, Math.min(y0, y1), w, Math.abs(y1 - y0));
}

/**
 * One plastered wall above the dado, painted as an artist's baked look-dev pass: araish mottling,
 * occlusion into the corners and under the cornice, and wear with a reason (soot above lamps and niches).
 */
function plasterWall(widthM: number, seed: number, wear: { sootX?: number[]; warmX?: number } = {}) {
  const w = Math.round(widthM * PX_PER_M);
  const h = Math.round((H - DADO) * PX_PER_M);
  return makeCanvas(w, h, (g) => {
    g.fillStyle = "#f1e4d4";
    g.fillRect(0, 0, w, h);
    mottle(g, w, h, seed, ["#f8efe4", "#e8d9c6", "#f3e6d6", "#ecdccb"], Math.round(widthM * 26), 60, 220, 0.22);
    mottle(g, w, h, seed + 3, ["#d6c4a6"], Math.round(widthM * 40), 2, 6, 0.12); // trowel pits
    // burnished araish: faint horizontal trowel sweeps
    const r = rng(seed + 7);
    for (let i = 0; i < widthM * 18; i++) {
      const y = r() * h;
      g.globalAlpha = 0.05 + r() * 0.05;
      g.fillStyle = r() > 0.5 ? "#fffaf0" : "#d8c6a6";
      g.fillRect(r() * w - 60, y, 80 + r() * 220, 1 + r() * 2);
    }
    g.globalAlpha = 1;
    // occlusion under the cornice and into the corners
    band(g, 0, 0, w, h * 0.2, "rgba(70,44,24,0.3)", "rgba(70,44,24,0)");
    band(g, 0, h, w, h * 0.92, "rgba(90,60,34,0.1)", "rgba(90,60,34,0)");
    for (const [x0, dir] of [[0, 1], [w, -1]] as const) {
      const grad = g.createLinearGradient(x0, 0, x0 + dir * w * 0.12, 0);
      grad.addColorStop(0, "rgba(64,40,22,0.26)");
      grad.addColorStop(1, "rgba(64,40,22,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    }
    // soot: faint, tall plumes with a reason (above the deepak, above niche lamps of the past)
    for (const sx of wear.sootX ?? []) {
      const x = sx * w;
      const grad = g.createRadialGradient(x, h * 0.45, 4, x, h * 0.3, h * 0.42);
      grad.addColorStop(0, "rgba(60,36,20,0.14)");
      grad.addColorStop(1, "rgba(60,36,20,0)");
      g.fillStyle = grad;
      g.fillRect(x - h * 0.45, 0, h * 0.9, h);
    }
    // the late sun warms one side of the wall a little (baked bounce)
    if (wear.warmX !== undefined) {
      const x = wear.warmX * w;
      const grad = g.createRadialGradient(x, h, 10, x, h, w * 0.5);
      grad.addColorStop(0, "rgba(255,196,128,0.18)");
      grad.addColorStop(1, "rgba(255,196,128,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    }
  });
}

function usePlasterBump() {
  return useMemo(
    () =>
      texture(
        makeCanvas(256, 256, (g, w, h) => {
          grain(g, w, h, 5, 26, 2);
          mottle(g, w, h, 9, ["#9a9a9a", "#b8b8b8"], 50, 8, 40, 0.3);
        }),
        { repeat: [6, 3], colour: false },
      ),
    [],
  );
}

function useSandstone() {
  return useMemo(() => {
    const paint: Paint = (g, w, h) => {
      g.fillStyle = "#d6b48a";
      g.fillRect(0, 0, w, h);
      const r = rng(3);
      for (let y = 0; y < h; y += 2) {
        const v = Math.sin(y * 0.05) * 0.45 + Math.sin(y * 0.19 + 1.3) * 0.25 + (r() - 0.5) * 0.5;
        g.fillStyle = v > 0 ? `rgba(234,196,140,${v * 0.22})` : `rgba(150,102,58,${-v * 0.2})`;
        g.fillRect(0, y, w, 2);
      }
      mottle(g, w, h, 11, ["#b98a52", "#e2bb86", "#c4955c"], 70, 10, 60, 0.28);
      const sp = rng(77);
      for (let i = 0; i < 3000; i++) {
        g.fillStyle = sp() > 0.5 ? "rgba(110,72,40,0.22)" : "rgba(250,228,190,0.28)";
        g.fillRect(sp() * w, sp() * h, 1 + sp(), 1 + sp());
      }
      // ashlar courses: two per tile, staggered joints
      g.strokeStyle = "rgba(92,60,32,0.32)";
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(0, 1);
      g.lineTo(w, 1);
      g.moveTo(0, h / 2);
      g.lineTo(w, h / 2);
      for (const [x, y0, y1] of [[w * 0.18, 0, h / 2], [w * 0.68, 0, h / 2], [w * 0.43, h / 2, h], [w * 0.93, h / 2, h]] as const) {
        g.moveTo(x, y0);
        g.lineTo(x, y1);
      }
      g.stroke();
      g.strokeStyle = "rgba(255,230,190,0.25)";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(0, h / 2 + 2);
      g.lineTo(w, h / 2 + 2);
      g.stroke();
    };
    const map = texture(makeCanvas(512, 256, paint), { repeat: [1 / 1.2, 1 / 0.5] });
    const bump = texture(
      makeCanvas(512, 256, (g, w, h) => {
        grain(g, w, h, 17, 60, 2);
        g.strokeStyle = "#202020";
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(0, 1);
        g.lineTo(w, 1);
        g.moveTo(0, h / 2);
        g.lineTo(w, h / 2);
        for (const [x, y0, y1] of [[w * 0.18, 0, h / 2], [w * 0.68, 0, h / 2], [w * 0.43, h / 2, h], [w * 0.93, h / 2, h]] as const) {
          g.moveTo(x, y0);
          g.lineTo(x, y1);
        }
        g.stroke();
      }),
      { repeat: [1 / 1.2, 1 / 0.5], colour: false },
    );
    const fine = texture(
      makeCanvas(256, 256, (g, w, h) => {
        g.fillStyle = "#d3ad7a";
        g.fillRect(0, 0, w, h);
        mottle(g, w, h, 13, ["#c39a64", "#e2c08e", "#cfa673"], 40, 8, 40, 0.3);
        const r = rng(9);
        for (let i = 0; i < 2600; i++) {
          g.fillStyle = r() > 0.5 ? "rgba(120,80,44,0.25)" : "rgba(246,222,180,0.3)";
          g.fillRect(r() * w, r() * h, 1 + r() * 1.5, 1 + r() * 1.5);
        }
      }),
      { repeat: [1, 1] },
    );
    const fineBump = texture(makeCanvas(256, 256, (g, w, h) => grain(g, w, h, 27, 50, 2)), { repeat: [2, 2], colour: false });
    return { map, bump, fine, fineBump };
  }, []);
}

function grainPaint(seed: number, base: string): Paint {
  return (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const r = rng(seed);
    for (let i = 0; i < 220; i++) {
      const y0 = r() * h;
      const amp = 3 + r() * 10;
      const ph = r() * 6;
      g.strokeStyle = r() > 0.45 ? `rgba(52,26,10,${0.12 + r() * 0.22})` : `rgba(176,116,64,${0.08 + r() * 0.16})`;
      g.lineWidth = 0.5 + r() * 2;
      g.beginPath();
      for (let x = -10; x <= w + 10; x += 6) {
        const y = y0 + Math.sin(x * 0.011 + ph) * amp + Math.sin(x * 0.047 + ph * 2) * 1.6;
        if (x === -10) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
    mottle(g, w, h, seed + 9, ["#8a5530", "#4e2a12", "#a06a3a"], 26, 20, 90, 0.18);
  };
}

/** Oiled teak: grain along the board (u), a darker, hand-polished edge tone. */
function useTeak() {
  return useMemo(() => {
    const map = texture(makeCanvas(512, 512, grainPaint(5, "#7a4724")), { repeat: [1.6, 1.6] });
    const dark = texture(makeCanvas(512, 512, grainPaint(13, "#4a2814")), { repeat: [1.4, 1.4] });
    const bump = texture(
      makeCanvas(256, 256, (g, w, h) => {
        grain(g, w, h, 21, 18, 2);
        const r = rng(4);
        for (let i = 0; i < 60; i++) {
          g.strokeStyle = `rgba(40,40,40,${0.2 + r() * 0.3})`;
          g.lineWidth = 1;
          const y = r() * h;
          g.beginPath();
          g.moveTo(0, y);
          g.bezierCurveTo(w * 0.3, y + 4, w * 0.6, y - 4, w, y);
          g.stroke();
        }
      }),
      { repeat: [1.6, 1.6], colour: false },
    );
    return { map, dark, bump };
  }, []);
}

/**
 * The chowki's carved apron: a lotus-petal frieze between two bead rows, in relief. Colour and bump are
 * painted from the same drawing so the carving catches the lamp.
 */
function carving(kind: "colour" | "bump"): Paint {
  return (g, w, h) => {
    if (kind === "colour") grainPaint(31, "#7c4826")(g, w, h);
    else {
      g.fillStyle = "#808080";
      g.fillRect(0, 0, w, h);
    }
    const hi = kind === "colour" ? "rgba(196,132,78,0.55)" : "#e8e8e8";
    const lo = kind === "colour" ? "rgba(30,14,4,0.7)" : "#1a1a1a";
    // bead rows
    for (const y of [h * 0.12, h * 0.88]) {
      for (let x = 6; x < w; x += 14) {
        g.fillStyle = lo;
        g.beginPath();
        g.arc(x + 1, y + 1, 5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = hi;
        g.beginPath();
        g.arc(x, y, 4, 0, Math.PI * 2);
        g.fill();
      }
    }
    // lotus petals (alternating large and small), each cut with a central rib
    const step = 36;
    for (let x = step / 2, i = 0; x < w + step; x += step / 2, i++) {
      const big = i % 2 === 0;
      const ph = big ? h * 0.3 : h * 0.22;
      const cy = h * 0.5;
      g.fillStyle = lo;
      g.beginPath();
      g.ellipse(x + 1.5, cy + 1.5, big ? 12 : 7, ph, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = hi;
      g.beginPath();
      g.ellipse(x, cy, big ? 10 : 5.5, ph * 0.9, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = lo;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, cy - ph * 0.7);
      g.lineTo(x, cy + ph * 0.7);
      g.stroke();
    }
  };
}

function useCarving() {
  return useMemo(() => {
    const map = texture(makeCanvas(1024, 96, carving("colour")), { repeat: [1 / 0.5, 1 / 0.075] });
    const bump = texture(makeCanvas(1024, 96, carving("bump")), { repeat: [1 / 0.5, 1 / 0.075], colour: false });
    return { map, bump };
  }, []);
}

/** Lime-washed sandstone floor slabs (60 cm), with a polished path worn towards the chowki. */
function useFloor() {
  return useMemo(() => {
    const slabs = (g: CanvasRenderingContext2D, w: number, h: number, colour: boolean) => {
      const r = rng(23);
      const n = 4;
      const c = w / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const l = 172 + Math.floor(r() * 22);
          g.fillStyle = colour ? `rgb(${l + 30},${l + 6},${l - 18})` : `rgb(150,150,150)`;
          g.fillRect(i * c, j * c, c, c);
        }
      g.strokeStyle = colour ? "rgba(110,80,50,0.55)" : "#303030";
      g.lineWidth = colour ? 3 : 5;
      for (let i = 0; i <= n; i++) {
        g.beginPath();
        g.moveTo(i * c, 0);
        g.lineTo(i * c, h);
        g.moveTo(0, i * c);
        g.lineTo(w, i * c);
        g.stroke();
      }
    };
    const map = texture(
      makeCanvas(1024, 1024, (g, w, h) => {
        slabs(g, w, h, true);
        mottle(g, w, h, 29, ["#e0c9a2", "#a88760", "#cfb38a", "#b99a72"], 220, 16, 110, 0.28);
      }),
      { repeat: [1 / 2.4, 1 / 2.4] },
    );
    const bump = texture(
      makeCanvas(512, 512, (g, w, h) => {
        slabs(g, w, h, false);
        mottle(g, w, h, 33, ["#a0a0a0", "#8a8a8a"], 120, 6, 40, 0.35);
      }),
      { repeat: [1 / 2.4, 1 / 2.4], colour: false },
    );
    return { map, bump };
  }, []);
}

/** A flat-woven cotton dhurrie in madder and undyed cotton, quiet enough to sit inside the sun's pool. */
function useDhurrie() {
  return useMemo(
    () =>
      texture(
        makeCanvas(512, 288, (g, w, h) => {
          g.fillStyle = "#8c3b2a";
          g.fillRect(0, 0, w, h);
          const stripes: [number, number, string][] = [
            [0.08, 0.03, "#e8d8bb"],
            [0.13, 0.012, "#2e3550"],
            [0.85, 0.012, "#2e3550"],
            [0.89, 0.03, "#e8d8bb"],
            [0.3, 0.008, "#d6a35a"],
            [0.7, 0.008, "#d6a35a"],
          ];
          for (const [y, t, c] of stripes) {
            g.fillStyle = c;
            g.fillRect(0, y * h, w, t * h);
          }
          // the weave
          g.globalAlpha = 0.12;
          for (let x = 0; x < w; x += 3) {
            g.fillStyle = x % 6 ? "#000" : "#fff";
            g.fillRect(x, 0, 1, h);
          }
          g.globalAlpha = 1;
          mottle(g, w, h, 41, ["#5c2216", "#b05a40"], 30, 20, 70, 0.2);
        }),
        { wrap: false },
      ),
    [],
  );
}

/** The dark of the dwar: a corridor seen beyond, catching a little light far back. */
function useDwarDepth() {
  return useMemo(
    () =>
      texture(
        makeCanvas(128, 256, (g, w, h) => {
          g.fillStyle = "#120806";
          g.fillRect(0, 0, w, h);
          const grad = g.createRadialGradient(w * 0.55, h * 0.95, 4, w * 0.55, h * 0.9, h * 0.6);
          grad.addColorStop(0, "rgba(120,70,36,0.55)");
          grad.addColorStop(1, "rgba(120,70,36,0)");
          g.fillStyle = grad;
          g.fillRect(0, 0, w, h);
          band(g, 0, h * 0.82, w, h, "rgba(40,22,12,0)", "rgba(70,40,20,0.6)");
        }),
        { wrap: false },
      ),
    [],
  );
}

/* ================================================================ geometry */

/** Rounded-rectangle slab, lying flat, top face at y = 0. */
function slabGeometry(w: number, d: number, t: number, r: number, bevel: number) {
  const s = new THREE.Shape();
  const x = -w / 2 + bevel;
  const y = -d / 2 + bevel;
  const iw = w - bevel * 2;
  const id = d - bevel * 2;
  s.moveTo(x + r, y);
  s.lineTo(x + iw - r, y);
  s.quadraticCurveTo(x + iw, y, x + iw, y + r);
  s.lineTo(x + iw, y + id - r);
  s.quadraticCurveTo(x + iw, y + id, x + iw - r, y + id);
  s.lineTo(x + r, y + id);
  s.quadraticCurveTo(x, y + id, x, y + id - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: t - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 6 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -t + bevel, 0);
  return g;
}

/** Apron board with a cusped lower edge: `n` shallow arches whose points hang down at the joins. */
function apronGeometry(len: number, h: number, n: number, depth: number) {
  const s = new THREE.Shape();
  s.moveTo(-len / 2, 0);
  s.lineTo(-len / 2, h);
  s.lineTo(len / 2, h);
  s.lineTo(len / 2, 0);
  const step = len / n;
  for (let i = n - 1; i >= 0; i--) {
    const x0 = -len / 2 + (i + 1) * step;
    const x1 = -len / 2 + i * step;
    const mid = (x0 + x1) / 2;
    // a cusp at each join: two quarter-curves rising to the arch crown
    s.quadraticCurveTo(x0 - step * 0.05, h * 0.42, mid, h * 0.46);
    s.quadraticCurveTo(x1 + step * 0.05, h * 0.42, x1, 0);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, curveSegments: 8 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** A turned teak leg: ring, kumbha (pot) bulb, waist, rings and a small foot. Height `h`. */
function legGeometry(h: number, scale = 1) {
  const p: [number, number][] = [
    [0.0, 0.0],
    [0.026, 0.0],
    [0.034, 0.008],
    [0.032, 0.018],
    [0.022, 0.03],
    [0.024, 0.04],
    [0.036, 0.06],
    [0.043, 0.085],
    [0.04, 0.11],
    [0.028, 0.128],
    [0.019, 0.142],
    [0.018, 0.155],
    [0.028, 0.163],
    [0.028, 0.172],
    [0.019, 0.18],
    [0.022, 0.19],
    [0.03, 0.2],
    [0.031, 0.21],
    [0.0, 0.21],
  ];
  const k = h / 0.21;
  return new THREE.LatheGeometry(
    p.map(([r, y]) => new THREE.Vector2(r * scale, y * k)),
    20,
  );
}

/** Cusped arch outline (plaster), for the niche heads and the jaali frame. Origin at the sill centre. */
function archPoints(w: number, h: number, springAt: number, cusps: number): THREE.Vector2[] {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, springAt);
  const rise = h - springAt;
  const pts: THREE.Vector2[] = [];
  const N = cusps * 8;
  for (let i = 0; i <= N; i++) {
    const t = i / N; // 0 at right spring, 1 at left spring
    const a = t * Math.PI;
    const baseX = (Math.cos(a) * w) / 2;
    const baseY = springAt + Math.sin(a) * rise * (1 - 0.18 * Math.abs(Math.cos(a))) + (a > Math.PI / 2 ? 0 : 0);
    // gentle cusps: inward scallops along the arch
    const scallop = Math.abs(Math.sin(t * Math.PI * cusps)) * 0.035 * w;
    const nx = Math.cos(a);
    const ny = Math.sin(a);
    pts.push(new THREE.Vector2(baseX - nx * scallop, baseY - ny * scallop));
  }
  // pointed crown: pull the centre up slightly
  const mid = pts[Math.floor(N / 2)];
  if (mid) mid.y += rise * 0.06;
  for (const pt of pts) s.lineTo(pt.x, pt.y);
  s.lineTo(-w / 2, 0);
  return s.getPoints(4);
}

/** The jaali: a sandstone screen of hand-cut, slightly irregular eight-pointed stars in a lattice. */
function useJaaliGeometry() {
  return useMemo(() => {
    const w = 1.0;
    const h = 1.4;
    const outline = new THREE.Shape();
    outline.moveTo(-w / 2, 0);
    outline.lineTo(w / 2, 0);
    outline.lineTo(w / 2, h);
    outline.lineTo(-w / 2, h);
    outline.closePath();
    const r = rng(41);
    const cols = 8;
    const cell = (w - 0.1) / cols;
    const rows = Math.floor((h - 0.1) / cell);
    for (let row = 0; row < rows; row++) {
      const y = 0.05 + row * cell + cell / 2;
      for (let col = 0; col < cols; col++) {
        const x = -w / 2 + 0.05 + col * cell + cell / 2;
        const hole = new THREE.Path();
        const rad = cell * (0.44 + r() * 0.035);
        const inner = rad * (0.62 + r() * 0.05);
        const rot = Math.PI / 8 + (r() - 0.5) * 0.08;
        const jx = (r() - 0.5) * cell * 0.04;
        const jy = (r() - 0.5) * cell * 0.04;
        for (let k = 0; k < 16; k++) {
          const a = rot + (k / 16) * Math.PI * 2;
          const rr = k % 2 ? inner : rad;
          const px = x + jx + Math.cos(a) * rr;
          const py = y + jy + Math.sin(a) * rr;
          if (k === 0) hole.moveTo(px, py);
          else hole.lineTo(px, py);
        }
        hole.closePath();
        outline.holes.push(hole);
      }
    }
    const geo = new THREE.ExtrudeGeometry(outline, { depth: 0.07, bevelEnabled: false, curveSegments: 4 });
    geo.translate(0, 0, -0.035);
    return { geo, w, h };
  }, []);
}

/* ================================================================ furniture */

interface Mats {
  teak: THREE.Material;
  teakDark: THREE.Material;
  apron: THREE.Material;
  brass: THREE.Material;
  stone: THREE.Material;
  stoneLight: THREE.Material;
  plaster: THREE.Material;
  plasterFrame: THREE.Material;
}

/**
 * The carved chowki: about 90 × 60 cm and 35 cm high, new oiled teak (§5A.3.1a), turned kumbha legs,
 * a lotus-and-bead apron with a cusped lower edge, and a thumb-moulded top.
 */
function Chowki({ m, position }: { m: Mats; position: [number, number, number] }) {
  const top = useMemo(() => slabGeometry(0.9, 0.6, 0.045, 0.03, 0.01), []);
  const frontApron = useMemo(() => apronGeometry(0.78, 0.075, 6, 0.022), []);
  const sideApron = useMemo(() => apronGeometry(0.48, 0.075, 4, 0.022), []);
  const leg = useMemo(() => legGeometry(0.235), []);
  const corners: [number, number][] = [[-0.39, -0.24], [0.39, -0.24], [-0.39, 0.24], [0.39, 0.24]];
  return (
    <group position={position}>
      <mesh geometry={top} material={m.teak} position={[0, 0.35, 0]} castShadow receiveShadow />
      {/* a thin under-moulding, darker with handling */}
      <mesh material={m.teakDark} position={[0, 0.3, 0]} castShadow>
        <boxGeometry args={[0.85, 0.012, 0.55]} />
      </mesh>
      {/* aprons */}
      {[-1, 1].map((s) => (
        <mesh key={`fa${s}`} geometry={frontApron} material={m.apron} position={[0, 0.218, s * 0.255]} rotation={[0, s < 0 ? Math.PI : 0, 0]} castShadow />
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`sa${s}`} geometry={sideApron} material={m.apron} position={[s * 0.405, 0.218, 0]} rotation={[0, (s * Math.PI) / 2, 0]} castShadow />
      ))}
      {corners.map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}>
          {/* square leg block at the apron, then the turned leg */}
          <mesh material={m.teak} position={[0, 0.265, 0]} castShadow>
            <boxGeometry args={[0.064, 0.075, 0.064]} />
          </mesh>
          <mesh geometry={leg} material={m.teak} castShadow receiveShadow />
        </group>
      ))}
    </group>
  );
}

/** A low bajot in the same language: 55 × 40 cm, 30 cm high. */
function Bajot({ m, position }: { m: Mats; position: [number, number, number] }) {
  const top = useMemo(() => slabGeometry(0.55, 0.4, 0.035, 0.02, 0.008), []);
  const apron = useMemo(() => apronGeometry(0.44, 0.06, 4, 0.018), []);
  const sideApron = useMemo(() => apronGeometry(0.3, 0.06, 3, 0.018), []);
  const leg = useMemo(() => legGeometry(0.205, 0.82), []);
  const corners: [number, number][] = [[-0.235, -0.16], [0.235, -0.16], [-0.235, 0.16], [0.235, 0.16]];
  return (
    <group position={position}>
      <mesh geometry={top} material={m.teak} position={[0, 0.3, 0]} castShadow receiveShadow />
      {[-1, 1].map((s) => (
        <mesh key={`a${s}`} geometry={apron} material={m.apron} position={[0, 0.205, s * 0.168]} rotation={[0, s < 0 ? Math.PI : 0, 0]} castShadow />
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`b${s}`} geometry={sideApron} material={m.apron} position={[s * 0.243, 0.205, 0]} rotation={[0, (s * Math.PI) / 2, 0]} castShadow />
      ))}
      {corners.map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}>
          <mesh material={m.teak} position={[0, 0.235, 0]} castShadow>
            <boxGeometry args={[0.05, 0.06, 0.05]} />
          </mesh>
          <mesh geometry={leg} material={m.teak} castShadow />
        </group>
      ))}
    </group>
  );
}

/** A sandstone plinth with a moulded base and cap, 45 cm high. */
function Plinth({ m, position }: { m: Mats; position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh material={m.stoneLight} position={[0, 0.03, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.5, 0.06, 0.44]} />
      </mesh>
      <mesh material={m.stoneLight} position={[0, 0.07, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.46, 0.03, 0.4]} />
      </mesh>
      <mesh material={m.stoneLight} position={[0, 0.235, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.4, 0.3, 0.34]} />
      </mesh>
      <mesh material={m.stoneLight} position={[0, 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.44, 0.03, 0.38]} />
      </mesh>
      <mesh material={m.stoneLight} position={[0, 0.435, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.48, 0.03, 0.42]} />
      </mesh>
    </group>
  );
}

/** Stepped carved brackets (toda) under a stone ledge or lintel. */
function Toda({ m, scale = 1 }: { m: THREE.Material; scale?: number }) {
  return (
    <group scale={scale}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} material={m} position={[0, -0.05 - i * 0.07, 0.08 - i * 0.035]} castShadow>
          <boxGeometry args={[0.16 - i * 0.025, 0.07, 0.16 - i * 0.07]} />
        </mesh>
      ))}
      <mesh material={m} position={[0, -0.25, 0.005]} castShadow>
        <sphereGeometry args={[0.03, 12, 8]} />
      </mesh>
    </group>
  );
}

/** The brass deepak: a footed bowl with a static, never-flickering flame (§3.28). */
function Deepak({ position, mix }: { position: [number, number, number]; mix: Mix }) {
  const flame = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  const light = useRef<THREE.PointLight>(null);
  const bowl = useMemo(
    () =>
      new THREE.LatheGeometry(
        ([
          [0.0, 0.0],
          [0.03, 0.0],
          [0.032, 0.006],
          [0.012, 0.016],
          [0.012, 0.03],
          [0.046, 0.04],
          [0.054, 0.054],
          [0.05, 0.058],
          [0.0, 0.05],
        ] as const).map(([r, y]) => new THREE.Vector2(r, y)),
        28,
      ),
    [],
  );
  const glow = useMemo(
    () =>
      texture(
        makeCanvas(128, 128, (g, w) => {
          const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
          grad.addColorStop(0, "rgba(255,214,150,0.9)");
          grad.addColorStop(0.2, "rgba(255,170,80,0.35)");
          grad.addColorStop(1, "rgba(255,140,50,0)");
          g.fillStyle = grad;
          g.fillRect(0, 0, w, w);
        }),
        { wrap: false },
      ),
    [],
  );
  useFrame(() => {
    const lit = 1 - mix.current;
    if (flame.current) flame.current.visible = lit > 0.02;
    if (halo.current) (halo.current.material as THREE.MeshBasicMaterial).opacity = 0.85 * lit;
    if (light.current) light.current.intensity = 1.4 * lit;
  });
  return (
    <group position={position}>
      <mesh geometry={bowl} castShadow>
        <meshStandardMaterial color="#b88a3c" metalness={0.92} roughness={0.3} />
      </mesh>
      <mesh ref={flame} position={[0, 0.078, 0]} scale={[0.55, 1.5, 0.55]}>
        <sphereGeometry args={[0.012, 14, 10]} />
        <meshBasicMaterial color="#ffe2b0" toneMapped={false} />
      </mesh>
      {/* the baked glow: a camera-facing card */}
      <sprite ref={halo} position={[0, 0.08, 0]} scale={[0.34, 0.34, 1]}>
        <spriteMaterial map={glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      {roomLite() ? null : <pointLight ref={light} position={[0.05, 0.12, 0]} color="#ff9548" intensity={1.4} distance={2.6} decay={2} />}
    </group>
  );
}

/** A soft additive volume from the jaali along the sun: the light's path, not dust (§5A.3). */
function SunShaft({ from, size, dir, length, mix }: { from: THREE.Vector3; size: [number, number]; dir: THREE.Vector3; length: number; mix: Mix }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { uStrength: { value: 0.06 }, uColour: { value: new THREE.Color("#ffcf96") } },
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
        fragmentShader:
          "uniform float uStrength; uniform vec3 uColour; varying vec2 vUv; void main(){ float along = pow(1.0 - vUv.y, 1.4); float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x); gl_FragColor = vec4(uColour * uStrength * along * edge, 1.0); }",
      }),
    [],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  const shaft = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const m = shaft.current?.material as THREE.ShaderMaterial | undefined;
    const u = m?.uniforms["uStrength"];
    if (u) u.value = 0.022 * (0.35 + (1 - mix.current) * 0.65);
  });
  const geo = useMemo(() => {
    // a slab swept from the jaali opening along the sun direction, built from crossed quads
    const g = new THREE.BufferGeometry();
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const [sw, sh] = size;
    const end = dir.clone().multiplyScalar(length);
    const slices = 5;
    for (let i = 0; i < slices; i++) {
      const t = (i + 0.5) / slices - 0.5;
      // vertical sheets across the jaali's width
      const a = new THREE.Vector3(0, -sh / 2, t * sw).add(from);
      const b = new THREE.Vector3(0, sh / 2, t * sw).add(from);
      const base = pos.length / 3;
      for (const [p, u, v] of [
        [a, 0, 0],
        [b, 1, 0],
        [a.clone().add(end), 0, 1],
        [b.clone().add(end), 1, 1],
      ] as const) {
        pos.push(p.x, p.y, p.z);
        uv.push(u, v);
      }
      idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }, [from, size, dir, length]);
  return <mesh ref={shaft} geometry={geo} material={mat} renderOrder={5} />;
}

/** An occupied niche gets its own small lamp-pool; an empty one stays unlit (§5B.8). */
function NicheLamp({ x, mix }: { x: number; mix: Mix }) {
  const ref = useRef<THREE.PointLight>(null);
  useFrame(() => {
    if (ref.current) ref.current.intensity = 0.22 * (0.35 + (1 - mix.current) * 0.65);
  });
  return <pointLight ref={ref} position={[x, NICHE_SILL + 0.5, BACK + 0.25]} color="#ffbf80" intensity={0.6} distance={1.4} decay={2} />;
}

/* ================================================================ the room */

type Mix = { current: number };

export interface HaveliAlcoveProps {
  /** "See in daylight": the room drops and the diya goes out, over 600 ms (instant under Calm). */
  daylight: boolean;
  calm: boolean;
  /** Which anchors hold a piece; empty ones stay unlit. */
  occupied: Set<string>;
}

/** Sun: 28° elevation from the west wall, angled a little towards the opening (§5B.8 greybox options). */
export const SUN_DIR = new THREE.Vector3(1, -Math.tan((28 * Math.PI) / 180), 0.3).normalize();
const JAALI_Z = -0.3;
const DWAR_W = 1.0;
const NICHE_X = [-2.35, 2.35];
const NICHE_SILL = 1.1;
const NICHE = { w: 0.52, h: 0.7, spring: 0.44, cusps: 5, depth: 0.3 };
const DWAR_H = 2.2;
const JAALI_SILL = 1.05;

export function HaveliAlcove({ daylight, calm, occupied }: HaveliAlcoveProps) {
  const lite = roomLite();
  const plasterBump = usePlasterBump();
  const sand = useSandstone();
  const floor = useFloor();
  const teak = useTeak();
  const carve = useCarving();
  const dhurrie = useDhurrie();
  const dwarDepth = useDwarDepth();
  const jaali = useJaaliGeometry();

  const walls = useMemo(() => {
    const back = texture(plasterWall(W, 7, { sootX: [0.133, 0.867] }), { wrap: false });
    const left = texture(plasterWall(D, 19, { sootX: [0.36] }), { wrap: false });
    const right = texture(plasterWall(D, 29, { warmX: 0.55 }), { wrap: false });
    // shape geometries carry UVs in metres: map them onto the painted wall
    back.repeat.set(1 / W, 1 / (H - DADO));
    back.offset.set(0.5, -DADO / (H - DADO));
    left.repeat.set(1 / D, 1 / (H - DADO));
    left.offset.set(0.5, -DADO / (H - DADO));
    return { back, left, right };
  }, []);

  const m = useMemo<Mats & { stoneShade: THREE.MeshStandardMaterial; plasterShade: THREE.MeshStandardMaterial; wallBack: THREE.MeshStandardMaterial; wallLeft: THREE.MeshStandardMaterial; wallRight: THREE.MeshStandardMaterial; floor: THREE.MeshStandardMaterial; outer: THREE.MeshStandardMaterial }>(() => {
    const plasterOpts = { bumpMap: plasterBump, bumpScale: 0.35, roughness: 0.86, color: "#ffffff" };
    return {
      wallBack: new THREE.MeshStandardMaterial({ map: walls.back, ...plasterOpts }),
      wallLeft: new THREE.MeshStandardMaterial({ map: walls.left, ...plasterOpts }),
      wallRight: new THREE.MeshStandardMaterial({ map: walls.right, ...plasterOpts }),
      plaster: new THREE.MeshStandardMaterial({ color: "#eadfcb", bumpMap: plasterBump, bumpScale: 0.35, roughness: 0.86 }),
      plasterFrame: new THREE.MeshStandardMaterial({ color: "#c9b59c", bumpMap: plasterBump, bumpScale: 0.35, roughness: 0.9 }),
      stone: new THREE.MeshStandardMaterial({ map: sand.map, bumpMap: sand.bump, bumpScale: 1.2, roughness: 0.82 }),
      stoneLight: new THREE.MeshStandardMaterial({ map: sand.fine, bumpMap: sand.fineBump, bumpScale: 0.8, roughness: 0.78, color: "#f6e8d0" }),
      stoneShade: new THREE.MeshStandardMaterial({ map: sand.fine, bumpMap: sand.fineBump, bumpScale: 0.8, roughness: 0.85, color: "#8a6e54" }),
      plasterShade: new THREE.MeshStandardMaterial({ color: "#6e5c4a", bumpMap: plasterBump, bumpScale: 0.4, roughness: 0.9 }),
      floor: new THREE.MeshStandardMaterial({ map: floor.map, bumpMap: floor.bump, bumpScale: 0.8, roughness: 0.55, color: "#f4e4d4" }),
      outer: new THREE.MeshStandardMaterial({ map: floor.map, roughness: 0.85, color: "#3e3026" }),
      teak: new THREE.MeshPhysicalMaterial({ map: teak.map, bumpMap: teak.bump, bumpScale: 0.3, roughness: 0.52, clearcoat: 0.35, clearcoatRoughness: 0.35, color: "#d49a68" }),
      teakDark: new THREE.MeshStandardMaterial({ map: teak.dark, bumpMap: teak.bump, bumpScale: 0.3, roughness: 0.6, color: "#a8775a" }),
      apron: new THREE.MeshPhysicalMaterial({ map: carve.map, bumpMap: carve.bump, bumpScale: 3, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4, color: "#d6a070" }),
      brass: new THREE.MeshStandardMaterial({ color: "#b8893e", metalness: 0.9, roughness: 0.34 }),
    };
  }, [plasterBump, sand, floor, teak, carve, walls]);

  useEffect(
    () => () => {
      for (const mat of Object.values(m)) mat.dispose();
      for (const t of Object.values(walls)) t.dispose();
    },
    [m, walls],
  );

  /* ---- left wall with the jaali opening (a thick wall, so the sun enters only through the jaali) ---- */
  const leftWall = useMemo(() => {
    const sh = new THREE.Shape();
    sh.moveTo(-D / 2 - 0.3, 0);
    sh.lineTo(D / 2 + 0.3, 0);
    sh.lineTo(D / 2 + 0.3, H + 0.3);
    sh.lineTo(-D / 2 - 0.3, H + 0.3);
    sh.closePath();
    const hole = new THREE.Path();
    const hw = jaali.w / 2;
    // shape x runs along -z in world after the rotation below, so mirror the jaali's z
    const cx = -JAALI_Z;
    hole.moveTo(cx - hw, JAALI_SILL);
    hole.lineTo(cx + hw, JAALI_SILL);
    hole.lineTo(cx + hw, JAALI_SILL + jaali.h);
    hole.lineTo(cx - hw, JAALI_SILL + jaali.h);
    hole.closePath();
    sh.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.36, bevelEnabled: false });
    return g;
  }, [jaali]);

  const backWall = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-W / 2, DADO - 0.01);
    s.lineTo(-DWAR_W / 2, DADO - 0.01);
    s.lineTo(-DWAR_W / 2, DWAR_H);
    s.lineTo(DWAR_W / 2, DWAR_H);
    s.lineTo(DWAR_W / 2, DADO - 0.01);
    s.lineTo(W / 2, DADO - 0.01);
    s.lineTo(W / 2, H);
    s.lineTo(-W / 2, H);
    s.closePath();
    for (const x of NICHE_X) s.holes.push(new THREE.Path(archPoints(NICHE.w, NICHE.h, NICHE.spring, NICHE.cusps).map((p) => new THREE.Vector2(p.x + x, p.y + NICHE_SILL))));
    return new THREE.ShapeGeometry(s, 8);
  }, []);

  /** 0 = lamp-light, 1 = daylight; eased in the frame loop, never through React state. */
  const mix = useRef<number>(daylight ? 1 : 0);
  const occupiedNiches = ["niche-left", "niche-right"].filter((k) => occupied.has(k));

  const sunTarget = useMemo(() => new THREE.Object3D(), []);
  const washTarget = useMemo(() => new THREE.Object3D(), []);
  const poolTarget = useMemo(() => new THREE.Object3D(), []);
  const pool = useRef<THREE.SpotLight>(null);
  const sunRef = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const wash = useRef<THREE.SpotLight>(null);
  const bounce = useRef<THREE.PointLight>(null);
  const dayLight = useRef<THREE.DirectionalLight>(null);
  // light levels ease, so "See in daylight" reads as a 600 ms crossfade (a cut under Calm)
  useFrame((_, dt) => {
    mix.current = calm ? (daylight ? 1 : 0) : THREE.MathUtils.damp(mix.current, daylight ? 1 : 0, 6, dt);
    const lamp = 1 - mix.current;
    const day = mix.current;
    // "See in daylight" drops the room to 0.3 (§5B.8); the piece gets its own daylight from PieceLamp
    const room = 0.3 + lamp * 0.7;
    if (sunRef.current) sunRef.current.intensity = 8.5 * room;
    if (hemi.current) hemi.current.intensity = 0.85 * room + day * 0.25;
    if (wash.current) wash.current.intensity = 8 * room;
    if (pool.current) pool.current.intensity = 4 * room;
    if (bounce.current) bounce.current.intensity = 0.8 * room;
    if (dayLight.current) dayLight.current.intensity = day * 0.5;
  });

  const shaftFrom = useMemo(() => new THREE.Vector3(-W / 2 + 0.2, JAALI_SILL + jaali.h / 2, JAALI_Z), [jaali]);
  const jaaliCentre = useMemo(() => new THREE.Vector3(-W / 2 - 0.05, JAALI_SILL + jaali.h / 2, JAALI_Z), [jaali]);

  return (
    <group>
      {/* ---------------- light ---------------- */}
      <hemisphereLight ref={hemi} args={["#f6dcc6", "#4a2e22", 0.85]} />
      <primitive object={sunTarget} position={jaaliCentre.clone().addScaledVector(SUN_DIR, 5)} />
      <directionalLight
        ref={sunRef}
        position={jaaliCentre.clone().addScaledVector(SUN_DIR, -6)}
        target={sunTarget}
        color="#ffc690"
        intensity={6}
        castShadow={!lite}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-4.6}
        shadow-camera-right={4.6}
        shadow-camera-top={4.6}
        shadow-camera-bottom={-4.6}
        shadow-camera-near={1}
        shadow-camera-far={16}
        shadow-bias={-0.0006}
        shadow-normalBias={0.02}
      />
      {/* a warm wash across the back wall from the room's own lamps, high and to the right */}
      <primitive object={washTarget} position={[-0.2, 1.3, BACK]} />
      <spotLight
        ref={wash}
        target={washTarget}
        position={[0, 2.7, 1.7]}
        color="#ffb98a"
        intensity={8}
        angle={0.78}
        penumbra={1}
        distance={9}
        decay={1.3}
      />
      {/* the chowki's own lamp-pool, from a lamp hung high in the room */}
      <primitive object={poolTarget} position={[0, 0.35, -0.55]} />
      <spotLight
        ref={pool}
        target={poolTarget}
        position={[0.35, 3.2, 0.35]}
        color="#ffbe86"
        intensity={4}
        angle={0.32}
        penumbra={1}
        distance={6}
        decay={2}
        castShadow={!lite}
        shadow-mapSize={[512, 512]}
        shadow-bias={-0.0005}
      />
      {/* the sun's pool bouncing back up off the floor */}
      {lite ? null : <pointLight ref={bounce} position={[-0.4, 0.25, 0.45]} color="#ffb47a" intensity={0.7} distance={4.5} decay={1.5} />}
      {/* daylight from the opening, only under "See in daylight" */}
      <directionalLight ref={dayLight} position={[0.5, 3, 7]} color="#fff8ee" intensity={0} />
      {/* empty niches stay unlit; an occupied one gets its own small lamp-pool */}
      {(lite ? [] : occupiedNiches).map((k) => (
        <NicheLamp key={k} x={k === "niche-left" ? -2.35 : 2.35} mix={mix} />
      ))}
      <SunShaft from={shaftFrom} size={[jaali.w * 0.9, jaali.h * 0.9]} dir={SUN_DIR} length={3.2} mix={mix} />

      {/* ---------------- floor ---------------- */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} material={m.floor} receiveShadow>
        <planeGeometry args={[W, D]} />
      </mesh>
      {/* the outer hall, darker, where the visitor sits */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, FRONT + 1.6]} material={m.outer} receiveShadow>
        <planeGeometry args={[W + 2, 3.2]} />
      </mesh>
      {/* dished threshold stone */}
      <mesh position={[0, 0.02, FRONT]} material={m.stoneLight} receiveShadow castShadow>
        <boxGeometry args={[4.2, 0.04, 0.34]} />
      </mesh>

      {/* ---------------- walls ---------------- */}
      {/* back wall, cut for the dwar */}
      <mesh geometry={backWall} position={[0, 0, BACK]} material={m.wallBack} receiveShadow />
      {/* right wall */}
      <mesh position={[W / 2, DADO + (H - DADO) / 2, 0]} rotation={[0, -Math.PI / 2, 0]} material={m.wallRight} receiveShadow>
        <planeGeometry args={[D, H - DADO]} />
      </mesh>
      {/* left wall: plaster face above the dado, cut for the jaali; a thick shell behind for the shadow */}
      <mesh geometry={leftWall} position={[-W / 2 - 0.36, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={m.wallLeft} castShadow receiveShadow />
      {/* dados and cap mouldings */}
      {(
        [
          { p: [-(W + DWAR_W) / 4, 0, BACK] as const, r: 0, w: (W - DWAR_W) / 2 },
          { p: [(W + DWAR_W) / 4, 0, BACK] as const, r: 0, w: (W - DWAR_W) / 2 },
          { p: [-W / 2, 0, 0] as const, r: Math.PI / 2, w: D },
          { p: [W / 2, 0, 0] as const, r: -Math.PI / 2, w: D },
        ]
      ).map(({ p, r, w }, i) => (
        <group key={i} position={[p[0], p[1], p[2]]} rotation={[0, r, 0]}>
          <mesh position={[0, DADO / 2, 0.015]} material={m.stone} receiveShadow castShadow>
            <boxGeometry args={[w, DADO, 0.03]} />
          </mesh>
          <mesh position={[0, DADO + 0.025, 0.04]} material={m.stoneLight} castShadow receiveShadow>
            <boxGeometry args={[w, 0.05, 0.05]} />
          </mesh>
          <mesh position={[0, DADO - 0.015, 0.032]} material={m.stoneLight} castShadow>
            <boxGeometry args={[w, 0.02, 0.03]} />
          </mesh>
          {/* floor-wash line: a slightly darker plinth course */}
          <mesh position={[0, 0.06, 0.035]} material={m.stone} receiveShadow>
            <boxGeometry args={[w, 0.12, 0.012]} />
          </mesh>
        </group>
      ))}
      {/* plaster cornice */}
      {(
        [
          { p: [0, 0, BACK] as const, r: 0, w: W },
          { p: [-W / 2, 0, 0] as const, r: Math.PI / 2, w: D },
          { p: [W / 2, 0, 0] as const, r: -Math.PI / 2, w: D },
        ]
      ).map(({ p, r, w }, i) => (
        <group key={i} position={[p[0], p[1], p[2]]} rotation={[0, r, 0]}>
          <mesh position={[0, H - 0.08, 0.05]} material={m.plaster} castShadow>
            <boxGeometry args={[w, 0.06, 0.1]} />
          </mesh>
          <mesh position={[0, H - 0.14, 0.03]} material={m.plaster}>
            <boxGeometry args={[w, 0.04, 0.06]} />
          </mesh>
        </group>
      ))}

      {/* ---------------- ceiling: teak joists on a main beam ---------------- */}
      {/* shadow-only shell behind the back wall: the sun reaches the room only through the jaali */}
      <mesh position={[0, 2, BACK - 0.5]} castShadow>
        <boxGeometry args={[12, 6, 0.1]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
      {/* a solid roof slab */}
      <mesh position={[0, H + 0.12, 0]} material={m.teakDark} castShadow receiveShadow>
        <boxGeometry args={[W + 1.4, 0.24, D + 0.8]} />
      </mesh>
      <mesh position={[0, H - 0.13, -0.2]} material={m.teakDark} castShadow>
        <boxGeometry args={[W, 0.26, 0.24]} />
      </mesh>
      {Array.from({ length: 13 }, (_, i) => -2.88 + i * 0.48).map((x) => (
        <mesh key={x} position={[x, H - 0.05, 0]} material={m.teakDark}>
          <boxGeometry args={[0.1, 0.1, D]} />
        </mesh>
      ))}

      {/* ---------------- the dwar: a dark central door in a stepped, carved teak frame ---------------- */}
      <group position={[0, 0, BACK]}>
        {/* the passage beyond: a deep, dark reveal with a little light far back */}
        <mesh position={[0, DWAR_H / 2, -0.9]} castShadow>
          <boxGeometry args={[DWAR_W + 0.02, DWAR_H + 0.02, 1.8]} />
          <meshStandardMaterial color="#3a2618" roughness={1} side={THREE.BackSide} />
        </mesh>
        <mesh position={[0, DWAR_H / 2, -1.79]}>
          <planeGeometry args={[DWAR_W, DWAR_H]} />
          <meshBasicMaterial map={dwarDepth} />
        </mesh>
        {roomLite() ? null : <pointLight position={[0.2, 1.6, -1.4]} color="#ffb070" intensity={0.25} distance={2.2} decay={2} />}
        {/* three stepped frames */}
        {[0, 1, 2].map((i) => {
          const inset = 0.5 + i * 0.07;
          const depth = 0.05 + i * 0.025;
          const mat = i === 1 ? m.apron : m.teak;
          return (
            <group key={i}>
              {[-1, 1].map((s) => (
                <mesh key={s} position={[s * (inset + 0.035), 1.15 + i * 0.035, depth / 2]} material={mat} castShadow receiveShadow>
                  <boxGeometry args={[0.07, 2.3 + i * 0.07, depth]} />
                </mesh>
              ))}
              <mesh position={[0, 2.3 + i * 0.07 + 0.035, depth / 2]} material={mat} castShadow receiveShadow>
                <boxGeometry args={[(inset + 0.07) * 2, 0.07, depth]} />
              </mesh>
            </group>
          );
        })}
        {/* lintel above, with a carved frieze */}
        <mesh position={[0, 2.6, 0.06]} material={m.apron} castShadow>
          <boxGeometry args={[1.7, 0.12, 0.12]} />
        </mesh>
        {/* raised threshold (dehri) */}
        <mesh position={[0, 0.06, 0.08]} material={m.stoneLight} castShadow receiveShadow>
          <boxGeometry args={[1.2, 0.12, 0.16]} />
        </mesh>
        {/* door leaves standing open into the dark, brass-studded */}
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.48, 0.12, -0.04]} rotation={[0, s * 1.25, 0]}>
            <mesh position={[s * -0.24, 1.04, 0]} material={m.teakDark} castShadow>
              <boxGeometry args={[0.48, 2.08, 0.04]} />
            </mesh>
            {[0.3, 0.8, 1.3, 1.8].map((y) =>
              [-0.12, -0.36].map((sx) => (
                <mesh key={`${y}${sx}`} position={[s * sx, y, s > 0 ? 0.025 : 0.025]} material={m.brass}>
                  <sphereGeometry args={[0.012, 10, 6]} />
                </mesh>
              )),
            )}
          </group>
        ))}
      </group>

      {/* ---------------- ledges either side of the dwar (0.95 m) on small toda ---------------- */}
      {[-1.0, 1.0].map((x) => (
        <group key={x} position={[x, 0.95, BACK]}>
          <mesh position={[0, -0.025, 0.15]} material={m.stoneLight} castShadow receiveShadow>
            <boxGeometry args={[0.62, 0.05, 0.3]} />
          </mesh>
          {[-0.22, 0.22].map((tx) => (
            <group key={tx} position={[tx, -0.02, 0.02]}>
              <Toda m={m.stoneLight} scale={0.6} />
            </group>
          ))}
        </group>
      ))}

      {/* ---------------- raised niches (sill 1.10 m) with cusped plaster heads ---------------- */}
      {NICHE_X.map((x) => (
        <Niche key={x} x={x} m={m} lit={occupied.has(x < 0 ? "niche-left" : "niche-right")} />
      ))}

      {/* ---------------- the jaali, its deep reveal and sill, and the deepak ---------------- */}
      <group position={[-W / 2 - 0.18, JAALI_SILL, JAALI_Z]} rotation={[0, Math.PI / 2, 0]}>
        <mesh geometry={jaali.geo} material={m.stoneLight} castShadow receiveShadow />
      </group>
      {/* sill projecting into the room */}
      <mesh position={[-W / 2 + 0.08, JAALI_SILL - 0.03, JAALI_Z]} material={m.stoneLight} castShadow receiveShadow>
        <boxGeometry args={[0.2, 0.06, jaali.w + 0.3]} />
      </mesh>
      {/* a cusped plaster frame around the jaali */}
      <JaaliFrame m={m} w={jaali.w} h={jaali.h} />
      {/* the bright evening beyond, seen through the cells */}
      <mesh position={[-W / 2 - 0.9, JAALI_SILL + jaali.h / 2, JAALI_Z]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.4, 2.4]} />
        <meshBasicMaterial color="#ffe1ae" toneMapped={false} />
      </mesh>
      <Deepak position={[-W / 2 + 0.1, JAALI_SILL, JAALI_Z + jaali.w / 2 + 0.06]} mix={mix} />

      {/* ---------------- furniture ---------------- */}
      <Chowki m={m} position={[0, 0, -0.55]} />
      <Bajot m={m} position={[1.45, 0, -0.85]} />
      <Plinth m={m} position={[-1.45, 0, -0.85]} />

      {/* the dhurrie, inside the sun's pool in front of the chowki */}
      <mesh position={[-0.1, 0.004, 0.72]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.7, 0.95]} />
        <meshStandardMaterial map={dhurrie} roughness={0.95} />
      </mesh>

      {/* ---------------- the trabeated opening on toda brackets; the visitor sits just outside ---------------- */}
      <group position={[0, 0, FRONT + 0.15]}>
        {[-2.2, 2.2].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            {/* pillar: base, shaft, capital */}
            <mesh position={[0, 0.08, 0]} material={m.stoneShade} castShadow receiveShadow>
              <boxGeometry args={[0.38, 0.16, 0.38]} />
            </mesh>
            <mesh position={[0, 1.35, 0]} material={m.stoneShade} castShadow receiveShadow>
              <boxGeometry args={[0.28, 2.5, 0.28]} />
            </mesh>
            <mesh position={[0, 2.62, 0]} material={m.stoneShade} castShadow>
              <boxGeometry args={[0.36, 0.08, 0.36]} />
            </mesh>
            {/* toda bracket reaching into the opening */}
            <group position={[x < 0 ? 0.2 : -0.2, 2.86, 0]} rotation={[0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
              <Toda m={m.stoneShade} />
            </group>
          </group>
        ))}
        <mesh position={[0, 2.92, 0]} material={m.stoneShade} castShadow receiveShadow>
          <boxGeometry args={[4.9, 0.22, 0.34]} />
        </mesh>
        {/* front wall returns and the wall over the lintel (dark from outside) */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 2.82, H / 2, 0]} material={m.plasterShade} castShadow>
            <boxGeometry args={[1.0, H + 0.4, 0.34]} />
          </mesh>
        ))}
        <mesh position={[0, 3.27, 0]} material={m.plasterShade} castShadow>
          <boxGeometry args={[W, 0.5, 0.34]} />
        </mesh>
      </group>
    </group>
  );
}

function Niche({ x, m, lit }: { x: number; m: Mats; lit: boolean }) {
  // a moulded plaster surround following the cusped arch, standing 3 cm proud of the wall
  const frame = useMemo(() => {
    const outer = new THREE.Shape(archPoints(NICHE.w + 0.14, NICHE.h + 0.1, NICHE.spring + 0.02, NICHE.cusps).map((p) => new THREE.Vector2(p.x, p.y - 0.05)));
    outer.holes.push(new THREE.Path(archPoints(NICHE.w, NICHE.h, NICHE.spring, NICHE.cusps)));
    return new THREE.ExtrudeGeometry(outer, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 6 });
  }, []);
  const soot = useMemo(
    () =>
      texture(
        makeCanvas(128, 256, (g, w, h) => {
          g.fillStyle = "#e4d6bf";
          g.fillRect(0, 0, w, h);
          band(g, 0, 0, w, h * 0.55, "rgba(70,46,26,0.5)", "rgba(70,46,26,0)");
          mottle(g, w, h, 51, ["#cdb898", "#efe3cf"], 30, 6, 30, 0.3);
        }),
        { wrap: false },
      ),
    [],
  );
  const recess = useMemo(
    () => new THREE.MeshStandardMaterial({ map: soot, roughness: 0.95, side: THREE.BackSide, color: lit ? "#d9c9b4" : "#a89580" }),
    [soot, lit],
  );
  useEffect(() => () => recess.dispose(), [recess]);
  return (
    <group position={[x, NICHE_SILL, BACK]}>
      {/* the recess behind the cut in the wall: a box seen from inside */}
      <mesh position={[0, NICHE.h / 2, -NICHE.depth / 2]} material={recess} castShadow receiveShadow>
        <boxGeometry args={[NICHE.w, NICHE.h, NICHE.depth]} />
      </mesh>
      <mesh geometry={frame} material={m.plasterFrame} castShadow receiveShadow />
      {/* sill, projecting a little into the room */}
      <mesh position={[0, -0.025, -0.09]} material={m.stoneLight} castShadow receiveShadow>
        <boxGeometry args={[NICHE.w + 0.16, 0.05, NICHE.depth + 0.12]} />
      </mesh>
    </group>
  );
}

function JaaliFrame({ m, w, h }: { m: Mats; w: number; h: number }) {
  const geo = useMemo(() => {
    const outer = new THREE.Shape();
    outer.moveTo(-w / 2 - 0.16, -0.04);
    outer.lineTo(w / 2 + 0.16, -0.04);
    outer.lineTo(w / 2 + 0.16, h + 0.2);
    outer.lineTo(-w / 2 - 0.16, h + 0.2);
    outer.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-w / 2, 0);
    hole.lineTo(w / 2, 0);
    hole.lineTo(w / 2, h);
    hole.lineTo(-w / 2, h);
    hole.closePath();
    outer.holes.push(hole);
    return new THREE.ExtrudeGeometry(outer, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 });
  }, [w, h]);
  return <mesh geometry={geo} material={m.stoneLight} position={[-W / 2, JAALI_SILL, JAALI_Z]} rotation={[0, Math.PI / 2, 0]} castShadow receiveShadow />;
}

export const ROOM_BOUNDS = { W, D, H, BACK, FRONT };
