"use client";

/**
 * Shared reveal utility (§5.9 Reveal, §6.8): one IntersectionObserver, time-triggered (never
 * scroll-scrubbed). Elements already in the viewport when registered never animate. The hidden state
 * exists only under html[data-js] with motion allowed (components.css), and a 1500 ms safety timeout
 * shows anything still pending. Editorial text only: never product cards, prices, labels, captions or
 * photographs of pieces.
 */
import { useEffect, useRef, type RefObject } from "react";
import { readMotionPolicy } from "./policy";

const SAFETY_MS = 1500;
let observer: IntersectionObserver | null = null;

function show(el: Element) {
  el.setAttribute("data-reveal", "in");
  observer?.unobserve(el);
}

function getObserver(): IntersectionObserver {
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) if (entry.isIntersecting) show(entry.target);
    },
    { rootMargin: "0px 0px -10% 0px", threshold: 0.01 },
  );
  return observer;
}

/** Registers an element; returns a cleanup. */
export function registerReveal(el: HTMLElement): () => void {
  const inView = el.getBoundingClientRect().top < window.innerHeight;
  if (inView || readMotionPolicy() !== "full" || typeof IntersectionObserver === "undefined") {
    el.setAttribute("data-reveal", "static");
    return () => {};
  }
  el.setAttribute("data-reveal", "pending");
  getObserver().observe(el);
  const safety = window.setTimeout(() => {
    if (el.getAttribute("data-reveal") === "pending" && el.getBoundingClientRect().top < window.innerHeight) show(el);
  }, SAFETY_MS);
  return () => {
    window.clearTimeout(safety);
    observer?.unobserve(el);
  };
}

export function useReveal<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    return el ? registerReveal(el) : undefined;
  }, []);
  return ref;
}
