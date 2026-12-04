import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { Prisma, type MediaAsset } from "@/generated/prisma/client";
import type { AuditActor, RequestContext } from "@/server/core/context";
import { AppError, fromZodError } from "@/server/core/errors";
import { withTransaction, type Tx } from "@/server/core/tx";
import { db } from "@/server/db/client";
import { requireAnyPermission, requireStepUp, type Permission } from "@/server/modules/identity";
import { getStorage, IMMUTABLE_CACHE_CONTROL, PRIVATE_CACHE_CONTROL, CONTENT_TYPES, type StoredExtension } from "@/server/storage";
import { recordAudit } from "../audit";
import { ImageDecodeError, inspectImage, processImage } from "./image";
import { getPurposeSpec, IMAGE_FORMATS, isMediaPurpose, purposeForStorageKey, type MediaBucket, type MediaKind, type MediaPurpose, type MediaPurposeSpec } from "./purposes";
import { sniff, type SniffedFormat } from "./sniff";

// Media commands (§7.7, §8.5 MediaAsset, §17.2). The purpose fixes bucket, formats, size cap
// and permissions; the bytes decide the format; images are re-encoded with every piece of
// metadata removed before anything is stored; stored keys are content-addressed
// (`<prefix>/[<ownerId>/]<first 32 hex of sha256>.<ext>`), so a public file never changes
// under its URL and is cached for a year. Every staff upload writes an AuditLog entry in the
// same transaction as the MediaAsset row.

export type MediaUploadFile = Blob | { bytes: Uint8Array; filename?: string | undefined };

const ownerTypeSchema = z.string().regex(/^[A-Z][A-Za-z]{1,63}$/, "Owner type must be an entity name such as Artisan.");

export const uploadMediaOptionsSchema = z.object({
  purpose: z.string().refine(isMediaPurpose, "Unknown media purpose."),
  /** Optional: when given it must equal the bucket fixed by the purpose. */
  visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
  alt: z.string().trim().min(1).max(500).optional(),
  credit: z.string().trim().min(1).max(200).optional(),
  ownerType: ownerTypeSchema.optional(),
  ownerId: z.uuid().optional(),
  isDemo: z.boolean().optional(),
  isRepresentative: z.boolean().optional(),
  isStock: z.boolean().optional(),
});

export type UploadMediaOptions = {
  purpose: MediaPurpose;
  visibility?: MediaBucket | undefined;
  alt?: string | undefined;
  credit?: string | undefined;
  ownerType?: string | undefined;
  ownerId?: string | undefined;
  isDemo?: boolean | undefined;
  isRepresentative?: boolean | undefined;
  isStock?: boolean | undefined;
};

export type MediaAssetDto = {
  id: string;
  bucket: MediaBucket;
  kind: MediaKind;
  purpose: MediaPurpose | null;
  status: "PENDING" | "PROCESSING" | "READY" | "REJECTED";
  storageKey: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  bytes: number | null;
  sha256: string | null;
  dominantColor: string | null;
  /** Pre-blurred LQIP data URI (§6.6), stored in MediaAsset.blurHash. */
  lqip: string | null;
  alt: string | null;
  credit: string | null;
  ownerType: string | null;
  ownerId: string | null;
  renditionOfId: string | null;
  renditionKind: "ORIGINAL" | "OPTIMISED" | "MOBILE" | "LITE" | "LOW_DETAIL";
  isDemo: boolean;
  isRepresentative: boolean;
  isStock: boolean;
  createdAt: Date;
  /** Public URL for PUBLIC assets; null for PRIVATE (use issuePrivateMediaUrl). */
  url: string | null;
};

export type UploadMediaResult = MediaAssetDto & { deduplicated: boolean };

type MediaLocation = { bucket: MediaBucket; storageKey: string };

// ── Queries ─────────────────────────────────────────────────────────────────────────────────

/** URL of a PUBLIC asset (CDN, or /media/... with the local driver). */
export async function getPublicMediaUrl(asset: MediaLocation): Promise<string> {
  if (asset.bucket !== "PUBLIC") throw new AppError("FORBIDDEN", "Private media has no public URL.");
  return (await getStorage()).publicUrl(asset.storageKey);
}

/**
 * URL for an asset: the public URL for PUBLIC assets; for PRIVATE assets a signed URL valid for
 * 5 minutes at most. The caller MUST have authorized the viewer for a PRIVATE asset (domain
 * rule, e.g. the order's owner for their making journal); staff screens use
 * `issuePrivateMediaUrl`, which checks permissions and audits.
 */
export async function getMediaUrl(asset: MediaLocation, options: { expiresInSeconds?: number; downloadName?: string } = {}): Promise<string> {
  const storage = await getStorage();
  if (asset.bucket === "PUBLIC") return storage.publicUrl(asset.storageKey);
  return storage.signedUrl(asset.storageKey, options);
}

export async function getMediaAsset(id: string): Promise<MediaAssetDto | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const row = await db.mediaAsset.findFirst({ where: { id, deletedAt: null } });
  return row ? toDto(row, await publicUrlFor(row)) : null;
}

// ── Commands ────────────────────────────────────────────────────────────────────────────────

/**
 * Staff upload (§7.7, §17.2). Checks the actor's permission for the purpose, the size cap and
 * the magic bytes; re-encodes images (EXIF/GPS stripped); stores under a content-addressed key
 * in the purpose's bucket; creates the MediaAsset and an audit entry in one transaction. An
 * identical file already stored for the same purpose and owner is returned instead of a copy
 * (`deduplicated: true`). 3D files are stored as received with status PENDING for the
 * processing job (§5A.5.2); images are READY.
 */
export async function uploadMedia(ctx: RequestContext, file: MediaUploadFile, rawOptions: UploadMediaOptions): Promise<UploadMediaResult> {
  const actor = ctx.actor;
  if (actor.kind === "anonymous") throw new AppError("UNAUTHENTICATED");
  if (actor.kind !== "staff") throw new AppError("FORBIDDEN", "Only staff can upload media.");

  const parsed = uploadMediaOptionsSchema.safeParse(rawOptions);
  if (!parsed.success) throw fromZodError(parsed.error);
  const options = { ...parsed.data, purpose: parsed.data.purpose as MediaPurpose };
  const spec = getPurposeSpec(options.purpose);
  if (spec.systemOnly) throw new AppError("FORBIDDEN", "This kind of file is generated by the house, not uploaded.");

  authorizeAny(ctx, spec.uploadPermissions);
  checkPlacement(spec, options);

  const size = file instanceof Blob ? file.size : file.bytes.byteLength;
  if (size > spec.maxBytes) throw new AppError("PAYLOAD_TOO_LARGE", `The file is larger than the ${formatMb(spec.maxBytes)} limit for this purpose.`);
  const bytes = file instanceof Blob ? new Uint8Array(await file.arrayBuffer()) : file.bytes;
  if (bytes.byteLength > spec.maxBytes) throw new AppError("PAYLOAD_TOO_LARGE", `The file is larger than the ${formatMb(spec.maxBytes)} limit for this purpose.`);

  const prepared = await prepare(bytes, spec, { reencodeImages: true });
  return store(actor, ctx, options.purpose, spec, prepared, {
    alt: options.alt ?? null,
    credit: options.credit ?? null,
    ownerType: options.ownerType ?? null,
    ownerId: options.ownerId ?? null,
    isDemo: options.isDemo ?? false,
    isRepresentative: options.isRepresentative ?? false,
    isStock: options.isStock ?? false,
    uploadedById: actor.userId,
    renditionOfId: null,
    renditionKind: "ORIGINAL",
  });
}

export type StoreGeneratedMediaInput = {
  actor: AuditActor;
  purpose: MediaPurpose;
  bytes: Uint8Array;
  ownerType?: string | undefined;
  ownerId?: string | undefined;
  alt?: string | undefined;
  isDemo?: boolean | undefined;
  /** For processing-job outputs: the original this file is derived from. */
  renditionOfId?: string | undefined;
  renditionKind?: "OPTIMISED" | "MOBILE" | "LITE" | "LOW_DETAIL" | undefined;
  requestId?: string | undefined;
};

/**
 * Stores a file the house generated (invoice and certificate PDFs, §7.9; processing-job GLB
 * renditions and render-job stills, §7.7). The calling domain service has already authorized
 * the work; the bytes are still sniffed against the purpose. Server-made images are not
 * re-encoded (they carry no camera metadata) except TIFF, which is converted.
 */
export async function storeGeneratedMedia(input: StoreGeneratedMediaInput): Promise<MediaAssetDto> {
  const spec = getPurposeSpec(input.purpose);
  if (input.bytes.byteLength > spec.maxBytes) throw new AppError("PAYLOAD_TOO_LARGE", `The generated file is larger than ${formatMb(spec.maxBytes)}.`);
  const ownerType = input.ownerType === undefined ? undefined : ownerTypeSchema.parse(input.ownerType);
  const ownerId = input.ownerId === undefined ? undefined : z.uuid().parse(input.ownerId);
  checkPlacement(spec, { ownerType, ownerId });
  const prepared = await prepare(input.bytes, spec, { reencodeImages: false });
  const ctx = { requestId: input.requestId, ipHash: null };
  const { deduplicated: _ignored, ...dto } = await store(input.actor, ctx, input.purpose, spec, prepared, {
    alt: input.alt ?? null,
    credit: null,
    ownerType: ownerType ?? null,
    ownerId: ownerId ?? null,
    isDemo: input.isDemo ?? false,
    isRepresentative: false,
    isStock: false,
    uploadedById: null,
    renditionOfId: input.renditionOfId ?? null,
    renditionKind: input.renditionKind ?? "ORIGINAL",
  });
  return dto;
}

/**
 * A 5-minute signed URL to a PRIVATE asset for a staff member (§7.7, §10.12, §17.2). Requires
 * one of the purpose's view permissions (and a recent step-up for KYC evidence) and writes an
 * AuditLog entry for every URL issued.
 */
export async function issuePrivateMediaUrl(ctx: RequestContext, assetId: string, options: { download?: boolean } = {}): Promise<{ url: string; expiresAt: Date }> {
  const actor = ctx.actor;
  if (actor.kind === "anonymous") throw new AppError("UNAUTHENTICATED");
  if (actor.kind !== "staff") throw new AppError("FORBIDDEN");
  if (!z.uuid().safeParse(assetId).success) throw new AppError("NOT_FOUND", "Media not found.");

  const asset = await db.mediaAsset.findFirst({ where: { id: assetId, deletedAt: null } });
  if (!asset) throw new AppError("NOT_FOUND", "Media not found.");
  if (asset.bucket !== "PRIVATE") throw new AppError("VALIDATION", "This media is public; use its public URL.");
  const purpose = purposeForStorageKey(asset.storageKey);
  const spec = purpose ? getPurposeSpec(purpose) : null;
  // Unknown prefixes fall back to the narrowest rule: OWNER and ADMIN hold audit.view.
  const viewPermissions: readonly Permission[] = spec && spec.viewPermissions.length > 0 ? spec.viewPermissions : ["audit.view"];
  authorizeAny(ctx, viewPermissions);
  if (spec?.viewRequiresStepUp) requireStepUp(ctx, STEP_UP_SECONDS);

  const expiresInSeconds = 300;
  const extension = asset.storageKey.slice(asset.storageKey.lastIndexOf(".") + 1);
  const url = await getMediaUrl(asset, { expiresInSeconds, ...(options.download ? { downloadName: `astitva-${asset.id}.${extension}` } : {}) });
  await withTransaction(async (tx) => {
    await recordAudit(tx, {
      actor,
      action: "media.private.view",
      entityType: "MediaAsset",
      entityId: asset.id,
      after: { purpose, ownerType: asset.ownerType, ownerId: asset.ownerId, expiresInSeconds },
      requestId: ctx.requestId,
      ipHash: ctx.ipHash,
    });
  });
  return { url, expiresAt: new Date(Date.now() + expiresInSeconds * 1000) };
}

const STEP_UP_SECONDS = 5 * 60;

// ── Internals ───────────────────────────────────────────────────────────────────────────────

type Prepared = {
  bytes: Uint8Array;
  extension: StoredExtension;
  mimeType: string;
  kind: MediaKind;
  width: number | null;
  height: number | null;
  dominantColor: string | null;
  lqip: string | null;
};

type RowFields = {
  alt: string | null;
  credit: string | null;
  ownerType: string | null;
  ownerId: string | null;
  isDemo: boolean;
  isRepresentative: boolean;
  isStock: boolean;
  uploadedById: string | null;
  renditionOfId: string | null;
  renditionKind: "ORIGINAL" | "OPTIMISED" | "MOBILE" | "LITE" | "LOW_DETAIL";
};

const STORED_EXTENSION: Partial<Record<SniffedFormat, StoredExtension>> = {
  jpeg: "jpg",
  png: "png",
  webp: "webp",
  avif: "avif",
  pdf: "pdf",
  glb: "glb",
  usdz: "usdz",
  ktx2: "ktx2",
  hdr: "hdr",
  zip: "zip",
};

const isImageFormat = (format: SniffedFormat): boolean => (IMAGE_FORMATS as readonly SniffedFormat[]).includes(format);

async function prepare(bytes: Uint8Array, spec: MediaPurposeSpec, options: { reencodeImages: boolean }): Promise<Prepared> {
  const sniffed = sniff(bytes, spec.accepts, { maxEntries: 10_000, maxUncompressedBytes: Math.max(spec.maxBytes * 4, 64 * 1024 * 1024) });
  if (!sniffed.ok) throw new AppError("UNSUPPORTED_MEDIA_TYPE", sniffed.reason);
  const format = sniffed.format;

  if (isImageFormat(format)) {
    try {
      if (options.reencodeImages || format === "tiff") {
        const image = await processImage(bytes);
        return { bytes: image.bytes, extension: image.extension, mimeType: image.mimeType, kind: spec.kind ?? "IMAGE", width: image.width, height: image.height, dominantColor: image.dominantColor, lqip: image.lqip };
      }
      const facts = await inspectImage(bytes);
      const extension = STORED_EXTENSION[format] as StoredExtension;
      return { bytes, extension, mimeType: CONTENT_TYPES[extension], kind: spec.kind ?? "IMAGE", ...facts };
    } catch (error) {
      if (error instanceof ImageDecodeError) throw new AppError("UNSUPPORTED_MEDIA_TYPE", error.message);
      throw error;
    }
  }

  const extension = STORED_EXTENSION[format];
  if (!extension) throw new AppError("UNSUPPORTED_MEDIA_TYPE", "This format cannot be stored.");
  const kind: MediaKind = spec.kind ?? (format === "pdf" ? "DOCUMENT" : "IMAGE");
  return { bytes, extension, mimeType: CONTENT_TYPES[extension], kind, width: null, height: null, dominantColor: null, lqip: null };
}

function checkPlacement(spec: MediaPurposeSpec, options: { visibility?: MediaBucket | undefined; ownerType?: string | undefined; ownerId?: string | undefined }): void {
  if (options.visibility !== undefined && options.visibility !== spec.bucket) {
    throw new AppError("VALIDATION", `Files for this purpose are always ${spec.bucket === "PUBLIC" ? "public" : "private"}.`, {
      fieldErrors: [{ field: "visibility", code: "FIXED_BY_PURPOSE", message: `This purpose is stored in the ${spec.bucket} bucket.` }],
    });
  }
  if ((options.ownerType === undefined) !== (options.ownerId === undefined)) {
    throw new AppError("VALIDATION", "Owner type and owner id go together.", { fieldErrors: [{ field: "ownerId", code: "OWNER_PAIR", message: "Give both owner type and owner id." }] });
  }
  if (spec.requiresOwner && options.ownerId === undefined) {
    throw new AppError("VALIDATION", "This file must belong to a record.", { fieldErrors: [{ field: "ownerId", code: "REQUIRED", message: "Owner is required for this purpose." }] });
  }
}

async function store(
  actor: AuditActor,
  ctx: { requestId?: string | undefined; ipHash?: string | null | undefined },
  purpose: MediaPurpose,
  spec: MediaPurposeSpec,
  prepared: Prepared,
  fields: RowFields,
): Promise<UploadMediaResult> {
  const sha256 = createHash("sha256").update(prepared.bytes).digest("hex");
  const ownerSegment = spec.bucket === "PRIVATE" && fields.ownerId ? `${fields.ownerId}/` : "";
  const storageKey = `${spec.keyPrefix}/${ownerSegment}${sha256.slice(0, 32)}.${prepared.extension}`;

  const existing = await db.mediaAsset.findUnique({ where: { storageKey } });
  if (existing && existing.deletedAt === null) return { ...toDto(existing, await publicUrlFor(existing)), deduplicated: true };

  const storage = await getStorage();
  // The object is written before the row: a failed transaction leaves at most an unreferenced,
  // content-addressed object (harmless, overwritten idempotently on retry), never a row
  // pointing at nothing.
  const head = await storage.head(spec.bucket, storageKey);
  if (!head || head.size !== prepared.bytes.byteLength) {
    await storage.put(spec.bucket, storageKey, prepared.bytes, {
      contentType: prepared.mimeType,
      cacheControl: spec.bucket === "PUBLIC" ? IMMUTABLE_CACHE_CONTROL : PRIVATE_CACHE_CONTROL,
    });
  }

  const status = spec.initialStatus ?? "READY";
  const audited = {
    purpose,
    bucket: spec.bucket,
    kind: prepared.kind,
    mimeType: prepared.mimeType,
    bytes: prepared.bytes.byteLength,
    sha256,
    width: prepared.width,
    height: prepared.height,
    ownerType: fields.ownerType,
    ownerId: fields.ownerId,
    isDemo: fields.isDemo,
  };

  try {
    const row = await withTransaction(async (tx: Tx) => {
      const data = {
        bucket: spec.bucket,
        storageKey,
        mimeType: prepared.mimeType,
        width: prepared.width,
        height: prepared.height,
        bytes: BigInt(prepared.bytes.byteLength),
        sha256,
        alt: fields.alt,
        credit: fields.credit,
        dominantColor: prepared.dominantColor,
        blurHash: prepared.lqip,
        isRepresentative: fields.isRepresentative,
        isStock: fields.isStock,
        ownerType: fields.ownerType,
        ownerId: fields.ownerId,
        kind: prepared.kind,
        renditionOfId: fields.renditionOfId,
        renditionKind: fields.renditionKind,
        status,
        uploadedById: fields.uploadedById,
        isDemo: fields.isDemo,
      } satisfies Prisma.MediaAssetUncheckedCreateInput;
      // A soft-deleted asset with the same content is brought back rather than duplicated.
      const saved = existing
        ? await tx.mediaAsset.update({ where: { id: existing.id }, data: { ...data, deletedAt: null } })
        : await tx.mediaAsset.create({ data });
      await recordAudit(tx, {
        actor,
        action: existing ? "media.restore" : "media.upload",
        entityType: "MediaAsset",
        entityId: saved.id,
        after: audited,
        requestId: ctx.requestId ?? null,
        ipHash: ctx.ipHash ?? null,
      });
      return saved;
    });
    return { ...toDto(row, await publicUrlFor(row)), deduplicated: false };
  } catch (error) {
    // Two identical uploads racing: the loser returns the winner's row.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const winner = await db.mediaAsset.findUnique({ where: { storageKey } });
      if (winner && winner.deletedAt === null) return { ...toDto(winner, await publicUrlFor(winner)), deduplicated: true };
    }
    throw error;
  }
}

function authorizeAny(ctx: RequestContext, permissions: readonly Permission[]): void {
  // Throws FORBIDDEN and records the `access.denied` audit entry (identity, §10.7).
  requireAnyPermission(ctx, permissions);
}

async function publicUrlFor(row: MediaAsset): Promise<string | null> {
  return row.bucket === "PUBLIC" ? (await getStorage()).publicUrl(row.storageKey) : null;
}

function toDto(row: MediaAsset, url: string | null): MediaAssetDto {
  return {
    id: row.id,
    bucket: row.bucket,
    kind: row.kind,
    purpose: purposeForStorageKey(row.storageKey),
    status: row.status,
    storageKey: row.storageKey,
    mimeType: row.mimeType,
    width: row.width,
    height: row.height,
    bytes: row.bytes === null ? null : Number(row.bytes),
    sha256: row.sha256,
    dominantColor: row.dominantColor,
    lqip: row.blurHash,
    alt: row.alt,
    credit: row.credit,
    ownerType: row.ownerType,
    ownerId: row.ownerId,
    renditionOfId: row.renditionOfId,
    renditionKind: row.renditionKind,
    isDemo: row.isDemo,
    isRepresentative: row.isRepresentative,
    isStock: row.isStock,
    createdAt: row.createdAt,
    url,
  };
}

function formatMb(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}
