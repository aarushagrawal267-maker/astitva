import { expect, test, type Page } from "@playwright/test";

/**
 * 3D Viewing Room (RESTRUCTURE_PLAN §4): a full-screen lamp-lit threshold with "Enter the room" and
 * "View as list"; the room itself; the list view (the room sheet), complete without JavaScript. The
 * founder's four pieces stand in the room as 3D impressions built from one photograph each, always
 * captioned as such (CHANGES_DEC10 §10).
 */

const IMPRESSION_CAPTION = "3D impression from photograph — not a scan of the piece";

const PREVIEW_NOTICE = "Preview site · pieces marked Demonstration are illustrations; prices are provisional";

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([
    { name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" },
  ]);
});

/**
 * Waits until the 3D room has drawn (`.vr-stage[data-ready="yes"]`). It then announces "The room is
 * ready…" in its live region, so moving between pieces before this would race that announcement.
 * Software WebGL in CI can take 15–20 s; the room itself gives up with an alert after 45 s, so this
 * waits that long and the tests that use it are marked slow.
 */
async function roomReady(page: Page) {
  await expect(page.locator(".vr-stage")).toHaveAttribute("data-ready", "yes", { timeout: 45_000 });
}

function roomSheet(page: Page) {
  return page.getByRole("region", { name: "The room sheet", exact: true });
}

test("threshold and room sheet are server-rendered", async ({ page }) => {
  await page.goto("/viewing-room");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1, name: "The Viewing Room" })).toBeVisible();
  const threshold = page.getByRole("region", { name: "The Viewing Room", exact: true });
  await expect(threshold.getByText("3D Viewing Room · The Haveli Alcove")).toBeVisible();
  // After hydration: Enter the room (WebGL 2), Load the 3D room (save-data), or a notice (no WebGL).
  await expect(
    threshold
      .getByRole("button", { name: "Enter the room", exact: true })
      .or(threshold.getByRole("button", { name: /^Load the 3D room/ }))
      .or(threshold.getByText("3D is not available in this browser", { exact: false })),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Skip to list of pieces" })).toHaveAttribute(
    "href",
    /#room-sheet$/,
  );

  const sheet = roomSheet(page);
  await expect(sheet.getByRole("heading", { level: 2, name: "The room sheet", exact: true })).toBeVisible();
  const entries = sheet.getByRole("listitem");
  expect(await entries.count()).toBeGreaterThanOrEqual(4);
  await expect(sheet.getByRole("link", { name: "View the piece" })).toHaveCount(await entries.count());
  // The one site-wide preview line; no per-page ribbon and no DEMO pills.
  await expect(page.getByRole("complementary", { name: "Preview notice" }).filter({ hasText: PREVIEW_NOTICE })).toHaveCount(1);
  await expect(page.locator("[data-demo-ribbon]")).toHaveCount(0);
  await expect(page.locator("[data-demo-badge]")).toHaveCount(0);
});

/** The founder's four photographed pieces (CHANGES_DEC10 §6), shown in the room as 3D impressions (§10). */
const PHOTOGRAPHED = [
  "saraswati-wood-carving",
  "terracotta-lotus-tile",
  "standing-bronze-figure",
  "dhokra-tribal-couple",
];

test("the hang: no Kansa Lota; the photographed pieces are in, sacred figures raised, the tile on the wall", async ({
  page,
}) => {
  await page.goto("/viewing-room");
  const sheet = roomSheet(page);
  await expect(sheet).not.toContainText(/kansa|lota/i);
  await expect(page.locator("#sheet-bell-metal-lota")).toHaveCount(0);
  for (const slug of PHOTOGRAPHED) {
    await expect(page.locator(`#sheet-${slug}`)).toHaveCount(1);
    await expect(page.locator(`#sheet-${slug}`)).toContainText(IMPRESSION_CAPTION);
  }
  // sacred figures stand raised (chowki, plinth, ledge or niche), never on the floor
  for (const slug of ["saraswati-wood-carving", "standing-bronze-figure"]) {
    const place = (await page.locator(`#sheet-${slug}`).textContent()) ?? "";
    // e.g. "Shown on the chowki, 35 cm high" or "Shown on the sandstone plinth, left, 45 cm high"
    const high = Number(/Shown .+?, (\d+) cm high/.exec(place)?.[1] ?? 0);
    expect(high).toBeGreaterThanOrEqual(35);
  }
  await expect(page.locator("#sheet-terracotta-lotus-tile")).toContainText(
    /Shown (on the (back|right) wall|in the (left|right) niche)/,
  );
});

test("a room sheet entry opens its piece", async ({ page }) => {
  await page.goto("/viewing-room");
  const first = roomSheet(page).getByRole("listitem").first();
  await expect(first.getByRole("heading", { level: 3 })).toBeVisible();
  await expect(first.getByRole("link", { name: "Show in the room" })).toHaveAttribute(
    "href",
    /\/viewing-room\/?\?piece=[^&]+$/,
  );
  await first.getByRole("link", { name: "View the piece" }).click();
  await expect(page).toHaveURL(/\/piece\/[^/]+\/?$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("List view is complete", async ({ page }) => {
    await page.goto("/viewing-room");
    await expect(page.getByRole("heading", { level: 1, name: "The Viewing Room" })).toBeVisible();
    const sheet = roomSheet(page);
    await expect(sheet.getByRole("link", { name: "View the piece" }).first()).toBeVisible();
    await expect(sheet.getByRole("link", { name: "View the piece" })).toHaveCount(
      await sheet.getByRole("listitem").count(),
    );
  });

  test("threshold offers Enter the room and View as list; View as list moves to the room sheet", async ({
    page,
  }) => {
    await page.goto("/viewing-room");
    const threshold = page.getByRole("region", { name: "The Viewing Room", exact: true });
    // Server HTML: the button waits for the capability probe, so it is present but disabled.
    await expect(threshold.getByRole("button", { name: "Enter the room", exact: true })).toBeVisible();
    const list = threshold.getByRole("link", { name: "View as list" });
    await expect(list).toHaveAttribute("href", /#room-sheet$/);
    await list.click();
    await expect(page).toHaveURL(/#room-sheet$/);
    await expect(roomSheet(page).getByRole("heading", { level: 2, name: "The room sheet", exact: true })).toBeInViewport();
  });
});

test("enter, move between pieces, open details, close", async ({ page, isMobile }) => {
  test.slow(); // loads and draws the 3D room
  await page.goto("/viewing-room");
  const threshold = page.getByRole("region", { name: "The Viewing Room", exact: true });
  const enter = threshold.getByRole("button", { name: "Enter the room", exact: true });
  const load = threshold.getByRole("button", { name: /^Load the 3D room/ });
  const unavailable = threshold.getByText("3D is not available in this browser", { exact: false });
  await expect(enter.or(load).or(unavailable)).toBeVisible();
  if (await load.isVisible()) await load.click();
  test.skip(!(await enter.isVisible()), "No WebGL 2 in this browser");
  await expect(enter).toBeEnabled();
  await enter.click();

  const stage = page.getByRole("dialog", { name: "The Viewing Room" });
  const close = stage.getByRole("button", { name: "Close", exact: true });
  await expect(close).toBeVisible();
  await roomReady(page);
  const n = await roomSheet(page).getByRole("listitem").count();
  expect(n).toBeGreaterThan(1);

  const live = page.locator(".vr-stage").locator('[aria-live="polite"]');
  const index = stage.getByRole("list", { name: "Pieces in the room" });
  if (isMobile) {
    // Phones hide the numbered index; Previous/Next walk the same stops from the room's opening view.
    await expect(index).toBeHidden();
    await stage.getByRole("button", { name: "Next", exact: true }).click();
  } else {
    // The numbered index lists every piece on the room sheet.
    await expect(index.getByRole("button")).toHaveCount(n);
    await index.getByRole("button", { name: new RegExp(`^Piece 1 of ${n}:`) }).click();
  }
  await expect(live).toContainText(`Piece 1 of ${n}`);
  await expect(page).toHaveURL(/piece=/);

  await page.getByRole("button", { name: "Details", exact: true }).click();
  const panel = page.getByRole("complementary", { name: /^About / });
  await expect(panel).toContainText("View the piece");
  await panel.getByRole("button", { name: "Close details" }).click();
  await expect(panel).toBeHidden();

  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(live).toContainText(`Piece 2 of ${n}`);
  await close.click();
  await expect(page.getByRole("heading", { level: 1, name: "The Viewing Room" })).toBeVisible();
  await expect(
    threshold.getByRole("button", { name: `Return to the Viewing Room, piece 2 of ${n}` }),
  ).toBeVisible();
});

test("a photographed piece stands as a 3D impression: it turns, and the room and panel say it is an impression", async ({
  page,
}) => {
  test.slow(); // loads and draws the 3D room
  await page.goto("/viewing-room?piece=saraswati-wood-carving");
  const threshold = page.getByRole("region", { name: "The Viewing Room", exact: true });
  const enter = threshold.getByRole("button", { name: /^(Enter the room|Return to the Viewing Room)/ });
  const load = threshold.getByRole("button", { name: /^Load the 3D room/ });
  const unavailable = threshold.getByText("3D is not available in this browser", { exact: false });
  await expect(enter.or(load).or(unavailable)).toBeVisible();
  if (await load.isVisible()) await load.click();
  test.skip(!(await enter.isVisible()), "No WebGL 2 in this browser");
  await expect(enter).toBeEnabled();
  await enter.click();
  const stage = page.getByRole("dialog", { name: "The Viewing Room" });
  await roomReady(page);
  // An impression turns (within a limit), unlike a flat work or cut-out, whose controls move the lamp.
  const tools = stage.getByRole("toolbar", { name: "Handle the piece" });
  await expect(tools.getByRole("button", { name: "Turn left" })).toBeVisible();
  await expect(tools.getByRole("button", { name: "Move the light left" })).toHaveCount(0);
  await expect(stage.getByText(IMPRESSION_CAPTION).filter({ visible: true }).first()).toBeVisible();
  await stage.getByRole("button", { name: "Details", exact: true }).click();
  const panel = page.getByRole("complementary", { name: /^About / });
  await expect(panel).toContainText("Saraswati");
  await expect(panel).toContainText(IMPRESSION_CAPTION);
  await expect(panel).not.toContainText("cut-out");
});

test("unknown ?piece= shows a notice", async ({ page }) => {
  await page.goto("/viewing-room?piece=not-a-piece");
  await expect(page.getByText("That piece is no longer in the room.")).toBeVisible();
});

test("3D Viewing Room is the active item in the header", async ({ page, isMobile }) => {
  test.skip(isMobile, "desktop nav only");
  await page.goto("/viewing-room");
  const link = page
    .getByRole("banner")
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "3D Viewing Room", exact: true });
  await expect(link).toHaveAttribute("aria-current", "page");
});
