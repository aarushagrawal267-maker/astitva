/**
 * Home view model (§3.2, §5B.3). Built at render time from the static demo content layer
 * (frontend-only mode). The ContentPage `home` block is represented by HOME_BLOCK below until the
 * CMS exists: House mode, one editor-pinned anchor, never rotated on the client.
 *
 * Honesty: every record here is demonstration content (isDemo: true) and renders the DEMO badge.
 * No maker is named; demo makers carry house labels only. No figure is typed into copy: the fair-pay
 * share is computed from the anchor's cost ledger, the room size from model manifests.
 */
import { DEMO_SERIAL_CRAFT_CODE, DEMO_SERIAL_YEAR, demoSerial, getCrafts, getJournal, getMakers, getPieces } from "@/content";
import type { Craft, JournalPost, Maker, Piece } from "@/content/types";
import { creationSerial } from "@/lib/ids";

export type HomeMode = "house" | "biography";

/** Stand-in for the CMS `home` block (§3.2 anchor set). */
export const HOME_BLOCK = {
  mode: "house" as HomeMode,
  /** Editor-pinned anchor piece slug; null picks the first fully documented demo piece. */
  anchorSlug: null as string | null,
  viewingRoomOpen: true,
  /** Optional hero line "See it in the Viewing Room" (§3.2.1); off by default. */
  heroRoomLink: false,
};

export interface HomeCard {
  slug: string;
  title: string;
  label: string;
  craft: string;
  place: string;
  image: string;
  imageAlt: string;
  priceLabel: string;
  leadLabel: string;
  editionLabel: string;
  has3d: boolean;
  isDemo: true;
}

export interface SutraRecord {
  piece: Piece;
  craft: Craft;
  maker: Maker | null;
  /** Demo creation serial, "AST-DEMO-{YYYY}-{NNNNN}" (the DEMO craft code labels it). */
  serial: string;
  editionLabel: string;
  /** Days of making, derived from the lead time of the sample record. */
  makingDays: number;
  fairPayPercent: number | null;
}

export interface HomeModel {
  mode: HomeMode;
  anchor: SutraRecord | null;
  pieces: HomeCard[];
  crafts: Craft[];
  journal: JournalPost[];
  roomSizeMB: number | null;
  roomPoster: string | null;
  viewingRoomOpen: boolean;
  heroRoomLink: boolean;
}

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** ₹1,25,000 from integer paise without floating point arithmetic on the amount. */
export function formatInr(amountMinor: number): string {
  const rupees = (amountMinor - (amountMinor % 100)) / 100;
  return `₹${inr.format(rupees)}`;
}

export function editionLabel(piece: Piece): string {
  const e = piece.edition;
  if (e.kind === "ONE_OF_A_KIND") return "One of a kind";
  if (e.kind === "LIMITED" && e.size) return `Edition of ${e.size}`;
  return "Made to order";
}

export function leadLabel(piece: Piece): string {
  const [a, b] = piece.leadWeeks;
  return `Made to order, ${a}–${b} weeks`;
}

/**
 * The sample record's serial: src/lib/ids creationSerial format with the craft slot set to DEMO
 * ("AST-DEMO-2026-00001"), so it reads as a demonstration wherever it is printed. It is the same
 * serial the piece's demo certificate shows on /verify.
 */
function sampleSerial(piece: Piece): string {
  return demoSerial(piece.slug) ?? creationSerial(DEMO_SERIAL_CRAFT_CODE, DEMO_SERIAL_YEAR, 1);
}

function fairPay(piece: Piece): number | null {
  const l = piece.ledger;
  const total = l.artisan + l.materials + l.packaging + l.overhead;
  if (!(l.artisan > 0) || !(total > 0)) return null;
  // Share of price before tax and shipping (§5B.3 Promise, cell 4).
  return Math.round((l.artisan / total) * 100);
}

function toCard(piece: Piece, crafts: Map<string, Craft>, makers: Map<string, Maker>): HomeCard {
  const craft = crafts.get(piece.craftSlug);
  const maker = makers.get(piece.makerSlug);
  const place = maker ? `${maker.district}, ${maker.state}` : craft ? `${craft.region}, ${craft.state}` : "";
  return {
    slug: piece.slug,
    title: piece.title,
    label: maker?.label ?? piece.label,
    craft: craft?.name ?? "",
    place,
    image: piece.images.hero,
    imageAlt: `${piece.title}${craft ? `, ${craft.name}` : ""}. Demonstration photograph.`,
    priceLabel: formatInr(piece.price.amountMinor),
    leadLabel: leadLabel(piece),
    editionLabel: editionLabel(piece),
    has3d: piece.model !== null,
    isDemo: true,
  };
}

/** A craft's plate: its own render, or the first piece of that craft when the craft has none on disk. */
const CRAFT_RENDERS = new Set(["dhokra", "bell-metal", "bidriware", "blue-pottery", "longpi", "channapatna", "pattachitra", "kalamkari"]);
function craftImage(c: Craft, pieces: Piece[]): string {
  if (CRAFT_RENDERS.has(c.slug)) return c.image;
  return pieces.find((p) => p.craftSlug === c.slug)?.images.hero ?? c.image;
}

export async function loadHome(): Promise<HomeModel> {
  const [pieces, crafts, makers, journal] = await Promise.all([
    Promise.resolve(getPieces()),
    Promise.resolve(getCrafts()),
    Promise.resolve(getMakers()),
    Promise.resolve(getJournal()),
  ]);
  const craftMap = new Map(crafts.map((c) => [c.slug, c] as const));
  const makerMap = new Map(makers.map((m) => [m.slug, m] as const));

  const documented = (p: Piece) => craftMap.has(p.craftSlug) && p.images.hero.length > 0;
  const anchorPiece =
    (HOME_BLOCK.anchorSlug ? pieces.find((p) => p.slug === HOME_BLOCK.anchorSlug) : undefined) ??
    pieces.find((p) => documented(p) && p.edition.kind !== "OPEN") ??
    pieces.find(documented);

  let anchor: SutraRecord | null = null;
  if (anchorPiece) {
    const craft = craftMap.get(anchorPiece.craftSlug);
    if (craft) {
      anchor = {
        piece: anchorPiece,
        craft,
        maker: makerMap.get(anchorPiece.makerSlug) ?? null,
        serial: sampleSerial(anchorPiece),
        editionLabel: editionLabel(anchorPiece),
        makingDays: anchorPiece.leadWeeks[0] * 7,
        fairPayPercent: fairPay(anchorPiece),
      };
    }
  }

  // Four pieces from four crafts and four makers, never the anchor (§5B.3 chapter 4).
  const chosen: Piece[] = [];
  const usedCrafts = new Set<string>();
  const usedMakers = new Set<string>();
  for (const p of pieces) {
    if (chosen.length === 4) break;
    if (p.slug === anchorPiece?.slug || usedCrafts.has(p.craftSlug) || usedMakers.has(p.makerSlug)) continue;
    chosen.push(p);
    usedCrafts.add(p.craftSlug);
    usedMakers.add(p.makerSlug);
  }

  const models = pieces.flatMap((p) => (p.model ? [p.model] : []));
  const roomSizeMB = models.length > 0 ? Math.round(models.slice(0, 7).reduce((n, m) => n + m.sizeMB, 0) * 10) / 10 : null;

  return {
    mode: HOME_BLOCK.mode,
    anchor,
    pieces: chosen.map((p) => toCard(p, craftMap, makerMap)),
    crafts: crafts.map((c) => ({ ...c, image: craftImage(c, pieces) })),
    journal: [...journal].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3),
    roomSizeMB,
    roomPoster: (models.find((m) => m.poster !== anchorPiece?.images.hero) ?? models[0])?.poster ?? null,
    viewingRoomOpen: HOME_BLOCK.viewingRoomOpen,
    heroRoomLink: HOME_BLOCK.heroRoomLink,
  };
}
