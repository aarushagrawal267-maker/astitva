import { expect, test } from "@playwright/test";

// Public shell (RESTRUCTURE_PLAN §1–§3): landmarks, the one preview line, the footer columns, the skip
// link and the 404. Consent is pre-set so the panel never overlaps controls. The header navigation and
// its menus are covered in e2e/navigation/navigation.spec.ts.
test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" }]);
});

const PREVIEW_NOTICE = "Preview site · pieces marked Demonstration are illustrations; prices are provisional";
/** The quieter footer line; the founder's own pieces are real, so it no longer says "demonstration content". */
const PREVIEW_SHORT = "Preview site · some pieces are demonstrations; prices are provisional";

test("home renders with one H1, landmarks and the single preview line", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Identity, made by hand.");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();
  await expect(page.getByRole("link", { name: "Astitva, home" }).first()).toHaveAttribute("href", /\/$/);
  // One site-wide notice under the header; no per-item DEMO pills (§2).
  await expect(page.getByRole("complementary", { name: "Preview notice" }).filter({ hasText: PREVIEW_NOTICE })).toHaveCount(1);
  await expect(page.getByText("Preview environment")).toHaveCount(0);
  await expect(page.locator("[data-demo-badge]")).toHaveCount(0);
});

test("the preview line sits under the header on every kind of page", async ({ page }) => {
  for (const route of ["/collections", "/crafts", "/artisans", "/about", "/contact", "/journal", "/verify"]) {
    await page.goto(route);
    await expect(page.getByRole("complementary", { name: "Preview notice" }).filter({ hasText: PREVIEW_NOTICE }), route).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 }), route).toHaveCount(1);
  }
});

test("footer has the four columns, ship-to and the quiet preview line", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  const columns = footer.getByRole("navigation", { name: "Site" });
  for (const heading of ["Shop", "About Us", "Client care", "Legal"]) {
    await expect(columns.getByRole("heading", { level: 2, name: heading, exact: true })).toBeVisible();
  }
  await expect(columns.getByRole("link", { name: "Our story" })).toHaveAttribute("href", /\/about\/?$/);
  await expect(columns.getByRole("link", { name: "Contact Us" })).toHaveAttribute("href", /\/contact\/?$/);
  await expect(footer.getByRole("heading", { name: "Shipping and currency" })).toBeVisible();
  await expect(footer.getByText(PREVIEW_SHORT, { exact: true })).toBeVisible();
});

test("skip link is the first stop and moves focus to main", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
});

test("unknown URL renders the 404 with status 404", async ({ page }) => {
  const response = await page.goto("/this-page-does-not-exist-shell");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nothing stands here now.");
  await expect(page.getByRole("search")).toBeVisible();
  // Ways forward are a "Begin again" section of cards (all pieces, crafts, verify, contact).
  const ways = page.getByRole("region", { name: "Ways into the house" });
  await expect(ways.getByRole("link", { name: "Verify a piece" })).toHaveAttribute("href", /\/verify\/?$/);
  await expect(ways.getByRole("link", { name: "See all pieces" })).toHaveAttribute("href", /\/collections\/all\/?$/);
});
