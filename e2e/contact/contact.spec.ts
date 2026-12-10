import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/**
 * Contact Us (RESTRUCTURE_PLAN §4): PageHeader "Contact Us"; three channel cards; the house email
 * (the founder removed the Contact form; the Bespoke, Gifting and Trade forms remain); private
 * viewings by appointment (no placeholder address); response time; FAQ link.
 */

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" }]);
});

test("page header and the three channel cards", async ({ page }) => {
  await page.goto("/contact");
  await expect(page).toHaveTitle(/Contact Us/);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Contact Us");
  const main = page.getByRole("main");
  await expect(main.getByRole("navigation", { name: "Breadcrumb" })).toHaveCount(0);

  const channels = main.getByRole("region", { name: "How to reach the house" });
  for (const title of ["Orders, delivery and certificates", "A private viewing", "Commissions and interiors"]) {
    await expect(channels.getByRole("heading", { level: 3, name: title })).toBeVisible();
  }
  await expect(channels.getByRole("link", { name: "Write to client care" })).toHaveAttribute("href", /#enquiry$/);
  await expect(channels.getByRole("link", { name: "Request an appointment" })).toHaveAttribute("href", /#enquiry$/);
  await expect(channels.getByRole("link", { name: "Bespoke commissions" })).toHaveAttribute("href", /\/bespoke\/?$/);
  await expect(channels.getByRole("link", { name: "Trade & interiors" })).toHaveAttribute("href", /\/trade\/?$/);
  await expect(channels.getByRole("link", { name: "Gift help & corporate gifting" })).toHaveAttribute("href", /\/gifting\/?$/);
  // Client care: the real email and hours, no bracketed placeholders.
  await expect(channels.getByRole("link", { name: "astitva.india23@gmail.com" })).toHaveAttribute("href", "mailto:astitva.india23@gmail.com");
  await expect(main).not.toContainText("[");
});

test("enquiry section: response time, private viewings and the FAQ link", async ({ page }) => {
  await page.goto("/contact");
  const enquiry = page.getByRole("region", { name: "Write to us" });
  await expect(enquiry.getByText(/Within two working days/)).toBeVisible();
  await expect(enquiry.locator("address")).toHaveCount(0);
  await expect(enquiry.getByText("Private viewings by appointment; we send the address when we confirm.")).toBeVisible();
  await expect(enquiry.getByRole("link", { name: "Read the FAQ" })).toHaveAttribute("href", /\/faq\/?$/);
});

test("the enquiry section offers the house email instead of a form", async ({ page }) => {
  await page.goto("/contact#enquiry");
  const enquiry = page.locator("#enquiry");
  await expect(enquiry.getByRole("link", { name: "astitva.india23@gmail.com" })).toHaveAttribute("href", "mailto:astitva.india23@gmail.com");
  await expect(page.locator("form[aria-label='Send a message to the house']")).toHaveCount(0);
});

test("Contact Us is the active section in the header", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop nav only");
  await page.goto("/contact");
  const nav = page.getByRole("banner").getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("button", { name: "Contact Us", exact: true })).toHaveAttribute("data-active", "");
});

test("390 px layout has no horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/contact");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});

test("passes axe (WCAG 2.2 AA)", async ({ page }) => {
  await page.goto("/contact");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(results.violations, results.violations.map((v) => v.id).join(", ")).toEqual([]);
});
