/**
 * The maker's image slot (§3.8 consent map, §3.8.1 "Withheld portrait"), in a 4:5 Plate
 * (RESTRUCTURE_PLAN §3). With a published portrait: the photograph. Without one: the craft's render
 * (`fallbackSrc`), so the plate is never empty; failing that, a typographic mount — craft, place and
 * year at the bench — that never imitates a photograph. No pill on the image.
 */
import { Plate } from "@/components/system/plate";
import { cn } from "@/lib/cn";

export interface MakerPlateProps {
  image: string | null;
  /** The craft's render, shown when no portrait is published. */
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

export function MakerPlate({ image, fallbackSrc, label, craftName, district, state, since, isDemo, caption = false, size = "card", priority = false, className }: MakerPlateProps) {
  const src = image || fallbackSrc;
  if (src) {
    const alt = image ? `${label}, ${craftName}, ${district}, ${state}` : `${craftName}, the craft of ${district}, ${state}`;
    return (
      <div className={className} data-testid="maker-plate" data-portrait={image ? "photo" : "craft"}>
        <Plate src={src} alt={alt} aspect="4:5" demo={caption && isDemo} priority={priority} />
      </div>
    );
  }
  return (
    <figure className={cn("sys-plate", className)} data-aspect="4:5" data-testid="maker-plate" data-portrait="none">
      <div className="sys-plate__frame bg-sandstone-tint">
        <div className="absolute inset-[6%] flex flex-col justify-between border border-line p-[8%]" aria-hidden="true">
          <span className="type-label text-text-muted">{since ? `At the bench since ${since}` : "A maker of"}</span>
          <span className={cn("font-serif text-ink text-balance", size === "hero" ? "type-h2" : "type-h3")}>{craftName}</span>
          <span className="flex items-end justify-between gap-4">
            <span className="type-small text-text-muted">
              {district}
              <br />
              {state}
            </span>
            <span className="block h-px w-12 bg-line-strong" />
          </span>
        </div>
      </div>
    </figure>
  );
}
