import "server-only";
import { env } from "@/server/core/env";
import { logger } from "@/server/core/logger";

// Cloudflare Turnstile (§17 bot protection) for public forms such as register. In local and
// test there is no network access, so the check is skipped; elsewhere the token is verified
// with Cloudflare's siteverify API (the always-pass test secret is refused in production by
// core env).

export const TURNSTILE_FIELD = "cf-turnstile-response";

export async function verifyTurnstile(token: string | null | undefined, ip?: string | null): Promise<boolean> {
  if (env.isLocalLike) return true;
  const secret = env.TURNSTILE_SECRET_KEY;
  if (!secret) return !env.isProduction;
  if (!token) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip) body.set("remoteip", ip);
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch (error) {
    logger.warn({ err: error }, "turnstile verification unavailable");
    return false;
  }
}
