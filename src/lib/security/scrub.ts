/**
 * PII and secret scrubbing for Sentry events and breadcrumbs (§17.2 "Logging without PII or
 * secrets": "Sentry scrubbing on, default PII off"; §8 P1/P2/P3 classes). Runs in the browser and
 * on the server, so it has no imports and stays small.
 *
 * Removes: cookies and auth headers; user identity beyond an opaque id; email addresses, bearer
 * tokens, JWTs, long hex/base64 secrets and phone numbers in free text; sensitive query parameters
 * (token, code, key, signature, email, …) in URLs; values under sensitive keys anywhere.
 */

export const FILTERED = "[Filtered]";

// Matched against the lower-cased key with separators removed ("api_key" -> "apikey").
const SENSITIVE_KEY_PATTERNS: readonly RegExp[] = [
  /passw(or)?d|passcode/,
  /secret/,
  /token/,
  /^otp|totp/,
  /recoverycode/,
  /apikey/,
  /^auth$|authorization/,
  /cookie/,
  /session/,
  /signature/,
  /privatekey/,
  /^code$/,
  /bank/,
  /accountnumber/,
  /ifsc|iban|swift/,
  /^upi|vpa/,
  /kyc|aadhaar|passport|gstin|taxid|^pan(number)?$/,
  /phone|mobile/,
  /email/,
  /address|street|postal|pincode|^zip/,
  /cardnumber|^card$|cvv|cvc/,
  /^ip$|ipaddress/,
];

const SENSITIVE_QUERY_PARAMS = new Set([
  "token",
  "code",
  "key",
  "secret",
  "signature",
  "sig",
  "email",
  "password",
  "otp",
  "session",
  "state",
  "x-amz-signature",
  "x-amz-credential",
  "sentry_key",
]);

const TEXT_PATTERNS: ReadonlyArray<[RegExp, string]> = [
  // Email addresses.
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]"],
  // Authorization header values.
  [/\b(Bearer|Basic|Token)\s+[A-Za-z0-9._~+/=-]{8,}/gi, "$1 [Filtered]"],
  // JWTs.
  [/\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}/g, "[jwt]"],
  // Long hex or base64url strings: session tokens, reset tokens, hashes of secrets.
  [/\b[A-Fa-f0-9]{32,}\b/g, "[hex]"],
  [/\b[A-Za-z0-9_-]{40,}={0,2}/g, "[token]"],
  // Phone numbers (international or Indian 10-digit mobiles).
  [/\+\d[\d\s-]{8,}\d/g, "[phone]"],
  [/\b[6-9]\d{9}\b/g, "[phone]"],
];

export function scrubText(text: string): string {
  let out = text;
  for (const [re, replacement] of TEXT_PATTERNS) out = out.replace(re, replacement);
  return out;
}

/** Filters sensitive query parameters, then scrubs the rest of the URL text. */
export function scrubUrl(input: string): string {
  // Fragments can carry tokens (OAuth-style); drop them.
  const hashAt = input.indexOf("#");
  const url = hashAt === -1 ? input : input.slice(0, hashAt);
  const q = url.indexOf("?");
  if (q === -1) return scrubText(url);
  const base = url.slice(0, q);
  const query = url.slice(q + 1);
  const params = query
    .split("&")
    .filter(Boolean)
    .map((pair) => {
      const eq = pair.indexOf("=");
      const name = eq === -1 ? pair : pair.slice(0, eq);
      let decoded = name;
      try {
        decoded = decodeURIComponent(name);
      } catch {
        // keep raw name
      }
      return SENSITIVE_QUERY_PARAMS.has(decoded.toLowerCase()) || isSensitiveKey(decoded)
        ? `${name}=${encodeURIComponent(FILTERED)}`
        : pair;
    });
  return `${scrubText(base)}?${scrubText(params.join("&"))}`;
}

export function isSensitiveKey(key: string): boolean {
  const k = key.toLowerCase().replace(/[^a-z0-9]/g, "");
  return SENSITIVE_KEY_PATTERNS.some((re) => re.test(k));
}

/** Deep-scrubs JSON-like data: sensitive keys are replaced, strings are pattern-scrubbed. */
export function scrubValue(value: unknown, depth = 0): unknown {
  if (depth > 8) return "[Truncated]";
  if (typeof value === "string") return scrubText(value);
  if (Array.isArray(value)) return value.map((v) => scrubValue(v, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = isSensitiveKey(k) ? FILTERED : scrubValue(v, depth + 1);
    }
    return out;
  }
  return value;
}

/** Minimal structural view of the Sentry event fields we touch (keeps this file import-free). */
export type ScrubbableEvent = {
  message?: string;
  user?: { id?: string | number; [key: string]: unknown };
  request?: {
    url?: string;
    query_string?: unknown;
    cookies?: unknown;
    headers?: Record<string, string>;
    data?: unknown;
    env?: unknown;
  };
  exception?: { values?: Array<{ value?: string }> };
  breadcrumbs?: Array<ScrubbableBreadcrumb>;
  extra?: Record<string, unknown>;
  contexts?: Record<string, unknown>;
  tags?: Record<string, unknown>;
};

export type ScrubbableBreadcrumb = { message?: string; data?: Record<string, unknown> };

const KEEP_HEADERS = new Set(["user-agent", "accept", "accept-language", "content-type", "referer", "x-request-id"]);

export function scrubEvent<E extends ScrubbableEvent>(event: E): E {
  if (event.message) event.message = scrubText(event.message);
  // Only an opaque id survives (no email, username or IP; sendDefaultPii is off as well).
  if (event.user) event.user = event.user.id !== undefined ? { id: event.user.id } : {};
  if (event.request) {
    const r = event.request;
    delete r.cookies;
    delete r.data;
    delete r.env;
    if (r.url) r.url = scrubUrl(r.url);
    if (r.query_string !== undefined) r.query_string = FILTERED;
    if (r.headers) {
      const kept: Record<string, string> = {};
      for (const [k, v] of Object.entries(r.headers)) {
        if (KEEP_HEADERS.has(k.toLowerCase())) kept[k] = k.toLowerCase() === "referer" ? scrubUrl(v) : scrubText(v);
      }
      r.headers = kept;
    }
  }
  for (const ex of event.exception?.values ?? []) if (ex.value) ex.value = scrubText(ex.value);
  if (event.breadcrumbs) event.breadcrumbs = event.breadcrumbs.map(scrubBreadcrumb);
  if (event.extra) event.extra = scrubValue(event.extra) as Record<string, unknown>;
  if (event.contexts) event.contexts = scrubValue(event.contexts) as Record<string, unknown>;
  if (event.tags) event.tags = scrubValue(event.tags) as Record<string, unknown>;
  return event;
}

export function scrubBreadcrumb<B extends ScrubbableBreadcrumb>(crumb: B): B {
  if (crumb.message) crumb.message = scrubText(crumb.message);
  if (crumb.data) {
    const data: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(crumb.data)) {
      if (k === "url" || k === "from" || k === "to") data[k] = typeof v === "string" ? scrubUrl(v) : v;
      else data[k] = isSensitiveKey(k) ? FILTERED : scrubValue(v);
    }
    crumb.data = data;
  }
  return crumb;
}
