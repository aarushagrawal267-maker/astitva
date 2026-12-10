/**
 * Data contract for the public shell (RESTRUCTURE_PLAN §1, §3). The header, mobile menu and footer
 * render whatever they are given; src/messages/en/navigation.ts holds the menus (static labels).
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
  /**
   * The section's landing link in a dropdown ("All pieces"): set in medium weight and parted from the
   * rest by a hairline. A link whose href equals its menu's href is a landing link without the flag.
   */
  landing?: boolean;
  /** A hairline before this link in the dropdown and the mobile menu ("Browse by craft"). */
  separatorBefore?: boolean;
}

/** A top-level item with a simple text dropdown (Collections, About Us, Contact Us). */
export interface NavMenu {
  kind: "menu";
  id: string;
  label: string;
  /** The section's landing page. */
  href: string;
  links: NavLink[];
  /** Paths (and their children) that make this item the active section. */
  section: string[];
  /** Mobile menu: expandable in place, or a plain link to `href`. */
  expandOnMobile?: boolean;
}

/** A top-level direct link (Home, Makers, 3D Viewing Room, Collaborations). */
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

/** The one customer care and grievance officer contact in the footer (founder changes 10 Dec, §8). */
export interface CustomerCare {
  /** As shown: "+91 74898 32460". */
  phoneDisplay: string;
  /** tel: link with country code: "tel:+917489832460". */
  phoneHref: string;
  email: string;
  hours: string;
}

export interface SiteNavigation {
  /** Home · Collections · Makers · 3D Viewing Room · Collaborations · About Us · Contact Us. */
  primary: NavItem[];
  /** Shop · About Us · Client care · Legal. */
  footer: FooterColumn[];
  /** Mobile menu rows after the seven items: Account, Verify a piece. */
  mobileSecondary: NavLink[];
  customerCare: CustomerCare;
}

/** Signed-in state for the Account menu, when known. */
export interface AccountMenuData {
  signedIn: boolean;
  links: NavLink[];
  /** Unread letters: a 6 px gold (--accent) dot with no number; accessible name "Account, [n] new letters". */
  unreadLetters?: number;
}

/** True when `pathname` is one of `section` or below it ("/" only matches itself). */
export function inSection(pathname: string | null, section: readonly string[]): boolean {
  if (!pathname) return false;
  return section.some((p) => (p === "/" ? pathname === "/" : pathname === p || pathname.startsWith(`${p}/`)));
}
