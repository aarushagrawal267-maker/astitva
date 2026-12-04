import { expect, test } from "@playwright/test";

/** Viewing Room journeys (§3.28): threshold, List view without JS, entering the room, stops, panel, Close. */

test("threshold and Room Sheet are server-rendered", async ({ page }) => {
  await page.goto("/viewing-room");
  await expect(page.getByRole("heading", { level: 1, name: "The Viewing Room" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "The Room Sheet" })).toBeVisible();
  await expect(page.locator("#room-sheet li.vr-entry")).toHaveCount(7);
  await expect(page.locator("[data-demo-ribbon]")).toBeVisible();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("List view is complete", async ({ page }) => {
    await page.goto("/viewing-room");
    await expect(page.getByRole("link", { name: "View the piece" }).first()).toBeVisible();
  });
});

test("enter, move between pieces, open details, close", async ({ page }) => {
  await page.goto("/viewing-room");
  const enter = page.getByRole("button", { name: "Enter" });
  test.skip(!(await enter.isVisible().catch(() => false)), "No WebGL 2 in this browser");
  await enter.click();
  await expect(page.getByRole("button", { name: "Close", exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Piece 1 of 7/ }).click();
  await expect(page.locator("[aria-live=polite]")).toContainText("Piece 1 of 7");
  await expect(page).toHaveURL(/piece=/);
  await page.getByRole("button", { name: "Details" }).click();
  await expect(page.getByRole("complementary")).toContainText("View the piece");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.locator("[aria-live=polite]")).toContainText("Piece 2 of 7");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("unknown ?piece= shows a notice", async ({ page }) => {
  await page.goto("/viewing-room?piece=not-a-piece");
  await expect(page.getByText("That piece is no longer in the room.")).toBeVisible();
});
