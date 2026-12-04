"use client";

import { useSyncExternalStore } from "react";
import { readMotionPolicy, type MotionPolicy } from "./policy";

function subscribe(onChange: () => void): () => void {
  if (typeof MutationObserver === "undefined") return () => {};
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  return () => observer.disconnect();
}

const getSnapshot = () => readMotionPolicy();
/** During server render and hydration nothing animates, so the safe answer is `reduced`. */
const getServerSnapshot = (): MotionPolicy => "reduced";

/**
 * `full`, `lite` or `reduced`, from html[data-motion] (§6.8). The head script resolves it before paint
 * from the visitor's Motion choice, then the OS setting, then the device tier; PreferencesSync keeps it
 * current. Use with the helpers in ./policy for every JS animation, the hallmarks and the 3D layer.
 */
export function useMotionPolicy(): MotionPolicy {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
