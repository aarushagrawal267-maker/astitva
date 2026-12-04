import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EditorialPage } from "@/components/editorial";
import { DemoBadge, Link } from "@/components/ui";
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
    <EditorialPage eyebrow="Care" title={`Caring for ${craft.name}`} dek={`${craft.family} from ${craft.region}, ${craft.state}. Each piece page lists its own care notes, which take precedence.`} badge={<DemoBadge />}>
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
      {pieces.length ? (
        <>
          <h2>Pieces in this craft</h2>
          <ul>
            {pieces.map((p) => <li key={p.slug}><Link href={`/piece/${p.slug}`}>{p.title}</Link></li>)}
          </ul>
        </>
      ) : null}
      <p>
        <Link href={`/crafts/${craft.slug}`}>About {craft.name}</Link> · <Link href="/care">General care guidance</Link>
      </p>
    </EditorialPage>
  );
}
