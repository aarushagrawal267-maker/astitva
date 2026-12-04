import "server-only";
import { Inngest } from "inngest";
import { z } from "zod";
import { env } from "@/server/core/env";
import { reportError } from "@/server/core/logger";
import { db } from "@/server/db/client";
import { inngestEnabled } from "./inngest-runtime";
import { listConsumers, OUTBOX_MAX_ATTEMPTS, type OutboxEventEnvelope } from "./outbox";

/**
 * Inngest job driver (§7.2, §9.13), active only when INNGEST_EVENT_KEY and INNGEST_SIGNING_KEY
 * are set. Each registered outbox consumer becomes its own Inngest function with retries and
 * exponential backoff; when a function gives up, its OutboxEvent is marked DEAD and Sentry is
 * alerted. Served at /api/internal/inngest.
 */

export const INNGEST_EVENT_PREFIX = "astitva/";

let client: Inngest | null = null;

export function getInngest(): Inngest {
  if (!inngestEnabled()) throw new Error("Inngest is not configured");
  client ??= new Inngest({
    id: "astitva",
    ...(env.INNGEST_EVENT_KEY ? { eventKey: env.INNGEST_EVENT_KEY } : {}),
    ...(env.INNGEST_SIGNING_KEY ? { signingKey: env.INNGEST_SIGNING_KEY } : {}),
  });
  return client;
}

const envelopeSchema = z.object({
  id: z.string(),
  type: z.string(),
  aggregateType: z.string(),
  aggregateId: z.string(),
  payload: z.unknown(),
  attempts: z.number().int(),
  createdAt: z.string(),
});

/** Publish one outbox event. The Inngest event id is the OutboxEvent id (de-duplicated). */
export async function publishToInngest(event: OutboxEventEnvelope): Promise<void> {
  await getInngest().send({
    id: event.id,
    name: INNGEST_EVENT_PREFIX + event.type,
    data: { ...event, createdAt: event.createdAt.toISOString() },
  });
}

function parseEnvelope(data: unknown): OutboxEventEnvelope {
  const d = envelopeSchema.parse(data);
  return { ...d, createdAt: new Date(d.createdAt) };
}

/** One Inngest function per registered consumer (call after the jobs registry is loaded). */
export function buildInngestFunctions() {
  const inngest = getInngest();
  return listConsumers().map((consumer) =>
    inngest.createFunction(
      {
        id: `consumer-${consumer.id.replace(/[^a-zA-Z0-9-]/g, "-")}`,
        name: `Outbox consumer ${consumer.id}`,
        triggers: [{ event: INNGEST_EVENT_PREFIX + consumer.type }],
        retries: (OUTBOX_MAX_ATTEMPTS - 1) as 7,
        onFailure: async ({ event, error }) => {
          const original = (event.data as { event?: { data?: unknown } }).event?.data;
          const id = z.object({ id: z.uuid() }).safeParse(original);
          if (id.success) {
            await db.outboxEvent.update({
              where: { id: id.data.id },
              data: { status: "DEAD", lastError: `[${consumer.id}] ${error.message}`.slice(0, 4000), lockedUntil: null },
            });
          }
          reportError(error, { alert: "outbox.dead", consumer: consumer.id, eventType: consumer.type });
        },
      },
      async ({ event, step }) => {
        await step.run("deliver", async () => {
          await consumer.handler(parseEnvelope(event.data));
        });
      },
    ),
  );
}
