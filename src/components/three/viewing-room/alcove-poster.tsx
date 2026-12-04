/**
 * The establishing still of The Haveli Alcove (§5B.8 "Threshold"): the same view the room opens on,
 * rendered from the live scene, at a wide crop for landscape screens and a tall crop for phones. It is
 * server-rendered (instant, no 3D) on the threshold, and shown under the canvas while the room prepares.
 * Decorative; the caption says what it is.
 */
import tall from "./stills/alcove-tall.webp";
import wide from "./stills/alcove-wide.webp";

export const ALCOVE_STILLS = { wide: wide.src, tall: tall.src };

export function AlcovePoster() {
  return (
    <figure className="vr-poster">
      <picture>
        <source media="(max-width: 63.99rem)" srcSet={tall.src} width={tall.width} height={tall.height} />
        <img
          src={wide.src}
          width={wide.width}
          height={wide.height}
          alt="The Haveli Alcove at late afternoon: a carved teak chowki in a lime-plastered room, lit through a stone jaali, with a dark door at the back."
          fetchPriority="high"
          decoding="async"
        />
      </picture>
      <figcaption className="vr-poster-label">The Haveli Alcove · demonstration environment, rendered live in your browser</figcaption>
    </figure>
  );
}
