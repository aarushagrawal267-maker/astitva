/** Room-specific capability probes (§5A.6). See src/components/three/capability for the shared layer. */
import { useSyncExternalStore } from "react";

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

/* ----- hydration-safe hooks: "unknown" / calm on the server, the real answer after hydration ----- */

let detected: RoomCapability | undefined;
/** Probed once per page load (it creates and loses a WebGL context), then cached. */
const capabilitySnapshot = (): RoomCapability => (detected ??= detectRoomCapability());

const capabilityListeners = new Set<() => void>();
function subscribeCapability(listener: () => void): () => void {
  capabilityListeners.add(listener);
  return () => capabilityListeners.delete(listener);
}

/** Probes WebGL again (for example after the visitor restarts hardware acceleration) and updates every reader. */
export function reprobeRoomCapability(): RoomCapability {
  detected = detectRoomCapability();
  capabilityListeners.forEach((l) => l());
  return detected;
}

export function useRoomCapability(): RoomCapability | "unknown" {
  return useSyncExternalStore(subscribeCapability, capabilitySnapshot, () => "unknown");
}

function subscribeCalm(listener: () => void): () => void {
  const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  media?.addEventListener("change", listener);
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  return () => {
    media?.removeEventListener("change", listener);
    observer.disconnect();
  };
}

/** Calm (reduced motion) follows the OS setting and the house preference live; calm until hydrated. */
export function usePrefersCalm(): boolean {
  return useSyncExternalStore(subscribeCalm, prefersCalm, () => true);
}

/* ----- render quality: "lite" keeps the room within the limits of laptop and phone graphics ----- */

/** Integrated and mobile GPUs (and software renderers) get the lite room: few lights, no real-time shadows. */
function detectLowPowerGpu(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return true;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /intel|uhd|iris|mali|adreno|powervr|apple gpu|swiftshader|basic render|llvmpipe|microsoft/i.test(renderer);
  } catch {
    return true;
  }
}

let lite: boolean | undefined;
/** Read when the room mounts; the room remounts whenever the quality changes. */
export function roomLite(): boolean {
  if (typeof document === "undefined") return true;
  return (lite ??= detectLowPowerGpu());
}
export function setRoomLite(value: boolean): void {
  lite = value;
}

/* ----- safe mode: only the most basic WebGL features, for graphics drivers that reset on richer shaders ----- */

let safe = false;
export function roomSafe(): boolean {
  if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("quality") === "safe") return true;
  return safe;
}
export function setRoomSafe(value: boolean): void {
  safe = value;
}

/** What this browser reports about its graphics, shown on the pause screen so a failure can be diagnosed. */
export function gpuDetails(): string {
  try {
    const gl = document.createElement("canvas").getContext("webgl2") ?? document.createElement("canvas").getContext("webgl");
    if (!gl) return "WebGL: not available";
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    const vendor = info ? String(gl.getParameter(info.UNMASKED_VENDOR_WEBGL)) : String(gl.getParameter(gl.VENDOR));
    const version = String(gl.getParameter(gl.VERSION));
    const maxTex = String(gl.getParameter(gl.MAX_TEXTURE_SIZE));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return `${vendor} · ${renderer} · ${version} · max texture ${maxTex}`;
  } catch (e) {
    return "WebGL probe failed: " + (e instanceof Error ? e.message : String(e));
  }
}
