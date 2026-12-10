import type { ReactNode } from "react";

/**
 * "Needs your decision" (§3.22, §5B.11) on --surface-band, shown only while the email address is
 * unconfirmed. §10.2: an unverified customer can buy, but cannot see certificates or make privacy
 * requests until the address is confirmed.
 */
export function EmailUnconfirmedBand({ email, action }: { email: string; action?: ReactNode }) {
  return (
    <section aria-labelledby="needs-decision-heading" className="bg-surface-band px-5 py-6 sm:px-8" data-testid="needs-decision">
      <h2 id="needs-decision-heading" className="type-label text-text">
        Needs your decision
      </h2>
      <p className="mt-3 type-h4 text-text">Confirm your email address</p>
      <p className="mt-2 max-w-[56ch] type-body">
        We sent a confirmation link to <span translate="no">{email}</span>. Until it is confirmed, certificates and
        privacy requests stay closed; you can still commission pieces.
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </section>
  );
}
