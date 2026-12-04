import "server-only";
import { createHash } from "node:crypto";
import { env, type Env } from "@/server/core/env";

// Identity configuration: secrets (validated by core env, which fails fast outside local/test
// when they are missing) and the fixed policy numbers of §10.

export type AppEnv = Env["APP_ENV"];

export function appEnv(): AppEnv {
  return env.APP_ENV;
}

let sessionKey: Buffer | null = null;
let totpKey: Buffer | null = null;

/** HMAC key for IP hashing and other keyed digests (core env: dev default only in local/test). */
export function sessionSecret(): Buffer {
  sessionKey ??= Buffer.from(env.SESSION_SECRET, "base64");
  return sessionKey;
}

/** AES-256-GCM key for TOTP secrets at rest (§10.4, §17). 32 bytes derived from the env value. */
export function totpEncryptionKey(): Buffer {
  totpKey ??= createHash("sha256").update(Buffer.from(env.TOTP_ENCRYPTION_KEY, "base64")).digest();
  return totpKey;
}

export function appUrl(): URL {
  return new URL(env.APP_URL);
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Fixed policy of §10.2–§10.5 and §9.1. Values in milliseconds unless stated. */
export const POLICY = {
  customerSession: { idleMs: 30 * DAY, absoluteMs: 90 * DAY },
  staffSession: { idleMs: 30 * MINUTE, absoluteMs: 12 * HOUR },
  /** A staff session waiting for its TOTP (password step done). */
  staffPendingMs: 10 * MINUTE,
  /** Guest ORDER_ACCESS session (§10.2). */
  guestOrderSessionMs: 2 * HOUR,
  /** lastSeenAt is written at most once every 5 minutes (§10.3). */
  lastSeenWriteIntervalMs: 5 * MINUTE,
  tokens: {
    EMAIL_VERIFY: 24 * HOUR,
    PASSWORD_RESET: 30 * MINUTE,
    MAGIC_LINK: 15 * MINUTE,
    ORDER_ACCESS: 30 * DAY,
    /** Default; Setting auth.checkoutCodeTtlMinutes overrides. */
    CHECKOUT_CODE: 10 * MINUTE,
    /** Staff invitation (set-your-password link). Not fixed by §10; 72 h like approvals. */
    STAFF_INVITE: 72 * HOUR,
  },
  checkoutCodeMaxAttempts: 5,
  password: { min: 10, max: 128 },
  lockout: {
    /** Progressive delay starts after this many consecutive failures (§10.5.2). */
    delayAfter: 3,
    delayCapMs: 30 * SECOND,
    /** Soft lock after this many failures within the window (§10.5.3). */
    softLockAfter: 10,
    windowMs: 15 * MINUTE,
    softLockMs: 15 * MINUTE,
  },
  recoveryCodeCount: 10,
} as const;
