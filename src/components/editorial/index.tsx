import type { ReactNode } from "react";
import { Container, Prose, Badge } from "@/components/ui";
import { asset } from "@/lib/asset";

/** Editorial page frame: one H1, standfirst, long-read measure (§5B.13). */
export function EditorialPage({ eyebrow, title, dek, children, badge, image }: { eyebrow?: string; title: string; dek?: string; children: ReactNode; badge?: ReactNode; image?: { src: string; alt: string; caption?: string } }) {
  return (
    <Container as="article" width="text" className="py-16 md:py-24">
      <header className="mb-12">
        {eyebrow ? <p className="type-caption uppercase tracking-wide">{eyebrow}</p> : null}
        <h1 className="type-h1 mt-2 text-balance">{title}</h1>
        {dek ? <p className="type-body-l mt-4 text-pretty">{dek}</p> : null}
        {badge ? <div className="mt-4">{badge}</div> : null}
      </header>
      {image ? (
        <figure className="mb-12 md:-mx-16">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={asset(image.src)} alt={image.alt} className="aspect-[4/3] w-full bg-[#ece3d4] object-cover" loading="eager" />
          {image.caption ? <figcaption className="type-caption mt-3 opacity-75">{image.caption}</figcaption> : null}
        </figure>
      ) : null}
      <Prose>{children}</Prose>
    </Container>
  );
}

/** Shown on every legal page until counsel approves a LegalDocument version. */
export function LegalDraftBanner({ version, updated }: { version: string; updated: string }) {
  return (
    <div role="note" className="border border-line p-4 type-body">
      <Badge tone="outline">Draft — pending counsel review</Badge>
      <p className="mt-2">Version {version}, last revised {updated}. This text is a working draft and is not yet binding. The approved version will replace it here.</p>
    </div>
  );
}

export type LegalSection = { heading: string; body: string[] };
export function LegalDocument({ title, version, updated, sections }: { title: string; version: string; updated: string; sections: LegalSection[] }) {
  return (
    <Container as="article" width="text" className="py-16 md:py-24">
      <h1 className="type-h1">{title}</h1>
      <div className="mt-6"><LegalDraftBanner version={version} updated={updated} /></div>
      <nav aria-label="Sections" className="mt-8">
        <ol className="list-decimal ps-6 type-body">
          {sections.map((s, i) => <li key={s.heading}><a className="link" href={`#s${i + 1}`}>{s.heading}</a></li>)}
        </ol>
      </nav>
      <Prose tone="plain" className="mt-10">
        {sections.map((s, i) => (
          <section key={s.heading} aria-labelledby={`s${i + 1}`}>
            <h2 id={`s${i + 1}`}>{i + 1}. {s.heading}</h2>
            {s.body.map((p) => <p key={p}>{p}</p>)}
          </section>
        ))}
      </Prose>
    </Container>
  );
}

/** A figure that renders only when a real, verified record exists; otherwise an honest empty state. */
export function ImpactFigure({ label, value, source }: { label: string; value: number | null; source?: string }) {
  return (
    <div className="border-t border-line pt-4">
      <dt className="type-caption">{label}</dt>
      <dd className="type-h3 mt-1">{value === null ? <span className="type-body">Not yet published — this figure appears once real, verified records exist.</span> : value.toLocaleString("en-IN")}</dd>
      {value !== null && source ? <dd className="type-caption mt-1">Source: {source}</dd> : null}
    </div>
  );
}
