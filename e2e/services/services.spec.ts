import { expect, test } from "@playwright/test";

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
    await page.getByRole("button", { name: p.submit }).click();
    await expect(page.getByText(/Check \d+ answers? below/)).toBeVisible();
  });
}

test("partners: valid enquiry shows preview success with reference", async ({ page }) => {
  await page.goto("/partners");
  await page.getByLabel("Your name").fill("Meera Das");
  await page.getByLabel("Phone or WhatsApp").fill("+91 98200 00000");
  await page.getByLabel("You are filling this in as").selectOption("A cluster coordinator");
  await page.getByLabel("Craft").fill("Kantha embroidery");
  await page.getByLabel("Village or district, and state").fill("Bolpur, West Bengal");
  await page.getByLabel(/You may contact me/).check();
  await page.getByRole("button", { name: "Express interest" }).click();
  await expect(page.getByText("Preview — enquiries are not sent yet").first()).toBeVisible();
  await expect(page.getByTestId("enquiry-reference")).toHaveText(/^PTN-\d{4}-\d{4}$/);
});

test("gifting planner keeps state in the URL", async ({ page }) => {
  await page.goto("/gifting?to=India&arrive=2099-01-01");
  await expect(page.getByText(/of \d+ can arrive by/)).toBeVisible();
  await page.goto("/gifting");
  await expect(page.getByText("Set a delivery country to see estimated arrival dates.")).toBeVisible();
});
