import { expect, test } from "@playwright/test";

/** Makers (RESTRUCTURE_PLAN §4): index grid with craft and region filters; detail is the Maker's Folio. */

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" }]);
});

test.describe("makers", () => {
  test("index lists makers, filters, and opens a folio", async ({ page }) => {
    await page.goto("/artisans");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Every piece carries a name.");
    await expect(page.getByText("Portraits are published at each maker’s choice.")).toBeVisible();
    const cards = page.getByRole("list", { name: "Makers", exact: true }).getByRole("article");
    await expect(cards.first()).toBeVisible();
    await expect(cards.first()).toContainText("Verified");
    // No DEMO pills on maker cards (§2).
    await expect(page.locator("[data-demo-badge]")).toHaveCount(0);

    const filters = page.getByRole("form", { name: "Filter makers" });
    const craft = filters.getByRole("combobox", { name: "Craft" });
    const value = await craft.locator("option").nth(1).getAttribute("value");
    if (value) {
      await craft.selectOption(value);
      await expect(page).toHaveURL(new RegExp(`craft=${value}`));
      await expect(filters.getByRole("button", { name: "Clear filters" })).toBeVisible();
    }
    await cards.first().getByRole("link").click();
    await expect(page).toHaveURL(/\/artisans\/[^/?]+$/);
    await expect(page.getByTestId("maker-folio")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    // One small "Demonstration" label next to the title on a maker page (§2).
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Demonstration");
    await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Makers" })).toHaveAttribute("href", /\/artisans$/);
    await expect(page.getByTestId("folio-status")).toContainText(/^Verified.* · Accepting commissions$/);
    await expect(page.getByRole("link", { name: "Begin a commission" })).toHaveAttribute("href", /\/bespoke\?artisan=/);
  });

  test("the house's own workshops are listed without invented names or regions", async ({ page }) => {
    await page.goto("/artisans");
    const card = page.getByRole("list", { name: "Makers", exact: true }).getByRole("article").filter({ hasText: "The house's wood carving workshop" });
    await expect(card).toContainText("Region to be confirmed");
    await expect(card).toContainText("The house's own workshop");
    await card.getByRole("link").click();
    await expect(page).toHaveURL(/\/artisans\/house-wood-carving$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("The house's wood carving workshop");
    await expect(page.getByTestId("folio-status")).toHaveText("The house's own workshop · Accepting commissions");
    await expect(page.getByRole("link", { name: "Saraswati, carved in wood", exact: true })).toBeVisible();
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
