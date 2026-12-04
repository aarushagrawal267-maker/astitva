import { expect, test } from "@playwright/test";

test.describe("Home (§3.2, §5B.2–5B.4)", () => {
  test("one H1, labelled chapters, DEMO badges, no 3D libraries", async ({ page }) => {
    const scripts: string[] = [];
    page.on("request", (r) => {
      if (r.resourceType() === "script") scripts.push(r.url());
    });
    await page.goto("/");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Identity, made by hand.");
    for (const id of ["promise-h", "sutra-h", "pieces-h", "room-h", "crafts-h", "commission-h", "journal-h", "colophon-h"]) {
      await expect(page.locator(`section[aria-labelledby="${id}"]`)).toHaveCount(1);
    }
    expect(await page.locator("[data-demo-badge]").count()).toBeGreaterThan(0);
    expect(scripts.some((u) => /three|model-viewer|framer|motion\.dev/i.test(u))).toBe(false);
  });

  test("Sutra rail marks the current step and links to each step", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const rail = page.getByRole("navigation", { name: "Provenance line" });
    await expect(rail.locator('[aria-current="step"]')).toHaveCount(1);
    await rail.locator('a[href="#sutra-piece"]').click();
    await expect(page.locator("#sutra-piece")).toBeInViewport();
    await expect(rail.locator('a[href="#sutra-piece"]')).toHaveAttribute("aria-current", "step");
    await expect(page.getByRole("link", { name: "Commission this piece" })).toBeVisible();
  });

  test("390 px: Commission this piece within 5 screens, page under 12 screens", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const cta = page.getByRole("link", { name: "Commission this piece" });
    const box = await cta.boundingBox();
    expect(box).not.toBeNull();
    expect((box?.y ?? Infinity) / 844).toBeLessThan(5);
    const footerTop = await page.locator("footer").last().evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
    expect(footerTop / 844).toBeLessThan(12);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });

  test("verify field submits to /verify/[code]", async ({ page }) => {
    await page.goto("/");
    const field = page.locator('[data-chapter="colophon"]').getByLabel("Certificate code");
    await field.fill("abcd-efgh-jkmn-p");
    await field.press("Enter");
    await expect(page).toHaveURL(/\/verify\/ABCD-EFGH-JKMN-P$/);
  });
});
