/**
 * Content Security Policy builder (§17.2 "XSS and Content Security Policy", §17.2 "3D decoders and
 * CSP", §20.2A CORS/CSP additions). Pure: the proxy calls it once per request.
 *
 * Two script modes:
 * - "nonce": `'nonce-…' 'strict-dynamic'` plus the hash of the one inline head script (§6.14).
 *   Used on per-user dynamic routes (routes.ts NONCE_ROUTE_PREFIXES), and only when
 *   BACKEND_ENABLED=1. FRONTEND-ONLY MODE serves "static" on every document, /bag, /checkout,
 *   /account, /search and /verify/<code> included: they are prerendered (or PPR static shells) in
 *   that build, so a nonce policy would block their hydration (routes.ts documentScriptMode). Next reads the nonce from the
 *   request's CSP header and stamps it on its own scripts; scripts those load are trusted through
 *   'strict-dynamic', so payment SDKs and Turnstile load without listing every sub-resource.
 * - "static": for prerendered/ISR pages (catalogue, editorial, Home). A prerendered page has no
 *   request, so it cannot carry a nonce, and the content of Next's inline Flight-data scripts is not
 *   known to the proxy, so they cannot be hashed. These pages therefore use `'self' 'unsafe-inline'`
 *   plus an explicit host allow-list (no third-party origin beyond the ones below). Injection risk on
 *   these pages is held down by rendering editorial rich text from structured JSON through an
 *   allow-list (never raw HTML, §17.2). Upgrade path: once Next streams Flight data and the bootstrap
 *   without inline scripts (`experimental.externalBrowserRuntime`, still incomplete in 16.5), the
 *   static mode can drop 'unsafe-inline'.
 *
 * Capabilities are the same on every document. A document keeps the policy it was loaded with
 * across client-side navigations, so Home -> /piece/x (3D decoders) or Bag -> Checkout (payment SDK)
 * would fail if 3D or payment origins were allowed only on their own routes. The spec's per-route
 * narrowing of 'wasm-unsafe-eval' and worker blob: (§17.2) is therefore applied as "every document
 * of the site", which is the narrowest setting that works with soft navigation.
 */
import type { SecurityConfig } from "./config";

export type ScriptMode = "nonce" | "static";

export type CspOptions = {
  mode: ScriptMode;
  /** Required in "nonce" mode. Base64, at least 128 bits of entropy (see generateNonce). */
  nonce?: string;
  /** Extra 'sha256-…' sources for inline scripts that cannot carry a nonce (the head script). */
  scriptHashes?: readonly string[];
  /** Allow framing by our own origin (test payment gateway only). */
  allowSameOriginFraming?: boolean;
};

/**
 * FormSubmit (https://formsubmit.co) relays website form submissions to the house inbox
 * (src/lib/forms/submit.ts): fetch() to its AJAX endpoint with JavaScript, a plain form post without.
 */
export const FORMSUBMIT_ORIGIN = "https://formsubmit.co";

/** Cloudflare Turnstile (§17.2 bot protection). */
export const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";

/**
 * Razorpay Standard Checkout: script from checkout.razorpay.com, the checkout frame and API on
 * api.razorpay.com, logging to lumberjack, brand assets from cdn.razorpay.com.
 */
export const RAZORPAY = {
  script: ["https://checkout.razorpay.com"],
  frame: ["https://api.razorpay.com", "https://checkout.razorpay.com"],
  connect: ["https://api.razorpay.com", "https://lumberjack.razorpay.com"],
  img: ["https://cdn.razorpay.com"],
  // Netbanking and some wallet flows submit a form to Razorpay.
  formAction: ["https://api.razorpay.com"],
} as const;

/**
 * Stripe.js / Elements / Checkout redirect (Stripe's published CSP guidance): js.stripe.com for the
 * script and element frames, hooks.stripe.com for 3-D Secure frames, api.stripe.com for calls.
 */
export const STRIPE = {
  script: ["https://js.stripe.com", "https://*.js.stripe.com"],
  frame: ["https://js.stripe.com", "https://*.js.stripe.com", "https://hooks.stripe.com"],
  connect: ["https://api.stripe.com"],
  img: ["https://*.stripe.com"],
  formAction: [] as string[],
} as const;

const NONCE_RE = /^[A-Za-z0-9+/_-]{16,}={0,2}$/;

/** 128-bit random nonce, base64. Web Crypto, so it works in any runtime. */
export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

type Directives = Map<string, string[]>;

function add(d: Directives, name: string, ...sources: readonly string[]) {
  const list = d.get(name) ?? [];
  for (const s of sources) if (!list.includes(s)) list.push(s);
  d.set(name, list);
}

function serialize(d: Directives): string {
  return [...d.entries()].map(([name, sources]) => (sources.length ? `${name} ${sources.join(" ")}` : name)).join("; ");
}

/** CSP for HTML documents. */
export function buildDocumentCsp(config: SecurityConfig, options: CspOptions): string {
  const d: Directives = new Map();
  const media = config.mediaOrigin ? [config.mediaOrigin] : [];

  add(d, "default-src", "'self'");

  // Scripts.
  if (options.mode === "nonce") {
    if (!options.nonce || !NONCE_RE.test(options.nonce)) throw new Error("A valid nonce is required in nonce mode");
    add(d, "script-src", `'nonce-${options.nonce}'`, "'strict-dynamic'", ...(options.scriptHashes ?? []));
    // Ignored by browsers that support 'strict-dynamic'; a fallback for those that do not.
    add(d, "script-src", "'self'", "https:");
  } else {
    add(d, "script-src", "'self'", "'unsafe-inline'");
  }
  // WebAssembly decoders (Draco/Meshopt, Basis Universal), self-hosted (§5A.6, §17.2).
  add(d, "script-src", "'wasm-unsafe-eval'");
  if (config.isDevServer) add(d, "script-src", "'unsafe-eval'");
  if (config.turnstile) add(d, "script-src", TURNSTILE_ORIGIN);
  if (config.razorpay) add(d, "script-src", ...RAZORPAY.script);
  if (config.stripe) add(d, "script-src", ...STRIPE.script);

  // Styles: inline style attributes are used by React, model-viewer and the design system; CSS
  // injection is not a script-execution path, so styles are not nonce-gated.
  add(d, "style-src", "'self'", "'unsafe-inline'");

  add(d, "img-src", "'self'", "data:", "blob:", ...media);
  if (config.razorpay) add(d, "img-src", ...RAZORPAY.img);
  if (config.stripe) add(d, "img-src", ...STRIPE.img);

  add(d, "font-src", "'self'", "data:");
  // Films and SpinSet frames from the media CDN; blob: for model-viewer/three generated media.
  add(d, "media-src", "'self'", "blob:", ...media);

  // fetch/XHR: own API, media CDN (GLB/KTX2/HDR, §20.2A), blob:/data: URLs created by three.js
  // loaders and model-viewer, the form-to-email relay, Sentry ingest, payment and Turnstile APIs.
  add(d, "connect-src", "'self'", "blob:", "data:", ...media);
  add(d, "connect-src", FORMSUBMIT_ORIGIN);
  if (config.sentryBrowser) add(d, "connect-src", config.sentryBrowser.ingestOrigin);
  if (config.turnstile) add(d, "connect-src", TURNSTILE_ORIGIN);
  if (config.razorpay) add(d, "connect-src", ...RAZORPAY.connect);
  if (config.stripe) add(d, "connect-src", ...STRIPE.connect);

  // Decoder/transcoder workers (same origin or blob: bootstraps, §17.2).
  add(d, "worker-src", "'self'", "blob:");

  // Frames: only Turnstile and payment providers (§17.2 "payment-provider frames allow-listed in
  // frame-src only"), plus our own test gateway.
  add(d, "frame-src", "'self'");
  if (config.turnstile) add(d, "frame-src", TURNSTILE_ORIGIN);
  if (config.razorpay) add(d, "frame-src", ...RAZORPAY.frame);
  if (config.stripe) add(d, "frame-src", ...STRIPE.frame);

  add(d, "manifest-src", "'self'");
  add(d, "object-src", "'none'");
  add(d, "base-uri", "'none'");
  // Website forms post to FormSubmit when JavaScript is not running.
  add(d, "form-action", "'self'", FORMSUBMIT_ORIGIN);
  if (config.razorpay) add(d, "form-action", ...RAZORPAY.formAction);
  add(d, "frame-ancestors", options.allowSameOriginFraming ? "'self'" : "'none'");
  if (config.isHttps) add(d, "upgrade-insecure-requests");
  appendReporting(d, config);
  return serialize(d);
}

/** CSP for JSON/webhook responses: nothing may load, nothing may frame it. */
export function buildApiCsp(config: SecurityConfig): string {
  const d: Directives = new Map();
  add(d, "default-src", "'none'");
  add(d, "base-uri", "'none'");
  add(d, "form-action", "'none'");
  add(d, "frame-ancestors", "'none'");
  appendReporting(d, config);
  return serialize(d);
}

/** CSP for the self-contained maintenance response (inline styles only, no scripts). */
export function buildMaintenanceCsp(): string {
  return "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
}

export const CSP_REPORT_GROUP = "csp-endpoint";

function appendReporting(d: Directives, config: SecurityConfig) {
  if (!config.cspReportUrl) return;
  add(d, "report-uri", config.cspReportUrl);
  add(d, "report-to", CSP_REPORT_GROUP);
}

/** `Reporting-Endpoints` header value pairing with `report-to`, or null when reports are off. */
export function reportingEndpointsHeader(config: SecurityConfig): string | null {
  return config.cspReportUrl ? `${CSP_REPORT_GROUP}="${config.cspReportUrl}"` : null;
}

/** Extract the nonce from a CSP header value (mirrors what Next does on the request header). */
export function nonceFromCsp(csp: string): string | null {
  return /'nonce-([^']+)'/.exec(csp)?.[1] ?? null;
}
