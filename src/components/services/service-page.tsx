import type { ReactNode } from "react";
import {
  PageHeader,
  Plate,
  Section,
  SectionHeading,
  Split,
  TextLink,
  type Crumb,
  type SectionTone,
} from "@/components/system";
import "./services.css";

/**
 * Service-page blocks (RESTRUCTURE_PLAN §4: Bespoke, Gifting, Trade, Partners). Each page is a
 * ServiceHeader followed by ServiceSections and ends in <ServiceEnquiry>. Server Components.
 */

const CONTACT: Crumb = { label: "Contact Us", href: "/contact" };

export interface ServiceHeaderProps {
  /**
   * The service's name, shown as the Label above the H1 (e.g. "Bespoke"). Leave it out where the
   * breadcrumb already places the page, so the header carries one way-finding line, not two.
   */
  label?: string;
  /** The page's promise, as the H1. */
  title: string;
  standfirst: string;
  /** A 4:5 detail image (desktop only), with a short caption. `demo: false` for the founder's own photographs. */
  plate: { src: string; caption: string; demo?: boolean };
  /** In-page link to the enquiry form, e.g. { label: "Send your brief", href: "#enquire" }. */
  enquire: { label: string; href: string };
  /** A second secondary link, e.g. to the house's terms or a related page. */
  secondary?: { label: string; href: string };
  /** The breadcrumb ancestor; Contact Us by default (the services sit in its menu). */
  parent?: Crumb;
}

/**
 * The service PageHeader: the breadcrumb names the parent (Contact Us) only, so the long H1 never
 * repeats in it; the Label names the service. Links are TextLinks: the form's submit is the page's one
 * primary button.
 */
export function ServiceHeader({
  label,
  title,
  standfirst,
  plate,
  enquire,
  secondary,
  parent = CONTACT,
}: ServiceHeaderProps) {
  return (
    <PageHeader
      breadcrumb={[parent]}
      {...(label ? { label } : {})}
      title={<>{title}</>}
      standfirst={standfirst}
      plate={{ src: plate.src, alt: "", caption: plate.caption, demo: plate.demo ?? true }}
      actions={
        <>
          <TextLink href={enquire.href}>{enquire.label}</TextLink>
          {secondary ? <TextLink href={secondary.href}>{secondary.label}</TextLink> : null}
        </>
      }
    />
  );
}

/**
 * A Section with its heading and intro in the aside (columns 1–5) and the content in columns 7–12, or,
 * with `wide`, the heading above full-width content (card grids).
 */
export function ServiceSection({
  id,
  title,
  label,
  intro,
  tone = "paper",
  wide = false,
  children,
}: {
  id: string;
  title: string;
  label?: string;
  intro?: ReactNode;
  tone?: SectionTone;
  wide?: boolean;
  children: ReactNode;
}) {
  const heading = (
    <SectionHeading
      id={`${id}-title`}
      title={title}
      {...(label ? { label } : {})}
      {...(intro ? { intro } : {})}
    />
  );
  return (
    <Section id={id} tone={tone} aria-labelledby={`${id}-title`} className="svc-section">
      {wide ? (
        <>
          {heading}
          {children}
        </>
      ) : (
        <Split aside={<div className="svc-aside">{heading}</div>}>{children}</Split>
      )}
    </Section>
  );
}

/** Numbered ruled list: the house's way of showing a sequence. `meta` is a timing or a condition. */
export function RuledSteps({
  steps,
}: {
  steps: ReadonlyArray<{ title: string; body: ReactNode; meta?: string }>;
}) {
  return (
    <ol className="svc-steps">
      {steps.map((s, i) => (
        <li key={s.title} className="svc-steps__item">
          <span aria-hidden="true" className="svc-steps__num">
            {String(i + 1).padStart(2, "0")}
          </span>
          <div className="svc-steps__text">
            <h3 className="svc-steps__title type-card-title">{s.title}</h3>
            <div className="svc-steps__body">{s.body}</div>
          </div>
          {s.meta ? <p className="svc-steps__meta">{s.meta}</p> : null}
        </li>
      ))}
    </ol>
  );
}

/** A demonstration example: Plate 4:5 (with the "Demonstration render" line), title, caption, detail. */
export function ExampleCard({
  title,
  caption,
  detail,
  image,
}: {
  title: string;
  caption: string;
  detail: string;
  image: string;
}) {
  return (
    <article className="svc-example">
      <Plate src={image} alt="" aspect="4:5" demo />
      <div className="svc-example__text">
        <h3 className="type-card-title svc-example__title">{title}</h3>
        <p className="svc-example__caption">{caption}</p>
        <p className="svc-example__detail">{detail}</p>
      </div>
    </article>
  );
}

/** A plain ruled list of short statements, in one, two or three columns from 640 px. */
export function RuledList({ items, columns = 1 }: { items: readonly string[]; columns?: 1 | 2 | 3 }) {
  return (
    <ul className="svc-list" data-columns={columns}>
      {items.map((t) => (
        <li key={t} className="svc-list__item">
          {t}
        </li>
      ))}
    </ul>
  );
}

/** Ruled term-and-description pairs (what arrives in the box, capabilities by craft). */
export function RuledFacts({
  items,
  columns = 2,
}: {
  items: ReadonlyArray<readonly [term: string, description: ReactNode]>;
  columns?: 1 | 2;
}) {
  return (
    <dl className="svc-facts" data-columns={columns}>
      {items.map(([term, description]) => (
        <div key={term} className="svc-facts__item">
          <dt className="type-card-title svc-facts__term">{term}</dt>
          <dd className="svc-facts__desc">{description}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Running text inside a service section: Body, at the 60ch measure. */
export function ServiceProse({ children }: { children: ReactNode }) {
  return <div className="svc-prose">{children}</div>;
}

/** A closing pull line in serif, set apart by a hairline (a promise, a condition that matters). */
export function ServiceNote({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="svc-note">
      <p className="svc-note__title type-card-title">{title}</p>
      <div className="svc-note__body">{children}</div>
    </aside>
  );
}
