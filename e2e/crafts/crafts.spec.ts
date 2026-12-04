import { expect, test } from "@playwright/test";

/** Crafts (RESTRUCTURE_PLAN §4): index = PageHeader + a grid of craft tiles (image, name, region). */

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" }]);
});

test("index lists craft tiles and opens a craft page", async ({ page }) => {
  await page.goto("/crafts");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1, name: "The Craft Atlas" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("navigation", { name: "Breadcrumb" })).toHaveCount(0);

  const grid = page.getByRole("list", { name: "Crafts", exact: true });
  const tiles = grid.getByRole("article");
  expect(await tiles.count()).toBeGreaterThan(1);
  const dhokra = tiles.filter({ has: page.getByRole("link", { name: "Dhokra", exact: true }) });
  await expect(dhokra).toContainText("Bastar");
  // No DEMO pills in craft indexes (§2).
  await expect(page.locator("[data-demo-badge]")).toHaveCount(0);

  await tiles.first().getByRole("link").click();
  await expect(page).toHaveURL(/\/crafts\/[^/?]+$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
  await expect(crumbs.getByRole("link", { name: "Crafts" })).toHaveAttribute("href", /\/crafts$/);
  await expect(crumbs.getByRole("listitem").last()).toHaveAttribute("aria-current", "page");
});

test("craft page header names the craft and its region", async ({ page }) => {
  await page.goto("/crafts/dhokra");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dhokra");
  await expect(page.getByText("Bastar, Chhattisgarh").first()).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
});

test("Crafts is the active section in the header", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop nav only");
  await page.goto("/crafts");
  const nav = page.getByRole("banner").getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("button", { name: "Crafts", exact: true })).toHaveAttribute("data-active", "");
});

test("index works by keyboard at 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/crafts");
  const scrollW = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollW).toBeLessThanOrEqual(390);
  const first = page.getByRole("list", { name: "Crafts", exact: true }).getByRole("link").first();
  await first.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/crafts\/[^/?]+$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});
