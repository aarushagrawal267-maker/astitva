import "server-only";
import { z } from "zod";

/**
 * Environment configuration, validated by Zod at boot (§7.13). The app refuses to start when a
 * value is invalid, and in production (APP_ENV=production) when a real provider is missing:
 * local adapters (disk storage, in-process jobs, in-memory rate limits, file mailbox) are for
 * local, test and preview work only (build brief rule 7).
 */

const APP_ENVS = ["local", "test", "preview", "staging", "production"] as const;
export type AppEnv = (typeof APP_ENVS)[number];

/** Empty strings (as in `.env.example`) mean "not set". */
const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
/** Enum-like values may carry an inline `# comment` in `.env` files. */
const word = (v: unknown) => {
  const b = blank(v);
  return typeof b === "string" ? b.split("#")[0]?.trim() || undefined : b;
};

const optionalString = z.preprocess(blank, z.string().optional());
const optionalUrl = z.preprocess(blank, z.url().optional());

/** 32+ random bytes, base64 (`openssl rand -base64 32`). */
const secret32 = z.preprocess(
  blank,
  z
    .string()
    .refine((s) => Buffer.from(s, "base64").length >= 32, "must be at least 32 random bytes, base64-encoded")
    .optional(),
);

const schema = z.object({
  APP_ENV: z.preprocess(word, z.enum(APP_ENVS).default("local")),
  NODE_ENV: z.preprocess(word, z.enum(["development", "test", "production"]).default("development")),
  APP_URL: z.preprocess(blank, z.url().default("http://localhost:3000")),
  LOG_LEVEL: z.preprocess(word, z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).optional()),

  DATABASE_URL: z.preprocess(blank, z.string().min(1).optional()),
  DATABASE_URL_TEST: optionalString,

  SESSION_SECRET: secret32,
  TOTP_ENCRYPTION_KEY: secret32,
  /** Bearer secret for /api/internal/cron/* and /api/internal/outbox. Unset: those endpoints 404. */
  CRON_SECRET: z.preprocess(blank, z.string().min(24, "must be at least 24 characters").optional()),

  STORAGE_DRIVER: z.preprocess(word, z.enum(["local", "r2"]).default("local")),
  R2_ACCOUNT_ID: optionalString,
  R2_ACCESS_KEY_ID: optionalString,
  R2_SECRET_ACCESS_KEY: optionalString,
  R2_BUCKET_PUBLIC: z.preprocess(blank, z.string().default("astitva-public")),
  R2_BUCKET_PRIVATE: z.preprocess(blank, z.string().default("astitva-private")),
  PUBLIC_MEDIA_BASE_URL: z.preprocess(blank, z.url().default("http://localhost:3000/media")),

  INNGEST_EVENT_KEY: optionalString,
  INNGEST_SIGNING_KEY: optionalString,

  UPSTASH_REDIS_REST_URL: optionalUrl,
  UPSTASH_REDIS_REST_TOKEN: optionalString,

  EMAIL_PROVIDER: z.preprocess(word, z.enum(["dev", "postmark"]).default("dev")),
  POSTMARK_SERVER_TOKEN: optionalString,
  EMAIL_FROM: z.preprocess(blank, z.string().min(3).default("ASTITVA <house@example.invalid>")),

  NEXT_PUBLIC_TURNSTILE_SITE_KEY: optionalString,
  TURNSTILE_SECRET_KEY: optionalString,

  SENTRY_DSN: optionalUrl,
  NEXT_PUBLIC_SENTRY_DSN: optionalUrl,
});

type ParsedEnv = z.infer<typeof schema>;

export type Env = ParsedEnv & {
  /** Session/token HMAC secret (dev default in local/test only). */
  SESSION_SECRET: string;
  /** AES-256-GCM key material for TOTP secrets (dev default in local/test only). */
  TOTP_ENCRYPTION_KEY: string;
  isProduction: boolean;
  /** local or test: offline adapters are allowed and insecure dev defaults are filled in. */
  isLocalLike: boolean;
  jobsDriver: "inngest" | "in-process";
  rateLimitDriver: "upstash" | "memory";
  emailDriver: "postmark" | "dev";
  sentryEnabled: boolean;
};

// Fixed, clearly insecure keys so local and test runs work without setup. Never used outside
// local/test: other environments must set real values (checked below).
const DEV_SESSION_SECRET = Buffer.from("astitva-insecure-local-session-secret-0000").toString("base64");
const DEV_TOTP_KEY = Buffer.from("astitva-insecure-local-totp-key-000000000").toString("base64");

export class EnvError extends Error {
  constructor(readonly problems: string[]) {
    super(`Invalid environment configuration:\n - ${problems.join("\n - ")}`);
    this.name = "EnvError";
  }
}

/** Parse and check an environment. Throws `EnvError` listing every problem. */
export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const result = schema.safeParse(source);
  if (!result.success) {
    throw new EnvError(result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
  }
  const e = result.data;
  const isProduction = e.APP_ENV === "production";
  const isLocalLike = e.APP_ENV === "local" || e.APP_ENV === "test";
  // `next build` evaluates server modules without runtime secrets; the check runs at boot instead.
  const isBuild = source["NEXT_PHASE"] === "phase-production-build";
  const problems: string[] = [];

  const jobsDriver = e.INNGEST_EVENT_KEY && e.INNGEST_SIGNING_KEY ? "inngest" : "in-process";
  const rateLimitDriver = e.UPSTASH_REDIS_REST_URL && e.UPSTASH_REDIS_REST_TOKEN ? "upstash" : "memory";
  const emailDriver = e.EMAIL_PROVIDER === "postmark" ? "postmark" : "dev";

  if (e.EMAIL_PROVIDER === "postmark" && !e.POSTMARK_SERVER_TOKEN) {
    problems.push("POSTMARK_SERVER_TOKEN is required when EMAIL_PROVIDER=postmark");
  }
  if (e.STORAGE_DRIVER === "r2" && !(e.R2_ACCOUNT_ID && e.R2_ACCESS_KEY_ID && e.R2_SECRET_ACCESS_KEY)) {
    problems.push("R2_ACCOUNT_ID, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY are required when STORAGE_DRIVER=r2");
  }
  if (Boolean(e.INNGEST_EVENT_KEY) !== Boolean(e.INNGEST_SIGNING_KEY)) {
    problems.push("INNGEST_EVENT_KEY and INNGEST_SIGNING_KEY must be set together");
  }
  if (Boolean(e.UPSTASH_REDIS_REST_URL) !== Boolean(e.UPSTASH_REDIS_REST_TOKEN)) {
    problems.push("UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must be set together");
  }

  if (!isLocalLike && !isBuild) {
    if (!e.DATABASE_URL) problems.push("DATABASE_URL is required");
    if (!e.SESSION_SECRET) problems.push("SESSION_SECRET is required outside local/test");
    if (!e.TOTP_ENCRYPTION_KEY) problems.push("TOTP_ENCRYPTION_KEY is required outside local/test");
  }

  if (isProduction && !isBuild) {
    // Production must never silently fall back to a local adapter (build brief rule 7).
    if (!e.APP_URL.startsWith("https://")) problems.push("APP_URL must be https in production");
    if (e.STORAGE_DRIVER !== "r2") problems.push("STORAGE_DRIVER must be r2 in production");
    if (jobsDriver !== "inngest") problems.push("INNGEST_EVENT_KEY and INNGEST_SIGNING_KEY are required in production");
    if (rateLimitDriver !== "upstash") {
      problems.push("UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required in production");
    }
    if (emailDriver !== "postmark") problems.push("EMAIL_PROVIDER must be postmark in production");
    if (!e.CRON_SECRET) problems.push("CRON_SECRET is required in production");
    if (!e.SENTRY_DSN) problems.push("SENTRY_DSN is required in production");
    if (!e.TURNSTILE_SECRET_KEY || e.TURNSTILE_SECRET_KEY.startsWith("1x0000")) {
      problems.push("TURNSTILE_SECRET_KEY must be a real key in production (not Cloudflare's test key)");
    }
    if (e.EMAIL_FROM.includes("example.invalid")) problems.push("EMAIL_FROM must be a real sender in production");
  }

  if (problems.length > 0) throw new EnvError(problems);

  return {
    ...e,
    SESSION_SECRET: e.SESSION_SECRET ?? DEV_SESSION_SECRET,
    TOTP_ENCRYPTION_KEY: e.TOTP_ENCRYPTION_KEY ?? DEV_TOTP_KEY,
    isProduction,
    isLocalLike,
    jobsDriver,
    rateLimitDriver,
    emailDriver,
    sentryEnabled: Boolean(e.SENTRY_DSN),
  };
}

/** The validated environment of this process. Importing this module fails fast when invalid. */
export const env: Env = loadEnv();
