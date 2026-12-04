import { defineConfig } from "vitest/config";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import { createRequire } from "node:module";

// Unit and integration tests (spec §19.1). Integration tests use the real
// PostgreSQL 16 test database (DATABASE_URL_TEST, see test/setup.ts); files run
// one at a time because they share that database.
// Variables from .env (if present) are exposed to tests; values already set in
// the process environment (CI) win. test/setup.ts then points DATABASE_URL at
// DATABASE_URL_TEST.
const envFile = path.resolve(__dirname, ".env");
const fileEnv: Record<string, string> = existsSync(envFile)
  ? (parseEnv(readFileSync(envFile, "utf8")) as Record<string, string>)
  : {};
const env = Object.fromEntries(Object.entries(fileEnv).filter(([key]) => process.env[key] === undefined));

// test/setup.ts imports "dotenv/config", but dotenv is not a direct
// dependency, so Vite cannot resolve it from test/. Point it at the copy
// dotenv-cli depends on. (The variables are already loaded above.)
function dotenvAlias(): Record<string, string> {
  try {
    const fromCli = createRequire(createRequire(__filename).resolve("dotenv-cli/package.json"));
    return { "dotenv/config": fromCli.resolve("dotenv/config") };
  } catch {
    return {};
  }
}

export default defineConfig({
  resolve: {
    alias: {
      ...dotenvAlias(),
      "@": path.resolve(__dirname, "src"),
      "server-only": path.resolve(__dirname, "test/server-only-stub.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "test/**/*.test.ts", "scripts/**/*.test.ts"],
    exclude: ["node_modules/**", "e2e/**", "src/generated/**", "scripts/3d/**"],
    env,
    setupFiles: ["test/setup.ts"],
    fileParallelism: false,
    testTimeout: 20000,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/generated/**", "src/**/*.test.{ts,tsx}", "src/**/*.d.ts"],
      reporter: ["text-summary", "lcov", "json-summary"],
      // §19.4: domain modules keep at least 90 % line coverage; there is no
      // global target. Enforced only when run with `--coverage` (CI does).
      // A glob that matches no files yet is skipped.
      thresholds: {
        "src/server/modules/identity/**": { lines: 90 },
        "src/server/modules/commerce/**": { lines: 90 },
        "src/server/modules/payments/**": { lines: 90 },
        "src/server/modules/provenance/**": { lines: 90 },
        "src/server/modules/production/**": { lines: 90 },
      },
    },
  },
});
