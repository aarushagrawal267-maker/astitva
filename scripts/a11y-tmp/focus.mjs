import { chromium } from '@playwright/test';
import sharp from 'sharp';
import fs from 'node:fs';
const BASE = 'http://localhost:3600/astitva';
const routes = process.argv[2] ? process.argv[2].split(',') : ['/', '/collections/', '/collections/home-decor/', '/piece/saraswati-wood-carving/', '/artisans/', '/collaborations/', '/contact/', '/bespoke/', '/checkout/', '/account/', '/verify/', '/about/', '/journal/'];
const W = +(process.env.W||1280), H = +(process.env.H||900);
const CONSENT = process.env.CONSENT !== '0';
const lum = ([r,g,b]) => { const f = c => { c/=255; return c<=0.03928? c/12.92 : ((c+0.055)/1.055)**2.4; }; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
const crt = (a,b) => { const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p); return (x+0.05)/(y+0.05); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: W, height: H }, reducedMotion: 'reduce' });
if (CONSENT) await ctx.addInitScript(() => { try { localStorage.setItem('astitva_consent', 'v1.a0'); } catch {} });
const page = await ctx.newPage();
const report = [];
async function raw(clip) { const b = await page.screenshot({ clip }); const { data, info } = await sharp(b).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, info }; }
for (const r of routes) {
  await page.goto(BASE + r, { waitUntil: 'networkidle' }); await page.waitForTimeout(500);
  await page.mouse.click(2, 2).catch(()=>{}); // neutral
  await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0,0); });
  const seen = []; let prevKey = null, repeats = 0;
  for (let i = 0; i < 140; i++) {
    await page.keyboard.press('Tab'); await page.waitForTimeout(60);
    const info = await page.evaluate(() => {
      const el = document.activeElement; if (!el || el === document.body) return null;
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      const sel = (() => { const parts=[]; let e=el; for(let i=0;i<3&&e&&e!==document.body;i++){ let s=e.tagName.toLowerCase(); if(e.id && !/^_R_/.test(e.id)) {s+='#'+e.id;} const c=(e.getAttribute('class')||'').trim().split(/\s+/).filter(Boolean).slice(0,2); if(c.length) s+='.'+c.join('.'); parts.unshift(s); e=e.parentElement;} return parts.join(' > '); })();
      const name = (el.getAttribute('aria-label') || el.innerText || el.value || el.getAttribute('name') || '').trim().replace(/\s+/g,' ').slice(0,40);
      // obscured test
      const pts = [[.5,.5],[.15,.15],[.85,.15],[.15,.85],[.85,.85]];
      let covered = 0, coverer = null;
      for (const [fx,fy] of pts) { const x = r.left + r.width*fx, y = r.top + r.height*fy; if (x<0||y<0||x>innerWidth||y>innerHeight) { covered++; coverer='offscreen'; continue; } const t = document.elementFromPoint(x,y); if (t && !el.contains(t) && !t.contains(el) && !(el.labels && [...el.labels].some(l=>l.contains(t)))) { covered++; coverer = t.closest('[class]')?.className?.toString().slice(0,40) || t.tagName; } }
      return { sel, name, tag: el.tagName, key: sel+'|'+name+'|'+Math.round(r.top+scrollY)+'|'+Math.round(r.left), rect: [r.left, r.top, r.width, r.height], outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} off ${cs.outlineOffset}`, shadow: cs.boxShadow.slice(0,80), covered, coverer, vw: innerWidth, vh: innerHeight };
    });
    if (!info) { report.push({ route: r, i, issue: 'focus on body' }); continue; }
    if (info.key === prevKey) { repeats++; if (repeats > 3) { report.push({ route: r, i, issue: 'possible trap', ...info }); break; } } else repeats = 0;
    if (seen.includes(info.key)) break; // wrapped
    seen.push(info.key); prevKey = info.key;
    const [x, y, w, h] = info.rect; const pad = 10;
    const clip = { x: Math.max(0, x - pad), y: Math.max(0, y - pad), width: Math.min(info.vw, x + w + pad) - Math.max(0, x - pad), height: Math.min(info.vh, y + h + pad) - Math.max(0, y - pad) };
    let changed = 0, maxC = 1, total = 0;
    if (clip.width > 2 && clip.height > 2) {
      const A = await raw(clip);
      await page.evaluate(() => { const el = document.activeElement; window.__f = el; el.blur(); });
      await page.waitForTimeout(80);
      const B = await raw(clip);
      await page.evaluate(() => window.__f.focus({ preventScroll: true }));
      await page.waitForTimeout(40);
      const n = Math.min(A.data.length, B.data.length) / 3; total = n;
      for (let p = 0; p < n; p++) { const a = [A.data[p*3],A.data[p*3+1],A.data[p*3+2]], b = [B.data[p*3],B.data[p*3+1],B.data[p*3+2]]; if (Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2]) > 24) { changed++; const c = crt(a,b); if (c > maxC) maxC = c; } }
    }
    const perim = 2*(w+h);
    const entry = { route: r, i, ...info, changed, perim: Math.round(perim), maxC: +maxC.toFixed(2) };
    if (info.covered >= 5 || changed < perim * 0.5 || maxC < 3) entry.flag = true;
    report.push(entry);
  }
  console.log(r, 'stops:', seen.length, 'flagged:', report.filter(e => e.route === r && (e.flag || e.issue)).length);
}
fs.writeFileSync(process.env.OUT || '/home/user/astitva/scripts/a11y-tmp/focus-out.json', JSON.stringify(report, null, 1));
for (const e of report.filter(e => e.flag || e.issue)) console.log(`${e.route} #${e.i} ${e.issue||''} ${e.sel} "${e.name}" changed=${e.changed}/${e.perim} maxC=${e.maxC} covered=${e.covered} by ${e.coverer} | ${e.outline} | ${e.shadow} | rect=${e.rect?.map(Math.round)}`);
await browser.close();
