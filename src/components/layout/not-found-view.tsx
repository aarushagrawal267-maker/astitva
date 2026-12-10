/**
 * The 404 (§4.12, §5B.15) in the one page pattern: PageHeader (label, H1, standfirst, a plain GET
 * search as its action row), then a Section of ways forward as TextCards. No JS; used inside the site
 * chrome by both the root and the (site) not-found routes.
 */
import { Button, CardGrid, PageHeader, Section, TextCard } from "@/components/system";
import { withBasePath } from "@/lib/asset";
import { notFoundCopy } from "@/messages/en/shell";

const WAYS = [
  { label: "Collections", title: "All pieces", body: "Every piece the house offers, with its maker, its craft and its price.", link: { label: "See all pieces", href: "/collections/all" } },
  { label: "Collections", title: "Browse by craft", body: "The crafts the house works with, where each is practised and how it is made.", link: { label: "See the crafts", href: "/collections#crafts" } },
  { label: "Provenance", title: "Verify a piece", body: "Check a certificate code against the register. Nothing about the owner is shown.", link: { label: "Verify a piece", href: "/verify" } },
  { label: "Client care", title: "Speak with the house", body: "Write to us, book a private viewing, or ask about a commission.", link: { label: "Contact Us", href: "/contact" } },
] as const;

export function NotFoundView() {
  return (
    <>
      <PageHeader
        label={notFoundCopy.kicker}
        title={notFoundCopy.heading}
        standfirst={notFoundCopy.body}
        actions={
          <form action={withBasePath("/search")} method="get" role="search" className="status-search">
            <label htmlFor="nf-q" className="sr-only">
              {notFoundCopy.searchLabel}
            </label>
            <input id="nf-q" name="q" type="search" className="input" placeholder={notFoundCopy.searchLabel} autoComplete="off" />
            <Button type="submit" variant="primary">
              {notFoundCopy.searchButton}
            </Button>
          </form>
        }
      />
      <Section aria-labelledby="nf-ways-h" heading={{ id: "nf-ways-h", label: notFoundCopy.linksHeading, title: "Ways into the house" }}>
        <CardGrid>
          {WAYS.map((w) => (
            <TextCard key={w.title} label={w.label} title={w.title} link={w.link}>
              <p>{w.body}</p>
            </TextCard>
          ))}
        </CardGrid>
      </Section>
    </>
  );
}
