/** Certificate publicCode helpers (§14.2): 12 Crockford base32 chars + 1 mod-37 check char. Pure; safe on server and client. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const CHECK = ALPHABET + "*~$=U";

export type CodeShape = "empty" | "partial" | "valid" | "mistyped" | "serial" | "order";

/** Uppercase, drop separators, read I/L as 1 and O as 0 (§5B.12). */
export function normaliseCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, "").replace(/[IL]/g, "1").replace(/O/g, "0");
}

export function checkCharFor(body: string): string | null {
  let n = 0;
  for (const ch of body) {
    const v = ALPHABET.indexOf(ch);
    if (v < 0) return null;
    n = (n * 32 + v) % 37;
  }
  return CHECK[n] ?? null;
}

export function formatCode(norm: string): string {
  return [norm.slice(0, 4), norm.slice(4, 8), norm.slice(8, 12), norm.slice(12, 13)].filter(Boolean).join("-");
}

export function classifyCode(raw: string): CodeShape {
  const t = raw.trim().toUpperCase();
  if (!t) return "empty";
  if (/^AST-[A-Z]{2,5}-\d{4}-\d{5}$/.test(t)) return "serial";
  if (/^AST-[0-9A-Z]{8}$/.test(t)) return "order";
  const n = normaliseCode(t);
  if (n.length < 13) return /^[0-9A-Z]*$/.test(n) ? "partial" : "mistyped";
  if (n.length > 13) return "mistyped";
  return checkCharFor(n.slice(0, 12)) === n[12] ? "valid" : "mistyped";
}

export const HELP: Record<"mistyped" | "serial" | "order", string> = {
  mistyped: "This code looks mistyped. Check the last character.",
  serial: "That is the piece's serial. Use the 13-character code on the certificate card.",
  order: "That is an order number. Use the 13-character code on the certificate card.",
};
