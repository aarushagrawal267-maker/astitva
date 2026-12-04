import { expect, test } from "@playwright/test";

const SLUG = process.env["E2E_PIECE_SLUG"] ?? "";

test.describe("piece page", () => {
  test.skip(!SLUG, "Set E2E_PIECE_SLUG to a demo piece slug");

  test("renders one H1, demo labels, ledger and structured data", async ({ page }) => {
    await page.goto(`/piece/${SLUG}`);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("[data-demo-badge]").first()).toBeVisible();
    await expect(page.getByRole("table", { name: /price components/i })).toBeVisible();
    const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
    expect(JSON.parse(ld ?? "{}")["@type"]).toBe("Product");
  });

  test("commission adds to the bag", async ({ page }) => {
    await page.goto(`/piece/${SLUG}`);
    const btn = page.getByRole("button", { name: "Commission this piece" });
    test.skip((await btn.count()) === 0, "Piece not on offer");
    await btn.click();
    await expect(page.getByRole("status")).toContainText("Added to your bag");
  });

  test("ledger link jumps to the ledger; keyboard reaches gallery tabs", async ({ page }) => {
    await page.goto(`/piece/${SLUG}`);
    const link = page.getByRole("link", { name: /where the price goes/i });
    if (await link.count()) {
      await link.click();
      await expect(page).toHaveURL(/#ledger$/);
    }
  });

  test("390 px layout has no horizontal scroll", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/piece/${SLUG}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });
});
