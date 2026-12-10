import { chromium } from '@playwright/test';
const BASE = 'http://localhost:3600/astitva';
const routes = ['/', '/collections/', '/collections/home-decor/', '/piece/saraswati-wood-carving/', '/artisans/', '/collaborations/', '/contact/', '/bespoke/', '/checkout/', '/account/', '/verify/', '/about/', '/journal/'];
const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:1280,height:900}, reducedMotion:'reduce'});
await ctx.addInitScript(() => { try { localStorage.setItem('astitva_consent', 'v1.a0'); } catch {} });
const p = await ctx.newPage();
for (const r of routes) {
  await p.goto(BASE + r, { waitUntil: 'networkidle' });
  const res = await p.evaluate(() => {
    const lum = s => { const m = s.match(/[\d.]+/g).map(Number); const f = c => { c/=255; return c<=0.03928? c/12.92 : ((c+0.055)/1.055)**2.4; }; return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2]); };
    const cr = (a,b) => { const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p); return (x+0.05)/(y+0.05); };
    const out = [];
    for (const a of document.querySelectorAll('a[href], button')) {
      if (a.tagName === 'BUTTON' && !/link/.test(a.className)) continue;
      const block = a.parentElement.closest('p, li, dd, td, figcaption, blockquote, span, div');
      if (!block) continue;
      // has surrounding non-link text in same block?
      let other = '';
      const w = document.createTreeWalker(block, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) { if (!n.parentElement.closest('a, button')) other += n.textContent; }
      if (other.trim().length < 15) continue;
      const cs = getComputedStyle(a); const bcs = getComputedStyle(block);
      const r = a.getBoundingClientRect(); if (r.width === 0) continue;
      // check link and text on same line region: block is inline text context
      const deco = cs.textDecorationLine;
      let decoInner = deco; for (const c of a.querySelectorAll('*')) { const d = getComputedStyle(c).textDecorationLine; if (d !== 'none') decoInner = d; }
      const ratio = cr(cs.color, bcs.color);
      const bold = +cs.fontWeight - +bcs.fontWeight;
      if (decoInner === 'none') out.push({ text: a.innerText.trim().slice(0,40), cls: a.className.toString().slice(0,40), parent: block.tagName.toLowerCase() + '.' + (block.className.toString().split(' ')[0]||''), linkColor: cs.color, textColor: bcs.color, ratio: +ratio.toFixed(2), boldDiff: bold, other: other.trim().slice(0,60) });
    }
    return out;
  });
  for (const x of res) console.log(r, '|', JSON.stringify(x));
}
await b.close();
