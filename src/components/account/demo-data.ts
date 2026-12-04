/**
 * The account preview's demonstration customer (FRONTEND-ONLY MODE). Nothing here is a real person,
 * order or certificate; every page that renders it shows the DEMO badge and the preview band.
 */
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
  pieceTitle: string;
  craft: string;
  maker: string;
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
  code: string;
  orderId: string;
  pieceTitle: string;
  craft: string;
  maker: string;
  makerDistrict: string;
  materials: string[];
  madeBetween: string;
  hoursOfHandwork: number;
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

export const DEMO_ORDERS: DemoOrder[] = [
  {
    id: "ord-demo-1042",
    reference: "AST-1042",
    pieceTitle: "Kadhua Banarasi sari in midnight wine",
    craft: "Banarasi weaving",
    maker: "A master weaver of the Madanpura lanes",
    makerDistrict: "Varanasi, Uttar Pradesh",
    placedOn: "2026-10-02",
    status: "in-making",
    statusLine: "On the loom: the pallu is being woven",
    total: { amountMinor: 18_600_000, currency: "INR" },
    estimate: "Expected to leave the workshop in late January 2027",
    journal: [
      {
        id: "j1",
        stage: "Accepted by the maker",
        date: "2026-10-04",
        note: "The weaver read your request and accepted it. Silk is ordered from Bengaluru; the zari from Surat.",
        done: true,
      },
      {
        id: "j2",
        stage: "Yarn dyed",
        date: "2026-10-19",
        note: "The warp was dyed twice to reach the wine you chose. One skein was set aside to match the blouse piece.",
        photo: { alt: "Skeins of wine-red silk drying on bamboo poles in a courtyard", tone: "wine" },
        done: true,
      },
      {
        id: "j3",
        stage: "Design drawn and the naksha set",
        date: "2026-11-03",
        note: "The butis were drawn on graph paper and translated to the naksha. Every motif is woven separately, by hand, in the kadhua way.",
        photo: { alt: "A hand-drawn graph-paper design of a paisley buti beside punched cards", tone: "sandstone" },
        done: true,
      },
      {
        id: "j4",
        stage: "On the loom",
        date: "2026-11-27",
        note: "Body complete. The pallu has begun; about four inches are woven each day.",
        photo: { alt: "Hands passing a small shuttle of gold zari through silk threads on a pit loom", tone: "teak" },
        done: true,
      },
      { id: "j5", stage: "Finishing and inspection", date: "", note: "Cut from the loom, washed, inspected in daylight.", done: false },
      { id: "j6", stage: "Certificate signed and dispatched", date: "", note: "Signed by the maker and the house, then sent to you insured.", done: false },
    ],
  },
  {
    id: "ord-demo-0987",
    reference: "AST-0987",
    pieceTitle: "Pashmina shawl with sozni border",
    craft: "Kashmiri sozni embroidery",
    maker: "A sozni embroiderer of Srinagar",
    makerDistrict: "Srinagar, Jammu and Kashmir",
    placedOn: "2026-04-11",
    status: "delivered",
    statusLine: "Delivered on 22 August 2026",
    total: { amountMinor: 9_450_000, currency: "INR" },
    certificateId: "cert-demo-0987",
    journal: [
      { id: "k1", stage: "Accepted by the maker", date: "2026-04-13", note: "Accepted.", done: true },
      { id: "k2", stage: "Embroidery", date: "2026-06-30", note: "Eleven weeks of needlework.", done: true },
      { id: "k3", stage: "Certificate signed and dispatched", date: "2026-08-18", note: "Sent insured.", done: true },
    ],
  },
];

export const DEMO_CERTIFICATES: DemoCertificate[] = [
  {
    id: "cert-demo-0987",
    code: "DEMO-7Q4K-2M9P",
    orderId: "ord-demo-0987",
    pieceTitle: "Pashmina shawl with sozni border",
    craft: "Kashmiri sozni embroidery",
    maker: "A sozni embroiderer of Srinagar",
    makerDistrict: "Srinagar, Jammu and Kashmir",
    materials: ["Hand-spun pashmina", "Silk floss"],
    madeBetween: "April to August 2026",
    hoursOfHandwork: 410,
    signedOn: "2026-08-18",
  },
];

export const DEMO_COMMISSIONS: DemoCommission[] = [
  {
    id: "com-demo-31",
    title: "A Pattachitra scroll of the Jagannath procession",
    status: "Quote accepted, deposit received",
    openedOn: "2026-11-08",
    deposit: { amountMinor: 2_400_000, currency: "INR", paid: true },
    balance: { amountMinor: 5_600_000, currency: "INR", due: "When the scroll is finished" },
    lastMessage: "The painter has prepared the cloth with tamarind-seed paste and chalk. Drawing begins next week.",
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
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(
    money.amountMinor / 100,
  );
}

export function formatDate(iso: string): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );
}

export const SAVED_STORAGE_KEY = "astitva.saved";
