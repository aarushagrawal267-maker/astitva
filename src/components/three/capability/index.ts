/**
 * 3D capability detection (§5A.6, §6.9). Client-only; every probe is guarded.
 * - "none": no WebGL 2, so List view only and nothing 3D is downloaded.
 * - "constrained": Save-Data, a 2G-or-slower hint or deviceMemory below 2, so List view by default with opt-in.
 * - "full": the room may load.
 */
export type ThreeCapability = "full" | "constrained" | "none";

interface NetworkInfo {
  saveData?: boolean;
  effectiveType?: string;
}

export function hasWebGL2(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2");
    const ok = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return ok;
  } catch {
    return false;
  }
}

export function detectCapability(): ThreeCapability {
  if (!hasWebGL2()) return "none";
  const nav = navigator as Navigator & { connection?: NetworkInfo; deviceMemory?: number };
  const conn = nav.connection;
  if (conn?.saveData) return "constrained";
  if (conn?.effectiveType && /(^|-)2g$/.test(conn.effectiveType)) return "constrained";
  if (typeof nav.deviceMemory === "number" && nav.deviceMemory < 2) return "constrained";
  return "full";
}

/** Reduced motion or the house Calm preference (html[data-motion="reduced"]). */
export function prefersCalm(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset["motion"] === "reduced") return true;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}
