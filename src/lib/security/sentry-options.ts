/**
 * Shared Sentry options (§17.2, §20.7). Sentry is initialised only when a DSN is set (build brief
 * rule 7: "Sentry (disabled without DSN)"); this file has no Sentry import so the client bundle pays
 * nothing when it is off (src/instrumentation-client.ts imports the SDK lazily).
 */
import { scrubBreadcrumb, scrubEvent, type ScrubbableBreadcrumb, type ScrubbableEvent } from "./scrub";

export type SentryRuntime = "nodejs" | "edge" | "browser";

/** Traces sample rate: SENTRY_TRACES_SAMPLE_RATE (0..1), else 10 % in production and 0 elsewhere. */
export function tracesSampleRate(raw: string | undefined, appEnv: string): number {
  const n = raw === undefined || raw.trim() === "" ? Number.NaN : Number(raw);
  if (Number.isFinite(n) && n >= 0 && n <= 1) return n;
  return appEnv === "production" ? 0.1 : 0;
}

/** Options common to server, edge and browser SDKs (structurally typed; spread into Sentry.init). */
export function sentryOptions(input: { dsn: string; environment: string; release?: string | undefined; tracesSampleRate: number }) {
  return {
    dsn: input.dsn,
    environment: input.environment,
    ...(input.release ? { release: input.release } : {}),
    tracesSampleRate: input.tracesSampleRate,
    // Default PII off (§17.2): no IPs, cookies, request bodies or user details are attached.
    sendDefaultPii: false,
    maxBreadcrumbs: 50,
    beforeSend<E extends object>(event: E): E {
      scrubEvent(event as unknown as ScrubbableEvent); // mutates in place
      return event;
    },
    beforeSendTransaction<E extends object>(event: E): E {
      scrubEvent(event as unknown as ScrubbableEvent); // mutates in place
      return event;
    },
    beforeBreadcrumb<B extends object>(crumb: B): B {
      scrubBreadcrumb(crumb as unknown as ScrubbableBreadcrumb); // mutates in place
      return crumb;
    },
  };
}
