/**
 * The colophon (§3, §5.6, §5B.3, §5B.16): a typographic closing block set like a manuscript's last
 * page (a pushpika). Not a motif: no thread, no ornament. The maker's mark (a raster MakerMark) may sit
 * below it; the seal only where the house attests something (the certificate and the Home colophon).
 *
 * Copy comes from real records only. The helpers below assemble the two approved sentences from
 * Creation / Piece data; they never invent a value, and placeholders stay in the house grammar.
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Seal } from "./seal";

export interface ColophonProps {
  /** The colophon sentence(s). Use `madeColophon` / `madeToOrderColophon` for piece pages and certificates. */
  children: ReactNode;
  /** The maker's mark (raster, 2x), rendered under the text. */
  mark?: ReactNode;
  /** The house seal at 112 px: only where the house attests (certificate, Home colophon). */
  seal?: boolean;
  /** Anything that closes the block, e.g. the Home "Own a piece? Verify it." field. */
  footer?: ReactNode;
  /** Accessible name of the region. */
  label?: string;
  className?: string;
}

export function Colophon({ children, mark, seal = false, footer, label = "Colophon", className }: ColophonProps) {
  return (
    <section aria-label={label} className={cn("colophon", className)}>
      <div className="colophon-rule" aria-hidden="true" />
      <p className="colophon-text">{children}</p>
      {mark ? <div className="colophon-mark">{mark}</div> : null}
      {seal ? <Seal size={112} className="colophon-seal" /> : null}
      {footer ? <div className="colophon-footer">{footer}</div> : null}
    </section>
  );
}

const pad2 = (n: number) => String(n).padStart(2, "0");

export interface MadeColophonInput {
  /** The maker's name as they write it (consent-aware: pass the displayable form). */
  maker: string;
  district: string;
  state: string;
  material: string;
  days: number;
  /** Completion date, already formatted for the reader (src/lib/format). */
  completed: string;
  /** The allocated Creation number and edition size; omit for a One of a Kind. */
  number?: number;
  of?: number;
}

/**
 * Certificates and piece pages whose Creation exists (§5B.16):
 * "Made by [name] in [district, state], of [material], over [n] days, completed [date]. Number [x] of [y]."
 */
export function madeColophon(input: MadeColophonInput): string {
  const days = `${input.days} ${input.days === 1 ? "day" : "days"}`;
  const head = `Made by ${input.maker} in ${input.district}, ${input.state}, of ${input.material}, over ${days}, completed ${input.completed}.`;
  return input.number !== undefined && input.of !== undefined ? `${head} Number ${pad2(input.number)} of ${pad2(input.of)}.` : head;
}

export interface MadeToOrderColophonInput {
  district: string;
  state: string;
  material: string;
  weeks: number;
}

/** Other piece pages (§5B.16): "Made to order in [district, state], of [material], over about [n] weeks." No number. */
export function madeToOrderColophon(input: MadeToOrderColophonInput): string {
  const weeks = `${input.weeks} ${input.weeks === 1 ? "week" : "weeks"}`;
  return `Made to order in ${input.district}, ${input.state}, of ${input.material}, over about ${weeks}.`;
}
