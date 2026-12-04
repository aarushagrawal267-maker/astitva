"use client";

/**
 * use3DCapability (§6.9 item 3, §6.9.1, §6.14): one hook for both 3D islands, run on the client before
 * any 3D download. The server always renders the poster and text, and this hook reports `pending`
 * during server render and hydration, so markup never mismatches.
 *
 * Reads: WebGL 2 (throwaway context), deviceMemory, Save-Data, the connection hint, the Viewing
 * preferences "3D" setting (html[data-3d]), the motion policy (html[data-motion], Calm included), the
 * `lite` tier from the first-idle probe (html[data-tier]) and this visit's opt-in / opt-out. Reduced
 * motion never changes the tier; it only sets `motion` (no auto-rotate, no inertia, cuts).
 */
import { useMemo, useSyncExternalStore } from "react";
import { parseMotion, resolve3DCapability, type Capability, type MotionPolicy3D, type SessionChoice } from "./capability";
import { readCapabilitySignals, readSessionChoice, writeSessionChoice } from "./probe";

interface Controls {
  /** The visitor pressed "Load the 3D model · [size]": remembered for this visit. */
  optIn: () => void;
  /** The visitor chose photographs or the 360° view instead: remembered for this visit. */
  optOut: () => void;
}

export type Use3DCapability =
  | ({ status: "pending"; motion: MotionPolicy3D; saveData: boolean } & Partial<Capability> & Controls)
  | ({ status: "ready"; motion: MotionPolicy3D; saveData: boolean } & Capability & Controls);

const ATTRS = ["data-3d", "data-motion", "data-tier"] as const;

/* html attributes (set before first paint by the preferences head script; updated by PreferencesSync) */
function subscribeHtml(onChange: () => void): () => void {
  if (typeof MutationObserver === "undefined") return () => {};
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: [...ATTRS] });
  return () => observer.disconnect();
}
const htmlSnapshot = () => ATTRS.map((a) => document.documentElement.getAttribute(a) ?? "").join("|");
const htmlServerSnapshot = () => "";

/* this visit's choice: a tiny store over sessionStorage shared by every island on the page */
const choiceListeners = new Set<() => void>();
let choiceMemo: SessionChoice | undefined | null = null; // null = not read yet
function subscribeChoice(onChange: () => void): () => void {
  choiceListeners.add(onChange);
  return () => choiceListeners.delete(onChange);
}
function choiceSnapshot(): SessionChoice | undefined {
  if (choiceMemo === null) choiceMemo = readSessionChoice();
  return choiceMemo;
}
function setChoice(choice: SessionChoice): void {
  writeSessionChoice(choice);
  choiceMemo = choice;
  for (const l of choiceListeners) l();
}
const optIn = () => setChoice("opt-in");
const optOut = () => setChoice("opt-out");

/* hydration flag without an effect */
const noopSubscribe = () => () => {};
const clientTrue = () => true;
const serverFalse = () => false;

export function use3DCapability(): Use3DCapability {
  const html = useSyncExternalStore(subscribeHtml, htmlSnapshot, htmlServerSnapshot);
  const choice = useSyncExternalStore(subscribeChoice, choiceSnapshot, () => undefined);
  const hydrated = useSyncExternalStore(noopSubscribe, clientTrue, serverFalse);

  return useMemo<Use3DCapability>(() => {
    // Until hydrated nothing animates and nothing downloads.
    if (!hydrated) return { status: "pending", motion: "reduced", saveData: false, optIn, optOut };
    const motion = parseMotion(html.split("|")[1] || null);
    const signals = readCapabilitySignals(choice);
    return { status: "ready", motion, saveData: signals.saveData, ...resolve3DCapability(signals), optIn, optOut };
  }, [html, hydrated, choice]);
}
