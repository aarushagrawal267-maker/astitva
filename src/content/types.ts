// Frontend-only content layer (founder instruction: frontend first, no backend yet).
// All data below is DEMONSTRATION content and must render with the DEMO badge.
export type Money = { amountMinor: number; currency: "INR" };
export type Craft = { slug: string; name: string; region: string; state: string; family: string; summary: string; process: string[]; materials: string[]; giStatus: string; image: string; isDemo: true };
export type Maker = { slug: string; label: string; craftSlug: string; district: string; state: string; /** Year the maker began; empty when not yet confirmed (demo records). */ since: string; statement: string; image: string | null; isDemo: true };
export type Piece = {
  slug: string; title: string; craftSlug: string; makerSlug: string; collectionSlugs: string[];
  price: Money; edition: { kind: "ONE_OF_A_KIND" | "LIMITED" | "OPEN"; size?: number; taken?: number };
  leadWeeks: [number, number]; dimensionsCm: { h: number; w: number; d: number }; weightG: number;
  materials: string[]; story: string; care: string[];
  images: { hero: string; details: string[]; spin: string[] }; model: { glb: string; poster: string; sizeMB: number } | null;
  ledger: { artisan: number; materials: number; packaging: number; overhead: number; taxes: number };
  label: string; isDemo: true;
};
export type Collection = { slug: string; title: string; summary: string; pieceSlugs: string[]; isDemo: true };
export type JournalPost = { slug: string; title: string; dek: string; date: string; body: string[]; image: string; isDemo: true };
// Implemented in src/content/index.ts: getCrafts, getCraft, getMakers, getMaker, getPieces, getPiece,
// getCollections, getCollection, getJournal, getPost, searchAll(q), demoSerial(slug), demoCertificate(code) (DEMO, SUPERSEDED, SUSPENDED, REVOKED, NOT_FOUND, MALFORMED), demoCertificateCodes, demoStatusCertificates, viewingRoomHang() (7 piece slugs with anchor ids).
