"use client";

/**
 * SpinSetViewer — the 360° view (§5A.6 fallback chain, §6.9 "plain React with the shared image
 * loader; no WebGL"). Frame 0 is server-rendered as a plain image; the remaining frames load
 * progressively on intent (pointer, focus or opening the tab), never before. Drag turns (a full-width
 * drag is 180°, the first 8 px lock the axis so vertical swipes scroll the page); ←/→ step one frame,
 * Shift steps 90°, Home returns to the front. The stage is a `role="slider"` (0–359).
 */
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { DEMO_RENDER_CAPTION } from "@/components/system/demo";
import { angleLabel, lockAxis, type AxisLock } from "../piece-viewer/viewer-logic";
import { angleForFrame, dragToAngle, frameForAngle, loadOrder, nearestLoaded } from "./spin-logic";

export interface SpinSetViewerProps {
  /** Frame URLs in turntable order, frame 0 = front (36–72 frames). */
  frames: readonly string[];
  alt: string;
  /** Load every frame immediately (the tab is open). Otherwise frames load on first intent. */
  eager?: boolean;
  isDemo?: boolean;
  /** Caption under the frame (e.g. "Demonstration render — not an ASTITVA piece"). */
  caption?: string;
  /** What the frames are, after their count in the caption ("36 photographs"; "views" for rendered frames). */
  frameNoun?: string;
  /** Width / height of the frames (4:5 by default). */
  aspect?: number;
  className?: string;
}

export function SpinSetViewer({ frames, alt, eager = false, isDemo = false, caption, frameNoun = "photographs", aspect = 0.8, className }: SpinSetViewerProps) {
  const count = frames.length;
  const [angle, setAngle] = useState(0);
  const [loaded, setLoaded] = useState<ReadonlySet<number>>(() => new Set([0]));
  const [wantAll, setWantAll] = useState(eager);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; angle: number; axis: AxisLock } | null>(null);

  // Progressive loading in bisection order, a few at a time.
  useEffect(() => {
    if (!wantAll || count === 0) return;
    let cancelled = false;
    const order = loadOrder(count).filter((i) => i !== 0);
    const images: HTMLImageElement[] = [];
    let cursor = 0;
    const next = () => {
      if (cancelled || cursor >= order.length) return;
      const index = order[cursor++];
      if (index === undefined) return;
      const src = frames[index];
      if (!src) return next();
      const img = new Image();
      images.push(img);
      img.decoding = "async";
      img.onload = () => {
        if (cancelled) return;
        setLoaded((prev) => new Set(prev).add(index));
        next();
      };
      img.onerror = () => next();
      img.src = src;
    };
    for (let k = 0; k < 4; k++) next();
    return () => {
      cancelled = true;
      for (const img of images) img.src = "";
    };
  }, [wantAll, count, frames]);

  const intent = useCallback(() => setWantAll(true), []);
  const index = nearestLoaded(frameForAngle(angle, count), loaded, count);
  const shown = frames[index] ?? frames[0] ?? "";
  const deg = Math.round(((angle % 360) + 360) % 360) % 360;

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    intent();
    if (e.button !== 0) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, angle, axis: null };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (d.axis === null) {
      d.axis = lockAxis(dx, e.clientY - d.y);
      if (d.axis === "turn") {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
      } else if (d.axis === "scroll") {
        drag.current = null;
        return;
      }
    }
    if (d.axis === "turn") setAngle(dragToAngle(d.angle, dx, e.currentTarget.clientWidth));
  };
  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
    setDragging(false);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 90 : 360 / Math.max(1, count);
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") next = angle + step;
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = angle - step;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = angleForFrame(count - 1, count);
    if (next === null) return;
    e.preventDefault();
    intent();
    setAngle(next);
  };

  return (
    <figure className={className} style={{ margin: 0 }} data-spin-set="">
      <div
        role="slider"
        tabIndex={0}
        aria-label={`${alt}, 360° view`}
        aria-valuemin={0}
        aria-valuemax={359}
        aria-valuenow={deg}
        aria-valuetext={angleLabel(deg)}
        onPointerEnter={intent}
        onFocus={intent}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onKeyDown={onKeyDown}
        className="relative w-full select-none overflow-hidden bg-paper outline-none focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-focus"
        style={{ aspectRatio: `${aspect}`, touchAction: "pan-y", cursor: dragging ? "grabbing" : "grab" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- frames swap per pointer move; next/image would re-request sizes */}
        <img src={shown} alt="" className="absolute inset-0 h-full w-full object-contain" draggable={false} decoding="async" />
      </div>
      <figcaption className="mt-3 grid gap-0.5 type-caption">
        <span>
          {angleLabel(deg).split(",")[0]} · Drag, or use the arrow keys, to turn · {count} {frameNoun}
        </span>
        {caption ? <span>{caption}</span> : null}
        {isDemo ? <span>{DEMO_RENDER_CAPTION}</span> : null}
      </figcaption>
    </figure>
  );
}
