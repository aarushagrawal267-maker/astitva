import { chromium } from '@playwright/test';
const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:390,height:844}, reducedMotion:'reduce'});
await ctx.addInitScript(() => { try { localStorage.setItem('astitva_consent', 'v1.a0'); } catch {} });
const p = await ctx.newPage();
await p.goto('http://localhost:3600/astitva/', {waitUntil:'networkidle'});
console.log('all dialogs closed:', await p.evaluate(() => [...document.querySelectorAll('[role=dialog],dialog')].map(d => `${d.tagName} ${d.getAttribute('aria-label')||d.getAttribute('aria-labelledby')} display=${getComputedStyle(d).display} vis=${getComputedStyle(d).visibility} open=${d.open} inert=${d.inert} hidden=${d.hidden} rect=${JSON.stringify(d.getBoundingClientRect().toJSON?.())}`).join('\n')));
await p.click('.hdr-menu-trigger'); await p.waitForTimeout(700);
console.log('trigger after open:', await p.evaluate(() => { const t = document.querySelector('.hdr-menu-trigger'); return t.outerHTML; }));
console.log('open dialogs:', await p.evaluate(() => [...document.querySelectorAll('[role=dialog],dialog')].filter(d => getComputedStyle(d).display !== 'none' && d.getBoundingClientRect().width > 0).map(d => `${d.tagName} label=${d.getAttribute('aria-label')} lby=${d.getAttribute('aria-labelledby')} -> "${d.getAttribute('aria-labelledby') ? document.getElementById(d.getAttribute('aria-labelledby'))?.innerText : ''}" modal=${d.getAttribute('aria-modal')} desc=${d.getAttribute('aria-describedby')}`).join('\n')));
console.log('outside inert/aria-hidden:', await p.evaluate(() => [...document.body.children].map(c => `${c.tagName}.${c.className.toString().slice(0,20)} ah=${c.getAttribute('aria-hidden')} inert=${c.inert}`).join(' | ')));
// focus collections toggle in menu
for (let i = 0; i < 5; i++) { await p.keyboard.press('Tab'); if ((await p.evaluate(() => document.activeElement.innerText.trim())) === 'Collections') break; }
console.log('collections toggle:', await p.evaluate(() => document.activeElement.outerHTML.replace(/<svg.*?<\/svg>/gs,'').slice(0,300)));
await p.keyboard.press('Enter'); await p.waitForTimeout(300);
console.log('after Enter exp=', await p.evaluate(() => document.activeElement.getAttribute('aria-expanded') + ' focus=' + document.activeElement.innerText.trim()));
await p.keyboard.press('Tab'); console.log('next tab:', await p.evaluate(() => document.activeElement.innerText.trim()));
await p.screenshot({ path: '/tmp/claude-0/-home-user-astitva/0b0a9122-2acd-5cd6-b743-ba52a603cce4/scratchpad/mm-sub.png' });
await p.keyboard.press('Escape'); await p.waitForTimeout(500);
console.log('after Esc focus=', await p.evaluate(() => document.activeElement.outerHTML.slice(0,120)));
await b.close();
