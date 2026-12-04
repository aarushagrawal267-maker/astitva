import { describe, expect, it } from "vitest";
import {
  checkEmail,
  checkNewPassword,
  hasErrors,
  readToken,
  safeReturnPath,
  validateForgotPassword,
  validateLogin,
  validateRegister,
  validateResetPassword,
} from "./validation";
import { isCurrentSection, readySections, ACCOUNT_SECTIONS } from "./nav";

function form(entries: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.set(key, value);
  return data;
}

describe("account form checks (§10.2)", () => {
  it("accepts ordinary addresses and rejects malformed ones", () => {
    expect(checkEmail("client@example.com")).toBeNull();
    expect(checkEmail("  client@example.co.in ")).toBeNull();
    expect(checkEmail("")).toMatch(/Enter your email/);
    expect(checkEmail("client@example")).toMatch(/name@example.com/);
    expect(checkEmail("two words@example.com")).toMatch(/name@example.com/);
  });

  it("applies 10 to 128 characters and no composition rules to new passwords", () => {
    expect(checkNewPassword("")).toMatch(/Choose a password/);
    expect(checkNewPassword("short")).toMatch(/at least 10/);
    expect(checkNewPassword("lowercase only phrase")).toBeNull();
    expect(checkNewPassword("a".repeat(128))).toBeNull();
    expect(checkNewPassword("a".repeat(129))).toMatch(/no more than 128/);
    // Counted as characters, not UTF-16 units: ten Devanagari letters pass.
    expect(checkNewPassword("अआइईउऊएऐओऔ")).toBeNull();
  });

  it("never applies new-password rules at sign-in", () => {
    expect(hasErrors(validateLogin(form({ email: "client@example.com", password: "old" })))).toBe(false);
    const errors = validateLogin(form({ email: "", password: "" }));
    expect(Object.keys(errors).sort()).toEqual(["email", "password"]);
  });

  it("requires name, email, password and the terms on registration; the newsletter stays optional", () => {
    const errors = validateRegister(form({ name: "", email: "x", password: "short" }));
    expect(Object.keys(errors).sort()).toEqual(["email", "name", "password", "terms"]);
    const ok = validateRegister(form({ name: "A client", email: "client@example.com", password: "a long enough phrase", terms: "on" }));
    expect(hasErrors(ok)).toBe(false);
  });

  it("checks the forgot and reset forms", () => {
    expect(hasErrors(validateForgotPassword(form({ email: "client@example.com" })))).toBe(false);
    expect(hasErrors(validateForgotPassword(form({ email: "nope" })))).toBe(true);
    expect(hasErrors(validateResetPassword(form({ password: "a long enough phrase" })))).toBe(false);
    expect(validateResetPassword(form({ password: "short" }))["password"]).toHaveLength(1);
  });
});

describe("safeReturnPath (no open redirects)", () => {
  it.each([
    ["/account/orders", "/account/orders"],
    ["/piece/brass-lamp?view=3d", "/piece/brass-lamp?view=3d"],
    [undefined, "/account"],
    ["", "/account"],
    ["https://evil.example", "/account"],
    ["//evil.example", "/account"],
    ["/\\evil.example", "/account"],
    ["javascript:alert(1)", "/account"],
    ["/login", "/account"],
    ["/reset-password?token=x", "/account"],
    [["/account/wishlist", "/x"], "/account/wishlist"],
  ])("%j → %s", (input, expected) => {
    expect(safeReturnPath(input as string | string[] | undefined)).toBe(expected);
  });
});

describe("readToken", () => {
  it("accepts base64url and hex tokens and rejects anything else", () => {
    expect(readToken("abcDEF0123456789_-xyz")).toBe("abcDEF0123456789_-xyz");
    expect(readToken(["a".repeat(43)])).toBe("a".repeat(43));
    expect(readToken("short")).toBeNull();
    expect(readToken("has space in it 0123456789")).toBeNull();
    expect(readToken("<script>alert(1)</script>xxxxxxxx")).toBeNull();
    expect(readToken(undefined)).toBeNull();
  });
});

describe("account navigation", () => {
  it("uses the house vocabulary, in order", () => {
    expect(ACCOUNT_SECTIONS.map((s) => s.label)).toEqual(["Your pieces", "Bespoke", "Your collection", "Saved", "Addresses", "Details"]);
    expect(readySections().every((s) => s.ready)).toBe(true);
  });

  it("marks the current section", () => {
    expect(isCurrentSection("/account", "/account")).toBe(true);
    expect(isCurrentSection("/account/orders", "/account")).toBe(false);
    expect(isCurrentSection("/account/orders/AST-1234", "/account/orders")).toBe(true);
    expect(isCurrentSection("/account/ordersx", "/account/orders")).toBe(false);
  });
});
