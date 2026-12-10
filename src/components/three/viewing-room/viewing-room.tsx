"use client";

/**
 * The Viewing Room experience island (§3.28, §3.28.1, §5A.2.1, §5B.8).
 * Threshold "Enter" → Lamp-down → the room: guided stops, index rail, Previous / Next, Details panel,
 * See in daylight, Hide labels, keyboard (only while the room region has focus), aria-live, the once-per-
 * browser 12° invitation turn, and every fallback (no WebGL 2, constrained device, load failure, lost context).
 *
 * Chrome is a solid frame (§5B.8 "a solid frame, no glass"): a 64 px top bar on --wine-deep, the live
 * scene in the free rectangle, the label rail below it and the Details panel beside it on --wine. No text
 * ever sits on the moving scene. The stage is portalled to <body> so it covers the site header.
 */
import dynamic from "next/dynamic";
import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { buttonClasses } from "@/components/ui/button";
import { withBasePath } from "@/lib/asset";
import type { RoomStop } from "./hang";
import { IMPRESSION_CAPTION, IMPRESSION_TURN } from "./impression";
import {
  gpuDetails,
  reprobeRoomCapability,
  setRoomLite,
  setRoomSafe,
  usePrefersCalm,
  useRoomCapability,
} from "./room-capability";
import type { ViewState } from "./room-scene";
import "./viewing-room.css";

const RoomScene = dynamic(() => import("./room-scene"), { ssr: false });

const STEP = Math.PI / 12; // 15°
const RAKE = (25 * Math.PI) / 180;
const INVITE_KEY = "astitva.vr.invited";
const THEME_ROOM = "#22101A";

type Phase = "threshold" | "lampdown" | "room";

const noopSubscribe = () => () => undefined;
/** The page's own query string at load, for the ?piece= deep link; null on the server and while hydrating. */
const searchSnapshot = () => window.location.search;
const mountedSnapshot = () => true;
/** The house's primary button (gold fill, burgundy label: src/styles/components.css .btn-primary). */
const PRIMARY = buttonClasses({ variant: "primary", className: "vr-btn" });

class SceneBoundary extends Component<
  { onError: (error: unknown) => void; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: unknown) {
    this.props.onError(error);
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

export interface ViewingRoomProps {
  stops: RoomStop[];
  makers: { slug: string; label: string }[];
  totalMB: number;
  /** The establishing still shown while the live room prepares (same view, server-rendered on the threshold). */
  poster?: { wide: string; tall: string };
}

const clampImpression = (t: number) => Math.max(-IMPRESSION_TURN, Math.min(IMPRESSION_TURN, t));

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/* ----- small line icons, 20 px, currentColor ----- */

function Icon({ d, label }: { d: string; label?: string }) {
  return (
    <svg
      className="vr-icon"
      viewBox="0 0 20 20"
      width="20"
      height="20"
      aria-hidden={label ? undefined : true}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}
const ICON = {
  turnLeft: "M7 6.5H4.5V4M4.8 6.3A6 6 0 1 1 4 10.5",
  turnRight: "M13 6.5h2.5V4M15.2 6.3A6 6 0 1 0 16 10.5",
  zoomIn: "M9 4.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM12.3 12.3 16 16M9 7v4M7 9h4",
  zoomOut: "M9 4.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM12.3 12.3 16 16M7 9h4",
  reset: "M4.5 10a5.5 5.5 0 1 0 1.6-3.9M4.5 4v2.6h2.6",
  sun: "M10 6.8a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4zM10 2.5v1.6M10 15.9v1.6M2.5 10h1.6M15.9 10h1.6M4.7 4.7l1.1 1.1M14.2 14.2l1.1 1.1M4.7 15.3l1.1-1.1M14.2 5.8l1.1-1.1",
  prev: "M12 4.5 6.5 10l5.5 5.5",
  next: "M8 4.5l5.5 5.5L8 15.5",
};

export function ViewingRoom({ stops, makers, totalMB, poster }: ViewingRoomProps) {
  const n = stops.length;
  const capability = useRoomCapability();
  const calm = usePrefersCalm();
  const mounted = useSyncExternalStore(noopSubscribe, mountedSnapshot, () => false);
  const [optedIn, setOptedIn] = useState(false);
  const [phase, setPhase] = useState<Phase>("threshold");
  const [view, setView] = useState<ViewState>({
    stop: 0,
    turn: 0,
    pitch: 0,
    zoom: 1,
    glance: 0,
    daylight: false,
  });
  const [turns, setTurns] = useState<number[]>(() => stops.map(() => 0));
  const [panel, setPanel] = useState(false);
  const [labels, setLabels] = useState(true);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [story, setStory] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [progress, setProgress] = useState({ active: true, progress: 0 });
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [sceneKey, setSceneKey] = useState(0);
  // A GPU reset is usually transient: rebuild the room once automatically, and ask the visitor only if it happens again.
  const autoRestores = useRef(0);
  const [lossInfo, setLossInfo] = useState<string | null>(null);
  const handleContextLost = useCallback(() => {
    autoRestores.current += 1;
    // 1st reset: lite room. 2nd reset: safe room (basic shaders only). 3rd: pause and show what the browser reports.
    if (autoRestores.current <= 2) {
      setRoomLite(true);
      if (autoRestores.current === 2) setRoomSafe(true);
      setReady(false);
      setSceneKey((k) => k + 1);
      return;
    }
    setLossInfo(
      `${gpuDetails()} · resets ${autoRestores.current} · ${navigator.userAgent.replace(/^Mozilla\/5.0 /, "")}`,
    );
    setContextLost(true);
  }, []);
  const [dissolve, setDissolve] = useState({ on: false, ms: 120 });
  const [copied, setCopied] = useState(false);
  const regionRef = useRef<HTMLDivElement>(null);
  const enterRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);
  const [visited, setVisited] = useState(false);

  // ?piece= deep link. The URL is read from the browser (never from searchParams, so the page stays fully
  // static); a link to a piece no longer hung is reported on the threshold, and a good one is applied when
  // the visitor enters the room (an event, so nothing is set while rendering).
  const initialSearch = useSyncExternalStore(noopSubscribe, searchSnapshot, () => null);
  const deepLink = (() => {
    if (initialSearch === null) return null;
    const params = new URLSearchParams(initialSearch);
    const slug = params.get("piece");
    if (!slug) return null;
    const i = stops.findIndex((s) => s.slug === slug);
    const turnDeg = Number(params.get("turn") ?? "0");
    const turn = Number.isFinite(turnDeg) ? (Math.round(turnDeg / 15) * 15 * Math.PI) / 180 : 0;
    return { i, turn };
  })();
  const deepLinkUsed = useRef(false);
  const [missingDismissed, setMissingDismissed] = useState(false);
  const notice =
    deepLink && deepLink.i < 0 && !missingDismissed ? "That piece is no longer in the room." : null;

  const current = view.stop >= 1 && view.stop <= n ? stops[view.stop - 1] : undefined;
  /** Flat works and cut-out standees never turn: the turn controls move the lamp instead. */
  const fixed = !!current && (current.flat || current.standee);
  const isClosing = view.stop === n + 1;

  /* ----- stop changes ----- */

  const go = useCallback(
    (stop: number) => {
      const s = Math.max(0, Math.min(n + 1, stop));
      // Calm: every move is a 120 ms dissolve. Jumps of three or more stops: a 400 ms dissolve (§5B.8).
      const jump = Math.abs(s - view.stop) >= 3;
      if (s !== view.stop && (calm || jump)) {
        const ms = calm ? 120 : 400;
        setDissolve({ on: true, ms });
        window.setTimeout(() => setDissolve({ on: false, ms }), 40);
      }
      setView((v) => ({ ...v, stop: s, pitch: 0, zoom: 1, glance: 0 }));
      setStory(false);
      if (s >= 1 && s <= n) {
        const st = stops[s - 1];
        setVisited(true);
        if (st) setAnnounce(`Piece ${s} of ${n}. ${st.title}, by ${st.makerLabel}, ${st.anchor.place}.`);
      } else if (s === 0) {
        setAnnounce("The room. Choose a piece, then drag to turn it.");
      } else {
        setAnnounce("You have seen the room.");
      }
      const url = new URL(window.location.href);
      const stopSlug = s >= 1 && s <= n ? stops[s - 1]?.slug : undefined;
      if (stopSlug) url.searchParams.set("piece", stopSlug);
      else url.searchParams.delete("piece");
      url.searchParams.delete("turn");
      window.history.replaceState(window.history.state, "", url);
    },
    [n, stops, calm, view.stop],
  );

  const turnBy = useCallback(
    (delta: number) => {
      if (view.stop < 1 || view.stop > n) {
        if (view.stop === 0)
          setView((v) => ({ ...v, glance: Math.max(-0.14, Math.min(0.14, v.glance + delta * 0.3)) }));
        return;
      }
      const stop = stops[view.stop - 1];
      const flat = stop?.flat || stop?.standee;
      // flat works and cut-out standees never turn: the same input rakes the lamp across them, within ±25°;
      // an impression (relief-like, from one photograph) turns only within ±35° of its front
      setTurns((ts) =>
        ts.map((t, i) =>
          i === view.stop - 1
            ? flat
              ? Math.max(-RAKE, Math.min(RAKE, t + delta * 0.6))
              : stop?.impression
                ? clampImpression(t + delta)
                : t + delta
            : t,
        ),
      );
    },
    [view.stop, n, stops],
  );

  const zoomBy = (d: number) => setView((v) => ({ ...v, zoom: Math.max(0.6, Math.min(1, v.zoom + d)) }));
  const tiltBy = (d: number) =>
    setView((v) => ({ ...v, pitch: Math.max(-0.14, Math.min(0.14, v.pitch + d)) }));
  const reset = () => {
    setView((v) => ({ ...v, pitch: 0, zoom: 1, glance: 0 }));
    if (current) setTurns((ts) => ts.map((t, i) => (i === view.stop - 1 ? 0 : t)));
  };
  const toggleDaylight = () => setView((v) => ({ ...v, daylight: !v.daylight }));

  /* ----- first-visit invitation turn: 12°, once per browser, never under Calm ----- */

  const onArrive = useCallback(() => {
    if (calm || view.stop < 1 || view.stop > n || stops[view.stop - 1]?.flat || stops[view.stop - 1]?.standee)
      return;
    const st = storage();
    if (st?.getItem(INVITE_KEY)) return;
    st?.setItem(INVITE_KEY, "1");
    const i = view.stop - 1;
    const deg12 = (12 * Math.PI) / 180;
    setTurns((ts) => ts.map((t, k) => (k === i ? t + deg12 : t)));
    window.setTimeout(() => setTurns((ts) => ts.map((t, k) => (k === i ? t - deg12 : t))), 900);
  }, [calm, view.stop, n, stops]);

  /* ----- enter / leave: Lamp-down through flat --wine-deep (280 ms), then the room ----- */

  const enter = () => {
    if (!deepLinkUsed.current) {
      deepLinkUsed.current = true;
      const link = deepLink;
      if (link && link.i >= 0) {
        const t = stops[link.i]?.impression ? clampImpression(link.turn) : link.turn;
        setTurns((ts) => ts.map((v, k) => (k === link.i ? t : v)));
        setView((v) => ({ ...v, stop: link.i + 1 }));
      }
    }
    setReady(false);
    setPhase("lampdown");
    setAnnounce("Loading the Viewing Room");
    window.setTimeout(() => setPhase("room"), calm ? 0 : 280);
  };

  useEffect(() => {
    if (phase === "threshold") return;
    const root = document.documentElement;
    root.style.overflow = "hidden";
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const before = meta?.content;
    if (meta) meta.content = THEME_ROOM;
    if (phase === "room") regionRef.current?.focus();
    return () => {
      root.style.overflow = "";
      if (meta && before !== undefined) meta.content = before;
    };
  }, [phase]);

  const close = () => {
    setPhase("threshold");
    setPanel(false);
    setControlsOpen(false);
    requestAnimationFrame(() => enterRef.current?.focus());
  };

  const toList = () => {
    setPhase("threshold");
    setPanel(false);
    requestAnimationFrame(() => {
      const el = document.getElementById("room-sheet");
      el?.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
      el?.focus({ preventScroll: true });
    });
  };

  const fail = useCallback((why: string) => {
    setFailed(why);
    setPhase("threshold");
    setAnnounce(why);
    requestAnimationFrame(() => document.getElementById("room-sheet")?.scrollIntoView());
  }, []);

  // A scene error is retried once in safe mode (basic shaders); a second error is reported with its reason.
  const sceneErrors = useRef(0);
  const handleSceneError = useCallback(
    (error: unknown) => {
      sceneErrors.current += 1;
      const reason = error instanceof Error ? error.message : String(error);
      console.error("Viewing Room scene error", error);
      if (sceneErrors.current === 1) {
        setRoomLite(true);
        setRoomSafe(true);
        setReady(false);
        setSceneKey((k) => k + 1);
        return;
      }
      if (/creating WebGL context/i.test(reason)) {
        fail(
          "Chrome on this computer is not allowing 3D right now, so here are the same pieces. To see the room in 3D: close every Chrome window and reopen it; turn on “Use graphics acceleration when available” in Settings → System; or open this page in Microsoft Edge.",
        );
        return;
      }
      fail(
        `The 3D room could not load on this device — here are the same pieces. (Reason: ${reason.slice(0, 180)})`,
      );
    },
    [fail],
  );

  // a stuck load falls back rather than spinning (no retry loop)
  useEffect(() => {
    if (phase !== "room" || ready || progress.active) return;
    // Only give up when nothing is still downloading and the room has not drawn for 45 s.
    const t = window.setTimeout(
      () =>
        fail(
          "The 3D room took too long to load on this device — here are the same pieces. (Reason: timed out)",
        ),
      45000,
    );
    return () => window.clearTimeout(t);
  }, [phase, ready, fail, progress.active]);

  const onReady = useCallback(() => {
    setReady(true);
    setAnnounce("The room is ready. Choose a piece, then drag to turn it.");
  }, []);

  /* ----- keyboard (only while the room region has focus, WCAG 2.1.4) ----- */

  const onKeyDown = (e: React.KeyboardEvent) => {
    const tag = (e.target as HTMLElement).tagName;
    if (e.key === "Escape") {
      if (panel) setPanel(false);
      else if (controlsOpen) setControlsOpen(false);
      else if (moreOpen) setMoreOpen(false);
      else return;
      e.preventDefault();
      return;
    }
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    const map: Record<string, () => void> = {
      ArrowLeft: () => turnBy(-STEP),
      ArrowRight: () => turnBy(STEP),
      ArrowUp: () => tiltBy(0.05),
      ArrowDown: () => tiltBy(-0.05),
      "+": () => zoomBy(-0.1),
      "=": () => zoomBy(-0.1),
      "-": () => zoomBy(0.1),
      r: reset,
      R: reset,
    };
    const fn = map[e.key];
    if (fn && (e.target === regionRef.current || tag === "CANVAS")) {
      e.preventDefault();
      fn();
    }
  };

  /* ----- drag: turns the piece (the room stays still), or a glance at the establishing view ----- */

  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.x = e.clientX;
    d.y = e.clientY;
    turnBy(dx * 0.008);
    if (current && !current.flat && !current.standee) tiltBy(dy * 0.002);
  };
  const onPointerUp = () => {
    drag.current = null;
    if (view.stop === 0) setView((v) => ({ ...v, glance: 0 })); // eases back to centre
  };

  const copyLink = async (slug?: string) => {
    const url = new URL(window.location.origin + withBasePath("/viewing-room"));
    if (slug) url.searchParams.set("piece", slug);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      setAnnounce("Link copied");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setAnnounce(url.toString());
    }
  };

  const canvasLabel = `The Viewing Room, 3D view of ${n} pieces`;
  const overline = `The Haveli Alcove · ${n} pieces by ${makers.length} makers`;
  const loadedMB = Math.min(totalMB, Math.round(((totalMB * progress.progress) / 100) * 10) / 10);
  const pad = (i: number) => String(i).padStart(2, "0");

  /* ----- threshold controls (rendered into the lamp-light band) ----- */

  const threshold = (
    <div className="vr-launch">
      {capability === "none" ? (
        <div className="vr-launch-row">
          <p className="vr-notice" role="status">
            3D is switched off in this browser right now, so the room is shown as a list. If the room paused
            earlier, Chrome may have turned 3D off for this site: close every Chrome window, reopen it and
            come back. Also check that &ldquo;Use graphics acceleration when available&rdquo; is on in
            Chrome&apos;s Settings → System.
          </p>
          <button type="button" className={PRIMARY} onClick={() => reprobeRoomCapability()}>
            Try 3D again
          </button>
        </div>
      ) : capability === "constrained" && !optedIn ? (
        <div className="vr-launch-row">
          <p className="vr-notice">To save data, the room is shown as a list first.</p>
          <button type="button" className={PRIMARY} onClick={() => setOptedIn(true)}>
            Load the 3D room ({totalMB} MB)
          </button>
        </div>
      ) : (
        <div className="vr-launch-row">
          <button
            ref={enterRef}
            type="button"
            className={PRIMARY}
            onClick={enter}
            disabled={capability === "unknown"}
            aria-describedby="vr-how"
          >
            {visited
              ? `Return to the Viewing Room, piece ${Math.max(1, Math.min(n, view.stop))} of ${n}`
              : "Enter the room"}
          </button>
          <a className="vr-link" href="#room-sheet">
            View as list
          </a>
        </div>
      )}
      {failed ? (
        <p className="vr-notice" role="alert">
          {failed}
        </p>
      ) : null}
      {notice && phase === "threshold" ? <p className="vr-notice">{notice}</p> : null}
      <p id="vr-how" className="vr-how">
        {totalMB} MB · Choose a piece, then drag to turn it.
      </p>
    </div>
  );

  if (phase === "threshold" || !mounted) {
    return (
      <>
        {threshold}
        <p className="sr-only" aria-live="polite">
          {announce}
        </p>
      </>
    );
  }

  const seat = current
    ? current.anchor.seat
    : isClosing
      ? "The room, from the outer hall"
      : "Seen seated, from the outer hall";

  const stage = (
    <div
      className="vr-stage"
      data-light="lamp"
      data-phase={phase}
      data-ready={ready ? "yes" : "no"}
      data-labels={labels ? "on" : "off"}
      data-panel={(panel && current) || controlsOpen ? "open" : "closed"}
      role="dialog"
      aria-modal="true"
      aria-labelledby="vr-dialog-title"
    >
      <div className="vr-lampdown" aria-hidden="true" />

      {/* top bar replaces the site header (§4.3.1): wordmark (not a link), title, List view, Controls, Hide labels, Close */}
      <header className="vr-top">
        <span className="vr-wordmark" aria-hidden="true">
          ASTITVA
        </span>
        <p className="vr-title">
          <span id="vr-dialog-title" className="vr-title-main">
            The Viewing Room
          </span>
          <span className="vr-overline">{overline}</span>
        </p>
        <nav className="vr-top-actions" aria-label="Viewing Room">
          {/* On a phone the chip reads "List" so the title fits; its name stays "View as list". */}
          <button type="button" className="vr-chip vr-chip-quiet" aria-label="View as list" onClick={toList}>
            <span className="vr-chip-long" aria-hidden="true">
              View as list
            </span>
            <span className="vr-chip-short" aria-hidden="true">
              List
            </span>
          </button>
          <button
            type="button"
            className="vr-chip vr-chip-quiet vr-desk"
            aria-expanded={controlsOpen}
            onClick={() => {
              setControlsOpen((o) => !o);
              setPanel(false);
            }}
          >
            Controls
          </button>
          <button
            type="button"
            className="vr-chip vr-chip-quiet vr-desk"
            aria-pressed={!labels}
            onClick={() => setLabels((l) => !l)}
          >
            {labels ? "Hide labels" : "Show labels"}
          </button>
          <button
            type="button"
            className="vr-chip vr-chip-quiet vr-mobile"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((o) => !o)}
          >
            More
          </button>
          <button type="button" className="vr-chip vr-close" onClick={close}>
            Close
          </button>
        </nav>
        {moreOpen ? (
          <div className="vr-more">
            <button
              type="button"
              className="vr-chip"
              onClick={() => {
                setControlsOpen(true);
                setPanel(false);
                setMoreOpen(false);
              }}
            >
              Controls
            </button>
            <button
              type="button"
              className="vr-chip"
              aria-pressed={!labels}
              onClick={() => setLabels((l) => !l)}
            >
              {labels ? "Hide labels" : "Show labels"}
            </button>
          </div>
        ) : null}
      </header>

      {/* the free rectangle: only the scene, never text */}
      {/* A custom keyboard surface (arrows turn, +/- zoom, R resets): ARIA "application" is the right
          role, but jsx-a11y does not count it as interactive, so these two checks are off for it alone. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- role="application" (see above) */}
      <div
        ref={regionRef}
        className="vr-region"
        role="application"
        aria-roledescription="3D room"
        aria-label="The Viewing Room. Arrow keys turn the piece, plus and minus zoom, R resets."
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- role="application" (see above)
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {poster ? (
          <picture className="vr-still">
            <source media="(max-aspect-ratio: 1/1)" srcSet={poster.tall} />
            <img src={poster.wide} alt="" decoding="async" />
          </picture>
        ) : null}
        {phase === "room" && !contextLost ? (
          <div className="vr-canvas">
            <SceneBoundary key={sceneKey} onError={handleSceneError}>
              <RoomScene
                stops={stops}
                view={view}
                turns={turns}
                calm={calm}
                label={canvasLabel}
                onSelect={go}
                onArrive={onArrive}
                onProgress={setProgress}
                onContextLost={handleContextLost}
                onReady={onReady}
              />
            </SceneBoundary>
          </div>
        ) : null}
        {contextLost ? (
          <div className="vr-lost">
            <p>This device&apos;s graphics needed a moment. The room has paused.</p>
            {lossInfo ? (
              <p className="vr-lost__details">
                For support: {lossInfo}{" "}
                <button
                  type="button"
                  className="vr-chip"
                  onClick={() => void navigator.clipboard?.writeText(lossInfo)}
                >
                  Copy details
                </button>
              </p>
            ) : null}
            <div className="vr-launch-row">
              <button
                type="button"
                className={PRIMARY}
                onClick={() => {
                  setRoomLite(true);
                  setRoomSafe(true);
                  setContextLost(false);
                  setReady(false);
                  setSceneKey((k) => k + 1);
                }}
              >
                Restore the room
              </button>
              <button type="button" className="vr-chip" onClick={toList}>
                Continue in list view
              </button>
            </div>
          </div>
        ) : null}
        <div
          className="vr-dissolve"
          data-on={dissolve.on ? "on" : "off"}
          style={{ transitionDuration: dissolve.on ? "0ms" : `${dissolve.ms}ms` }}
          aria-hidden="true"
        />
        {phase === "room" && !ready && !contextLost ? (
          <div className="vr-progress" role="status">
            <span className="vr-progress-text">
              {progress.progress < 92
                ? `Preparing the room — ${loadedMB} of ${totalMB} MB`
                : "Setting the light"}
            </span>
            <span className="vr-progress-track">
              <span
                className="vr-progress-line"
                style={{ transform: `scaleX(${Math.max(0.04, progress.progress / 100)})` }}
              />
            </span>
          </div>
        ) : null}
      </div>

      {/* label rail: caption and handling, then the index and the way on */}
      <div className="vr-rail">
        <div className="vr-caption" aria-hidden={!labels}>
          <p className="vr-seat">{seat}</p>
          {current ? (
            <>
              <h2 className="vr-cap-title">{current.title}</h2>
              <p className="vr-cap-meta">
                <span>by {current.makerLabel}</span>
                <span aria-hidden="true"> · </span>
                <span>{current.craftName}</span>
                <span aria-hidden="true"> · </span>
                <span className="vr-cap-h">
                  {current.dimensionsApprox ? "Approx. " : ""}H {current.heightCm} cm
                </span>
              </p>
              {current.impression ? <p className="vr-cap-impression">{IMPRESSION_CAPTION}</p> : null}
              <p className="vr-cap-note">
                {view.daylight
                  ? "Shown in daylight, close to true colour."
                  : "Shown in lamp-light. See in daylight for truer colour."}
              </p>
            </>
          ) : isClosing ? (
            <>
              <h2 className="vr-cap-title">You have seen the room</h2>
              <p className="vr-cap-meta">
                {makers.map((m, i) => (
                  <span key={m.slug}>
                    {i ? " · " : ""}
                    <a href={withBasePath(`/artisans/${m.slug}`)}>{m.label}</a>
                  </span>
                ))}
              </p>
            </>
          ) : (
            <>
              <h2 className="vr-cap-title">The room</h2>
              <p className="vr-cap-meta">
                A carved teak chowki, a hand-cut jaali and a brass deepak · demonstration environment
              </p>
            </>
          )}
        </div>

        <div
          className="vr-tools"
          role="toolbar"
          aria-label="Handle the piece"
          data-on={current ? "yes" : "no"}
        >
          {current ? (
            <>
              <button
                type="button"
                className="vr-tool"
                onClick={() => turnBy(-STEP)}
                aria-label={fixed ? "Move the light left" : "Turn left"}
                title={fixed ? "Move the light left" : "Turn left"}
              >
                <Icon d={ICON.turnLeft} />
              </button>
              <button
                type="button"
                className="vr-tool"
                onClick={() => turnBy(STEP)}
                aria-label={fixed ? "Move the light right" : "Turn right"}
                title={fixed ? "Move the light right" : "Turn right"}
              >
                <Icon d={ICON.turnRight} />
              </button>
              <button
                type="button"
                className="vr-tool"
                onClick={() => zoomBy(-0.1)}
                aria-label="Zoom in"
                title="Zoom in"
                disabled={view.zoom <= 0.6}
              >
                <Icon d={ICON.zoomIn} />
              </button>
              <button
                type="button"
                className="vr-tool"
                onClick={() => zoomBy(0.1)}
                aria-label="Zoom out"
                title="Zoom out"
                disabled={view.zoom >= 1}
              >
                <Icon d={ICON.zoomOut} />
              </button>
              <button
                type="button"
                className="vr-tool"
                onClick={reset}
                aria-label="Reset"
                title="Reset the view"
              >
                <Icon d={ICON.reset} />
              </button>
              <span className="vr-tool-sep" aria-hidden="true" />
              <button
                type="button"
                className="vr-tool vr-tool-text"
                aria-pressed={view.daylight}
                onClick={toggleDaylight}
              >
                <Icon d={ICON.sun} />
                <span>See in daylight</span>
              </button>
            </>
          ) : null}
        </div>

        <ol className="vr-index" aria-label="Pieces in the room">
          {stops.map((s) => (
            <li key={s.slug}>
              <button
                type="button"
                className="vr-num"
                aria-current={view.stop === s.index ? "true" : undefined}
                aria-label={`Piece ${s.index} of ${n}: ${s.title}`}
                title={s.title}
                onClick={() => go(s.index)}
              >
                {pad(s.index)}
              </button>
            </li>
          ))}
        </ol>

        <div className="vr-nav">
          <button
            type="button"
            className="vr-chip vr-arrow"
            onClick={() => go(view.stop - 1)}
            disabled={view.stop === 0}
            aria-label="Previous"
          >
            <Icon d={ICON.prev} />
            <span className="vr-arrow-label">Previous</span>
          </button>
          <span className="vr-count" aria-hidden="true">
            {current ? `${pad(view.stop)} / ${pad(n)}` : isClosing ? "End" : "Room"}
          </span>
          <button
            type="button"
            className="vr-chip vr-arrow"
            onClick={() => go(view.stop + 1)}
            disabled={view.stop === n + 1}
            aria-label="Next"
          >
            <span className="vr-arrow-label">Next</span>
            <Icon d={ICON.next} />
          </button>
          {current ? (
            <button
              type="button"
              className={`${PRIMARY} vr-details`}
              aria-expanded={panel}
              aria-controls="vr-panel"
              onClick={() => {
                setPanel((p) => !p);
                setControlsOpen(false);
              }}
            >
              Details
            </button>
          ) : isClosing ? (
            <>
              <button type="button" className="vr-chip" onClick={() => void copyLink()}>
                {copied ? "Link copied" : "Copy link"}
              </button>
              <button type="button" className={PRIMARY} onClick={close}>
                Close the room
              </button>
            </>
          ) : (
            <button type="button" className={`${PRIMARY} vr-details`} onClick={() => go(1)}>
              Begin
            </button>
          )}
        </div>
      </div>

      {/* information panel: non-modal aside on --wine, beside the scene (desktop) or under it (mobile) */}
      {panel && current ? (
        <aside id="vr-panel" className="vr-panel" aria-label={`About ${current.title}`}>
          <div className="vr-panel-head">
            <p className="vr-panel-label">
              {pad(current.index)} · {current.anchor.place}
            </p>
            <button
              type="button"
              className="vr-panel-close"
              onClick={() => setPanel(false)}
              aria-label="Close details"
            >
              <svg
                viewBox="0 0 20 20"
                width="20"
                height="20"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeLinecap="round"
              >
                <path d="M5 5l10 10M15 5 5 15" />
              </svg>
            </button>
          </div>
          <h2 className="vr-panel-title">{current.title}</h2>
          <p className="vr-honesty">
            {current.impression
              ? IMPRESSION_CAPTION
              : current.model
                ? "Demonstration model — representative, not this exact piece"
                : current.standee && !current.isDemo
                  ? "A photograph of this piece, shown as a cut-out — no 3D model yet"
                  : current.isDemo
                    ? "Demonstration photograph — no model of this piece yet"
                    : "A photograph of this piece — no 3D model yet"}
          </p>
          <p className="vr-panel-maker">
            by <a href={withBasePath(`/artisans/${current.makerSlug}`)}>{current.makerLabel}</a>
          </p>
          <p className="vr-panel-price">{current.priceLabel}</p>
          <dl className="vr-facts">
            <div>
              <dt>Craft</dt>
              <dd>
                <a href={withBasePath(`/crafts/${current.craftSlug}`)}>{current.craftName}</a>
                {current.region ? `, ${current.region}` : ""}
              </dd>
            </div>
            <div>
              <dt>Edition</dt>
              <dd>{current.editionLabel}</dd>
            </div>
            <div>
              <dt>Making time</dt>
              <dd>{current.makingTime}</dd>
            </div>
            <div>
              <dt>Dimensions</dt>
              <dd>{current.dimensions}</dd>
            </div>
            <div>
              <dt>In the room</dt>
              <dd>
                Shown on a {current.anchor.surface} {current.anchor.surfaceCm} cm high
              </dd>
            </div>
          </dl>
          {story ? <p className="vr-story">{current.story}</p> : null}
          <div className="vr-panel-actions">
            <a className={PRIMARY} href={withBasePath(`/piece/${current.slug}`)}>
              View the piece
            </a>
            <button
              type="button"
              className="vr-textbtn"
              aria-expanded={story}
              onClick={() => setStory((s) => !s)}
            >
              {story ? "Hide the story" : "Read the story"}
            </button>
            <button type="button" className="vr-textbtn" onClick={() => void copyLink(current.slug)}>
              {copied ? "Link copied" : "Copy link to this piece"}
            </button>
          </div>
        </aside>
      ) : null}

      {controlsOpen ? (
        <aside className="vr-panel vr-controls" aria-label="Controls">
          <div className="vr-panel-head">
            <p className="vr-panel-label">Help</p>
            <button
              type="button"
              className="vr-panel-close"
              onClick={() => setControlsOpen(false)}
              aria-label="Close controls"
            >
              <svg
                viewBox="0 0 20 20"
                width="20"
                height="20"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeLinecap="round"
              >
                <path d="M5 5l10 10M15 5 5 15" />
              </svg>
            </button>
          </div>
          <h2 className="vr-panel-title">Controls</h2>
          <dl className="vr-facts vr-keys">
            <div>
              <dt>Drag</dt>
              <dd>Turn the piece; on a painting or textile, move the light</dd>
            </div>
            <div>
              <dt>
                <kbd>←</kbd> <kbd>→</kbd>
              </dt>
              <dd>Turn the piece by 15°</dd>
            </div>
            <div>
              <dt>
                <kbd>↑</kbd> <kbd>↓</kbd>
              </dt>
              <dd>Tilt a little</dd>
            </div>
            <div>
              <dt>
                <kbd>+</kbd> <kbd>−</kbd>
              </dt>
              <dd>Zoom</dd>
            </div>
            <div>
              <dt>
                <kbd>R</kbd>
              </dt>
              <dd>Reset the view</dd>
            </div>
            <div>
              <dt>
                <kbd>Esc</kbd>
              </dt>
              <dd>Close a panel</dd>
            </div>
            <div>
              <dt>
                <kbd>Tab</kbd> <kbd>Enter</kbd>
              </dt>
              <dd>Move between pieces</dd>
            </div>
          </dl>
          <p className="vr-small">
            Keys work while the room has focus. Motion follows your Viewing preferences; under Calm every move
            is a short fade.
          </p>
          <h3 className="vr-sub">About this room</h3>
          <p className="vr-small">
            A demonstration room built in code while the commissioned artist&apos;s room is made: lime plaster
            over a sandstone dado, a carved teak chowki, a hand-cut jaali and a brass deepak. It reproduces no
            real building.
          </p>
        </aside>
      ) : null}

      {notice ? (
        <p className="vr-toast" role="status">
          {notice}{" "}
          <button type="button" className="vr-linkbtn" onClick={() => setMissingDismissed(true)}>
            Dismiss
          </button>
        </p>
      ) : null}

      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </div>
  );

  return (
    <>
      {threshold}
      {createPortal(stage, document.body)}
    </>
  );
}
