import "server-only";
import { bearerToken, safeEqual } from "@/server/core/crypto";
import { env } from "@/server/core/env";

/**
 * Cron / job-runner authentication for /api/internal/* (§9.13, §10.6): never cookies, only the
 * CRON_SECRET, as `Authorization: Bearer <secret>` (what Vercel Cron sends) or `x-cron-secret`.
 * Compared in constant time. With no CRON_SECRET configured every call is refused.
 */
export function isAuthorizedCronRequest(headers: Headers, secret: string | undefined = env.CRON_SECRET): boolean {
  if (!secret) return false;
  const presented = bearerToken(headers) ?? headers.get("x-cron-secret");
  if (!presented) return false;
  return safeEqual(presented, secret);
}

/** The response for anything unsigned: a bare 404, so internal endpoints are not discoverable. */
export function notFound(): Response {
  return new Response("Not Found", { status: 404, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });
}
