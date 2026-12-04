import { connection } from "next/server";
import { problemResponse } from "@/server/core/errors";
import { resolveRequestId } from "@/server/core/context";
import { reportError } from "@/server/core/logger";
import { isAuthorizedCronRequest, notFound } from "@/server/jobs/auth";
import { runSweep } from "@/server/jobs/sweep";

// Outbox sweep (§7.2, §9.13): publishes or runs stranded OutboxEvents and expires stale
// maker-checker requests. Called every minute by the scheduler with the CRON_SECRET bearer;
// anything unsigned gets a 404. Never reads cookies.
async function handle(request: Request): Promise<Response> {
  await connection();
  if (!isAuthorizedCronRequest(request.headers)) return notFound();
  const requestId = resolveRequestId(request.headers.get("x-request-id"));
  try {
    const result = await runSweep();
    return Response.json({ data: result }, { headers: { "cache-control": "no-store", "x-request-id": requestId } });
  } catch (error) {
    reportError(error, { route: "internal/outbox", requestId });
    return problemResponse(error, requestId);
  }
}

export const GET = handle;
export const POST = handle;
