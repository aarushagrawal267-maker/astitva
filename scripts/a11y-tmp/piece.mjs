import { chromium } from '@playwright/test';
const b = await chromium.launch(); const ctx = await b.newContext({viewport:{width:1280,height:900}, reducedMotion:'reduce'});
await ctx.addInitScript(() => { try { localStorage.setItem('astitva_consent', 'v1.a0'); } catch {} });
const p = await ctx.newPage();
const S = '/tmp/claude-0/-home-user-astitva/0b0a9122-2acd-5cd6-b743-ba52a603cce4/scratchpad/';
await p.goto('http://localhost:3600/astitva/piece/saraswati-wood-carving/', {waitUntil:'networkidle'}); await p.waitForTimeout(800);
const info = await p.evaluate(() => {
  const q = s => [...document.querySelectorAll(s)];
  const bgOf = e => { let x = e; while (x) { const c = getComputedStyle(x).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)') return c; x = x.parentElement; } return 'none'; };
  return {
    tabs: q('.pc-tab').map(t => `${t.innerText.trim()} sel=${t.getAttribute('aria-selected')} border=${getComputedStyle(t).borderBottomColor} ${getComputedStyle(t).borderBottomWidth} color=${getComputedStyle(t).color} bg=${bgOf(t)}`),
    swatches: q('.pc-swatch, [data-part]').slice(0,12).map(s => `${s.className}/${s.getAttribute('data-part')} bg=${getComputedStyle(s).backgroundColor} on=${bgOf(s.parentElement)} w=${s.getBoundingClientRect().width} text=${(s.parentElement.innerText||'').trim().slice(0,30)}`),
    quote: q('.pc-quote').map(e => getComputedStyle(e).borderLeftColor),
    save: q('.pc-commission button, .pc-save, button[aria-pressed]').map(e => `${e.innerText.trim().slice(0,20)} pressed=${e.getAttribute('aria-pressed')} label=${e.getAttribute('aria-label')}`),
    viewer: q('[class*=piece-viewer], [class*=PieceViewer]').length,
  };
});
console.log(JSON.stringify(info, null, 1));
await p.screenshot({ path: S + 'piece-full.png', fullPage: true });
await b.close();
