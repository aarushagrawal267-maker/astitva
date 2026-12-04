# ASTITVA

The web platform for ASTITVA: an editorial and commerce site for Indian craft,
with artisan provenance, signed certificates that anyone can verify, and a 3D
Viewing Room. The approved specification is
[`ASTITVA_Final_Architecture_Specification.md`](ASTITVA_Final_Architecture_Specification.md).

## Status

**In development; not deployed.** The Phase 1 foundation (tooling, database,
design system, platform and identity modules) is being completed together with
the rest of the v1 scope (§22): catalogue and storytelling, the Viewing Room,
commerce, artisan operations and provenance, enquiries and trade, and the
admin. Treat any page or module as unfinished until its tests and the CI gates
pass.

What this means in practice:

- **Everything runs locally and offline.** Storage, jobs, email, rate limits,
  payments and certificate signing use local adapters (files under `.storage/`,
  an in-process job dispatcher, a built-in test payment gateway, a locally
  generated test signing key). No third-party account is needed.
- **No real money moves.** Payments use the test-mode provider; real
  Razorpay and Stripe adapters only activate with keys.
- **All catalogue content is demonstration content.** Seeded crafts, makers,
  pieces, journal posts and orders are marked `isDemo` and carry a DEMO badge.
  Demo makers are labelled as such and never given invented personal names.
  Demo imagery is original procedural 3D renders, labelled as demonstration
  renders.
- **Deployment is not set up.** The CI workflow runs on GitHub's runners with
  no accounts. The deploy workflow (Vercel, Neon) needs the founders' accounts
  and fails, honestly, until they are added.

### Website forms

Every form on the static site (contact, service enquiries, newsletter, craft
interest, account requests, email preferences) is emailed to
astitva.india23@gmail.com through [FormSubmit](https://formsubmit.co), via
`src/lib/forms/submit.ts`. **The first submission triggers an activation email
from FormSubmit to astitva.india23@gmail.com; someone must click "Activate
form" in it once**, after which every submission arrives as an email. Passwords
and card data are never sent. See `docs/build/HANDOFF.md`.

## Quick start

Requires Node.js 22 (`.nvmrc`), pnpm via corepack, and PostgreSQL 16.

```bash
corepack enable
pnpm install
cp .env.example .env        # then fill SESSION_SECRET and TOTP_ENCRYPTION_KEY (openssl rand -base64 32)
pnpm db:deploy              # migrate the dev database (create astitva and astitva_test first)
pnpm db:seed                # demo content only
pnpm dev                    # http://localhost:3000
```

Full setup, database creation, module rules and testing:
[docs/engineering.md](docs/engineering.md).

## Common commands

| Command                                               | Purpose                                                    |
| ----------------------------------------------------- | ---------------------------------------------------------- |
| `pnpm dev`                                            | development server                                         |
| `pnpm typecheck` / `pnpm lint` / `pnpm format:check`  | static checks                                              |
| `pnpm test`                                           | unit and integration tests (real PostgreSQL test database) |
| `pnpm build && pnpm test:e2e`                         | Playwright, desktop and mobile                             |
| `pnpm db:migrate` / `pnpm db:deploy` / `pnpm db:seed` | database                                                   |

## Documentation

- [Engineering guide](docs/engineering.md): stack, setup, module boundaries,
  adapters, database and migrations, testing, CI gates, deployments.
- [Rollback runbook](docs/runbooks/rollback.md): Vercel instant rollback and the
  expand/contract migration policy.
