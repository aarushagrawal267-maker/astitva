import type { ReactNode } from "react";
import { Plate, Section, SectionHeading, Split, type SectionTone } from "@/components/system";

/**
 * Service-page blocks (RESTRUCTURE_PLAN §4: Bespoke, Gifting, Trade, Partners). Each page is a
 * PageHeader followed by ServiceSections and ends in <ServiceEnquiry>. Server Components.
 */

/**
 * A Section with its heading and intro in the aside (columns 1–5) and the content in columns 7–12, or,
 * with `wide`, the heading above full-width content (card grids).
 */
export function ServiceSection({ id, title, intro, tone = "paper", wide = false, children }: { id: string; title: string; intro?: ReactNode; tone?: SectionTone; wide?: boolean; children: ReactNode }) {
  const heading = <SectionHeading id={`${id}-title`} title={title} {...(intro ? { intro } : {})} />;
  return (
    <Section id={id} tone={tone} aria-labelledby={`${id}-title`}>
      {wide ? (
        <>
          {heading}
          {children}
        </>
      ) : (
        <Split aside={heading}>{children}</Split>
      )}
    </Section>
  );
}

/** Numbered ruled list — the house's way of showing a sequence. */
export function RuledSteps({ steps }: { steps: ReadonlyArray<{ title: string; body: ReactNode; meta?: string }> }) {
  return (
    <ol className="divide-y divide-line border-y border-line">
      {steps.map((s, i) => (
        <li key={s.title} className="grid grid-cols-[3rem_1fr] gap-4 py-6 md:grid-cols-[4rem_1fr_10rem]">
          <span aria-hidden="true" className="font-serif text-h3 text-teak type-numerals">{String(i + 1).padStart(2, "0")}</span>
          <div>
            <h3 className="font-serif text-h4 text-ink">{s.title}</h3>
            <div className="mt-2 text-body text-text">{s.body}</div>
          </div>
          {s.meta ? <p className="col-start-2 text-small text-text-muted md:col-start-3 md:text-right">{s.meta}</p> : null}
        </li>
      ))}
    </ol>
  );
}

/** A demonstration example: Plate 4:5 (with the "Demonstration render" caption), title, caption, detail. */
export function ExampleCard({ title, caption, detail, image }: { title: string; caption: string; detail: string; image: string }) {
  return (
    <article className="flex flex-col gap-2">
      <Plate src={image} alt="" aspect="4:5" caption="Related craft" demo />
      <h3 className="type-card-title m-0 mt-2">{title}</h3>
      <p className="m-0 text-small text-text">{caption}</p>
      <p className="m-0 text-caption text-text-muted">{detail}</p>
    </article>
  );
}

/** A plain ruled list of short statements. */
export function RuledList({ items, columns = 2 }: { items: readonly string[]; columns?: 2 | 3 }) {
  return (
    <ul className={`grid gap-4 ${columns === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
      {items.map((t) => (
        <li key={t} className="border-t border-line pt-4 text-body text-ink">{t}</li>
      ))}
    </ul>
  );
}
