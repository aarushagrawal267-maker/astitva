import { expect, test, type Page, type Route } from "@playwright/test";
import { waitForHydration } from "../support/hydration";

/**
 * Collaborations (founder changes 10 Dec, §7): heading and intro, three ARIA tabs (artisan or group,
 * buyer, organisation), each with its own form. Forms validate in the browser and send through
 * submitToHouse (form "collaboration"); FormSubmit is stubbed here so nothing leaves the test.
 */

const TABS = ["I am an artisan or group", "I am a buyer", "I represent an organisation"] as const;

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" }]);
});

/** Stubs FormSubmit and records each JSON body it receives. */
async function stubFormSubmit(page: Page, reply: { status: number; body: unknown } = { status: 200, body: { success: "true" } }) {
  const bodies: Record<string, string>[] = [];
  await page.route("https://formsubmit.co/**", async (route: Route) => {
    const data = route.request().postData() ?? "";
    try {
      bodies.push(JSON.parse(data) as Record<string, string>);
    } catch {
      bodies.push(Object.fromEntries(new URLSearchParams(data)));
    }
    await route.fulfill({ status: reply.status, contentType: "application/json", body: JSON.stringify(reply.body) });
  });
  return bodies;
}

test("one H1, the intro, and three tabs in order", async ({ page }) => {
  await page.goto("/collaborations");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Let's build something the world remembers.");
  await expect(
    page.getByText("Tell us who you are. Our team reviews every submission and replies within 5 working days."),
  ).toBeVisible();
  const tablist = page.getByRole("tablist");
  await expect(tablist.getByRole("tab")).toHaveText([...TABS]);
  await expect(tablist.getByRole("tab", { name: TABS[0] })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel")).toHaveCount(1);
  await expect(page.getByRole("tabpanel").getByRole("button", { name: "Register to collaborate" })).toBeVisible();
});

test("tabs follow the ARIA pattern: roving tabindex, arrows, Home and End", async ({ page }) => {
  await page.goto("/collaborations");
  const tabs = page.getByRole("tablist").getByRole("tab");
  const first = tabs.nth(0);
  await expect(first).toHaveAttribute("tabindex", "0");
  await expect(tabs.nth(1)).toHaveAttribute("tabindex", "-1");
  const panelId = await first.getAttribute("aria-controls");
  await expect(page.locator(`[id="${panelId}"]`)).toHaveAttribute("role", "tabpanel");

  await first.focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(1)).toBeFocused();
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel").getByRole("button", { name: "Send buyer enquiry" })).toBeVisible();

  await page.keyboard.press("End");
  await expect(tabs.nth(2)).toBeFocused();
  await expect(page.getByRole("tabpanel").getByRole("button", { name: "Send proposal" })).toBeVisible();

  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(0)).toBeFocused();
  await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");

  await page.keyboard.press("ArrowLeft");
  await expect(tabs.nth(2)).toBeFocused();
  await page.keyboard.press("Home");
  await expect(tabs.nth(0)).toBeFocused();
});

test("each tab has the agreed fields", async ({ page }) => {
  await page.goto("/collaborations");
  const panel = page.getByRole("tabpanel");
  for (const label of [
    "Full name or group name",
    "Craft or art form",
    "Village, district, state",
    "Years of practice or number of artisans",
    "Monthly production capacity",
    "Phone or WhatsApp",
    "Email",
    "About your work and your goals",
  ]) {
    await expect(panel.getByLabel(label)).toBeVisible();
  }
  // Optional fields say so in their label.
  for (const label of ["You are filling this in as (optional)", "Language for our call (optional)", "Email (optional)"]) {
    await expect(panel.getByLabel(label, { exact: true })).toBeVisible();
  }
  await expect(panel.getByText(/After you send this, please share photographs of your work on/)).toBeVisible();
  await expect(panel.getByRole("link", { name: "WhatsApp +91 74898 32460" })).toHaveAttribute("href", "https://wa.me/917489832460");
  await expect(panel.getByRole("link", { name: "Read the Maker Charter" })).toHaveAttribute("href", /\/house\/charter\/?$/);

  await page.getByRole("tab", { name: TABS[1] }).click();
  for (const label of ["Full name", "Company (optional)", "Country", "Phone or WhatsApp", "Email", "What you are looking for"]) {
    await expect(page.getByRole("tabpanel").getByLabel(label, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole("tabpanel").getByRole("link", { name: "Browse Collections" })).toHaveAttribute("href", /\/collections\/?$/);

  await page.getByRole("tab", { name: TABS[2] }).click();
  const org = page.getByRole("tabpanel");
  for (const label of ["Organisation name", "Your name and role", "Type", "Country", "Phone", "Email", "How you would like to work together"]) {
    await expect(org.getByLabel(label, { exact: true })).toBeVisible();
  }
  await expect(org.getByLabel("Type", { exact: true }).locator("option")).toHaveText([
    "Choose one",
    "NGO",
    "Government",
    "Corporate",
    "Institution",
    "Other",
  ]);
});

test("an empty form shows errors and sends nothing", async ({ page }) => {
  const bodies = await stubFormSubmit(page);
  await page.goto("/collaborations");
  const form = page.getByRole("form", { name: "Register to collaborate" });
  await form.getByRole("button", { name: "Register to collaborate" }).click();
  await expect(form.getByText(/Check (\d+ answers|one answer) below/)).toBeVisible();
  await expect(form.getByLabel("Full name or group name")).toHaveAttribute("aria-invalid", "true");
  await expect(form.getByText("Enter a phone or WhatsApp number.").first()).toBeVisible();
  await expect(form.getByText("Tell us about your work and your goals.").first()).toBeVisible();
  await form.getByLabel("Full name or group name").fill("Meera Das");
  await form.getByLabel("Phone or WhatsApp").fill("abc");
  await form.getByRole("button", { name: "Register to collaborate" }).click();
  await expect(form.getByText("Enter a phone number with country code, for example +91 98200 00000.").first()).toBeVisible();
  expect(bodies).toHaveLength(0);
});

test("buyer enquiry: Sending…, then thanks; the email has the subject, label keys and reply-to", async ({ page }) => {
  const bodies = await stubFormSubmit(page);
  await page.goto("/collaborations");
  await page.getByRole("tab", { name: TABS[1] }).click();
  const form = page.getByRole("form", { name: "Send buyer enquiry" });
  await form.getByLabel("Full name").fill("Asha Rao");
  await form.getByLabel("Country").fill("United Kingdom");
  await form.getByLabel("Phone or WhatsApp").fill("+44 20 7946 0000");
  await form.getByLabel("Email").fill("asha@example.com");
  await form.getByLabel("What you are looking for").fill("Home décor, 40 pieces, by March.");
  await form.getByRole("button", { name: "Send buyer enquiry" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Thank you, Asha Rao — your message has reached the house." })).toBeVisible();
  await expect(page.getByText("We reply within two working days.", { exact: false })).toBeVisible();

  expect(bodies).toHaveLength(1);
  const body = bodies[0] ?? {};
  expect(body["_subject"]).toBe("ASTITVA website · Collaboration — Buyer — Asha Rao");
  expect(body["form"]).toBe("collaboration");
  expect(body["_replyto"]).toBe("asha@example.com");
  expect(body["Enquiry type"]).toBe("I am a buyer");
  expect(body["Full name"]).toBe("Asha Rao");
  expect(body["What you are looking for"]).toBe("Home décor, 40 pieces, by March.");
  expect(body["Company"]).toBeUndefined();
});

test("organisation proposal: a refused send shows the error and keeps the answers", async ({ page }) => {
  await stubFormSubmit(page, { status: 500, body: { success: "false" } });
  await page.goto("/collaborations");
  await page.getByRole("tab", { name: TABS[2] }).click();
  const form = page.getByRole("form", { name: "Send proposal" });
  await form.getByLabel("Organisation name").fill("Craft Trust");
  await form.getByLabel("Your name and role").fill("Ravi Menon, programme lead");
  await form.getByLabel("Type", { exact: true }).selectOption("NGO");
  await form.getByLabel("Country").fill("India");
  await form.getByLabel("Phone", { exact: true }).fill("+91 98200 00000");
  await form.getByLabel("Email").fill("ravi@example.org");
  await form.getByLabel("How you would like to work together").fill("Training and market access for two clusters.");
  await form.getByRole("button", { name: "Send proposal" }).click();
  await expect(form.getByTestId("collaboration-send-error")).toContainText("Your message was not sent.");
  await expect(form.getByLabel("Organisation name")).toHaveValue("Craft Trust");
});

test("a link can open a tab, and choosing a tab is kept in the address", async ({ page }) => {
  await page.goto("/collaborations?as=buyer");
  const tabs = page.getByRole("tablist").getByRole("tab");
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel").getByRole("button", { name: "Send buyer enquiry" })).toBeVisible();

  await tabs.nth(2).click();
  await expect(page).toHaveURL(/[?&]as=organisation\b/);

  await page.goto("/collaborations#organisation");
  await expect(tabs.nth(2)).toHaveAttribute("aria-selected", "true");

  await page.goto("/collaborations?as=nobody");
  await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");
});

test("phones: the three tabs stack full width without wrapping a label", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/collaborations");
  const tabs = page.getByRole("tablist").getByRole("tab");
  await expect(tabs).toHaveCount(3);
  // The tabs stream in a fallback copy first and are swapped for the final one; measure the hydrated tabs.
  for (const i of [0, 1, 2]) await waitForHydration(tabs.nth(i));
  const boxes = await Promise.all([0, 1, 2].map((i) => tabs.nth(i).boundingBox()));
  const [a, b, c] = boxes;
  expect(a && b && c).toBeTruthy();
  if (a && b && c) {
    expect(b.y).toBeGreaterThan(a.y);
    expect(c.y).toBeGreaterThan(b.y);
    expect(Math.abs(a.width - c.width)).toBeLessThan(2);
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});
