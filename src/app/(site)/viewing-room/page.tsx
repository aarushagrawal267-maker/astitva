import type { Metadata } from "next";
import { Container } from "@/components/ui/container";
import { DemoBadge, DemoRibbon } from "@/components/ui/demo-badge";
import { Link } from "@/components/ui/link";
import { buttonClasses } from "@/components/ui/button";
import { withBasePath } from "@/lib/asset";
import { AlcovePoster } from "@/components/three/viewing-room/alcove-poster";
import { getRoomHang, ROOM_CREDIT } from "@/components/three/viewing-room/hang";
import { ViewingRoom } from "@/components/three/viewing-room/viewing-room";
import "@/components/three/viewing-room/viewing-room.css";

import { DemoImage } from "@/components/ui/demo-image";
export const metadata: Metadata = {
  title: "The Viewing Room",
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

export default function ViewingRoomPage() {
  const hang = getRoomHang();

  if (!hang.isOpen) {
    return (
      <Container width="text" className="vr-section">
        <h1 className="vr-closed-title">The Viewing Room opens soon</h1>
        <p className="vr-section-lede">The room is being furnished. Until then, every piece can be seen in the collections.</p>
        <p style={{ marginTop: "2rem" }}>
          <Link href="/collections" variant="standalone">
            See the collections
          </Link>
        </p>
      </Container>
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
    <>
      <a href="#room-sheet" className="skip-link vr-skip">
        Skip to list of pieces
      </a>
      <DemoRibbon />

      {/* 1 · Threshold: one lamp-light band */}
      <section className="vr-threshold" data-light="lamp" aria-labelledby="vr-h1">
        <Container width="wide" className="vr-threshold-inner">
          <div>
            <p className="vr-eyebrow">
              The Haveli Alcove <DemoBadge />
            </p>
            <h1 id="vr-h1">The Viewing Room</h1>
            <p className="vr-lede">
              {stops.length} pieces by {makers.length} makers, set out in one quiet room, to be looked at slowly and from every side.
            </p>
            <ViewingRoom stops={stops} makers={makers} totalMB={totalMB} />
            <p className="vr-credit">{ROOM_CREDIT} Shown here as a demonstration environment, built while the artist&apos;s room is made.</p>
          </div>
          <AlcovePoster />
        </Container>
      </section>

      {/* 6 · List view — "The Room Sheet" */}
      <section id="room-sheet" tabIndex={-1} className="vr-section" aria-labelledby="vr-sheet-h">
        <Container width="wide">
          <h2 id="vr-sheet-h">The Room Sheet</h2>
          <p className="vr-section-lede">The same pieces, in the same order, as a list. Everything in the room is here.</p>
          <ol className="vr-sheet">
            {stops.map((s) => (
              <li key={s.slug} id={`sheet-${s.slug}`} className="vr-entry" tabIndex={-1}>
                <span className="vr-entry-num" aria-hidden="true">
                  {String(s.index).padStart(2, "0")}
                </span>
                <div className="vr-entry-img">
                  <DemoImage src={s.model?.poster ?? s.image} alt="" loading="lazy" width={440} height={550} />
                  <DemoBadge placement="overlay" />
                </div>
                <div>
                  <h3>
                    {s.title} <DemoBadge />
                  </h3>
                  <p className="vr-entry-meta">
                    {s.craftName} · by {s.makerLabel}
                  </p>
                  <dl>
                    <dt>Edition</dt>
                    <dd>{s.editionLabel}</dd>
                    <dt>Price</dt>
                    <dd>{s.priceLabel}</dd>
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
                  <p className="vr-small">{s.model ? "Demo model — representative, not this exact piece." : "Photograph · demonstration content."}</p>
                  <div className="vr-entry-actions">
                    <Link href={`/piece/${s.slug}`} className={buttonClasses({ variant: "secondary" })} variant="plain">
                      View the piece
                    </Link>
                    {s.model ? (
                      <Link href={`/piece/${s.slug}#view-3d`} variant="standalone">
                        View in 3D
                      </Link>
                    ) : null}
                    <a className="link-standalone" href={withBasePath(`/viewing-room?piece=${s.slug}`)}>
                      Show the room
                    </a>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* 5 · About this room */}
      <section className="vr-section" aria-labelledby="vr-about-h" style={{ background: "var(--color-surface-band)" }}>
        <Container width="wide">
          <h2 id="vr-about-h">About this room</h2>
          <p className="vr-section-lede">
            A room where things made far away were received and kept. The Haveli Alcove is the plain inner receiving room of a merchant house:
            lime plaster over a sandstone dado, a dark central door, a hand-cut jaali throwing its light in front of a new teak chowki, and a
            brass lamp on the sill. It is an original design, not a copy of any real place. The room you see now is a demonstration built in
            code; the commissioned artist&apos;s room, and the makers of its jaali, chowki and lamp, will be credited here. Pieces are shown as
            representative models, as labelled.
          </p>
          <h3 className="vr-sub" style={{ marginTop: "2.5rem" }}>
            Materials of this room
          </h3>
          <ul className="vr-materials">
            {MATERIALS.map((m) => (
              <li key={m.name} className="vr-material">
                <span className="vr-swatch" style={{ background: m.colour }} aria-hidden="true" />
                {m.name}
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* 7 · Continue */}
      <section className="vr-section" aria-labelledby="vr-continue-h">
        <Container width="wide">
          <h2 id="vr-continue-h">Continue</h2>
          <div className="vr-continue">
            <Link href="/collections" variant="standalone">
              All collections
            </Link>
            {crafts.map((c) => (
              <Link key={c.slug} href={`/crafts/${c.slug}`} variant="standalone">
                {c.name}
              </Link>
            ))}
            <Link href="/bespoke" variant="standalone">
              Commission something of your own
            </Link>
          </div>
        </Container>
      </section>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList).replace(/</g, "\\u003c") }} />
    </>
  );
}
