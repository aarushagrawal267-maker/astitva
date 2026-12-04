/**
 * The maker's image slot (§3.8 consent map, §3.8.1 "Withheld portrait").
 * With a published portrait: the photograph. Without one: a typographic plate at the same crop —
 * craft, place and year at the bench, set like a museum mount. It never imitates a photograph,
 * never carries a silhouette or initials-as-avatar, and adds no per-maker absence note.
 */
import Image from "next/image";
import { asset } from "@/lib/asset";
import { cn } from "@/lib/cn";
import { DemoBadge } from "@/components/ui/demo-badge";

export interface MakerPlateProps {
  image: string | null;
  label: string;
  craftName: string;
  district: string;
  state: string;
  since: string;
  isDemo: boolean;
  size?: "card" | "hero";
  priority?: boolean;
  className?: string;
}

export function MakerPlate({ image, label, craftName, district, state, since, isDemo, size = "card", priority, className }: MakerPlateProps) {
  return (
    <figure className={cn("relative m-0 aspect-[4/5] overflow-hidden bg-sandstone-tint", className)} data-testid="maker-plate" data-portrait={image ? "photo" : "none"}>
      {image ? (
        <Image
          src={asset(image)}
          alt={`${label}, ${craftName}, ${district}, ${state}`}
          fill
          priority={priority ?? false}
          sizes={size === "hero" ? "(min-width: 1024px) 40vw, 100vw" : "(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"}
          className="object-cover"
        />
      ) : (
        <div className="absolute inset-[6%] flex flex-col justify-between border border-line p-[8%]" aria-hidden="true">
          <span className="type-label text-text-muted">{since ? `At the bench since ${since}` : "A maker of"}</span>
          <span className={cn("font-serif text-ink", size === "hero" ? "type-h1" : "type-h3")}>{craftName}</span>
          <span className="flex items-end justify-between gap-4">
            <span className="type-small text-text-muted">
              {district}
              <br />
              {state}
            </span>
            <span className="block h-px w-12 bg-line-strong" />
          </span>
        </div>
      )}
      {isDemo ? <DemoBadge placement="overlay" className="absolute top-3 left-3" /> : null}
    </figure>
  );
}
