import type { Permission } from "@/server/modules/identity";
import type { SniffedFormat } from "./sniff";

// Upload purposes (§7.7, §9 POST /admin/media3d/uploads, §10.7, §10.12, §17.2, §20.2A). The
// purpose fixes everything a client might otherwise choose: the bucket, the accepted formats
// (decided by magic bytes), the size cap, the MediaAsset kind, the storage key prefix and the
// permissions needed to upload and to view. Size caps are the spec's starting values (images
// 25 MB, PDFs 15 MB; 3D caps are to move into Setting, §7.7).

export type MediaBucket = "PUBLIC" | "PRIVATE";
export type MediaKind = "IMAGE" | "VIDEO" | "DOCUMENT" | "MODEL_GLB" | "MODEL_USDZ" | "HDR_ENVIRONMENT" | "SPIN_FRAME" | "MODEL_SOURCE";

export const IMAGE_FORMATS = ["jpeg", "png", "webp", "avif", "tiff"] as const satisfies readonly SniffedFormat[];

const MB = 1024 * 1024;
export const IMAGE_MAX_BYTES = 25 * MB;
export const PDF_MAX_BYTES = 15 * MB;

export type MediaPurposeSpec = {
  bucket: MediaBucket;
  accepts: readonly SniffedFormat[];
  maxBytes: number;
  /** Uploading needs any one of these. */
  uploadPermissions: readonly Permission[];
  /** Viewing a PRIVATE file needs any one of these (PUBLIC files are public). */
  viewPermissions: readonly Permission[];
  /** Viewing needs a recent step-up (§10.7 artisans.view_kyc is SU). */
  viewRequiresStepUp?: boolean;
  /** Storage key prefix; also how a stored key maps back to its purpose. */
  keyPrefix: string;
  /** PRIVATE operational media belong to an owner row (ownerType, ownerId; §8.5). */
  requiresOwner?: boolean;
  /** Only the server writes these (generated PDFs, processing-job renditions). */
  systemOnly?: boolean;
  /** Set for 3D files; images and documents take their kind from the sniffed format. */
  kind?: MediaKind;
  /** Upload is complete on receipt (READY) or awaits the processing job (PENDING). */
  initialStatus?: "READY" | "PENDING";
};

const CATALOGUE_VIEW: readonly Permission[] = ["catalogue.edit", "content.edit"];
const MEDIA3D_PRIVATE_VIEW: readonly Permission[] = ["media3d.review"];

export const MEDIA_PURPOSES = {
  // Public images: re-encoded, EXIF/GPS stripped, served immutable from the CDN.
  CATALOGUE_IMAGE: { bucket: "PUBLIC", accepts: IMAGE_FORMATS, maxBytes: IMAGE_MAX_BYTES, uploadPermissions: ["catalogue.edit", "content.edit"], viewPermissions: CATALOGUE_VIEW, keyPrefix: "img/cat" },
  EDITORIAL_IMAGE: { bucket: "PUBLIC", accepts: IMAGE_FORMATS, maxBytes: IMAGE_MAX_BYTES, uploadPermissions: ["content.edit"], viewPermissions: CATALOGUE_VIEW, keyPrefix: "img/ed" },
  MODEL_POSTER: { bucket: "PUBLIC", accepts: IMAGE_FORMATS, maxBytes: IMAGE_MAX_BYTES, uploadPermissions: ["media3d.upload"], viewPermissions: CATALOGUE_VIEW, keyPrefix: "img/poster" },
  BACKDROP: { bucket: "PUBLIC", accepts: IMAGE_FORMATS, maxBytes: IMAGE_MAX_BYTES, uploadPermissions: ["viewingroom.environments"], viewPermissions: CATALOGUE_VIEW, keyPrefix: "img/backdrop" },
  SPIN_FRAME: { bucket: "PUBLIC", accepts: IMAGE_FORMATS, maxBytes: IMAGE_MAX_BYTES, uploadPermissions: ["media3d.upload"], viewPermissions: CATALOGUE_VIEW, keyPrefix: "img/spin", kind: "SPIN_FRAME" },

  // Public 3D files delivered ready by the 3D artist (§20.2A: USDZ in v1; prefiltered lighting).
  MODEL_USDZ: { bucket: "PUBLIC", accepts: ["usdz"], maxBytes: 64 * MB, uploadPermissions: ["media3d.upload"], viewPermissions: MEDIA3D_PRIVATE_VIEW, keyPrefix: "m3d/usdz", kind: "MODEL_USDZ", initialStatus: "PENDING" },
  HDR_ENVIRONMENT: { bucket: "PUBLIC", accepts: ["hdr", "ktx2"], maxBytes: 64 * MB, uploadPermissions: ["viewingroom.environments"], viewPermissions: MEDIA3D_PRIVATE_VIEW, keyPrefix: "m3d/light", kind: "HDR_ENVIRONMENT", initialStatus: "PENDING" },

  // Private 3D originals and sources (§7.7: every ORIGINAL GLB and MODEL_SOURCE is PRIVATE).
  MODEL_GLB: { bucket: "PRIVATE", accepts: ["glb"], maxBytes: 128 * MB, uploadPermissions: ["media3d.upload"], viewPermissions: MEDIA3D_PRIVATE_VIEW, keyPrefix: "m3d/glb-original", kind: "MODEL_GLB", initialStatus: "PENDING" },
  SCENE_GLB: { bucket: "PRIVATE", accepts: ["glb"], maxBytes: 256 * MB, uploadPermissions: ["viewingroom.environments"], viewPermissions: ["media3d.review", "viewingroom.environments"], keyPrefix: "m3d/scene-original", kind: "MODEL_GLB", initialStatus: "PENDING" },
  MODEL_SOURCE: { bucket: "PRIVATE", accepts: ["zip"], maxBytes: 256 * MB, uploadPermissions: ["media3d.upload"], viewPermissions: MEDIA3D_PRIVATE_VIEW, keyPrefix: "m3d/source", kind: "MODEL_SOURCE", initialStatus: "PENDING" },
  RIGHTS_DOCUMENT: { bucket: "PRIVATE", accepts: ["pdf"], maxBytes: PDF_MAX_BYTES, uploadPermissions: ["viewingroom.environments"], viewPermissions: ["viewingroom.environments"], keyPrefix: "doc/rights" },

  // Private operational media (§7.7, §17.2).
  QC_PHOTO: { bucket: "PRIVATE", accepts: IMAGE_FORMATS, maxBytes: IMAGE_MAX_BYTES, uploadPermissions: ["qc.record"], viewPermissions: ["qc.record", "production.post_update"], keyPrefix: "ops/qc", requiresOwner: true },
  PRODUCTION_PHOTO: { bucket: "PRIVATE", accepts: IMAGE_FORMATS, maxBytes: IMAGE_MAX_BYTES, uploadPermissions: ["production.post_update"], viewPermissions: ["production.post_update", "orders.view"], keyPrefix: "ops/production", requiresOwner: true },
  KYC_EVIDENCE: { bucket: "PRIVATE", accepts: [...IMAGE_FORMATS, "pdf"], maxBytes: IMAGE_MAX_BYTES, uploadPermissions: ["artisans.edit"], viewPermissions: ["artisans.view_kyc"], viewRequiresStepUp: true, keyPrefix: "kyc", requiresOwner: true },
  AGREEMENT: { bucket: "PRIVATE", accepts: ["pdf"], maxBytes: PDF_MAX_BYTES, uploadPermissions: ["agreements.manage"], viewPermissions: ["agreements.manage", "artisans.view_kyc"], keyPrefix: "doc/agreement", requiresOwner: true },

  // Server-generated documents (§7.9): written by domain services, never uploaded.
  INVOICE_PDF: { bucket: "PRIVATE", accepts: ["pdf"], maxBytes: PDF_MAX_BYTES, uploadPermissions: [], viewPermissions: ["orders.view", "refunds.issue"], keyPrefix: "doc/invoice", requiresOwner: true, systemOnly: true },
  CERTIFICATE_PDF: { bucket: "PRIVATE", accepts: ["pdf"], maxBytes: PDF_MAX_BYTES, uploadPermissions: [], viewPermissions: ["orders.view", "certificates.issue"], keyPrefix: "doc/certificate", requiresOwner: true, systemOnly: true },

  // Processing and render job outputs (§7.4 media3d.model.processed, §7.7 render jobs): PUBLIC,
  // content-hashed renditions of a private original or server-rendered stills and frames.
  MODEL_RENDITION: { bucket: "PUBLIC", accepts: ["glb"], maxBytes: 64 * MB, uploadPermissions: [], viewPermissions: [], keyPrefix: "m3d/glb", kind: "MODEL_GLB", systemOnly: true },
  RENDER_IMAGE: { bucket: "PUBLIC", accepts: IMAGE_FORMATS, maxBytes: IMAGE_MAX_BYTES, uploadPermissions: [], viewPermissions: [], keyPrefix: "img/render", systemOnly: true },
} as const satisfies Record<string, MediaPurposeSpec>;

export type MediaPurpose = keyof typeof MEDIA_PURPOSES;
export const MEDIA_PURPOSE_NAMES = Object.keys(MEDIA_PURPOSES) as MediaPurpose[];
export const UPLOADABLE_PURPOSES = MEDIA_PURPOSE_NAMES.filter((name) => !getPurposeSpec(name).systemOnly);

export function getPurposeSpec(purpose: MediaPurpose): MediaPurposeSpec {
  return MEDIA_PURPOSES[purpose];
}

export function isMediaPurpose(value: string): value is MediaPurpose {
  return Object.hasOwn(MEDIA_PURPOSES, value);
}

/** Maps a stored key back to its purpose by its prefix (MediaAsset has no purpose column). */
export function purposeForStorageKey(key: string): MediaPurpose | null {
  let best: MediaPurpose | null = null;
  let bestLength = -1;
  for (const name of MEDIA_PURPOSE_NAMES) {
    const prefix = `${getPurposeSpec(name).keyPrefix}/`;
    if (key.startsWith(prefix) && prefix.length > bestLength) {
      best = name;
      bestLength = prefix.length;
    }
  }
  return best;
}

/** The largest cap of any uploadable purpose: the request-size ceiling for the upload route. */
export const MAX_UPLOAD_BYTES = Math.max(...UPLOADABLE_PURPOSES.map((name) => getPurposeSpec(name).maxBytes));
