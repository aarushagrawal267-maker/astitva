import type { Metadata } from "next";
import { EditorialPage } from "@/components/editorial";
import { ContactForm } from "./contact-form";
export const metadata: Metadata = { title: "Contact", description: "Write to the house." };
export default function Page() {
  return (
    <EditorialPage eyebrow="Contact" title="Write to us" dek="A person reads every message. We reply within two working days.">
      <ContactForm />
    </EditorialPage>
  );
}
