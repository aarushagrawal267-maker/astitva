# ASTITVA — Phase 1 (Foundation) build brief for every agent

The founder approved the specification. You are building **Phase 1: Foundation** (§21.2 plus "3D additions to Phase 1").
Repository: `/home/user/astitva` (Next.js app at the repo root). Spec, split by section: `ASTITVA_Final_Architecture_Specification.md (search by section heading, e.g. "` (`s02.md` = §2 routes, `s04.md` = §4 navigation, `s05.md` = §5 UI, `s05A.md` = 3D, `s05B.md` = experience, `s06.md` = frontend, `s07.md` = backend, `s08.md` = data, `s09.md` = API, `s10.md` = auth/RBAC, `s17.md` = security, `s19.md` = testing, `s20.md` = deployment, `s21.md` = phases). Ignore `P-*.md`. The full approved document is also at `/home/user/astitva/ASTITVA_Final_Architecture_Specification.md`.

## Stack (already installed; versions are pinned)
- **Next.js 16.5 (App Router), React 19.3.** This is newer than your training data. BEFORE writing Next.js code, read the relevant guides in `/home/user/astitva/node_modules/next/dist/docs/` (e.g. `grep -ril "proxy" node_modules/next/dist/docs | head`). Notable: `next.config.ts` has `cacheComponents: true` (read the Cache Components docs: dynamic data must sit under `<Suspense>` or use `"use cache"`); middleware is now `src/proxy.ts` (check docs); `params`/`searchParams`/`cookies()`/`headers()` are async.
- **Prisma 7.10** with the `prisma-client` generator → import from `@/generated/prisma/client`; driver adapter `@prisma/adapter-pg`; config in `prisma.config.ts`; DB client singleton at `src/server/db/client.ts` (`import { db } from "@/server/db/client"`).
- Tailwind CSS 4.3 (CSS-first `@theme`), Zod 4, Radix primitives, Motion 15, Lenis, three 0.187 + @react-three/fiber 9 + drei 10, @google/model-viewer 4, @node-rs/argon2, otplib 13, sharp, pino, @sentry/nextjs, inngest 4, @upstash/ratelimit, @aws-sdk/client-s3, vitest 5, @playwright/test 1.63 (Chromium preinstalled; do NOT run `playwright install`).
- PostgreSQL 16 is running locally: `postgresql://astitva:astitva_dev@localhost:5432/astitva` (dev) and `.../astitva_test` (tests). Redis is running locally (not used by default).
- `.env` exists (gitignored). `.env.example` documents every variable.

## Hard rules
1. **Do not edit `package.json`, `pnpm-lock.yaml` or install packages.** If you truly need a package, say so in your result; the coordinator installs it.
2. **Only edit files you own** (your brief lists them). Read anything. If you need a change in a file you don't own, report it in your result.
3. **Never run `git commit`/`git push`.** Never delete files you didn't create.
4. **Honesty (approved spec §11 of the founder prompt):** never invent artisan identities, maker names, villages, authenticity claims, certifications, impact statistics, prices or payment records. Demo/seed data must be visibly flagged `isDemo = true` and rendered with the DEMO badge (§4.10). Placeholder copy uses `[Maker]`, `[n]`. No stock photos presented as artisan work. The founder's reference images are never used.
5. TypeScript strict (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`); no `any` without a comment. Money only as integer minor units + currency code. Zod at every boundary. `import "server-only"` in server modules.
6. Module rule (§7.1): each table is owned by one module under `src/server/modules/<module>/`; a module exposes `index.ts` (its public API) and keeps repositories private. Other modules import only from `@/server/modules/<module>` (the index). No Prisma import outside `src/server`.
7. External services use an adapter with a local implementation so everything runs offline in local/test: storage (local disk under `./.storage` vs R2), jobs (in-process outbox dispatcher vs Inngest), rate limit (memory vs Upstash), email (files under `./.storage/mail` vs Postmark), Sentry (disabled without DSN). Production config must fail fast if the real provider is not configured (APP_ENV=production).
8. Accessibility WCAG 2.2 AA; no text below 13 px; no uppercase tracked text; visible focus (2 px `--wine` outline, 4 px offset).
9. Write tests for what you build (vitest for server logic, against `DATABASE_URL_TEST`; Playwright specs in `e2e/` for UI flows). Run `pnpm typecheck` and your tests before you finish; report results honestly, including failures.

## Module ownership and contracts (Phase 1)
Shared names below are the contract between agents working in parallel. Implement yours exactly; code against the others as written.

- `src/server/core/` (owner: platform agent): `errors.ts` — `class AppError extends Error { code: AppErrorCode; status: number; details?: unknown }` with codes `VALIDATION | UNAUTHENTICATED | FORBIDDEN | NOT_FOUND | CONFLICT | RATE_LIMITED | STEP_UP_REQUIRED | APPROVAL_REQUIRED | INTERNAL` (§7.14); `context.ts` — `type Actor = { kind: "anonymous" } | { kind: "customer"; userId: string; sessionId: string } | { kind: "staff"; userId: string; staffId: string; sessionId: string; roles: StaffRole[]; permissions: ReadonlySet<Permission>; stepUpAt: Date | null }` and `type RequestContext = { requestId: string; actor: Actor; ipHash: string | null; userAgent: string | null }`; `env.ts` — Zod-validated `env` object; `logger.ts` — pino logger with redaction; `tx.ts` — `withTransaction<T>(fn: (tx: Tx) => Promise<T>)` where `Tx` is the Prisma transaction client type.
- `platform` module (`src/server/modules/platform/`), public API in `index.ts`:
  - `recordAudit(tx, { actor: Actor; action: string; entityType: string; entityId: string; before?: unknown; after?: unknown; requestId?: string; ipHash?: string | null }): Promise<void>`
  - `enqueueEvent(tx, { type: string; aggregateType: string; aggregateId: string; payload: unknown; dedupeKey?: string }): Promise<void>` (OutboxEvent row in the same transaction), and `dispatchPendingEvents()` + `registerConsumer(type, handler)`
  - `getSetting<T>(key)`, `setSetting(tx, actor, key, value)` (audited), typed registry of Phase 1 settings
  - `requestApproval(tx, actor, { kind, entityType, entityId, payload })`, `decideApproval(tx, actor, id, decision)` — maker ≠ checker enforced
  - rate limiting: `rateLimit(key: string, policy: RateLimitPolicy): Promise<{ ok: boolean; retryAfterSeconds: number }>`
  - email: `sendEmail({ to, subject, text, html?, tag })` via adapter (dev writes JSON+HTML files to `.storage/mail/`)
  - media (owner: media agent, folder `src/server/modules/platform/media/` re-exported from platform `index.ts` by the platform agent as `export * from "./media"`): `uploadMedia(ctx, file, { purpose, visibility })`, `getMediaUrl(asset)`, storage adapter in `src/server/storage/`
- `identity` module (`src/server/modules/identity/`), public API:
  - `PERMISSIONS` (all permission strings from §10.7), `type Permission`, `type StaffRole = "OWNER" | "ADMIN" | "OPERATIONS" | "FINANCE" | "CATALOGUE" | "CONTENT" | "SUPPORT"`, `ROLE_PERMISSIONS`
  - `getRequestContext(): Promise<RequestContext>` (reads cookies/headers; used by Server Actions, route handlers and pages)
  - `can(actor, permission): boolean`, `requirePermission(actor, permission): void` (throws AppError FORBIDDEN, writes an audit "access.denied" entry via platform), `requireStepUp(actor, maxAgeSeconds)`
  - customer: `registerCustomer`, `verifyEmail`, `loginCustomer`, `logout`, `requestPasswordReset`, `resetPassword`
  - staff: `loginStaff` (password then TOTP), `enrollTotp`, `confirmTotp`, `verifyStepUp`, `createStaffMember`, `assignRoles` (OWNER/ADMIN only, audited, maker-checker per §10.8)
- Session cookies: customer `__Host-astitva_session`; staff `__Host-astitva_staff` (separate, path `/`, SameSite=Strict for staff, Lax for customer), opaque random tokens stored hashed (SHA-256) in `Session`.

## Phase 1 exit criteria (§21.2) — must be demonstrable by e2e tests
- A staff user logs in with TOTP and is refused an action outside their role.
- An audit entry appears for each staff write.
- An uploaded image is re-encoded with EXIF removed.
- (CI) a preview deploys per PR with green gates; a rollback is demonstrated (document the procedure; real deploy needs the founders' Vercel account).
- 3D prototype on a piece-page mock and a greybox room; a 3D file served with correct headers.

## Server Action contract (owner: identity agent, file `src/server/actions/auth.ts`, `"use server"`)
All actions are `useActionState`-compatible: `(prev: FormState, formData: FormData) => Promise<FormState>`, with
`type FormState = { status: "idle" | "error" | "success"; message?: string; fieldErrors?: Record<string, string[]>; step?: "password" | "totp" | "enroll"; enrollment?: { otpauthUri: string; qrSvg: string; secretBase32: string } }` exported from `src/server/actions/form-state.ts`.
Customer: `registerAction`, `loginAction`, `logoutAction`, `forgotPasswordAction`, `resetPasswordAction`; `confirmEmail(token)` is a plain server function used by `/confirm-email?token=`.
Staff (`src/server/actions/staff-auth.ts`): `staffLoginAction` (password step; returns `step: "totp"` or `step: "enroll"` with enrollment data), `staffTotpAction`, `staffConfirmEnrollmentAction`, `staffStepUpAction`, `staffLogoutAction`. Successful actions call `redirect()`.
Admin writes (`src/server/actions/admin.ts`, owner: admin UI agent) call identity/platform public APIs and must call `requirePermission` first.

## Commands and shared resources
- Do NOT run `next build` or `next dev` unless your brief says so (parallel agents share `.next`). Use `pnpm typecheck`, `pnpm exec vitest run <your files>`, `pnpm exec eslint <your files>`.
- Tests share `astitva_test`: never truncate or drop tables; create uniquely named data (random emails/ids) and clean up only what you created.
- Generated Prisma client: `pnpm exec prisma generate` is safe to run.

---
# FULL BUILD (founder instruction, 4 Dec 2026): build the COMPLETE website in one go — all of §21 Phases 2, 2B, 3, 4, 5 and 6 scope (everything in §22 v1). No phase gates. Quality is not to be compromised.

## Additional rules for the full build
- Phase 1 foundation exists (core, platform, identity, media, design system, layout shell, admin shell, 3D prototype). READ the existing code of any module you depend on before coding against it (`src/server/modules/<m>/index.ts`). Extend, don't duplicate.
- **Prisma schema is a folder:** `prisma/schema/*.prisma` (one file per module, e.g. `catalogue.prisma`). Only the schema agent edits schema files; module agents request schema changes in their result `needs`.
- **Module layout:** `src/server/modules/<module>/` with `index.ts` (public API: commands verb-first, queries `get…`/`list…`, DTO types with `isDemo`), private `repo.ts`/`service.ts`/`state-machine.ts` as needed, `events.ts` (event names from §7.4 exactly), tests next to code. Server Actions: public `src/server/actions/<module>.ts`, admin `src/server/actions/admin/<module>.ts`. JSON API (§9): `src/app/api/v1/<area>/**`. Webhooks: `src/app/api/webhooks/<provider>/route.ts`. Job consumers register via platform `registerConsumer` in `src/server/modules/<module>/consumers.ts`, and are listed in `src/server/jobs/registry.ts` (append one import line per module — the only shared file; keep edits to that single line).
- **Shared libs (owner: shared-lib agent):** `src/lib/money.ts` (minor units, currency exponent, en-IN grouping ₹1,25,000, formatMoney, allocation without float), `src/lib/ids.ts` (Crockford base32, `orderNumber()` "AST-"+8, `creationSerial(craftCode, year, n)` "AST-{CRAFT}-{YYYY}-{NNNNN}", `publicCode()` XXXX-XXXX-XXXX-X with check char, validators), `src/lib/format.ts` (dates en-IN/intl, dimensions cm/in, weights), `src/lib/slug.ts`.
- **Payments:** `PaymentProvider` interface (§11.3). Implement `TestModeProvider` — a built-in sandbox gateway (hosted page under `/api/v1/payments/test-gateway/...` that lets the tester choose Success / Fail / Cancel / 3DS-like confirm, then posts an HMAC-signed webhook to `/api/webhooks/test`) — plus real `RazorpayProvider` and `StripeProvider` adapters per their public APIs, enabled only when their keys are set (never call real endpoints without keys). Every payment UI shows "Test mode — no real money moves" while the test provider is active. Webhooks are the source of truth; WebhookEvent idempotency.
- **Signing:** Ed25519 via `node:crypto`; canonical JSON with the `canonicalize` package (RFC 8785). `SigningKeyProvider` interface: local dev/test key generated into `.storage/keys/` (never committed); production expects a KMS adapter (fail fast if absent). Public keys served at `/.well-known/astitva-certificate-keys.json`.
- **PDFs:** `pdf-lib` (+ `@pdf-lib/fontkit` with the house fonts if available locally; otherwise standard fonts) for invoices, credit notes and certificates. **QR:** `qrcode`.
- **Email templates:** server-rendered HTML (React `renderToStaticMarkup`) + plain text, house typography, via platform `sendEmail`.
- **Search:** PostgreSQL FTS (`tsvector` generated column + GIN) and `pg_trgm` (enable extensions in migration).
- **Demo content:** all seeded catalogue/artisan/journal/order content has `isDemo = true` and renders the DEMO badge (§4.10). Demo makers are NEVER given real-sounding personal names: use e.g. "Demonstration maker · Dhokra, Bastar" style labels and the house placeholder grammar. Real craft and region names (Dhokra, Bastar, Pattachitra, Kashmir papier-mâché, etc.) are fine as facts; GI status only where §3/§13 says it is factual, otherwise "GI status to be confirmed". Demo product imagery = original procedural 3D renders labelled "Demonstration render — not an ASTITVA piece" (from `public/demo/`), never stock or the founder's reference images.
- **Feature flags** (`src/lib/flags.ts`, owner: shared-lib): `viewingRoom` on in local/preview/staging, `smoothScroll` off.
- **Visual bar:** every public page must meet §5 + §5B exactly (tokens from §5.2, type scale, hairlines, restraint). It must look like a world-class maison site at 1440 px and 390 px. No generic e-commerce patterns from §5.14 avoid list.
- **Tests:** vitest for every state machine, money/tax/FX computation, hash chain + signature verification (incl. tamper detection), webhook idempotency, reservation concurrency (two parallel checkouts for the last edition → exactly one succeeds), RBAC on every admin action. Playwright specs go in `e2e/<area>/`.

---
# FRONTEND-ONLY MODE (founder instruction, latest — overrides FULL BUILD)
Build the complete FRONTEND of the website only. No backend modules, no database access in pages, no payments/orders logic.
- All data comes from the static demo content layer `src/content/` (types in `src/content/types.ts`; functions in `src/content/index.ts`, owned by the content-data agent). Code against those function names. Everything is DEMO and shows the DEMO badge.
- Interactive flows (bag, checkout, login, account, enquiry forms, verify) are fully designed and clickable on the client: bag in localStorage, checkout ends on a "Test mode — no payment taken" confirmation, forms validate and show success states, verify works against demo certificate codes. Clearly labelled as preview where something is not wired to a backend.
- Do not import from `src/server/**` or Prisma in any page/component.
- Visual quality is the priority: §5 + §5B exactly, world-class maison feel at 1440 and 390 px.
