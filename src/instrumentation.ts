/**
 * Server instrumentation (§17.2, §20.7). Sentry starts only when SENTRY_DSN is set (build brief
 * rule 7); without it nothing is loaded. PII scrubbing and "default PII off" come from
 * src/lib/security/sentry-options.ts. Production refuses to boot without SENTRY_DSN
 * (src/server/core/env.ts), so "off" only ever happens in local, test and preview.
 */
import type { Instrumentation } from "next";
import { sentryOptions, tracesSampleRate } from "@/lib/security/sentry-options";

const dsn = (process.env["SENTRY_DSN"] ?? "").trim();

export async function register(): Promise<void> {
  if (!dsn) return;
  const Sentry = await import("@sentry/nextjs");
  const appEnv = process.env["APP_ENV"] ?? "local";
  Sentry.init({
    ...sentryOptions({
      dsn,
      environment: appEnv,
      release: process.env["APP_VERSION"],
      tracesSampleRate: tracesSampleRate(process.env["SENTRY_TRACES_SAMPLE_RATE"], appEnv),
    }),
  });
}

/** Server-side render, route handler, Server Action and proxy errors (Next calls this hook). */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (!dsn) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(err, request, context);
};
