import { describe, expect, it } from "vitest";
import { PERMISSIONS, ROLE_PERMISSIONS, type Permission, type StaffRole } from "@/server/modules/identity";
import { identifierRoutes } from "./command-palette";
import { diffRows } from "./diff-view";
import { ADMIN_NAV, filterAdminNav, findNavItem } from "./nav";
import { firstParam, hrefWith, parseDateParam, parsePage, parseSort } from "./search-params";

function permsFor(role: StaffRole): ReadonlySet<Permission> {
  return new Set(ROLE_PERMISSIONS[role]);
}

function hrefsFor(role: StaffRole): string[] {
  return filterAdminNav(permsFor(role)).flatMap((g) => g.items.map((i) => i.href));
}

describe("admin navigation (§15.2, least privilege §15.1)", () => {
  it("covers every §15.2 module route", () => {
    const hrefs = ADMIN_NAV.flatMap((g) => g.items.map((i) => i.href));
    for (const route of [
      "/admin",
      "/admin/orders",
      "/admin/production",
      "/admin/quality",
      "/admin/certificates",
      "/admin/field",
      "/admin/artisans",
      "/admin/workshops",
      "/admin/agreements",
      "/admin/payouts",
      "/admin/catalogue/products",
      "/admin/catalogue/collections",
      "/admin/catalogue/crafts",
      "/admin/catalogue/regions",
      "/admin/catalogue/materials",
      "/admin/catalogue/media",
      "/admin/pricing/cost-sheets",
      "/admin/pricing/currency",
      "/admin/pricing/tax",
      "/admin/pricing/shipping",
      "/admin/enquiries",
      "/admin/quotes",
      "/admin/trade-accounts",
      "/admin/customers",
      "/admin/content/journal",
      "/admin/content/pages",
      "/admin/newsletter",
      "/admin/media3d/models",
      "/admin/media3d/spin-sets",
      "/admin/media3d/coverage",
      "/admin/media3d/environments",
      "/admin/viewing-room",
      "/admin/reports",
      "/admin/audit-log",
      "/admin/dead-letters",
      "/admin/settings",
      "/admin/staff",
    ]) {
      expect(hrefs, route).toContain(route);
    }
  });

  it("uses only real permission strings", () => {
    const known = new Set<string>(PERMISSIONS);
    for (const item of ADMIN_NAV.flatMap((g) => g.items)) for (const p of item.anyOf) expect(known.has(p), `${item.key}: ${p}`).toBe(true);
  });

  it("shows CATALOGUE its modules and hides staff, audit and settings", () => {
    const hrefs = hrefsFor("CATALOGUE");
    expect(hrefs).toContain("/admin");
    expect(hrefs).toContain("/admin/catalogue/products");
    expect(hrefs).toContain("/admin/media3d/models");
    expect(hrefs).not.toContain("/admin/staff");
    expect(hrefs).not.toContain("/admin/audit-log");
    expect(hrefs).not.toContain("/admin/settings");
    expect(hrefs).not.toContain("/admin/orders");
  });

  it("shows FINANCE the audit log and payouts but not content or staff", () => {
    const hrefs = hrefsFor("FINANCE");
    expect(hrefs).toContain("/admin/audit-log");
    expect(hrefs).toContain("/admin/payouts");
    expect(hrefs).not.toContain("/admin/content/journal");
    expect(hrefs).not.toContain("/admin/staff");
  });

  it("gives OWNER the platform group in full", () => {
    const hrefs = hrefsFor("OWNER");
    for (const route of ["/admin/staff", "/admin/settings", "/admin/audit-log", "/admin/approvals", "/admin/dead-letters"]) expect(hrefs).toContain(route);
  });

  it("drops empty groups and keeps the dashboard for everyone", () => {
    const groups = filterAdminNav(new Set());
    expect(groups.map((g) => g.key)).toEqual(["overview"]);
  });

  it("finds the owning item for nested paths", () => {
    expect(findNavItem("/admin/catalogue/products/123")?.key).toBe("products");
    expect(findNavItem("/admin")?.key).toBe("dashboard");
    expect(findNavItem("/admin/staff")?.key).toBe("staff");
  });
});

describe("list URL state (§15.5)", () => {
  it("parses pages defensively", () => {
    expect(parsePage({})).toBe(1);
    expect(parsePage({ page: "3" })).toBe(3);
    expect(parsePage({ page: "-2" })).toBe(1);
    expect(parsePage({ page: "abc" })).toBe(1);
    expect(parsePage({ page: ["4", "5"] })).toBe(4);
  });

  it("restricts sorting to allowed keys", () => {
    const fallback = { key: "createdAt", dir: "desc" } as const;
    expect(parseSort({ sort: "email", dir: "asc" }, ["createdAt", "email"], fallback)).toEqual({ key: "email", dir: "asc" });
    expect(parseSort({ sort: "password", dir: "up" }, ["createdAt", "email"], fallback)).toEqual(fallback);
  });

  it("reads dates as UTC day edges and rejects junk", () => {
    expect(parseDateParam({ from: "2026-12-01" }, "from")?.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(parseDateParam({ to: "2026-12-01" }, "to", "end")?.toISOString()).toBe("2026-12-01T23:59:59.999Z");
    expect(parseDateParam({ from: "yesterday" }, "from")).toBeUndefined();
  });

  it("builds links that keep filters and reset the page on filter change", () => {
    const params = { action: "access.denied", page: "3", empty: "" };
    expect(hrefWith("/admin/audit-log", params, { page: 4 })).toBe("/admin/audit-log?action=access.denied&page=4");
    expect(hrefWith("/admin/audit-log", params, { sort: "occurredAt" })).toBe("/admin/audit-log?action=access.denied&sort=occurredAt");
    expect(hrefWith("/admin/audit-log", params, { action: null })).toBe("/admin/audit-log");
    expect(firstParam({ q: "  x  " }, "q")).toBe("x");
  });
});

describe("audit diff rows (§15.8)", () => {
  it("marks changed fields only", () => {
    const rows = diffRows({ a: 1, b: "x" }, { a: 2, b: "x", c: true });
    expect(rows).toEqual([
      { field: "a", before: 1, after: 2, changed: true },
      { field: "b", before: "x", after: "x", changed: false },
      { field: "c", before: undefined, after: true, changed: true },
    ]);
  });

  it("handles scalar values", () => {
    expect(diffRows(5, 7)).toEqual([{ field: "value", before: 5, after: 7, changed: true }]);
    expect(diffRows(undefined, undefined)).toEqual([]);
  });
});

describe("command palette identifiers (§15.1)", () => {
  it("routes order numbers, serials and public codes", () => {
    expect(identifierRoutes("ast-7k3m9q2x")[0]?.href).toBe("/admin/orders?q=AST-7K3M9Q2X");
    expect(identifierRoutes("AST-DHOK-2026-00012")[0]?.hint).toBe("Certificates");
    expect(identifierRoutes("7K3M-9Q2X-AB12-C")[0]?.key).toBe("public-code");
    expect(identifierRoutes("dashboard")).toEqual([]);
  });
});
