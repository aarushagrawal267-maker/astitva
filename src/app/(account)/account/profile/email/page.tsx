import type { Metadata } from "next";
import { EmailPreferencesForm } from "@/components/account/preference-forms";
import { AccountPageHeader } from "@/components/account/preview";

export const metadata: Metadata = { title: "Email preferences" };

export default function EmailPreferencesPage() {
  return (
    <div className="grid gap-12">
      <AccountPageHeader title="Email preferences" lede="We write rarely, and only about things you chose." demo={false} />
      <EmailPreferencesForm />
    </div>
  );
}
