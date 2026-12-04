import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getCollection, getCollections, getCrafts, getJournal, getPieces, viewingRoomHang } from "@/content";
import type { Collection, Piece } from "@/content/types";
import { Button, CardGrid, PageHeader, Section, TextLink } from "@/components/system";
import { ImageTile, ListingBody, ListingView } from "@/components/catalogue";
import "@/components/catalogue/catalogue.css";

type Params = Promise<{ slug: string }>;

const ALL: Collection = { pieceSlugs: [], slug: "all", title: "Every piece", summary: "Every piece the house can commission today, from every master and every region.", isDemo: true };

export async function generateStaticParams() {
  return [{ slug: "all" }, ...getCollections().map((c) => ({ slug: c.slug }))];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const c = slug === "all" ? ALL : getCollection(slug);
  if (!c) return { title: "Collection not found" };
  return { title: c.title, description: c.summary, alternates: { canonical: `/collections/${c.slug}` } };
}

export default async function CollectionPage({ params }: { params: Params }) {
  const { slug } = await params;
  const isAll = slug === "all";
  const collection: Collection | null = isAll ? ALL : getCollection(slug);
  if (!collection) notFound();
  const [all, crafts, journal] = [getPieces(), getCrafts(), getJournal()];
  const bySlug = new Map(all.map((p) => [p.slug, p]));
  const pieces: Piece[] = isAll ? all : collection.pieceSlugs.map((s) => bySlug.get(s)).filter((p): p is Piece => Boolean(p));
  const hero = pieces[0];
  const craftMap = new Map(crafts.map((c) => [c.slug, c]));
  const makerCount = new Set(pieces.map((p) => p.makerSlug)).size;
  const regionCount = new Set(pieces.map((p) => craftMap.get(p.craftSlug)?.region).filter(Boolean)).size;
  const inRoom = new Set(viewingRoomHang().map((h) => h.pieceSlug));
  const standing = pieces.filter((p) => inRoom.has(p.slug)).length;
  const firstCraft = pieces[0]?.craftSlug;
  const related = journal
    .filter((j) => pieces.some((p) => j.body.join(" ").includes(craftMap.get(p.craftSlug)?.name ?? "\u0000")))
    .slice(0, 3);
  const path = `/collections/${collection.slug}`;

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: "Collection", href: "/collections" }]}
        label="Collection"
        title={collection.title}
        standfirst={collection.summary}
        {...(hero && !isAll
          ? {
              // A detail of the first piece: the grid below already shows it whole.
              plate: {
                src: hero.images.details[0] ?? hero.images.hero,
                fallbackSrc: hero.images.hero,
                alt: `${hero.title}, a detail, from ${collection.title}`,
                caption: `${hero.title}, detail`,
                demo: hero.isDemo,
              },
            }
          : {})}
        {...(standing >= 4
          ? {
              actions: (
                <>
                  <span className="type-small text-text-muted">{standing} of these pieces stand in the Viewing Room</span>
                  <TextLink href={`/viewing-room?collection=${collection.slug}`}>Enter with this collection</TextLink>
                </>
              ),
            }
          : {})}
      />

      <Section className={pieces.length ? "cat-section" : undefined} aria-label={`Pieces in ${collection.title}`}>
        {pieces.length === 0 ? (
          <div className="cat-empty">
            <h2 className="type-h3">This collection is being made.</h2>
            <p>Its first pieces are with the makers now. Until they hang here, a master can make one to your brief.</p>
            <p className="cat-empty-actions">
              <TextLink href="/bespoke">Commission something of your own</TextLink>
              <TextLink href="/collections">See every piece</TextLink>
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
            intro: `${isAll ? "That is every piece the house offers today" : `That is every piece in ${collection.title}`}: made by ${makerCount} ${makerCount === 1 ? "master" : "masters"} in ${regionCount} ${regionCount === 1 ? "region" : "regions"}. A master can also make one to your brief.`,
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
