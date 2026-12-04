#!/usr/bin/env node
// Migration safety check (spec §8.17, §19.4 item 3, §20.4).
//
// Compares prisma/migrations on this branch with a base ref and fails when:
//   - an existing (already merged) migration was edited, renamed or deleted;
//   - a new migration contains a destructive statement (DROP, type change,
//     SET NOT NULL, NOT NULL column without DEFAULT, RENAME, TRUNCATE, DELETE)
//     and the PR is not approved as a "contract" change
//     (MIGRATION_CONTRACT_APPROVED=true, set by CI from the `contract` label);
//   - a new migration changes an append-only table (§8.1: ProvenanceEvent,
//     CertificateEvent, OrderStatusHistory, ShipmentEvent, AuditLog,
//     ConsentRecord, VerificationLookup) in any way other than adding a
//     nullable or defaulted column, an index or a constraint. A table created
//     in the same migration is exempt (Prisma adds its foreign keys with
//     ALTER TABLE). The contract label does not override this.
// Index creation without CONCURRENTLY is reported as a warning (fine on new or
// small tables; large tables must use CONCURRENTLY, §20.4).
//
// Usage: node scripts/check-migrations.mjs [--base <git ref>]
//   default base: $MIGRATION_BASE_REF, else origin/main.
// Exit codes: 0 ok, 1 violations, 2 usage or git error.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MIGRATIONS_DIR = "prisma/migrations";
export const APPEND_ONLY_TABLES = [
  "ProvenanceEvent",
  "CertificateEvent",
  "OrderStatusHistory",
  "ShipmentEvent",
  "AuditLog",
  "ConsentRecord",
  "VerificationLookup",
];

/** Destructive patterns. Each needs the `contract` label and a second approval. */
const DESTRUCTIVE = [
  {
    re: /\bDROP\s+(TABLE|COLUMN|TYPE|SCHEMA|VIEW|MATERIALIZED\s+VIEW|FUNCTION|EXTENSION)\b/i,
    why: "drops an object",
  },
  { re: /\bALTER\s+COLUMN\s+"?\w+"?\s+(SET\s+DATA\s+)?TYPE\b/i, why: "changes a column type" },
  { re: /\bSET\s+NOT\s+NULL\b/i, why: "adds NOT NULL to an existing column" },
  {
    re: /\bRENAME\s+(COLUMN|TO|CONSTRAINT|VALUE)\b/i,
    why: "renames an object (old code still uses the old name)",
  },
  { re: /\bTRUNCATE\b/i, why: "truncates a table" },
  { re: /\bDELETE\s+FROM\b/i, why: "deletes rows" },
  { re: /\bDROP\s+VALUE\b/i, why: "removes an enum value" },
];

/** Remove SQL comments so commented-out statements do not count. */
export function stripComments(sql) {
  return sql.replace(/\/\*[\s\S]*?\*\//g, "").replace(/--[^\n]*/g, "");
}

/** Split into statements (good enough for Prisma-generated SQL). */
export function statements(sql) {
  return stripComments(sql)
    .split(";")
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/**
 * Analyse the SQL of one new migration.
 * @param {string} sql
 * @returns {{ destructive: string[]; appendOnly: string[]; warnings: string[] }}
 */
export function analyseSql(sql) {
  const destructive = [];
  const appendOnly = [];
  const warnings = [];
  const all = statements(sql);
  const createdHere = new Set(
    all.flatMap((stmt) => {
      const m = stmt.match(/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:"?\w+"?\.)?"?(\w+)"?/i);
      return m?.[1] ? [m[1]] : [];
    }),
  );
  for (const stmt of all) {
    for (const d of DESTRUCTIVE) {
      if (d.re.test(stmt)) destructive.push(`${d.why}: ${stmt.slice(0, 160)}`);
    }
    // ADD COLUMN ... NOT NULL without DEFAULT fails on non-empty tables and
    // breaks old code that inserts rows without the column.
    const addCols = stmt.match(/ADD\s+COLUMN[^,]*/gi) ?? [];
    for (const col of addCols) {
      if (/NOT\s+NULL/i.test(col) && !/DEFAULT/i.test(col)) {
        destructive.push(`adds a NOT NULL column without DEFAULT: ${stmt.slice(0, 160)}`);
      }
    }
    for (const table of APPEND_ONLY_TABLES) {
      if (createdHere.has(table)) continue;
      const touches = new RegExp(
        `(ALTER\\s+TABLE|DROP\\s+TABLE|TRUNCATE|DELETE\\s+FROM|UPDATE)\\s+(ONLY\\s+)?"?${table}"?\\b`,
        "i",
      );
      if (!touches.test(stmt)) continue;
      const onlyAddsColumns =
        /^ALTER TABLE "?\w+"? /i.test(stmt) &&
        stmt
          .replace(/^ALTER TABLE "?\w+"? /i, "")
          .split(/,(?![^()]*\))/)
          .every(
            (part) =>
              /^\s*ADD CONSTRAINT/i.test(part) ||
              (/^\s*ADD COLUMN/i.test(part) && !(/NOT NULL/i.test(part) && !/DEFAULT/i.test(part))),
          );
      if (!onlyAddsColumns) appendOnly.push(`${table} is append-only (§20.4): ${stmt.slice(0, 160)}`);
    }
    if (
      /\bCREATE\s+(UNIQUE\s+)?INDEX\b/i.test(stmt) &&
      !/\bCONCURRENTLY\b/i.test(stmt) &&
      !/\bCREATE\s+TABLE\b/i.test(stmt)
    ) {
      warnings.push(
        `index without CONCURRENTLY (use CONCURRENTLY on large existing tables): ${stmt.slice(0, 120)}`,
      );
    }
  }
  return { destructive, appendOnly, warnings };
}

function git(args) {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

function main(argv) {
  const baseIdx = argv.indexOf("--base");
  const base =
    (baseIdx !== -1 ? argv[baseIdx + 1] : undefined) ?? process.env["MIGRATION_BASE_REF"] ?? "origin/main";
  const contractApproved = process.env["MIGRATION_CONTRACT_APPROVED"] === "true";

  let diff;
  try {
    git(["rev-parse", "--verify", "--quiet", `${base}^{commit}`]);
    diff = git(["diff", "--name-status", "--no-renames", `${base}...HEAD`, "--", MIGRATIONS_DIR]);
  } catch (err) {
    console.error(
      `check-migrations: cannot diff against "${base}". Fetch it first (git fetch origin <branch>).`,
    );
    console.error(String(/** @type {Error} */ (err).message ?? err));
    return 2;
  }

  // Untracked or uncommitted new migrations count too when run locally.
  const untracked = git(["ls-files", "--others", "--exclude-standard", "--", MIGRATIONS_DIR])
    .split("\n")
    .filter(Boolean)
    .map((f) => `A\t${f}`);

  const errors = [];
  const contractNeeded = [];
  const warnings = [];
  const lines = [...diff.split("\n").filter(Boolean), ...untracked];

  for (const line of lines) {
    const [status, file] = line.split("\t");
    if (!file || !file.endsWith(".sql")) continue;
    if (status !== "A") {
      errors.push(
        `${file}: an applied migration was ${status === "D" ? "deleted" : "modified"}. Never edit applied migrations (§8.17); add a new one.`,
      );
      continue;
    }
    if (!existsSync(file)) continue;
    const result = analyseSql(readFileSync(file, "utf8"));
    for (const a of result.appendOnly) errors.push(`${file}: ${a}`);
    for (const d of result.destructive) contractNeeded.push(`${file}: ${d}`);
    for (const w of result.warnings) warnings.push(`${file}: ${w}`);
  }

  for (const w of warnings) console.warn(`warning: ${w}`);
  if (contractNeeded.length > 0) {
    const header = contractApproved
      ? "Destructive statements (allowed: PR is labelled `contract`; needs a second approval):"
      : "Destructive statements need the `contract` label and a second approval (§20.4):";
    (contractApproved ? console.warn : console.error)(header);
    for (const c of contractNeeded) (contractApproved ? console.warn : console.error)(`  ${c}`);
    if (!contractApproved) errors.push("destructive migration without the contract label");
  }
  if (errors.length > 0) {
    console.error("check-migrations: FAILED");
    for (const e of errors) console.error(`  ${e}`);
    return 1;
  }
  console.log(`check-migrations: OK (${lines.length} migration file change(s) against ${base})`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
