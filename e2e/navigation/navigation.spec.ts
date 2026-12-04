import { expect, test } from "@playwright/test";

test.describe("navigation", () => {
  test("crafts folio lists demo crafts from content", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.getByRole("button", { name: "The Crafts" }).click();
    await expect(page.getByRole("link", { name: /Open the Craft Atlas/ })).toBeVisible();
  });

  test("search overlay opens with / and finds content", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("/");
    const box = page.getByRole("searchbox");
    await expect(box).toBeFocused();
    await box.fill("dhokra");
    await expect(page.locator(".search-overlay__hit").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(box).toBeHidden();
  });

  test("bag trigger opens the drawer", async ({ page }) => {
    await page.goto("/");
    await page.locator("[data-bag-trigger]").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("consent choice persists in localStorage", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Reject non-essential/i }).click();
    expect(await page.evaluate(() => localStorage.getItem("astitva_consent"))).toBe("v1.a0");
    await page.reload();
    await expect(page.locator("[data-consent-panel]")).toHaveCount(0);
  });

  test("mobile menu at 390 px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByRole("button", { name: /Menu/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });
});
