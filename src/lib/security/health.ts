/**
 * Health probe logic for /api/health (§20.7 uptime checks). Never throws and never reveals
 * configuration, hostnames, error messages or secrets: only status, db ok/down and the version.
 */

export type HealthReport = {
  status: "ok" | "degraded";
  /** "not_configured": FRONTEND-ONLY MODE with no DATABASE_URL; the site has no database to check. */
  db: "ok" | "down" | "not_configured";
  version: string;
};

export const DB_PROBE_TIMEOUT_MS = 2000;

/**
 * Runs `ping` (a `SELECT 1`) with a timeout; any error or timeout reports the database as down.
 * `ping` null means the deployment has no database by design (FRONTEND-ONLY MODE): healthy.
 */
export async function checkHealth(
  ping: (() => Promise<unknown>) | null,
  version: string,
  timeoutMs: number = DB_PROBE_TIMEOUT_MS,
): Promise<HealthReport> {
  if (!ping) return { status: "ok", db: "not_configured", version: sanitizeVersion(version) };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => resolve("timeout"), timeoutMs);
  });
  let db: HealthReport["db"] = "down";
  try {
    const result = await Promise.race([ping().then(() => "ok" as const), timeout]);
    db = result === "ok" ? "ok" : "down";
  } catch {
    db = "down";
  } finally {
    if (timer) clearTimeout(timer);
  }
  return { status: db === "ok" ? "ok" : "degraded", db, version: sanitizeVersion(version) };
}

/** Version strings are build metadata (semver + short commit); anything else is dropped. */
export function sanitizeVersion(version: string | undefined): string {
  const v = (version ?? "").trim();
  return /^[0-9A-Za-z.+_-]{1,64}$/.test(v) ? v : "unknown";
}
