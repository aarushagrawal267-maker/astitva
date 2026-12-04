import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db/client";

// Runs against DATABASE_URL_TEST (test/setup.ts). Every row uses a random email or hash and is
// removed afterwards, except AuditLog rows, which are append-only by design (§8.1).

const RUN = randomBytes(4).toString("hex");
const createdUserIds: string[] = [];

function email(label: string): string {
  return `db-test-${label}-${RUN}-${randomBytes(3).toString("hex")}@example.invalid`;
}

function tokenHash(): string {
  return randomBytes(32).toString("hex");
}

async function createUser(label: string, kind: "CUSTOMER" | "STAFF" = "CUSTOMER") {
  const user = await db.user.create({ data: { kind, email: email(label) } });
  createdUserIds.push(user.id);
  return user;
}

function uniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

afterAll(async () => {
  const userIds = createdUserIds;
  await db.approvalRequest.deleteMany({ where: { requestedById: { in: userIds } } });
  await db.twoFactorCredential.deleteMany({ where: { userId: { in: userIds } } });
  await db.session.deleteMany({ where: { userId: { in: userIds } } });
  await db.authToken.deleteMany({ where: { userId: { in: userIds } } });
  await db.staffMember.deleteMany({ where: { userId: { in: userIds } } });
  await db.user.deleteMany({ where: { id: { in: userIds } } });
  await db.$disconnect();
});

describe("database client", () => {
  it("connects to the test database with the Phase 1 schema applied", async () => {
    const rows = await db.$queryRaw<Array<{ ok: number; db: string }>>`SELECT 1::int AS ok, current_database() AS db`;
    expect(rows[0]?.ok).toBe(1);
    expect(rows[0]?.db).toMatch(/test/);
    const ext = await db.$queryRaw<Array<{ extname: string }>>`SELECT extname FROM pg_extension WHERE extname = 'citext'`;
    expect(ext).toHaveLength(1);
  });

  it("generates UUIDv7 ids", async () => {
    const user = await createUser("uuid");
    expect(user.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe("unique constraints", () => {
  it("User.email is unique regardless of case (citext)", async () => {
    const user = await createUser("case");
    const shouted = user.email.toUpperCase();
    const error = await db.user.create({ data: { kind: "CUSTOMER", email: shouted } }).catch((e: unknown) => e);
    expect(uniqueViolation(error)).toBe(true);
    const found = await db.user.findUnique({ where: { email: shouted } });
    expect(found?.id).toBe(user.id);
  });

  it("Session.tokenHash is unique", async () => {
    const user = await createUser("session");
    const hash = tokenHash();
    const expiresAt = new Date(Date.now() + 60_000);
    await db.session.create({ data: { userId: user.id, kind: "CUSTOMER", tokenHash: hash, expiresAt } });
    const error = await db.session
      .create({ data: { userId: user.id, kind: "CUSTOMER", tokenHash: hash, expiresAt } })
      .catch((e: unknown) => e);
    expect(uniqueViolation(error)).toBe(true);
  });

  it("AuthToken.tokenHash is unique", async () => {
    const user = await createUser("token");
    const hash = tokenHash();
    const expiresAt = new Date(Date.now() + 60_000);
    await db.authToken.create({ data: { purpose: "EMAIL_VERIFY", tokenHash: hash, userId: user.id, expiresAt } });
    const error = await db.authToken
      .create({ data: { purpose: "PASSWORD_RESET", tokenHash: hash, userId: user.id, expiresAt } })
      .catch((e: unknown) => e);
    expect(uniqueViolation(error)).toBe(true);
  });

  it("StaffMember.userId and TwoFactorCredential (userId, type) are unique", async () => {
    const user = await createUser("staff", "STAFF");
    await db.staffMember.create({ data: { userId: user.id, role: "SUPPORT" } });
    const dupStaff = await db.staffMember
      .create({ data: { userId: user.id, role: "OWNER" } })
      .catch((e: unknown) => e);
    expect(uniqueViolation(dupStaff)).toBe(true);

    await db.twoFactorCredential.create({ data: { userId: user.id, secretEncrypted: "enc:a" } });
    const dup2fa = await db.twoFactorCredential
      .create({ data: { userId: user.id, type: "TOTP", secretEncrypted: "enc:b" } })
      .catch((e: unknown) => e);
    expect(uniqueViolation(dup2fa)).toBe(true);
  });

  it("OutboxEvent.dedupeKey is unique when set", async () => {
    const dedupeKey = `db-test-${RUN}-${randomUUID()}`;
    const data = { aggregateType: "Test", aggregateId: randomUUID(), eventType: "test.event", payload: {}, dedupeKey };
    const first = await db.outboxEvent.create({ data });
    const error = await db.outboxEvent.create({ data }).catch((e: unknown) => e);
    expect(uniqueViolation(error)).toBe(true);
    await db.outboxEvent.delete({ where: { id: first.id } });
  });
});

describe("database-enforced rules", () => {
  it("ApprovalRequest rejects a checker who is the maker (CHECK)", async () => {
    const maker = await createUser("maker", "STAFF");
    const request = await db.approvalRequest.create({
      data: {
        kind: "STAFF_ROLE_CHANGE",
        entityType: "StaffMember",
        entityId: randomUUID(),
        payload: { role: "ADMIN" },
        requestedById: maker.id,
        expiresAt: new Date(Date.now() + 72 * 3600_000),
      },
    });
    const error = await db.approvalRequest
      .update({
        where: { id: request.id },
        data: { status: "APPROVED", decidedById: maker.id, decidedAt: new Date() },
      })
      .catch((e: unknown) => e);
    expect(String(error)).toMatch(/ApprovalRequest_distinct_checker_check/);
  });

  it("AuditLog is append-only (trigger)", async () => {
    const row = await db.auditLog.create({
      data: { actorType: "SYSTEM", action: "test.db_append_only", entityType: "Test", entityId: RUN },
    });
    const updateError = await db.auditLog
      .update({ where: { id: row.id }, data: { reason: "rewrite history" } })
      .catch((e: unknown) => e);
    expect(String(updateError)).toMatch(/append-only/);
    const deleteError = await db.auditLog.delete({ where: { id: row.id } }).catch((e: unknown) => e);
    expect(String(deleteError)).toMatch(/append-only/);
  });

  it("a STAFF session must belong to a user (CHECK)", async () => {
    const error = await db.session
      .create({
        data: { kind: "STAFF", tokenHash: tokenHash(), expiresAt: new Date(Date.now() + 60_000) },
      })
      .catch((e: unknown) => e);
    expect(String(error)).toMatch(/Session_(subject|staff_user)_check/);
  });
});
