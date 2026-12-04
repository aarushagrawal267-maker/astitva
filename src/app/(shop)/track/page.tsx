import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader, Section, TextLink } from "@/components/system";
import { STAGES, TrackForm, TrackFormFromQuery } from "@/components/commerce/track-form";
import "@/components/commerce/commerce.css";

export const metadata: Metadata = { title: "Track a commission", robots: { index: false } };

/** The form reads ?ref= in the browser, so it sits in a Suspense boundary; the rest is static. */
export default function TrackPage() {
  return (
    <>
      <PageHeader
        breadcrumb={[{ label: "Contact Us", href: "/contact" }]}
        title="Track a commission"
        standfirst="Follow your piece from the maker's workshop to your door. Enter the reference printed on your Commission Letter."
      />
      <Section>
        <div className="cm-layout">
          <div className="cm-layout__main">
            <Suspense fallback={<TrackForm />}>
              <TrackFormFromQuery />
            </Suspense>
          </div>
          <aside className="cm-layout__aside">
            <section aria-labelledby="track-stages" className="cm-sheet">
              <h2 id="track-stages" className="cm-sheet__title type-h4 text-ink">
                The life of a commission
              </h2>
              <ol className="cm-letter__next type-small">
                {STAGES.map((s) => (
                  <li key={s.name}>
                    <span>
                      <span className="block text-ink">{s.name}</span>
                      <span className="block text-text-muted">{s.note}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <p className="type-small mb-0 mt-6 text-text-muted">
                Questions about a commission?{" "}
                <TextLink href="/contact" plain>
                  Write to client care
                </TextLink>
                .
              </p>
            </section>
          </aside>
        </div>
      </Section>
    </>
  );
}
