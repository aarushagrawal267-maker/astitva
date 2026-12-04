import type { Metadata } from "next";
import { PrivacyActions } from "@/components/account/preference-forms";
import { AccountPageHeader } from "@/components/account/preview";
import { Link } from "@/components/ui/link";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <div className="grid gap-12">
      <AccountPageHeader
        title="Privacy"
        lede={
          <>
            Your information is yours. Read how the house keeps it in the <Link href="/legal/privacy">privacy notice</Link>.
          </>
        }
        demo={false}
      />
      <PrivacyActions />
    </div>
  );
}
