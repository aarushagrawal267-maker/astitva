/**
 * Response security headers that are the same for every response (§17.2 "Security headers",
 * §17.2 "WebXR and Permissions-Policy"). Set once in next.config.ts `headers()` for every path, so
 * static files, route handlers and pages all carry them. The per-request Content-Security-Policy,
 * X-Robots-Tag (production) and x-request-id come from src/proxy.ts.
 */
import type { SecurityConfig } from "./config";

export type HeaderPair = { key: string; value: string };

/** Two years; `preload` only once the founders opt in (HSTS_PRELOAD=1, §17.2 "preload once stable"). */
export function hstsHeader(config: SecurityConfig): string | null {
  if (!config.isProduction) return null;
  return `max-age=63072000; includeSubDomains${config.hstsPreload ? "; preload" : ""}`;
}

/**
 * Permissions-Policy. Everything powerful is off except:
 * - xr-spatial-tracking=(self): WebXR AR from the piece page (§5A.2.3). It is allowed on every
 *   document because the policy is fixed at document load and piece pages are reached by
 *   client-side navigation; WebXR still needs a user gesture and the browser's own consent.
 *   The raw camera-access feature is never requested; camera/microphone/geolocation stay denied.
 * - fullscreen=(self): Viewing Room and gallery full-screen views.
 * - payment: our origin, plus the payment provider frames when a provider is enabled (wallet
 *   buttons inside Stripe/Razorpay frames use the Payment Request API).
 * - clipboard-write=(self): copy-link for pieces and certificates. Web Share needs no entry: its
 *   default allowlist is already 'self'.
 * - publickey-credentials-get=(self): passkeys for staff and customers, if adopted later.
 *
 * Only features browsers recognise are listed: Chromium logs a console warning on every page for an
 * unknown name (ambient-light-sensor, bluetooth and web-share were dropped for that reason; they had
 * no effect there anyway).
 */
export function permissionsPolicy(config: SecurityConfig): string {
  const paymentOrigins = [
    ...(config.stripe ? ['"https://js.stripe.com"'] : []),
    ...(config.razorpay ? ['"https://api.razorpay.com"'] : []),
  ];
  const directives: Array<[string, string]> = [
    ["accelerometer", "()"],
    ["autoplay", "(self)"],
    ["browsing-topics", "()"],
    ["camera", "()"],
    ["clipboard-read", "()"],
    ["clipboard-write", "(self)"],
    ["display-capture", "()"],
    ["encrypted-media", "()"],
    ["fullscreen", "(self)"],
    ["gamepad", "()"],
    ["geolocation", "()"],
    ["gyroscope", "()"],
    ["hid", "()"],
    ["identity-credentials-get", "()"],
    ["idle-detection", "()"],
    ["local-fonts", "()"],
    ["magnetometer", "()"],
    ["microphone", "()"],
    ["midi", "()"],
    ["otp-credentials", "()"],
    ["payment", `(${["self", ...paymentOrigins].join(" ")})`],
    ["picture-in-picture", "()"],
    ["publickey-credentials-create", "(self)"],
    ["publickey-credentials-get", "(self)"],
    ["screen-wake-lock", "()"],
    ["serial", "()"],
    ["storage-access", "()"],
    ["usb", "()"],
    ["window-management", "()"],
    ["xr-spatial-tracking", "(self)"],
  ];
  return directives.map(([name, allow]) => `${name}=${allow}`).join(", ");
}

/**
 * COOP same-origin (§17.2). Razorpay opens provider pop-ups (UPI, netbanking) and talks to them
 * through `window.opener`; with COOP same-origin that link is cut and checkout hangs, so when
 * Razorpay is enabled the policy relaxes to `same-origin-allow-popups` (Razorpay's guidance).
 * Our own pages are still isolated from pages that open them.
 */
export function crossOriginOpenerPolicy(config: SecurityConfig): string {
  return config.razorpay ? "same-origin-allow-popups" : "same-origin";
}

/** Headers for every response. */
export function baselineSecurityHeaders(config: SecurityConfig): HeaderPair[] {
  const headers: HeaderPair[] = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // Legacy companion of CSP frame-ancestors for old browsers.
    { key: "X-Frame-Options", value: "SAMEORIGIN" },
    { key: "Cross-Origin-Opener-Policy", value: crossOriginOpenerPolicy(config) },
    { key: "Permissions-Policy", value: permissionsPolicy(config) },
    { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
    { key: "Origin-Agent-Cluster", value: "?1" },
  ];
  const hsts = hstsHeader(config);
  if (hsts) headers.push({ key: "Strict-Transport-Security", value: hsts });
  // Preview, staging, local: never indexed (§4.10). Production decides per route in the proxy.
  if (!config.isProduction) headers.push({ key: "X-Robots-Tag", value: "noindex, nofollow" });
  return headers;
}
