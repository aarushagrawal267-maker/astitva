import type { Metadata } from "next";
import { COLLABORATION_COPY, CollaborationTabs } from "@/components/collaborations";
import { PageHeader, Section } from "@/components/system";
import { customerCare } from "@/messages/en/navigation";
import "@/components/collaborations/collaborations.css";

export const metadata: Metadata = {
  title: "Collaborations",
  description: COLLABORATION_COPY.metaDescription,
  alternates: { canonical: "/collaborations" },
};

const WHATSAPP_HREF = `https://wa.me/${customerCare.phoneHref.replace(/\D/g, "")}`;

const NEXT_STEPS = [
  { title: "A person reads it", body: "Every submission is read by someone from the house. Nothing is answered automatically." },
  { title: "We write back", body: "To the phone, WhatsApp or email you gave, with any questions we have." },
  {
    title: "We agree a way to work",
    body: "For artisans, a call and, where it helps, a visit. For buyers and organisations, a call on pieces, quantities and timing.",
  },
] as const;

/**
 * Collaborations (founder changes 10 Dec, §7): the founder's heading and intro as the PageHeader, then
 * the three tabs (artisan or group, buyer, organisation), each with its own form that emails the house,
 * beside what happens after sending and how to reach the house directly.
 */
export default function CollaborationsPage() {
  return (
    <>
      <PageHeader title={COLLABORATION_COPY.heading} standfirst={COLLABORATION_COPY.intro} />
      <Section aria-label="Tell us who you are" className="collab">
        <div className="collab-layout">
          <CollaborationTabs />
          <aside className="collab-next" aria-labelledby="collab-next-h">
            <h2 id="collab-next-h" className="collab-next__heading">
              What happens next
            </h2>
            <ol className="collab-next__steps">
              {NEXT_STEPS.map((s, i) => (
                <li key={s.title}>
                  <span aria-hidden="true" className="collab-next__n">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3 className="collab-next__title">{s.title}</h3>
                    <p className="collab-next__body">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="collab-next__contact">
              <p className="collab-next__title">Prefer to talk?</p>
              <p className="collab-next__body">
                Call <a className="link" href={customerCare.phoneHref}>{customerCare.phoneDisplay}</a>, message us on{" "}
                <a className="link" href={WHATSAPP_HREF} rel="noopener">
                  WhatsApp
                </a>{" "}
                or write to <a className="link" href={`mailto:${customerCare.email}`}>{customerCare.email}</a>.
              </p>
              <p className="collab-next__body collab-next__hours">{customerCare.hours}</p>
            </div>
          </aside>
        </div>
      </Section>
    </>
  );
}
