// Content layer (frontend-only mode). Most records are illustrative DEMONSTRATION entries (isDemo: true): prices are
// illustrative INR and the demo makers are anonymised, not real people. The founder's four pieces (CHANGES_DEC10 §6),
// the three crafts they add and the house workshops that make them are real (isDemo: false).
import { asset } from "@/lib/asset";
import { creationSerial, formatPublicCode, parsePublicCode } from "@/lib/ids";
import type { Category, CategorySlug, Craft, Maker, Piece, JournalPost } from "./types";

const GI_TBC = "GI status to be confirmed";
/** Region of a house workshop that has not been confirmed yet (CHANGES_DEC10 §6). */
export const REGION_TBC = "Region to be confirmed";
/**
 * A place line for labels, tiles and meta ("Bastar, Chhattisgarh"). Returns "" while the region is to be confirmed,
 * so nothing stands in for an unknown place; show REGION_TBC once, in the piece's details or the maker's record.
 */
export function placeLabel(region: string, state: string): string {
  const r = region.trim();
  if (!r || r === REGION_TBC) return "";
  const s = state.trim();
  return s && s !== "India" && s !== r ? `${r}, ${s}` : r;
}
// File URLs go through asset() so they carry the base path of the static export (src/lib/asset.ts).
const img = (slug: string) => asset(`/demo/images/${slug}/hero.webp`);
/** The founder's photographs, prepared by the media agent into public/products/<slug>/. */
const product = (slug: string, file: "hero" | "detail-1" | "detail-2" | "cutout" | "poster") => asset(`/products/${slug}/${file}.webp`);
/** A founder piece's 3D impression (model.glb) and its 36 turntable frames (spin/00–35.webp). */
const productModel = (slug: string, sizeMB: number) => ({ glb: asset(`/products/${slug}/model.glb`), poster: product(slug, "poster"), sizeMB });
const productSpin = (slug: string) => Array.from({ length: 36 }, (_, i) => asset(`/products/${slug}/spin/${String(i).padStart(2, "0")}.webp`));

const crafts: Craft[] = [
  { slug: "dhokra", name: "Dhokra", region: "Bastar", state: "Chhattisgarh", family: "Metal", summary: "Non-ferrous metal casting by the lost-wax method, practised by several communities across central and eastern India.", process: ["Clay core is shaped and dried", "Core is wrapped in fine wax threads and modelled", "Wax is encased in clay with a pouring channel", "Mould is heated; wax melts out and molten brass is poured", "Mould is broken and the casting is cleaned"], materials: ["Brass", "Beeswax or resin wax", "Clay"], giStatus: "“Bastar Dhokra” is a registered Geographical Indication. The name is used only for pieces made by registered producers in Bastar.", image: img("dhokra"), isDemo: true },
  { slug: "bronze-casting", name: "Bronze casting (lost-wax)", region: REGION_TBC, state: "India", family: "Metal", summary: "Figures cast in bronze by the lost-wax method: a wax model is encased in clay, the wax is melted out, and molten bronze takes its place.", process: ["The figure is modelled in wax", "The wax model is coated in layers of fine clay, leaving a channel for the metal", "The mould is dried and heated so the wax runs out", "Molten bronze is poured into the space the wax has left", "Once cool, the mould is broken away", "The casting is cleaned, chased and finished by hand"], materials: ["Bronze", "Wax", "Clay"], giStatus: GI_TBC, image: product("standing-bronze-figure", "hero"), isDemo: false },
  { slug: "bidriware", name: "Bidriware", region: "Bidar", state: "Karnataka", family: "Metal", summary: "Zinc-alloy objects blackened with a soil paste and inlaid with silver.", process: ["Zinc–copper alloy is cast in a mould", "The surface is darkened with copper sulphate so the design can be drawn", "Design is engraved by hand", "Silver wire or sheet is hammered into the grooves", "The piece is filed and buffed", "A paste of Bidar soil and sal ammoniac turns the alloy black and leaves the silver bright", "Rubbed with oil to deepen the black"], materials: ["Zinc alloy", "Silver", "Bidar soil"], giStatus: "“Bidriware” is a registered Geographical Indication (Karnataka).", image: img("bidriware"), isDemo: true },
  { slug: "blue-pottery", name: "Blue pottery", region: "Jaipur", state: "Rajasthan", family: "Ceramic", summary: "Quartz-based, low-fired ware painted in cobalt and copper oxide blues.", process: ["Quartz paste body is moulded", "Piece is dried and smoothed", "Designs are painted in oxides", "Glazed and low-fired"], materials: ["Quartz powder", "Glass", "Fuller's earth", "Metal oxides"], giStatus: "“Blue Pottery of Jaipur” is a registered Geographical Indication (Rajasthan).", image: img("blue-pottery"), isDemo: true },
  { slug: "longpi", name: "Longpi pottery", region: "Ukhrul", state: "Manipur", family: "Ceramic", summary: "Hand-built black pottery of Longpi village of the Tangkhul Naga, made from ground serpentine rock and clay without a wheel.", process: ["Serpentine rock is ground and mixed with clay", "Forms are rolled and built by hand on moulds", "Pieces are fired in an open bonfire", "Hot pieces are rubbed with leaves for a dark sheen"], materials: ["Serpentine stone", "Clay", "Cane (for handles)"], giStatus: "GI application filed (2025); not yet registered", image: img("longpi"), isDemo: true },
  { slug: "wood-carving", name: "Wood carving", region: REGION_TBC, state: "India", family: "Wood", summary: "Figures and panels cut by hand from seasoned wood with chisels, gouges and a mallet, a practice found in many regions of India.", process: ["The wood is seasoned so that it does not split as it dries", "The figure is drawn onto the block", "The rough form is cut away with chisels and a mallet", "Details are carved with fine chisels and gouges", "The surface is smoothed and finished"], materials: ["Seasoned wood (species to be confirmed)"], giStatus: GI_TBC, image: product("saraswati-wood-carving", "hero"), isDemo: false },
  { slug: "channapatna", name: "Channapatna lacquerware", region: "Channapatna", state: "Karnataka", family: "Wood", summary: "Turned wooden toys and objects finished with coloured lac.", process: ["Soft wood is seasoned", "Form is turned on a lathe", "Lac stick is pressed against the spinning piece", "Finished with a leaf burnish"], materials: ["Wrightia (aale mara) wood", "Lac", "Natural dyes"], giStatus: "“Channapatna Toys & Dolls” is a registered Geographical Indication (Karnataka).", image: img("channapatna"), isDemo: true },
  { slug: "pattachitra", name: "Pattachitra", region: "Puri district", state: "Odisha", family: "Painting", summary: "Painting on treated cloth or palm leaf, with narrative scenes and fine borders.", process: ["Cloth is coated with chalk and gum", "Surface is burnished", "Outlines are drawn directly with a brush", "Mineral and natural colours are filled", "Finished with a lacquer coat"], materials: ["Cotton cloth", "Tamarind seed gum", "Natural pigments"], giStatus: "“Orissa Pattachitra” is a registered Geographical Indication (Odisha).", image: img("pattachitra"), isDemo: true },
  { slug: "kalamkari", name: "Kalamkari", region: "Srikalahasti", state: "Andhra Pradesh", family: "Textile", summary: "Hand-drawn and dyed cotton using a bamboo pen and mordants.", process: ["Cloth is treated with myrobalan and milk", "Outlines are drawn with a kalam (pen)", "Mordants are applied", "Cloth is dyed and washed repeatedly"], materials: ["Cotton", "Myrobalan", "Alum", "Natural dyes"], giStatus: GI_TBC, image: img("kalamkari"), isDemo: true },
  { slug: "terracotta", name: "Bankura terracotta", region: "Bankura", state: "West Bengal", family: "Ceramic", summary: "Wheel-thrown and hand-joined fired clay from Panchmura in Bankura district, best known for the long-necked Bankura horse.", process: ["Clay is levigated and kneaded", "Parts are thrown on the wheel or pressed and modelled by hand", "Parts are joined and detailed by hand", "Coated with slip and fired"], materials: ["Local clay", "Slip"], giStatus: "“Bankura Panchmura Terracotta Craft” is a registered Geographical Indication (West Bengal, 2018).", image: img("bankura-horse"), isDemo: true },
  { slug: "terracotta-relief", name: "Terracotta relief", region: REGION_TBC, state: "India", family: "Ceramic", summary: "Wall tiles and panels modelled in low relief in clay and fired unglazed.", process: ["Clay is levigated and kneaded", "A slab is rolled and the relief is modelled and cut by hand", "The tile is dried slowly and evenly", "Fired in a kiln"], materials: ["Clay"], giStatus: GI_TBC, image: product("terracotta-lotus-tile", "hero"), isDemo: false },
];

/** The house's own workshops for the founder's pieces: named by craft, region to be confirmed (§6). */
const HOUSE_WORKSHOPS: [craftSlug: string, craftWords: string][] = [
  ["wood-carving", "wood carving"],
  ["terracotta-relief", "terracotta relief"],
  ["bronze-casting", "bronze casting"],
  ["dhokra", "Dhokra"],
];

const makers: Maker[] = [
  ...crafts.filter((c) => c.isDemo).map((c): Maker => ({
    slug: `demo-${c.slug}`, label: `Demonstration maker · ${c.name.includes(c.region) ? c.name : `${c.name}, ${c.region}`}`, craftSlug: c.slug,
    district: c.region, state: c.state, since: "",
    statement: `A demonstration profile standing in for a ${c.name} workshop. Real maker profiles will be published only with consent.`,
    image: null, isDemo: true,
  })),
  ...HOUSE_WORKSHOPS.map(([craftSlug, words]): Maker => ({
    slug: `house-${craftSlug}`, label: `The house's ${words} workshop`, craftSlug,
    district: REGION_TBC, state: "", since: "", statement: "", image: null, isDemo: false, isHouseWorkshop: true,
  })),
];

const categories: Category[] = [
  { slug: "home-decor", title: "Home Décor", summary: "Pieces made to live with, in the rooms you use every day.",
    intro: "Wall tiles, vessels and hangings in clay, metal, wood and cloth, made by hand to be hung, handled and used rather than kept behind glass. Each one carries the marks of the hands and tools that made it, and its care is set out on its page.",
    hero: { src: product("terracotta-lotus-tile", "hero"), alt: "Lotus and bird, a terracotta wall tile", pieceSlug: "terracotta-lotus-tile" } },
  { slug: "artisan-art", title: "Artisan Art", summary: "Sculpture and painting to be looked at closely and kept for a lifetime.",
    intro: "Carved, cast and painted figures and panels, where the skill of the hand is the subject of the piece. Look closely and the method shows: the chisel's cut in wood, the wax thread in brass, the brush line in a painted border.",
    hero: { src: product("saraswati-wood-carving", "hero"), alt: "Saraswati, carved in wood", pieceSlug: "saraswati-wood-carving" } },
  { slug: "luxury-gifting", title: "Luxury Gifting", summary: "Handmade pieces chosen to be given, and to be kept.",
    intro: "From small pieces for a host to works for a wedding or a milestone, each is chosen because it can be given with confidence. Each is sent with the story of its making, so the person who opens it knows what they are holding.",
    hero: { src: product("dhokra-tribal-couple", "hero"), alt: "Dhokra couple, cast in brass", pieceSlug: "dhokra-tribal-couple" } },
  { slug: "limited-edition", title: "Limited Edition", summary: "Pieces made once, or in small numbered editions.",
    intro: "Some methods allow only one: a lost-wax mould is broken to free its casting, and a carving is cut from a single block. Where a design is made more than once, every piece is numbered in the house registry.",
    hero: { src: product("standing-bronze-figure", "hero"), alt: "Standing figure in bronze", pieceSlug: "standing-bronze-figure" } },
];

type P = [slug: string, title: string, craft: string, category: CategorySlug, priceInr: number, kind: Piece["edition"]["kind"], dims: [number, number, number], weightG: number, materials: string[], story: string];
const raw: P[] = [
  ["dhokra-horse", "Dhokra horse", "dhokra", "artisan-art", 18500, "ONE_OF_A_KIND", [22, 18, 7], 1100, ["Brass"], "A standing horse in lost-wax brass, its surface carrying the trace of each wax thread."],
  ["dhokra-lamp", "Dhokra hanging lamp", "dhokra", "luxury-gifting", 12800, "LIMITED", [30, 12, 12], 750, ["Brass"], "A small hanging lamp cast with a bird finial."],
  ["bidri-vase", "Bidri vase", "bidriware", "limited-edition", 24000, "ONE_OF_A_KIND", [20, 10, 10], 650, ["Zinc alloy", "Silver"], "A slender vase with poppy-leaf silver inlay on a matt black ground."],
  ["blue-pottery-bowl", "Blue pottery bowl", "blue-pottery", "home-decor", 6200, "LIMITED", [8, 22, 22], 500, ["Quartz paste", "Oxide glaze"], "A shallow bowl painted with a cobalt floral ring."],
  ["longpi-kettle", "Longpi kettle", "longpi", "home-decor", 7800, "OPEN", [18, 20, 16], 1200, ["Serpentine stone", "Clay", "Cane"], "A black Longpi pot made as a kettle, with a cane-wrapped handle."],
  ["channapatna-spinning-top", "Channapatna tops (set of three)", "channapatna", "luxury-gifting", 2400, "OPEN", [6, 6, 6], 120, ["Wood", "Lac"], "Three lathe-turned tops in lac colours."],
  ["pattachitra-panel", "Pattachitra panel", "pattachitra", "artisan-art", 16000, "ONE_OF_A_KIND", [45, 60, 1], 300, ["Treated cotton", "Natural pigments"], "A narrative panel with a dense floral border."],
  ["kalamkari-wall-hanging", "Kalamkari wall hanging", "kalamkari", "home-decor", 11500, "ONE_OF_A_KIND", [90, 60, 0.3], 250, ["Cotton", "Natural dyes"], "Hand-drawn tree-of-life composition in madder and indigo."],
  ["bankura-horse", "Bankura horse", "terracotta", "artisan-art", 5400, "LIMITED", [35, 28, 10], 1800, ["Terracotta"], "The stylised long-necked horse, wheel-thrown in parts and joined by hand."],
];

const ledgerFor = (inr: number) => {
  const t = Math.round(inr * 100);
  const taxes = Math.round(t * 0.12 / 1.12);
  const artisan = Math.round(t * 0.5), materials = Math.round(t * 0.15), packaging = Math.round(t * 0.05);
  return { artisan, materials, packaging, overhead: t - taxes - artisan - materials - packaging, taxes };
};

const demoPieces: Piece[] = raw.map(([slug, title, craft, category, inr, kind, [h, w, d], weightG, materials, story]) => ({
  slug, title, craftSlug: craft, makerSlug: `demo-${craft}`, category,
  price: { amountMinor: inr * 100, currency: "INR" }, priceConfirmed: false,
  edition: kind === "LIMITED" ? { kind, size: 12, taken: 4 } : { kind },
  leadWeeks: kind === "OPEN" ? [2, 4] : [3, 6], dimensionsCm: { h, w, d }, weightG, materials, story,
  care: ["Dust with a soft dry cloth", "Keep away from prolonged damp", "Avoid abrasive cleaners"],
  images: { hero: asset(`/demo/images/${slug}/hero.webp`), card: asset(`/demo/images/${slug}/hero.webp`), details: [asset(`/demo/images/${slug}/detail-1.webp`), asset(`/demo/images/${slug}/detail-2.webp`)], spin: Array.from({ length: slug === "bankura-horse" ? 28 : 36 }, (_, i) => asset(`/demo/images/${slug}/spin/${String(i).padStart(2, "0")}.webp`)) },
  // Every demo piece ships a GLB; paintings and textiles have no 3D tab in v1 (§3.4.2).
  model: !["pattachitra", "kalamkari"].includes(craft) ? { glb: asset(`/demo/models/${slug}.glb`), poster: asset(`/demo/images/${slug}/hero.webp`), sizeMB: 2 } : null,
  ledger: ledgerFor(inr), label: "Demonstration piece · illustrative price", isDemo: true,
}));

/**
 * The founder's own pieces (CHANGES_DEC10 §6): real photographs, so no DEMO label. One photograph each: the 3D model
 * and the 36 spin frames in public/products/<slug>/ are an impression built from that one photograph, not a scan, and
 * carry `modelIsImpression` so every 3D and 360° view says so. Price, dimensions and weight are placeholders
 * until the founder confirms them (priceConfirmed: false, dimensionsConfirmed: false). Heights follow §10 (Saraswati
 * ~45 cm, lotus tile ~30 × 30 × 3 cm, bronze figure ~60 cm, Dhokra couple ~40 cm); width and depth are the extents
 * of each model.glb, which is built at that height, so the text, the Dimensions overlay, AR and the room agree.
 * Lost-wax castings and hand carvings are one of a kind by method: the mould is broken, the block is cut once.
 */
/** Shown with every 3D and 360° view of a piece whose model is an impression from a photograph (`modelIsImpression`). */
export const MODEL_IMPRESSION_CAPTION = "3D impression from photograph — not a scan of the piece";

type F = { slug: string; title: string; craft: string; category: CategorySlug; alsoIn?: CategorySlug[]; inr: number; kind: Piece["edition"]["kind"]; dims: [number, number, number]; weightG: number; materials: string[]; story: string; care: string[]; sacred?: boolean;
  /** model.glb's size in MB (decimal, one place), shown on the 3D tab's "Load the 3D model" opt-in. */
  modelMB: number };
const founder: F[] = [
  {
    slug: "saraswati-wood-carving", title: "Saraswati, carved in wood", craft: "wood-carving", category: "artisan-art", inr: 28000, kind: "ONE_OF_A_KIND",
    dims: [45, 28, 14], weightG: 1800, materials: ["Wood (species to be confirmed)"], sacred: true, modelMB: 1.2,
    story: "Saraswati, goddess of learning, music and the arts, sits on an open lotus with the veena across her lap, a crown on her head and a halo behind it. Her jewellery, the folds of her garment and the petals beneath her were cut by hand with chisel and gouge, and the tool marks are left to be seen. She rises from a stepped base banded with a wave pattern, made to be kept raised: on a shelf, a chowki or a home shrine.",
    care: [
      "Keep raised, on a shelf, chowki or shrine, never on the floor",
      "Lift from the base, never by the veena or the raised hands",
      "Dust with a soft, dry brush to reach the carved detail",
      "Keep away from direct sun, heat and damp; use no oils, sprays or polish",
      "If kept for worship, set water, kumkum, sandal paste and flowers on a plate before her, not on the wood: they stain and soften it.",
    ],
  },
  {
    slug: "terracotta-lotus-tile", title: "Lotus and bird, terracotta wall tile", craft: "terracotta-relief", category: "home-decor", inr: 6500, kind: "OPEN",
    dims: [30, 30, 3], weightG: 2200, materials: ["Terracotta (unglazed fired clay)"], modelMB: 0.9,
    story: "A bird comes down over a lotus pond: an open flower with its seed head, a tall bud on its stalk and three round leaves above the ripple of the water. The whole scene is raised in relief from a single square of fired clay, left unglazed. Hung where light falls across it from the side, the leaves and the bird's wing stand forward from the wall.",
    care: [
      "Hang from a fixing rated for its full weight",
      "Dust with a soft, dry brush; the relief holds dust in its folds",
      "Keep indoors and dry: unglazed clay takes up water and can stain",
      "Do not wash it or use cleaners",
    ],
  },
  {
    // The deity is not named until the founder confirms it with the maker (cultural review 1).
    slug: "standing-bronze-figure", title: "Standing figure in bronze", craft: "bronze-casting", category: "limited-edition", inr: 65000, kind: "ONE_OF_A_KIND",
    dims: [60, 25, 20], weightG: 3200, materials: ["Bronze"], sacred: true, modelMB: 1,
    story: "A standing figure in the South Indian bronze tradition: a tall crown of matted locks, a gentle three-bend pose, raised hands, on a round lotus base. Cast in bronze by the lost-wax method and finished by hand. The deity it depicts will be named here once confirmed with the maker.",
    care: [
      "Keep raised, on a plinth, shelf or shrine, never on the floor",
      "Lift by the base, never by the raised arm",
      "Handle with clean, dry hands or cotton gloves; skin oils mark bronze",
      "Do not polish: the patina protects the metal and is part of its finish",
      "If kept for worship, rinse with clean water after abhishekam and dry at once; turmeric, kumkum and sandal paste mark the patina.",
    ],
  },
  {
    // Slug kept from the first upload; the title avoids "tribal" as a style label (cultural review 5).
    slug: "dhokra-tribal-couple", title: "Dhokra couple", craft: "dhokra", category: "luxury-gifting", inr: 22000, kind: "ONE_OF_A_KIND",
    dims: [40, 29, 7], weightG: 2100, materials: ["Brass"], modelMB: 1.2,
    story: "A couple stand side by side on one base, dressed in their finery: heavy necklaces, armlets, anklets and, on one, a plume of feathers. They were cast in brass by the Dhokra lost-wax method, in which every detail is first laid on in fine threads of wax and the mould is broken to free the casting. That threaded texture survives on their wrapped garments, their jewellery and the base, so no two castings are the same.",
    care: [
      "Dust with a soft, dry brush to reach the wire-work",
      "Lift by the base, not by the arms or the headdress",
      "Do not polish or use metal cleaners: the dark patina is part of the finish",
      "Keep dry",
    ],
  },
];

const founderPieces: Piece[] = founder.map((f) => ({
  slug: f.slug, title: f.title, craftSlug: f.craft, makerSlug: `house-${f.craft}`, category: f.category, ...(f.alsoIn ? { alsoIn: f.alsoIn } : {}),
  price: { amountMinor: f.inr * 100, currency: "INR" }, priceConfirmed: false,
  edition: { kind: f.kind }, leadWeeks: f.kind === "OPEN" ? [2, 4] : [3, 6],
  dimensionsCm: { h: f.dims[0], w: f.dims[1], d: f.dims[2] }, dimensionsConfirmed: false, weightG: f.weightG, materials: f.materials, story: f.story, care: f.care,
  images: { hero: product(f.slug, "hero"), card: product(f.slug, "cutout"), details: [product(f.slug, "detail-1"), product(f.slug, "detail-2")], spin: productSpin(f.slug), cutout: product(f.slug, "cutout") },
  model: productModel(f.slug, f.modelMB), modelIsImpression: true, ledger: ledgerFor(f.inr), ...(f.sacred ? { isSacredFigure: true } : {}),
  label: "An ASTITVA piece", isDemo: false,
}));

// Demo pieces keep their place first so their demo serials stay stable; the founder's pieces follow.
const pieces: Piece[] = [...demoPieces, ...founderPieces];

// `image` mirrors `cover` for existing callers (see JournalPost).
const journal: JournalPost[] = ([
  { slug: "what-lost-wax-means", title: "What lost-wax means", dek: "Every cire-perdue casting begins as a model that will be destroyed.", date: "2026-10-02", cover: product("standing-bronze-figure", "hero"), isDemo: true,
    body: ["In lost-wax casting, a form is modelled in wax (in Dhokra, over a clay core; in South Indian bronze icons, usually solid), encased in clay, and heated until the wax runs out. Metal takes its place.", "Because the mould is broken to release the casting, no two pieces are identical. Variation is the record of the method, not a flaw."] },
  { slug: "reading-a-handmade-surface", title: "Reading a handmade surface", dek: "Tool marks, burnish and small asymmetries tell you how a piece was made.", date: "2026-10-20", cover: img("longpi"), isDemo: true,
    body: ["Hammered metal shows faint facets; turned wood shows concentric rings; hand-built clay shows the pressure of fingers.", "Learning to see these marks is the easiest way to understand what you are buying and why it costs what it does."] },
  { slug: "why-provenance-matters", title: "Why provenance matters", dek: "A certificate is only useful if it says something checkable.", date: "2026-11-10", cover: img("pattachitra"), isDemo: true,
    body: ["Provenance answers who made a piece, where, and with what. It protects makers from imitation and buyers from misdescription.", "Geographical Indication registrations protect some craft names; we state GI status only where it can be verified.", "Certificates on this site are demonstration certificates."] },
] satisfies Omit<JournalPost, "image">[]).map((j) => ({ ...j, image: j.cover }));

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
  { code: "DEM0-2026-0001-H", pieceSlug: "blue-pottery-bowl", status: "DEMO", issued: "2026-11-01" },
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

export const getCategories = () => categories;
export const getCategory = (slug: string) => categories.find((c) => c.slug === slug) ?? null;
export const getCrafts = () => crafts;
export const getCraft = (slug: string) => crafts.find((c) => c.slug === slug) ?? null;
export const getMakers = () => makers;
export const getMaker = (slug: string) => makers.find((m) => m.slug === slug) ?? null;
export const getPieces = (f?: { craftSlug?: string; category?: string; makerSlug?: string }) =>
  pieces.filter((p) => (!f?.craftSlug || p.craftSlug === f.craftSlug) && (!f?.makerSlug || p.makerSlug === f.makerSlug) && (!f?.category || inCategory(p, f.category)));
/** True when the piece belongs to the collection, as its home category or through `alsoIn`. */
export const inCategory = (p: Piece, category: string) => p.category === category || (p.alsoIn ?? []).some((c) => c === category);
export const getPiece = (slug: string) => pieces.find((p) => p.slug === slug) ?? null;
/**
 * Where a piece was made, from its maker's record (never from the craft's demo region): "" while the region is to be
 * confirmed, which is always the case for the house's own workshops for now.
 */
export const piecePlace = (p: Piece) => {
  const m = getMaker(p.makerSlug);
  return m ? placeLabel(m.district, m.state) : "";
};
export const getJournal = () => [...journal].sort((a, b) => b.date.localeCompare(a.date));
export const getPost = (slug: string) => journal.find((j) => j.slug === slug) ?? null;

/** Site search over the content layer. `collections` holds the matching categories (routes /collections/<slug>). */
export function searchAll(q: string) {
  const s = q.trim().toLowerCase();
  if (!s) return { crafts: [], makers: [], pieces: [], collections: [], journal: [] };
  const hit = (...xs: string[]) => xs.join(" ").toLowerCase().includes(s);
  const craftName = (slug: string) => getCraft(slug)?.name ?? "";
  const categoryTitle = (slug: string) => getCategory(slug)?.title ?? "";
  return {
    crafts: crafts.filter((c) => hit(c.name, c.region, c.state, c.family, c.summary, ...c.materials)),
    makers: makers.filter((m) => hit(m.label, m.district, m.state, craftName(m.craftSlug))),
    pieces: pieces.filter((p) => hit(p.title, p.story, ...p.materials, craftName(p.craftSlug), ...[p.category, ...(p.alsoIn ?? [])].map(categoryTitle))),
    collections: categories.filter((c) => hit(c.title, c.summary)),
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

/**
 * The Viewing Room hang: nine pieces, the founder's four among them, each with the anchor it stands at
 * (src/components/three/viewing-room/hang.ts ANCHORS). Sacred figures stand raised (chowki, plinth), never on the floor.
 */
export function viewingRoomHang(): { anchorId: string; pieceSlug: string }[] {
  return ([
    ["chowki-centre", "saraswati-wood-carving"],
    ["plinth-left", "standing-bronze-figure"],
    ["niche-left", "terracotta-lotus-tile"],
    ["ledge-left", "dhokra-horse"],
    ["ledge-right", "bidri-vase"],
    ["niche-right", "bankura-horse"],
    ["bajot-right", "dhokra-tribal-couple"],
    ["wall-right", "kalamkari-wall-hanging"],
    ["chowki-drape", "pattachitra-panel"],
  ] as const).map(([anchorId, pieceSlug]) => ({ anchorId, pieceSlug }));
}

export const formatINR = (m: { amountMinor: number }) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(m.amountMinor / 100);
