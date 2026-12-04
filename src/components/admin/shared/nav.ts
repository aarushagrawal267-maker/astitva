/**
 * Admin information architecture (§15.2) as data. The console shell renders only the items the
 * signed-in staff member may use (least privilege, §15.1); the server still checks every action
 * (§10.7). Modules built by later agents add their pages under the route listed here; the entry
 * itself already exists so navigation never has to be edited per module.
 *
 * An item is visible when the actor holds ANY of its `anyOf` permissions. An empty `anyOf` means
 * "every signed-in staff member" (the dashboard).
 */
import type { Permission } from "@/server/modules/identity";

export interface AdminNavItem {
  /** Stable key, also used by the command palette. */
  key: string;
  label: string;
  href: `/admin${string}`;
  anyOf: readonly Permission[];
  /** Extra words the command palette matches on. */
  keywords?: readonly string[];
}

export interface AdminNavGroup {
  key: string;
  label: string;
  items: readonly AdminNavItem[];
}

const CATALOGUE_EDIT: readonly Permission[] = ["catalogue.edit", "catalogue.publish"];
const CONTENT_ANY: readonly Permission[] = ["content.edit", "content.publish", "content.review_native"];
const MEDIA3D_ANY: readonly Permission[] = ["media3d.upload", "media3d.review", "media3d.publish"];

export const ADMIN_NAV: readonly AdminNavGroup[] = [
  {
    key: "overview",
    label: "Overview",
    items: [{ key: "dashboard", label: "Dashboard", href: "/admin", anyOf: [], keywords: ["home", "overview"] }],
  },
  {
    key: "operations",
    label: "Operations",
    items: [
      { key: "orders", label: "Orders", href: "/admin/orders", anyOf: ["orders.view"], keywords: ["payments", "refunds", "shipments"] },
      {
        key: "production",
        label: "Production",
        href: "/admin/production",
        anyOf: ["production.assign", "production.post_update"],
        keywords: ["commissions", "assignments"],
      },
      { key: "quality", label: "Quality", href: "/admin/quality", anyOf: ["qc.record"], keywords: ["qc", "inspection"] },
      {
        key: "certificates",
        label: "Certificates",
        href: "/admin/certificates",
        anyOf: ["certificates.issue", "certificates.revoke", "certificates.approve"],
        keywords: ["provenance", "verify", "public code"],
      },
      { key: "field", label: "Field mode", href: "/admin/field", anyOf: ["production.post_update", "qc.record"], keywords: ["mobile", "workshop"] },
    ],
  },
  {
    key: "makers",
    label: "Makers",
    items: [
      { key: "artisans", label: "Artisans", href: "/admin/artisans", anyOf: ["artisans.view"], keywords: ["makers", "consents"] },
      { key: "workshops", label: "Workshops", href: "/admin/workshops", anyOf: ["artisans.view"], keywords: ["clusters", "visits"] },
      { key: "agreements", label: "Agreements", href: "/admin/agreements", anyOf: ["agreements.manage", "legal.publish"] },
      { key: "payouts", label: "Payouts", href: "/admin/payouts", anyOf: ["payouts.create", "payouts.approve", "payouts.mark_paid"] },
    ],
  },
  {
    key: "catalogue",
    label: "Catalogue",
    items: [
      { key: "products", label: "Products", href: "/admin/catalogue/products", anyOf: CATALOGUE_EDIT, keywords: ["pieces", "variants"] },
      { key: "collections", label: "Collections", href: "/admin/catalogue/collections", anyOf: CATALOGUE_EDIT },
      { key: "crafts", label: "Crafts", href: "/admin/catalogue/crafts", anyOf: CATALOGUE_EDIT, keywords: ["gi"] },
      { key: "regions", label: "Regions", href: "/admin/catalogue/regions", anyOf: CATALOGUE_EDIT },
      { key: "materials", label: "Materials", href: "/admin/catalogue/materials", anyOf: CATALOGUE_EDIT },
      { key: "media-library", label: "Media library", href: "/admin/catalogue/media", anyOf: CATALOGUE_EDIT, keywords: ["images", "photos"] },
    ],
  },
  {
    key: "pricing",
    label: "Pricing",
    items: [
      { key: "cost-sheets", label: "Cost sheets", href: "/admin/pricing/cost-sheets", anyOf: ["costsheets.edit", "costsheets.approve"] },
      { key: "currency", label: "Currency rates", href: "/admin/pricing/currency", anyOf: ["pricing.manage_rates"], keywords: ["fx"] },
      { key: "tax", label: "Tax", href: "/admin/pricing/tax", anyOf: ["pricing.manage_rates"], keywords: ["gst", "hsn"] },
      { key: "shipping", label: "Shipping", href: "/admin/pricing/shipping", anyOf: ["pricing.manage_rates"], keywords: ["zones", "rates"] },
    ],
  },
  {
    key: "clients",
    label: "Clients",
    items: [
      { key: "enquiries", label: "Enquiries", href: "/admin/enquiries", anyOf: ["enquiries.manage"] },
      { key: "quotes", label: "Quotes", href: "/admin/quotes", anyOf: ["quotes.send", "enquiries.manage"] },
      { key: "trade-accounts", label: "Trade accounts", href: "/admin/trade-accounts", anyOf: ["trade.approve", "enquiries.manage"] },
      { key: "customers", label: "Customers", href: "/admin/customers", anyOf: ["customers.view"], keywords: ["data requests"] },
    ],
  },
  {
    key: "content",
    label: "Content",
    items: [
      { key: "journal", label: "Journal", href: "/admin/content/journal", anyOf: CONTENT_ANY },
      { key: "pages", label: "Pages", href: "/admin/content/pages", anyOf: CONTENT_ANY, keywords: ["home", "atlas", "legal"] },
      { key: "newsletter", label: "Newsletter", href: "/admin/newsletter", anyOf: ["content.edit", "content.publish"], keywords: ["subscribers"] },
    ],
  },
  {
    key: "media3d",
    label: "3D & Viewing Room",
    items: [
      { key: "models", label: "3D models", href: "/admin/media3d/models", anyOf: MEDIA3D_ANY, keywords: ["glb", "usdz"] },
      { key: "spin-sets", label: "Spin sets", href: "/admin/media3d/spin-sets", anyOf: MEDIA3D_ANY, keywords: ["turntable"] },
      { key: "coverage", label: "Coverage", href: "/admin/media3d/coverage", anyOf: ["media3d.upload"] },
      { key: "environments", label: "Environments", href: "/admin/media3d/environments", anyOf: ["viewingroom.environments"] },
      { key: "viewing-room", label: "Viewing Room curator", href: "/admin/viewing-room", anyOf: ["viewingroom.curate", "viewingroom.approve"], keywords: ["releases"] },
    ],
  },
  {
    key: "insight",
    label: "Insight",
    items: [{ key: "reports", label: "Reports", href: "/admin/reports", anyOf: ["reports.view", "reports.financial"] }],
  },
  {
    key: "platform",
    label: "Platform",
    items: [
      {
        key: "approvals",
        label: "Approvals",
        href: "/admin/approvals",
        anyOf: ["staff.manage", "settings.edit", "certificates.approve", "artisans.activate", "payouts.approve"],
        keywords: ["maker-checker", "pending"],
      },
      { key: "audit-log", label: "Audit log", href: "/admin/audit-log", anyOf: ["audit.view"] },
      { key: "dead-letters", label: "Dead letters", href: "/admin/dead-letters", anyOf: ["webhooks.replay"], keywords: ["webhooks", "outbox"] },
      { key: "settings", label: "Settings", href: "/admin/settings", anyOf: ["settings.edit"] },
      { key: "staff", label: "Staff", href: "/admin/staff", anyOf: ["staff.manage"], keywords: ["roles", "2fa"] },
      {
        key: "media-uploads",
        label: "Media uploads",
        href: "/admin/media",
        anyOf: ["catalogue.edit", "content.edit", "media3d.upload"],
        keywords: ["exif", "upload"],
      },
    ],
  },
];

/** True when the permission set satisfies the item (empty `anyOf` = any staff member). */
export function canSeeNavItem(item: Pick<AdminNavItem, "anyOf">, permissions: ReadonlySet<Permission>): boolean {
  return item.anyOf.length === 0 || item.anyOf.some((p) => permissions.has(p));
}

/** The navigation for one actor: hidden items removed, empty groups dropped. */
export function filterAdminNav(permissions: ReadonlySet<Permission>, nav: readonly AdminNavGroup[] = ADMIN_NAV): AdminNavGroup[] {
  return nav
    .map((group) => ({ ...group, items: group.items.filter((item) => canSeeNavItem(item, permissions)) }))
    .filter((group) => group.items.length > 0);
}

/** The nav item that owns a pathname (longest matching href), for breadcrumbs and aria-current. */
export function findNavItem(pathname: string, nav: readonly AdminNavGroup[] = ADMIN_NAV): AdminNavItem | undefined {
  let best: AdminNavItem | undefined;
  for (const group of nav) {
    for (const item of group.items) {
      const matches = item.href === "/admin" ? pathname === "/admin" : pathname === item.href || pathname.startsWith(`${item.href}/`);
      if (matches && (!best || item.href.length > best.href.length)) best = item;
    }
  }
  return best;
}
