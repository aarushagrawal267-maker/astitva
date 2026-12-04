import type { Metadata } from "next";
import { AddressesEditor } from "@/components/account/addresses-editor";
import { AccountPage } from "@/components/account/account-page";
import { DEMO_ADDRESSES } from "@/components/account/demo-data";
import { Section } from "@/components/system";

export const metadata: Metadata = { title: "Addresses" };

export default function AddressesPage() {
  return (
    <AccountPage title="Addresses" standfirst="Where your pieces are delivered. Every parcel travels insured.">
      <Section contained={false}>
        <AddressesEditor initial={DEMO_ADDRESSES} />
      </Section>
    </AccountPage>
  );
}
