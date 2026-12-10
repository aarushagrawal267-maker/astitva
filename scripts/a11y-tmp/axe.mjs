import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
const BASE = 'http://localhost:3600/astitva';
const routes = ['/', '/collections/', '/collections/home-decor/', '/piece/saraswati-wood-carving/', '/artisans/', '/collaborations/', '/contact/', '/bespoke/', '/checkout/', '/account/', '/verify/', '/about/', '/journal/'];
const tags = ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'];
const browser = await chromium.launch();
const out = {};
async function scan(page, key) {
  const r = await new AxeBuilder({ page }).withTags(tags).analyze();
  out[key] = { violations: r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map(n => ({ target: n.target.join(' '), summary: n.failureSummary?.slice(0,400), html: n.html.slice(0,200) })) })), incomplete: r.incomplete.map(v => ({ id: v.id, n: v.nodes.length, targets: v.nodes.slice(0,8).map(n=>n.target.join(' ')+' :: '+(n.any[0]?.message||'').slice(0,160)) })) };
  console.log(key, 'violations:', r.violations.map(v => `${v.id}(${v.nodes.length})`).join(', ') || 'none', '| incomplete:', r.incomplete.map(v=>`${v.id}(${v.nodes.length})`).join(', '));
}
for (const vp of [{name:'desktop', w:1280,h:900},{name:'mobile', w:390,h:844}]) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  for (const r of routes) {
    await page.goto(BASE + r, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await scan(page, `${vp.name} ${r}`);
    if (r === '/collaborations/') {
      const tabs = await page.locator('[role=tab]').all();
      console.log('  tabs:', tabs.length);
      for (let i = 0; i < tabs.length; i++) {
        const t = page.locator('[role=tab]').nth(i);
        const label = (await t.innerText()).trim().replace(/\s+/g,' ');
        await t.click(); await page.waitForTimeout(500);
        await scan(page, `${vp.name} ${r} [tab ${i}: ${label}]`);
      }
    }
  }
  if (errs.length) console.log('page errors', errs.slice(0,5));
  await ctx.close();
}
fs.writeFileSync('/home/user/astitva/scripts/a11y-tmp/axe-out.json', JSON.stringify(out, null, 1));
await browser.close();
