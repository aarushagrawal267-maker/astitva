import { expect, test } from "@playwright/test";

/** Collection (RESTRUCTURE_PLAN §4): PageHeader, filter bar, CardGrid of PieceCards; and search. */

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" }]);
});

test.describe("collections and search", () => {
  test("collections index lists pieces and collections, and opens one", async ({ page }) => {
    await page.goto("/collections");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pieces gathered by an idea, made by a named hand.");
    const all = page.getByRole("region", { name: "All pieces", exact: true });
    await expect(all.getByRole("list", { name: "Pieces" }).getByRole("article").first()).toBeVisible();
    // No DEMO pills on cards or filters (§2).
    await expect(page.locator("[data-demo-badge]")).toHaveCount(0);

    const collections = page.getByRole("region", { name: "The collections", exact: true });
    await collections.getByRole("article").first().getByRole("link").click();
    await expect(page).toHaveURL(/\/collections\/[^/]+$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Collection" })).toHaveAttribute(
      "href",
      /\/collections$/,
    );
    await expect(page.locator("[data-mode]")).toHaveAttribute("data-mode", "hang");
    await expect(page.locator("[data-demo-badge]")).toHaveCount(0);
  });

  test("a sort switches to compare mode and a card opens its piece", async ({ page }) => {
    await page.goto("/collections/all?sort=price-asc");
    await expect(page.locator("[data-mode]")).toHaveAttribute("data-mode", "compare");
    const card = page.getByRole("list", { name: "Pieces" }).getByRole("article").first();
    // PieceCard: title, craft · region, then the price.
    await expect(card.getByText(/^(₹[\d,]+|In a private collection)$/)).toBeVisible();
    await expect(card.getByRole("button", { name: /^Save / })).toBeVisible();
    await card.getByRole("heading", { level: 3 }).getByRole("link").click();
    await expect(page).toHaveURL(/\/piece\//);
  });

  test("filters matching nothing offer a way back", async ({ page }) => {
    await page.goto("/collections/all?price=u25&price=o200&size=statement&making=6&view3d=1&kind=OPEN");
    await expect(page.getByRole("link", { name: "Clear all filters" }).first()).toBeVisible();
  });

  test("search finds pieces and switches tabs", async ({ page }) => {
    await page.goto("/search");
    const main = page.getByRole("main");
    await main.getByRole("searchbox").fill("brass");
    await main.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page).toHaveURL(/q=brass/);
    const tabs = main.getByRole("navigation", { name: "Result types" });
    await tabs.getByRole("link", { name: /^Crafts/ }).click();
    await expect(tabs.getByRole("link", { name: /^Crafts/ })).toHaveAttribute("aria-current", "page");
  });

  test("save toggles aria-pressed", async ({ page }) => {
    await page.goto("/collections/all");
    const save = page.getByRole("list", { name: "Pieces" }).getByRole("button", { name: /^Save / }).first();
    await save.click();
    await expect(save).toHaveAttribute("aria-pressed", "true");
  });

  test("Collection is the active section in the header", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop nav only");
    await page.goto("/collections");
    const nav = page.getByRole("banner").getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("button", { name: "Collection", exact: true })).toHaveAttribute("data-active", "");
  });
});
