import type { Metadata } from "next";
import { PageHeader, Section, TextLink } from "@/components/system";
import { Button } from "@/components/ui/button";
import { SkipLink } from "@/components/ui/skip-link";
import { ShopFooter, ShopHeader } from "@/components/layout/shop-shell";
import { withBasePath } from "@/lib/asset";
import { notFoundCopy } from "@/messages/en/shell";
import "@/components/layout/shell.css";

export const metadata: Metadata = { title: notFoundCopy.metaTitle, robots: { index: false } };

/**
 * Unmatched URLs (outside every group): the 404 with a reduced, script-free shell. The same page
 * system as every other page: PageHeader, then one Section with a plain GET search and ways forward.
 */
export default function RootNotFound() {
  return (
    <>
      <SkipLink />
      <ShopHeader variant="system" />
      <main id="main" tabIndex={-1}>
        <PageHeader label={notFoundCopy.kicker} title={notFoundCopy.heading} standfirst={notFoundCopy.body} />
        <Section>
          <div className="grid gap-12 lg:grid-cols-12 lg:gap-x-gutter">
            <form action={withBasePath("/search")} method="get" role="search" className="flex flex-wrap items-end gap-3 lg:col-span-6">
              <label htmlFor="nf-q" className="sr-only">
                {notFoundCopy.searchLabel}
              </label>
              <input id="nf-q" name="q" type="search" className="input min-w-0 flex-1" placeholder={notFoundCopy.searchLabel} />
              <Button type="submit" variant="primary">
                {notFoundCopy.searchButton}
              </Button>
            </form>
            <nav aria-label={notFoundCopy.linksHeading} className="lg:col-span-5 lg:col-start-8">
              <p className="type-label mb-4">{notFoundCopy.linksHeading}</p>
              <ul className="grid gap-3">
                {notFoundCopy.links.map((l) => (
                  <li key={l.href}>
                    <TextLink href={l.href}>{l.label}</TextLink>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </Section>
      </main>
      <ShopFooter />
    </>
  );
}
