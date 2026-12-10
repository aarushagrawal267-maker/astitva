/**
 * Home view model (RESTRUCTURE_PLAN §4). Built at render time from the static demo content layer
 * (frontend-only mode). Every record here is demonstration content; the site-wide preview notice says
 * so once, so nothing on Home carries a per-item pill. No figure is typed into copy: the room size is
 * computed from the model manifests.
 *
 * Art direction (CHANGES_DEC10 §6): the hero is one of the founder's own pieces (the Dhokra tribal
 * couple, a real photograph, so no "Demonstration render" line). The featured grid opens with the
 * founder's four pieces; the collection tiles, room band, craft tiles and journal plates are cast from
 * other renders, and every plate shows its object whole at the plate's aspect. Each choice falls back
 * to the data, so the page still fills if a record goes away.
 */
import { getCrafts, getJournal, getPieces } from "@/content";
import type { Craft, JournalPost, Piece } from "@/content/types";
import { asset } from "@/lib/asset";

export interface HomeTile {
  slug: string;
  title: string;
  meta: string;
  image: string;
  fallbackSrc: string;
  alt: string;
}

/** One of the four collections (CHANGES_DEC10 §4), shown as a large tile linking to /collections/<slug>. */
export interface HomeCollectionTile extends HomeTile {
  href: string;
}

export interface HomeHero {
  slug: string;
  title: string;
  image: string;
  alt: string;
  caption: string;
}

export interface HomeModel {
  /** The hero: one of the founder's own pieces (a photograph, not a render). */
  hero: HomeHero;
  /** The four collections, each a large tile. */
  collections: HomeCollectionTile[];
  /** The founder's four pieces first, then up to four more. */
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

/** The founder's piece in the hero; its photographs are at /products/<slug>/ (CHANGES_DEC10 §6). */
const HERO = {
  slug: "dhokra-tribal-couple",
  title: "Dhokra tribal couple",
  image: "/products/dhokra-tribal-couple/hero.webp",
  alt: "Dhokra tribal couple: a pair of lost-wax brass figures standing together on one base.",
  caption: "Dhokra tribal couple · from the house's Dhokra workshop",
};
/** The founder's four real pieces (CHANGES_DEC10 §6), shown first in the featured grid. */
export const FOUNDER_PIECES = ["dhokra-tribal-couple", "saraswati-wood-carving", "terracotta-lotus-tile", "standing-bronze-figure"] as const;
/** The rest of the featured grid, after the founder's pieces. */
const FEATURED = ["kalamkari-wall-hanging", "longpi-kettle", "channapatna-spinning-top", "dhokra-horse"];
const ROOM = "pattachitra-panel";
/** The four collections (CHANGES_DEC10 §4), each tile cast from a render not used elsewhere on the page. */
export const HOME_COLLECTIONS: { slug: string; title: string; meta: string; piece: string }[] = [
  { slug: "home-decor", title: "Home Décor", meta: "Tiles, vessels and hangings for the home", piece: "blue-pottery-bowl" },
  { slug: "artisan-art", title: "Artisan Art", meta: "Carving, painting and casting by master hands", piece: "bankura-horse" },
  { slug: "luxury-gifting", title: "Luxury Gifting", meta: "Pieces chosen to be given", piece: "dhokra-lamp" },
  { slug: "limited-edition", title: "Limited Edition", meta: "Numbered pieces in small editions", piece: "bidri-vase" },
];
/** Craft → the render its tile uses: a piece's whole render, or the craft's own render (null). */
const CRAFT_TILES: [craft: string, piece: string | null][] = [
  ["dhokra", null],
  ["kalamkari", null],
  ["blue-pottery", "blue-pottery-bowl"],
  ["pattachitra", null],
  ["channapatna", "channapatna-spinning-top"],
  ["terracotta", null],
];
/** Journal post → a close-up from a piece (piece slug, detail index) that tells the story. */
const JOURNAL_PLATES: Record<string, [piece: string, detail: number]> = {
  "what-lost-wax-means": ["dhokra-horse", 1],
  "reading-a-handmade-surface": ["longpi-kettle", 1],
  "why-provenance-matters": ["bidri-vase", 0],
};

const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

/** "3 December 2026"; returns the input unchanged if it is not a date. */
function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : fmt.format(d);
}

/** The 800 px render where one exists (demo renders only; tiles are at most a third of the page wide). */
function small(src: string): string {
  return src.includes("/demo/images/") ? src.replace(/\/hero\.webp$/, "/hero-800.webp") : src;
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

  // Hero: the founder's Dhokra tribal couple. The photograph path is fixed (the media agent writes it);
  // the title and story come from the record once it is in the content layer.
  const heroRecord = pieceMap.get(HERO.slug);
  const hero: HomeHero = {
    slug: HERO.slug,
    title: heroRecord?.title ?? HERO.title,
    image: asset(HERO.image),
    alt: heroRecord ? `${heroRecord.title}. ${heroRecord.story}` : HERO.alt,
    caption: HERO.caption,
  };

  // Featured, first part: the founder's four pieces (they are only in the grid, never on another plate).
  const used = new Set<string>([HERO.slug]);
  const chosen: Piece[] = [];
  for (const slug of FOUNDER_PIECES) {
    const p = pieceMap.get(slug);
    if (!p || !p.images.hero) continue;
    chosen.push(p);
    used.add(p.slug);
  }

  // Collections: four large tiles, each from a render no other plate on the page uses.
  const collections: HomeCollectionTile[] = HOME_COLLECTIONS.map((c) => {
    const p = pieceMap.get(c.piece);
    const piece = documented(p) && !used.has(p.slug) ? p : pieces.find((x) => documented(x) && !used.has(x.slug));
    if (piece) used.add(piece.slug);
    const image = piece?.images.hero ?? "";
    return { slug: c.slug, href: `/collections/${c.slug}`, title: c.title, meta: c.meta, image: small(image), fallbackSrc: image, alt: "" };
  });

  // Featured, second part: the cast list, then any other piece, up to four more.
  const featuredMax = chosen.length + 4;
  for (const p of [...FEATURED.map((s) => pieceMap.get(s)), ...pieces]) {
    if (chosen.length >= featuredMax) break;
    if (!documented(p) || used.has(p.slug) || p.slug === ROOM) continue;
    chosen.push(p);
    used.add(p.slug);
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
    hero,
    collections,
    pieces: chosen,
    room: withCraft(roomPiece),
    crafts: tiles,
    journal,
    roomSizeMB,
  };
}
