import { chromium, devices } from '@playwright/test';
const base='http://localhost:3600/astitva';
const out='/tmp/claude-0/-home-user-astitva/0b0a9122-2acd-5cd6-b743-ba52a603cce4/scratchpad/qa/persona/';
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['iPhone 14'] });
await ctx.addInitScript(() => { try { localStorage.setItem('astitva.consent', JSON.stringify({ necessary: true, analytics: false, ts: 1 })); } catch {} });
const p = await ctx.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push('console '+m.text().slice(0,200))});
p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
p.on('request', r => { const u=r.url(); if(!u.startsWith('http://localhost')) console.log('EXT REQ', r.method(), u.slice(0,140)); });
await p.route(/formsubmit\.co|razorpay|stripe/, r=>{ console.log('BLOCKED', r.request().method(), r.request().url(), (r.request().postData()||'').slice(0,800)); r.fulfill({status:200, contentType:'application/json', body:'{"success":"true"}'}); });
async function folds(tag, max=12){
  const H = await p.evaluate(()=>document.body.scrollHeight);
  let i=0; for(let y=0;y<H && i<max;y+=760,i++){ await p.evaluate(y=>scrollTo(0,y),y); await p.waitForTimeout(300); await p.screenshot({path:`${out}p1-${tag}-f${i}.png`}); }
  await p.evaluate(()=>scrollTo(0,0)); console.log(`[${tag}] height=${H}`);
}
async function dump(tag, n=6000){ console.log(`==== ${tag} ${p.url()}\n`+(await p.evaluate(()=>document.querySelector('main')?.innerText||document.body.innerText)).slice(0,n)); }
await p.goto(base+'/piece/dhokra-tribal-couple/',{waitUntil:'networkidle'});
await p.getByRole('button',{name:'Place order'}).first().click();
await p.waitForTimeout(1500);
console.log('URL after place order', p.url());
await p.screenshot({path:out+'p1-after-place.png'});
await dump('after-place',4000);
if(!p.url().includes('checkout')) { await p.goto(base+'/checkout/',{waitUntil:'networkidle'}); }
await p.waitForTimeout(800);
await p.screenshot({path:out+'p1-checkout-5s.png'});
await dump('checkout',8000); await folds('checkout',12);
console.log('FIELDS', await p.evaluate(()=>[...document.querySelectorAll('main input, main select, main textarea, main button')].map(e=>`${e.tagName} name=${e.name||''} type=${e.type||''} req=${e.required} label=${(e.labels?.[0]?.innerText||e.getAttribute('aria-label')||e.innerText||'').trim().replace(/\s+/g,' ').slice(0,60)} ac=${e.autocomplete||''} im=${e.inputMode||''}`).join('\n')));
console.log('ERRS',errs);
await b.close();
