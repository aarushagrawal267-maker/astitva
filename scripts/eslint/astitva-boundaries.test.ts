import path from "node:path";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";
import { checkImport, resolveSpecifier } from "./astitva-boundaries.mjs";

const root = path.resolve(__dirname, "../..");

describe("resolveSpecifier", () => {
  it("maps the @/ alias and relative paths to repository paths", () => {
    const from = path.join(root, "src/server/modules/identity/service.ts");
    expect(resolveSpecifier(root, from, "@/server/db/client")).toBe("src/server/db/client");
    expect(resolveSpecifier(root, from, "../platform/audit")).toBe("src/server/modules/platform/audit");
    expect(resolveSpecifier(root, from, "zod")).toBeNull();
  });
});

describe("checkImport", () => {
  const base = { isClient: false, typeOnly: false };

  it("keeps Prisma inside src/server", () => {
    expect(checkImport({ ...base, importer: "src/app/page.tsx", spec: "@prisma/client", target: null })).toBe(
      "prismaOutsideServer",
    );
    expect(
      checkImport({
        ...base,
        importer: "src/lib/x.ts",
        spec: "@/generated/prisma/client",
        target: "src/generated/prisma/client",
      }),
    ).toBe("prismaOutsideServer");
    expect(
      checkImport({
        ...base,
        importer: "src/server/db/client.ts",
        spec: "@/generated/prisma/client",
        target: "src/generated/prisma/client",
      }),
    ).toBeNull();
    expect(
      checkImport({
        ...base,
        importer: "src/app/page.tsx",
        spec: "@/server/db/client",
        target: "src/server/db/client",
      }),
    ).toBe("dbOutsideServer");
  });

  it("allows only module indexes across modules", () => {
    const importer = "src/server/modules/identity/service.ts";
    expect(
      checkImport({
        ...base,
        importer,
        spec: "@/server/modules/platform",
        target: "src/server/modules/platform",
      }),
    ).toBeNull();
    expect(
      checkImport({
        ...base,
        importer,
        spec: "@/server/modules/platform/index",
        target: "src/server/modules/platform/index",
      }),
    ).toBeNull();
    expect(
      checkImport({
        ...base,
        importer,
        spec: "../platform/audit-repo",
        target: "src/server/modules/platform/audit-repo",
      }),
    ).toBe("moduleDeepImport");
    expect(
      checkImport({
        ...base,
        importer: "src/app/admin/page.tsx",
        spec: "@/server/modules/identity/repo",
        target: "src/server/modules/identity/repo",
      }),
    ).toBe("moduleDeepImport");
    // The job registry may import a module's consumers file, and nothing else.
    const registry = "src/server/jobs/registry.ts";
    expect(
      checkImport({
        ...base,
        importer: registry,
        spec: "@/server/modules/commerce/consumers",
        target: "src/server/modules/commerce/consumers",
      }),
    ).toBeNull();
    expect(
      checkImport({
        ...base,
        importer: registry,
        spec: "@/server/modules/commerce/repo",
        target: "src/server/modules/commerce/repo",
      }),
    ).toBe("moduleDeepImport");
    // Inside the same module anything goes.
    expect(
      checkImport({
        ...base,
        importer: "src/server/modules/platform/index.ts",
        spec: "./media",
        target: "src/server/modules/platform/media",
      }),
    ).toBeNull();
  });

  it("keeps admin code out of public routes", () => {
    expect(
      checkImport({
        ...base,
        importer: "src/app/(site)/page.tsx",
        spec: "@/components/admin/table",
        target: "src/components/admin/table",
      }),
    ).toBe("adminFromPublic");
    expect(
      checkImport({
        ...base,
        importer: "src/app/admin/page.tsx",
        spec: "@/components/admin/table",
        target: "src/components/admin/table",
      }),
    ).toBeNull();
  });

  it("keeps server code out of client components, except Server Actions and types", () => {
    const importer = "src/components/ui/login-form.tsx";
    expect(
      checkImport({
        importer,
        spec: "@/server/modules/identity",
        target: "src/server/modules/identity",
        isClient: true,
        typeOnly: false,
      }),
    ).toBe("serverFromClient");
    expect(
      checkImport({
        importer,
        spec: "@/server/actions/auth",
        target: "src/server/actions/auth",
        isClient: true,
        typeOnly: false,
      }),
    ).toBeNull();
    expect(
      checkImport({
        importer,
        spec: "@/server/core/context",
        target: "src/server/core/context",
        isClient: true,
        typeOnly: true,
      }),
    ).toBeNull();
  });
});

describe("eslint.config.mjs (integration)", () => {
  // .js fixture paths: lintText files need not exist, and plain JS skips the type-aware project service.
  const eslint = new ESLint({ cwd: root });
  const lint = async (code: string, file: string) => {
    const [result] = await eslint.lintText(code, { filePath: path.join(root, file) });
    return (result?.messages ?? []).map((m) => m.ruleId);
  };

  it("bans motion and three in (shop) routes", async () => {
    const rules = await lint(
      'import { motion } from "motion/react";\nimport * as THREE from "three";\nexport const x = [motion, THREE];\n',
      "src/app/(shop)/bag/fixture.js",
    );
    expect(rules.filter((r) => r === "no-restricted-imports")).toHaveLength(2);
  }, 60000);

  it("flags a client component importing a server module", async () => {
    const rules = await lint(
      '"use client";\nimport { can } from "@/server/modules/identity";\nexport const x = can;\n',
      "src/components/ui/fixture.js",
    );
    expect(rules).toContain("astitva/module-boundaries");
  }, 60000);
});
