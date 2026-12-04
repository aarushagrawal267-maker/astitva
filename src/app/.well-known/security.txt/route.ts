import { connection } from "next/server";
import { readSecurityConfig } from "@/lib/security/config";
import { buildSecurityTxt, securityContact } from "@/lib/security/security-txt";

/** GET /.well-known/security.txt (RFC 9116, §2). Rendered per request so Expires stays current. */
export async function GET(): Promise<Response> {
  await connection();
  const { appOrigin } = readSecurityConfig();
  const body = buildSecurityTxt({
    contact: securityContact(process.env["SECURITY_CONTACT"], appOrigin),
    appOrigin,
    now: new Date(),
  });
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" },
  });
}
