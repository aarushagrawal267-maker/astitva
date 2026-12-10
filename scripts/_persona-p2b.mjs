import { chromium, devices } from '@playwright/test';
const base='http://localhost:3600/astitva';
const out='/tmp/claude-0/-home-user-astitva/0b0a9122-2acd-5cd6-b743-ba52a603cce4/scratchpad/qa/persona/';
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['Galaxy S9+'], viewport:{width:390,height:780}, deviceScaleFactor:2.75 });
await ctx.addInitScript(() => { try { localStorage.setItem('astitva_consent','v1.a0'); } catch {} });
const p = await ctx.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push('console '+m.text().slice(0,200))});
p.on('request', r => { const u=r.url(); if(!u.startsWith('http://localhost')) console.log('EXT REQ', r.method(), u.slice(0,140)); });
await p.route(/formsubmit\.co/, r=>{ console.log('INTERCEPTED', r.request().method(), r.request().url(), '\n', (r.request().postData()||'').slice(0,2500)); r.fulfill({status:200, contentType:'application/json', body:'{"success":"true"}'}); });
await p.goto(base+'/collaborations/',{waitUntil:'networkidle'}); await p.waitForTimeout(500);
const form = p.locator('form[aria-label="Register to collaborate"]');
await form.getByRole('button',{name:'Register to collaborate'}).click(); await p.waitForTimeout(400);
await p.screenshot({path:out+'p2-collab-empty-submit.png'});
console.log('ERRORS SHOWN', await p.evaluate(()=>document.querySelector('.collab-alert')?.innerText));
const bb = await p.evaluate(()=>{const s=document.querySelector('.collab-form__summary').getBoundingClientRect(); return [s.top, scrollY]});
console.log('summary pos', bb);
// fill as the persona would: phone without +91, capacity in words
await form.getByLabel('Full name or group name').fill('Jhitku Mitki Dhokra Shilp Samiti, Kondagaon');
await form.getByLabel('Craft or art form').fill('Dhokra (bell metal / ghadwa casting)');
await form.getByLabel('Village, district, state').fill('Bhelwapara, Kondagaon, Bastar, Chhattisgarh');
await form.getByLabel('Years of practice or number of artisans').fill('14 artisans, family work 3 generations');
await form.getByLabel('Monthly production capacity').fill('approx 200 small piece or 25 big');
await form.getByLabel('Phone or WhatsApp').fill('94252 18834');
await form.getByLabel('About your work and your goals').fill('हम लोग ढोकरा का काम करते है. Tribal figure, Nandi, lamp, horse banate hai. Direct order chahiye, bich me dalal nahi.');
await p.screenshot({path:out+'p2-collab-filled.png'});
await form.getByRole('button',{name:'Register to collaborate'}).click(); await p.waitForTimeout(1500);
await p.screenshot({path:out+'p2-collab-done.png'});
console.log('DONE', await p.evaluate(()=>document.querySelector('.collab-done')?.innerText));
// partners page
await p.goto(base+'/partners/',{waitUntil:'networkidle'});
console.log('PARTNERS', (await p.evaluate(()=>document.querySelector('main').innerText)).slice(0,2500));
await p.screenshot({path:out+'p2-partners.png'});
console.log('PARTNER LINKS', await p.evaluate(()=>[...document.querySelectorAll('main a')].map(a=>a.getAttribute('href')+' | '+a.innerText.trim().slice(0,50)).join('\n')));
// WhatsApp mention anywhere?
await p.goto(base+'/contact/',{waitUntil:'networkidle'});
console.log('CONTACT wa', await p.evaluate(()=>[...document.querySelectorAll('a')].filter(a=>/wa\.me|whatsapp/i.test(a.href+a.innerText)).map(a=>a.href+' '+a.innerText).join('\n')||'none'));
console.log('ERRS',errs);
await b.close();
