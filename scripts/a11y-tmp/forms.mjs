import { chromium } from '@playwright/test';
import sharp from 'sharp';
const BASE = 'http://localhost:3600/astitva';
const W = +(process.env.W||1280);
const lum = ([r,g,b]) => { const f = c => { c/=255; return c<=0.03928? c/12.92 : ((c+0.055)/1.055)**2.4; }; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
const crt = (a,b) => { const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p); return (x+0.05)/(y+0.05); };
const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:W,height:900}, reducedMotion:'reduce'});
await ctx.addInitScript(() => { try { localStorage.setItem('astitva_consent', 'v1.a0'); } catch {} });
const p = await ctx.newPage();
const S = '/tmp/claude-0/-home-user-astitva/0b0a9122-2acd-5cd6-b743-ba52a603cce4/scratchpad/';
const targets = [['/contact/', null], ['/bespoke/', null], ['/collaborations/', 0], ['/collaborations/', 1], ['/collaborations/', 2], ['/checkout/', null], ['/account/', null], ['/verify/', null], ['/artisans/', null]];
for (const [route, tab] of targets) {
  await p.goto(BASE + route, { waitUntil: 'networkidle' }); await p.waitForTimeout(400);
  if (tab !== null) { await p.locator('[role=tab]').nth(tab).click(); await p.waitForTimeout(400); }
  const forms = await p.evaluate(() => [...document.querySelectorAll('main form')].filter(f => f.getBoundingClientRect().height > 0).map((f, i) => { f.setAttribute('data-ft', i); const s = f.querySelector('button[type=submit], button:not([type]), input[type=submit]'); return { i, novalidate: f.noValidate, fields: f.querySelectorAll('input:not([type=hidden]),select,textarea').length, submit: s ? s.innerText.trim() : null, required: f.querySelectorAll('[required],[aria-required=true]').length }; }));
  console.log(`\n== ${route}${tab!==null?' tab'+tab:''} forms:`, JSON.stringify(forms));
  for (const f of forms) {
    if (!f.submit) continue;
    const before = await p.evaluate(() => document.activeElement?.outerHTML.slice(0,60));
    const btn = p.locator(`form[data-ft="${f.i}"]`).locator('button[type=submit], button:not([type]), input[type=submit]').first();
    await btn.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
    const res = await p.evaluate((i) => {
      const form = document.querySelector(`form[data-ft="${i}"]`);
      const a = document.activeElement;
      const invalid = [...form.querySelectorAll('[aria-invalid=true]')].map(e => { const ids = (e.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean); const desc = ids.map(id => document.getElementById(id)?.innerText?.trim()).filter(Boolean).join(' / '); const cs = getComputedStyle(e); return { name: e.name || e.id, desc: desc.slice(0,80), border: cs.borderColor, label: e.labels?.[0]?.innerText.trim().slice(0,30) }; });
      const nativeInvalid = [...form.querySelectorAll(':invalid')].filter(e => e.tagName !== 'FORM' && e.tagName !== 'FIELDSET').length;
      const errEls = [...document.querySelectorAll('main [role=alert], main [id*=err], main [class*=error], main .text-error-text, main [class*=field-error], main [data-error]')].filter(e => e.innerText.trim() && e.getBoundingClientRect().height > 0).map(e => { const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return { text: e.innerText.trim().slice(0,60), color: cs.color, fs: cs.fontSize, fw: cs.fontWeight, role: e.getAttribute('role'), live: e.getAttribute('aria-live'), tabindex: e.getAttribute('tabindex'), rect: [r.x+scrollX, r.y+scrollY, r.width, r.height] }; });
      return { focus: a ? (a.tagName + ' ' + (a.name||a.id||a.innerText||'').slice(0,40)) : null, invalid, nativeInvalid, errEls };
    }, f.i);
    console.log(`  form ${f.i} [${f.submit}] novalidate=${f.novalidate} required=${f.required} -> focus after submit: ${res.focus}; native :invalid=${res.nativeInvalid}`);
    for (const inv of res.invalid) console.log(`    aria-invalid: ${inv.name} label="${inv.label}" border=${inv.border} desc="${inv.desc}"`);
    // contrast of error text via pixel sampling
    for (const e of res.errEls.slice(0, 12)) {
      const clip = { x: Math.max(0,e.rect[0]), y: Math.max(0,e.rect[1]), width: Math.max(4, Math.min(e.rect[2], W - e.rect[0])), height: Math.max(4, e.rect[3]) };
      await p.evaluate(y => window.scrollTo(0, Math.max(0, y - 200)), e.rect[1]);
      await p.waitForTimeout(80);
      const sy = await p.evaluate(() => scrollY);
      const buf = await p.screenshot({ clip: { ...clip, y: clip.y - sy } });
      const { data } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      // background = most frequent colour
      const freq = {}; for (let k = 0; k < data.length; k += 3) { const key = data[k]+','+data[k+1]+','+data[k+2]; freq[key] = (freq[key]||0)+1; }
      const bg = Object.entries(freq).sort((a,b)=>b[1]-a[1])[0][0].split(',').map(Number);
      const fg = e.color.match(/[\d.]+/g).slice(0,3).map(Number);
      console.log(`    error text "${e.text}" color=${e.color} bg=rgb(${bg}) ratio=${crt(fg,bg).toFixed(2)} fs=${e.fs} role=${e.role} live=${e.live}`);
    }
    await p.screenshot({ path: S + `form-${route.replace(/\//g,'_')}${tab??''}-${f.i}.png`, fullPage: false });
  }
}
await b.close();
