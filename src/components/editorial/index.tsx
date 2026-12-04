/**
 * Editorial building blocks (RESTRUCTURE_PLAN §3, §4): utility and long-read pages are a PageHeader
 * followed by Sections. Nothing here draws its own page top, margins or badges.
 */
import type { ReactNode } from "react";
import { PageHeader, Plate, Section, TextLink, type Crumb, type PlateProps } from "@/components/system";
import { Prose } from "@/components/ui";
import { cn } from "@/lib/cn";

/** Breadcrumb ancestors shared by the sub-pages in the About Us and Contact Us menus. */
export const ABOUT_CRUMB: Crumb = { label: "About Us", href: "/about" };
export const CONTACT_CRUMB: Crumb = { label: "Contact Us", href: "/contact" };

export interface EditorialPageProps {
  title: string;
  /** PageHeader label (section). */
  eyebrow?: string;
  /** PageHeader standfirst. */
  dek?: string;
  breadcrumb?: Crumb[];
  /** Desktop plate in the PageHeader (4:5). */
  image?: Omit<PlateProps, "aspect">;
  /** A quiet note above the running text (e.g. the legal draft notice). */
  note?: ReactNode;
  /** Secondary links in their own Section after the text. */
  related?: ReadonlyArray<{ label: string; href: string }>;
  children: ReactNode;
}

/** A long-read page: PageHeader, one Section of running text, optional related links. */
export function EditorialPage({ title, eyebrow, dek, breadcrumb, image, note, related, children }: EditorialPageProps) {
  return (
    <>
      <PageHeader
        title={title}
        {...(eyebrow ? { label: eyebrow } : {})}
        {...(dek ? { standfirst: dek } : {})}
        {...(breadcrumb ? { breadcrumb } : {})}
        {...(image ? { plate: image } : {})}
      />
      <Section>
        {note ? <div className="mb-12 max-w-[66ch]">{note}</div> : null}
        <Prose>{children}</Prose>
      </Section>
      {related?.length ? <RelatedLinks links={related} /> : null}
    </>
  );
}

/** A row of TextLinks, as its own Section. */
export function RelatedLinks({ links, title = "Read next" }: { links: ReadonlyArray<{ label: string; href: string }>; title?: string }) {
  return (
    <Section heading={{ title, as: "h2" }}>
      <ul className="flex flex-wrap gap-x-8 gap-y-4">
        {links.map((l) => (
          <li key={l.href}>
            <TextLink href={l.href}>{l.label}</TextLink>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** Journal item for a CardGrid: Plate 3:2, title, date, dek. */
export function JournalCard({ slug, title, dek, date, image, priority = false }: { slug: string; title: string; dek: string; date: string; image: string; priority?: boolean }) {
  return (
    <article className="flex flex-col gap-3">
      <Plate src={image} alt="" aspect="3:2" demo priority={priority} />
      <h3 className="type-card-title m-0">
        <TextLink href={`/journal/${slug}`} plain>
          {title}
        </TextLink>
      </h3>
      <p className="type-caption m-0">
        <time dateTime={date}>{date}</time>
      </p>
      <p className="type-body m-0 text-text-muted">{dek}</p>
    </article>
  );
}

/** Shown on every legal page until counsel approves a LegalDocument version. Quiet type, no pill. */
export function LegalDraftBanner({ version, updated, className }: { version: string; updated: string; className?: string }) {
  return (
    <div role="note" className={cn("border-y border-line py-4 type-body", className)}>
      <p className="type-label m-0 text-teak">Draft — pending counsel review</p>
      <p className="mt-2 mb-0">Version {version}, last revised {updated}. This text is a working draft and is not yet binding. The approved version will replace it here.</p>
    </div>
  );
}

export type LegalSection = { heading: string; body: string[] };

/** A legal document: PageHeader (under Legal), then the draft notice, contents and text in one Section. */
export function LegalDocument({ title, version, updated, sections }: { title: string; version: string; updated: string; sections: LegalSection[] }) {
  return (
    <>
      <PageHeader breadcrumb={[{ label: "Legal", href: "/legal" }]} label="Legal" title={title} />
      <Section>
        <LegalDraftBanner version={version} updated={updated} className="max-w-[66ch]" />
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
      </Section>
    </>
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
