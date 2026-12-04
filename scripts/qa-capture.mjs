// Whole-site QA capture: screenshots + layout checks for every exported page.
// Usage: node scripts/qa-capture.mjs <baseUrl> <outDir>   (baseUrl e.g. http://localhost:3600)
import { chromium } from '@playwright/test';
import fs from 'node:fs'; import path from 'node:path';
const [base, out] = process.argv.slice(2);
const root = path.resolve('out');
const routes = [];
(function walk(d, rel) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f), r = rel + '/' + f;
  if (fs.statSync(p).isDirectory()) { if (!f.startsWith('_') && f !== 'demo' && f !== 'vendor' && f !== 'lab') walk(p, r); }
  else if (f === 'index.html') routes.push(rel === '' ? '/' : rel + '/'); } })(root, '');
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const report = [];
for (const [w, h, tag] of [[1440, 900, 'd'], [390, 844, 'm']]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(() => { try { localStorage.setItem('astitva.consent', JSON.stringify({ necessary: true, analytics: false, ts: 1 })); } catch {} });
  const p = await ctx.newPage(); let errs = [];
  p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  for (const r of routes) {
    errs = [];
    try { await p.goto(base + r, { waitUntil: 'networkidle', timeout: 45000 }); } catch (e) { errs.push('nav ' + e.message.slice(0, 80)); }
    const H = await p.evaluate(() => document.body.scrollHeight).catch(() => 0);
    for (let y = 0; y < H; y += 700) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(80); }
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300);
    const m = await p.evaluate(() => {
      const vw = document.documentElement.clientWidth, issues = [];
      if (document.documentElement.scrollWidth > vw + 1) issues.push('horizontal-overflow');
      const h1 = document.querySelectorAll('h1').length; if (h1 !== 1) issues.push('h1-count=' + h1);
      for (const el of document.querySelectorAll('main p, main h1, main h2, main h3, main li')) { const r = el.getBoundingClientRect(); if (r.width && r.left < 12 && vw > 600) { issues.push('text-at-edge: ' + (el.textContent || '').trim().slice(0, 40)); break; } }
      for (const img of document.querySelectorAll('main img')) { const r = img.getBoundingClientRect(); if (r.height > window.innerHeight * 1.15) issues.push('oversized-image ' + Math.round(r.height) + 'px ' + img.getAttribute('src')); if (img.complete && img.naturalWidth === 0) issues.push('broken-image ' + img.getAttribute('src')); }
      const pills = [...document.querySelectorAll('main *')].filter(e => e.children.length === 0 && /^DEMO$/i.test((e.textContent || '').trim())).length; if (pills) issues.push('demo-pills=' + pills);
      const jargon = /house mode|HOUSE mode|isDemo|undefined|null\b|NaN|\[object|lorem|TODO/; const t = document.body.innerText; const j = t.match(jargon); if (j) issues.push('jargon: ' + j[0]);
      const header = !!document.querySelector('header'), footer = !!document.querySelector('footer'); if (!header || !footer) issues.push('missing-header-or-footer');
      return { title: document.title, h1: document.querySelector('h1')?.textContent?.trim().slice(0, 60), issues: [...new Set(issues)].slice(0, 12) };
    }).catch(e => ({ issues: ['eval ' + e.message.slice(0, 60)] }));
    const slug = r === '/' ? 'home' : r.replace(/^\/|\/$/g, '').replace(/\//g, '__');
    await p.screenshot({ path: `${out}/${tag}-${slug}-top.png` }).catch(() => {});
    await p.screenshot({ path: `${out}/${tag}-${slug}-full.png`, fullPage: true }).catch(() => {});
    report.push({ route: r, viewport: tag, ...m, errors: errs.slice(0, 6) });
  }
  await ctx.close();
}
await b.close();
fs.writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1));
const bad = report.filter(x => x.issues.length || x.errors.length);
console.log(`routes=${routes.length} checks=${report.length} withIssues=${bad.length}`);
