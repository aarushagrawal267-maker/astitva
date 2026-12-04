import type { Metadata } from "next";
import { EnquiryForm, RuledSteps, ServiceHero, ServiceSection, type EnquiryField } from "@/components/services";

export const metadata: Metadata = {
  title: "Partner with us",
  description: "For artisans and craft clusters. What partnership means, how we verify, what we ask, and a short form a coordinator can fill in.",
  alternates: { canonical: "/partners" },
};

const FIELDS: readonly EnquiryField[] = [
  { name: "name", label: "Your name", kind: "text", required: true, autoComplete: "name" },
  { name: "phone", label: "Phone or WhatsApp", kind: "tel", required: true, autoComplete: "tel" },
  { name: "filler", label: "You are filling this in as", kind: "select", required: true, options: ["The artisan", "A family member", "A cluster coordinator", "Someone else helping"] },
  { name: "craft", label: "Craft", kind: "text", required: true },
  { name: "district", label: "Village or district, and state", kind: "text", required: true },
  { name: "language", label: "Language for our call", kind: "select", options: ["Hindi", "English", "Bengali", "Odia", "Kannada", "Other"] },
  { name: "about", label: "Anything you want us to know", kind: "textarea" },
];

export default function PartnersPage() {
  return (
    <>
      <ServiceHero eyebrow="Partners" title="Work with the house" lede={<p>For artisans and craft clusters. The form is short and can be filled in by a coordinator or family member on the maker&rsquo;s behalf.</p>} />
      <ServiceSection id="charter" title="What partnership means" intro="Our charter, in four lines.">
        <RuledSteps steps={[
          { title: "Your name on your work", body: "Every piece carries the maker's name, place and words." },
          { title: "You set the time", body: "Making windows come from you. We do not ask you to rush." },
          { title: "Paid on agreed terms", body: "An advance on commissions, and the balance on dispatch." },
          { title: "You can leave", body: "No exclusivity unless you choose it." },
        ]} />
      </ServiceSection>
      <ServiceSection id="verify" band title="How we verify" intro="In person, with your consent.">
        <p className="max-w-[60ch] text-body text-text">After a first call, someone from the house visits or meets you through a known cluster. Identity and work records are collected later, privately, only with your consent. Nothing like that is asked on this page.</p>
      </ServiceSection>
      <ServiceSection id="ask" title="What we ask">
        <ul className="grid gap-4 sm:grid-cols-2">
          {["That the work is made by you or your workshop", "That you tell us honestly how long a piece takes", "That you let us photograph the making", "That you tell us early if something goes wrong"].map((t) => (
            <li key={t} className="border-t border-line pt-4 text-body text-ink">{t}</li>
          ))}
        </ul>
      </ServiceSection>
      <ServiceSection id="interest" band title="Express interest" intro="We call back within five working days, in your language where we can.">
        <EnquiryForm kind="ARTISAN_PARTNERSHIP" fields={FIELDS} submitLabel="Express interest" responseTime="A call within 5 working days" />
      </ServiceSection>
    </>
  );
}
