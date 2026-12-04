# ASTITVA engineering guide

How to run, change, test and ship this codebase. The approved specification
(`ASTITVA_Final_Architecture_Specification.md`) is the source of truth; section
numbers below (§) point into it. This guide says how the specification is
applied in this repository.

## 1. Stack

| Layer                        | Choice                                                                                                                         | Notes                                                                                                                                                                                                                                                                                    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime                      | Node.js 22 LTS (`.nvmrc`), pnpm 10 (`packageManager` in `package.json`)                                                        | `corepack enable` installs the pinned pnpm.                                                                                                                                                                                                                                              |
| Web                          | Next.js 16.5 App Router, React 19.3, TypeScript strict                                                                         | `cacheComponents: true`; middleware lives in `src/proxy.ts`; `params`, `searchParams`, `cookies()` and `headers()` are async. Next's own docs for this version are in `node_modules/next/dist/docs/`. Read them before writing Next.js code: this version is newer than most references. |
| Data                         | PostgreSQL 16, Prisma 7 (`prisma-client` generator, `@prisma/adapter-pg`)                                                      | Generated client in `src/generated/prisma` (not committed, not linted).                                                                                                                                                                                                                  |
| UI                           | Tailwind CSS 4 (CSS-first `@theme`), Radix primitives, Motion (lazily, never on Home, (shop) or `/verify*`), Lenis (off in v1) | Design tokens in `src/styles/tokens/`.                                                                                                                                                                                                                                                   |
| 3D                           | three, React Three Fiber, drei, `@google/model-viewer`                                                                         | Only on `/viewing-room` and lazily, on intent, on piece pages (§6.9).                                                                                                                                                                                                                    |
| Jobs, email, storage, limits | Inngest, Postmark, Cloudflare R2, Upstash                                                                                      | Each behind an adapter with a local implementation (section 5).                                                                                                                                                                                                                          |

## 2. Local setup

Prerequisites: Node 22, pnpm (via corepack), PostgreSQL 16 with the contrib
extensions (`citext`, `pg_trgm`; included in the standard packages and the
`postgres:16` image). Redis is optional and unused by default.

```bash
corepack enable
pnpm install                      # also runs `prisma generate` (postinstall)

# Databases: one for development, one for tests.
createuser --createdb astitva     # or use the Docker line below
psql -c "ALTER USER astitva PASSWORD 'astitva_dev'"
createdb -O astitva astitva
createdb -O astitva astitva_test
# Docker alternative:
#   docker run -d --name astitva-pg -p 5432:5432 -e POSTGRES_USER=astitva \
#     -e POSTGRES_PASSWORD=astitva_dev -e POSTGRES_DB=astitva postgres:16
#   docker exec astitva-pg createdb -U astitva astitva_test

cp .env.example .env
# Fill SESSION_SECRET and TOTP_ENCRYPTION_KEY: openssl rand -base64 32

pnpm db:deploy                    # apply migrations to the dev database
DATABASE_URL="$(grep ^DATABASE_URL_TEST .env | cut -d= -f2-)" pnpm db:deploy   # and to the test database
pnpm db:seed                      # demo content only, every row isDemo = true
pnpm dev                          # http://localhost:3000
```

`.env.example` documents every variable. Leaving a provider's variables empty
selects its local adapter, so the whole site runs offline. Never commit `.env`
or anything under `.storage/` (local files, mail, signing keys).

## 3. Repository layout and module rules

```
src/
  app/
    (site)/          editorial and catalogue routes, /verify, /viewing-room
    (shop)/          bag, checkout, order confirmation, track, quote
    (account)/       sign-in, register and the customer account
    admin/           staff back office (separate session cookie, TOTP)
    api/v1/<area>/   JSON API (§9)
    api/webhooks/<provider>/route.ts
  components/        ui (design system), layout (shell), one folder per area
  lib/               shared, framework-free helpers (money, ids, format, slug, flags)
  server/
    core/            errors, request context, env, logger, transactions
    db/client.ts     the Prisma client singleton
    modules/<module>/  one folder per domain module (§7.1)
    actions/         Server Actions: <module>.ts, admin/<module>.ts
    jobs/registry.ts imports every module's consumers.ts
    storage/         storage adapters
prisma/
  schema/*.prisma    one schema file per module
  migrations/        committed SQL migrations
e2e/<area>/          Playwright specs
scripts/             CI and release tooling (bundle guard, migration check, smoke)
```

Modules (§7.3): `identity`, `platform` (settings, audit, outbox, approvals,
rate limits, email, media), `catalogue`, `artisans`, `production`,
`provenance`, `commerce`, `payments`, `shipping`, `enquiries`, `content`,
`notifications`, `media3d`, `reporting`.

Rules, most of them enforced by `pnpm lint` (`scripts/eslint/astitva-boundaries.mjs`
and `eslint.config.mjs`):

1. **One owner per table.** Each table belongs to exactly one module, which
   reads and writes it. Other modules call that module's public API.
2. **Public API only.** A module exposes `index.ts` (commands are verbs,
   queries are `get…`/`list…`, DTOs carry `isDemo`). Everything else in the
   folder (`repo.ts`, `service.ts`, `state-machine.ts`) is private. Importing
   `@/server/modules/<m>/<anything but index>` from outside the module is a
   lint error. The one exception: `src/server/jobs/registry.ts` imports each
   module's `consumers.ts`.
3. **Prisma stays in `src/server`.** `@prisma/*`, `@/generated/prisma*` and
   `@/server/db/*` cannot be imported elsewhere.
4. **Client components import no server code** except Server Actions
   (`src/server/actions/**`) and type-only imports.
5. **Admin code stays in admin.** `src/app/admin/**` and
   `src/components/admin/**` are never imported from public routes.
6. **Heavy libraries stay where they belong.** three.js, React Three Fiber,
   model-viewer and Motion are lint errors in Home, (shop), `/verify*`, the
   shared shell (`src/components/layout`) and the `home`, `commerce` and
   `provenance` component folders; 3D is a lint error in every layout. Lint sees
   direct imports only, so the bundle guard (section 7) checks the built output.
7. **Events and jobs.** Every state change writes its `OutboxEvent` in the same
   transaction (`enqueueEvent(tx, …)`); event names come from §7.4 and live in
   the module's `events.ts`. Consumers are idempotent and registered in
   `consumers.ts`.
8. **Boundaries are validated.** Zod at every boundary (form data, JSON API,
   webhooks, env). Money is integer minor units plus a currency code, never a
   float. `import "server-only"` in server modules. Staff writes call
   `requirePermission` first and are audited.
9. **Honesty.** No invented makers, villages, certifications, statistics,
   prices or payment records. Demo rows are `isDemo = true` and show the DEMO
   badge; demo makers are labelled, never given real-sounding names.

## 4. Commands

| Command                                                | What it does                                                                                                                                                 |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm dev`                                             | Development server (Turbopack).                                                                                                                              |
| `pnpm build` / `pnpm start`                            | Production build and server.                                                                                                                                 |
| `pnpm typecheck`                                       | `tsc --noEmit` (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`). Run `pnpm exec next typegen` first on a fresh clone so route types exist. |
| `pnpm lint`                                            | ESLint: Next core-web-vitals, typescript-eslint strict with type-aware rules, jsx-a11y recommended, module boundaries.                                       |
| `pnpm format` / `pnpm format:check`                    | Prettier (`.prettierrc.json`, width 110).                                                                                                                    |
| `pnpm test`                                            | Vitest: unit and integration tests against the test database. `pnpm test --coverage` enforces the module thresholds.                                         |
| `pnpm test:e2e`                                        | Playwright against `next start` on port 3100 (run `pnpm build` first), desktop and mobile projects.                                                          |
| `pnpm db:migrate`                                      | Create and apply a migration in development (`prisma migrate dev`).                                                                                          |
| `pnpm db:deploy`                                       | Apply committed migrations (the only command pipelines use).                                                                                                 |
| `pnpm db:seed`                                         | Demo seed. Every row is `isDemo = true`.                                                                                                                     |
| `pnpm db:reset`                                        | Drop and recreate the development database. Never against a shared database.                                                                                 |
| `pnpm check`                                           | typecheck, lint and tests in one go.                                                                                                                         |
| `node scripts/check-bundles.mjs`                       | Bundle guard over `.next` (section 7).                                                                                                                       |
| `node scripts/check-migrations.mjs --base origin/main` | Migration safety check (section 6).                                                                                                                          |
| `DATABASE_URL=… node scripts/check-schema-drift.mjs`   | Schema and migrations agree.                                                                                                                                 |
| `SMOKE_BASE_URL=… node scripts/smoke.mjs`              | Post-deploy smoke checks.                                                                                                                                    |
| `node scripts/check-licenses.mjs`                      | Production dependency licences.                                                                                                                              |

## 5. Adapters: local and real providers

Every external service sits behind an interface with a local implementation,
so development, tests and CI need no accounts. The real adapter is selected
when its variables are set. With `APP_ENV=production` the env validation
(`src/server/core/env.ts`) fails at boot if a real provider is missing:
production never falls back to a local adapter.

| Concern             | Local / test                                                                                                                                                       | Real (staging, production)                | Selected by                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- | ------------------------------------------------------------- |
| File storage        | Disk under `./.storage` (public files served under `/media`)                                                                                                       | Cloudflare R2, public and private buckets | `STORAGE_DRIVER`, `R2_*`                                      |
| Background jobs     | In-process outbox dispatcher                                                                                                                                       | Inngest                                   | `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`                    |
| Rate limiting       | In-memory limiter                                                                                                                                                  | Upstash Redis                             | `UPSTASH_REDIS_REST_*`                                        |
| Email               | JSON and HTML files in `./.storage/mail/`                                                                                                                          | Postmark                                  | `EMAIL_PROVIDER`, `POSTMARK_SERVER_TOKEN`                     |
| Payments            | `TestModeProvider`: built-in sandbox gateway (Success, Fail, Cancel, 3DS-like confirm) posting HMAC-signed webhooks; the UI says "Test mode — no real money moves" | `RazorpayProvider`, `StripeProvider`      | provider keys (see `.env.example`); never called without keys |
| Certificate signing | Ed25519 key generated into `./.storage/keys/` (test key, never published as production)                                                                            | KMS adapter                               | see `.env.example`; production fails fast without KMS         |
| Bot checks          | Cloudflare's published always-pass Turnstile test keys                                                                                                             | Turnstile site and secret keys            | `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`      |
| Errors              | Disabled                                                                                                                                                           | Sentry                                    | `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`                        |

Webhooks are the source of truth for payments; `WebhookEvent` makes them
idempotent. Feature flags live in `src/lib/flags.ts` and `Setting`
(`viewingRoom` on in local, preview and staging; `smoothScroll` off).

## 6. Database

- **Schema** is a folder, `prisma/schema/`, one file per module. Only the
  schema owner edits it; module work requests changes.
- **Migrations** are Prisma SQL migrations, committed and reviewed (§8.17).
  What Prisma cannot express is written by hand in the migration SQL: partial
  and `NULLS NOT DISTINCT` unique indexes, CHECK constraints, generated
  `tsvector` columns with GIN indexes, `citext` and `pg_trgm`, the append-only
  triggers and role grants.
- **Never edit an applied migration.** Add a new one.
- **Expand / contract** (§20.4). A release only ever _expands_ the schema
  (new tables, nullable or defaulted columns, new indexes, new enum values), so
  the previous build keeps working against the new schema and a Vercel
  rollback is always safe. Removing or renaming happens in a later _contract_
  release, after no deployed code uses the old shape. Backfills run in batches.
  No release both renames and drops.
- **Append-only tables** (`ProvenanceEvent`, `CertificateEvent`,
  `OrderStatusHistory`, `ShipmentEvent`, `AuditLog`, `ConsentRecord`,
  `VerificationLookup`) only ever gain columns; a trigger rejects UPDATE and
  DELETE.
- **CI checks** (`migrations` job):
  `scripts/check-migrations.mjs` fails on an edited applied migration, on a
  destructive statement without the `contract` label (and its second
  approval), and on any non-additive change to an append-only table;
  migrations must apply to a fresh database and on top of the base branch;
  `scripts/check-schema-drift.mjs` fails if `prisma/schema/` and the migrated
  database disagree (hand-written objects Prisma cannot model are recognised
  and ignored).
- Large-table indexes use `CREATE INDEX CONCURRENTLY` in their own migration.
- Pipelines only run `prisma migrate deploy`; `db push` is for throwaway local
  experiments.

## 7. Testing

| Kind                         | Where                                             | Runs against                                                                            |
| ---------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Unit and integration         | `*.test.ts` next to the code, `test/`, `scripts/` | Vitest, real PostgreSQL 16 test database (`DATABASE_URL_TEST`); files run one at a time |
| End to end                   | `e2e/<area>/*.spec.ts`                            | Playwright, Chromium, projects `desktop` (1440 x 900) and `mobile` (Pixel 7)            |
| Accessibility                | inside E2E specs with `@axe-core/playwright`      | zero serious or critical violations (§19.4)                                             |
| Bundle placement and budgets | `scripts/check-bundles.mjs` after `next build`    | `.next`                                                                                 |

Rules for tests:

- Integration tests use the real database, never SQLite or mocks (§19.1).
  The test database is shared: never truncate or drop tables; create uniquely
  named data (random emails and ids) and remove only what you created.
- Required coverage (§19.2): every state-machine transition (allowed and
  forbidden, with its history or audit row and outbox event); price, tax and
  FX; edition allocation under concurrency (two checkouts for the last edition:
  exactly one wins); canonical JSON vectors, Ed25519 verification and tamper
  detection, the provenance hash chain; webhook signatures, idempotency and
  out-of-order delivery; the RBAC matrix for every permission and role;
  maker-checker; IDOR; rate limits; privacy export and deletion; uploads (EXIF
  stripped, private files never public).
- `commerce`, `payments`, `provenance`, `production` and `identity` keep at
  least 90 % line coverage (`vitest.config.ts`, enforced with `--coverage`).
  There is no global target.
- E2E runs against the production build (`pnpm build && pnpm test:e2e`), or
  against a deployment with `E2E_BASE_URL=https://…` (and
  `VERCEL_AUTOMATION_BYPASS_SECRET` for protected deployments).

**Bundle guard.** `scripts/check-bundles.mjs` reads Next's per-route client
reference manifests (`.next/server/app/**/page_client-reference-manifest.js`)
and `build-manifest.json`, then searches each route's first-load chunks for
three.js, React Three Fiber, model-viewer and Motion. Home, every (shop) route
and `/verify*` may load none of them; other routes may not load 3D up front
(lazy chunks are fine). `/viewing-room`, `/lab/*` and the admin 3D screens are
exempt. It also enforces the §6.1 budgets: (shop) first-load JavaScript at
most 180 KB brotli, `/verify*` route JavaScript at most 60 KB gzip
(`BUNDLE_BUDGETS=warn` turns overruns into warnings for local investigation).
If the build layout is not recognised it warns and passes rather than guess.

## 8. CI quality gates

`.github/workflows/ci.yml` runs on every pull request and every push to
`main`, entirely on local adapters and a PostgreSQL 16 service container.

| §19.4 gate                                                    | Job                                                                       | Status                                                                                |
| ------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 1. Lint, format, strict typecheck                             | `static`                                                                  | Wired                                                                                 |
| 2. Unit and integration tests, 90 % on domain modules         | `test`                                                                    | Wired                                                                                 |
| 3. Migration check (fresh, upgrade, destructive, drift)       | `migrations`                                                              | Wired                                                                                 |
| 4. Dependency audit, secret scan (gitleaks), licences         | `security`                                                                | Wired                                                                                 |
| 5. E2E and axe                                                | `build-e2e` (production build) and `deploy.yml` preview job (preview URL) | Wired; the preview half needs the deploy secrets                                      |
| 5. Lighthouse budgets                                         | none                                                                      | **Not wired.** Needs `@lhci/cli` added as a dev dependency and budgets from §18.1.    |
| 6. One approval; two for `payments`, `provenance`, `identity` | GitHub branch protection and CODEOWNERS                                   | **Repository settings**, to be configured by the founders with real reviewer handles. |
| 7. 3D: bundle placement, no 3D before intent                  | `build-e2e` (bundle guard) and E2E specs                                  | Wired; golden-fixture asset suite runs with the vitest suite                          |
| 7. 3D visual baselines, memory loop, device farm              | E2E specs / manual                                                        | Partly: needs reviewed baselines and a device-farm account                            |

Visual regression baselines (§19.1) need a reviewed first set before they
can gate. Load tests (k6) run before launch against staging and are not part
of PR CI.

## 9. Deployments

`.github/workflows/deploy.yml`, per §20.3:

- **Pull request:** a Neon database branch `preview/pr-<n>`, migrated and
  seeded with demo data; a Vercel preview build; smoke checks; Playwright E2E
  against the preview URL. The database branch is deleted when the PR closes.
- **Merge to `main` (after CI is green):** `prisma migrate deploy` on staging,
  deploy to the Vercel custom environment `staging`, smoke checks and a
  webhook ping.
- **Release (GitHub release, or a manual run with a tag):** waits for approval
  on the `production` GitHub Environment (OWNER or the engineering lead),
  records the current production deployment as the rollback target, runs the
  expand-only migrations, deploys to production, then runs the release smoke
  checks (home, piece, bag, `/verify`, admin login, webhooks, published GLB and
  USDZ headers).

**It needs the founders' accounts.** Until they exist the `preflight` job
fails and lists what is missing; nothing is deployed and nothing reports
success. To enable it:

1. Vercel: create the project (framework Next.js), a custom environment
   `staging`, and Deployment Protection with an automation bypass secret. Add
   every runtime variable from `.env.example` per environment (Preview,
   staging, Production) with that environment's own keys (§20.5): R2,
   Postmark, Inngest, Upstash, Sentry, Turnstile, payment provider keys and
   webhook secrets, and the signing key provider. Preview and staging use test
   keys and the test signing key only.
2. Neon: a project for previews (the API key creates and deletes branches),
   and the staging and production databases (direct, non-pooled URLs for
   migrations; pooled URLs in Vercel for the app). Enable point-in-time
   restore on production.
3. GitHub: repository secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`,
   `VERCEL_PROJECT_ID`, `VERCEL_AUTOMATION_BYPASS_SECRET`, `NEON_API_KEY`;
   variables `NEON_PROJECT_ID`, `STAGING_URL`, `PRODUCTION_URL` (and optionally
   `SMOKE_PIECE_PATH`, `SMOKE_WEBHOOK_PATHS`, `SMOKE_ASSET_URLS`,
   `VERCEL_CLI_VERSION`); environments `preview`, `staging` (secret
   `STAGING_DATABASE_URL`) and `production` (secret `PRODUCTION_DATABASE_URL`,
   required reviewers).
4. Branch protection on `main`: require the CI jobs and the preview job, one
   approval, two for `payments`, `provenance` and `identity` paths.

Rollback: [docs/runbooks/rollback.md](runbooks/rollback.md).

## 10. Delivery phases and exit criteria

The specification plans delivery in phases (§21): Phase 1 Foundation, 2
Catalogue and storytelling, 2B Viewing Room and AR, 3 Commerce, 4 Artisan
operations and provenance, 5 Enquiries, bespoke, gifting and trade, 6
Hardening and launch. The founders asked for the complete v1 scope (§22) in
one build, so the phases are not separate releases here; their exit criteria
are still the acceptance tests. Each criterion is demonstrated by an automated
test where software can show it, and by a staging or device run where it
cannot:

| Criterion (§21)                                                                                    | Demonstrated by                                                                                         |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Staff signs in with TOTP and is refused an action outside their role; every staff write is audited | E2E admin specs; RBAC matrix integration tests                                                          |
| Uploaded image re-encoded, EXIF removed                                                            | media integration tests; E2E upload spec                                                                |
| Preview per PR with green gates; rollback demonstrated                                             | `deploy.yml` (needs founders' accounts); [rollback runbook](runbooks/rollback.md)                       |
| 3D file served with correct headers; no 3D before intent                                           | E2E viewing-room and piece specs; release smoke `SMOKE_ASSET_URLS`                                      |
| Concurrent last-edition purchase: exactly one wins                                                 | commerce integration test                                                                               |
| Certificate verifies with the published key; tampering detected; demo verifies as DEMO             | provenance tests; E2E verify spec                                                                       |
| Payment scenarios (§19.5)                                                                          | payments integration tests and E2E checkout with the test provider; on staging with real test-mode keys |
| Real-device budgets, AR, CA-approved invoice, founders' UAT                                        | Manual, on staging, before launch (§22.2)                                                               |
