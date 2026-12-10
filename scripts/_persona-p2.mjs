import { chromium, devices } from '@playwright/test';
const base='http://localhost:3600/astitva';
const out='/tmp/claude-0/-home-user-astitva/0b0a9122-2acd-5cd6-b743-ba52a603cce4/scratchpad/qa/persona/';
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['Galaxy S9+'], viewport:{width:390,height:780}, deviceScaleFactor:2.75 });
const p = await ctx.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push('console '+m.text().slice(0,200))});
p.on('request', r => { const u=r.url(); if(!u.startsWith('http://localhost')) console.log('EXT REQ', r.method(), u.slice(0,140)); });
await p.route(/formsubmit\.co/, r=>{ console.log('INTERCEPTED', r.request().method(), r.request().url(), '\n', (r.request().postData()||'').slice(0,2500)); r.fulfill({status:200, contentType:'application/json', body:'{"success":"true"}'}); });
// piece page with cookie banner present (first visit)
await p.goto(base+'/piece/dhokra-tribal-couple/',{waitUntil:'networkidle'}); await p.waitForTimeout(800);
await p.screenshot({path:out+'p2-piece-banner.png'});
const ov = await p.evaluate(()=>{const a=document.querySelector('.consent-panel')?.getBoundingClientRect(); const bar=document.querySelector('.pc-bar')?.getBoundingClientRect(); return {banner:a&&[a.top,a.bottom,a.height], bar:bar&&[bar.top,bar.bottom], vh:innerHeight};});
console.log('OVERLAP', JSON.stringify(ov));
// Home: how does an artisan find collaborations?
await p.goto(base+'/',{waitUntil:'networkidle'});
await p.getByRole('button',{name:/Reject non-essential/}).click();
await p.waitForTimeout(300);
await p.screenshot({path:out+'p2-home-5s.png'});
await p.evaluate(()=>scrollTo(0,700)); await p.waitForTimeout(300); await p.screenshot({path:out+'p2-home-f1.png'});
await p.evaluate(()=>scrollTo(0,0));
await p.getByRole('button',{name:'Menu'}).click(); await p.waitForTimeout(500);
await p.screenshot({path:out+'p2-menu.png'});
console.log('MENU', await p.evaluate(()=>[...document.querySelectorAll('[role=dialog] a, nav a')].filter(a=>a.offsetParent).map(a=>a.innerText.trim().replace(/\s+/g,' ')).join(' | ')));
await p.getByRole('link',{name:'Collaborations'}).first().click(); await p.waitForLoadState('networkidle'); await p.waitForTimeout(600);
console.log('URL', p.url());
await p.screenshot({path:out+'p2-collab-5s.png'});
console.log(await p.evaluate(()=>document.querySelector('main').innerText.slice(0,6000)));
const H = await p.evaluate(()=>document.body.scrollHeight); console.log('H',H);
for(let y=0,i=0;y<H&&i<14;y+=700,i++){ await p.evaluate(y=>scrollTo(0,y),y); await p.waitForTimeout(250); await p.screenshot({path:`${out}p2-collab-f${i}.png`}); }
console.log('CONTROLS', await p.evaluate(()=>[...document.querySelectorAll('main [role=tab], main input, main select, main textarea, main button')].map(e=>`${e.tagName} role=${e.getAttribute('role')||''} name=${e.name||''} type=${e.type||''} req=${e.required} label=${(e.labels?.[0]?.innerText||e.getAttribute('aria-label')||e.innerText||e.placeholder||'').trim().replace(/\s+/g,' ').slice(0,70)} vis=${!!e.offsetParent} h=${Math.round(e.getBoundingClientRect().height)}`).join('\n')));
console.log('ERRS',errs);
await b.close();
