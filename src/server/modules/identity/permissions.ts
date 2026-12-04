// RBAC (§10.7). Permissions are code constants mapped to roles here, in one place.
// Every check in the code base is expressed as a permission, never as a role name, so
// per-person grants can be added later without touching call sites (§10.7, §10.11).
//
// This file is pure (no I/O) so it can be imported by tests and by UI code that only needs
// to know which navigation entries to show. Enforcement happens in the domain layer through
// `requirePermission` (authorize.ts).

import type { StaffRole as PrismaStaffRole } from "@/generated/prisma/enums";

export const STAFF_ROLES = ["OWNER", "ADMIN", "OPERATIONS", "FINANCE", "CATALOGUE", "CONTENT", "SUPPORT"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

// Compile-time guard: the role list must match the database enum exactly.
type _RolesMatchDb = [StaffRole] extends [PrismaStaffRole] ? ([PrismaStaffRole] extends [StaffRole] ? true : never) : never;
const _rolesMatchDb: _RolesMatchDb = true;
void _rolesMatchDb;

/** Every permission string of the §10.7 matrix, grouped by module in matrix order. */
export const PERMISSIONS = [
  // Orders
  "orders.view",
  "orders.update_status",
  "orders.cancel",
  "orders.send_payment_link",
  // Refunds
  "refunds.request",
  "refunds.issue",
  // Production
  "production.assign",
  "production.post_update",
  "qc.record",
  "shipments.manage",
  // Provenance
  "certificates.issue",
  "certificates.revoke",
  "certificates.approve",
  // Artisans
  "artisans.view",
  "artisans.edit",
  "artisans.activate",
  "artisans.view_kyc",
  "agreements.manage",
  // Payouts
  "payouts.create",
  "payouts.approve",
  "payouts.mark_paid",
  // Catalogue
  "catalogue.edit",
  "catalogue.publish",
  "costsheets.edit",
  "costsheets.approve",
  "pricing.view_cost",
  "pricing.manage_rates",
  // Content
  "content.edit",
  "content.publish",
  "content.review_native",
  // 3D & Viewing Room
  "media3d.upload",
  "media3d.review",
  "media3d.publish",
  "viewingroom.environments",
  "viewingroom.curate",
  "viewingroom.approve",
  // Customers
  "customers.view",
  "customers.view_pii",
  "data_requests.process",
  "trade.approve",
  // Enquiries
  "enquiries.manage",
  "quotes.send",
  // Platform
  "settings.edit",
  "legal.publish",
  "staff.manage",
  "audit.view",
  "webhooks.replay",
  "reports.view",
  "reports.financial",
  "data.export",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const PERMISSION_SET: ReadonlySet<string> = new Set(PERMISSIONS);
export function isPermission(value: string): value is Permission {
  return PERMISSION_SET.has(value);
}

const O = "OWNER";
const A = "ADMIN";
const OP = "OPERATIONS";
const F = "FINANCE";
const CAT = "CATALOGUE";
const CON = "CONTENT";
const S = "SUPPORT";

/**
 * The §10.7 matrix, written per permission (the way the specification reads) so that each
 * row can be compared with the table line by line. ROLE_PERMISSIONS is derived from it.
 */
export const PERMISSION_ROLES: { readonly [P in Permission]: readonly StaffRole[] } = {
  "orders.view": [O, A, OP, F, S],
  "orders.update_status": [O, A, OP],
  "orders.cancel": [O, A, OP],
  "orders.send_payment_link": [O, A, OP, F, S],
  "refunds.request": [O, A, OP, F, S],
  "refunds.issue": [O, A, F],
  "production.assign": [O, A, OP],
  "production.post_update": [O, A, OP],
  "qc.record": [O, A, OP],
  "shipments.manage": [O, A, OP],
  "certificates.issue": [O, A, OP],
  "certificates.revoke": [O, A, OP],
  "certificates.approve": [O, A],
  "artisans.view": [O, A, OP, F, CAT, CON, S],
  "artisans.edit": [O, A, OP],
  "artisans.activate": [O, A],
  "artisans.view_kyc": [O, A, OP, F],
  "agreements.manage": [O, A, OP],
  "payouts.create": [O, A, OP, F],
  "payouts.approve": [O, F],
  "payouts.mark_paid": [O, F],
  "catalogue.edit": [O, A, CAT],
  "catalogue.publish": [O, A, CAT],
  "costsheets.edit": [O, A, F, CAT],
  // Note 5: FINANCE only, by design (margin is a Finance decision).
  "costsheets.approve": [F],
  "pricing.view_cost": [O, A, OP, F, CAT],
  "pricing.manage_rates": [O, A, F],
  "content.edit": [O, A, CAT, CON],
  "content.publish": [O, A, CON],
  "content.review_native": [O, A, CON],
  "media3d.upload": [O, A, OP, CAT],
  "media3d.review": [O, A, OP, CAT],
  "media3d.publish": [O, A, CAT],
  "viewingroom.environments": [O, A, CAT],
  "viewingroom.curate": [O, A, CON],
  "viewingroom.approve": [O],
  "customers.view": [O, A, OP, F, S],
  "customers.view_pii": [O, A, OP, F, S],
  "data_requests.process": [O, A, S],
  "trade.approve": [O, A, F],
  "enquiries.manage": [O, A, OP, S],
  "quotes.send": [O, A, OP],
  "settings.edit": [O, A],
  "legal.publish": [O, A],
  "staff.manage": [O, A],
  "audit.view": [O, A, F],
  "webhooks.replay": [O, A, F],
  "reports.view": [O, A, OP, F, CAT],
  "reports.financial": [O, F],
  "data.export": [O, A, F],
};

function buildRolePermissions(): { readonly [R in StaffRole]: ReadonlySet<Permission> } {
  const out = Object.fromEntries(STAFF_ROLES.map((r) => [r, new Set<Permission>()])) as Record<StaffRole, Set<Permission>>;
  for (const permission of PERMISSIONS) {
    for (const role of PERMISSION_ROLES[permission]) out[role].add(permission);
  }
  return out;
}

/** Role → granted permissions (derived from the §10.7 matrix). */
export const ROLE_PERMISSIONS: { readonly [R in StaffRole]: ReadonlySet<Permission> } = buildRolePermissions();

/** Union of the permissions of the given roles (a StaffMember holds one role at launch). */
export function permissionsForRoles(roles: readonly StaffRole[]): ReadonlySet<Permission> {
  const out = new Set<Permission>();
  for (const role of roles) for (const p of ROLE_PERMISSIONS[role]) out.add(p);
  return out;
}

/**
 * Partial grants from the §10.7 notes. A role listed here holds the permission only for the
 * named slice of data; the owning module applies the slice inside its repository query.
 * Anything not listed is a FULL grant.
 */
export type PermissionScope =
  | "FULL"
  /** Note 1: FINANCE sees BANK_ACCOUNT verification evidence only. */
  | "KYC_BANK_ACCOUNT_ONLY"
  /** Note 2: OPERATIONS sees ship-to name, address and phone, only for orders in fulfilment. */
  | "PII_FULFILMENT_ONLY"
  /** Note 3: FINANCE sees billing details only, for invoices and refunds. */
  | "PII_BILLING_ONLY";

const PARTIAL_SCOPES: Partial<Record<Permission, Partial<Record<StaffRole, PermissionScope>>>> = {
  "artisans.view_kyc": { FINANCE: "KYC_BANK_ACCOUNT_ONLY" },
  "customers.view_pii": { OPERATIONS: "PII_FULFILMENT_ONLY", FINANCE: "PII_BILLING_ONLY" },
};

/** The data slice a role's grant covers, or null when the role does not hold the permission. */
export function permissionScope(role: StaffRole, permission: Permission): PermissionScope | null {
  if (!ROLE_PERMISSIONS[role].has(permission)) return null;
  return PARTIAL_SCOPES[permission]?.[role] ?? "FULL";
}

/**
 * Controls attached to each permission in §10.7 / §10.4 / §10.8.
 * - stepUp: "always" → requireStepUp before every use; "conditional" → the owning module
 *   decides (e.g. settings.edit only for money and policy keys, media3d.publish only for
 *   exact-piece scans, viewingroom.environments only to publish or make default).
 * - makerChecker: "always" | "conditional" (threshold or Setting driven) | "never".
 */
export type PermissionControls = {
  readonly stepUp: "always" | "conditional" | "never";
  readonly makerChecker: "always" | "conditional" | "never";
};

const NONE: PermissionControls = { stepUp: "never", makerChecker: "never" };

export const PERMISSION_CONTROLS: { readonly [P in Permission]: PermissionControls } = {
  ...(Object.fromEntries(PERMISSIONS.map((p) => [p, NONE])) as { [P in Permission]: PermissionControls }),
  "refunds.issue": { stepUp: "always", makerChecker: "conditional" },
  "certificates.issue": { stepUp: "always", makerChecker: "never" },
  "certificates.revoke": { stepUp: "always", makerChecker: "always" },
  "certificates.approve": { stepUp: "always", makerChecker: "always" },
  "artisans.activate": { stepUp: "never", makerChecker: "always" },
  "artisans.view_kyc": { stepUp: "always", makerChecker: "never" },
  "payouts.approve": { stepUp: "always", makerChecker: "always" },
  "payouts.mark_paid": { stepUp: "always", makerChecker: "never" },
  "costsheets.approve": { stepUp: "always", makerChecker: "always" },
  "pricing.manage_rates": { stepUp: "always", makerChecker: "never" },
  "media3d.publish": { stepUp: "conditional", makerChecker: "conditional" },
  "viewingroom.environments": { stepUp: "conditional", makerChecker: "never" },
  "data_requests.process": { stepUp: "always", makerChecker: "never" },
  "settings.edit": { stepUp: "conditional", makerChecker: "never" },
  "legal.publish": { stepUp: "always", makerChecker: "never" },
  "staff.manage": { stepUp: "always", makerChecker: "conditional" },
  "data.export": { stepUp: "always", makerChecker: "never" },
};

/**
 * Checker permissions (§10.8). The staff screen shows each with its current holders and warns
 * when fewer than two people hold it (costsheets.approve is FINANCE-only by design, note 5).
 */
export const CHECKER_PERMISSIONS = [
  "certificates.approve",
  "payouts.approve",
  "costsheets.approve",
  "refunds.issue",
  "staff.manage",
  "artisans.activate",
  "media3d.publish",
] as const satisfies readonly Permission[];

/** Step-up freshness window (§10.4): a TOTP within the last 5 minutes. */
export const STEP_UP_MAX_AGE_SECONDS = 5 * 60;

/** Human labels for the admin staff screen (sentence case, house vocabulary). */
export const ROLE_LABELS: { readonly [R in StaffRole]: string } = {
  OWNER: "Owner",
  ADMIN: "Administrator",
  OPERATIONS: "Operations",
  FINANCE: "Finance",
  CATALOGUE: "Catalogue",
  CONTENT: "Content",
  SUPPORT: "Client care",
};
