/**
 * ASTITVA reference + demo seed (§8.17 rule 5). Idempotent: safe to run any number of times.
 *
 *   pnpm db:seed            (prisma db seed → tsx prisma/seed.ts)
 *
 * Reference seed (every environment):
 *   - Phase 1 Setting defaults (8.14, 8.18). Existing values are never overwritten, so a value
 *     changed by staff survives a re-seed. Each created default writes a SYSTEM AuditLog row.
 *
 * Demo seed (ONLY when APP_ENV is local, preview or staging):
 *   - one demo staff account per role, named "Demo Owner", "Demo Catalogue", ..., with emails at
 *     example.invalid (a reserved TLD that can never receive mail). Passwords come from
 *     SEED_STAFF_PASSWORD; without it a documented development-only fallback is used and printed.
 *   - NO TOTP is pre-enrolled: every demo staff member enrols at first login (§10.4).
 *   - User has no isDemo column (§8.1 lists the isDemo tables); the "Demo" names and the
 *     example.invalid domain mark these accounts.
 *
 * Never seeded here: artisans, products, prices, payments or any other record that could be
 * mistaken for a real one (founder honesty rule).
 */
import { hash } from "@node-rs/argon2";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma, type StaffRole } from "../src/generated/prisma/client";

// Development-only fallback when SEED_STAFF_PASSWORD is unset (printed on use). Demo accounts
// exist only in local, preview and staging, never in production.
const DEV_FALLBACK_STAFF_PASSWORD = "astitva-demo-staff-only";

const MIB = 1024 * 1024;

/**
 * Phase 1 Setting defaults. Values are the specification's starting values (adjustable;
 * "illustrative" ones are marked in the spec). Money and policy settings (deposit, refund
 * thresholds, FX) are founder decisions for Phase 3 and are deliberately not seeded.
 * Keys must match the platform module's typed settings registry.
 */
function settingDefaults(appEnv: string): ReadonlyArray<{ key: string; value: Prisma.InputJsonValue }> {
  return [
    // Auth (§8.3 AuthToken CHECKOUT_CODE, §8.14)
    { key: "auth.checkoutCodeTtlMinutes", value: 10 },
    { key: "auth.checkoutCodeMaxAttempts", value: 5 },
    // Optional IP allowlist for /admin (§10.4). Empty = no restriction.
    { key: "admin.ipAllowlist", value: [] },
    // 3D defaults (§8.18 "Settings added"; seeded with the reference seed, §8.17)
    { key: "media3d.glbTargetBytes", value: 3 * MIB },
    { key: "media3d.glbHardCapBytes", value: 6 * MIB },
    { key: "media3d.textureMaxPx", value: 2048 },
    { key: "media3d.textureMobilePx", value: 1024 },
    { key: "media3d.triangleTarget", value: 150_000 },
    { key: "media3d.scaleToleranceBps", value: 200 },
    { key: "media3d.environmentMaxBytes", value: 8 * MIB },
    { key: "media3d.qaOverdueWorkingDays", value: 5 },
    { key: "media3d.publishRequiresSecondPerson", value: false },
    { key: "viewingRoom.maxPieces", value: 9 },
    { key: "viewingRoom.minPiecesToOpen", value: 7 },
    // Demo pieces may appear in the room before launch; off in production (§8.18 rule 6).
    { key: "viewingRoom.allowDemo", value: appEnv !== "production" },
  ];
}

const DEMO_STAFF: ReadonlyArray<{ role: StaffRole; name: string; email: string }> = [
  { role: "OWNER", name: "Demo Owner", email: "demo.owner@example.invalid" },
  { role: "ADMIN", name: "Demo Admin", email: "demo.admin@example.invalid" },
  { role: "OPERATIONS", name: "Demo Operations", email: "demo.operations@example.invalid" },
  { role: "FINANCE", name: "Demo Finance", email: "demo.finance@example.invalid" },
  { role: "CATALOGUE", name: "Demo Catalogue", email: "demo.catalogue@example.invalid" },
  { role: "CONTENT", name: "Demo Content", email: "demo.content@example.invalid" },
  { role: "SUPPORT", name: "Demo Support", email: "demo.support@example.invalid" },
];

const DEMO_ENVS = new Set(["local", "preview", "staging"]);

async function seedSettings(db: PrismaClient, appEnv: string): Promise<number> {
  let created = 0;
  for (const { key, value } of settingDefaults(appEnv)) {
    const didCreate = await db.$transaction(async (tx) => {
      const existing = await tx.setting.findUnique({ where: { key }, select: { id: true } });
      if (existing) return false;
      const row = await tx.setting.create({ data: { key, value } });
      await tx.auditLog.create({
        data: {
          actorType: "SYSTEM",
          action: "setting.seed_default",
          entityType: "Setting",
          entityId: row.id,
          after: { key, value },
          reason: "Reference seed (§8.17)",
        },
      });
      return true;
    });
    if (didCreate) created += 1;
  }
  return created;
}

async function seedDemoStaff(db: PrismaClient): Promise<number> {
  const fromEnv = process.env["SEED_STAFF_PASSWORD"];
  const password = fromEnv && fromEnv.length > 0 ? fromEnv : DEV_FALLBACK_STAFF_PASSWORD;
  if (password.length < 10 || password.length > 128) {
    throw new Error("SEED_STAFF_PASSWORD must be 10 to 128 characters (§10.2)");
  }
  if (!fromEnv) {
    console.warn(
      `[seed] SEED_STAFF_PASSWORD not set; demo staff use the development-only password "${DEV_FALLBACK_STAFF_PASSWORD}".`,
    );
  }

  // Argon2id at the OWASP minimum (§10.2); parameters are stored in the hash string.
  // @node-rs/argon2 defaults to Argon2id.
  const passwordHash = await hash(password, { memoryCost: 19_456, timeCost: 2, parallelism: 1 });

  let created = 0;
  for (const staff of DEMO_STAFF) {
    const didCreate = await db.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { email: staff.email }, select: { id: true } });
      if (existing) {
        // Keep the account as it is (password, TOTP enrolment) but make sure its role link exists.
        await tx.staffMember.upsert({
          where: { userId: existing.id },
          update: {},
          create: { userId: existing.id, role: staff.role },
        });
        return false;
      }
      const user = await tx.user.create({
        data: {
          kind: "STAFF",
          email: staff.email,
          name: staff.name,
          emailVerifiedAt: new Date(),
          passwordHash,
          staffMember: { create: { role: staff.role } },
        },
        select: { id: true, staffMember: { select: { id: true } } },
      });
      await tx.auditLog.create({
        data: {
          actorType: "SYSTEM",
          action: "staff.seed_demo",
          entityType: "StaffMember",
          entityId: user.staffMember?.id ?? user.id,
          after: { email: staff.email, name: staff.name, role: staff.role },
          reason: "Demo seed (§8.17); not a real staff member",
        },
      });
      return true;
    });
    if (didCreate) created += 1;
  }
  return created;
}

async function main(): Promise<void> {
  const connectionString = process.env["DATABASE_URL"];
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  const appEnv = process.env["APP_ENV"] ?? "local";

  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const settings = await seedSettings(db, appEnv);
    console.log(`[seed] settings: ${settings} default(s) created (existing values kept)`);

    if (DEMO_ENVS.has(appEnv)) {
      const staff = await seedDemoStaff(db);
      console.log(
        `[seed] demo staff: ${staff} account(s) created (${DEMO_STAFF.length} total, @example.invalid); TOTP is enrolled at first login`,
      );
    } else {
      console.log(`[seed] APP_ENV=${appEnv}: demo staff not seeded`);
    }
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("[seed] failed", error);
  process.exitCode = 1;
});
