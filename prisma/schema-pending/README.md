# Parked backend schema (frontend-only mode)

These module schemas were drafted during the full build but are incomplete: their models reference
models that do not exist yet (for example `TradeAccount`) and many relations have no opposite field,
so `prisma generate` fails when they sit in `prisma/schema/`.

The site currently runs in FRONTEND-ONLY MODE (docs/build/BUILD_BRIEF.md). The only code that touches
the database uses the `base`, `identity` and `platform` schemas, so those stay in `prisma/schema/`.

When the backend build resumes: move a file back into `prisma/schema/`, run `pnpm exec prisma format`
to add the missing opposite relation fields, add the missing models, and run `pnpm exec prisma validate`.
