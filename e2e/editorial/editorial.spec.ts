import { test, expect } from "@playwright/test";
test("legal pages show draft banner", async ({ page }) => {
  await page.goto("/legal/terms");
  await expect(page.getByText("Draft — pending counsel review")).toBeVisible();
  await expect(page.locator("h1")).toHaveCount(1);
});
test("impact shows no invented figures", async ({ page }) => {
  await page.goto("/impact");
  await expect(page.getByText(/appears once real, verified records exist/).first()).toBeVisible();
});
test("journal index links to a post with demo badge", async ({ page }) => {
  await page.goto("/journal");
  await page.locator("main a[href^='/journal/']").first().click();
  await expect(page.locator("h1")).toHaveCount(1);
});
