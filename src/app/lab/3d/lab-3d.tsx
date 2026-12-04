"use client";

/**
 * The 3D lab (§21.2): a piece-page mock with the three gallery modes (Photographs · View in 3D · 360°)
 * and the greybox room assets, plus a performance readout. Everything shown is demonstration geometry.
 */
import { useCallback, useState, type KeyboardEvent } from "react";
import { DemoBadge, DemoRibbon } from "@/components/ui/demo-badge";
import { use3DCapability } from "@/components/three/capability";
import { PieceViewer3D, type PieceModel3D, type PieceViewerMetrics } from "@/components/three/piece-viewer";
import { SpinSetViewer } from "@/components/three/spin-set";
import { formatDimensions, formatSize } from "@/components/three/shared/format";
import { VENDOR_3D } from "@/components/three/shared/vendor";
import { asset, withBasePath } from "@/lib/asset";
import manifest from "./lab-models.generated.json";

const DEMO_LABEL = "Demo geometry — not an ASTITVA piece";
const lota = manifest.models["demo-lota-display"];
const pieceOnly = manifest.models["demo-lota"];
const room = manifest.models["haveli-alcove-greybox"];
const SPIN_FRAMES = Array.from({ length: 36 }, (_, i) => asset(`/lab/spin/demo-lota/frame-${String(i).padStart(2, "0")}.webp`));
const POSTER = asset("/lab/posters/demo-lota-display.webp");

type Mode = "photographs" | "3d" | "360";
type LabTab = "piece" | "room";

export function Lab3D() {
  const [tab, setTab] = useState<LabTab>("piece");
  return (
    <main className="container-content py-12 lg:py-16" data-light="daylight">
      <header className="grid gap-4 pb-8 hairline-bottom">
        <p className="type-label text-teak">Lab · not indexed · 404 in production</p>
        <h1 className="type-h1 text-ink">3D prototype</h1>
        <p className="type-body-l max-w-[60ch] text-ink">
          model-viewer on a piece-page mock and the greybox Haveli Alcove. All geometry here is procedural: {DEMO_LABEL}.
        </p>
        <DemoRibbon />
      </header>
      <Tabs
        label="Prototype"
        value={tab}
        onChange={setTab}
        items={[
          { value: "piece", label: "Piece page mock" },
          { value: "room", label: "Greybox room" },
        ]}
      />
      <div role="tabpanel" id={`lab-panel-${tab}`} aria-labelledby={`lab-tab-${tab}`} className="pt-10">
        {tab === "piece" ? <PieceMock /> : <RoomPanel />}
      </div>
    </main>
  );
}

/* ---------------------------------------------------------------- tabs */

function Tabs<T extends string>({ label, value, onChange, items, idPrefix = "lab" }: { label: string; value: T; onChange: (v: T) => void; items: { value: T; label: string }[]; idPrefix?: string }) {
  const [focus, setFocus] = useState(value);
  // Manual activation: arrow keys move focus only, so focus alone never starts a download (§4.11).
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = items.findIndex((it) => it.value === focus);
    let next = i;
    if (e.key === "ArrowRight") next = (i + 1) % items.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + items.length) % items.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    else return;
    e.preventDefault();
    const it = items[next];
    if (!it) return;
    setFocus(it.value);
    document.getElementById(`${idPrefix}-tab-${it.value}`)?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className="flex gap-6 hairline-bottom">
      {items.map((it) => (
        <button
          key={it.value}
          id={`${idPrefix}-tab-${it.value}`}
          type="button"
          role="tab"
          aria-selected={value === it.value}
          aria-controls={`${idPrefix}-panel-${it.value}`}
          tabIndex={focus === it.value ? 0 : -1}
          onFocus={() => setFocus(it.value)}
          onKeyDown={onKeyDown}
          onClick={() => onChange(it.value)}
          className={`min-h-11 border-b-2 pb-2 text-[0.9375rem] text-ink ${value === it.value ? "border-wine" : "border-transparent"} focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus`}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------ piece mock */

function PieceMock() {
  const [mode, setMode] = useState<Mode>("photographs");
  const [opened3d, setOpened3d] = useState(false);
  const [arQa, setArQa] = useState(false);
  const [metrics, setMetrics] = useState<PieceViewerMetrics>({ firstFrameMs: null, drag: null });
  const onMetrics = useCallback((m: PieceViewerMetrics) => setMetrics((prev) => ({ firstFrameMs: m.firstFrameMs ?? prev.firstFrameMs, drag: m.drag ?? prev.drag })), []);

  const model: PieceModel3D = {
    src: asset(lota.file),
    arSrc: asset(pieceOnly.file),
    poster: POSTER,
    alt: "Demonstration brass lota on a round teak display stand",
    descriptionId: "lab-piece-description",
    fileSizeBytes: lota.bytes,
    piece: lota.dimensions,
    displayType: "VESSEL",
    isSacred: false,
    label: "representative",
    isDemo: true,
    stand: { topM: lota.stand.topM, diameterM: lota.stand.diameterM, caption: `Shown to scale on a ${Math.round(lota.stand.diameterM * 100)} cm display stand (demonstration geometry)` },
    ar: { androidPassed: arQa, iosPassed: false, placement: "floor" },
    environmentImage: "neutral",
  };

  return (
    <div className="grid gap-12 lg:grid-cols-12 lg:gap-6">
      <section aria-label="Gallery" className="grid content-start gap-4 lg:col-span-7">
        <Tabs
          label="Gallery mode"
          idPrefix="mode"
          value={mode}
          onChange={(m) => {
            setMode(m);
            if (m === "3d") setOpened3d(true);
          }}
          items={[
            { value: "photographs", label: "Photographs" },
            { value: "3d", label: "View in 3D" },
            { value: "360", label: "360°" },
          ]}
        />
        <div role="tabpanel" id={`mode-panel-${mode}`} aria-labelledby={`mode-tab-${mode}`}>
          {mode === "photographs" ? (
            <figure className="m-0 grid gap-3">
              <div className="relative border border-teak bg-paper" style={{ aspectRatio: "4 / 5" }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- lab poster, already a sized WebP */}
                <img src={POSTER} alt="Demonstration brass lota on a round teak display stand, front view" className="absolute inset-0 h-full w-full object-contain" width={960} height={1200} />
                <DemoBadge placement="overlay" className="absolute top-3 right-3" />
              </div>
              <figcaption className="type-caption text-teak">Demonstration render — not an ASTITVA piece. Rendered by the web viewer itself.</figcaption>
            </figure>
          ) : null}
          {/* The 3D island stays mounted after first open so leaving the tab pauses and releases it after 60 s. */}
          {opened3d ? (
            <div hidden={mode !== "3d"}>
              <PieceViewer3D
                model={model}
                active={mode === "3d"}
                fallbackName="the 360° view"
                fallback={<SpinSetViewer frames={SPIN_FRAMES} alt="Demonstration brass lota" eager isDemo caption="Demonstration render — not an ASTITVA piece" />}
                onMetrics={onMetrics}
              />
            </div>
          ) : null}
          {mode === "360" ? <SpinSetViewer frames={SPIN_FRAMES} alt="Demonstration brass lota" eager isDemo caption="Demonstration render — not an ASTITVA piece" /> : null}
        </div>
        <p id="lab-piece-description" className="type-small max-w-[60ch] text-ink">
          Description: a lathe-turned brass water vessel with a ring foot, a round belly, a bead at the shoulder and a rolled, flared lip. Procedural demonstration geometry; it is not a captured piece.
        </p>
      </section>

      <aside aria-label="Piece label" className="grid content-start gap-6 lg:col-span-4 lg:col-start-9">
        <p className="type-label text-teak">Brass and bell-metal · [district], [state]</p>
        <h2 className="type-piece-title text-ink">
          Demonstration brass lota <DemoBadge />
        </h2>
        <p className="type-body-l text-ink">
          <em>by</em> [Maker], [place]
        </p>
        <p className="type-body text-ink">Demonstration piece, not for sale</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 type-small text-ink">
          <dt className="text-teak">Dimensions</dt>
          <dd>{formatDimensions(lota.dimensions)}</dd>
          <dt className="text-teak">3D file</dt>
          <dd>
            {formatSize(lota.bytes)} display · {formatSize(pieceOnly.bytes)} piece only (AR)
          </dd>
          <dt className="text-teak">Triangles</dt>
          <dd>{lota.triangles.toLocaleString("en-IN")} with stand</dd>
        </dl>
        <label className="flex min-h-11 items-center gap-3 type-small text-ink">
          <input type="checkbox" checked={arQa} onChange={(e) => setArQa(e.target.checked)} className="h-5 w-5 accent-wine" />
          Lab only: treat the Android AR test as passed
        </label>
        <PerfReadout metrics={metrics} />
      </aside>
    </div>
  );
}

/* ---------------------------------------------------------- perf readout */

function PerfReadout({ metrics }: { metrics: PieceViewerMetrics }) {
  const cap = use3DCapability();
  const ms = (n: number | null | undefined) => (n === null || n === undefined || Number.isNaN(n) ? "—" : `${n.toFixed(1)} ms`);
  return (
    <section aria-labelledby="perf-heading" className="grid gap-3 border border-stone-line bg-paper p-5">
      <h3 id="perf-heading" className="type-h4 text-ink">
        Performance readout
      </h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 type-small text-ink" aria-live="polite">
        <dt className="text-teak">Capability</dt>
        <dd>{cap.status === "ready" ? `${cap.tier} (${cap.renderTier}), gate ${cap.gate}, DPR ${cap.dpr.toFixed(2)}` : "checking"}</dd>
        <dt className="text-teak">Reasons</dt>
        <dd>{cap.status === "ready" && cap.reasons.length ? cap.reasons.join(", ") : "none"}</dd>
        <dt className="text-teak">Motion</dt>
        <dd>{cap.motion}</dd>
        <dt className="text-teak">First interactive frame</dt>
        <dd>{metrics.firstFrameMs === null ? "open View in 3D" : `${metrics.firstFrameMs} ms from intent`}</dd>
        <dt className="text-teak">Drag frame time</dt>
        <dd>
          {metrics.drag
            ? `p95 ${ms(metrics.drag.p95)} · p50 ${ms(metrics.drag.p50)} · ${metrics.drag.over16} of ${metrics.drag.count} over 16.7 ms`
            : "drag the piece to measure"}
        </dd>
        <dt className="text-teak">Decoders</dt>
        <dd>Self-hosted: three {VENDOR_3D.three}, meshoptimizer {VENDOR_3D.meshoptimizer}</dd>
      </dl>
      <p className="type-caption text-teak">
        Device measurement is pending real hardware (Galaxy A15 class and iPhone 12 over the §5B.19 4G profile). Numbers on this machine are not evidence for those budgets.
      </p>
    </section>
  );
}

/* ------------------------------------------------------------ room panel */

function RoomPanel() {
  return (
    <div className="grid gap-8 lg:grid-cols-12 lg:gap-6">
      <section className="grid content-start gap-4 lg:col-span-7">
        <h2 className="type-h2 text-ink">The Haveli Alcove, greybox</h2>
        <p className="type-body text-ink">
          A {manifest.room.widthM} × {manifest.room.depthM} m baithak seen through a trabeated opening on toda brackets: sandstone dado to 1.0 m, lime plaster above, a dark central dwar,
          ledges at 0.95 m, niches with sills at 1.10 m, a hand-cut jaali on the left wall with a brass diya on its sill, and a low teak chowki. {DEMO_LABEL}.
        </p>
        <p className="type-body text-ink">
          The live room (guided stops, lamp-light and daylight, List view) is built on the Viewing Room route.{" "}
          <a className="link" href={withBasePath("/viewing-room")}>
            Open the Viewing Room
          </a>
        </p>
      </section>
      <aside className="grid content-start gap-3 border border-stone-line bg-paper p-5 lg:col-span-4 lg:col-start-9">
        <h3 className="type-h4 text-ink">Greybox file</h3>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 type-small text-ink">
          <dt className="text-teak">File</dt>
          <dd>
            <a className="link" href={asset(room.file)}>
              {room.file}
            </a>
          </dd>
          <dt className="text-teak">Size</dt>
          <dd>
            {formatSize(room.bytes)} Meshopt ({formatSize(room.uncompressedBytes)} uncompressed)
          </dd>
          <dt className="text-teak">Triangles</dt>
          <dd>{room.triangles.toLocaleString("en-IN")}</dd>
          <dt className="text-teak">Anchors</dt>
          <dd>{manifest.room.anchors.map((a) => a.key).join(", ")}</dd>
        </dl>
      </aside>
    </div>
  );
}
