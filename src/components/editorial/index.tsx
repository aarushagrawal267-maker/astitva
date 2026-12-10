/**
 * Editorial building blocks (RESTRUCTURE_PLAN §3, §4): utility and long-read pages are a PageHeader
 * followed by Sections. Nothing here draws its own page top, margins or badges.
 */
import type { ReactNode } from "react";
import { PageHeader, Section, TextLink, type Crumb, type PlateProps } from "@/components/system";
import { Prose } from "@/components/ui";
import { cn } from "@/lib/cn";

/** Breadcrumb ancestors shared by the sub-pages in the About Us and Contact Us menus. */
export const ABOUT_CRUMB: Crumb = { label: "About Us", href: "/about" };
export const CONTACT_CRUMB: Crumb = { label: "Contact Us", href: "/contact" };

export { AboutNav, NextChapter, type AboutHref } from "./about";
export { Article, JournalCard, JournalLead, PullQuote, formatLongDate, isDemoRender, readingMinutes, type JournalItem } from "./long-read";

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
        <Prose className="text-text [&>h2]:text-heading [&>h3]:text-heading [&>h4]:text-heading">{children}</Prose>
      </Section>
      {related?.length ? <RelatedLinks links={related} /> : null}
    </>
  );
}

/**
 * Secondary links at the foot of a page: a quiet ruled row (a Label, then TextLinks), not a full-size
 * section heading over one or two links.
 */
export function RelatedLinks({ links, title = "Read next" }: { links: ReadonlyArray<{ label: string; href: string }>; title?: string }) {
  return (
    <Section aria-label={title}>
      <div className="grid gap-4 border-t border-line pt-8 lg:grid-cols-12 lg:gap-x-6">
        <h2 className="type-label m-0 text-text-muted lg:col-span-3">{title}</h2>
        <ul className="m-0 flex list-none flex-wrap gap-x-10 gap-y-4 p-0 lg:col-span-9">
          {links.map((l) => (
            <li key={l.href}>
              <TextLink href={l.href}>{l.label}</TextLink>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

/** Shown on every legal page until counsel approves a LegalDocument version. Quiet type, no pill. */
export function LegalDraftBanner({ version, updated, className }: { version: string; updated: string; className?: string }) {
  return (
    <div role="note" className={cn("border-y border-line py-4 type-body", className)}>
      <p className="type-label m-0 text-text-muted">Draft — pending counsel review</p>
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
        <Prose tone="plain" className="mt-10 text-text [&_h2]:text-heading">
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

/**
 * A figure that renders only when a real, verified record exists. Until then it shows an em dash and
 * "Not yet published", never a placeholder number. Sits in a <dl>.
 */
export function ImpactFigure({ label, value, source }: { label: string; value: number | null; source?: string }) {
  return (
    <div className="flex flex-col border-t border-line pt-5">
      <dt className="type-small text-text-muted">{label}</dt>
      {value === null ? (
        <dd className="m-0 mt-4">
          <span aria-hidden="true" className="block font-serif text-[clamp(3rem,2.4rem+2.4vw,4.5rem)] leading-none text-text-muted">
            —
          </span>
          <span className="type-label mt-3 block text-text-muted">Not yet published</span>
        </dd>
      ) : (
        <dd className="m-0 mt-4 font-serif text-[clamp(3rem,2.4rem+2.4vw,4.5rem)] leading-none text-text tabular-nums">{value.toLocaleString("en-IN")}</dd>
      )}
      {value !== null && source ? <dd className="type-caption m-0 mt-3 text-text-muted">Source: {source}</dd> : null}
    </div>
  );
}
