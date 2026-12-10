/**
 * The legal documents. Every one is a working draft until counsel approves it; the approved text
 * replaces the draft at the same address.
 */
export type LegalSection = { heading: string; body: string[] };

export type LegalDoc = {
  title: string;
  /** One sentence: what the document covers (index and standfirst). */
  summary: string;
  /** Draft number, e.g. "0.1". */
  version: string;
  /** ISO date of the last revision. */
  updated: string;
  sections: LegalSection[];
};

const u = "2026-12-04";

export const legalDocs: Record<string, LegalDoc> = {
  terms: {
    title: "Terms of sale",
    summary:
      "The terms on which the house sells work made by independent makers: orders, prices, delivery and cancellations.",
    version: "0.1",
    updated: u,
    sections: [
      {
        heading: "Who we are",
        body: ["ASTITVA operates this website and sells work made by independent makers."],
      },
      {
        heading: "Orders and made-to-order pieces",
        body: [
          "An order is accepted when we confirm it by email. Lead times are estimates set by the maker.",
        ],
      },
      {
        heading: "Prices and payment",
        body: ["Prices are in Indian rupees and include applicable taxes unless stated."],
      },
      { heading: "Delivery", body: ["We deliver across India. Worldwide delivery opens soon; these terms will be updated when it does. Risk passes on delivery."] },
      { heading: "Cancellations and returns", body: ["Terms to be confirmed by counsel."] },
      { heading: "Governing law", body: ["To be confirmed by counsel."] },
    ],
  },
  privacy: {
    title: "Privacy notice",
    summary: "What we collect, why we use it, who we share it with and the rights you have over it.",
    version: "0.1",
    updated: u,
    sections: [
      { heading: "What we collect", body: ["Contact, order and delivery details you give us."] },
      { heading: "Why we use it", body: ["To fulfil orders, issue certificates and answer you."] },
      { heading: "Sharing", body: ["With payment, delivery and hosting providers only as needed."] },
      {
        heading: "Your rights",
        body: ["You may access, correct or erase your data, subject to law (DPDP Act 2023)."],
      },
      { heading: "Contact", body: ["Grievance officer details to be confirmed."] },
    ],
  },
  "returns-and-cancellations": {
    title: "Returns and cancellations",
    summary:
      "When a commission can be cancelled, what happens once the maker has begun, and how returns work.",
    version: "0.1",
    updated: u,
    sections: [
      {
        heading: "Cancelling a commission",
        body: [
          "You can cancel free of charge until the maker accepts the commission. We confirm acceptance by email.",
        ],
      },
      {
        heading: "After the maker accepts",
        body: [
          "Any deduction once making has begun is to be confirmed by counsel, within the limits of the Consumer Protection (E-Commerce) Rules 2020.",
        ],
      },
      { heading: "Returns and refunds", body: ["Terms to be confirmed by counsel."] },
    ],
  },
  cookies: {
    title: "Cookie notice",
    summary: "The cookies the site needs to work, and the optional ones it sets only with your consent.",
    version: "0.1",
    updated: u,
    sections: [
      { heading: "Essential cookies", body: ["Used for your session, basket and viewing preferences."] },
      { heading: "Optional cookies", body: ["None are set without your consent."] },
    ],
  },
};

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "4 December 2026" from an ISO date. */
export function formatLegalDate(iso: string): string {
  return dateFormat.format(new Date(`${iso}T00:00:00Z`));
}
