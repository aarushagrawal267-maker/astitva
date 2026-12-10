import { chromium } from '@playwright/test';
const [route, match, out, w, h] = process.argv.slice(2);
const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:+(w||1280),height:+(h||900)}, reducedMotion:'reduce'});
if (!process.env.NOCONSENT) await ctx.addInitScript(() => { try { localStorage.setItem('astitva_consent', 'v1.a0'); } catch {} });
const p = await ctx.newPage();
await p.goto('http://localhost:3600/astitva' + route, {waitUntil:'networkidle'}); await p.waitForTimeout(500);
for (let i = 0; i < 200; i++) { await p.keyboard.press('Tab'); const ok = await p.evaluate(m => { const e = document.activeElement; return e && (e.matches(m.split('|')[0]) && (!m.split('|')[1] || (e.innerText||e.getAttribute('aria-label')||'').includes(m.split('|')[1]))); }, match); if (ok) break; }
await p.waitForTimeout(300);
console.log(await p.evaluate(() => { const e=document.activeElement; const c = e.closest('.sys-card'); return e.outerHTML.slice(0,200) + '\n card: ' + (c ? getComputedStyle(c).outline + ' class=' + c.className : 'n/a'); }));
await p.screenshot({path: '/tmp/claude-0/-home-user-astitva/0b0a9122-2acd-5cd6-b743-ba52a603cce4/scratchpad/' + out});
await b.close();
