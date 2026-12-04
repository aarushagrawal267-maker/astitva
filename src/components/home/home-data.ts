/**
 * Home view model (RESTRUCTURE_PLAN §4). Built at render time from the static demo content layer
 * (frontend-only mode). Every record here is demonstration content; the site-wide preview notice says
 * so once, so nothing on Home carries a per-item pill. No figure is typed into copy: the room size is
 * computed from the model manifests.
 *
 * Art direction: each image appears once on the page. The hero, the four featured pieces, the room
 * band, the six craft tiles and the three journal plates are cast from different renders, and every
 * plate shows its object whole at the plate's aspect (4:5 objects, 3:2 only for a landscape piece or a
 * close-up). Each choice falls back to the data, so the page still fills if a record goes away.
 */
import { getCrafts, getJournal, getPieces } from "@/content";
import type { Craft, JournalPost, Piece } from "@/content/types";

export interface HomeTile {
  slug: string;
  title: string;
  meta: string;
  image: string;
  fallbackSrc: string;
  alt: string;
}

export interface HomeModel {
  /** The hero piece: one fully documented, editioned piece. */
  hero: { piece: Piece; craft: Craft } | null;
  /** Four pieces from four crafts and four makers, never the hero. */
  pieces: Piece[];
  /** The room band: a landscape piece from the room, whole in a 3:2 plate. */
  room: { piece: Piece; craft: Craft } | null;
  /** Six crafts, each shown through a render not used elsewhere on the page. */
  crafts: HomeTile[];
  journal: (HomeTile & { date: string })[];
  roomSizeMB: number | null;
}

/** The four steps of a commission (formerly the "Commission a master" chapter). */
export const MAKING_STEPS = [
  { title: "Choose a piece or describe one", body: "Start from a piece of the house, or tell us what you have in mind." },
  { title: "The maker accepts", body: "Your commission goes to the workshop. The maker confirms the timing before work begins." },
  { title: "Follow the making", body: "Dated notes from the workshop appear in your Making Journal as the piece takes shape." },
  { title: "Signed, numbered, delivered", body: "The piece leaves with its serial and certificate, insured to your door." },
] as const;

const HERO = "bell-metal-lota";
const FEATURED = ["dhokra-horse", "bidri-vase", "kalamkari-wall-hanging", "longpi-kettle"];
const ROOM = "pattachitra-panel";
/** Craft → the render its tile uses: a piece's whole render, or the craft's own render (null). */
const CRAFT_TILES: [craft: string, piece: string | null][] = [
  ["dhokra", "dhokra-lamp"],
  ["kalamkari", null],
  ["blue-pottery", "blue-pottery-bowl"],
  ["pattachitra", null],
  ["channapatna", "channapatna-spinning-top"],
  ["terracotta", "bankura-horse"],
];
/** Journal post → a close-up from a piece (piece slug, detail index) that tells the story. */
const JOURNAL_PLATES: Record<string, [piece: string, detail: number]> = {
  "what-lost-wax-means": ["dhokra-horse", 1],
  "reading-a-handmade-surface": ["bell-metal-lota", 1],
  "why-provenance-matters": ["bidri-vase", 0],
};

const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

/** "3 December 2026"; returns the input unchanged if it is not a date. */
function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : fmt.format(d);
}

/** The 800 px render where one exists (tiles are at most a third of the page wide). */
function small(src: string): string {
  return src.replace(/\/hero\.webp$/, "/hero-800.webp");
}

function place(c: Craft): string {
  return c.region.includes(c.state) ? c.region : `${c.region}, ${c.state}`;
}

export function loadHome(): HomeModel {
  const pieces = getPieces();
  const crafts = getCrafts();
  const craftMap = new Map(crafts.map((c) => [c.slug, c] as const));
  const pieceMap = new Map(pieces.map((p) => [p.slug, p] as const));

  const documented = (p: Piece | undefined): p is Piece => !!p && craftMap.has(p.craftSlug) && p.images.hero.length > 0;
  const withCraft = (p: Piece | undefined) => {
    const craft = p ? craftMap.get(p.craftSlug) : undefined;
    return p && craft ? { piece: p, craft } : null;
  };

  const heroPiece = [pieceMap.get(HERO), ...pieces.filter((p) => p.edition.kind !== "OPEN"), ...pieces].find(documented);
  const used = new Set<string>(heroPiece ? [heroPiece.slug] : []);

  // Featured: the cast list first, then any piece of an unused craft and maker.
  const chosen: Piece[] = [];
  const usedCrafts = new Set<string>();
  const usedMakers = new Set<string>();
  for (const p of [...FEATURED.map((s) => pieceMap.get(s)), ...pieces]) {
    if (chosen.length === 4) break;
    if (!documented(p) || used.has(p.slug) || usedCrafts.has(p.craftSlug) || usedMakers.has(p.makerSlug)) continue;
    chosen.push(p);
    used.add(p.slug);
    usedCrafts.add(p.craftSlug);
    usedMakers.add(p.makerSlug);
  }

  const roomPiece = [pieceMap.get(ROOM), ...pieces.filter((p) => !used.has(p.slug))].find(documented);
  if (roomPiece) used.add(roomPiece.slug);

  // Crafts: the cast list, then any other craft, each with a render no other plate on the page uses.
  const tiles: HomeTile[] = [];
  const cast = new Map(CRAFT_TILES);
  for (const c of [...CRAFT_TILES.map(([s]) => craftMap.get(s)), ...crafts]) {
    if (!c || tiles.length === 6 || tiles.some((t) => t.slug === c.slug)) continue;
    const piece = pieceMap.get(cast.get(c.slug) ?? "");
    const image = piece && !used.has(piece.slug) ? piece.images.hero : c.image;
    if (!image) continue;
    if (piece) used.add(piece.slug);
    tiles.push({ slug: c.slug, title: c.name, meta: place(c), image: small(image), fallbackSrc: image, alt: `${c.name}, ${place(c)}` });
  }

  const journal = [...getJournal()]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3)
    .map((post: JournalPost) => {
      const [slug, i] = JOURNAL_PLATES[post.slug] ?? ["", 0];
      const detail = pieceMap.get(slug)?.images.details[i];
      return { slug: post.slug, title: post.title, meta: formatDate(post.date), date: post.date, image: detail ?? post.image, fallbackSrc: post.image, alt: "" };
    });

  const models = pieces.flatMap((p) => (p.model ? [p.model] : []));
  const roomSizeMB = models.length > 0 ? Math.round(models.slice(0, 7).reduce((n, m) => n + m.sizeMB, 0) * 10) / 10 : null;

  return {
    hero: withCraft(heroPiece),
    pieces: chosen,
    room: withCraft(roomPiece),
    crafts: tiles,
    journal,
    roomSizeMB,
  };
}
