import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db/client";
import { logger } from "./logger";

/** The Prisma interactive-transaction client passed to every command (§7.2 step 7). */
export type Tx = Prisma.TransactionClient;

export type TransactionOptions = {
  isolationLevel?: Prisma.TransactionIsolationLevel;
  /** ms to wait for a connection (default 5 s) */
  maxWait?: number;
  /** ms the transaction may run (default 15 s) */
  timeout?: number;
};

type CommitHook = () => void | Promise<void>;

const commitHooks = new WeakMap<object, CommitHook[]>();

/**
 * Run `fn` in one transaction (Read Committed by default, §7.6). Nothing slow or external runs
 * inside it (§7.2): use `onCommit(tx, ...)` for work that must happen only after commit, such as
 * the outbox nudge. Hooks never run if the transaction rolls back, and a failing hook is logged,
 * never thrown (the change is already committed).
 */
export async function withTransaction<T>(fn: (tx: Tx) => Promise<T>, options: TransactionOptions = {}): Promise<T> {
  let hooks: CommitHook[] = [];
  const result = await db.$transaction(
    async (tx) => {
      hooks = [];
      commitHooks.set(tx, hooks);
      try {
        return await fn(tx);
      } finally {
        commitHooks.delete(tx);
      }
    },
    {
      isolationLevel: options.isolationLevel ?? "ReadCommitted",
      maxWait: options.maxWait ?? 5_000,
      timeout: options.timeout ?? 15_000,
    },
  );
  for (const hook of hooks) {
    try {
      await hook();
    } catch (error) {
      logger.error({ err: error }, "post-commit hook failed");
    }
  }
  return result;
}

/**
 * Register `hook` to run after `tx` commits. Returns false when `tx` was not opened by
 * `withTransaction` (the caller then decides what to do; the outbox falls back to its sweep).
 */
export function onCommit(tx: Tx, hook: CommitHook): boolean {
  const hooks = commitHooks.get(tx);
  if (!hooks) return false;
  hooks.push(hook);
  return true;
}
