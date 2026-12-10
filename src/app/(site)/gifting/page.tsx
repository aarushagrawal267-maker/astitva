import type { Metadata } from "next";
import { Suspense } from "react";
import {
  DeliveryPlanner,
  RuledFacts,
  RuledSteps,
  ServiceEnquiry,
  ServiceHeader,
  ServiceNote,
  ServiceProse,
  ServiceSection,
  type EnquiryField,
} from "@/components/services";
import { Plate, TextLink } from "@/components/system";
import { asset } from "@/lib/asset";

export const metadata: Metadata = {
  title: "Gifting",
  description:
    "Gifts made by hand for weddings, occasions and companies. Plan the delivery date, see how a gift arrives and ask for help.",
  alternates: { canonical: "/gifting" },
};

const FIELDS: readonly EnquiryField[] = [
  { name: "name", label: "Your name", kind: "text", required: true, autoComplete: "name" },
  { name: "email", label: "Email", kind: "email", required: true, autoComplete: "email" },
  {
    name: "occasion",
    label: "Occasion",
    kind: "select",
    required: true,
    options: ["Wedding", "Festival", "Birthday or anniversary", "Corporate", "Other"],
  },
  {
    name: "quantity",
    label: "How many gifts",
    kind: "number",
    hint: "Twenty or more is handled as a corporate order.",
  },
  { name: "date", label: "Needed by", kind: "date" },
  { name: "message", label: "Tell us about the gift", kind: "textarea", required: true, minLength: 20 },
];

export default function GiftingPage() {
  return (
    <>
      <ServiceHeader
        label="Gifting"
        title="A gift with a maker's name on it"
        standfirst="Every gift carries the name of the person who made it, a certificate and a card in your words. Plan around your date before you choose."
        plate={{
          src: asset("/products/dhokra-tribal-couple/detail-1.webp"),
          caption: "Dhokra tribal couple, lost-wax brass. Detail.",
          demo: false,
        }}
        enquire={{ label: "Ask for help with a gift", href: "#enquire" }}
        secondary={{ label: "Plan by delivery date", href: "#planner" }}
      />

      <ServiceSection
        id="principles"
        label="Our principles"
        title="How we give"
        intro="Three things we hold to, whatever the occasion."
      >
        <RuledSteps
          steps={[
            { title: "The maker is named", body: "The recipient learns who made the piece, and where." },
            { title: "No guessed dates", body: "We show an arrival window only once we know the country." },
            { title: "Nothing disposable", body: "The box is teak and is meant to be kept." },
          ]}
        />
      </ServiceSection>

      <ServiceSection
        id="planner"
        tone="sandstone"
        label="Planner"
        title="Plan by delivery date"
        intro="Choose where it is going and when it must arrive. Pieces that cannot arrive in time are hidden, never reordered."
      >
        <Suspense fallback={<p className="text-small text-text-muted">Loading the planner</p>}>
          <DeliveryPlanner />
        </Suspense>
        <ServiceNote title="If nothing can arrive in time, give it as a commission.">
          <p>
            A letter names the maker once they accept, with a QR code to the making journal, and the piece
            follows later.
          </p>
        </ServiceNote>
      </ServiceSection>

      <ServiceSection
        id="arrives"
        label="Presentation"
        title="How it arrives"
        intro="One teak box, one card in your words, and the papers that prove where it came from."
      >
        <Plate
          className="svc-figure"
          src={asset("/demo/images/longpi-kettle/hero.webp")}
          alt="A black Longpi stone kettle with a cane handle"
          aspect="3:2"
          caption="Longpi kettle, before boxing."
          demo
        />
        <RuledFacts
          items={[
            ["A teak box", "Made to be kept, and used again."],
            [
              "A card in your words",
              "Up to 300 characters, copied by hand onto cotton-rag card in the studio. In busy weeks it may be printed; we tell you before dispatch.",
            ],
            [
              "Certificate and care card",
              "The certificate is verifiable online; the care card is written in the recipient's language.",
            ],
            ["The maker's signed tag", "Tied to the piece at the bench, before it leaves the workshop."],
          ]}
        />
      </ServiceSection>

      <ServiceSection
        id="corporate"
        label="For companies"
        title="Corporate gifting"
        intro="For twenty gifts or more."
      >
        <ServiceProse>
          <p>
            Volume orders are planned around each maker&rsquo;s capacity, not a warehouse. Allow ten to
            sixteen weeks and tell us early; we will say plainly what can and cannot be made in time.
          </p>
        </ServiceProse>
        <TextLink href="#enquire">Ask about a corporate order</TextLink>
      </ServiceSection>

      <ServiceEnquiry
        title="Ask for help with a gift"
        intro="A person from the house replies within one working day."
        kind="GIFTING"
        fields={FIELDS}
        submitLabel="Send gifting request"
        responseTime="Within 1 working day"
      />
    </>
  );
}
