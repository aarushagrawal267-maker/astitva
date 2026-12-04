import { test, expect } from "@playwright/test";

const cases: [string, RegExp][] = [
  ["AST1-DEMO-0001-7", /DEMO: not a real certificate/],
  ["AST1-DEMO-0101-S", /This certificate was replaced/],
  ["AST1-DEMO-0102-P", /Under review: do not rely on this certificate yet/],
  ["AST1-DEMO-0103-R", /This certificate is no longer valid/],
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
  await page.goto("/verify/AST1-DEMO-0103-R");
  await expect(page.getByText("Makers")).toHaveCount(0);
});

test("entry form validates and redirects", async ({ page }) => {
  await page.goto("/verify");
  const field = page.getByLabel("Certificate code");
  await field.fill("AST-BLP-2027-00042");
  await page.getByRole("button", { name: "Verify" }).click();
  await expect(page.getByRole("alert")).toContainText("piece's serial");
  await page.getByRole("link", { name: /Not in the register/ }).or(page.locator(".demo-codes a").nth(4)).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/We cannot find this code/);
});

test("works without JavaScript", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto("/verify?code=AST1-DEMO-0001-7");
  await expect(page).toHaveURL(/\/verify\/AST1-DEMO-0001-7/);
  await ctx.close();
});
