/**
 * Data contract for the public shell (RESTRUCTURE_PLAN §1, §3). The header, mobile menu and footer
 * render whatever they are given; src/messages/en/navigation.ts holds the route skeleton and
 * content-nav.ts fills the Collection and Crafts lists from the content layer.
 *
 * Everything here is plain serialisable data so it can cross the server/client boundary.
 */

/** One link in a dropdown, the mobile menu or the footer. */
export interface NavLink {
  label: string;
  href: string;
  /** One quiet word or two after the label on the same line: a craft's region. */
  meta?: string;
  /** Prefix match for aria-current (defaults to exact `href` match). */
  matchPrefix?: boolean;
}

/** A top-level item with a simple text dropdown (Collection, Crafts, About Us, Contact Us). */
export interface NavMenu {
  kind: "menu";
  id: string;
  label: string;
  /** The section's landing page. */
  href: string;
  links: NavLink[];
  /** Paths (and their children) that make this item the active section. */
  section: string[];
  /** Mobile menu: expandable (About Us, Contact Us) or a plain link to `href` (Collection, Crafts). */
  expandOnMobile?: boolean;
}

/** A top-level direct link (Home, Makers, 3D Viewing Room). */
export interface NavDirect {
  kind: "link";
  id: string;
  label: string;
  href: string;
  section: string[];
  /** A small typographic mark before the label ("3D"). The label still reads in full. */
  mark?: string;
}

export type NavItem = NavMenu | NavDirect;

export interface FooterColumn {
  id: string;
  heading: string;
  links: NavLink[];
  /** Adds the Viewing preferences and Cookie settings buttons after the links (Legal column). */
  withPreferenceControls?: boolean;
}

/** Seller block required by the E-Commerce Rules 2020. Placeholders until counsel confirms them. */
export interface SellerInfo {
  legalName: string;
  registeredAddress: string;
  customerCare: string;
  grievanceOfficer: string;
  grievanceContact: string;
  gstin?: string;
  cin?: string;
  /** Plain text, never badges. */
  paymentMethods?: string;
}

export interface SiteNavigation {
  /** Home · Collection · Crafts · Makers · 3D Viewing Room · About Us · Contact Us. */
  primary: NavItem[];
  /** Shop · About Us · Client care · Legal. */
  footer: FooterColumn[];
  /** Mobile menu rows after the seven items: Account, Verify a piece. */
  mobileSecondary: NavLink[];
  seller: SellerInfo;
}

/** Signed-in state for the Account menu, when known. */
export interface AccountMenuData {
  signedIn: boolean;
  links: NavLink[];
  /** Unread letters: a 6 px wine dot with no number; accessible name "Account, [n] new letters". */
  unreadLetters?: number;
}

/** True when `pathname` is one of `section` or below it ("/" only matches itself). */
export function inSection(pathname: string | null, section: readonly string[]): boolean {
  if (!pathname) return false;
  return section.some((p) => (p === "/" ? pathname === "/" : pathname === p || pathname.startsWith(`${p}/`)));
}
