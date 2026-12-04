import type { Metadata } from "next";
import { AddressesEditor } from "@/components/account/addresses-editor";
import { DEMO_ADDRESSES } from "@/components/account/demo-data";
import { AccountPageHeader } from "@/components/account/preview";

export const metadata: Metadata = { title: "Addresses" };

export default function AddressesPage() {
  return (
    <div className="grid gap-12">
      <AccountPageHeader title="Addresses" lede="Where your pieces are delivered. Every parcel travels insured." />
      <AddressesEditor initial={DEMO_ADDRESSES} />
    </div>
  );
}
