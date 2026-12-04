import type { Metadata } from "next";
import {
  RuledList,
  RuledSteps,
  ServiceEnquiry,
  ServiceHeader,
  ServiceProse,
  ServiceSection,
  type EnquiryField,
} from "@/components/services";
import { ABOUT_CRUMB } from "@/components/editorial";
import { TextLink } from "@/components/system";
import { asset } from "@/lib/asset";

export const metadata: Metadata = {
  title: "Partner with us",
  description:
    "For artisans and craft clusters. What partnership means, how we verify, what we ask, and a short form a coordinator can fill in.",
  alternates: { canonical: "/partners" },
};

const FIELDS: readonly EnquiryField[] = [
  { name: "name", label: "Your name", kind: "text", required: true, autoComplete: "name" },
  { name: "phone", label: "Phone or WhatsApp", kind: "tel", required: true, autoComplete: "tel" },
  {
    name: "filler",
    label: "You are filling this in as",
    kind: "select",
    required: true,
    options: ["The artisan", "A family member", "A cluster coordinator", "Someone else helping"],
  },
  { name: "craft", label: "Craft", kind: "text", required: true },
  { name: "district", label: "Village or district, and state", kind: "text", required: true },
  {
    name: "language",
    label: "Language for our call",
    kind: "select",
    options: ["Hindi", "English", "Bengali", "Odia", "Kannada", "Other"],
  },
  { name: "about", label: "Anything you want us to know", kind: "textarea" },
];

export default function PartnersPage() {
  return (
    <>
      <ServiceHeader
        parent={ABOUT_CRUMB}
        label="Artisan partnerships"
        title="Work with the house"
        standfirst="For artisans and craft clusters. The form is short and can be filled in by a coordinator or family member on the maker’s behalf."
        plate={{
          src: asset("/demo/images/bankura-horse/detail-1.webp"),
          caption: "Bankura terracotta. Detail.",
        }}
        enquire={{ label: "Express interest", href: "#interest" }}
        secondary={{ label: "What partnership means", href: "#charter" }}
      />

      <ServiceSection
        id="charter"
        label="The charter"
        title="What partnership means"
        intro="Our Maker Charter, in four lines."
      >
        <RuledSteps
          steps={[
            {
              title: "Your name on your work",
              body: "Every piece carries the maker's name, place and words.",
            },
            { title: "You set the time", body: "Making windows come from you. We do not ask you to rush." },
            {
              title: "Paid on agreed terms",
              body: "An advance on commissions, and the balance on dispatch.",
            },
            { title: "You can leave", body: "No exclusivity unless you choose it." },
          ]}
        />
      </ServiceSection>

      <ServiceSection
        id="verify"
        tone="sandstone"
        label="Verification"
        title="How we verify"
        intro="In person, with your consent."
      >
        <ServiceProse>
          <p>
            After a first call, someone from the house visits or meets you through a known cluster. Identity
            and work records are collected later, privately, and only with your consent.
          </p>
          <p>Nothing like that is asked on this page.</p>
        </ServiceProse>
      </ServiceSection>

      <ServiceSection
        id="ask"
        label="In return"
        title="What we ask"
        intro="Four things, so that every piece we sell is honest."
      >
        <RuledList
          items={[
            "That the work is made by you or your workshop",
            "That you tell us honestly how long a piece takes",
            "That you let us photograph the making",
            "That you tell us early if something goes wrong",
          ]}
        />
        <TextLink href="/house/charter">Read the full Maker Charter</TextLink>
      </ServiceSection>

      <ServiceEnquiry
        id="interest"
        title="Express interest"
        intro="We call back within five working days, in your language where we can."
        kind="ARTISAN_PARTNERSHIP"
        fields={FIELDS}
        submitLabel="Express interest"
        responseTime="A call within 5 working days"
      />
    </>
  );
}
