import { expect, test } from "@playwright/test";

/**
 * Piece page (RESTRUCTURE_PLAN §4): gallery left (Photos / 3D / 360), sticky purchase column right;
 * then Story, Provenance, Where the price goes, Details, Shipping. One small "Demonstration" label
 * beside the title (§2). E2E_PIECE_SLUG overrides the demo piece used. The founder's photographed
 * pieces (CHANGES_DEC10 §6, §10) have a 3D model and 360° frames built from the photograph, each labelled
 * as an impression, and a hover depth effect on Plate 1.
 */
const SLUG = process.env["E2E_PIECE_SLUG"] ?? "dhokra-horse";
const PHOTOGRAPHED = process.env["E2E_PHOTO_SLUG"] ?? "saraswati-wood-carving";

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([
    { name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" },
  ]);
});

test.describe("piece page", () => {
  test("renders one H1 with the Demonstration label, breadcrumb, ledger and structured data", async ({
    page,
  }) => {
    await page.goto(`/piece/${SLUG}`);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Demonstration");
    const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(crumbs.getByRole("link", { name: "Collections", exact: true })).toHaveAttribute("href", /\/collections\/?$/);
    await expect(crumbs.getByRole("link").nth(1)).toHaveAttribute("href", /\/collections\/[a-z-]+\/?$/);
    await expect(page.getByRole("heading", { level: 2, name: "Where the price goes" })).toBeVisible();
    await expect(page.getByRole("table", { name: /price components/i })).toBeVisible();
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    const types = blocks.map((b) => (JSON.parse(b) as { "@type"?: string })["@type"]);
    expect(types).toContain("Product");
  });

  test("commission adds to the bag", async ({ page }) => {
    await page.goto(`/piece/${SLUG}`);
    const btn = page.getByRole("button", { name: "Place order" });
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

  test("a photographed piece opens on its own photograph; 3D and 360° say they are an impression", async ({
    page,
  }) => {
    const res = await page.goto(`/piece/${PHOTOGRAPHED}`);
    test.skip(res?.status() === 404, "Photographed piece not in the content yet");
    const gallery = page.getByRole("region", { name: "Gallery" });
    await expect(gallery.getByRole("tab")).toHaveText(["Photos", "3D", "360°"]);
    const caption = "3D impression from photograph — not a scan of the piece";
    await gallery.getByRole("tab", { name: "3D" }).click();
    await expect(gallery.getByText(caption).filter({ visible: true })).toHaveCount(1);
    await gallery.getByRole("tab", { name: "360°" }).click();
    await expect(gallery.getByText(caption).filter({ visible: true })).toHaveCount(1);
    await gallery.getByRole("tab", { name: "Photos" }).click();
    const hero = gallery
      .getByRole("button", { name: /^Enlarge plate 1:/ })
      .first()
      .locator("img")
      .first();
    await expect(hero).toHaveAttribute("src", new RegExp(`/products/${PHOTOGRAPHED}/hero\\.webp$`));
  });

  test("Plate 1 of a photographed piece gains depth under a fine pointer", async ({ page, isMobile }) => {
    test.skip(isMobile, "fine pointer only");
    await page.setViewportSize({ width: 1440, height: 900 });
    const res = await page.goto(`/piece/${PHOTOGRAPHED}`);
    test.skip(res?.status() === 404, "Photographed piece not in the content yet");
    const frame = page.locator(".pc-hero--desktop .pc-depth");
    await expect(frame).toHaveCount(1);
    // the layers load on first hover, not before
    await expect(frame.locator(".pc-depth__fore")).toHaveCount(0);
    const box = await frame.boundingBox();
    if (!box) throw new Error("no hero frame");
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.3);
    await expect(frame.locator(".pc-depth__fore")).toHaveAttribute("src", /hero-cutout\.webp$/);
    await expect(async () => {
      await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.4);
      await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.3);
      await expect(frame).toHaveAttribute("data-depth", "on", { timeout: 500 });
    }).toPass();
    await page.mouse.move(box.x - 40, box.y - 40);
    await expect(frame).not.toHaveAttribute("data-depth", "on");
  });

  test("reduced motion: Plate 1 stays a still photograph", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const res = await page.goto(`/piece/${PHOTOGRAPHED}`);
    test.skip(res?.status() === 404, "Photographed piece not in the content yet");
    await expect(page.getByRole("button", { name: /^Enlarge plate 1:/ }).first()).toBeVisible();
    await expect(page.locator(".pc-depth__layers")).toHaveCount(0);
  });

  test("the founder's four pieces are on sale, in their collection, with labelled 3D and 360° impressions", async ({
    page,
  }) => {
    const caption = "3D impression from photograph — not a scan of the piece";
    const founder: [string, string, string][] = [
      ["saraswati-wood-carving", "Saraswati, carved in wood", "Artisan Art"],
      ["terracotta-lotus-tile", "Lotus and bird, terracotta wall tile", "Home Décor"],
      ["standing-bronze-figure", "Standing figure in bronze", "Limited Edition"],
      ["dhokra-tribal-couple", "Dhokra couple", "Luxury Gifting"],
    ];
    for (const [slug, title, category] of founder) {
      await page.goto(`/piece/${slug}`);
      // Real ASTITVA pieces: no Demonstration label, a price, and no "Price on request" (§6).
      await expect(page.getByRole("heading", { level: 1 }), slug).toHaveText(title);
      const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
      await expect(crumbs.getByRole("link", { name: "Collections", exact: true }), slug).toHaveAttribute("href", /\/collections\/?$/);
      await expect(crumbs.getByRole("link", { name: category, exact: true }), slug).toBeVisible();
      await expect(page.getByRole("button", { name: "Place order" }), slug).toBeVisible();
      await expect(page.getByRole("main"), slug).not.toContainText("Price on request");
      const gallery = page.getByRole("region", { name: "Gallery" });
      await expect(gallery.getByRole("tab"), slug).toHaveText(["Photos", "3D", "360°"]);
      await gallery.getByRole("tab", { name: "3D" }).click();
      await expect(gallery.getByText(caption).filter({ visible: true }), slug).toHaveCount(1);
    }
  });

  test("a demonstration piece with a model keeps its 3D tab", async ({ page }) => {
    await page.goto(`/piece/${SLUG}`);
    await expect(page.getByRole("tab", { name: "Photos" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "3D" })).toBeVisible();
  });

  test("the Kansa Lota is gone", async ({ page }) => {
    const res = await page.goto("/piece/bell-metal-lota");
    expect(res?.status()).toBe(404);
  });
});
