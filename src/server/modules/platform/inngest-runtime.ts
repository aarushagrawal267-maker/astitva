import "server-only";
import { env } from "@/server/core/env";

/** True when the Inngest job driver is configured (INNGEST_EVENT_KEY + INNGEST_SIGNING_KEY). */
export function inngestEnabled(): boolean {
  return env.jobsDriver === "inngest";
}

type Handler = (request: Request, context: unknown) => Promise<Response>;
export type InngestHandlers = { GET: Handler; POST: Handler; PUT: Handler };

/**
 * Build the Inngest serve handlers (one function per registered consumer). Load the jobs
 * registry before calling. The `inngest` package is loaded lazily, so the in-process driver never
 * pulls it in.
 */
export async function createInngestHandlers(servePath = "/api/internal/inngest"): Promise<InngestHandlers> {
  const [{ serve }, { getInngest, buildInngestFunctions }] = await Promise.all([
    import("inngest/next"),
    import("./inngest"),
  ]);
  const h = serve({ client: getInngest(), functions: buildInngestFunctions(), servePath });
  // The adapter is typed for NextRequest; route handlers receive one at runtime.
  return { GET: h.GET as unknown as Handler, POST: h.POST as unknown as Handler, PUT: h.PUT as unknown as Handler };
}
