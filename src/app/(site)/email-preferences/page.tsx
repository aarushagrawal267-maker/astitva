import type { Metadata } from "next";
import { EditorialPage } from "@/components/editorial";
import { Checkbox } from "@/components/ui";
export const metadata: Metadata = { title: "Email preferences", description: "Choose what we write to you about.", robots: { index: false } };
export default function Page() {
  return (
    <EditorialPage eyebrow="Account" title="Email preferences" dek="Order and certificate emails are always sent. Everything else is your choice.">
      <fieldset><legend className="type-label">Optional emails</legend>
        <Checkbox name="journal" label="New journal essays" />
        <Checkbox name="commissions" label="New commissions and editions" />
      </fieldset>
      <p className="type-caption">Saving opens when accounts launch.</p>
    </EditorialPage>
  );
}
