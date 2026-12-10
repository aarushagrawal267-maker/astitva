/**
 * The account preview's demonstration customer (FRONTEND-ONLY MODE). Nothing here is a real person,
 * order or certificate; the site chrome carries the preview notice and the account overview says it is a demonstration account.
 *
 * Pieces, makers, prices, serials and certificate codes come from the content layer (src/content), so
 * an order here names the same piece as /piece/<slug> and its certificate code resolves on /verify.
 * Only the order, journal, commission and address records are local to the account preview.
 */
import { demoCertificate, demoCertificateCodes, getCraft, getMaker, getPiece } from "@/content";

export interface DemoMoney {
  amountMinor: number;
  currency: "INR";
}

export interface JournalEntry {
  id: string;
  stage: string;
  date: string;
  note: string;
  /** A described photograph from the workshop; the preview shows a toned plate in its place. */
  photo?: { alt: string; tone: "sandstone" | "olive" | "teak" | "wine" };
  done: boolean;
}

export interface DemoOrder {
  id: string;
  reference: string;
  /** Content slug of the piece (src/content getPiece). */
  pieceSlug: string;
  pieceTitle: string;
  craft: string;
  /** The maker's full label from the content layer (name · craft, region). */
  maker: string;
  /** The maker's name alone, for "Made by". */
  makerName: string;
  /** Where the workshop is, without repeating the state. */
  makerDistrict: string;
  placedOn: string;
  status: "in-making" | "delivered";
  statusLine: string;
  total: DemoMoney;
  estimate?: string;
  journal: JournalEntry[];
  certificateId?: string;
}

export interface DemoCertificate {
  id: string;
  /** Display form of a demo certificate code from src/content; it resolves on /verify. */
  code: string;
  /** Demo creation serial from src/content (AST-DEMO-YYYY-NNNNN). */
  serial: string;
  orderId: string;
  pieceSlug: string;
  pieceTitle: string;
  craft: string;
  maker: string;
  makerName: string;
  makerDistrict: string;
  materials: string[];
  madeBetween: string;
  signedOn: string;
}

export interface DemoCommission {
  id: string;
  title: string;
  status: string;
  openedOn: string;
  deposit: DemoMoney & { paid: boolean };
  balance: DemoMoney & { due: string };
  lastMessage: string;
}

export interface DemoAddress {
  id: string;
  label: string;
  name: string;
  lines: string[];
  city: string;
  postcode: string;
  country: string;
  phone: string;
  isDefault: boolean;
}

export const DEMO_CUSTOMER = {
  name: "Meera Kapoor",
  email: "meera@example.com",
  memberSince: "March 2026",
} as const;

/** Piece facts for an order, read from the content layer. Throws at build time if a slug drifts. */
function pieceFacts(slug: string) {
  const piece = getPiece(slug);
  const craft = piece ? getCraft(piece.craftSlug) : null;
  const maker = piece ? getMaker(piece.makerSlug) : null;
  if (!piece || !craft || !maker) throw new Error(`Account demo data: unknown content piece "${slug}"`);
  return {
    pieceSlug: piece.slug,
    pieceTitle: piece.title,
    craft: craft.name,
    maker: maker.label,
    makerName: maker.label.split(" · ")[0] ?? maker.label,
    makerDistrict: maker.district.includes(maker.state)
      ? maker.district
      : `${maker.district}, ${maker.state}`,
    total: { amountMinor: piece.price.amountMinor, currency: piece.price.currency },
  };
}

/** The delivered demo order and its certificate: the Bidri vase. */
const DELIVERED_PIECE = "bidri-vase";

/** The current demo certificate code for a piece, read from the content layer so it resolves on /verify. */
function certificateCodeFor(slug: string): string {
  const code = demoCertificateCodes.find((c) => {
    const cert = demoCertificate(c);
    return cert.status === "DEMO" && cert.piece.slug === slug;
  });
  if (!code) throw new Error(`Account demo data: no current demo certificate for "${slug}"`);
  return code;
}

export const DEMO_ORDERS: DemoOrder[] = [
  {
    id: "ord-demo-1042",
    reference: "AST-DEM01042",
    ...pieceFacts("blue-pottery-bowl"),
    placedOn: "2026-10-02",
    status: "in-making",
    statusLine: "In the kiln: the bowl has been glazed and is being fired",
    estimate: "Expected to leave the workshop in late December 2026",
    journal: [
      {
        id: "j1",
        stage: "Accepted by the maker",
        date: "2026-10-04",
        note: "The workshop read your order and accepted it. Notes from each stage will appear here.",
        done: true,
      },
      {
        id: "j2",
        stage: "Body moulded",
        date: "2026-10-16",
        note: "The quartz-paste body was pressed into its mould, then dried slowly in shade and smoothed.",
        photo: { alt: "Pale unfired bowls drying on a wooden plank in shade", tone: "sandstone" },
        done: true,
      },
      {
        id: "j3",
        stage: "Painted in oxides",
        date: "2026-11-05",
        note: "The floral ring was painted by hand in cobalt oxide on the unfired surface.",
        photo: { alt: "A fine brush laying a blue floral ring on an unfired bowl", tone: "olive" },
        done: true,
      },
      {
        id: "j4",
        stage: "Glazed and fired",
        date: "2026-11-27",
        note: "Glazed and set in the kiln for its low firing. The kiln is opened only once it has cooled.",
        photo: { alt: "A small brick kiln with its door sealed in clay", tone: "teak" },
        done: true,
      },
      {
        id: "j5",
        stage: "Inspection",
        date: "",
        note: "Checked in daylight for crazing and pinholes.",
        done: false,
      },
      {
        id: "j6",
        stage: "Certificate signed and dispatched",
        date: "",
        note: "Signed by the maker and the house, then sent to you insured.",
        done: false,
      },
    ],
  },
  {
    id: "ord-demo-0987",
    reference: "AST-DEM00987",
    ...pieceFacts(DELIVERED_PIECE),
    placedOn: "2026-08-11",
    status: "delivered",
    statusLine: "Delivered on 12 November 2026",
    certificateId: "cert-demo-0987",
    journal: [
      { id: "k1", stage: "Accepted by the maker", date: "2026-08-13", note: "Accepted.", done: true },
      {
        id: "k2",
        stage: "Engraved, inlaid and darkened",
        date: "2026-10-09",
        note: "The poppy-leaf design was engraved and inlaid with silver, then the ground darkened with Bidar soil paste and polished.",
        done: true,
      },
      {
        id: "k3",
        stage: "Certificate signed and dispatched",
        date: "2026-11-01",
        note: "Sent insured.",
        done: true,
      },
    ],
  },
];

/** Builds an account certificate from a content demo certificate code, so the code resolves on /verify. */
function certificateFor(id: string, orderId: string, code: string, madeBetween: string): DemoCertificate {
  const cert = demoCertificate(code);
  if (cert.status !== "DEMO")
    throw new Error(`Account demo data: certificate "${code}" is not a current demo certificate`);
  const facts = pieceFacts(cert.piece.slug);
  return {
    id,
    code: cert.code,
    serial: cert.serial,
    orderId,
    pieceSlug: facts.pieceSlug,
    pieceTitle: facts.pieceTitle,
    craft: facts.craft,
    maker: facts.maker,
    makerName: facts.makerName,
    makerDistrict: facts.makerDistrict,
    materials: cert.piece.materials,
    madeBetween,
    signedOn: cert.issued,
  };
}

export const DEMO_CERTIFICATES: DemoCertificate[] = [
  certificateFor("cert-demo-0987", "ord-demo-0987", certificateCodeFor(DELIVERED_PIECE), "August to October 2026"),
];

export const DEMO_COMMISSIONS: DemoCommission[] = [
  {
    id: "com-demo-31",
    title: "A Pattachitra scroll of the Jagannath procession",
    status: "Quote accepted, deposit received",
    openedOn: "2026-11-08",
    deposit: { amountMinor: 2_400_000, currency: "INR", paid: true },
    balance: { amountMinor: 5_600_000, currency: "INR", due: "When the scroll is finished" },
    lastMessage:
      "The painter has prepared the cloth with tamarind-seed paste and chalk. Drawing begins next week.",
  },
];

export const DEMO_ADDRESSES: DemoAddress[] = [
  {
    id: "addr-1",
    label: "Home",
    name: "Meera Kapoor",
    lines: ["14 Amrita Shergil Marg"],
    city: "New Delhi",
    postcode: "110003",
    country: "India",
    phone: "+91 98100 00000",
    isDefault: true,
  },
];

export function formatInr(money: DemoMoney): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(money.amountMinor / 100);
}

export function formatDate(iso: string): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
}
