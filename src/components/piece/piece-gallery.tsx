"use client";

import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { DEMO_RENDER_CAPTION } from "@/components/system/demo";
import { imageSrcSet } from "@/components/system/image-variants";
import { Button } from "@/components/ui/button";
import { DemoImage } from "@/components/ui/demo-image";
import { asset } from "@/lib/asset";
import "./piece.css";

const PieceViewer = dynamic(() => import("@/components/three/piece-viewer").then((m) => m.PieceViewer), {
  ssr: false,
  loading: () => <StageHolder />,
});
const SpinSet = dynamic(() => import("@/components/three/spin-set").then((m) => m.SpinSet), {
  ssr: false,
  loading: () => <StageHolder />,
});

export type GalleryMode = "photos" | "3d" | "spin";

export interface GalleryPlate {
  src: string;
  /** Responsive candidates; omitted, the known smaller variants of `src` (image-variants.ts). */
  srcSet?: string;
  alt: string;
  caption: string;
  /** Chapter this plate opens under (§5B.7): "The piece", "In the hand and in a room", "Marks of the hand". */
  chapter?: string;
}

export interface PieceGalleryProps {
  title: string;
  plates: GalleryPlate[];
  model: { glb: string; poster: string; sizeMB: number } | null;
  spin: string[];
  heightCm: number;
  widthCm: number;
  depthCm: number;
  /** The dimensions are estimates not yet measured on the piece: the 3D view's sizes read "Approx.". */
  dimensionsApprox?: boolean;
  /** Flat works (paintings, textiles) tilt differently in 3D. */
  flat?: boolean;
  isDemo: boolean;
  /** A deity or sacred figure: the 3D view keeps a respectful, level orbit. */
  sacred?: boolean;
  /**
   * Set when the model and 360° frames are an impression built from a photograph: this caption is shown
   * with both views ("3D impression from photograph — not a scan of the piece").
   */
  impressionCaption?: string | null;
  /**
   * The hero split in two aligned layers (the room behind, the piece alone). With them, Plate 1 gets a quiet
   * depth effect under a hovering mouse; the layers load on first hover, never on touch or reduced motion.
   */
  depth?: DepthLayers | null;
}

export interface DepthLayers {
  backdrop: string;
  cutout: string;
}

const MODE_LABEL: Record<GalleryMode, string> = { photos: "Photos", "3d": "3D", spin: "360°" };

/* `sizes` for the gallery's images (piece.css): the stage is 7 of 12 columns from 64rem, the phone strip
   shows one plate with the next peeking, and a chapter of two plates sets them side by side. */
const STAGE_SIZES = "(min-width: 64rem) 58vw, 100vw";
const STRIP_SIZES = "(min-width: 64rem) 58vw, 88vw";
const CHAPTER_PAIR_SIZES = "(min-width: 64rem) 29vw, 88vw";

/**
 * The piece-page gallery (RESTRUCTURE_PLAN §4, §5B.7): tabs above one 4:5 stage. Photos shows Plate 1
 * there; 3D and 360° replace it in the same frame, so nothing below moves. On desktop the further
 * plates follow in chapters, one under another; below 1024 px every plate sits in one strip with the
 * next plate peeking. Each plate opens the plate room.
 */
export function PieceGallery({
  title,
  plates,
  model,
  spin,
  heightCm,
  widthCm,
  depthCm,
  dimensionsApprox = false,
  flat = false,
  isDemo,
  sacred = false,
  impressionCaption = null,
  depth = null,
}: PieceGalleryProps) {
  // Pieces with neither a model nor spin frames show Photos only: no tab list at all.
  const modes: GalleryMode[] = [
    "photos",
    ...(model ? (["3d"] as const) : []),
    ...(spin.length ? (["spin"] as const) : []),
  ];
  const [mode, setMode] = useState<GalleryMode>("photos");

  // A link may open a view directly: /piece/<slug>?view=3d or ?view=360.
  useEffect(() => {
    const view = new URLSearchParams(window.location.search).get("view");
    const wanted: GalleryMode | null = view === "3d" ? "3d" : view === "360" || view === "spin" ? "spin" : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after hydration; the server renders Photos
    if (wanted && modes.includes(wanted)) setMode(wanted);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);
  const [index, setIndex] = useState(0);
  const [room, setRoom] = useState<number | null>(null);
  const stripRef = useRef<HTMLUListElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (room !== null && !d.open) d.showModal();
    if (room === null && d.open) d.close();
  }, [room]);

  // Manual activation: arrow keys move focus only, so focus never starts a download (§5B.7).
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    tabRefs.current[(i + dir + modes.length) % modes.length]?.focus();
  };

  const scrollTo = useCallback(
    (i: number) => {
      const strip = stripRef.current;
      const first = strip?.children[0] as HTMLElement | undefined;
      const n = Math.max(0, Math.min(plates.length - 1, i));
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (strip && first)
        strip.scrollTo({
          left: n * (first.getBoundingClientRect().width + 12),
          behavior: reduce ? "auto" : "smooth",
        });
      setIndex(n);
    },
    [plates.length],
  );

  const onStripScroll = () => {
    const strip = stripRef.current;
    const first = strip?.children[0] as HTMLElement | undefined;
    if (!strip || !first) return;
    const step = first.getBoundingClientRect().width + 12;
    setIndex(Math.max(0, Math.min(plates.length - 1, Math.round(strip.scrollLeft / Math.max(1, step)))));
  };

  const onRoomKey = (e: KeyboardEvent<HTMLDialogElement>) => {
    if (room === null) return;
    if (e.key === "ArrowRight" && room < plates.length - 1) setRoom(room + 1);
    if (e.key === "ArrowLeft" && room > 0) setRoom(room - 1);
  };

  const hero = plates[0];
  const chapters: Array<{ title: string; items: Array<{ p: GalleryPlate; i: number }> }> = [];
  plates.slice(1).forEach((p, k) => {
    const name = p.chapter ?? chapters.at(-1)?.title ?? "Further plates";
    const last = chapters.at(-1);
    if (last && last.title === name) last.items.push({ p, i: k + 1 });
    else chapters.push({ title: name, items: [{ p, i: k + 1 }] });
  });

  const roomPlate = room === null ? null : plates[room];

  return (
    <section aria-labelledby="gallery-heading" className="pc-gallery">
      <h2 id="gallery-heading" className="sr-only">
        Gallery
      </h2>

      {modes.length > 1 && (
        <div role="tablist" aria-label="How to see the piece" className="pc-tabs">
          {modes.map((m, i) => (
            <button
              key={m}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${m}`}
              className="pc-tab"
              aria-selected={mode === m}
              aria-controls="gallery-panel"
              tabIndex={mode === m ? 0 : -1}
              onKeyDown={(e) => onTabKey(e, i)}
              onClick={() => setMode(m)}
            >
              {MODE_LABEL[m]}
            </button>
          ))}
        </div>
      )}

      <div
        id="gallery-panel"
        role={modes.length > 1 ? "tabpanel" : undefined}
        aria-labelledby={modes.length > 1 ? `tab-${mode}` : undefined}
      >
        {mode === "photos" && hero ? (
          <>
            {/* Desktop: Plate 1 on the stage. Below 1024 px the strip carries every plate. */}
            <div className="pc-stage pc-hero--desktop">
              <ZoomPlate
                plate={hero}
                number={1}
                isDemo={isDemo}
                sizes={STAGE_SIZES}
                priority
                depth={depth}
                onOpen={() => setRoom(0)}
              />
            </div>

            <div className="pc-strip-wrap">
              <ul ref={stripRef} onScroll={onStripScroll} className="pc-strip" aria-label="Photographs">
                {plates.map((p, i) => (
                  <li key={p.src + i} className="pc-strip__slide">
                    <ZoomPlate
                      plate={p}
                      number={i + 1}
                      isDemo={isDemo}
                      sizes={STRIP_SIZES}
                      priority={i === 0}
                      depth={i === 0 ? depth : null}
                      onOpen={() => setRoom(i)}
                    />
                  </li>
                ))}
              </ul>
              {plates.length > 1 ? (
                <div className="pc-strip__nav">
                  <p className="pc-counter" aria-live="polite">
                    <span className="sr-only">Photograph </span>
                    {index + 1} / {plates.length}
                  </p>
                  <div className="pc-arrows">
                    <button
                      type="button"
                      className="pc-arrow"
                      onClick={() => scrollTo(index - 1)}
                      disabled={index === 0}
                      aria-label="Previous photograph"
                    >
                      <Chevron dir="left" />
                    </button>
                    <button
                      type="button"
                      className="pc-arrow"
                      onClick={() => scrollTo(index + 1)}
                      disabled={index >= plates.length - 1}
                      aria-label="Next photograph"
                    >
                      <Chevron dir="right" />
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </>
        ) : null}

        {mode === "3d" && model ? (
          <div className="pc-stage">
            <PieceViewer
              glb={model.glb}
              poster={model.poster}
              alt={title}
              sizeMB={model.sizeMB}
              heightCm={heightCm}
              widthCm={widthCm}
              depthCm={depthCm}
              dimensionsApprox={dimensionsApprox}
              displayType={flat ? "FLAT" : "VESSEL"}
              isSacred={sacred}
              {...(impressionCaption ? { label: "impression" as const } : {})}
              isDemo={isDemo}
              aspect={0.8}
            />
          </div>
        ) : null}

        {mode === "spin" && spin.length > 0 ? (
          <div className="pc-stage">
            <SpinSet
              frames={spin}
              alt={title}
              isDemo={isDemo}
              aspect={0.8}
              eager
              {...(impressionCaption ? { caption: impressionCaption, frameNoun: "views" } : {})}
            />
          </div>
        ) : null}

        {/* Desktop: the further plates in chapters, one under another, in every mode. */}
        {chapters.length > 0 ? (
          <div className="pc-chapters">
            {chapters.map((ch) => (
              <section
                key={ch.title}
                aria-label={ch.title}
                className="pc-chapter"
                data-wide={ch.items.length > 1 ? "" : undefined}
              >
                <h3 className="pc-chapter__title type-label">{ch.title}</h3>
                <ol className="pc-chapter__plates">
                  {ch.items.map(({ p, i }) => (
                    <li key={p.src + i} className="pc-stage">
                      <ZoomPlate
                        plate={p}
                        number={i + 1}
                        isDemo={isDemo}
                        sizes={ch.items.length > 1 ? CHAPTER_PAIR_SIZES : STAGE_SIZES}
                        onOpen={() => setRoom(i)}
                      />
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        ) : null}
      </div>

      <dialog
        ref={dialogRef}
        className="pc-room"
        aria-label="Plate room"
        onClose={() => setRoom(null)}
        onKeyDown={onRoomKey}
      >
        {roomPlate && room !== null ? (
          <div className="pc-room__inner">
            <div className="pc-room__head">
              <p className="pc-counter">
                {room + 1} / {plates.length}
              </p>
              <Button variant="secondary" onClick={() => setRoom(null)}>
                Close
              </Button>
            </div>
            <DemoImage src={roomPlate.src} alt={roomPlate.alt} className="pc-room__img" />
            <div className="pc-room__foot">
              <button
                type="button"
                className="pc-arrow"
                disabled={room === 0}
                onClick={() => setRoom(room - 1)}
                aria-label="Previous plate"
              >
                <Chevron dir="left" />
              </button>
              <p className="pc-room__caption type-caption">{roomPlate.caption}</p>
              <button
                type="button"
                className="pc-arrow"
                disabled={room >= plates.length - 1}
                onClick={() => setRoom(room + 1)}
                aria-label="Next plate"
              >
                <Chevron dir="right" />
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </section>
  );
}

/** Keeps the 4:5 frame while the 3D or 360° chunk loads (no layout shift). */
function StageHolder() {
  return (
    <div className="sys-plate">
      <div className="sys-plate__frame" />
    </div>
  );
}

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} aria-hidden="true">
      <path
        d={dir === "left" ? "M10 3 5 8l5 5" : "M6 3l5 5-5 5"}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
      />
    </svg>
  );
}

/**
 * A gallery image in a 4:5 Plate (RESTRUCTURE_PLAN §3): the whole object, contained, on the paper
 * ground; the plate number and caption below; "Demonstration render" for demonstration images. The
 * image is a button that opens the plate room.
 */
function ZoomPlate({
  plate,
  number,
  isDemo,
  sizes,
  priority = false,
  depth = null,
  onOpen,
}: {
  plate: GalleryPlate;
  number: number;
  isDemo: boolean;
  /** `sizes` for the image's srcSet (only used when smaller variants exist). */
  sizes: string;
  priority?: boolean;
  depth?: DepthLayers | null;
  onOpen: () => void;
}) {
  const motion = useDepthMotion();
  const layers = depth && motion ? depth : null;
  // The two layers are fetched only once a mouse first rests on the plate, and the effect starts only
  // once both have loaded, so phones and touch screens never download them.
  const [armed, setArmed] = useState(false);
  const loadedLayers = useRef(0);
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const candidates = plate.srcSet ?? imageSrcSet(plate.src);

  const onEnter = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (layers && e.pointerType === "mouse") setArmed(true);
  };

  // The pointer's place over the plate, -1…1 each way, written straight to CSS variables (no re-render).
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!layers || e.pointerType !== "mouse") return;
    if (!armed) setArmed(true);
    if (loadedLayers.current < 2) return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const dx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    const dy = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      el.style.setProperty("--pc-dx", dx.toFixed(3));
      el.style.setProperty("--pc-dy", dy.toFixed(3));
      el.dataset["depth"] = "on";
    });
  };
  const onLeave = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    cancelAnimationFrame(raf.current);
    el.style.setProperty("--pc-dx", "0");
    el.style.setProperty("--pc-dy", "0");
    delete el.dataset["depth"];
  };

  return (
    <figure className="sys-plate" data-aspect="4:5">
      <div
        className={layers ? "sys-plate__frame pc-depth" : "sys-plate__frame"}
        {...(layers ? { onPointerEnter: onEnter, onPointerMove: onMove, onPointerLeave: onLeave } : {})}
      >
        <button
          type="button"
          className="pc-zoom"
          onClick={onOpen}
          aria-label={`Enlarge plate ${number}: ${plate.alt}`}
        >
          {/* The first plate is the LCP image: server-rendered, never JS-gated. */}
          <DemoImage
            src={plate.src}
            alt={plate.alt}
            width={1200}
            height={1500}
            draggable={false}
            decoding="async"
            {...(candidates ? { srcSet: candidates, sizes } : {})}
            {...(priority ? { fetchPriority: "high" as const } : { loading: "lazy" as const })}
          />
          {layers && armed ? (
            // Decorative: the same photograph in two layers; the plate's own image carries the alt text.
            <span className="pc-depth__layers" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element -- static export, no image optimiser */}
              <img
                className="pc-depth__back"
                src={asset(layers.backdrop)}
                alt=""
                width={1200}
                height={1500}
                decoding="async"
                onLoad={() => (loadedLayers.current += 1)}
                draggable={false}
              />
              {/* eslint-disable-next-line @next/next/no-img-element -- static export, no image optimiser */}
              <img
                className="pc-depth__fore"
                src={asset(layers.cutout)}
                alt=""
                width={1200}
                height={1500}
                decoding="async"
                onLoad={() => (loadedLayers.current += 1)}
                draggable={false}
              />
            </span>
          ) : null}
        </button>
      </div>
      <figcaption className="sys-plate__caption">
        <span className="pc-plate-caption">
          <span className="pc-plate-number" aria-hidden="true">
            {String(number).padStart(2, "0")}
          </span>
          <span>
            {plate.caption}
            {isDemo ? <span className="block">{DEMO_RENDER_CAPTION}</span> : null}
          </span>
        </span>
      </figcaption>
    </figure>
  );
}

/* ---------- the depth effect's gate: a hover-capable fine pointer, and motion allowed ---------- */

const DEPTH_QUERY = "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

function subscribeDepth(onChange: () => void): () => void {
  const mq = window.matchMedia(DEPTH_QUERY);
  mq.addEventListener("change", onChange);
  // the house Calm preference flips html[data-motion]
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  return () => {
    mq.removeEventListener("change", onChange);
    mo.disconnect();
  };
}

const depthSnapshot = () =>
  window.matchMedia(DEPTH_QUERY).matches && document.documentElement.dataset["motion"] !== "reduced";

/** False on the server and until hydration, so the server-rendered hero is always the plain image. */
function useDepthMotion(): boolean {
  return useSyncExternalStore(subscribeDepth, depthSnapshot, () => false);
}
