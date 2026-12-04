import "server-only";
import type { AuditActorType, Prisma, StaffRole } from "@/generated/prisma/client";
import type { AuditActor } from "@/server/core/context";
import { AppError } from "@/server/core/errors";
import { redact, REDACTED } from "@/server/core/redact";
import type { Tx } from "@/server/core/tx";
import { db } from "@/server/db/client";

/**
 * Append-only audit trail (§8.14 AuditLog, §10.8). Written in the same transaction as the change
 * it records, so a rolled-back change leaves no audit row and a committed change always has one.
 * `before` / `after` hold only the fields that changed, with P2/P3 values redacted (§8.1).
 */

export type RecordAuditInput = {
  actor: AuditActor;
  /** verb-first dotted name, e.g. `setting.update`, `staff.role_change.approve`, `access.denied` */
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  requestId?: string | null | undefined;
  ipHash?: string | null | undefined;
  reason?: string | null | undefined;
  /** maker-checker: the second person who approved (§10.8) */
  approverUserId?: string | null | undefined;
};

type ActorColumns = { actorType: AuditActorType; actorUserId: string | null; actorRole: StaffRole | null };

function actorColumns(actor: AuditActor): ActorColumns {
  switch (actor.kind) {
    case "staff":
      return { actorType: "STAFF", actorUserId: actor.userId, actorRole: actor.roles[0] ?? null };
    case "customer":
      return { actorType: "CUSTOMER", actorUserId: actor.userId, actorRole: null };
    case "anonymous":
      return { actorType: "ANONYMOUS", actorUserId: null, actorRole: null };
    case "system":
      return { actorType: actor.source === "webhook" ? "WEBHOOK" : "SYSTEM", actorUserId: null, actorRole: null };
  }
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

const json = (v: unknown) => JSON.stringify(v);

/**
 * Reduce a before/after pair to the fields that differ, then redact secrets. A secret that
 * changed still shows as changed ("[REDACTED]" on both sides); its values never appear.
 */
export function auditDiff(before: unknown, after: unknown): { before: unknown; after: unknown } {
  const rawBefore = redact(before, { level: "none" });
  const rawAfter = redact(after, { level: "none" });
  if (isPlainObject(rawBefore) && isPlainObject(rawAfter)) {
    const b: Record<string, unknown> = {};
    const a: Record<string, unknown> = {};
    for (const key of new Set([...Object.keys(rawBefore), ...Object.keys(rawAfter)])) {
      if (json(rawBefore[key]) === json(rawAfter[key])) continue;
      if (key in rawBefore) b[key] = rawBefore[key];
      if (key in rawAfter) a[key] = rawAfter[key];
    }
    return { before: redactShallowAware(b, before), after: redactShallowAware(a, after) };
  }
  return { before: redact(before), after: redact(after) };
}

// Redact using the original object's keys (so `redact` sees real key names at every depth).
function redactShallowAware(changed: Record<string, unknown>, original: unknown): unknown {
  const source = isPlainObject(original) ? original : {};
  const picked: Record<string, unknown> = {};
  for (const key of Object.keys(changed)) picked[key] = key in source ? source[key] : changed[key];
  return redact(picked);
}

function toJson(v: unknown): Prisma.InputJsonValue | undefined {
  if (v === undefined || v === null) return undefined;
  return v as Prisma.InputJsonValue;
}

export async function recordAudit(tx: Tx, input: RecordAuditInput): Promise<void> {
  const hasBefore = input.before !== undefined;
  const hasAfter = input.after !== undefined;
  let before: unknown;
  let after: unknown;
  if (hasBefore && hasAfter) ({ before, after } = auditDiff(input.before, input.after));
  else {
    before = hasBefore ? redact(input.before) : undefined;
    after = hasAfter ? redact(input.after) : undefined;
  }
  const actor = actorColumns(input.actor);
  const reason =
    input.reason ?? (input.actor.kind === "system" ? `${input.actor.source}:${input.actor.name}` : null);
  const beforeJson = toJson(before);
  const afterJson = toJson(after);
  await tx.auditLog.create({
    data: {
      ...actor,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      ...(beforeJson === undefined ? {} : { before: beforeJson }),
      ...(afterJson === undefined ? {} : { after: afterJson }),
      reason,
      approverUserId: input.approverUserId ?? null,
      ipHash: input.ipHash ?? null,
      requestId: input.requestId ?? null,
    },
  });
}

// ── Queries (admin audit viewer, §15) ───────────────────────────────────────────────────────

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AuditEntryDto = {
  id: string;
  occurredAt: Date;
  actorType: AuditActorType;
  actorUserId: string | null;
  actorRole: StaffRole | null;
  action: string;
  entityType: string;
  entityId: string;
  before: unknown;
  after: unknown;
  reason: string | null;
  approverUserId: string | null;
  requestId: string | null;
};

export type ListAuditLogInput = {
  entityType?: string | undefined;
  entityId?: string | undefined;
  actorUserId?: string | undefined;
  action?: string | undefined;
  /** opaque cursor from a previous page */
  cursor?: string | null | undefined;
  limit?: number | undefined;
};

export async function listAuditLog(
  input: ListAuditLogInput = {},
): Promise<{ items: AuditEntryDto[]; nextCursor: string | null }> {
  const limit = Math.min(Math.max(input.limit ?? 20, 1), 100);
  const where: Prisma.AuditLogWhereInput = {};
  if (input.entityType) where.entityType = input.entityType;
  if (input.entityId) where.entityId = input.entityId;
  if (input.actorUserId) where.actorUserId = input.actorUserId;
  if (input.action) where.action = input.action;
  // ids are UUIDv7, so id order is creation order.
  if (input.cursor) {
    if (!UUID_RE.test(input.cursor)) throw new AppError("VALIDATION", "Invalid cursor.");
    where.id = { lt: input.cursor };
  }
  const rows = await db.auditLog.findMany({ where, orderBy: { id: "desc" }, take: limit + 1 });
  const page = rows.slice(0, limit);
  return {
    items: page.map((r) => ({
      id: r.id,
      occurredAt: r.occurredAt,
      actorType: r.actorType,
      actorUserId: r.actorUserId,
      actorRole: r.actorRole,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId,
      before: r.before,
      after: r.after,
      reason: r.reason,
      approverUserId: r.approverUserId,
      requestId: r.requestId,
    })),
    nextCursor: rows.length > limit ? (page.at(-1)?.id ?? null) : null,
  };
}

export { REDACTED };
