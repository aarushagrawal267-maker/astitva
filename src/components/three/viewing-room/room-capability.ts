/** Room-specific capability probes (§5A.6). See src/components/three/capability for the shared layer. */
export type RoomCapability = "full" | "constrained" | "none";

interface NetworkInfo {
  saveData?: boolean;
  effectiveType?: string;
}

function hasWebGL2(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    const ok = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return ok;
  } catch {
    return false;
  }
}

export function detectRoomCapability(): RoomCapability {
  if (typeof document === "undefined" || !hasWebGL2()) return "none";
  const nav = navigator as Navigator & { connection?: NetworkInfo; deviceMemory?: number };
  if (nav.connection?.saveData) return "constrained";
  if (nav.connection?.effectiveType && /(^|-)2g$/.test(nav.connection.effectiveType)) return "constrained";
  if (typeof nav.deviceMemory === "number" && nav.deviceMemory < 2) return "constrained";
  return "full";
}

/** Reduced motion or the house Calm preference (html[data-motion="reduced"]). */
export function prefersCalm(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset["motion"] === "reduced") return true;
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}
