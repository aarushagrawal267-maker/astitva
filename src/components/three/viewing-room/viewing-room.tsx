"use client";

/**
 * The Viewing Room experience island (§3.28, §3.28.1, §5A.2.1, §5B.8).
 * Threshold "Enter" → Lamp-down → the room: guided stops, index rail, Previous / Next, Details panel,
 * See in daylight, Hide labels, keyboard (only while the room region has focus), aria-live, the once-per-
 * browser 12° invitation turn, and every fallback (no WebGL 2, constrained device, load failure, lost context).
 */
import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { DemoBadge } from "@/components/ui/demo-badge";
import { withBasePath } from "@/lib/asset";
import type { RoomStop } from "./hang";
import { usePrefersCalm, useRoomCapability } from "./room-capability";
import type { ViewState } from "./room-scene";
import "./viewing-room.css";

const RoomScene = dynamic(() => import("./room-scene"), { ssr: false });

const STEP = Math.PI / 12; // 15°
const INVITE_KEY = "astitva.vr.invited";

type Phase = "threshold" | "lampdown" | "room";

const noopSubscribe = () => () => undefined;
/** The page's own query string at load, for the ?piece= deep link; null on the server and while hydrating. */
const searchSnapshot = () => window.location.search;

class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    this.props.onError();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

export interface ViewingRoomProps {
  stops: RoomStop[];
  makers: { slug: string; label: string }[];
  totalMB: number;
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function ViewingRoom({ stops, makers, totalMB }: ViewingRoomProps) {
  const n = stops.length;
  const capability = useRoomCapability();
  const calm = usePrefersCalm();
  const [optedIn, setOptedIn] = useState(false);
  const [phase, setPhase] = useState<Phase>("threshold");
  const [view, setView] = useState<ViewState>({ stop: 0, turn: 0, pitch: 0, zoom: 1, glance: 0, daylight: false });
  const [turns, setTurns] = useState<number[]>(() => stops.map(() => 0));
  const [panel, setPanel] = useState(false);
  const [labels, setLabels] = useState(true);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [story, setStory] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [progress, setProgress] = useState({ active: true, progress: 0 });
  const [failed, setFailed] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [sceneKey, setSceneKey] = useState(0);
  const [dissolve, setDissolve] = useState(false);
  const [copied, setCopied] = useState(false);
  const regionRef = useRef<HTMLDivElement>(null);
  const enterRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);
  const [visited, setVisited] = useState(false);

  // ?piece= deep link: once the URL can be read (after hydration), open at that stop. Applied once,
  // while rendering (the "adjust state when an input changes" pattern), so no effect re-renders.
  const initialSearch = useSyncExternalStore(noopSubscribe, searchSnapshot, () => null);
  const [deepLinkRead, setDeepLinkRead] = useState(false);
  if (initialSearch !== null && !deepLinkRead) {
    setDeepLinkRead(true);
    const params = new URLSearchParams(initialSearch);
    const slug = params.get("piece");
    if (slug) {
      const i = stops.findIndex((s) => s.slug === slug);
      if (i >= 0) {
        const turnDeg = Number(params.get("turn") ?? "0");
        const t = Number.isFinite(turnDeg) ? (Math.round(turnDeg / 15) * 15 * Math.PI) / 180 : 0;
        setTurns((ts) => ts.map((v, k) => (k === i ? t : v)));
        setView((v) => ({ ...v, stop: i + 1 }));
      } else {
        setNotice("That piece is no longer in the room.");
      }
    }
  }

  const current = view.stop >= 1 && view.stop <= n ? stops[view.stop - 1] : undefined;
  const isClosing = view.stop === n + 1;

  /* ----- stop changes ----- */

  const go = useCallback(
    (stop: number) => {
      const s = Math.max(0, Math.min(n + 1, stop));
      if (calm) {
        setDissolve(true);
        window.setTimeout(() => setDissolve(false), 120);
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
    [n, stops, calm],
  );

  const turnBy = useCallback(
    (delta: number) => {
      if (view.stop < 1 || view.stop > n) {
        if (view.stop === 0) setView((v) => ({ ...v, glance: Math.max(-0.14, Math.min(0.14, v.glance + delta * 0.3)) }));
        return;
      }
      if (stops[view.stop - 1]?.flat) return;
      setTurns((ts) => ts.map((t, i) => (i === view.stop - 1 ? t + delta : t)));
    },
    [view.stop, n, stops],
  );

  const zoomBy = (d: number) => setView((v) => ({ ...v, zoom: Math.max(0.6, Math.min(1, v.zoom + d)) }));
  const tiltBy = (d: number) => setView((v) => ({ ...v, pitch: Math.max(-0.14, Math.min(0.14, v.pitch + d)) }));
  const reset = () => {
    setView((v) => ({ ...v, pitch: 0, zoom: 1, glance: 0 }));
    if (current) setTurns((ts) => ts.map((t, i) => (i === view.stop - 1 ? 0 : t)));
  };

  /* ----- first-visit invitation turn: 12°, once per browser, never under Calm ----- */

  const onArrive = useCallback(() => {
    if (calm || view.stop < 1 || view.stop > n || stops[view.stop - 1]?.flat) return;
    const st = storage();
    if (st?.getItem(INVITE_KEY)) return;
    st?.setItem(INVITE_KEY, "1");
    const i = view.stop - 1;
    const deg12 = (12 * Math.PI) / 180;
    setTurns((ts) => ts.map((t, k) => (k === i ? t + deg12 : t)));
    window.setTimeout(() => setTurns((ts) => ts.map((t, k) => (k === i ? t - deg12 : t))), 900);
  }, [calm, view.stop, n, stops]);

  /* ----- enter / leave ----- */

  const enter = () => {
    setPhase("lampdown");
    setAnnounce("Loading the Viewing Room");
    window.setTimeout(() => setPhase("room"), calm ? 120 : 600);
  };

  useEffect(() => {
    if (phase === "room") {
      document.documentElement.style.overflow = "hidden";
      regionRef.current?.focus();
      return () => {
        document.documentElement.style.overflow = "";
      };
    }
  }, [phase]);

  const close = () => {
    setPhase("threshold");
    setPanel(false);
    const last = view.stop >= 1 && view.stop <= n ? stops[view.stop - 1] : undefined;
    requestAnimationFrame(() => {
      const target = last && visited ? document.getElementById(`sheet-${last.slug}`) : null;
      if (target) {
        target.focus();
        target.scrollIntoView({ block: "center" });
      } else enterRef.current?.focus();
    });
  };

  const toList = () => {
    setPhase("threshold");
    requestAnimationFrame(() => {
      const el = document.getElementById("room-sheet");
      el?.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
      el?.focus();
    });
  };

  const fail = useCallback((why: string) => {
    setFailed(why);
    setPhase("threshold");
    setAnnounce(why);
    requestAnimationFrame(() => document.getElementById("room-sheet")?.scrollIntoView());
  }, []);

  // a stuck load times out rather than spinning (no retry loop)
  useEffect(() => {
    if (phase !== "room") return;
    const t = window.setTimeout(() => {
      if (progress.active && progress.progress < 100) fail("The 3D room could not load on this device — here are the same pieces.");
    }, 45000);
    return () => window.clearTimeout(t);
  }, [phase, progress, fail]);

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
    if (current) tiltBy(dy * 0.002);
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
  const overline = `The Haveli Alcove · ${n} pieces by ${makers.length} makers · late afternoon light`;
  const loadedMB = Math.round(((totalMB * progress.progress) / 100) * 10) / 10;
  const loading = progress.active && progress.progress < 100;

  const notices = useMemo(() => {
    if (capability === "none") return "3D is not available in this browser, so the room is shown as a list.";
    return null;
  }, [capability]);

  /* ----- threshold controls (rendered into the lamp-light band) ----- */

  const threshold = (
    <div className="vr-launch">
      {notices ? (
        <p className="vr-notice" role="status">
          {notices}
        </p>
      ) : capability === "constrained" && !optedIn ? (
        <div className="vr-launch-row">
          <p className="vr-notice">To save data, the room is shown as a list first.</p>
          <button type="button" className="vr-btn vr-btn-ivory" onClick={() => setOptedIn(true)}>
            Load the 3D room ({totalMB} MB)
          </button>
        </div>
      ) : (
        <div className="vr-launch-row">
          <button ref={enterRef} type="button" className="vr-btn vr-btn-ivory" onClick={enter} disabled={capability === "unknown"} aria-describedby="vr-how">
            {visited ? `Return to the Viewing Room, piece ${Math.max(1, view.stop)} of ${n}` : "Enter the room"}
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
        Choose a piece, then drag to turn it.
      </p>
    </div>
  );

  if (phase === "threshold") {
    return (
      <>
        {threshold}
        <p className="sr-only" aria-live="polite">
          {announce}
        </p>
      </>
    );
  }

  return (
    <>
      {threshold}
      <div className="vr-stage" data-light="lamp" data-phase={phase} data-labels={labels ? "on" : "off"}>
        <div className="vr-lampdown" aria-hidden="true" />
        {phase === "room" ? (
          <>
            {/* top bar replaces the site header (§4.3.1) */}
            <header className="vr-top">
              <span className="vr-wordmark" aria-hidden="true">
                ASTITVA
              </span>
              <p className="vr-title">
                <span className="vr-overline">{overline}</span>
                <span>The Viewing Room</span>
              </p>
              <nav className="vr-top-actions" aria-label="Viewing Room">
                <button type="button" className="vr-chip" onClick={toList}>
                  View as list
                </button>
                <button type="button" className="vr-chip vr-desk" aria-expanded={controlsOpen} onClick={() => setControlsOpen((o) => !o)}>
                  Controls
                </button>
                <button type="button" className="vr-chip vr-desk" aria-pressed={!labels} onClick={() => setLabels((l) => !l)}>
                  {labels ? "Hide labels" : "Show labels"}
                </button>
                <button type="button" className="vr-chip vr-mobile" aria-expanded={moreOpen} onClick={() => setMoreOpen((o) => !o)}>
                  More
                </button>
                <button type="button" className="vr-chip vr-close" onClick={close}>
                  Close
                </button>
              </nav>
              {moreOpen ? (
                <div className="vr-more">
                  <button type="button" className="vr-chip" onClick={() => { setControlsOpen(true); setMoreOpen(false); }}>
                    Controls
                  </button>
                  <button type="button" className="vr-chip" aria-pressed={!labels} onClick={() => setLabels((l) => !l)}>
                    {labels ? "Hide labels" : "Show labels"}
                  </button>
                </div>
              ) : null}
            </header>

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
              {contextLost ? (
                <div className="vr-lost">
                  <p>The room paused to save this device&apos;s memory.</p>
                  <div className="vr-launch-row">
                    <button type="button" className="vr-btn vr-btn-ivory" onClick={() => { setContextLost(false); setSceneKey((k) => k + 1); }}>
                      Restore the room
                    </button>
                    <button type="button" className="vr-chip" onClick={toList}>
                      Continue in list view
                    </button>
                  </div>
                </div>
              ) : (
                <SceneBoundary key={sceneKey} onError={() => fail("The 3D room could not load on this device — here are the same pieces.")}>
                  <RoomScene
                    stops={stops}
                    view={view}
                    turns={turns}
                    calm={calm}
                    label={canvasLabel}
                    onSelect={go}
                    onArrive={onArrive}
                    onProgress={setProgress}
                    onContextLost={() => setContextLost(true)}
                    onReady={() => undefined}
                  />
                </SceneBoundary>
              )}
              <div className="vr-dissolve" data-on={dissolve ? "on" : "off"} aria-hidden="true" />
            </div>

            {loading ? (
              <div className="vr-progress" role="status">
                <span className="vr-progress-line" style={{ transform: `scaleX(${progress.progress / 100})` }} />
                <span className="vr-progress-text">
                  {progress.progress < 90 ? `Preparing the room · ${loadedMB} of ${totalMB} MB` : "Setting the light"}
                </span>
              </div>
            ) : null}

            {notice ? (
              <p className="vr-toast" role="status">
                {notice}{" "}
                <button type="button" className="vr-linkbtn" onClick={() => setNotice(null)}>
                  Dismiss
                </button>
              </p>
            ) : null}

            {/* handling bar + label rail */}
            <div className="vr-bottom">
              {current ? (
                <div className="vr-handling" role="toolbar" aria-label="Handle the piece">
                  <button type="button" className="vr-tool" onClick={() => turnBy(-STEP)}>Turn left</button>
                  <button type="button" className="vr-tool" onClick={() => turnBy(STEP)}>Turn right</button>
                  <button type="button" className="vr-tool" onClick={() => zoomBy(-0.1)}>Zoom in</button>
                  <button type="button" className="vr-tool" onClick={() => zoomBy(0.1)}>Zoom out</button>
                  <button type="button" className="vr-tool" onClick={reset}>Reset</button>
                  <button type="button" className="vr-tool" aria-pressed={view.daylight} onClick={() => setView((v) => ({ ...v, daylight: !v.daylight }))}>
                    See in daylight
                  </button>
                </div>
              ) : null}

              <div className="vr-rail">
                <div className="vr-caption" aria-hidden={!labels}>
                  {current ? (
                    <>
                      <p className="vr-cap-title">
                        {current.title} <DemoBadge />
                      </p>
                      <p className="vr-cap-meta">
                        by {current.makerLabel} · {current.craftName}
                      </p>
                    </>
                  ) : isClosing ? (
                    <>
                      <p className="vr-cap-title">You have seen the room</p>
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
                      <p className="vr-cap-title">The room</p>
                      <p className="vr-cap-meta">The Haveli Alcove · chowki in new oiled teak · demo environment</p>
                    </>
                  )}
                </div>

                <ol className="vr-index" aria-label="Pieces in the room">
                  {stops.map((s) => (
                    <li key={s.slug}>
                      <button
                        type="button"
                        className="vr-num"
                        aria-current={view.stop === s.index ? "true" : undefined}
                        aria-label={`Piece ${s.index} of ${n}: ${s.title}`}
                        onClick={() => go(s.index)}
                      >
                        {String(s.index).padStart(2, "0")}
                      </button>
                    </li>
                  ))}
                </ol>

                <div className="vr-nav">
                  <button type="button" className="vr-chip" onClick={() => go(view.stop - 1)} disabled={view.stop === 0}>
                    Previous
                  </button>
                  <button type="button" className="vr-chip" onClick={() => go(view.stop + 1)} disabled={view.stop === n + 1}>
                    Next
                  </button>
                  {current ? (
                    <button type="button" className="vr-btn vr-btn-ivory vr-details" aria-expanded={panel} aria-controls="vr-panel" onClick={() => setPanel((p) => !p)}>
                      Details
                    </button>
                  ) : isClosing ? (
                    <>
                      <button type="button" className="vr-chip" onClick={() => copyLink()}>
                        {copied ? "Link copied" : "Copy link"}
                      </button>
                      <button type="button" className="vr-btn vr-btn-ivory" onClick={close}>
                        Close
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            </div>

            {/* information panel: non-modal aside on wine */}
            {panel && current ? (
              <aside id="vr-panel" className="vr-panel" aria-label={`About ${current.title}`}>
                <button type="button" className="vr-panel-close vr-chip" onClick={() => setPanel(false)}>
                  Close details
                </button>
                <p className="vr-honesty">{current.model ? "Demo model — representative, not this exact piece" : "Representative stand-in — no model of this piece yet"}</p>
                <h2 className="vr-panel-title">
                  {current.title} <DemoBadge />
                </h2>
                <p className="vr-panel-maker">
                  by <a href={withBasePath(`/artisans/${current.makerSlug}`)}>{current.makerLabel}</a>
                </p>
                <dl className="vr-facts">
                  <div><dt>Craft</dt><dd><a href={withBasePath(`/crafts/${current.craftSlug}`)}>{current.craftName}</a>{current.region ? `, ${current.region}` : ""}</dd></div>
                  <div><dt>Edition</dt><dd>{current.editionLabel}</dd></div>
                  <div><dt>Making time</dt><dd>{current.makingTime}</dd></div>
                  <div><dt>Dimensions</dt><dd>{current.dimensions}</dd></div>
                  <div><dt>Price</dt><dd>{current.priceLabel}</dd></div>
                </dl>
                <p className="vr-small">
                  Shown on a {current.anchor.surface} {current.anchor.surfaceCm} cm high.
                </p>
                {story ? <p className="vr-story">{current.story}</p> : null}
                <div className="vr-panel-actions">
                  <a className="vr-btn vr-btn-ivory" href={withBasePath(`/piece/${current.slug}`)}>
                    View the piece
                  </a>
                  <button type="button" className="vr-chip" aria-expanded={story} onClick={() => setStory((s) => !s)}>
                    {story ? "Hide the story" : "Read the story"}
                  </button>
                  <button type="button" className="vr-chip" onClick={() => copyLink(current.slug)}>
                    {copied ? "Link copied" : "Copy link to this piece"}
                  </button>
                </div>
              </aside>
            ) : null}

            {controlsOpen ? (
              <aside className="vr-panel vr-controls" aria-label="Controls">
                <button type="button" className="vr-panel-close vr-chip" onClick={() => setControlsOpen(false)}>
                  Close controls
                </button>
                <h2 className="vr-panel-title">Controls</h2>
                <dl className="vr-facts">
                  <div><dt>Drag</dt><dd>Turn the piece</dd></div>
                  <div><dt>← →</dt><dd>Turn the piece by 15°</dd></div>
                  <div><dt>↑ ↓</dt><dd>Tilt a little</dd></div>
                  <div><dt>+ −</dt><dd>Zoom</dd></div>
                  <div><dt>R</dt><dd>Reset the view</dd></div>
                  <div><dt>Esc</dt><dd>Close a panel</dd></div>
                  <div><dt>Tab, Enter</dt><dd>Move between pieces</dd></div>
                </dl>
                <p className="vr-small">Keys work while the room has focus. Motion follows your Viewing preferences; under Calm every move is a short fade.</p>
                <h3 className="vr-sub">About this room</h3>
                <p className="vr-small">
                  A demonstration room built in code while the commissioned artist&apos;s room is made: lime plaster over a sandstone dado,
                  teak, a hand-cut jaali and a brass lamp. It reproduces no real building.
                </p>
              </aside>
            ) : null}
          </>
        ) : null}
        <p className="sr-only" aria-live="polite">
          {announce}
        </p>
      </div>
    </>
  );
}
