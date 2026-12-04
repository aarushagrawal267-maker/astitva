# Runbook: rolling back a release

Spec: §20.3 step 5 (rollback), §20.4 (migrations policy), §8.17, §20.7
(alerts). Owner: engineering lead. Anyone with production access to Vercel
may run steps 1 to 3; database restores need the OWNER's decision.

Rollback is cheap and safe **because migrations are expand-only**: every
production schema change keeps the previous build working (section 4). That
is what makes a Vercel instant rollback a complete rollback for nearly every
incident. Do not weaken that rule to ship faster.

## 1. Decide: switch off, roll back, or fix forward

| Situation                                                                             | Do this                                                                                                    |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| One feature misbehaves and has a flag (for example the Viewing Room, `viewingRoom`)   | Turn the flag off in Admin, Settings (a `Setting` row, audited). No deploy needed.                         |
| The new release is broken (errors, checkout or `/verify` failing, wrong prices shown) | Vercel instant rollback (section 2). Do it first, investigate after.                                       |
| The bad change is data, not code (a backfill wrote wrong values)                      | Fix forward with a new migration or a reviewed data fix (section 4.3). A code rollback does not undo data. |
| A secret leaked                                                                       | Rotate it (§17.2) before or alongside any rollback; a rollback does not revoke anything.                   |

If in doubt during a payments or provenance incident, roll back first.

## 2. Vercel instant rollback

Production deployments are immutable; a rollback points the production
domains at an earlier deployment without rebuilding.

**Dashboard:** Vercel, project, Deployments, filter Production, open the last
known-good deployment (the `production` job summary of each release records
which deployment it replaced), then Instant Rollback, and confirm.

**CLI:**

```bash
vercel ls --prod                         # find the last good deployment URL
vercel rollback <deployment-url> --yes   # point production at it
vercel rollback status                   # wait until it completes
```

After a rollback Vercel stops assigning the production domains to new
production deployments until you promote one again. To return to normal:
deploy the fix through a release, or `vercel promote <deployment-url>`.

Then:

1. Run the smoke checks against production:
   `SMOKE_BASE_URL=https://<domain> SMOKE_PIECE_PATH=/piece/<slug> SMOKE_WEBHOOK_PATHS=/api/webhooks/<provider> node scripts/smoke.mjs`
2. Watch for 15 minutes: Sentry error rate, webhook failures, the outbox
   backlog, the payment reconciliation alert (§20.7).
3. Payment webhooks that arrived during the incident are retried by the
   providers and are idempotent (`WebhookEvent`); check the provider dashboard
   for deliveries that exhausted their retries and replay them.
4. Post in the incident channel: what was rolled back, to which deployment,
   when, and the smoke result.

## 3. Staging and preview

Staging rolls back the same way (the `staging` custom environment). Previews
are disposable: push a fix or close the PR (its Neon branch is deleted).

## 4. Database changes and rollback (§20.4, §8.17)

### 4.1 The rule: expand, then contract

Every release may only **expand** the schema:

- add tables, nullable columns, columns with a default, indexes (large tables:
  `CREATE INDEX CONCURRENTLY`), enum values;
- never drop, rename, narrow a type, or add `NOT NULL` without a default in the
  same release as the code that needs it.

Removing the old shape is a later **contract** release, shipped only after
no deployed build (including the rollback target) still uses it. CI enforces
this: destructive statements fail the `migrations` job unless the PR carries
the `contract` label and a second approval; append-only tables only ever gain
columns, even with the label.

Example, renaming `Product.subtitle` to `Product.standfirst`:

1. Release N (expand): add `standfirst`; write both; backfill in batches; read
   `standfirst` with a fallback to `subtitle`.
2. Release N+1: read and write `standfirst` only.
3. Release N+2 (contract, labelled `contract`): drop `subtitle`.

At every step the previous release still works against the current schema,
so rolling back one release is always safe.

### 4.2 Migrations are not rolled back

We do not run down-migrations in production. After a code rollback the newer
schema stays in place, and the older build works with it by construction.
The deploy order makes this hold: migrations run **before** the new build is
promoted (`deploy.yml`, production job), and only expand-only migrations ship
in a normal release.

Rolling back **across a contract release** is the one unsafe case: the
older build may expect a column that is now gone. So:

- a contract release ships alone (no feature changes in it);
- before approving it, check that the rollback target (the deployment it
  replaces) no longer uses the removed objects;
- if a contract release must be undone, fix forward: a new expand migration
  re-adds the object (data restored from backup if needed, section 4.3).

### 4.3 When the data itself is wrong

1. Stop the source: flag off, or roll back the code that writes the bad data.
2. Fix forward with a reviewed migration or data script, run through the
   pipeline (`prisma migrate deploy`), never by hand in a production console.
3. If rows were lost or corrupted beyond repair: restore a Neon branch at a
   point in time just before the incident, compare, and copy the affected rows
   back with a reviewed script. Production itself is not rewound.
4. A full point-in-time restore of production is the last resort and needs the
   OWNER's decision: everything written after the restore point is lost and
   must be reconciled from the payment providers, the outbox and the audit
   log. Before every production migration the approver confirms the latest
   restore point exists (§20.4).

Append-only tables (`ProvenanceEvent`, `CertificateEvent`, `AuditLog`,
`OrderStatusHistory`, `ShipmentEvent`, `ConsentRecord`, `VerificationLookup`)
are never edited to repair an incident. Corrections are new rows (for
certificates: supersede, revoke or correct flows, §14).

## 5. Demonstrating a rollback (Phase 1 exit criterion, §21.2)

Run on staging once the deploy workflow is configured, and again before
launch. Record the result in the table below.

1. Note the current staging deployment (A): `vercel ls --environment staging`
   (or the Deployments page).
2. Merge a harmless, visible change (for example a footer build stamp) so the
   pipeline deploys B; confirm B is live and its smoke checks pass.
3. Roll staging back to A (section 2, using the staging deployment). Confirm A
   is served again and run `node scripts/smoke.mjs` against staging.
4. Promote B again (`vercel promote <B-url>`), confirm, run the smoke checks.
5. Note the timings: rollback to serving A should take well under a minute.

| Date        | Environment | From | To  | Time to serve | Smoke | By                                 |
| ----------- | ----------- | ---- | --- | ------------- | ----- | ---------------------------------- |
| not yet run | staging     |      |     |               |       | needs the founders' Vercel account |
