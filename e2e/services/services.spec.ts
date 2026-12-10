import { expect, test } from "@playwright/test";

/**
 * Bespoke / Gifting / Trade (RESTRUCTURE_PLAN §4): PageHeader + Sections, ending in the enquiry form. Partners
 * explains the terms and sends artisans to the one artisan form, on Collaborations.
 */

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" }]);
});

const pages = [
  { path: "/bespoke", h1: /Commission something/, submit: "Send your brief" },
  { path: "/gifting", h1: /A gift that arrives with its story/, submit: "Send gifting request" },
  { path: "/trade", h1: /Specify craft/, submit: "Apply for trade" },
];

for (const p of pages) {
  test(`${p.path}: one H1 and empty submit shows errors`, async ({ page }) => {
    await page.goto(p.path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(p.h1);
    const form = page.getByRole("form", { name: p.submit });
    await form.getByRole("button", { name: p.submit }).click();
    await expect(form.getByText(/Check (\d+ answers|one answer) below/)).toBeVisible();
  });
}

test("partners: no second artisan form; it sends artisans to the Collaborations artisan tab", async ({ page }) => {
  await page.goto("/partners");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Work with the house/);
  await expect(page.getByRole("main").locator("form")).toHaveCount(0);
  const register = page.getByRole("main").getByRole("link", { name: "Register to collaborate" });
  await expect(register.first()).toHaveAttribute("href", /\/collaborations\/?\?as=artisan$/);
  await expect(page.getByRole("link", { name: "Read the full Maker Charter" })).toHaveAttribute("href", /\/house\/charter\/?$/);
});

test("trade and gifting send buyers and companies to the right Collaborations tab", async ({ page }) => {
  await page.goto("/trade");
  await expect(page.getByRole("link", { name: "Send a buyer enquiry" })).toHaveAttribute("href", /\/collaborations\/?\?as=buyer$/);
  await page.goto("/gifting");
  await expect(page.getByRole("link", { name: "Ask about a corporate order" })).toHaveAttribute("href", /\/collaborations\/?\?as=organisation$/);
  await expect(page.getByRole("link", { name: /Send a buyer enquiry/ })).toHaveAttribute("href", /\/collaborations\/?\?as=buyer$/);
  await expect(page.getByRole("link", { name: "Shop Luxury Gifting" })).toHaveAttribute("href", /\/collections\/luxury-gifting\/?$/);
});

test("gifting planner rows link to the piece and show its price", async ({ page }) => {
  await page.goto("/gifting?to=India#planner");
  const row = page.locator("#planner li").first();
  await expect(row.getByRole("link")).toHaveAttribute("href", /\/piece\/[^/]+\/?$/);
  await expect(row).toContainText("₹");
});

test("gifting planner keeps state in the URL", async ({ page }) => {
  await page.goto("/gifting?to=India&arrive=2099-01-01");
  await expect(page.getByText(/of \d+ can arrive by/)).toBeVisible();
  await page.goto("/gifting");
  await expect(page.getByText("Set a delivery country to see estimated arrival dates.")).toBeVisible();
});

test("gifting no longer mentions the Kansa Lota", async ({ page }) => {
  await page.goto("/gifting?to=India&arrive=2099-01-01");
  await expect(page.getByRole("main")).not.toContainText(/kansa|lota|bell metal/i);
  await expect(page.locator('main [src*="bell-metal"]')).toHaveCount(0);
});
