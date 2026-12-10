import { chromium } from '@playwright/test';
const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:390,height:844}, reducedMotion:'reduce', hasTouch: false});
await ctx.addInitScript(() => { try { localStorage.setItem('astitva_consent', 'v1.a0'); } catch {} });
const p = await ctx.newPage();
const S = '/tmp/claude-0/-home-user-astitva/0b0a9122-2acd-5cd6-b743-ba52a603cce4/scratchpad/';
const st = async (l) => console.log(l.padEnd(26), await p.evaluate(() => { const a = document.activeElement; const d = document.querySelector('[role=dialog]'); return `focus=<${a.tagName.toLowerCase()}> ${(a.getAttribute('aria-label')||a.innerText||'').trim().replace(/\s+/g,' ').slice(0,30)} | inDialog=${!!(d && d.contains(a))} dialog=${d ? (d.getAttribute('aria-modal')+' label='+(d.getAttribute('aria-label')||d.getAttribute('aria-labelledby'))) : 'none'} | menuBtnExpanded=${document.querySelector('.hdr-util button[aria-expanded], button[aria-controls][aria-expanded]')?.getAttribute('aria-expanded')}`; }));
await p.goto('http://localhost:3600/astitva/', {waitUntil:'networkidle'});
let found = false;
for (let i = 0; i < 15; i++) { await p.keyboard.press('Tab'); const t = await p.evaluate(() => (document.activeElement.innerText||document.activeElement.getAttribute('aria-label')||'').trim()); if (/^Menu/i.test(t)) { found = true; break; } }
console.log('menu button html:', await p.evaluate(() => document.activeElement.outerHTML.slice(0,300)));
await st('on Menu');
await p.keyboard.press('Enter'); await p.waitForTimeout(600); await st('after Enter');
await p.screenshot({ path: S + 'mm-open.png' });
const order = [];
for (let i = 0; i < 40; i++) { await p.keyboard.press('Tab'); await p.waitForTimeout(40); order.push(await p.evaluate(() => { const a = document.activeElement; const d = document.querySelector('[role=dialog]'); return ((a.getAttribute('aria-label')||a.innerText||a.tagName).trim().replace(/\s+/g,' ').slice(0,22)) + (d && d.contains(a) ? '' : ' [OUTSIDE]') + (a.getAttribute('aria-expanded') ? ` (exp=${a.getAttribute('aria-expanded')})` : ''); })); }
console.log('Tab order in menu:', order.join(' | '));
// try sub-disclosure in menu
await p.keyboard.press('Escape'); await p.waitForTimeout(500); await st('after Escape');
await p.keyboard.press('Enter'); await p.waitForTimeout(600); await st('reopen');
// find a sub toggle within dialog
const sub = await p.evaluate(() => { const d = document.querySelector('[role=dialog]'); return [...d.querySelectorAll('button[aria-expanded]')].map(b => b.innerText.trim() + ':' + b.getAttribute('aria-expanded')).join(', '); });
console.log('sub toggles:', sub);
await b.close();
