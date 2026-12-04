# ASTITVA — handoff prompt for continuing the frontend build

Paste the prompt below into a new Claude Code session that has access to this GitHub repository.

---

You are continuing the ASTITVA website build in this repository, on branch `claude/eager-wright-ubpyve` (check it out, pull the latest).

**What ASTITVA is:** an Indian luxury handicraft heritage house ("Har Hunar Ka Apna Astitva"). The approved specification is `ASTITVA_Final_Architecture_Specification.md` at the repo root. §5 (UI), §5A (3D Viewing Room) and §5B (Experience Design Masterplan) define the look and feel; §2 the routes; §3 page content.

**Current founder instruction: FRONTEND ONLY.** Build and finish the complete frontend of the public website. No backend (no payments, orders, database access in pages). All data comes from the static demo content layer `src/content/` (`types.ts`, `index.ts`). Everything is demonstration content, shown with the DEMO badge. Interactive flows are client-side previews: the bag is stored in localStorage, the checkout ends with "Test mode — no payment was taken", website forms are emailed to the house (see "Website forms email the house" below), and verify works against demo certificate codes.

**Read first:** `docs/build/BUILD_BRIEF.md` (rules, stack, honesty rules; the FRONTEND-ONLY MODE section at the end overrides earlier sections), `docs/build/INTEGRATION_NOTES.md` (known mismatches to fix), `AGENTS.md`, `docs/engineering.md`.

**Stack:** Next.js 16.5 App Router (newer than your training data: read `node_modules/next/dist/docs/` before writing Next code; `cacheComponents` is on), React 19, TypeScript strict, Tailwind 4, three.js + React Three Fiber + drei, @google/model-viewer, pnpm. Run `pnpm install` first.

**What exists:**
- Design system: `src/styles`, `src/components/ui`, `src/components/heritage`.
- Site shell: `src/components/layout`, error pages.
- Content layer: `src/content`.
- Pages: editorial (house, impact, journal, authenticity, care, faq, contact, legal), crafts (`/crafts`, `/crafts/[slug]`), artisans (`/artisans`, `/artisans/[slug]`), shop (`/bag`, `/checkout`, `/track`, `/quote/[token]`), verify (`/verify`, `/verify/[code]`), navigation (menus, search overlay, bag drawer).
- In progress when this handoff was written (check what landed): Home (9 chapters), collections and search, the piece page with 3D, the Viewing Room, account and Making Journal, services (bespoke, gifting, trade, partners), demo 3D renders in `public/demo/`, login pages, security headers.

**LATEST (4 Dec 2026): SITE RESTRUCTURE.** The founder said the site is unsystematic and the top navigation must have Home, 3D Viewing Room, About Us and Contact Us. Follow `docs/build/RESTRUCTURE_PLAN.md` exactly — it overrides older layout decisions. Check `git log` to see which parts are already done, then continue with the rest. To publish: `pnpm build:pages`, then push the contents of `out/` (including `.nojekyll`) as the root of the `gh-pages` branch. The live site is https://aarushagrawal267-maker.github.io/astitva/.

**Earlier job list (already done unless git log says otherwise):**
1. Finish any of the in-progress areas above that are missing or incomplete, following the spec sections named in `docs/build/BUILD_BRIEF.md`.
2. Fix everything in `docs/build/INTEGRATION_NOTES.md`.
3. Make the gate green: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`. For a frontend-only build, pages must not import `src/server/**`; backend modules that do not compile may be excluded from the build only if no page uses them (say so in your report).
4. Start the app (`pnpm build && pnpm start`). Visit every route at 1440 px and 390 px with Playwright, fix console errors, broken images (make `src/content` match the real files in `public/demo/`), layout bugs and accessibility issues (axe).
5. Visual quality pass against §5 and §5B: it must look like a world-class maison website. Use the palette tokens exactly, keep the type scale and generous whitespace, and use hairline rules. Make the 3D piece viewer and the Viewing Room beautiful.
6. Commit with clear messages and push to `claude/eager-wright-ubpyve`.

**Honesty rules (non-negotiable):** never invent real-sounding artisan names, villages, certifications, GI claims, impact statistics, prices presented as real, or payment records. Demo content is always labelled. The founder's reference images are never used.

---

## Website forms email the house (FormSubmit)

Every website form (contact, bespoke, gifting, trade, partners, newsletter, craft "notify me", account request, email preferences) is emailed to **astitva.india23@gmail.com** through FormSubmit (https://formsubmit.co), because the static GitHub Pages site has no server of its own. The sender is `submitToHouse()` in `src/lib/forms/submit.ts`; shared wording, the no-JavaScript fallback fields and the "sent" return state are in `src/lib/forms/house-form.tsx`. Passwords and card data are never sent: the register form sends the name and email only, and `submit.ts` drops password-, card- and token-like fields and redacts card numbers as a second line of defence.

**One-time activation (must be done once):** the FIRST submission from the live site does not arrive as a normal email. FormSubmit instead sends an activation email to astitva.india23@gmail.com. Someone with access to that inbox must open it and click **"Activate form"** once. Until then, visitors see the "could not send" message with the house email as a fallback. After activation every submission arrives as an email (subject prefix "ASTITVA website · "), and replying answers the visitor directly.
