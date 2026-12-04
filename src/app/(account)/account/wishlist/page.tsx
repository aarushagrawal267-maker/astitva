import type { Metadata } from "next";
import { AccountPage } from "@/components/account/account-page";
import { SavedPieces } from "@/components/account/saved-pieces";
import { Section } from "@/components/system";

export const metadata: Metadata = { title: "Saved" };

export default function SavedPage() {
  return (
    <AccountPage title="Saved" standfirst="Pieces you have kept for later. In the preview they are kept in this browser.">
      <Section contained={false}>
        <SavedPieces />
      </Section>
    </AccountPage>
  );
}
