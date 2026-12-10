/**
 * Plate: every image on the site sits in one (RESTRUCTURE_PLAN §3).
 *
 * - Fixed aspect: 4:5 for pieces, 3:2 for scenes, 1:1 for thumbnails.
 * - A light --plate ground (paper, in every light) and no border, radius or shadow, so pieces read
 *   clearly framed on the burgundy page.
 * - An optional caption below, in Caption type.
 * - Never empty: pass `fallbackSrc` (the craft's render) for records without an image; a file that
 *   fails to load degrades to a captioned sandstone plate (DemoImage), never a broken-image glyph.
 * - Demonstration images carry a tiny "Demonstration render" line under the image (`demo`), never a
 *   pill on top of it.
 */
import { DemoImage } from "@/components/ui/demo-image";
import { cn } from "@/lib/cn";
import { DEMO_RENDER_CAPTION } from "./demo";
import { imageSrcSet } from "./image-variants";

/** Default `sizes` for a plate: full width on phones, at most half the page beside text. */
const PLATE_SIZES = "(max-width: 47.99rem) 100vw, 50vw";

export type PlateAspect = "4:5" | "3:2" | "1:1";

export interface PlateProps {
  src?: string | null | undefined;
  /** Used when `src` is empty: the craft's render, so a plate is never blank. */
  fallbackSrc?: string | null | undefined;
  alt: string;
  aspect?: PlateAspect;
  caption?: string | undefined;
  /** Adds the "Demonstration render" line under the image. */
  demo?: boolean;
  priority?: boolean;
  /**
   * Responsive candidates (`"/a-800.webp 800w, /a.webp 1600w"`). Omitted, a demonstration render's
   * `hero.webp` lists its `hero-800.webp` variant (image-variants.ts).
   */
  srcSet?: string | undefined;
  /** `sizes` hint for `srcSet` (default: full width on phones, half beside text). */
  sizes?: string | undefined;
  className?: string;
}

export function Plate({
  src,
  fallbackSrc,
  alt,
  aspect = "4:5",
  caption,
  demo = false,
  priority = false,
  srcSet,
  sizes,
  className,
}: PlateProps) {
  const image = src || fallbackSrc || null;
  const candidates = srcSet || imageSrcSet(image);
  const lines = [caption, demo ? DEMO_RENDER_CAPTION : null].filter(Boolean) as string[];
  return (
    <figure className={cn("sys-plate", className)} data-aspect={aspect}>
      <div className="sys-plate__frame">
        {image ? (
          <DemoImage
            src={image}
            alt={alt}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            {...(candidates ? { srcSet: candidates, sizes: sizes || PLATE_SIZES } : {})}
            {...(priority ? { fetchPriority: "high" as const } : {})}
          />
        ) : (
          <div className="sys-plate__empty" role="img" aria-label={alt}>
            <span aria-hidden="true">Image to follow</span>
          </div>
        )}
      </div>
      {lines.length ? (
        <figcaption className="sys-plate__caption">
          {lines.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </figcaption>
      ) : null}
    </figure>
  );
}
