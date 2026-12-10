/**
 * The signature thread (§5.6, §5B.16): the house's one border motif.
 *
 * The approved thread is a scanned natural-pigment print from one teak block carved by a named
 * block-print artisan (credited on /house), one ~2400 px strip of 6–8 impressions in one colour. Until
 * that scan exists, this component draws an ORIGINAL placeholder: a 1 px hairline knotted with seven
 * small geometric impressions (lozenge, bars, ring, chevrons, square, dots), each set a fraction off
 * true the way a hand-pressed block lands. No mandala, paisley, rangoli, lotus or floral forms.
 * Pass `scan` to render the real strip as a one-colour mask instead.
 *
 * Placement rules (enforced by review, not by this component): the footer top edge (always static)
 * plus at most one in-content instance per page (the certificate frame, the closing divider of a long
 * Journal read). Never behind text, around photography or 3D, in heroes, buttons, badges, checkout,
 * the order confirmation, account (except the full certificate view) or admin, and never within
 * 240 px of a sacred-figure image. It does not move.
 */
import { useId, type CSSProperties } from "react";
import { asset } from "@/lib/asset";
import { cn } from "@/lib/cn";

export type SignatureThreadTone = "wine" | "sandstone" | "ink" | "ivory";

export interface SignatureThreadScan {
  /** 2x AVIF (with a PNG fallback chosen by the caller), one colour on transparency. */
  src: string;
  /** Intrinsic CSS size of one strip at 1x, px. */
  width: number;
  height: number;
}

export interface SignatureThreadProps {
  /**
   * Burgundy theme: wine (default) draws in the gold --accent-line; ink follows --text; sandstone and
   * ivory are light tones for the footer and lamp-light views. Every tone reads on burgundy.
   */
  tone?: SignatureThreadTone;
  /** The scanned block-print strip, once delivered. */
  scan?: SignatureThreadScan;
  className?: string;
}

/** Tile geometry: seven impressions, 36 px apart, on a 14 px band. */
const TILE = 252;
const HEIGHT = 14;
const MID = HEIGHT / 2;
const STEP = 36;
/** How each impression landed: a little vertical slip and turn, never the same twice in a tile. */
const LANDING: readonly (readonly [dy: number, deg: number])[] = [
  [0, 0],
  [-0.3, -2],
  [0.25, 1.5],
  [0, 0],
  [0.35, -1],
  [-0.2, 2],
  [0.1, 0],
];

function Impression({ index }: { index: number }) {
  switch (index) {
    case 0: // open lozenge
      return <path d="M0 -5 L5 0 L0 5 L-5 0 Z" />;
    case 1: // paired uprights
      return <path d="M-2 -5 V5 M2 -5 V5" />;
    case 2: // ring
      return <circle r={4.25} />;
    case 3: // lozenge with a pressed centre
      return (
        <>
          <path d="M0 -5.5 L5.5 0 L0 5.5 L-5.5 0 Z" />
          <circle r={0.9} fill="currentColor" stroke="none" />
        </>
      );
    case 4: // two chevrons travelling with the thread
      return <path d="M-4.5 -4 L-0.5 0 L-4.5 4 M0.5 -4 L4.5 0 L0.5 4" />;
    case 5: // square
      return <rect x={-3.75} y={-3.75} width={7.5} height={7.5} />;
    default: // three pressed dots
      return (
        <g fill="currentColor" stroke="none">
          <circle cy={-4} r={0.95} />
          <circle r={0.95} />
          <circle cy={4} r={0.95} />
        </g>
      );
  }
}

export function SignatureThread({ tone = "wine", scan, className }: SignatureThreadProps) {
  const rawId = useId();
  const patternId = `thread-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  if (scan) {
    const style = {
      "--thread-src": `url("${asset(scan.src)}")`,
      "--thread-w": `${scan.width}px`,
      blockSize: `${scan.height}px`,
    } as CSSProperties;
    return <div aria-hidden="true" className={cn("signature-thread signature-thread-scan", className)} data-tone={tone} style={style} />;
  }

  const gap = 7; // space the running line leaves around each impression
  const centres = LANDING.map((_, i) => STEP / 2 + i * STEP);
  const line = centres
    .map((x, i) => {
      const next = centres[i + 1] ?? TILE + STEP / 2;
      return `M${x + gap} ${MID} H${next - gap}`;
    })
    .join(" ");
  // The segment that wraps from the last impression to the first of the next tile.
  const lead = `M0 ${MID} H${STEP / 2 - gap}`;

  return (
    <div aria-hidden="true" className={cn("signature-thread", className)} data-tone={tone} data-placeholder="">
      <svg width="100%" height={HEIGHT} focusable="false" preserveAspectRatio="none">
        <defs>
          <pattern id={patternId} width={TILE} height={HEIGHT} patternUnits="userSpaceOnUse">
            <g fill="none" stroke="currentColor" strokeWidth={1} strokeLinecap="round" strokeLinejoin="round">
              <path d={`${lead} ${line}`} />
              {centres.map((x, i) => {
                const [dy, deg] = LANDING[i] ?? [0, 0];
                return (
                  <g key={x} transform={`translate(${x} ${MID + dy}) rotate(${deg})`}>
                    <Impression index={i} />
                  </g>
                );
              })}
            </g>
          </pattern>
        </defs>
        <rect width="100%" height={HEIGHT} fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
}
