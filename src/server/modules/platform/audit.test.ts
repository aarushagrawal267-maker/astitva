import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { withTransaction } from "@/server/core/tx";
import { db } from "@/server/db/client";
import { auditDiff, listAuditLog, recordAudit } from "./audit";
import { createStaffActor, RUN } from "./test-helpers";

describe("recordAudit", () => {
  it("is written in the caller's transaction and rolls back with it", async () => {
    const entityId = `rollback-${RUN}-${randomUUID()}`;
    const boom = new Error("rollback please");
    const error = await withTransaction(async (tx) => {
      await recordAudit(tx, {
        actor: { kind: "system", source: "job", name: "audit.test" },
        action: "test.audit_rollback",
        entityType: "Test",
        entityId,
        after: { value: 1 },
      });
      // Visible inside the transaction...
      expect(await tx.auditLog.count({ where: { entityId } })).toBe(1);
      throw boom;
    }).catch((e: unknown) => e);
    expect(error).toBe(boom);
    // ...and gone once it rolled back.
    expect(await db.auditLog.count({ where: { entityId } })).toBe(0);
  });

  it("commits with the transaction, records the actor and stores only changed, redacted fields", async () => {
    const actor = await createStaffActor("audit");
    const entityId = `commit-${RUN}-${randomUUID()}`;
    await withTransaction((tx) =>
      recordAudit(tx, {
        actor,
        action: "test.audit_commit",
        entityType: "Test",
        entityId,
        before: { name: "Old", passwordHash: "argon2-old", unchanged: true, bank: { accountNumber: "1111" } },
        after: { name: "New", passwordHash: "argon2-new", unchanged: true, bank: { accountNumber: "2222" } },
        requestId: "req_test_123456",
        ipHash: "iphash",
      }),
    );
    const rows = await db.auditLog.findMany({ where: { entityId } });
    expect(rows).toHaveLength(1);
    const row = rows[0]!;
    expect(row.actorType).toBe("STAFF");
    expect(row.actorUserId).toBe(actor.userId);
    expect(row.actorRole).toBe("OWNER");
    expect(row.requestId).toBe("req_test_123456");
    expect(row.before).toEqual({ name: "Old", passwordHash: "[REDACTED]", bank: "[REDACTED]" });
    expect(row.after).toEqual({ name: "New", passwordHash: "[REDACTED]", bank: "[REDACTED]" });
    expect(JSON.stringify([row.before, row.after])).not.toMatch(/argon2|1111|2222/);

    const page = await listAuditLog({ entityType: "Test", entityId });
    expect(page.items.map((i) => i.id)).toEqual([row.id]);
  });
});

describe("auditDiff", () => {
  it("keeps only changed keys and redacts nested secrets", () => {
    const { before, after } = auditDiff(
      { a: 1, b: { totpSecret: "x", label: "l" }, c: new Date("2026-01-01T00:00:00Z"), big: 10n },
      { a: 1, b: { totpSecret: "y", label: "m" }, c: new Date("2026-01-02T00:00:00Z"), big: 10n },
    );
    expect(before).toEqual({ b: { totpSecret: "[REDACTED]", label: "l" }, c: "2026-01-01T00:00:00.000Z" });
    expect(after).toEqual({ b: { totpSecret: "[REDACTED]", label: "m" }, c: "2026-01-02T00:00:00.000Z" });
  });

  it("redacts non-object snapshots whole-sale when only one side exists", () => {
    expect(auditDiff(undefined, { token: "t", ok: 1 })).toEqual({ before: null, after: { token: "[REDACTED]", ok: 1 } });
  });
});
