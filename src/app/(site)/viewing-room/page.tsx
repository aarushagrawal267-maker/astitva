import type { Metadata } from "next";
import {
  CardGrid,
  PageHeader,
  PieceCard,
  Section,
  SectionHeading,
  Split,
  TextLink,
} from "@/components/system";
import { getPiece } from "@/content";
import { withBasePath } from "@/lib/asset";
import { AlcovePoster, ALCOVE_STILLS } from "@/components/three/viewing-room/alcove-poster";
import { getRoomHang, ROOM_CREDIT } from "@/components/three/viewing-room/hang";
import { IMPRESSION_CAPTION } from "@/components/three/viewing-room/impression";
import { ViewingRoom } from "@/components/three/viewing-room/viewing-room";
import "@/components/three/viewing-room/viewing-room.css";
import "./viewing-room-page.css";

export const metadata: Metadata = {
  title: "3D Viewing Room",
  description:
    "Look slowly at selected pieces in an original room in the tradition of western Rajasthan's merchant havelis.",
  alternates: { canonical: "/viewing-room" },
};

const MATERIALS = [
  { name: "Araish lime plaster", note: "Walls, burnished by hand", colour: "#ece1cc" },
  { name: "Jodhpur sandstone", note: "Dado, ledges, jaali", colour: "#cfa772" },
  { name: "Carved teak", note: "Chowki and bajot, oiled", colour: "#7a4724" },
  { name: "Brass", note: "Deepak and corner plates", colour: "#b8893e" },
  { name: "Madder cotton", note: "The dhurrie", colour: "#8c3b2a" },
];

/**
 * 3D Viewing Room (RESTRUCTURE_PLAN §4, §5B.8): a full-screen lamp-lit threshold (the establishing
 * still, "Enter the room", "View as list", the room credit), the room itself (the client island,
 * full screen once entered), then the list view and notes, built from the page system.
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
    itemListElement: stops.map((s) => ({
      "@type": "ListItem",
      position: s.index,
      url: `/piece/${s.slug}`,
      name: s.title,
    })),
  };
  const pad = (i: number) => String(i).padStart(2, "0");

  return (
    <div className="vr-page">
      <a href="#room-sheet" className="skip-link vr-skip">
        Skip to list of pieces
      </a>

      {/* Threshold: the page's one lamp-light band, full screen, the establishing view behind it */}
      <section className="vr-threshold" data-light="lamp" aria-labelledby="vr-h1">
        <div className="vr-threshold__scene">
          <AlcovePoster />
        </div>
        <div className="vr-threshold__inner sys-page">
          <div className="vr-threshold__text">
            <p className="type-label vr-threshold__label">3D Viewing Room · The Haveli Alcove</p>
            <h1 id="vr-h1" className="vr-threshold__title">
              The Viewing Room
            </h1>
            <p className="type-body-l vr-threshold__lede">
              {stops.length} pieces by {makers.length} makers, set out in one quiet room to be looked at
              slowly.
            </p>
            <ViewingRoom stops={stops} makers={makers} totalMB={totalMB} poster={ALCOVE_STILLS} />
          </div>
          <dl className="vr-threshold__facts">
            <div>
              <dt>Pieces on view</dt>
              <dd>{stops.length}</dd>
            </div>
            <div>
              <dt>Makers</dt>
              <dd>{makers.length}</dd>
            </div>
            <div>
              <dt>The room</dt>
              <dd>Seen seated, by lamp-light</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* List view: the room sheet */}
      <Section id="room-sheet" tabIndex={-1} aria-labelledby="vr-sheet-h" className="vr-sheet-section">
        <SectionHeading
          id="vr-sheet-h"
          label="View as list"
          title="The room sheet"
          intro="The same pieces, in the same order as the room, with where each one stands."
        />
        <CardGrid kind="pieces" aria-label="Pieces in the room, in order">
          {stops.map((s) => {
            const piece = getPiece(s.slug);
            return (
              <div key={s.slug} id={`sheet-${s.slug}`} className="vr-sheet-item" tabIndex={-1}>
                {piece ? (
                  <PieceCard piece={piece} saveable={false} />
                ) : (
                  <h3 className="type-card-title">{s.title}</h3>
                )}
                <div className="vr-sheet-item__room">
                  <p className="vr-sheet-item__place">
                    <span className="vr-sheet-item__num" aria-hidden="true">
                      {pad(s.index)}
                    </span>
                    <span>
                      Shown {s.anchor.place}, {s.anchor.surfaceCm} cm high
                    </span>
                  </p>
                  <p className="vr-sheet-item__facts">
                    by {s.makerLabel} · {s.editionLabel} · {s.dimensions.split(" (")[0]}
                  </p>
                  {s.impression ? <p className="vr-sheet-item__impression">{IMPRESSION_CAPTION}</p> : null}
                  <div className="vr-sheet-item__links">
                    <TextLink href={`/piece/${s.slug}`}>View the piece</TextLink>
                    {/* A full load, so the room island reads ?piece= and opens at this stop. */}
                    <a className="sys-textlink" href={withBasePath(`/viewing-room?piece=${s.slug}`)}>
                      <span className="sys-textlink__label">Show in the room</span>
                      <span className="sys-textlink__arrow" aria-hidden="true">
                        →
                      </span>
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </CardGrid>
      </Section>

      {/* About this room */}
      <Section tone="sandstone" aria-labelledby="vr-about-h">
        <Split aside={<SectionHeading id="vr-about-h" label="The room" title="About this room" />}>
          <p className="type-body-l vr-about__text">
            A room where things made far away were received and kept. The Haveli Alcove is the plain inner
            receiving room of a merchant house in western Rajasthan: burnished lime plaster over a sandstone
            dado, a dark central door in a stepped teak frame, and a hand-cut jaali that lays the late sun on
            the floor in front of a carved teak chowki. A brass deepak burns on the jaali&apos;s sill. Life in
            a room like this was lived on the floor, so every piece is seen as you would see it seated.
          </p>
          <p className="vr-about__credit">
            {ROOM_CREDIT} The room you see now is a demonstration built in code; the commissioned
            artist&apos;s room, and the makers of its jaali, chowki and lamp, will be credited here. Pieces
            are shown at their listed sizes (approximate where a piece has not yet been measured) as
            representative models, as 3D impressions built from a single photograph
            (not scans of the pieces), or, where no model has been made yet, as cut-outs of their photographs,
            as labelled.
          </p>
          <h3 className="type-card-title vr-about__sub">Materials of this room</h3>
          <ul className="vr-materials">
            {MATERIALS.map((m) => (
              <li key={m.name} className="vr-material">
                <span className="vr-swatch" style={{ background: m.colour }} aria-hidden="true" />
                <span className="vr-material__name">{m.name}</span>
                <span className="vr-material__note">{m.note}</span>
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

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList).replace(/</g, "\\u003c") }}
      />
    </div>
  );
}
