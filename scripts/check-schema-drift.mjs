#!/usr/bin/env node
// Schema drift check (spec §8.17, §19.4 item 3).
//
// After `prisma migrate deploy` on a fresh database, the Prisma schema
// (prisma/schema/, one file per module) must describe exactly what the
// migrations built. `prisma migrate diff --from-config-datasource --to-schema`
// prints the SQL that would turn the database into the schema; anything it
// prints is drift: a model changed without a migration, or a migration that
// does not match the schema.
//
// Some database objects are written by hand in migration SQL because Prisma
// cannot express them (§8.17): partial and NULLS NOT DISTINCT unique indexes,
// GIN / trigram indexes, expression indexes, CHECK constraints and generated
// tsvector columns. Prisma does not know them, so its diff proposes to drop
// them. Those proposals are expected and ignored; everything else fails.
// (Triggers, functions, grants and extensions are not part of Prisma's diff.)
//
// Usage: DATABASE_URL=<migrated db> node scripts/check-schema-drift.mjs [--schema prisma/schema]
// Exit codes: 0 no drift, 1 drift, 2 could not run the diff.

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { statements } from "./check-migrations.mjs";

const MIGRATIONS_DIR = "prisma/migrations";

/** Unquoted identifier from `"Name"`, `Name` or `schema."Name"`. */
const ident = (raw) => String(raw).split(".").pop().replace(/"/g, "");
const IDENT = String.raw`((?:"?\w+"?\.)?"?\w+"?)`;

/**
 * Collect the names of hand-written objects Prisma cannot model.
 * @param {string} sql all migration SQL, concatenated
 * @returns {{ indexes: Set<string>; constraints: Set<string>; generatedColumns: Set<string> }}
 *   generatedColumns holds "Table.column".
 */
export function handWrittenObjects(sql) {
  const indexes = new Set();
  const constraints = new Set();
  const generatedColumns = new Set();
  const createIndex = new RegExp(
    String.raw`^CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:CONCURRENTLY\s+)?(?:IF\s+NOT\s+EXISTS\s+)?${IDENT}\s+ON\s+(?:ONLY\s+)?${IDENT}\s*(.*)$`,
    "i",
  );
  for (const stmt of statements(sql)) {
    const idx = stmt.match(createIndex);
    if (idx) {
      const rest = idx[3] ?? "";
      const special =
        /\bWHERE\b/i.test(rest) ||
        /NULLS\s+NOT\s+DISTINCT/i.test(rest) ||
        /\bUSING\s+(gin|gist|brin|hash|spgist)\b/i.test(rest) ||
        /_ops\b/i.test(rest) ||
        // expression index: a parenthesis or function call inside the column list
        /^\s*(USING\s+\w+\s*)?\((?:[^()]*\([^()]*\))/i.test(rest);
      if (special) indexes.add(ident(idx[1]));
    }
    for (const m of stmt.matchAll(new RegExp(String.raw`CONSTRAINT\s+${IDENT}\s+CHECK\b`, "gi"))) {
      constraints.add(ident(m[1]));
    }
    const table = stmt.match(
      new RegExp(
        String.raw`^(?:CREATE|ALTER)\s+TABLE\s+(?:IF\s+(?:NOT\s+)?EXISTS\s+)?(?:ONLY\s+)?${IDENT}`,
        "i",
      ),
    );
    if (table) {
      for (const m of stmt.matchAll(/"?(\w+)"?\s+[\w\s()]+?\s+GENERATED\s+ALWAYS\s+AS\s*\(/gi)) {
        generatedColumns.add(`${ident(table[1])}.${m[1]}`);
      }
    }
  }
  return { indexes, constraints, generatedColumns };
}

/** Split `ALTER TABLE "T" a, b, c` into its table and top-level actions. */
function alterParts(stmt) {
  const m = stmt.match(new RegExp(String.raw`^ALTER\s+TABLE\s+(?:ONLY\s+)?${IDENT}\s+(.*)$`, "i"));
  if (!m) return null;
  const parts = [];
  let depth = 0;
  let current = "";
  for (const ch of m[2] ?? "") {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return { table: ident(m[1]), parts };
}

/**
 * Drop the expected proposals from a diff script and return what is left.
 * @param {string} diffSql output of `prisma migrate diff --script`
 * @param {ReturnType<typeof handWrittenObjects>} known
 * @returns {{ drift: string[]; ignored: string[] }}
 */
export function filterDrift(diffSql, known) {
  const drift = [];
  const ignored = [];
  for (const stmt of statements(diffSql)) {
    if (/^(BEGIN|COMMIT)$/i.test(stmt)) continue;
    const dropIndex = stmt.match(
      new RegExp(String.raw`^DROP\s+INDEX\s+(?:CONCURRENTLY\s+)?(?:IF\s+EXISTS\s+)?${IDENT}$`, "i"),
    );
    if (dropIndex && known.indexes.has(ident(dropIndex[1]))) {
      ignored.push(stmt);
      continue;
    }
    const alter = alterParts(stmt);
    if (alter) {
      const left = alter.parts.filter((part) => {
        const c = part.match(new RegExp(String.raw`^DROP\s+CONSTRAINT\s+(?:IF\s+EXISTS\s+)?${IDENT}$`, "i"));
        if (c && known.constraints.has(ident(c[1]))) return false;
        const col = part.match(
          /^(?:DROP|ALTER|ADD)\s+(?:COLUMN\s+)?(?:IF\s+(?:NOT\s+)?EXISTS\s+)?"?(\w+)"?/i,
        );
        if (col && known.generatedColumns.has(`${alter.table}.${col[1]}`)) return false;
        return true;
      });
      if (left.length === 0) {
        ignored.push(stmt);
        continue;
      }
      if (left.length < alter.parts.length) {
        ignored.push(`${stmt} (partly)`);
        drift.push(`ALTER TABLE "${alter.table}" ${left.join(", ")}`);
        continue;
      }
    }
    drift.push(stmt);
  }
  return { drift, ignored };
}

function migrationSql(dir) {
  if (!existsSync(dir)) return "";
  let out = "";
  for (const name of readdirSync(dir).sort()) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) out += migrationSql(full);
    else if (name.endsWith(".sql")) out += readFileSync(full, "utf8") + "\n;\n";
  }
  return out;
}

function main(argv) {
  const i = argv.indexOf("--schema");
  const schema =
    (i !== -1 ? argv[i + 1] : undefined) ??
    (existsSync("prisma/schema") ? "prisma/schema" : "prisma/schema.prisma");
  let diff;
  try {
    diff = execFileSync(
      "pnpm",
      ["exec", "prisma", "migrate", "diff", "--from-config-datasource", "--to-schema", schema, "--script"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], maxBuffer: 64 * 1024 * 1024 },
    );
  } catch (err) {
    console.error(
      `check-schema-drift: prisma migrate diff failed: ${String(/** @type {Error} */ (err).message ?? err)}`,
    );
    return 2;
  }
  const { drift, ignored } = filterDrift(diff, handWrittenObjects(migrationSql(MIGRATIONS_DIR)));
  for (const s of ignored) console.log(`ignored (hand-written SQL Prisma cannot model): ${s.slice(0, 160)}`);
  if (drift.length > 0) {
    console.error(`check-schema-drift: FAILED. ${schema} and prisma/migrations disagree:`);
    for (const s of drift) console.error(`  ${s.slice(0, 300)}`);
    console.error("Create a migration (pnpm db:migrate) or fix the schema so they match (§8.17).");
    return 1;
  }
  console.log(`check-schema-drift: OK (${schema} matches the migrated database)`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
