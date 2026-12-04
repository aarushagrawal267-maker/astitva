/**
 * Pure resolution of viewing preferences + device signals into the <html> data attributes (§4.14,
 * §6.8, §6.14 tier mapping). The inline head script implements the same rules in ES5 for first paint;
 * head-script.test.ts proves the two agree for every combination.
 */
import type { ThreeDPreference, ViewingPreferences } from "./schema";

/** §6.14 tier mapping. `fallback`: no WebGL 2 or deviceMemory < 2; `quiet`: Save-Data or 2G; `lite`: deviceMemory 2 or 3G. */
export type Tier = "full" | "lite" | "quiet" | "fallback";
/** §6.8 motion policy. */
export type MotionPolicy = "full" | "lite" | "reduced";
/** Where the motion policy came from, for the "Motion: Calm (from your device)" label. */
export type MotionSource = "choice" | "device" | "default";

export interface DeviceSignals {
  prefersReducedMotion: boolean;
  webgl2: boolean;
  /** navigator.deviceMemory (GiB); undefined where the browser does not report it (Safari). */
  deviceMemory?: number | undefined;
  saveData: boolean;
  /** navigator.connection.effectiveType: "slow-2g" | "2g" | "3g" | "4g". */
  effectiveType?: string | undefined;
}

export const DEFAULT_SIGNALS: Readonly<DeviceSignals> = Object.freeze({
  prefersReducedMotion: false,
  webgl2: true,
  saveData: false,
});

const isSlowNetwork = (s: DeviceSignals) => s.saveData || /2g/.test(s.effectiveType ?? "");

export function resolveTier(s: DeviceSignals): Tier {
  if (!s.webgl2 || (s.deviceMemory !== undefined && s.deviceMemory < 2)) return "fallback";
  if (isSlowNetwork(s)) return "quiet";
  if (s.deviceMemory === 2 || s.effectiveType === "3g") return "lite";
  return "full";
}

/**
 * Calm → reduced. Follow my device → the OS query. Full is never downgraded by the OS query, but a
 * weak tier still caps it at `lite` (performance, not preference).
 */
export function resolveMotion(prefs: Pick<ViewingPreferences, "motion">, s: DeviceSignals, tier: Tier = resolveTier(s)): MotionPolicy {
  if (prefs.motion === "calm") return "reduced";
  if (prefs.motion === "system" && s.prefersReducedMotion) return "reduced";
  return tier === "full" ? "full" : "lite";
}

export function motionSource(prefs: Pick<ViewingPreferences, "motion">, s: DeviceSignals): MotionSource {
  if (prefs.motion !== "system") return "choice";
  return s.prefersReducedMotion ? "device" : "default";
}

/** Films stay on their posters under Stills, under Calm / reduced motion and on Save-Data or 2G. */
export function resolveFilms(prefs: Pick<ViewingPreferences, "films">, motion: MotionPolicy, s: DeviceSignals): "play" | "stills" {
  return prefs.films === "stills" || motion === "reduced" || isSlowNetwork(s) ? "stills" : "play";
}

/** "Load" becomes "Ask first" on the quiet tier (§6.14); everything else is the visitor's choice. */
export function resolveThreeD(prefs: Pick<ViewingPreferences, "threeD">, tier: Tier): ThreeDPreference {
  return prefs.threeD === "load" && tier === "quiet" ? "ask" : prefs.threeD;
}

/** "off", or the caption plate size when captions are on. */
export type CaptionsAttribute = "off" | ViewingPreferences["captionSize"];

export function resolveCaptions(prefs: Pick<ViewingPreferences, "captions" | "captionSize">): CaptionsAttribute {
  return prefs.captions === "off" ? "off" : prefs.captionSize;
}

/** The attributes the head script sets from preferences and device signals (data-js/intro/grid/cur aside). */
export interface PreferenceAttributes {
  "data-motion": MotionPolicy;
  "data-tier": Tier;
  "data-films": "play" | "stills";
  "data-3d": ThreeDPreference;
  "data-captions": CaptionsAttribute;
}

export function computeAttributes(prefs: ViewingPreferences, s: DeviceSignals): PreferenceAttributes {
  const tier = resolveTier(s);
  const motion = resolveMotion(prefs, s, tier);
  return {
    "data-motion": motion,
    "data-tier": tier,
    "data-films": resolveFilms(prefs, motion, s),
    "data-3d": resolveThreeD(prefs, tier),
    "data-captions": resolveCaptions(prefs),
  };
}
