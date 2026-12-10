import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  CardGrid,
  PageHeader,
  Section,
  SectionHeading,
  Split,
  TextCard,
  TextLink,
} from "@/components/system";
import { customerCare } from "@/messages/en/navigation";
import { REPLY_WINDOW } from "@/messages/en/shell";
import { findFaq, TOP_FAQ_IDS } from "../faq/faqs";
import "./contact.css";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Write to the house: client care, appointments and private viewings, bespoke commissions and trade.",
  alternates: { canonical: "/contact" },
};

const RESPONSE_TIME = `Within ${REPLY_WINDOW.clientCare}`;

/** The ruled "how" lines at the foot of a channel card (email, number, hours). */
function ChannelDetails({ rows }: { rows: ReadonlyArray<readonly [label: string, value: ReactNode]> }) {
  return (
    <dl className="contact-channel">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Contact Us (RESTRUCTURE_PLAN §4): PageHeader; three channel cards; the house email beside the
 * response time, private viewings and the FAQ link (the founder removed the contact form; the Bespoke,
 * Gifting and Trade forms remain); then the questions people ask first.
 */
export default function ContactPage() {
  const faqs = TOP_FAQ_IDS.map(findFaq).filter((f) => f !== undefined);
  return (
    <>
      <PageHeader
        label="Client care"
        title="Contact Us"
        standfirst={`A person from the house reads every message and replies within ${REPLY_WINDOW.clientCare}. Choose the way that suits you, or write to us below.`}
      />

      <Section aria-labelledby="channels-h">
        <SectionHeading id="channels-h" label="Three ways in" title="How to reach the house" />
        <CardGrid max={3}>
          <TextCard
            label="Client care"
            title="Orders, delivery and certificates"
            link={{ label: "Write to client care", href: "#enquiry" }}
          >
            <p>
              Questions about an order, its making, delivery, the care of a piece or its certificate of
              provenance.
            </p>
            <ChannelDetails
              rows={[
                [
                  "Email",
                  <a key="email" className="underline underline-offset-4" href={`mailto:${customerCare.email}`}>
                    {customerCare.email}
                  </a>,
                ],
                ["Hours", customerCare.hours],
              ]}
            />
          </TextCard>
          <TextCard
            label="Appointment"
            title="A private viewing"
            link={{ label: "Request an appointment", href: "#enquiry" }}
          >
            <p>
              See pieces with a member of the house, at the studio by appointment or by video call from
              anywhere.
            </p>
            <ChannelDetails
              rows={[
                [
                  "Telephone or WhatsApp",
                  <a key="phone" className="underline underline-offset-4" href={customerCare.phoneHref}>
                    {customerCare.phoneDisplay}
                  </a>,
                ],
                ["Where", "The studio, or by video call"],
              ]}
            />
          </TextCard>
          <TextCard
            label="Bespoke & trade"
            title="Commissions and interiors"
            link={{ label: "Bespoke commissions", href: "/bespoke" }}
          >
            <p>
              A piece made to your brief, gifts in number, or work for interiors and hospitality. Each has its
              own page and form.
            </p>
            <ChannelDetails
              rows={[
                [
                  "Also",
                  <span key="also" className="contact-channel__links">
                    <TextLink href="/trade" plain>
                      Trade &amp; interiors
                    </TextLink>
                    <TextLink href="/gifting" plain>
                      Gift help &amp; corporate gifting
                    </TextLink>
                  </span>,
                ],
              ]}
            />
          </TextCard>
        </CardGrid>
      </Section>

      <Section id="enquiry" tone="sandstone" aria-labelledby="enquiry-h" className="contact-enquiry">
        <Split
          aside={
            <div className="contact-aside">
              <SectionHeading
                id="enquiry-h"
                label="Enquiry"
                title="Write to us"
                intro="Tell us a little about what you need and where you are. One email reaches the right person."
              />
              <dl className="contact-facts">
                <div>
                  <dt>Response time</dt>
                  <dd>
                    {RESPONSE_TIME}. {customerCare.hours}.
                  </dd>
                </div>
                <div>
                  <dt>Private viewings</dt>
                  <dd>Private viewings by appointment; we send the address when we confirm.</dd>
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
          <div className="contact-write">
            <p className="type-body-l m-0 max-w-[48ch] text-text">
              Write to the house by email. A person from the house replies to every message.
            </p>
            <p className="type-h3 mt-6 mb-0">
              <a className="underline underline-offset-4" href={`mailto:${customerCare.email}`}>
                {customerCare.email}
              </a>
            </p>
            <p className="type-small mt-4 mb-0 text-text-muted">
              For a commission, a gift or trade, the forms on Bespoke, Gifting and Trade reach the right person directly.
            </p>
          </div>
        </Split>
      </Section>

      <Section aria-labelledby="questions-h">
        <SectionHeading
          id="questions-h"
          label="Questions and answers"
          title="What people ask first"
          action={{ label: "All questions", href: "/faq" }}
        />
        <CardGrid max={3}>
          {faqs.map((f) => (
            <TextCard key={f.id} title={f.question} className="contact-faq">
              {f.answer}
            </TextCard>
          ))}
        </CardGrid>
      </Section>
    </>
  );
}
