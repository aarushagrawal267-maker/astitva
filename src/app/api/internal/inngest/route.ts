import { connection } from "next/server";
import { notFound } from "@/server/jobs/auth";
import { createInngestHandlers, inngestEnabled, type InngestHandlers } from "@/server/modules/platform";

// Inngest job functions (§9.13): one function per registered outbox consumer. Active only when
// INNGEST_EVENT_KEY and INNGEST_SIGNING_KEY are set; otherwise a bare 404 (local and test use the
// in-process dispatcher). Requests are authenticated by Inngest's signing key, never cookies.

let handlers: Promise<InngestHandlers> | null = null;

function load(): Promise<InngestHandlers> {
  handlers ??= import("@/server/jobs/registry").then(() => createInngestHandlers("/api/internal/inngest"));
  return handlers;
}

function method(name: keyof InngestHandlers) {
  return async (request: Request, context: unknown): Promise<Response> => {
    await connection();
    if (!inngestEnabled()) return notFound();
    return (await load())[name](request, context);
  };
}

export const GET = method("GET");
export const POST = method("POST");
export const PUT = method("PUT");
