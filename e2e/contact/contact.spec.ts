import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/**
 * Contact Us (RESTRUCTURE_PLAN §4): PageHeader "Contact Us"; three channel cards; the enquiry form
 * (name, email, country, topic, message); studio address placeholder; response time; FAQ link.
 * FRONTEND-ONLY preview: the form validates in the browser and shows a success state; nothing is sent.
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
  await expect(channels.getByRole("link", { name: "Bespoke commissions" })).toHaveAttribute("href", /\/bespoke$/);
  await expect(channels.getByRole("link", { name: "Trade & interiors" })).toHaveAttribute("href", /\/trade$/);
  await expect(channels.getByRole("link", { name: "Gifting" })).toHaveAttribute("href", /\/gifting$/);
});

test("enquiry section: response time, studio address and the FAQ link", async ({ page }) => {
  await page.goto("/contact");
  const enquiry = page.getByRole("region", { name: "Write to us" });
  await expect(enquiry.getByText(/Within two working days/)).toBeVisible();
  await expect(enquiry.locator("address")).toContainText("[Studio name]");
  await expect(enquiry.getByText("Visits by appointment only.")).toBeVisible();
  await expect(enquiry.getByRole("link", { name: "Read the FAQ" })).toHaveAttribute("href", /\/faq$/);
});

test("a channel card jumps to the form", async ({ page }) => {
  await page.goto("/contact");
  await page.getByRole("link", { name: "Write to client care" }).click();
  await expect(page).toHaveURL(/\/contact#enquiry$/);
  await expect(page.getByRole("heading", { level: 2, name: "Write to us" })).toBeInViewport();
});

test("empty submit lists every missing answer", async ({ page }) => {
  await page.goto("/contact");
  const form = page.getByRole("form", { name: "Send a message to the house" });
  await form.getByRole("button", { name: "Send message" }).click();
  await expect(form.getByText("Check 5 answers below.")).toBeVisible();
  for (const message of [
    "Enter your name.",
    "Enter your email address.",
    "Choose your country.",
    "Choose what your message is about.",
    "Write at least 20 characters so we can reply properly.",
  ]) {
    await expect(form.getByRole("link", { name: message })).toBeVisible();
  }
  await expect(form.getByLabel("Name", { exact: true })).toHaveAttribute("aria-invalid", "true");
});

test("a short message and a malformed email are explained", async ({ page }) => {
  await page.goto("/contact");
  const form = page.getByRole("form", { name: "Send a message to the house" });
  await form.getByLabel("Name", { exact: true }).fill("Asha Rao");
  await form.getByLabel("Email", { exact: true }).fill("asha@");
  await form.getByLabel("Country", { exact: true }).selectOption("India");
  await form.getByLabel("Topic", { exact: true }).selectOption("Gifting");
  await form.getByLabel("Message", { exact: true }).fill("Too short");
  await form.getByRole("button", { name: "Send message" }).click();
  await expect(form.getByText("Check 2 answers below.")).toBeVisible();
  await expect(form.getByRole("link", { name: "Enter an email address in the form name@example.com." })).toBeVisible();
});

test("a valid message shows the preview success state with a reference", async ({ page }) => {
  await page.goto("/contact");
  const form = page.getByRole("form", { name: "Send a message to the house" });
  await expect(form.getByText("Preview — messages are not sent yet.")).toBeVisible();
  await form.getByLabel("Name", { exact: true }).fill("Asha Rao");
  await form.getByLabel("Email", { exact: true }).fill("asha@example.test");
  await form.getByLabel("Country", { exact: true }).selectOption("United Kingdom");
  await form.getByLabel("Topic", { exact: true }).selectOption("Appointment or private viewing");
  await form.getByLabel("Message", { exact: true }).fill("I would like to see the Dhokra pieces by video call next week.");
  await form.getByRole("button", { name: "Send message" }).click();

  const done = page.getByRole("status").filter({ hasText: "Your message is written down." });
  await expect(done).toBeVisible();
  await expect(done).toBeFocused();
  await expect(done.getByRole("heading", { name: "Thank you, Asha. Your message is written down." })).toBeVisible();
  await expect(done.getByText("Preview — messages are not sent yet")).toBeVisible();
  await expect(done.getByTestId("contact-reference")).toHaveText(/^CNT-\d{4}-\d{4}$/);

  await done.getByRole("button", { name: "Write another message" }).click();
  await expect(page.getByRole("form", { name: "Send a message to the house" })).toBeVisible();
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
