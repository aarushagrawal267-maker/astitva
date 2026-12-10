import { chromium } from '@playwright/test';
const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:1280,height:900}, reducedMotion:'reduce'});
await ctx.addInitScript(() => { try { localStorage.setItem('astitva_consent', 'v1.a0'); } catch {} });
const p = await ctx.newPage();
await p.goto('http://localhost:3600/astitva/', {waitUntil:'networkidle'});
for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(() => document.activeElement.id.endsWith('-about-trigger'))) break; }
await p.keyboard.press('Enter'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(300);
console.log(await p.evaluate(() => { const a = document.activeElement; const cs = getComputedStyle(a); const dd = a.closest('.hdr-dd'); return { o: cs.outline, oo: cs.outlineOffset, sh: cs.boxShadow, bg: getComputedStyle(dd).backgroundColor, ddOverflow: getComputedStyle(dd).overflow, listOverflow: getComputedStyle(a.closest('ul')).overflow }; }));
await p.screenshot({ path: '/tmp/claude-0/-home-user-astitva/0b0a9122-2acd-5cd6-b743-ba52a603cce4/scratchpad/dd-focus.png', clip: { x: 560, y: 60, width: 500, height: 400 } });
await b.close();
