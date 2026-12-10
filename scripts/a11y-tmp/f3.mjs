import { chromium } from '@playwright/test';
const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:1280,height:900}, reducedMotion:'reduce'});
await ctx.addInitScript(() => { try { localStorage.setItem('astitva_consent', 'v1.a0'); } catch {} });
const p = await ctx.newPage();
await p.goto('http://localhost:3600/astitva/contact/', {waitUntil:'networkidle'}); await p.waitForTimeout(1000);
console.log(await p.evaluate(() => { const e = document.getElementById('enquiry'); return e ? e.outerHTML.replace(/<svg.*?<\/svg>/gs,'').slice(0,1500) : 'NO #enquiry'; }));
await b.close();
