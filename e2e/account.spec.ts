import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { waitForHydration } from "./support/hydration";

// Consent is pre-set so the panel never overlaps the forms. "Email" is matched exactly: the footer
// newsletter field is labelled "Email address".
test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: "astitva_consent", value: "v1.a0", url: baseURL ?? "http://localhost:3100" }]);
});

/**
 * Sign-in pages in FRONTEND-ONLY MODE (§3.21): forms validate in the browser, show their success states
 * labelled "Preview — accounts are not live yet", and sign-in opens the demonstration account.
 * When identity is wired, extend this to: register → read the verification email from .storage/mail →
 * confirm → sign in → /account → sign out, and wrong password = unknown account (generic message).
 */

const PREVIEW = "Preview — accounts are not live yet";

test("register shows field errors, then sends the house an account request without the password", async ({ page }) => {
  // While accounts are opened by hand, the form emails the house the name and email (submitToHouse,
  // form "account-request"). FormSubmit is stubbed so nothing leaves the test.
  const bodies: string[] = [];
  await page.route("https://formsubmit.co/**", async (route) => {
    bodies.push(route.request().postData() ?? "");
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: "true" }) });
  });
  await page.goto("/register");
  await expect(page.getByRole("heading", { level: 1, name: "Create an account" })).toBeVisible();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByLabel("Name", { exact: true })).toBeFocused();
  const email = page.getByLabel("Email", { exact: true });
  await expect(email).toHaveAttribute("aria-invalid", "true");
  const describedBy = (await email.getAttribute("aria-describedby")) ?? "";
  await expect(page.locator(`[id="${describedBy.split(" ").at(-1)}"]`)).toContainText("Enter your email address.");

  await page.getByLabel("Name", { exact: true }).fill("Account Preview");
  await email.fill("client@example.test");
  await page.getByLabel("Password", { exact: true }).fill("a quiet morning in the workshop");
  await expect(page.getByRole("checkbox", { name: /letters from the house/i })).not.toBeChecked();
  await page.getByRole("checkbox", { name: /terms of use/i }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  const notice = page.getByTestId("sent-notice");
  await expect(notice).toContainText("Thank you — your message has reached the house.");
  await expect(page.getByRole("heading", { name: "Account request received" })).toBeFocused();

  expect(bodies).toHaveLength(1);
  const body = JSON.parse(bodies[0] ?? "{}") as Record<string, string>;
  expect(body["form"]).toBe("account-request");
  expect(body["_replyto"]).toBe("client@example.test");
  expect(JSON.stringify(body)).toContain("Account Preview");
  expect(JSON.stringify(body)).not.toContain("a quiet morning in the workshop");
});

test("sign in opens the demonstration account; sign out returns to sign in", async ({ page }) => {
  await page.goto("/login");
  // Role-scoped: while the page streams, a hidden second copy of the form briefly sits in the DOM.
  const form = page.getByRole("form", { name: /^Sign in/ });
  await expect(form.getByTestId("preview-note")).toContainText(PREVIEW);
  const signIn = form.getByRole("button", { name: "Sign in" });
  await waitForHydration(signIn);
  await signIn.click();
  await expect(page.getByLabel("Email", { exact: true })).toBeFocused();
  await page.getByLabel("Email", { exact: true }).fill("client@example.test");
  await page.getByLabel("Password", { exact: true }).fill("anything");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account\/?$/);
  await expect(page.getByTestId("account-email")).toBeVisible();
  const signOut = page.getByRole("main").getByRole("button", { name: "Sign out" });
  await waitForHydration(signOut);
  await signOut.click();
  await expect(page).toHaveURL(/\/login\/?$/);
});

test("sign in keeps only same-site return paths", async ({ page }) => {
  await page.goto("/login?next=https://evil.example");
  await page.getByLabel("Email", { exact: true }).fill("client@example.test");
  await page.getByLabel("Password", { exact: true }).fill("anything");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account\/?$/);
});

test("forgot, reset and confirm show preview states", async ({ page }) => {
  await page.goto("/forgot-password");
  await page.getByLabel("Email", { exact: true }).fill("client@example.test");
  await page.getByRole("button", { name: "Send the link" }).click();
  await expect(page.getByTestId("sent-notice")).toContainText(PREVIEW);

  await page.goto("/reset-password");
  await expect(page.getByTestId("link-problem")).toBeVisible();
  await page.goto("/reset-password?token=abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG");
  await page.getByLabel("New password", { exact: true }).fill("short");
  await page.getByRole("button", { name: "Set new password" }).click();
  await expect(page.getByText("Use at least 10 characters.")).toBeVisible();
  await page.getByLabel("New password", { exact: true }).fill("a long enough new phrase");
  await page.getByRole("button", { name: "Set new password" }).click();
  await expect(page.getByTestId("sent-notice")).toContainText(PREVIEW);

  await page.goto("/confirm-email?token=abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG");
  await page.getByRole("button", { name: "Confirm my email" }).click();
  await expect(page.getByTestId("sent-notice")).toContainText(PREVIEW);
});

test("the sign-in pages pass axe (WCAG 2.2 AA)", async ({ page }) => {
  for (const route of ["/login", "/register", "/forgot-password", "/reset-password", "/confirm-email"]) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations, `${route}: ${results.violations.map((v) => v.id).join(", ")}`).toEqual([]);
  }
});
