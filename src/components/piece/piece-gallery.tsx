"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { DemoBadge } from "@/components/ui";

import { DemoImage } from "@/components/ui/demo-image";
const PieceViewer = dynamic(() => import("@/components/three/piece-viewer").then((m) => m.PieceViewer), {
  ssr: false,
  loading: () => null,
});
const SpinSet = dynamic(() => import("@/components/three/spin-set").then((m) => m.SpinSet), {
  ssr: false,
  loading: () => null,
});

export type GalleryMode = "photos" | "3d" | "spin";

export interface GalleryPlate {
  src: string;
  alt: string;
  caption: string;
  /** Chapter heading this plate opens under (§3.4.2): "The piece", "Marks of the hand", … */
  chapter?: string;
}

export interface PieceGalleryProps {
  title: string;
  plates: GalleryPlate[];
  model: { glb: string; poster: string; sizeMB: number } | null;
  spin: string[];
  heightCm: number;
  isDemo: boolean;
}

const MODE_LABEL: Record<GalleryMode, string> = { photos: "Photographs", "3d": "View in 3D", spin: "360°" };

/** Event other islands (the Maker card link) use to open the 3D mode: both set the same state. */
export const OPEN_3D_EVENT = "astitva:piece-open-3d";

export function PieceGallery({ title, plates, model, spin, heightCm, isDemo }: PieceGalleryProps) {
  const modes: GalleryMode[] = ["photos", ...(model ? (["3d"] as const) : []), ...(spin.length ? (["spin"] as const) : [])];
  const [mode, setMode] = useState<GalleryMode>("photos");
  const [index, setIndex] = useState(0);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const open = () => model && setMode("3d");
    window.addEventListener(OPEN_3D_EVENT, open);
    return () => window.removeEventListener(OPEN_3D_EVENT, open);
  }, [model]);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (lightbox !== null && !d.open) d.showModal();
    if (lightbox === null && d.open) d.close();
  }, [lightbox]);

  // Manual activation: arrow keys move focus only, never start a download (§3.4.2).
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    tabRefs.current[(i + dir + modes.length) % modes.length]?.focus();
  };

  const scrollTo = useCallback((i: number) => {
    const strip = stripRef.current;
    const n = Math.max(0, Math.min(plates.length - 1, i));
    const child = strip?.children[n] as HTMLElement | undefined;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (strip && child) strip.scrollTo({ left: child.offsetLeft - strip.offsetLeft, behavior: reduce ? "auto" : "smooth" });
    setIndex(n);
  }, [plates.length]);

  const onStripScroll = () => {
    const strip = stripRef.current;
    if (!strip) return;
    setIndex(Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth)));
  };

  const hero = plates[0];
  const chapters: Array<{ title: string; items: Array<{ p: GalleryPlate; i: number }> }> = [];
  plates.slice(1, 6).forEach((p, k) => {
    const title = p.chapter ?? chapters.at(-1)?.title ?? "Further plates";
    const last = chapters.at(-1);
    if (last && last.title === title) last.items.push({ p, i: k + 1 });
    else chapters.push({ title, items: [{ p, i: k + 1 }] });
  });

  return (
    <section aria-labelledby="gallery-heading" className="piece-gallery">
      <h2 id="gallery-heading" className="sr-only">Gallery</h2>

      {modes.length > 1 && (
        <div role="tablist" aria-label="How to see the piece" className="mb-4 flex gap-6 border-b border-[var(--color-line)]">
          {modes.map((m, i) => (
            <button
              key={m}
              ref={(el) => { tabRefs.current[i] = el; }}
              role="tab"
              id={`tab-${m}`}
              aria-selected={mode === m}
              aria-controls="gallery-panel"
              tabIndex={mode === m ? 0 : -1}
              onKeyDown={(e) => onTabKey(e, i)}
              onClick={() => setMode(m)}
              className="-mb-px border-b-2 py-3 text-[length:var(--text-label)] uppercase tracking-[0.12em] aria-selected:border-[var(--color-wine)] aria-selected:text-[var(--color-text)] border-transparent text-[var(--color-text-muted)]"
            >
              {MODE_LABEL[m]}
            </button>
          ))}
        </div>
      )}

      <div id="gallery-panel" role={modes.length > 1 ? "tabpanel" : undefined} aria-labelledby={modes.length > 1 ? `tab-${mode}` : undefined}>
        {/* Plate 1 mount box: a daylight paper mount, landscape on desktop so the plate sits at a
            sensible height beside the label column. 3D and 360 replace it at the same place. */}
        {mode === "photos" && hero && (
          <figure className="relative">
            <div className="relative aspect-[4/5] overflow-hidden bg-[var(--color-paper)] lg:aspect-[5/4]">
              <button type="button" className="block size-full cursor-zoom-in p-[6%]" onClick={() => setLightbox(0)} aria-label={`Enlarge: ${hero.alt}`}>
                {/* LCP image: server-rendered, never JS-gated. */}
                <DemoImage src={hero.src} alt={hero.alt} fetchPriority="high" className="size-full object-contain" width={1200} height={1500} />
              </button>
              {isDemo && <DemoBadge placement="overlay" className="absolute left-3 top-3" />}
            </div>
            <figcaption className="mt-3 flex gap-3 text-[length:var(--text-caption)] text-[var(--color-text-muted)]">
              <span className="font-[family-name:var(--font-mono)]" aria-hidden="true">01</span>
              <span>{hero.caption}</span>
            </figcaption>
          </figure>
        )}
        {mode === "3d" && model && (
          <PieceViewer glb={model.glb} poster={model.poster} alt={`${title}, 3D model`} sizeMB={model.sizeMB} heightCm={heightCm} isDemo={isDemo} aspect={1} className="mx-auto w-full max-w-[640px]" />
        )}
        {mode === "spin" && spin.length > 0 && (
          <SpinSet frames={spin} alt={`${title}, 360° view`} isDemo={isDemo} aspect={1} className="mx-auto w-full max-w-[640px]" />
        )}

        {/* Desktop: further mounted plates, numbered and grouped in chapters, two to a row. */}
        {plates.length > 1 && (
          <div className="mt-14 hidden lg:block">
            {chapters.map((ch) => (
              <section key={ch.title} aria-label={ch.title} className="mt-12 first:mt-0">
                <h3 className="border-t border-[var(--color-line)] pt-4 text-[length:var(--text-label)] uppercase tracking-[0.12em] text-[var(--color-text-muted)]">{ch.title}</h3>
                <ol className="mt-6 grid grid-cols-2 gap-x-8 gap-y-10" aria-label={`${ch.title}: plates`}>
                  {ch.items.map(({ p, i }) => (
                    <li key={p.src + i}>
                      <figure>
                        <button type="button" className="block w-full cursor-zoom-in bg-[var(--color-paper)] p-[8%]" onClick={() => setLightbox(i)} aria-label={`Enlarge plate ${i + 1}: ${p.alt}`}>
                          <DemoImage src={p.src} alt={p.alt} loading="lazy" className="aspect-[4/5] w-full object-contain" width={800} height={1000} />
                        </button>
                        <figcaption className="mt-3 flex gap-3 text-[length:var(--text-caption)] text-[var(--color-text-muted)]">
                          <span className="font-[family-name:var(--font-mono)]" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                          <span>{p.caption}</span>
                        </figcaption>
                      </figure>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        )}

        {/* Mobile: capped 4:5 scroll-snap strip with counter and buttons. */}
        {plates.length > 1 && (
          <div className="mt-8 lg:hidden">
            <div ref={stripRef} onScroll={onStripScroll} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]" aria-label="More photographs">
              {plates.map((p, i) => (
                <figure key={p.src + i} className="w-full shrink-0 snap-center bg-[var(--color-paper)]">
                  <DemoImage src={p.src} alt={p.alt} loading="lazy" className="mx-auto aspect-[4/5] max-h-[70vh] w-full object-contain p-[6%]" width={800} height={1000} />
                  <figcaption className="bg-[var(--color-bg,transparent)] pt-2 text-[length:var(--text-caption)] text-[var(--color-text-muted)]">{p.caption}</figcaption>
                </figure>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between">
              <button type="button" className="btn btn-text" onClick={() => scrollTo(index - 1)} disabled={index === 0}>Previous</button>
              <span aria-live="polite" className="font-[family-name:var(--font-mono)] text-[length:var(--text-caption)]">{index + 1} / {plates.length}</span>
              <button type="button" className="btn btn-text" onClick={() => scrollTo(index + 1)} disabled={index >= plates.length - 1}>Next</button>
            </div>
          </div>
        )}
      </div>

      {/* Media row: AR height reserved at server render; desktop gets a text line (§3.4.1a). */}
      <p className="mt-4 min-h-11 text-[length:var(--text-small)] text-[var(--color-text-muted)]">
        Open this page on your phone to place it in your room — {heightCm} cm tall.
      </p>

      <dialog
        ref={dialogRef}
        className="dialog m-0 size-full max-h-none max-w-none bg-[var(--color-paper)] p-4 lg:p-10"
        aria-label="Plate room"
        onClose={() => setLightbox(null)}
      >
        {lightbox !== null && plates[lightbox] && (
          <div className="flex h-full flex-col">
            <div className="flex justify-between">
              <span className="font-[family-name:var(--font-mono)]">{lightbox + 1} / {plates.length}</span>
              <button type="button" className="btn btn-quiet" onClick={() => setLightbox(null)}>Close</button>
            </div>
            <DemoImage src={plates[lightbox].src} alt={plates[lightbox].alt} className="min-h-0 flex-1 object-contain" />
            <div className="flex items-center justify-between gap-4">
              <button type="button" className="btn btn-text" disabled={lightbox === 0} onClick={() => setLightbox(lightbox - 1)}>Previous</button>
              <p className="text-center text-[length:var(--text-caption)]">{plates[lightbox].caption}</p>
              <button type="button" className="btn btn-text" disabled={lightbox >= plates.length - 1} onClick={() => setLightbox(lightbox + 1)}>Next</button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}

export function Open3DLink() {
  return (
    <button type="button" className="btn btn-text" onClick={() => {
      window.dispatchEvent(new Event(OPEN_3D_EVENT));
      document.getElementById("gallery-heading")?.parentElement?.scrollIntoView({ block: "start" });
    }}>
      View in 3D
    </button>
  );
}
