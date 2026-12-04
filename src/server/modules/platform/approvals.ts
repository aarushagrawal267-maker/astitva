import "server-only";
import { z } from "zod";
import type { ApprovalRequestKind, ApprovalRequestStatus, Prisma } from "@/generated/prisma/client";
import type { Actor, AuditActor } from "@/server/core/context";
import { AppError } from "@/server/core/errors";
import type { Tx } from "@/server/core/tx";
import { db } from "@/server/db/client";
import { recordAudit, UUID_RE } from "./audit";
import { getSettingDefinition, setSetting } from "./settings";

/**
 * Maker-checker requests (§8.14 ApprovalRequest, §10.8): the checker is always a different
 * person from the maker (enforced here and by a database CHECK), pending requests expire after
 * 72 hours (except emergency suspensions), there is no bypass, and every request, approval,
 * rejection, cancellation and expiry is audited.
 *
 * Permission and step-up checks (who may make and who may check each kind) are the caller's job,
 * through identity `requirePermission` / `requireStepUp`, before calling these commands.
 */

export const APPROVAL_TTL_HOURS = 72;
/** ARTISAN_BANK_CHANGE: new details take effect 24 hours after approval (§10.8). */
export const BANK_CHANGE_HOLD_HOURS = 24;

export type ApprovalKind = ApprovalRequestKind;
export type ApprovalStatus = ApprovalRequestStatus;

const CERTIFICATE_KINDS: ReadonlySet<ApprovalKind> = new Set([
  "CERTIFICATE_REVOKE",
  "CERTIFICATE_REISSUE",
  "CERTIFICATE_CORRECT",
  "CERTIFICATE_LEGACY_ISSUE",
]);

export type ApprovalRequestDto = {
  id: string;
  kind: ApprovalKind;
  entityType: string;
  entityId: string;
  payload: unknown;
  note: string | null;
  suspendNow: boolean;
  status: ApprovalStatus;
  requestedById: string;
  decidedById: string | null;
  decidedAt: Date | null;
  decisionNote: string | null;
  expiresAt: Date | null;
  effectiveAt: Date | null;
  createdAt: Date;
};

type ApprovalRow = Prisma.ApprovalRequestGetPayload<object>;

function toDto(r: ApprovalRow): ApprovalRequestDto {
  return {
    id: r.id,
    kind: r.kind,
    entityType: r.entityType,
    entityId: r.entityId,
    payload: r.payload,
    note: r.note,
    suspendNow: r.suspendNow,
    status: r.status,
    requestedById: r.requestedById,
    decidedById: r.decidedById,
    decidedAt: r.decidedAt,
    decisionNote: r.decisionNote,
    expiresAt: r.expiresAt,
    effectiveAt: r.effectiveAt,
    createdAt: r.createdAt,
  };
}

type StaffActor = Extract<Actor, { kind: "staff" }>;

function requireStaff(actor: AuditActor): StaffActor {
  if (actor.kind !== "staff") throw new AppError("FORBIDDEN", "Only staff can make or decide approval requests.");
  return actor;
}

export type RequestApprovalInput = {
  kind: ApprovalKind;
  entityType: string;
  /** uuid of the Certificate, StaffMember, Artisan or Setting concerned */
  entityId: string;
  /** the proposed change; for SETTING_CHANGE `{ key, value }` */
  payload: unknown;
  /** internal note; required for certificate kinds */
  note?: string | null | undefined;
  /** CERTIFICATE_REVOKE only: suspend now, pending the checker (§10.8) */
  suspendNow?: boolean | undefined;
  requestId?: string | null | undefined;
  ipHash?: string | null | undefined;
};

const settingChangePayload = z.strictObject({
  key: z.string().min(1).max(120),
  value: z.unknown(),
  expectedVersion: z.number().int().min(0).optional(),
});

/** File a maker-checker request (audited `approval.request`). */
export async function requestApproval(
  tx: Tx,
  actor: AuditActor,
  input: RequestApprovalInput,
): Promise<ApprovalRequestDto> {
  const maker = requireStaff(actor);
  if (!UUID_RE.test(input.entityId)) throw new AppError("VALIDATION", "entityId must be a uuid.");
  const note = input.note?.trim() || null;
  if (CERTIFICATE_KINDS.has(input.kind) && !note) {
    throw new AppError("VALIDATION", "A note is required for certificate requests.", {
      fieldErrors: [{ field: "note", code: "REQUIRED", message: "Add a note for the approver." }],
    });
  }
  if (note && note.length > 5000) throw new AppError("VALIDATION", "The note is too long.");
  const suspendNow = input.suspendNow ?? false;
  if (suspendNow && input.kind !== "CERTIFICATE_REVOKE") {
    throw new AppError("VALIDATION", "Only a revocation request can suspend at once.");
  }
  if (input.kind === "SETTING_CHANGE") {
    const parsed = settingChangePayload.safeParse(input.payload);
    if (!parsed.success) throw new AppError("VALIDATION", "A setting change needs { key, value }.");
    const def = getSettingDefinition(parsed.data.key);
    if (!def) throw new AppError("VALIDATION", `Unknown setting ${parsed.data.key}.`);
    if (!def.schema.safeParse(parsed.data.value).success) {
      throw new AppError("VALIDATION", `Invalid value for ${parsed.data.key}.`);
    }
  }

  const now = new Date();
  const open = await tx.approvalRequest.findFirst({
    where: {
      kind: input.kind,
      entityType: input.entityType,
      entityId: input.entityId,
      status: "PENDING",
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    select: { id: true },
  });
  if (open) throw new AppError("CONFLICT", "A request for this is already waiting for approval.", { details: { id: open.id } });

  const row = await tx.approvalRequest.create({
    data: {
      kind: input.kind,
      entityType: input.entityType,
      entityId: input.entityId,
      payload: (input.payload ?? {}) as Prisma.InputJsonValue,
      note,
      suspendNow,
      requestedById: maker.userId,
      expiresAt: suspendNow ? null : new Date(now.getTime() + APPROVAL_TTL_HOURS * 3600_000),
    },
  });
  await recordAudit(tx, {
    actor: maker,
    action: "approval.request",
    entityType: "ApprovalRequest",
    entityId: row.id,
    after: {
      kind: row.kind,
      entityType: row.entityType,
      entityId: row.entityId,
      payload: row.payload,
      suspendNow,
      expiresAt: row.expiresAt,
    },
    reason: note,
    requestId: input.requestId,
    ipHash: input.ipHash,
  });
  return toDto(row);
}

export type ApprovalDecisionValue = "APPROVE" | "REJECT" | "APPROVED" | "REJECTED";
export type ApprovalDecision =
  | ApprovalDecisionValue
  | { decision: ApprovalDecisionValue; note?: string | null | undefined };

export type DecideApprovalOptions = {
  requestId?: string | null | undefined;
  ipHash?: string | null | undefined;
};

function normaliseDecision(d: ApprovalDecision): { outcome: "APPROVED" | "REJECTED"; note: string | null } {
  const value = typeof d === "string" ? d : d.decision;
  const note = typeof d === "string" ? null : d.note?.trim() || null;
  if (value === "APPROVE" || value === "APPROVED") return { outcome: "APPROVED", note };
  if (value === "REJECT" || value === "REJECTED") return { outcome: "REJECTED", note };
  throw new AppError("VALIDATION", "Decision must be approve or reject.");
}

async function lockRequest(tx: Tx, id: string): Promise<ApprovalRow> {
  if (!UUID_RE.test(id)) throw new AppError("NOT_FOUND", "Approval request not found.");
  // Serialise concurrent decisions on the same request.
  await tx.$queryRaw`SELECT id FROM "ApprovalRequest" WHERE id = ${id}::uuid FOR UPDATE`;
  const row = await tx.approvalRequest.findUnique({ where: { id } });
  if (!row) throw new AppError("NOT_FOUND", "Approval request not found.");
  return row;
}

/**
 * Approve or reject a pending request (the checker's step). The checker must be a different
 * person from the maker (MAKER_CHECKER_VIOLATION). Expired or already-decided requests cannot be
 * decided (INVALID_STATE_TRANSITION). SETTING_CHANGE is applied here, in the same transaction;
 * for other kinds the owning module applies the approved change in the same transaction, using
 * the returned request (and calls `clearApprovalPayload` for ARTISAN_BANK_CHANGE once applied).
 */
export async function decideApproval(
  tx: Tx,
  actor: AuditActor,
  id: string,
  decision: ApprovalDecision,
  options: DecideApprovalOptions = {},
): Promise<ApprovalRequestDto> {
  const checker = requireStaff(actor);
  const { outcome, note } = normaliseDecision(decision);
  const row = await lockRequest(tx, id);
  if (row.requestedById === checker.userId) {
    throw new AppError("MAKER_CHECKER_VIOLATION", "A different person must approve or reject this request.");
  }
  if (row.status !== "PENDING") {
    throw new AppError("INVALID_STATE_TRANSITION", `This request is already ${row.status.toLowerCase()}.`);
  }
  const now = new Date();
  if (row.expiresAt && row.expiresAt <= now) {
    throw new AppError("INVALID_STATE_TRANSITION", "This request has expired. File a new one.");
  }

  const data: Prisma.ApprovalRequestUpdateInput = {
    status: outcome,
    decidedBy: { connect: { id: checker.userId } },
    decidedAt: now,
    decisionNote: note,
  };
  if (outcome === "APPROVED" && row.kind === "ARTISAN_BANK_CHANGE") {
    data.effectiveAt = new Date(now.getTime() + BANK_CHANGE_HOLD_HOURS * 3600_000);
  }
  // P2 bank details are cleared once rejected (§8.14); approved ones once applied.
  if (outcome === "REJECTED" && row.kind === "ARTISAN_BANK_CHANGE") data.payload = { cleared: true };

  const updated = await tx.approvalRequest.update({ where: { id }, data });

  if (outcome === "APPROVED" && row.kind === "SETTING_CHANGE") {
    const payload = settingChangePayload.parse(row.payload);
    await setSetting(tx, checker, payload.key, payload.value, {
      expectedVersion: payload.expectedVersion,
      reason: `Applied from approval request ${row.id} (proposed by ${row.requestedById})`,
      approverUserId: checker.userId,
      requestId: options.requestId,
      ipHash: options.ipHash,
    });
  }

  await recordAudit(tx, {
    actor: checker,
    action: outcome === "APPROVED" ? "approval.approve" : "approval.reject",
    entityType: "ApprovalRequest",
    entityId: row.id,
    before: { status: row.status },
    after: { status: updated.status, kind: row.kind, entityType: row.entityType, entityId: row.entityId, effectiveAt: updated.effectiveAt },
    reason: note,
    approverUserId: checker.userId,
    requestId: options.requestId,
    ipHash: options.ipHash,
  });
  return toDto(updated);
}

/** The maker withdraws their own pending request (audited `approval.cancel`). */
export async function cancelApproval(
  tx: Tx,
  actor: AuditActor,
  id: string,
  options: DecideApprovalOptions & { note?: string | null | undefined } = {},
): Promise<ApprovalRequestDto> {
  const maker = requireStaff(actor);
  const row = await lockRequest(tx, id);
  if (row.requestedById !== maker.userId) throw new AppError("FORBIDDEN", "Only the person who filed a request can withdraw it.");
  if (row.status !== "PENDING") {
    throw new AppError("INVALID_STATE_TRANSITION", `This request is already ${row.status.toLowerCase()}.`);
  }
  const updated = await tx.approvalRequest.update({
    where: { id },
    data: {
      status: "CANCELLED",
      decisionNote: options.note?.trim() || null,
      ...(row.kind === "ARTISAN_BANK_CHANGE" ? { payload: { cleared: true } } : {}),
    },
  });
  await recordAudit(tx, {
    actor: maker,
    action: "approval.cancel",
    entityType: "ApprovalRequest",
    entityId: row.id,
    before: { status: row.status },
    after: { status: updated.status },
    reason: options.note,
    requestId: options.requestId,
    ipHash: options.ipHash,
  });
  return toDto(updated);
}

/** Clear the payload of an applied ARTISAN_BANK_CHANGE (P2 bank details, §8.14). */
export async function clearApprovalPayload(tx: Tx, id: string): Promise<void> {
  await tx.approvalRequest.update({ where: { id }, data: { payload: { cleared: true } } });
}

/**
 * Mark PENDING requests past their 72-hour expiry as EXPIRED (cron, via the outbox sweep).
 * Emergency suspensions have no expiry and are never touched. Each expiry is audited.
 */
export async function expireStaleApprovals(now: Date = new Date()): Promise<number> {
  return db.$transaction(async (tx) => {
    const stale = await tx.$queryRaw<Array<{ id: string; kind: ApprovalKind }>>`
      SELECT id, kind FROM "ApprovalRequest"
      WHERE status = 'PENDING' AND "expiresAt" IS NOT NULL AND "expiresAt" <= ${now}
      ORDER BY "expiresAt" LIMIT 500
      FOR UPDATE SKIP LOCKED`;
    for (const { id, kind } of stale) {
      await tx.approvalRequest.update({
        where: { id },
        data: { status: "EXPIRED", ...(kind === "ARTISAN_BANK_CHANGE" ? { payload: { cleared: true } } : {}) },
      });
      await recordAudit(tx, {
        actor: { kind: "system", source: "cron", name: "approvals.expire" },
        action: "approval.expire",
        entityType: "ApprovalRequest",
        entityId: id,
        before: { status: "PENDING" },
        after: { status: "EXPIRED" },
      });
    }
    return stale.length;
  });
}

// ── Queries ────────────────────────────────────────────────────────────────────────────────

export async function getApprovalRequest(id: string): Promise<ApprovalRequestDto | null> {
  if (!UUID_RE.test(id)) return null;
  const row = await db.approvalRequest.findUnique({ where: { id } });
  return row ? toDto(row) : null;
}

export type ListApprovalRequestsInput = {
  status?: ApprovalStatus | undefined;
  kind?: ApprovalKind | readonly ApprovalKind[] | undefined;
  entityType?: string | undefined;
  entityId?: string | undefined;
  requestedById?: string | undefined;
  cursor?: string | null | undefined;
  limit?: number | undefined;
};

/** The approvals queue (§15), newest first. */
export async function listApprovalRequests(
  input: ListApprovalRequestsInput = {},
): Promise<{ items: ApprovalRequestDto[]; nextCursor: string | null }> {
  const limit = Math.min(Math.max(input.limit ?? 20, 1), 100);
  const where: Prisma.ApprovalRequestWhereInput = {};
  if (input.status) where.status = input.status;
  if (input.kind) where.kind = typeof input.kind === "string" ? input.kind : { in: [...input.kind] };
  if (input.entityType) where.entityType = input.entityType;
  if (input.entityId) where.entityId = input.entityId;
  if (input.requestedById) where.requestedById = input.requestedById;
  if (input.cursor) {
    if (!UUID_RE.test(input.cursor)) throw new AppError("VALIDATION", "Invalid cursor.");
    where.id = { lt: input.cursor };
  }
  const rows = await db.approvalRequest.findMany({ where, orderBy: { id: "desc" }, take: limit + 1 });
  const page = rows.slice(0, limit);
  return { items: page.map(toDto), nextCursor: rows.length > limit ? (page.at(-1)?.id ?? null) : null };
}
