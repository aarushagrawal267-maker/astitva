import { DemoBadge } from "@/components/ui/demo-badge";
import { Link } from "@/components/ui/link";
import { Seal } from "@/components/heritage/seal";
import type { Craft, JournalPost } from "@/content/types";
import { formatDate } from "./format-date";
import type { HomeCard, HomeModel, SutraRecord } from "./home-data";
import { PiecesRail } from "./pieces-rail";
import { VerifyField } from "./verify-field";

/* Chapter 2 — the promise (§5B.3). Four evidence cells divided by brass lines, no reveal. */
export function PromiseChapter({ anchor, mode }: { anchor: SutraRecord | null; mode: "house" | "biography" }) {
  const house = mode === "house";
  return (
    <section className="home-promise" aria-labelledby="promise-h" data-chapter="promise">
      <div className="container-content">
        <h2 id="promise-h" className="sr-only">
          The promise
        </h2>
        <p className="home-promise-line type-body-l">
          Pieces made to order by named Indian masters — signed, numbered and traceable for life. Delivered worldwide.
        </p>
        <p className="home-promise-tagline">
          <span lang="hi-Latn" translate="no" className="home-translit">
            Har Hunar Ka Apna Astitva
          </span>
          <span className="type-body"> Every craft has its own identity.</span>
        </p>
        <ul className="home-evidence">
          <li>
            <p className="type-h4">Signed</p>
            <p className="type-small">Each piece carries its maker&rsquo;s mark, made by their own hand.</p>
            <Link href={house ? "/authenticity" : "/authenticity"} variant="standalone">
              How pieces are signed
            </Link>
          </li>
          <li>
            <p className="type-h4">Numbered</p>
            <p className="type-small type-numerals">{anchor ? `No. ${anchor.serial}` : "No. [serial]"}</p>
            <Link href="/authenticity" variant="standalone">
              How serials work
            </Link>
          </li>
          <li>
            <p className="type-h4">Traceable</p>
            <p className="type-small">
              {anchor ? `${anchor.maker?.district ?? anchor.craft.region} to your door, every stage logged.` : "Every stage logged."}
            </p>
            <Link href="/verify" variant="standalone">
              Verify a certificate
            </Link>
          </li>
          {anchor?.fairPayPercent != null ? (
            <li>
              <p className="type-h4">Fairly paid</p>
              <p className="type-small">
                <span className="type-numerals">{anchor.fairPayPercent}%</span> of this piece&rsquo;s price before tax and shipping
                is the maker&rsquo;s agreed pay. <DemoBadge />
              </p>
              <Link href="/house/charter" variant="standalone">
                See the breakdown
              </Link>
            </li>
          ) : null}
        </ul>
      </div>
    </section>
  );
}

function PieceCard({ card, shape }: { card: HomeCard; shape: "portrait" | "square" }) {
  return (
    <li className="home-card" data-shape={shape}>
      <Link href={`/piece/${card.slug}`} variant="plain" className="home-card-link">
        <span className="home-card-media">
          {/* eslint-disable-next-line @next/next/no-img-element -- static demo stills */}
          <img src={card.image} alt={card.imageAlt} loading="lazy" decoding="async" />
          <DemoBadge placement="overlay" />
        </span>
        <span className="home-card-text">
          <span className="home-card-row type-label">
            <span>{card.label}</span>
            {card.has3d ? <span className="home-card-3d">3D</span> : null}
          </span>
          <span className="type-card-title home-card-title">{card.title}</span>
          <span className="type-small">
            {card.craft} · {card.place}
          </span>
          <span className="type-small home-card-meta">
            <span className="type-numerals">{card.priceLabel}</span> · {card.leadLabel}
          </span>
        </span>
      </Link>
    </li>
  );
}

/* Chapter 4 — pieces of the house: salon hang on desktop, snap rail below 1024 px. */
export function PiecesOfTheHouse({ cards }: { cards: HomeCard[] }) {
  if (cards.length === 0) return null;
  return (
    <section className="home-pieces" aria-labelledby="pieces-h" data-chapter="pieces" id="pieces">
      <div className="container-content">
        <header className="home-chapter-head">
          <h2 id="pieces-h" className="type-h2">
            Pieces of the house
          </h2>
          <p className="type-body">Each is made for you after you order.</p>
        </header>
        <PiecesRail count={cards.length}>
          {cards.map((c, i) => (
            <PieceCard key={c.slug} card={c} shape={i === 2 ? "square" : "portrait"} />
          ))}
          <li className="home-card home-card-end">
            <Link href="/collections" variant="standalone">
              See every piece
            </Link>
          </li>
        </PiecesRail>
      </div>
    </section>
  );
}

/* Chapter 5 — the Viewing Room band (§3.2.1). No 3D here: a still plus a CSS-only jaali light layer. */
export function ViewingRoomBand({ open, sizeMB, poster }: { open: boolean; sizeMB: number | null; poster: string | null }) {
  return (
    <section className="home-room" aria-labelledby="room-h" data-chapter="viewing-room">
      <div className="home-room-dusk">
        <p className="home-room-overline type-label">The Viewing Room</p>
      </div>
      <div className="home-room-stage">
        <div className="home-room-still">
          {poster ? (
            // eslint-disable-next-line @next/next/no-img-element -- same URL as the room threshold poster
            <img src={poster} alt="The Viewing Room in lamp-light, pieces on carved stands. A render from the 3D room." loading="lazy" decoding="async" />
          ) : null}
          <span className="home-jaali" aria-hidden="true" />
          <span className="home-room-render type-small">Render</span>
          <DemoBadge placement="overlay" />
        </div>
        <div className="home-room-copy">
          {open ? (
            <>
              <h2 id="room-h" className="type-h2">
                Sit with the pieces in lamp-light.
              </h2>
              <div className="home-room-actions">
                <Link href="/viewing-room" variant="plain" className="btn home-room-cta">
                  Enter the Viewing Room
                </Link>
                <Link href="/viewing-room?view=list" variant="standalone">
                  View as a list
                </Link>
              </div>
              {sizeMB !== null ? <p className="type-small home-room-size">Opens a 3D room, about {sizeMB} MB</p> : null}
            </>
          ) : (
            <>
              <h2 id="room-h" className="type-h2">
                The room is resting.
              </h2>
              <p className="type-body">Lamps are trimmed in the workshop at dusk. Tools are laid by. The room opens again soon.</p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/* Chapter 6 — the crafts. Five or more: an Atlas crop; fewer: a typographic list. */
export function CraftsChapter({ crafts }: { crafts: Craft[] }) {
  const atlas = crafts.length >= 5;
  return (
    <section className="home-crafts" aria-labelledby="crafts-h" data-chapter="crafts">
      <div className="container-content home-crafts-grid">
        <header className="home-crafts-head">
          <h2 id="crafts-h" className="type-h2">
            The crafts of the house
          </h2>
          {atlas ? (
            <p className="type-body">
              <span className="type-numerals">{crafts.length}</span> crafts, from{" "}
              <span className="type-numerals">{new Set(crafts.map((c) => c.state)).size}</span> states.
            </p>
          ) : null}
          <Link href="/crafts" variant="standalone">
            Open the Craft Atlas
          </Link>
        </header>
        <ul className="home-craft-list">
          {crafts.slice(0, 8).map((c) => (
            <li key={c.slug}>
              <Link href={`/crafts/${c.slug}`} variant="plain" className="home-craft-item">
                {/* eslint-disable-next-line @next/next/no-img-element -- static demo stills */}
                <img src={c.image} alt="" loading="lazy" decoding="async" />
                <span>
                  <span className="type-card-title">{c.name}</span>
                  <span className="type-small home-craft-region">
                    {c.region}, {c.state}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {crafts.length > 8 ? (
          <p className="type-small">
            <span className="type-numerals">{crafts.length - 8}</span> more crafts in the Atlas.
          </p>
        ) : null}
      </div>
    </section>
  );
}

/* Chapter 7 — commission a master (--sandstone band). */
export function CommissionChapter() {
  const steps = [
    ["Choose a piece or describe one", "Start from a piece of the house, or tell us what you have in mind."],
    ["The maker accepts", "Your commission goes to the workshop. The maker confirms the timing before work begins."],
    ["Follow the making", "Dated notes from the workshop appear in your Making Journal as the piece takes shape."],
    ["Signed, numbered, delivered", "The piece leaves with its serial and certificate, insured to your door."],
  ] as const;
  return (
    <section className="home-commission" aria-labelledby="commission-h" data-chapter="commission">
      <div className="container-content home-commission-grid">
        <figure className="home-drawing" aria-hidden="true">
          <svg viewBox="0 0 240 300">
            <path d="M120 40 C96 40 84 64 88 92 C70 100 64 130 76 150 C60 170 62 210 86 226 L154 226 C178 210 180 170 164 150 C176 130 170 100 152 92 C156 64 144 40 120 40 Z" />
            <path d="M60 240 L180 240 M72 252 L168 252 M88 226 L88 240 M152 226 L152 240" />
            <path d="M104 96 C112 104 128 104 136 96 M100 150 L140 150" />
          </svg>
          <figcaption className="type-caption">Working drawing · illustration</figcaption>
        </figure>
        <div>
          <h2 id="commission-h" className="type-h2">
            Commission a master
          </h2>
          <ol className="home-movements">
            {steps.map(([t, d], i) => (
              <li key={t}>
                <span className="type-numerals home-movement-n">{String(i + 1).padStart(2, "0")}</span>
                <span>
                  <span className="type-h4">{t}</span>
                  <span className="type-body">{d}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="home-services type-body">
            <Link href="/bespoke" variant="standalone">
              Bespoke
            </Link>{" "}
            ·{" "}
            <Link href="/gifting" variant="standalone">
              Gifting
            </Link>{" "}
            ·{" "}
            <Link href="/trade" variant="standalone">
              Interiors and hospitality
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

/* Chapter 8 — from the journal: a lead story and two text items. */
export function JournalChapter({ posts }: { posts: JournalPost[] }) {
  const [lead, ...rest] = posts;
  if (!lead) return null;
  return (
    <section className="home-journal" aria-labelledby="journal-h" data-chapter="journal">
      <div className="container-content">
        <header className="home-chapter-head">
          <h2 id="journal-h" className="type-h2">
            From the journal
          </h2>
          <Link href="/journal" variant="standalone">
            Read the journal
          </Link>
        </header>
        <div className="home-journal-grid">
          <article className="home-journal-lead">
            <Link href={`/journal/${lead.slug}`} variant="plain" className="home-journal-link">
              <span className="home-journal-media">
                {/* eslint-disable-next-line @next/next/no-img-element -- static demo stills */}
                <img src={lead.image} alt="" loading="lazy" decoding="async" />
                <DemoBadge placement="overlay" />
              </span>
              <span className="type-small">
                <time dateTime={lead.date}>{formatDate(lead.date)}</time>
              </span>
              <h3 className="type-h3">{lead.title}</h3>
              <p className="type-body">{lead.dek}</p>
            </Link>
          </article>
          <ul className="home-journal-side">
            {rest.slice(0, 2).map((p) => (
              <li key={p.slug}>
                <article>
                  <Link href={`/journal/${p.slug}`} variant="plain" className="home-journal-link">
                    <span className="type-small">
                      <time dateTime={p.date}>{formatDate(p.date)}</time> <DemoBadge />
                    </span>
                    <h3 className="type-card-title">{p.title}</h3>
                    <p className="type-small">{p.dek}</p>
                  </Link>
                </article>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* Chapter 9 — the colophon, set like a pushpika (§5B.3). District only, never village. */
export function ColophonChapter({ anchor }: { anchor: SutraRecord | null }) {
  const verb = anchor ? `made in ${anchor.craft.name}` : "made by hand";
  return (
    <section className="home-colophon" aria-labelledby="colophon-h" data-chapter="colophon">
      <div className="container-text home-colophon-inner">
        <h2 id="colophon-h" className="sr-only">
          Colophon
        </h2>
        <p className="home-pushpika">
          {anchor ? (
            <>
              No. <span className="type-numerals">{anchor.serial}</span> was {verb} by{" "}
              {anchor.maker?.label ?? "[Maker]"} in {anchor.maker?.district ?? anchor.craft.region},{" "}
              {anchor.maker?.state ?? anchor.craft.state}, over about <span className="type-numerals">{anchor.makingDays}</span> days.
              Recorded, signed and certified by the house.
            </>
          ) : (
            "No. [serial] was made by [Maker] in [district], [state], over [n] days. Recorded, signed and certified by the house."
          )}
        </p>
        <p className="type-small home-colophon-note">This describes the house&rsquo;s sample record, a demonstration. <DemoBadge /></p>
        <Seal size={112} tone="ink" label="Seal of the house of ASTITVA" className="home-colophon-seal" />
        <p className="type-h4">Own a piece? Verify it.</p>
        <VerifyField label="Certificate code" />
      </div>
    </section>
  );
}
