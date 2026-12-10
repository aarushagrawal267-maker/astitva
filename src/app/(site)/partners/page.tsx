import type { Metadata } from "next";
import Link from "next/link";
import { RuledList, RuledSteps, ServiceHeader, ServiceProse, ServiceSection } from "@/components/services";
import { ABOUT_CRUMB } from "@/components/editorial";
import { Button, TextLink } from "@/components/system";
import { asset } from "@/lib/asset";
import { REPLY_WINDOW } from "@/messages/en/shell";

/** Artisans register on Collaborations (one artisan form for the whole site); this page explains the terms. */
const REGISTER = "/collaborations?as=artisan";

export const metadata: Metadata = {
  title: "Partner with us",
  description:
    "For artisans and craft clusters: what partnership with the house means, how we verify and what we ask. Register on Collaborations.",
  alternates: { canonical: "/partners" },
};

export default function PartnersPage() {
  return (
    <>
      <ServiceHeader
        parent={ABOUT_CRUMB}
        label="Artisan partnerships"
        title="Work with the house"
        standfirst="For artisans and craft clusters: what partnership means, how we verify and what we ask. To begin, register on Collaborations; a coordinator or family member can fill it in on the maker’s behalf."
        plate={{
          src: asset("/demo/images/bankura-horse/hero-800.webp"),
          caption: "Bankura horse, terracotta.",
        }}
        enquire={{ label: "Register to collaborate", href: REGISTER }}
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
              body: "Every piece names your workshop, and your name, place and words once you agree.",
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

      <ServiceSection
        id="register"
        tone="sandstone"
        title="Register to collaborate"
        intro={`One short form, on Collaborations. We reply within ${REPLY_WINDOW.collaborations}, in your language where we can.`}
      >
        <Button asChild>
          <Link href={REGISTER} prefetch={false}>
            Register to collaborate
          </Link>
        </Button>
      </ServiceSection>
    </>
  );
}
