"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { DEMO_RENDER_CAPTION } from "@/components/system/demo";
import { Button } from "@/components/ui/button";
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

const MODE_LABEL: Record<GalleryMode, string> = { photos: "Photos", "3d": "3D", spin: "360°" };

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
        {/* Plate 1: the whole piece in a 4:5 Plate. 3D and 360 replace it at the same place. */}
        {mode === "photos" && hero && (
          <ZoomPlate plate={hero} number={1} isDemo={isDemo} priority onOpen={() => setLightbox(0)} />
        )}
        {mode === "3d" && model && (
          <PieceViewer glb={model.glb} poster={model.poster} alt={`${title}, 3D model`} sizeMB={model.sizeMB} heightCm={heightCm} isDemo={isDemo} aspect={1} className="mx-auto w-full max-w-[640px]" />
        )}
        {mode === "spin" && spin.length > 0 && (
          <SpinSet frames={spin} alt={`${title}, 360° view`} isDemo={isDemo} aspect={1} className="mx-auto w-full max-w-[640px]" />
        )}
        {mode !== "photos" && isDemo ? <p className="sys-plate__caption mt-3">{DEMO_RENDER_CAPTION}</p> : null}

        {/* Desktop: further mounted plates, numbered and grouped in chapters, two to a row. */}
        {plates.length > 1 && (
          <div className="mt-14 hidden lg:block">
            {chapters.map((ch) => (
              <section key={ch.title} aria-label={ch.title} className="mt-12 first:mt-0">
                <h3 className="border-t border-[var(--color-line)] pt-4 text-[length:var(--text-label)] uppercase tracking-[0.12em] text-[var(--color-text-muted)]">{ch.title}</h3>
                <ol className="mt-6 grid list-none grid-cols-2 gap-x-6 gap-y-10 p-0" aria-label={`${ch.title}: plates`}>
                  {ch.items.map(({ p, i }) => (
                    <li key={p.src + i}>
                      <ZoomPlate plate={p} number={i + 1} isDemo={isDemo} onOpen={() => setLightbox(i)} />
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
                <figure key={p.src + i} className="sys-plate w-full shrink-0 snap-center" data-aspect="4:5">
                  <div className="sys-plate__frame">
                    <DemoImage src={p.src} alt={p.alt} loading="lazy" width={800} height={1000} />
                  </div>
                  <figcaption className="sys-plate__caption">
                    <span>{p.caption}</span>
                    {isDemo ? <span>{DEMO_RENDER_CAPTION}</span> : null}
                  </figcaption>
                </figure>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between">
              <Button variant="secondary" onClick={() => scrollTo(index - 1)} disabled={index === 0}>Previous</Button>
              <span aria-live="polite" className="font-[family-name:var(--font-mono)] text-[length:var(--text-caption)]">{index + 1} / {plates.length}</span>
              <Button variant="secondary" onClick={() => scrollTo(index + 1)} disabled={index >= plates.length - 1}>Next</Button>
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
              <Button variant="secondary" onClick={() => setLightbox(null)}>Close</Button>
            </div>
            <DemoImage src={plates[lightbox].src} alt={plates[lightbox].alt} className="min-h-0 flex-1 object-contain" />
            <div className="flex items-center justify-between gap-4">
              <Button variant="secondary" disabled={lightbox === 0} onClick={() => setLightbox(lightbox - 1)}>Previous</Button>
              <p className="text-center text-[length:var(--text-caption)]">{plates[lightbox].caption}</p>
              <Button variant="secondary" disabled={lightbox >= plates.length - 1} onClick={() => setLightbox(lightbox + 1)}>Next</Button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}

/** Opens the 3D tab; set like a TextLink (it is an action, so a button). */
export function Open3DLink() {
  return (
    <button
      type="button"
      className="sys-textlink cursor-pointer border-0 bg-transparent p-0"
      onClick={() => {
        window.dispatchEvent(new Event(OPEN_3D_EVENT));
        document.getElementById("gallery-heading")?.parentElement?.scrollIntoView({ block: "start" });
      }}
    >
      <span className="sys-textlink__label">View in 3D</span>
      <span className="sys-textlink__arrow" aria-hidden="true">→</span>
    </button>
  );
}

/**
 * A gallery image in a 4:5 Plate (RESTRUCTURE_PLAN §3): the whole object on the paper ground, the
 * plate number and caption below, and "Demonstration render" for demonstration images. The image is a
 * button that opens the plate room.
 */
function ZoomPlate({ plate, number, isDemo, priority = false, onOpen }: { plate: GalleryPlate; number: number; isDemo: boolean; priority?: boolean; onOpen: () => void }) {
  return (
    <figure className="sys-plate" data-aspect="4:5">
      <div className="sys-plate__frame">
        <button type="button" className="absolute inset-0 block size-full cursor-zoom-in border-0 bg-transparent p-0" onClick={onOpen} aria-label={`Enlarge plate ${number}: ${plate.alt}`}>
          {/* The first plate is the LCP image: server-rendered, never JS-gated. */}
          <DemoImage
            src={plate.src}
            alt={plate.alt}
            width={1200}
            height={1500}
            className="size-full object-cover"
            {...(priority ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
          />
        </button>
      </div>
      <figcaption className="sys-plate__caption">
        <span className="flex gap-3">
          <span className="font-[family-name:var(--font-mono)]" aria-hidden="true">{String(number).padStart(2, "0")}</span>
          <span>{plate.caption}</span>
        </span>
        {isDemo ? <span>{DEMO_RENDER_CAPTION}</span> : null}
      </figcaption>
    </figure>
  );
}
