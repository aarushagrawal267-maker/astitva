import { expect, test } from "@playwright/test";

/** Bespoke / Gifting / Trade / Partners (RESTRUCTURE_PLAN §4): PageHeader + Sections, ending in the enquiry form. */

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" }]);
});

const pages = [
  { path: "/bespoke", h1: /Commission something/, submit: "Send your brief" },
  { path: "/gifting", h1: /A gift with a maker/, submit: "Send gifting request" },
  { path: "/trade", h1: /Specify craft/, submit: "Apply for trade" },
  { path: "/partners", h1: /Work with the house/, submit: "Express interest" },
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

test("partners: valid enquiry shows preview success with reference", async ({ page }) => {
  await page.goto("/partners");
  const form = page.getByRole("form", { name: "Express interest" });
  await form.getByLabel("Your name", { exact: true }).fill("Meera Das");
  await form.getByLabel("Phone or WhatsApp", { exact: true }).fill("+91 98200 00000");
  await form.getByLabel("You are filling this in as", { exact: true }).selectOption("A cluster coordinator");
  await form.getByLabel("Craft", { exact: true }).fill("Kantha embroidery");
  await form.getByLabel("Village or district, and state", { exact: true }).fill("Bolpur, West Bengal");
  await form.getByLabel(/You may contact me/).check();
  await form.getByRole("button", { name: "Express interest" }).click();
  await expect(page.getByText("Preview — enquiries are not sent yet").first()).toBeVisible();
  await expect(page.getByTestId("enquiry-reference")).toHaveText(/^PTN-\d{4}-\d{4}$/);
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
