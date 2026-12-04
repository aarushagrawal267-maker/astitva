/**
 * GET /api/health: uptime probe (§20.7). `{ status, db, version }`. No secrets, hostnames or
 * error text. Exempt from maintenance mode (src/lib/security/routes.ts). Never cached.
 *
 * - Full build (BACKEND_ENABLED=1) or DATABASE_URL set: 200 when the database answers `SELECT 1`
 *   within 2 s, otherwise 503 with `db: "down"`.
 * - FRONTEND-ONLY MODE without DATABASE_URL: 200 with `db: "not_configured"`; Prisma is never
 *   loaded, so the probe cannot crash for want of a database.
 */
import { connection } from "next/server";
import { readSecurityConfig } from "@/lib/security/config";
import { checkHealth } from "@/lib/security/health";

async function pingDatabase(): Promise<void> {
  // Loaded lazily: the client module throws at import when DATABASE_URL is missing, and a health
  // endpoint must answer "down" rather than fail to load.
  // eslint-disable-next-line astitva/module-boundaries -- the health probe is the one route that needs a raw `SELECT 1` on the shared pool (§20.7); no domain data is read.
  const { db } = await import("@/server/db/client");
  await db.$queryRaw`SELECT 1`;
}

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

async function report() {
  await connection();
  const hasDatabase = readSecurityConfig().backendEnabled || Boolean(process.env["DATABASE_URL"]?.trim());
  return checkHealth(hasDatabase ? pingDatabase : null, process.env["APP_VERSION"] ?? "unknown");
}

export async function GET(): Promise<Response> {
  const r = await report();
  return Response.json(r, { status: r.db === "down" ? 503 : 200, headers: NO_STORE });
}

export async function HEAD(): Promise<Response> {
  const r = await report();
  return new Response(null, { status: r.db === "down" ? 503 : 200, headers: NO_STORE });
}
