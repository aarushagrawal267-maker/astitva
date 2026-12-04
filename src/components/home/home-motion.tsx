"use client";

import { useEffect } from "react";

/**
 * The one small observer island on Home (§5B.3 "Motion and bundle"): no Motion, no three.js.
 * - Time-triggered reveals: one IntersectionObserver at 0.5 sets data-state="in" (CSS transitions).
 * - The Sutra rail: marks the current step (aria-current="step"), passed steps, and draws the rail
 *   segment where CSS view-timelines are unsupported.
 * - A 1500 ms safety timeout shows anything still pending; elements in view at hydration never animate.
 * - Ends the lamp-warm layer on any input.
 */
export function HomeMotion() {
  useEffect(() => {
    const root = document.documentElement;
    const endLamp = () => root.setAttribute("data-lamp", "done");
    const lampTimer = window.setTimeout(endLamp, 700);
    const inputs = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    inputs.forEach((t) => window.addEventListener(t, endLamp, { once: true, passive: true }));

    const pending = Array.from(document.querySelectorAll<HTMLElement>("[data-home-reveal]"));
    const vh = window.innerHeight;
    for (const el of pending) {
      const r = el.getBoundingClientRect();
      if (r.top < vh && r.bottom > 0) el.dataset.state = "in";
    }
    root.setAttribute("data-home-js", "");

    const reveal = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            (e.target as HTMLElement).dataset.state = "in";
            reveal.unobserve(e.target);
          }
        }
      },
      { threshold: 0.5 },
    );
    pending.filter((el) => el.dataset.state !== "in").forEach((el) => reveal.observe(el));
    const safety = window.setTimeout(() => {
      pending.forEach((el) => (el.dataset.state = "in"));
    }, 1500);

    // The Sutra: current step follows the step text crossing the middle of the viewport.
    const steps = Array.from(document.querySelectorAll<HTMLElement>("[data-sutra-step]"));
    const ticks = new Map(
      Array.from(document.querySelectorAll<HTMLAnchorElement>("[data-sutra-tick]")).map((a) => [a.dataset.sutraTick, a] as const),
    );
    const sutra = document.querySelector<HTMLElement>("[data-sutra]");
    const setCurrent = (index: number) => {
      steps.forEach((s, i) => {
        const key = s.dataset.sutraStep;
        const tick = key ? ticks.get(key) : undefined;
        s.dataset.state = i <= index ? "in" : s.dataset.state ?? "";
        if (!tick) return;
        tick.dataset.tick = i < index ? "passed" : i === index ? "current" : "future";
        if (i === index) tick.setAttribute("aria-current", "step");
        else tick.removeAttribute("aria-current");
      });
      if (sutra) {
        sutra.dataset.current = String(index + 1);
        sutra.style.setProperty("--sutra-progress", String(steps.length > 1 ? index / (steps.length - 1) : 1));
      }
    };
    const stepObserver = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const i = steps.indexOf(e.target as HTMLElement);
          if (i >= 0) setCurrent(i);
        }
      },
      { rootMargin: "-45% 0px -45% 0px", threshold: 0 },
    );
    steps.forEach((s) => stepObserver.observe(s));

    // Unstick a step's text when it overflows (zoom), per §5B.4.
    const resize = new ResizeObserver((entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement;
        el.dataset.overflow = el.scrollHeight > window.innerHeight - 120 ? "true" : "false";
      }
    });
    document.querySelectorAll<HTMLElement>("[data-sutra-sticky]").forEach((el) => resize.observe(el));

    return () => {
      window.clearTimeout(lampTimer);
      window.clearTimeout(safety);
      inputs.forEach((t) => window.removeEventListener(t, endLamp));
      reveal.disconnect();
      stepObserver.disconnect();
      resize.disconnect();
    };
  }, []);
  return null;
}
