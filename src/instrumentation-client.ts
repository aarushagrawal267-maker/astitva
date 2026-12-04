/**
 * Browser instrumentation (§17.2, §20.7). Runs before hydration on every page, so it must stay
 * tiny: the Sentry SDK is imported lazily and only when NEXT_PUBLIC_SENTRY_DSN is set at build time
 * (when it is empty the SDK chunk is never requested). Session Replay and other
 * PII-capturing integrations are not enabled; events are scrubbed by sentry-options.ts.
 */
const dsn = (process.env.NEXT_PUBLIC_SENTRY_DSN ?? "").trim();

if (dsn) {
  void Promise.all([import("@sentry/nextjs"), import("@/lib/security/sentry-options")])
    .then(([Sentry, { sentryOptions, tracesSampleRate }]) => {
      const environment = process.env.NEXT_PUBLIC_APP_ENV ?? "local";
      Sentry.init({
        ...sentryOptions({
          dsn,
          environment,
          release: process.env.NEXT_PUBLIC_APP_VERSION,
          tracesSampleRate: tracesSampleRate(process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE, environment),
        }),
      });
    })
    .catch(() => {
      // Monitoring must never break the page.
    });
}
