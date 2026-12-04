import type { Metadata } from "next";
import { AccountPage } from "@/components/account/account-page";
import { PrivacyActions } from "@/components/account/preference-forms";
import { Section, TextLink } from "@/components/system";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <AccountPage
      breadcrumb={[{ label: "Your account", href: "/account" }, { label: "Details", href: "/account/profile" }]}
      title="Privacy"
      standfirst={
        <>
          Your information is yours. Read how the house keeps it in the{" "}
          <TextLink href="/legal/privacy" plain>
            privacy notice
          </TextLink>
          .
        </>
      }
    >
      <Section contained={false}>
        <PrivacyActions />
      </Section>
    </AccountPage>
  );
}
