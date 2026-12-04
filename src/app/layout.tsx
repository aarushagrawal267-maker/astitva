import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { PreviewEnvironmentStrip } from "@/components/ui/demo-badge";
import { ToastProvider } from "@/components/ui/toast";
import { PREFERENCES_HEAD_SCRIPT } from "@/lib/preferences/head-script";
import { PreferencesSync } from "@/lib/preferences/preferences-sync";
import { colorHex } from "@/styles/tokens";
import { fontVariables } from "./fonts";
import "./globals.css";

const isProduction = process.env["APP_ENV"] === "production";

/** Set for the static export only (next.config.ts): resolves relative canonical URLs under /astitva. */
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

export const metadata: Metadata = {
  ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
  title: { default: "ASTITVA", template: "%s · ASTITVA" },
  description: "Named work by named makers, with the record of who made it.",
  // Preview environments are never indexed (§4.10); production indexing is decided per route.
  ...(isProduction ? {} : { robots: { index: false, follow: false } }),
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light",
  // --ivory-lime; the Viewing Room switches it to --wine-deep while its dialog is open (§5.2.1).
  themeColor: colorHex["ivory-lime"],
};

/**
 * Root layout: <html lang="en">, the house fonts, tokens, and the viewing-preferences head script that
 * sets html data attributes before first paint (§4.14, §6.14). Providers here are consent-free only.
 */
export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        {/* Static inline script; its sha256 is exported by src/lib/preferences/csp.ts for the CSP. */}
        <script dangerouslySetInnerHTML={{ __html: PREFERENCES_HEAD_SCRIPT }} />
      </head>
      <body>
        {isProduction ? null : <PreviewEnvironmentStrip />}
        <ToastProvider>{children}</ToastProvider>
        <PreferencesSync />
      </body>
    </html>
  );
}
