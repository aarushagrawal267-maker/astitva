/**
 * Verdict band (§5B.12): server-rendered, full opacity, never animated. It is the page's PageHeader
 * (RESTRUCTURE_PLAN §3): breadcrumb, the toned Register label with its glyph, the verdict as the H1,
 * the one-line explanation as the standfirst, and the code and check time under it.
 */
import type { ReactNode } from "react";
import { DemoLabel } from "@/components/system/demo";
import { PageHeader } from "@/components/system/page-header";
import type { VerifyState } from "./model";

export const VERDICT: Record<VerifyState, { h1: string; line: string; tone: string; glyph: string }> = {
  ACTIVE: { h1: "A genuine ASTITVA certificate", line: "This code matches a certificate in the register, and the record below is current.", tone: "olive", glyph: "closed" },
  DEMO: { h1: "DEMO: not a real certificate", line: "This is sample content that shows how a certificate reads. It makes no claim about any object.", tone: "ink", glyph: "dashed" },
  SUPERSEDED: { h1: "This certificate was replaced", line: "A newer version of this certificate exists. Its details are shown below.", tone: "teak", glyph: "notched" },
  SUSPENDED: { h1: "Under review: do not rely on this certificate yet", line: "This certificate is paused while we look into it.", tone: "teak", glyph: "paused" },
  REVOKED: { h1: "This certificate is no longer valid", line: "This certificate has been withdrawn from the register.", tone: "error", glyph: "barred" },
  NOT_FOUND: { h1: "We cannot find this code", line: "Check the code against the card. Treat a piece that cannot be verified with caution.", tone: "ink", glyph: "open" },
  MALFORMED: { h1: "This code looks mistyped", line: "The last character does not match the rest of the code, so nothing was looked up.", tone: "ink", glyph: "open" },
};

function Glyph({ kind }: { kind: string }) {
  const dash = kind === "dashed" ? "4 3" : kind === "open" ? "50 13" : undefined;
  return (
    <svg className="verdict-glyph" width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray={dash} />
      {kind === "closed" && <path d="M13 20.5l4.5 4.5L27 15.5" fill="none" stroke="currentColor" strokeWidth="1.5" />}
      {kind === "paused" && <path d="M17 14v12M23 14v12" stroke="currentColor" strokeWidth="1.5" />}
      {kind === "barred" && <path d="M12 28L28 12" stroke="currentColor" strokeWidth="1.5" />}
      {kind === "notched" && <path d="M20 2v8" stroke="var(--paper, #fff)" strokeWidth="4" />}
    </svg>
  );
}

export function VerdictBand({ state, code, checkedAt, demo }: { state: VerifyState; code: string; checkedAt: ReactNode; demo: boolean }) {
  const v = VERDICT[state];
  return (
    <div className="verdict" data-state={state} data-tone={v.tone} data-testid="verdict">
      <PageHeader
        breadcrumb={[{ label: "Verify a piece", href: "/verify" }]}
        label={
          <>
            <Glyph kind={v.glyph} />
            <span>The Register</span>
          </>
        }
        title={v.h1}
        // The DEMO verdict already says so in its title; a demonstration record in any other state
        // carries the one quiet label beside the title.
        titleAside={demo && state !== "DEMO" ? <DemoLabel /> : undefined}
        standfirst={v.line}
        actions={
          <dl className="verdict-meta">
            <div><dt>Code</dt><dd className="tabular" data-testid="verdict-code">{code || "—"}</dd></div>
            <div><dt>Checked</dt><dd className="tabular">{checkedAt}</dd></div>
          </dl>
        }
      />
    </div>
  );
}
