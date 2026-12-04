import { expect, test } from "@playwright/test";

test.describe("account preview", () => {
  test("overview shows the demo customer and the preview band", async ({ page }) => {
    await page.goto("/account");
    await expect(page.getByTestId("account-preview-band")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Meera Kapoor");
  });

  test("order in making opens its making journal", async ({ page }) => {
    await page.goto("/account/orders");
    await page.getByRole("link", { name: /Banarasi sari/ }).click();
    await expect(page.getByTestId("making-journal")).toBeVisible();
    await expect(page.locator('[aria-current="step"]')).toContainText("On the loom");
  });

  test("delivered order links to a DEMO certificate", async ({ page }) => {
    await page.goto("/account/orders/ord-demo-0987");
    await page.getByRole("link", { name: "View the certificate" }).click();
    await expect(page.getByTestId("certificate")).toContainText("DEMO-7Q4K-2M9P");
  });

  test("saved pieces read from localStorage and can be removed", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("astitva.saved", JSON.stringify(["indigo-ajrakh-stole"])));
    await page.goto("/account/wishlist");
    await expect(page.getByTestId("saved-list")).toContainText("Indigo ajrakh stole");
    await page.getByRole("button", { name: "Remove from Saved" }).click();
    await expect(page.getByTestId("saved-empty")).toBeVisible();
  });

  test("address form validates the PIN code", async ({ page }) => {
    await page.goto("/account/addresses");
    await page.getByRole("button", { name: "Add an address" }).click();
    await page.getByLabel("PIN code").fill("12");
    await page.getByRole("button", { name: "Save address" }).click();
    await expect(page.getByText("Enter a six-digit PIN code")).toBeVisible();
  });
});
