/**
 * The site's navigation, in one place (docs/build/RESTRUCTURE_PLAN.md §1 and §3).
 *
 * Top navigation, in this order: Home · Collection · Crafts · Makers · 3D Viewing Room · About Us ·
 * Contact Us. Dropdowns are simple aligned text lists: no images, no badges, no descriptions. The
 * Collection and Crafts lists are filled from the content layer by components/layout/content-nav.ts;
 * here they hold only their landing link, so nothing is invented.
 *
 * Footer: four columns (Shop, About Us, Client care, Legal). Every link points at a route that exists.
 * Copy is literal and quiet, sentence case.
 */
import type { FooterColumn, NavItem, NavLink, SellerInfo, SiteNavigation } from "@/components/layout/types";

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
      id: "collection",
      label: "Collection",
      href: "/collections",
      section: ["/collections", "/piece"],
      links: [{ label: "All pieces", href: "/collections" }],
    },
    {
      kind: "menu",
      id: "crafts",
      label: "Crafts",
      href: "/crafts",
      section: ["/crafts"],
      links: [{ label: "All crafts", href: "/crafts" }],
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
    {
      kind: "menu",
      id: "about",
      label: "About Us",
      href: "/about",
      section: ["/about", "/house", "/authenticity", "/impact", "/journal"],
      links: aboutLinks,
      expandOnMobile: true,
    },
    {
      kind: "menu",
      id: "contact",
      label: "Contact Us",
      href: "/contact",
      section: ["/contact", "/bespoke", "/gifting", "/trade", "/verify"],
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
        { label: "All pieces", href: "/collections" },
        { label: "Crafts", href: "/crafts" },
        { label: "Makers", href: "/artisans" },
        { label: "3D Viewing Room", href: "/viewing-room" },
        { label: "Bespoke commissions", href: "/bespoke" },
        { label: "Gifting", href: "/gifting" },
        { label: "Trade & interiors", href: "/trade" },
      ],
    },
    {
      id: "about",
      heading: "About Us",
      links: [
        { label: "Our story", href: "/about" },
        { label: "How we work", href: "/house/model" },
        { label: "Maker Charter", href: "/house/charter" },
        { label: "Authenticity", href: "/authenticity" },
        { label: "Impact", href: "/impact" },
        { label: "Journal", href: "/journal" },
        { label: "Artisan partnerships", href: "/partners" },
      ],
    },
    {
      id: "care",
      heading: "Client care",
      links: [
        { label: "Contact Us", href: "/contact" },
        { label: "Questions and answers", href: "/faq" },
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

/**
 * Seller details are confirmed by legal counsel and the CA before launch and then come from Setting.
 * Until then the fields show the house placeholder grammar, never invented values.
 */
export const placeholderSeller: SellerInfo = {
  legalName: "[Legal entity name]",
  registeredAddress: "[Registered address]",
  customerCare: "[Customer care email and telephone]",
  grievanceOfficer: "[Grievance officer name]",
  grievanceContact: "[Grievance officer contact]",
  gstin: "[GSTIN]",
};

export function defaultNavigation(): SiteNavigation {
  return {
    primary: defaultPrimaryNavigation(),
    footer: defaultFooterColumns(),
    mobileSecondary: [
      { label: "Account", href: "/account", matchPrefix: true },
      { label: "Verify a piece", href: "/verify", matchPrefix: true },
    ],
    seller: placeholderSeller,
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
