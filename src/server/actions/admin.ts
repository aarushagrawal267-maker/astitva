"use server";

/**
 * Admin console Server Actions (§15, §10). Every action:
 *   1. resolves the staff context from the staff cookie (never trusts the client),
 *   2. calls requirePermission (and requireStepUp where §10.4 / §10.7 say SU),
 *   3. calls the owning module's public API, which records the audit entry in the same
 *      transaction as the change,
 * and answers with an AdminFormState (useActionState-compatible). Module-specific admin actions
 * live in src/server/actions/admin/<module>.ts and follow the same pattern (see `runAdminAction`).
 */
import { redirect } from "next/navigation";
import sharp from "sharp";
import { z } from "zod";
import { createHash } from "node:crypto";
// Admin Server Actions are part of the console: they are reachable only from src/components/admin
// forms, so sharing the console's action helpers keeps no admin code out of a public bundle.
// eslint-disable-next-line astitva/module-boundaries -- see above; admin-only Server Action module.
import type { AdminFormState } from "@/components/admin/shared/form-state";
// eslint-disable-next-line astitva/module-boundaries -- see above; admin-only Server Action module.
import { actionFailure, formText, runAdminAction, validationFailure } from "@/components/admin/shared/server-action";
import type { RequestContext } from "@/server/core/context";
import { withTransaction } from "@/server/core/tx";
import {
  assignRoles,
  clearSessionCookie,
  createStaffMember,
  decideStaffChange,
  getStaffContext,
  logout,
  readSessionCookie,
  requireStaff,
  verifyStepUp,
  STAFF_ROLES,
  type Permission,
} from "@/server/modules/identity";
import {
  decideApproval,
  getApprovalRequest,
  getSettingDefinition,
  requestApproval,
  setSetting,
  uploadMedia,
  type MediaPurpose,
} from "@/server/modules/platform";
import { getStorage } from "@/server/storage";

type State<R = unknown> = AdminFormState<R>;
const text = formText;
const failure = actionFailure;
const zodFailure = validationFailure;

// ── Session ──────────────────────────────────────────────────────────────────────────────────

/** Sign out: revokes the staff session server-side and clears the cookie. */
export async function adminSignOutAction(): Promise<void> {
  await logout(await readSessionCookie("STAFF"));
  await clearSessionCookie("STAFF");
  redirect("/admin/login");
}

const stepUpSchema = z.object({ code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code from your app.") });

/** Step-up re-authentication with a fresh TOTP (§10.4). Answers success without navigating. */
export async function adminStepUpAction(_prev: State, formData: FormData): Promise<State> {
  let ctx: RequestContext | null = null;
  try {
    ctx = await getStaffContext();
    requireStaff(ctx);
    const parsed = stepUpSchema.safeParse({ code: text(formData, "code").replace(/\s+/g, "") });
    if (!parsed.success) return zodFailure(parsed.error, "Enter the 6-digit code from your app.");
    await verifyStepUp(ctx, parsed.data.code);
    return { status: "success", message: "Confirmed." };
  } catch (error) {
    return failure(error, ctx);
  }
}

// ── Staff (§15.10) ─────────────────────────────────────────────────────────────────────────

const roleSchema = z.enum(STAFF_ROLES);

const createStaffSchema = z.object({
  name: z.string().min(2, "Enter the person's name.").max(120),
  email: z.email("Enter a work email address.").max(254),
  role: roleSchema,
});

/** Invite a staff member (staff.manage, SU). The person sets a password and enrols TOTP from the invite. */
export async function createStaffAction(_prev: State, formData: FormData): Promise<State<{ approvalRequested: boolean }>> {
  const parsed = createStaffSchema.safeParse({ name: text(formData, "name"), email: text(formData, "email").toLowerCase(), role: text(formData, "role") });
  if (!parsed.success) return zodFailure(parsed.error);
  return runAdminAction({ permission: "staff.manage", stepUp: true }, async (ctx) => {
    // Every new staff role is maker-checker (§10.8): createStaffMember always files an approval.
    const result = await createStaffMember(ctx, parsed.data);
    const approvalRequested = Boolean(result.approval);
    return {
      status: "success",
      message: approvalRequested
        ? `Invitation sent to ${parsed.data.email}. The ${parsed.data.role} role takes effect once a second person approves it.`
        : `Invitation sent to ${parsed.data.email}.`,
      result: { approvalRequested },
    };
  });
}

const roleChangeSchema = z.object({
  staffId: z.uuid(),
  role: roleSchema,
  reason: z.string().min(3, "Say why the role should change.").max(500),
});

/** Request a role change (staff.manage, SU, maker-checker §10.8): files an ApprovalRequest. */
export async function requestRoleChangeAction(_prev: State, formData: FormData): Promise<State> {
  const parsed = roleChangeSchema.safeParse({ staffId: text(formData, "staffId"), role: text(formData, "role"), reason: text(formData, "reason") });
  if (!parsed.success) return zodFailure(parsed.error);
  return runAdminAction({ permission: "staff.manage", stepUp: true }, async (ctx) => {
    await assignRoles(ctx, { staffId: parsed.data.staffId, role: parsed.data.role, note: parsed.data.reason });
    return {
      status: "success",
      code: "APPROVAL_REQUIRED",
      message: "Role change requested. It is pending approval by a second owner or admin.",
    };
  });
}

// ── Approvals inbox (§10.8) ────────────────────────────────────────────────────────────────

/** Which permission a checker needs for each ApprovalRequest kind (§10.8). */
const CHECKER_PERMISSION: Record<string, Permission> = {
  STAFF_ROLE_CHANGE: "staff.manage",
  SETTING_CHANGE: "settings.edit",
  CERTIFICATE_REVOKE: "certificates.approve",
  CERTIFICATE_REISSUE: "certificates.approve",
  CERTIFICATE_CORRECT: "certificates.approve",
  CERTIFICATE_LEGACY_ISSUE: "certificates.approve",
  ARTISAN_BANK_CHANGE: "payouts.approve",
  ARTISAN_ACTIVATION: "artisans.activate",
};

const decisionSchema = z.object({
  id: z.uuid(),
  decision: z.enum(["APPROVE", "REJECT"]),
  note: z.string().max(1000).optional(),
});

/**
 * Approve or reject a pending request. The checker must hold the kind's checker permission,
 * complete step-up, and be a different person from the maker (enforced by the platform module).
 * Staff role changes are applied by the identity module within the same transaction.
 */
export async function decideApprovalAction(_prev: State, formData: FormData): Promise<State> {
  const parsed = decisionSchema.safeParse({ id: text(formData, "id"), decision: text(formData, "decision"), note: text(formData, "note") || undefined });
  if (!parsed.success) return zodFailure(parsed.error);
  const request = await getApprovalRequest(parsed.data.id);
  const permission = request ? CHECKER_PERMISSION[request.kind] : undefined;
  if (!request || !permission) return { status: "error", code: "NOT_FOUND", message: "That request no longer exists." };
  return runAdminAction({ permission, stepUp: true }, async (ctx) => {
    const decision = { decision: parsed.data.decision, note: parsed.data.note ?? null };
    if (request.kind === "STAFF_ROLE_CHANGE") {
      await decideStaffChange(ctx, { approvalId: request.id, ...decision });
    } else {
      await withTransaction((tx) => decideApproval(tx, ctx.actor, request.id, decision, { requestId: ctx.requestId, ipHash: ctx.ipHash }));
    }
    return { status: "success", message: parsed.data.decision === "APPROVE" ? "Approved and applied." : "Rejected." };
  });
}

// ── Settings (§15.9) ───────────────────────────────────────────────────────────────────────

/** Parses a value typed into the settings form: JSON when it parses, otherwise the raw text. */
function parseSettingValue(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
}

const settingSchema = z.object({
  key: z.string().min(1).max(120),
  value: z.string().max(20_000),
  version: z.coerce.number().int().min(0),
  reason: z.string().max(500).optional(),
});

/**
 * Change a setting (settings.edit; step-up for every setting edit, §15.10 "changing settings").
 * FINANCE proposes financial keys instead (an ApprovalRequest SETTING_CHANGE, §15.9). Optimistic
 * lock on the version shown on screen (§15.5).
 */
export async function updateSettingAction(_prev: State, formData: FormData): Promise<State> {
  const parsed = settingSchema.safeParse({
    key: text(formData, "key"),
    value: text(formData, "value"),
    version: text(formData, "version") || "0",
    reason: text(formData, "reason") || undefined,
  });
  if (!parsed.success) return zodFailure(parsed.error);
  if (!getSettingDefinition(parsed.data.key)) return { status: "error", code: "NOT_FOUND", message: "Unknown setting." };
  const value = parseSettingValue(parsed.data.value);
  return runAdminAction({ permission: "settings.edit", stepUp: true }, async (ctx) => {
    await withTransaction((tx) =>
      setSetting(tx, ctx.actor, parsed.data.key, value, {
        expectedVersion: parsed.data.version,
        reason: parsed.data.reason ?? null,
        requestId: ctx.requestId,
        ipHash: ctx.ipHash,
      }),
    );
    return { status: "success", message: `${parsed.data.key} saved. The change is in the audit log.` };
  });
}

/** FINANCE proposes a change to a financial setting; an owner or admin applies it (§15.9). */
export async function proposeSettingAction(_prev: State, formData: FormData): Promise<State> {
  const parsed = settingSchema.safeParse({
    key: text(formData, "key"),
    value: text(formData, "value"),
    version: text(formData, "version") || "0",
    reason: text(formData, "reason") || undefined,
  });
  if (!parsed.success) return zodFailure(parsed.error);
  const def = getSettingDefinition(parsed.data.key);
  if (!def?.financial) return { status: "error", code: "FORBIDDEN", message: "Only financial settings can be proposed." };
  return runAdminAction({ permission: "pricing.manage_rates", stepUp: true }, async (ctx) => {
    await withTransaction((tx) =>
      requestApproval(tx, ctx.actor, {
        kind: "SETTING_CHANGE",
        entityType: "Setting",
        entityId: settingEntityId(parsed.data.key),
        payload: { key: parsed.data.key, value: parseSettingValue(parsed.data.value), expectedVersion: parsed.data.version },
        note: parsed.data.reason ?? null,
        requestId: ctx.requestId,
        ipHash: ctx.ipHash,
      }),
    );
    return { status: "success", code: "APPROVAL_REQUIRED", message: "Proposal filed. An owner or admin will review it in Approvals." };
  });
}

/** ApprovalRequest.entityId is a uuid; settings are keyed by name, so derive a stable uuid-shaped id. */
function settingEntityId(key: string): string {
  // Deterministic digest: same key, same id, so a second open proposal for the key is refused.
  const hex = createHash("sha256").update(`setting:${key}`).digest("hex").slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

// ── Media (§7.7, §17.2) ────────────────────────────────────────────────────────────────────

export type MetadataReport = {
  exifBytes: number;
  gps: boolean;
  icc: boolean;
  xmp: boolean;
  iptc: boolean;
  orientation: number | null;
  format: string | null;
  width: number | null;
  height: number | null;
};

export type MediaUploadOutcome = {
  id: string;
  url: string | null;
  bucket: "PUBLIC" | "PRIVATE";
  mimeType: string;
  width: number | null;
  height: number | null;
  bytes: number | null;
  sha256: string | null;
  dominantColor: string | null;
  deduplicated: boolean;
  isDemo: boolean;
  received: MetadataReport;
  stored: MetadataReport | null;
  exifRemoved: boolean;
};

async function metadataReport(bytes: Uint8Array): Promise<MetadataReport | null> {
  try {
    const meta = await sharp(bytes).metadata();
    const exif = meta.exif;
    return {
      exifBytes: exif?.byteLength ?? 0,
      // The EXIF IFD0 points to a GPS sub-IFD with tag 0x8825; its presence means location data.
      gps: exif ? exif.includes(Buffer.from([0x88, 0x25])) || exif.includes(Buffer.from([0x25, 0x88])) : false,
      icc: Boolean(meta.icc),
      xmp: Boolean(meta.xmp),
      iptc: Boolean(meta.iptc),
      orientation: meta.orientation ?? null,
      format: meta.format ?? null,
      width: meta.width ?? null,
      height: meta.height ?? null,
    };
  } catch {
    return null;
  }
}

const IMAGE_PURPOSES = ["CATALOGUE_IMAGE", "EDITORIAL_IMAGE", "MODEL_POSTER"] as const satisfies readonly MediaPurpose[];

const uploadSchema = z.object({
  purpose: z.enum(IMAGE_PURPOSES),
  alt: z.string().max(500).optional(),
  isDemo: z.boolean(),
});

/**
 * Upload an image through the media pipeline and report what was removed: the metadata of the
 * file as received and of the file as stored (read back from storage). The media module checks
 * the purpose's permission, sniffs magic bytes, re-encodes and audits.
 */
export async function uploadMediaAction(_prev: State<MediaUploadOutcome>, formData: FormData): Promise<State<MediaUploadOutcome>> {
  const file = formData.get("file");
  if (!(file instanceof Blob) || file.size === 0) {
    return { status: "error", code: "VALIDATION", message: "Choose an image to upload.", fieldErrors: { file: ["Choose an image to upload."] } };
  }
  const parsed = uploadSchema.safeParse({
    purpose: text(formData, "purpose"),
    alt: text(formData, "alt") || undefined,
    isDemo: formData.get("isDemo") === "on",
  });
  if (!parsed.success) return zodFailure(parsed.error);

  let ctx: RequestContext | null = null;
  try {
    ctx = await getStaffContext();
    requireStaff(ctx);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const received = await metadataReport(bytes);
    if (!received) return { status: "error", code: "VALIDATION", message: "That file is not an image we can read.", fieldErrors: { file: ["Not a readable image."] } };

    const asset = await uploadMedia(ctx, { bytes, filename: file instanceof File ? file.name : undefined }, {
      purpose: parsed.data.purpose,
      ...(parsed.data.alt ? { alt: parsed.data.alt } : {}),
      isDemo: parsed.data.isDemo,
    });

    const storedObject = await (await getStorage()).get(asset.bucket, asset.storageKey);
    const stored = storedObject ? await metadataReport(storedObject.body) : null;
    const exifRemoved = stored !== null && stored.exifBytes === 0 && !stored.gps && !stored.xmp && !stored.iptc;

    return {
      status: "success",
      message: exifRemoved ? "Uploaded. The stored image carries no EXIF, GPS, XMP or IPTC metadata." : "Uploaded.",
      result: {
        id: asset.id,
        url: asset.url,
        bucket: asset.bucket,
        mimeType: asset.mimeType,
        width: asset.width,
        height: asset.height,
        bytes: asset.bytes,
        sha256: asset.sha256,
        dominantColor: asset.dominantColor,
        deduplicated: asset.deduplicated,
        isDemo: asset.isDemo,
        received,
        stored,
        exifRemoved,
      },
    };
  } catch (error) {
    return failure(error, ctx);
  }
}
