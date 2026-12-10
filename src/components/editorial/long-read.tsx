/**
 * Long-read pieces (RESTRUCTURE_PLAN §3): the pull quote, the journal's cards and its essay layout.
 * Running text keeps a 66ch measure; meta (date, reading time) sits in a narrow column beside it on
 * desktop and in one ruled line above it on a phone.
 */
import NextLink from "next/link";
import type { ReactNode } from "react";
import { Plate } from "@/components/system";
import { Prose } from "@/components/ui";
import { cn } from "@/lib/cn";

/** "2 October 2026" from an ISO date. Fixed to UTC so the static render never drifts by a day. */
export function formatLongDate(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);
}

/** Minutes to read running text at an unhurried 220 words a minute, never less than one. */
export function readingMinutes(paragraphs: readonly string[]): number {
  const words = paragraphs.join(" ").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

const SIZES = {
  h2: "type-h2 max-w-[24ch]",
  h3: "type-h3 max-w-[30ch]",
  /** Set in a narrow margin column beside running text. */
  margin: "font-serif text-[clamp(1.25rem,1.125rem+0.55vw,1.5rem)] leading-[1.32]",
} as const;

/**
 * A pull quote: a short --marker rule, then the line in the serif at display size. On a lamp section the
 * rule and text follow the lamp tokens.
 */
export function PullQuote({ children, cite, size = "h2", className }: { children: ReactNode; cite?: ReactNode; size?: "h2" | "h3" | "margin"; className?: string }) {
  return (
    <figure className={cn("m-0", className)}>
      <span aria-hidden="true" className="mb-6 block h-px w-12 bg-marker" />
      <blockquote className="m-0">
        <p className={cn("m-0 text-heading [text-wrap:balance]", SIZES[size])}>
          <span aria-hidden="true">“</span>
          {children}
          <span aria-hidden="true">”</span>
        </p>
      </blockquote>
      {cite ? <figcaption className="type-caption mt-4 text-text-muted">{cite}</figcaption> : null}
    </figure>
  );
}

export interface JournalItem {
  slug: string;
  title: string;
  dek: string;
  date: string;
  /** The post's one cover image (JournalPost.cover), used everywhere the post is shown. */
  cover: string;
}

/** A cover from the demonstration renders carries the Demonstration line; the house's own photographs do not. */
export const isDemoRender = (src: string) => src.includes("/demo/");

/**
 * A journal item for a CardGrid: Plate 3:2, date, serif title, standfirst. The title is the card's only
 * link and stretches over the whole card.
 */
export function JournalCard({ slug, title, dek, date, cover, priority = false }: JournalItem & { priority?: boolean }) {
  return (
    <article className="group relative flex h-full flex-col">
      <Plate src={cover} alt="" aspect="3:2" demo={isDemoRender(cover)} priority={priority} />
      <p className="type-label mt-5 mb-0 text-text-muted">
        <time dateTime={date}>{formatLongDate(date)}</time>
      </p>
      <h3 className="type-card-title mt-2 mb-0 text-heading [text-wrap:balance]">
        <NextLink
          href={`/journal/${slug}`}
          prefetch={false}
          className="text-inherit no-underline decoration-1 underline-offset-4 group-hover:underline after:absolute after:inset-0 after:content-['']"
        >
          {title}
        </NextLink>
      </h3>
      <p className="type-body mt-2 mb-0 max-w-[48ch] text-text-muted">{dek}</p>
    </article>
  );
}

/** The newest essay, set large: Plate 3:2 across seven columns, the text beside it. One link. */
export function JournalLead({ slug, title, dek, date, cover, minutes }: JournalItem & { minutes: number }) {
  return (
    <article className="group relative grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-x-6">
      <div className="lg:col-span-7">
        <Plate src={cover} alt="" aspect="3:2" demo={isDemoRender(cover)} priority />
      </div>
      <div className="lg:col-span-4 lg:col-start-9 lg:pb-10">
        <p className="type-label m-0 text-text-muted">
          Latest essay · <time dateTime={date}>{formatLongDate(date)}</time>
        </p>
        <h2 className="type-h2 mt-3 mb-0 text-heading [text-wrap:balance]">
          <NextLink
            href={`/journal/${slug}`}
            prefetch={false}
            className="text-inherit no-underline decoration-1 underline-offset-[6px] group-hover:underline after:absolute after:inset-0 after:content-['']"
          >
            {title}
          </NextLink>
        </h2>
        <p className="type-body-l mt-4 mb-0 text-text">{dek}</p>
        <p aria-hidden="true" className="type-small mt-6 mb-0 text-text-muted">
          {minutes} min read <span className="ms-2 inline-block transition-transform duration-150 group-hover:translate-x-0.5">→</span>
        </p>
      </div>
    </article>
  );
}

/**
 * The body of an essay. Desktop: meta in columns 1–3, text in columns 5–11 at a 66ch measure. Phone:
 * the lead image (the header plate is desktop-only), one ruled meta line, then the text.
 */
export function Article({
  date,
  minutes,
  image,
  lede,
  quote,
  children,
}: {
  date: string;
  minutes: number;
  /** Shown on phones only, where the PageHeader plate is hidden. */
  image?: { src: string; alt: string };
  /** The opening paragraph, set larger. */
  lede?: ReactNode;
  /** A line from the essay, set in the margin on desktop (under the meta) and after the text on a phone. */
  quote?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="grid gap-y-8 lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-x-6 lg:gap-y-16">
      {image ? (
        <div className="lg:hidden">
          <Plate src={image.src} alt={image.alt} aspect="3:2" demo={isDemoRender(image.src)} priority />
        </div>
      ) : null}
      <aside aria-label="About this essay" className="lg:col-span-3 lg:row-start-1">
        <dl className="m-0 flex flex-wrap gap-x-6 gap-y-2 border-y border-line py-4 lg:flex-col lg:gap-y-5 lg:border-b-0 lg:py-0 lg:pt-5">
          <div>
            <dt className="type-caption text-text-muted max-lg:sr-only">Published</dt>
            <dd className="type-small m-0 text-text lg:mt-1">
              <time dateTime={date}>{formatLongDate(date)}</time>
            </dd>
          </div>
          <div>
            <dt className="type-caption text-text-muted max-lg:sr-only">Reading time</dt>
            <dd className="type-small m-0 text-text lg:mt-1">{minutes} min read</dd>
          </div>
        </dl>
      </aside>
      <div className="lg:col-span-7 lg:col-start-5 lg:row-span-2 lg:row-start-1">
        {/* Long-read text: cream on the burgundy ground; headings in the brighter heading cream. */}
        <Prose className="text-text [&>h2]:text-heading [&>h3]:text-heading [&>h4]:text-heading">
          {lede ? <p className="m-0 font-serif text-[clamp(1.375rem,1.25rem+0.55vw,1.625rem)] leading-[1.45] text-heading">{lede}</p> : null}
          {children}
        </Prose>
      </div>
      {quote ? (
        <div className="max-lg:mt-4 lg:col-span-3 lg:row-start-2">
          <PullQuote size="margin">{quote}</PullQuote>
        </div>
      ) : null}
    </div>
  );
}
