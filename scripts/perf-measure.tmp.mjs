// TEMP perf measurement script (delete after use).
import { chromium } from "@playwright/test";
import { gzipSync } from "node:zlib";
import { writeFileSync } from "node:fs";

const BASE = process.env.BASE ?? "http://localhost:3600/astitva";
const PAGES = (process.env.PAGES ?? "/,/collections/,/piece/saraswati-wood-carving/,/piece/dhokra-horse/,/collaborations/,/viewing-room/").split(",");
const RUNS = Number(process.env.RUNS ?? 3);
const OUT = process.env.OUT ?? "/tmp/perf.json";

const initScript = () => {
  window.__lcp = [];
  window.__cls = 0;
  window.__shifts = [];
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) {
      const el = e.element;
      window.__lcp.push({
        t: e.startTime, size: e.size, url: e.url,
        el: el ? `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 3).join(".") : ""}` : null,
        text: el && !e.url ? (el.textContent || "").trim().slice(0, 60) : undefined,
        loading: el && el.getAttribute ? el.getAttribute("loading") : null,
        fetchpriority: el && el.getAttribute ? el.getAttribute("fetchpriority") : null,
      });
    }
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) {
      if (!e.hadRecentInput) {
        window.__cls += e.value;
        window.__shifts.push({ t: e.startTime, v: e.value, nodes: (e.sources || []).map((s) => s.node ? (s.node.tagName || s.node.nodeName) + (s.node.className && typeof s.node.className === "string" ? "." + s.node.className.trim().split(/\s+/).slice(0, 4).join(".") : "") : null) });
      }
    }
  }).observe({ type: "layout-shift", buffered: true });
};

async function measure(browser, path, run) {
  const context = await browser.newContext({
    viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true,
    userAgent: "Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36",
  });
  const page = await context.newPage();
  await page.addInitScript(initScript);
  if (process.env.SWAP) { const [re, file] = process.env.SWAP.split("=>"); await page.route(new RegExp(re), (r) => r.fulfill({ path: file, contentType: "image/webp" })); }
  if (process.env.BLOCK) await page.route(new RegExp(process.env.BLOCK), (r) => r.abort());
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });

  const reqs = new Map();
  let phase = "load";
  cdp.on("Network.requestWillBeSent", (e) => { reqs.set(e.requestId, { url: e.request.url, type: e.type, phase, prio: e.request.initialPriority, start: e.timestamp }); });
  cdp.on("Network.responseReceived", (e) => { const r = reqs.get(e.requestId); if (r) { r.status = e.response.status; r.mime = e.response.mimeType; r.type = e.type; } });
  cdp.on("Network.loadingFinished", (e) => { const r = reqs.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; r.end = e.timestamp; } });
  cdp.on("Network.loadingFailed", (e) => { const r = reqs.get(e.requestId); if (r) { r.failed = e.errorText; } });

  const t0 = Date.now();
  await page.goto(BASE + path, { waitUntil: "load", timeout: 180000 });
  const loadMs = Date.now() - t0;
  await page.waitForLoadState("networkidle", { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(2000);

  const nav = await page.evaluate(() => {
    const n = performance.getEntriesByType("navigation")[0];
    const fcp = performance.getEntriesByName("first-contentful-paint")[0];
    const rb = performance.getEntriesByType("resource").filter((r) => r.renderBlockingStatus === "blocking").map((r) => ({ url: r.name, dur: Math.round(r.responseEnd - r.startTime), bytes: r.encodedBodySize }));
    return { ttfb: n.responseStart, dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd, fcp: fcp ? fcp.startTime : null, renderBlocking: rb, htmlBytes: n.encodedBodySize };
  });
  // read LCP before any interaction (scroll stops LCP)
  const lcp = await page.evaluate(() => window.__lcp);
  const clsLoad = await page.evaluate(() => ({ cls: window.__cls, shifts: window.__shifts }));

  // image audit at load
  const imgs = await page.evaluate(() => {
    const dpr = window.devicePixelRatio, vh = innerHeight;
    return [...document.images].map((img) => {
      const r = img.getBoundingClientRect();
      return {
        src: img.currentSrc || img.src, loading: img.getAttribute("loading"), fetchpriority: img.getAttribute("fetchpriority"), decoding: img.getAttribute("decoding"),
        wAttr: img.getAttribute("width"), hAttr: img.getAttribute("height"), sizes: img.getAttribute("sizes"), srcset: !!img.getAttribute("srcset"),
        natW: img.naturalWidth, natH: img.naturalHeight, rendW: Math.round(r.width), rendH: Math.round(r.height), needW: Math.round(r.width * dpr),
        top: Math.round(r.top + scrollY), aboveFold: r.top < vh && r.bottom > 0, complete: img.complete,
      };
    });
  });

  // full scroll to get total page weight
  phase = "scroll";
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
  });
  await page.waitForLoadState("networkidle", { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const clsAll = await page.evaluate(() => window.__cls);
  const scrollH = await page.evaluate(() => document.documentElement.scrollHeight);
  await context.close();

  const list = [...reqs.values()].filter((r) => r.bytes != null || r.failed);
  return { path, run, loadMs, nav, lcp, cls: clsLoad.cls, shifts: clsLoad.shifts, clsAfterScroll: clsAll, scrollH, imgs, reqs: list };
}

const browser = await chromium.launch();
const results = [];
for (const p of PAGES) {
  for (let i = 0; i < RUNS; i++) {
    try {
      const r = await measure(browser, p, i);
      results.push(r);
      const last = r.lcp.at(-1);
      const loadBytes = r.reqs.filter((x) => x.phase === "load").reduce((a, b) => a + (b.bytes || 0), 0);
      console.log(`${p} run${i} LCP=${last ? Math.round(last.t) : "?"} (${last?.el} ${last?.url || last?.text}) CLS=${r.cls.toFixed(3)} FCP=${Math.round(r.nav.fcp)} loadBytes=${loadBytes}`);
    } catch (e) { console.log(`${p} run${i} ERROR ${e.message}`); }
  }
}
await browser.close();
writeFileSync(OUT, JSON.stringify(results, null, 1));
