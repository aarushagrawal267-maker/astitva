import type { Metadata } from "next";
import NextLink from "next/link";
import { Button, PageHeader, Section, TextLink } from "@/components/system";

export const metadata: Metadata = {
  title: "Crafts",
  description: "The crafts of the house are now browsed from Collections.",
  alternates: { canonical: "/collections" },
  robots: { index: false, follow: true },
};

/**
 * /crafts (CHANGES_DEC10 §3–4): the Crafts tab is gone and craft information lives in Collections. A
 * static export cannot redirect, so this short page points to "Browse by craft" on /collections.
 */
export default function CraftsPage() {
  return (
    <>
      <PageHeader
        label="Crafts"
        title="The crafts are now in Collections"
        standfirst="Every craft of the house, from Dhokra to wood carving, is under Browse by craft on the Collections page."
        actions={
          <>
            <Button asChild>
              <NextLink href="/collections#crafts" prefetch={false}>Browse by craft</NextLink>
            </Button>
            <TextLink href="/collections">All collections</TextLink>
          </>
        }
      />
      <Section aria-label="Where to go next">
        <p className="m-0 max-w-[60ch] type-body text-text-muted">
          Each craft keeps its own page, reached from its tile: how it is made, who makes it and its pieces.
        </p>
      </Section>
    </>
  );
}
