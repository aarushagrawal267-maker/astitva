import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/**
 * About Us (RESTRUCTURE_PLAN §4, new): PageHeader; the brand story (tagline, idea, philosophy,
 * promise); "What makes a piece ASTITVA" (Signed · Numbered · Traceable · Fairly paid); links to How
 * we work, Maker Charter, Authenticity, Impact and Journal. /house renders the same page.
 */

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" }]);
});

test("page header: label, one H1 and a standfirst; no breadcrumb on a top-level page", async ({ page }) => {
  await page.goto("/about");
  await expect(page).toHaveTitle(/About Us/);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Every craft has its own identity.");
  const main = page.getByRole("main");
  await expect(main.getByText("ASTITVA keeps the record of Indian handcraft", { exact: false }).first()).toBeVisible();
  // No promise of a named master the founder's own pieces cannot yet keep.
  await expect(main).not.toContainText(/named (Indian )?master|master you can name/i);
  await expect(main.getByRole("navigation", { name: "Breadcrumb" })).toHaveCount(0);
});

test("brand story: tagline, the idea, philosophy and what ASTITVA is not", async ({ page }) => {
  await page.goto("/about");
  const main = page.getByRole("main");
  await expect(main.getByText("हर हुनर का अपना अस्तित्व")).toBeVisible();
  await expect(main.getByText("Har Hunar Ka Apna Astitva")).toBeVisible();
  for (const h2 of ["The idea", "What we hold to.", "What makes a piece ASTITVA", "What ASTITVA is not", "More about the house"]) {
    await expect(main.getByRole("heading", { level: 2, name: h2, exact: true })).toBeVisible();
  }
  await expect(main.getByText("If the maker is not known, recorded and fairly paid, it is not an ASTITVA piece.")).toBeVisible();
  // The belief is not set beside the Saraswati, a house-workshop piece whose maker is not yet named.
  await expect(main.locator('[src*="saraswati"]')).toHaveCount(0);
  await expect(main.getByRole("link", { name: "Enter the 3D Viewing Room" })).toHaveAttribute("href", /\/viewing-room\/?$/);
});

test("the promise: Signed, Numbered, Traceable, Fairly paid", async ({ page }) => {
  await page.goto("/about");
  const main = page.getByRole("main");
  for (const word of ["Signed", "Numbered", "Traceable", "Fairly paid"]) {
    await expect(main.getByRole("heading", { level: 3, name: word, exact: true })).toBeVisible();
  }
  await expect(main.getByRole("link", { name: "Verify a piece" })).toHaveAttribute("href", /\/verify\/?$/);
});

test("links on to How we work, Maker Charter, Authenticity, Impact and Journal", async ({ page }) => {
  await page.goto("/about");
  const further = page.getByRole("list", { name: "More about the house" });
  const links: [string, RegExp][] = [
    ["How we work", /\/house\/model\/?$/],
    ["Read the Charter", /\/house\/charter\/?$/],
    ["How it works", /\/authenticity\/?$/],
    ["See the method", /\/impact\/?$/],
  ];
  for (const [name, href] of links) {
    await expect(further.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
  }
  await expect(page.getByRole("main").getByRole("link", { name: "Read the Journal" })).toHaveAttribute("href", /\/journal\/?$/);

  await further.getByRole("link", { name: "Read the Charter", exact: true }).click();
  await expect(page).toHaveURL(/\/house\/charter\/?$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("main").getByRole("link", { name: "Register to collaborate" })).toHaveAttribute("href", /\/collaborations\/?\?as=artisan$/);
});

test("/house renders the same page and points to /about", async ({ page }) => {
  const res = await page.goto("/house");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Every craft has its own identity.");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/about\/?$/);
});

test("About Us is the active section in the header", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop nav only");
  await page.goto("/about");
  const nav = page.getByRole("banner").getByRole("navigation", { name: "Main" });
  const about = nav.getByRole("button", { name: "About Us", exact: true });
  await expect(about).toHaveAttribute("data-active", "");
  await about.focus();
  await about.press("Enter");
  await expect(nav.getByRole("link", { name: "Our story", exact: true })).toHaveAttribute("aria-current", "page");
});

test("390 px layout has no horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/about");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});

test("passes axe (WCAG 2.2 AA)", async ({ page }) => {
  await page.goto("/about");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(results.violations, results.violations.map((v) => v.id).join(", ")).toEqual([]);
});
