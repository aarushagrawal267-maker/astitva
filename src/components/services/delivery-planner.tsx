"use client";

import NextLink from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId, useSyncExternalStore } from "react";
import { Button, Field, Input, Select } from "@/components/ui";
import { getCraft, getPieces, placeLabel } from "@/content";
import { asset } from "@/lib/asset";
import { formatMoney } from "@/lib/money";

/**
 * Planner pieces come from the content layer (demonstration records; figures are illustrative). Longest making
 * time is the upper lead-time bound. The content layer has no maker-capacity data yet, so no piece
 * is marked over capacity.
 */
const PIECES = getPieces().map((p) => {
  const craft = getCraft(p.craftSlug);
  return {
    slug: p.slug,
    name: p.title,
    // Craft and region, never the internal maker label; a region still to be confirmed is left out.
    meta: [craft?.name, craft ? placeLabel(craft.region, craft.state) : ""].filter(Boolean).join(" · "),
    price: formatMoney(p.price),
    thumb: asset(p.images.card || p.images.hero),
    makingMaxDays: p.leadWeeks[1] * 7,
    overCapacity: false,
  };
});

const QC_DAYS = 3;
const BUFFER_DAYS = 4;
/** Delivery is across India today; worldwide delivery opens soon (shell promise, FAQ and Terms). */
const SHIPPING: Record<string, number> = {
  India: 6,
};

const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
const DAY_MS = 864e5;

const noopSubscribe = () => () => undefined;
/** Start of today (UTC day), stable for the whole day so the snapshot does not change on every render. */
const todaySnapshot = () => Math.floor(Date.now() / DAY_MS) * DAY_MS;

export function DeliveryPlanner() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const statusId = useId();
  // Delivery windows depend on today, so they are computed in the browser only (null on the server).
  const today = useSyncExternalStore(noopSubscribe, todaySnapshot, () => null);
  const to = params.get("to") ?? "";
  const arrive = params.get("arrive") ?? "";
  const shipping = SHIPPING[to];
  const target = arrive ? new Date(`${arrive}T23:59:59`) : null;

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const q = new URLSearchParams();
    const t = String(fd.get("to") ?? "");
    const a = String(fd.get("arrive") ?? "");
    if (t) q.set("to", t);
    if (a) q.set("arrive", a);
    router.replace(`${pathname}${q.size ? `?${q}` : ""}#planner`, { scroll: false });
  }

  const rows = PIECES.filter((p) => !p.overCapacity).map((p) => {
    if (shipping === undefined || today === null)
      return { ...p, window: null as null | [Date, Date], fits: true };
    const min = new Date(today + (Math.round(p.makingMaxDays * 0.7) + QC_DAYS + 2) * DAY_MS);
    const max = new Date(today + (p.makingMaxDays + QC_DAYS + shipping + BUFFER_DAYS) * DAY_MS);
    return { ...p, window: [min, max] as [Date, Date], fits: target ? max <= target : true };
  });
  const shown = rows.filter((r) => r.fits); // filter, never re-sort (§3.15.1)
  const hidden = rows.length - shown.length;

  return (
    <div>
      <form
        onSubmit={onSubmit}
        className="grid items-end gap-4 border-y border-line py-6 md:grid-cols-[1fr_1fr_auto]"
        aria-label="Delivery planner"
      >
        <Field label="Deliver to" id="planner-to" hint="Across India today; worldwide delivery opens soon.">
          <Select name="to" defaultValue={to}>
            <option value="">Choose a country</option>
            {Object.keys(SHIPPING).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <Field label="Arrive by" id="planner-arrive" optional>
          <Input type="date" name="arrive" defaultValue={arrive} />
        </Field>
        <Button type="submit" variant="secondary">
          Show what can arrive
        </Button>
      </form>
      <p id={statusId} role="status" className="mt-4 text-small text-text-muted">
        {shipping === undefined
          ? "Set a delivery country to see estimated arrival dates."
          : target
            ? `${shown.length} of ${rows.length} can arrive by ${fmt.format(target)}; ${hidden} hidden.`
            : `Showing estimated arrival for ${to}.`}
      </p>
      {shown.length === 0 ? (
        <div className="mt-6 border border-line bg-surface-raised p-6">
          <p className="font-serif text-h4 text-text">No piece here can arrive by that date.</p>
          <p className="mt-2 text-body text-text">
            Give it as a commission. A letter names the maker once they accept (&ldquo;Awaiting your
            maker&rdquo; before that), with a QR code to the making journal. The piece follows later.
          </p>
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-line border-y border-line" aria-describedby={statusId}>
          {shown.map((r) => (
            <li key={r.slug} className="flex items-center gap-4 py-4">
              {/* eslint-disable-next-line @next/next/no-img-element -- static export: a small decorative thumbnail */}
              <img
                src={r.thumb}
                alt=""
                width={64}
                height={64}
                loading="lazy"
                decoding="async"
                className="size-16 shrink-0 bg-plate object-contain"
              />
              <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <div className="min-w-0">
                  <p className="m-0 font-serif text-card-title text-text">
                    <NextLink href={`/piece/${r.slug}`} prefetch={false} className="link">
                      {r.name}
                    </NextLink>
                  </p>
                  <p className="m-0 text-small text-text-muted">{r.meta ? `${r.meta} · ${r.price}` : r.price}</p>
                </div>
                <p className="m-0 text-small text-text type-numerals">
                  {r.window
                    ? `Arrives ${fmt.format(r.window[0])} – ${fmt.format(r.window[1])}`
                    : `Up to ${Math.ceil(r.makingMaxDays / 7)} weeks’ making`}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-caption text-text-muted">
        Estimate = longest making time + {QC_DAYS} days quality check + longest shipping time + a{" "}
        {BUFFER_DAYS}-day house buffer. Makers whose queue is full are left out.
      </p>
    </div>
  );
}
