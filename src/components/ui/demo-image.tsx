"use client";

/**
 * <DemoImage>: an <img> that degrades to a sandstone plate with a caption when its file is missing.
 *
 * The demonstration renders arrive separately (public/demo/**), so any image may 404 for a while. A
 * missing file must never show the browser's broken-image glyph: the same <img> element switches to an
 * inline SVG plate (--sandstone-tint ground, --stone-line hairline, --teak caption), so every layout
 * rule written for the image (size, aspect ratio, object-fit) still applies. The plate keeps the alt
 * text, so assistive technology hears the same description.
 *
 * Failures that happen before hydration are not replayed to onError, so the ref callback also checks
 * an image that is already "complete" with no pixels.
 */
import { useCallback, useState, type ComponentPropsWithoutRef } from "react";
import { asset } from "@/lib/asset";
import { coreColors, supportingColors } from "@/styles/tokens";

export type DemoImageProps = Omit<ComponentPropsWithoutRef<"img">, "src"> & {
  src: string;
  /** Short caption drawn on the plate (defaults to the alt text, or "Image to follow"). */
  caption?: string;
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Shortens to n characters at a word boundary (or the comma before it), with an ellipsis. */
function clip(s: string, n: number): string {
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  const comma = cut.lastIndexOf(",");
  if (comma > n / 2) return cut.slice(0, comma);
  const space = cut.lastIndexOf(" ");
  return `${(space > n / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** A deterministic 4:5 plate as an SVG data URI (same output on server and client). */
export function platePlaceholder(caption: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" preserveAspectRatio="xMidYMid slice">` +
    `<rect x="-2000" y="-2000" width="4800" height="5000" fill="${supportingColors["sandstone-tint"]}"/>` +
    `<rect x="40" y="40" width="720" height="920" fill="none" stroke="${supportingColors["stone-line"]}" stroke-width="2"/>` +
    `<g font-family="Georgia, 'Times New Roman', serif" text-anchor="middle" fill="${coreColors.teak}">` +
    `<text x="400" y="490" font-size="22" letter-spacing="4">IMAGE TO FOLLOW</text>` +
    `<text x="400" y="540" font-size="30">${esc(clip(caption, 34))}</text>` +
    `</g></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Applies the base path to every candidate URL of a `srcSet` ("/a-800.webp 800w, /a.webp 1600w"). */
function assetSrcSet(srcSet: string): string {
  return srcSet
    .split(",")
    .map((part) => {
      const [url = "", ...descriptor] = part.trim().split(/\s+/);
      return [asset(url), ...descriptor].join(" ");
    })
    .join(", ");
}

export function DemoImage({ src: rawSrc, srcSet: rawSrcSet, alt = "", caption, onError, ...rest }: DemoImageProps) {
  // Raw public/ paths ("/demo/…") get the static export's base path (src/lib/asset.ts), srcSet included.
  const src = asset(rawSrc);
  const srcSet = rawSrcSet ? assetSrcSet(rawSrcSet) : undefined;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;
  const label = caption ?? (alt || "Demonstration image");

  const probe = useCallback(
    (img: HTMLImageElement | null) => {
      if (img && !failed && img.complete && img.naturalWidth === 0 && img.getAttribute("src") === src) setFailedSrc(src);
    },
    [failed, src],
  );

  if (failed) {
    return <img {...rest} src={platePlaceholder(label)} alt={alt} srcSet={undefined} sizes={undefined} data-image-missing="" />;
  }
  return (
    <img
      {...rest}
      ref={probe}
      src={src}
      {...(srcSet ? { srcSet } : {})}
      alt={alt}
      onError={(e) => {
        setFailedSrc(src);
        onError?.(e);
      }}
    />
  );
}
