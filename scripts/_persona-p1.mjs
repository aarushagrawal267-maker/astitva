import { chromium, devices } from '@playwright/test';
import fs from 'node:fs';
const base='http://localhost:3600/astitva';
const out='/tmp/claude-0/-home-user-astitva/0b0a9122-2acd-5cd6-b743-ba52a603cce4/scratchpad/qa/persona/';
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['iPhone 14'], defaultBrowserType: undefined });
const p = await ctx.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push('console '+m.text().slice(0,200))});
p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
async function folds(tag, max=8){
  const H = await p.evaluate(()=>document.body.scrollHeight);
  let i=0; for(let y=0;y<H && i<max;y+=760,i++){ await p.evaluate(y=>scrollTo(0,y),y); await p.waitForTimeout(350); await p.screenshot({path:`${out}p1-${tag}-f${i}.png`}); }
  await p.evaluate(()=>scrollTo(0,0)); await p.waitForTimeout(200);
  console.log(`[${tag}] height=${H} folds=${Math.ceil(H/760)}`);
}
async function dump(tag, n=4000){ console.log(`==== ${tag} ${p.url()}\n`+(await p.evaluate(()=>document.querySelector('main')?.innerText||document.body.innerText)).slice(0,n)); }
await p.goto(base+'/',{waitUntil:'networkidle'}); await p.waitForTimeout(800);
await p.screenshot({path:out+'p1-home-5s.png'}); await folds('home',10);
// header on mobile
console.log('HEADER', await p.evaluate(()=>document.querySelector('header')?.innerText));
await p.goto(base+'/collections/',{waitUntil:'networkidle'}); await dump('collections',2500); await folds('collections',6);
await p.goto(base+'/collections/luxury-gifting/',{waitUntil:'networkidle'}); await dump('lux',4000); await folds('lux',8);
console.log('LUXLINKS', await p.evaluate(()=>[...new Set([...document.querySelectorAll('main a')].map(a=>a.getAttribute('href')+' | '+a.innerText.trim().replace(/\s+/g,' ').slice(0,60)))].join('\n')));
console.log('ERRS',errs);
await b.close();
