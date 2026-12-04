/**
 * The Viewing Room hang (§3.28, §5B.8), resolved from the static demo content layer.
 * Server-safe: no three.js here. The client room receives plain `RoomStop` data.
 */
import * as content from "@/content";
import type { Craft, Maker, Piece } from "@/content/types";

export type AnchorKey =
  | "chowki-centre"
  | "chowki-drape"
  | "bajot-right"
  | "plinth-left"
  | "ledge-left"
  | "ledge-right"
  | "niche-left"
  | "niche-right"
  | "wall-right";

export interface AnchorDef {
  key: AnchorKey;
  /** Visitor-facing location, used in the stop announcement. */
  place: string;
  /** Surface point in room metres (x right, y up, z towards the opening). */
  position: [number, number, number];
  /** What the piece stands on, for "Shown on a … cm high". */
  surface: string;
  surfaceCm: number;
  kind: "floor" | "raised" | "wall";
}

/** Nine anchors composed for seven pieces; empty anchors stay unlit and unnumbered. */
export const ANCHORS: Record<AnchorKey, AnchorDef> = {
  "chowki-centre": { key: "chowki-centre", place: "on the chowki", position: [0, 0.35, -0.55], surface: "chowki", surfaceCm: 35, kind: "floor" },
  "chowki-drape": { key: "chowki-drape", place: "on the chowki, at its edge", position: [0.3, 0.35, -0.45], surface: "chowki", surfaceCm: 35, kind: "floor" },
  "bajot-right": { key: "bajot-right", place: "on the bajot, right", position: [1.45, 0.3, -0.85], surface: "bajot", surfaceCm: 30, kind: "floor" },
  "plinth-left": { key: "plinth-left", place: "on the sandstone plinth, left", position: [-1.45, 0.45, -0.85], surface: "sandstone plinth", surfaceCm: 45, kind: "floor" },
  "ledge-left": { key: "ledge-left", place: "on the ledge left of the door", position: [-1.0, 0.95, -1.86], surface: "ledge", surfaceCm: 95, kind: "raised" },
  "ledge-right": { key: "ledge-right", place: "on the ledge right of the door", position: [1.0, 0.95, -1.86], surface: "ledge", surfaceCm: 95, kind: "raised" },
  "niche-left": { key: "niche-left", place: "left niche", position: [-2.35, 1.1, -1.9], surface: "niche sill", surfaceCm: 110, kind: "raised" },
  "niche-right": { key: "niche-right", place: "right niche", position: [2.35, 1.1, -1.9], surface: "niche sill", surfaceCm: 110, kind: "raised" },
  "wall-right": { key: "wall-right", place: "on the right wall", position: [3.12, 1.55, -0.2], surface: "wall", surfaceCm: 155, kind: "wall" },
};

const ANCHOR_ORDER: AnchorKey[] = [
  "chowki-centre",
  "ledge-left",
  "ledge-right",
  "plinth-left",
  "bajot-right",
  "niche-left",
  "niche-right",
  "wall-right",
  "chowki-drape",
];

export const MIN_PIECES_TO_OPEN = 7;

export interface RoomStop {
  index: number; // 1-based
  anchor: AnchorDef;
  slug: string;
  title: string;
  label: string;
  makerLabel: string;
  makerSlug: string;
  craftName: string;
  craftSlug: string;
  region: string;
  priceLabel: string;
  editionLabel: string;
  makingTime: string;
  dimensions: string;
  heightM: number;
  widthM: number;
  materials: string[];
  story: string;
  care: string[];
  model: { glb: string; poster: string; sizeMB: number } | null;
  image: string;
  /** Paintings and textiles: never turned (§3.28.1). */
  flat: boolean;
  isDemo: true;
}

export interface RoomHang {
  stops: RoomStop[];
  makers: { slug: string; label: string }[];
  crafts: { slug: string; name: string }[];
  totalMB: number;
  isOpen: boolean;
}

type HangEntry = { pieceSlug?: string; slug?: string; piece?: string; anchorId?: string; anchor?: string; anchorKey?: string };

function call<T>(name: string, ...args: unknown[]): T | undefined {
  const fn = (content as unknown as Record<string, unknown>)[name];
  if (typeof fn !== "function") return undefined;
  try {
    return (fn as (...a: unknown[]) => T)(...args);
  } catch {
    return undefined;
  }
}

export function formatPrice(minor: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(minor / 100);
}

function editionLabel(p: Piece): string {
  if (p.edition.kind === "ONE_OF_A_KIND") return "One of a kind";
  if (p.edition.kind === "LIMITED") return `Limited edition of ${p.edition.size ?? "—"}`;
  return "Made to order";
}

function isAnchor(v: string | undefined): v is AnchorKey {
  return !!v && v in ANCHORS;
}

export function getRoomHang(): RoomHang {
  const raw = (call<HangEntry[] | string[]>("viewingRoomHang") ?? []) as (HangEntry | string)[];
  const used = new Set<AnchorKey>();
  const stops: RoomStop[] = [];
  const makers = new Map<string, string>();
  const crafts = new Map<string, string>();

  for (const entry of raw) {
    const e: HangEntry = typeof entry === "string" ? { pieceSlug: entry } : entry;
    const slug = e.pieceSlug ?? e.slug ?? e.piece;
    if (!slug) continue;
    const piece = call<Piece | null>("getPiece", slug);
    if (!piece) continue;
    const wanted = e.anchorId ?? e.anchor ?? e.anchorKey;
    const flat = piece.dimensionsCm.d <= 5;
    let key: AnchorKey | undefined = isAnchor(wanted) && !used.has(wanted) ? wanted : undefined;
    // paintings and textiles hang on the wall or lie at the chowki's edge; vessels and figures stand
    if (!key && flat) key = (["wall-right", "chowki-drape"] as AnchorKey[]).find((k) => !used.has(k));
    key ??= ANCHOR_ORDER.filter((k) => k !== "wall-right" && k !== "chowki-drape").find((k) => !used.has(k));
    key ??= ANCHOR_ORDER.find((k) => !used.has(k));
    if (!key) break;
    used.add(key);
    const maker = call<Maker | null>("getMaker", piece.makerSlug);
    const craft = call<Craft | null>("getCraft", piece.craftSlug);
    const d = piece.dimensionsCm;
    const inch = (cm: number) => (cm / 2.54).toFixed(1);
    stops.push({
      index: 0,
      anchor: ANCHORS[key],
      slug: piece.slug,
      title: piece.title,
      label: piece.label,
      makerLabel: maker?.label ?? "An ASTITVA maker",
      makerSlug: piece.makerSlug,
      craftName: craft?.name ?? piece.craftSlug,
      craftSlug: piece.craftSlug,
      region: craft ? `${craft.region}, ${craft.state}` : "",
      priceLabel: formatPrice(piece.price.amountMinor),
      editionLabel: editionLabel(piece),
      makingTime: `Made in ${piece.leadWeeks[0]}–${piece.leadWeeks[1]} weeks`,
      dimensions: `${d.h} × ${d.w} × ${d.d} cm (${inch(d.h)} × ${inch(d.w)} × ${inch(d.d)} in)`,
      heightM: Math.max(0.05, d.h / 100),
      widthM: Math.max(0.05, d.w / 100),
      materials: piece.materials,
      story: piece.story,
      care: piece.care,
      model: piece.model,
      image: piece.images.hero,
      flat,
      isDemo: true,
    });
    makers.set(piece.makerSlug, maker?.label ?? piece.makerSlug);
    if (craft) crafts.set(craft.slug, craft.name);
  }

  // Stops follow the composition order of the anchors (featured chowki first).
  stops.sort((a, b) => ANCHOR_ORDER.indexOf(a.anchor.key) - ANCHOR_ORDER.indexOf(b.anchor.key));
  stops.forEach((s, i) => (s.index = i + 1));

  return {
    stops,
    makers: [...makers].map(([slug, label]) => ({ slug, label })),
    crafts: [...crafts].map(([slug, name]) => ({ slug, name })),
    totalMB: Math.round(stops.reduce((t, s) => t + (s.model?.sizeMB ?? 0), 0.6) * 10) / 10,
    isOpen: stops.length >= MIN_PIECES_TO_OPEN,
  };
}

export const ROOM_CREDIT =
  "An original room in the tradition of western Rajasthan's merchant havelis, designed for ASTITVA by a commissioned artist (to be named). It reproduces no real building.";
