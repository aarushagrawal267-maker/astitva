import type { Metadata } from "next";
import { AccountPageHeader } from "@/components/account/preview";
import { SavedPieces } from "@/components/account/saved-pieces";

export const metadata: Metadata = { title: "Saved" };

export default function SavedPage() {
  return (
    <div className="grid gap-12">
      <AccountPageHeader title="Saved" lede="Pieces you have kept for later. In the preview they are kept in this browser." demo={false} />
      <SavedPieces />
    </div>
  );
}
