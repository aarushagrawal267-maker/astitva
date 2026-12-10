import { chromium } from '@playwright/test';
const [route, sel, w] = process.argv.slice(2);
const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:+(w||1280),height:900}});
await ctx.addInitScript(() => { try { localStorage.setItem('astitva_consent', 'v1.a0'); } catch {} });
const p = await ctx.newPage();
await p.goto('http://localhost:3600/astitva' + route, {waitUntil:'networkidle'});
console.log(await p.evaluate(s => [...document.querySelectorAll(s)].map(e => e.outerHTML.replace(/<svg.*?<\/svg>/gs,'<svg/>').replace(/ class="[^"]*"/g, m => m.length > 60 ? m.slice(0,60)+'"' : m)).join('\n\n').slice(0, 6000), sel));
await b.close();
