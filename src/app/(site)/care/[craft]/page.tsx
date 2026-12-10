import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CardGrid, PageHeader, PieceCard, Section, SectionHeading, Split, TextCard } from "@/components/system";
import { NumberedList, craftPlace, craftWithPlace, materialCareFor } from "@/components/atlas";
import { getCraft, getCrafts, getPieces } from "@/content";

type Params = { params: Promise<{ craft: string }> };

export function generateStaticParams() {
  return getCrafts().map((c) => ({ craft: c.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const craft = getCraft((await params).craft);
  if (!craft) return { title: "Care guide not found" };
  return {
    title: `Caring for ${craft.name}`,
    description: `How to look after ${craft.name}${craftPlace(craft) ? ` from ${craftPlace(craft)}` : ""}: handling, cleaning and keeping.`,
    alternates: { canonical: `/care/${craft.slug}` },
  };
}

/** Place names keep their capital in a sentence. */
const PROPER = /^(Bidar|Fuller|Wrightia)/;

/** A material list for a sentence: "brass", "zinc alloy and silver". */
function listInSentence(items: string[]): string {
  const words = items.map((m) => (PROPER.test(m) ? m : m.charAt(0).toLowerCase() + m.slice(1)));
  return words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : (words[0] ?? "");
}

/** /care/[craft] (RESTRUCTURE_PLAN §4, utility): the care notes of one craft's pieces, with its material's guidance. */
export default async function CraftCarePage({ params }: Params) {
  const craft = getCraft((await params).craft);
  if (!craft) notFound();
  const pieces = getPieces({ craftSlug: craft.slug });
  const care = materialCareFor(craft);
  const notes = [...new Set(pieces.flatMap((p) => p.care))];
  const materials = [...new Set(pieces.flatMap((p) => p.materials))];
  const madeOf = listInSentence(materials.length ? materials : craft.materials);
  const everyday = notes.length ? notes : [care.handling, care.cleaning];

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: "Care", href: "/care" }]}
        label={[craft.family, craftPlace(craft)].filter(Boolean).join(" · ")}
        title={`Caring for ${craft.name}`}
        standfirst={`${craft.name} pieces are made of ${madeOf}. What follows is the house's guidance for them; the care notes on a piece's own page, and on the card sent with it, take precedence.`}
        plate={{ src: craft.image, alt: craftWithPlace(craft), caption: craftWithPlace(craft), demo: craft.isDemo }}
      />

      <Section aria-labelledby="everyday">
        <Split
          aside={
            <SectionHeading
              id="everyday"
              label="Every day"
              title="Everyday care"
              intro={`Gathered from the care notes of every ${craft.name} piece in the collection.`}
            />
          }
        >
          <NumberedList items={everyday.map((n) => ({ key: n, title: n }))} aria-label={`Everyday care for ${craft.name}`} />
        </Split>
      </Section>

      <Section aria-labelledby="material" heading={{ label: care.title, title: `What ${care.noun} asks for`, id: "material" }}>
        <CardGrid>
          <TextCard label="Handling" title="Lifting and placing">
            <p>{care.handling}</p>
          </TextCard>
          <TextCard label="Cleaning" title="Keeping it clean">
            <p>{care.cleaning}</p>
          </TextCard>
          <TextCard label="Keeping" title="Storing it away">
            <p>{care.keeping}</p>
          </TextCard>
          <TextCard label="Client care" title="When to write to us" link={{ label: "Contact client care", href: "/contact" }}>
            <p>{care.ask}</p>
          </TextCard>
        </CardGrid>
      </Section>

      {pieces.length ? (
        <Section
          tone="sandstone"
          aria-labelledby="pieces"
          heading={{ label: "In the collection", title: `Pieces in ${craft.name}`, id: "pieces", action: { label: `About ${craft.name}`, href: `/crafts/${craft.slug}` } }}
        >
          <CardGrid kind="pieces">
            {pieces.map((p) => <PieceCard key={p.slug} piece={p} craft={craft} />)}
          </CardGrid>
        </Section>
      ) : null}
    </>
  );
}
