"use client";

/**
 * Header states A–D (§4.3, §5B.5). One passive scroll listener, throttled to rAF, that writes only
 * `html[data-header]` ("full" | "lintel" | "hidden"); CSS does everything else, including
 * --header-offset. A (transparent) vs B (solid) is decided in CSS from the hero's data-header-tone.
 *
 * - Lintel: past the hero sentinel ([data-hero-sentinel] at the bottom of the hero media), or past 120 px.
 * - Hidden: 120 px or more of continuous down-scroll while in the lintel; returns on scroll up.
 * - Direction changes under 12 px are ignored. State changes are suppressed for 400 ms after a route
 *   change, a hash jump, history restoration or focus moving to an element outside the header (so the
 *   scroll that focus causes never brings the header back over the focused control).
 * - Never hidden under Calm, while a menu, sheet or dialog is open, while focus is inside the header, or
 *   when the page sets html[data-header-lock] (Atlas, sticky commission bar).
 */
import { useEffect } from "react";
import { SHELL_EVENTS } from "./route-state";

export type HeaderState = "full" | "lintel" | "hidden";

export const LINTEL_THRESHOLD_PX = 120;
export const HIDE_AFTER_PX = 120;
export const DIRECTION_SLOP_PX = 12;
export const SUPPRESS_MS = 400;

export interface HeaderInputs {
  current: HeaderState;
  /** Past the hero sentinel (or past 120 px when there is no hero). */
  beyond: boolean;
  /** Continuous downward travel since the last upward move, px. */
  downRun: number;
  /** Last significant direction. */
  direction: "up" | "down" | "none";
  canHide: boolean;
}

/** Pure transition function (unit-tested in header-controller.test.ts). */
export function nextHeaderState({ current, beyond, downRun, direction, canHide }: HeaderInputs): HeaderState {
  if (!beyond) return "full";
  if (!canHide) return "lintel";
  if (direction === "up") return "lintel";
  if (current === "hidden") return "hidden";
  return downRun >= HIDE_AFTER_PX ? "hidden" : "lintel";
}

function headerElement(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-site-header]");
}

function canHideNow(html: HTMLElement): boolean {
  if (html.getAttribute("data-motion") === "reduced") return false;
  if (html.hasAttribute("data-menu-open") || html.hasAttribute("data-header-lock")) return false;
  if (document.querySelector('[role="dialog"][data-state="open"]')) return false;
  const header = headerElement();
  if (header && header.contains(document.activeElement)) return false;
  return true;
}

export function HeaderController() {
  useEffect(() => {
    const html = document.documentElement;
    let state: HeaderState = (html.getAttribute("data-header") as HeaderState | null) ?? "full";
    let anchorY = window.scrollY;
    let downRun = 0;
    let direction: HeaderInputs["direction"] = "none";
    let suppressUntil = 0;
    let frame = 0;
    let pastHero: boolean | null = null;
    let observer: IntersectionObserver | null = null;

    const write = (next: HeaderState) => {
      if (next === state) return;
      state = next;
      html.setAttribute("data-header", next);
    };

    const evaluate = () => {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      const beyond = pastHero ?? y > LINTEL_THRESHOLD_PX;
      if (performance.now() < suppressUntil) {
        anchorY = y;
        downRun = 0;
        write(beyond ? (state === "hidden" ? "hidden" : "lintel") : "full");
        return;
      }
      const delta = y - anchorY;
      if (Math.abs(delta) >= DIRECTION_SLOP_PX) {
        if (delta > 0) {
          downRun = direction === "down" ? downRun + delta : delta;
          direction = "down";
        } else {
          downRun = 0;
          direction = "up";
        }
        anchorY = y;
      }
      write(nextHeaderState({ current: state, beyond, downRun, direction, canHide: canHideNow(html) }));
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(evaluate);
    };

    const observeHero = () => {
      observer?.disconnect();
      observer = null;
      pastHero = null;
      const sentinel = document.querySelector("[data-hero-sentinel]");
      if (!sentinel || typeof IntersectionObserver === "undefined") return;
      const headerHeight = headerElement()?.offsetHeight ?? 0;
      observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry) return;
          pastHero = !entry.isIntersecting && entry.boundingClientRect.top < headerHeight;
          schedule();
        },
        { rootMargin: `-${headerHeight}px 0px 0px 0px` },
      );
      observer.observe(sentinel);
    };

    const suppress = () => {
      suppressUntil = performance.now() + SUPPRESS_MS;
      downRun = 0;
      direction = "none";
      anchorY = window.scrollY;
    };

    const onRoute = () => {
      suppress();
      observeHero();
      schedule();
    };

    // Focus entering a hidden header brings it back as the lintel. Focus anywhere else freezes the state
    // briefly: the browser has just scrolled the focused control into view against the current header
    // offset, so that scroll (which can be upward, e.g. with the consent panel's scroll-padding) must not
    // reveal the header on top of it (WCAG 2.4.11).
    const onFocusIn = (event: FocusEvent) => {
      const header = headerElement();
      if (header && event.target instanceof Node && header.contains(event.target)) {
        if (state === "hidden") write("lintel");
        return;
      }
      suppress();
    };

    observeHero();
    evaluate();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("hashchange", suppress);
    window.addEventListener("popstate", suppress);
    window.addEventListener(SHELL_EVENTS.routeChange, onRoute);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("hashchange", suppress);
      window.removeEventListener("popstate", suppress);
      window.removeEventListener(SHELL_EVENTS.routeChange, onRoute);
      document.removeEventListener("focusin", onFocusIn);
      html.removeAttribute("data-header");
    };
  }, []);

  return null;
}
