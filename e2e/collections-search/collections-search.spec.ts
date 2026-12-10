import { expect, test } from "@playwright/test";
import { waitForHydration } from "../support/hydration";

/** Collections (CHANGES_DEC10 §4): the four categories and browse by craft; category listings with filters; and search. */

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" }]);
});

test.describe("collections and search", () => {
  test("collections index shows the four categories and browse by craft, and opens one", async ({ page }) => {
    await page.goto("/collections");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Collections");
    const categories = page.getByRole("list", { name: "Collections", exact: true }).getByRole("article");
    await expect(categories).toHaveCount(4);
    for (const name of ["Home Décor", "Artisan Art", "Luxury Gifting", "Limited Edition"]) {
      await expect(categories.getByRole("link", { name, exact: true })).toHaveAttribute("href", /\/collections\/[a-z-]+\/?$/);
    }
    // No DEMO pills on cards (§2).
    await expect(page.locator("[data-demo-badge]")).toHaveCount(0);

    // Browse by craft (CHANGES_DEC10 §4): craft tiles link to the craft pages.
    const crafts = page.locator("#crafts").getByRole("list", { name: "Crafts", exact: true });
    await expect(crafts.getByRole("link", { name: "Wood carving", exact: true })).toHaveAttribute("href", /\/crafts\/wood-carving\/?$/);
    await expect(crafts.getByRole("link", { name: "Bronze casting (lost-wax)", exact: true })).toBeVisible();

    await categories.getByRole("link", { name: "Artisan Art", exact: true }).click();
    await expect(page).toHaveURL(/\/collections\/artisan-art\/?$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Artisan Art");
    await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Collections" })).toHaveAttribute(
      "href",
      /\/collections\/?$/,
    );
    await expect(page.locator("[data-mode]")).toHaveAttribute("data-mode", "hang");
    await expect(page.getByRole("list", { name: "Pieces" }).getByRole("link", { name: "Saraswati, carved in wood" })).toBeVisible();
    await expect(page.locator("[data-demo-badge]")).toHaveCount(0);
  });

  test("each category lists its own pieces", async ({ page }) => {
    const cases: [string, string, string][] = [
      ["home-decor", "Home Décor", "Lotus and bird, terracotta wall tile"],
      ["luxury-gifting", "Luxury Gifting", "Dhokra couple"],
      ["limited-edition", "Limited Edition", "Standing figure in bronze"],
    ];
    for (const [slug, title, piece] of cases) {
      await page.goto(`/collections/${slug}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
      await expect(page.getByRole("list", { name: "Pieces" }).getByRole("link", { name: piece, exact: true })).toBeVisible();
    }
    // Luxury Gifting points to gift help: the gifting page and its delivery-date planner.
    await page.goto("/collections/luxury-gifting");
    await expect(page.getByRole("link", { name: "Help choosing a gift" })).toHaveAttribute("href", /\/gifting\/?$/);
    await expect(page.getByText("Every gift travels in a teak box with a card in your words.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Plan a gift by its delivery date" })).toHaveAttribute("href", /\/gifting\/?#planner$/);
    // A piece from one of the house's own workshops shows its craft, not an unconfirmed region.
    const couple = page.getByRole("list", { name: "Pieces" }).locator('[data-piece="dhokra-tribal-couple"]');
    await expect(couple.getByText("Dhokra", { exact: true })).toBeVisible();

    const res = await page.goto("/collections/no-such-collection");
    expect(res?.status()).toBe(404);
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
    // The search field suggests as you type, so it is a combobox.
    await main.getByRole("combobox", { name: "What are you looking for?" }).fill("brass");
    await main.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page).toHaveURL(/q=brass/);
    const tabs = main.getByRole("navigation", { name: "Result types" });
    await tabs.getByRole("link", { name: /^Crafts/ }).click();
    await expect(tabs.getByRole("link", { name: /^Crafts/ })).toHaveAttribute("aria-current", "page");
  });

  test("save toggles aria-pressed", async ({ page }) => {
    await page.goto("/collections/all");
    const save = page.getByRole("list", { name: "Pieces" }).getByRole("button", { name: /^Save / }).first();
    await expect(save).toHaveAttribute("aria-pressed", "false");
    await waitForHydration(save);
    await save.click();
    await expect(save).toHaveAttribute("aria-pressed", "true");
  });

  test("all pieces lists every piece, the founder's four included", async ({ page }) => {
    await page.goto("/collections/all");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("All pieces");
    const grid = page.getByRole("list", { name: "Pieces" });
    for (const name of ["Saraswati, carved in wood", "Lotus and bird, terracotta wall tile", "Standing figure in bronze", "Dhokra couple"]) {
      await expect(grid.getByRole("link", { name, exact: true })).toBeVisible();
    }
    // The house's own pieces lead the house order.
    const first = grid.locator("[data-piece]");
    for (const slug of ["saraswati-wood-carving", "terracotta-lotus-tile", "standing-bronze-figure", "dhokra-tribal-couple"]) {
      expect(await first.evaluateAll((els, s) => els.slice(0, 4).some((e) => e.getAttribute("data-piece") === s), slug), slug).toBe(true);
    }
  });
});
