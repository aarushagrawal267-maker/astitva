import { DemoBadge } from "@/components/ui/demo-badge";
import { Link } from "@/components/ui/link";
import type { HomeModel } from "./home-data";
import { leadLabel } from "./home-data";

/**
 * Chapter 1, the threshold (§3.2, §5B.2): the exhibit with its label. House mode: the still of the
 * finished piece, captioned with craft and region only, no MakerMark, no maker named in alt text.
 * The poster <img> is the LCP element; the only gesture is the CSS lamp-warm (first visit only).
 */
export function HomeHero({ model }: { model: HomeModel }) {
  const a = model.anchor;
  const piece = a?.piece;
  const craft = a?.craft;
  const district = a?.maker?.district ?? craft?.region ?? "";
  const state = a?.maker?.state ?? craft?.state ?? "";
  return (
    <section className="home-hero" aria-labelledby="home-h1" data-chapter="threshold">
      <div className="home-hero-media">
        {piece ? (
          // eslint-disable-next-line @next/next/no-img-element -- the LCP poster is a fixed, preloaded still
          <img
            src={piece.images.hero}
            alt={`${piece.title}, ${craft?.name ?? "handmade"}, resting on a teak plinth in daylight.`}
            fetchPriority="high"
            decoding="async"
            className="home-hero-img"
          />
        ) : null}
        <span className="home-lamp" aria-hidden="true" />
        {piece?.isDemo ? <DemoBadge placement="overlay" label="Demonstration" /> : null}
        <div className="home-hero-copy">
          <p className="home-kicker" lang="hi">
            हर हुनर का अपना अस्तित्व
          </p>
          <h1 id="home-h1" className="home-h1">
            Identity, made by hand.
          </h1>
          <div className="home-hero-actions">
            <Link href="/collections" variant="plain" className="btn btn-quiet home-hero-cta">
              See the pieces
            </Link>
            <Link href="/crafts" variant="plain" className="home-hero-link">
              Explore the crafts
            </Link>
          </div>
        </div>
      </div>
      <div className="home-label-band">
        <div className="home-label-maker">
          {/* House mode: the craft name sits in the maker-name slot; no MakerMark (§5B.3). */}
          <p className="home-label-name">{craft?.name ?? "The house of ASTITVA"}</p>
          <p className="home-label-place">{[district, state].filter(Boolean).join(", ")}</p>
        </div>
        <div className="home-label-piece">
          {piece ? (
            <Link href={`/piece/${piece.slug}`} variant="standalone" className="home-label-link">
              The piece: {piece.title} · {leadLabel(piece)} →
            </Link>
          ) : null}
          {/* Reserved second line: Continue slot or optional room link; height kept for CLS 0. */}
          <p className="home-label-second type-small">
            {model.heroRoomLink && model.viewingRoomOpen && piece ? (
              <Link href={`/viewing-room?piece=${piece.slug}`} variant="standalone">
                See it in the Viewing Room
              </Link>
            ) : (
              <span aria-hidden="true">&nbsp;</span>
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
