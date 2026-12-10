import { expect, test } from "@playwright/test";

/**
 * Crafts (CHANGES_DEC10 §3–4): craft information lives in Collections. /crafts is the full
 * "Browse by craft" grid (as on /collections#crafts); craft pages stay at /crafts/<slug> with a Collections › Browse by craft breadcrumb.
 */

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" }]);
});

test("/crafts is the Browse by craft grid under Collections", async ({ page }) => {
  await page.goto("/crafts");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Browse by craft");
  await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Collections" })).toHaveAttribute("href", /\/collections\/?$/);
  const tiles = page.getByRole("main").getByRole("list", { name: "Crafts", exact: true }).getByRole("article");
  expect(await tiles.count()).toBeGreaterThan(1);
  await tiles.getByRole("link", { name: "Wood carving", exact: true }).click();
  await expect(page).toHaveURL(/\/crafts\/wood-carving\/?$/);
});

test("browse by craft lists craft tiles and opens a craft page", async ({ page }) => {
  await page.goto("/collections");
  const grid = page.locator("#crafts").getByRole("list", { name: "Crafts", exact: true });
  const tiles = grid.getByRole("article");
  expect(await tiles.count()).toBeGreaterThan(1);
  const dhokra = tiles.filter({ has: page.getByRole("link", { name: "Dhokra", exact: true }) });
  await expect(dhokra).toContainText("Bastar");
  await expect(page.locator("[data-demo-badge]")).toHaveCount(0);

  await tiles.first().getByRole("link").click();
  await expect(page).toHaveURL(/\/crafts\/[^/?]+\/?$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
  await expect(crumbs.getByRole("link", { name: "Collections" })).toHaveAttribute("href", /\/collections\/?$/);
  await expect(crumbs.getByRole("link", { name: "Browse by craft" })).toHaveAttribute("href", /\/collections\/?#crafts$/);
  await expect(crumbs.getByRole("listitem").last()).toHaveAttribute("aria-current", "page");
});

test("craft page header names the craft and its region", async ({ page }) => {
  await page.goto("/crafts/dhokra");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dhokra");
  await expect(page.getByText("Bastar, Chhattisgarh").first()).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
});

test("the founder's crafts have pages, made by the house's own workshops", async ({ page }) => {
  for (const [slug, name, piece] of [
    ["wood-carving", "Wood carving", "Saraswati, carved in wood"],
    ["bronze-casting", "Bronze casting (lost-wax)", "Standing figure in bronze"],
  ] as const) {
    await page.goto(`/crafts/${slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    await expect(page.getByText("Region to be confirmed").first()).toBeVisible();
    await expect(page.locator("#pieces").getByRole("link", { name: piece, exact: true })).toBeVisible();
    await expect(page.locator("#makers")).toContainText("The house's");
  }
});

test("browse by craft works by keyboard at 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/collections");
  const scrollW = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollW).toBeLessThanOrEqual(390);
  const first = page.locator("#crafts").getByRole("list", { name: "Crafts", exact: true }).getByRole("link").first();
  await first.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/crafts\/[^/?]+\/?$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});
