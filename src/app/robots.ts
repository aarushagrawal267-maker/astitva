import type { MetadataRoute } from "next";
import { readSecurityConfig } from "@/lib/security/config";

/**
 * robots.txt (§2, §18.3). Production disallows the admin, the API, the 3D lab and the signed-in
 * account area. Other noindex pages (checkout, bag, order, track, verify codes, search) are NOT
 * blocked here: crawlers must fetch them to see their noindex tag (§18.3); the proxy also sends
 * X-Robots-Tag for them. Preview, staging and local deployments disallow everything (§4.10).
 */
export default function robots(): MetadataRoute.Robots {
  const config = readSecurityConfig();
  if (!config.isProduction) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/lab", "/account"] },
    sitemap: `${config.appOrigin}/sitemap.xml`,
  };
}
