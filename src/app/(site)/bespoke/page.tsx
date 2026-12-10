import type { Metadata } from "next";
import {
  ExampleCard,
  RuledList,
  RuledSteps,
  ServiceEnquiry,
  ServiceHeader,
  ServiceNote,
  ServiceProse,
  ServiceSection,
  type EnquiryField,
} from "@/components/services";
import { CardGrid, TextLink } from "@/components/system";
import { asset } from "@/lib/asset";
import { REPLY_WINDOW } from "@/messages/en/shell";

export const metadata: Metadata = {
  title: "Bespoke commissions",
  description:
    "Commission a new piece from a workshop the house works with. How a brief works, the timeline, the deposit and the form.",
  alternates: { canonical: "/bespoke" },
};

const FIELDS: readonly EnquiryField[] = [
  { name: "name", label: "Your name", kind: "text", required: true, autoComplete: "name" },
  { name: "email", label: "Email", kind: "email", required: true, autoComplete: "email" },
  {
    name: "craft",
    label: "Craft",
    kind: "select",
    required: true,
    options: ["Textile and weaving", "Metalwork", "Painting", "Woodwork", "Stone", "Not sure yet"],
  },
  { name: "artisan", label: "A maker you have in mind", kind: "text" },
  {
    name: "purpose",
    label: "What it is for",
    kind: "select",
    required: true,
    options: ["For a home", "A gift", "A wedding", "A collection", "A space or project"],
  },
  { name: "size", label: "Approximate size", kind: "text", hint: "For example 120 × 180 cm, or a sentence." },
  {
    name: "budget",
    label: "Budget band",
    kind: "select",
    required: true,
    options: ["₹50,000 – ₹1,50,000", "₹1,50,000 – ₹5,00,000", "₹5,00,000 – ₹15,00,000", "Above ₹15,00,000"],
  },
  { name: "date", label: "Needed by", kind: "date", hint: "Leave blank if there is no date." },
  {
    name: "brief",
    label: "Your brief",
    kind: "textarea",
    required: true,
    minLength: 40,
    hint: "What it should do, where it will live and anything it must not be.",
  },
  {
    name: "references",
    label: "Reference images",
    kind: "file",
    hint: "JPEG, PNG or WebP. Seen only by the house and your maker.",
  },
];

export default function BespokePage() {
  return (
    <>
      <ServiceHeader
        label="Bespoke commissions"
        title="Commission something that does not yet exist"
        standfirst="Tell us what you need. We introduce you to a master whose hands suit it, agree the drawing with you, and you follow the making week by week."
        plate={{
          src: asset("/demo/images/dhokra-horse/hero-800.webp"),
          caption: "Dhokra horse, lost-wax brass.",
        }}
        enquire={{ label: "Send your brief", href: "#enquire" }}
        secondary={{ label: "How a commission is made", href: "#process" }}
      />

      <ServiceSection
        id="process"
        label="The process"
        title="How a commission is made"
        intro="Most commissions take eight to twenty weeks. The maker sets the pace, not the house."
      >
        <RuledSteps
          steps={[
            {
              title: "Send your brief",
              body: "Use the form below. A person from the house reads every brief.",
              meta: `Reply in ${REPLY_WINDOW.bespoke}`,
            },
            {
              title: "Meet your maker",
              body: "We suggest one or two masters. You speak with them, with translation if needed.",
              meta: "1–2 weeks",
            },
            {
              title: "Agree the drawing",
              body: "Sketches, samples and a fixed price. Nothing is made until you agree.",
              meta: "1–3 weeks",
            },
            {
              title: "Pay the deposit",
              body: "Forty per cent secures the maker's time and materials.",
              meta: "On agreement",
            },
            {
              title: "Follow the making",
              body: "Photographs and notes from the bench in your making journal.",
              meta: "6–16 weeks",
            },
            {
              title: "Receive it",
              body: "Checked, certified and delivered with the maker's signed tag.",
              meta: "Balance on dispatch",
            },
          ]}
        />
      </ServiceSection>

      <ServiceSection
        id="examples"
        tone="sandstone"
        wide
        label="Examples"
        title="What a commission can be"
        intro="Three demonstration briefs. Real commissions appear here only with the client's consent."
      >
        <CardGrid max={3}>
          <ExampleCard
            title="Dining-room kalamkari panel"
            caption="Textile, 240 × 90 cm"
            detail="Example · 14 weeks"
            image={asset("/demo/images/kalamkari-wall-hanging/hero-800.webp")}
          />
          <ExampleCard
            title="Bidri inlay door pulls"
            caption="Metalwork, a set of six"
            detail="Example · 10 weeks"
            image={asset("/demo/images/bidri-vase/hero-800.webp")}
          />
          <ExampleCard
            title="A wedding pattachitra"
            caption="Painting, the couple's two villages"
            detail="Example · 9 weeks"
            image={asset("/demo/images/pattachitra-panel/hero-800.webp")}
          />
        </CardGrid>
      </ServiceSection>

      <ServiceSection
        id="brief"
        label="Your brief"
        title="What a brief needs"
        intro="A good brief is short. These five things help most."
      >
        <RuledList
          items={[
            "Where the piece will live, and the light there",
            "Rough size, even if it is a guess",
            "A budget band you are comfortable with",
            "Any date that matters",
            "Two or three images you like, and one you do not",
          ]}
        />
      </ServiceSection>

      <ServiceSection
        id="deposit"
        label="Terms"
        title="The deposit"
        intro="Why we ask for one, and when it comes back."
      >
        <ServiceProse>
          <p>
            A commission takes a master away from other work for weeks. The deposit pays for their time and
            materials from the first day, whatever happens next.
          </p>
          <p>
            It is forty per cent of the agreed price, paid once the drawing is agreed. The balance is due on
            dispatch.
          </p>
        </ServiceProse>
        <ServiceNote title="If the house cannot deliver what was agreed, the deposit is returned in full.">
          <p>
            Cancelling before the maker accepts is free. What applies after that is set out in the returns and
            cancellations terms.
          </p>
          <TextLink href="/legal/returns-and-cancellations">Returns and cancellations</TextLink>
        </ServiceNote>
      </ServiceSection>

      <ServiceEnquiry
        title="Send your brief"
        intro={`A person from the house replies within ${REPLY_WINDOW.bespoke}.`}
        kind="BESPOKE"
        fields={FIELDS}
        submitLabel="Send your brief"
        responseTime={`Within ${REPLY_WINDOW.bespoke}`}
      />
    </>
  );
}
