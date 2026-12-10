"use client";

/**
 * PieceViewer3D — "View in 3D" and "View in your space" on /piece/[slug] (§5A.2.2, §5A.2.2a, §5B.7,
 * §6.9 island 1, §6.9.1, §4.11). Google <model-viewer>, self-hosted and loaded on intent.
 *
 * - Poster first: the poster image is server-rendered in the frame and stays until the first real
 *   frame is ready (`reveal="manual"`, dismissed after `load` plus two animation frames).
 * - A fixed camera looks at the piece on its stand; only the piece turns (`orientation`, app tweens on
 *   motion tokens). Drag locks its axis in the first 8 px; vertical drags scroll the page.
 * - Controls: Turn left / Turn right (45°), Zoom out / Zoom in (1.0–2.0×), Reset, Dimensions, Expand,
 *   Pause (only while the slow turn runs), and the angle track (role="slider").
 * - Keys (stage focused): ←/→ 15°, Home front, + / − zoom, R reset, Esc closes Expand.
 * - The slow turn: one revolution after 3 s, ending at the front; never under Calm / reduced motion,
 *   Save-Data, for sacred figures, or twice; any pointer, key, wheel or focus stops it for the visit.
 * - Fallback: no WebGL 2, a load failure or 8 s without progress shows `fallback` with a quiet note;
 *   under Save-Data, 2G or deviceMemory < 2 the gate asks first: "Load the 3D model · [size]".
 * - Memory: rendering pauses when inactive; the model is released 60 s after leaving and on pagehide.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { durationMs } from "@/lib/motion/policy";
import { usePreferences } from "@/lib/preferences/use-preferences";
import { use3DCapability } from "../capability/use3DCapability";
import { formatDimension, formatProgress, formatSize } from "../shared/format";
import { FrameTimeRecorder, mark, type FrameStats } from "../shared/perf";
import { clamp, easeFor, inertiaAt, inertiaDistanceDeg, normalizeDeg, shortestDeltaDeg } from "../shared/tween";
import { arAvailable, detectArPlatform, sceneViewerIntent, type ArPlatform, type ArRecord } from "./ar";
import { guardArSceneUpdate, loadModelViewer, preloadModelViewer } from "./load-model-viewer";
import type { ModelViewerElement } from "./model-viewer-element";
import "./model-viewer-element";
import styles from "./piece-viewer.module.css";
import {
  angleLabel,
  arLine,
  cameraOrbit,
  clampYaw,
  clampZoom,
  dragDegrees,
  honestyLabel,
  LOADING,
  lockAxis,
  orbitLimits,
  orientation,
  PIECE_STAGE_MARGINS,
  SLOW_TURN,
  slowTurnAllowed,
  slowTurnYaw,
  stageFraming,
  TURN,
  ZOOM,
  type AxisLock,
  type DisplayType,
  type ModelLabelKind,
} from "./viewer-logic";

import { DemoImage } from "@/components/ui/demo-image";
export interface PieceModel3D {
  /** Display GLB (piece merged with its stand), content-hashed CDN URL. */
  src: string;
  /** Piece-only GLB for AR (§5A.2.2a "AR always uses the piece-only GLB"); defaults to `src`. */
  arSrc?: string | undefined;
  /** USDZ for Quick Look (only used when `ar.iosPassed`). */
  iosSrc?: string | undefined;
  /** Poster rendered by the same viewer, plate, light and camera. */
  poster: string;
  /** Short alt text; the stage is labelled "[alt], 3D view". */
  alt: string;
  /** The written text description of the model (§5A.7 rule 3); rendered by the page, referenced here. */
  descriptionId?: string | undefined;
  fileSizeBytes: number;
  piece: { heightMm: number; widthMm: number; depthMm: number };
  displayType: DisplayType;
  isSacred?: boolean | undefined;
  allowFullRotation?: boolean | undefined;
  label: ModelLabelKind;
  scannedOn?: string | undefined;
  isDemo: boolean;
  /** Stand merged into the display GLB; null for a piece-only file. */
  stand?: { topM: number; diameterM: number; caption: string } | null | undefined;
  ar?: ArRecord | undefined;
  /** model-viewer environment image; "neutral" until the measured daylight probe exists. */
  environmentImage?: string | undefined;
  /** Highest zoom where texels still exceed screen pixels (≤ 2). */
  maxZoom?: number | undefined;
}

export type PieceViewerFallbackReason = "no-webgl" | "load-failed" | "stall" | "context-lost" | "visitor-choice";

export interface PieceViewerMetrics {
  /** Intent (open or opt-in) to first live frame, ms. */
  firstFrameMs: number | null;
  /** Frame intervals while the visitor drags. */
  drag: FrameStats | null;
}

export interface PieceViewer3DProps {
  model: PieceModel3D;
  /** The "View in 3D" tab is open. Leaving it pauses and, after 60 s, releases the model. */
  active?: boolean;
  /** What to show when 3D falls back: the 360° set, else the photographs. */
  fallback?: ReactNode;
  /** Name of the fallback for the notes ("the 360° view" / "the photographs"). */
  fallbackName?: string;
  onFallback?: (reason: PieceViewerFallbackReason) => void;
  onMetrics?: (metrics: PieceViewerMetrics) => void;
  /** Frame aspect width / height (4:5 object plate by default). */
  aspect?: number;
  className?: string;
}

type Phase = "poster" | "loading" | "live" | "fallback";

export function PieceViewer3D({ model, active = true, fallback, fallbackName = "the photographs", onFallback, onMetrics, aspect = 0.8, className }: PieceViewer3DProps) {
  const cap = use3DCapability();
  const { preferences } = usePreferences();
  const shortcuts = preferences.shortcuts === "on";
  const reduced = cap.motion === "reduced";
  const isSacred = Boolean(model.isSacred);
  const allowFull = Boolean(model.allowFullRotation);

  const id = useId();
  const statusId = `${id}-status`;
  const honestyId = `${id}-honesty`;

  const mountRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<ModelViewerElement | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const expandButtonRef = useRef<HTMLButtonElement>(null);

  const [phase, setPhase] = useState<Phase>("poster");
  const [scriptReady, setScriptReady] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [loadStartedAt, setLoadStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [posterHidden, setPosterHidden] = useState(false);
  const [fallbackReason, setFallbackReason] = useState<PieceViewerFallbackReason | null>(null);
  const [zoom, setZoom] = useState(1);
  const [dimensionsOn, setDimensionsOn] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [slowTurning, setSlowTurning] = useState(false);
  const [interacted, setInteracted] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const arPlatform = useSyncExternalStore(noopSubscribe, clientArPlatform, serverArPlatform);
  const [copied, setCopied] = useState(false);

  const yawRef = useRef(0);
  const animRef = useRef<number | null>(null);
  const slowTurnRan = useRef(false);
  const lastProgressAt = useRef(0);
  const intentAt = useRef<number | null>(null);
  const recorder = useRef(new FrameTimeRecorder());
  const firstFrameMs = useRef<number | null>(null);
  const [dimPoints, setDimPoints] = useState<DimPoints | null>(null);

  const limits = orbitLimits(model.displayType, isSacred);
  /** The loaded file's own bounds (m): framing follows the real model, whatever the catalogue says. */
  const [bounds, setBounds] = useState<{ h: number; r: number; baseY: number } | null>(null);
  const framing = useMemo(() => {
    const f = stageFraming({
      pieceHeightM: bounds?.h ?? model.piece.heightMm / 1000,
      pieceRadiusM: bounds?.r ?? Math.max(model.piece.widthMm, model.piece.depthMm) / 2000,
      standTopM: bounds ? 0 : (model.stand?.topM ?? 0),
      standDiameterM: bounds ? bounds.r * 2 : (model.stand?.diameterM ?? Math.max(model.piece.widthMm, model.piece.depthMm) / 1000),
      aspect,
      polarDeg: limits.defaultPolarDeg,
      ...PIECE_STAGE_MARGINS,
    });
    return bounds ? { ...f, targetY: Math.round((f.targetY + bounds.baseY) * 10000) / 10000 } : f;
  }, [bounds, model.piece.heightMm, model.piece.widthMm, model.piece.depthMm, model.stand?.topM, model.stand?.diameterM, aspect, limits.defaultPolarDeg]);
  const maxZoom = clampZoom(model.maxZoom ?? ZOOM.max);
  const sizeLabel = formatSize(model.fileSizeBytes);

  /* ------------------------------------------------------------ helpers */

  const announce = useCallback((text: string) => {
    // Clear-then-set so repeated messages are read again (§6.14 Announcer behaviour).
    setAnnouncement("");
    window.setTimeout(() => setAnnouncement(text), 50);
  }, []);

  const applyYaw = useCallback(
    (yaw: number) => {
      const clamped = clampYaw(yaw, isSacred, allowFull);
      yawRef.current = clamped;
      const el = viewerRef.current;
      if (el) el.orientation = orientation(clamped);
      const track = trackRef.current;
      if (track) {
        const d = Math.round(normalizeDeg(clamped)) % 360;
        track.setAttribute("aria-valuenow", String(d));
        track.setAttribute("aria-valuetext", angleLabel(d));
        track.style.setProperty("--angle", String(d / 359));
      }
      if (recorder.current.isActive) recorder.current.frame(performance.now());
    },
    [isSacred, allowFull],
  );

  const cancelAnimation = useCallback(() => {
    if (animRef.current !== null) cancelAnimationFrame(animRef.current);
    animRef.current = null;
  }, []);

  /** Tween the yaw on a motion token; a cut under Calm. Pointer-down or key-down cancels it. */
  const tweenYaw = useCallback(
    (to: number, token: "camera-turn-piece" | "ui" = "camera-turn-piece", done?: () => void) => {
      cancelAnimation();
      const from = yawRef.current;
      const ms = reduced ? 0 : durationMs(token, "full");
      if (ms === 0) {
        applyYaw(to);
        done?.();
        return;
      }
      const ease = easeFor("in-out");
      const start = performance.now();
      const step = (t: number) => {
        const k = Math.min(1, (t - start) / ms);
        applyYaw(from + (to - from) * ease(k));
        if (k < 1) animRef.current = requestAnimationFrame(step);
        else {
          animRef.current = null;
          done?.();
        }
      };
      animRef.current = requestAnimationFrame(step);
    },
    [applyYaw, cancelAnimation, reduced],
  );

  const stopSlowTurn = useCallback(() => {
    if (slowTurning) cancelAnimation();
    slowTurnRan.current = true;
    setSlowTurning(false);
  }, [slowTurning, cancelAnimation]);

  const noteInteraction = useCallback(() => {
    if (!interacted) setInteracted(true);
    stopSlowTurn();
  }, [interacted, stopSlowTurn]);

  const goFallback = useCallback(
    (reason: PieceViewerFallbackReason) => {
      cancelAnimation();
      setFallbackReason(reason);
      setPhase("fallback");
      setMounted(false);
      onFallback?.(reason);
      const notes: Record<PieceViewerFallbackReason, string> = {
        "no-webgl": `3D is not available on this device. Showing ${fallbackName}.`,
        "load-failed": `The 3D model could not load. Showing ${fallbackName}.`,
        stall: `The 3D model stopped loading. Showing ${fallbackName}.`,
        "context-lost": `The 3D view was interrupted. Showing ${fallbackName}.`,
        "visitor-choice": `Showing ${fallbackName}.`,
      };
      announce(notes[reason]);
    },
    [announce, cancelAnimation, fallbackName, onFallback],
  );

  /* ------------------------------------------------------ gate and loading */

  const begin = useCallback(() => {
    if (phase === "loading" || phase === "live") return;
    intentAt.current = mark("3d:piece:intent");
    setPhase("loading");
    setLoadStartedAt(performance.now());
    lastProgressAt.current = performance.now();
    announce("Loading the 3D model");
    loadModelViewer()
      .then(() => {
        setScriptReady(true);
        setMounted(true);
      })
      .catch(() => goFallback("load-failed"));
  }, [announce, goFallback, phase]);

  // Automatic start when the tab is open and the gate allows it.
  useEffect(() => {
    if (cap.status !== "ready" || !active) return;
    // Deferred one frame: the switch happens after this commit, never as a cascading render.
    let frame: number | null = null;
    if (cap.gate === "none" && phase !== "fallback") frame = requestAnimationFrame(() => goFallback("no-webgl"));
    else if (cap.gate === "load" && phase === "poster") frame = requestAnimationFrame(() => begin());
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [cap.status, cap.gate, active, phase, begin, goFallback]);

  // Ticking clock for the progress line, the stall rule and the slow hint while loading.
  useEffect(() => {
    if (phase !== "loading") return;
    const timer = window.setInterval(() => {
      const t = performance.now();
      setNow(t);
      if (t - lastProgressAt.current > LOADING.stallMs) goFallback("stall");
    }, 250);
    return () => window.clearInterval(timer);
  }, [phase, goFallback]);

  // model-viewer events.
  useEffect(() => {
    const el = viewerRef.current;
    if (!mounted || !el) return;
    const onProgress = (e: Event) => {
      const p = (e as CustomEvent<{ totalProgress: number }>).detail.totalProgress;
      if (p > 0) lastProgressAt.current = performance.now();
      setProgress(p);
    };
    const onLoad = () => {
      void guardArSceneUpdate();
      // Frame the model by its measured bounds (display GLBs with a stand keep the catalogue framing).
      if (!model.stand) {
        try {
          const d = el.getDimensions();
          const c = el.getBoundingBoxCenter();
          if (d.y > 0) setBounds({ h: d.y, r: Math.max(d.x, d.z) / 2, baseY: c.y - d.y / 2 });
        } catch {
          /* keep the catalogue framing */
        }
      }
      // Dismiss the poster after load plus two animation frames, then fade ours out (§6.9.1).
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          el.jumpCameraToGoal();
          el.dismissPoster();
          applyYaw(yawRef.current);
          setPhase("live");
          setPosterHidden(true);
          const t = mark("3d:piece:first-frame");
          if (intentAt.current !== null) firstFrameMs.current = Math.round(t - intentAt.current);
          onMetrics?.({ firstFrameMs: firstFrameMs.current, drag: null });
          announce("3D view ready. Drag, or use the arrow keys, to turn the piece.");
        }),
      );
    };
    const onError = (e: Event) => {
      const type = (e as CustomEvent<{ type?: string }>).detail?.type;
      goFallback(type === "webglcontextlost" ? "context-lost" : "load-failed");
    };
    const onCamera = () => {
      if (dimensionsOn) setDimPoints(projectDimensionPoints(el, model));
    };
    el.addEventListener("progress", onProgress);
    el.addEventListener("load", onLoad);
    el.addEventListener("error", onError);
    el.addEventListener("camera-change", onCamera);
    return () => {
      el.removeEventListener("progress", onProgress);
      el.removeEventListener("load", onLoad);
      el.removeEventListener("error", onError);
      el.removeEventListener("camera-change", onCamera);
    };
  }, [mounted, applyYaw, announce, goFallback, onMetrics, dimensionsOn, model]);

  // Dimension lines follow the projected points while shown (recomputed after the turn settles).
  useEffect(() => {
    if (!dimensionsOn || phase !== "live") return;
    let frame = 0;
    const tick = () => {
      const el = viewerRef.current;
      if (el) setDimPoints(projectDimensionPoints(el, model));
      if (animRef.current !== null) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [dimensionsOn, phase, model]);

  // Release: 60 s after leaving the tab, and on pagehide. A bfcache restore shows the poster again.
  useEffect(() => {
    if (active || !mounted) return;
    cancelAnimation();
    const timer = window.setTimeout(() => {
      setMounted(false);
      setPhase("poster");
      setPosterHidden(false);
    }, LOADING.releaseAfterMs);
    return () => window.clearTimeout(timer);
  }, [active, mounted, cancelAnimation]);

  useEffect(() => {
    const onHide = () => {
      cancelAnimation();
      setMounted(false);
      setPhase((p) => (p === "fallback" ? p : "poster"));
      setPosterHidden(false);
    };
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, [cancelAnimation]);

  useEffect(() => () => cancelAnimation(), [cancelAnimation]);


  /* ----------------------------------------------------------- slow turn */

  useEffect(() => {
    if (phase !== "live" || !active) return;
    if (!slowTurnAllowed({ motion: cap.motion, isSacred, saveData: cap.saveData, alreadyRan: slowTurnRan.current, interacted })) return;
    const timer = window.setTimeout(() => {
      if (document.hidden) return;
      slowTurnRan.current = true;
      setSlowTurning(true);
      const startYaw = yawRef.current;
      const start = performance.now();
      const step = (t: number) => {
        const yaw = slowTurnYaw(startYaw, t - start);
        if (yaw === null) {
          applyYaw(startYaw);
          animRef.current = null;
          setSlowTurning(false);
          return;
        }
        applyYaw(yaw);
        animRef.current = requestAnimationFrame(step);
      };
      animRef.current = requestAnimationFrame(step);
    }, SLOW_TURN.delayMs);
    return () => window.clearTimeout(timer);
  }, [phase, active, cap.motion, cap.saveData, isSacred, interacted, applyYaw]);

  /* --------------------------------------------------------------- zoom */

  const applyZoom = useCallback(
    (next: number) => {
      const z = clampZoom(next, maxZoom);
      setZoom(z);
      const el = viewerRef.current;
      if (el) {
        el.cameraOrbit = cameraOrbit(0, framing.polarDeg, framing.radiusM / z);
        if (reduced) el.jumpCameraToGoal();
      }
      announce(`Zoom ${z.toFixed(2).replace(/\.?0+$/, "")}×`);
    },
    [announce, framing.polarDeg, framing.radiusM, maxZoom, reduced],
  );

  const reset = useCallback(() => {
    noteInteraction();
    setDimensionsOn(false);
    // Shortest way back to the front, then normalise the stored angle.
    tweenYaw(yawRef.current + shortestDeltaDeg(yawRef.current, 0), "camera-turn-piece", () => applyYaw(0));
    applyZoom(1);
    announce("Front view");
  }, [announce, applyYaw, applyZoom, noteInteraction, tweenYaw]);

  const turnBy = useCallback(
    (deg: number, token: "camera-turn-piece" | "ui" = "camera-turn-piece") => {
      noteInteraction();
      tweenYaw(yawRef.current + deg, token);
    },
    [noteInteraction, tweenYaw],
  );

  /* --------------------------------------------------------------- drag */

  const drag = useRef<{ id: number; x: number; y: number; yaw: number; axis: AxisLock; lastX: number; lastT: number; v: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    noteInteraction();
    cancelAnimation();
    if (phase !== "live" || e.button !== 0) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: yawRef.current, axis: null, lastX: e.clientX, lastT: e.timeStamp, v: 0 };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (d.axis === null) {
      d.axis = lockAxis(dx, dy);
      if (d.axis === "turn") {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        recorder.current.start();
      }
      if (d.axis === "scroll") {
        drag.current = null;
        return;
      }
    }
    if (d.axis !== "turn") return;
    const width = e.currentTarget.clientWidth;
    let yaw = d.yaw + dragDegrees(dx, width, isSacred);
    const dt = Math.max(1, e.timeStamp - d.lastT);
    let v = (dragDegrees(e.clientX - d.lastX, width, isSacred) / dt) * 1000;
    if (isSacred) {
      // Sacred figures: a 120°/s cap on turning speed (§3.4.1a).
      const maxStep = (TURN.sacredMaxDegPerSec * dt) / 1000;
      yaw = clamp(yaw, yawRef.current - maxStep, yawRef.current + maxStep);
      v = clamp(v, -TURN.sacredMaxDegPerSec, TURN.sacredMaxDegPerSec);
    }
    d.v = v;
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
    applyYaw(yaw);
  };
  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.axis !== "turn") return;
    setDragging(false);
    const glide = inertiaDistanceDeg(d.v, { enabled: !reduced && !isSacred });
    const finish = () => {
      recorder.current.stop();
      const stats = recorder.current.stats();
      if (stats.count > 0) onMetrics?.({ firstFrameMs: firstFrameMs.current, drag: stats });
    };
    if (glide === 0) {
      finish();
      return;
    }
    const from = yawRef.current;
    const start = performance.now();
    const step = (t: number) => {
      const elapsed = t - start;
      applyYaw(from + inertiaAt(glide, elapsed));
      if (elapsed < 280 * 4) animRef.current = requestAnimationFrame(step);
      else {
        animRef.current = null;
        finish();
      }
    };
    animRef.current = requestAnimationFrame(step);
  };

  // Ctrl+wheel and trackpad pinch zoom; a plain wheel scrolls the page (never captured).
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || phase !== "live") return;
    const onWheel = (e: WheelEvent) => {
      noteInteraction();
      if (!e.ctrlKey) return;
      e.preventDefault();
      applyZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [phase, zoom, applyZoom, noteInteraction]);

  /* --------------------------------------------------------------- keys */

  const onStageKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (phase !== "live") return;
    cancelAnimation();
    noteInteraction();
    const step = e.shiftKey ? TURN.sliderShiftStepDeg : TURN.keyStepDeg;
    switch (e.key) {
      case "ArrowLeft":
        e.preventDefault();
        turnBy(-step, "ui");
        return;
      case "ArrowRight":
        e.preventDefault();
        turnBy(step, "ui");
        return;
      case "Home":
        e.preventDefault();
        reset();
        return;
      default:
        break;
    }
    if (!shortcuts || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      applyZoom(zoom + ZOOM.step);
    } else if (e.key === "-" || e.key === "_") {
      e.preventDefault();
      applyZoom(zoom - ZOOM.step);
    } else if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      reset();
    }
  };

  const onTrackKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? TURN.sliderShiftStepDeg : TURN.keyStepDeg;
    const keys: Record<string, number | "home" | "end"> = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, Home: "home", End: "end", PageUp: 90, PageDown: -90 };
    const k = keys[e.key];
    if (k === undefined) return;
    e.preventDefault();
    noteInteraction();
    if (k === "home") reset();
    else if (k === "end") tweenYaw(yawRef.current + shortestDeltaDeg(yawRef.current, 359), "ui");
    else turnBy(k, "ui");
  };

  /* ---------------------------------------------------------- dimensions */

  const toggleDimensions = () => {
    noteInteraction();
    const next = !dimensionsOn;
    setDimensionsOn(next);
    if (next) {
      tweenYaw(yawRef.current + shortestDeltaDeg(yawRef.current, 0), "camera-turn-piece");
      announce(
        [formatDimension("H", model.piece.heightMm), formatDimension("W", model.piece.widthMm), formatDimension("D", model.piece.depthMm)].join(". "),
      );
    }
  };

  /* -------------------------------------------------------------- expand */

  const restoreInert = useRef<(() => void) | null>(null);
  const openExpand = () => {
    const el = mountRef.current;
    if (!el || typeof el.showPopover !== "function") return;
    noteInteraction();
    el.showPopover();
    restoreInert.current = inertOutside(el);
    history.pushState({ ...((history.state as object | null) ?? {}), pieceViewerExpanded: id }, "");
    setExpanded(true);
    stageRef.current?.focus();
  };
  const closeExpand = useCallback(
    (fromHistory = false) => {
      const el = mountRef.current;
      if (!el) return;
      try {
        el.hidePopover();
      } catch {
        /* already closed */
      }
      restoreInert.current?.();
      restoreInert.current = null;
      setExpanded(false);
      if (!fromHistory && (history.state as { pieceViewerExpanded?: string } | null)?.pieceViewerExpanded === id) history.back();
      expandButtonRef.current?.focus();
    },
    [id],
  );
  useEffect(() => {
    if (!expanded) return;
    const onPop = () => closeExpand(true);
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeExpand();
      }
    };
    window.addEventListener("popstate", onPop);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKey);
    };
  }, [expanded, closeExpand]);

  /* ------------------------------------------------------------------ AR */

  const hasUsdz = Boolean(model.iosSrc);
  const showAr = arAvailable(arPlatform, model.ar, hasUsdz);
  const arText = arLine({ heightCm: model.piece.heightMm / 10, placement: model.ar?.placement ?? "floor", isSacred });
  const launchAr = async () => {
    const el = viewerRef.current;
    const arSrc = model.arSrc ?? model.src;
    if (arPlatform === "android") {
      if (el && arSrc === model.src && el.canActivateAR) {
        await el.activateAR();
        return;
      }
      window.location.href = sceneViewerIntent({
        fileUrl: new URL(arSrc, window.location.href).toString(),
        fallbackUrl: window.location.href,
        title: isSacred ? "Place it on a raised, clean surface." : model.alt,
        placement: model.ar?.placement ?? "floor",
      });
      return;
    }
    if (arPlatform === "ios" && model.iosSrc) {
      const a = document.createElement("a");
      a.rel = "ar";
      a.href = model.iosSrc;
      a.appendChild(document.createElement("img"));
      a.click();
    }
  };
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      announce("Link copied");
    } catch {
      announce("Copy the address from the address bar");
    }
  };

  /* -------------------------------------------------------------- render */

  const elapsed = loadStartedAt === null ? 0 : now - loadStartedAt;
  const showProgress = phase === "loading" && elapsed >= LOADING.showProgressAfterMs;
  const showBytes = phase === "loading" && elapsed >= LOADING.showBytesAfterMs;
  const showSlowHint = phase === "loading" && elapsed >= LOADING.slowHintMs && fallback !== undefined;
  const live = phase === "live";
  const label = honestyLabel(model.label, model.scannedOn);

  if (phase === "fallback" && fallback !== undefined) {
    return (
      <div className={className} data-piece-viewer="fallback" data-reason={fallbackReason ?? undefined}>
        {fallback}
        <p className={styles.caption} role="status">
          {fallbackReason === "visitor-choice" ? null : fallbackNote(fallbackReason, fallbackName)}
        </p>
      </div>
    );
  }

  const stageStyle = { "--stage-aspect": `${aspect}` } as CSSProperties;
  const dims = dimensionsOn && live && dimPoints ? dimensionOverlay(dimPoints, model) : null;

  return (
    <figure className={`${styles.figure} ${className ?? ""}`} data-piece-viewer={phase}>
      <div
        ref={mountRef}
        className={styles.mount}
        popover="manual"
        role={expanded ? "dialog" : undefined}
        aria-modal={expanded ? true : undefined}
        aria-label={expanded ? `${model.alt}, expanded 3D view` : undefined}
      >
        {/* eslint-disable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex -- the stage is a labelled, focusable custom widget (role="application"): drag and arrow keys turn the piece (§6.9.1, §4.11). */}
        <div
          ref={stageRef}
          className={styles.stage}
          style={stageStyle}
          role="application"
          aria-roledescription="3D viewer"
          aria-label={`${model.alt}, 3D view. Drag or use the arrow keys to turn.`}
          aria-describedby={[model.descriptionId, honestyId].filter(Boolean).join(" ") || undefined}
          tabIndex={0}
          data-dragging={dragging ? "" : undefined}
          onPointerEnter={() => {
            if (cap.status === "ready" && cap.gate === "load") preloadModelViewer();
          }}
          onFocus={() => {
            if (cap.status === "ready" && cap.gate === "load") preloadModelViewer();
            if (slowTurning) stopSlowTurn();
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onDoubleClick={() => applyZoom(zoom >= maxZoom ? 1 : maxZoom)}
          onKeyDown={onStageKeyDown}
        >
          {/* eslint-enable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex */}
          {scriptReady && mounted ? (
            <model-viewer
              ref={viewerRef}
              className={styles.viewer}
              src={model.src}
              {...(model.ar?.iosPassed && model.iosSrc ? { "ios-src": model.iosSrc } : {})}
              alt=""
              aria-hidden="true"
              loading="eager"
              reveal="manual"
              interaction-prompt="none"
              disable-tap
              touch-action="pan-y"
              camera-orbit={cameraOrbit(0, framing.polarDeg, framing.radiusM / zoom)}
              min-camera-orbit={`auto auto ${(framing.radiusM / maxZoom).toFixed(4)}m`}
              max-camera-orbit={`auto auto ${framing.radiusM.toFixed(4)}m`}
              camera-target={`0m ${framing.targetY}m 0m`}
              field-of-view={`${framing.fovDeg}deg`}
              min-field-of-view={`${framing.fovDeg}deg`}
              max-field-of-view={`${framing.fovDeg}deg`}
              interpolation-decay={reduced ? "1" : "120"}
              orientation={orientation(0)}
              environment-image={model.environmentImage ?? "neutral"}
              tone-mapping="neutral"
              exposure="1"
              shadow-intensity="0"
              minimum-render-scale="0.5"
              {...(showAr ? { ar: true, "ar-modes": "webxr scene-viewer quick-look", "ar-scale": "fixed" as const, "ar-placement": model.ar?.placement ?? "floor" } : {})}
            />
          ) : null}
          <DemoImage className={styles.poster} src={model.poster} alt="" data-hidden={posterHidden ? "" : undefined} decoding="async" fetchPriority="low" draggable={false} />
          {dims}
          {showProgress ? (
            <div className={styles.progress} aria-hidden="true">
              <div className={styles.progressBar} style={{ transform: `scaleX(${Math.max(0.02, progress)})` }} />
            </div>
          ) : null}
          {cap.status === "ready" && cap.gate === "ask" && phase === "poster" ? (
            <div className={styles.gate}>
              <button
                type="button"
                className={styles.control}
                onClick={() => {
                  cap.optIn();
                  begin();
                }}
              >
                Load the 3D model · {sizeLabel}
              </button>
              {fallback !== undefined ? (
                <button type="button" className={styles.linkButton} onClick={() => goFallback("visitor-choice")}>
                  {fallbackName === "the 360° view" ? "Turn the 360° view instead" : "See the photographs instead"}
                </button>
              ) : null}
              <p className={styles.gateNote}>{gateNote(cap.reasons ?? [])}</p>
            </div>
          ) : null}
        </div>

        {live ? (
          <>
            <button type="button" className={`${styles.control} ${styles.iconOnly} ${styles.turn} ${styles.turnLeft}`} onClick={() => turnBy(-TURN.buttonStepDeg)} aria-label="Turn left">
              <Glyph name="left" />
            </button>
            <button type="button" className={`${styles.control} ${styles.iconOnly} ${styles.turn} ${styles.turnRight}`} onClick={() => turnBy(TURN.buttonStepDeg)} aria-label="Turn right">
              <Glyph name="right" />
            </button>
            <div className={styles.bar} role="toolbar" aria-label="3D view controls">
              {slowTurning ? (
                <button type="button" className={styles.control} onClick={stopSlowTurn}>
                  Pause
                </button>
              ) : null}
              <button type="button" className={`${styles.control} ${styles.iconOnly}`} onClick={() => applyZoom(zoom - ZOOM.step)} disabled={zoom <= ZOOM.min} aria-keyshortcuts="-" aria-label="Zoom out">
                <Glyph name="minus" />
              </button>
              <button type="button" className={`${styles.control} ${styles.iconOnly}`} onClick={() => applyZoom(zoom + ZOOM.step)} disabled={zoom >= maxZoom} aria-keyshortcuts="+" aria-label="Zoom in">
                <Glyph name="plus" />
              </button>
              <button type="button" className={styles.control} onClick={reset} aria-keyshortcuts="R" aria-label="Reset">
                <Glyph name="reset" />
                <span className={styles.wide} aria-hidden="true">Reset</span>
              </button>
              <button type="button" className={styles.control} aria-pressed={dimensionsOn} onClick={toggleDimensions}>
                Dimensions
              </button>
              {expanded ? (
                <button type="button" className={styles.control} onClick={() => closeExpand()} aria-label="Close">
                  <Glyph name="close" />
                  <span className={styles.wide} aria-hidden="true">Close</span>
                </button>
              ) : (
                <button ref={expandButtonRef} type="button" className={styles.control} onClick={openExpand} aria-label="Expand">
                  <Glyph name="expand" />
                  <span className={styles.wide} aria-hidden="true">Expand</span>
                </button>
              )}
            </div>
          </>
        ) : null}
        <p className={styles.expandedCaption}>
          <span>{model.stand?.caption ?? model.alt}</span>
          <span>{label}</span>
        </p>
      </div>

      {live ? (
        <div>
          <div
            ref={trackRef}
            className={styles.track}
            role="slider"
            tabIndex={0}
            aria-label="Angle"
            aria-valuemin={0}
            aria-valuemax={359}
            aria-valuenow={0}
            aria-valuetext="Front"
            aria-keyshortcuts="ArrowLeft ArrowRight Home"
            onKeyDown={onTrackKeyDown}
            style={{ "--angle": "0" } as CSSProperties}
          >
            <span className={styles.trackLine} />
            <span className={styles.trackThumb} style={{ left: "calc(var(--angle) * 100%)" }} />
          </div>
          <div className={styles.trackLabels} aria-hidden="true">
            <span>Front</span>
            <span>Left</span>
            <span>Back</span>
            <span>Right</span>
            <span>Front</span>
          </div>
          <p className={styles.hint} aria-hidden={interacted || undefined} style={interacted ? { visibility: "hidden" } : undefined}>
            Drag the piece or use the slider to turn it
          </p>
        </div>
      ) : null}

      <figcaption className={styles.captions}>
        <p id={honestyId} className={styles.honesty}>
          {label}
        </p>
        <p className={styles.caption}>
          {model.stand ? `${model.stand.caption} · ` : ""}
          {formatDimension("H", model.piece.heightMm)} · {formatDimension("W", model.piece.widthMm)}
        </p>
        {model.isDemo ? <p className={styles.caption}>Demonstration render</p> : null}
        {showBytes ? (
          <p className={styles.caption} aria-hidden="true">
            {formatProgress(progress * model.fileSizeBytes, model.fileSizeBytes)}
          </p>
        ) : null}
        {showSlowHint ? (
          <button type="button" className={styles.linkButton} onClick={() => goFallback("visitor-choice")}>
            {fallbackName === "the 360° view" ? "Turn the 360° view instead" : "See the photographs instead"}
          </button>
        ) : null}
      </figcaption>

      <div className={styles.arRow}>
        {showAr ? (
          <>
            <button type="button" className="btn btn-secondary" onClick={() => void launchAr()}>
              View in your space
            </button>
            <p className={styles.arLine}>{arText}</p>
          </>
        ) : arPlatform === "desktop" && model.ar && (model.ar.androidPassed || model.ar.iosPassed) ? (
          <p className={styles.arLine}>
            Open this page on your phone to place it in your room ·{" "}
            <button type="button" className={styles.linkButton} onClick={() => void copyLink()}>
              {copied ? "Link copied" : "Copy link"}
            </button>
          </p>
        ) : null}
      </div>

      <p id={statusId} className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
    </figure>
  );
}

/* -------------------------------------------------------------- helpers */

let arPlatformMemo: ArPlatform | null = null;
const noopSubscribe = () => () => {};
const serverArPlatform = (): ArPlatform => "none";
/** The AR path for this device, detected once on the client (never during server render). */
function clientArPlatform(): ArPlatform {
  if (arPlatformMemo) return arPlatformMemo;
  let quickLook = false;
  let coarse = false;
  try {
    quickLook = document.createElement("a").relList.supports("ar");
    coarse = window.matchMedia("(pointer: coarse)").matches;
  } catch {
    /* unsupported APIs mean no AR path */
  }
  arPlatformMemo = detectArPlatform({ userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints, quickLook, coarsePointer: coarse });
  return arPlatformMemo;
}

function fallbackNote(reason: PieceViewerFallbackReason | null, name: string): string {
  switch (reason) {
    case "no-webgl":
      return `3D is not available on this device — here is ${name}.`;
    case "stall":
      return `The 3D model stopped loading — here is ${name}.`;
    case "context-lost":
      return `The 3D view was interrupted — here is ${name}.`;
    case "load-failed":
      return `The 3D model could not load — here is ${name}.`;
    default:
      return "";
  }
}

function gateNote(reasons: readonly string[]): string {
  if (reasons.includes("save-data")) return "Data saver is on, so the model waits for you.";
  if (reasons.includes("slow-connection")) return "Your connection looks slow, so the model waits for you.";
  if (reasons.includes("memory")) return "This device has little memory, so the model waits for you.";
  return "Your viewing preference asks before loading 3D.";
}

/**
 * Marks everything outside `el` inert while the expanded viewer is open (an inert page behind the
 * top-layer dialog, §4.3.2). Walks up from `el`, marking siblings; returns a restore function.
 */
function inertOutside(el: HTMLElement): () => void {
  const changed: HTMLElement[] = [];
  let node: HTMLElement | null = el;
  while (node && node !== document.body) {
    const parent: HTMLElement | null = node.parentElement;
    if (!parent) break;
    for (const sibling of Array.from(parent.children)) {
      if (sibling !== node && sibling instanceof HTMLElement && !sibling.inert) {
        sibling.inert = true;
        changed.push(sibling);
      }
    }
    node = parent;
  }
  return () => {
    for (const s of changed) s.inert = false;
  };
}

type DimPoints = Record<"base" | "peak" | "left" | "right", { x: number; y: number }>;

/** Projects the dimension end points through model-viewer's hotspot positioning (positions only). */
function projectDimensionPoints(el: ModelViewerElement, model: PieceModel3D): DimPoints | null {
  const top = model.stand?.topM ?? 0;
  const h = model.piece.heightMm / 1000;
  const r = model.piece.widthMm / 2000;
  const points: Record<keyof DimPoints, string> = {
    base: `${r * 1.25}m ${top}m 0m`,
    peak: `${r * 1.25}m ${top + h}m 0m`,
    left: `${-r}m ${top - 0.012}m ${r * 1.1}m`,
    right: `${r}m ${top - 0.012}m ${r * 1.1}m`,
  };
  const out: Partial<DimPoints> = {};
  for (const [name, position] of Object.entries(points) as [keyof DimPoints, string][]) {
    const slot = `hotspot-dim-${name}`;
    if (!el.querySelector(`[slot="${slot}"]`)) {
      const s = document.createElement("span");
      s.slot = slot;
      s.dataset["position"] = position;
      s.hidden = true;
      el.appendChild(s);
    }
    const q = el.queryHotspot(slot);
    if (!q) return null;
    out[name] = { x: q.canvasPosition.x, y: q.canvasPosition.y };
  }
  return out.base && out.peak && out.left && out.right ? (out as DimPoints) : null;
}

/** Width and height lines as positioned HTML over the canvas: 1 px --ink on a --paper casing, cm and in. */
function dimensionOverlay(p: DimPoints, model: PieceModel3D): ReactNode {
  const line = (a: { x: number; y: number }, b: { x: number; y: number }, key: string) => (
    <g key={key}>
      <line className={styles.casing} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
    </g>
  );
  return (
    <div className={styles.dimensions} aria-hidden="true">
      <svg width="100%" height="100%">
        {line(p.base, p.peak, "h")}
        {line(p.left, p.right, "w")}
      </svg>
      <span className={styles.dimensionLabel} style={{ left: p.peak.x + 8, top: Math.min(p.base.y, p.peak.y) - 2 }}>
        {formatDimension("H", model.piece.heightMm)}
      </span>
      <span className={styles.dimensionLabel} style={{ left: (p.left.x + p.right.x) / 2 - 60, top: p.left.y + 10 }}>
        {formatDimension("W", model.piece.widthMm)}
      </span>
    </div>
  );
}

/** Line glyphs for the 3D controls: 16 px, 1.25 px stroke, currentColor. */
function Glyph({ name }: { name: "left" | "right" | "minus" | "plus" | "reset" | "expand" | "close" }) {
  const d: Record<typeof name, string> = {
    left: "M10 3 5 8l5 5",
    right: "M6 3l5 5-5 5",
    minus: "M3 8h10",
    plus: "M3 8h10M8 3v10",
    reset: "M3.5 8a4.5 4.5 0 1 0 1.3-3.2M3.5 2.5v2.8h2.8",
    expand: "M9.5 2.5h4v4M6.5 13.5h-4v-4M13.5 2.5 9 7M2.5 13.5 7 9",
    close: "M3.5 3.5l9 9M12.5 3.5l-9 9",
  };
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} aria-hidden="true">
      <path d={d[name]} fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="square" />
    </svg>
  );
}
