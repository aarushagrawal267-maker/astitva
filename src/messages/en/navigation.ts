/**
 * The site's navigation, in one place (docs/build/RESTRUCTURE_PLAN.md §1 and §3).
 *
 * Top navigation, in this order (founder changes 10 Dec, §3): Home · Collections · Makers ·
 * 3D Viewing Room · Collaborations · About Us · Contact Us. There is no Crafts tab: craft pages are
 * reached from "Browse by craft" on /collections. Dropdowns are simple aligned text lists: no images,
 * no badges, no descriptions. The Collections list is the four fixed categories (§4).
 *
 * Footer: four columns (Shop, About Us, Client care, Legal), then one customer care and grievance
 * block (§8). The footer Shop column reuses the Collections list, so both always agree. Every link points at a route that exists. Copy is literal and quiet, sentence case.
 */
import type { CustomerCare, FooterColumn, NavItem, NavLink, SiteNavigation } from "@/components/layout/types";

/**
 * The Collections dropdown: All pieces, the four categories (§4), then Browse by craft. "All pieces"
 * is the section's landing link (set apart by a hairline below it); "Browse by craft" sits after a
 * hairline of its own.
 */
export const collectionLinks: NavLink[] = [
  { label: "All pieces", href: "/collections/all", landing: true },
  { label: "Home Décor", href: "/collections/home-decor", matchPrefix: true },
  { label: "Artisan Art", href: "/collections/artisan-art", matchPrefix: true },
  { label: "Luxury Gifting", href: "/collections/luxury-gifting", matchPrefix: true },
  { label: "Limited Edition", href: "/collections/limited-edition", matchPrefix: true },
  { label: "Browse by craft", href: "/collections#crafts", separatorBefore: true },
];

export const aboutLinks: NavLink[] = [
  { label: "Our story", href: "/about" },
  { label: "How we work", href: "/house/model" },
  { label: "Maker Charter", href: "/house/charter" },
  { label: "Authenticity", href: "/authenticity" },
  { label: "Impact", href: "/impact" },
  { label: "Journal", href: "/journal", matchPrefix: true },
];

export const contactLinks: NavLink[] = [
  { label: "Contact", href: "/contact" },
  { label: "Bespoke commissions", href: "/bespoke" },
  { label: "Gifting", href: "/gifting" },
  { label: "Trade & interiors", href: "/trade" },
  { label: "Verify a piece", href: "/verify", matchPrefix: true },
];

export function defaultPrimaryNavigation(): NavItem[] {
  return [
    { kind: "link", id: "home", label: "Home", href: "/", section: ["/"] },
    {
      kind: "menu",
      id: "collections",
      label: "Collections",
      href: "/collections",
      section: ["/collections", "/piece", "/crafts"],
      links: collectionLinks,
      expandOnMobile: true,
    },
    { kind: "link", id: "makers", label: "Makers", href: "/artisans", section: ["/artisans"] },
    {
      kind: "link",
      id: "viewing-room",
      label: "3D Viewing Room",
      href: "/viewing-room",
      section: ["/viewing-room"],
      mark: "3D",
    },
    { kind: "link", id: "collaborations", label: "Collaborations", href: "/collaborations", section: ["/collaborations"] },
    {
      kind: "menu",
      id: "about",
      label: "About Us",
      href: "/about",
      section: ["/about", "/house", "/authenticity", "/impact", "/journal", "/partners"],
      links: aboutLinks,
      expandOnMobile: true,
    },
    {
      kind: "menu",
      id: "contact",
      label: "Contact Us",
      href: "/contact",
      section: ["/contact", "/bespoke", "/gifting", "/trade", "/verify", "/faq", "/care", "/track"],
      links: contactLinks,
      expandOnMobile: true,
    },
  ];
}

export function defaultFooterColumns(): FooterColumn[] {
  return [
    {
      id: "shop",
      heading: "Shop",
      links: [
        // All pieces, the four categories and Browse by craft, exactly as in the Collections menu.
        ...collectionLinks.map(({ label, href }) => ({ label, href })),
        { label: "3D Viewing Room", href: "/viewing-room" },
        { label: "Bespoke commissions", href: "/bespoke" },
      ],
    },
    {
      id: "about",
      heading: "About Us",
      links: [
        { label: "Our story", href: "/about" },
        { label: "Makers", href: "/artisans" },
        { label: "How we work", href: "/house/model" },
        { label: "Maker Charter", href: "/house/charter" },
        { label: "What partnership means", href: "/partners" },
        { label: "Authenticity", href: "/authenticity" },
        { label: "Impact", href: "/impact" },
        { label: "Journal", href: "/journal" },
        { label: "Collaborations", href: "/collaborations" },
      ],
    },
    {
      id: "care",
      heading: "Client care",
      links: [
        { label: "Contact Us", href: "/contact" },
        { label: "Questions and answers", href: "/faq" },
        { label: "Gifting", href: "/gifting" },
        { label: "Trade & interiors", href: "/trade" },
        { label: "Caring for your piece", href: "/care" },
        { label: "Track an order", href: "/track" },
        { label: "Verify a piece", href: "/verify" },
        { label: "Search", href: "/search" },
      ],
    },
    {
      id: "legal",
      heading: "Legal",
      withPreferenceControls: true,
      links: [
        { label: "Legal overview", href: "/legal" },
        { label: "Terms of sale", href: "/legal/terms" },
        { label: "Privacy notice", href: "/legal/privacy" },
        { label: "Cookie notice", href: "/legal/cookies" },
      ],
    },
  ];
}

/** The one customer care and grievance contact (founder changes 10 Dec, §8). */
export const customerCare: CustomerCare = {
  phoneDisplay: "+91 74898 32460",
  phoneHref: "tel:+917489832460",
  email: "astitva.india23@gmail.com",
  hours: "Monday to Saturday, 10 am to 6 pm IST",
};

/**
 * Kept for pages outside the shell that still read one customer care line (the maintenance page).
 * The legal entity, address, GSTIN and separate grievance fields are gone (§8).
 */
export const placeholderSeller = {
  customerCare: `${customerCare.email} · ${customerCare.phoneDisplay}`,
} as const;

export function defaultNavigation(): SiteNavigation {
  return {
    primary: defaultPrimaryNavigation(),
    footer: defaultFooterColumns(),
    mobileSecondary: [
      { label: "Account", href: "/account", matchPrefix: true },
      { label: "Verify a piece", href: "/verify", matchPrefix: true },
    ],
    customerCare,
  };
}

/** Signed-out account menu. The signed-in menu comes from the identity module after hydration. */
export const signedOutAccountLinks: NavLink[] = [
  { label: "Sign in", href: "/login" },
  { label: "Create account", href: "/register" },
  { label: "Your account", href: "/account" },
  { label: "Track an order", href: "/track" },
];

/** Signed-in account menu labels and routes; routes are unchanged. */
export const signedInAccountLinks: NavLink[] = [
  { label: "Overview", href: "/account" },
  { label: "Your pieces", href: "/account/orders", matchPrefix: true },
  { label: "Bespoke", href: "/account/commissions" },
  { label: "Your collection", href: "/account/certificates", matchPrefix: true },
  { label: "Saved", href: "/account/wishlist" },
  { label: "Letters", href: "/account/letters" },
  { label: "Details", href: "/account/profile" },
];
