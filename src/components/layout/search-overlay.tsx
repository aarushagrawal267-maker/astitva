"use client";
/**
 * Search overlay (§4.4). Opens from the header (and "/" key), searches the demo content client-side with
 * searchAll(q), groups results by kind, keyboard-first, Esc closes and focus returns to the trigger.
 */
import NextLink from "next/link";
import { useCallback, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import { searchAll } from "@/content";
import { DemoBadge } from "@/components/ui/demo-badge";
import { withBasePath } from "@/lib/asset";
import { SearchGlyph } from "./shell-icons";

type Hit = { kind: string; title: string; href: string; meta?: string };
const ROUTES: Record<string, string> = { crafts: "/crafts", makers: "/artisans", pieces: "/piece", collections: "/collections", journal: "/journal", posts: "/journal" };

function toHit(kind: string, r: Record<string, unknown>): Hit | null {
  const title = (r.title ?? r.name ?? r.label) as string | undefined;
  if (!title) return null;
  const slug = r.slug as string | undefined;
  const href = (r.href as string | undefined) ?? (slug ? `${ROUTES[kind] ?? "/" + kind}/${slug}` : "/search");
  const meta = (r.region ?? r.state ?? r.dek ?? r.summary) as string | undefined;
  return meta ? { kind, title, href, meta } : { kind, title, href };
}

function normalise(raw: unknown): Hit[] {
  if (Array.isArray(raw)) {
    return raw.flatMap((r: Record<string, unknown>) => {
      const kind = String(r.kind ?? r.type ?? "results").toLowerCase();
      const inner = (r.item ?? r) as Record<string, unknown>;
      const h = toHit(kind.endsWith("s") ? kind : `${kind}s`, { ...inner, href: r.href ?? inner.href });
      return h ? [h] : [];
    });
  }
  if (raw && typeof raw === "object") {
    return Object.entries(raw as Record<string, unknown>).flatMap(([kind, list]) =>
      Array.isArray(list) ? list.flatMap((r) => (toHit(kind, r as Record<string, unknown>) ?? [])) : [],
    );
  }
  return [];
}

export function SearchOverlay({ compact = false }: { compact?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const dq = useDeferredValue(q.trim());
  const titleId = useId();
  const hits = useMemo(() => (dq.length < 2 ? [] : normalise(searchAll(dq)).slice(0, 24)), [dq]);
  const groups = useMemo(() => {
    const m = new Map<string, Hit[]>();
    for (const h of hits) m.set(h.kind, [...(m.get(h.kind) ?? []), h]);
    return [...m.entries()];
  }, [hits]);

  /** Opens the dialog and moves focus straight to the query field. */
  const open = useCallback(() => {
    dialog.current?.showModal();
    input.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        open();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const close = () => dialog.current?.close();

  return (
    <>
      <button type="button" className="hdr-control" aria-haspopup="dialog" aria-label={compact ? "Search" : undefined} onClick={open} data-search-trigger="">
        <SearchGlyph />
        {compact ? null : <span className="hdr-desktop">Search</span>}
      </button>
      <dialog ref={dialog} className="search-overlay" aria-labelledby={titleId} onClose={() => setQ("")}>
        <div className="search-overlay__inner container-content">
          <div className="flex items-center justify-between">
            <h2 id={titleId} className="type-h4">Search the house</h2>
            <button type="button" className="link" onClick={close}>Close</button>
          </div>
          <form role="search" action={withBasePath("/search")} className="mt-6" onSubmit={() => close()}>
            <label className="sr-only" htmlFor={`${titleId}-q`}>Search crafts, makers, pieces and journal</label>
            <input
              id={`${titleId}-q`}
              name="q"
              ref={input}
              type="search"
              autoComplete="off"
              className="search-overlay__input"
              placeholder="Search crafts, makers, pieces"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </form>
          <p className="sr-only" aria-live="polite">
            {dq.length >= 2 ? `${hits.length} results` : ""}
          </p>
          {dq.length >= 2 && hits.length === 0 ? (
            <p className="type-small mt-6 text-teak">Nothing matches “{dq}”. Try a craft, a region or a maker.</p>
          ) : null}
          <div className="search-overlay__results mt-6">
            {groups.map(([kind, list]) => (
              <section key={kind} aria-label={kind}>
                <h3 className="type-eyebrow capitalize">{kind}</h3>
                <ul className="mt-2">
                  {list.map((h) => (
                    <li key={h.href}>
                      <NextLink href={h.href} prefetch={false} className="search-overlay__hit" onClick={close}>
                        <span className="font-serif">{h.title}</span> <DemoBadge />
                        {h.meta ? <span className="type-small block text-teak">{h.meta}</span> : null}
                      </NextLink>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </dialog>
    </>
  );
}
