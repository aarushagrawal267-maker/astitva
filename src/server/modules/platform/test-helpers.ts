// Test-only helpers shared by the platform module's vitest files (not exported from index.ts).
import { randomBytes, randomUUID } from "node:crypto";
import type { Actor } from "@/server/core/context";
import { db } from "@/server/db/client";

export const RUN = randomBytes(4).toString("hex");

export type StaffActor = Extract<Actor, { kind: "staff" }>;

/** A STAFF user row plus a staff Actor for it. Rows are left in place when audited (append-only). */
export async function createStaffActor(label: string): Promise<StaffActor> {
  const user = await db.user.create({
    data: { kind: "STAFF", email: `platform-test-${label}-${RUN}-${randomBytes(3).toString("hex")}@example.invalid` },
  });
  return {
    kind: "staff",
    userId: user.id,
    staffId: randomUUID(),
    sessionId: randomUUID(),
    roles: ["OWNER"],
    permissions: new Set(),
    stepUpAt: new Date(),
  };
}
