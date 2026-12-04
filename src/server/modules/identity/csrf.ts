import "server-only";
import { AppError } from "@/server/core/errors";
import { appUrl } from "./config";

// CSRF posture (§10.6). Server Actions rely on Next.js's built-in Origin check plus SameSite
// cookies. Cookie-authenticated Route Handlers that change state call `assertSameOrigin`:
// the request must carry an Origin matching our origin, or `Sec-Fetch-Site: same-origin`.
// Webhooks and internal endpoints never read cookies and do not use this.

function allowedOrigins(requestUrl?: string): Set<string> {
  const origins = new Set<string>([appUrl().origin]);
  if (requestUrl) {
    try {
      origins.add(new URL(requestUrl).origin);
    } catch {
      // ignore malformed request URLs
    }
  }
  return origins;
}

/** True when the request is a same-origin browser request (pure; exported for tests). */
export function isSameOriginRequest(headers: Headers, requestUrl?: string): boolean {
  const origin = headers.get("origin");
  if (origin && origin !== "null") return allowedOrigins(requestUrl).has(origin);
  return headers.get("sec-fetch-site") === "same-origin";
}

/** Throw FORBIDDEN unless a mutating, cookie-authenticated request is same-origin. */
export function assertSameOrigin(request: Request): void {
  if (!isSameOriginRequest(request.headers, request.url)) {
    throw new AppError("FORBIDDEN", "Cross-site request refused.");
  }
}
