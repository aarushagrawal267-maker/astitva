import type { Metadata } from "next";
import {
  RuledFacts,
  RuledList,
  RuledSteps,
  ServiceEnquiry,
  ServiceHeader,
  ServiceNote,
  ServiceProse,
  ServiceSection,
  type EnquiryField,
} from "@/components/services";
import { TextLink } from "@/components/system";
import { asset } from "@/lib/asset";

export const metadata: Metadata = {
  title: "Trade & interiors",
  description:
    "For hotels, restaurants, interior designers and architects: capabilities by craft, specification support and trade pricing.",
  alternates: { canonical: "/trade" },
};

const FIELDS: readonly EnquiryField[] = [
  { name: "name", label: "Your name", kind: "text", required: true, autoComplete: "name" },
  { name: "email", label: "Work email", kind: "email", required: true, autoComplete: "email" },
  {
    name: "company",
    label: "Practice or company",
    kind: "text",
    required: true,
    autoComplete: "organization",
  },
  {
    name: "role",
    label: "You are",
    kind: "select",
    required: true,
    options: ["Interior designer", "Architect", "Hotel or hospitality", "Restaurant", "Other trade"],
  },
  { name: "website", label: "Website or portfolio", kind: "text" },
  { name: "phone", label: "Phone", kind: "tel", autoComplete: "tel" },
  {
    name: "project",
    label: "A current or recent project",
    kind: "textarea",
    required: true,
    minLength: 30,
    hint: "Scale, location and timing are enough.",
  },
];

const CRAFTS = [
  ["Textile and weaving", "Wall panels, upholstery cloth and runners. Up to 3 m widths on request."],
  ["Metalwork", "Bidri and Dhokra for hardware, lighting and objects."],
  ["Painting", "Pattachitra as original panels for walls and suites, signed by the painter. We do not reproduce paintings onto print or menus."],
  ["Woodwork and stone", "Carved panels, screens and inlay to drawing."],
] as const;

export default function TradePage() {
  return (
    <>
      <ServiceHeader
        title="Specify craft from the workshops that make it"
        standfirst="For interior designers, architects, hotels and restaurants. We help you specify, sample and schedule hand-made work, with trade pricing once your account is approved."
        plate={{
          src: asset("/demo/images/kalamkari-wall-hanging/detail-1.webp"),
          caption: "Kalamkari, hand-painted cotton. Detail.",
        }}
        enquire={{ label: "Apply for a trade account", href: "#apply" }}
        secondary={{ label: "Capabilities by craft", href: "#capabilities" }}
      />

      <ServiceSection
        id="capabilities"
        label="Capabilities"
        title="What our makers can make for a space"
        intro="Every tolerance is stated. A handmade piece can differ slightly from its drawing."
      >
        <RuledFacts items={CRAFTS} />
      </ServiceSection>

      <ServiceSection
        id="projects"
        tone="sandstone"
        label="Projects"
        title="Single pieces to full schemes"
        intro="The kinds of space we take briefs for."
      >
        <RuledList
          columns={2}
          items={[
            "Hotel suites and lobbies",
            "Restaurants and bars",
            "Private residences",
            "Offices and boardrooms",
            "Retail and galleries",
            "Public and cultural spaces",
          ]}
        />
      </ServiceSection>

      <ServiceSection
        id="specification"
        label="Support"
        title="Specification support"
        intro="What a studio needs to put craft into a drawing set."
      >
        <RuledSteps
          steps={[
            {
              title: "Specification sheets",
              body: "Every piece page prints as a spec sheet: photograph, orthographic renders labelled as renders, dimensions, materials, making time and care.",
            },
            {
              title: "Samples",
              body: "Swatches and finish samples from the maker.",
              meta: "About 2 weeks in India",
            },
            {
              title: "Shared lists and presentation view",
              body: "Save pieces, share the list with a client and present it full-screen.",
            },
          ]}
        />
        <ServiceNote title="Trade pricing is shown only to approved accounts.">
          <p>
            Once approved, you see trade prices across the collection when signed in. Makers are paid the same
            either way; the difference comes from the house&rsquo;s margin.
          </p>
        </ServiceNote>
      </ServiceSection>

      <ServiceSection id="resale" title="Buying in quantity or for resale?" intro="For shops, galleries and buyers ordering in number.">
        <ServiceProse>
          <p>Send a buyer enquiry on Collaborations: the categories you want, the quantities and your timeline.</p>
        </ServiceProse>
        <TextLink href="/collaborations?as=buyer">Send a buyer enquiry</TextLink>
      </ServiceSection>

      <ServiceEnquiry
        id="apply"
        title="Apply for trade"
        intro="We review applications within three working days."
        kind="TRADE"
        fields={FIELDS}
        submitLabel="Apply for trade"
        responseTime="Within 3 working days"
      />

    </>
  );
}
