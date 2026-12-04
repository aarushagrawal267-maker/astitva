import { chromium } from "@playwright/test";
const OUT = process.env.OUT ?? "/tmp/claude-0/-home-user-astitva/0b0a9122-2acd-5cd6-b743-ba52a603cce4/scratchpad/vr";
const tag = process.env.TAG ?? "a";
const only = process.env.ONLY ?? "dm";
const BASE = process.env.BASE ?? "http://localhost:3655";
const PATH = process.env.VRPATH ?? "/viewing-room";
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const [name, vp] of [["d", { width: 1440, height: 900 }], ["m", { width: 390, height: 844 }]]) {
  if (!only.includes(name)) continue;
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: name === "m", hasTouch: name === "m" });
  await ctx.addCookies([{ name: "astitva_consent", value: "v1.a0", url: BASE }]);
  const page = await ctx.newPage();
  page.on("console", (m) => { if (m.type() === "error") console.log(name, "console:", m.text().slice(0, 200)); });
  page.on("pageerror", (e) => console.log(name, "pageerror:", e.message));
  await page.goto(`${BASE}${PATH}`, { waitUntil: "networkidle", timeout: 120000 });
  // dismiss cookies
  const rej = page.getByRole("button", { name: /Reject non-essential/ });
  if (await rej.count()) await rej.first().click().catch(() => {});
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${tag}-${name}-0-threshold.png` });
  if (process.env.FULL) await page.screenshot({ path: `${OUT}/${tag}-${name}-0-full.png`, fullPage: true });
  await page.getByRole("button", { name: /Enter the room/ }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/${tag}-${name}-1-loading.png` });
  // wait for loading to finish
  for (let i = 0; i < 90; i++) { if ((await page.locator('.vr-stage[data-ready="yes"]').count())) break; await page.waitForTimeout(1000); }
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${OUT}/${tag}-${name}-2-room.png` });
  const stops = Number(process.env.STOPS ?? 8);
  for (let s = 1; s <= stops; s++) {
    await page.getByRole("button", { name: /^Next$/ }).click();
    await page.waitForTimeout(3200);
    await page.screenshot({ path: `${OUT}/${tag}-${name}-3-stop${s}.png` });
    if (s === 1) {
      const box = await page.locator(".vr-region").boundingBox();
      if (box) { await page.mouse.move(box.x + box.width/2, box.y + box.height/2); await page.mouse.down(); await page.mouse.move(box.x + box.width/2 + 200, box.y + box.height/2, { steps: 10 }); await page.mouse.up(); }
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${OUT}/${tag}-${name}-4-dragged.png` });
      const day = page.getByRole("button", { name: /daylight/i });
      if (await day.count()) { await day.first().click(); await page.waitForTimeout(2000); await page.screenshot({ path: `${OUT}/${tag}-${name}-5-daylight.png` }); await day.first().click(); }
      const det = page.getByRole("button", { name: /^Details$/ });
      if (await det.count()) { await det.click(); await page.waitForTimeout(1200); await page.screenshot({ path: `${OUT}/${tag}-${name}-6-details.png` }); await det.click().catch(()=>{}); const c = page.getByRole("button", { name: /Close details/ }); if (await c.count()) await c.click(); }
    }
  }
  await ctx.close();
}
await browser.close();
