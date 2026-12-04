import type { Metadata } from "next";
import NextLink from "next/link";
import { getCrafts } from "@/content";
import { CardGrid, PageHeader, Section, TextCard } from "@/components/system";
import { CraftTile, MATERIAL_CARE, materialCareFor } from "@/components/atlas";

export const metadata: Metadata = {
  title: "Care",
  description: "Looking after handmade work: cloth, metal, turned wood and fired clay, with a care guide for each craft of the house.",
  alternates: { canonical: "/care" },
};

/** Care (RESTRUCTURE_PLAN §4, utility): PageHeader, care by material, a guide for each craft, then client care. */
export default function CarePage() {
  const crafts = getCrafts();
  return (
    <>
      <PageHeader
        label="Client care"
        title="Caring for handmade work"
        standfirst="A handmade piece asks for little: a steady place, a soft cloth and a light hand. This is the house's general guidance; the care notes on a piece's own page, and on the card sent with it, take precedence."
      />

      <Section aria-labelledby="by-material" heading={{ label: "By material", title: "What each material asks for", id: "by-material" }}>
        <CardGrid>
          {MATERIAL_CARE.map((m) => {
            const guides = crafts.filter((c) => materialCareFor(c).key === m.key);
            return (
              <TextCard key={m.key} title={m.title}>
                <p>{m.handling}</p>
                <p>{m.cleaning}</p>
                <p>{m.keeping}</p>
                {guides.length ? (
                  <ul className="m-0 mt-2 list-none border-t border-line p-0 pt-3" aria-label={`Care guides for ${m.title.toLowerCase()}`}>
                    {guides.map((c) => (
                      <li key={c.slug}>
                        <NextLink href={`/care/${c.slug}`} prefetch={false} className="type-small text-text underline decoration-line-strong underline-offset-4 hover:decoration-current">
                          {c.name}
                        </NextLink>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </TextCard>
            );
          })}
        </CardGrid>
      </Section>

      <Section
        tone="sandstone"
        aria-labelledby="by-craft"
        heading={{ label: "By craft", title: "Care guides", id: "by-craft", intro: "Each guide gathers the care notes of that craft's pieces with the guidance for its material." }}
      >
        <CardGrid kind="pieces" max={3} aria-label="Care guides">
          {crafts.map((c) => (
            <CraftTile key={c.slug} craft={c} href={`/care/${c.slug}`} meta={materialCareFor(c).title} />
          ))}
        </CardGrid>
      </Section>

      <Section aria-labelledby="help" heading={{ label: "Client care", title: "When to write to us", id: "help" }}>
        <CardGrid max={3}>
          <TextCard title="A mark, a chip or a crack" link={{ label: "Contact client care", href: "/contact" }}>
            <p>Write to us before cleaning more deeply, polishing or mending anything. We will ask the workshop that made the piece.</p>
          </TextCard>
          <TextCard title="Questions and answers" link={{ label: "Read the answers", href: "/faq" }}>
            <p>Delivery, returns, certificates and the rest of owning a piece of the house.</p>
          </TextCard>
          <TextCard title="Verify a piece" link={{ label: "Check a certificate", href: "/verify" }}>
            <p>Every certificate carries a code. Enter it to see the piece, its maker and its record.</p>
          </TextCard>
        </CardGrid>
      </Section>
    </>
  );
}
