import "server-only";
import type { Ratelimit } from "@upstash/ratelimit";
import { env } from "@/server/core/env";
import { AppError } from "@/server/core/errors";
import { logger } from "@/server/core/logger";

/**
 * Sliding-window rate limits (§9.1, §10.5, §17). Upstash Redis when configured (required in
 * production), otherwise an in-memory limiter (local, test, single process only).
 *
 * Keys are chosen by the caller and should already be hashed where they carry personal data,
 * e.g. `ip:<ipHash>` or `account:<userId>`; the policy name namespaces them.
 */

export type RateLimitPolicy = {
  /** namespace, e.g. `login.account` */
  name: string;
  limit: number;
  windowSeconds: number;
};

export type RateLimitResult = { ok: boolean; retryAfterSeconds: number; remaining: number };

export interface RateLimiter {
  limit(key: string, policy: RateLimitPolicy): Promise<RateLimitResult>;
  reset(key: string, policy: RateLimitPolicy): Promise<void>;
}

const MIN = 60;
const HOUR = 3600;

/** Starting values from §9.1 (kept here until moved to Settings with the admin console). */
export const RATE_LIMITS = {
  loginAccount: { name: "login.account", limit: 5, windowSeconds: 15 * MIN },
  loginIp: { name: "login.ip", limit: 20, windowSeconds: 15 * MIN },
  registerIp: { name: "register.ip", limit: 5, windowSeconds: HOUR },
  emailRequestEmail: { name: "email_request.email", limit: 3, windowSeconds: HOUR },
  emailRequestIp: { name: "email_request.ip", limit: 10, windowSeconds: HOUR },
  twoFactorSession: { name: "2fa.session", limit: 5, windowSeconds: 5 * MIN },
  verifyIpMinute: { name: "verify.ip.minute", limit: 30, windowSeconds: MIN },
  verifyIpDay: { name: "verify.ip.day", limit: 300, windowSeconds: 24 * HOUR },
  formsIp: { name: "forms.ip", limit: 5, windowSeconds: HOUR },
  trackIp: { name: "track.ip", limit: 5, windowSeconds: 15 * MIN },
  checkoutSession: { name: "checkout.session", limit: 10, windowSeconds: 10 * MIN },
  searchIp: { name: "search.ip", limit: 60, windowSeconds: MIN },
  manifestIp: { name: "manifest.ip", limit: 120, windowSeconds: MIN },
  previewToken: { name: "preview.token", limit: 30, windowSeconds: MIN },
  adminApiStaff: { name: "admin_api.staff", limit: 600, windowSeconds: MIN },
} as const satisfies Record<string, RateLimitPolicy>;

function validate(policy: RateLimitPolicy): void {
  if (!Number.isInteger(policy.limit) || policy.limit < 1) throw new Error(`Invalid rate limit for ${policy.name}`);
  if (!(policy.windowSeconds > 0)) throw new Error(`Invalid window for ${policy.name}`);
}

// ── In-memory adapter (sliding log) ────────────────────────────────────────────────────────

export function createMemoryRateLimiter(now: () => number = Date.now): RateLimiter {
  const hits = new Map<string, number[]>();
  let calls = 0;

  const sweep = (t: number) => {
    // Occasionally drop keys whose hits are all older than a day.
    for (const [k, list] of hits) if ((list.at(-1) ?? 0) < t - 24 * HOUR * 1000) hits.delete(k);
  };

  return {
    async limit(key, policy) {
      validate(policy);
      const t = now();
      if (++calls % 1000 === 0) sweep(t);
      const id = `${policy.name}:${key}`;
      const windowMs = policy.windowSeconds * 1000;
      const list = (hits.get(id) ?? []).filter((ts) => ts > t - windowMs);
      if (list.length >= policy.limit) {
        hits.set(id, list);
        const oldest = list[list.length - policy.limit] ?? t;
        return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - t) / 1000)), remaining: 0 };
      }
      list.push(t);
      hits.set(id, list);
      return { ok: true, retryAfterSeconds: 0, remaining: policy.limit - list.length };
    },
    async reset(key, policy) {
      hits.delete(`${policy.name}:${key}`);
    },
  };
}

// ── Upstash adapter ────────────────────────────────────────────────────────────────────────

export function createUpstashRateLimiter(config: { url: string; token: string }): RateLimiter {
  type UpstashLimiter = Ratelimit;
  const limiters = new Map<string, Promise<UpstashLimiter>>();

  const limiterFor = (policy: RateLimitPolicy): Promise<UpstashLimiter> => {
    const cacheKey = `${policy.name}:${policy.limit}:${policy.windowSeconds}`;
    let limiter = limiters.get(cacheKey);
    if (!limiter) {
      limiter = (async () => {
        const [{ Ratelimit }, { Redis }] = await Promise.all([import("@upstash/ratelimit"), import("@upstash/redis")]);
        return new Ratelimit({
          redis: new Redis({ url: config.url, token: config.token }),
          limiter: Ratelimit.slidingWindow(policy.limit, `${policy.windowSeconds} s`),
          prefix: `astitva:rl:${policy.name}`,
          timeout: 1000,
          analytics: false,
        });
      })();
      limiters.set(cacheKey, limiter);
    }
    return limiter;
  };

  return {
    async limit(key, policy) {
      validate(policy);
      try {
        const result = await (await limiterFor(policy)).limit(key);
        const retryAfterSeconds = result.success ? 0 : Math.max(1, Math.ceil((result.reset - Date.now()) / 1000));
        return { ok: result.success, retryAfterSeconds, remaining: Math.max(0, result.remaining) };
      } catch (error) {
        // Fail open: an unreachable limiter must not take the site down. Login also has the
        // per-account soft lock (§10.5) in the database, which does not depend on Redis.
        logger.error({ err: error, policy: policy.name }, "rate limiter unavailable; allowing request");
        return { ok: true, retryAfterSeconds: 0, remaining: 0 };
      }
    },
    async reset(key, policy) {
      try {
        await (await limiterFor(policy)).resetUsedTokens(key);
      } catch (error) {
        logger.error({ err: error, policy: policy.name }, "rate limiter reset failed");
      }
    },
  };
}

// ── Public API ─────────────────────────────────────────────────────────────────────────────

let active: RateLimiter | null = null;

function limiter(): RateLimiter {
  if (!active) {
    active =
      env.rateLimitDriver === "upstash" && env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
        ? createUpstashRateLimiter({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN })
        : createMemoryRateLimiter();
  }
  return active;
}

/** Count one hit against `key` under `policy`. `ok: false` means refuse (429 with Retry-After). */
export async function rateLimit(key: string, policy: RateLimitPolicy): Promise<RateLimitResult> {
  return limiter().limit(key, policy);
}

/** Clear the hits for `key` (e.g. after a successful login). */
export async function resetRateLimit(key: string, policy: RateLimitPolicy): Promise<void> {
  return limiter().reset(key, policy);
}

/** Test helper: swap the process-wide limiter (pass null to restore the configured one). */
export function setRateLimiterForTesting(next: RateLimiter | null): void {
  active = next;
}

/** `rateLimit`, throwing AppError RATE_LIMITED (with `retryAfterSeconds`) when refused. */
export async function enforceRateLimit(key: string, policy: RateLimitPolicy): Promise<void> {
  const result = await rateLimit(key, policy);
  if (!result.ok) {
    throw new AppError("RATE_LIMITED", "Too many attempts. Please wait and try again.", {
      retryAfterSeconds: result.retryAfterSeconds,
    });
  }
}
