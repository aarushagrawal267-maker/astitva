## What and why

<!-- One or two sentences. Link the spec section (§) this implements or changes. -->

## How it was checked

- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm format:check`
- [ ] `pnpm test` (integration tests run against PostgreSQL 16, never mocks)
- [ ] `pnpm build && pnpm test:e2e` for UI changes (desktop and mobile projects, axe clean)
- [ ] Screenshots at 1440 px and 390 px for visual changes

## Gates that apply (spec §19.4)

- [ ] **Migrations:** expand-only, or the PR carries the `contract` label and a second approval (§20.4). Applied migrations are never edited. Append-only tables only gain columns.
- [ ] **Money / provenance / identity:** changes under `payments`, `provenance` or `identity` have two reviewers; state-machine, money and signature tests added.
- [ ] **Admin writes:** call `requirePermission` first and write an audit entry; RBAC matrix test updated.
- [ ] **3D / media3d:** asset-validation suite green, bundle guard (`node scripts/check-bundles.mjs`) passes, no 3D requests before intent.
- [ ] **Honesty (§11 of the founder brief):** no invented makers, places, certifications, prices or statistics; demo content is `isDemo = true` and shows the DEMO badge.
- [ ] **Secrets:** none committed; new variables are documented in `.env.example` with a local-adapter default.

## Rollback

<!-- Is a Vercel instant rollback enough (docs/runbooks/rollback.md)? If not, say why and what else is needed (feature flag, data fix). -->
