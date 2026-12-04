/**
 * Data contract for the public shell (§4.1, §4.2, §4.7). The header, mobile sheet and footer render
 * whatever they are given; the navigation module (Craft, Collection and the ContentPage `navigation`
 * block, §4.2) builds a `SiteNavigation` on the server and passes it to the (site) layout. Until it does,
 * `defaultNavigation()` in src/messages/en/navigation.ts supplies the route skeleton with honest empty
 * states and no invented content.
 *
 * Everything here is plain serialisable data so it can cross the server/client boundary (the two
 * ReactNode slots in HeaderUtilities are passed from server components as rendered elements).
 */
import type { ReactNode } from "react";

/** One link in a menu, the mobile sheet or the footer. */
export interface NavLink {
  label: string;
  href: string;
  /** One line under the label: a House description, a Commission line, the Viewing Room line. */
  description?: string;
  /** Information scent after the label: a craft's region, a collection's piece count (§4.1). */
  meta?: string;
  /** Demonstration entity: renders the DEMO badge beside the label (§4.10). */
  isDemo?: boolean;
  /** Prefix match for aria-current (defaults to exact `href` match). */
  matchPrefix?: boolean;
}

/** A family column (The Crafts) or a list group (Pieces). */
export interface NavGroup {
  /** Visible group heading, for example "Metal" or "By kind". */
  heading: string;
  links: NavLink[];
  /** Shown instead of links when the group is empty (never a placeholder link). */
  emptyText?: string;
}

/** The folio plate: one 4:5 frame (§4.2.1). Captioned maker first. */
export interface NavPlate {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** "[Maker] · Dhokra · Bastar, Chhattisgarh". */
  caption: string;
  /** Stored dominant colour, painted before the image decodes (§3.1 Loading). */
  dominantColor?: string;
  isDemo?: boolean;
  /** "3D render" or "Representative image — your piece will differ" where applicable (§5.5). */
  honestyLabel?: string;
}

/** The Viewing Room feature card inside Pieces; hidden when the room is not open (§4.2). */
export interface NavFeatureCard {
  title: string;
  description?: string;
  image?: NavPlate;
  links: NavLink[];
}

export type NavMenuLayout = "families" | "list" | "described";

/** A menu that opens a folio panel on desktop and a level-2 page in the mobile sheet. */
export interface NavMenu {
  kind: "menu";
  id: string;
  label: string;
  /** The section's landing page (also used for aria-current on the trigger). */
  href: string;
  /** "Open the Craft Atlas", "All collections", "Speak to us". */
  landing: NavLink;
  /**
   * families: family columns with serif 20 px links (The Crafts).
   * list: plain grouped lists (Pieces).
   * described: links with one-line descriptions (Commission, The House).
   */
  layout: NavMenuLayout;
  groups: NavGroup[];
  /** Shown when every group is empty, in place of the columns. */
  emptyText?: string;
  /** "Coming to the house: Pashmina, Pattachitra" — one plain line, never links (§4.2.1). */
  comingLine?: string;
  /** Extra standalone links under the groups ("Verify a piece", "Pieces you can view in 3D"). */
  extraLinks?: NavLink[];
  plate?: NavPlate;
  feature?: NavFeatureCard;
}

/** A direct link in the nav row (The Makers, The Viewing Room). */
export interface NavDirect {
  kind: "link";
  id: string;
  label: string;
  href: string;
  /** Shown in the mobile sheet under the label (The Viewing Room: "Pieces in 3D in a heritage room"). */
  description?: string;
}

export type NavItem = NavMenu | NavDirect;

export interface FooterColumn {
  id: string;
  heading: string;
  links: NavLink[];
  /** Client care stays open on mobile; the other columns collapse into disclosures (§4.7.1). */
  alwaysOpen?: boolean;
  /** Adds the Viewing preferences and Cookie settings buttons after the links (Legal column). */
  withPreferenceControls?: boolean;
}

/** Seller block required by the E-Commerce Rules 2020 (§4.7). Fields come from Setting. */
export interface SellerInfo {
  legalName: string;
  registeredAddress: string;
  customerCare: string;
  grievanceOfficer: string;
  grievanceContact: string;
  gstin?: string;
  cin?: string;
  /** Plain text, never badges (§4.7). */
  paymentMethods?: string;
  instagram?: { handle: string; href: string };
}

export interface SiteNavigation {
  /** Nav row order: The Crafts · The Makers · Pieces · The Viewing Room · Commission · The House. */
  primary: NavItem[];
  footer: FooterColumn[];
  /** Mobile sheet secondary rows: Verify a piece, Contact (§4.1). */
  mobileSecondary: NavLink[];
  seller: SellerInfo;
}

/** Per-page "Where next" row at the top of the footer: exactly three links (§4.7.1). */
export type WhereNext = readonly [NavLink, NavLink, NavLink];

/** Header utilities. All optional: the shell stays static and these hydrate from private endpoints (§4.6). */
export interface HeaderUtilities {
  /** null/undefined: unknown (renders "Bag" with no number). */
  bagCount?: number | null;
  /** Signed-in state, when known. */
  account?: AccountMenuData;
  /** The ship-to/currency selector (§4.5), supplied by the commerce module once it exists. */
  shipTo?: ReactNode;
  /** Replaces the default /search link with the search overlay trigger (§4.4). */
  search?: ReactNode;
}

export interface AccountMenuData {
  signedIn: boolean;
  links: NavLink[];
  /** Unread letters: a 6 px wine dot with no number; accessible name "Account, [n] new letters". */
  unreadLetters?: number;
}

/** Announcement bar (§4.8): one factual service notice at a time, dismissible per message. */
export interface Announcement {
  id: string;
  message: string;
  link?: NavLink;
}
