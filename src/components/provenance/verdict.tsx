/**
 * Verdict band (§5B.12): server-rendered, full opacity, never animated. It is the page's PageHeader
 * (RESTRUCTURE_PLAN §3): breadcrumb, the toned Register label with its status glyph, the verdict as
 * the H1, the one-line explanation as the standfirst, then the code, the check time and the one
 * trust note under it.
 */
import type { ReactNode } from "react";
import { PageHeader } from "@/components/system/page-header";
import type { VerifyState } from "./model";

export const VERDICT: Record<VerifyState, { h1: string; line: string; tone: string; glyph: string; status: string }> = {
  ACTIVE: { h1: "A genuine ASTITVA certificate", line: "This code matches a certificate in the register, and the record below is current.", tone: "olive", glyph: "closed", status: "Current" },
  DEMO: { h1: "DEMO: not a real certificate", line: "This is sample content that shows how a certificate reads. It makes no claim about any object.", tone: "ink", glyph: "dashed", status: "Demonstration" },
  SUPERSEDED: { h1: "This certificate was replaced", line: "A newer version of this certificate exists. Its details are shown below.", tone: "teak", glyph: "notched", status: "Replaced" },
  SUSPENDED: { h1: "Under review: do not rely on this certificate yet", line: "This certificate is paused while we look into it.", tone: "teak", glyph: "paused", status: "Under review" },
  REVOKED: { h1: "This certificate is no longer valid", line: "This certificate has been withdrawn from the register.", tone: "error", glyph: "barred", status: "Withdrawn" },
  NOT_FOUND: { h1: "We cannot find this code", line: "Check the code against the card. Treat a piece that cannot be verified with caution.", tone: "ink", glyph: "open", status: "Not in the register" },
  MALFORMED: { h1: "This code looks mistyped", line: "The last character does not match the rest of the code, so nothing was looked up.", tone: "ink", glyph: "open", status: "Mistyped" },
};

/** The verify pages sit under Contact Us in the navigation (RESTRUCTURE_PLAN §1). */
export const VERIFY_CRUMBS = [
  { label: "Contact Us", href: "/contact" },
  { label: "Verify a piece", href: "/verify" },
] as const;

/** Status by shape as well as colour: a closed ring, dashed, notched, paused, barred or open. */
function Glyph({ kind }: { kind: string }) {
  const dash = kind === "dashed" ? "3 3" : kind === "open" ? "62 14" : undefined;
  return (
    <svg className="verdict-glyph" width="20" height="20" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <circle cx="20" cy="20" r="17" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray={dash} />
      {kind === "closed" && <path d="M13 20.5l4.5 4.5L27 15.5" fill="none" stroke="currentColor" strokeWidth="2" />}
      {kind === "paused" && <path d="M16.5 13v14M23.5 13v14" stroke="currentColor" strokeWidth="2" />}
      {kind === "barred" && <path d="M12 28L28 12" stroke="currentColor" strokeWidth="2" />}
      {kind === "notched" && <path d="M20 1v9" stroke="var(--surface, #fff)" strokeWidth="5" />}
    </svg>
  );
}

export function VerdictBand({ state, code, checkedAt, demo }: { state: VerifyState; code: string; checkedAt: ReactNode; demo: boolean }) {
  const v = VERDICT[state];
  return (
    <div className="verdict" data-state={state} data-tone={v.tone} data-testid="verdict">
      <PageHeader
        breadcrumb={[...VERIFY_CRUMBS]}
        label={
          <>
            <Glyph kind={v.glyph} />
            <span>The Register · {v.status}</span>
          </>
        }
        title={v.h1}
        standfirst={v.line}
        actions={
          <div className="verdict-foot">
            <dl className="verdict-meta">
              <div>
                <dt>Code</dt>
                <dd className="tabular" data-testid="verdict-code">{code || "—"}</dd>
              </div>
              <div>
                <dt>Checked</dt>
                <dd className="tabular">{checkedAt}</dd>
              </div>
              {/* The DEMO verdict already says so in its title; a demonstration record in any other state says it here. */}
              {demo && state !== "DEMO" ? (
                <div>
                  <dt>Record</dt>
                  <dd>Demonstration</dd>
                </div>
              ) : null}
            </dl>
            <p className="verdict-trust">
              Trust this page only when you open it yourself, from the card or by typing the address /verify. A screenshot or a
              forwarded link is not a check.
            </p>
          </div>
        }
      />
    </div>
  );
}
