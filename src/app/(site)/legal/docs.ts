import type { LegalSection } from "@/components/editorial";
export type LegalDoc = { title: string; version: string; updated: string; sections: LegalSection[] };
const u = "2026-12-04";
export const legalDocs: Record<string, LegalDoc> = {
  terms: { title: "Terms of sale", version: "0.1-draft", updated: u, sections: [
    { heading: "Who we are", body: ["ASTITVA operates this website and sells work made by independent makers."] },
    { heading: "Orders and made-to-order pieces", body: ["An order is accepted when we confirm it by email. Lead times are estimates set by the maker."] },
    { heading: "Prices and payment", body: ["Prices are in Indian rupees and include applicable taxes unless stated."] },
    { heading: "Delivery", body: ["We deliver within India. Risk passes on delivery."] },
    { heading: "Cancellations and returns", body: ["Terms to be confirmed by counsel."] },
    { heading: "Governing law", body: ["To be confirmed by counsel."] },
  ] },
  privacy: { title: "Privacy notice", version: "0.1-draft", updated: u, sections: [
    { heading: "What we collect", body: ["Contact, order and delivery details you give us."] },
    { heading: "Why we use it", body: ["To fulfil orders, issue certificates and answer you."] },
    { heading: "Sharing", body: ["With payment, delivery and hosting providers only as needed."] },
    { heading: "Your rights", body: ["You may access, correct or erase your data, subject to law (DPDP Act 2023)."] },
    { heading: "Contact", body: ["Grievance officer details to be confirmed."] },
  ] },
  cookies: { title: "Cookie notice", version: "0.1-draft", updated: u, sections: [
    { heading: "Essential cookies", body: ["Used for your session, basket and viewing preferences."] },
    { heading: "Optional cookies", body: ["None are set without your consent."] },
  ] },
};
