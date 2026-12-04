import "server-only";
import { z } from "zod";
import { db } from "@/server/db/client";
import { AppError } from "@/server/core/errors";
import type { RequestContext } from "@/server/core/context";
import { withTransaction, type Tx } from "@/server/core/tx";
import { RATE_LIMITS, getSetting, recordAudit } from "@/server/modules/platform";
import type { ConsentPurpose, LegalDocumentKind } from "@/generated/prisma/enums";
import { POLICY } from "./config";
import { randomDigits, randomToken, sha256Hex, constantTimeEqual } from "./crypto";
import { checkNewPassword, hashPassword, PASSWORD_MESSAGES } from "./password";
import { consumeToken, issueToken, peekToken } from "./tokens";
import { createSession, revokeSessionByToken, revokeUserSessions, type IssuedSession } from "./sessions";
import { emailKey, enforceRateLimit, normaliseEmail, verifyCredentials, withinRateLimit } from "./credentials";
import {
  sendAlreadyRegistered,
  sendCheckoutCode,
  sendMagicLink,
  sendPasswordChanged,
  sendPasswordReset,
  sendVerifyEmail,
} from "./emails";

// Customer accounts (§10.2). Responses never reveal whether an account exists.

export const emailSchema = z
  .string()
  .trim()
  .min(3, "Please enter your email address.")
  .max(254, "Please enter a shorter email address.")
  .pipe(z.email("Please enter a valid email address."))
  .transform((v) => v.toLowerCase());

export const nameSchema = z.string().trim().min(1, "Please tell us your name.").max(120, "Please use at most 120 characters.");

export const registerSchema = z.strictObject({
  email: emailSchema,
  password: z.string().max(1024),
  name: nameSchema,
  marketingConsent: z.boolean().default(false),
});
export type RegisterInput = z.input<typeof registerSchema>;

function validation(field: string, message: string): AppError {
  return new AppError("VALIDATION", message, { fieldErrors: [{ field, code: "INVALID", message }] });
}

async function assertNewPassword(password: string, email?: string): Promise<void> {
  const problem = await checkNewPassword(password, email);
  if (problem) throw validation("password", PASSWORD_MESSAGES[problem]);
}

const CONSENT_DOCS: Partial<Record<ConsentPurpose, LegalDocumentKind>> = {
  TERMS: "TERMS",
  TERMS_OF_SALE: "TERMS_OF_SALE",
  PRIVACY_NOTICE: "PRIVACY",
};

/** The published LegalDocument version currently in force for a kind, if any (§8.3). */
async function currentLegalDocumentId(tx: Tx, kind: LegalDocumentKind, now: Date): Promise<string | null> {
  const doc = await tx.legalDocument.findFirst({
    where: { kind, publishedById: { not: null }, OR: [{ effectiveAt: null }, { effectiveAt: { lte: now } }] },
    orderBy: { version: "desc" },
    select: { id: true },
  });
  return doc?.id ?? null;
}

/** Append consent rows (ConsentRecord is append-only; §8.3). */
export async function recordConsents(
  tx: Tx,
  ctx: RequestContext,
  input: { userId: string; purposes: { purpose: ConsentPurpose; granted: boolean }[]; source: "REGISTER" | "CHECKOUT" | "PREFERENCES" },
): Promise<void> {
  const now = new Date();
  for (const { purpose, granted } of input.purposes) {
    const docKind = CONSENT_DOCS[purpose];
    const legalDocumentId = docKind ? await currentLegalDocumentId(tx, docKind, now) : null;
    await tx.consentRecord.create({
      data: {
        userId: input.userId,
        purpose,
        granted,
        legalDocumentId,
        source: input.source,
        ipHash: ctx.ipHash,
        userAgent: ctx.userAgent,
      },
    });
  }
}

/**
 * Create a customer account and send the EMAIL_VERIFY link (24 h, single use). An existing
 * email gets a "you already have an account" email instead; the caller sees the same result.
 */
export async function registerCustomer(ctx: RequestContext, raw: RegisterInput): Promise<{ accepted: true }> {
  const input = registerSchema.parse(raw);
  if (ctx.ipHash) await enforceRateLimit(`auth:register:ip:${ctx.ipHash}`, RATE_LIMITS.registerIp);
  await assertNewPassword(input.password, input.email);

  const existing = await db.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (existing) {
    if (await withinRateLimit(`auth:email:${emailKey(input.email)}`, RATE_LIMITS.emailRequestEmail)) {
      await sendAlreadyRegistered(input.email);
    }
    return { accepted: true };
  }

  const passwordHash = await hashPassword(input.password);
  let verifyToken: string | null = null;
  try {
    verifyToken = await withTransaction(async (tx) => {
      const user = await tx.user.create({
        data: { kind: "CUSTOMER", email: input.email, name: input.name, passwordHash },
        select: { id: true },
      });
      await recordConsents(tx, ctx, {
        userId: user.id,
        source: "REGISTER",
        purposes: [
          { purpose: "TERMS", granted: true },
          { purpose: "PRIVACY_NOTICE", granted: true },
          { purpose: "MARKETING_EMAIL", granted: input.marketingConsent },
        ],
      });
      const issued = await issueToken(tx, {
        purpose: "EMAIL_VERIFY",
        userId: user.id,
        email: input.email,
        ttlMs: POLICY.tokens.EMAIL_VERIFY,
      });
      return issued.token;
    });
  } catch (error) {
    // A concurrent registration of the same email: treat exactly like an existing account.
    if (isUniqueViolation(error)) {
      await sendAlreadyRegistered(input.email);
      return { accepted: true };
    }
    throw error;
  }
  await sendVerifyEmail(input.email, verifyToken);
  return { accepted: true };
}

/** Send a fresh verification link to a signed-in, unverified customer. */
export async function resendVerificationEmail(ctx: RequestContext): Promise<void> {
  if (ctx.actor.kind !== "customer") throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
  const user = await db.user.findUnique({ where: { id: ctx.actor.userId } });
  if (!user || user.emailVerifiedAt) return;
  if (!(await withinRateLimit(`auth:email:${emailKey(user.email)}`, RATE_LIMITS.emailRequestEmail))) {
    throw new AppError("RATE_LIMITED", "We've sent a few emails already. Please check your inbox or try again later.");
  }
  const { token } = await withTransaction((tx) =>
    issueToken(tx, { purpose: "EMAIL_VERIFY", userId: user.id, email: user.email, ttlMs: POLICY.tokens.EMAIL_VERIFY }),
  );
  await sendVerifyEmail(user.email, token);
}

/**
 * Consume an EMAIL_VERIFY token (POST only, §9.2) and sign the customer in.
 * Returns null when the link is invalid, used or expired.
 */
export async function verifyEmail(ctx: RequestContext, token: string): Promise<IssuedSession | null> {
  return withTransaction(async (tx) => {
    const row = await consumeToken(tx, "EMAIL_VERIFY", token);
    if (!row?.userId) return null;
    const user = await tx.user.findUnique({ where: { id: row.userId } });
    if (!user || user.kind !== "CUSTOMER" || user.status !== "ACTIVE") return null;
    // The token was issued for the address it was sent to; a later email change voids it.
    if (row.email && normaliseEmail(row.email) !== normaliseEmail(user.email)) return null;
    if (!user.emailVerifiedAt) {
      await tx.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
    }
    return createSession(tx, { kind: "CUSTOMER", userId: user.id, ipHash: ctx.ipHash, userAgent: ctx.userAgent });
  });
}

/**
 * Customer password sign-in. STAFF users are refused with the generic error (they sign in at
 * /admin/login only, §9.2). The current customer session, if any, is replaced (rotation).
 */
export async function loginCustomer(
  ctx: RequestContext,
  input: { email: string; password: string; currentToken?: string | null },
): Promise<IssuedSession> {
  const user = await verifyCredentials(ctx, input, "CUSTOMER");
  return withTransaction(async (tx) => {
    if (input.currentToken) await revokeSessionByToken(tx, input.currentToken);
    return createSession(tx, { kind: "CUSTOMER", userId: user.id, ipHash: ctx.ipHash, userAgent: ctx.userAgent });
  });
}

/** End the session behind a raw cookie token (customer or staff). */
export async function logout(token: string | null): Promise<void> {
  if (!token) return;
  await withTransaction(async (tx) => {
    await revokeSessionByToken(tx, token);
  });
}

/** "Sign out everywhere" (§10.3). Returns how many sessions were revoked. */
export async function logoutEverywhere(ctx: RequestContext): Promise<number> {
  const actor = ctx.actor;
  if (actor.kind === "anonymous") throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
  return withTransaction(async (tx) => {
    const count = await revokeUserSessions(tx, actor.userId);
    if (actor.kind === "staff") {
      await recordAudit(tx, {
        actor,
        action: "session.revoke_all",
        entityType: "User",
        entityId: actor.userId,
        after: { revoked: count },
        requestId: ctx.requestId,
        ipHash: ctx.ipHash,
      });
    }
    return count;
  });
}

/**
 * Request a password reset. Always resolves the same way (§10.2); an email is sent only when
 * an active account exists and the per-email and per-IP limits allow it.
 */
export async function requestPasswordReset(ctx: RequestContext, rawEmail: string): Promise<void> {
  const parsed = emailSchema.safeParse(rawEmail);
  if (!parsed.success) throw validation("email", "Please enter a valid email address.");
  const email = parsed.data;
  if (ctx.ipHash && !(await withinRateLimit(`auth:email-ip:${ctx.ipHash}`, RATE_LIMITS.emailRequestIp))) return;
  if (!(await withinRateLimit(`auth:email:${emailKey(email)}`, RATE_LIMITS.emailRequestEmail))) return;
  const user = await db.user.findUnique({ where: { email }, select: { id: true, email: true, status: true } });
  if (!user || user.status !== "ACTIVE") return;
  const { token } = await withTransaction((tx) =>
    issueToken(tx, { purpose: "PASSWORD_RESET", userId: user.id, email: user.email, ttlMs: POLICY.tokens.PASSWORD_RESET }),
  );
  await sendPasswordReset(user.email, token);
}

/** Is a reset link still usable? (For the reset page's expired-link state; does not consume.) */
export async function isPasswordResetTokenValid(token: string): Promise<boolean> {
  return (await peekToken("PASSWORD_RESET", token)) !== null;
}

/**
 * Set a new password from a PASSWORD_RESET token (also used by staff invitations). The
 * password is checked before the token is consumed, so a rejected password can be retried with
 * the same link. On success every session is revoked and a "password changed" email is sent.
 * Throws VALIDATION for a bad password and NOT_FOUND for an invalid link.
 */
export async function resetPassword(ctx: RequestContext, input: { token: string; password: string }): Promise<void> {
  const peek = await peekToken("PASSWORD_RESET", input.token);
  if (!peek?.userId) throw invalidLink();
  const target = await db.user.findUnique({ where: { id: peek.userId }, select: { email: true } });
  if (!target) throw invalidLink();
  await assertNewPassword(input.password, target.email);
  const passwordHash = await hashPassword(input.password);

  const email = await withTransaction(async (tx) => {
    const row = await consumeToken(tx, "PASSWORD_RESET", input.token);
    if (!row?.userId) throw invalidLink();
    const user = await tx.user.findUnique({ where: { id: row.userId }, include: { staffMember: true } });
    if (!user || user.status === "ANONYMISED") throw invalidLink();
    const now = new Date();
    await tx.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        failedLoginCount: 0,
        lockedUntil: null,
        // Following the emailed link proves control of the address.
        ...(user.emailVerifiedAt ? {} : { emailVerifiedAt: now }),
      },
    });
    await revokeUserSessions(tx, user.id, { now });
    // Other outstanding reset links stop working too.
    await tx.authToken.updateMany({
      where: { userId: user.id, purpose: { in: ["PASSWORD_RESET", "MAGIC_LINK"] }, consumedAt: null, revokedAt: null },
      data: { revokedAt: now },
    });
    if (user.kind === "STAFF" && user.staffMember) {
      await recordAudit(tx, {
        actor: { kind: "anonymous" },
        action: "staff.password_set",
        entityType: "StaffMember",
        entityId: user.staffMember.id,
        requestId: ctx.requestId,
        ipHash: ctx.ipHash,
      });
    }
    return user.email;
  });
  await sendPasswordChanged(email);
}

function invalidLink(): AppError {
  return new AppError("NOT_FOUND", "This link has expired or has already been used. Please ask for a new one.");
}

// ── Magic link (optional, customers only; §10.2) ─────────────────────────────

/**
 * Request a MAGIC_LINK. Returns a browser nonce that the caller stores in a cookie: the token
 * is bound to it (its hash covers token + nonce), so the link works only in this browser.
 * The nonce is returned whether or not an email was sent (no enumeration).
 */
export async function requestMagicLink(ctx: RequestContext, rawEmail: string): Promise<{ nonce: string; expiresAt: Date }> {
  const email = emailSchema.parse(rawEmail);
  const nonce = randomToken();
  const expiresAt = new Date(Date.now() + POLICY.tokens.MAGIC_LINK);
  if (ctx.ipHash && !(await withinRateLimit(`auth:email-ip:${ctx.ipHash}`, RATE_LIMITS.emailRequestIp))) return { nonce, expiresAt };
  if (!(await withinRateLimit(`auth:email:${emailKey(email)}`, RATE_LIMITS.emailRequestEmail))) return { nonce, expiresAt };
  const user = await db.user.findUnique({ where: { email }, select: { id: true, kind: true, status: true, email: true } });
  // Staff never receive magic links (§9.2): same response as an unknown account.
  if (!user || user.kind !== "CUSTOMER" || user.status !== "ACTIVE") return { nonce, expiresAt };
  const { token } = await withTransaction((tx) =>
    issueToken(tx, { purpose: "MAGIC_LINK", userId: user.id, email: user.email, ttlMs: POLICY.tokens.MAGIC_LINK, binding: nonce }),
  );
  await sendMagicLink(user.email, token);
  return { nonce, expiresAt };
}

/** Consume a MAGIC_LINK with the browser nonce. Null when invalid, expired or another browser. */
export async function consumeMagicLink(
  ctx: RequestContext,
  input: { token: string; nonce: string | null; currentToken?: string | null },
): Promise<IssuedSession | null> {
  if (!input.nonce) return null;
  const nonce = input.nonce;
  return withTransaction(async (tx) => {
    const row = await consumeToken(tx, "MAGIC_LINK", input.token, nonce);
    if (!row?.userId) return null;
    const user = await tx.user.findUnique({ where: { id: row.userId } });
    if (!user || user.kind !== "CUSTOMER" || user.status !== "ACTIVE") return null;
    if (!user.emailVerifiedAt) await tx.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
    if (input.currentToken) await revokeSessionByToken(tx, input.currentToken);
    return createSession(tx, { kind: "CUSTOMER", userId: user.id, ipHash: ctx.ipHash, userAgent: ctx.userAgent });
  });
}

// ── In-checkout email code (CHECKOUT_CODE, §3.17.1, §8.3) ────────────────────

async function checkoutCodePolicy(): Promise<{ ttlMs: number; maxAttempts: number }> {
  const [ttlMinutes, maxAttempts] = await Promise.all([
    getSetting<number>("auth.checkoutCodeTtlMinutes"),
    getSetting<number>("auth.checkoutCodeMaxAttempts"),
  ]);
  return { ttlMs: ttlMinutes * 60_000, maxAttempts };
}

function checkoutCodeHash(tokenId: string, code: string): string {
  return sha256Hex(`checkout-code:${tokenId}:${code}`);
}

/** Email a 6-digit sign-in code to an existing customer. Always resolves the same way. */
export async function requestCheckoutCode(ctx: RequestContext, rawEmail: string): Promise<void> {
  const email = emailSchema.parse(rawEmail);
  if (ctx.ipHash && !(await withinRateLimit(`auth:email-ip:${ctx.ipHash}`, RATE_LIMITS.emailRequestIp))) return;
  if (!(await withinRateLimit(`auth:email:${emailKey(email)}`, RATE_LIMITS.emailRequestEmail))) return;
  const user = await db.user.findUnique({ where: { email }, select: { id: true, kind: true, status: true, email: true } });
  if (!user || user.kind !== "CUSTOMER" || user.status !== "ACTIVE") return;
  const policy = await checkoutCodePolicy();
  const code = randomDigits(6);
  await withTransaction(async (tx) => {
    const now = new Date();
    await tx.authToken.updateMany({
      where: { userId: user.id, purpose: "CHECKOUT_CODE", consumedAt: null, revokedAt: null },
      data: { revokedAt: now },
    });
    // The hash covers the row id, so equal codes for different people never collide.
    const row = await tx.authToken.create({
      data: {
        purpose: "CHECKOUT_CODE",
        tokenHash: `pending:${randomToken()}`,
        userId: user.id,
        email: user.email,
        expiresAt: new Date(now.getTime() + policy.ttlMs),
      },
      select: { id: true },
    });
    await tx.authToken.update({ where: { id: row.id }, data: { tokenHash: checkoutCodeHash(row.id, code) } });
  });
  await sendCheckoutCode(user.email, code);
}

/**
 * Verify a checkout code and sign the customer in. Each wrong guess counts against the code;
 * at the limit the code is dead (§8.3). Returns null on any failure (generic).
 */
export async function verifyCheckoutCode(
  ctx: RequestContext,
  input: { email: string; code: string; currentToken?: string | null },
): Promise<IssuedSession | null> {
  const email = emailSchema.parse(input.email);
  const code = input.code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(code)) return null;
  const policy = await checkoutCodePolicy();
  return withTransaction(async (tx) => {
    const now = new Date();
    const row = await tx.authToken.findFirst({
      where: { purpose: "CHECKOUT_CODE", email, consumedAt: null, revokedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: "desc" },
    });
    if (!row?.userId || row.attempts >= policy.maxAttempts) return null;
    if (!constantTimeEqual(row.tokenHash, checkoutCodeHash(row.id, code))) {
      const attempts = row.attempts + 1;
      await tx.authToken.update({
        where: { id: row.id },
        data: { attempts, ...(attempts >= policy.maxAttempts ? { revokedAt: now } : {}) },
      });
      return null;
    }
    const consumed = await tx.authToken.updateMany({ where: { id: row.id, consumedAt: null }, data: { consumedAt: now } });
    if (consumed.count !== 1) return null;
    const user = await tx.user.findUnique({ where: { id: row.userId } });
    if (!user || user.kind !== "CUSTOMER" || user.status !== "ACTIVE") return null;
    if (!user.emailVerifiedAt) await tx.user.update({ where: { id: user.id }, data: { emailVerifiedAt: now } });
    if (input.currentToken) await revokeSessionByToken(tx, input.currentToken);
    return createSession(tx, { kind: "CUSTOMER", userId: user.id, ipHash: ctx.ipHash, userAgent: ctx.userAgent });
  });
}

// ── Guest order access (ORDER_ACCESS, §10.2) ─────────────────────────────────

/**
 * Issue an ORDER_ACCESS link token for one order (valid 30 days; commerce embeds it in the
 * confirmation and status emails as `/orders/access?token=`). Runs in the caller's transaction.
 */
export async function issueOrderAccessToken(tx: Tx, input: { orderId: string; email: string }): Promise<{ token: string; expiresAt: Date }> {
  const { token, expiresAt } = await issueToken(tx, {
    purpose: "ORDER_ACCESS",
    orderId: input.orderId,
    email: normaliseEmail(input.email),
    ttlMs: POLICY.tokens.ORDER_ACCESS,
    supersede: false,
  });
  return { token, expiresAt };
}

/**
 * Consume an ORDER_ACCESS token and open a guest session scoped to that order for 2 hours.
 * The caller sets it as the customer cookie. Null when the link is invalid or used.
 */
export async function consumeOrderAccessToken(
  ctx: RequestContext,
  token: string,
): Promise<(IssuedSession & { orderId: string }) | null> {
  return withTransaction(async (tx) => {
    const row = await consumeToken(tx, "ORDER_ACCESS", token);
    if (!row?.orderId) return null;
    const session = await createSession(tx, {
      kind: "CUSTOMER",
      userId: null,
      orderAccessOrderId: row.orderId,
      lifetimeMs: POLICY.guestOrderSessionMs,
      ipHash: ctx.ipHash,
      userAgent: ctx.userAgent,
    });
    return { ...session, orderId: row.orderId };
  });
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code: unknown }).code === "P2002";
}
