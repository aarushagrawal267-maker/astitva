/**
 * The About Us family (RESTRUCTURE_PLAN §1, §4): Our story, How we work, Maker Charter, Authenticity,
 * Impact and Journal read as one book. Every page in it carries the same two pieces of wayfinding:
 *
 * - `AboutNav`, a quiet strip of the six pages directly under the PageHeader (the current page has
 *   the 1 px --marker underline used by the header), scrolling sideways on a phone;
 * - `NextChapter`, one large link to the next page in the sequence, at the foot of the page.
 *
 * Labels and order come from the header's About Us menu, so the three never disagree.
 */
import NextLink from "next/link";
import { Page, Section } from "@/components/system";
import { aboutLinks } from "@/messages/en/navigation";
import { cn } from "@/lib/cn";

/** The href of each page in the family, as listed in the About Us menu. */
export type AboutHref = "/about" | "/house/model" | "/house/charter" | "/authenticity" | "/impact" | "/journal";

/** The title and one-line description each page is introduced with in `NextChapter`. */
const CHAPTERS: Record<AboutHref, { title: string; line: string }> = {
  "/about": { title: "Our story", line: "Who the house is, and the promise every piece carries." },
  "/house/model": { title: "How made to order works", line: "From your commission to the maker’s bench, and how a price is built." },
  "/house/charter": { title: "Maker Charter", line: "What the house commits to every maker, and how each commitment is evidenced." },
  "/authenticity": { title: "Authenticity and its limits", line: "What a certificate records, how to check one, and what it cannot prove." },
  "/impact": { title: "What reaches the makers", line: "Figures reported only from recorded payouts and deliveries, with the method shown." },
  "/journal": { title: "The Journal", line: "Long reads on crafts, makers and materials." },
};

/** Sub-navigation for the About Us family. Place it directly after the PageHeader. */
export function AboutNav({ current }: { current: AboutHref }) {
  return (
    <nav aria-label="About Us pages" className="border-b border-line">
      <Page>
        <ul
          className={cn(
            "m-0 flex list-none gap-8 overflow-x-auto p-0 whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            // Bleed to the screen edge on small screens so the strip scrolls under the margin, not inside it.
            "mx-[calc(-1*var(--grid-margin))] px-[var(--grid-margin)] lg:mx-0 lg:gap-10 lg:px-0",
          )}
        >
          {aboutLinks.map((l) => {
            const active = l.href === current;
            return (
              <li key={l.href} className="shrink-0">
                <NextLink
                  href={l.href}
                  prefetch={false}
                  {...(active ? { "aria-current": "page" as const } : {})}
                  className={cn(
                    "inline-block py-4 type-small no-underline transition-colors duration-150",
                    "decoration-1 underline-offset-[6px] hover:text-heading hover:underline",
                    active ? "text-heading underline decoration-marker" : "text-text-muted decoration-current",
                  )}
                >
                  {l.label}
                </NextLink>
              </li>
            );
          })}
        </ul>
      </Page>
    </nav>
  );
}

/** The foot of an About Us page: the next chapter in the sequence, as one large link. */
export function NextChapter({ current }: { current: AboutHref }) {
  const order = aboutLinks.map((l) => l.href as AboutHref);
  const next = order[(order.indexOf(current) + 1) % order.length] ?? "/about";
  const chapter = CHAPTERS[next];
  return (
    <Section aria-label="Next in About Us">
      <div className="grid gap-4 border-t border-line pt-8 lg:grid-cols-12 lg:gap-x-6 lg:pt-10">
        <p className="type-label m-0 text-text-muted lg:col-span-3">Next in About Us</p>
        <div className="lg:col-span-9">
          <NextLink href={next} prefetch={false} className="group inline-flex items-baseline gap-4 text-heading no-underline">
            <span className="type-h2 decoration-1 underline-offset-[8px] group-hover:underline">{chapter.title}</span>
            <span aria-hidden="true" className="type-h3 transition-transform duration-150 group-hover:translate-x-1">
              →
            </span>
          </NextLink>
          <p className="type-body mt-3 mb-0 max-w-[60ch] text-text-muted">{chapter.line}</p>
        </div>
      </div>
    </Section>
  );
}
