import { expect, test } from "@playwright/test";

test.describe("collections and search", () => {
  test("collections index lists collections and opens one", async ({ page }) => {
    await page.goto("/collections");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const first = page.locator(".cat-coll-card a").first();
    await first.click();
    await expect(page).toHaveURL(/\/collections\/[^/]+$/);
    await expect(page.locator("[data-mode]")).toHaveAttribute("data-mode", "hang");
    await expect(page.locator("[data-demo-badge]").first()).toBeVisible();
  });

  test("a filter switches to compare mode and a card opens its piece", async ({ page }) => {
    await page.goto("/collections/all?sort=price-asc");
    await expect(page.locator("[data-mode]")).toHaveAttribute("data-mode", "compare");
    const card = page.locator(".cat-card").first();
    await expect(card.getByText(/^From ₹/)).toBeVisible();
    await card.locator(".cat-stretch").click();
    await expect(page).toHaveURL(/\/piece\//);
  });

  test("filters matching nothing offer a way back", async ({ page }) => {
    await page.goto("/collections/all?price=u25&price=o200&size=statement&making=6&view3d=1&kind=OPEN");
    await expect(page.getByRole("link", { name: "Clear all filters" }).first()).toBeVisible();
  });

  test("search finds pieces and switches tabs", async ({ page }) => {
    await page.goto("/search");
    await page.getByRole("searchbox").fill("brass");
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page).toHaveURL(/q=brass/);
    await page.getByRole("link", { name: /^Crafts/ }).click();
    await expect(page.getByRole("link", { name: /^Crafts/ })).toHaveAttribute("aria-current", "page");
  });

  test("save toggles aria-pressed", async ({ page }) => {
    await page.goto("/collections/all");
    const save = page.locator(".cat-save").first();
    await save.click();
    await expect(save).toHaveAttribute("aria-pressed", "true");
  });
});
