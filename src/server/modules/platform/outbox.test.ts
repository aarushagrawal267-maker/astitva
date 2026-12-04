import { randomUUID } from "node:crypto";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { withTransaction } from "@/server/core/tx";
import { db } from "@/server/db/client";
import {
  backoffSeconds,
  dispatchPendingEvents,
  enqueueEvent,
  OUTBOX_MAX_ATTEMPTS,
  registerConsumer,
  replayOutboxEvent,
  unregisterConsumers,
  type OutboxEventEnvelope,
} from "./outbox";
import { RUN } from "./test-helpers";

// Every event here uses a run-unique type and is dispatched by id, so parallel test runs in the
// shared database never deliver each other's events.
const TYPE = `ptest.r${RUN}`;
const CONSUMER_PREFIX = `ptest-${RUN}`;
const created = new Set<string>();

async function idsFor(aggregateId: string): Promise<string[]> {
  const rows = await db.outboxEvent.findMany({ where: { aggregateId }, select: { id: true } });
  rows.forEach((r) => created.add(r.id));
  return rows.map((r) => r.id);
}

afterEach(() => unregisterConsumers(CONSUMER_PREFIX));
afterAll(async () => {
  await db.outboxEvent.deleteMany({ where: { id: { in: [...created] } } });
});

describe("enqueueEvent", () => {
  it("writes the event in the transaction and drops it on rollback", async () => {
    const aggregateId = randomUUID();
    await withTransaction(async (tx) => {
      await enqueueEvent(tx, { type: TYPE, aggregateType: "Test", aggregateId, payload: { n: 1 } });
      throw new Error("rollback");
    }).catch(() => undefined);
    expect(await idsFor(aggregateId)).toHaveLength(0);

    await withTransaction((tx) => enqueueEvent(tx, { type: TYPE, aggregateType: "Test", aggregateId, payload: { n: 2 } }));
    const ids = await idsFor(aggregateId);
    expect(ids).toHaveLength(1);
    const row = await db.outboxEvent.findUniqueOrThrow({ where: { id: ids[0]! } });
    expect(row).toMatchObject({ status: "PENDING", attempts: 0, eventType: TYPE, payload: { n: 2 } });
  });

  it("de-duplicates on dedupeKey, within one transaction and across transactions", async () => {
    const aggregateId = randomUUID();
    const dedupeKey = `ptest-${RUN}-${randomUUID()}`;
    const input = { type: TYPE, aggregateType: "Test", aggregateId, payload: {}, dedupeKey };
    await withTransaction(async (tx) => {
      await enqueueEvent(tx, input);
      await enqueueEvent(tx, input); // no error, no second row, transaction still usable
      await tx.$queryRaw`SELECT 1`;
    });
    await withTransaction((tx) => enqueueEvent(tx, input));
    expect(await idsFor(aggregateId)).toHaveLength(1);
  });
});

describe("dispatchPendingEvents (in-process driver)", () => {
  it("runs every consumer once and marks the event DONE", async () => {
    const seen: OutboxEventEnvelope[] = [];
    registerConsumer(TYPE, async (e) => void seen.push(e), { id: `${CONSUMER_PREFIX}-a` });
    registerConsumer(TYPE, async (e) => void seen.push(e), { id: `${CONSUMER_PREFIX}-b` });
    const aggregateId = randomUUID();
    await withTransaction((tx) => enqueueEvent(tx, { type: TYPE, aggregateType: "Test", aggregateId, payload: { x: "y" } }));
    const ids = await idsFor(aggregateId);

    const result = await dispatchPendingEvents({ ids });
    expect(result).toMatchObject({ claimed: 1, done: 1, retrying: 0, dead: 0 });
    expect(seen).toHaveLength(2);
    expect(seen[0]).toMatchObject({ id: ids[0], type: TYPE, aggregateId, payload: { x: "y" }, attempts: 0 });
    const row = await db.outboxEvent.findUniqueOrThrow({ where: { id: ids[0]! } });
    expect(row.status).toBe("DONE");
    expect(row.processedAt).not.toBeNull();

    // A second dispatch finds nothing to do: an event is delivered once.
    expect((await dispatchPendingEvents({ ids })).claimed).toBe(0);
    expect(seen).toHaveLength(2);
  });

  it("retries a failed consumer with backoff, goes DEAD when attempts run out, and replays", async () => {
    let fail = true;
    let calls = 0;
    registerConsumer(
      TYPE,
      async () => {
        calls += 1;
        if (fail) throw new Error("provider down");
      },
      { id: `${CONSUMER_PREFIX}-flaky` },
    );
    const aggregateId = randomUUID();
    await withTransaction((tx) => enqueueEvent(tx, { type: TYPE, aggregateType: "Test", aggregateId, payload: {} }));
    const [id] = await idsFor(aggregateId);

    const first = await dispatchPendingEvents({ ids: [id!] });
    expect(first).toMatchObject({ claimed: 1, retrying: 1 });
    let row = await db.outboxEvent.findUniqueOrThrow({ where: { id: id! } });
    expect(row.status).toBe("FAILED");
    expect(row.attempts).toBe(1);
    expect(row.lastError).toMatch(/provider down/);
    expect(row.nextRunAt.getTime()).toBeGreaterThan(Date.now());
    // Not due yet: the backoff holds it back.
    expect((await dispatchPendingEvents({ ids: [id!] })).claimed).toBe(0);

    // Jump to the last attempt.
    await db.outboxEvent.update({ where: { id: id! }, data: { attempts: OUTBOX_MAX_ATTEMPTS - 1, nextRunAt: new Date() } });
    const last = await dispatchPendingEvents({ ids: [id!] });
    expect(last).toMatchObject({ claimed: 1, dead: 1 });
    row = await db.outboxEvent.findUniqueOrThrow({ where: { id: id! } });
    expect(row.status).toBe("DEAD");
    expect(row.attempts).toBe(OUTBOX_MAX_ATTEMPTS);
    // DEAD events are never picked up again by the sweep.
    expect((await dispatchPendingEvents({ ids: [id!] })).claimed).toBe(0);

    // Replay (audited) puts it back with a fresh budget; this time the consumer succeeds.
    fail = false;
    const replayed = await withTransaction((tx) =>
      replayOutboxEvent(tx, { kind: "system", source: "job", name: "outbox.test" }, id!, { reason: "test replay" }),
    );
    expect(replayed).toMatchObject({ status: "PENDING", attempts: 0 });
    expect(await db.auditLog.count({ where: { action: "outbox.replay", entityId: id! } })).toBe(1);
    expect(await dispatchPendingEvents({ ids: [id!] })).toMatchObject({ claimed: 1, done: 1 });
    expect((await db.outboxEvent.findUniqueOrThrow({ where: { id: id! } })).status).toBe("DONE");
    expect(calls).toBe(3);
  });

  it("refuses to replay an event that is not dead or failed", async () => {
    const aggregateId = randomUUID();
    await withTransaction((tx) => enqueueEvent(tx, { type: TYPE, aggregateType: "Test", aggregateId, payload: {} }));
    const [id] = await idsFor(aggregateId);
    const error = await withTransaction((tx) =>
      replayOutboxEvent(tx, { kind: "system", source: "job", name: "outbox.test" }, id!),
    ).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "INVALID_STATE_TRANSITION" });
  });

  it("two concurrent dispatchers never claim the same event", async () => {
    let calls = 0;
    registerConsumer(TYPE, async () => void (calls += 1), { id: `${CONSUMER_PREFIX}-count` });
    const aggregateId = randomUUID();
    await withTransaction(async (tx) => {
      for (let i = 0; i < 5; i++) await enqueueEvent(tx, { type: TYPE, aggregateType: "Test", aggregateId, payload: { i } });
    });
    const ids = await idsFor(aggregateId);
    const [a, b] = await Promise.all([dispatchPendingEvents({ ids }), dispatchPendingEvents({ ids })]);
    expect(a.claimed + b.claimed).toBe(5);
    expect(calls).toBe(5);
  });
});

describe("backoffSeconds", () => {
  it("grows exponentially and is capped at one hour", () => {
    const mid = () => 0.5;
    expect(backoffSeconds(1, mid)).toBe(30);
    expect(backoffSeconds(2, mid)).toBe(60);
    expect(backoffSeconds(3, mid)).toBe(120);
    expect(backoffSeconds(20, mid)).toBe(3600);
  });
});
