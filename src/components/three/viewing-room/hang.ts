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

export interface AnchorView {
  /** Seated eye height in metres (§5A.3.1a camera datum). */
  eye: number;
  /** Gaze below the horizontal, degrees. */
  downDeg: number;
  /** The curator's azimuth: 0 looks straight into the room, positive moves the camera right (±20°). */
  azimuthDeg: number;
  /** Share of the free frame height the piece fills (0.55 ± 10%). */
  fill: number;
  /** Where the gaze meets the piece, as a share of its height (lower shows more of what it stands on). */
  lift?: number;
}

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
  /** The seat cue shown above the caption ("Seen seated, at the chowki"). */
  seat: string;
  view: AnchorView;
}

const floorView = (azimuthDeg: number, eye = 1.15, downDeg = 17): AnchorView => ({ eye, downDeg, azimuthDeg, fill: 0.5 });

/** Nine anchors composed for seven pieces; empty anchors stay unlit and unnumbered. */
export const ANCHORS: Record<AnchorKey, AnchorDef> = {
  "chowki-centre": { key: "chowki-centre", place: "on the chowki", position: [0, 0.35, -0.55], surface: "chowki", surfaceCm: 35, kind: "floor", seat: "Seen seated, at the chowki", view: { ...floorView(-10), fill: 0.4, lift: 0.18 } },
  "chowki-drape": { key: "chowki-drape", place: "on the chowki, at its edge", position: [0.28, 0.35, -0.4], surface: "chowki", surfaceCm: 35, kind: "floor", seat: "Seen seated, at the chowki", view: floorView(6) },
  "bajot-right": { key: "bajot-right", place: "on the bajot, right", position: [1.45, 0.3, -0.85], surface: "bajot", surfaceCm: 30, kind: "floor", seat: "Seen seated, at the bajot", view: { ...floorView(-14, 1.12, 15), fill: 0.56 } },
  "plinth-left": { key: "plinth-left", place: "on the sandstone plinth, left", position: [-1.45, 0.45, -0.85], surface: "sandstone plinth", surfaceCm: 45, kind: "floor", seat: "Seen seated, by the plinth", view: floorView(16, 1.2, 14) },
  "ledge-left": { key: "ledge-left", place: "on the ledge left of the door", position: [-1.0, 0.95, -1.85], surface: "ledge", surfaceCm: 95, kind: "raised", seat: "Seen kneeling, at the ledge", view: { eye: 1.35, downDeg: 6, azimuthDeg: 10, fill: 0.52 } },
  "ledge-right": { key: "ledge-right", place: "on the ledge right of the door", position: [1.0, 0.95, -1.85], surface: "ledge", surfaceCm: 95, kind: "raised", seat: "Seen kneeling, at the ledge", view: { eye: 1.35, downDeg: 6, azimuthDeg: -10, fill: 0.52 } },
  "niche-left": { key: "niche-left", place: "in the left niche", position: [-2.35, 1.1, -2.08], surface: "niche sill", surfaceCm: 110, kind: "raised", seat: "Seen kneeling, at the niche", view: { eye: 1.35, downDeg: 4, azimuthDeg: 18, fill: 0.5 } },
  "niche-right": { key: "niche-right", place: "in the right niche", position: [2.35, 1.1, -2.08], surface: "niche sill", surfaceCm: 110, kind: "raised", seat: "Seen kneeling, at the niche", view: { eye: 1.35, downDeg: 4, azimuthDeg: -18, fill: 0.5 } },
  "wall-right": { key: "wall-right", place: "on the right wall", position: [3.16, 1.55, -0.35], surface: "wall", surfaceCm: 155, kind: "wall", seat: "Seen standing, facing the wall", view: { eye: 1.55, downDeg: 0, azimuthDeg: -90, fill: 0.62 } },
};

/** The order of the walk: the chowki first (§5B.8), then left to right around the room. */
const ANCHOR_ORDER: AnchorKey[] = [
  "chowki-centre",
  "plinth-left",
  "niche-left",
  "ledge-left",
  "ledge-right",
  "niche-right",
  "bajot-right",
  "wall-right",
  "chowki-drape",
];

/** Where each kind of piece is placed when the hang does not name a valid anchor. */
const SMALL_ANCHORS: AnchorKey[] = ["ledge-left", "ledge-right", "niche-left", "niche-right", "bajot-right", "plinth-left"];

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
  heightCm: number;
  heightM: number;
  widthM: number;
  depthM: number;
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

  const entries = raw
    .map((entry) => (typeof entry === "string" ? { pieceSlug: entry } : entry) as HangEntry)
    .map((e) => ({ e, piece: call<Piece | null>("getPiece", e.pieceSlug ?? e.slug ?? e.piece ?? "") ?? null }))
    .filter((x): x is { e: HangEntry; piece: Piece } => !!x.piece);

  const take = (k: AnchorKey | undefined) => (k && !used.has(k) ? (used.add(k), k) : undefined);
  const isFlat = (p: Piece) => p.dimensionsCm.d <= 5;
  const placed = new Map<string, AnchorKey>();
  // 1. anchors the hang names
  for (const { e, piece } of entries) {
    const wanted = e.anchorId ?? e.anchor ?? e.anchorKey;
    const k = isAnchor(wanted) ? take(wanted) : undefined;
    if (k) placed.set(piece.slug, k);
  }
  // 2. flat works: the tallest hangs on the wall, the next stands on the bajot, then the chowki's edge
  for (const { piece } of entries.filter((x) => isFlat(x.piece) && !placed.has(x.piece.slug)).sort((a, b) => b.piece.dimensionsCm.h - a.piece.dimensionsCm.h)) {
    const k = take("wall-right") ?? take("bajot-right") ?? take("chowki-drape");
    if (k) placed.set(piece.slug, k);
  }
  // 3. standing pieces: the first is the hero on the chowki, large ones on the plinth, small ones raised
  for (const { piece } of entries.filter((x) => !isFlat(x.piece) && !placed.has(x.piece.slug))) {
    const h = piece.dimensionsCm.h;
    const k =
      take("chowki-centre") ??
      (h >= 28 ? (take("plinth-left") ?? take("bajot-right")) : undefined) ??
      SMALL_ANCHORS.map((a) => (ANCHORS[a].kind === "raised" && h > 45 ? undefined : a)).reduce<AnchorKey | undefined>((acc, a) => acc ?? take(a), undefined);
    if (k) placed.set(piece.slug, k);
  }

  for (const { piece } of entries) {
    const key = placed.get(piece.slug);
    if (!key) continue;
    const flat = isFlat(piece);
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
      heightCm: d.h,
      heightM: Math.max(0.05, d.h / 100),
      widthM: Math.max(0.05, d.w / 100),
      depthM: Math.max(0.003, d.d / 100),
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
