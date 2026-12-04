import "server-only";
import { db } from "@/server/db/client";
import { AppError } from "@/server/core/errors";
import type { RequestContext } from "@/server/core/context";
import { reportError, logger } from "@/server/core/logger";
import { withTransaction } from "@/server/core/tx";
import { RATE_LIMITS, rateLimit, type RateLimitPolicy } from "@/server/modules/platform";
import type { StaffMember, User } from "@/generated/prisma/client";
import { POLICY } from "./config";
import { keyedDigest } from "./crypto";
import { burnPasswordCheck, hashPassword, needsRehash, verifyPassword } from "./password";
import { isLocked, registerFailure, registerSuccess } from "./lockout";
import { issueToken } from "./tokens";
import { sendSignInAttempts } from "./emails";

// Password verification shared by the customer and staff sign-in surfaces, with the §10.5
// brute-force controls. Every failure mode returns the same generic error (§10.2).

export const GENERIC_LOGIN_ERROR = "We couldn't sign you in with those details. Please check them and try again.";

export type UserWithStaff = User & { staffMember: StaffMember | null };

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Throws RATE_LIMITED when the platform limiter refuses `key`. */
export async function enforceRateLimit(key: string, policy: RateLimitPolicy): Promise<void> {
  const result = await rateLimit(key, policy);
  if (!result.ok) {
    throw new AppError("RATE_LIMITED", "Too many attempts. Please wait a little and try again.", {
      retryAfterSeconds: result.retryAfterSeconds,
    });
  }
}

/** Like enforceRateLimit but reports instead of throwing (for always-202 endpoints). */
export async function withinRateLimit(key: string, policy: RateLimitPolicy): Promise<boolean> {
  return (await rateLimit(key, policy)).ok;
}

function failure(): AppError {
  return new AppError("UNAUTHENTICATED", GENERIC_LOGIN_ERROR);
}

/**
 * Verify email + password for the given account kind. Returns the user on success; throws a
 * generic UNAUTHENTICATED (or RATE_LIMITED for an IP over its limit) otherwise.
 */
export async function verifyCredentials(
  ctx: RequestContext,
  input: { email: string; password: string },
  kind: "CUSTOMER" | "STAFF",
): Promise<UserWithStaff> {
  const email = normaliseEmail(input.email);
  if (ctx.ipHash) await enforceRateLimit(`auth:login:ip:${ctx.ipHash}`, RATE_LIMITS.loginIp);

  const user = await db.user.findUnique({ where: { email }, include: { staffMember: true } });
  const eligible =
    user &&
    user.kind === kind &&
    user.status === "ACTIVE" &&
    user.passwordHash &&
    (kind === "CUSTOMER" || (user.staffMember?.active ?? false));
  if (!eligible || !user.passwordHash) {
    await burnPasswordCheck(input.password);
    throw failure();
  }

  const now = new Date();
  if (isLocked(user, now)) {
    // Progressive delay or soft lock in force: same answer, same work, nothing counted.
    await burnPasswordCheck(input.password);
    throw failure();
  }

  const ok = await verifyPassword(user.passwordHash, input.password);
  if (!ok) {
    await recordFailure(ctx, user, now);
    throw failure();
  }

  const success = registerSuccess();
  const rehash = needsRehash(user.passwordHash) ? await hashPassword(input.password) : null;
  if (user.failedLoginCount !== 0 || user.lockedUntil || rehash) {
    await db.user.update({
      where: { id: user.id },
      data: { ...success, ...(rehash ? { passwordHash: rehash } : {}) },
    });
  }
  return user;
}

async function recordFailure(ctx: RequestContext, user: UserWithStaff, now: Date): Promise<void> {
  // SCHEMA NOTE: User has no lastFailedLoginAt column yet; updatedAt is written by every
  // failure and serves as the time of the last failure (a profile edit in between only
  // lengthens the window). Requested as User.lastFailedLoginAt.
  const outcome = registerFailure(
    { failedLoginCount: user.failedLoginCount, lockedUntil: user.lockedUntil, lastFailedAt: user.failedLoginCount > 0 ? user.updatedAt : null },
    now,
  );
  let resetToken: string | null = null;
  await withTransaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { failedLoginCount: outcome.failedLoginCount, lockedUntil: outcome.lockedUntil },
    });
    if (outcome.softLocked && user.kind === "CUSTOMER") {
      resetToken = (await issueToken(tx, { purpose: "PASSWORD_RESET", userId: user.id, email: user.email, ttlMs: POLICY.tokens.PASSWORD_RESET })).token;
    }
  });
  if (!outcome.softLocked) return;
  logger.warn({ userKind: user.kind, ipHash: ctx.ipHash, requestId: ctx.requestId }, "sign-in soft lock after repeated failures");
  if (user.kind === "STAFF") {
    // §10.5.4: staff thresholds raise a security alert to the OWNER (Sentry).
    reportError(new Error("Staff sign-in soft lock: repeated failed attempts"), {
      security: true,
      staffUserId: user.id,
      ipHash: ctx.ipHash,
      requestId: ctx.requestId,
    });
    await sendSignInAttempts(user.email, null);
  } else {
    await sendSignInAttempts(user.email, resetToken);
  }
}

/** Rate-limit key for an email address without putting the address in the limiter store. */
export function emailKey(email: string): string {
  return keyedDigest("email", normaliseEmail(email));
}
