/**
 * The maker's image slot (§3.8 consent map, §3.8.1 "Withheld portrait"), in a 4:5 Plate
 * (RESTRUCTURE_PLAN §3). In order: the published portrait; a whole piece from the maker's bench
 * (`work`), so a withheld portrait never leaves a crop of a painting in its place; the craft's render
 * (`fallbackSrc`); failing all three, a typographic mount — craft, place and year at the bench — that
 * never imitates a photograph. No pill on the image.
 */
import { Plate } from "@/components/system/plate";
import { cn } from "@/lib/cn";
import { makerPlace } from "./maker-display";

export interface MakerPlateProps {
  image: string | null;
  /** A whole piece from this bench, shown when no portrait is published. */
  work?: { src: string; title: string } | null | undefined;
  /** The craft's render, shown when there is neither a portrait nor a piece. */
  fallbackSrc?: string | null | undefined;
  label: string;
  craftName: string;
  district: string;
  state: string;
  since: string;
  isDemo: boolean;
  /** Adds the "Demonstration render" caption under the image (detail pages; never on cards). */
  caption?: boolean;
  size?: "card" | "hero";
  priority?: boolean;
  className?: string;
}

export function MakerPlate({ image, work, fallbackSrc, label, craftName, district, state, since, isDemo, caption = false, size = "card", priority = false, className }: MakerPlateProps) {
  const place = makerPlace(district, state);
  const src = image || work?.src || fallbackSrc;
  if (src) {
    const kind = image ? "photo" : work?.src ? "work" : "craft";
    const alt = image
      ? [label, craftName, place].filter(Boolean).join(", ")
      : kind === "work" && work
        ? place ? `${work.title}, ${craftName} from ${place}` : `${work.title}, ${craftName}`
        : place ? `${craftName}, the craft of ${place}` : craftName;
    return (
      <div className={className} data-testid="maker-plate" data-portrait={kind}>
        <Plate src={src} fallbackSrc={fallbackSrc} alt={alt} aspect="4:5" demo={caption && isDemo} priority={priority} />
      </div>
    );
  }
  return (
    <figure className={cn("sys-plate", className)} data-aspect="4:5" data-testid="maker-plate" data-portrait="none">
      <div className="sys-plate__frame bg-surface-raised text-text">
        <div className="absolute inset-[6%] flex flex-col justify-between border border-accent-line/60 p-[8%]" aria-hidden="true">
          <span className="type-label text-text-muted">{since ? `At the bench since ${since}` : "A maker of"}</span>
          <span className={cn("font-serif text-heading text-balance", size === "hero" ? "type-h2" : "type-h3")}>{craftName}</span>
          <span className="flex items-end justify-between gap-4">
            <span className="type-small text-text-muted">{place}</span>
            <span className="block h-px w-12 bg-accent" />
          </span>
        </div>
      </div>
    </figure>
  );
}
