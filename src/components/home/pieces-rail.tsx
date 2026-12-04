"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

const KEY = "astitva.home.rail";

/**
 * Mobile and tablet rail for "Pieces of the house" (§5B.3 chapter 4): scroll-snap, a "1 / 4" counter,
 * Previous / Next buttons and an end card. Back restores the position (sessionStorage). At 1024 px and
 * up the same markup is laid out as the salon hang by CSS, and the controls are hidden.
 */
export function PiecesRail({ count, children }: { count: number; children: ReactNode }) {
  const ref = useRef<HTMLOListElement>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    try {
      const saved = Number(sessionStorage.getItem(KEY));
      if (saved > 0) el.scrollLeft = saved;
    } catch {
      /* storage unavailable */
    }
    const onScroll = () => {
      const first = el.firstElementChild as HTMLElement | null;
      const w = first ? first.offsetWidth : el.clientWidth;
      setIndex(Math.min(count - 1, Math.round(el.scrollLeft / Math.max(1, w))));
      try {
        sessionStorage.setItem(KEY, String(Math.round(el.scrollLeft)));
      } catch {
        /* ignore */
      }
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [count]);

  const go = (dir: -1 | 1) => {
    const el = ref.current;
    if (!el) return;
    const items = Array.from(el.children) as HTMLElement[];
    const target = items[Math.max(0, Math.min(items.length - 1, index + dir))];
    if (!target) return;
    const reduce = document.documentElement.getAttribute("data-motion") !== "full";
    el.scrollTo({ left: target.offsetLeft - el.offsetLeft, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <div className="home-rail">
      <ol ref={ref} className="home-hang" aria-label="Pieces of the house">
        {children}
      </ol>
      <div className="home-rail-controls">
        <p className="type-small type-numerals" aria-live="polite">
          <span className="sr-only">Piece </span>
          {Math.min(index + 1, count)} / {count}
        </p>
        <div className="home-rail-buttons">
          <button type="button" className="btn btn-text" onClick={() => go(-1)} disabled={index === 0}>
            Previous
          </button>
          <button type="button" className="btn btn-text" onClick={() => go(1)} disabled={index >= count}>
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
