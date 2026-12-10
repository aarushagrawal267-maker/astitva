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
import { CardGrid, PieceCard, Plate, Section, TextLink } from "@/components/system";
import { getPieces } from "@/content";
import { asset } from "@/lib/asset";
import { REPLY_WINDOW } from "@/messages/en/shell";

export const metadata: Metadata = {
  title: "Gifting",
  description:
    "Gifts made by hand for weddings, occasions and companies. Plan the delivery date, see how a gift arrives and ask for help.",
  alternates: { canonical: "/gifting" },
};

const FIELDS: readonly EnquiryField[] = [
  { name: "name", label: "Your name", kind: "text", required: true, autoComplete: "name" },
  { name: "email", label: "Email", kind: "email", required: true, autoComplete: "email" },
  { name: "phone", label: "Phone or WhatsApp", kind: "tel", autoComplete: "tel" },
  { name: "company", label: "Company", kind: "text", autoComplete: "organization", hint: "For a corporate order." },
  { name: "country", label: "Country the gift goes to", kind: "text", required: true, autoComplete: "country-name" },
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
  {
    name: "budget",
    label: "Budget per gift",
    kind: "select",
    options: ["Under ₹5,000", "₹5,000 – ₹15,000", "₹15,000 – ₹50,000", "Above ₹50,000", "Not sure yet"],
  },
  { name: "date", label: "Needed by", kind: "date" },
  { name: "message", label: "Tell us about the gift", kind: "textarea", required: true, minLength: 20 },
];

/** Luxury Gifting, the house's own pieces first, four at most. */
const GIFT_PIECES = [...getPieces({ category: "luxury-gifting" })]
  .sort((a, b) => Number(a.isDemo) - Number(b.isDemo))
  .slice(0, 4);

export default function GiftingPage() {
  return (
    <>
      <ServiceHeader
        label="Gifting"
        title="A gift that arrives with its story"
        standfirst="Every gift travels with the name of the workshop that made it, a certificate and a card in your words. Plan around your date before you choose."
        plate={{
          src: asset("/demo/images/dhokra-lamp/hero-800.webp"),
          caption: "Dhokra hanging lamp, lost-wax brass.",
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
            {
              title: "The making is told",
              body: "The recipient learns which workshop made the piece and how, and the maker's name once they agree to it.",
            },
            { title: "No guessed dates", body: "We show an arrival window only once we know the country." },
            { title: "Nothing disposable", body: "The box is teak and is meant to be kept." },
          ]}
        />
      </ServiceSection>

      <Section
        id="chosen"
        aria-labelledby="chosen-title"
        heading={{
          id: "chosen-title",
          title: "Chosen to be given",
          intro: "Pieces from Luxury Gifting, each sent with the story of its making.",
          action: { label: "Shop Luxury Gifting", href: "/collections/luxury-gifting" },
        }}
      >
        <CardGrid kind="pieces">
          {GIFT_PIECES.map((p) => (
            <PieceCard key={p.slug} piece={p} />
          ))}
        </CardGrid>
      </Section>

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
          src={asset("/products/dhokra-tribal-couple/hero.webp")}
          alt="Dhokra couple: two figures cast in brass, standing side by side on one base"
          aspect="4:5"
          caption="Dhokra couple, lost-wax brass. Photographed by the house."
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
              "The certificate can be checked online; the care card is in English, or Hindi on request.",
            ],
            ["The workshop's tag", "Tied to the piece at the bench, before it leaves the workshop."],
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
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <TextLink href="/collaborations?as=organisation">Ask about a corporate order</TextLink>
          <TextLink href="/collaborations?as=buyer">Buying in quantity or for resale? Send a buyer enquiry</TextLink>
        </div>
      </ServiceSection>

      <ServiceEnquiry
        title="Ask for help with a gift"
        intro={`A person from the house replies within ${REPLY_WINDOW.gifting}.`}
        kind="GIFTING"
        fields={FIELDS}
        submitLabel="Send gifting request"
        responseTime={`Within ${REPLY_WINDOW.gifting}`}
      />
    </>
  );
}
