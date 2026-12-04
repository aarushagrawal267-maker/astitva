import "server-only";
import { after } from "next/server";
import { Prisma, type OutboxEventStatus } from "@/generated/prisma/client";
import type { AuditActor } from "@/server/core/context";
import { env } from "@/server/core/env";
import { AppError } from "@/server/core/errors";
import { logger, reportError } from "@/server/core/logger";
import { onCommit, type Tx } from "@/server/core/tx";
import { db } from "@/server/db/client";
import { recordAudit, UUID_RE } from "./audit";

/**
 * Transactional outbox (§7.2, §7.4, §8.14 OutboxEvent).
 *
 * - `enqueueEvent(tx, ...)` writes the event in the state change's transaction, so side effects
 *   never fire for rolled-back work and are never lost for committed work.
 * - Delivery: a post-commit nudge plus a once-a-minute sweep (`dispatchPendingEvents`, called by
 *   /api/internal/cron/outbox-sweep). Without Inngest keys, consumers run in-process with
 *   exponential backoff; with them, events are published to Inngest, where each consumer is its
 *   own function with retries (src/server/modules/platform/inngest.ts).
 * - When retries run out the event is DEAD: Sentry is alerted, it shows in the admin dead-letter
 *   view, and `replayOutboxEvent` puts it back in the queue.
 * - Consumers must be idempotent (a retry re-runs every consumer of the event): each writes its
 *   result with a unique `sourceEventId` (§7.5).
 */

export const OUTBOX_MAX_ATTEMPTS = 8;
const LOCK_SECONDS = 300;
const BASE_BACKOFF_SECONDS = 30;
const MAX_BACKOFF_SECONDS = 3600;

export type EnqueueEventInput = {
  /** event name from §7.4, e.g. `order.paid` */
  type: string;
  aggregateType: string;
  aggregateId: string;
  payload: unknown;
  /** producer-side de-duplication: enqueueing the same key twice is a no-op */
  dedupeKey?: string | undefined;
  /** run no earlier than this (default now) */
  runAt?: Date | undefined;
};

export type OutboxEventEnvelope<P = unknown> = {
  /** the OutboxEvent id: use it as `sourceEventId` for idempotent consumer writes */
  id: string;
  type: string;
  aggregateType: string;
  aggregateId: string;
  payload: P;
  /** delivery attempts before this one */
  attempts: number;
  createdAt: Date;
};

export type ConsumerHandler<P = unknown> = (event: OutboxEventEnvelope<P>) => Promise<void>;

export type RegisteredConsumer = { id: string; type: string; handler: ConsumerHandler };

const EVENT_TYPE_RE = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/;

// ── Producing ──────────────────────────────────────────────────────────────────────────────

/** Write an OutboxEvent in the caller's transaction (and nudge the dispatcher after commit). */
export async function enqueueEvent(tx: Tx, input: EnqueueEventInput): Promise<void> {
  if (!EVENT_TYPE_RE.test(input.type)) throw new AppError("INTERNAL", `Invalid event type ${input.type}`);
  const data: Prisma.OutboxEventCreateManyInput = {
    eventType: input.type,
    aggregateType: input.aggregateType,
    aggregateId: input.aggregateId,
    payload: (input.payload ?? {}) as Prisma.InputJsonValue,
    ...(input.dedupeKey ? { dedupeKey: input.dedupeKey } : {}),
    ...(input.runAt ? { nextRunAt: input.runAt } : {}),
  };
  // ON CONFLICT DO NOTHING: a duplicate dedupeKey neither inserts nor aborts the transaction.
  await tx.outboxEvent.createMany({ data: [data], skipDuplicates: true });
  onCommit(tx, nudge);
}

let nudgeScheduled = false;

/**
 * After commit, dispatch soon (the sweep is the safety net). Disabled under test so tests drive
 * dispatch explicitly. Runs inside Next's `after()` when in a request, so serverless functions
 * finish the work before freezing.
 */
function nudge(): void {
  if (env.APP_ENV === "test" || nudgeScheduled) return;
  nudgeScheduled = true;
  const run = async () => {
    nudgeScheduled = false;
    try {
      await import("@/server/jobs/registry");
      await dispatchPendingEvents({ limit: 25 });
    } catch (error) {
      logger.warn({ err: error }, "outbox nudge failed; the sweep will retry");
    }
  };
  try {
    after(run);
  } catch {
    // Outside a request scope (scripts, jobs): run on the next tick.
    setTimeout(() => void run(), 0);
  }
}

// ── Consumers ──────────────────────────────────────────────────────────────────────────────

const consumers = new Map<string, RegisteredConsumer>();

/**
 * Subscribe `handler` to an event type. Call from `src/server/modules/<module>/consumers.ts`
 * (listed in `src/server/jobs/registry.ts`). `options.id` names the consumer (and its Inngest
 * function); keep it stable. Registering the same id again replaces it (hot reload).
 */
export function registerConsumer<P = unknown>(
  type: string,
  handler: ConsumerHandler<P>,
  options: { id?: string } = {},
): void {
  if (!EVENT_TYPE_RE.test(type)) throw new Error(`Invalid event type ${type}`);
  const base = options.id ?? `${type}:${handler.name || "consumer"}`;
  const id = base.replace(/[^a-zA-Z0-9._:-]/g, "-");
  consumers.set(id, { id, type, handler: handler as ConsumerHandler });
}

export function listConsumers(type?: string): RegisteredConsumer[] {
  const all = [...consumers.values()];
  return type ? all.filter((c) => c.type === type) : all;
}

/** Test helper: remove consumers (all, or those whose id starts with `prefix`). */
export function unregisterConsumers(prefix?: string): void {
  for (const id of [...consumers.keys()]) if (!prefix || id.startsWith(prefix)) consumers.delete(id);
}

// ── Dispatching ────────────────────────────────────────────────────────────────────────────

type OutboxRow = {
  id: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  payload: unknown;
  attempts: number;
  createdAt: Date;
};

export type DispatchOptions = {
  /** max events claimed in this call (default 50) */
  limit?: number | undefined;
  /** only these event ids (tests, replays) */
  ids?: readonly string[] | undefined;
  /** only these event types */
  types?: readonly string[] | undefined;
};

export type DispatchResult = { claimed: number; done: number; retrying: number; dead: number; published: number };

/** Exponential backoff with jitter: 30 s, 60 s, 2 min, ... capped at 1 h. */
export function backoffSeconds(attempt: number, random: () => number = Math.random): number {
  const base = Math.min(MAX_BACKOFF_SECONDS, BASE_BACKOFF_SECONDS * 2 ** Math.max(0, attempt - 1));
  return Math.round(base * (0.8 + random() * 0.4));
}

/**
 * Claim due events (PENDING, FAILED whose retry time has come, or PROCESSING whose lock lapsed)
 * with `FOR UPDATE SKIP LOCKED`, so concurrent sweeps never deliver the same event twice at once.
 */
async function claimDueEvents(options: DispatchOptions): Promise<OutboxRow[]> {
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 500);
  const ids = options.ids?.filter((id) => UUID_RE.test(id));
  if (options.ids && ids?.length === 0) return [];
  const idFilter = ids ? Prisma.sql`AND id = ANY(${ids}::uuid[])` : Prisma.empty;
  const typeFilter = options.types?.length ? Prisma.sql`AND "eventType" = ANY(${[...options.types]}::text[])` : Prisma.empty;
  return db.$queryRaw<OutboxRow[]>`
    UPDATE "OutboxEvent" SET status = 'PROCESSING', "lockedUntil" = now() + make_interval(secs => ${LOCK_SECONDS}), "updatedAt" = now()
    WHERE id IN (
      SELECT id FROM "OutboxEvent"
      WHERE (
        (status IN ('PENDING', 'FAILED') AND "nextRunAt" <= now())
        OR (status = 'PROCESSING' AND "lockedUntil" < now())
      ) ${idFilter} ${typeFilter}
      ORDER BY "nextRunAt", id
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED
    )
    RETURNING id, "eventType", "aggregateType", "aggregateId", payload, attempts, "createdAt"`;
}

function envelope(row: OutboxRow): OutboxEventEnvelope {
  return {
    id: row.id,
    type: row.eventType,
    aggregateType: row.aggregateType,
    aggregateId: row.aggregateId,
    payload: row.payload,
    attempts: row.attempts,
    createdAt: row.createdAt,
  };
}

function errorText(error: unknown): string {
  const text = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return text.slice(0, 2000);
}

/** Run every consumer of one claimed event in-process and record the outcome. */
async function deliverInProcess(row: OutboxRow): Promise<"done" | "retrying" | "dead"> {
  const event = envelope(row);
  const failures: string[] = [];
  for (const consumer of listConsumers(row.eventType)) {
    try {
      await consumer.handler(event);
    } catch (error) {
      failures.push(`[${consumer.id}] ${errorText(error)}`);
      logger.warn({ err: error, eventId: row.id, eventType: row.eventType, consumer: consumer.id }, "outbox consumer failed");
    }
  }
  if (failures.length === 0) {
    await markDone(row.id);
    return "done";
  }
  return markFailed(row, failures.join("\n").slice(0, 4000));
}

async function markDone(id: string): Promise<void> {
  await db.outboxEvent.update({
    where: { id },
    data: { status: "DONE", processedAt: new Date(), lockedUntil: null, lastError: null },
  });
}

/** Record a failed attempt: retry with backoff, or DEAD (with an alert) when attempts run out. */
export async function markFailed(row: Pick<OutboxRow, "id" | "eventType" | "attempts">, lastError: string): Promise<"retrying" | "dead"> {
  const attempts = row.attempts + 1;
  if (attempts >= OUTBOX_MAX_ATTEMPTS) {
    await db.outboxEvent.update({
      where: { id: row.id },
      data: { status: "DEAD", attempts, lastError, lockedUntil: null },
    });
    reportError(new Error(`Outbox event ${row.eventType} is DEAD after ${attempts} attempts`), {
      alert: "outbox.dead",
      eventId: row.id,
      eventType: row.eventType,
      lastError,
    });
    return "dead";
  }
  await db.outboxEvent.update({
    where: { id: row.id },
    data: {
      status: "FAILED",
      attempts,
      lastError,
      lockedUntil: null,
      nextRunAt: new Date(Date.now() + backoffSeconds(attempts) * 1000),
    },
  });
  return "retrying";
}

/**
 * Deliver due events. In-process driver: run consumers now. Inngest driver: publish each event
 * to Inngest (event id = OutboxEvent id, so a re-publish is de-duplicated) and mark it DONE;
 * Inngest then runs each consumer with retries and marks the event DEAD if one gives up.
 */
export async function dispatchPendingEvents(options: DispatchOptions = {}): Promise<DispatchResult> {
  const rows = await claimDueEvents(options);
  const result: DispatchResult = { claimed: rows.length, done: 0, retrying: 0, dead: 0, published: 0 };
  if (rows.length === 0) return result;

  if (env.jobsDriver === "inngest") {
    const { publishToInngest } = await import("./inngest");
    for (const row of rows) {
      try {
        await publishToInngest(envelope(row));
        await markDone(row.id);
        result.published += 1;
      } catch (error) {
        const outcome = await markFailed(row, `publish failed: ${errorText(error)}`);
        result[outcome === "dead" ? "dead" : "retrying"] += 1;
      }
    }
    return result;
  }

  for (const row of rows) {
    const outcome = await deliverInProcess(row);
    result[outcome] += 1;
  }
  return result;
}

// ── Dead letters and replay ────────────────────────────────────────────────────────────────

export type OutboxEventDto = {
  id: string;
  type: string;
  aggregateType: string;
  aggregateId: string;
  payload: unknown;
  status: OutboxEventStatus;
  attempts: number;
  nextRunAt: Date;
  lastError: string | null;
  processedAt: Date | null;
  dedupeKey: string | null;
  createdAt: Date;
};

type OutboxModel = Prisma.OutboxEventGetPayload<object>;

function toDto(r: OutboxModel): OutboxEventDto {
  return {
    id: r.id,
    type: r.eventType,
    aggregateType: r.aggregateType,
    aggregateId: r.aggregateId,
    payload: r.payload,
    status: r.status,
    attempts: r.attempts,
    nextRunAt: r.nextRunAt,
    lastError: r.lastError,
    processedAt: r.processedAt,
    dedupeKey: r.dedupeKey,
    createdAt: r.createdAt,
  };
}

export async function getOutboxEvent(id: string): Promise<OutboxEventDto | null> {
  if (!UUID_RE.test(id)) return null;
  const row = await db.outboxEvent.findUnique({ where: { id } });
  return row ? toDto(row) : null;
}

/** Dead-letter view and event browser (admin, §7.2), newest first. */
export async function listOutboxEvents(
  input: { status?: OutboxEventStatus | undefined; type?: string | undefined; cursor?: string | null | undefined; limit?: number | undefined } = {},
): Promise<{ items: OutboxEventDto[]; nextCursor: string | null }> {
  const limit = Math.min(Math.max(input.limit ?? 20, 1), 100);
  const where: Prisma.OutboxEventWhereInput = {};
  if (input.status) where.status = input.status;
  if (input.type) where.eventType = input.type;
  if (input.cursor) {
    if (!UUID_RE.test(input.cursor)) throw new AppError("VALIDATION", "Invalid cursor.");
    where.id = { lt: input.cursor };
  }
  const rows = await db.outboxEvent.findMany({ where, orderBy: { id: "desc" }, take: limit + 1 });
  const page = rows.slice(0, limit);
  return { items: page.map(toDto), nextCursor: rows.length > limit ? (page.at(-1)?.id ?? null) : null };
}

/**
 * Put a DEAD (or FAILED) event back in the queue with a fresh retry budget (audited
 * `outbox.replay`). The caller checks the admin permission first. Consumers are idempotent, so
 * a replay never duplicates work that already succeeded.
 */
export async function replayOutboxEvent(
  tx: Tx,
  actor: AuditActor,
  id: string,
  options: { requestId?: string | null | undefined; ipHash?: string | null | undefined; reason?: string | null | undefined } = {},
): Promise<OutboxEventDto> {
  if (!UUID_RE.test(id)) throw new AppError("NOT_FOUND", "Event not found.");
  await tx.$queryRaw`SELECT id FROM "OutboxEvent" WHERE id = ${id}::uuid FOR UPDATE`;
  const row = await tx.outboxEvent.findUnique({ where: { id } });
  if (!row) throw new AppError("NOT_FOUND", "Event not found.");
  if (row.status !== "DEAD" && row.status !== "FAILED") {
    throw new AppError("INVALID_STATE_TRANSITION", `Only dead or failed events can be replayed (this one is ${row.status}).`);
  }
  const updated = await tx.outboxEvent.update({
    where: { id },
    data: { status: "PENDING", attempts: 0, nextRunAt: new Date(), lockedUntil: null, processedAt: null },
  });
  await recordAudit(tx, {
    actor,
    action: "outbox.replay",
    entityType: "OutboxEvent",
    entityId: id,
    before: { status: row.status, attempts: row.attempts, lastError: row.lastError },
    after: { status: updated.status, attempts: updated.attempts },
    reason: options.reason,
    requestId: options.requestId,
    ipHash: options.ipHash,
  });
  onCommit(tx, nudge);
  return toDto(updated);
}
