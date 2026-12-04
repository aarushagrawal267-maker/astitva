import "server-only";
import { cookies } from "next/headers";
import { appUrl } from "./config";

// Session cookies (§10.3). Customer and staff sessions use separate cookies so a staff
// session can never ride on a customer page and vice versa.
//
// `__Host-` cookies must be Secure with Path=/ and no Domain. Browsers accept Secure cookies
// on http://localhost (a secure context), so local development keeps the production names.
// Only a plain-http deployment on a non-loopback host (never production: core env requires
// https there) falls back to unprefixed, non-Secure names, because the browser would drop the
// cookie otherwise.

export type CookieKind = "CUSTOMER" | "STAFF";

function secureContext(): boolean {
  const url = appUrl();
  if (url.protocol === "https:") return true;
  return url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
}

export function sessionCookieName(kind: CookieKind): string {
  const base = kind === "STAFF" ? "astitva_staff" : "astitva_session";
  return secureContext() ? `__Host-${base}` : base;
}

export function magicLinkNonceCookieName(): string {
  return secureContext() ? "__Host-astitva_ml" : "astitva_ml";
}

type CookieOptions = {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax" | "strict";
  path: "/";
  expires: Date;
};

function options(kind: CookieKind, expires: Date): CookieOptions {
  return {
    httpOnly: true,
    secure: secureContext(),
    sameSite: kind === "STAFF" ? "strict" : "lax",
    path: "/",
    expires,
  };
}

/** Read the raw session token of the given kind (null when absent). */
export async function readSessionCookie(kind: CookieKind): Promise<string | null> {
  const store = await cookies();
  return store.get(sessionCookieName(kind))?.value ?? null;
}

/** Set the session cookie. Only callable from a Server Action or Route Handler. */
export async function setSessionCookie(kind: CookieKind, token: string, expiresAt: Date): Promise<void> {
  const store = await cookies();
  store.set(sessionCookieName(kind), token, options(kind, expiresAt));
}

export async function clearSessionCookie(kind: CookieKind): Promise<void> {
  const store = await cookies();
  store.set(sessionCookieName(kind), "", options(kind, new Date(0)));
}

export async function setMagicLinkNonceCookie(nonce: string, expiresAt: Date): Promise<void> {
  const store = await cookies();
  store.set(magicLinkNonceCookieName(), nonce, options("CUSTOMER", expiresAt));
}

export async function readMagicLinkNonceCookie(): Promise<string | null> {
  const store = await cookies();
  return store.get(magicLinkNonceCookieName())?.value ?? null;
}

export async function clearMagicLinkNonceCookie(): Promise<void> {
  const store = await cookies();
  store.set(magicLinkNonceCookieName(), "", options("CUSTOMER", new Date(0)));
}
