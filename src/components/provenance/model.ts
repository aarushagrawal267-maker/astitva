/** View model for a verify result, built from the demo content layer's demoCertificate(code) (frontend-only mode). */
import { demoCertificate } from "@/content";
import { classifyCode, normaliseCode, formatCode } from "./code";

export type VerifyState = "ACTIVE" | "DEMO" | "SUPERSEDED" | "SUSPENDED" | "REVOKED" | "NOT_FOUND" | "MALFORMED";

export interface CertView {
  state: VerifyState;
  code: string;
  isDemo: boolean;
  serial?: string; serialLocation?: string; title?: string; craft?: string; region?: string;
  makers?: { name: string; role?: string; slug?: string }[];
  edition?: string; madeOn?: string; version?: number; enteredOn?: string; keyId?: string;
  reasonCategory?: string; reasonDate?: string;
  current?: CertView;
  payload?: unknown;
}

const STATES: VerifyState[] = ["ACTIVE", "DEMO", "SUPERSEDED", "SUSPENDED", "REVOKED", "NOT_FOUND", "MALFORMED"];

function str(v: unknown): string | undefined { return typeof v === "string" ? v : typeof v === "number" ? String(v) : undefined; }

function fromRecord(rec: Record<string, unknown>, code: string): CertView {
  const rawState = str(rec["state"])?.toUpperCase().replace(" ", "_");
  const state: VerifyState = STATES.includes(rawState as VerifyState) ? (rawState as VerifyState) : "DEMO";
  const makersRaw = Array.isArray(rec["makers"]) ? (rec["makers"] as unknown[]) : [];
  const makers = makersRaw.map((m) => {
    if (typeof m === "string") return { name: m };
    const o = (m ?? {}) as Record<string, unknown>;
    return { name: str(o["name"]) ?? str(o["label"]) ?? "Verified ASTITVA maker", role: str(o["role"]), slug: str(o["slug"]) };
  });
  const cur = rec["current"] ?? rec["supersededBy"];
  return {
    state, code: str(rec["publicCode"]) ?? code, isDemo: rec["isDemo"] !== false,
    serial: str(rec["serial"]), serialLocation: str(rec["serialLocation"]), title: str(rec["title"]) ?? str(rec["product"]),
    craft: str(rec["craft"]), region: str(rec["region"]), makers, edition: str(rec["edition"]),
    madeOn: str(rec["madeOn"]) ?? str(rec["dateOfMaking"]), version: Number(rec["version"] ?? 1) || 1,
    enteredOn: str(rec["enteredOn"]) ?? str(rec["issuedAt"]), keyId: str(rec["keyId"]) ?? "astitva-demo-01",
    reasonCategory: str(rec["reasonCategory"]) ?? str(rec["reason"]), reasonDate: str(rec["reasonDate"]) ?? str(rec["date"]),
    current: cur && typeof cur === "object" ? fromRecord(cur as Record<string, unknown>, "") : undefined,
    payload: rec["payload"] ?? rec,
  };
}

export function lookup(rawCode: string): CertView {
  const norm = normaliseCode(rawCode);
  const code = formatCode(norm);
  const rec = (demoCertificate as (c: string) => unknown)(code) ?? (demoCertificate as (c: string) => unknown)(norm);
  if (rec && typeof rec === "object") return fromRecord(rec as Record<string, unknown>, code);
  if (classifyCode(norm) !== "valid") return { state: "MALFORMED", code, isDemo: false };
  return { state: "NOT_FOUND", code, isDemo: false };
}
