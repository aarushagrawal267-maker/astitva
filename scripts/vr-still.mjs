import { chromium } from "@playwright/test";
const OUT = "/tmp/claude-0/-home-user-astitva/0b0a9122-2acd-5cd6-b743-ba52a603cce4/scratchpad/vr";
const BASE = process.env.BASE ?? "http://localhost:3622";
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const [name, vp, mobile, dsf] of [["wide", { width: 1920, height: 1100 }, false, 1], ["tall", { width: 600, height: 1300 }, true, 1.5]]) {
  if (process.env.ONLY && !process.env.ONLY.includes(name)) continue;
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: dsf, isMobile: mobile, hasTouch: mobile });
  await ctx.addCookies([{ name: "astitva_consent", value: "v1.a0", url: BASE }]);
  await ctx.addInitScript(() => { try { localStorage.setItem("astitva.vr.invited", "1"); } catch {} });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/viewing-room`, { waitUntil: "networkidle", timeout: 120000 });
  await page.getByRole("button", { name: /Enter the room/ }).click();
  for (let i = 0; i < 120; i++) { if (await page.locator('.vr-stage[data-ready="yes"]').count()) break; await page.waitForTimeout(1000); }
  await page.addStyleTag({ content: ".vr-region:focus-visible{outline:none!important}" });
  await page.waitForTimeout(4000);
  await page.locator(".vr-region").screenshot({ path: `${OUT}/still-${name}.png` });
  await ctx.close();
}
await browser.close();
