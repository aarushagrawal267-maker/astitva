import Link from "next/link";
import type { Craft, Maker, Piece } from "@/content/types";
import { DemoBadge } from "@/components/ui";
import { PieceCard } from "@/components/catalogue/piece-card";
import "./atlas.css";

/** Arrival folio (§3.5 item 3): server-rendered from ?craft=. */
export function AtlasFolio({ craft, pieces, makers, prev, next, family }: { craft: Craft; pieces: Piece[]; makers: Maker[]; prev?: Craft | undefined; next?: Craft | undefined; family?: string | undefined }) {
  const href = (c: Craft) => `/crafts?${new URLSearchParams({ craft: c.slug, ...(family ? { family } : {}) })}#folio`;
  const voice = makers.find((m) => m.statement);
  return (
    <section id="folio" aria-labelledby="folio-title" className="atlas-folio p-6 sm:p-10 scroll-mt-24">
      <div className="flex flex-col gap-6 md:flex-row md:items-start">
        <div className="relative w-32 h-32 shrink-0 overflow-hidden rounded-full bg-[var(--sandstone)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={craft.image} alt={`${craft.name}, in close detail`} className="w-full h-full object-cover" />
          <DemoBadge placement="overlay" />
        </div>
        <div>
          <p className="text-sm text-[var(--teak)]">{craft.region}, {craft.state} · {craft.family}</p>
          <h2 id="folio-title" className="font-serif text-3xl sm:text-4xl">{craft.name}</h2>
          <p className="mt-2 max-w-[60ch]">{craft.summary}</p>
          <p className="mt-4 flex flex-wrap gap-4">
            <Link className="link-standalone" href={`/crafts/${craft.slug}`}>Enter {craft.name}</Link>
            {pieces.length > 0 && <Link className="link-standalone" href={`/crafts/${craft.slug}#pieces`}>See pieces ({pieces.length})</Link>}
          </p>
        </div>
      </div>
      {pieces.length > 0 ? (
        <ul className="list-none p-0 mt-8 grid gap-6 grid-cols-1 sm:grid-cols-3">
          {pieces.slice(0, 3).map((p) => <li key={p.slug}><PieceCard piece={p} craft={craft} /></li>)}
        </ul>
      ) : (
        <p className="mt-8">Tell me when {craft.name} arrives — <Link className="link" href={`/crafts/${craft.slug}#notify`}>register interest</Link>.</p>
      )}
      {voice && (
        <figure className="mt-8 border-l border-[var(--olive)] pl-4">
          <blockquote className="font-serif text-lg">“{voice.statement}”</blockquote>
          <figcaption className="text-sm mt-1">{voice.label}, {voice.district} <DemoBadge /></figcaption>
        </figure>
      )}
      <nav aria-label="Previous and next craft" className="mt-8 flex justify-between gap-4 text-sm">
        {prev ? <Link className="link-standalone" href={href(prev)} scroll={false}>Previous · {prev.name}</Link> : <span />}
        {next ? <Link className="link-standalone" href={href(next)} scroll={false}>Next · {next.name}</Link> : <span />}
      </nav>
    </section>
  );
}
