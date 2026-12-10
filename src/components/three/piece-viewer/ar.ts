/**
 * "View in your space" (§5A.2.3, §5A.2.3a, §5A.6 AR specifics). The button shows only where the
 * device supports AR and the model's QA record passed AR on that platform. AR always uses the
 * piece-only GLB, scale fixed at 100%.
 *
 * Not wired at present: no piece has an AR record, so the viewer shows no AR button or AR copy. These
 * helpers stay (with their tests) for when AR is built and QA-passed per piece.
 */

export type ArPlatform = "android" | "ios" | "desktop" | "none";

export interface ArRecord {
  /** QA item AR_ANDROID passed (§8.18). */
  androidPassed: boolean;
  /** QA item AR_IOS passed and a USDZ exists. */
  iosPassed: boolean;
  placement: "floor" | "wall";
}

/** Which AR path this device can use (UA sniffing only picks the platform; support is checked too). */
export function detectArPlatform(env: { userAgent: string; maxTouchPoints: number; quickLook: boolean; coarsePointer: boolean }): ArPlatform {
  const ios = /iP(hone|ad|od)/.test(env.userAgent) || (/Macintosh/.test(env.userAgent) && env.maxTouchPoints > 1);
  if (ios) return env.quickLook ? "ios" : "none";
  if (/Android/i.test(env.userAgent)) return "android";
  return env.coarsePointer ? "none" : "desktop";
}

/** Whether to show the "View in your space" button on this platform for this model. */
export function arAvailable(platform: ArPlatform, record: ArRecord | undefined, hasUsdz: boolean): boolean {
  if (!record) return false;
  if (platform === "android") return record.androidPassed;
  if (platform === "ios") return record.iosPassed && hasUsdz;
  return false;
}

/**
 * Scene Viewer intent for Android (§5A.2.3a): AR only, not resizable (true scale), with a browser
 * fallback back to the page. `fileUrl` must be absolute.
 */
export function sceneViewerIntent(opts: { fileUrl: string; fallbackUrl: string; title: string; placement: "floor" | "wall" }): string {
  const params = new URLSearchParams({
    file: opts.fileUrl,
    mode: "ar_only",
    resizable: "false",
    title: opts.title,
    ...(opts.placement === "wall" ? { enable_vertical_placement: "true" } : {}),
  });
  const fallback = encodeURIComponent(opts.fallbackUrl);
  return `intent://arvr.google.com/scene-viewer/1.0?${params.toString()}#Intent;scheme=https;package=com.google.ar.core;action=android.intent.action.VIEW;S.browser_fallback_url=${fallback};end;`;
}
