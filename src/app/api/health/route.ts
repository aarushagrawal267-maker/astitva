/**
 * GET /api/health: uptime probe (§20.7). `{ status, db: "ok" | "down", version }`, 200 when the
 * database answers `SELECT 1` within 2 s, otherwise 503. No secrets, hostnames or error text.
 * Exempt from maintenance mode (src/lib/security/routes.ts). Never cached.
 */
import { connection } from "next/server";
import { checkHealth } from "@/lib/security/health";

async function pingDatabase(): Promise<void> {
  // Loaded lazily: the client module throws at import when DATABASE_URL is missing, and a health
  // endpoint must answer "down" rather than fail to load.
  // eslint-disable-next-line astitva/module-boundaries -- the health probe is the one route that needs a raw `SELECT 1` on the shared pool (§20.7); no domain data is read.
  const { db } = await import("@/server/db/client");
  await db.$queryRaw`SELECT 1`;
}

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

export async function GET(): Promise<Response> {
  await connection();
  const report = await checkHealth(pingDatabase, process.env["APP_VERSION"] ?? "unknown");
  return Response.json(report, { status: report.db === "ok" ? 200 : 503, headers: NO_STORE });
}

export async function HEAD(): Promise<Response> {
  await connection();
  const report = await checkHealth(pingDatabase, process.env["APP_VERSION"] ?? "unknown");
  return new Response(null, { status: report.db === "ok" ? 200 : 503, headers: NO_STORE });
}
