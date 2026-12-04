/**
 * Motion layer (§5.9, §6.8): the policy plus token-based timings for JS animation (Motion library,
 * the 3D camera tween). Never use a library default duration or easing; read them from here.
 */
import { easing, motion, reducedMotionMs, type EasingName, type MotionTokenName } from "@/styles/tokens";
import type { MotionPolicy } from "@/lib/preferences/resolve";

export type { MotionPolicy };

export const MOTION_POLICIES: readonly MotionPolicy[] = ["full", "lite", "reduced"];

/** Reads html[data-motion] (set before first paint by the head script). */
export function readMotionPolicy(root: { getAttribute(name: string): string | null } | null = typeof document === "undefined" ? null : document.documentElement): MotionPolicy {
  const value = root?.getAttribute("data-motion");
  return value === "full" || value === "lite" || value === "reduced" ? value : "full";
}

/**
 * Duration in ms for a token under a policy. Reduced: a 120 ms opacity change (or 0 where `swap` is
 * requested). Distance-scaled tokens take `t` in 0..1 (0 = shortest move).
 */
export function durationMs(token: MotionTokenName, policy: MotionPolicy, opts: { t?: number; swap?: boolean } = {}): number {
  if (policy === "reduced") return opts.swap ? 0 : reducedMotionMs;
  const spec: { ms: number; maxMs?: number } = motion[token];
  if (spec.maxMs === undefined) return spec.ms;
  const t = Math.min(1, Math.max(0, opts.t ?? 0));
  return Math.round(spec.ms + (spec.maxMs - spec.ms) * t);
}

export function easingFor(token: MotionTokenName): readonly [number, number, number, number] {
  return easing[motion[token].ease as EasingName];
}

/** CSS `cubic-bezier()` string for a token. */
export function cssEasing(token: MotionTokenName): string {
  return `cubic-bezier(${easingFor(token).join(", ")})`;
}

/** Travel distance (px) for a transform under a policy: 0 when reduced (transforms become opacity). */
export function distance(px: number, policy: MotionPolicy): number {
  return policy === "reduced" ? 0 : px;
}

/** A Motion (`motion/react`) transition object: seconds and a cubic-bezier array. */
export function transitionFor(token: MotionTokenName, policy: MotionPolicy, opts: { t?: number; swap?: boolean } = {}): {
  duration: number;
  ease: [number, number, number, number];
} {
  const ease = policy === "reduced" ? easing.linear : easingFor(token);
  return { duration: durationMs(token, policy, opts) / 1000, ease: [...ease] as [number, number, number, number] };
}

/** Atmosphere (reveals, exposure, lamp-warm, parallax, loops) runs only under `full` (§5.9, §6.14 tiers). */
export function allowsAtmosphere(policy: MotionPolicy): boolean {
  return policy === "full";
}
