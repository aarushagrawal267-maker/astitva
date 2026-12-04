import type { Metadata } from "next";
import { CardGrid, PageHeader, Section, SectionHeading, Split, TextCard, TextLink } from "@/components/system";
import { ContactForm } from "./contact-form";
import "./contact.css";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Write to the house: client care, appointments and private viewings, bespoke commissions and trade.",
  alternates: { canonical: "/contact" },
};

const RESPONSE_TIME = "Within two working days";

/**
 * Contact Us (RESTRUCTURE_PLAN §4): PageHeader; three channel cards; the enquiry form; the studio
 * address (a placeholder until confirmed), response time and the FAQ link.
 */
export default function ContactPage() {
  return (
    <>
      <PageHeader
        label="Client care"
        title="Contact Us"
        standfirst="A person from the house reads every message and replies within two working days. Choose the way that suits you, or write to us below."
      />

      <Section aria-labelledby="channels-h">
        <SectionHeading id="channels-h" title="How to reach the house" />
        <CardGrid max={3}>
          <TextCard label="Client care" title="Orders, delivery and certificates" link={{ label: "Write to client care", href: "#enquiry" }}>
            <p>Questions about an order, its making, delivery, care of a piece or its certificate of provenance.</p>
            <p>[Client care email address]</p>
          </TextCard>
          <TextCard
            label="Appointment"
            title="A private viewing"
            link={{ label: "Request an appointment", href: "#enquiry" }}
          >
            <p>See pieces with a member of the house, at the studio by appointment or by video call from anywhere.</p>
            <p>[Appointment telephone or WhatsApp number]</p>
          </TextCard>
          <TextCard label="Bespoke & trade" title="Commissions and interiors" link={{ label: "Bespoke commissions", href: "/bespoke" }}>
            <p>A piece made to your brief, gifts in number, or work for interiors and hospitality.</p>
            <p>
              <TextLink href="/trade" plain>
                Trade &amp; interiors
              </TextLink>{" "}
              ·{" "}
              <TextLink href="/gifting" plain>
                Gifting
              </TextLink>
            </p>
          </TextCard>
        </CardGrid>
      </Section>

      <Section id="enquiry" tone="sandstone" aria-labelledby="enquiry-h" className="contact-enquiry">
        <Split
          aside={
            <div>
              <SectionHeading id="enquiry-h" label="Enquiry" title="Write to us" intro="Tell us a little about what you need and where you are." />
              <dl className="contact-facts">
                <div>
                  <dt>Response time</dt>
                  <dd>{RESPONSE_TIME}, Monday to Saturday (India Standard Time).</dd>
                </div>
                <div>
                  <dt>Studio</dt>
                  <dd>
                    <address>
                      [Studio name]
                      <br />
                      [Street address]
                      <br />
                      [City, State, PIN code], India
                    </address>
                    <span className="contact-facts__note">Visits by appointment only.</span>
                  </dd>
                </div>
                <div>
                  <dt>Before you write</dt>
                  <dd>
                    <TextLink href="/faq">Read the FAQ</TextLink>
                  </dd>
                </div>
              </dl>
            </div>
          }
        >
          <ContactForm responseTime={RESPONSE_TIME} />
        </Split>
      </Section>
    </>
  );
}
