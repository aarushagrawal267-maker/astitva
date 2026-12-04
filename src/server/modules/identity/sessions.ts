import "server-only";
import { db } from "@/server/db/client";
import type { Tx } from "@/server/core/tx";
import type { Session, StaffMember, User } from "@/generated/prisma/client";
import { POLICY } from "./config";
import { randomToken, sha256Hex } from "./crypto";

// Database-backed sessions (§10.3). The cookie carries an opaque 256-bit token; only its
// SHA-256 is stored, so a leaked database yields no usable session. Revocation is a column
// write and takes effect on the next request.

export type SessionKind = "CUSTOMER" | "STAFF";

export type IssuedSession = { token: string; sessionId: string; expiresAt: Date };

export function sessionPolicy(kind: SessionKind) {
  return kind === "STAFF" ? POLICY.staffSession : POLICY.customerSession;
}

type CreateSessionInput = {
  kind: SessionKind;
  userId: string | null;
  ipHash: string | null;
  userAgent: string | null;
  /** Absolute lifetime override (pending staff and guest sessions are shorter). */
  lifetimeMs?: number;
  twoFactorAt?: Date | null;
  stepUpAt?: Date | null;
  orderAccessOrderId?: string | null;
  now?: Date;
};

export async function createSession(tx: Tx, input: CreateSessionInput): Promise<IssuedSession> {
  const now = input.now ?? new Date();
  const token = randomToken();
  const lifetime = input.lifetimeMs ?? sessionPolicy(input.kind).absoluteMs;
  const expiresAt = new Date(now.getTime() + lifetime);
  const session = await tx.session.create({
    data: {
      kind: input.kind,
      userId: input.userId,
      tokenHash: sha256Hex(token),
      expiresAt,
      lastSeenAt: now,
      ipHash: input.ipHash,
      userAgent: input.userAgent ? input.userAgent.slice(0, 512) : null,
      twoFactorAt: input.twoFactorAt ?? null,
      stepUpAt: input.stepUpAt ?? null,
      orderAccessOrderId: input.orderAccessOrderId ?? null,
    },
    select: { id: true },
  });
  return { token, sessionId: session.id, expiresAt };
}

export type LoadedSession = Session & { user: (User & { staffMember: StaffMember | null }) | null };

/**
 * Find a live session by its cookie token: not revoked, not past its absolute expiry and not
 * idle for longer than the kind's idle timeout. Returns null otherwise.
 */
export async function findLiveSession(token: string, kind: SessionKind, now = new Date()): Promise<LoadedSession | null> {
  if (!token || token.length > 128) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: sha256Hex(token) },
    include: { user: { include: { staffMember: true } } },
  });
  if (!session || session.kind !== kind || session.revokedAt) return null;
  if (session.expiresAt.getTime() <= now.getTime()) return null;
  if (isIdle(session, now)) return null;
  return session;
}

export function isIdle(session: Pick<Session, "kind" | "lastSeenAt" | "createdAt">, now: Date): boolean {
  const last = session.lastSeenAt ?? session.createdAt;
  return now.getTime() - last.getTime() > sessionPolicy(session.kind).idleMs;
}

/** Write lastSeenAt at most once every 5 minutes (§10.3). Best effort; never throws. */
export async function touchSession(session: Pick<Session, "id" | "lastSeenAt">, now = new Date()): Promise<void> {
  const last = session.lastSeenAt?.getTime() ?? 0;
  if (now.getTime() - last < POLICY.lastSeenWriteIntervalMs) return;
  try {
    await db.session.updateMany({ where: { id: session.id, revokedAt: null }, data: { lastSeenAt: now } });
  } catch {
    // A failed touch only shortens the idle window; it must not break the request.
  }
}

/**
 * Rotation (§10.3): the old row is revoked and a new row with a new token carries the session
 * forward. Used on login, 2FA completion, password change and privilege change.
 */
export async function rotateSession(
  tx: Tx,
  old: Pick<Session, "id" | "kind" | "userId" | "ipHash" | "userAgent" | "twoFactorAt" | "stepUpAt" | "orderAccessOrderId">,
  patch: Partial<Pick<CreateSessionInput, "twoFactorAt" | "stepUpAt" | "lifetimeMs" | "ipHash" | "userAgent">> = {},
  now = new Date(),
): Promise<IssuedSession> {
  await tx.session.updateMany({ where: { id: old.id, revokedAt: null }, data: { revokedAt: now } });
  return createSession(tx, {
    kind: old.kind,
    userId: old.userId,
    ipHash: patch.ipHash !== undefined ? patch.ipHash : old.ipHash,
    userAgent: patch.userAgent !== undefined ? patch.userAgent : old.userAgent,
    twoFactorAt: patch.twoFactorAt !== undefined ? patch.twoFactorAt : old.twoFactorAt,
    stepUpAt: patch.stepUpAt !== undefined ? patch.stepUpAt : old.stepUpAt,
    orderAccessOrderId: old.orderAccessOrderId,
    ...(patch.lifetimeMs !== undefined ? { lifetimeMs: patch.lifetimeMs } : {}),
    now,
  });
}

export async function revokeSessionById(tx: Tx, sessionId: string, now = new Date()): Promise<void> {
  await tx.session.updateMany({ where: { id: sessionId, revokedAt: null }, data: { revokedAt: now } });
}

/** Revoke the session a raw cookie token points at (logout). Unknown tokens are ignored. */
export async function revokeSessionByToken(tx: Tx, token: string, now = new Date()): Promise<string | null> {
  if (!token || token.length > 128) return null;
  const session = await tx.session.findUnique({ where: { tokenHash: sha256Hex(token) }, select: { id: true } });
  if (!session) return null;
  await revokeSessionById(tx, session.id, now);
  return session.id;
}

/** Revoke every live session of a user (sign out everywhere, password reset, deactivation). */
export async function revokeUserSessions(
  tx: Tx,
  userId: string,
  opts: { kind?: SessionKind; exceptSessionId?: string; now?: Date } = {},
): Promise<number> {
  const result = await tx.session.updateMany({
    where: {
      userId,
      revokedAt: null,
      ...(opts.kind ? { kind: opts.kind } : {}),
      ...(opts.exceptSessionId ? { id: { not: opts.exceptSessionId } } : {}),
    },
    data: { revokedAt: opts.now ?? new Date() },
  });
  return result.count;
}
