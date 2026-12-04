import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RelatedLinks } from "@/components/editorial";
import { CardGrid, PageHeader, PieceCard, Section } from "@/components/system";
import { Prose } from "@/components/ui";
import { getCraft, getCrafts, getPieces } from "@/content";

type Params = { params: Promise<{ craft: string }> };

export function generateStaticParams() {
  return getCrafts().map((c) => ({ craft: c.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const craft = getCraft((await params).craft);
  if (!craft) return { title: "Care guide not found" };
  return { title: `Caring for ${craft.name}`, description: `How to look after ${craft.name} from ${craft.region}: ${craft.materials.join(", ")}.` };
}

/** /care/[craft] (§3, §3.4 "Details"): care notes for one craft, gathered from its pieces' own notes. */
export default async function CraftCarePage({ params }: Params) {
  const craft = getCraft((await params).craft);
  if (!craft) notFound();
  const pieces = getPieces({ craftSlug: craft.slug });
  const notes = [...new Set(pieces.flatMap((p) => p.care))];
  return (
    <>
      <PageHeader
        breadcrumb={[{ label: "Care", href: "/care" }]}
        label="Care"
        title={`Caring for ${craft.name}`}
        standfirst={`${craft.family} from ${craft.region}, ${craft.state}. Each piece page lists its own care notes, which take precedence.`}
        plate={{ src: craft.image, alt: "", caption: `${craft.name}, ${craft.region}`, demo: true }}
      />
      <Section>
        <Prose>
          <h2>Materials</h2>
          <p>{craft.materials.join(", ")}.</p>
          <h2>Everyday care</h2>
          {notes.length ? (
            <ul>
              {notes.map((n) => <li key={n}>{n}</li>)}
            </ul>
          ) : (
            <p>Handle with clean, dry hands, keep away from heat and damp, and dust gently. Ask us before cleaning anything more deeply.</p>
          )}
        </Prose>
      </Section>
      {pieces.length ? (
        <Section tone="sandstone" heading={{ title: "Pieces in this craft" }}>
          <CardGrid kind="pieces">
            {pieces.map((p) => <PieceCard key={p.slug} piece={p} craft={craft} />)}
          </CardGrid>
        </Section>
      ) : null}
      <RelatedLinks links={[{ label: `About ${craft.name}`, href: `/crafts/${craft.slug}` }, { label: "General care guidance", href: "/care" }]} />
    </>
  );
}
