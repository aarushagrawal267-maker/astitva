import "server-only";
import { env } from "@/server/core/env";
import { AppError } from "@/server/core/errors";

// Request guards shared by the media route handlers.

/**
 * CSRF guard for cookie-authenticated, state-changing Route Handlers (§10.6, §17.2): the
 * request's Origin must be our own origin, or the browser must say the request is
 * same-origin through Sec-Fetch-Site. A request with neither is refused.
 */
export function assertSameOrigin(request: Request): void {
  const allowed = new Set([new URL(env.APP_URL).origin, new URL(request.url).origin]);
  const origin = request.headers.get("origin");
  if (origin !== null) {
    if (origin !== "null" && allowed.has(origin)) return;
    throw new AppError("FORBIDDEN", "Cross-origin request refused.");
  }
  if (request.headers.get("sec-fetch-site") === "same-origin") return;
  throw new AppError("FORBIDDEN", "Cross-origin request refused.");
}
