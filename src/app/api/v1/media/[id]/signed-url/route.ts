import { z } from "zod";
import { AppError, isAppError, problemResponse } from "@/server/core/errors";
import { reportError } from "@/server/core/logger";
import { getStaffContext } from "@/server/modules/identity";
import { issuePrivateMediaUrl } from "@/server/modules/platform";
import { assertSameOrigin } from "../../_lib/http";

// POST /api/v1/media/{id}/signed-url: a signed URL (5 minutes) to a PRIVATE file for a staff
// member who holds a view permission for its purpose (§7.7, §10.12). Every URL issued is
// audited; KYC evidence also needs a recent step-up. POST, because it writes the audit entry
// (§10.6: no state-changing GET). Optional JSON body: { "download": true } for an attachment.

const bodySchema = z.object({ download: z.boolean().optional() }).strict();

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  let requestId: string | undefined;
  try {
    assertSameOrigin(request);
    const ctx = await getStaffContext();
    requestId = ctx.requestId;
    if (ctx.actor.kind !== "staff") throw new AppError("UNAUTHENTICATED");
    const { id } = await params;

    let download = false;
    const text = await request.text();
    if (text.trim() !== "") {
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        throw new AppError("VALIDATION", "The request body is not valid JSON.");
      }
      const parsed = bodySchema.safeParse(json);
      if (!parsed.success) throw new AppError("VALIDATION", "Unexpected request body.");
      download = parsed.data.download ?? false;
    }

    const issued = await issuePrivateMediaUrl(ctx, id, { download });
    return Response.json(
      { data: { url: issued.url, expiresAt: issued.expiresAt.toISOString() } },
      { headers: { "cache-control": "no-store", "x-request-id": ctx.requestId, "referrer-policy": "no-referrer" } },
    );
  } catch (error) {
    if (!isAppError(error)) reportError(error, { route: "POST /api/v1/media/{id}/signed-url", requestId });
    return problemResponse(error, requestId);
  }
}
