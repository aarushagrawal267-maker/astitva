/** Verify view model, built only from the demo content layer (frontend-only mode; no backend). */
import { demoCertificate, type DemoCertificateResult } from "@/content";
import { formatCode, normaliseCode } from "./code";

export type VerifyState = "ACTIVE" | "DEMO" | "SUPERSEDED" | "SUSPENDED" | "REVOKED" | "NOT_FOUND" | "MALFORMED";

export interface CertView {
  state: VerifyState;
  code: string;
  isDemo: boolean;
  serial?: string | undefined; serialLocation?: string | undefined; title?: string | undefined; craft?: string | undefined; region?: string | undefined;
  makers?: { name: string; role?: string | undefined; slug?: string | undefined }[];
  /** The piece's hero image (or its craft's render) and its page, for the certificate plate. */
  image?: string | undefined; pieceHref?: string | undefined;
  edition?: string | undefined; madeOn?: string | undefined; version?: number; enteredOn?: string | undefined; keyId?: string;
  reasonCategory?: string | undefined; reasonDate?: string | undefined;
  current?: CertView | undefined;
  payload?: unknown;
}

const KEY = "astitva-demo-01";
const fmtDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

type Found = Exclude<DemoCertificateResult, { status: "NOT_FOUND" | "MALFORMED" }>;

function fromRecord(r: Found): CertView {
  const { piece, craft, maker } = r;
  const ed = piece.edition.kind === "ONE_OF_A_KIND" ? "One of a kind" : piece.edition.kind === "LIMITED" ? `Limited edition of ${piece.edition.size ?? "—"}` : "Open edition";
  const view: CertView = {
    state: r.status, code: r.code, isDemo: true, serial: r.serial,
    serialLocation: "Underside, beside the maker's mark (demonstration)", title: piece.title, craft: craft.name,
    image: piece.images.hero || craft.image || undefined, pieceHref: `/piece/${piece.slug}`,
    region: `${craft.region}, ${craft.state}`, makers: [{ name: maker.label, role: "Maker", slug: maker.slug }],
    edition: ed, madeOn: fmtDate(r.issued), version: 1, enteredOn: fmtDate(r.issued), keyId: KEY,
    payload: { publicCode: r.code, version: 1, serial: r.serial, piece: piece.title, craft: craft.name, issuedAt: r.issued, keyId: KEY, isDemo: true, note: r.note },
  };
  if (r.status === "DEMO") return view;
  view.reasonCategory = r.reason;
  view.reasonDate = fmtDate(r.reasonDate);
  if (r.status === "SUPERSEDED") view.current = toView(r.current);
  return view;
}

function toView(r: DemoCertificateResult): CertView {
  if (r.status === "NOT_FOUND") return { state: "NOT_FOUND", code: r.code, isDemo: false };
  if (r.status === "MALFORMED") return { state: "MALFORMED", code: formatCode(normaliseCode(r.code)) || r.code, isDemo: false };
  return fromRecord(r);
}

/** Looks a code up in the demo register (src/content demoCertificate; check character per src/lib/ids). */
export function lookup(rawCode: string): CertView {
  return toView(demoCertificate(rawCode));
}
