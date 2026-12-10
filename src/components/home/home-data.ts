/**
 * Home view model (RESTRUCTURE_PLAN §4). Built at render time from the static content layer
 * (frontend-only mode). The founder's four pieces are real ASTITVA pieces photographed by the founder;
 * the rest is demonstration content, which the site-wide preview notice covers once, so nothing on Home
 * carries a per-item pill. No figure is typed into copy: the room size is computed from the model
 * manifests.
 *
 * Art direction (CHANGES_DEC10 §6, §10): the hero is the founder's Dhokra tribal couple. The collection
 * tiles are the same tiles, images and summaries as /collections (one source: src/content categories).
 * The room band shows a founder piece: its 3D-impression poster once the content layer carries one
 * (labelled as an impression, not a scan), otherwise its photograph. A founder photograph is never
 * captioned as a demonstration render. Each choice falls back to the data, so the page still fills if a
 * record goes away.
 */
import { getCategories, getCrafts, getJournal, getPieces } from "@/content";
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

export interface HomeRoomPlate {
  slug: string;
  image: string;
  alt: string;
  caption: string;
  /** True when the image is a 3D impression built from the photograph (CHANGES_DEC10 §10). */
  impression: boolean;
}

/** The label every 3D impression of a founder piece carries (CHANGES_DEC10 §10). */
export const IMPRESSION_LABEL = "3D impression from photograph — not a scan of the piece";

export interface HomeModel {
  /** The hero: one of the founder's own pieces (a photograph, not a render). */
  hero: HomeHero;
  /** The four collections, each a large tile. */
  collections: HomeCollectionTile[];
  /** The founder's four pieces first, then up to four more. */
  pieces: Piece[];
  /** The room band: a founder piece, as its 3D-impression poster or (until one exists) its photograph. */
  room: HomeRoomPlate | null;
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
  { title: "Signed, numbered, delivered", body: "The piece leaves with its serial and certificate, packed for the journey." },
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
/** The founder piece in the room band (it stands in the Viewing Room on a plinth). */
const ROOM = "saraswati-wood-carving";
/**
 * The four collections (CHANGES_DEC10 §4) in Home's order. Title, summary and image come from the
 * category records in src/content (the same as /collections); `meta` is only the fallback line if a
 * record has no summary.
 */
export const HOME_COLLECTIONS: { slug: string; title: string; meta: string }[] = [
  { slug: "home-decor", title: "Home Décor", meta: "Tiles, vessels and hangings to live with" },
  { slug: "artisan-art", title: "Artisan Art", meta: "Carving, casting and painting by hand" },
  { slug: "luxury-gifting", title: "Luxury Gifting", meta: "Pieces chosen to be given" },
  { slug: "limited-edition", title: "Limited Edition", meta: "Made once, or in small numbered editions" },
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

  // Collections: one source with /collections: the category records' titles, summaries and images
  // (the founder's photographs). Home's order; a category missing from the content layer is skipped.
  const categoryMap = new Map(getCategories().map((c) => [c.slug, c] as const));
  const collections: HomeCollectionTile[] = HOME_COLLECTIONS.flatMap((h) => {
    const c = categoryMap.get(h.slug);
    if (!c) return [];
    return [{ slug: c.slug, href: `/collections/${c.slug}`, title: c.title, meta: c.summary || h.meta, image: c.hero.src, fallbackSrc: c.hero.src, alt: c.hero.alt }];
  });

  // Featured, second part: the cast list, then any other piece, up to four more.
  const featuredMax = chosen.length + 4;
  for (const p of [...FEATURED.map((s) => pieceMap.get(s)), ...pieces]) {
    if (chosen.length >= featuredMax) break;
    if (!documented(p) || used.has(p.slug)) continue;
    chosen.push(p);
    used.add(p.slug);
  }

  // Room band: a founder piece (never a demonstration render). Its 3D-impression poster once the
  // content layer carries one for it (CHANGES_DEC10 §10), otherwise its photograph.
  const roomPiece = [ROOM, ...FOUNDER_PIECES].map((s) => pieceMap.get(s)).find((p) => !!p && !p.isDemo && !!p.images.hero);
  const poster = roomPiece?.model?.poster;
  const impression = !!poster && poster.includes("/products/");
  const room: HomeRoomPlate | null = roomPiece
    ? {
        slug: roomPiece.slug,
        image: impression && poster ? poster : roomPiece.images.hero,
        alt: `${roomPiece.title}. ${roomPiece.story}`,
        caption: impression ? `${roomPiece.title} · ${IMPRESSION_LABEL}` : `${roomPiece.title} · one of the pieces in the room`,
        impression,
      }
    : null;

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
    room,
    crafts: tiles,
    journal,
    roomSizeMB,
  };
}
