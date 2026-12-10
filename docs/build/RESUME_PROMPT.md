# Resume prompt (paste into a new Claude Code session on this repository)

You are taking over the ASTITVA website build from another Claude session. ASTITVA ("Har Hunar Ka Apna Astitva") is an Indian luxury handicraft heritage house. The founder wants a world-class maison website, built to the highest quality, as fast as possible, with many parallel agents where useful.

## Where everything is
- Repo: `aarushagrawal267-maker/astitva`. Work branch: `claude/eager-wright-ubpyve`. Pull the latest from it first; every finished step is committed and pushed there.
- Read these first, in this order:
  - `docs/build/CHANGES_DEC10.md`: the founder's approved brief for the current round, §1–§10.
  - `docs/build/HANDOFF.md`: how the site is built and published.
  - `docs/build/REWIND.md`: restore points.
  - `AGENTS.md`: Next.js 16 rules. Read `node_modules/next/dist/docs` before using APIs; `cacheComponents` is on.
- Stack: Next.js 16.5 App Router, React 19, TypeScript strict, Tailwind 4, three.js / React Three Fiber, @google/model-viewer, pnpm, Playwright, vitest. The site is **frontend-only**: no backend, and demo content lives in `src/content`.
- Founder's 4 real pieces (her own photos; she confirmed the rights): `saraswati-wood-carving`, `terracotta-lotus-tile`, `standing-bronze-figure`, `dhokra-tribal-couple` (shown as "Dhokra couple").
  - Assets are in `public/products/<slug>/`. The source photos are in `scripts/products/originals/`.
  - The 3D models were built from her photos with `scripts/products/3d/` and are labelled "3D impression from photograph — not a scan of the piece".

## Status (10 Dec 2026)
- **Done and committed:** all Dec 10 changes:
  - burgundy #390C22 theme with cream text and gold accents;
  - the original round logo in the header, footer and favicon;
  - menu: Home · Collections · Makers · 3D Viewing Room · Collaborations · About Us · Contact Us. There is no Crafts tab; crafts sit inside Collections as "Browse by craft";
  - 4 categories: Home Décor, Artisan Art, Luxury Gifting, Limited Edition;
  - Kansa Lota removed everywhere;
  - footer with only a "Customer care & grievance officer" block: phone 7489 832 460 (tel:+917489832460) and astitva.india23@gmail.com. No legal entity, address or GSTIN;
  - Collaborations page with 3 tabs;
  - the 4 founder pieces are sellable, with Photos/3D/360° tabs, and appear in the 3D Viewing Room.
- **Reviews done:** 8 specialist reviews ran (UX, content, cultural, brand, persona, finish-gate, performance, accessibility WCAG 2.2 AA) and all their fixes are in. The final gate has also run: the e2e suite was updated (252 tests), an evidence collector checked the brief, and Reality Checker blockers were fixed.
- **In progress when this was written (last polish pass).** Check `git log` and `git status`; if these aren't committed, redo them:
  1. Remove the untrue AR claim. Pieces say "Open this page on a phone to see the piece in your room at its true size", but AR is not wired. Remove every AR prompt or button and any "in your room" or "true size" copy.
  2. Show "approx." on the founder pieces' dimensions (`dimensionsConfirmed: false`).
  3. Fix the Viewing Room title, which is cut off at 390px as "The Viewing Ro…".
  4. Rename the /collections craft section heading to "Browse by craft".
  5. Make the e2e href regexes accept the `/astitva` base path and a trailing slash.
- **Then:**
  1. Run `npx tsc --noEmit`, `pnpm lint` and `pnpm vitest run`. The 18 tests in `src/server/**` need a database and are known to fail; ignore them.
  2. Run `pnpm build:pages`, which writes `out/`.
  3. Serve `out/` under `/astitva` and run `node scripts/qa-capture.mjs http://localhost:PORT/astitva <dir>` over all pages, plus the Playwright e2e suite against `pnpm dev`.
  4. Do an independent go/no-go check.
  5. **Put the site back online**, which is the founder's explicit ask. Publish `out/` (keeping `.nojekyll` and `404.html`) as the root of the `gh-pages` branch by force-pushing from a fresh temp git repo. gh-pages currently holds a blank page because the site was taken offline earlier.
  6. Check https://aarushagrawal267-maker.github.io/astitva/ live and send the founder screenshots of the home page, collections, the 4 pieces in 3D and 360°, the Viewing Room, Collaborations, Contact and the footer.

## Standing rules from the founder (do not break)
- **Do NOT re-add a contact form.** Contact Us shows the email and phone only. The other forms (Collaborations, Bespoke and so on) email astitva.india23@gmail.com via FormSubmit (`src/lib/forms/submit.ts`).
- Never invent artisan names, origins or claims. Keep demo content labelled. Use neutral wording until the founder answers the open questions below.
- If the founder says **"rewind"**, restore the site to before the Dec 10 changes (commit `abc5a5592f922e301ca54e509772f5dfad879bc9`) with `git restore --source`, as `docs/build/REWIND.md` describes. Then rebuild and republish.
- Before using specialist agents, tell the founder which ones you'll use and how. She asked for many agents and no compromise on quality.
- Commit and push to `claude/eager-wright-ubpyve` often. Don't put temp scripts in the repo.
- The proxy blocks deleting branches and tags; use docs for restore points.
- The Viewing Room must stay light. The founder's laptop has had WebGL context failures; the room has lite and safe modes and auto-restore after a GPU reset (`?quality=full|lite|safe`).

## Open questions for the founder (keep neutral wording until answered)
1. Real heights of her 4 pieces. The current estimates are Saraswati about 45 cm, lotus tile 30 × 30 cm, bronze about 60 cm and Dhokra couple about 40 cm.
2. Real prices. Prices are placeholders (`priceConfirmed: false`) and are shown as demonstration figures.
3. Support hours. The footer says "Monday to Saturday, 10 am to 6 pm IST", which she has not confirmed: replace it or remove it.
4. Phone format. The site shows "+91 74898 32460"; does she want "7489 832 460"?
5. Is the bronze figure Ardhanarishvara? Does the Dhokra couple carry a basket and a horn or drum? Does a one-of-a-kind buyer receive the exact pictured piece?
6. Should the inbox move to a domain email?

Start by pulling the branch, reading the docs above, running `git log --oneline -15` and `git status`, and telling the founder briefly what you found and what you'll do next.
