import { expect, test } from "@playwright/test";

/**
 * Home (RESTRUCTURE_PLAN §4): hero (one piece, the H1, two buttons) → the house → featured pieces →
 * 3D Viewing Room band → crafts → how a piece is made → verify → journal → contact band.
 */

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" }]);
});

test.describe("Home", () => {
  test("one H1, the sections in order, no DEMO pills, no 3D libraries", async ({ page }) => {
    const scripts: string[] = [];
    page.on("request", (r) => {
      if (r.resourceType() === "script") scripts.push(r.url());
    });
    await page.goto("/");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Identity, made by hand.");

    const main = page.getByRole("main");
    const sections = [
      "Identity, made by hand.",
      "Every craft has its own identity.",
      "Featured pieces",
      "Sit with the pieces in lamp-light.",
      "The crafts of the house",
      "How a piece is made",
      "Own a piece? Verify it.",
      "From the journal",
      "Speak with the house",
    ];
    let lastTop = -Infinity;
    for (const name of sections) {
      const region = main.getByRole("region", { name, exact: true });
      await expect(region, name).toHaveCount(1);
      const top = await region.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
      expect(top, `${name} follows the previous section`).toBeGreaterThan(lastTop);
      lastTop = top;
    }

    await expect(page.locator("[data-demo-badge]")).toHaveCount(0);
    await expect(main.getByText("Demonstration render").first()).toBeAttached();
    expect(scripts.some((u) => /three|model-viewer|framer|motion\.dev/i.test(u))).toBe(false);
  });

  test("hero has two buttons: See the pieces and Explore the crafts", async ({ page }) => {
    await page.goto("/");
    const hero = page.getByRole("region", { name: "Identity, made by hand." });
    await expect(hero.getByRole("link", { name: "See the pieces" })).toHaveAttribute("href", /\/collections$/);
    await expect(hero.getByRole("link", { name: "Explore the crafts" })).toHaveAttribute("href", /\/crafts$/);
    await hero.getByRole("link", { name: "See the pieces" }).click();
    await expect(page).toHaveURL(/\/collections$/);
  });

  test("the house links to About Us; featured pieces show four cards", async ({ page }) => {
    await page.goto("/");
    const house = page.getByRole("region", { name: "Every craft has its own identity." });
    await expect(house.getByRole("link", { name: "About Us" })).toHaveAttribute("href", /\/about$/);

    const featured = page.getByRole("region", { name: "Featured pieces" });
    await expect(featured.getByRole("article")).toHaveCount(4);
    await expect(featured.getByRole("link", { name: "View all" })).toHaveAttribute("href", /\/collections$/);
  });

  test("3D Viewing Room band enters the room or opens the list", async ({ page }) => {
    await page.goto("/");
    const room = page.getByRole("region", { name: "Sit with the pieces in lamp-light." });
    await expect(room.getByRole("link", { name: "View as list" })).toHaveAttribute("href", /\/viewing-room#room-sheet$/);
    await room.getByRole("link", { name: "Enter the 3D Viewing Room" }).click();
    await expect(page).toHaveURL(/\/viewing-room$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("The Viewing Room");
  });

  test("crafts band shows six tiles and links to All crafts", async ({ page }) => {
    await page.goto("/");
    const crafts = page.getByRole("region", { name: "The crafts of the house" });
    await expect(crafts.getByRole("article")).toHaveCount(6);
    await expect(crafts.getByRole("link", { name: "All crafts" })).toHaveAttribute("href", /\/crafts$/);
    await expect(crafts.getByRole("article").first().getByRole("link")).toHaveAttribute("href", /\/crafts\/[^/]+$/);
  });

  test("how a piece is made shows four steps", async ({ page }) => {
    await page.goto("/");
    const making = page.getByRole("region", { name: "How a piece is made" });
    await expect(making.getByRole("heading", { level: 3 })).toHaveCount(4);
    await expect(making.getByRole("link", { name: "Bespoke commissions" })).toHaveAttribute("href", /\/bespoke$/);
  });

  test("contact band offers appointment, email and WhatsApp", async ({ page }) => {
    await page.goto("/");
    const contact = page.getByRole("region", { name: "Speak with the house" });
    for (const label of ["Appointment", "Email", "WhatsApp"]) {
      await expect(contact.getByText(label, { exact: true })).toBeVisible();
    }
    await expect(contact.getByRole("link", { name: "Request an appointment" })).toHaveAttribute("href", /\/contact#enquiry$/);
    await expect(contact.getByRole("link", { name: "Contact Us" })).toHaveAttribute("href", /\/contact$/);
  });

  test("verify field submits to /verify/[code]", async ({ page }) => {
    await page.goto("/");
    const field = page.getByRole("region", { name: "Own a piece? Verify it." }).getByLabel("Certificate code");
    await field.fill("dem0-2026-0001-h");
    await field.press("Enter");
    await expect(page).toHaveURL(/\/verify\/DEM0-2026-0001-H$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/DEMO: not a real certificate/);
  });

  test("390 px: no horizontal scroll and the room band is reachable", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
    const cta = page.getByRole("link", { name: "Enter the 3D Viewing Room" });
    await cta.scrollIntoViewIfNeeded();
    await expect(cta).toBeVisible();
  });
});
