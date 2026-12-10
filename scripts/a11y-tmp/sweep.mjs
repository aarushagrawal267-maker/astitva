import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const BASE = 'http://localhost:3600/astitva';
const routes = ['/', '/collections/', '/collections/home-decor/', '/piece/saraswati-wood-carving/', '/artisans/', '/collaborations/', '/contact/', '/bespoke/', '/checkout/', '/account/', '/verify/', '/about/', '/journal/'];
const b = await chromium.launch();
const ctx = await b.newContext({viewport:{width:320,height:256}, reducedMotion:'no-preference'});
await ctx.addInitScript(() => { try { localStorage.setItem('astitva_consent', 'v1.a0'); } catch {} });
const p = await ctx.newPage();
console.log('== Reflow 320x256 + text spacing');
for (const r of routes) {
  await p.goto(BASE + r, { waitUntil: 'networkidle' }); await p.waitForTimeout(300);
  const reflow = await p.evaluate(() => { const sw = document.documentElement.scrollWidth; const off = [...document.querySelectorAll('body *')].filter(e => { const rr = e.getBoundingClientRect(); const cs = getComputedStyle(e); return rr.right > innerWidth + 2 && rr.width > 0 && cs.visibility !== 'hidden' && !e.closest('[inert],[aria-hidden=true],[hidden]') && cs.position !== 'fixed'; }).slice(0,4).map(e => e.tagName.toLowerCase() + '.' + e.className.toString().split(' ')[0] + ` r=${Math.round(e.getBoundingClientRect().right)}`); return { sw, iw: innerWidth, off }; });
  await p.addStyleTag({ content: '*{line-height:1.5!important;letter-spacing:0.12em!important;word-spacing:0.16em!important} p{margin-bottom:2em!important}' });
  await p.waitForTimeout(200);
  const clip = await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => { const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || e.closest('[inert],[hidden],.sr-only') || !e.innerText?.trim() || e.children.length > 3) return false; const ov = /(hidden|clip)/.test(cs.overflow + cs.overflowX + cs.overflowY); return ov && (e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 2) && e.clientHeight > 4 && !/ellipsis/.test(cs.textOverflow) && !/sr-only|visually/.test(e.className); }).slice(0,5).map(e => `${e.tagName.toLowerCase()}.${e.className.toString().split(' ')[0]} "${e.innerText.trim().slice(0,30)}" ${e.scrollWidth}x${e.scrollHeight} in ${e.clientWidth}x${e.clientHeight}`));
  console.log(r, `scrollWidth=${reflow.sw}`, reflow.sw > 322 ? 'HSCROLL ' + reflow.off.join(', ') : 'ok', clip.length ? '| spacing-clip: ' + clip.join(' ; ') : '');
}
await ctx.close();
const c2 = await b.newContext({viewport:{width:1280,height:900}});
await c2.addInitScript(() => { try { localStorage.setItem('astitva_consent', 'v1.a0'); } catch {} });
const q = await c2.newPage();
console.log('\n== Titles / lang / target size / best-practice');
const titles = {};
for (const r of routes) {
  await q.goto(BASE + r, { waitUntil: 'networkidle' });
  const t = await q.title(); titles[t] = (titles[t]||[]).concat(r);
  const small = await q.evaluate(() => [...document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=tab],summary')].filter(e => { const rr = e.getBoundingClientRect(); const cs = getComputedStyle(e); if (rr.width === 0 || cs.visibility === 'hidden' || e.closest('[inert],[hidden]')) return false; if (rr.width >= 24 && rr.height >= 24) return false; // inline-in-sentence exception
      const pt = e.parentElement; if (cs.display === 'inline' && pt && /^(P|LI|DD|SPAN)$/.test(pt.tagName) && pt.innerText.length > e.innerText.length + 15) return false;
      // spacing: 24px circle centred on target must not intersect others
      const cx = rr.x + rr.width/2, cy = rr.y + rr.height/2;
      const others = [...document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea')].filter(o => o !== e && !o.contains(e) && !e.contains(o) && o.getBoundingClientRect().width > 0);
      const clash = others.some(o => { const or = o.getBoundingClientRect(); const dx = Math.max(or.left - cx, 0, cx - or.right), dy = Math.max(or.top - cy, 0, cy - or.bottom); return Math.hypot(dx, dy) < 12; });
      return clash; }).map(e => `${e.tagName.toLowerCase()}.${e.className.toString().split(' ')[0]} "${(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,20)}" ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
  const lang = await q.evaluate(() => document.documentElement.lang);
  const bp = await new AxeBuilder({ page: q }).withTags(['best-practice']).analyze();
  console.log(r, `title="${t}" lang=${lang}`, small.length ? '| SMALL: ' + small.slice(0,6).join(', ') : '', bp.violations.length ? '| BP: ' + bp.violations.map(v => `${v.id}(${v.nodes.length}: ${v.nodes.slice(0,2).map(n => n.target.join(' ')).join(' ; ')})`).join(' ') : '');
}
for (const [t, rs] of Object.entries(titles)) if (rs.length > 1) console.log('DUP TITLE', t, rs);
// skip link
await q.goto(BASE + '/', { waitUntil: 'networkidle' });
await q.keyboard.press('Tab');
console.log('\nfirst tab:', await q.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); return `${a.outerHTML.slice(0,120)} visible=${r.width>1 && r.top>=0 && r.top < innerHeight} rect=${[r.x,r.y,r.width,r.height].map(Math.round)}`; }));
await q.keyboard.press('Enter'); await q.waitForTimeout(300);
console.log('after skip Enter focus:', await q.evaluate(() => document.activeElement.outerHTML.slice(0,100)));
await q.keyboard.press('Tab');
console.log('next Tab focus:', await q.evaluate(() => document.activeElement.outerHTML.slice(0,140) + ' inMain=' + !!document.activeElement.closest('main')));
// autoplay / motion
await q.goto(BASE + '/', { waitUntil: 'networkidle' });
console.log('anims on home (no reduced pref):', await q.evaluate(() => document.getAnimations().filter(a => a.effect?.getTiming().iterations === Infinity).map(a => (a.animationName||'anim') + ' on ' + a.effect.target?.className?.toString().slice(0,30)).slice(0,8)));
console.log('videos:', await q.evaluate(() => [...document.querySelectorAll('video')].map(v => `autoplay=${v.autoplay} loop=${v.loop} dur=${v.duration} controls=${v.controls}`)));
await b.close();
