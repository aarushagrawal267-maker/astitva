import { expect, test } from "@playwright/test";

/**
 * Home (RESTRUCTURE_PLAN §4, CHANGES_DEC10): hero (the founder's Dhokra couple, the H1, two
 * buttons) → the house → shop by collection → pieces in the house now → 3D Viewing Room band → crafts →
 * how a commission works → verify → collaborations → journal → contact band. No Kansa Lota anywhere.
 * No founder photograph is captioned as a demonstration render.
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
      "Shop by collection",
      "Pieces in the house now",
      "Sit with the pieces in lamp-light.",
      "The crafts of the house",
      "How a commission works",
      "Own a piece? Verify it.",
      "Build with us",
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
    await expect(main).not.toContainText(/kansa|lota|bell metal/i);
    await expect(page.locator('[href*="bell-metal"], [src*="bell-metal"]')).toHaveCount(0);
    await expect(main.getByText("Demonstration render")).toHaveCount(0);
    expect(scripts.some((u) => /three|model-viewer|framer|motion\.dev/i.test(u))).toBe(false);
  });

  test("hero has two buttons: See the pieces and Browse by craft", async ({ page }) => {
    await page.goto("/");
    const hero = page.getByRole("region", { name: "Identity, made by hand." });
    await expect(hero.getByRole("link", { name: "See the pieces" })).toHaveAttribute("href", /\/collections\/?$/);
    await expect(hero.getByRole("link", { name: "Browse by craft" })).toHaveAttribute("href", /\/collections\/?#crafts$/);
    await hero.getByRole("link", { name: "See the pieces" }).click();
    await expect(page).toHaveURL(/\/collections\/?$/);
  });

  test("the hero shows the founder's Dhokra couple, without a demonstration line", async ({ page }) => {
    await page.goto("/");
    const plate = page.getByRole("region", { name: "Identity, made by hand." }).locator('[data-piece="dhokra-tribal-couple"]');
    await expect(plate.locator("img")).toHaveAttribute("src", /\/products\/dhokra-tribal-couple\/hero\.webp$/);
    await expect(plate).not.toContainText("Demonstration render");
  });

  test("the house links to About Us; shop by collection shows the four collections", async ({ page }) => {
    await page.goto("/");
    const house = page.getByRole("region", { name: "Every craft has its own identity." });
    await expect(house.getByRole("link", { name: "About Us" })).toHaveAttribute("href", /\/about\/?$/);
    await expect(house).not.toContainText(/master you can name/i);

    const shop = page.getByRole("region", { name: "Shop by collection" });
    await expect(shop.getByRole("article")).toHaveCount(4);
    for (const [name, slug] of [
      ["Home Décor", "home-decor"],
      ["Artisan Art", "artisan-art"],
      ["Luxury Gifting", "luxury-gifting"],
      ["Limited Edition", "limited-edition"],
    ] as const) {
      await expect(shop.getByRole("link", { name, exact: true })).toHaveAttribute("href", new RegExp(`/collections/${slug}/?$`));
    }
    // One source with /collections: the tiles show the founder's photographs.
    const srcs = await shop.locator("img").evaluateAll((els) => els.map((el) => el.getAttribute("src") ?? ""));
    expect(srcs.every((src) => /\/products\/[^/]+\/hero\.webp$/.test(src))).toBe(true);
  });

  test("pieces in the house now open with the founder's four pieces", async ({ page }) => {
    await page.goto("/");
    const featured = page.getByRole("region", { name: "Pieces in the house now" });
    const cards = featured.getByRole("article");
    await expect(cards).toHaveCount(8);
    const slugs = await cards.evaluateAll((els) => els.map((el) => el.getAttribute("data-piece")));
    expect(slugs.slice(0, 4)).toEqual(["dhokra-tribal-couple", "saraswati-wood-carving", "terracotta-lotus-tile", "standing-bronze-figure"]);
    await expect(featured.getByRole("link", { name: "View all" })).toHaveAttribute("href", /\/collections\/all\/?$/);
  });

  test("3D Viewing Room band enters the room or opens the list", async ({ page }) => {
    await page.goto("/");
    const room = page.getByRole("region", { name: "Sit with the pieces in lamp-light." });
    // A founder piece: its 3D-impression poster (labelled) or its photograph; never a "Demonstration render".
    const plate = room.locator("[data-piece]");
    await expect(plate.locator("img")).toHaveAttribute("src", /\/products\/[^/]+\/(hero|poster)\.webp$/);
    await expect(plate).not.toContainText("Demonstration render");
    if ((await plate.getAttribute("data-impression")) !== null) {
      await expect(plate).toContainText("3D impression from photograph — not a scan of the piece");
    }
    await expect(room.getByRole("link", { name: "View as list" })).toHaveAttribute("href", /\/viewing-room\/?#room-sheet$/);
    await room.getByRole("link", { name: "Enter the 3D Viewing Room" }).click();
    await expect(page).toHaveURL(/\/viewing-room\/?$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("The Viewing Room");
  });

  test("crafts band shows six distinct thumbnails and links to Browse by craft in Collections", async ({ page }) => {
    await page.goto("/");
    const crafts = page.getByRole("region", { name: "The crafts of the house" });
    await expect(crafts.getByRole("article")).toHaveCount(6);
    await expect(crafts.getByRole("link", { name: "Browse by craft" })).toHaveAttribute("href", /\/collections\/?#crafts$/);
    await expect(crafts.getByRole("article").first().getByRole("link")).toHaveAttribute("href", /\/crafts\/[^/]+\/?$/);
    const srcs = await crafts.locator("img").evaluateAll((els) => els.map((el) => el.getAttribute("src")));
    expect(new Set(srcs).size, "no craft image repeats").toBe(srcs.length);
  });

  test("how a commission works shows four steps", async ({ page }) => {
    await page.goto("/");
    const making = page.getByRole("region", { name: "How a commission works" });
    await expect(making.getByRole("heading", { level: 3 })).toHaveCount(4);
    await expect(making.getByRole("link", { name: "Bespoke commissions" })).toHaveAttribute("href", /\/bespoke\/?$/);
  });

  test("collaborations band links to /collaborations", async ({ page }) => {
    await page.goto("/");
    const band = page.getByRole("region", { name: "Build with us" });
    await expect(band.getByRole("link", { name: "Collaborate with us" })).toHaveAttribute("href", /\/collaborations\/?$/);
  });

  test("contact band offers appointment, email and WhatsApp", async ({ page }) => {
    await page.goto("/");
    const contact = page.getByRole("region", { name: "Speak with the house" });
    for (const label of ["Appointment", "Email", "WhatsApp"]) {
      await expect(contact.getByText(label, { exact: true })).toBeVisible();
    }
    await expect(contact.getByRole("link", { name: "Request an appointment" })).toHaveAttribute("href", /\/contact\/?#enquiry$/);
    await expect(contact.getByRole("link", { name: "Message on WhatsApp" })).toHaveAttribute("href", "https://wa.me/917489832460");
    await expect(contact).toContainText("7489 832 460");
  });

  test("verify field submits to /verify/[code]", async ({ page }) => {
    await page.goto("/");
    const field = page.getByRole("region", { name: "Own a piece? Verify it." }).getByLabel("Certificate code");
    await field.fill("dem0-2026-0003-d");
    await field.press("Enter");
    await expect(page).toHaveURL(/\/verify\/DEM0-2026-0003-D\/?$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/DEMO: not a real certificate/);
  });

  test("390 × 664: the H1 and the first hero button are in the first screen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await page.goto("/");
    const hero = page.getByRole("region", { name: "Identity, made by hand." });
    for (const el of [page.getByRole("heading", { level: 1 }), hero.getByRole("link", { name: "See the pieces" })]) {
      const box = await el.boundingBox();
      expect(box, "visible").not.toBeNull();
      expect(box!.y + box!.height).toBeLessThanOrEqual(664);
    }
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
