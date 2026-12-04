import type { Money, Piece } from "@/content/types";

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export function formatMoney(m: Money): string {
  return inr.format(m.amountMinor / 100);
}

export function editionLabel(e: Piece["edition"]): string {
  if (e.kind === "ONE_OF_A_KIND") return "One of a kind";
  if (e.kind === "LIMITED") return `Limited edition of ${e.size ?? "—"}`;
  return "Made to order";
}

/** ONE_OF_A_KIND already taken: shown as a record, not offered. */
export function isCommissioned(p: Piece): boolean {
  return p.edition.kind === "ONE_OF_A_KIND" && (p.edition.taken ?? 0) > 0;
}

export function isSoldOut(p: Piece): boolean {
  return p.edition.kind === "LIMITED" && p.edition.size !== undefined && (p.edition.taken ?? 0) >= p.edition.size;
}

const QC_DAYS = 5;
const SHIP_DAYS_MAX = 7;
const BUFFER_DAYS = 4;

/** Making maximum + QC + shipping maximum + buffer (§3.4 item 6), rounded to the Monday of that week. */
export function estimatedWeekOf(p: Pick<Piece, "leadWeeks">, from: Date = new Date()): string {
  const d = new Date(from);
  d.setDate(d.getDate() + p.leadWeeks[1] * 7 + QC_DAYS + SHIP_DAYS_MAX + BUFFER_DAYS);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

export function cmToIn(cm: number): string {
  return (cm / 2.54).toFixed(1);
}

export function ledgerRows(p: Piece) {
  const l = p.ledger;
  const total = l.artisan + l.materials + l.packaging + l.overhead + l.taxes;
  const rows = [
    { key: "artisan", label: "Artisan pay", minor: l.artisan },
    { key: "materials", label: "Materials", minor: l.materials },
    { key: "packaging", label: "Packaging & insurance", minor: l.packaging },
    { key: "overhead", label: "ASTITVA overhead & margin", minor: l.overhead },
    { key: "taxes", label: "Taxes (GST)", minor: l.taxes },
  ];
  const exTax = total - l.taxes;
  const artisanShare = exTax > 0 ? Math.round((l.artisan / exTax) * 100) : 0;
  return { rows, total, artisanShare };
}
