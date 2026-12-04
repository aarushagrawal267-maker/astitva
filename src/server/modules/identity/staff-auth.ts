import "server-only";
import { db } from "@/server/db/client";
import { AppError } from "@/server/core/errors";
import type { RequestContext } from "@/server/core/context";
import { withTransaction, type Tx } from "@/server/core/tx";
import { RATE_LIMITS, recordAudit } from "@/server/modules/platform";
import type { Session, TwoFactorCredential } from "@/generated/prisma/client";
import { POLICY } from "./config";
import { decryptSecret, encryptSecret } from "./crypto";
import { enforceRateLimit, verifyCredentials } from "./credentials";
import { createSession, findLiveSession, revokeSessionByToken, rotateSession, type IssuedSession } from "./sessions";
import { checkTotp, hashRecoveryCode, looksLikeRecoveryCode, newRecoveryCodes, newTotpSecret, totpQrSvg, totpUri } from "./totp";
import { requireStaff, requireStepUp } from "./authorize";

// Staff sign-in (§10.4): password, then a mandatory TOTP (enrolment at first login), on the
// staff surface with its own cookie. The password step creates a *pending* STAFF session
// (twoFactorAt null, 10 minutes) which carries no permissions; completing TOTP rotates it into
// a full session (new token, §10.3).

export type TotpEnrollment = { otpauthUri: string; qrSvg: string; secretBase32: string };

export type StaffPasswordResult =
  | { step: "totp"; pending: IssuedSession }
  | { step: "enroll"; pending: IssuedSession; enrollment: TotpEnrollment };

export const GENERIC_CODE_ERROR = "That code didn't work. Please check your authenticator app and try again.";

function aad(userId: string): string {
  return `totp:${userId}`;
}

async function credentialFor(userId: string): Promise<TwoFactorCredential | null> {
  return db.twoFactorCredential.findUnique({ where: { userId_type: { userId, type: "TOTP" } } });
}

/** Step 1: email + password. Returns the pending session and whether TOTP or enrolment is next. */
export async function loginStaff(
  ctx: RequestContext,
  input: { email: string; password: string; currentToken?: string | null },
): Promise<StaffPasswordResult> {
  const user = await verifyCredentials(ctx, input, "STAFF");
  const pending = await withTransaction(async (tx) => {
    if (input.currentToken) await revokeSessionByToken(tx, input.currentToken);
    return createSession(tx, {
      kind: "STAFF",
      userId: user.id,
      ipHash: ctx.ipHash,
      userAgent: ctx.userAgent,
      lifetimeMs: POLICY.staffPendingMs,
      twoFactorAt: null,
    });
  });
  const credential = await credentialFor(user.id);
  if (credential?.confirmedAt) return { step: "totp", pending };
  const enrollment = await startEnrollment(user.id, user.email);
  return { step: "enroll", pending, enrollment };
}

/** Load the pending (password-only) staff session behind a cookie token. */
async function pendingSession(token: string | null): Promise<Session & { userId: string; email: string }> {
  if (!token) throw new AppError("UNAUTHENTICATED", "Your sign-in has expired. Please start again.");
  const session = await findLiveSession(token, "STAFF");
  if (!session?.user || !session.userId || session.twoFactorAt) {
    throw new AppError("UNAUTHENTICATED", "Your sign-in has expired. Please start again.");
  }
  const staff = session.user.staffMember;
  if (session.user.kind !== "STAFF" || session.user.status !== "ACTIVE" || !staff?.active) {
    throw new AppError("UNAUTHENTICATED", "Your sign-in has expired. Please start again.");
  }
  return { ...session, userId: session.userId, email: session.user.email };
}

/** Create (or replace an unconfirmed) TOTP credential and return what the enrolment screen shows. */
async function startEnrollment(userId: string, email: string): Promise<TotpEnrollment> {
  const secretBase32 = newTotpSecret();
  const secretEncrypted = encryptSecret(secretBase32, aad(userId));
  const existing = await credentialFor(userId);
  if (existing?.confirmedAt) throw new AppError("CONFLICT", "An authenticator app is already set up for this account.");
  await db.twoFactorCredential.upsert({
    where: { userId_type: { userId, type: "TOTP" } },
    create: { userId, type: "TOTP", secretEncrypted },
    update: { secretEncrypted, confirmedAt: null, lastUsedStep: null, recoveryCodeHashes: [] },
  });
  const otpauthUri = totpUri(secretBase32, email);
  return { otpauthUri, qrSvg: await totpQrSvg(otpauthUri), secretBase32 };
}

/** Re-issue enrolment data for the pending session (e.g. the screen was reloaded). */
export async function enrollTotp(ctx: RequestContext, pendingToken: string | null): Promise<TotpEnrollment> {
  void ctx;
  const session = await pendingSession(pendingToken);
  return startEnrollment(session.userId, session.email);
}

async function limitCodeAttempts(sessionId: string): Promise<void> {
  await enforceRateLimit(`auth:2fa:session:${sessionId}`, RATE_LIMITS.twoFactorSession);
}

/** Verify a TOTP against a credential, enforcing replay protection, and record the step. */
async function acceptTotp(tx: Tx, credential: TwoFactorCredential, code: string): Promise<boolean> {
  const secret = decryptSecret(credential.secretEncrypted, aad(credential.userId));
  const check = await checkTotp(secret, code, { afterTimeStep: credential.lastUsedStep });
  if (!check.valid) return false;
  // Conditional write: a concurrent request that accepted the same step loses.
  const updated = await tx.twoFactorCredential.updateMany({
    where: {
      id: credential.id,
      OR: [{ lastUsedStep: null }, { lastUsedStep: { lt: check.timeStep } }],
    },
    data: { lastUsedStep: check.timeStep },
  });
  return updated.count === 1;
}

async function acceptRecoveryCode(tx: Tx, credential: TwoFactorCredential, code: string): Promise<boolean> {
  const hash = hashRecoveryCode(code);
  if (!credential.recoveryCodeHashes.includes(hash)) return false;
  const remaining = credential.recoveryCodeHashes.filter((h) => h !== hash);
  const updated = await tx.twoFactorCredential.updateMany({
    where: { id: credential.id, recoveryCodeHashes: { has: hash } },
    data: { recoveryCodeHashes: remaining },
  });
  return updated.count === 1;
}

/**
 * Step 2: TOTP (or a single-use recovery code). On success the pending session is rotated into
 * a full staff session (12 h absolute, 30 min idle) with twoFactorAt and stepUpAt set.
 */
export async function completeStaffLogin(
  ctx: RequestContext,
  input: { pendingToken: string | null; code: string },
): Promise<IssuedSession & { usedRecoveryCode: boolean; recoveryCodesLeft: number }> {
  const session = await pendingSession(input.pendingToken);
  await limitCodeAttempts(session.id);
  const credential = await credentialFor(session.userId);
  if (!credential?.confirmedAt) throw new AppError("CONFLICT", "Please set up your authenticator app first.");
  const isRecovery = looksLikeRecoveryCode(input.code) && !/^\d{6}$/.test(input.code.trim());

  return withTransaction(async (tx) => {
    const ok = isRecovery ? await acceptRecoveryCode(tx, credential, input.code) : await acceptTotp(tx, credential, input.code);
    if (!ok) throw new AppError("UNAUTHENTICATED", GENERIC_CODE_ERROR);
    const now = new Date();
    const issued = await rotateSession(
      tx,
      session,
      {
        twoFactorAt: now,
        // A fresh TOTP is a step-up; a recovery code is not.
        stepUpAt: isRecovery ? null : now,
        lifetimeMs: POLICY.staffSession.absoluteMs,
        ipHash: ctx.ipHash,
        userAgent: ctx.userAgent,
      },
      now,
    );
    const staff = await tx.staffMember.findUniqueOrThrow({ where: { userId: session.userId } });
    const recoveryCodesLeft = isRecovery ? credential.recoveryCodeHashes.length - 1 : credential.recoveryCodeHashes.length;
    await recordAudit(tx, {
      actor: { kind: "staff", userId: session.userId, staffId: staff.id, sessionId: issued.sessionId, roles: [staff.role], permissions: new Set(), stepUpAt: null },
      action: isRecovery ? "staff.login_recovery_code" : "staff.login",
      entityType: "StaffMember",
      entityId: staff.id,
      after: isRecovery ? { recoveryCodesLeft } : undefined,
      requestId: ctx.requestId,
      ipHash: ctx.ipHash,
    });
    return { ...issued, usedRecoveryCode: isRecovery, recoveryCodesLeft };
  });
}

/**
 * Confirm enrolment with the first code from the new authenticator. Marks the credential
 * confirmed, creates ten recovery codes (returned once, stored hashed) and completes sign-in.
 */
export async function confirmTotp(
  ctx: RequestContext,
  input: { pendingToken: string | null; code: string },
): Promise<IssuedSession & { recoveryCodes: string[] }> {
  const session = await pendingSession(input.pendingToken);
  await limitCodeAttempts(session.id);
  const credential = await credentialFor(session.userId);
  if (!credential) throw new AppError("CONFLICT", "Please start setting up your authenticator app again.");
  if (credential.confirmedAt) throw new AppError("CONFLICT", "An authenticator app is already set up for this account.");

  return withTransaction(async (tx) => {
    if (!(await acceptTotp(tx, credential, input.code))) throw new AppError("UNAUTHENTICATED", GENERIC_CODE_ERROR);
    const now = new Date();
    const { codes, hashes } = newRecoveryCodes();
    await tx.twoFactorCredential.update({ where: { id: credential.id }, data: { confirmedAt: now, recoveryCodeHashes: hashes } });
    const issued = await rotateSession(
      tx,
      session,
      { twoFactorAt: now, stepUpAt: now, lifetimeMs: POLICY.staffSession.absoluteMs, ipHash: ctx.ipHash, userAgent: ctx.userAgent },
      now,
    );
    const staff = await tx.staffMember.findUniqueOrThrow({ where: { userId: session.userId } });
    await recordAudit(tx, {
      actor: { kind: "staff", userId: session.userId, staffId: staff.id, sessionId: issued.sessionId, roles: [staff.role], permissions: new Set(), stepUpAt: now },
      action: "staff.2fa_enrolled",
      entityType: "StaffMember",
      entityId: staff.id,
      requestId: ctx.requestId,
      ipHash: ctx.ipHash,
    });
    return { ...issued, recoveryCodes: codes };
  });
}

/**
 * Step-up re-authentication (§10.4): a fresh TOTP sets stepUpAt on the current staff session.
 * Recovery codes are not accepted for step-up.
 */
export async function verifyStepUp(ctx: RequestContext, code: string): Promise<{ stepUpAt: Date }> {
  const actor = requireStaff(ctx);
  await limitCodeAttempts(actor.sessionId);
  const credential = await credentialFor(actor.userId);
  if (!credential?.confirmedAt) throw new AppError("CONFLICT", "No authenticator app is set up for this account.");
  return withTransaction(async (tx) => {
    if (!(await acceptTotp(tx, credential, code))) throw new AppError("UNAUTHENTICATED", GENERIC_CODE_ERROR);
    const now = new Date();
    const updated = await tx.session.updateMany({ where: { id: actor.sessionId, revokedAt: null }, data: { stepUpAt: now } });
    if (updated.count !== 1) throw new AppError("UNAUTHENTICATED", "Your session has ended. Please sign in again.");
    await recordAudit(tx, {
      actor,
      action: "staff.step_up",
      entityType: "Session",
      entityId: actor.sessionId,
      requestId: ctx.requestId,
      ipHash: ctx.ipHash,
    });
    return { stepUpAt: now };
  });
}

/** Replace the recovery codes (step-up required). Returns the new codes, shown once. */
export async function regenerateRecoveryCodes(ctx: RequestContext): Promise<string[]> {
  const actor = requireStaff(ctx);
  requireStepUp(actor);
  const { codes, hashes } = newRecoveryCodes();
  await withTransaction(async (tx) => {
    const updated = await tx.twoFactorCredential.updateMany({
      where: { userId: actor.userId, type: "TOTP", confirmedAt: { not: null } },
      data: { recoveryCodeHashes: hashes },
    });
    if (updated.count !== 1) throw new AppError("CONFLICT", "No authenticator app is set up for this account.");
    await recordAudit(tx, {
      actor,
      action: "staff.recovery_codes_regenerated",
      entityType: "StaffMember",
      entityId: actor.staffId,
      requestId: ctx.requestId,
      ipHash: ctx.ipHash,
    });
  });
  return codes;
}
