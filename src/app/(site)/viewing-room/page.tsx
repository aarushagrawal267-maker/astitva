import type { Metadata } from "next";
import NextLink from "next/link";
import { Button, Page, PageHeader, Plate, Section, SectionHeading, Split, TextLink } from "@/components/system";
import { withBasePath } from "@/lib/asset";
import { AlcovePoster } from "@/components/three/viewing-room/alcove-poster";
import { getRoomHang, ROOM_CREDIT } from "@/components/three/viewing-room/hang";
import { ViewingRoom } from "@/components/three/viewing-room/viewing-room";
import "@/components/three/viewing-room/viewing-room.css";
import "./viewing-room-page.css";

export const metadata: Metadata = {
  title: "3D Viewing Room",
  description: "Look slowly at selected pieces, from every side, in an original room in the tradition of western Rajasthan's merchant havelis.",
  alternates: { canonical: "/viewing-room" },
};

const MATERIALS = [
  { name: "Lime plaster (araish)", colour: "#ece0c8" },
  { name: "Jodhpur sandstone", colour: "#c79a62" },
  { name: "Oiled teak", colour: "#8a5530" },
  { name: "Hand-cut jaali", colour: "#e1b57c" },
  { name: "Brass", colour: "#b5862f" },
];

/**
 * 3D Viewing Room (RESTRUCTURE_PLAN §4): a full-screen lamp-lit threshold ("Enter the room", "View as
 * list"), the room itself (the client island, full screen once entered), then the list view and notes
 * built from the page system.
 */
export default function ViewingRoomPage() {
  const hang = getRoomHang();

  if (!hang.isOpen) {
    return (
      <PageHeader
        label="3D Viewing Room"
        title="The Viewing Room opens soon"
        standfirst="The room is being furnished. Until then, every piece can be seen in the collection."
        actions={<TextLink href="/collections">See the collection</TextLink>}
      />
    );
  }

  const { stops, makers, crafts, totalMB } = hang;
  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "The Viewing Room",
    itemListElement: stops.map((s) => ({ "@type": "ListItem", position: s.index, url: `/piece/${s.slug}`, name: s.title })),
  };

  return (
    <div className="vr-page">
      <a href="#room-sheet" className="skip-link vr-skip">
        Skip to list of pieces
      </a>

      {/* Threshold: the page's one lamp-light band, full screen */}
      <section className="vr-threshold" data-light="lamp" aria-labelledby="vr-h1">
        <Page className="vr-threshold__grid">
          <div className="vr-threshold__text">
            <p className="type-label vr-threshold__label">3D Viewing Room · The Haveli Alcove</p>
            <h1 id="vr-h1" className="type-display vr-threshold__title">
              The Viewing Room
            </h1>
            <p className="type-body-l vr-threshold__lede">
              {stops.length} pieces by {makers.length} makers, set out in one quiet room, to be looked at slowly and from every side.
            </p>
            <ViewingRoom stops={stops} makers={makers} totalMB={totalMB} />
          </div>
          <div className="vr-threshold__plate">
            <AlcovePoster />
          </div>
        </Page>
      </section>

      {/* List view: the Room Sheet */}
      <Section id="room-sheet" tabIndex={-1} aria-labelledby="vr-sheet-h" className="vr-sheet-section">
        <SectionHeading
          id="vr-sheet-h"
          label="View as list"
          title="The Room Sheet"
          intro="The same pieces, in the same order, as a list. Everything in the room is here."
        />
        <ol className="vr-sheet">
          {stops.map((s) => (
            <li key={s.slug} id={`sheet-${s.slug}`} className="vr-entry" tabIndex={-1}>
              <span className="vr-entry__num type-numerals" aria-hidden="true">
                {String(s.index).padStart(2, "0")}
              </span>
              <div className="vr-entry__plate">
                <Plate src={s.model?.poster ?? s.image} alt="" aspect="4:5" />
              </div>
              <div className="vr-entry__body">
                <h3 className="type-card-title vr-entry__title">{s.title}</h3>
                <p className="vr-entry__meta">
                  {s.craftName} · by {s.makerLabel}
                </p>
                <dl className="vr-entry__facts">
                  <dt>Edition</dt>
                  <dd>{s.editionLabel}</dd>
                  <dt>Price</dt>
                  <dd className="type-numerals">{s.priceLabel}</dd>
                  <dt>Making time</dt>
                  <dd>{s.makingTime}</dd>
                  <dt>Material</dt>
                  <dd>{s.materials.join(", ")}</dd>
                  <dt>Dimensions</dt>
                  <dd>{s.dimensions}</dd>
                  <dt>In the room</dt>
                  <dd>
                    Shown {s.anchor.place}, {s.anchor.surfaceCm} cm high
                  </dd>
                </dl>
                <p className="vr-entry__note">
                  {s.model ? "Demonstration model: representative, not this exact piece." : "Demonstration photograph."}
                </p>
                <div className="vr-entry__actions">
                  <Button asChild variant="secondary">
                    <NextLink href={`/piece/${s.slug}`} prefetch={false}>
                      View the piece
                    </NextLink>
                  </Button>
                  {s.model ? <TextLink href={`/piece/${s.slug}#view-3d`}>View in 3D</TextLink> : null}
                  {/* A full load, so the room island reads ?piece= and opens at this stop. */}
                  <a className="sys-textlink" href={withBasePath(`/viewing-room?piece=${s.slug}`)}>
                    <span className="sys-textlink__label">Show in the room</span>
                    <span className="sys-textlink__arrow" aria-hidden="true">
                      →
                    </span>
                  </a>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      {/* About this room */}
      <Section tone="sandstone" aria-labelledby="vr-about-h">
        <Split aside={<SectionHeading id="vr-about-h" label="The room" title="About this room" />}>
          <p className="type-body-l vr-about__text">
            A room where things made far away were received and kept. The Haveli Alcove is the plain inner receiving room of a merchant
            house: lime plaster over a sandstone dado, a dark central door, a hand-cut jaali throwing its light in front of a new teak
            chowki, and a brass lamp on the sill. It is an original design, not a copy of any real place. The room you see now is a
            demonstration built in code; the commissioned artist&apos;s room, and the makers of its jaali, chowki and lamp, will be
            credited here. Pieces are shown as representative models, as labelled.
          </p>
          <p className="vr-about__credit">{ROOM_CREDIT} Shown here as a demonstration environment, built while the artist&apos;s room is made.</p>
          <h3 className="type-card-title vr-about__sub">Materials of this room</h3>
          <ul className="vr-materials">
            {MATERIALS.map((m) => (
              <li key={m.name} className="vr-material">
                <span className="vr-swatch" style={{ background: m.colour }} aria-hidden="true" />
                {m.name}
              </li>
            ))}
          </ul>
        </Split>
      </Section>

      {/* Continue */}
      <Section aria-labelledby="vr-continue-h">
        <SectionHeading id="vr-continue-h" title="Continue" />
        <div className="vr-continue">
          <TextLink href="/collections">The whole collection</TextLink>
          {crafts.map((c) => (
            <TextLink key={c.slug} href={`/crafts/${c.slug}`}>
              {c.name}
            </TextLink>
          ))}
          <TextLink href="/bespoke">Commission something of your own</TextLink>
        </div>
      </Section>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList).replace(/</g, "\\u003c") }} />
    </div>
  );
}
