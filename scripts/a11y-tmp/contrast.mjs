import { chromium } from '@playwright/test';
import sharp from 'sharp';
import fs from 'node:fs';
const BASE = 'http://localhost:3600/astitva';
const routes = process.argv[2] ? process.argv[2].split(',') : ['/', '/collections/', '/collections/home-decor/', '/piece/saraswati-wood-carving/', '/artisans/', '/collaborations/', '/contact/', '/bespoke/', '/checkout/', '/account/', '/verify/', '/about/', '/journal/'];
const W = +(process.env.W||1280), H = +(process.env.H||900);
const lum = ([r,g,b]) => { const f = c => { c/=255; return c<=0.03928? c/12.92 : ((c+0.055)/1.055)**2.4; }; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
const cr = (a,b) => { const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p); return (x+0.05)/(y+0.05); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: W, height: H }, reducedMotion: 'reduce', deviceScaleFactor: 1 });
const page = await ctx.newPage();
const results = [];
for (const r of routes) {
  await page.goto(BASE + r, { waitUntil: 'networkidle' });
  // scroll to trigger lazy/reveal
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += 600) { await page.evaluate(y => window.scrollTo(0, y), y); await page.waitForTimeout(60); }
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(600);
  const items = await page.evaluate(() => {
    const out = []; const seen = new Set();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n; while ((n = walker.nextNode())) {
      if (!n.textContent.trim()) continue;
      const el = n.parentElement; if (!el || seen.has(el)) continue; seen.add(el);
      if (el.closest('[aria-hidden="true"]') && !el.closest('header')) {}
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      const range = document.createRange(); range.selectNodeContents(n);
      const rect = range.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      // clipped (sr-only)?
      let op = 1, p = el, clipped = false;
      while (p && p !== document.documentElement) { const s = getComputedStyle(p); op *= +s.opacity; if (s.clip === 'rect(0px, 0px, 0px, 0px)' || (s.clipPath && s.clipPath.includes('inset(50%'))) clipped = true; if ((s.overflow==='hidden') && p.getBoundingClientRect().width<=1) clipped = true; p = p.parentElement; }
      if (clipped || op < 0.05) continue;
      const isSvg = el instanceof SVGElement;
      const color = isSvg ? cs.fill : cs.color;
      const sel = (() => { const parts=[]; let e=el; for(let i=0;i<4&&e&&e!==document.body;i++){ let s=e.tagName.toLowerCase(); if(e.id) {s+='#'+e.id; parts.unshift(s); break;} const c=(e.getAttribute('class')||'').trim().split(/\s+/).filter(Boolean).slice(0,2); if(c.length) s+='.'+c.join('.'); parts.unshift(s); e=e.parentElement;} return parts.join(' > '); })();
      out.push({ text: n.textContent.trim().slice(0,50), sel, color, op, fs: parseFloat(cs.fontSize), fw: +cs.fontWeight, x: rect.left + scrollX, y: rect.top + scrollY, w: rect.width, h: rect.height, fixed: false });
    }
    return out;
  });
  await page.addStyleTag({ content: `*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important;text-decoration-color:transparent!important} svg text{fill:transparent!important} input::placeholder,textarea::placeholder{color:transparent!important}` });
  await page.waitForTimeout(200);
  const buf = await page.screenshot({ fullPage: true });
  const img = sharp(buf); const meta = await img.metadata();
  const raw = await img.removeAlpha().raw().toBuffer();
  for (const it of items) {
    const m = it.color.match(/rgba?\(([^)]+)\)/); if (!m) continue;
    const [cr_, cg, cb, ca = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    const a = ca * it.op;
    const x0 = Math.max(0, Math.floor(it.x)), y0 = Math.max(0, Math.floor(it.y)), x1 = Math.min(meta.width-1, Math.ceil(it.x+it.w)), y1 = Math.min(meta.height-1, Math.ceil(it.y+it.h));
    if (x1 <= x0 || y1 <= y0) continue;
    let worst = 99, best = 0, worstBg; const stepX = Math.max(1, Math.floor((x1-x0)/40)), stepY = Math.max(1, Math.floor((y1-y0)/10));
    const ratios = [];
    for (let y = y0; y <= y1; y += stepY) for (let x = x0; x <= x1; x += stepX) {
      const i = (y*meta.width + x)*3; const bg = [raw[i], raw[i+1], raw[i+2]];
      const fg = [cr_*a + bg[0]*(1-a), cg*a + bg[1]*(1-a), cb*a + bg[2]*(1-a)];
      const c = cr(fg, bg); ratios.push(c); if (c < worst) { worst = c; worstBg = bg; } if (c > best) best = c;
    }
    ratios.sort((p,q)=>p-q); const p10 = ratios[Math.floor(ratios.length*0.1)];
    const large = it.fs >= 24 || (it.fs >= 18.66 && it.fw >= 700);
    const need = large ? 3 : 4.5;
    if (p10 < need) results.push({ route: r, ...it, a: +a.toFixed(2), p10: +p10.toFixed(2), worst: +worst.toFixed(2), best: +best.toFixed(2), worstBg: '#'+worstBg.map(v=>v.toString(16).padStart(2,'0')).join(''), need });
  }
}
fs.writeFileSync(process.env.OUT || '/home/user/astitva/scripts/a11y-tmp/contrast-out.json', JSON.stringify(results, null, 1));
for (const r of results) console.log(`${r.route} | ${r.sel} | "${r.text}" | ${r.color} a=${r.a} fs=${r.fs} | p10=${r.p10} worst=${r.worst} bg=${r.worstBg} need ${r.need}`);
await browser.close();
