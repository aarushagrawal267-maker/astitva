import { test, expect } from "@playwright/test";
import { waitForHydration } from "../support/hydration";

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" }]);
});

const cases: [string, RegExp][] = [
  ["DEM0-2026-0003-D", /DEMO: not a real certificate/],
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
  for (const code of ["DEM0-2026-0102-D", "DEM0-2026-0103-B"]) {
    await page.goto(`/verify/${code}`);
    await expect(page.getByRole("main").getByRole("heading", { name: "Makers", exact: true })).toHaveCount(0);
  }
});

test("entry form validates and redirects", async ({ page }) => {
  await page.goto("/verify");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Verify a piece");
  const main = page.getByRole("main");
  const field = main.getByLabel("Certificate code");
  // Type as a visitor would, once the field's input mask is live: a fill before hydration bypasses it.
  await waitForHydration(field);
  await field.fill("AST-WDC-2027-00042");
  await main.getByRole("button", { name: "Verify", exact: true }).click();
  await expect(main.getByRole("alert")).toContainText("piece's serial");
  await page
    .getByRole("region", { name: "Sample codes" })
    .getByRole("listitem")
    .filter({ hasText: "Not in the register" })
    .getByRole("link")
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/We cannot find this code/);
});

test("a certificate page is complete without JavaScript", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto("/verify/DEM0-2026-0003-D");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/DEMO: not a real certificate/);
  await ctx.close();
});

test("Verify a piece sits under Contact Us in the header", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop nav only");
  await page.goto("/verify");
  const nav = page.getByRole("banner").getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("button", { name: "Contact Us", exact: true })).toHaveAttribute("data-active", "");
});
