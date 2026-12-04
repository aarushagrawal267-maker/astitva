import { expect, test } from "@playwright/test";

test.describe("artisans", () => {
  test("index lists makers, filters, and opens a folio", async ({ page }) => {
    await page.goto("/artisans");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Portraits are published at each maker’s choice.")).toBeVisible();
    const cards = page.getByTestId("maker-card");
    await expect(cards.first()).toBeVisible();
    await expect(page.locator("[data-demo-badge]").first()).toBeAttached();

    const craft = page.getByTestId("filter-craft");
    const value = await craft.locator("option").nth(1).getAttribute("value");
    if (value) {
      await craft.selectOption(value);
      await expect(page).toHaveURL(new RegExp(`craft=${value}`));
    }
    await cards.first().getByRole("link").click();
    await expect(page.getByTestId("maker-folio")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByTestId("folio-status")).toContainText("Working with the house since");
    await expect(page.getByRole("link", { name: "Begin a commission" })).toHaveAttribute("href", /\/bespoke\?artisan=/);
  });

  test("unknown maker is a 404", async ({ page }) => {
    const res = await page.goto("/artisans/no-such-maker");
    expect(res?.status()).toBe(404);
  });

  test("390 px layout has no horizontal scroll", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/artisans");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });
});
