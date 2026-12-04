import { expect, test } from "@playwright/test";

test("atlas index opens a craft folio and enters the craft page", async ({ page }) => {
  await page.goto("/crafts");
  await expect(page.getByRole("heading", { level: 1, name: "The Craft Atlas" })).toBeVisible();
  const index = page.getByRole("navigation", { name: "Craft Atlas index" });
  await index.getByRole("link").first().click();
  await expect(page).toHaveURL(/craft=/);
  const folio = page.locator("#folio");
  await expect(folio).toBeVisible();
  await folio.getByRole("link", { name: /^Enter / }).click();
  await expect(page).toHaveURL(/\/crafts\/[^/?]+$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.locator("[data-demo-badge]").first()).toBeAttached();
});

test("atlas works by keyboard at 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/crafts");
  const first = page.getByRole("navigation", { name: "Craft Atlas index" }).getByRole("link").first();
  await first.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#folio")).toBeVisible();
  const scrollW = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollW).toBeLessThanOrEqual(390);
});
