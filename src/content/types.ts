// Frontend-only content layer (founder instruction: frontend first, no backend yet).
// Most records are DEMONSTRATION content (isDemo: true) and render with the DEMO label. The founder's own
// pieces (CHANGES_DEC10 §6), their crafts and the house workshops that make them are real (isDemo: false).
export type Money = { amountMinor: number; currency: "INR" };

/** The four fixed collections (CHANGES_DEC10 §4). */
export type CategorySlug = "home-decor" | "artisan-art" | "luxury-gifting" | "limited-edition";
export type Category = {
  slug: CategorySlug; title: string; summary: string;
  /** A longer standfirst for the collection page; pages fall back to `summary` when absent. */
  intro?: string;
  /** The category's lead image: a piece in it, shown whole. */
  hero: { src: string; alt: string; pieceSlug: string };
};

export type Craft = { slug: string; name: string; region: string; state: string; family: string; summary: string; process: string[]; materials: string[]; giStatus: string; image: string; isDemo: boolean };
export type Maker = {
  slug: string; label: string; craftSlug: string; district: string; state: string;
  /** Year the maker began; empty when not yet confirmed. */ since: string;
  /** The maker's own words; empty when none have been given. */ statement: string;
  image: string | null; isDemo: boolean;
  /** One of the house's own workshops (named by craft; no invented names). */
  isHouseWorkshop?: boolean;
};
export type Piece = {
  slug: string; title: string; craftSlug: string; makerSlug: string;
  /** The piece's home collection (breadcrumbs, category labels). */
  category: CategorySlug;
  /** Further collections the piece is also shown in; getPieces({ category }) includes these. */
  alsoIn?: CategorySlug[];
  price: Money;
  /** False while the price is a placeholder awaiting the founder (shown as normal; nothing extra to visitors). */
  priceConfirmed: boolean;
  edition: { kind: "ONE_OF_A_KIND" | "LIMITED" | "OPEN"; size?: number; taken?: number };
  leadWeeks: [number, number]; dimensionsCm: { h: number; w: number; d: number }; weightG: number;
  /** False while the dimensions are approximate, awaiting the founder's measurements (an "approx." may be shown). */
  dimensionsConfirmed?: boolean;
  materials: string[]; story: string; care: string[];
  /**
   * `card`: the image for grids and tiles (PieceCard, maker and craft tiles): the cut-out for the founder's pieces
   * (set on a paper plate), the hero render for demo pieces. `cutout`: a transparent-background image for the Viewing Room.
   */
  images: { hero: string; card: string; details: string[]; spin: string[]; cutout?: string }; model: { glb: string; poster: string; sizeMB: number } | null;
  /**
   * The model and spin frames are an impression built from a photograph, not a scan or a render of the design: every
   * 3D and 360° view of the piece then carries MODEL_IMPRESSION_CAPTION.
   */
  modelIsImpression?: boolean;
  ledger: { artisan: number; materials: number; packaging: number; overhead: number; taxes: number };
  /** A deity or sacred figure: shown and placed with respect (no playful framing, never on the floor). */
  isSacredFigure?: boolean;
  label: string; isDemo: boolean;
};
export type JournalPost = {
  slug: string; title: string; dek: string; date: string; body: string[];
  /** The post's one cover image, used everywhere the post is shown. */
  cover: string;
  /** @deprecated Same as `cover`; kept for existing callers. */
  image: string;
  isDemo: true;
};
// Implemented in src/content/index.ts: getCategories, getCategory, getCrafts, getCraft, getMakers, getMaker, getPieces,
// getPiece, getJournal, getPost, searchAll(q), placeLabel(region, state), piecePlace(piece), inCategory(piece, category), demoSerial(slug), demoCertificate(code) (DEMO, SUPERSEDED, SUSPENDED,
// REVOKED, NOT_FOUND, MALFORMED), demoCertificateCodes, demoStatusCertificates, viewingRoomHang() (9 piece slugs, each
// with the Viewing Room anchor key it stands at).
