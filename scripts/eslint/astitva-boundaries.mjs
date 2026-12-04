// Local ESLint plugin: architecture boundaries for ASTITVA (spec §6.13, §7.1).
//
// Rules are path based: every import specifier is resolved to a repository
// path ("@/x" -> "src/x", "./x" relative to the importing file) and checked
// against the module rules below. Bare package names are checked only for
// Prisma. Package bans per route (three, motion, ...) live in
// eslint.config.mjs as `no-restricted-imports`, because they are plain names.
//
// Why a local rule instead of eslint-plugin-boundaries: the checks are small,
// they must understand the "@/" alias and "use client" files, and a local rule
// is easy to test (scripts/eslint/astitva-boundaries.test.ts).

import path from "node:path";

const SERVER = "src/server/";
const GENERATED = "src/generated/";
const MODULES = "src/server/modules/";
const SERVER_DB = "src/server/db/";
const SERVER_ACTIONS = "src/server/actions/";
const ADMIN_DIRS = ["src/app/admin/", "src/components/admin/"];
// The job registry is the one place that may reach a module's consumers file
// (src/server/modules/<m>/consumers.ts registers its job handlers).
const JOBS = "src/server/jobs/";
const CONSUMERS_RE = /^consumers(\.(ts|js|mjs))?$/;

/** @param {string} p */
const toPosix = (p) => p.split(path.sep).join("/");

/**
 * Resolve an import specifier to a repository-relative POSIX path, or null for
 * bare package specifiers.
 * @param {string} root absolute repository root
 * @param {string} fromFile absolute path of the importing file
 * @param {string} spec import specifier
 * @returns {string | null}
 */
export function resolveSpecifier(root, fromFile, spec) {
  if (spec.startsWith("@/")) return "src/" + spec.slice(2);
  if (spec === "@") return "src";
  if (spec.startsWith("./") || spec.startsWith("../") || spec === "." || spec === "..") {
    const abs = path.resolve(path.dirname(fromFile), spec);
    return toPosix(path.relative(root, abs));
  }
  return null;
}

/** @param {string} target @param {string} dir dir with trailing slash */
const isInside = (target, dir) => target === dir.slice(0, -1) || target.startsWith(dir);

/**
 * Module name and the remainder of the path for a target inside
 * src/server/modules/<name>/...
 * @param {string} target
 */
function moduleOf(target) {
  if (!target.startsWith(MODULES)) return null;
  const rest = target.slice(MODULES.length);
  const slash = rest.indexOf("/");
  if (slash === -1) return { name: rest, inner: "" };
  return { name: rest.slice(0, slash), inner: rest.slice(slash + 1) };
}

const INDEX_RE = /^index(\.(ts|tsx|js|mjs))?$/;

/**
 * Pure check used by the rule and by the unit tests.
 * @param {{ importer: string; spec: string; target: string | null; isClient: boolean; typeOnly: boolean }} input
 *   importer and target are repository-relative POSIX paths.
 * @returns {string | null} message id, or null when the import is allowed
 */
export function checkImport({ importer, spec, target, isClient, typeOnly }) {
  const importerInServer = importer.startsWith(SERVER);

  // 1. Prisma and the generated client stay inside src/server.
  if (!importerInServer) {
    const isPrismaPackage =
      target === null && (/^@prisma\//.test(spec) || spec === "prisma" || spec.startsWith("prisma/"));
    const isGenerated = target !== null && isInside(target, GENERATED);
    if (isPrismaPackage || isGenerated) return "prismaOutsideServer";
    if (target !== null && isInside(target, SERVER_DB) && !typeOnly) return "dbOutsideServer";
  }

  if (target === null) return null;

  // 2. Other modules are reached only through their index (public API).
  const mod = moduleOf(target);
  if (mod && mod.inner !== "" && !INDEX_RE.test(mod.inner)) {
    const importerMod = moduleOf(importer);
    const registryImport = importer.startsWith(JOBS) && CONSUMERS_RE.test(mod.inner);
    if ((!importerMod || importerMod.name !== mod.name) && !registryImport) return "moduleDeepImport";
  }

  // 3. Admin code is never imported from public routes or shared components.
  if (ADMIN_DIRS.some((d) => isInside(target, d)) && !ADMIN_DIRS.some((d) => isInside(importer, d))) {
    return "adminFromPublic";
  }

  // 4. Client components import nothing from src/server except Server Actions
  //    (files under src/server/actions, which are "use server") and types.
  if (isClient && !typeOnly && isInside(target, SERVER) && !isInside(target, SERVER_ACTIONS)) {
    return "serverFromClient";
  }

  return null;
}

/** @param {import("estree").Program} program */
function hasUseClient(program) {
  for (const stmt of program.body) {
    if (stmt.type !== "ExpressionStatement") break;
    // `directive` is set by espree and the TS parser on prologue strings.
    const directive = /** @type {{ directive?: string }} */ (stmt).directive;
    if (directive === undefined) break;
    if (directive === "use client") return true;
  }
  return false;
}

/** @type {import("eslint").Rule.RuleModule} */
const moduleBoundaries = {
  meta: {
    type: "problem",
    docs: {
      description: "Enforce ASTITVA module, Prisma, admin and client/server boundaries (§6.13, §7.1).",
    },
    schema: [
      {
        type: "object",
        properties: { root: { type: "string" } },
        required: ["root"],
        additionalProperties: false,
      },
    ],
    messages: {
      prismaOutsideServer:
        "Prisma (`{{spec}}`) may only be imported inside src/server. Call a module's public API (`@/server/modules/<module>`) instead.",
      dbOutsideServer:
        "The database client (`{{spec}}`) may only be imported inside src/server. Call a module's public API instead.",
      moduleDeepImport:
        "`{{spec}}` reaches into another module's internals. Import only from the module index (`@/server/modules/<module>`), §7.1.",
      adminFromPublic:
        "`{{spec}}` is admin code and must not be imported outside src/app/admin and src/components/admin.",
      serverFromClient:
        "Client components must not import server code (`{{spec}}`). Pass data from a Server Component, or call a Server Action from src/server/actions.",
    },
  },
  create(context) {
    const options = /** @type {{ root: string }} */ (context.options[0]);
    const root = options.root;
    const filename = context.filename;
    const importer = toPosix(path.relative(root, filename));
    if (importer.startsWith("..")) return {};
    const isClient = hasUseClient(context.sourceCode.ast);

    /**
     * @param {import("estree").Node} node
     * @param {unknown} source
     * @param {boolean} typeOnly
     */
    function check(node, source, typeOnly) {
      if (!source || typeof source !== "object") return;
      const lit = /** @type {{ type?: string; value?: unknown }} */ (source);
      if (lit.type !== "Literal" || typeof lit.value !== "string") return;
      const spec = lit.value;
      const target = resolveSpecifier(root, filename, spec);
      const messageId = checkImport({ importer, spec, target, isClient, typeOnly });
      if (messageId) context.report({ node, messageId, data: { spec } });
    }

    /** @param {any} node  ESTree + TS import node (importKind / exportKind are TS-only) */
    const declTypeOnly = (node) => {
      if (node.importKind === "type" || node.exportKind === "type") return true;
      const specs = node.specifiers ?? [];
      return specs.length > 0 && specs.every((s) => s.importKind === "type" || s.exportKind === "type");
    };

    return {
      ImportDeclaration(node) {
        check(node, node.source, declTypeOnly(node));
      },
      ExportNamedDeclaration(node) {
        if (node.source) check(node, node.source, declTypeOnly(node));
      },
      ExportAllDeclaration(node) {
        check(node, node.source, declTypeOnly(node));
      },
      ImportExpression(node) {
        check(node, node.source, false);
      },
    };
  },
};

const plugin = {
  meta: { name: "astitva-boundaries", version: "1.0.0" },
  rules: { "module-boundaries": moduleBoundaries },
};

export default plugin;
