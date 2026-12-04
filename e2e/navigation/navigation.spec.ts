import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * Header navigation (RESTRUCTURE_PLAN §1): Home · Collection · Crafts · Makers · 3D Viewing Room ·
 * About Us · Contact Us. Dropdowns are simple text lists (no images, no DEMO pills). Mobile shows
 * wordmark + Search + Bag + Menu, and a full-height sheet with the same seven items.
 */

const PRIMARY = ["Home", "Collection", "Crafts", "Makers", "3D Viewing Room", "About Us", "Contact Us"];

const ABOUT_LINKS: [string, RegExp][] = [
  ["Our story", /\/about$/],
  ["How we work", /\/house\/model$/],
  ["Maker Charter", /\/house\/charter$/],
  ["Authenticity", /\/authenticity$/],
  ["Impact", /\/impact$/],
  ["Journal", /\/journal$/],
];

const CONTACT_LINKS: [string, RegExp][] = [
  ["Contact", /\/contact$/],
  ["Bespoke commissions", /\/bespoke$/],
  ["Gifting", /\/gifting$/],
  ["Trade & interiors", /\/trade$/],
  ["Verify a piece", /\/verify$/],
];

/** Pre-set consent so the panel never overlaps the header or the sheet. */
async function presetConsent(page: Page, baseURL: string | undefined) {
  await page.context().addCookies([{ name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" }]);
}

/** Top-level entries of a primary nav, in document order (closed dropdown lists are hidden, so excluded). */
function topLevel(nav: Locator): Locator {
  return nav.getByRole("link").or(nav.getByRole("button"));
}

/** Opens a desktop dropdown from the keyboard (no hover-intent timers involved). */
async function openMenu(nav: Locator, name: string): Promise<{ trigger: Locator; list: Locator }> {
  const trigger = nav.getByRole("button", { name, exact: true });
  await trigger.focus();
  await trigger.press("Enter");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  const list = nav.getByRole("list", { name, exact: true });
  await expect(list).toBeVisible();
  return { trigger, list };
}

test.describe("desktop header", () => {
  test.beforeEach(async ({ page, baseURL, isMobile }) => {
    test.skip(isMobile, "desktop nav only");
    await presetConsent(page, baseURL);
  });

  test("primary navigation lists the seven items in order", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("banner").getByRole("navigation", { name: "Main" });
    await expect(topLevel(nav)).toHaveText(PRIMARY);
    await expect(nav.getByRole("link", { name: "Home", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("link", { name: "Makers", exact: true })).toHaveAttribute("href", /\/artisans$/);
    await expect(nav.getByRole("link", { name: "3D Viewing Room", exact: true })).toHaveAttribute("href", /\/viewing-room$/);
    for (const menu of ["Collection", "Crafts", "About Us", "Contact Us"]) {
      await expect(nav.getByRole("button", { name: menu, exact: true })).toHaveAttribute("aria-expanded", "false");
    }
    // Utilities on the right: Search · Account · Bag (n). The Menu button is mobile only.
    const banner = page.getByRole("banner");
    await expect(banner.getByRole("button", { name: "Search", exact: true })).toBeVisible();
    await expect(banner.getByRole("button", { name: "Account", exact: true })).toBeVisible();
    await expect(banner.getByRole("button", { name: /^Bag, \d+ pieces?$/ })).toBeVisible();
    await expect(banner.getByRole("button", { name: "Menu", exact: true })).toBeHidden();
  });

  test("Collection dropdown: All pieces, then each collection; no images or pills", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("banner").getByRole("navigation", { name: "Main" });
    const { list } = await openMenu(nav, "Collection");
    const links = list.getByRole("link");
    await expect(links.first()).toHaveText("All pieces");
    await expect(links.first()).toHaveAttribute("href", /\/collections$/);
    expect(await links.count()).toBeGreaterThan(1);
    await expect(links.nth(1)).toHaveAttribute("href", /\/collections\/[^/]+$/);
    await expect(list.locator("img")).toHaveCount(0);
    await expect(list.locator("[data-demo-badge]")).toHaveCount(0);
  });

  test("Crafts dropdown: each craft with its region, then All crafts", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("banner").getByRole("navigation", { name: "Main" });
    const { list } = await openMenu(nav, "Crafts");
    const links = list.getByRole("link");
    expect(await links.count()).toBeGreaterThan(1);
    await expect(links.first()).toHaveAttribute("href", /\/crafts\/[^/]+$/);
    await expect(list.getByRole("link", { name: "Dhokra" })).toContainText("Bastar");
    await expect(links.last()).toHaveText("All crafts");
    await expect(links.last()).toHaveAttribute("href", /\/crafts$/);
    await expect(list.locator("img")).toHaveCount(0);
    await expect(list.locator("[data-demo-badge]")).toHaveCount(0);
  });

  test("About Us and Contact Us dropdowns hold the agreed links", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("banner").getByRole("navigation", { name: "Main" });
    const about = await openMenu(nav, "About Us");
    await expect(about.list.getByRole("link")).toHaveText(ABOUT_LINKS.map(([label]) => label));
    for (const [label, href] of ABOUT_LINKS) {
      await expect(about.list.getByRole("link", { name: label, exact: true })).toHaveAttribute("href", href);
    }
    await page.keyboard.press("Escape");
    await expect(about.trigger).toHaveAttribute("aria-expanded", "false");

    const contact = await openMenu(nav, "Contact Us");
    await expect(contact.list.getByRole("link")).toHaveText(CONTACT_LINKS.map(([label]) => label));
    for (const [label, href] of CONTACT_LINKS) {
      await expect(contact.list.getByRole("link", { name: label, exact: true })).toHaveAttribute("href", href);
    }
  });

  test("dropdown works by keyboard and closes on Escape", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("banner").getByRole("navigation", { name: "Main" });
    const trigger = nav.getByRole("button", { name: "About Us", exact: true });
    await trigger.focus();
    await page.keyboard.press("ArrowDown");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(nav.getByRole("link", { name: "Our story", exact: true })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(nav.getByRole("link", { name: "How we work", exact: true })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
    // ArrowRight moves between top-level items.
    await page.keyboard.press("ArrowRight");
    await expect(nav.getByRole("button", { name: "Contact Us", exact: true })).toBeFocused();
  });

  test("a dropdown link navigates and the active section is marked", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("banner").getByRole("navigation", { name: "Main" });
    const { list } = await openMenu(nav, "Contact Us");
    await list.getByRole("link", { name: "Contact", exact: true }).click();
    await expect(page).toHaveURL(/\/contact$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Contact Us");
    const contact = nav.getByRole("button", { name: "Contact Us", exact: true });
    await expect(contact).toHaveAttribute("aria-expanded", "false");
    await expect(contact).toHaveAttribute("data-active", "");
    await expect(nav.getByRole("link", { name: "Home", exact: true })).not.toHaveAttribute("aria-current", "page");
  });

  test("Makers and 3D Viewing Room are plain links with an active state", async ({ page }) => {
    await page.goto("/artisans");
    const nav = page.getByRole("banner").getByRole("navigation", { name: "Main" });
    const makers = nav.getByRole("link", { name: "Makers", exact: true });
    await expect(makers).toHaveAttribute("aria-current", "page");
    await expect(makers).toHaveAttribute("data-active", "");

    await nav.getByRole("link", { name: "3D Viewing Room", exact: true }).click();
    await expect(page).toHaveURL(/\/viewing-room$/);
    await expect(nav.getByRole("link", { name: "3D Viewing Room", exact: true })).toHaveAttribute("aria-current", "page");
  });
});

test.describe("mobile header", () => {
  test.beforeEach(async ({ page, baseURL, isMobile }) => {
    test.skip(!isMobile, "mobile header only");
    await presetConsent(page, baseURL);
  });

  test("header shows wordmark, Search, Bag and Menu; the desktop row is hidden", async ({ page }) => {
    await page.goto("/");
    const banner = page.getByRole("banner");
    await expect(banner.getByRole("link", { name: "Astitva, home" })).toBeVisible();
    await expect(banner.getByRole("button", { name: "Search", exact: true })).toBeVisible();
    await expect(banner.getByRole("button", { name: /^Bag, \d+ pieces?$/ })).toBeVisible();
    await expect(banner.getByRole("button", { name: "Menu", exact: true })).toBeVisible();
    await expect(banner.getByRole("navigation", { name: "Main" })).toBeHidden();
  });

  test("menu sheet lists the seven items, expands About Us, traps focus and closes on Escape", async ({ page }) => {
    await page.goto("/");
    const trigger = page.getByRole("button", { name: "Menu", exact: true });
    await trigger.click();
    const sheet = page.getByRole("dialog", { name: "Menu" });
    await expect(sheet).toBeVisible();
    const nav = sheet.getByRole("navigation", { name: "Main" });
    await expect(topLevel(nav)).toHaveText(PRIMARY);
    await expect(nav.getByRole("button", { name: "About Us", exact: true })).toHaveAttribute("aria-expanded", "false");
    await expect(nav.getByRole("button", { name: "Contact Us", exact: true })).toHaveAttribute("aria-expanded", "false");
    // Then Account and Verify a piece, and the quiet preview line.
    await expect(sheet.getByRole("link", { name: "Account", exact: true })).toHaveAttribute("href", /\/account$/);
    await expect(sheet.getByRole("link", { name: "Verify a piece", exact: true })).toHaveAttribute("href", /\/verify$/);
    await expect(sheet.getByText("Preview — demonstration content")).toBeVisible();

    for (let i = 0; i < 20; i++) {
      await page.keyboard.press("Tab");
      expect(await sheet.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }

    const about = nav.getByRole("button", { name: "About Us", exact: true });
    await about.click();
    await expect(about).toHaveAttribute("aria-expanded", "true");
    for (const [label, href] of ABOUT_LINKS) {
      await expect(nav.getByRole("link", { name: label, exact: true })).toHaveAttribute("href", href);
    }
    await about.click();
    await expect(nav.getByRole("link", { name: "Our story", exact: true })).toBeHidden();

    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("Contact Us expands, and a link navigates and closes the sheet", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: "Menu" });
    const nav = sheet.getByRole("navigation", { name: "Main" });
    await nav.getByRole("button", { name: "Contact Us", exact: true }).click();
    for (const [label, href] of CONTACT_LINKS) {
      await expect(nav.getByRole("link", { name: label, exact: true })).toHaveAttribute("href", href);
    }
    await nav.getByRole("link", { name: "Contact", exact: true }).click();
    await expect(page).toHaveURL(/\/contact$/);
    await expect(sheet).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Contact Us");
  });

  test("Makers opens the makers index", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    const sheet = page.getByRole("dialog", { name: "Menu" });
    await sheet.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Makers", exact: true }).click();
    await expect(page).toHaveURL(/\/artisans$/);
    await expect(sheet).toBeHidden();
  });
});

test.describe("header utilities", () => {
  test.beforeEach(async ({ page, baseURL }) => {
    await presetConsent(page, baseURL);
  });

  test("search overlay opens with / and finds content", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("/");
    const box = page.getByRole("searchbox", { name: "Search crafts, makers, pieces and journal" });
    await expect(box).toBeFocused();
    await box.fill("dhokra");
    const dialog = page.getByRole("dialog", { name: "Search the house" });
    await expect(dialog.getByRole("link", { name: /Dhokra/ }).first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(box).toBeHidden();
  });

  test("search button opens the same overlay", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("banner").getByRole("button", { name: "Search", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Search the house" })).toBeVisible();
    await expect(page.getByRole("searchbox", { name: "Search crafts, makers, pieces and journal" })).toBeFocused();
  });

  test("bag trigger opens the drawer", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("banner").getByRole("button", { name: /^Bag, \d+ pieces?$/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });
});

test("consent choice persists in localStorage", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Reject non-essential/i }).click();
  expect(await page.evaluate(() => localStorage.getItem("astitva_consent"))).toBe("v1.a0");
  await page.reload();
  await expect(page.getByRole("region", { name: "Cookies on this site" })).toHaveCount(0);
});
