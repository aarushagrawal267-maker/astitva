// ESLint flat config (spec §6.13). Run with `pnpm lint`.
//
// Layers, in order:
//   1. Next.js core-web-vitals + Next's TypeScript preset.
//   2. typescript-eslint `strict`, plus a few type-aware rules that are cheap
//      and catch real bugs (floating promises, misused promises).
//   3. jsx-a11y `recommended` (Next only enables a handful of a11y rules).
//   4. Architecture boundaries (scripts/eslint/astitva-boundaries.mjs):
//      Prisma only in src/server, other modules only through their index,
//      no admin code in public routes, no server code in client components.
//   5. Route bundle bans: no three / @react-three / model-viewer / motion in
//      Home, (shop), /verify, the shared shell or their component folders;
//      no 3D in any layout. Lint
//      sees direct imports only; scripts/check-bundles.mjs checks the built
//      chunks, which also catches transitive imports.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import tseslint from "typescript-eslint";
import jsxA11y from "eslint-plugin-jsx-a11y";
import astitva from "./scripts/eslint/astitva-boundaries.mjs";

const root = path.dirname(fileURLToPath(import.meta.url));

const THREE_D_PATTERNS = [
  {
    group: ["three", "three/*"],
    message: "three.js is only allowed on /viewing-room and lazily on piece pages (§6.9, §19.4).",
  },
  { group: ["@react-three/*"], message: "React Three Fiber is only allowed on /viewing-room (§6.9, §19.4)." },
  {
    group: ["@google/model-viewer", "@google/model-viewer/*"],
    message: "model-viewer loads only on intent on piece pages (§6.9, §19.4).",
  },
  { group: ["@/components/three/*"], message: "3D components must not be imported here (§6.9, §19.4)." },
];
const MOTION_PATTERNS = [
  {
    group: ["motion", "motion/*", "framer-motion", "framer-motion/*"],
    message: "Motion is not allowed in Home or (shop) bundles; use CSS transitions (§6.8, §18.1).",
  },
];

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  ...tseslint.configs.strict,

  // Accessibility: full jsx-a11y recommended set (plugin already registered by Next).
  {
    name: "astitva/jsx-a11y",
    files: ["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"],
    rules: jsxA11y.flatConfigs.recommended.rules,
  },

  // Type-aware rules, TypeScript files only (they are all in tsconfig.json).
  {
    name: "astitva/type-aware",
    files: ["**/*.{ts,tsx,mts,cts}"],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: root },
    },
    rules: {
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": ["error", { checksVoidReturn: { attributes: false } }],
      "@typescript-eslint/await-thenable": "error",
      "@typescript-eslint/switch-exhaustiveness-check": [
        "error",
        { considerDefaultExhaustiveForUnions: true },
      ],
    },
  },

  // Project conventions.
  {
    name: "astitva/conventions",
    files: ["**/*.{ts,tsx,mts,cts}"],
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      // `any` needs a documented exception (§6.13): disable per line with a reason.
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
    },
  },

  // Architecture boundaries for application code.
  {
    name: "astitva/boundaries",
    files: ["src/**/*.{js,jsx,mjs,ts,tsx,mts,cts}"],
    plugins: { astitva },
    rules: { "astitva/module-boundaries": ["error", { root }] },
  },

  // Layouts and templates: no 3D (they are shared first-load code, §19.4).
  {
    name: "astitva/no-3d-in-layouts",
    files: ["src/app/**/layout.tsx", "src/app/**/template.tsx"],
    ignores: ["src/app/(site)/viewing-room/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: THREE_D_PATTERNS }],
    },
  },
  // Home, (shop), /verify and the shared shell: no 3D and no Motion (§6.8).
  // Listed after the layout block so it wins for files matched by both.
  {
    name: "astitva/no-heavy-bundles-home-shop",
    files: [
      "src/app/page.tsx",
      "src/app/layout.tsx",
      "src/app/(site)/page.tsx",
      "src/app/(site)/layout.tsx",
      "src/app/(site)/verify/**",
      "src/app/(shop)/**",
      "src/components/layout/**",
      // Components owned by those routes: Home sections, bag and checkout,
      // and the /verify certificate views.
      "src/components/home/**",
      "src/components/commerce/**",
      "src/components/provenance/**",
    ],
    rules: {
      "no-restricted-imports": ["error", { patterns: [...THREE_D_PATTERNS, ...MOTION_PATTERNS] }],
    },
  },

  // Tests and tooling: relax rules that fight test ergonomics.
  {
    name: "astitva/tests",
    files: ["**/*.test.{ts,tsx}", "e2e/**", "test/**"],
    rules: {
      "@typescript-eslint/no-non-null-assertion": "off",
    },
  },
  {
    name: "astitva/plain-js",
    files: ["**/*.{js,mjs,cjs}"],
    rules: {
      // Plain JS files (scripts, configs) use JSDoc types, not TS syntax.
      "@typescript-eslint/no-require-imports": "off",
    },
  },

  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "src/generated/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    ".storage/**",
    "public/vendor/**",
    // Backend-dependent admin code parked until the backend exists; excluded from tsconfig too
    // (docs/build/INTEGRATION_NOTES.md, "Admin in frontend-only mode").
    "quarantine/**",
  ]),
]);
