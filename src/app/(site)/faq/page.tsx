import type { Metadata } from "next";
import { REPLY_WINDOW } from "@/messages/en/shell";
import { CONTACT_CRUMB } from "@/components/editorial";
import { PageHeader, Section, SectionHeading, Split, TextLink } from "@/components/system";
import { FAQ_GROUPS } from "./faqs";
import "./faq.css";

export const metadata: Metadata = {
  title: "Questions and answers",
  description:
    "Lead times, delivery, returns, certificates, care, commissions and trade: answers from the house.",
  alternates: { canonical: "/faq" },
};

/**
 * Questions and answers: PageHeader, then one Section with a topic index (sticky on desktop) beside
 * the grouped accordions, then a sandstone band that hands over to Contact Us.
 */
export default function FaqPage() {
  return (
    <>
      <PageHeader
        breadcrumb={[CONTACT_CRUMB]}
        label="Client care"
        title="Questions and answers"
        standfirst={`What people most often ask the house, answered plainly. If yours is not here, a person from the house will reply within ${REPLY_WINDOW.clientCare}.`}
      />

      <Section aria-label="Questions by topic">
        <div className="faq-layout">
          <nav className="faq-index" aria-labelledby="faq-index-h">
            <p id="faq-index-h" className="type-label faq-index__label">
              Topics
            </p>
            <ol className="faq-index__list">
              {FAQ_GROUPS.map((g) => (
                <li key={g.id}>
                  <a href={`#${g.id}`} className="faq-index__link">
                    {g.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="faq-groups">
            {FAQ_GROUPS.map((g) => (
              <section key={g.id} id={g.id} aria-labelledby={`${g.id}-h`} className="faq-group">
                <h2 id={`${g.id}-h`} className="type-h3 faq-group__title">
                  {g.title}
                </h2>
                <div className="faq-list">
                  {g.items.map((f) => (
                    <details key={f.id} id={f.id} className="faq-item">
                      <summary className="faq-item__q">
                        <span className="type-card-title">{f.question}</span>
                        <span aria-hidden="true" className="faq-item__icon" />
                      </summary>
                      <div className="faq-item__a">{f.answer}</div>
                    </details>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </Section>

      <Section tone="sandstone" aria-labelledby="faq-more-h">
        <Split aside={<SectionHeading id="faq-more-h" label="Still asking?" title="Write to the house" />}>
          <div className="faq-more">
            <p className="type-body-l faq-more__text">
              A person from the house reads every message and replies within {REPLY_WINDOW.clientCare}, Monday to
              Saturday.
            </p>
            <div className="faq-more__links">
              <TextLink href="/contact#enquiry">Write to us</TextLink>
              <TextLink href="/contact">All the ways to reach us</TextLink>
            </div>
          </div>
        </Split>
      </Section>
    </>
  );
}
