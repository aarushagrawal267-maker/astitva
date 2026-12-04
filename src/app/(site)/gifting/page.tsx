import type { Metadata } from "next";
import { Suspense } from "react";
import { DeliveryPlanner, EnquiryForm, RuledSteps, ServiceHero, ServiceSection, type EnquiryField } from "@/components/services";
import { asset } from "@/lib/asset";

export const metadata: Metadata = {
  title: "Gifting",
  description: "Gifts made by hand for weddings, occasions and companies. Plan the delivery date, see how a gift arrives and ask for help.",
  alternates: { canonical: "/gifting" },
};

const FIELDS: readonly EnquiryField[] = [
  { name: "name", label: "Your name", kind: "text", required: true, autoComplete: "name" },
  { name: "email", label: "Email", kind: "email", required: true, autoComplete: "email" },
  { name: "occasion", label: "Occasion", kind: "select", required: true, options: ["Wedding", "Festival", "Birthday or anniversary", "Corporate", "Other"] },
  { name: "quantity", label: "How many gifts", kind: "number", hint: "Twenty or more is handled as a corporate order." },
  { name: "date", label: "Needed by", kind: "date" },
  { name: "message", label: "Tell us about the gift", kind: "textarea", required: true, minLength: 20 },
];

export default function GiftingPage() {
  return (
    <>
      <ServiceHero eyebrow="Gifting" title="A gift with a maker's name on it" lede={<p>Every gift carries the name of the person who made it, a certificate and a card in your words. Plan around your date before you choose.</p>} />
      <ServiceSection id="principles" title="How we give" intro="Three things we hold to.">
        <RuledSteps steps={[
          { title: "The maker is named", body: "The recipient learns who made the piece, and where." },
          { title: "No guessed dates", body: "We show an arrival window only once we know the country." },
          { title: "Nothing disposable", body: "The box is teak and is meant to be kept." },
        ]} />
      </ServiceSection>
      <ServiceSection id="planner" band title="Plan by delivery date" intro="Choose where it is going and when it must arrive. Pieces that cannot arrive in time are hidden, never reordered.">
        <Suspense fallback={<p className="text-small text-text-muted">Loading the planner</p>}>
          <DeliveryPlanner />
        </Suspense>
      </ServiceSection>
      <ServiceSection id="arrives" title="How it arrives" intro="One teak box, one card, one certificate.">
        <figure className="border border-line bg-surface-raised">
          <div aria-hidden="true" className="relative aspect-[16/9] bg-sandstone-tint">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset("/demo/images/longpi-kettle/hero.webp")} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            <span className="absolute bottom-3 left-3 bg-surface-raised/85 px-2 py-1 text-caption text-text-muted">Demonstration render · the piece, before boxing</span>
          </div>
          <figcaption className="grid gap-4 p-6 sm:grid-cols-4">
            {[["Teak box", "Made to be kept"], ["Certificate card", "Verifiable online"], ["Care card", "In the recipient's language"], ["Signed tag", "From the maker"]].map(([t, d]) => (
              <div key={t}><p className="font-serif text-h4 text-ink">{t}</p><p className="text-small text-text-muted">{d}</p></div>
            ))}
          </figcaption>
        </figure>
      </ServiceSection>
      <ServiceSection id="cards" band title="Message cards" intro="Written by hand where packing capacity allows.">
        <div className="max-w-[60ch] space-y-4 text-body text-text">
          <p>Write up to 300 characters at checkout. We copy it by hand onto cotton-rag card in the studio. In busy weeks it may be printed; we tell you before dispatch.</p>
          <p><strong className="text-ink">If nothing can arrive in time,</strong> give it as a commission. A letter names the maker once they accept, with a QR code to the making journal, and the piece follows later.</p>
        </div>
      </ServiceSection>
      <ServiceSection id="corporate" title="Corporate gifting" intro="For twenty gifts or more.">
        <p className="max-w-[60ch] text-body text-text">Volume orders are planned around each maker&rsquo;s capacity, not a warehouse. Allow ten to sixteen weeks and tell us early; we will say plainly what can and cannot be made in time.</p>
      </ServiceSection>
      <ServiceSection id="enquire" band title="Ask for help with a gift" intro="A person from the house replies within one working day.">
        <EnquiryForm kind="GIFTING" fields={FIELDS} submitLabel="Send gifting request" responseTime="Within 1 working day" />
      </ServiceSection>
    </>
  );
}
