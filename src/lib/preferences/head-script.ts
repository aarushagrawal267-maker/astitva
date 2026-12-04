/**
 * The one inline head script (§6.14): runs before first paint and sets data attributes on <html>.
 * ES5, every storage access in try/catch, ≤ 1 KB. Mirrors ./resolve.ts exactly (see head-script.test.ts).
 *
 * Sets: data-js; data-motion (full | lite | reduced); data-tier (full | lite | quiet | fallback);
 * data-films (play | stills); data-3d (load | ask | photographs); data-captions (off | s | m | l: on at
 * that size); data-intro (first | returning | none: seen this session); data-grid (1 | 2, mobile listing
 * size, only when stored); data-cur (ISO 4217, only when the cookie is set).
 * "Shortcuts" needs no pre-paint attribute; key handlers read it through usePreferences().
 *
 * Storage keys other features write (they own the writes; this script only reads):
 * - localStorage `astitva.seen` (Home hero seen once), sessionStorage `astitva.intro` (seen this session)
 * - localStorage `astitva.grid` ("1" | "2")
 * - cookie `astitva_cur` (ISO 4217 code)
 */
import { PREFERENCES_STORAGE_KEY } from "./schema";

export const INTRO_SEEN_KEY = "astitva.seen";
export const INTRO_SESSION_KEY = "astitva.intro";
export const GRID_KEY = "astitva.grid";
export const CURRENCY_COOKIE = "astitva_cur";

export const PREFERENCES_HEAD_SCRIPT = [
  "(function(d,n,c,p){",
  "function a(x,y){d.setAttribute('data-'+x,y)}",
  "var m=n.deviceMemory,e=c.effectiveType,s=c.saveData||/2g/.test(e),l='none',o,t,k,R,v,g,u;",
  "a('js','');",
  `try{o=localStorage;g=o.getItem('${GRID_KEY}');`,
  `l=sessionStorage.getItem('${INTRO_SESSION_KEY}')?l:o.getItem('${INTRO_SEEN_KEY}')?'returning':'first';`,
  `p=JSON.parse(o.getItem('${PREFERENCES_STORAGE_KEY}'))||p}catch(z){}`,
  "t=window.WebGL2RenderingContext&&!(m<2)?s?'quiet':m==2||e=='3g'?'lite':'full':'fallback';",
  "k=p.motion;R=k=='calm'||k!='full'&&matchMedia('(prefers-reduced-motion:reduce)').matches;",
  "v=p.threeD;v=v=='ask'||v=='photographs'?v:t=='quiet'?'ask':'load';",
  "a('motion',R?'reduced':t=='full'?'full':'lite');a('tier',t);",
  "a('films',p.films=='stills'||R||s?'stills':'play');a('3d',v);",
  "k=p.captionSize;a('captions',p.captions=='off'?'off':k=='s'||k=='l'?k:'m');",
  "a('intro',l);if(g=='1'||g=='2')a('grid',g);",
  `u=document.cookie.match(/(?:^|; )${CURRENCY_COOKIE}=([A-Z]{3})(?:;|$)/);u&&a('cur',u[1])`,
  "})(document.documentElement,navigator,navigator.connection||{},{})",
].join("");
