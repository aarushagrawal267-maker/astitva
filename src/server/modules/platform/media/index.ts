// Media: public API (§7.7, §8.5 MediaAsset, §17.2, §20.2A). Re-exported from the platform
// module's index (`export * from "./media"`); other modules import from
// "@/server/modules/platform". MediaAsset rows are written only through these commands.
import "server-only";

export {
  uploadMedia,
  storeGeneratedMedia,
  issuePrivateMediaUrl,
  getMediaUrl,
  getPublicMediaUrl,
  getMediaAsset,
  uploadMediaOptionsSchema,
  type MediaUploadFile,
  type UploadMediaOptions,
  type UploadMediaResult,
  type StoreGeneratedMediaInput,
  type MediaAssetDto,
} from "./service";
export {
  MEDIA_PURPOSES,
  MEDIA_PURPOSE_NAMES,
  UPLOADABLE_PURPOSES,
  MAX_UPLOAD_BYTES,
  IMAGE_MAX_BYTES,
  PDF_MAX_BYTES,
  getPurposeSpec,
  isMediaPurpose,
  purposeForStorageKey,
  type MediaPurpose,
  type MediaPurposeSpec,
  type MediaBucket,
  type MediaKind,
} from "./purposes";
