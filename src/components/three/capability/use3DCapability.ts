"use client";

/**
 * use3DCapability (§6.9 item 3, §6.9.1, §6.14): one hook for both 3D islands, run on the client before
 * any 3D download. The server always renders the poster and text, and this hook reports `pending`
 * until it has run, so hydration never mismatches.
 *
 * Reads: WebGL 2 (throwaway context), deviceMemory, Save-Data, the connection hint, the Viewing
 * preferences "3D" setting (html[data-3d]), the motion policy (html[data-motion], Calm included), the
 * `lite` tier from the first-idle probe (html[data-tier]) and this visit's opt-in / opt-out. Reduced
 * motion never changes the tier; it only sets `motion` (no auto-rotate, no inertia, cuts).
 */
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { parseMotion, resolve3DCapability, type Capability, type MotionPolicy3D, type SessionChoice } from "./capability";
import { readCapabilitySignals, readSessionChoice, writeSessionChoice } from "./probe";

export type Use3DCapability =
  | ({ status: "pending"; motion: MotionPolicy3D; saveData: boolean } & Partial<Capability> & Controls)
  | ({ status: "ready"; motion: MotionPolicy3D; saveData: boolean } & Capability & Controls);

interface Controls {
  /** The visitor pressed "Load the 3D model · [size]": remembered for this visit. */
  optIn: () => void;
  /** The visitor chose photographs or the 360° view instead: remembered for this visit. */
  optOut: () => void;
}

const ATTRS = ["data-3d", "data-motion", "data-tier"];

function subscribeHtml(onChange: () => void): () => void {
  if (typeof MutationObserver === "undefined") return () => {};
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ATTRS });
  return () => observer.disconnect();
}
const htmlSnapshot = () => ATTRS.map((a) => document.documentElement.getAttribute(a) ?? "").join("|");
const serverSnapshot = () => "";

export function use3DCapability(): Use3DCapability {
  // Re-resolve when the preferences script or the Viewing preferences sheet changes the attributes.
  const html = useSyncExternalStore(subscribeHtml, htmlSnapshot, serverSnapshot);
  const [mounted, setMounted] = useState(false);
  const [choice, setChoice] = useState<SessionChoice | undefined>(undefined);

  useEffect(() => {
    // Client-only signals are read after hydration so the server and first client render agree.
    setChoice(readSessionChoice());
    setMounted(true);
  }, []);

  const optIn = useCallback(() => {
    writeSessionChoice("opt-in");
    setChoice("opt-in");
  }, []);
  const optOut = useCallback(() => {
    writeSessionChoice("opt-out");
    setChoice("opt-out");
  }, []);

  return useMemo<Use3DCapability>(() => {
    const motion = parseMotion(html.split("|")[1] || null);
    if (!mounted) return { status: "pending", motion, saveData: false, optIn, optOut };
    const signals = readCapabilitySignals(choice);
    return { status: "ready", motion, saveData: signals.saveData, ...resolve3DCapability(signals), optIn, optOut };
  }, [html, mounted, choice, optIn, optOut]);
}
