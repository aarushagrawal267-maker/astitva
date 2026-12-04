import type { Metadata } from "next";
import { AccountPage } from "@/components/account/account-page";
import { DEMO_CUSTOMER } from "@/components/account/demo-data";
import { Section, TextLink } from "@/components/system";

export const metadata: Metadata = { title: "Details" };

export default function DetailsPage() {
  return (
    <AccountPage
      title="Details"
      standfirst="Your name, how the house reaches you, and what it may write to you about."
    >
      <Section contained={false}>
        <dl className="grid gap-6 border-t border-line pt-8 sm:grid-cols-2">
          <div>
            <dt className="type-label text-text-muted">Name</dt>
            <dd className="mt-1 type-body" translate="no">
              {DEMO_CUSTOMER.name}
            </dd>
          </div>
          <div>
            <dt className="type-label text-text-muted">Email</dt>
            <dd className="mt-1 type-body" translate="no">
              {DEMO_CUSTOMER.email}
            </dd>
          </div>
          <div>
            <dt className="type-label text-text-muted">Password</dt>
            <dd className="mt-1 type-body">
              <TextLink href="/forgot-password">Change your password</TextLink>
            </dd>
          </div>
        </dl>
      </Section>
      <Section contained={false}>
        <ul className="grid">
          {[
            ["/account/addresses", "Addresses", "Where your pieces are delivered"],
            ["/account/profile/email", "Email preferences", "What the house may write to you about"],
            ["/account/profile/privacy", "Privacy", "A copy of your information, or closing your account"],
          ].map(([href, label, d]) => (
            <li key={href} className="border-b border-line py-5 first:pt-0">
              <TextLink href={href as `/${string}`}>{label}</TextLink>
              <p className="mt-1 type-small text-text-muted">{d}</p>
            </li>
          ))}
        </ul>
      </Section>
    </AccountPage>
  );
}
