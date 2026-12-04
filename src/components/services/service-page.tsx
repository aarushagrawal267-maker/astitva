import type { ReactNode } from "react";
import { Container, DemoBadge } from "@/components/ui";
import { asset } from "@/lib/asset";

/** Shared editorial frame for the four service pages (§3.15). Server Component. */
export function ServiceHero({ eyebrow, title, lede, children }: { eyebrow: string; title: string; lede: ReactNode; children?: ReactNode }) {
  return (
    <header className="border-b border-line bg-surface-band py-16 md:py-28">
      <Container width="wide">
        <p className="text-label uppercase tracking-[0.14em] text-text-muted">{eyebrow}</p>
        <h1 className="mt-4 max-w-[18ch] font-serif text-h1 text-ink md:text-display">{title}</h1>
        <div className="mt-6 max-w-[60ch] text-body-l text-text">{lede}</div>
        {children ? <div className="mt-8">{children}</div> : null}
      </Container>
    </header>
  );
}

export function ServiceSection({ id, title, intro, band = false, children }: { id: string; title: string; intro?: ReactNode; band?: boolean; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`} id={id} className={`py-14 md:py-24 ${band ? "bg-surface-band" : ""}`}>
      <Container width="wide">
        <div className="grid gap-8 md:grid-cols-12">
          <div className="md:col-span-4">
            <h2 id={`${id}-title`} className="font-serif text-h2 text-ink">{title}</h2>
            {intro ? <div className="mt-4 text-body text-text-muted">{intro}</div> : null}
          </div>
          <div className="md:col-span-8">{children}</div>
        </div>
      </Container>
    </section>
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

/** A labelled example that is demonstration content, never presented as real. */
export function ExampleCard({ title, caption, detail, image }: { title: string; caption: string; detail: string; image?: string }) {
  return (
    <figure className="relative flex flex-col border border-line bg-surface-raised">
      <div aria-hidden="true" className="relative aspect-[4/5] bg-sandstone-tint">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {image ? <img src={asset(image)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" /> : null}
        <DemoBadge placement="overlay" />
        <span className="absolute bottom-3 left-3 bg-surface-raised/85 px-2 py-1 text-caption text-text-muted">{image ? "Related craft · demonstration render" : "Illustrative placeholder, not a photograph"}</span>
      </div>
      <figcaption className="p-5">
        <p className="font-serif text-card-title text-ink">{title}</p>
        <p className="mt-1 text-small text-text">{caption}</p>
        <p className="mt-3 text-caption text-text-muted">{detail}</p>
      </figcaption>
    </figure>
  );
}
