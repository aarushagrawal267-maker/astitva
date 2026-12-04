import { expect, test } from "@playwright/test";

// Public shell (§4.1.1, §4.3, §4.9, §4.12). Consent is pre-set so the panel never overlaps controls.
test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" }]);
});

test("home renders with one H1, landmarks and the promise", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Identity, made by hand.");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();
  for (const word of ["Signed", "Numbered", "Traceable", "Fairly paid"]) {
    await expect(page.getByRole("main").getByText(word, { exact: true })).toBeVisible();
  }
});

test("skip link is the first stop and moves focus to main", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();
});

test("mobile menu opens, traps focus, drills in and closes on Escape", async ({ page, isMobile }) => {
  test.skip(!isMobile, "mobile header only");
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "Menu", exact: true });
  await trigger.click();
  const sheet = page.getByRole("dialog", { name: "Menu" });
  await expect(sheet).toBeVisible();
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    expect(await sheet.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await sheet.getByRole("button", { name: "The House" }).click();
  await expect(sheet.getByRole("heading", { name: "The House", level: 2 })).toBeFocused();
  await sheet.getByRole("button", { name: "All menus" }).click();
  await expect(sheet.getByRole("button", { name: "The House" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("desktop menu opens by keyboard and closes on Escape", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop nav only");
  await page.goto("/");
  const trigger = page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "The House" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("link", { name: /Verify a piece/ }).first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toBeFocused();
});

test("unknown URL renders the 404 with status 404", async ({ page }) => {
  const response = await page.goto("/this-page-does-not-exist-shell");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nothing stands here now.");
  await expect(page.getByRole("search")).toBeVisible();
  await expect(page.getByRole("link", { name: "Verify a piece" }).first()).toBeVisible();
});
