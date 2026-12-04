import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * Customer account journey (§3.21, §10.2, §19): register → read the verification email from the dev
 * mailbox (.storage/mail, written by the platform email adapter) → confirm → sign in → /account →
 * sign out; a wrong password reads exactly like an unknown account (no enumeration).
 *
 * Needs a server running with EMAIL_PROVIDER=dev and the same working directory as this checkout, so
 * the mailbox is readable here. MAIL_DIR overrides the mailbox location.
 */

const MAIL_DIR = process.env["MAIL_DIR"] ?? path.resolve(process.cwd(), ".storage", "mail");
const PASSWORD = "a quiet morning in the workshop";

test.describe.configure({ mode: "serial" });

function uniqueEmail(project: string): string {
  const nonce = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `e2e-account-${project}-${nonce}@example.test`;
}

async function listFiles(dir: string): Promise<string[]> {
  let entries: string[];
  try {
    entries = await readdir(dir);
  } catch {
    return [];
  }
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry);
    const info = await stat(full);
    if (info.isDirectory()) files.push(...(await listFiles(full)));
    else files.push(full);
  }
  return files;
}

/** Polls the dev mailbox for a message to `to` that contains a link to `route`, and returns that link. */
async function readLinkFromMail(to: string, route: string, timeoutMs = 20_000): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  const escaped = route.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`(?:https?://[^\\s"'<>]+)?${escaped}\\?token=([A-Za-z0-9_-]+)`);
  while (Date.now() < deadline) {
    for (const file of await listFiles(MAIL_DIR)) {
      const body = await readFile(file, "utf8").catch(() => "");
      if (!body.toLowerCase().includes(to.toLowerCase())) continue;
      const match = pattern.exec(body.replace(/&amp;/g, "&"));
      if (match?.[1]) return `${route}?token=${match[1]}`;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`No email to ${to} with a ${route} link appeared in ${MAIL_DIR} within ${timeoutMs} ms`);
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

let email = "";

test("register, confirm the email from the mailbox, sign in, see the account, sign out", async ({ page, context }, testInfo) => {
  email = uniqueEmail(testInfo.project.name);

  // Register.
  await page.goto("/register");
  await expect(page.getByRole("heading", { level: 1, name: "Create an account" })).toBeVisible();
  await page.getByLabel("Name").fill("Account Journey");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  // The newsletter is unticked by default (§3.21).
  await expect(page.getByRole("checkbox", { name: /letters from the house/i })).not.toBeChecked();
  await page.getByRole("checkbox", { name: /terms of use/i }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  // Either the "check your inbox" notice or a redirect chosen by the action.
  await expect(page.getByTestId("sent-notice").or(page.getByTestId("account-overview"))).toBeVisible();

  // Confirm, by POST from the landing page (opening the link alone must not consume it).
  const confirmLink = await readLinkFromMail(email, "/confirm-email");
  await context.clearCookies();
  await page.goto(confirmLink);
  await expect(page.getByRole("heading", { level: 1, name: "Confirm your email" })).toBeVisible();
  await page.getByRole("button", { name: "Confirm my email" }).click();
  await expect(page.getByRole("heading", { name: "Your email is confirmed" }).or(page.getByTestId("account-overview"))).toBeVisible();

  // Sign in from a clean browser.
  await context.clearCookies();
  await signIn(page, email, PASSWORD);
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByTestId("account-email")).toHaveText(email);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Account Journey");
  await expect(page.getByRole("heading", { name: "Your pieces" })).toBeVisible();
  // Confirmed, so nothing needs a decision.
  await expect(page.getByTestId("needs-decision")).toHaveCount(0);

  // Sign out (rail on desktop, the overview menu on mobile; exactly one is visible).
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).not.toHaveURL(/\/account$/);
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login\?next=%2Faccount$/);
});

test("a wrong password and an unknown account get the same generic message", async ({ page }, testInfo) => {
  test.skip(email === "", "needs the account from the first test");

  await signIn(page, email, "not the password at all");
  const message = page.locator('[data-form-message="error"]');
  await expect(message).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
  const wrongPassword = (await message.innerText()).trim();
  expect(wrongPassword.length).toBeGreaterThan(0);
  // The email is kept, and focus moves to the message rather than to a field.
  await expect(page.getByLabel("Email")).toHaveValue(email);
  await expect(message).toBeFocused();

  await signIn(page, uniqueEmail(`${testInfo.project.name}-nobody`), "not the password at all");
  await expect(message).toBeVisible();
  expect((await message.innerText()).trim()).toBe(wrongPassword);
});

test("the account is closed to signed-out visitors", async ({ page }) => {
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login\?next=%2Faccount$/);
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
});

test("client checks speak at the field, linked by aria-describedby", async ({ page }) => {
  await page.goto("/register");
  await page.getByRole("button", { name: "Create account" }).click();
  const emailInput = page.getByLabel("Email");
  await expect(page.getByLabel("Name")).toBeFocused();
  await expect(emailInput).toHaveAttribute("aria-invalid", "true");
  const describedBy = (await emailInput.getAttribute("aria-describedby")) ?? "";
  const errorText = await page.locator(`[id="${describedBy.split(" ").at(-1)}"]`).innerText();
  expect(errorText).toContain("Enter your email address.");
});

test("the forgot-password response is neutral", async ({ page }, testInfo) => {
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(uniqueEmail(`${testInfo.project.name}-nobody`));
  await page.getByRole("button", { name: "Send the link" }).click();
  await expect(page.getByTestId("sent-notice")).toBeVisible();
});

test("the sign-in pages pass axe (WCAG 2.2 AA)", async ({ page }) => {
  for (const route of ["/login", "/register", "/forgot-password", "/reset-password", "/confirm-email"]) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations, `${route}: ${results.violations.map((v) => v.id).join(", ")}`).toEqual([]);
  }
});
