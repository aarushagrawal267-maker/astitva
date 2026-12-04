import { formatMoney, money } from "@/lib/money";

/** Formats integer paise as INR with Indian grouping. */
export function formatInr(amountMinor: number): string {
  return formatMoney(money(amountMinor, "INR"));
}
