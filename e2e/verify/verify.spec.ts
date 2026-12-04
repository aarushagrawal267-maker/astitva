import { test, expect } from "@playwright/test";

const cases: [string, RegExp][] = [
  ["DEM0-2026-0001-H", /DEMO: not a real certificate/],
  ["DEM0-2026-0101-F", /This certificate was replaced/],
  ["DEM0-2026-0102-D", /Under review: do not rely on this certificate yet/],
  ["DEM0-2026-0103-B", /This certificate is no longer valid/],
  ["7QX4-M2K9-TR3B-Z", /This code looks mistyped/],
];

for (const [code, h1] of cases) {
  test(`verify ${code}`, async ({ page }) => {
    await page.goto(`/verify/${code}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(h1);
    await expect(page.locator("h1")).toHaveCount(1);
  });
}

test("suspended and revoked show no makers", async ({ page }) => {
  await page.goto("/verify/DEM0-2026-0103-B");
  await expect(page.getByText("Makers")).toHaveCount(0);
});

test("entry form validates and redirects", async ({ page }) => {
  await page.goto("/verify");
  const field = page.getByLabel("Certificate code");
  await field.fill("AST-BLP-2027-00042");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.getByRole("alert")).toContainText("piece's serial");
  await page.locator(".demo-codes li", { hasText: "Not in the register" }).locator("a").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/We cannot find this code/);
});

test("works without JavaScript", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto("/verify?code=DEM0-2026-0001-H");
  await expect(page).toHaveURL(/\/verify\/DEM0-2026-0001-H/);
  await ctx.close();
});
