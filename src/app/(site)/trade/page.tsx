import type { Metadata } from "next";
import { CONTACT_CRUMB } from "@/components/editorial";
import { RuledList, RuledSteps, ServiceEnquiry, ServiceSection, type EnquiryField } from "@/components/services";
import { CardGrid, PageHeader, TextCard } from "@/components/system";

export const metadata: Metadata = {
  title: "Trade",
  description: "For hotels, restaurants, interior designers and architects: capabilities by craft, specification support and trade pricing.",
  alternates: { canonical: "/trade" },
};

const FIELDS: readonly EnquiryField[] = [
  { name: "name", label: "Your name", kind: "text", required: true, autoComplete: "name" },
  { name: "email", label: "Work email", kind: "email", required: true, autoComplete: "email" },
  { name: "company", label: "Practice or company", kind: "text", required: true, autoComplete: "organization" },
  { name: "role", label: "You are", kind: "select", required: true, options: ["Interior designer", "Architect", "Hotel or hospitality", "Restaurant", "Other trade"] },
  { name: "website", label: "Website or portfolio", kind: "text" },
  { name: "phone", label: "Phone", kind: "tel", autoComplete: "tel" },
  { name: "project", label: "A current or recent project", kind: "textarea", required: true, minLength: 30, hint: "Scale, location and timing are enough." },
];

const CRAFTS = [
  ["Textile and weaving", "Wall panels, upholstery cloth, runners. Up to 3 m widths on request."],
  ["Metalwork", "Bidri, dhokra and repoussé for hardware, lighting and objects."],
  ["Painting", "Pattachitra and Gond commissions for walls, suites and menus."],
  ["Woodwork and stone", "Carved panels, screens and inlay to drawing."],
] as const;

export default function TradePage() {
  return (
    <>
      <PageHeader
        breadcrumb={[CONTACT_CRUMB]}
        label="Trade & interiors"
        title="Specify craft by named masters"
        standfirst="For interior designers, architects, hotels and restaurants. We help you specify, sample and schedule hand-made work, with trade pricing once your account is approved."
      />
      <ServiceSection id="capabilities" title="Capabilities by craft" intro="Every tolerance is stated. A handmade piece can differ slightly from its drawing.">
        <CardGrid max={2}>
          {CRAFTS.map(([t, d]) => (
            <TextCard key={t} title={t}><p>{d}</p></TextCard>
          ))}
        </CardGrid>
      </ServiceSection>
      <ServiceSection id="projects" tone="sandstone" title="Project types" intro="Single pieces to full schemes.">
        <RuledList columns={3} items={["Hotel suites and lobbies", "Restaurants and bars", "Private residences", "Offices and boardrooms", "Retail and galleries", "Public and cultural spaces"]} />
      </ServiceSection>
      <ServiceSection id="specification" title="Specification support">
        <RuledSteps steps={[
          { title: "Specification sheets", body: "Every piece page prints as a spec sheet: photograph, orthographic renders labelled as renders, dimensions, materials, making time and care." },
          { title: "Samples", body: "Swatches and finish samples from the maker, posted within India in about two weeks." },
          { title: "Shared lists and presentation view", body: "Save pieces, share the list with a client and present it full-screen." },
        ]} />
      </ServiceSection>
      <ServiceSection id="pricing" title="Trade pricing" intro="Shown only to approved trade accounts.">
        <p className="max-w-[60ch] text-body text-text">Once approved, you see trade prices across the collection when signed in. Makers are paid the same either way; the difference comes from the house&rsquo;s margin.</p>
      </ServiceSection>
      <ServiceEnquiry id="apply" title="Apply for trade" intro="We review applications within three working days." kind="TRADE" fields={FIELDS} submitLabel="Apply for trade" responseTime="Within 3 working days" />
    </>
  );
}
