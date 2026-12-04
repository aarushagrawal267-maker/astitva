import type { Metadata } from "next";
import { EmailPreferencesForm } from "@/components/account/preference-forms";
import { PageHeader, Section, SectionHeading, Split, TextLink } from "@/components/system";

export const metadata: Metadata = {
  title: "Email preferences",
  description: "Choose what the house writes to you about.",
  robots: { index: false },
};

const ALWAYS_SENT = [
  "Order confirmations and receipts",
  "Delivery updates",
  "Your certificate of provenance",
  "Replies to your messages",
] as const;

/**
 * Email preferences, reached from the foot of every letter: PageHeader, then the optional letters
 * (the same form as the account page) beside what is always sent.
 */
export default function EmailPreferencesPage() {
  return (
    <>
      <PageHeader
        label="Client care"
        title="Email preferences"
        standfirst="We write rarely, and only about things you chose. Order and certificate emails are always sent; everything else is up to you."
      />
      <Section aria-labelledby="email-prefs-h">
        <Split
          aside={
            <div>
              <SectionHeading
                id="email-prefs-h"
                title="Your letters"
                intro="Change these at any time. Each letter also carries a one-click link to stop it."
              />
              <dl className="grid gap-3 border-t border-line pt-4">
                <dt className="type-label">Always sent</dt>
                <dd className="m-0">
                  <ul className="m-0 grid list-none gap-2 p-0 type-body text-text">
                    {ALWAYS_SENT.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </dd>
              </dl>
              <div className="mt-6">
                <TextLink href="/account/profile">Manage your account details</TextLink>
              </div>
            </div>
          }
        >
          <EmailPreferencesForm />
          <p className="mt-6 type-caption">Preview — preferences are saved in this browser only.</p>
        </Split>
      </Section>
    </>
  );
}
