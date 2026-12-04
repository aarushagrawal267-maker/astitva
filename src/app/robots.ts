import type { MetadataRoute } from "next";
import { readSecurityConfig } from "@/lib/security/config";

/**
 * robots.txt (§2.7, §18.4 "Robots"; the build brief cites it as §18.3). Production disallows only
 * the admin and the API. Every other noindex page (account, checkout, bag, order, quote, track,
 * email preferences, individual /verify codes, search) is NOT blocked here: crawlers must be able
 * to fetch those pages to see their `noindex` (metadata and the proxy's X-Robots-Tag). /lab is not
 * listed either: it answers 404 in production (src/proxy.ts). Preview, staging and local
 * deployments disallow everything (§4.10, §20 environments).
 */
export default function robots(): MetadataRoute.Robots {
  const config = readSecurityConfig();
  if (!config.isProduction) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] },
    sitemap: `${config.appOrigin}/sitemap.xml`,
  };
}
