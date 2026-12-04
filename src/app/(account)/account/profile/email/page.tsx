import type { Metadata } from "next";
import { AccountPage } from "@/components/account/account-page";
import { EmailPreferencesForm } from "@/components/account/preference-forms";
import { Section } from "@/components/system";

export const metadata: Metadata = { title: "Email preferences" };

export default function EmailPreferencesPage() {
  return (
    <AccountPage
      breadcrumb={[{ label: "Your account", href: "/account" }, { label: "Details", href: "/account/profile" }]}
      title="Email preferences"
      standfirst="We write rarely, and only about things you chose."
    >
      <Section contained={false}>
        <EmailPreferencesForm />
      </Section>
    </AccountPage>
  );
}
