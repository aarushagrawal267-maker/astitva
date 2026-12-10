/**
 * The Viewing Room hang (§3.28, §5B.8), resolved from the static demo content layer.
 * Server-only (it reads public/ to find the room renditions): no three.js here. The client room receives
 * plain `RoomStop` data.
 */
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { makerName } from "@/components/artisans/maker-display";
import * as content from "@/content";
import type { Craft, Maker, Piece } from "@/content/types";
import { asset, stripBasePath } from "@/lib/asset";

export type AnchorKey =
  | "chowki-centre"
  | "chowki-drape"
  | "bajot-right"
  | "plinth-left"
  | "ledge-left"
  | "ledge-right"
  | "niche-left"
  | "niche-right"
  | "wall-right"
  | "wall-back-right";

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
  /** Wall anchors: the yaw (radians) of the wall's face, 0 facing into the room (+z), -π/2 the right wall. */
  facing?: number;
  /** The seat cue shown above the caption ("Seen seated, at the chowki"). */
  seat: string;
  view: AnchorView;
}

const floorView = (azimuthDeg: number, eye = 1.15, downDeg = 17): AnchorView => ({
  eye,
  downDeg,
  azimuthDeg,
  fill: 0.5,
});

/** Ten anchors composed for the hang; empty anchors stay unlit and unnumbered. */
export const ANCHORS: Record<AnchorKey, AnchorDef> = {
  "chowki-centre": {
    key: "chowki-centre",
    place: "on the chowki",
    position: [0, 0.35, -0.55],
    surface: "chowki",
    surfaceCm: 35,
    kind: "floor",
    seat: "Seen seated, at the chowki",
    view: { ...floorView(-10), fill: 0.4, lift: 0.18 },
  },
  "chowki-drape": {
    key: "chowki-drape",
    place: "on the chowki, at its edge",
    position: [0.28, 0.35, -0.4],
    surface: "chowki",
    surfaceCm: 35,
    kind: "floor",
    seat: "Seen seated, at the chowki",
    view: floorView(6),
  },
  "bajot-right": {
    key: "bajot-right",
    place: "on the bajot, right",
    position: [1.45, 0.3, -0.85],
    surface: "bajot",
    surfaceCm: 30,
    kind: "floor",
    seat: "Seen seated, at the bajot",
    view: { ...floorView(-14, 1.12, 15), fill: 0.56 },
  },
  "plinth-left": {
    key: "plinth-left",
    place: "on the sandstone plinth, left",
    position: [-1.45, 0.45, -0.85],
    surface: "sandstone plinth",
    surfaceCm: 45,
    kind: "floor",
    seat: "Seen seated, by the plinth",
    view: floorView(16, 1.2, 14),
  },
  "ledge-left": {
    key: "ledge-left",
    place: "on the ledge left of the door",
    position: [-1.0, 0.95, -1.85],
    surface: "ledge",
    surfaceCm: 95,
    kind: "raised",
    seat: "Seen kneeling, at the ledge",
    view: { eye: 1.35, downDeg: 6, azimuthDeg: 10, fill: 0.52 },
  },
  "ledge-right": {
    key: "ledge-right",
    place: "on the ledge right of the door",
    position: [1.0, 0.95, -1.85],
    surface: "ledge",
    surfaceCm: 95,
    kind: "raised",
    seat: "Seen kneeling, at the ledge",
    view: { eye: 1.35, downDeg: 6, azimuthDeg: -10, fill: 0.52 },
  },
  "niche-left": {
    key: "niche-left",
    place: "in the left niche",
    position: [-2.35, 1.1, -2.08],
    surface: "niche sill",
    surfaceCm: 110,
    kind: "raised",
    seat: "Seen kneeling, at the niche",
    view: { eye: 1.35, downDeg: 4, azimuthDeg: 18, fill: 0.5 },
  },
  "niche-right": {
    key: "niche-right",
    place: "in the right niche",
    position: [2.35, 1.1, -2.08],
    surface: "niche sill",
    surfaceCm: 110,
    kind: "raised",
    seat: "Seen kneeling, at the niche",
    view: { eye: 1.35, downDeg: 4, azimuthDeg: -18, fill: 0.5 },
  },
  "wall-right": {
    key: "wall-right",
    place: "on the right wall",
    position: [3.16, 1.55, -0.35],
    surface: "wall",
    surfaceCm: 155,
    kind: "wall",
    facing: -Math.PI / 2,
    seat: "Seen standing, facing the wall",
    view: { eye: 1.55, downDeg: 0, azimuthDeg: -90, fill: 0.62 },
  },
  // between the right ledge and the right niche, at standing eye height: a small tile or panel
  "wall-back-right": {
    key: "wall-back-right",
    place: "on the back wall, between the ledge and the niche",
    position: [1.7, 1.5, -1.985],
    surface: "wall",
    surfaceCm: 150,
    kind: "wall",
    facing: 0,
    seat: "Seen standing, facing the wall",
    view: { eye: 1.5, downDeg: 0, azimuthDeg: -6, fill: 0.5 },
  },
};

/** Where the chowki's two anchors move when both hold a piece (the chowki is 90 × 60 cm, centred at x 0, z -0.55). */
const CHOWKI_SHARED: Partial<Record<AnchorKey, Partial<AnchorDef>>> = {
  "chowki-centre": { position: [-0.2, 0.35, -0.47], view: { ...floorView(-14), fill: 0.42, lift: 0.18 } },
  "chowki-drape": { place: "on the chowki, behind", position: [0.17, 0.35, -0.72], view: floorView(10) },
};

/** The order of the walk: the chowki first (§5B.8), then left to right around the room. */
const ANCHOR_ORDER: AnchorKey[] = [
  "chowki-centre",
  "plinth-left",
  "niche-left",
  "ledge-left",
  "ledge-right",
  "wall-back-right",
  "niche-right",
  "bajot-right",
  "wall-right",
  "chowki-drape",
];

/** Where each kind of piece is placed when the hang does not name a valid anchor. */
const SMALL_ANCHORS: AnchorKey[] = [
  "ledge-left",
  "ledge-right",
  "niche-left",
  "niche-right",
  "bajot-right",
  "plinth-left",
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
  /** "Approx. 45 × 28 × 14 cm (…)" while the piece's sizes are estimates (dimensionsConfirmed: false). */
  dimensions: string;
  /** The sizes are estimates, not yet measured on the piece. */
  dimensionsApprox: boolean;
  heightCm: number;
  heightM: number;
  widthM: number;
  depthM: number;
  materials: string[];
  story: string;
  care: string[];
  model: { glb: string; poster: string; sizeMB: number } | null;
  /**
   * The lightweight room rendition the scene loads (base path applied), or null when the piece has no model
   * file: the demo pieces' /demo/models/room/*.glb, the founder's /products/<slug>/room.glb.
   */
  roomGlb: string | null;
  /**
   * The model is a 3D impression built from one photograph (the founder's pieces), not a scan: labelled
   * as such, and turned only within IMPRESSION_TURN (./impression) of its front, since it is relief-like
   * and thin from the side.
   */
  impression: boolean;
  image: string;
  /** The piece alone on a transparent ground (photographed pieces; shown when there is no model, or it fails). */
  cutout: string | null;
  /**
   * Shown as a cut-out standee: a photograph of the piece on an upright plane at its true height, turned
   * towards the visitor within limits. Like flat works it never turns; the same input rakes the lamp.
   */
  standee: boolean;
  /** Paintings and textiles: never turned (§3.28.1). */
  flat: boolean;
  /** Images of deities are placed raised (a niche or a ledge), never on the floor. */
  sacred: boolean;
  /** Demonstration content (renders, illustrative models); false for the house's own photographed pieces. */
  isDemo: boolean;
}

export interface RoomHang {
  stops: RoomStop[];
  makers: { slug: string; label: string }[];
  crafts: { slug: string; name: string }[];
  totalMB: number;
  isOpen: boolean;
}

type HangEntry = {
  pieceSlug?: string;
  slug?: string;
  piece?: string;
  anchorId?: string;
  anchor?: string;
  anchorKey?: string;
};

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
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(minor / 100);
}

function editionLabel(p: Piece): string {
  if (p.edition.kind === "ONE_OF_A_KIND") return "One of a kind";
  if (p.edition.kind === "LIMITED") return `Limited edition of ${p.edition.size ?? "—"}`;
  return "Made to order";
}

function isAnchor(v: string | undefined): v is AnchorKey {
  return !!v && v in ANCHORS;
}

/** The founder's four pieces (CHANGES_DEC10 §6), in case the content does not flag their models yet. */
const FOUNDER_SLUGS = new Set([
  "saraswati-wood-carving",
  "terracotta-lotus-tile",
  "standing-bronze-figure",
  "dhokra-tribal-couple",
]);

/** The content's `modelIsImpression` flag when it is set, else the founder's four pieces. */
export function isImpression(p: Piece): boolean {
  const flag = (p as { modelIsImpression?: boolean }).modelIsImpression;
  return typeof flag === "boolean" ? flag : FOUNDER_SLUGS.has(p.slug);
}

/** A file under public/, by its app path (no base path), with its size in MB; null when it is not there. */
function publicFile(path: string): { sizeMB: number } | null {
  try {
    const file = join(process.cwd(), "public", stripBasePath(path).replace(/^\/+/, ""));
    return existsSync(file) ? { sizeMB: statSync(file).size / 1e6 } : null;
  } catch {
    return null;
  }
}

/**
 * The room rendition of a piece's model: every piece is on view at once, so the room loads the light
 * rendition (about 25k triangles, 1024 px textures), not the piece page's model. A demo piece's
 * /demo/models/x.glb → /demo/models/room/x.glb; a founder piece → /products/<slug>/room.glb, used as soon as
 * that file exists, whether or not the content names a model yet. Null when there is no file (the cut-out).
 */
function roomModel(p: Piece): { glb: string; sizeMB: number } | null {
  const own = p.model?.glb
    ? stripBasePath(p.model.glb)
        .replace(/\/demo\/models\/([^/]+\.glb)$/, "/demo/models/room/$1")
        .replace(/(\/products\/[^/]+\/)model\.glb$/, "$1room.glb")
    : null;
  const candidates = [own, FOUNDER_SLUGS.has(p.slug) ? `/products/${p.slug}/room.glb` : null];
  for (const path of candidates) {
    if (!path) continue;
    const file = publicFile(path);
    if (file) return { glb: asset(path), sizeMB: file.sizeMB };
  }
  return null;
}

/** The founder's sacred figures (CHANGES_DEC10 §6), in case the content does not flag them yet. */
const SACRED_SLUGS = new Set(["saraswati-wood-carving", "standing-bronze-figure"]);

function isSacred(p: Piece): boolean {
  return (p as Piece & { isSacredFigure?: boolean }).isSacredFigure === true || SACRED_SLUGS.has(p.slug);
}

/**
 * The cut-out of a photographed piece: the content's own `images.cutout`, else the file that
 * scripts/products/prepare.mjs writes beside a /products/<slug>/hero.webp. Demonstration renders have none.
 */
export function cutoutOf(p: Piece): string | null {
  const own = (p.images as Piece["images"] & { cutout?: string | null }).cutout;
  if (own) return own;
  return /\/products\/[^/]+\/hero\.webp$/.test(p.images.hero)
    ? p.images.hero.replace(/hero\.webp$/, "cutout.webp")
    : null;
}

/** A small, square-ish, shallow relief (the lotus tile): hung on the wall rather than stood up. */
function isWallTile(p: Piece): boolean {
  const { h, w, d } = p.dimensionsCm;
  return (
    !!cutoutOf(p) &&
    (!p.model || isImpression(p)) &&
    d <= 8 &&
    h <= 45 &&
    Math.abs(h - w) / Math.max(h, w) < 0.25
  );
}

export function getRoomHang(): RoomHang {
  const raw = (call<HangEntry[] | string[]>("viewingRoomHang") ?? []) as (HangEntry | string)[];
  const sizes = new Map<string, number>();
  const used = new Set<AnchorKey>();
  const stops: RoomStop[] = [];
  const makers = new Map<string, string>();
  const crafts = new Map<string, string>();

  const entries = raw
    .map((entry) => (typeof entry === "string" ? { pieceSlug: entry } : entry) as HangEntry)
    .map((e) => ({
      e,
      piece: call<Piece | null>("getPiece", e.pieceSlug ?? e.slug ?? e.piece ?? "") ?? null,
    }))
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
  // 2. sacred figures are raised: the niches for those that fit under the arch, else the ledges
  for (const { piece } of entries
    .filter((x) => isSacred(x.piece) && !placed.has(x.piece.slug))
    .sort((a, b) => a.piece.dimensionsCm.h - b.piece.dimensionsCm.h)) {
    const fitsNiche = piece.dimensionsCm.h <= 50;
    const k =
      (fitsNiche ? (take("niche-left") ?? take("niche-right")) : undefined) ??
      take("ledge-right") ??
      take("ledge-left") ??
      (fitsNiche ? undefined : (take("niche-left") ?? take("niche-right")));
    if (k) placed.set(piece.slug, k);
  }
  // 3. a small square relief tile hangs on the back wall
  for (const { piece } of entries.filter((x) => isWallTile(x.piece) && !placed.has(x.piece.slug))) {
    const k = take("wall-back-right");
    if (k) placed.set(piece.slug, k);
  }
  // 4. flat works: the tallest hangs on the wall, the next stands on the bajot, then the chowki's edge
  for (const { piece } of entries
    .filter((x) => isFlat(x.piece) && !placed.has(x.piece.slug))
    .sort((a, b) => b.piece.dimensionsCm.h - a.piece.dimensionsCm.h)) {
    const k = take("wall-right") ?? take("bajot-right") ?? take("chowki-drape") ?? take("wall-back-right");
    if (k) placed.set(piece.slug, k);
  }
  // 5. standing pieces: the first is the hero on the chowki, large ones on the plinth, small ones raised,
  //    and the chowki's edge last
  for (const { piece } of entries.filter((x) => !isFlat(x.piece) && !placed.has(x.piece.slug))) {
    const h = piece.dimensionsCm.h;
    const k =
      take("chowki-centre") ??
      (h >= 28 ? (take("plinth-left") ?? take("bajot-right")) : undefined) ??
      SMALL_ANCHORS.map((a) => (ANCHORS[a].kind === "raised" && h > 45 ? undefined : a)).reduce<
        AnchorKey | undefined
      >((acc, a) => acc ?? take(a), undefined) ??
      take("chowki-drape");
    if (k) placed.set(piece.slug, k);
  }

  // Two pieces on the chowki: the figure steps forward and left, the work at the edge moves to the back
  // right, so neither hides the other from its seat.
  const shared =
    [...placed.values()].includes("chowki-centre") && [...placed.values()].includes("chowki-drape");
  const anchorFor = (k: AnchorKey): AnchorDef =>
    shared && CHOWKI_SHARED[k] ? { ...ANCHORS[k], ...CHOWKI_SHARED[k] } : ANCHORS[k];

  for (const { piece } of entries) {
    const key = placed.get(piece.slug);
    if (!key) continue;
    // a tile on the wall is shown flat, like a painting
    const flat = isFlat(piece) || (key.startsWith("wall") && isWallTile(piece));
    const cutout = cutoutOf(piece);
    const maker = call<Maker | null>("getMaker", piece.makerSlug);
    const craft = call<Craft | null>("getCraft", piece.craftSlug);
    // the house's workshops and demonstration makers are named as the Makers pages name them
    const makerLabel = maker ? makerName(maker, craft?.name ?? "").name : "An ASTITVA maker";
    const room = roomModel(piece);
    if (room) sizes.set(piece.slug, room.sizeMB);
    const d = piece.dimensionsCm;
    const inch = (cm: number) => (cm / 2.54).toFixed(1);
    const approx = piece.dimensionsConfirmed === false;
    stops.push({
      index: 0,
      anchor: anchorFor(key),
      slug: piece.slug,
      title: piece.title,
      label: piece.label,
      makerLabel,
      makerSlug: piece.makerSlug,
      craftName: craft?.name ?? piece.craftSlug,
      craftSlug: piece.craftSlug,
      // where the piece was made, from its maker (piecePlace): "" while the region is to be confirmed, never the
      // craft's demo region (a GI name such as Bastar must not be implied for a piece of unknown origin)
      region: call<string>("piecePlace", piece) ?? "",
      priceLabel: formatPrice(piece.price.amountMinor),
      editionLabel: editionLabel(piece),
      makingTime: `Made in ${piece.leadWeeks[0]}–${piece.leadWeeks[1]} weeks`,
      dimensions: `${approx ? "Approx. " : ""}${d.h} × ${d.w} × ${d.d} cm (${inch(d.h)} × ${inch(d.w)} × ${inch(d.d)} in)`,
      dimensionsApprox: approx,
      heightCm: d.h,
      heightM: Math.max(0.05, d.h / 100),
      widthM: Math.max(0.05, d.w / 100),
      depthM: Math.max(0.003, d.d / 100),
      materials: piece.materials,
      story: piece.story,
      care: piece.care,
      model: piece.model,
      roomGlb: room?.glb ?? null,
      impression: isImpression(piece),
      image: piece.images.hero,
      cutout,
      standee: !room && !!cutout && !flat,
      flat,
      sacred: isSacred(piece),
      isDemo: (piece as { isDemo?: boolean }).isDemo !== false,
    });
    makers.set(piece.makerSlug, maker ? makerLabel : piece.makerSlug);
    if (craft) crafts.set(craft.slug, craft.name);
  }

  // Stops follow the composition order of the anchors (featured chowki first).
  stops.sort((a, b) => ANCHOR_ORDER.indexOf(a.anchor.key) - ANCHOR_ORDER.indexOf(b.anchor.key));
  stops.forEach((s, i) => (s.index = i + 1));

  return {
    stops,
    makers: [...makers].map(([slug, label]) => ({ slug, label })),
    crafts: [...crafts].map(([slug, name]) => ({ slug, name })),
    totalMB:
      Math.round(
        stops.reduce((t, s) => t + (sizes.get(s.slug) ?? s.model?.sizeMB ?? (s.cutout ? 0.05 : 0)), 0.6) * 10,
      ) / 10,
    isOpen: stops.length >= MIN_PIECES_TO_OPEN,
  };
}

export const ROOM_CREDIT =
  "An original room in the tradition of western Rajasthan's merchant havelis, designed for ASTITVA by a commissioned artist (to be named). It reproduces no real building.";
