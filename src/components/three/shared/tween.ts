/**
 * Camera and orientation tween maths for the 3D layer (§5B.8 camera moves, §5A.3.1a camera datum,
 * §6.9.1 rig). Pure functions; the R3F rig and the model-viewer turntable drive them per frame.
 *
 * Rules implemented here:
 * - Adjacent stops travel 1000–1400 ms on the `camera` token, scaled by distance, arcing through a
 *   point 0.3 m back.
 * - Jumps of three or more anchors become a 400 ms `dissolve` plus a 0.2 m `settle`.
 * - Travel becomes a dissolve when its average speed exceeds 1.2 m/s or 45°/s.
 * - The camera stays 1.0–2.10 m high and 0.35 m from every surface; it never rolls.
 * - Under Calm (reduced motion) every move is a 120 ms dissolve; turn steps are cuts.
 * - Commands retarget (critically damped) and never queue.
 */
import type { MotionPolicy } from "@/lib/motion/policy";
import { durationMs } from "@/lib/motion/policy";
import { easing, motion, type EasingName } from "@/styles/tokens";

export type Vec3 = readonly [number, number, number];

export interface CameraPose {
  position: Vec3;
  target: Vec3;
  /** Vertical field of view, degrees. */
  fov: number;
}

/* ----------------------------------------------------------------- vectors */

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const length = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
export const distance = (a: Vec3, b: Vec3): number => length(sub(a, b));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const normalize = (a: Vec3): Vec3 => {
  const l = length(a);
  return l === 0 ? [0, 0, 0] : scale(a, 1 / l);
};
export const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const DEG = Math.PI / 180;

/** Angle between two view directions, degrees. */
export function angleBetween(a: Vec3, b: Vec3): number {
  const na = normalize(a);
  const nb = normalize(b);
  const dot = clamp(na[0] * nb[0] + na[1] * nb[1] + na[2] * nb[2], -1, 1);
  return Math.acos(dot) / DEG;
}

/* ------------------------------------------------------------------ easing */

/** CSS-style cubic-bezier easing (x1, y1, x2, y2) → progress(t). Newton steps with a bisection fallback. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (s: number) => ((ax * s + bx) * s + cx) * s;
  const sampleY = (s: number) => ((ay * s + by) * s + cy) * s;
  const slopeX = (s: number) => (3 * ax * s + 2 * bx) * s + cx;
  const solve = (x: number) => {
    let s = x;
    for (let i = 0; i < 8; i++) {
      const err = sampleX(s) - x;
      if (Math.abs(err) < 1e-6) return s;
      const d = slopeX(s);
      if (Math.abs(d) < 1e-6) break;
      s -= err / d;
    }
    let lo = 0;
    let hi = 1;
    s = x;
    for (let i = 0; i < 40; i++) {
      const v = sampleX(s);
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = s;
      else hi = s;
      s = (lo + hi) / 2;
    }
    return s;
  };
  return (t: number) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return sampleY(solve(t));
  };
}

const easingCache = new Map<EasingName, (t: number) => number>();
/** The house easing curve for a name in the token export. */
export function easeFor(name: EasingName): (t: number) => number {
  let fn = easingCache.get(name);
  if (!fn) {
    const [a, b, c, d] = easing[name];
    fn = cubicBezier(a, b, c, d);
    easingCache.set(name, fn);
  }
  return fn;
}

/* --------------------------------------------------------------- planning */

export const CAMERA_RULES = {
  minHeight: 1.0,
  maxHeight: 2.1,
  clearance: 0.35,
  arcBackM: 0.3,
  /** Average speeds above which travel becomes a dissolve. */
  maxSpeedMps: 1.2,
  maxAngularDegPerSec: 45,
  /** Index distance at which a move is a jump (dissolve + settle). */
  jumpAnchors: 3,
  settleBackM: 0.2,
  /** Distance range (m) mapped onto the `camera` token's 1000–1400 ms. */
  travelDistanceRange: [0.5, 4] as const,
} as const;

export type MovePlan =
  | { kind: "cut"; durationMs: 0 }
  | { kind: "travel"; durationMs: number; control: Vec3; ease: EasingName }
  | { kind: "dissolve"; durationMs: number; settle: { from: Vec3; durationMs: number } | null };

/** Distance-scaled duration on the `camera` token (1000 ms at 0.5 m … 1400 ms at 4 m and beyond). */
export function travelDurationMs(meters: number, policy: MotionPolicy): number {
  const [lo, hi] = CAMERA_RULES.travelDistanceRange;
  return durationMs("camera", policy, { t: (meters - lo) / (hi - lo) });
}

/** Quadratic-Bezier control point so the path passes through a point `back` metres behind the chord midpoint. */
export function arcControlPoint(from: CameraPose, to: CameraPose, back: number = CAMERA_RULES.arcBackM): Vec3 {
  const mid = lerp3(from.position, to.position, 0.5);
  // "Back" = away from where the camera is looking (mean of both view directions), horizontal only.
  const look = add(normalize(sub(from.target, from.position)), normalize(sub(to.target, to.position)));
  const horizontal = normalize([look[0], 0, look[2]]);
  const backDir: Vec3 = horizontal[0] === 0 && horizontal[2] === 0 ? [0, 0, 1] : scale(horizontal, -1);
  // The curve at t = 0.5 is (p0 + 2c + p2) / 4 = mid / 2 + c / 2 → c = mid + 2·offset.
  return add(mid, scale(backDir, 2 * back));
}

/** Arc length of the quadratic path (sampled). */
export function arcLength(p0: Vec3, c: Vec3, p2: Vec3, samples = 24): number {
  let len = 0;
  let prev = p0;
  for (let i = 1; i <= samples; i++) {
    const p = quadratic(p0, c, p2, i / samples);
    len += distance(prev, p);
    prev = p;
  }
  return len;
}

export function quadratic(p0: Vec3, c: Vec3, p2: Vec3, t: number): Vec3 {
  const u = 1 - t;
  return [
    u * u * p0[0] + 2 * u * t * c[0] + t * t * p2[0],
    u * u * p0[1] + 2 * u * t * c[1] + t * t * p2[1],
    u * u * p0[2] + 2 * u * t * c[2] + t * t * p2[2],
  ];
}

export interface MoveContext {
  policy: MotionPolicy;
  /** |toIndex − fromIndex| in the stop order (1 for adjacent stops). */
  indexJump: number;
}

/** Decides how the camera gets from one pose to the next (travel, dissolve or cut). */
export function planCameraMove(from: CameraPose, to: CameraPose, ctx: MoveContext): MovePlan {
  if (ctx.policy === "reduced") {
    return { kind: "dissolve", durationMs: durationMs("dissolve", "reduced"), settle: null };
  }
  const settle = () => {
    const back = scale(normalize(sub(to.position, to.target)), CAMERA_RULES.settleBackM);
    return { from: add(to.position, back), durationMs: motion.settle.ms };
  };
  if (ctx.indexJump >= CAMERA_RULES.jumpAnchors) {
    return { kind: "dissolve", durationMs: motion.dissolve.ms, settle: settle() };
  }
  if (distance(from.position, to.position) < 1e-4 && distance(from.target, to.target) < 1e-4 && Math.abs(from.fov - to.fov) < 1e-3) {
    return { kind: "cut", durationMs: 0 };
  }
  const control = arcControlPoint(from, to);
  const len = arcLength(from.position, control, to.position);
  const ms = travelDurationMs(distance(from.position, to.position), ctx.policy);
  const seconds = ms / 1000;
  const turn = angleBetween(sub(from.target, from.position), sub(to.target, to.position));
  if (len / seconds > CAMERA_RULES.maxSpeedMps || turn / seconds > CAMERA_RULES.maxAngularDegPerSec) {
    return { kind: "dissolve", durationMs: motion.dissolve.ms, settle: settle() };
  }
  return { kind: "travel", durationMs: ms, control, ease: motion.camera.ease };
}

/** Pose at normalised time `t` (0..1, un-eased) along a travel plan. */
export function sampleTravel(from: CameraPose, to: CameraPose, plan: Extract<MovePlan, { kind: "travel" }>, t: number): CameraPose {
  const k = easeFor(plan.ease)(clamp(t, 0, 1));
  return {
    position: quadratic(from.position, plan.control, to.position, k),
    target: lerp3(from.target, to.target, k),
    fov: lerp(from.fov, to.fov, k),
  };
}

/* ------------------------------------------------------------- constraints */

export interface Box3 {
  min: Vec3;
  max: Vec3;
}

/**
 * Keeps the camera inside the walkable volume (a union of boxes: the room, the opening, the outer
 * hall), `clearance` from every surface and within the height band. The nearest valid point wins.
 */
export function clampCameraPosition(p: Vec3, volumes: readonly Box3[], rules: { minHeight: number; maxHeight: number; clearance: number } = CAMERA_RULES): Vec3 {
  let best: Vec3 | null = null;
  let bestD = Infinity;
  for (const v of volumes) {
    const c = rules.clearance;
    const lo: Vec3 = [v.min[0] + c, Math.max(v.min[1] + c, rules.minHeight), v.min[2] + c];
    const hi: Vec3 = [v.max[0] - c, Math.min(v.max[1] - c, rules.maxHeight), v.max[2] - c];
    if (lo[0] > hi[0] || lo[1] > hi[1] || lo[2] > hi[2]) continue;
    const q: Vec3 = [clamp(p[0], lo[0], hi[0]), clamp(p[1], lo[1], hi[1]), clamp(p[2], lo[2], hi[2])];
    const d = distance(p, q);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return best ?? [p[0], clamp(p[1], rules.minHeight, rules.maxHeight), p[2]];
}

/* ---------------------------------------------------------------- springs */

/**
 * One step of a critically damped spring toward `target` (the retargeting smoother: new commands
 * change the target; motion stays continuous and never queues). Returns [value, velocity].
 */
export function dampSpring(value: number, velocity: number, target: number, omega: number, dt: number): [number, number] {
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = value - target;
  const temp = (velocity + omega * change) * dt;
  const nextVelocity = (velocity - omega * temp) * exp;
  const next = target + (change + temp) * exp;
  return [next, nextVelocity];
}

/* -------------------------------------------------------------- turning */

/** Normalises degrees into [0, 360). */
export function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/** Signed shortest rotation from `from` to `to`, in (−180, 180]. */
export function shortestDeltaDeg(from: number, to: number): number {
  const d = normalizeDeg(to - from);
  return d > 180 ? d - 360 : d;
}

/**
 * Inertia after a drag release: exponential decay with a 280 ms time constant, capped at a quarter
 * turn. Returns the total extra rotation (degrees) for a release velocity in °/s; none when disabled.
 */
export function inertiaDistanceDeg(velocityDegPerSec: number, opts: { enabled: boolean; tauMs?: number; capDeg?: number }): number {
  if (!opts.enabled) return 0;
  const tau = (opts.tauMs ?? 280) / 1000;
  const cap = opts.capDeg ?? 90;
  return clamp(velocityDegPerSec * tau, -cap, cap);
}

/** Rotation at time `ms` into an inertia glide of total `distanceDeg` (exponential approach). */
export function inertiaAt(distanceDeg: number, ms: number, tauMs = 280): number {
  return distanceDeg * (1 - Math.exp(-ms / tauMs));
}
