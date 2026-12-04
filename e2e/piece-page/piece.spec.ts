import { expect, test } from "@playwright/test";

/**
 * Piece page (RESTRUCTURE_PLAN §4): gallery left (Photos / 3D / 360), sticky purchase column right;
 * then Story, Provenance, Where the price goes, Details, Shipping. One small "Demonstration" label
 * beside the title (§2). E2E_PIECE_SLUG overrides the demo piece used.
 */
const SLUG = process.env["E2E_PIECE_SLUG"] ?? "dhokra-horse";

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" }]);
});

test.describe("piece page", () => {
  test("renders one H1 with the Demonstration label, breadcrumb, ledger and structured data", async ({ page }) => {
    await page.goto(`/piece/${SLUG}`);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Demonstration");
    await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Collection" })).toHaveAttribute(
      "href",
      /\/collections$/,
    );
    await expect(page.getByRole("heading", { level: 2, name: "Where the price goes" })).toBeVisible();
    await expect(page.getByRole("table", { name: /price components/i })).toBeVisible();
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    const types = blocks.map((b) => (JSON.parse(b) as { "@type"?: string })["@type"]);
    expect(types).toContain("Product");
  });

  test("commission adds to the bag", async ({ page }) => {
    await page.goto(`/piece/${SLUG}`);
    const btn = page.getByRole("button", { name: "Commission this piece" });
    test.skip((await btn.count()) === 0, "Piece not on offer");
    await btn.click();
    await expect(page.getByRole("status").filter({ hasText: "Added to your bag" })).toBeVisible();
  });

  test("ledger link jumps to the ledger", async ({ page }) => {
    await page.goto(`/piece/${SLUG}`);
    const link = page.getByRole("link", { name: "Where the price goes" });
    if (await link.count()) {
      await link.click();
      await expect(page).toHaveURL(/#ledger$/);
      await expect(page.getByRole("heading", { level: 2, name: "Where the price goes" })).toBeInViewport();
    }
  });

  test("390 px layout has no horizontal scroll", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/piece/${SLUG}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });
});
