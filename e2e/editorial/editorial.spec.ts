import { expect, test } from "@playwright/test";

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" }]);
});

test("legal pages show draft banner", async ({ page }) => {
  await page.goto("/legal/terms");
  await expect(page.getByText("Draft — pending counsel review")).toBeVisible();
  await expect(page.locator("h1")).toHaveCount(1);
});

test("impact shows no invented figures", async ({ page }) => {
  await page.goto("/impact");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("What reaches the makers");
  await expect(page.getByText("Figures are published here after the first settled payouts.")).toBeVisible();
});

test("journal sits under About Us and its index opens a post", async ({ page }) => {
  await page.goto("/journal");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Journal");
  await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "About Us" })).toHaveAttribute(
    "href",
    /\/about\/?$/,
  );
  await page.getByRole("region", { name: "Essays" }).getByRole("article").first().getByRole("link").click();
  await expect(page).toHaveURL(/\/journal\/[^/]+\/?$/);
  // After a client-side navigation Next keeps the previous page mounted but hidden (cacheComponents),
  // so count the H1s a reader or assistive technology can reach, not raw <h1> nodes.
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});

test("About and the journal no longer mention the Kansa Lota", async ({ page }) => {
  for (const path of ["/about", "/journal"]) {
    await page.goto(path);
    await expect(page.getByRole("main")).not.toContainText(/kansa|lota|bell metal/i);
    await expect(page.locator('main [src*="bell-metal"], main a[href*="bell-metal"], main a[href$="/crafts"], main a[href$="/crafts/"]')).toHaveCount(0);
  }
});
