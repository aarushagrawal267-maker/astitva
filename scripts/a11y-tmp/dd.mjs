import { chromium } from '@playwright/test';
const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:1280,height:900}, reducedMotion:'reduce'});
await ctx.addInitScript(() => { try { localStorage.setItem('astitva_consent', 'v1.a0'); } catch {} });
const p = await ctx.newPage();
const S = '/tmp/claude-0/-home-user-astitva/0b0a9122-2acd-5cd6-b743-ba52a603cce4/scratchpad/';
const state = async (lbl) => console.log(lbl.padEnd(34), await p.evaluate(() => { const a = document.activeElement; const t = document.querySelector('[id$="-collections-trigger"]'); const l = document.getElementById(t.getAttribute('aria-controls')); return `focus=${(a.innerText||a.getAttribute('aria-label')||a.tagName).trim().slice(0,25)} | expanded=${t.getAttribute('aria-expanded')} hidden=${l.hidden} vis=${getComputedStyle(l).visibility}/${getComputedStyle(l).display}`; }));
await p.goto('http://localhost:3600/astitva/', {waitUntil:'networkidle'});
for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(() => document.activeElement.id.endsWith('-collections-trigger'))) break; }
await state('on trigger');
await p.keyboard.press('Enter'); await p.waitForTimeout(300); await state('Enter');
await p.screenshot({ path: S + 'dd-open.png' });
await p.keyboard.press('ArrowDown'); await p.waitForTimeout(100); await state('ArrowDown');
await p.keyboard.press('ArrowDown'); await p.waitForTimeout(100); await state('ArrowDown');
await p.keyboard.press('End'); await p.waitForTimeout(100); await state('End');
await p.keyboard.press('Home'); await p.waitForTimeout(100); await state('Home');
await p.keyboard.press('Escape'); await p.waitForTimeout(300); await state('Escape');
await p.keyboard.press('Space'); await p.waitForTimeout(300); await state('Space');
await p.keyboard.press('Space'); await p.waitForTimeout(300); await state('Space again');
await p.keyboard.press('Enter'); await p.waitForTimeout(300);
for (let i = 0; i < 7; i++) { await p.keyboard.press('Tab'); await p.waitForTimeout(80); await state('Tab ' + i); }
// reopen and shift-tab out
await p.goto('http://localhost:3600/astitva/', {waitUntil:'networkidle'});
for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(() => document.activeElement.id.endsWith('-collections-trigger'))) break; }
await p.keyboard.press('Enter'); await p.keyboard.press('Shift+Tab'); await p.waitForTimeout(200); await state('Shift+Tab from trigger (open)');
// hover open then focus visible?
await p.goto('http://localhost:3600/astitva/', {waitUntil:'networkidle'});
await p.hover('[id$="-about-trigger"]'); await p.waitForTimeout(500);
console.log('hover about expanded=', await p.getAttribute('[id$="-about-trigger"]', 'aria-expanded'));
await p.mouse.move(600, 600); await p.waitForTimeout(600);
console.log('mouse away about expanded=', await p.getAttribute('[id$="-about-trigger"]', 'aria-expanded'));
// Escape on hover-opened dropdown (1.4.13)
await p.hover('[id$="-about-trigger"]'); await p.waitForTimeout(500); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
console.log('hover then Esc expanded=', await p.getAttribute('[id$="-about-trigger"]', 'aria-expanded'));
await b.close();
