import "server-only";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import type { AuditActor } from "@/server/core/context";
import { env } from "@/server/core/env";
import { AppError, fromZodError } from "@/server/core/errors";
import { logger } from "@/server/core/logger";
import type { Tx } from "@/server/core/tx";
import { db } from "@/server/db/client";
import { recordAudit } from "./audit";

/**
 * Typed registry of business settings (§7.13, §8.14 Setting, §15.9). Each key has a Zod schema
 * and a default; rows exist only once someone changes a value. Changes are versioned
 * (optimistic lock, §7.6) and audited. Other modules add their own keys with `defineSetting`.
 */

export type SettingGroup = "site" | "viewingRoom" | "media3d" | "commerce" | "auth" | "experience" | "search" | "other";

export type SettingDefinition<S extends z.ZodType = z.ZodType> = {
  schema: S;
  /** a value, or a function for environment-dependent defaults */
  defaultValue: z.output<S> | (() => z.output<S>);
  description: string;
  group: SettingGroup;
  /** money and policy keys require step-up to change (§15.9) */
  requiresStepUp?: boolean;
  /** FINANCE proposes changes to this key through an ApprovalRequest SETTING_CHANGE (§15.9) */
  financial?: boolean;
};

function setting<S extends z.ZodType>(def: SettingDefinition<S>): SettingDefinition<S> {
  return def;
}

const MiB = 1024 * 1024;
const minutes = (max: number) => z.number().int().min(1).max(max);
const days = z.number().int().min(0).max(365);

/** Phase 1 settings, with the starting values the spec gives (§8.14, §8.18, §11.5, §11.6). */
export const SETTINGS = {
  "maintenance.enabled": setting({
    schema: z.boolean(),
    defaultValue: false,
    description: "Show the maintenance page to visitors (admin stays reachable).",
    group: "site",
    requiresStepUp: true,
  }),
  "viewingRoom.minPiecesToOpen": setting({
    schema: z.number().int().min(1).max(50),
    defaultValue: 7,
    description: "Rendering placements needed before /viewing-room opens (Founder decision #37).",
    group: "viewingRoom",
  }),
  "viewingRoom.maxPieces": setting({
    schema: z.number().int().min(1).max(50),
    defaultValue: 9,
    description: "More pieces than this in a release is a warning (§8.18 rule 7).",
    group: "viewingRoom",
  }),
  "viewingRoom.allowDemo": setting({
    schema: z.boolean(),
    defaultValue: () => !env.isProduction,
    description: "Allow demo pieces in a LIVE release (pre-launch only; off in production).",
    group: "viewingRoom",
    requiresStepUp: true,
  }),
  "media3d.glbTargetBytes": setting({
    schema: z.number().int().min(1),
    defaultValue: 3 * MiB,
    description: "Target size of a served GLB.",
    group: "media3d",
  }),
  "media3d.glbHardCapBytes": setting({
    schema: z.number().int().min(1),
    defaultValue: 6 * MiB,
    description: "Hard cap of a served GLB (ASSET_OVER_BUDGET above it).",
    group: "media3d",
  }),
  "media3d.textureMaxPx": setting({
    schema: z.number().int().min(64).max(8192),
    defaultValue: 2048,
    description: "Largest texture edge.",
    group: "media3d",
  }),
  "media3d.textureMobilePx": setting({
    schema: z.number().int().min(64).max(8192),
    defaultValue: 1024,
    description: "Largest texture edge of the mobile rendition.",
    group: "media3d",
  }),
  "media3d.triangleTarget": setting({
    schema: z.number().int().min(1),
    defaultValue: 150_000,
    description: "Triangle budget per model (tune in the prototype).",
    group: "media3d",
  }),
  "media3d.scaleToleranceBps": setting({
    schema: z.number().int().min(0).max(10_000),
    defaultValue: 200,
    description: "Allowed difference between model bounds and recorded dimensions.",
    group: "media3d",
  }),
  "media3d.environmentMaxBytes": setting({
    schema: z.number().int().min(1),
    defaultValue: 8 * MiB,
    description: "Size budget of a Viewing Room environment.",
    group: "media3d",
  }),
  "media3d.qaOverdueWorkingDays": setting({
    schema: z.number().int().min(1).max(60),
    defaultValue: 5,
    description: "A model awaiting QA longer than this alerts CATALOGUE.",
    group: "media3d",
  }),
  "media3d.publishRequiresSecondPerson": setting({
    schema: z.boolean(),
    defaultValue: false,
    description: "Representative models and spin sets need a second person to publish.",
    group: "media3d",
    requiresStepUp: true,
  }),
  "deposit.defaultBps": setting({
    schema: z.number().int().min(0).max(10_000),
    defaultValue: 5000,
    description: "Deposit as basis points of the order total (§11.5).",
    group: "commerce",
    requiresStepUp: true,
    financial: true,
  }),
  "deposit.thresholdInrMinor": setting({
    schema: z.number().int().min(0),
    // Illustrative ₹1,50,000 (§11.5); the founders set the real value.
    defaultValue: 15_000_000,
    description: "Catalogue orders at or above this INR total (minor units) pay a deposit.",
    group: "commerce",
    requiresStepUp: true,
    financial: true,
  }),
  "checkout.reservationTtlMinutes": setting({
    schema: minutes(240),
    defaultValue: 20,
    description: "How long a checkout reservation holds a piece.",
    group: "commerce",
  }),
  "checkout.holdExtensionMinutes": setting({
    schema: minutes(120),
    defaultValue: 20,
    description: "Minutes added by one hold extension.",
    group: "commerce",
  }),
  "checkout.maxHoldExtensions": setting({
    schema: z.number().int().min(0).max(100),
    defaultValue: 10,
    description: "Hold extensions allowed per reservation.",
    group: "commerce",
  }),
  "auth.checkoutCodeTtlMinutes": setting({
    schema: minutes(60),
    defaultValue: 10,
    description: "Lifetime of a checkout email code.",
    group: "auth",
  }),
  "auth.checkoutCodeMaxAttempts": setting({
    schema: z.number().int().min(1).max(20),
    defaultValue: 5,
    description: "Wrong guesses before a checkout code is dead.",
    group: "auth",
  }),
  "delivery.qcDays": setting({
    schema: days,
    defaultValue: 5,
    description: "Quality-check days added to estimated arrival.",
    group: "experience",
  }),
  "delivery.bufferDays": setting({
    schema: days,
    defaultValue: 7,
    description: "Buffer days added to estimated arrival.",
    group: "experience",
  }),
  "search.transliterations": setting({
    schema: z
      .array(
        z.strictObject({
          canonical: z.string().trim().min(1).max(120),
          variants: z.array(z.string().trim().min(1).max(120)).max(50),
        }),
      )
      .max(2000),
    defaultValue: [],
    description: "Canonical names with their variant spellings and scripts (feeds the search index).",
    group: "search",
  }),
  "experience.festivalCalendar": setting({
    schema: z
      .array(
        z.strictObject({
          key: z.string().min(1).max(60),
          label: z.string().min(1).max(120),
          tradition: z.string().min(1).max(120),
          startsOn: z.iso.date(),
          endsOn: z.iso.date(),
          advisorApprovedBy: z.string().max(120).nullable(),
          advisorApprovedAt: z.iso.datetime().nullable(),
        }),
      )
      .max(200),
    defaultValue: [],
    description: "Festival calendar (v1.x); an entry is used only once advisor-approved.",
    group: "experience",
  }),
} as const;

type Registry = typeof SETTINGS;
export type SettingKey = keyof Registry;
export type SettingValue<K extends SettingKey> = z.output<Registry[K]["schema"]>;

const extraSettings = new Map<string, SettingDefinition>();

/**
 * Register a module-specific setting (e.g. commerce's refund threshold). Call at module load.
 * Re-registering the same key replaces it (hot reload); clashing with a built-in key throws.
 */
export function defineSetting<S extends z.ZodType>(key: string, def: SettingDefinition<S>): SettingDefinition<S> {
  if (Object.hasOwn(SETTINGS, key)) throw new Error(`Setting ${key} is already defined by platform`);
  if (!/^[a-z][a-zA-Z0-9]*(\.[a-z][a-zA-Z0-9]*)+$/.test(key)) throw new Error(`Invalid setting key ${key}`);
  extraSettings.set(key, def as unknown as SettingDefinition);
  return def;
}

export function getSettingDefinition(key: string): SettingDefinition | undefined {
  if (Object.hasOwn(SETTINGS, key)) return SETTINGS[key as SettingKey] as unknown as SettingDefinition;
  return extraSettings.get(key);
}

function requireDefinition(key: string): SettingDefinition {
  const def = getSettingDefinition(key);
  if (!def) throw new AppError("NOT_FOUND", `Unknown setting ${key}.`);
  return def;
}

function defaultOf(def: SettingDefinition): unknown {
  return typeof def.defaultValue === "function" ? (def.defaultValue as () => unknown)() : def.defaultValue;
}

/** The current value of a setting (its default when unset or when the stored value is invalid). */
export async function getSetting<K extends SettingKey>(key: K, tx?: Tx): Promise<SettingValue<K>>;
export async function getSetting<T>(key: string, tx?: Tx): Promise<T>;
export async function getSetting(key: string, tx?: Tx): Promise<unknown> {
  const def = requireDefinition(key);
  const row = await (tx ?? db).setting.findUnique({ where: { key }, select: { value: true } });
  if (!row) return defaultOf(def);
  const parsed = def.schema.safeParse(row.value);
  if (parsed.success) return parsed.data;
  logger.error({ key, issues: parsed.error.issues }, "stored setting is invalid; using default");
  return defaultOf(def);
}

export type SetSettingOptions = {
  /** the version the editor loaded; a mismatch throws VERSION_CONFLICT (§7.6) */
  expectedVersion?: number | undefined;
  reason?: string | null | undefined;
  requestId?: string | null | undefined;
  ipHash?: string | null | undefined;
  /** maker-checker: the other person (proposer or approver) recorded on the audit row */
  approverUserId?: string | null | undefined;
};

export type SettingDto = { key: string; value: unknown; version: number; updatedAt: Date | null; updatedById: string | null };

/**
 * Change a setting (audited, `setting.update`). The caller has already checked `settings.edit`
 * and step-up where the key requires it (§15.9); this only accepts staff or system actors.
 */
export async function setSetting<K extends SettingKey>(
  tx: Tx,
  actor: AuditActor,
  key: K,
  value: SettingValue<K>,
  options?: SetSettingOptions,
): Promise<SettingDto>;
export async function setSetting(
  tx: Tx,
  actor: AuditActor,
  key: string,
  value: unknown,
  options?: SetSettingOptions,
): Promise<SettingDto>;
export async function setSetting(
  tx: Tx,
  actor: AuditActor,
  key: string,
  value: unknown,
  options: SetSettingOptions = {},
): Promise<SettingDto> {
  if (actor.kind !== "staff" && actor.kind !== "system") {
    throw new AppError("FORBIDDEN", "Only staff can change settings.");
  }
  const def = requireDefinition(key);
  const parsed = def.schema.safeParse(value);
  if (!parsed.success) throw fromZodError(parsed.error, `Invalid value for ${key}.`);
  const next = parsed.data as Prisma.InputJsonValue;
  const updatedById = actor.kind === "staff" ? actor.userId : null;

  const current = await tx.setting.findUnique({ where: { key } });
  if (options.expectedVersion !== undefined && options.expectedVersion !== (current?.version ?? 0)) {
    throw new AppError("VERSION_CONFLICT", "This setting was changed by someone else. Reload and try again.");
  }

  let saved;
  if (!current) {
    try {
      saved = await tx.setting.create({ data: { key, value: next, updatedById } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError("VERSION_CONFLICT", "This setting was changed by someone else. Reload and try again.");
      }
      throw error;
    }
  } else {
    const { count } = await tx.setting.updateMany({
      where: { key, version: current.version },
      data: { value: next, updatedById, version: { increment: 1 } },
    });
    if (count !== 1) {
      throw new AppError("VERSION_CONFLICT", "This setting was changed by someone else. Reload and try again.");
    }
    saved = await tx.setting.findUniqueOrThrow({ where: { key } });
  }

  await recordAudit(tx, {
    actor,
    action: "setting.update",
    entityType: "Setting",
    entityId: key,
    before: { value: current ? current.value : defaultOf(def), version: current?.version ?? 0 },
    after: { value: saved.value, version: saved.version },
    reason: options.reason,
    requestId: options.requestId,
    ipHash: options.ipHash,
    approverUserId: options.approverUserId,
  });

  return { key, value: saved.value, version: saved.version, updatedAt: saved.updatedAt, updatedById: saved.updatedById };
}

export type SettingListItem = SettingDto & {
  defaultValue: unknown;
  isDefault: boolean;
  description: string;
  group: SettingGroup;
  requiresStepUp: boolean;
  financial: boolean;
};

/** Every registered setting with its current value (admin settings screen, §15.9). */
export async function listSettings(): Promise<SettingListItem[]> {
  const defs = new Map<string, SettingDefinition>([
    ...(Object.entries(SETTINGS) as Array<[string, SettingDefinition]>),
    ...extraSettings,
  ]);
  const rows = await db.setting.findMany({ where: { key: { in: [...defs.keys()] } } });
  const byKey = new Map(rows.map((r) => [r.key, r]));
  return [...defs.entries()].map(([key, def]) => {
    const row = byKey.get(key);
    const defaultValue = defaultOf(def);
    const parsed = row ? def.schema.safeParse(row.value) : null;
    return {
      key,
      value: parsed?.success ? parsed.data : defaultValue,
      version: row?.version ?? 0,
      updatedAt: row?.updatedAt ?? null,
      updatedById: row?.updatedById ?? null,
      defaultValue,
      isDefault: !row,
      description: def.description,
      group: def.group,
      requiresStepUp: def.requiresStepUp ?? false,
      financial: def.financial ?? false,
    };
  });
}
