/**
 * The account's sections, in the house vocabulary (§3.23, §4.6, §5B.11):
 * Your pieces · Bespoke · Your collection · Saved · Letters · Details. URLs are unchanged (§2.5).
 *
 * `ready` marks a section whose page exists. The rail, the mobile overview menu and the header's account
 * menu render only ready sections, so a visitor never meets a link to a page that is not built yet.
 * Flip the flag in the same change that adds the page.
 */
export interface AccountSection {
  href: `/account${string}`;
  label: string;
  /** One line under the label on the mobile overview menu (§3.22: the overview is the menu). */
  description: string;
  ready: boolean;
}

export const ACCOUNT_OVERVIEW = { href: "/account", label: "Overview" } as const;

export const ACCOUNT_SECTIONS: readonly AccountSection[] = [
  { href: "/account/orders", label: "Your pieces", description: "Orders and their making journals", ready: false },
  { href: "/account/commissions", label: "Bespoke", description: "Requests, conversations and quotes", ready: false },
  { href: "/account/certificates", label: "Your collection", description: "Certificates for the pieces you own", ready: false },
  { href: "/account/wishlist", label: "Saved", description: "Pieces you have kept for later", ready: false },
  { href: "/account/letters", label: "Letters", description: "Letters from the house about your pieces", ready: false },
  { href: "/account/profile", label: "Details", description: "Name, email, password and privacy", ready: false },
];

export function readySections(): AccountSection[] {
  return ACCOUNT_SECTIONS.filter((section) => section.ready);
}

/** The section a path belongs to: exact match for the overview, prefix match for the rest. */
export function isCurrentSection(pathname: string, href: string): boolean {
  if (href === ACCOUNT_OVERVIEW.href) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
