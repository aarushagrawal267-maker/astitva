import type { Metadata } from "next";
import { AccountMobileMenu } from "@/components/account/account-mobile-menu";
import { EmailUnconfirmedBand } from "@/components/account/email-unconfirmed-band";
import { requireCustomer } from "@/components/account/session";
import { Link } from "@/components/ui/link";
import { getCustomerProfile } from "@/server/modules/identity";

export const metadata: Metadata = { title: "Your account" };

export const instant = false;

/**
 * /account overview (§3.22, §5B.11), Phase 1: the client's name, the one fact, and "Your pieces" in its
 * empty state. "Needs your decision" appears only when something is open; the only open item this
 * early is an unconfirmed email address. On the bench, orders and the other sections arrive with
 * their modules (src/components/account/nav.ts lists them).
 */
export default async function AccountOverviewPage() {
  // The guard runs again here, at the data call (§6.1), not only in the layout.
  const { ctx } = await requireCustomer("/account");
  const profile = await getCustomerProfile(ctx);

  return (
    <div className="grid gap-16" data-testid="account-overview">
      {profile.emailVerifiedAt ? null : <EmailUnconfirmedBand email={profile.email} />}

      <header>
        <h1 className="type-h1 text-ink" translate={profile.name ? "no" : undefined}>
          {profile.name ?? "Your account"}
        </h1>
        <p className="mt-6 type-body-l">Nothing is on the bench yet.</p>
        <p className="mt-2 type-small text-text-muted">
          Signed in as{" "}
          <span translate="no" data-testid="account-email">
            {profile.email}
          </span>
        </p>
      </header>

      <section aria-labelledby="your-pieces-heading" className="grid gap-4 border-t border-line pt-8">
        <h2 id="your-pieces-heading" className="type-h3">
          Your pieces
        </h2>
        <p className="max-w-[52ch] type-body">
          When you commission a piece, its making journal opens here: the maker who accepts it, photographs from the
          workshop and each stage until it reaches you.
        </p>
        <p className="max-w-[52ch] type-body text-text-muted">
          Your first certificate is signed when your first piece leaves the workshop.
        </p>
        <ul className="mt-2 flex flex-wrap gap-x-8 gap-y-1">
          <li>
            <Link href="/crafts" variant="standalone">
              Explore the Craft Atlas
            </Link>
          </li>
          <li>
            <Link href="/viewing-room" variant="standalone">
              Enter the Viewing Room
            </Link>
          </li>
        </ul>
      </section>

      <AccountMobileMenu />
    </div>
  );
}
