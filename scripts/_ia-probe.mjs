import { chromium } from '@playwright/test';
const B = 'http://localhost:3600/astitva';
const out = process.argv[2];
const browser = await chromium.launch();
const d = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await d.goto(B + '/');
await d.waitForLoadState('networkidle');
const navText = await d.locator('nav.hdr-nav').innerText();
console.log('DESKTOP NAV:', JSON.stringify(navText));
for (const name of ['Collections', 'About Us', 'Contact Us']) {
  const btn = d.locator('nav.hdr-nav button', { hasText: name });
  await btn.click();
  await d.waitForTimeout(300);
  const panel = d.locator('nav.hdr-nav .hdr-dd:not([hidden])');
  const links = await panel.locator('a').evaluateAll(as => as.map(a => a.textContent.trim() + ' -> ' + a.getAttribute('href')));
  console.log(name, links);
  await d.screenshot({ path: `${out}/probe-d-dd-${name.replace(/ /g,'')}.png`, clip: { x: 0, y: 0, width: 1440, height: 520 } });
  await d.keyboard.press('Escape');
}
// active state on a piece page
for (const r of ['/piece/saraswati-wood-carving/', '/crafts/dhokra/', '/partners/', '/collections/all/', '/collaborations/', '/bag/', '/checkout/', '/gifting/', '/care/dhokra/']) {
  await d.goto(B + r); await d.waitForLoadState('networkidle');
  const active = await d.locator('nav.hdr-nav [data-active]').allInnerTexts();
  const cur = await d.locator('nav.hdr-nav [aria-current="page"]').allInnerTexts();
  const crumbs = await d.locator('nav[aria-label*="readcrumb" i]').allInnerTexts();
  const h1 = await d.locator('h1').first().innerText().catch(()=>'');
  console.log('PAGE', r, 'active=', active, 'current=', cur, 'crumbs=', crumbs, 'h1=', h1);
}
// header on checkout
const hdr = await d.locator('header').first().innerText();
console.log('CHECKOUT HEADER:', JSON.stringify(hdr.slice(0,300)));
// mobile
const m = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await m.goto(B + '/'); await m.waitForLoadState('networkidle');
console.log('MOBILE HEADER:', JSON.stringify(await m.locator('header').first().innerText()));
await m.getByRole('button', { name: 'Menu' }).click();
await m.waitForTimeout(500);
await m.screenshot({ path: `${out}/probe-m-menu.png` });
const sheet = m.locator('[data-mobile-menu]');
console.log('MOBILE MENU:', JSON.stringify(await sheet.innerText()));
await sheet.getByRole('button', { name: 'Collections' }).click();
await m.waitForTimeout(300);
await m.screenshot({ path: `${out}/probe-m-menu-collections.png` });
console.log('MOBILE COLLECTIONS:', JSON.stringify(await sheet.innerText()));
// click browse by craft from mobile menu while on /collections
await m.goto(B + '/collections/'); await m.waitForLoadState('networkidle');
await m.getByRole('button', { name: 'Menu' }).click(); await m.waitForTimeout(300);
await m.locator('[data-mobile-menu]').getByRole('button', { name: 'Collections' }).click();
await m.locator('[data-mobile-menu]').getByRole('link', { name: 'Browse by craft' }).click();
await m.waitForTimeout(1000);
const open = await m.locator('[data-mobile-menu]').count();
console.log('AFTER BROWSE BY CRAFT on /collections: url=', m.url(), 'menuStillOpen=', open, 'scrollY=', await m.evaluate(()=>scrollY));
await m.screenshot({ path: `${out}/probe-m-browsecraft-samepage.png` });
// desktop same-page hash
await d.goto(B + '/collections/'); await d.waitForLoadState('networkidle');
await d.locator('nav.hdr-nav button', { hasText: 'Collections' }).click();
await d.locator('nav.hdr-nav .hdr-dd:not([hidden]) a', { hasText: 'Browse by craft' }).click();
await d.waitForTimeout(1000);
console.log('DESKTOP same-page browse by craft: url=', d.url(), 'scrollY=', await d.evaluate(()=>scrollY), 'ddOpen=', await d.locator('nav.hdr-nav .hdr-dd:not([hidden])').count());
// from another page
await d.goto(B + '/about/'); await d.waitForLoadState('networkidle');
await d.locator('nav.hdr-nav button', { hasText: 'Collections' }).click();
await d.locator('nav.hdr-nav .hdr-dd:not([hidden]) a', { hasText: 'Browse by craft' }).click();
await d.waitForTimeout(2000);
const crH = await d.locator('#crafts-heading').boundingBox();
console.log('DESKTOP cross-page browse by craft: url=', d.url(), 'scrollY=', await d.evaluate(()=>scrollY), 'craftsHeadingTop=', crH?.y);
await d.screenshot({ path: `${out}/probe-d-browsecraft.png` });
// buyer path: piece -> place order
await d.goto(B + '/piece/dhokra-horse/'); await d.waitForLoadState('networkidle');
const btns = await d.locator('.pc-commission').innerText().catch(()=>'none');
console.log('PIECE CTA:', JSON.stringify(btns));
for (const s of ['saraswati-wood-carving','terracotta-lotus-tile','standing-bronze-figure','dhokra-tribal-couple']) {
  await d.goto(B + `/piece/${s}/`); await d.waitForLoadState('networkidle');
  console.log('CTA', s, JSON.stringify(await d.locator('.pc-commission').innerText().catch(()=>'none')));
}
await browser.close();
