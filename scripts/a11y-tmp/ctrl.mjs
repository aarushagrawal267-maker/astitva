import { chromium } from '@playwright/test';
const BASE = 'http://localhost:3600/astitva';
const routes = ['/', '/collections/', '/collections/home-decor/', '/piece/saraswati-wood-carving/', '/artisans/', '/collaborations/', '/contact/', '/bespoke/', '/checkout/', '/account/', '/verify/', '/about/', '/journal/'];
const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:1280,height:900}, reducedMotion:'reduce'});
await ctx.addInitScript(() => { try { localStorage.setItem('astitva_consent', 'v1.a0'); } catch {} });
const p = await ctx.newPage();
const seen = new Set();
for (const r of routes) {
  await p.goto(BASE + r, { waitUntil: 'networkidle' });
  const res = await p.evaluate(() => {
    const rgb = s => { const m = s.match(/[\d.]+/g)?.map(Number); return m; };
    const lum = m => { const f = c => { c/=255; return c<=0.03928? c/12.92 : ((c+0.055)/1.055)**2.4; }; return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2]); };
    const cr = (a,b) => { const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p); return (x+0.05)/(y+0.05); };
    const bgOf = e => { let x = e; while (x) { const c = rgb(getComputedStyle(x).backgroundColor); if (c && (c[3] === undefined || c[3] > 0.5)) return c; x = x.parentElement; } return [57,12,34]; };
    const out = [];
    const els = [...document.querySelectorAll('input:not([type=hidden]), select, textarea, .checkbox-control, .radio-control, [role=switch], [role=tab]')].filter(e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 4 && r.height > 4 && cs.visibility !== 'hidden' && cs.opacity !== '0'; });
    for (const e of els) {
      const cs = getComputedStyle(e);
      const outer = bgOf(e.parentElement);
      const own = rgb(cs.backgroundColor); const ownBg = own && (own[3] === undefined || own[3] > 0.5) ? own : outer;
      const sides = ['Top','Right','Bottom','Left'].map(s => ({ w: parseFloat(cs['border'+s+'Width']), c: rgb(cs['border'+s+'Color']) })).filter(s => s.w > 0 && s.c && (s.c[3] === undefined || s.c[3] > 0));
      const best = Math.max(cr(ownBg, outer), ...sides.map(s => cr(s.c, outer)), ...sides.map(s => cr(s.c, ownBg)));
      out.push({ k: `${e.tagName.toLowerCase()}${e.type ? '['+e.type+']' : ''}.${(e.className||'').toString().split(' ')[0]}${e.getAttribute('role') ? '[role='+e.getAttribute('role')+']' : ''}`, name: (e.name || e.getAttribute('aria-label') || e.innerText || '').slice(0,25), border: sides.map(s => `${s.w}px rgb(${s.c.slice(0,3)})`).join(';') || 'none', own: `rgb(${ownBg.slice(0,3)})`, outer: `rgb(${outer.slice(0,3)})`, best: +best.toFixed(2), sel: e.getAttribute('aria-selected') });
    }
    return out;
  });
  for (const x of res) { const key = x.k + x.border + x.own + x.outer + x.sel; if (seen.has(key)) continue; seen.add(key); console.log(`${r} | ${x.k} "${x.name.trim()}" sel=${x.sel} | border ${x.border} | fill ${x.own} on ${x.outer} | best=${x.best}${x.best < 3 ? '  <-- LOW' : ''}`); }
}
await b.close();
