// DEMONSTRATION content layer. Every record is illustrative and must render with the DEMO badge.
// Prices are illustrative INR. Makers are anonymised demonstration entries, not real people.
import { asset } from "@/lib/asset";
import { creationSerial, formatPublicCode, parsePublicCode } from "@/lib/ids";
import type { Craft, Maker, Piece, Collection, JournalPost } from "./types";

const GI_TBC = "GI status to be confirmed";
// File URLs go through asset() so they carry the base path of the static export (src/lib/asset.ts).
const img = (slug: string) => asset(`/demo/images/${slug}/hero.webp`);

const crafts: Craft[] = [
  { slug: "dhokra", name: "Dhokra", region: "Bastar", state: "Chhattisgarh", family: "Metal", summary: "Non-ferrous metal casting by the lost-wax method, practised by several communities across central and eastern India.", process: ["Clay core is shaped and dried", "Core is wrapped in fine wax threads and modelled", "Wax is encased in clay with a pouring channel", "Mould is heated; wax melts out and molten brass is poured", "Mould is broken and the casting is cleaned"], materials: ["Brass", "Beeswax or resin wax", "Clay"], giStatus: "Bastar Dhokra is a registered GI (verify current status)", image: img("dhokra"), isDemo: true },
  { slug: "bell-metal", name: "Kansa bell metal", region: "Odisha and Assam", state: "Odisha", family: "Metal", summary: "Vessels hammered or cast from kansa, a copper–tin alloy traditionally valued for tableware.", process: ["Copper and tin are melted together", "Ingot is cast and repeatedly heated", "Vessel is hammered into shape", "Surface is scraped and polished on a lathe"], materials: ["Copper", "Tin"], giStatus: GI_TBC, image: img("bell-metal"), isDemo: true },
  { slug: "bidriware", name: "Bidriware", region: "Bidar", state: "Karnataka", family: "Metal", summary: "Zinc-alloy objects blackened with a soil paste and inlaid with silver.", process: ["Zinc–copper alloy is cast", "Design is engraved by hand", "Silver wire or sheet is inlaid", "Piece is darkened with a paste of local soil and sal ammoniac", "Surface is polished so the silver stands out"], materials: ["Zinc alloy", "Silver", "Bidar soil"], giStatus: "Registered GI (verify current status)", image: img("bidriware"), isDemo: true },
  { slug: "blue-pottery", name: "Blue pottery", region: "Jaipur", state: "Rajasthan", family: "Ceramic", summary: "Quartz-based, low-fired ware painted in cobalt and copper oxide blues.", process: ["Quartz paste body is moulded", "Piece is dried and smoothed", "Designs are painted in oxides", "Glazed and low-fired"], materials: ["Quartz powder", "Glass", "Fuller's earth", "Metal oxides"], giStatus: GI_TBC, image: img("blue-pottery"), isDemo: true },
  { slug: "longpi", name: "Longpi pottery", region: "Ukhrul", state: "Manipur", family: "Ceramic", summary: "Hand-built black stoneware from serpentine rock and clay, made without a wheel.", process: ["Serpentine rock is ground and mixed with clay", "Forms are rolled and built by hand on moulds", "Pieces are fired in an open bonfire", "Hot pieces are rubbed with leaves for a dark sheen"], materials: ["Serpentine stone", "Clay", "Cane (for handles)"], giStatus: GI_TBC, image: img("longpi"), isDemo: true },
  { slug: "channapatna", name: "Channapatna lacquerware", region: "Channapatna", state: "Karnataka", family: "Wood", summary: "Turned wooden toys and objects finished with coloured lac.", process: ["Soft wood is seasoned", "Form is turned on a lathe", "Lac stick is pressed against the spinning piece", "Finished with a leaf burnish"], materials: ["Wrightia (aale mara) wood", "Lac", "Natural dyes"], giStatus: "Registered GI (verify current status)", image: img("channapatna"), isDemo: true },
  { slug: "pattachitra", name: "Pattachitra", region: "Puri district", state: "Odisha", family: "Painting", summary: "Painting on treated cloth or palm leaf, with narrative scenes and fine borders.", process: ["Cloth is coated with chalk and gum", "Surface is burnished", "Outlines are drawn directly with a brush", "Mineral and natural colours are filled", "Finished with a lacquer coat"], materials: ["Cotton cloth", "Tamarind seed gum", "Natural pigments"], giStatus: GI_TBC, image: img("pattachitra"), isDemo: true },
  { slug: "kalamkari", name: "Kalamkari", region: "Srikalahasti", state: "Andhra Pradesh", family: "Textile", summary: "Hand-drawn and dyed cotton using a bamboo pen and mordants.", process: ["Cloth is treated with myrobalan and milk", "Outlines are drawn with a kalam (pen)", "Mordants are applied", "Cloth is dyed and washed repeatedly"], materials: ["Cotton", "Myrobalan", "Alum", "Natural dyes"], giStatus: GI_TBC, image: img("kalamkari"), isDemo: true },
  { slug: "terracotta", name: "Terracotta", region: "Bankura", state: "West Bengal", family: "Ceramic", summary: "Wheel-thrown and hand-joined fired clay forms, including the well-known stylised horse.", process: ["Clay is levigated and kneaded", "Parts are thrown on the wheel", "Parts are joined and detailed by hand", "Coated with slip and fired"], materials: ["Local clay", "Slip"], giStatus: GI_TBC, image: img("bankura-horse"), isDemo: true },
];

const makers: Maker[] = crafts.map((c) => ({
  slug: `demo-${c.slug}`, label: `Demonstration maker · ${c.name}, ${c.region}`, craftSlug: c.slug,
  district: c.region, state: c.state, since: "",
  statement: `A demonstration profile standing in for a ${c.name} workshop. Real maker profiles will be published only with consent.`,
  image: null, isDemo: true,
}));

type P = [slug: string, title: string, craft: string, priceInr: number, kind: Piece["edition"]["kind"], dims: [number, number, number], weightG: number, materials: string[], story: string, cols: string[], hasModel?: boolean];
const raw: P[] = [
  ["bell-metal-lota", "Kansa Lota", "bell-metal", 14500, "ONE_OF_A_KIND", [16, 14, 14], 900, ["Kansa (copper–tin)"], "A round-bellied water vessel, hammered and lathe-polished.", ["table", "metal"], true],
  ["dhokra-horse", "Dhokra Horse", "dhokra", 18500, "ONE_OF_A_KIND", [22, 18, 7], 1100, ["Brass"], "A standing horse in lost-wax brass, its surface carrying the trace of each wax thread.", ["metal", "first-hang"]],
  ["dhokra-lamp", "Dhokra Hanging Lamp", "dhokra", 12800, "LIMITED", [30, 12, 12], 750, ["Brass"], "A small hanging lamp cast with a bird finial.", ["metal"]],
  ["bidri-vase", "Bidri Vase", "bidriware", 24000, "ONE_OF_A_KIND", [20, 10, 10], 650, ["Zinc alloy", "Silver"], "A slender vase with poppy-leaf silver inlay on a matt black ground.", ["metal", "first-hang"]],
  ["blue-pottery-bowl", "Blue Pottery Bowl", "blue-pottery", 6200, "LIMITED", [8, 22, 22], 500, ["Quartz paste", "Oxide glaze"], "A shallow bowl painted with a cobalt floral ring.", ["table"]],
  ["longpi-kettle", "Longpi Kettle", "longpi", 7800, "OPEN", [18, 20, 16], 1200, ["Serpentine stone", "Clay", "Cane"], "A black stoneware kettle with a cane-wrapped handle.", ["table", "first-hang"]],
  ["channapatna-spinning-top", "Channapatna Tops (set of three)", "channapatna", 2400, "OPEN", [6, 6, 6], 120, ["Wood", "Lac"], "Three lathe-turned tops in lac colours.", ["play"]],
  ["pattachitra-panel", "Pattachitra Panel", "pattachitra", 16000, "ONE_OF_A_KIND", [45, 60, 1], 300, ["Treated cotton", "Natural pigments"], "A narrative panel with a dense floral border.", ["first-hang"]],
  ["kalamkari-wall-hanging", "Kalamkari Wall Hanging", "kalamkari", 11500, "ONE_OF_A_KIND", [90, 60, 0.3], 250, ["Cotton", "Natural dyes"], "Hand-drawn tree-of-life composition in madder and indigo.", ["first-hang"]],
  ["bankura-horse", "Bankura Horse", "terracotta", 5400, "LIMITED", [35, 28, 10], 1800, ["Terracotta"], "The stylised long-necked horse, wheel-thrown in parts and joined by hand.", ["first-hang", "play"]],
];

const ledgerFor = (inr: number) => {
  const t = Math.round(inr * 100);
  const taxes = Math.round(t * 0.12 / 1.12);
  const artisan = Math.round(t * 0.5), materials = Math.round(t * 0.15), packaging = Math.round(t * 0.05);
  return { artisan, materials, packaging, overhead: t - taxes - artisan - materials - packaging, taxes };
};

const pieces: Piece[] = raw.map(([slug, title, craft, inr, kind, [h, w, d], weightG, materials, story, cols, hasModel]) => ({
  slug, title, craftSlug: craft, makerSlug: `demo-${craft}`, collectionSlugs: cols,
  price: { amountMinor: inr * 100, currency: "INR" },
  edition: kind === "LIMITED" ? { kind, size: 12, taken: 4 } : { kind },
  leadWeeks: kind === "OPEN" ? [2, 4] : [3, 6], dimensionsCm: { h, w, d }, weightG, materials, story,
  care: ["Dust with a soft dry cloth", "Keep away from prolonged damp", "Avoid abrasive cleaners"],
  images: { hero: asset(`/demo/images/${slug}/hero.webp`), details: [asset(`/demo/images/${slug}/detail-1.webp`), asset(`/demo/images/${slug}/detail-2.webp`)], spin: Array.from({ length: slug === "bankura-horse" ? 28 : 36 }, (_, i) => asset(`/demo/images/${slug}/spin/${String(i).padStart(2, "0")}.webp`)) },
  // Every demo piece ships a GLB; paintings and textiles have no 3D tab in v1 (§3.4.2).
  model: hasModel || !["pattachitra", "kalamkari"].includes(craft) ? { glb: asset(`/demo/models/${slug}.glb`), poster: asset(`/demo/images/${slug}/hero.webp`), sizeMB: 2 } : null,
  ledger: ledgerFor(inr), label: "Demonstration piece · illustrative price", isDemo: true,
}));

const collections: Collection[] = [
  { slug: "first-hang", title: "The First Hang", summary: "Seven pieces chosen for the opening Viewing Room.", pieceSlugs: [], isDemo: true },
  { slug: "metal", title: "Cast, Hammered, Inlaid", summary: "Three metal traditions: lost-wax brass, kansa and bidri.", pieceSlugs: [], isDemo: true },
  { slug: "table", title: "For the Table", summary: "Vessels meant to be used daily.", pieceSlugs: [], isDemo: true },
  { slug: "play", title: "Toys and Totems", summary: "Turned wood and fired clay, playful in form.", pieceSlugs: [], isDemo: true },
];
for (const c of collections) c.pieceSlugs = pieces.filter((p) => p.collectionSlugs.includes(c.slug)).map((p) => p.slug);

const journal: JournalPost[] = [
  { slug: "what-lost-wax-means", title: "What lost-wax means", dek: "Every cire-perdue casting begins as a model that will be destroyed.", date: "2026-10-02", image: img("dhokra"), isDemo: true,
    body: ["In lost-wax casting, a form is modelled in wax over a clay core, encased in clay, and heated until the wax runs out. Metal takes its place.", "Because the mould is broken to release the casting, no two pieces are identical. Variation is the record of the method, not a flaw.", "This is a general introduction written for the demonstration site."] },
  { slug: "reading-a-handmade-surface", title: "Reading a handmade surface", dek: "Tool marks, burnish and small asymmetries tell you how a piece was made.", date: "2026-10-20", image: img("bell-metal"), isDemo: true,
    body: ["Hammered metal shows faint facets; turned wood shows concentric rings; hand-built clay shows the pressure of fingers.", "Learning to see these marks is the easiest way to understand what you are buying and why it costs what it does."] },
  { slug: "why-provenance-matters", title: "Why provenance matters", dek: "A certificate is only useful if it says something checkable.", date: "2026-11-10", image: img("pattachitra"), isDemo: true,
    body: ["Provenance answers who made a piece, where, and with what. It protects makers from imitation and buyers from misdescription.", "Geographical Indication registrations protect some craft names; we state GI status only where it can be verified.", "Certificates on this site are demonstration certificates."] },
];

// ---------------------------------------------------------------------------
// Demo serials and certificates
// ---------------------------------------------------------------------------

/**
 * Demo creation serials use the src/lib/ids format "AST-{CRAFT}-{YYYY}-{NNNNN}" with the craft slot
 * set to DEMO, so every rendering of a demo serial carries its own DEMO label ("AST-DEMO-2026-00001").
 */
export const DEMO_SERIAL_CRAFT_CODE = "DEMO";
export const DEMO_SERIAL_YEAR = 2026;

/** The demonstration creation serial of a piece, or null for an unknown slug. */
export function demoSerial(pieceSlug: string): string | null {
  const index = pieces.findIndex((p) => p.slug === pieceSlug);
  return index < 0 ? null : creationSerial(DEMO_SERIAL_CRAFT_CODE, DEMO_SERIAL_YEAR, index + 1);
}

export type DemoCertificateStatus = "DEMO" | "SUPERSEDED" | "SUSPENDED" | "REVOKED";

type CertSeed = {
  /** Display form; the check character is Luhn mod 32 per src/lib/ids (validated in content.test.ts). */
  code: string;
  pieceSlug: string;
  status: DemoCertificateStatus;
  issued: string;
  reason?: string;
  reasonDate?: string;
  /** SUPERSEDED only: the code of the version that replaced it. */
  replacedBy?: string;
};

// "DEM0" (zero) keeps the codes legible as demonstrations; typing "DEMO" also works, because O reads as 0.
const certSeeds: CertSeed[] = [
  { code: "DEM0-2026-0001-H", pieceSlug: "bell-metal-lota", status: "DEMO", issued: "2026-11-01" },
  { code: "DEM0-2026-0002-F", pieceSlug: "dhokra-horse", status: "DEMO", issued: "2026-11-20" },
  { code: "DEM0-2026-0003-D", pieceSlug: "bidri-vase", status: "DEMO", issued: "2026-11-01" },
  { code: "DEM0-2026-0004-B", pieceSlug: "pattachitra-panel", status: "DEMO", issued: "2026-11-01" },
  { code: "DEM0-2026-0005-9", pieceSlug: "longpi-kettle", status: "DEMO", issued: "2026-11-01" },
  { code: "DEM0-2026-0101-F", pieceSlug: "dhokra-horse", status: "SUPERSEDED", issued: "2026-11-01", reason: "Details corrected", reasonDate: "2026-11-20", replacedBy: "DEM0-2026-0002-F" },
  { code: "DEM0-2026-0102-D", pieceSlug: "kalamkari-wall-hanging", status: "SUSPENDED", issued: "2026-11-01", reason: "Reported lost or stolen", reasonDate: "2026-11-25" },
  { code: "DEM0-2026-0103-B", pieceSlug: "dhokra-lamp", status: "REVOKED", issued: "2026-11-01", reason: "Issued in error", reasonDate: "2026-11-28" },
];

const canonical = (code: string) => {
  const parsed = parsePublicCode(code);
  return parsed.ok ? parsed.code : code;
};
const certsByCode = new Map(certSeeds.map((s) => [canonical(s.code), s] as const));

/** Demo certificate codes in the DEMO (current) state, display form. */
export const demoCertificateCodes = certSeeds.filter((s) => s.status === "DEMO").map((s) => s.code);
/** Demo certificate codes that preview the other register states (replaced, under review, withdrawn). */
export const demoStatusCertificates = certSeeds.flatMap((s) =>
  s.status === "DEMO" ? [] : [{ code: s.code, status: s.status }],
);

export type DemoCertificateRecord = { code: string; piece: Piece; craft: Craft; maker: Maker; serial: string; issued: string; note: string };
export type DemoCertificateResult =
  | ({ status: "DEMO" } & DemoCertificateRecord)
  | ({ status: "SUPERSEDED"; reason: string; reasonDate: string; current: DemoCertificateResult } & DemoCertificateRecord)
  | ({ status: "SUSPENDED" | "REVOKED"; reason: string; reasonDate: string } & DemoCertificateRecord)
  | { status: "NOT_FOUND"; code: string }
  | { status: "MALFORMED"; code: string; reason: "EMPTY" | "LENGTH" | "CHARACTERS" | "CHECK_CHARACTER" };

export const getCrafts = () => crafts;
export const getCraft = (slug: string) => crafts.find((c) => c.slug === slug) ?? null;
export const getMakers = () => makers;
export const getMaker = (slug: string) => makers.find((m) => m.slug === slug) ?? null;
export const getPieces = (f?: { craftSlug?: string; collectionSlug?: string; makerSlug?: string }) =>
  pieces.filter((p) => (!f?.craftSlug || p.craftSlug === f.craftSlug) && (!f?.makerSlug || p.makerSlug === f.makerSlug) && (!f?.collectionSlug || p.collectionSlugs.includes(f.collectionSlug)));
export const getPiece = (slug: string) => pieces.find((p) => p.slug === slug) ?? null;
export const getCollections = () => collections;
export const getCollection = (slug: string) => collections.find((c) => c.slug === slug) ?? null;
export const getJournal = () => [...journal].sort((a, b) => b.date.localeCompare(a.date));
export const getPost = (slug: string) => journal.find((j) => j.slug === slug) ?? null;

export function searchAll(q: string) {
  const s = q.trim().toLowerCase();
  if (!s) return { crafts: [], makers: [], pieces: [], collections: [], journal: [] };
  const hit = (...xs: string[]) => xs.join(" ").toLowerCase().includes(s);
  return {
    crafts: crafts.filter((c) => hit(c.name, c.region, c.state, c.family, c.summary, ...c.materials)),
    makers: makers.filter((m) => hit(m.label, m.district, m.state)),
    pieces: pieces.filter((p) => hit(p.title, p.story, ...p.materials, getCraft(p.craftSlug)?.name ?? "")),
    collections: collections.filter((c) => hit(c.title, c.summary)),
    journal: journal.filter((j) => hit(j.title, j.dek, ...j.body)),
  };
}

/**
 * Looks up a demo certificate. Input is parsed with src/lib/ids parsePublicCode (typed, spaced,
 * lower-case or a pasted /verify/<code> URL); a failed check character answers MALFORMED.
 */
export function demoCertificate(code: string): DemoCertificateResult {
  const parsed = parsePublicCode(code);
  if (!parsed.ok) return { status: "MALFORMED", code: code.trim().toUpperCase(), reason: parsed.reason };
  const display = formatPublicCode(parsed.code);
  const seed = certsByCode.get(parsed.code);
  const piece = seed ? getPiece(seed.pieceSlug) : null;
  const craft = piece ? getCraft(piece.craftSlug) : null;
  const maker = piece ? getMaker(piece.makerSlug) : null;
  if (!seed || !piece || !craft || !maker) return { status: "NOT_FOUND", code: display };
  const record: DemoCertificateRecord = {
    code: display, piece, craft, maker, serial: demoSerial(piece.slug) ?? "", issued: seed.issued,
    note: "Demonstration certificate — not a record of a real sale.",
  };
  if (seed.status === "DEMO") return { status: "DEMO", ...record };
  const reason = seed.reason ?? "Not stated";
  const reasonDate = seed.reasonDate ?? seed.issued;
  if (seed.status === "SUPERSEDED") {
    return { status: "SUPERSEDED", ...record, reason, reasonDate, current: demoCertificate(seed.replacedBy ?? "") };
  }
  return { status: seed.status, ...record, reason, reasonDate };
}

export function viewingRoomHang(): { anchorId: string; pieceSlug: string }[] {
  return ["dhokra-horse", "bidri-vase", "longpi-kettle", "pattachitra-panel", "bell-metal-lota", "kalamkari-wall-hanging", "bankura-horse"]
    .map((pieceSlug, i) => ({ anchorId: `hang-${i + 1}`, pieceSlug }));
}

export const formatINR = (m: { amountMinor: number }) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(m.amountMinor / 100);
