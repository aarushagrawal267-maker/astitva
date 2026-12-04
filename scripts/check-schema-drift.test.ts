import { describe, expect, it } from "vitest";
import { filterDrift, handWrittenObjects } from "./check-schema-drift.mjs";

const migrations = `
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
  CREATE TABLE "Product" ("id" TEXT NOT NULL, "title" TEXT NOT NULL,
    "searchVector" tsvector GENERATED ALWAYS AS (to_tsvector('simple', coalesce("title", ''))) STORED,
    CONSTRAINT "Product_pkey" PRIMARY KEY ("id"));
  CREATE UNIQUE INDEX "Product_slug_key" ON "Product"("slug");
  CREATE INDEX "Product_search_idx" ON "Product" USING GIN ("searchVector");
  CREATE INDEX "Product_title_trgm_idx" ON "Product" USING gin ("title" gin_trgm_ops);
  CREATE UNIQUE INDEX "Model3DAsset_published_key" ON "Model3DAsset" ("productId", "variantId") NULLS NOT DISTINCT WHERE "status" = 'PUBLISHED';
  CREATE INDEX "User_email_lower_idx" ON "User" (lower("email"));
  ALTER TABLE "Payment" ADD CONSTRAINT "Payment_amount_check" CHECK ("amountMinor" >= 0);
`;

describe("handWrittenObjects", () => {
  it("collects only what Prisma cannot model", () => {
    const known = handWrittenObjects(migrations);
    expect([...known.indexes].sort()).toEqual([
      "Model3DAsset_published_key",
      "Product_search_idx",
      "Product_title_trgm_idx",
      "User_email_lower_idx",
    ]);
    expect([...known.constraints]).toEqual(["Payment_amount_check"]);
    expect([...known.generatedColumns]).toEqual(["Product.searchVector"]);
  });
});

describe("filterDrift", () => {
  const known = handWrittenObjects(migrations);

  it("ignores Prisma's proposals to drop hand-written objects", () => {
    const diff = `
      -- DropIndex
      DROP INDEX "Product_search_idx";
      DROP INDEX "Model3DAsset_published_key";
      ALTER TABLE "Payment" DROP CONSTRAINT "Payment_amount_check";
      ALTER TABLE "Product" DROP COLUMN "searchVector";
    `;
    const r = filterDrift(diff, known);
    expect(r.drift).toEqual([]);
    expect(r.ignored).toHaveLength(4);
  });

  it("reports real drift, including the rest of a partly expected ALTER TABLE", () => {
    const diff = `
      DROP INDEX "Product_slug_key";
      ALTER TABLE "Product" DROP COLUMN "searchVector", ADD COLUMN "subtitle" TEXT;
      CREATE TABLE "Ghost" ("id" TEXT NOT NULL);
    `;
    const r = filterDrift(diff, known);
    expect(r.drift).toEqual([
      'DROP INDEX "Product_slug_key"',
      'ALTER TABLE "Product" ADD COLUMN "subtitle" TEXT',
      'CREATE TABLE "Ghost" ("id" TEXT NOT NULL)',
    ]);
  });

  it("treats an empty diff as no drift", () => {
    expect(filterDrift("-- This is an empty migration.\n", known).drift).toEqual([]);
  });
});
