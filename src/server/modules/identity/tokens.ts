import "server-only";
import { db } from "@/server/db/client";
import type { Tx } from "@/server/core/tx";
import type { AuthToken } from "@/generated/prisma/client";
import type { AuthTokenPurpose } from "@/generated/prisma/enums";
import { randomToken, sha256Hex } from "./crypto";

// AuthToken (§8.3, §10.2): 256-bit random, stored only as SHA-256 with purpose, expiry and
// consumedAt. Single-use purposes are consumed by one atomic conditional UPDATE, so two
// concurrent submissions of the same link can never both succeed.

export type SingleUsePurpose = Exclude<AuthTokenPurpose, "GIFT_JOURNAL" | "WISHLIST_SHARE">;
export type RevocablePurpose = Extract<AuthTokenPurpose, "GIFT_JOURNAL" | "WISHLIST_SHARE">;

/**
 * Hash stored for a token. `binding` ties the token to something the presenter must also hold
 * (the MAGIC_LINK browser nonce, §10.2): without it the hash does not match.
 */
export function tokenHash(rawToken: string, binding?: string): string {
  return sha256Hex(binding ? `${rawToken}.${binding}` : rawToken);
}

type IssueInput = {
  purpose: SingleUsePurpose;
  ttlMs: number;
  userId?: string | null;
  email?: string | null;
  orderId?: string | null;
  binding?: string;
  /** Revoke earlier unconsumed tokens of the same purpose for this user (default true). */
  supersede?: boolean;
  now?: Date;
};

export async function issueToken(tx: Tx, input: IssueInput): Promise<{ token: string; id: string; expiresAt: Date }> {
  const now = input.now ?? new Date();
  if (input.supersede !== false && input.userId) {
    await tx.authToken.updateMany({
      where: { userId: input.userId, purpose: input.purpose, consumedAt: null, revokedAt: null },
      data: { revokedAt: now },
    });
  }
  const token = randomToken();
  const expiresAt = new Date(now.getTime() + input.ttlMs);
  const row = await tx.authToken.create({
    data: {
      purpose: input.purpose,
      tokenHash: tokenHash(token, input.binding),
      userId: input.userId ?? null,
      email: input.email ?? null,
      orderId: input.orderId ?? null,
      expiresAt,
    },
    select: { id: true },
  });
  return { token, id: row.id, expiresAt };
}

/** Look up a usable single-use token without consuming it (to validate input first). */
export async function peekToken(purpose: SingleUsePurpose, rawToken: string, binding?: string, now = new Date()): Promise<AuthToken | null> {
  if (!isPlausibleToken(rawToken)) return null;
  const row = await db.authToken.findUnique({ where: { tokenHash: tokenHash(rawToken, binding) } });
  if (!row || row.purpose !== purpose || row.consumedAt || row.revokedAt) return null;
  if (!row.expiresAt || row.expiresAt.getTime() <= now.getTime()) return null;
  return row;
}

/**
 * Consume a single-use token: one conditional UPDATE (purpose matches, not consumed, not
 * revoked, not expired). Returns the row when this call consumed it, otherwise null.
 */
export async function consumeToken(
  tx: Tx,
  purpose: SingleUsePurpose,
  rawToken: string,
  binding?: string,
  now = new Date(),
): Promise<AuthToken | null> {
  if (!isPlausibleToken(rawToken)) return null;
  const hash = tokenHash(rawToken, binding);
  const result = await tx.authToken.updateMany({
    where: { tokenHash: hash, purpose, consumedAt: null, revokedAt: null, expiresAt: { gt: now } },
    data: { consumedAt: now },
  });
  if (result.count !== 1) return null;
  return tx.authToken.findUnique({ where: { tokenHash: hash } });
}

// ── Revocable, non-session tokens (GIFT_JOURNAL, WISHLIST_SHARE) ─────────────

export async function issueRevocable(
  tx: Tx,
  input: { purpose: RevocablePurpose; userId?: string | null; orderItemId?: string | null },
): Promise<{ token: string; id: string }> {
  const token = randomToken();
  const row = await tx.authToken.create({
    data: {
      purpose: input.purpose,
      tokenHash: tokenHash(token),
      userId: input.userId ?? null,
      orderItemId: input.orderItemId ?? null,
      expiresAt: null,
    },
    select: { id: true },
  });
  return { token, id: row.id };
}

export async function resolveRevocable(purpose: RevocablePurpose, rawToken: string): Promise<AuthToken | null> {
  if (!isPlausibleToken(rawToken)) return null;
  const row = await db.authToken.findUnique({ where: { tokenHash: tokenHash(rawToken) } });
  if (!row || row.purpose !== purpose || row.revokedAt) return null;
  return row;
}

export async function revokeToken(tx: Tx, id: string, now = new Date()): Promise<boolean> {
  const result = await tx.authToken.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: now } });
  return result.count === 1;
}

function isPlausibleToken(raw: string): boolean {
  return typeof raw === "string" && raw.length >= 20 && raw.length <= 128 && /^[A-Za-z0-9_-]+$/.test(raw);
}
