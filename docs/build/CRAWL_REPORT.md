# Crawl report — frontend-only build

Date: 2026-12-04. Build: `pnpm build` (Next.js 16.5.0, Cache Components plus Partial Prefetching), served with `pnpm start -p 3100`.
Browser: Playwright 1.63 with Chromium 1243 (`/opt/pw-browsers`), flags `--use-angle=swiftshader --enable-unsafe-swiftshader`.

## Gates

| Check | Result |
| --- | --- |
| `pnpm typecheck` | 0 errors |
| `pnpm lint` | 5 errors and 12 warnings. All 5 errors are `no-unused-vars` in `scripts/demo/**`, which belongs to the renders agent and was not edited. `src/**` has 0 errors. |
| `pnpm test` | 33 files, 557 tests pass |
| `pnpm build` | Succeeds. 103+ routes are static or PPR, and nothing is blocking. |

## Page crawl

The crawl covered every page route under `src/app` at 1440×900 and 390×844, which is 100 URLs and 200 page loads. Dynamic routes used real slugs: 9 crafts, 9 makers, 10 pieces, `all` plus 4 collections, 3 journal posts, 3 legal documents plus returns-and-cancellations, 2 account orders and 1 account certificate. Verify used the 5 DEMO codes and the 3 status codes (superseded, suspended, revoked), plus one malformed code. The crawl also covered `/search?q=dhokra`, `/quote/<token>` and an unknown URL. It recorded HTTP status, console errors and warnings, page errors, failed requests, horizontal overflow, broken `<img>` elements and unresolved Suspense boundaries. It then requested all 152 internal links it found.

| Result | Count |
| --- | --- |
| HTTP 200 | 198 of 200 loads. The other 2 are `/does-not-exist`, which correctly returns 404 with the not-found page. |
| 5xx responses or server-log errors | 0 |
| Page errors, hydration errors | 0 |
| Horizontal overflow | 0 |
| Broken image glyphs | 0 |
| Suspense boundaries stuck on fallback | 0 |
| Broken internal links | 0 of 152 |
| Console messages other than missing demo images | 1: Next's own "preloaded CSS not used" warning on `/lab/design` at mobile width (framework, lab-only) |

**Missing demo renders (expected, owned by the renders agent).** These requests 404 on 10 routes and show the sandstone "Image to follow" plate: `bankura-horse/{hero,detail-1,detail-2}.webp` and the craft heroes `channapatna`, `pattachitra` and `terracotta` `/hero.webp`. The files were still being written during the crawl, and the 404s disappear once they land. No content paths were changed.

## Flows (both widths)

| Flow | Result |
| --- | --- |
| Add to bag from a piece page | Pass. One drawer opens inside the viewport, Escape closes it, a second piece is added, and "View bag" removes a line. |
| Checkout | Pass. Details, Delivery, Review and Pay lead to the Commission Letter with an `AST-…` reference and "Test mode — no payment was taken." |
| Search overlay | Pass. "/" opens it with the field focused, "dhokra" finds a result, and the result opens `/piece/dhokra-horse` (200). |
| Mobile menu | Pass. It has 6 rows, drill-in and Back work, there is no overflow while it is open, and Escape closes it. |
| Verify | Pass. Entering `dem0 2026 0001 h` redirects to `/verify/DEM0-2026-0001-H` and shows "DEMO: not a real certificate". A wrong check character gets an inline "looks mistyped" message. |
| Viewing room | Pass. WebGL2 is available and Enter mounts the canvas (1440×900 and 390×844) and renders frames. Next and the arrow keys work, and the `?piece=` deep link updates. |

## Fixed in this pass

- **Lint:** fixed 88 errors in `src/` without changing any rule. This covered the 45 `await-thenable` errors on synchronous content getters, plus `next/link`, a11y, non-null assertions, the `set-state-in-effect`, `refs`, `purity` and `immutability` hook rules, and unescaped entities. Browser-only state now comes from `useSyncExternalStore`: saved pieces (new `catalogue/saved-store.ts`), the artisan filters in the URL, room capability, Calm mode and the making-line date. In `viewing-room.tsx`, the room region is now `role="application"`, with two scoped, commented jsx-a11y disables. That role is the correct one for a custom keyboard surface, but jsx-a11y does not classify it as interactive.
- **Build:** `/quote/[token]` now reads its params inside `<Suspense>`. A pending `Button` no longer creates a handler, so it can be server-rendered; this was breaking `/lab/design`.
- **Runtime:** `/verify/<code>` was stuck on "Checking the register…" because of a `new Date()` prerender error. It now calls `await io()` before the timestamp.
- **Bag:** the drawer is a single store-driven instance outside the transformed header. Before, there were two drawers, the page overflowed by 448 px, and the cookie panel covered the drawer's links. Overlays, sheets and the drawer now stack above the consent panel.
- **Images:** the new `ui/DemoImage` swaps a missing file for an inline sandstone SVG plate on the same `<img>` element, so the layout is kept. It is used at every demo image site.
- **Links:** search hits now go to `/piece/…` instead of `/pieces/…`. Other wrong links were `/shop`, `/pieces/<slug>` and `/sign-in`. Added the spec v1 routes `/care/[craft]`, `/house/model` and `/house/charter` (draft) and the legal document `returns-and-cancellations` (draft).
- **Headers:** dropped the Permissions-Policy features Chromium does not recognise (`ambient-light-sensor`, `bluetooth`, `web-share`). They produced 3 warnings on every page.

## Still open

- Lint errors in `scripts/demo/**` (unused vars), for the renders agent.
- Demo renders still arriving (see above).
- Content: makers show "making since Illustrative", because `maker.since` holds that text.
