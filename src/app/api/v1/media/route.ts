import { z } from "zod";
import { AppError, fromZodError, isAppError, problemResponse } from "@/server/core/errors";
import { reportError } from "@/server/core/logger";
import { getStaffContext } from "@/server/modules/identity";
import { MAX_UPLOAD_BYTES, uploadMedia, UPLOADABLE_PURPOSES, type MediaAssetDto, type MediaPurpose } from "@/server/modules/platform";
import { assertSameOrigin } from "./_lib/http";

// POST /api/v1/media: staff upload (§7.7, §9, §17.2). multipart/form-data with `file` and
// `purpose`, plus optional `visibility`, `alt`, `credit`, `ownerType`, `ownerId`, `isDemo`,
// `isRepresentative`, `isStock`. Origin-checked (§10.6); the permission for the purpose is
// checked in the domain layer (uploadMedia), which also writes the audit entry.
// 201 with the new asset; 200 when an identical file already existed (deduplicated).

const MULTIPART_OVERHEAD_BYTES = 64 * 1024;

const booleanField = z
  .enum(["true", "false", "on", "1", "0"])
  .optional()
  .transform((value) => (value === undefined ? undefined : value === "true" || value === "on" || value === "1"));

const fieldsSchema = z.object({
  purpose: z.enum(UPLOADABLE_PURPOSES as [MediaPurpose, ...MediaPurpose[]]),
  visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
  alt: z.string().optional(),
  credit: z.string().optional(),
  ownerType: z.string().optional(),
  ownerId: z.string().optional(),
  isDemo: booleanField,
  isRepresentative: booleanField,
  isStock: booleanField,
});

export async function POST(request: Request): Promise<Response> {
  let requestId: string | undefined;
  try {
    assertSameOrigin(request);
    const ctx = await getStaffContext();
    requestId = ctx.requestId;
    if (ctx.actor.kind !== "staff") throw new AppError("UNAUTHENTICATED");

    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().startsWith("multipart/form-data")) throw new AppError("UNSUPPORTED_MEDIA_TYPE", "Send the file as multipart/form-data.");
    const declaredLength = Number(request.headers.get("content-length") ?? "NaN");
    if (Number.isFinite(declaredLength) && declaredLength > MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD_BYTES) throw new AppError("PAYLOAD_TOO_LARGE");

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new AppError("VALIDATION", "The upload could not be read.");
    }
    const file = form.get("file");
    if (!(file instanceof Blob)) {
      throw new AppError("VALIDATION", "Choose a file to upload.", { fieldErrors: [{ field: "file", code: "REQUIRED", message: "A file is required." }] });
    }
    const raw: Record<string, string> = {};
    for (const name of Object.keys(fieldsSchema.shape)) {
      const value = form.get(name);
      if (typeof value === "string" && value.trim() !== "") raw[name] = value;
    }
    const parsed = fieldsSchema.safeParse(raw);
    if (!parsed.success) throw fromZodError(parsed.error);
    const fields = parsed.data;

    const result = await uploadMedia(ctx, file, {
      purpose: fields.purpose,
      visibility: fields.visibility,
      alt: fields.alt,
      credit: fields.credit,
      ownerType: fields.ownerType,
      ownerId: fields.ownerId,
      isDemo: fields.isDemo,
      isRepresentative: fields.isRepresentative,
      isStock: fields.isStock,
    });
    return Response.json(
      { data: serialize(result), meta: { deduplicated: result.deduplicated } },
      { status: result.deduplicated ? 200 : 201, headers: { "cache-control": "no-store", "x-request-id": ctx.requestId } },
    );
  } catch (error) {
    if (!isAppError(error)) reportError(error, { route: "POST /api/v1/media", requestId });
    return problemResponse(error, requestId);
  }
}

function serialize(asset: MediaAssetDto) {
  return {
    id: asset.id,
    bucket: asset.bucket,
    kind: asset.kind,
    purpose: asset.purpose,
    status: asset.status,
    mimeType: asset.mimeType,
    width: asset.width,
    height: asset.height,
    bytes: asset.bytes,
    sha256: asset.sha256,
    dominantColor: asset.dominantColor,
    lqip: asset.lqip,
    alt: asset.alt,
    credit: asset.credit,
    ownerType: asset.ownerType,
    ownerId: asset.ownerId,
    isDemo: asset.isDemo,
    isRepresentative: asset.isRepresentative,
    isStock: asset.isStock,
    createdAt: asset.createdAt.toISOString(),
    url: asset.url,
  };
}
