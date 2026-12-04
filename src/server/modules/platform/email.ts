import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { env } from "@/server/core/env";
import { AppError, fromZodError } from "@/server/core/errors";
import { logger } from "@/server/core/logger";

/**
 * Email adapter (§7.8). `dev` writes every message to `.storage/mail/` as JSON + HTML + text
 * (local, test, preview); `postmark` sends through Postmark (required in production). Templates,
 * consent, suppression and the Notification log belong to the notifications module, which calls
 * `sendEmail` from outbox consumers.
 */

export type EmailStream = "transactional" | "marketing";

export type SendEmailInput = {
  to: string | string[];
  subject: string;
  text: string;
  html?: string | undefined;
  /** template or purpose, e.g. `verify-email`; used for provider tagging and the dev mailbox */
  tag: string;
  /** transactional (default) and marketing use separate provider streams (§7.8) */
  stream?: EmailStream | undefined;
  replyTo?: string | undefined;
  /** extra headers, e.g. List-Unsubscribe / List-Unsubscribe-Post (RFC 8058) */
  headers?: Record<string, string> | undefined;
  from?: string | undefined;
};

export type SendEmailResult = { id: string; driver: "dev" | "postmark"; providerMessageId: string | null };

export interface EmailAdapter {
  send(message: NormalisedEmail): Promise<{ providerMessageId: string | null }>;
}

export type NormalisedEmail = {
  id: string;
  from: string;
  to: string[];
  subject: string;
  text: string;
  html: string | null;
  tag: string;
  stream: EmailStream;
  replyTo: string | null;
  headers: Record<string, string>;
  createdAt: string;
};

const headerName = z.string().regex(/^[A-Za-z0-9-]{1,64}$/);
const inputSchema = z.strictObject({
  to: z.union([z.email(), z.array(z.email()).min(1).max(50)]),
  subject: z.string().trim().min(1).max(200).refine((s) => !/[\r\n]/.test(s), "no line breaks"),
  text: z.string().min(1).max(200_000),
  html: z.string().max(500_000).optional(),
  tag: z.string().regex(/^[a-z0-9][a-z0-9._-]{0,99}$/),
  stream: z.enum(["transactional", "marketing"]).optional(),
  replyTo: z.email().optional(),
  headers: z.record(headerName, z.string().max(1000).refine((v) => !/[\r\n]/.test(v), "no line breaks")).optional(),
  from: z.string().min(3).max(200).optional(),
});

// ── Dev mailbox ────────────────────────────────────────────────────────────────────────────

export const DEV_MAILBOX_DIR = path.join(process.cwd(), ".storage", "mail");

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

export function createDevMailbox(dir: string = DEV_MAILBOX_DIR): EmailAdapter {
  return {
    async send(message) {
      await mkdir(dir, { recursive: true });
      const base = `${message.createdAt.replace(/[:.]/g, "-")}-${message.id}`;
      const html =
        message.html ??
        `<!doctype html><meta charset="utf-8"><title>${escapeHtml(message.subject)}</title><pre>${escapeHtml(message.text)}</pre>`;
      await writeFile(path.join(dir, `${base}.json`), JSON.stringify(message, null, 2), "utf8");
      await writeFile(path.join(dir, `${base}.html`), html, "utf8");
      await writeFile(path.join(dir, `${base}.txt`), message.text, "utf8");
      logger.info({ mailId: message.id, tag: message.tag, file: `${base}.json` }, "email written to dev mailbox");
      return { providerMessageId: null };
    },
  };
}

/** Messages in the dev mailbox, newest first (tests and e2e read verification links here). */
export async function listDevMail(
  options: { to?: string | undefined; tag?: string | undefined; limit?: number | undefined; dir?: string | undefined } = {},
): Promise<NormalisedEmail[]> {
  const dir = options.dir ?? DEV_MAILBOX_DIR;
  let files: string[];
  try {
    files = (await readdir(dir)).filter((f) => f.endsWith(".json"));
  } catch {
    return [];
  }
  files.sort().reverse();
  const to = options.to?.toLowerCase();
  const out: NormalisedEmail[] = [];
  for (const file of files) {
    const message = JSON.parse(await readFile(path.join(dir, file), "utf8")) as NormalisedEmail;
    if (to && !message.to.some((t) => t.toLowerCase() === to)) continue;
    if (options.tag && message.tag !== options.tag) continue;
    out.push(message);
    if (out.length >= (options.limit ?? 50)) break;
  }
  return out;
}

// ── Postmark ───────────────────────────────────────────────────────────────────────────────

export function createPostmarkAdapter(serverToken: string, fetchImpl: typeof fetch = fetch): EmailAdapter {
  return {
    async send(message) {
      const response = await fetchImpl("https://api.postmarkapp.com/email", {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "x-postmark-server-token": serverToken,
        },
        body: JSON.stringify({
          From: message.from,
          To: message.to.join(", "),
          Subject: message.subject,
          TextBody: message.text,
          ...(message.html ? { HtmlBody: message.html } : {}),
          Tag: message.tag,
          MessageStream: message.stream === "marketing" ? "broadcast" : "outbound",
          ...(message.replyTo ? { ReplyTo: message.replyTo } : {}),
          Headers: Object.entries(message.headers).map(([Name, Value]) => ({ Name, Value })),
          TrackOpens: false,
          TrackLinks: "None",
        }),
        signal: AbortSignal.timeout(10_000),
      }).catch((error: unknown) => {
        throw new AppError("PROVIDER_UNAVAILABLE", "The email provider could not be reached.", { cause: error });
      });
      const body = (await response.json().catch(() => ({}))) as { MessageID?: string; ErrorCode?: number; Message?: string };
      if (!response.ok || (body.ErrorCode ?? 0) !== 0) {
        throw new AppError("PROVIDER_UNAVAILABLE", "The email provider refused the message.", {
          details: { status: response.status, errorCode: body.ErrorCode ?? null, message: body.Message ?? null },
        });
      }
      return { providerMessageId: body.MessageID ?? null };
    },
  };
}

// ── Public API ─────────────────────────────────────────────────────────────────────────────

let adapter: EmailAdapter | null = null;

function activeAdapter(): EmailAdapter {
  if (!adapter) {
    adapter =
      env.emailDriver === "postmark" && env.POSTMARK_SERVER_TOKEN
        ? createPostmarkAdapter(env.POSTMARK_SERVER_TOKEN)
        : createDevMailbox();
  }
  return adapter;
}

/** Send one email through the configured adapter. Throws VALIDATION or PROVIDER_UNAVAILABLE. */
export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) throw fromZodError(parsed.error, "Invalid email message.");
  const m = parsed.data;
  const message: NormalisedEmail = {
    id: randomUUID(),
    from: m.from ?? env.EMAIL_FROM,
    to: (Array.isArray(m.to) ? m.to : [m.to]).map((t) => t.toLowerCase()),
    subject: m.subject,
    text: m.text,
    html: m.html ?? null,
    tag: m.tag,
    stream: m.stream ?? "transactional",
    replyTo: m.replyTo ?? null,
    headers: m.headers ?? {},
    createdAt: new Date().toISOString(),
  };
  const { providerMessageId } = await activeAdapter().send(message);
  return { id: message.id, driver: env.emailDriver, providerMessageId };
}

/** Test helper: swap the adapter (pass null to restore the configured one). */
export function setEmailAdapterForTesting(next: EmailAdapter | null): void {
  adapter = next;
}
