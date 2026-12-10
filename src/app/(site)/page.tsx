import type { Metadata } from "next";
import NextLink from "next/link";
import { ImageTile } from "@/components/catalogue/image-tile";
import { Button, CardGrid, Page, PieceCard, Plate, Section, SectionHeading, Split, TextCard, TextLink } from "@/components/system";
import { MAKING_STEPS, loadHome } from "@/components/home/home-data";
import { VerifyField } from "@/components/home/verify-field";
import { homeCopy } from "@/messages/en/shell";
import "@/components/home/home.css";

export const metadata: Metadata = {
  title: { absolute: "ASTITVA — Identity, made by hand" },
  description: homeCopy.metaDescription,
  alternates: { canonical: "/" },
  openGraph: {
    title: "ASTITVA — Identity, made by hand",
    description: "Handmade in India by the workshops that practise each craft: signed, numbered and traceable for life.",
    type: "website",
  },
};

/**
 * Home (RESTRUCTURE_PLAN §4, CHANGES_DEC10): hero (the founder's Dhokra tribal couple) → the house →
 * shop by collection → pieces in the house now → 3D Viewing Room → crafts → how a commission works → verify →
 * collaborations → journal → contact. Built only from the page system and tokens. No 3D or Motion here
 * (eslint astitva/no-heavy-bundles-home-shop); the one client island is the verify field.
 */
export default function HomePage() {
  const { hero, collections, pieces, room, crafts, journal, roomSizeMB } = loadHome();
  return (
    <div className="home">
      {/* Hero: one piece, the H1, two buttons. On phones the piece comes first (CSS order). */}
      <section className="home-hero" aria-labelledby="home-h1">
        <Page className="home-hero__grid">
          <div className="home-hero__text">
            <p className="home-hero__kicker" lang="hi">
              {homeCopy.tagline}
            </p>
            <h1 id="home-h1" className="home-hero__title type-display">
              {homeCopy.heading}
            </h1>
            <p className="home-hero__standfirst type-body-l">{homeCopy.promise}</p>
            <div className="home-actions">
              <Button asChild>
                <NextLink href="/collections" prefetch={false}>
                  See the pieces
                </NextLink>
              </Button>
              <Button asChild variant="secondary">
                <NextLink href="/collections#crafts" prefetch={false}>
                  Browse by craft
                </NextLink>
              </Button>
            </div>
          </div>
          {/* The founder's own piece: a photograph, so no "Demonstration render" line. */}
          <div className="home-hero__plate" data-piece={hero.slug}>
            <Plate src={hero.image} alt={hero.alt} aspect="4:5" caption={hero.caption} priority />
          </div>
        </Page>
      </section>

      {/* The house: three lines and a link to About Us */}
      <Section aria-labelledby="house-h">
        <Split
          aside={
            <div>
              <p className="type-label m-0">The house</p>
              <p className="home-translit type-body-l" translate="no" lang="hi-Latn">
                {homeCopy.transliteration}
              </p>
            </div>
          }
        >
          <h2 id="house-h" className="type-h2 m-0">
            {homeCopy.meaning}
          </h2>
          <p className="home-lines type-body-l">
            Each piece is made by hand in a workshop the house works with directly. It is numbered and recorded in the house
            registry, and its certificate can be checked by anyone. Makers are named on a piece once they have agreed to be.
          </p>
          <TextLink href="/about">About Us</TextLink>
        </Split>
      </Section>

      {/* Shop by collection: the four collections, the same tiles, images and summaries as /collections */}
      {collections.length > 0 ? (
        <Section
          id="collections"
          aria-labelledby="collections-h"
          heading={{
            id: "collections-h",
            label: "Collections",
            title: "Shop by collection",
            action: { label: "All pieces", href: "/collections/all" },
          }}
        >
          <CardGrid max={4} className="home-collections">
            {collections.map((c) => (
              <ImageTile
                key={c.slug}
                href={c.href}
                title={c.title}
                meta={c.meta}
                image={c.image}
                fallbackSrc={c.fallbackSrc}
                alt={c.alt}
              />
            ))}
          </CardGrid>
        </Section>
      ) : null}

      {/* Pieces in the house now: the founder's four pieces first */}
      {pieces.length > 0 ? (
        <Section
          id="pieces"
          aria-labelledby="pieces-h"
          heading={{
            id: "pieces-h",
            label: "The collection",
            title: "Pieces in the house now",
            action: { label: "View all", href: "/collections/all" },
          }}
        >
          <CardGrid kind="pieces">
            {pieces.map((p) => (
              <PieceCard key={p.slug} piece={p} />
            ))}
          </CardGrid>
        </Section>
      ) : null}

      {/* 3D Viewing Room feature band (the page's one lamp section). On phones the plate leads. */}
      <Section tone="lamp" aria-labelledby="room-h" className="home-room">
        <Split
          aside={
            <div>
              <p className="type-label m-0">3D Viewing Room</p>
              <h2 id="room-h" className="type-h2 home-room__title">
                Sit with the pieces in lamp-light.
              </h2>
              <p className="type-body-l home-room__text">
                An original room in the tradition of the merchant havelis of western Rajasthan, where selected pieces can be turned and
                looked at from every side before they are commissioned.
              </p>
              <div className="home-actions">
                <Button asChild>
                  <NextLink href="/viewing-room" prefetch={false}>
                    Enter the 3D Viewing Room
                  </NextLink>
                </Button>
                <TextLink href="/viewing-room#room-sheet">View as list</TextLink>
              </div>
              {roomSizeMB !== null ? <p className="home-note">Opens a 3D room, about {roomSizeMB} MB.</p> : null}
            </div>
          }
        >
          {/* A founder piece: its 3D-impression poster once one exists, else its photograph. Never a "Demonstration render" line. */}
          {room ? (
            <div className="home-room__plate" data-piece={room.slug} data-impression={room.impression || undefined}>
              <Plate src={room.image} alt={room.alt} aspect="4:5" caption={room.caption} />
            </div>
          ) : null}
        </Split>
      </Section>

      {/* Crafts: a compact row of six 1:1 thumbnails (three per row on phones) */}
      {crafts.length > 0 ? (
        <Section
          aria-labelledby="crafts-h"
          heading={{
            id: "crafts-h",
            label: "Crafts",
            title: "The crafts of the house",
            intro:
              "Each craft is shown in the place it comes from: what it is made from and how it is made, step by step. Its makers are named once they agree to it.",
            action: { label: "Browse by craft", href: "/collections#crafts" },
          }}
        >
          <CardGrid kind="pieces" className="home-crafts">
            {crafts.map((c) => (
              <ImageTile
                key={c.slug}
                href={`/crafts/${c.slug}`}
                title={c.title}
                meta={c.meta}
                image={c.image}
                fallbackSrc={c.fallbackSrc}
                alt={c.alt}
                aspect="1:1"
              />
            ))}
          </CardGrid>
        </Section>
      ) : null}

      {/* How a commission works: four steps */}
      <Section
        tone="sandstone"
        aria-labelledby="making-h"
        heading={{
          id: "making-h",
          label: "Made to order",
          title: "How a commission works",
          action: { label: "Bespoke commissions", href: "/bespoke" },
        }}
      >
        <CardGrid>
          {MAKING_STEPS.map((s, i) => (
            <TextCard key={s.title} label={String(i + 1).padStart(2, "0")} title={s.title}>
              <p>{s.body}</p>
            </TextCard>
          ))}
        </CardGrid>
      </Section>

      {/* Provenance: verify a piece */}
      <Section aria-labelledby="verify-h" className="home-verify-band">
        <Split
          aside={
            <div>
              <p className="type-label m-0">Provenance</p>
              <h2 id="verify-h" className="type-h2 home-verify-band__title">
                Own a piece? Verify it.
              </h2>
              <p className="type-body home-muted">
                Every certificate carries a code. Enter it to see the piece, its maker and its record in the registry.
              </p>
            </div>
          }
        >
          <VerifyField label="Certificate code" />
          <TextLink href="/authenticity">How authenticity works</TextLink>
        </Split>
      </Section>

      {/* Collaborations band */}
      <Section tone="sandstone" aria-labelledby="collab-h" className="home-collab">
        <Split
          aside={
            <div>
              <p className="type-label m-0">Artisans, buyers and organisations</p>
              <h2 id="collab-h" className="type-h2 home-collab__title">
                Build with us
              </h2>
            </div>
          }
        >
          <p className="type-body-l home-collab__text">
            If you practise a craft, buy for a shop or studio, or represent an organisation, tell us what you would like to make
            together. We reply within five working days.
          </p>
          <div className="home-actions">
            <Button asChild>
              <NextLink href="/collaborations" prefetch={false}>
                Collaborate with us
              </NextLink>
            </Button>
          </div>
        </Split>
      </Section>

      {/* Journal: three items */}
      {journal.length > 0 ? (
        <Section
          aria-labelledby="journal-h"
          heading={{ id: "journal-h", label: "Journal", title: "From the journal", action: { label: "Read the journal", href: "/journal" } }}
        >
          <CardGrid max={3}>
            {journal.map((p) => (
              <ImageTile key={p.slug} href={`/journal/${p.slug}`} title={p.title} meta={p.meta} image={p.image} fallbackSrc={p.fallbackSrc} aspect="3:2" />
            ))}
          </CardGrid>
        </Section>
      ) : null}

      {/* Contact band */}
      <Section tone="sandstone" aria-labelledby="speak-h">
        <SectionHeading
          id="speak-h"
          label="Contact Us"
          title="Speak with the house"
          intro="A person from the house reads every message and replies within two working days."
        />
        <CardGrid max={3}>
          <TextCard label="Appointment" title="A private viewing" link={{ label: "Request an appointment", href: "/contact#enquiry" }}>
            <p>See pieces with a member of the house, at the studio or by video call.</p>
          </TextCard>
          <TextCard label="Email" title="Client care" link={{ label: "Write to us", href: "/contact#enquiry" }}>
            <p>Questions about a piece, a commission, delivery or care.</p>
          </TextCard>
          <TextCard label="WhatsApp" title="Message the house" link={{ label: "Message on WhatsApp", href: "https://wa.me/917489832460" }}>
            <p>Message client care on WhatsApp at 7489 832 460.</p>
          </TextCard>
        </CardGrid>
      </Section>
    </div>
  );
}
