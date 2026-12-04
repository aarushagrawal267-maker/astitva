import "server-only";
import { logger } from "@/server/core/logger";
import { dispatchPendingEvents, expireStaleApprovals, type DispatchResult } from "@/server/modules/platform";

export type SweepResult = { outbox: DispatchResult; approvalsExpired: number };

/**
 * The once-a-minute sweep (§7.2, §9.13 /api/internal/cron/outbox-sweep): publish or run stranded
 * OutboxEvents, then expire maker-checker requests older than 72 hours (§10.8).
 */
export async function runSweep(options: { limit?: number } = {}): Promise<SweepResult> {
  await import("./registry");
  const limit = options.limit ?? 100;
  const total: DispatchResult = { claimed: 0, done: 0, retrying: 0, dead: 0, published: 0 };
  // Drain in batches, bounded so one request stays well inside a serverless time limit.
  for (let round = 0; round < 5; round++) {
    const r = await dispatchPendingEvents({ limit });
    total.claimed += r.claimed;
    total.done += r.done;
    total.retrying += r.retrying;
    total.dead += r.dead;
    total.published += r.published;
    if (r.claimed < limit) break;
  }
  const approvalsExpired = await expireStaleApprovals();
  if (total.claimed > 0 || approvalsExpired > 0) logger.info({ ...total, approvalsExpired }, "sweep finished");
  return { outbox: total, approvalsExpired };
}
