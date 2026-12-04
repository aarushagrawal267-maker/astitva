"use client";
/**
 * "Checked" time on a verdict: the moment this browser opened the answer, in India time. Rendered
 * only after hydration, so a prerendered (static) page never shows a build-time timestamp.
 */
import { useState, useSyncExternalStore } from "react";

const noop = () => () => {};
const format = (d: Date) => d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) + " IST";

export function CheckedAt() {
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const [at] = useState(() => new Date());
  return <>{hydrated ? format(at) : "Just now"}</>;
}
