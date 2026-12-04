"use client";
/** Return time: the edge rule rewrites here with ?until=<ISO 8601>; shown in India time (read in the browser). */
import { useSearchParams } from "next/navigation";
import { maintenanceCopy } from "@/messages/en/shell";

export function ReturnTime() {
  const raw = useSearchParams().get("until");
  const until = raw ? new Date(raw) : null;
  if (!until || Number.isNaN(until.getTime())) return <p>{maintenanceCopy.returnUnknown}</p>;
  const when = new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(until);
  return <p>{maintenanceCopy.returnAt(when)}</p>;
}
