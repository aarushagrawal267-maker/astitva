import { chromium, devices } from '@playwright/test';
const base='http://localhost:3600/astitva';
const out='/tmp/claude-0/-home-user-astitva/0b0a9122-2acd-5cd6-b743-ba52a603cce4/scratchpad/qa/persona/';
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['iPhone 14'] });
const p = await ctx.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push('console '+m.text().slice(0,200))});
p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
p.on('request', r => { const u=r.url(); if(!u.startsWith('http://localhost')) console.log('EXT REQ', r.method(), u.slice(0,120)); });
async function folds(tag, max=8){
  const H = await p.evaluate(()=>document.body.scrollHeight);
  let i=0; for(let y=0;y<H && i<max;y+=760,i++){ await p.evaluate(y=>scrollTo(0,y),y); await p.waitForTimeout(350); await p.screenshot({path:`${out}p1-${tag}-f${i}.png`}); }
  await p.evaluate(()=>scrollTo(0,0)); await p.waitForTimeout(200);
  console.log(`[${tag}] height=${H}`);
}
async function dump(tag, n=6000){ console.log(`==== ${tag} ${p.url()}\n`+(await p.evaluate(()=>document.querySelector('main')?.innerText||document.body.innerText)).slice(0,n)); }
await p.goto(base+'/collections/luxury-gifting/',{waitUntil:'networkidle'});
await p.getByRole('button',{name:/Reject non-essential/}).click(); await p.waitForTimeout(300);
await p.screenshot({path:out+'p1-lux-nocookie.png'});
// price filter options
console.log('SELECTS', await p.evaluate(()=>[...document.querySelectorAll('main select')].map(s=>(s.getAttribute('aria-label')||s.name)+': '+[...s.options].map(o=>o.text).join(' / ')).join('\n')));
await p.getByRole('link',{name:'Dhokra tribal couple'}).first().click();
await p.waitForLoadState('networkidle'); await p.waitForTimeout(600);
await p.screenshot({path:out+'p1-piece-5s.png'});
await dump('piece',7000); await folds('piece',12);
console.log('BUTTONS', await p.evaluate(()=>[...document.querySelectorAll('main button, main a')].map(a=>a.tagName+' '+(a.getAttribute('href')||'')+' | '+a.innerText.trim().replace(/\s+/g,' ').slice(0,60)).filter(s=>s.length>6).join('\n')));
console.log('ERRS',errs);
await b.close();
