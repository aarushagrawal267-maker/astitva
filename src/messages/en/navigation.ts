/**
 * Default navigation (§4.1, §4.2, §4.7) used until the navigation module supplies curated data from
 * Craft, Collection and the ContentPage `navigation` block. It carries the route skeleton of §2 only:
 * no crafts, collections, makers, counts or plates are invented. Lists that need records show an honest
 * empty line instead.
 *
 * Copy follows §5B.17: literal, quiet, sentence case, verb first, no banned words.
 */
import type { FooterColumn, NavItem, NavLink, SellerInfo, SiteNavigation } from "@/components/layout/types";

export interface DefaultNavigationOptions {
  /** The Viewing Room is listed only while the room is open (§3.28 opening condition). */
  viewingRoomOpen?: boolean;
}

const verifyLink: NavLink = { label: "Verify a piece", href: "/verify", description: "Check a certificate by its code." };

const houseLinks: NavLink[] = [
  { label: "Our story", href: "/house", description: "Who we are, and why the house works slowly." },
  { label: "How we work", href: "/house/model", description: "How made to order works and how a price is built." },
  { label: "Maker Charter", href: "/house/charter", description: "What the house commits to every maker." },
  { label: "Impact", href: "/impact", description: "Reported only from recorded data, with the method." },
  { label: "Authenticity", href: "/authenticity", description: "How serials and signed certificates work." },
  { label: "Journal", href: "/journal", description: "Makers, crafts, regions and care.", matchPrefix: true },
];

const commissionLinks: NavLink[] = [
  { label: "Bespoke", href: "/bespoke", description: "A piece made by a master to your brief." },
  { label: "Gifting", href: "/gifting", description: "Pieces for occasions, and for companies." },
  { label: "Trade", href: "/trade", description: "For hotels, restaurants, designers and architects." },
];

export function defaultPrimaryNavigation({ viewingRoomOpen = false }: DefaultNavigationOptions = {}): NavItem[] {
  const items: NavItem[] = [
    {
      kind: "menu",
      id: "crafts",
      label: "The Crafts",
      href: "/crafts",
      landing: { label: "Open the Craft Atlas", href: "/crafts" },
      layout: "families",
      groups: [],
      emptyText: "The crafts of the house are being documented. Each appears here once its makers and their work are on record.",
    },
    { kind: "link", id: "makers", label: "The Makers", href: "/artisans" },
    {
      kind: "menu",
      id: "pieces",
      label: "Pieces",
      href: "/collections",
      landing: { label: "All collections", href: "/collections" },
      layout: "list",
      groups: [
        {
          heading: "Collections",
          links: [],
          emptyText: "Collections appear here when the first pieces are published.",
        },
        {
          heading: "By kind",
          links: [
            { label: "Made to order", href: "/collections/all?kind=made-to-order" },
            { label: "Limited edition", href: "/collections/all?kind=limited-edition" },
            { label: "One of a kind", href: "/collections/all?kind=one-of-a-kind" },
          ],
        },
      ],
    },
  ];
  if (viewingRoomOpen) {
    items.push({
      kind: "link",
      id: "viewing-room",
      label: "The Viewing Room",
      href: "/viewing-room",
      description: "Pieces in 3D in a heritage room",
    });
  }
  items.push(
    {
      kind: "menu",
      id: "commission",
      label: "Commission",
      href: "/bespoke",
      landing: { label: "Speak to us", href: "/contact" },
      layout: "described",
      groups: [{ heading: "Commission", links: commissionLinks }],
    },
    {
      kind: "menu",
      id: "house",
      label: "The House",
      href: "/house",
      landing: { label: "About the house", href: "/house" },
      layout: "described",
      groups: [{ heading: "The House", links: houseLinks }],
      extraLinks: [verifyLink],
    },
  );
  return items;
}

export function defaultFooterColumns({ viewingRoomOpen = false }: DefaultNavigationOptions = {}): FooterColumn[] {
  const discover: NavLink[] = [
    { label: "Craft Atlas", href: "/crafts" },
    { label: "Makers", href: "/artisans" },
    { label: "Collections", href: "/collections" },
  ];
  if (viewingRoomOpen) discover.push({ label: "The Viewing Room", href: "/viewing-room" });
  discover.push({ label: "Search", href: "/search" });

  return [
    {
      id: "house",
      heading: "The House",
      links: [
        { label: "Story", href: "/house" },
        { label: "How we work", href: "/house/model" },
        { label: "Maker Charter", href: "/house/charter" },
        { label: "Impact", href: "/impact" },
        { label: "Journal", href: "/journal" },
      ],
    },
    { id: "discover", heading: "Discover", links: discover },
    {
      id: "commission",
      heading: "Commission",
      links: [
        { label: "Bespoke", href: "/bespoke" },
        { label: "Gifting", href: "/gifting" },
        { label: "Trade", href: "/trade" },
        { label: "Artisan partnerships", href: "/partners" },
      ],
    },
    {
      id: "care",
      heading: "Client care",
      alwaysOpen: true,
      links: [
        { label: "Contact", href: "/contact" },
        { label: "FAQ", href: "/faq" },
        { label: "Care", href: "/care" },
        { label: "Shipping", href: "/legal/shipping" },
        { label: "Returns & cancellations", href: "/legal/returns-and-cancellations" },
        { label: "Track an order", href: "/track" },
        { label: "Verify a piece", href: "/verify" },
      ],
    },
    {
      id: "legal",
      heading: "Legal",
      withPreferenceControls: true,
      links: [
        { label: "Terms of use", href: "/legal/terms" },
        { label: "Terms of sale", href: "/legal/terms-of-sale" },
        { label: "Privacy", href: "/legal/privacy" },
        { label: "Cookies", href: "/legal/cookies" },
        { label: "Accessibility", href: "/legal/accessibility" },
        { label: "Grievance officer", href: "/legal/grievance" },
      ],
    },
  ];
}

/**
 * Seller details are confirmed by legal counsel and the CA before launch (§4.7) and then come from
 * Setting. Until then the fields show the house placeholder grammar, never invented values.
 */
export const placeholderSeller: SellerInfo = {
  legalName: "[Legal entity name]",
  registeredAddress: "[Registered address]",
  customerCare: "[Customer care email and telephone]",
  grievanceOfficer: "[Grievance officer name]",
  grievanceContact: "[Grievance officer contact]",
};

export function defaultNavigation(options: DefaultNavigationOptions = {}): SiteNavigation {
  return {
    primary: defaultPrimaryNavigation(options),
    footer: defaultFooterColumns(options),
    mobileSecondary: [verifyLink, { label: "Contact", href: "/contact" }],
    seller: placeholderSeller,
  };
}

/** Signed-out account menu (§4.6). The signed-in menu comes from the identity module after hydration. */
export const signedOutAccountLinks: NavLink[] = [
  { label: "Sign in", href: "/login" },
  { label: "Create account", href: "/register" },
  { label: "Track an order", href: "/track" },
];

/** Signed-in account menu labels and routes (§4.6); routes are unchanged from §2.5. */
export const signedInAccountLinks: NavLink[] = [
  { label: "Overview", href: "/account" },
  { label: "Your pieces", href: "/account/orders", matchPrefix: true },
  { label: "Bespoke", href: "/account/commissions" },
  { label: "Your collection", href: "/account/certificates", matchPrefix: true },
  { label: "Saved", href: "/account/wishlist" },
  { label: "Letters", href: "/account/letters" },
  { label: "Details", href: "/account/profile" },
];
