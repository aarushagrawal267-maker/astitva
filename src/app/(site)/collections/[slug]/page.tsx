import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getCategories, getCategory, getCrafts, getJournal, getPieces, viewingRoomHang } from "@/content";
import type { Piece } from "@/content/types";
import { Button, CardGrid, PageHeader, Section, TextLink } from "@/components/system";
import { ImageTile, ListingBody, ListingView } from "@/components/catalogue";
import "@/components/catalogue/catalogue.css";

type Params = Promise<{ slug: string }>;
type Listing = { slug: string; title: string; summary: string; hero: { src: string; alt: string; pieceSlug: string } | null };

const ALL: Listing = { slug: "all", title: "All pieces", summary: "Every piece the house offers today, from every collection and every craft.", hero: null };

/** "all" or one of the four categories (CHANGES_DEC10 §4). */
function listingFor(slug: string): Listing | null {
  if (slug === "all") return ALL;
  const c = getCategory(slug);
  return c ? { slug: c.slug, title: c.title, summary: c.summary, hero: c.hero } : null;
}

export function generateStaticParams() {
  return [{ slug: "all" }, ...getCategories().map((c) => ({ slug: c.slug }))];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const c = listingFor((await params).slug);
  if (!c) return { title: "Collection not found" };
  return { title: c.title, description: c.summary, alternates: { canonical: `/collections/${c.slug}` } };
}

/** /collections/<category> and /collections/all: PageHeader, the filter bar and grid, then a commission. */
export default async function CollectionPage({ params }: { params: Params }) {
  const { slug } = await params;
  const collection = listingFor(slug);
  if (!collection) notFound();
  const isAll = collection === ALL;
  const [all, crafts, journal] = [getPieces(), getCrafts(), getJournal()];
  const pieces: Piece[] = isAll ? all : all.filter((p) => p.category === collection.slug);
  const craftMap = new Map(crafts.map((c) => [c.slug, c]));
  const makerCount = new Set(pieces.map((p) => p.makerSlug)).size;
  const craftCount = new Set(pieces.map((p) => p.craftSlug)).size;
  const inRoom = new Set(viewingRoomHang().map((h) => h.pieceSlug));
  const standing = pieces.filter((p) => inRoom.has(p.slug)).length;
  const firstCraft = pieces[0]?.craftSlug;
  const heroPiece = collection.hero ? all.find((p) => p.slug === collection.hero?.pieceSlug) : undefined;
  const related = journal
    .filter((j) => pieces.some((p) => j.body.join(" ").includes(craftMap.get(p.craftSlug)?.name ?? "\u0000")))
    .slice(0, 3);
  const path = `/collections/${collection.slug}`;

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: "Collections", href: "/collections" }]}
        label="Collection"
        title={collection.title}
        standfirst={collection.summary}
        {...(collection.hero
          ? { plate: { src: collection.hero.src, alt: collection.hero.alt, caption: collection.hero.alt, demo: heroPiece?.isDemo ?? false } }
          : {})}
        actions={
          <>
            {standing > 0 ? (
              <span className="type-small text-text-muted">
                {standing} of these {standing === 1 ? "piece stands" : "pieces stand"} in the Viewing Room
              </span>
            ) : null}
            {standing > 0 ? <TextLink href="/viewing-room">Enter the Viewing Room</TextLink> : null}
            {isAll ? <TextLink href="/collections">The four collections</TextLink> : <TextLink href="/collections/all">All pieces</TextLink>}
          </>
        }
      />

      <Section className={pieces.length ? "cat-section" : undefined} aria-label={`Pieces in ${collection.title}`}>
        {pieces.length === 0 ? (
          <div className="cat-empty">
            <h2 className="type-h3">This collection is being made.</h2>
            <p>Its first pieces are with the makers now. Until they are shown here, a master can make one to your brief.</p>
            <p className="cat-empty-actions">
              <TextLink href="/bespoke">Commission something of your own</TextLink>
              <TextLink href="/collections/all">See every piece</TextLink>
            </p>
          </div>
        ) : (
          <Suspense fallback={<ListingBody pieces={pieces} searchParams={{}} path={path} allowHang={!isAll} extendedFilters={isAll} />}>
            <ListingView pieces={pieces} path={path} allowHang={!isAll} extendedFilters={isAll} />
          </Suspense>
        )}
      </Section>

      {pieces.length > 0 ? (
        <Section
          tone="sandstone"
          aria-labelledby="closing-heading"
          heading={{
            title: "Something of your own",
            id: "closing-heading",
            intro: `${isAll ? "That is every piece the house offers today" : `That is every piece in ${collection.title}`}: ${craftCount} ${craftCount === 1 ? "craft" : "crafts"}, ${makerCount} ${makerCount === 1 ? "workshop" : "workshops"}. A workshop can also make a piece to your brief.`,
            action: { label: "Browse by craft", href: "/collections#crafts" },
          }}
        >
          <Button asChild variant="secondary">
            <Link href={`/bespoke${firstCraft ? `?craft=${firstCraft}` : ""}`}>Begin a commission</Link>
          </Button>
        </Section>
      ) : null}

      {related.length > 0 ? (
        <Section aria-labelledby="related-journal" heading={{ title: "From the journal", id: "related-journal", action: { label: "All journal entries", href: "/journal" } }}>
          <CardGrid max={3}>
            {related.map((j) => (
              <ImageTile key={j.slug} href={`/journal/${j.slug}`} title={j.title} meta={j.dek} image={j.image} aspect="3:2" />
            ))}
          </CardGrid>
        </Section>
      ) : null}
    </>
  );
}
