/** Verify view model, built only from the demo content layer (frontend-only mode; no backend). */
import { demoCertificate, type DemoCertificateResult } from "@/content";
import { classifyCode, normaliseCode, formatCode } from "./code";

export type VerifyState = "ACTIVE" | "DEMO" | "SUPERSEDED" | "SUSPENDED" | "REVOKED" | "NOT_FOUND" | "MALFORMED";

export interface CertView {
  state: VerifyState;
  code: string;
  isDemo: boolean;
  serial?: string | undefined; serialLocation?: string | undefined; title?: string | undefined; craft?: string | undefined; region?: string | undefined;
  makers?: { name: string; role?: string | undefined; slug?: string | undefined }[];
  edition?: string | undefined; madeOn?: string | undefined; version?: number; enteredOn?: string | undefined; keyId?: string;
  reasonCategory?: string | undefined; reasonDate?: string | undefined;
  current?: CertView | undefined;
  payload?: unknown;
}

const KEY = "astitva-demo-01";
const fmtDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Demo-only status variants so every state can be previewed. Each points at a real demo certificate. */
export const DEMO_STATUS_CODES: Record<string, { state: "SUPERSEDED" | "SUSPENDED" | "REVOKED"; base: string; reason: string; date: string; current?: string }> = {
  "AST1-DEMO-0101-S": { state: "SUPERSEDED", base: "AST1-DEMO-0002-4", reason: "Details corrected", date: "2026-11-20", current: "AST1-DEMO-0002-4" },
  "AST1-DEMO-0102-P": { state: "SUSPENDED", base: "AST1-DEMO-0003-1", reason: "Reported lost or stolen", date: "2026-11-25" },
  "AST1-DEMO-0103-R": { state: "REVOKED", base: "AST1-DEMO-0004-8", reason: "Issued in error", date: "2026-11-28" },
};

function fromDemo(r: Extract<DemoCertificateResult, { status: "DEMO" }>): CertView {
  const { piece, craft, maker } = r;
  const ed = piece.edition.kind === "ONE_OF_A_KIND" ? "One of a kind" : piece.edition.kind === "LIMITED" ? `Limited edition of ${piece.edition.size ?? "—"}` : "Open edition";
  return {
    state: "DEMO", code: r.code, isDemo: true, serial: `AST-DEMO-2026-${piece.slug.length.toString().padStart(5, "0")}`,
    serialLocation: "Underside, beside the maker's mark (demonstration)", title: piece.title, craft: craft.name,
    region: `${craft.region}, ${craft.state}`, makers: [{ name: maker.label, role: "Maker", slug: maker.slug }],
    edition: ed, madeOn: fmtDate(r.issued), version: 1, enteredOn: fmtDate(r.issued), keyId: KEY,
    payload: { publicCode: r.code, version: 1, piece: piece.title, craft: craft.name, issuedAt: r.issued, keyId: KEY, isDemo: true, note: r.note },
  };
}

export function lookup(rawCode: string): CertView {
  const upper = rawCode.trim().toUpperCase().replace(/\s+/g, "");
  const variant = DEMO_STATUS_CODES[upper];
  if (variant) {
    const base = demoCertificate(variant.base);
    const b = base.status === "DEMO" ? fromDemo(base) : { state: "NOT_FOUND" as const, code: variant.base, isDemo: true };
    const v: CertView = { ...b, state: variant.state, code: upper, isDemo: true, reasonCategory: variant.reason, reasonDate: fmtDate(variant.date) };
    if (variant.state === "SUPERSEDED") v.current = b;
    return v;
  }
  const direct = demoCertificate(upper);
  if (direct.status === "DEMO") return fromDemo(direct);
  const norm = normaliseCode(upper);
  const code = formatCode(norm);
  if (classifyCode(norm) !== "valid") return { state: "MALFORMED", code, isDemo: false };
  return { state: "NOT_FOUND", code, isDemo: false };
}
