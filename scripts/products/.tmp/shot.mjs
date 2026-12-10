import { chromium } from "@playwright/test";
const OUT = process.env.OUT;
const BASE = "http://localhost:3950";
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: +(process.env.VH || 900) } });
await ctx.addCookies([{ name: "astitva_consent", value: "v1.a0", url: BASE }]);
const page = await ctx.newPage();
page.on("console", (m) => { if (m.type() === "error") console.log("console:", m.text().slice(0, 200)); });
const mode = process.argv[2];
if (mode === "piece") {
  await page.goto(BASE + "/piece/saraswati-wood-carving", { waitUntil: "networkidle" });
  console.log("tabs", await page.getByRole("tab").count(), "depth", await page.locator(".pc-hero--desktop .pc-depth").count());
  const frame = page.locator(".pc-hero--desktop .sys-plate__frame").first();
  const box = await frame.boundingBox();
  await page.screenshot({ path: `${OUT}/piece-rest.png`, clip: { x: box.x - 10, y: box.y - 10, width: box.width + 20, height: box.height + 20 } });
  await page.mouse.move(box.x + box.width * 0.95, box.y + box.height * 0.1);
  await page.waitForTimeout(800);
  console.log("data-depth", await frame.getAttribute("data-depth"));
  await page.screenshot({ path: `${OUT}/piece-hover.png`, clip: { x: box.x - 10, y: box.y - 10, width: box.width + 20, height: box.height + 20 } });
} else {
  const slugs = (process.argv[3] ?? "").split(",").filter(Boolean);
  for (const slug of slugs) {
    await page.goto(BASE + "/viewing-room" + (slug === "none" ? "" : "?piece=" + slug), { waitUntil: "networkidle" });
    const enter = page.getByRole("button", { name: /^(Enter the room|Return to the Viewing Room)/ });
    await enter.waitFor({ timeout: 60000 });
    await page.waitForFunction(() => { const b = [...document.querySelectorAll("button")].find((x) => /Enter the room/.test(x.textContent || "")); return b && !b.disabled; }, null, { timeout: 60000 });
    await enter.click();
    await page.waitForTimeout(25000);
    await page.screenshot({ path: `${OUT}/room-${slug || "est"}.png` });
    console.log(slug, await page.locator(".vr-stage [aria-live]").first().textContent().catch(() => ""));
  }
}
await browser.close();
