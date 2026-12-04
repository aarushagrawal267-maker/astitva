import "server-only";
import pino, { type Logger } from "pino";
import { env } from "./env";
import { LOG_REDACT_PATHS, redact } from "./redact";

/**
 * Structured JSON logs (§7.15). Every log object is deep-redacted (passwords, tokens, secrets,
 * TOTP, bank and KYC fields, phone numbers and addresses) before it is written, on top of
 * pino's path redaction for well-known fields. Attach `requestId` with `logger.child(...)`.
 */
export const logger: Logger = pino({
  level: env.LOG_LEVEL ?? (env.APP_ENV === "test" ? "silent" : env.isProduction ? "info" : "debug"),
  base: { app: "astitva", env: env.APP_ENV },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: { paths: [...LOG_REDACT_PATHS], censor: "[REDACTED]" },
  formatters: {
    level: (label) => ({ level: label }),
    log: (object) => redact(object, { level: "log" }) as Record<string, unknown>,
  },
  serializers: { err: pino.stdSerializers.err, error: pino.stdSerializers.err },
});

/** A child logger carrying the request or correlation id. */
export function loggerFor(requestId: string | null | undefined, bindings: Record<string, unknown> = {}): Logger {
  return requestId ? logger.child({ requestId, ...bindings }) : logger.child(bindings);
}

/**
 * Report an error that needs a human (Sentry when configured, always the error log).
 * Sentry is loaded lazily so local and test runs never touch it.
 */
export function reportError(error: unknown, context: Record<string, unknown> = {}): void {
  logger.error({ err: error, ...context }, error instanceof Error ? error.message : "error reported");
  if (!env.sentryEnabled) return;
  void import("@sentry/nextjs")
    .then((Sentry) => {
      Sentry.captureException(error, { extra: redact(context, { level: "log" }) as Record<string, unknown> });
    })
    .catch(() => undefined);
}
