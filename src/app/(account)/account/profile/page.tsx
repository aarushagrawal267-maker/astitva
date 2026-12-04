import type { Metadata } from "next";
import { DEMO_CUSTOMER } from "@/components/account/demo-data";
import { AccountPageHeader } from "@/components/account/preview";
import { Link } from "@/components/ui/link";
import { TextLink } from "@/components/system";

export const metadata: Metadata = { title: "Details" };

export default function DetailsPage() {
  return (
    <div className="grid gap-12">
      <AccountPageHeader title="Details" />
      <dl className="grid gap-6 border-t border-line pt-8 sm:grid-cols-2">
        <div>
          <dt className="type-label text-text-muted">Name</dt>
          <dd className="mt-1 type-body" translate="no">{DEMO_CUSTOMER.name}</dd>
        </div>
        <div>
          <dt className="type-label text-text-muted">Email</dt>
          <dd className="mt-1 type-body" translate="no">{DEMO_CUSTOMER.email}</dd>
        </div>
        <div>
          <dt className="type-label text-text-muted">Password</dt>
          <dd className="mt-1 type-body">
            <Link href="/forgot-password">Change your password</Link>
          </dd>
        </div>
      </dl>
      <ul className="grid border-t border-line">
        {[
          ["/account/addresses", "Addresses", "Where your pieces are delivered"],
          ["/account/profile/email", "Email preferences", "What the house may write to you about"],
          ["/account/profile/privacy", "Privacy", "A copy of your information, or closing your account"],
        ].map(([href, label, d]) => (
          <li key={href} className="border-b border-line py-5">
            <TextLink href={href as `/${string}`}>
              {label}
            </TextLink>
            <p className="mt-1 type-small text-text-muted">{d}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
