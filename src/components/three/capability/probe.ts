/**
 * Client-side capability probes (§6.9 item 3): a throwaway WebGL 2 context, released explicitly,
 * plus navigator hints. Results are cached for the page view. Browser-only; never import on the server.
 */
import { parseMotion, parsePreference, parseSessionChoice, SESSION_CHOICE_KEY, type CapabilitySignals, type GpuInfo, type MotionPolicy3D, type SessionChoice } from "./capability";

interface NavigatorHints {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
}

let cachedGl: { webgl2: boolean; gpu?: GpuInfo } | null = null;

/** Creates a WebGL 2 context, reads its caps, then loses and drops it. Cached. */
export function probeWebGL(): { webgl2: boolean; gpu?: GpuInfo } {
  if (cachedGl) return cachedGl;
  if (typeof document === "undefined") return { webgl2: false };
  let result: { webgl2: boolean; gpu?: GpuInfo } = { webgl2: false };
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const gl = canvas.getContext("webgl2", { antialias: false, depth: false, stencil: false, powerPreference: "default" });
    if (gl) {
      const debug = gl.getExtension("WEBGL_debug_renderer_info");
      const renderer = debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
      result = {
        webgl2: true,
        gpu: {
          maxTextureSize: Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 0,
          compressed: {
            astc: Boolean(gl.getExtension("WEBGL_compressed_texture_astc")),
            bc7: Boolean(gl.getExtension("EXT_texture_compression_bptc")),
            etc2: Boolean(gl.getExtension("WEBGL_compressed_texture_etc")),
          },
          renderer,
        },
      };
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
    canvas.width = 0;
    canvas.height = 0;
  } catch {
    result = { webgl2: false };
  }
  cachedGl = result;
  return result;
}

/** Test hook: forget the cached probe. */
export function resetProbeCache(): void {
  cachedGl = null;
}

export function readSessionChoice(): SessionChoice | undefined {
  try {
    return parseSessionChoice(window.sessionStorage.getItem(SESSION_CHOICE_KEY));
  } catch {
    return undefined;
  }
}

export function writeSessionChoice(choice: SessionChoice): void {
  try {
    window.sessionStorage.setItem(SESSION_CHOICE_KEY, choice);
  } catch {
    /* private mode: the choice still applies for this page view through state */
  }
}

/** html[data-3d], html[data-motion], html[data-tier] as set by the preferences head script. */
export function readHtmlAttributes(): { preference: CapabilitySignals["preference"]; motion: MotionPolicy3D; tierLite: boolean } {
  const root = typeof document === "undefined" ? null : document.documentElement;
  return {
    preference: parsePreference(root?.getAttribute("data-3d")),
    motion: parseMotion(root?.getAttribute("data-motion")),
    tierLite: root?.getAttribute("data-tier") === "lite",
  };
}

/** Gathers every client signal (WebGL probe, navigator hints, html attributes, session choice). */
export function readCapabilitySignals(sessionChoice: SessionChoice | undefined = readSessionChoice()): CapabilitySignals {
  const nav = navigator as Navigator & NavigatorHints;
  const gl = probeWebGL();
  const html = readHtmlAttributes();
  let mobile = false;
  try {
    mobile = window.matchMedia("(pointer: coarse)").matches;
  } catch {
    mobile = false;
  }
  const ua = nav.userAgent;
  const ios = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1);
  return {
    webgl2: gl.webgl2,
    deviceMemory: nav.deviceMemory,
    saveData: Boolean(nav.connection?.saveData),
    effectiveType: nav.connection?.effectiveType,
    preference: html.preference,
    sessionChoice,
    gpu: gl.gpu,
    mobile,
    ios,
    devicePixelRatio: window.devicePixelRatio || 1,
    htmlTierLite: html.tierLite,
  };
}
