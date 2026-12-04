import type { Metadata } from "next";
import { EditorialPage } from "@/components/editorial";
export const metadata: Metadata = { title: "Email preferences", description: "Choose what we write to you about.", robots: { index: false } };
export default function Page() {
  return (
    <EditorialPage eyebrow="Account" title="Email preferences" dek="Order and certificate emails are always sent. Everything else is your choice.">
      <fieldset><legend>Optional emails</legend>
        <label className="block"><input type="checkbox" name="journal" /> New journal essays</label>
        <label className="block"><input type="checkbox" name="commissions" /> New commissions and editions</label>
      </fieldset>
      <p className="type-caption">Saving opens when accounts launch.</p>
    </EditorialPage>
  );
}
